const test=require('node:test');
const assert=require('node:assert/strict');
let mod,replacements;
test.before(async()=>{mod=await import('../lib/breakout-live-engine.mjs');replacements=await import('../lib/breakout-live-replacements.mjs');});
test('Narrows flow rules preserve NPS closure hierarchy',()=>{assert.equal(mod.classifyNarrows(151,false).state,'BOTTOM-UP CLOSED');assert.equal(mod.classifyNarrows(130,false).state,'BOTTOM-UP OPEN / TOP-DOWN CLOSED');assert.equal(mod.classifyNarrows(80,false).state,'OPEN, CHALLENGING FLOW');assert.equal(mod.classifyNarrows(50,true).state,'CLOSED / DO NOT ENTER');});
test('road classifier refuses ambiguity',()=>{assert.equal(mod.classifyRoadText('Trail Ridge Road is open to through travel today.','Trail Ridge Road').state,'OPEN');assert.equal(mod.classifyRoadText('Trail Ridge Road is closed to through travel because of snow.','Trail Ridge Road').state,'CLOSED');assert.equal(mod.classifyRoadText('Trail Ridge Road conditions can change quickly.','Trail Ridge Road').state,'VERIFY');});
test('Grand Canyon heading parser preserves separate road states',()=>{const text='South Entrance Road OPEN Desert View Drive (SR 64) OPEN North Rim Roads CLOSED Scenic roads to Cape Royal and Point Imperial: CLOSED';assert.equal(replacements.statusAfter(text,'South Entrance Road'),'OPEN');assert.equal(replacements.statusAfter(text,'Desert View Drive'),'OPEN');assert.equal(replacements.statusAfter(text,'North Rim Roads'),'CLOSED');});
test('Haleakala weather signal degrades cloud risk without pretending certainty',()=>{assert.equal(replacements.weatherSignal([{shortForecast:'Clear'}]).status,'STRONGER SUNRISE WINDOW');assert.equal(replacements.weatherSignal([{shortForecast:'Partly Cloudy'}]).status,'MIXED CLOUD SIGNAL');assert.equal(replacements.weatherSignal([{shortForecast:'Rain Showers Likely'}]).status,'CLOUD / WEATHER RISK');});
test('Powell parser extracts current elevation and threshold rows',()=>{const p=mod.parsePowell('<h3>Lake Powell Elevation (9/24/2026)</h3><a>3517.77 ft</a> Wahweap Stateline Auxiliary Launch Ramp Available Available Closed 3515 ft Open to motorized vessels. Bullfrog North Launch Ramp Launch at your own risk Launch at your own risk Open 3525 ft');assert.equal(p.level,3517.77);const aux=p.ramps.find(x=>x.name==='Wahweap Stateline Auxiliary');assert.equal(aux.min,3515);assert.equal(aux.aboveThreshold,true);assert.match(aux.current,/Available/i);});
test('solar calculation returns finite UTC minutes for Cadillac and Haleakala',()=>{for(const [lat,lon] of [[44.352,-68.225],[20.7097,-156.2533]]){const v=mod.solarMinutesUTC(new Date('2026-10-01T12:00:00Z'),lat,lon);assert.equal(Number.isFinite(v),true);assert.equal(v>=0&&v<1440,true);}});
test('generator emits exactly ten distinct canonical pages plus hub',()=>{const fs=require('node:fs');const cfg=require('../config/breakout-live-pages.json');assert.equal(Object.keys(cfg).length,10);assert.equal(cfg['old-faithful-next-eruption'],undefined);assert.equal(cfg['trail-ridge-road-status'],undefined);assert.ok(cfg['grand-canyon-access']);assert.ok(cfg['haleakala-sunrise']);for(const id of Object.keys(cfg)){const html=fs.readFileSync(`public/national-tools/${id}/index.html`,'utf8');assert.match(html,new RegExp(`https://chrisizworski\\.com/national-tools/${id}/`));assert.match(html,/data-tool-id=/);assert.match(html,/https:\/\/national-outdoor-core\.vercel\.app\/assets\/breakout-live\.js/);assert.match(html,/https:\/\/national-outdoor-core\.vercel\.app\/assets\/breakout-live\.css/);}assert.ok(fs.existsSync('public/national-tools/live-decisions/index.html'));});
test('live destination hub exposes complete social metadata', () => {
  const fs = require('node:fs');
  const html = fs.readFileSync('public/national-tools/live-decisions/index.html','utf8');
  const summary = 'Destination-specific current conditions grouped by geography, with official evidence and truthful degraded states.';
  const published = html.includes('<meta name="creator" content="Chris Izworski">');
  const title = 'Live Destination Decisions' + (published ? ' | Chris Izworski' : '');
  const description = summary + (published ? ' By Chris Izworski.' : '');
  if (published) {
    assert.match(html,/name="twitter:card" content="summary_large_image"/);
    assert.ok(html.includes('name="twitter:image" content="https://chrisizworski.com/assets/x-cards/live-destination-decisions-d46f17da-chris-izworski.jpg"'));
    assert.ok(html.includes('name="twitter:image:alt" content="Chris Izworski at a mountain lake landing"'));
  } else {
    assert.match(html,/name="twitter:card" content="summary"/);
  }
  for (const prefix of ['name="twitter:', 'property="og:']) {
    assert.ok(html.includes(prefix + 'title" content="' + title + '"'));
    assert.ok(html.includes(prefix + 'description" content="' + description + '"'));
  }
});
test('portfolio benchmark records cannibalization vetoes',()=>{const b=require('../benchmarks/breakout-live-portfolio.json');assert.equal(b.candidates.length,10);assert.ok(b.rejectedAfterOwnershipAudit.some(x=>x.id==='old-faithful-next-eruption'));assert.ok(b.rejectedAfterOwnershipAudit.some(x=>x.id==='trail-ridge-road-status'));assert.ok(b.rejectedAfterOwnershipAudit.some(x=>x.id==='blue-ridge-parkway-road-status'));});
test('proxied pages call owner API instead of main-site API',()=>{const fs=require('node:fs');const js=fs.readFileSync('public/assets/breakout-live.js','utf8');const api=fs.readFileSync('api/breakout-live.js','utf8');assert.match(js,/national-outdoor-core\.vercel\.app/);assert.match(js,/mode:'cors'/);assert.match(api,/Access-Control-Allow-Origin/);assert.match(api,/https:\/\/chrisizworski\.com/);});

test('CORS headers are set on every response and Vary: Origin keeps a no-Origin request from poisoning the cache',()=>{
  const handler=require('../api/breakout-live.js');
  const run=(origin)=>{const h={};const res={setHeader:(k,v)=>{h[k.toLowerCase()]=v;},end(){},statusCode:0};handler({method:'OPTIONS',headers:origin?{origin}:{},url:'/api/breakout-live'},res);return h;};
  for(const origin of ['',undefined,'https://chrisizworski.com','https://evil.example']){
    const h=run(origin);
    assert.equal(h['access-control-allow-origin'],'https://chrisizworski.com',String(origin));
    assert.equal(h.vary,'Origin');
  }
  assert.equal(run('https://www.chrisizworski.com')['access-control-allow-origin'],'https://www.chrisizworski.com');
});
