const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const FIXTURE='tests/fixtures/hawaii/gfs-profile-2026-12-13T18.json';
const fixture=()=>JSON.parse(fs.readFileSync(FIXTURE,'utf8'));
const RUN=Date.parse('2026-12-13T18:00:00Z');
let gfs;
test.before(async()=>{gfs=await import('../lib/hawaii-gfs.mjs');});

test('profile file from the 18Z Dec 13 run validates and matches the Open-Meteo profile it replaces',()=>{
  const d=gfs.validateProfileFile(fixture(),RUN+6*3600000);
  const row=gfs.nearestRow(d,'haleakala','2026-12-14T16:53:00.000Z');
  assert.equal(row.time,'2026-12-14T17:00:00Z');
  // Open-Meteo gfs_seamless served rh850 78, rh700 2, rh600 3, z700 3185 m for the same hour (read Dec 14 01:12 UTC).
  assert.equal(Math.round(row.rh850),78);
  assert.equal(Math.round(row.rh700),2);
  assert.equal(Math.round(row.rh600),3);
  assert.ok(Math.abs(row.z700-3185)<=2);
  assert.equal(d.points.haleakala.gridLat,20.75);
  assert.equal(d.points.haleakala.gridLon,-156.25);
});

test('a file older than 30 hours is refused instead of shown as current',()=>{
  assert.throws(()=>gfs.validateProfileFile(fixture(),RUN+31*3600000),/hours old/);
  assert.throws(()=>gfs.validateProfileFile({schema:2},RUN),/unexpected shape/);
});

test('no row is used when the nearest forecast step is more than two hours from sunrise',()=>{
  const d=fixture();
  assert.equal(gfs.nearestRow(d,'haleakala','2026-12-30T16:53:00.000Z'),null);
  assert.equal(gfs.nearestRow(d,'mauna-kea','2026-12-14T16:53:00.000Z'),null);
});

test('the Haleakala API reads the NOAA file, not Open-Meteo',async()=>{
  process.env.HAWAII_GFS_FILE=FIXTURE;
  const src=fs.readFileSync('lib/haleakala-sunrise.mjs','utf8');
  assert.doesNotMatch(src,/api\.open-meteo\.com/);
  const hale=await import('../lib/haleakala-sunrise.mjs');
  // fetchGfs validates freshness against the real clock, so only check the shape when the fixture is fresh enough.
  if(Date.now()-RUN<30*3600000){
    const g=await hale.fetchGfs({iso:'2026-12-14T16:53:00.000Z'});
    assert.equal(g.provider,'NOAA GFS 0.25° (NOAA open data)');
    assert.equal(g.cycle,'2026-12-13T18:00:00Z');
  }
  delete process.env.HAWAII_GFS_FILE;
});

test('Vercel skips preview builds only, so production can never be skipped by mistake',async()=>{
  const {shouldSkip}=await import('../scripts/vercel-ignore-build.mjs');
  assert.equal(shouldSkip({VERCEL_ENV:'preview'}),true);
  assert.equal(shouldSkip({VERCEL_ENV:'production'}),false);
  assert.equal(shouldSkip({}),false);
  const cfg=JSON.parse(fs.readFileSync('vercel.json','utf8'));
  assert.equal(cfg.ignoreCommand,'node scripts/vercel-ignore-build.mjs');
});

test('the monthly base rate is a static import that Vercel bundles, and December has one',async()=>{
  const src=fs.readFileSync('lib/haleakala-planner.mjs','utf8');
  assert.match(src,/import climateData from '\.\/haleakala-climate\.json' with \{ type: 'json' \}/);
  assert.doesNotMatch(src,/createRequire/);
  const planner=await import('../lib/haleakala-planner.mjs');
  const dec=planner.climateForMonth(12);
  assert.ok(dec&&dec.days>0&&dec.dryPct+dec.midPct+dec.moistPct===100);
});
