// Desktop app for Mac and Windows: the web app in its own window, with its own icon.
// Data and updates come from the website, so the installer never needs to be rebuilt for app changes.
const { app, BrowserWindow, shell, Menu } = require('electron');

const APP_URL = process.env.APP_URL || 'https://novostnaya-kuhnya.vercel.app';
const APP_ORIGIN = new URL(APP_URL).origin;

const OFFLINE_PAGE = `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html>
<html lang="ru"><meta charset="utf-8"><title>Нет связи</title>
<body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#0b0b0f;color:#fff;font-family:-apple-system,Segoe UI,sans-serif">
<div style="font-size:48px">📡</div>
<div style="font-size:20px;font-weight:600">Нет подключения к интернету</div>
<div style="color:#a1a1aa">Приложению нужен интернет, чтобы загрузить темы и сценарии.</div>
<button onclick="location.href='${APP_URL}'" style="margin-top:8px;padding:12px 24px;border:0;border-radius:12px;background:#c026d3;color:#fff;font-size:16px;cursor:pointer">Повторить</button>
</body></html>`)}`;

let win = null;

function isAppUrl(url) {
  try {
    return new URL(url).origin === APP_ORIGIN;
  } catch {
    return false;
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 850,
    minWidth: 380,
    minHeight: 500,
    title: 'Новостная кухня',
    backgroundColor: '#0b0b0f',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });

  win.once('ready-to-show', () => win.show());
  win.loadURL(APP_URL);

  // Links to sources (news sites, Reddit, TikTok) open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url)) return { action: 'allow' };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (isAppUrl(url) || url.startsWith('data:')) return;
    event.preventDefault();
    if (/^https?:/.test(url)) shell.openExternal(url);
  });

  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMainFrame) => {
    // -3 is an aborted load (e.g. a redirect), not a real failure.
    if (isMainFrame && code !== -3 && isAppUrl(url)) win.loadURL(OFFLINE_PAGE);
  });

  win.on('closed', () => {
    win = null;
  });
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu', label: 'Правка' },
    {
      label: 'Вид',
      submenu: [
        { label: 'Обновить', accelerator: 'CmdOrCtrl+R', click: () => win?.webContents.reload() },
        { label: 'Открыть ленту', accelerator: 'CmdOrCtrl+Shift+H', click: () => win?.loadURL(APP_URL) },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Обычный масштаб' },
        { role: 'zoomIn', label: 'Крупнее' },
        { role: 'zoomOut', label: 'Мельче' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Полный экран' },
      ],
    },
    { role: 'windowMenu', label: 'Окно' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    buildMenu();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
