// Runs the real desktop app against a stand-in GitHub. Linux: xvfb-run -a npm test
// Real Bluetooth is not covered; the device list is driven with made-up devices.
const { _electron } = require('playwright');
const assert = require('assert'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');

setTimeout(() => { console.log('FAIL timed out'); process.exit(1); }, 90000).unref();

(async () => {
  const page = v => `<!DOCTYPE html><html><body><p id="v">${v}</p></body></html>\n`;
  const gh = { version: 'one', mode: 'ok', needKey: '', seen: [] };
  const server = http.createServer((req, res) => {
    gh.seen.push({ url: req.url, auth: req.headers.authorization });
    if (gh.mode === 'down') return req.socket.destroy();
    if (gh.needKey && req.headers.authorization !== `Bearer ${gh.needKey}`) return res.writeHead(404).end();
    if (gh.mode === 'mainOnly' && !req.url.endsWith('ref=main')) return res.writeHead(404).end();
    res.end(gh.mode === 'cut' ? page(gh.version).slice(0, 40) : page(gh.version));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'glasses-'));
  const app = await _electron.launch({ executablePath: require('electron'), // Linux only: Windows has Bluetooth pages on by default.
    args: ['--no-sandbox', '--enable-experimental-web-platform-features', '--password-store=basic', __dirname],
    env: { ...process.env, GLASSES_API: `http://127.0.0.1:${server.address().port}`, GLASSES_DATA: data } });
  let failed = 0;
  const test = async (name, fn) => { try { await fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } };
  const win = await app.firstWindow();
  await win.waitForSelector('#v');
  // Test machines have no keychain. The installed Windows app uses Windows' own encryption.
  if (process.platform === 'linux') await app.evaluate(({ safeStorage }) => safeStorage.setUsePlainTextEncryption(true));
  const title = async re => { for (let i = 0; i < 100; i++) { const t = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map(w => w.getTitle()).join('|')); if (re.test(t)) return; await new Promise(r => setTimeout(r, 50)); } throw new Error('title never matched ' + re); };
  const menu = label => app.evaluate(({ Menu }, l) => { for (const m of Menu.getApplicationMenu().items) for (const i of m.submenu.items) if (i.label === l) return i.click(); }, label);
  const shows = v => win.waitForFunction(x => document.getElementById('v')?.textContent === x, v, { timeout: 5000 });

  await test('loads the page from GitHub in a secure, isolated window', async () => {
    await shows('one'); await title(/up to date/);
    assert.deepEqual(await win.evaluate(() => [isSecureContext, typeof require, typeof process, !!navigator.bluetooth]), [true, 'undefined', 'undefined', true]);
    assert.match(gh.seen[0].url, /ref=claude%2Ftrusting/);
  });
  await test('refresh shows new code straight away', async () => { gh.version = 'two'; await menu('Refresh and update'); await shows('two'); });
  await test('falls back to main if the working branch is gone', async () => { gh.mode = 'mainOnly'; gh.version = 'three'; await menu('Refresh and update'); await shows('three'); });
  await test('keeps the last good page when GitHub is down or the page is cut short', async () => {
    gh.version = 'broken';
    for (const [mode, why] of [['down', /could not reach GitHub/], ['cut', /incomplete page/]]) { gh.mode = mode; await menu('Refresh and update'); await title(why); await shows('three'); }
    gh.mode = 'ok';
  });
  await test('private repo: asks for a key, stores it encrypted, then updates', async () => {
    gh.needKey = 'github_pat_TESTONLY1234567890'; gh.version = 'private';
    await menu('Refresh and update'); await title(/a GitHub key is needed/);
    const opened = app.waitForEvent('window'); await menu('GitHub access…'); const d = await opened;
    await d.fill('#key', 'nope'); await d.click('#save'); await d.waitForFunction(() => /does not look like/.test(document.getElementById('error').textContent));
    await d.fill('#key', gh.needKey); await d.click('#save', { timeout: 1500, noWaitAfter: true }).catch(() => {});
    const refused = await d.textContent('#error', { timeout: 500 }).catch(() => ''); assert.equal(refused, '');
    await shows('private');
    assert.ok(!fs.readFileSync(path.join(data, 'github-key.bin')).includes(gh.needKey));
  });
  const offer = async list => {
    const opened = app.waitForEvent('window');
    await app.evaluate(({ BrowserWindow }, l) => { const w = BrowserWindow.getAllWindows().find(x => !x.getParentWindow()); globalThis.answers = [];
      w.webContents.emit('select-bluetooth-device', { preventDefault() {} }, l, id => globalThis.answers.push(id)); }, list);
    return opened;
  };
  const more = l => app.evaluate(({ BrowserWindow }, l) => BrowserWindow.getAllWindows().find(x => !x.getParentWindow()).webContents.emit('select-bluetooth-device', { preventDefault() {} }, l, id => globalThis.answers.push(id)), l);
  const answers = () => app.evaluate(() => globalThis.answers);
  const until = async f => { for (let i = 0; i < 60; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 50)); } throw new Error('timed out'); };
  await test('device list fills as glasses are found and returns one answer', async () => {
    const d = await offer([]);
    await more([{ deviceId: 'a', deviceName: '<b>x</b>' }]); await more([{ deviceId: 'a', deviceName: '<b>x</b>' }, { deviceId: 'b', deviceName: 'M99_1A2B' }]);
    await d.waitForSelector('text=M99_1A2B'); assert.equal(await d.locator('#list button').count(), 2);
    if (process.env.SHOT) await d.screenshot({ path: process.env.SHOT + '/picker.png' });
    await d.click('text=M99_1A2B', { timeout: 1500, noWaitAfter: true }).catch(() => {}); await until(async () => (await answers()).length);
    assert.deepEqual(await answers(), ['b']);
  });
  await test('cancelling or refreshing closes the device list with no choice, every time', async () => {
    await app.evaluate(() => { globalThis.errs = []; process.on('uncaughtException', e => globalThis.errs.push(e.stack)); });
    for (let i = 0; i < 8; i++) {
      let d = await offer([]);
      if (i % 2) await d.waitForLoadState();
      await d.click('#cancel', { timeout: 1500, noWaitAfter: true }).catch(() => {});
      await until(async () => (await answers()).length); assert.deepEqual(await answers(), ['']);
      d = await offer([]); if (i % 2) await d.waitForLoadState();
      await menu('Refresh and update'); await until(async () => (await answers()).length); assert.deepEqual(await answers(), ['']);
      await until(() => app.windows().length === 1);
      await win.waitForLoadState(); await new Promise(r => setTimeout(r, 200));   // let the reload settle, as a person would
    }
  });
  const real = fs.readFileSync(path.join(__dirname, '../app/glasses-link.html'), 'utf8');
  const remote = { html: real };
  await app.context().route('https://api.github.com/**', r => r.fulfill({ status: 200, body: remote.html, headers: { 'access-control-allow-origin': '*' } }));
  await test('the real page loads and runs in the shell', async () => {
    const errors = []; win.on('pageerror', e => errors.push(e.message)); win.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await menu('Use the built-in version'); await win.waitForSelector('#connect'); await title(/built-in/);
    assert.equal(await win.isDisabled('#connect'), false);
    await win.click('#mediaKeys'); await win.waitForFunction(() => /Listening for/.test(document.getElementById('log').textContent));
    await win.click('#connect'); await win.waitForFunction(() => /\[\w+Error/.test(document.getElementById('log').textContent), null, { timeout: 8000 }).catch(() => {});
    console.log('     connect without an adapter says:', (await win.textContent('#log')).split('\n').pop().slice(-170));
    if (process.env.SHOT) await win.screenshot({ path: process.env.SHOT + '/shell.png' });
    assert.deepEqual(errors, []);
  });
  await test('the page updates itself inside the shell, without a reload', async () => {
    await win.evaluate(() => { window.stillHere = true; TIMING.updateGap = 0; });
    remote.html = real.replace(/(name="version" content=")\d+/, '$1950').replace("'Bottom switch'];", "'Bottom switch', 'Live update'];");
    await win.evaluate(() => Core.check());
    await win.waitForFunction(() => /950/.test(document.getElementById('version').textContent) && /Live update/.test(document.getElementById('gestures').textContent));
    assert.equal(await win.evaluate(() => window.stillHere), true);
    remote.html = real;
  });
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-')); const file = path.join(repo, 'app', 'glasses-link.html');
  const choose = dir => app.evaluate(({ dialog }, d) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [d] }); dialog.showMessageBox = async () => { globalThis.warned = true; return {}; }; }, dir);
  const saveAs = html => { fs.writeFileSync(file + '.new', html); fs.renameSync(file + '.new', file); };
  await test('test folder: rejects a wrong folder, then reloads by itself on every save', async () => {
    await choose(repo); await menu('Use a test folder…'); await until(() => app.evaluate(() => globalThis.warned));
    fs.mkdirSync(path.dirname(file)); fs.writeFileSync(file, page('local 1'));
    await menu('Use a test folder…'); await shows('local 1'); await title(/test folder/);
    fs.writeFileSync(file, page('local 2')); await shows('local 2');
    saveAs(page('local 3')); await shows('local 3');
    fs.writeFileSync(file, '<!DOCTYPE html><p id="v">half'); await new Promise(r => setTimeout(r, 600)); await shows('local 3');
  });
  await test('test folder: saves the log', async () => {
    saveAs(fs.readFileSync(path.join(__dirname, '../app/glasses-link.html'), 'utf8')); await win.waitForSelector('#gestures button');
    await win.evaluate(() => link.log('saved to the folder'));
    await until(() => /saved to the folder/.test(fs.readFileSync(path.join(repo, 'logs', 'glasses-link.log'), 'utf8')));
  });
  await test('after a reload, goes back to the same glasses only if they were connected', async () => {
    const d = await offer([{ deviceId: 'g', deviceName: 'Mine' }]); await d.click('text=Mine', { timeout: 1500, noWaitAfter: true }).catch(() => {}); await until(async () => (await answers()).length);
    const stub = was => `<!DOCTYPE html><html><body><p id="v">${was}</p><script>window.resumeGlasses = () => { document.body.dataset.asked = navigator.userActivation.isActive; return ${was}; }</script></body></html>`;
    for (const was of [true, false]) {
      saveAs(stub(was)); await shows(String(was)); await win.waitForFunction(() => document.body.dataset.asked === 'true');
      await new Promise(r => setTimeout(r, 100));
      await app.evaluate(() => { globalThis.answers = []; });
      await more([{ deviceId: 'other', deviceName: 'Other' }]);
      if (was) { assert.deepEqual(await answers(), []); await more([{ deviceId: 'other', deviceName: 'Other' }, { deviceId: 'g', deviceName: 'Mine' }]); assert.deepEqual(await answers(), ['g']); }
      else { await until(() => app.windows().length === 2); await app.windows().find(w => w !== win).click('#cancel', { timeout: 1500, noWaitAfter: true }).catch(() => {}); await until(async () => (await answers()).length); }
    }
  });
  await test('leaving the test folder returns to GitHub', async () => { gh.version = 'back'; await menu('Stop using the test folder'); await shows('back'); saveAs(page('ignored')); await new Promise(r => setTimeout(r, 500)); await shows('back'); });
  fs.rmSync(repo, { recursive: true, force: true });
  await test('no hidden errors in the main process', async () => assert.deepEqual(await app.evaluate(() => globalThis.errs), []));
  await app.close(); server.close(); fs.rmSync(data, { recursive: true, force: true });
  console.log(failed ? `${failed} FAILED` : 'all passed'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
