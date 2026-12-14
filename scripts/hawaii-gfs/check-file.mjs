#!/usr/bin/env node
// Fails the workflow before publishing a file the API would reject or that has no sunrise rows.
import { loadHawaiiGfs, nearestRow } from '../../lib/hawaii-gfs.mjs';
import { nextSunrise } from '../../lib/haleakala-sunrise.mjs';

const data = await loadHawaiiGfs();
const rows = data.points?.haleakala?.rows || [];
if (rows.length < 6) throw new Error(`Only ${rows.length} Haleakala rows`);
for (const r of rows) {
  for (const k of ['rh850', 'rh700', 'rh600']) if (!(r[k] >= 0 && r[k] <= 100.5)) throw new Error(`${r.time} ${k}=${r[k]} is not a humidity`);
  if (!(r.z700 > 2700 && r.z700 < 3400)) throw new Error(`${r.time} z700=${r.z700} m is outside the plausible 700 hPa height`);
}
if (!nearestRow(data, 'haleakala', nextSunrise(new Date()).iso, 2)) throw new Error('No row near the next Haleakala sunrise');
console.log(`OK: ${data.run} run, ${rows.length} Haleakala rows`);
