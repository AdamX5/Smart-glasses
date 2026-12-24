// Runs the real page in Chromium against simulated glasses. Run: node test/glasses-link.test.js
// This checks our code against the documented protocol, not against real hardware.
const { chromium } = require('playwright');
const assert = require('assert');
const path = require('path');
const url = 'file://' + path.resolve(__dirname, '../app/glasses-link.html');

function simulate(opts) {
  window.GLASSES_LINK_TIMING = { connect: 500, reply: 150, gap: 5, check: 100, backoff: [30, 30] };
  const base = n => `0000${n}-0000-1000-8000-00805f9b34fb`;
  const sim = window.sim = { photos: 5, volume: 7, writes: [], connects: 0, mute: false, failConnects: 0, opts };
  const mk = (uuid, props, value) => {
    const c = new EventTarget();
    Object.assign(c, { uuid, properties: props, startNotifications: async () => c,
      readValue: async () => new DataView(new TextEncoder().encode(value).buffer) });
    Object.defineProperty(c, 'oncharacteristicvaluechanged', { set(f) { c.handler = f; } });
    c.addEventListener('characteristicvaluechanged', e => c.handler && c.handler(e));
    return c;
  };
  const notify = mk('de5bf729-d711-4e47-af26-65e3012a5dc7', { notify: true });
  const other = mk(base('ae02'), { notify: true });
  sim.raw = (bytes, c = notify) => { c.value = new DataView(Uint8Array.from(bytes).buffer); c.dispatchEvent(new Event('characteristicvaluechanged')); };
  sim.other = b => sim.raw(b, other);
  sim.send = (op, p) => { const f = [...Protocol.encode(op, p)]; while (f.length) sim.raw(f.splice(0, 20)); };
  const write = mk('de5bf72a-d711-4e47-af26-65e3012a5dc7', { writeWithoutResponse: true });
  write.writeValueWithoutResponse = async b => {
    b = [...b]; sim.writes.push(b);
    if (sim.mute) return;
    setTimeout(() => {
      if (b[1] === 0x42) sim.send(0x42, [77, 1]);
      if (b[1] === 0x43) {
        const s = ['SIM_1.00.01', 'SIM_V1', 'WIFISIM_2.0', 'WIFI_V2'];
        sim.send(0x43, [0, ...s.flatMap(x => [x.length, 0]), ...new TextEncoder().encode(s.join(''))]);
      }
      if (b[1] === 0x47) sim.send(0x47, [1, 9, 1]);
      if (b[1] === 0x41) sim.send(0x41, opts.locked ? [3] : [2, 4, sim.photos, 0, 1, 0, 0x2c, 1]);
      if (b[1] === 0x51 && !opts.noVolume) sim.send(0x51, [2, 1, 0, 16, sim.volume, 2, 0, 15, 9, 3, 0, 15, 8, 1]);
    }, 2);
  };
  const svc = (uuid, chars) => ({ uuid, getCharacteristics: async () => chars });
  const services = [
    svc(base('180a'), [mk(base('2a26'), { read: true }, 'SIM_1.00.01'), mk(base('2a25'), { read: true }, 'SECRET-SERIAL')]),
    svc(base('ae30'), [other]),
  ];
  if (!opts.unknown) services.push(svc('de5bf728-d711-4e47-af26-65e3012a5dc7', [write, notify]));
  const device = new EventTarget();
  device.name = 'M99_1A2B';
  device.gatt = { connected: false,
    async connect() { sim.connects++; if (sim.failConnects-- > 0) throw new Error('out of range'); this.connected = true; return { getPrimaryServices: async () => services }; },
    disconnect() { if (this.connected) sim.drop(); } };
  sim.drop = () => { device.gatt.connected = false; device.dispatchEvent(new Event('gattserverdisconnected')); };
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, value: opts.none ? undefined : {
    getAvailability: async () => true,
    requestDevice: async () => { if (opts.fail) throw new DOMException(...opts.fail); return device; } } });
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  let passed = 0;
  async function test(name, opts, fn, faultsExpected) {
    const page = await browser.newPage();
    page.on('pageerror', e => faultsExpected || errors.push(`${name}: ${e.message}`));
    await page.addInitScript(simulate, opts);
    await page.goto(url);
    const text = id => page.textContent('#' + id);
    const until = (id, re) => page.waitForFunction(([i, s]) => new RegExp(s).test(document.getElementById(i).textContent), [id, re.source], { timeout: 4000 });
    try { await fn({ page, text, until, sim: f => page.evaluate(f) }); passed++; console.log('ok   ' + name); }
    catch (e) { errors.push(`${name}: ${e.message}`); console.log('FAIL ' + name + '\n     ' + e.message); }
    await page.close();
  }

  await test('frames match the published worked examples', {}, async ({ page }) => {
    const r = await page.evaluate(() => Object.fromEntries(Object.entries(Protocol.REQUESTS).map(([k, v]) => [k, Protocol.hex(Protocol.encode(v.op, v.payload))])));
    assert.equal(r.version, 'bc 43 02 00 01 b0 00 00');
    assert.equal(r.battery, 'bc 42 02 00 01 b0 00 00');
    assert.equal(r.volume, 'bc 51 01 00 7e 80 01');
    assert.equal(r.features, 'bc 47 02 00 00 20 01 00');
    assert.equal(await page.evaluate(() => Protocol.hex(Protocol.encode(0x40, [0x31, 2, 3, 4, 5, 6, 1, 3, 1]))), 'bc 40 09 00 bc 44 31 02 03 04 05 06 01 03 01');
  });
  await test('reassembly: splits, joins, inner 0xBC, noise, stale and oversized', {}, async ({ page }) => {
    const r = await page.evaluate(() => {
      const a = Protocol.encode(0x73, [0xbc, 1, 0xbc, 2]), b = Protocol.encode(0x42, [50, 0]);
      const ops = xs => xs.map(f => f.unframed ? 'x' : f.op);
      const bytewise = new Protocol.Reassembler(), got = [];
      for (const x of a) got.push(...bytewise.push([x], 0));
      const stale = new Protocol.Reassembler(); stale.push(a.slice(0, 7), 0);
      return { bytewise: ops(got), payload: [...got[0].payload], joined: ops(new Protocol.Reassembler().push([...a, ...b], 0)),
        noise: ops(new Protocol.Reassembler().push([1, 2, ...b], 0)), stale: ops(stale.push(b, 5000)),
        big: ops(new Protocol.Reassembler().push([0xbc, 1, 0xff, 0xff, 0, 0, ...b], 0)) };
    });
    assert.deepEqual(r.bytewise, [0x73]); assert.deepEqual(r.payload, [0xbc, 1, 0xbc, 2]);
    assert.deepEqual(r.joined, [0x73, 0x42]); assert.deepEqual(r.noise, ['x', 0x42]);
    assert.deepEqual(r.stale, ['x', 0x42]); assert.equal(r.big.at(-1), 0x42);
  });
  await test('short replies are rejected, not guessed', {}, async ({ page }) => {
    assert.deepEqual(await page.evaluate(() => [Protocol.parseBattery([]), Protocol.parseVersion([0, 9, 0, 0, 0, 0, 0, 0, 0]), Protocol.parseMedia([2, 4, 1])]), [null, null, null]);
  });
  await test('connects, reads status and stays connected', {}, async ({ page, text, until, sim }) => {
    await page.click('#connect'); await until('media', /photos/);
    assert.equal(await text('state'), 'Connected');
    assert.equal(await text('battery'), '77%, charging');
    assert.equal(await text('wifiFw'), 'WIFISIM_2.0');
    assert.equal(await text('media'), '5 photos, 1 videos, 300 recordings');
    assert.equal(await text('lock'), 'Yes');
    await page.waitForTimeout(700);
    assert.equal(await sim(() => window.sim.connects), 1);
    const ops = await sim(() => window.sim.writes.map(w => Protocol.hex(w)));
    assert.ok(ops.length > 6, 'connection checks are running');
    const allowed = await sim(() => Object.values(Protocol.REQUESTS).map(v => Protocol.hex(Protocol.encode(v.op, v.payload))));
    assert.ok(ops.every(o => allowed.includes(o)), 'only read requests are sent');
  });
  await test('reconnects after a drop, including failed attempts, with no duplicate handling', {}, async ({ page, text, until, sim }) => {
    await page.click('#connect'); await until('media', /photos/);
    await sim(() => { window.sim.failConnects = 2; window.sim.drop(); });
    await until('drops', /1/); await until('state', /^Connected$/);
    await page.waitForTimeout(150);
    await sim(() => window.sim.send(0x73, [2, 0, 1]));
    assert.equal(await text('drops'), '1');
    assert.equal((await text('log')).match(/EVENT photo taken/g).length, 1);
    assert.equal(await sim(() => window.sim.connects), 4);
  });
  await test('notices a silent link and reconnects', {}, async ({ page, until, sim }) => {
    await page.click('#connect'); await until('media', /photos/);
    await sim(() => { window.sim.mute = true; });
    await until('log', /stopped answering/);
    await sim(() => { window.sim.mute = false; });
    await until('drops', /1/); await until('state', /^Connected$/);
  });
  await test('Disconnect stays disconnected, then Connect works again', {}, async ({ page, text, until, sim }) => {
    await page.click('#connect'); await until('media', /photos/);
    await page.click('#disconnect'); await page.waitForTimeout(300);
    assert.equal(await text('state'), 'Not connected');
    assert.equal(await sim(() => window.sim.connects), 1);
    await page.click('#connect'); await until('state', /^Connected$/);
    assert.equal(await text('drops'), '0');
  });
  await test('Disconnect during a retry wait, then Connect at once', {}, async ({ page, until, sim }) => {
    await sim(() => { window.sim.failConnects = 1; TIMING.backoff = [400]; });
    await page.click('#connect'); await until('state', /Trying again/);
    await page.click('#disconnect'); await page.click('#connect');
    await until('state', /^Connected$/);
  });
  await test('resumes after a reload only if it was connected', {}, async ({ page, until, sim }) => {
    assert.equal(await sim(() => window.resumeGlasses()), false);
    await page.click('#connect'); await until('media', /photos/); await page.reload();
    assert.equal(await sim(() => window.resumeGlasses()), true); await until('state', /^Connected$/);
    await page.click('#disconnect'); await page.reload();
    assert.equal(await sim(() => window.resumeGlasses()), false);
  });
  await test('locked firmware is explained', { locked: true }, async ({ page, text, until }) => {
    await page.click('#connect'); await until('lock', /locked/);
    assert.match(await text('detail'), /Open HeyCyan/);
  });
  await test('unknown glasses stay connected and nothing is written', { unknown: true }, async ({ page, text, until, sim }) => {
    await page.click('#connect'); await until('protocol', /Not found/);
    await page.waitForTimeout(400);
    assert.match(await text('state'), /not a known protocol/);
    assert.equal(await text('btFw'), 'SIM_1.00.01');
    assert.equal(await sim(() => window.sim.writes.length), 0);
    assert.equal(await sim(() => window.sim.connects), 1);
  });
  await test('log shows gestures and unknown events, and hides private data', {}, async ({ page, text, until, sim }) => {
    await page.click('#connect'); await until('media', /photos/);
    await page.click('text="Swipe forward"'); await until('log', /NOW: Swipe forward/);
    await sim(() => { const s = window.sim; s.send(0x73, [0x55, 9]); s.other([1, 2, 3]); s.send(0x59, [0xde, 0xad]); s.send(0x41, [2, 1, 4, 1, 1, 0, 8, 0, 0x41, 0x42]); });
    const log = await text('log');
    assert.match(log, /NOW: Swipe forward[\s\S]*UNKNOWN event[\s\S]*channel 0000ae02: 01 02 03/);
    assert.match(log, /hotspot details \(withheld\)/);
    assert.ok(!/1A2B|SECRET|de ad/.test(log)); assert.match(log, /M99_xxxx/);
  });
  const quick = async page => { await page.addInitScript(() => { window.GLASSES_LINK_LISTEN = 300; }); await page.reload(); };
  const box = (page, n) => page.locator('#gestures button', { hasText: n }).textContent();
  await test('each control shows what it triggered, and keeps it after a reload', {}, async ({ page, text, until, sim }) => {
    await quick(page);
    await page.click('text="Tap"'); assert.match(await box(page, 'Triple tap'), /Not tested/); await until('gestures', /TapConnect the glasses first/);
    await page.click('#connect'); await until('media', /photos/);
    const run = async (name, act, want) => { await page.click(`text="${name}"`); await page.waitForFunction(n => document.getElementById('gestures').textContent.includes(n + 'NOW'), name); await sim(act); await until('log', new RegExp(`RESULT ${name}: ${want}`)); };
    await run('Left button', () => { window.sim.send(0x73, [5, 50, 0]); window.sim.send(0x73, [2, 0, 1]); window.sim.photos++; }, 'photo taken \\(02\\), photos 5 → 6');
    await run('Swipe forward', () => { window.sim.volume = 8; }, 'music volume 7 → 8');
    await run('Swipe back', () => window.sim.send(0x73, [5, 50, 0]), 'nothing detected');
    await run('Bottom switch', () => window.sim.drop(), 'connection dropped');
    await until('state', /^Connected$/);
    assert.equal(await text('tested'), '4 of 9 tested'); assert.equal(await page.getAttribute('#mediaKeys', 'aria-pressed'), 'true');
    const copied = await page.evaluate(async () => { let t; navigator.clipboard.writeText = async x => { t = x; }; await document.getElementById('copy').onclick(); return t; });
    assert.match(copied, /^Glasses Link version \d+\nConnected\n[^]*Swipe forward: music volume 7 → 8\nSwipe back: nothing detected/);
    await page.reload(); assert.equal(await text('tested'), '4 of 9 tested'); assert.match(await box(page, 'Left button'), /photo taken/);
  });
  await test('a reading the glasses do not support is skipped, not repeated', { noVolume: true }, async ({ page, until, sim }) => {
    await quick(page); await page.click('#connect'); await until('media', /photos/);
    for (const n of ['Tap', 'Double tap']) { await page.click(`text="${n}"`); await until('log', new RegExp(`RESULT ${n}: nothing`)); }
    assert.equal(await sim(() => window.sim.writes.filter(w => w[1] === 0x51).length), 1);
  });
  const fs = require('fs');
  const source = fs.readFileSync(path.resolve(__dirname, '../app/glasses-link.html'), 'utf8');
  const next = (v, edit = x => x) => edit(source.replace(/(name="version" content=")\d+/, `$1${v}`));
  const serve = async (page, gh) => {
    await page.addInitScript(() => { window.GLASSES_LINK_UPDATE_URL = 'https://updates.test/page'; });
    await page.route('https://updates.test/**', r => { gh.calls = (gh.calls || 0) + 1; return r.fulfill({ status: gh.status || 200, body: gh.html, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-ratelimit-reset', ...gh.headers } }); });
    await page.reload();
    await page.evaluate(() => { TIMING.updateGap = 0; });
  };
  await test('updates while connected: same connection, log and results, no doubled handling', {}, async ({ page, text, until, sim }) => {
    await quick(page); const gh = { html: source }; await serve(page, gh); await until('updates', /Up to date/);
    await page.click('#connect'); await until('media', /photos/);
    await page.click('text="Left button"'); await until('gestures', /NOW/); await sim(() => window.sim.send(0x73, [2, 0, 1]));
    gh.html = next(901, x => x.replace("'Bottom switch'];", "'Bottom switch', 'Brand new'];").replace('--bg: light-dark(#f4f5f3', '--bg: light-dark(#123456'));
    await sim(() => Core.check()); await until('updates', /waiting for the control test/);
    await until('log', /RESULT Left button/); await sim(() => Core.check());
    await until('version', /901/); await until('media', /5 photos/);
    assert.match(await text('log'), /Updated to version 901 without disconnecting/);
    assert.match(await text('log'), /Chosen: M99_xxxx/);
    assert.match(await text('gestures'), /Left buttonphoto taken[^]*Brand new/);
    assert.equal(await sim(() => window.sim.connects), 1); assert.equal(await text('drops'), '0');
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(18, 52, 86)');
    await page.click('#clear'); await sim(() => window.sim.send(0x73, [3, 1]));
    assert.equal((await text('log')).match(/EVENT AI button/g).length, 1);
    const before = await sim(() => window.sim.writes.length); await page.waitForTimeout(550);
    const sent = await sim(() => window.sim.writes.length) - before; assert.ok(sent >= 3 && sent <= 6, `one set of checks, saw ${sent}`);
    await page.click('#disconnect'); assert.equal(await text('state'), 'Not connected');
    await page.click('#connect'); await until('state', /^Connected$/);
  });
  await test('a faulty update is rolled back while connected', {}, async ({ page, text, until, sim }) => {
    const gh = { html: source }; await serve(page, gh); await page.waitForFunction(() => /Up to date/.test(Core.note) && !Core.checking);
    await page.click('#connect'); await until('media', /photos/);
    for (const [v, bad] of [[902, "$('nothing-here').textContent = 1;"], [903, 'const = ;']]) {
      gh.html = next(v, x => x.replace("  link.lines.forEach(addLine);", '  ' + bad));
      await sim(() => Core.check()); await until('updates', new RegExp(`Version ${v} is faulty`));
    }
    await until('media', /photos/); assert.equal(await text('state'), 'Connected'); assert.match(await text('version'), /version \d+$/);
    assert.equal(await sim(() => window.sim.connects), 1);
    gh.html = source.slice(0, 5000); await sim(() => Core.check()); await until('updates', /incomplete/);
    gh.html = next(1); await sim(() => Core.check()); await until('updates', /Up to date/);
  }, true);
  await test('an update to the connection code reloads the page, once', {}, async ({ page, sim }) => {
    const gh = { html: source }; await serve(page, gh); await page.waitForFunction(() => /Up to date/.test(Core.note) && !Core.checking);
    gh.html = next(904, x => x.replace('/* ========== CORE', '/* changed ========== CORE'));
    await Promise.all([page.waitForNavigation(), sim(() => { Core.check(); })]);
    await page.waitForTimeout(200); assert.match(await page.textContent('#log'), /changes the connection itself/);
  });
  await test('says why updates are unavailable, and backs off when limited', {}, async ({ page, until, sim }) => {
    const gh = { status: 404, html: '' }; await serve(page, gh); await sim(() => Core.check()); await until('updates', /repo is private/);
    gh.status = 403; gh.headers = { 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 600) };
    await sim(() => Core.check()); await until('updates', /60 checks an hour/);
    const n = gh.calls; await sim(() => Core.check()); assert.equal(gh.calls, n);
  });
  await test('dangerous commands are blocked in the core as well', {}, async ({ page, until }) => {
    await page.click('#connect'); await until('media', /photos/);
    const r = await page.evaluate(() => [[1, []], [6, []], [0xfc, []], [0x72, []], [0x41, [2, 1, 5]], [0x41, [2, 1, 10]], [0x41, [2, 1, 14]], [0x41, [2, 1, 15]], [0x41, [1, 4]], [0x42, [0, 0]]].map(([o, p]) => forbidden(Protocol.encode(o, p))));
    assert.deepEqual(r, [...Array(9).fill(true), false]);
  });
  await test('media control listener turns on and off', {}, async ({ page, text }) => {
    await page.click('#mediaKeys'); await page.waitForFunction(() => /Listening for/.test(document.getElementById('log').textContent));
    await page.click('#mediaKeys'); assert.match(await text('log'), /Stopped listening/);
  });
  for (const [name, fail, want] of [
    ['closed list', ['User cancelled the requestDevice() chooser.', 'NotFoundError'], /No glasses chosen/],
    ['browser with Bluetooth switched off', ['Web Bluetooth API globally disabled.', 'NotFoundError'], /switched off\. Use the Glasses Link app/],
    ['embedded preview', ['Access to the feature "bluetooth" is disallowed by permissions policy.', 'SecurityError'], /preview blocks Bluetooth/],
    ['embedded preview, other wording', ['Access to the feature "bluetooth" is disabled by permission policy.', 'SecurityError'], /preview blocks Bluetooth/],
    ['no adapter', ['Bluetooth adapter not available.', 'NotFoundError'], /No working Bluetooth/],
  ]) await test(`explains: ${name}`, { fail }, async ({ page, text }) => {
    await page.click('#connect'); await page.waitForFunction(() => document.getElementById('state').dataset.kind === 'bad');
    assert.match(await text('detail'), want); assert.ok((await text('log')).includes(fail[0]));
    assert.equal(await page.isDisabled('#connect'), false);
  });
  await test('browser without Bluetooth', { none: true }, async ({ page, text }) => {
    assert.match(await text('state'), /cannot use Bluetooth/);
    assert.equal(await page.isDisabled('#connect'), true);
  });
  await test('opened as a local file, the page is a secure context', {}, async ({ page }) => {
    assert.equal(await page.evaluate(() => isSecureContext), true);
  });
  if (process.env.SHOT) for (const [w, scheme] of [[1100, 'light'], [390, 'dark']]) {
    const page = await browser.newPage({ viewport: { width: w, height: 1000 }, colorScheme: scheme });
    await page.addInitScript(simulate, {}); await page.goto(url); await page.click('#connect');
    await page.waitForFunction(() => /photos/.test(document.getElementById('media').textContent));
  await page.click('text="Swipe forward"'); await page.waitForTimeout(400);
    console.log(w, 'overflow', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    await page.screenshot({ path: `${process.env.SHOT}/${w}.png`, fullPage: true });
  }
  await browser.close();
  console.log(`${passed} passed, ${errors.length} problems`);
  if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
})();
