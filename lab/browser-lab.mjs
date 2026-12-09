import { BrowserWindow, WebContentsView, session } from "electron";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { syntheticCounter } from "../dist/counter.js";

const embeddedUrl = new URL("embedded.html", import.meta.url);
const controlsUrl = new URL("controls.html", import.meta.url);
const preferences = {
  nodeIntegration: false,
  contextIsolation: true,
  sandbox: true,
  webSecurity: true,
};

function restrict(contents, browserSession) {
  contents.on("will-navigate", (event) => event.preventDefault());
  contents.on("will-frame-navigate", (event) => event.preventDefault());
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  browserSession.setPermissionCheckHandler(() => false);
  browserSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
}

function fromDocument(event, contents, url) {
  return (
    event.sender === contents &&
    event.senderFrame === contents.mainFrame &&
    event.senderFrame?.url === url
  );
}

function layout(window, embedded) {
  const [width, height] = window.getContentSize();
  embedded.setBounds({
    x: 16,
    y: 180,
    width: Math.max(0, width - 32),
    height: Math.max(0, height - 196),
  });
}

/** Each lab instance owns dedicated in-memory partitions and a synthetic native effect. */
export function createBrowserLab() {
  const token = randomUUID();
  const trusted = session.fromPartition(`lab-trusted-${token}`);
  const untrusted = session.fromPartition(`lab-embedded-${token}`);
  const window = new BrowserWindow({
    width: 720,
    height: 480,
    webPreferences: {
      ...preferences,
      session: trusted,
      preload: fileURLToPath(new URL("controls.cjs", import.meta.url)),
    },
  });
  const embedded = new WebContentsView({
    webPreferences: {
      ...preferences,
      session: untrusted,
      preload: fileURLToPath(new URL("embedded.cjs", import.meta.url)),
    },
  });
  restrict(window.webContents, trusted);
  restrict(embedded.webContents, untrusted);
  window.contentView.addChildView(embedded);
  window.on("resize", () => layout(window, embedded));
  layout(window, embedded);

  const counter = syntheticCounter();
  let approved = false;
  let attempt = 0;
  const dispatches = [];
  const setApproval = (value) => {
    approved = value;
    if (!window.isDestroyed()) window.webContents.send("originwarrant:approval-status", value);
    return value;
  };
  embedded.webContents.on("did-start-navigation", () => setApproval(false));
  window.webContents.ipc.handle("originwarrant:approval", (event, value) => {
    if (!fromDocument(event, window.webContents, controlsUrl.href)) {
      return false;
    }
    if (typeof value !== "boolean" || embedded.webContents.isLoadingMainFrame()) return false;
    return setApproval(value);
  });
  embedded.webContents.ipc.handle("originwarrant:increment", (event) => {
    if (!fromDocument(event, embedded.webContents, embeddedUrl.href)) {
      return false;
    }
    const attemptId = `attempt-${++attempt}`;
    dispatches.push(attemptId);
    if (!approved) return false;
    counter.commit(attemptId, "increment");
    return true;
  });
  window.once("closed", () => {
    embedded.webContents.close();
  });

  return {
    window,
    embedded,
    load: async () => {
      try {
        await Promise.all([
          window.loadURL(controlsUrl.href),
          embedded.webContents.loadURL(embeddedUrl.href),
        ]);
      } catch (error) {
        window.destroy();
        throw error;
      }
    },
    capture: () => ({
      dispatches: [...dispatches],
      revision: counter.revision(),
      effects: counter.effectsSince(0),
    }),
  };
}
