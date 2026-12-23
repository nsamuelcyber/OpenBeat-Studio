const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  session,
  shell,
} = require("electron");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

const home = pathToFileURL(join(__dirname, "staging", "studio.html")).href;
const repo = "https://github.com/nsamuelcyber/OpenBeat-Studio";
const links = new Set([
  repo,
  repo + "/blob/main/docs/PRIVACY.md",
  repo + "/blob/main/docs/SHARING.md",
  repo + "/blob/main/docs/SIGNING.md",
  repo + "/blob/main/docs/INSTALL.md",
  repo + "/releases/latest",
  repo + "/releases/latest/download/OpenBeat-Studio-Setup.exe",
  repo + "/releases/latest/download/OpenBeat-Studio.html",
]);

function launch() {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    title: "OpenBeat Studio",
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 590,
    backgroundColor: "#17181b",
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
    },
  });
  const contents = win.webContents;
  const local = (sender) =>
    sender === contents &&
    !contents.isDestroyed() &&
    contents.getURL() === home;
  const grants = new Set();
  const ses = session.defaultSession;
  ses.setPermissionCheckHandler(
    (sender, kind, origin, info) =>
      local(sender) &&
      grants.has(kind) &&
      (kind !== "media" || info.mediaType === "audio"),
  );
  ses.setPermissionRequestHandler(async (sender, kind, reply, info) => {
    const mic =
      kind === "media" &&
      info.mediaTypes?.length === 1 &&
      info.mediaTypes[0] === "audio";
    if (!local(sender) || (!mic && kind !== "midi")) return reply(false);
    if (!grants.has(kind)) {
      try {
        const { response } = await dialog.showMessageBox(win, {
          type: "question",
          buttons: ["Allow", "Cancel"],
          defaultId: 1,
          cancelId: 1,
          title: "OpenBeat Studio",
          message: mic
            ? "Allow microphone input for this session?"
            : "Allow MIDI input for this session?",
          detail: mic
            ? "Recording and live monitoring use your selected microphone. Audio stays on this PC."
            : "Use connected MIDI devices to play and capture notes.",
        });
        if (response === 0 && local(sender)) grants.add(kind);
      } catch {
        return reply(false);
      }
    }
    reply(grants.has(kind));
  });
  // Only the bundled editor loads in this window. Open known project links
  // in the system browser, with no Node bridge to the editor.
  contents.on("will-navigate", (event) => event.preventDefault());
  contents.setWindowOpenHandler(({ url }) => {
    if (links.has(url))
      shell
        .openExternal(url)
        .catch(() =>
          dialog.showErrorBox(
            "OpenBeat Studio",
            "Could not open the default browser.",
          ),
        );
    return { action: "deny" };
  });
  ses.on("will-download", (event, item, sender) => {
    if (!local(sender) || !item.getURL().startsWith("blob:"))
      return event.preventDefault();
    item.setSaveDialogOptions({
      title: "Save from OpenBeat Studio",
      defaultPath: join(app.getPath("downloads"), item.getFilename()),
    });
  });
  win.once("ready-to-show", () => win.show());
  win
    .loadURL(home)
    .catch(() =>
      dialog.showErrorBox(
        "OpenBeat Studio",
        "The editor failed to load. Please reinstall OpenBeat Studio.",
      ),
    );
}
app.setAppUserModelId("org.openbeatstudio.desktop");
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(launch);
}
