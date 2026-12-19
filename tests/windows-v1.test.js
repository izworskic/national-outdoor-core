'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { fitWindows } = require('@izworskic/national-outdoor-core/windows/v1');

const subject = 'demo:place:visit';
const range = (startMs, endMs) => ({ startMs, endMs });
const a = { subject, id: 'access', kind: 'report', checkedMs: 0, expiresMs: 10,
  state: 'ranges', ranges: [range(25, 40), range(0, 20)] };
const b = { subject, id: 'light', kind: 'constraint', state: 'ranges', ranges: [range(1, 35)] };
const req = { subject, required: ['access', 'light'], durationMs: 10, nowMs: 5, sources: [a,b] };
const run = (...sources) => fitWindows({ ...req, sources });

test('explicit clock, unmodified rows, all opportunities and limiting factors, exact fit included', () => {
  const copy = structuredClone(req);
  const expected = { status: 'fits', windows: [
    { startMs: 5, endMs: 20, latestStartMs: 10, starts: ['now'], ends: ['access'] },
    { startMs: 25, endMs: 35, latestStartMs: 25, starts: ['access'], ends: ['light'] }
  ] };
  assert.deepEqual(fitWindows(req), expected);
  assert.deepEqual(run(b,a), expected);
  assert.deepEqual(req, copy);
  assert.deepEqual(run(a,{...b, ranges:[range(25,40)]}).windows[0].ends, ['access','light']);
  assert.deepEqual(fitWindows({...req,durationMs:16}), {
    status:'no-fit', reason:'too_short', source:null, windows:[], longestMs:15
  });
});

test('unknown evidence never becomes a confirmed empty interval', () => {
  for (const bad of [null, undefined, 0, {}, {...req, nowMs:false}, {...req, nowMs:NaN},
    {...req, nowMs:null}, {...req, required:[]}, {...req, required:['access','access']},
    {...req,required:['now']}, {...req, durationMs:0}, {...req, durationMs:1.5}]) {
    assert.equal(fitWindows(bad).status, 'unknown');
  }
  for (const change of [{ranges:[]}, {ranges:[range(1,1)]}, {ranges:[null]},
    {ranges:[range('0',2)]}, {ranges:[range(3,5),range(4,9)]}, {state:'none'},
    {state:'open'}, {state:'unknown'}, {kind:'constraint'}, {subject:'different'},
    {checkedMs:6}, {expiresMs:5}, {expiresMs:Infinity}, {checkedMs:null}]) {
    assert.equal(run({...a,...change},b).status,'unknown');
  }
  assert.equal(run(a,b,b).reason,'duplicate');
  assert.equal(run(b).reason,'missing');
  assert.equal(run(a,{...b,state:'none',ranges:undefined}).reason,'none');
  assert.equal(run(a,{...b,ranges:[range(20,25)]}).reason,'disjoint');
  assert.equal(run(a,{...b,ranges:[range(0,5)]}).reason,'elapsed');
  assert.equal(run({...a,checkedMs:5},b).status,'fits');
});

test('a current scoped closure overrides favorable or incomplete evidence, then recovers', () => {
  const closed = {...a,state:'closed',ranges:undefined};
  for (const result of [run(closed),run(a,b,closed),run(closed,a,b),run(null,closed)]) {
    assert.deepEqual(result,{status:'closed',reason:'closure',source:'access',windows:[]});
  }
  assert.equal(run({...closed,subject:'other'},b).status,'unknown');
  assert.equal(run({...closed,expiresMs:5},b).status,'unknown');
  assert.equal(run(a,b).status,'fits');
});

test('gaps and touching alternatives never grant a longer visit', () => {
  for (const gap of [0,1,3]) {
    const parts = [range(5,11),range(11+gap,18+gap)];
    assert.equal(run({...a,ranges:parts},b).reason,'too_short');
  }
});

test('elapsed duration follows UTC across fall-back, midnight and spring-forward', () => {
  for (const [start,end] of [
    ['2026-11-01T01:30-04:00','2026-11-01T01:30-05:00'],
    ['2026-10-10T23:30-04:00','2026-10-11T00:30-04:00'],
    ['2026-03-08T01:30-05:00','2026-03-08T03:30-04:00']
  ]) {
    const nowMs = Date.parse(start);
    const row = {...b,ranges:[range(nowMs,Date.parse(end))]};
    const r = fitWindows({ subject, nowMs, durationMs:3600000, required:['light'], sources:[row] });
    assert.equal(r.windows[0].latestStartMs,nowMs);
  }
});

test('all start times match independent exhaustive enumeration across three constraints', () => {
  const masks = [0b00000001,0b10110011,0b01111100,0b00111011,0b11111111];
  function spans(mask) {
    const result = [];
    for (let i=0;i<8;i++) if (mask & 1<<i) {
      if (result.at(-1)?.endMs===i) result.at(-1).endMs++;
      else result.push(range(i,i+1));
    }
    return result;
  }
  for (const x of masks) for (const y of masks) for (const z of masks) {
    for (const durationMs of [1,2,4,8]) for (const nowMs of [0,2,6]) {
      const sources = [x,y,z].map((mask,i)=>({...b,id:'s'+i,ranges:spans(mask)}));
      const actual = fitWindows({subject,nowMs,durationMs,sources,required:sources.map(s=>s.id)});
      const starts = [];
      for (let t=nowMs;t<=8-durationMs;t++) {
        const mask = ((1<<durationMs)-1)<<t;
        if ((mask & x & y & z)===mask) starts.push(t);
      }
      assert.equal(actual.status, starts.length ? 'fits':'no-fit');
      assert.deepEqual(actual.windows.flatMap(w=>Array.from({length:w.latestStartMs-w.startMs+1},(_,i)=>w.startMs+i)),starts);
    }
  }
});
