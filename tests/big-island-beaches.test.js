const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const B = require('../public/assets/big-island-beaches.js');
const API = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/hawaii/beach-day.json'), 'utf8'));
let E;
test.before(async () => { E = await import('../lib/big-island-coast.mjs'); });

test('every beach belongs to a Beach Day coast, has a unique id and sits on the island', () => {
  const coasts = new Set(E.COASTS.map((c) => c.id));
  const ids = new Set();
  for (const b of B.BEACHES) {
    assert.ok(coasts.has(b.coast), b.id);
    assert.ok(!ids.has(b.id), b.id); ids.add(b.id);
    assert.match(b.id, /^[a-z]+$/);
    assert.ok(b.lat > 18.9 && b.lat < 20.3 && b.lon > -156.1 && b.lon < -154.8, b.id);
    assert.ok(['sheltered', 'partial', 'open'].includes(b.shelter), b.id);
    assert.equal(typeof b.lifeguard, 'boolean');
  }
  assert.equal(B.BEACHES.length, 16);
});

test('lifeguard flags match the county tower list (Sept 2026)', () => {
  const towers = ['spencer', 'hapuna', 'kua', 'laaloa', 'kahaluu', 'punaluu', 'pohoiki', 'onekahakaha', 'carlsmith', 'richardson', 'leleiwi'];
  assert.deepEqual(B.BEACHES.filter((b) => b.lifeguard).map((b) => b.id).sort(), towers.sort());
});

test('a beach never gets a better call than its coast, and calm beaches come first', () => {
  const day = API.days[0];
  const ranked = B.rankBeaches(day);
  const coastState = new Map(day.coasts.map((c) => [c.id, c.decision.state]));
  for (const b of ranked) assert.equal(b.state, coastState.get(b.coast));
  for (let i = 1; i < ranked.length; i++) assert.ok(B.RANK[ranked[i - 1].state] <= B.RANK[ranked[i].state]);
  assert.equal(ranked[0].id, 'spencer', 'sheltered and lifeguarded beats open on the same calm coast');
  assert.match(B.pickLine(ranked).text, /^Spencer Beach Park is your best swim beach/);
});

test('filters and a base narrow and reorder the list', () => {
  const day = API.days[0];
  const kids = B.rankBeaches(day, { kids: true });
  assert.ok(kids.length > 0 && kids.every((b) => b.kids));
  assert.ok(B.rankBeaches(day, { snorkel: true }).every((b) => b.snorkel));
  const hilo = B.rankBeaches(day, { base: 'hilo' });
  assert.ok(hilo.every((b) => Number.isFinite(b.miles)));
  assert.deepEqual(B.rankBeaches({ coasts: [] }, {}).map((b) => b.state)[0], 'NO_DATA');
  assert.match(B.pickLine([]).text, /No beach matches/);
});

test('a rough day says so instead of naming a beach to swim', () => {
  const rough = { coasts: E.COASTS.map((c) => ({ id: c.id, name: c.name, decision: { state: 'ROUGH' } })) };
  assert.match(B.pickLine(B.rankBeaches(rough)).text, /Every coast is rough/);
});

test('page: title and description fit search limits, answer and beach list come before the coast cards', () => {
  const src = fs.readFileSync(path.join(__dirname, '../scripts/generate-big-island-beach-day-page.mjs'), 'utf8');
  const title = /const title = '([^']+)'/.exec(src)[1];
  const description = /const description = '([^']+)'/.exec(src)[1];
  assert.ok([...title].length <= 60, title);
  assert.ok([...description].length <= 158, description);
  const order = ['id="bdHeadline"', 'id="bdBeaches"', 'id="bdCoasts"', 'id="coast-hours"', 'id="bdMethodHead"'].map((s) => src.indexOf(s));
  assert.ok(order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), order.join(','));
  assert.ok(src.indexOf('big-island-beaches.js') < src.indexOf('assets/big-island-beach-day.js'));
});

test('page: the beach list is in the HTML for visitors without scripts, with directions links', () => {
  const html = fs.readFileSync(path.join(__dirname, '../public/national-tools/big-island-beach-day/index.html'), 'utf8');
  const list = /<ol id="bdBeaches"[^>]*>([\s\S]*?)<\/ol>/.exec(html)[1];
  assert.equal((list.match(/class="bd-beach"/g) || []).length, 16);
  assert.equal((list.match(/google\.com\/maps\/search/g) || []).length, 16);
  assert.ok(!/Calm|Rough/.test(list), 'no stale calls in the static list');
  assert.match(html, /<noscript><p class="bd-mapnote">Today/);
});
