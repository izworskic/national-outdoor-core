// NOAA GFS forecasts for Hawaiʻi summit tools, read from a small JSON file that the "Hawaii GFS profile"
// GitHub Action builds from NOAA's own GFS 0.25° files on AWS (public domain) and publishes as a release
// asset. The every-3-hours run lives in izworskic/chrisizworski-com, because scheduled workflows never fire
// in this repo; this repo's own workflow still publishes on pushes, so its copy is the fallback.
// Replaces the free Open-Meteo feed: no new Vercel function, no build.
import fs from 'node:fs';

// fields: which values build_profile.py samples for the point. Keys and units:
// rh850/rh700/rh600 relative humidity %, z700 700 hPa height m, t600 600 hPa temperature °C,
// wind600 600 hPa wind mph, lcc/mcc/hcc low/middle/high cloud cover %, prate precipitation mm/h,
// frz height of the 0 °C isotherm m.
export const HAWAII_GFS_POINTS = {
  haleakala: { lat: 20.7097, lon: -156.2533, name: 'Haleakalā summit', fields: ['rh850', 'rh700', 'rh600', 'z700'] },
  maunakea: { lat: 19.8207, lon: -155.4681, name: 'Maunakea summit', fields: ['rh700', 'rh600', 't600', 'wind600', 'lcc', 'mcc', 'hcc', 'prate', 'frz'] }
};
export const HAWAII_GFS_URL = 'https://github.com/izworskic/chrisizworski-com/releases/download/hawaii-gfs-profile/hawaii-gfs-profile.json';
export const HAWAII_GFS_FALLBACK_URL = 'https://github.com/izworskic/national-outdoor-core/releases/download/hawaii-gfs-profile/hawaii-gfs-profile.json';
// Sampled for the Haleakalā sunrise tool and the Mauna Kea Tonight tool.
// GFS runs every 6 hours and the hub Action is scheduled hourly, but GitHub skips most scheduled runs in that
// repo (Dec 15, 2026: none of its scheduled slots fired in 18 hours). Each file holds forecasts for the next
// seven evenings and eight sunrises, so a file up to three days old still has the nights ahead in it, from an
// older run. Past that the tools drop the model rather than show stale weather as current.
export const MAX_RUN_AGE_HOURS = 72;
const CACHE_MS = 10 * 60000;
const TIMEOUT_MS = 6000;

let cache = null;

export function validateProfileFile(data, now = Date.now()) {
  if (!data || data.schema !== 1 || typeof data.run !== 'string' || !data.points) throw new Error('GFS profile file has an unexpected shape');
  const runMs = Date.parse(data.run);
  if (!Number.isFinite(runMs)) throw new Error('GFS profile file has no run time');
  const ageH = (now - runMs) / 3600000;
  if (ageH > MAX_RUN_AGE_HOURS) throw new Error(`GFS profile is from the ${data.run} run, ${Math.round(ageH)} hours old`);
  return data;
}

async function fetchJson(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`GFS profile file ${res.status} ${res.statusText}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

/** The newest valid file of the two copies: the scheduled one in the hub repo, then this repo's own. */
async function readValid(now) {
  const file = process.env.HAWAII_GFS_FILE;
  if (file) return validateProfileFile(JSON.parse(fs.readFileSync(file, 'utf8')), now);
  const urls = process.env.HAWAII_GFS_URL ? [process.env.HAWAII_GFS_URL] : [HAWAII_GFS_URL, HAWAII_GFS_FALLBACK_URL];
  const tries = await Promise.allSettled(urls.map((u) => fetchJson(u).then((d) => validateProfileFile(d, now))));
  const good = tries.filter((t) => t.status === 'fulfilled').map((t) => t.value);
  if (!good.length) throw tries[0].reason;
  return good.reduce((a, b) => (Date.parse(b.run) > Date.parse(a.run) ? b : a));
}

export async function loadHawaiiGfs(now = Date.now()) {
  if (cache && now - cache.at < CACHE_MS) return cache.promise;
  const promise = readValid(now);
  cache = { at: now, promise };
  promise.catch(() => { if (cache?.promise === promise) cache = null; });
  return promise;
}

export function resetHawaiiGfsCache() { cache = null; }

// The row nearest the target time, if it is within maxHours. GFS 0.25° is hourly to 120 h, then 3-hourly.
export function nearestRow(data, pointId, targetIso, maxHours = 2) {
  const rows = data?.points?.[pointId]?.rows || [];
  const target = Date.parse(targetIso);
  let best = null, bestDelta = Infinity;
  for (const r of rows) {
    const d = Math.abs(Date.parse(r.time) - target);
    if (Number.isFinite(d) && d < bestDelta) { best = r; bestDelta = d; }
  }
  return best && bestDelta <= maxHours * 3600000 ? best : null;
}
