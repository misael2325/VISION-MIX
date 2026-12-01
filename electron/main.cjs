const { app, BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');

// Maximize local PC GPU, VRAM zero-copy, and hardware video decode
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('enable-accelerated-video-decode');

let mainWindow = null;
let outputWindow = null;

function mapDisplay(display, index, primaryId) {
  return {
    id: String(display.id),
    label: display.label || (display.id === primaryId ? `Monitor Principal (${index + 1})` : `Pantalla Externa ${index + 1}`),
    width: display.bounds.width,
    height: display.bounds.height,
    refreshRate: display.displayFrequency || null,
    devicePixelRatio: display.scaleFactor || 1,
    isPrimary: display.id === primaryId,
    isInternal: Boolean(display.internal),
    isActive: true,
    availLeft: display.bounds.x,
    availTop: display.bounds.y,
  };
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#111317',
    title: 'VISION MIX STUDIO',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    if (outputWindow && !outputWindow.isDestroyed()) {
      outputWindow.close();
    }
    mainWindow = null;
  });
}

function notifyDisplaysChanged() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const primaryId = screen.getPrimaryDisplay().id;
  const displays = screen.getAllDisplays().map((d, i) => mapDisplay(d, i, primaryId));
  mainWindow.webContents.send('vision-mix:displays-changed', displays);
}

app.whenReady().then(() => {
  createMainWindow();

  screen.on('display-added', notifyDisplaysChanged);
  screen.on('display-removed', notifyDisplaysChanged);
  screen.on('display-metrics-changed', notifyDisplaysChanged);

  ipcMain.handle('vision-mix:get-displays', () => {
    const primaryId = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().map((d, i) => mapDisplay(d, i, primaryId));
  });

  ipcMain.handle('vision-mix:open-output', (_event, displayId) => {
    const all = screen.getAllDisplays();
    const target =
      all.find((d) => String(d.id) === String(displayId)) ||
      all.find((d) => d.id !== screen.getPrimaryDisplay().id) ||
      screen.getPrimaryDisplay();

    if (outputWindow && !outputWindow.isDestroyed()) {
      outputWindow.setBounds(target.bounds);
      outputWindow.setFullScreen(true);
      outputWindow.focus();
      return true;
    }

    outputWindow = new BrowserWindow({
      x: target.bounds.x,
      y: target.bounds.y,
      width: target.bounds.width,
      height: target.bounds.height,
      frame: false,
      fullscreen: true,
      alwaysOnTop: false,
      backgroundColor: '#000000',
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    const isDev = process.env.NODE_ENV === 'development';
    if (isDev) {
      outputWindow.loadURL('http://localhost:3000/?output=projector');
    } else {
      outputWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
        query: { output: 'projector' },
      });
    }

    outputWindow.on('closed', () => {
      outputWindow = null;
    });
    return true;
  });

  ipcMain.handle('vision-mix:close-output', () => {
    if (outputWindow && !outputWindow.isDestroyed()) {
      outputWindow.close();
      outputWindow = null;
    }
    return true;
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
