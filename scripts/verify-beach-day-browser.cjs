#!/usr/bin/env node
'use strict';
// Renders Big Island Beach Day at phone and desktop widths with every outside source stubbed: the API reply
// comes from tests/fixtures/hawaii/beach-day.json (made by scripts/make-beach-day-fixture.mjs), map tiles are
// blank and Leaflet is served from LEAFLET_DIR. Checks the first-screen answer, the beach list and map,
// filters, the day buttons, the outage state and sideways scroll. No live calls leave the runner.
// Usage: verify-beach-day-browser.cjs [publicDir] [label]   (defaults: this checkout, "after")
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../public'));
const label = process.argv[3] || 'after';
const strict = label === 'after';
const out = path.resolve(__dirname, '../artifacts/beach-day-browser', label);
fs.mkdirSync(out, { recursive: true });
const API = JSON.parse(fs.readFileSync(path.join(__dirname, '../tests/fixtures/hawaii/beach-day.json'), 'utf8'));
const NOW = Date.parse(API.updated) + 2 * 60000;
const LEAFLET = process.env.LEAFLET_DIR || '';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8sPfffwAJAwPmV2ypuQAAAABJRU5ErkJggg==', 'base64');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.jpg': 'image/jpeg' };
const server = http.createServer(async (req, res) => {
  const p = new URL(req.url, 'http://localhost').pathname;
  let file;
  if (p.startsWith('/vendor/leaflet/') && LEAFLET) file = path.join(LEAFLET, path.basename(p));
  else {
    file = path.resolve(root, '.' + (p.endsWith('/') ? p + 'index.html' : p));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
  }
  const data = await fs.promises.readFile(file).catch(() => null);
  if (!data) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' }); res.end(data);
});
const failures = [];
function need(ok, what) { if (!ok) { failures.push(what); console.log('FAIL', what); } }
function shot(name, buf) { fs.writeFileSync(path.join(out, name + '.jpg'), buf); console.log(`SHOT ${label}/${name} ${buf.toString('base64')}`); }
async function wire(page, { down = false } = {}) {
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === '127.0.0.1') return route.continue();
    if (u.hostname === 'national-outdoor-core.vercel.app' && u.pathname.startsWith('/assets/')) {
      const f = path.join(root, 'assets', path.basename(u.pathname));
      return fs.existsSync(f) ? route.fulfill({ status: 200, contentType: mime[path.extname(f)] || 'text/plain', body: fs.readFileSync(f) }) : route.fulfill({ status: 404, body: '' });
    }
    if (u.hostname === 'national-outdoor-core.vercel.app' && u.pathname === '/api/big-island-beach-day') {
      return down ? route.fulfill({ status: 502, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: false, error: 'Live source unavailable' }) })
        : route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(API) });
    }
    if (u.hostname === 'tile.openstreetmap.org') return route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
    return route.fulfill({ status: 204, body: '' });
  });
}
let url;
async function open(browser, d, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: d.width, height: d.height }, deviceScaleFactor: 1, timezoneId: 'America/New_York' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: NOW });
  await wire(page, opts);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  return { ctx, page, errors };
}
async function main() {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  url = 'http://127.0.0.1:' + server.address().port + '/national-tools/big-island-beach-day/';
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const report = { label, devices: [] };
  try {
    for (const d of [{ name: 'phone', width: 390, height: 844 }, { name: 'desktop', width: 1366, height: 900 }]) {
      const { ctx, page, errors } = await open(browser, d);
      await page.waitForFunction(() => !/Reading|Updating/.test(document.querySelector('#bdHeadline')?.textContent || ''), null, { timeout: 30000 });
      await page.waitForTimeout(1200);
      shot(`${d.name}-first-screen`, await page.screenshot({ type: 'jpeg', quality: 70 }));
      shot(`${d.name}-full`, await page.screenshot({ type: 'jpeg', quality: 45, fullPage: true }));
      const row = { name: d.name, headline: await page.locator('#bdHeadline').innerText() };
      if (strict) {
        need(/^Spencer Beach Park is your best swim beach/.test(row.headline), `${d.name}: answer names Spencer (${row.headline})`);
        const act = await page.locator('#bdActions a').first().boundingBox();
        row.actionsBottomPx = act && Math.round(act.y + act.height);
        need(act && act.y + act.height <= d.height, `${d.name}: Directions button on the first screen (bottom ${row.actionsBottomPx}px)`);
        need(/google\.com\/maps/.test(await page.locator('#bdActions a').first().getAttribute('href')), `${d.name}: Directions opens a map`);
        need(await page.locator('#bdActions a').nth(1).getAttribute('href') === '/big-island-snorkel/?spot=spencer&day=2026-10-22', `${d.name}: snorkel link carries the beach and day`);
        need(await page.locator('#bdFacts div').count() === 4, `${d.name}: four facts under the answer`);
        need(await page.locator('#bdBeaches .bd-beach').count() === 16, `${d.name}: all 16 beaches listed`);
        need(await page.locator('#bdBeaches .bd-beach').first().getAttribute('id') === 'bd-spencer', `${d.name}: Spencer first in the list`);
        need(await page.locator('#bdBeaches .bd-beach').last().getAttribute('data-call') === 'ROUGH', `${d.name}: rough beaches last`);
        row.pins = await page.locator('#bdMap .leaflet-interactive').count();
        need(row.pins === 16, `${d.name}: 16 pins on the map (${row.pins})`);
        await page.locator('.bd-filter[data-filter="kids"]').click();
        row.kids = await page.locator('#bdBeaches .bd-beach').count();
        need(row.kids > 0 && row.kids < 16, `${d.name}: kids filter narrows the list (${row.kids})`);
        await page.locator('.bd-filter[data-filter="kids"]').click();
        await page.locator('#bdBase').selectOption('hilo');
        row.withBase = await page.locator('#bdBeaches .bd-beach').first().innerText();
        need(/\d+ mi/.test(row.withBase), `${d.name}: distances show once a base is chosen`);
        await page.locator('#bdBase').selectOption('');
        await page.locator('.bd-day').nth(1).click();
        row.dayTwo = await page.locator('#bdHeadline').innerText();
        need(/Punaluʻu/.test(row.dayTwo), `${d.name}: day two names Punaluʻu, the only calm coast (${row.dayTwo})`);
        need(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${d.name}: no sideways scroll`);
        need(errors.length === 0, `${d.name}: no page errors (${errors.join('; ')})`);
      }
      report.devices.push(row);
      await ctx.close();
    }
    if (strict) {
      const { ctx, page } = await open(browser, { width: 390, height: 844 }, { down: true });
      await page.waitForFunction(() => /Could not load/.test(document.querySelector('#bdHeadline')?.textContent || ''), null, { timeout: 30000 });
      need(!(await page.locator('#bdError').isHidden()), 'outage: error message shown');
      need(await page.locator('#bdBeaches .bd-beach').count() === 0, 'outage: no beach calls shown');
      shot('phone-outage', await page.screenshot({ type: 'jpeg', quality: 65 }));
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ ...report, failures }, null, 2));
  console.log('REPORT ' + JSON.stringify({ ...report, failures }));
  if (failures.length) process.exit(1);
}
main().catch((e) => { console.error(e); process.exit(1); });
