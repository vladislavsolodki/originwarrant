import { app } from "electron";
import { createBrowserLab } from "./browser-lab.mjs";

app.on("window-all-closed", () => app.quit());
async function open() {
  try {
    await app.whenReady();
    const lab = createBrowserLab();
    await lab.load();
    return lab;
  } catch (error) {
    console.error(error);
    app.exit(1);
    return null;
  }
}

export const readyLab = open();
