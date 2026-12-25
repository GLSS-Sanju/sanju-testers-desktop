const { app, BrowserWindow, dialog, shell } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

let mainWindow = null;
let apiHandle = null;

const hasLock = app.requestSingleInstanceLock();
if (!hasLock) {
  app.quit();
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

async function startEmbeddedApi() {
  const serverPath = path.join(__dirname, "..", "server", "index.js");
  const serverModule = await import(pathToFileURL(serverPath).href);
  return serverModule.startServer({
    port: 0,
    host: "127.0.0.1",
    allowDesktopOrigin: true
  });
}

function stopEmbeddedApi() {
  if (apiHandle && apiHandle.server) {
    try {
      apiHandle.server.close();
    } catch {
      // Ignore shutdown errors
    }
    apiHandle = null;
  }
}

function createWindow(apiUrl) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: "#090d18",
    title: "Sanju Testers",
    icon: path.join(__dirname, "icon.png"),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      additionalArguments: [`--api-url=${apiUrl}`]
    }
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  const devUrl = process.env.SANJU_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "client", "dist", "index.html"));
  }
}

app.whenReady().then(async () => {
  try {
    apiHandle = await startEmbeddedApi();
    createWindow(apiHandle.url);
  } catch (err) {
    dialog.showErrorBox(
      "Sanju Testers failed to start",
      `Could not start the local testing service:\n${err?.message || err}`
    );
    app.quit();
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && apiHandle) {
      createWindow(apiHandle.url);
    }
  });
});

app.on("before-quit", () => {
  stopEmbeddedApi();
});

app.on("window-all-closed", () => {
  stopEmbeddedApi();
  if (process.platform !== "darwin") {
    app.quit();
  }
});
