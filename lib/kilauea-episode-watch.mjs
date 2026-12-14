// Kīlauea Episode Watch: the USGS HVO daily update (status and forecast window), summit weather from the
// National Weather Service grid, and the 2026 episode record. Rules are published on the page and are unvalidated
// starting points. Runs in the visitor's browser (USGS and NWS both allow it), so it adds no server function and no cost.
// It must stay free of Node-only code: scripts/build-kilauea-client.mjs bundles it with kilauea-history.mjs.
import { EPISODES, KNOWN_MISSES, LONG_RUN, stats, chanceInWindow } from './kilauea-history.mjs';

const hstYmd = (ms) => new Date(ms - 10 * 3600000).toISOString().slice(0, 10);
const hstHour = (ms) => new Date(ms - 10 * 3600000).getUTCHours();
const addDaysYmd = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** Plain GET with a timeout and no custom headers, so a browser needs no CORS preflight. */
async function fetchWithTimeout(url, ms = 15000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(`${new URL(url).host} HTTP ${res.status}`);
    return res;
  } finally { clearTimeout(t); }
}

export const URLS = {
  list: 'https://volcanoes.usgs.gov/hans-public/api/volcano/getMonitoredVolcanoes',
  hvoPage: 'https://www.usgs.gov/volcanoes/kilauea/volcano-updates',
  nwsGrid: 'https://api.weather.gov/gridpoints/HFO/262,61',
  livestream: 'https://www.youtube.com/@usgs/streams',
  webcams: 'https://www.usgs.gov/volcanoes/kilauea/webcams',
  subscribe: 'https://volcanoes.usgs.gov/vns2/',
  npsEruption: 'https://www.nps.gov/havo/planyourvisit/eruption-viewing.htm',
  npsAir: 'https://www.nps.gov/havo/learn/nature/air-quality-alerts.htm'
};
export const VNUM = '332010';
export const OVERLOOK = { name: 'Uēkahuna overlook', lat: 19.4194, lon: -155.2886, elevFt: 3700 };
export const THRESHOLDS = {
  soonDays: 3, skyFair: 75, popPoor: 60, popFair: 30, visPoorM: 1500, visFairM: 5000, rainPoorMm: 0.5, rainFairMm: 0.1,
  gasFromMin: 100, gasFromMax: 210, hoursAhead: 36
};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Full names or HVO's abbreviations ("Dec. 13", "Sept. 7"). Full names first so "June" is not read as "Jun".
const MRE = [...MONTHS, 'Jan\\.?', 'Feb\\.?', 'Mar\\.?', 'Apr\\.?', 'Jun\\.?', 'Jul\\.?', 'Aug\\.?', 'Sept\\.?', 'Sep\\.?', 'Oct\\.?', 'Nov\\.?', 'Dec\\.?'].join('|');
const monthNum = (m) => MONTHS.findIndex((x) => x.slice(0, 3).toLowerCase() === String(m).slice(0, 3).toLowerCase()) + 1;
const clock = (t) => { const m = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?/i.exec(t); if (!m) return null; let h = Number(m[1]) % 12; if (m[3].toLowerCase() === 'p') h += 12; return `${String(h).padStart(2, '0')}:${m[2] || '00'}`; };
const DAYRE = '(?:(?:Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day,? )?';

const plain = (html) => String(html || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim();

/** Read one HVO daily update. Returns structure plus HVO's own summary words, which the page always shows. */
export function parseHvo(noticeHtml, issuedIso, alert = {}) {
  const text = plain(noticeHtml);
  const sm = /Summary:\s*(.*?)\s*(?:Overview:|Summit Observations:|$)/.exec(text);
  const body = text.replace(/^.*?Aviation Color Code:\s*\w+\s*/i, '');
  const summary = (sm ? sm[1] : body.slice(0, 500)).replace(/(?<=\d)(st|nd|rd|th)\b/g, '').trim();
  const s = summary.toLowerCase();
  let status = 'UNKNOWN';
  if (/precursory|overflow/.test(s) && !/ended/.test(s.split('precursory')[0] || '')) status = 'PRECURSOR';
  if (/\bpaused\b|not erupting/.test(s) && !/precursory (activity|overflow|lava)/.test(s)) status = 'PAUSED';
  if (status === 'UNKNOWN' && /(episode \d+[^.]{0,80}(began|is (currently )?(occurring|fountaining)|continues|ongoing)|lava fountaining (is )?(occurring|underway|continues))/.test(s) && !/\bended\b|has ended/.test(s)) status = 'ERUPTING';
  if (status === 'UNKNOWN' && /\berupting\b/.test(s)) status = 'ERUPTING';
  const issued = Date.parse(issuedIso);
  const year = Number.isFinite(issued) ? Number(hstYmd(issued).slice(0, 4)) : new Date().getUTCFullYear();
  const today = Number.isFinite(issued) ? hstYmd(issued) : hstYmd(Date.now());
  let window = null;
  const re = new RegExp(`(?:between|from|window[^.]{0,40}?\\bis|window[^.]{0,30}?:)\\s*(?:today,? )?${DAYRE}(${MRE}) (\\d{1,2})\\s*(?:and|to|-|–|through)\\s*(?:${DAYRE}(${MRE}) (\\d{1,2})|(\\d{1,2})\\b(?! ?[ap]\\.?m))`, 'i');
  const w = re.exec(summary);
  if (w) {
    const ma = monthNum(w[1]), da = Number(w[2]);
    const mb = w[3] ? monthNum(w[3]) : ma, db = Number(w[4] || w[5]);
    const ymd = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    let y = year;
    let a = ymd(y, ma, da);
    if (a < addDaysYmd(today, -3)) { y += 1; a = ymd(y, ma, da); }
    let b = ymd(y, mb, db);
    if (b < a) b = ymd(y + 1, mb, db);
    window = { start: a, end: b };
  }
  const lastEnded = /episode (\d+)[^.]{0,40}?\bended\b/i.exec(summary) || /after episode (\d+)/i.exec(summary) || /end of (?:lava fountaining )?episode (\d+)/i.exec(text);
  const next = /(?:precursory activity for|forecast[^.]{0,40}?for|indicate) episode (\d+)/i.exec(summary) || /episode (\d+) (?:fountaining )?is likely/i.exec(summary);
  // "Summary of episode 57 (...): Lava fountaining occurred between 12:15 a.m. and 6:00 a.m. on November 23, 2026."
  let recent = null;
  const rs = new RegExp(`Summary of episode (\\d+)[^:]{0,80}:\\s*Lava fountaining occurred between ([\\d:]+ ?[ap]\\.?m\\.?) and ([\\d:]+ ?[ap]\\.?m\\.?) on (${MRE}) (\\d{1,2}),? (\\d{4})`, 'i').exec(text);
  if (rs) {
    const a = clock(rs[2]), b = clock(rs[3]);
    const day = `${rs[6]}-${String(monthNum(rs[4])).padStart(2, '0')}-${String(Number(rs[5])).padStart(2, '0')}`;
    if (a && b) recent = { n: Number(rs[1]), start: `${day}T${a}:00-10:00`, end: `${b < a ? addDaysYmd(day, 1) : day}T${b}:00-10:00` };
  }
  return {
    status, summary, window, lastEpisode: lastEnded ? Number(lastEnded[1]) : (recent ? recent.n : null), nextEpisode: next ? Number(next[1]) : null, recent,
    alertLevel: alert.alert_level || null, colorCode: alert.color_code || null, issued: issuedIso || null
  };
}

export async function fetchHvo() {
  const list = await (await fetchWithTimeout(URLS.list, 15000)).json();
  const k = (Array.isArray(list) ? list : []).find((v) => v.vnum === VNUM);
  if (!k?.notice_data) throw new Error('HVO has no current Kīlauea notice');
  const n = await (await fetchWithTimeout(k.notice_data, 15000)).json();
  const issued = k.sent_utc ? `${k.sent_utc.replace(' ', 'T')}Z` : null;
  return { ...parseHvo(n.notice_html, issued, k), noticeUrl: k.notice_url || URLS.hvoPage };
}

// NWS gridpoint layers come as ISO intervals ("2026-12-14T10:00:00+00:00/PT2H"); spread each over its hours.
const HOUR = 3600000;
function span(validTime) {
  const [a, d] = String(validTime || '').split('/');
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?)?$/.exec(d || '');
  const start = Date.parse(a);
  const hours = m ? (Number(m[1] || 0) * 24 + Number(m[2] || 0)) : 0;
  return Number.isFinite(start) && hours > 0 ? { start, hours } : null;
}
function layer(series, convert, accumulate = false) {
  const out = new Map();
  const uom = String(series?.uom || '').toLowerCase();
  for (const row of series?.values || []) {
    const sp = span(row?.validTime);
    const v = sp ? convert(row.value, uom) : null;
    if (!sp || v == null) continue;
    for (let i = 0; i < sp.hours; i++) out.set(Math.floor(sp.start / HOUR) * HOUR + i * HOUR, accumulate ? v / sp.hours : v);
  }
  return out;
}
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const pct = (v) => { const n = num(v); return n != null && n >= 0 && n <= 100 ? n : null; };
const mm = (v, u) => { const n = num(v); if (n == null || n < 0) return null; return u.endsWith(':mm') || u === 'mm' ? n : u.endsWith(':m') ? n * 1000 : null; };
const metres = (v, u) => { const n = num(v); if (n == null || n < 0) return null; return u.endsWith(':m') ? n : u.endsWith(':km') ? n * 1000 : u.includes('ft') ? n * 0.3048 : null; };
const mph = (v, u) => { const n = num(v); if (n == null || n < 0) return null; return u.includes('km_h') ? n * 0.621371 : u.includes('m_s') ? n * 2.23694 : u.includes('kt') ? n * 1.15078 : u.includes('mph') ? n : null; };
const deg = (v) => { const n = num(v); return n != null && n >= 0 && n <= 360 ? n : null; };
const fogIn = (v) => (Array.isArray(v) && v.some((w) => /fog/i.test(String(w?.weather || '')) && !/patchy|chance|slight/i.test(String(w?.coverage || ''))) ? true : null);

/** Summit hours from the NWS grid at the Uēkahuna overlook: cloud, rain, visibility, fog and wind. */
export function gridHours(props) {
  const sky = layer(props.skyCover, pct), pop = layer(props.probabilityOfPrecipitation, pct);
  const q = layer(props.quantitativePrecipitation, mm, true), vis = layer(props.visibility, metres);
  const ws = layer(props.windSpeed, mph), wd = layer(props.windDirection, deg), fog = layer(props.weather, fogIn);
  const keys = [...new Set([...sky.keys(), ...pop.keys()])].sort((x, y) => x - y);
  return keys.map((ms) => ({ ms, sky: sky.get(ms) ?? null, pop: pop.get(ms) ?? null, mm: q.get(ms) ?? null, visM: vis.get(ms) ?? null, mph: ws.get(ms) ?? null, dir: wd.get(ms) ?? null, fog: fog.get(ms) === true }));
}

export async function fetchSummitWeather() {
  let res;
  try { res = await fetchWithTimeout(URLS.nwsGrid, 10000); } catch { res = await fetchWithTimeout(URLS.nwsGrid, 10000); }
  const p = (await res.json())?.properties;
  if (!p?.skyCover) throw new Error('NWS returned no summit grid');
  const rows = gridHours(p);
  if (!rows.length) throw new Error('NWS summit grid had no hours');
  return rows;
}

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
export function hourRating(r) {
  const T = THRESHOLDS;
  if (r.fog || (finite(r.visM) && r.visM < T.visPoorM) || (finite(r.mm) && r.mm >= T.rainPoorMm) || (finite(r.pop) && r.pop >= T.popPoor)) return 'POOR';
  if ((finite(r.sky) && r.sky >= T.skyFair) || (finite(r.pop) && r.pop >= T.popFair) || (finite(r.mm) && r.mm >= T.rainFairMm) || (finite(r.visM) && r.visM < T.visFairM)) return 'FAIR';
  return 'GOOD';
}
export const gasToward = (dir) => finite(dir) && dir >= THRESHOLDS.gasFromMin && dir <= THRESHOLDS.gasFromMax;

export function conditions(rows, now = Date.now()) {
  const from = Math.floor(now / 3600000) * 3600000;
  const hours = rows.filter((r) => r.ms >= from && r.ms < from + THRESHOLDS.hoursAhead * 3600000).map((r) => ({
    ms: r.ms, hstHour: hstHour(r.ms), rating: hourRating(r), sky: finite(r.sky) ? Math.round(r.sky) : null, pop: finite(r.pop) ? Math.round(r.pop) : null,
    mm: finite(r.mm) ? Math.round(r.mm * 10) / 10 : null, visKm: finite(r.visM) ? Math.round(r.visM / 100) / 10 : null, fog: Boolean(r.fog),
    mph: finite(r.mph) ? Math.round(r.mph) : null, dir: finite(r.dir) ? Math.round(r.dir) : null, gas: gasToward(r.dir)
  }));
  if (!hours.length) return null;
  const good = hours.filter((h) => h.rating === 'GOOD').length;
  const nextGood = hours.find((h) => h.rating === 'GOOD') || null;
  const night = hours.filter((h) => h.hstHour >= 18 || h.hstHour < 6);
  return { place: OVERLOOK.name, hours, goodHours: good, nowRating: hours[0].rating, nowGas: hours[0].gas, nextGoodMs: nextGood ? nextGood.ms : null,
    nightHours: night.length, nightGood: night.filter((h) => h.rating === 'GOOD').length };
}

const LABEL = { GO: 'Fountaining now', SOON: 'Watch closely', WAIT: 'Not yet', OVERDUE: 'Past the window', NO_WINDOW: 'No window yet', NO_DATA: 'No data' };
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const fmtDay = (ymd) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(`${ymd}T12:00:00Z`));

export function decide({ hvo, cond, now = Date.now(), durations = null }) {
  const reasons = [];
  if (!hvo) return { state: 'NO_DATA', label: LABEL.NO_DATA, headline: 'The USGS update could not be read right now.', plain: 'Check the USGS Hawaiian Volcano Observatory page directly.', reasons: ['No HVO update was available.'] };
  const today = hstYmd(now);
  const w = hvo.window;
  const ep = hvo.nextEpisode ? `Episode ${hvo.nextEpisode}` : 'The next episode';
  const range = w ? `${fmtDay(w.start)} to ${fmtDay(w.end)}` : '';
  const span = durations ? `${Math.floor(durations.min)} to ${Math.ceil(durations.max)} hours` : 'a few hours';
  let state, headline, where = null;
  if (w) where = today > w.end ? 'after' : today >= w.start ? 'inside' : 'before';
  if (hvo.status === 'ERUPTING') {
    state = 'GO';
    headline = 'The USGS reports lava fountaining at the summit now.';
    reasons.push(`Episodes this year lasted ${span}, so there may be little time. Check the USGS livestream before you drive.`);
  } else if (hvo.status === 'PRECURSOR') {
    state = 'SOON';
    headline = w && where !== 'after' ? `${ep} is close: the USGS expects it ${range}.` : `${ep} is close: precursor overflows are under way.`;
    reasons.push('The USGS describes overflows and spattering, which have come before fountaining.');
    if (where === 'inside') reasons.push('Today is inside the USGS window. Fountaining can start at any hour.');
  } else if (!w) { state = 'NO_WINDOW'; headline = 'The USGS has not published a forecast window for the next episode.'; reasons.push('No date range was found in the latest update.'); }
  else if (where === 'after') { state = 'OVERDUE'; headline = `The USGS window (${range}) has passed without fountaining.`; reasons.push('Windows have been missed before, by days and once by weeks. A new window usually follows.'); }
  else if (where === 'inside') { state = 'SOON'; headline = `Today is inside the USGS window for ${ep.toLowerCase()} (${range}).`; reasons.push('The episode can start any hour of any day in the window.'); }
  else {
    const d = daysBetween(today, w.start);
    state = d <= THRESHOLDS.soonDays ? 'SOON' : 'WAIT';
    headline = d <= THRESHOLDS.soonDays ? `The USGS window opens in ${d} day${d === 1 ? '' : 's'} (${range}).` : `Not yet: the USGS expects ${ep.toLowerCase()} ${range}.`;
    reasons.push(`The window opens ${d} day${d === 1 ? '' : 's'} from now.`);
  }
  if (hvo.alertLevel) reasons.push(`USGS alert level ${hvo.alertLevel}${hvo.colorCode ? `, aviation color code ${hvo.colorCode}` : ''}.`);
  if (cond) {
    if (cond.nowRating === 'POOR') reasons.push('Summit weather now looks poor for seeing anything: fog, rain or very low visibility.');
    if (cond.nowGas) reasons.push('Wind is from the south or southeast, which can carry volcanic gas toward the Uēkahuna and Kīlauea Overlook side. Check the park air quality page.');
  }
  const plainBy = {
    GO: 'Fountaining is the whole show and it ends within hours. Watch the livestream first if you are far away.',
    SOON: 'There is no start time, only a range. Keep your days flexible and watch the livestream for overflows.',
    WAIT: 'Nothing is expected yet. Come back when the window is a few days away.',
    OVERDUE: 'The next episode is still expected, but the USGS has no current date for it.',
    NO_WINDOW: 'Check back after the next USGS update.',
    NO_DATA: 'Check the USGS page.'
  };
  return { state, label: LABEL[state], headline, plain: plainBy[state], reasons, where, nextEpisode: hvo.nextEpisode || null };
}

/** Add episodes read from HVO updates (this one, and earlier ones this browser kept) when the built-in record has
 * not caught up. Each is added only as the next number, so a missing episode never merges two gaps. */
export function mergeEpisodes(base, extra) {
  const list = (Array.isArray(extra) ? extra : [extra]).filter((e) => e && Number.isFinite(e.n) && Number.isFinite(Date.parse(e.start)) && Number.isFinite(Date.parse(e.end)) && Date.parse(e.end) > Date.parse(e.start));
  let out = base;
  for (const e of [...list].sort((a, b) => a.n - b.n)) {
    if (e.n !== out[out.length - 1].n + 1) continue;
    out = [...out, { n: e.n, start: e.start, end: e.end, live: true }];
  }
  return out;
}

export async function buildEpisodeWatch(now = Date.now(), deps = {}) {
  const errors = {};
  const [hvo, wx] = await Promise.all([
    (deps.hvo || fetchHvo)().catch((e) => { errors.hvo = String(e.message || e); return null; }),
    (deps.wx || fetchSummitWeather)().catch((e) => { errors.weather = String(e.message || e); return null; })
  ]);
  const cond = wx ? conditions(wx, now) : null;
  const episodes = mergeEpisodes(EPISODES, [...(deps.known || []), hvo?.recent]);
  const st = stats(episodes);
  const call = decide({ hvo, cond, now, durations: { min: st.minDurationHours, max: st.maxDurationHours } });
  const lastN = episodes[episodes.length - 1].n;
  const historyStale = Boolean(hvo && hvo.lastEpisode && hvo.lastEpisode > lastN);
  // When the record is behind, the update's own "Summary of episode N" still dates the last end.
  const recentEnd = hvo?.recent && hvo.recent.n > lastN ? Date.parse(hvo.recent.end) : NaN;
  const lastEndMs = Number.isFinite(recentEnd) ? recentEnd : (historyStale ? NaN : st.lastEnd);
  return {
    ok: true, updated: new Date(now).toISOString(), today: hstYmd(now),
    hvo, call, conditions: cond, errors,
    history: { episodes, stats: st, knownMisses: KNOWN_MISSES, longRun: LONG_RUN, historyStale, lastEpisodeNumber: Number.isFinite(recentEnd) ? hvo.recent.n : lastN, daysSinceLast: Number.isFinite(lastEndMs) ? Math.round(((now - lastEndMs) / 86400000) * 10) / 10 : null, chance: { 3: chanceInWindow(3, episodes), 7: chanceInWindow(7, episodes), 10: chanceInWindow(10, episodes), 14: chanceInWindow(14, episodes) } },
    thresholds: THRESHOLDS,
    links: { livestream: URLS.livestream, webcams: URLS.webcams, subscribe: URLS.subscribe, hvo: URLS.hvoPage, npsAir: URLS.npsAir, npsEruption: URLS.npsEruption },
    sources: [
      { name: 'USGS Hawaiian Volcano Observatory daily update (HANS)', ok: Boolean(hvo), asOf: hvo?.issued || null },
      { name: `National Weather Service forecast grid at ${OVERLOOK.name}`, ok: Boolean(wx), note: wx ? 'Hourly cloud, rain chance, rain, visibility, fog, wind' : undefined },
      { name: `HVO episode record, episodes ${st.first} to ${st.last}`, ok: true, note: `${episodes.length} episodes with timed starts and ends${episodes.some((e) => e.live) ? ', the newest read from the latest update' : ''}` }
    ]
  };
}
