// NOAA GFS pressure-level humidity for Hawaiʻi summit tools, read from a small JSON file that the
// "Hawaii GFS profile" GitHub Action builds from NOAA's own GFS 0.25° files on AWS (public domain) and
// publishes as a release asset. Replaces the free Open-Meteo feed: no new Vercel function, no build.
import fs from 'node:fs';

export const HAWAII_GFS_POINTS = {
  haleakala: { lat: 20.7097, lon: -156.2533, name: 'Haleakalā summit' }
};
export const HAWAII_GFS_URL = 'https://github.com/izworskic/national-outdoor-core/releases/download/hawaii-gfs-profile/hawaii-gfs-profile.json';
// GFS runs every 6 hours and the Action every 3. A file older than this means the Action has stopped.
export const MAX_RUN_AGE_HOURS = 30;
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

async function readSource() {
  const file = process.env.HAWAII_GFS_FILE;
  if (file) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(process.env.HAWAII_GFS_URL || HAWAII_GFS_URL, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`GFS profile file ${res.status} ${res.statusText}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

export async function loadHawaiiGfs(now = Date.now()) {
  if (cache && now - cache.at < CACHE_MS) return cache.promise;
  const promise = readSource().then((d) => validateProfileFile(d, now));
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
