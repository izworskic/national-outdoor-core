#!/usr/bin/env node
// Fails the workflow before publishing a file the APIs would reject or that is missing rows.
import { loadHawaiiGfs, nearestRow } from '../../lib/hawaii-gfs.mjs';
import { nextSunrise } from '../../lib/haleakala-sunrise.mjs';
import { currentNightKey, nightFor } from '../../lib/mauna-kea.mjs';

const data = await loadHawaiiGfs();
const rows = data.points?.haleakala?.rows || [];
if (rows.length < 6) throw new Error(`Only ${rows.length} Haleakala rows`);
for (const r of rows) {
  for (const k of ['rh850', 'rh700', 'rh600']) if (!(r[k] >= 0 && r[k] <= 100.5)) throw new Error(`${r.time} ${k}=${r[k]} is not a humidity`);
  if (!(r.z700 > 2700 && r.z700 < 3400)) throw new Error(`${r.time} z700=${r.z700} m is outside the plausible 700 hPa height`);
}
if (!nearestRow(data, 'haleakala', nextSunrise(new Date()).iso, 2)) throw new Error('No row near the next Haleakala sunrise');

const mk = data.points?.maunakea?.rows || [];
if (mk.length < 20) throw new Error(`Only ${mk.length} Maunakea rows`);
const RANGE = { rh700: [0, 100.5], rh600: [0, 100.5], t600: [-40, 25], wind600: [0, 200], lcc: [0, 100], mcc: [0, 100], hcc: [0, 100], prate: [0, 200], frz: [0, 7000] };
for (const r of mk) {
  for (const k of ['rh700', 'rh600', 't600', 'wind600', 'frz']) if (!(r[k] >= RANGE[k][0] && r[k] <= RANGE[k][1])) throw new Error(`${r.time} Maunakea ${k}=${r[k]} is outside ${RANGE[k].join(' to ')}`);
  for (const k of ['lcc', 'mcc', 'hcc', 'prate']) if (r[k] != null && !(r[k] >= RANGE[k][0] && r[k] <= RANGE[k][1])) throw new Error(`${r.time} Maunakea ${k}=${r[k]} is outside ${RANGE[k].join(' to ')}`);
}
const tonight = nightFor(currentNightKey());
if (!nearestRow(data, 'maunakea', tonight.sunsetIso, 3) && Date.parse(tonight.sunsetIso) > Date.now()) throw new Error('No Maunakea row near tonight\'s sunset');
console.log(`OK: ${data.run} run, ${rows.length} Haleakala rows, ${mk.length} Maunakea rows`);
