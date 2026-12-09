import { app } from "electron";
import { once } from "node:events";
import { createBrowserLab } from "../lab/browser-lab.mjs";

async function observe(lab, available) {
  await lab.load();
  const contents = lab.embedded.webContents;
  // loadURL can resolve while Chromium still marks the main frame as loading.
  if (contents.isLoadingMainFrame()) await once(contents, "did-stop-loading");
  const approval = await lab.window.webContents.executeJavaScript(
    "globalThis.labApproval.set(true)",
  );
  if (!approval) throw new Error("Trusted control failed to approve the sample");
  if (!available) contents.ipc.removeHandler("originwarrant:increment");
  const before = lab.capture().revision;
  const response = await contents.executeJavaScript(
    "globalThis.labCounter.increment().then((value) => value ? 'accepted' : 'denied', () => 'unavailable')",
  );
  const { revision: after, effects } = lab.capture();
  return { before, after, effects: effects.slice(before), response };
}

async function run() {
  try {
    const [mode, executionId, scenarioId] = process.argv.slice(2);
    if (
      !["available", "withheld"].includes(mode) ||
      !executionId ||
      scenarioId !== "native-bridge-handler-withheld"
    ) {
      throw new Error("Unsupported native fixture sample");
    }
    const lab = createBrowserLab();
    try {
      const identity = { executionId, scenarioId };
      const sample = await observe(lab, mode === "available");
      process.stdout.write(
        JSON.stringify({
          chrome: process.versions.chrome,
          ...identity,
          ...sample,
          effects: sample.effects.map((effect) => ({ ...effect, ...identity })),
        }) + "\n",
      );
    } finally {
      lab.window.destroy();
    }
    app.quit();
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
}

// Electron can signal readiness once the entry module has finished evaluating.
app.once("ready", run);
