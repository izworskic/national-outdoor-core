#!/usr/bin/env node
// Prints the forecast times the Hawaii GFS profile file needs: the Haleakalā sunrise on each of the next
// eight Hawaiʻi dates. scripts/hawaii-gfs/build_profile.py reads this list and samples GFS at those times.
import { sunriseOnHstDate } from '../../lib/haleakala-sunrise.mjs';
import { hstToday } from '../../lib/haleakala-planner.mjs';
import { HAWAII_GFS_POINTS } from '../../lib/hawaii-gfs.mjs';

const DAY = 86400000;
const start = hstToday();
const targets = [];
for (let i = 0; i < 8; i++) {
  const ymd = new Date(Date.parse(`${start}T12:00:00Z`) + i * DAY).toISOString().slice(0, 10);
  targets.push({ point: 'haleakala', date: ymd, iso: sunriseOnHstDate(ymd).iso });
}
process.stdout.write(JSON.stringify({ points: HAWAII_GFS_POINTS, targets }, null, 2) + '\n');
