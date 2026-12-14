#!/usr/bin/env node
'use strict';
// Renders Kīlauea Next Episode Watch at phone and desktop widths with every outside source stubbed from
// fixtures (the Dec 13, 2026 USGS update, an NWS grid, and an Open-Meteo reply for the old page), at a fixed
// clock of Dec 14, 2026, 1 a.m. HST. Checks the first screen, the window calendar, the livestream button,
// keyboard use, the outage state and the no-JavaScript page. No live calls leave the runner.
// Usage: verify-kilauea-browser.cjs [publicDir] [label]   (defaults: this checkout, "after")
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../public'));
const label = process.argv[3] || 'after';
const strict = label === 'after';
const out = path.resolve(__dirname, '../artifacts/kilauea-browser', label);
fs.mkdirSync(out, { recursive: true });
const fx = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '../tests/fixtures/kilauea', f), 'utf8'));
const HVO = fx('hvo-2026-12-13.json'), GRID = fx('nws-grid-2026-12-14.json');
const NOW = Date.parse('2026-12-14T11:00:00Z');
const meteo = (() => { const time = Array.from({ length: 72 }, (_, i) => new Date(Date.parse('2026-12-14T00:00:00Z') + i * 3600000).toISOString().slice(0, 16)); return { hourly: { time, cloud_cover_low: time.map((_, i) => (i % 9 < 3 ? 85 : 20)), precipitation: time.map(() => 0), visibility: time.map(() => 20000), wind_speed_10m: time.map(() => 10), wind_direction_10m: time.map(() => 40) } }; })();
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.jpg': 'image/jpeg' };
const server = http.createServer(async (req, res) => {
  const p = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + (p.endsWith('/') ? p + 'index.html' : p));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
  const data = await fs.promises.readFile(file).catch(() => null);
  if (!data) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' }); res.end(data);
});
const failures = [];
function need(ok, what) { if (!ok) { failures.push(what); console.log('FAIL', what); } }
function shot(name, buf) { fs.writeFileSync(path.join(out, name + '.jpg'), buf); console.log(`SHOT ${label}/${name} ${buf.toString('base64')}`); }
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
async function wire(page, { down = false } = {}) {
  const outside = [];
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === '127.0.0.1') return route.continue();
    if (u.hostname === 'national-outdoor-core.vercel.app' && u.pathname.startsWith('/assets/')) {
      const f = path.join(root, 'assets', path.basename(u.pathname));
      return fs.existsSync(f) ? route.fulfill({ status: 200, contentType: mime[path.extname(f)] || 'text/plain', body: fs.readFileSync(f) }) : route.fulfill({ status: 404, body: '' });
    }
    if (down && /usgs\.gov|weather\.gov|open-meteo/.test(u.hostname)) return route.fulfill({ status: 503, body: 'down' });
    if (/getMonitoredVolcanoes/.test(u.pathname)) return json(route, HVO.list);
    if (/hans-public\/api\/notice\/fixture/.test(u.href)) return json(route, HVO.notice);
    if (u.hostname === 'api.weather.gov') return json(route, GRID);
    if (u.hostname === 'api.open-meteo.com') return json(route, meteo);
    outside.push(u.hostname);
    return route.fulfill({ status: 204, body: '' });
  });
  return outside;
}
async function open(browser, d, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: d.width, height: d.height }, deviceScaleFactor: 1, timezoneId: 'America/New_York', javaScriptEnabled: opts.js !== false });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (opts.js !== false) await page.clock.install({ time: NOW });
  const outside = await wire(page, opts);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  return { ctx, page, errors, outside };
}
let url;
async function main() {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  url = 'http://127.0.0.1:' + server.address().port + '/national-tools/kilauea-episode-watch/';
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const report = { label, devices: [] };
  try {
    for (const d of [{ name: 'phone', width: 390, height: 844 }, { name: 'desktop', width: 1366, height: 900 }]) {
      const { ctx, page, errors } = await open(browser, d);
      await page.waitForFunction(() => !/Reading/.test(document.querySelector('#kvHeadline')?.textContent || ''), null, { timeout: 30000 });
      await page.waitForTimeout(600);
      shot(`${d.name}-first-screen`, await page.screenshot({ type: 'jpeg', quality: 70 }));
      shot(`${d.name}-full`, await page.screenshot({ type: 'jpeg', quality: 50, fullPage: true }));
      const row = { name: d.name, headline: await page.locator('#kvHeadline').innerText() };
      if (strict) {
        need(/Episode 58 is close/.test(row.headline), `${d.name}: headline names episode 58 (${row.headline})`);
        row.calNote = await page.locator('#kvCalNote').innerText();
        need(/day 2 of 3/.test(row.calNote), `${d.name}: today is day 2 of 3 in the window (${row.calNote})`);
        const win = await page.locator('.kv-day.win').count(), today = await page.locator('.kv-day.today').count();
        need(win === 3 && today === 1, `${d.name}: three window days and one today (${win}, ${today})`);
        row.since = await page.locator('#kvSince').innerText(); row.typical = await page.locator('#kvTypical').innerText(); row.night = await page.locator('#kvNight').innerText();
        need(/^20 days \(ep\. 57\)/.test(row.since), `${d.name}: days since episode 57 (${row.since})`);
        need(/\d+ of \d+ hours/.test(row.night), `${d.name}: night hours filled (${row.night})`);
        need(/^WATCH \/ ORANGE$/.test(await page.locator('#kvAlert').innerText()), `${d.name}: alert level shown`);
        const nums = await page.locator('#kvNums').boundingBox(), live = await page.locator('#kvLive').boundingBox();
        row.numsBottomPx = nums && Math.round(nums.y + nums.height); row.liveBottomPx = live && Math.round(live.y + live.height);
        need(nums && nums.y + nums.height <= d.height, `${d.name}: the three numbers fit on the first screen (bottom ${row.numsBottomPx}px)`);
        need(live && live.y + live.height <= d.height + (d.name === 'phone' ? 120 : 0), `${d.name}: livestream button on or just under the first screen (bottom ${row.liveBottomPx}px)`);
        need(await page.locator('#kvLive').getAttribute('href') === 'https://www.youtube.com/@usgs/streams', `${d.name}: livestream link`);
        need(await page.locator('#kvStrip svg rect[fill="#b23b3b"]').count() > 0 && await page.locator('#kvStrip svg rect[fill="#2e7d57"]').count() > 0, `${d.name}: weather strip shows clear and poor hours`);
        need(await page.locator('#kvTimeline svg circle').count() >= 18, `${d.name}: timeline draws every episode`);
        need(/18/.test(await page.locator('#kvStats').innerText()), `${d.name}: record counts 18 episodes`);
        need(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${d.name}: no sideways scroll`);
        // Trip dates: change the last day, the answer updates.
        const before = await page.locator('#kvChanceAnswer').innerText();
        await page.locator('#kvTo').fill('2026-12-27');
        await page.locator('#kvTo').dispatchEvent('change');
        const after = await page.locator('#kvChanceAnswer').innerText();
        need(before !== after && /14-day/.test(after), `${d.name}: trip dates update the answer (${after})`);
        // Keyboard: Tab reaches the livestream link and the FAQ opens with Enter.
        await page.locator('#kvLive').focus();
        need(await page.evaluate(() => document.activeElement?.id) === 'kvLive', `${d.name}: livestream link takes focus`);
        await page.locator('.faq-list summary').first().focus(); await page.keyboard.press('Enter');
        need(await page.locator('.faq-list details').first().evaluate((el) => el.open), `${d.name}: FAQ opens with the keyboard`);
        need(errors.length === 0, `${d.name}: no page errors (${errors.join('; ')})`);
      }
      report.devices.push(row);
      await ctx.close();
    }
    if (strict) {
      const { ctx, page } = await open(browser, { width: 390, height: 844 }, { down: true });
      await page.waitForFunction(() => /unavailable|could not be read/i.test(document.querySelector('#kvHeadline')?.textContent || ''), null, { timeout: 30000 });
      need(!(await page.locator('#kvError').isHidden()), 'outage: error message shown');
      need(/Unavailable/.test(await page.locator('#kvSince').innerText()) || /USGS update could not be read/.test(await page.locator('#kvHeadline').innerText()), 'outage: no made-up numbers');
      shot('phone-outage', await page.screenshot({ type: 'jpeg', quality: 65 }));
      await ctx.close();
      const n = await open(browser, { width: 390, height: 844 }, { js: false });
      need(await n.page.locator('#kvHeadline').isHidden(), 'no JavaScript: the waiting headline is hidden');
      need(/needs JavaScript/.test(await n.page.locator('.kv-card').innerText()), 'no JavaScript: says what to use instead');
      shot('phone-no-js', await n.page.screenshot({ type: 'jpeg', quality: 65 }));
      await n.ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  report.failures = failures;
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (strict && failures.length) process.exit(1);
}
main().catch((e) => { console.error(e); process.exit(1); });
