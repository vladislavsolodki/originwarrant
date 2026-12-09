import { app } from "electron";
import { writeFile } from "node:fs/promises";
import { once } from "node:events";
import { join } from "node:path";
import { readyLab } from "../lab/open.mjs";
import { createBrowserLab } from "../lab/browser-lab.mjs";

async function measure(contents) {
  const { debugger: session } = contents;
  session.attach("1.3");
  await session.sendCommand("Debugger.enable");
  await session.sendCommand("Profiler.enable");
  await session.sendCommand("Profiler.startPreciseCoverage", { callCount: true, detailed: true });
  return async () => {
    const report = await session.sendCommand("Profiler.takePreciseCoverage");
    const localScripts = report.result.filter((script) =>
      /\/lab\/(controls|embedded)\.(cjs|js)$/u.test(script.url),
    );
    const annotated = await Promise.all(
      localScripts.map(async (script) => {
        const { scriptSource } = await session.sendCommand("Debugger.getScriptSource", {
          scriptId: script.scriptId,
        });
        return { ...script, source: scriptSource };
      }),
    );
    session.detach();
    return annotated;
  };
}

function click(contents, button, status) {
  return contents.executeJavaScript(`new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      observer.disconnect();
      resolve();
    });
    observer.observe(document.querySelector(${JSON.stringify(status)}), { childList: true });
    document.querySelector(${JSON.stringify(button)}).click();
  })`);
}

async function observeIsolation(controls, embedded) {
  const url = "https://app.warrant.test/";
  await controls.session.cookies.set({ url, name: "lab-partition", value: "synthetic" });
  const scope = { url, name: "lab-partition" };
  const local = await controls.session.cookies.get(scope);
  const separate = await embedded.session.cookies.get(scope);
  const location = embedded.getURL();
  const stagedNavigation = once(embedded, "will-frame-navigate");
  await embedded.executeJavaScript(
    `location.assign(${JSON.stringify(location + "?navigation-check")}); true`,
  );
  const [event] = await stagedNavigation;
  return {
    cookiePartition: { own: local.length, embedded: separate.length },
    navigation: {
      blocked: event.defaultPrevented,
      originalDocument: embedded.getURL() === location,
    },
    notifications: await embedded.executeJavaScript("Notification.requestPermission()"),
  };
}

async function observeSecondLab(first) {
  const second = createBrowserLab();
  try {
    await second.load();
    await click(second.window.webContents, "#approve", "#approval");
    await click(second.embedded.webContents, "#increment", "#outcome");
    return { firstEffects: first.capture().revision, secondEffects: second.capture().revision };
  } finally {
    second.window.destroy();
  }
}

async function probe() {
  const lab = await readyLab;
  if (!lab) throw new Error("The lab did not start");
  const controls = lab.window.webContents;
  const embedded = lab.embedded.webContents;
  const directory = process.env.ORIGINWARRANT_COVERAGE;
  const collectors = directory ? await Promise.all([measure(controls), measure(embedded)]) : [];
  if (directory) await lab.load();
  lab.window.setSize(730, 490);
  const sample = async (label) => {
    const before = lab.capture().revision;
    await click(embedded, "#increment", "#outcome");
    const captured = lab.capture();
    return {
      label,
      before,
      after: captured.revision,
      attemptId: captured.dispatches.at(-1),
      effects: captured.effects.slice(before),
    };
  };
  const unapproved = await sample("unapproved");
  await click(controls, "#approve", "#approval");
  const approved = await sample("approved");
  await click(controls, "#revoke", "#approval");
  const revoked = await sample("revoked");
  await click(controls, "#approve", "#approval");
  await embedded.loadURL(embedded.getURL());
  const replaced = await sample("replacement");
  const state = {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    isolatedPartitions: controls.session !== embedded.session,
    sandboxed: embedded.getLastWebPreferences().sandbox,
    embeddedNodeType: await embedded.executeJavaScript("typeof process"),
    approvalDisplay: await controls.executeJavaScript(
      'document.querySelector("#approval").textContent',
    ),
    policies: await observeIsolation(controls, embedded),
    separateLab: await observeSecondLab(lab),
    samples: [unapproved, approved, revoked, replaced],
  };
  if (directory) {
    const collected = await Promise.all(collectors.map((capture) => capture()));
    await writeFile(
      join(directory, "electron-renderers.json"),
      JSON.stringify({ result: collected.flat() }),
    );
  }
  process.stdout.write(JSON.stringify(state) + "\n");
  lab.window.destroy();
  app.quit();
}

app.once("ready", async () => {
  try {
    await probe();
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
});
