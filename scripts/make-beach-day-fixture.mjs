#!/usr/bin/env node
// Builds the Big Island Beach Day API reply used by the browser check (tests/fixtures/hawaii/beach-day.json)
// from the engine itself, with the surf forecast from the unit tests and made-up wave and wind rows:
// Kohala and North Kona calm, Kona mixed, Puna rough. No network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as E from '../lib/big-island-coast.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testSrc = fs.readFileSync(path.join(root, 'tests/big-island-beach-day.test.js'), 'utf8');
const SRF = /const SRF = `([\s\S]*?)`;/.exec(testSrc)[1];
const ISSUED = eval(/const ISSUED = ([^;]+);/.exec(testSrc)[1]);
const start = ISSUED - 6 * 3600000;
const HS = { kohala: 0.15, 'north-kona': 0.2, kona: 0.75, south: 1.0, puna: 2.6, hilo: 1.4 };
const rows = (hs) => Array.from({ length: 24 * 5 }, (_, h) => ({ ms: start + h * 3600000, hs, per: 10, dir: 300 }));
const p = await E.buildBeachDay(ISSUED + 3600000, {
  srf: async () => ({ text: SRF, issuedMs: ISSUED, ageHours: 1 }),
  alerts: async () => ({ features: [] }),
  swan: async (c) => rows(HS[c.id]),
  wind: async () => Array.from({ length: 24 * 5 }, (_, h) => ({ ms: start + h * 3600000, mph: 8, dir: 60 }))
});
fs.writeFileSync(path.join(root, 'tests/fixtures/hawaii/beach-day.json'), JSON.stringify(p));
console.log(p.updated, p.days.map((d) => d.date + ' ' + d.coasts.map((c) => c.id + ':' + c.decision.state).join(',')).join('\n'));
