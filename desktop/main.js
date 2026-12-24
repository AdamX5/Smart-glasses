'use strict';
// A small, rarely changing shell. Everything about the glasses lives in app/glasses-link.html,
// which is fetched from GitHub each time the window loads, so a refresh is an update.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, safeStorage, session, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const REPO = 'AdamX5/Smart-glasses';
const FILE = 'app/glasses-link.html';
const BRANCHES = ['claude/trusting-euler-f581ky', 'main'];      // first one that has the page wins
const PAGE = 'glasses://app/';
// Tests may point at a stand-in server. The installed app always uses GitHub.
const API = (!app.isPackaged && process.env.GLASSES_API) || 'https://api.github.com';
if (!app.isPackaged && process.env.GLASSES_DATA) app.setPath('userData', process.env.GLASSES_DATA);

const bundled = app.isPackaged ? path.join(process.resourcesPath, 'glasses-link.html') : path.join(__dirname, '..', FILE);
const saved = () => path.join(app.getPath('userData'), 'last-good-page.html');
const keyFile = () => path.join(app.getPath('userData'), 'github-key.bin');

let win = null, useBundled = false, status = '';

// A secure origin of its own, so Bluetooth is allowed and nothing depends on a browser.
protocol.registerSchemesAsPrivileged([{ scheme: 'glasses', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function readKey() {
  try { return safeStorage.decryptString(fs.readFileSync(keyFile())); } catch { return ''; }
}

async function fetchLatest() {
  const headers = { Accept: 'application/vnd.github.raw+json', 'User-Agent': 'glasses-link' };
  const key = readKey();
  if (key) headers.Authorization = `Bearer ${key}`;
  let last = 0;
  for (const branch of BRANCHES) {
    const url = `${API}/repos/${REPO}/contents/${FILE}?ref=${encodeURIComponent(branch)}`;
    const res = await net.fetch(url, { headers, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    last = res.status;
    if (res.ok) {
      const html = await res.text();
      if (!/^\s*<!doctype html>/i.test(html) || !/<\/html>\s*$/i.test(html)) throw new Error('GitHub sent an incomplete page');
      return html;
    }
    if (res.status !== 404) break;
  }
  if (last === 401) throw new Error('the GitHub key was refused or has expired');
  if (last === 404) throw new Error(key ? 'the GitHub key cannot read this repo' : 'the repo is private, so a GitHub key is needed');
  if (last === 403 || last === 429) throw new Error('GitHub is limiting requests, try again later');
  throw new Error(`GitHub answered ${last}`);
}

async function loadPage() {
  if (useBundled) { status = 'built-in version'; return fs.readFileSync(bundled, 'utf8'); }
  try {
    const html = await fetchLatest();
    fs.writeFileSync(saved() + '.tmp', html);
    fs.renameSync(saved() + '.tmp', saved());
    status = `up to date, checked ${new Date().toLocaleTimeString('en-GB')}`;
    return html;
  } catch (e) {
    const why = e.name === 'TimeoutError' || /net::/.test(e.message) ? 'could not reach GitHub' : e.message;
    const old = fs.existsSync(saved());
    status = `NOT UPDATED: ${why} (using ${old ? 'last downloaded' : 'built-in'} version)`;
    return fs.readFileSync(old ? saved() : bundled, 'utf8');
  }
}

const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src blob: data:; media-src blob: data:; connect-src https: wss:; base-uri 'none'; form-action 'none'";

function openDialog(file, height) {
  const d = new BrowserWindow({
    parent: win, modal: true, width: 460, height, resizable: false, minimizable: false, maximizable: false, show: false,
    webPreferences: { preload: path.join(__dirname, 'dialog-preload.js'), sandbox: true, contextIsolation: true },
  });
  d.setMenu(null);
  d.once('ready-to-show', () => d.show());
  d.loadFile(path.join(__dirname, file));
  return d;
}

/* Device list. Electron has none of its own: it reports devices as they are found and waits for an answer. */
let picker = null;
function onSelectDevice(event, devices, callback) {
  event.preventDefault();
  if (!picker) {
    const p = picker = { window: openDialog('picker.html', 440), devices: [], answer: callback };
    p.finish = id => { if (picker !== p) return; picker = null; p.answer(id); if (!p.window.isDestroyed()) p.window.destroy(); };
    p.window.on('closed', () => p.finish(''));
    p.window.webContents.on('did-finish-load', () => p.window.webContents.send('devices', p.devices));
  }
  picker.answer = callback;
  picker.devices = devices.map(d => ({ id: d.deviceId, name: d.deviceName }));
  if (!picker.window.isDestroyed()) picker.window.webContents.send('devices', picker.devices);
}
ipcMain.on('pick', (e, id) => {
  if (picker && e.sender === picker.window.webContents) picker.finish(picker.devices.some(d => d.id === id) ? id : '');
});

/* GitHub key, only needed while the repo is private. */
let access = null;
function openAccess() {
  if (access) return access.focus();
  access = openDialog('access.html', 430);
  access.on('closed', () => { access = null; });
}
ipcMain.handle('save-key', (e, key) => {
  if (!access || e.sender !== access.webContents) return 'Not allowed.';
  key = String(key).trim();
  if (!key) { fs.rmSync(keyFile(), { force: true }); }
  else {
    if (!/^[\w-]{20,255}$/.test(key)) return 'That does not look like a GitHub key.';
    if (!safeStorage.isEncryptionAvailable()) return 'This computer cannot store the key securely, so it was not saved.';
    fs.writeFileSync(keyFile(), safeStorage.encryptString(key));
  }
  setImmediate(() => { if (access) access.close(); refresh(); });
  return '';
});

function refresh() { useBundled = false; if (win) win.webContents.reloadIgnoringCache(); }

function createWindow() {
  win = new BrowserWindow({
    width: 960, height: 1000, minWidth: 380, minHeight: 480, title: 'Glasses Link',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  const wc = win.webContents;
  win.on('page-title-updated', e => e.preventDefault());
  wc.on('did-finish-load', () => win.setTitle(`Glasses Link – ${status}`));
  wc.on('select-bluetooth-device', onSelectDevice);
  wc.on('will-navigate', (e, url) => { if (url !== PAGE) e.preventDefault(); });
  wc.on('did-start-navigation', d => { if (d.isMainFrame && !d.isSameDocument && picker) picker.finish(''); });
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('closed', () => { win = null; });
  win.loadURL(PAGE);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('glasses', async req => {
      if (req.url !== PAGE) return new Response('', { status: 404 });
      return new Response(await loadPage(), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'Cache-Control': 'no-store' } });
    });
    const allowed = p => p === 'clipboard-sanitized-write';
    session.defaultSession.setPermissionRequestHandler((_, p, done) => done(allowed(p)));
    session.defaultSession.setPermissionCheckHandler((_, p) => allowed(p));
    session.defaultSession.setBluetoothPairingHandler(async (d, done) => {
      if (d.pairingKind === 'providePin') return done({ confirmed: false });
      const r = await dialog.showMessageBox(win, {
        type: 'question', buttons: ['Pair', 'Cancel'], defaultId: 0, cancelId: 1, message: 'Pair with these glasses?',
        detail: d.pairingKind === 'confirmPin' ? `Check that the code is ${d.pin}` : '',
      });
      done({ confirmed: r.response === 0 });
    });
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'Refresh', submenu: [
        { label: 'Refresh and update', accelerator: 'CmdOrCtrl+R', click: refresh },
        { label: 'Refresh and update', accelerator: 'F5', visible: false, acceleratorWorksWhenHidden: true, click: refresh },
        { label: 'Use the built-in version', click: () => { useBundled = true; win.webContents.reloadIgnoringCache(); } },
      ] },
      { label: 'Edit', submenu: [{ role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
      { label: 'Settings', submenu: [
        { label: 'GitHub access…', click: openAccess },
        { label: 'Open the project on GitHub', click: () => shell.openExternal(`https://github.com/${REPO}`) },
        { type: 'separator' }, { role: 'toggleDevTools' }, { role: 'quit' },
      ] },
    ]));
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
