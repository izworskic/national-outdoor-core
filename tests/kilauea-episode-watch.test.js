const test = require('node:test');
const assert = require('node:assert/strict');

let E, H;
test.before(async () => { E = await import('../lib/kilauea-episode-watch.mjs'); H = await import('../lib/kilauea-history.mjs'); });

const wrap = (summary) => `<center><b>HAWAIIAN VOLCANO OBSERVATORY DAILY UPDATE</b></center><b>KILAUEA</b> (VNUM #332010)<br/>Current Aviation Color Code: YELLOW<br/><span name="synopsis"><b>Summary:</b> ${summary}</span><br/><p><strong>Overview:</strong></p><p>More.</p>`;
const ISSUED = '2026-10-22T20:00:21Z';
const NOW = Date.parse('2026-10-23T00:00:00Z'); // 2 pm HST Oct 22

test('parses the real October 22 update: paused, episode 56 window Oct 29 to Nov 5', () => {
  const p = E.parseHvo(wrap("The Halema'uma'u eruption of Kīlauea is currently paused after episode 55 fountaining ended on October 17. Summit reinflation continues today and the preliminary forecast for episode 56 fountaining is between October 29 and November 5, 2026."), ISSUED, { alert_level: 'ADVISORY', color_code: 'YELLOW' });
  assert.equal(p.status, 'PAUSED');
  assert.deepEqual(p.window, { start: '2026-10-29', end: '2026-11-05' });
  assert.equal(p.lastEpisode, 55);
  assert.equal(p.alertLevel, 'ADVISORY');
});

test('parses other phrasings: dashes, a day-name range, shared month, "likely between"', () => {
  assert.deepEqual(E.parseHvo(wrap('The eruption is paused. The preliminary forecast window for episode 47 is May 12 – May 17, 2026.'), '2026-05-08T20:00:00Z').window, { start: '2026-05-12', end: '2026-05-17' });
  assert.deepEqual(E.parseHvo(wrap('The eruption is paused. Episode 48 will occur sometime between Sunday, May 24 and Wednesday, May 27.'), '2026-05-22T20:00:00Z').window, { start: '2026-05-24', end: '2026-05-27' });
  assert.deepEqual(E.parseHvo(wrap('Kīlauea volcano is not erupting. Another lava fountaining episode is likely between July 9 and 15.'), '2026-07-03T20:00:00Z').window, { start: '2026-07-09', end: '2026-07-15' });
});

test('a window that wraps the year is read into next year', () => {
  const p = E.parseHvo(wrap('The eruption is paused. Episode 60 is forecast between December 29 and January 4.'), '2026-12-26T20:00:00Z');
  assert.deepEqual(p.window, { start: '2026-12-29', end: '2027-01-04' });
});

test('status: precursor activity, fountaining now, and ended/paused are told apart', () => {
  assert.equal(E.parseHvo(wrap('Precursory overflows from the north vent continue for the third day.'), ISSUED).status, 'PRECURSOR');
  assert.equal(E.parseHvo(wrap('Episode 56 of the ongoing Halemaʻumaʻu eruption began at 3:19 AM HST and is currently fountaining from the north vent.'), ISSUED).status, 'ERUPTING');
  assert.equal(E.parseHvo(wrap('Episode 55 ended abruptly at 9:03 a.m. HST. The eruption is paused.'), ISSUED).status, 'PAUSED');
});

test('no window found means no invented window', () => {
  const p = E.parseHvo(wrap('The eruption is paused. Reinflation indicates another episode is likely but more data are needed to determine the forecast.'), ISSUED);
  assert.equal(p.window, null);
});

test('call: before the window is WAIT, near it is SOON, inside is SOON, after is OVERDUE', () => {
  const mk = (w, now) => E.decide({ hvo: { status: 'PAUSED', window: w, alertLevel: 'ADVISORY' }, cond: null, now: Date.parse(now) }).state;
  const W = { start: '2026-10-29', end: '2026-11-05' };
  assert.equal(mk(W, '2026-10-22T20:00:00Z'), 'WAIT');
  assert.equal(mk(W, '2026-10-26T20:00:00Z'), 'SOON');
  assert.equal(mk(W, '2026-10-31T20:00:00Z'), 'SOON');
  assert.equal(mk(W, '2026-11-07T20:00:00Z'), 'OVERDUE');
  assert.equal(mk(null, '2026-10-22T20:00:00Z'), 'NO_WINDOW');
});

test('call: fountaining is GO, and with no HVO data the answer is NO_DATA, never a guess', () => {
  assert.equal(E.decide({ hvo: { status: 'ERUPTING', window: null }, cond: null, now: NOW }).state, 'GO');
  assert.equal(E.decide({ hvo: null, cond: null, now: NOW }).state, 'NO_DATA');
});

test('hour rating: fog, rain and clear are told apart; gas flag follows south and southeast wind', () => {
  assert.equal(E.hourRating({ sky: 30, mm: 0, visM: 16000, fog: true }), 'POOR');
  assert.equal(E.hourRating({ sky: 30, mm: 1, visM: 16000 }), 'POOR');
  assert.equal(E.hourRating({ sky: 30, pop: 70, visM: 16000 }), 'POOR');
  assert.equal(E.hourRating({ sky: 30, mm: 0, visM: 1000 }), 'POOR');
  assert.equal(E.hourRating({ sky: 85, mm: 0, visM: 16000 }), 'FAIR');
  assert.equal(E.hourRating({ sky: 30, pop: 35, visM: 16000 }), 'FAIR');
  assert.equal(E.hourRating({ sky: 30, pop: 10, mm: 0, visM: 16000 }), 'GOOD');
  assert.equal(E.gasToward(150), true);
  assert.equal(E.gasToward(60), false);
});

test('NWS grid layers are spread over their hours, rain totals are split, units are converted', () => {
  const rows = E.gridHours({
    skyCover: { uom: 'wmoUnit:percent', values: [{ validTime: '2026-12-14T10:00:00+00:00/PT2H', value: 40 }, { validTime: '2026-12-14T12:00:00+00:00/PT1H', value: 90 }] },
    probabilityOfPrecipitation: { uom: 'wmoUnit:percent', values: [{ validTime: '2026-12-14T10:00:00+00:00/PT3H', value: 20 }] },
    quantitativePrecipitation: { uom: 'wmoUnit:mm', values: [{ validTime: '2026-12-14T10:00:00+00:00/PT3H', value: 1.2 }] },
    visibility: { uom: 'wmoUnit:m', values: [{ validTime: '2026-12-14T10:00:00+00:00/PT3H', value: 16093 }] },
    windSpeed: { uom: 'wmoUnit:km_h-1', values: [{ validTime: '2026-12-14T10:00:00+00:00/PT3H', value: 16.09 }] },
    windDirection: { uom: 'wmoUnit:degree_(angle)', values: [{ validTime: '2026-12-14T10:00:00+00:00/PT3H', value: 20 }] },
    weather: { values: [{ validTime: '2026-12-14T12:00:00+00:00/PT1H', value: [{ coverage: 'areas', weather: 'fog' }] }] }
  });
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((r) => r.sky), [40, 40, 90]);
  assert.ok(Math.abs(rows[0].mm - 0.4) < 1e-9);
  assert.equal(Math.round(rows[0].mph), 10);
  assert.deepEqual(rows.map((r) => r.fog), [false, false, true]);
  assert.equal(E.hourRating(rows[2]), 'POOR');
});

const DEC13 = wrap('Precursory activity for episode 58 began on December 8 and continues this morning. Forecast models indicate episode 58 is likely sometime between Dec. 13 and 15.')
  .replace('<p>More.</p>', '<p>Since the end of lava fountaining episode 57 on November 23, summit tiltmeters have recorded a typical post-fountaining recovery.</p><p>Summary of episode 57 ( Episode 57 Status Report ): Lava fountaining occurred between 12:15 a.m. and 6:00 a.m. on November 23, 2026. Maximum fountain heights were about 660 feet.</p>');

test('parses the real December 13 update: precursors, abbreviated month, next episode and the last episode times', () => {
  const p = E.parseHvo(DEC13, '2026-12-13T19:27:00Z', { alert_level: 'WATCH', color_code: 'ORANGE' });
  assert.equal(p.status, 'PRECURSOR');
  assert.deepEqual(p.window, { start: '2026-12-13', end: '2026-12-15' });
  assert.equal(p.nextEpisode, 58);
  assert.equal(p.lastEpisode, 57);
  assert.deepEqual(p.recent, { n: 57, start: '2026-11-23T00:15:00-10:00', end: '2026-11-23T06:00:00-10:00' });
  const c = E.decide({ hvo: p, cond: null, now: Date.parse('2026-12-14T11:00:00Z') });
  assert.equal(c.state, 'SOON');
  assert.equal(c.where, 'inside');
  assert.match(c.headline, /Episode 58 is close: the USGS expects it Dec 13 to Dec 15/);
});

test('abbreviated and full month names both read, and "June" is not cut to "Jun"', () => {
  assert.deepEqual(E.parseHvo(wrap('The eruption is paused. Episode 60 is likely between Sept. 7 and 13.'), '2026-09-03T20:00:00Z').window, { start: '2026-09-07', end: '2026-09-13' });
  assert.deepEqual(E.parseHvo(wrap('The eruption is paused. Episode 49 is likely between June 12 and June 16.'), '2026-06-08T20:00:00Z').window, { start: '2026-06-12', end: '2026-06-16' });
  assert.deepEqual(E.parseHvo(wrap('The eruption is paused. Episode 61 is likely between Dec. 29 and Jan. 4.'), '2026-12-26T20:00:00Z').window, { start: '2026-12-29', end: '2027-01-04' });
});

test('an episode that runs past midnight ends the next day', () => {
  const p = E.parseHvo(wrap('The eruption is paused after episode 59 ended.').replace('<p>More.</p>', '<p>Summary of episode 59: Lava fountaining occurred between 7:10 p.m. and 2:36 a.m. on January 3, 2027.</p>'), '2027-01-04T20:00:00Z');
  assert.deepEqual(p.recent, { n: 59, start: '2027-01-03T19:10:00-10:00', end: '2027-01-04T02:36:00-10:00' });
});

test('the record grows from the update only by the next episode number, never with a gap or a repeat', () => {
  const next = { n: 58, start: '2026-12-15T09:00:00-10:00', end: '2026-12-15T16:00:00-10:00' };
  assert.equal(E.mergeEpisodes(H.EPISODES, next).length, H.EPISODES.length + 1);
  assert.equal(E.mergeEpisodes(H.EPISODES, { ...next, n: 57 }).length, H.EPISODES.length);
  assert.equal(E.mergeEpisodes(H.EPISODES, { ...next, n: 60 }).length, H.EPISODES.length);
  assert.equal(E.mergeEpisodes(H.EPISODES, null).length, H.EPISODES.length);
});

test('buildEpisodeWatch degrades: weather down still gives the HVO answer; both down gives NO_DATA', async () => {
  const hvo = { status: 'PAUSED', summary: 'x', window: { start: '2026-10-29', end: '2026-11-05' }, lastEpisode: 55, alertLevel: 'ADVISORY', issued: ISSUED };
  const a = await E.buildEpisodeWatch(NOW, { hvo: async () => hvo, wx: async () => { throw new Error('down'); } });
  assert.equal(a.call.state, 'WAIT'); assert.ok(a.errors.weather); assert.equal(a.conditions, null);
  const b = await E.buildEpisodeWatch(NOW, { hvo: async () => { throw new Error('down'); }, wx: async () => { throw new Error('down'); } });
  assert.equal(b.call.state, 'NO_DATA');
});

test('history: 18 timed episodes, ends after starts, intervals match the dates', () => {
  assert.equal(H.EPISODES.length, 18);
  for (const e of H.EPISODES) assert.ok(Date.parse(e.end) > Date.parse(e.start), `ep ${e.n}`);
  const s = H.stats();
  assert.equal(s.intervals.length, 17);
  const e54 = s.intervals.find((i) => i.to === 55);
  assert.equal(e54.days, 52.7); // Aug 25 10:30 to Oct 17 03:19 HST
  assert.equal(s.intervals.find((i) => i.to === 57).days, 17.5); // Nov 5 12:10 to Nov 23 00:15 HST
  assert.ok(s.maxDurationHours <= 10 && s.minDurationHours >= 5);
  assert.equal(s.startHour.reduce((a, b) => a + b, 0), 18);
  assert.equal(s.first, 40); assert.equal(s.last, 57);
});

test('a missing episode never merges two gaps into one', () => {
  const eps = H.EPISODES.filter((e) => e.n !== 56);
  assert.ok(!H.stats(eps).intervals.some((i) => i.to === 57));
});

test('chance of an episode start grows with the length of the window and stays between 0 and 1', () => {
  const a = H.chanceInWindow(3).share, b = H.chanceInWindow(7).share, c = H.chanceInWindow(14).share;
  assert.ok(a > 0 && a < b && b < c && c <= 1);
  assert.ok(H.chanceInWindow(1).share < a);
});

test('payload carries the record and flags stale history when HVO is past the record', async () => {
  const hvo = { status: 'PAUSED', summary: 'x', window: null, lastEpisode: 59, issued: ISSUED };
  const p = await E.buildEpisodeWatch(NOW, { hvo: async () => hvo, wx: async () => [] });
  assert.equal(p.history.historyStale, true);
  assert.equal(p.history.daysSinceLast, null);
  assert.equal(p.history.knownMisses.length, 2);
});

test('the browser bundle is current and runs with a fake fetch, with no Node-only code', async () => {
  const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
  const B = await import('../scripts/build-kilauea-client.mjs');
  const onDisk = fs.readFileSync(path.join(__dirname, '../public/assets/kilauea-engine.js'), 'utf8');
  assert.equal(onDisk, B.bundle(), 'run: node scripts/build-kilauea-client.mjs');
  const notice = wrap("The Halema'uma'u eruption of Kīlauea is currently paused after episode 55 fountaining ended on October 17. The preliminary forecast for episode 56 fountaining is between October 29 and November 5, 2026.");
  const grid = { properties: {
    skyCover: { uom: 'wmoUnit:percent', values: [{ validTime: '2026-10-23T00:00:00+00:00/P3D', value: 20 }] },
    probabilityOfPrecipitation: { uom: 'wmoUnit:percent', values: [{ validTime: '2026-10-23T00:00:00+00:00/P3D', value: 5 }] },
    visibility: { uom: 'wmoUnit:m', values: [{ validTime: '2026-10-23T00:00:00+00:00/P3D', value: 16000 }] },
    windDirection: { uom: 'wmoUnit:degree_(angle)', values: [{ validTime: '2026-10-23T00:00:00+00:00/P3D', value: 60 }] } } };
  const calls = [];
  const fakeFetch = async (url, opts) => {
    calls.push({ url, headers: opts && opts.headers });
    const json = /getMonitoredVolcanoes/.test(url) ? [{ vnum: '332010', sent_utc: '2026-10-22 20:00:21', alert_level: 'ADVISORY', color_code: 'YELLOW', notice_data: 'https://volcanoes.usgs.gov/n', notice_url: 'https://u' }]
      : /volcanoes\.usgs\.gov\/n/.test(url) ? { notice_html: notice }
      : /api\.weather\.gov\/gridpoints/.test(url) ? grid : null;
    if (!json) throw new Error(`unexpected ${url}`);
    return { ok: true, json: async () => json };
  };
  const win = {};
  const ctx = vm.createContext({ window: win, fetch: fakeFetch, AbortController, URL, Date, Math, Number, JSON, Array, String, RegExp, Promise, setTimeout, clearTimeout, Intl });
  vm.runInContext(onDisk, ctx);
  const p = await win.KilaueaEngine.buildEpisodeWatch(Date.parse('2026-10-23T12:00:00Z'));
  assert.equal(p.call.state, 'WAIT');
  assert.equal(p.hvo.window.start, '2026-10-29');
  assert.equal(p.conditions.goodHours, p.conditions.hours.length);
  assert.ok(calls.length >= 3 && calls.every((c) => !c.headers), 'no custom headers, so no CORS preflight');
});

test('end to end on the Dec 13 USGS update and an NWS grid: window calendar data, live record, three weather ratings', async () => {
  const fs = require('node:fs'), path = require('node:path');
  const hvoFx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/kilauea/hvo-2026-12-13.json'), 'utf8'));
  const grid = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/kilauea/nws-grid-2026-12-14.json'), 'utf8'));
  const issued = '2026-12-13T19:27:00Z';
  const hvo = async () => ({ ...E.parseHvo(hvoFx.notice.notice_html, issued, hvoFx.list[0]), noticeUrl: hvoFx.list[0].notice_url });
  const p = await E.buildEpisodeWatch(Date.parse('2026-12-14T11:00:00Z'), { hvo, wx: async () => E.gridHours(grid.properties) });
  assert.equal(p.call.state, 'SOON');
  assert.equal(p.call.where, 'inside');
  assert.equal(p.call.nextEpisode, 58);
  assert.equal(p.history.historyStale, false);
  assert.equal(p.history.stats.last, 57);
  assert.ok(p.history.daysSinceLast > 20 && p.history.daysSinceLast < 22);
  assert.equal(p.conditions.hours.length, 36);
  assert.deepEqual([...new Set(p.conditions.hours.map((h) => h.rating))].sort(), ['FAIR', 'GOOD', 'POOR']);
  assert.ok(p.conditions.nightHours > 0);
  assert.equal(p.sources[1].name, 'National Weather Service forecast grid at Uēkahuna overlook');
  assert.ok(!JSON.stringify(p).includes('open-meteo'), 'no Open-Meteo anywhere in the payload');
});

test('page source: title, first-screen order, the three numbers and the livestream link, no Open-Meteo', () => {
  const fs = require('node:fs'), path = require('node:path');
  const src = fs.readFileSync(path.join(__dirname, '../scripts/generate-kilauea-episode-watch-page.mjs'), 'utf8');
  const title = /const title = '([^']+)'/.exec(src)[1], desc = /const description = "([^"]+)"/.exec(src)[1];
  assert.equal(title, 'Kīlauea Next Eruption: USGS Forecast Window | Chris Izworski');
  assert.ok([...title].length <= 60 && [...desc].length <= 158, `search lengths: title ${[...title].length}, description ${[...desc].length}`);
  const order = ['id="kvHeadline"', 'id="kvCal"', 'id="kvNums"', 'id="kvLive"', 'id="kvQuote"', 'id="kvStrip"', 'id="kvFrom"', 'id="kvTimeline"', 'id="kvMiss"', 'class="faq-list"', 'class="method-details"'];
  const at = order.map((k) => src.indexOf(k));
  assert.ok(at.every((i) => i > 0), `all present: ${order.filter((_, j) => at[j] < 0)}`);
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'first screen comes first, method last');
  assert.match(src, /href="https:\/\/www\.youtube\.com\/@usgs\/streams"/);
  assert.ok(!/open-meteo/i.test(src));
  const js = fs.readFileSync(path.join(__dirname, '../public/assets/kilauea-episode-watch.js'), 'utf8');
  assert.ok(!/open-meteo/i.test(js));
});

test('episodes kept from earlier updates carry the record forward, and the newest end still dates "since the last"', async () => {
  const e58 = { n: 58, start: '2026-12-15T09:00:00-10:00', end: '2026-12-15T15:00:00-10:00' };
  const e59 = { n: 59, start: '2027-01-02T08:00:00-10:00', end: '2027-01-02T14:30:00-10:00' };
  const hvo59 = async () => ({ status: 'PAUSED', summary: 'x', window: null, lastEpisode: 59, recent: e59, issued: '2027-01-03T20:00:00Z' });
  const now = Date.parse('2027-01-05T00:00:00Z');
  const withKnown = await E.buildEpisodeWatch(now, { hvo: hvo59, wx: async () => [], known: [e58] });
  assert.equal(withKnown.history.stats.last, 59);
  assert.equal(withKnown.history.historyStale, false);
  const fresh = await E.buildEpisodeWatch(now, { hvo: hvo59, wx: async () => [] });
  assert.equal(fresh.history.stats.last, 57, 'a gap is never bridged');
  assert.equal(fresh.history.historyStale, true);
  assert.equal(fresh.history.lastEpisodeNumber, 59);
  assert.ok(fresh.history.daysSinceLast > 1.9 && fresh.history.daysSinceLast < 2.1, 'days since the last episode come from the update itself');
});
