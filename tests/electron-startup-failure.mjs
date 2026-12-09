import { app } from "electron";

app.once("browser-window-created", (_event, window) => {
  const load = window.loadURL.bind(window);
  window.loadURL = () => load(new URL("missing-lab-page.html", import.meta.url).href);
});

await import("../lab/open.mjs");
