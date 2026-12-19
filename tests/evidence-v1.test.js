'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { number, instant, ageMinutes, samples, priorAt, percent } = require('@izworskic/national-outdoor-core/observations/v1');
const { operatorEvidence } = require('@izworskic/national-outdoor-core/operator/v1');
const now = Date.parse('2026-11-01T09:00Z');
const point = (minutes, value) => ({time:new Date(now - minutes * 60000).toISOString(),value});

test('only finite numbers and numeric readings preserve zero', () => {
  for (const v of [false, true, null, undefined, [], {}, '0x10', '', ' ', 'Ice', Infinity]) assert.equal(number(v), null);
  assert.equal(number(' 0 '), 0);
  assert.equal(percent(0, 40), -100);
  for (const prior of [0, -1, null, '']) assert.equal(percent(40, prior), null);
  assert.equal(percent(null, 40), null);
});
test('explicit clock, invalid dates, duplicates, age boundaries and offset change', () => {
  for (const t of ['2026-02-29T12:00Z', '2026-01-01', '2026-01-01T12:30', '2026-01-01T25:00Z']) assert.equal(instant(t),null);
  assert.equal(ageMinutes(point(-1,0).time,now),null);
  assert.equal(ageMinutes(point(180,0).time, now+1),181);
  const anchor = { time:'2026-10-31T23:00:00-04:00', value:'160' };
  const input=[point(0,220), anchor, point(360,160), point(-1,99), point(45,''), point(50,-999999)];
  const valid=samples(input, now, {min:0});
  assert.equal(valid.length,2);
  assert.equal(percent(valid.at(-1).value, priorAt(valid,6).value),38);
  assert.equal(priorAt(samples([...input,point(360,50),anchor],now),6),null);
  assert.equal(priorAt(valid,24),null);
  assert.equal(priorAt([point(359,1),point(0,2)],6),null);
});
test('official evidence is bound to issuer, facility, activity and interval', () => {
  const key={authority:'park',facility:'ramp-a',activity:'paddle'};
  const row={...key,status:'available',fromMs:now,untilMs:now+1};
  const check=(rows, time=now)=>operatorEvidence(rows,key,time).status;
  for(const field of Object.keys(key)) assert.equal(check([{...row,[field]:'other'}]),'unknown');
  assert.equal(check([row]),'available');
  assert.equal(check([row],now+1),'unknown');
  assert.equal(check([row],now-1),'unknown');
  assert.equal(check([row,row]),'unknown');
  assert.equal(check([{...row,status:'conditional'}]),'conditional');
  assert.equal(check([{...row,status:'OPEN'}]),'unknown');
  assert.equal(check([row,{...row,status:'closed'}]),'closed');
});
test('one sensor owns the comparison and units must actually match', () => {
  const { latestSeries, isCfs } = require('@izworskic/national-outdoor-core/observations/v1');
  const a = { points: samples([point(360, 100),point(0, 105)], now) };
  const b = { points: samples([point(30, 120)], now) };
  assert.equal(latestSeries([a,b]), a);
  assert.equal(latestSeries([a,a]).points.length, 1);
  assert.equal(latestSeries([a,{points:samples([point(0,110)],now)}]),null);
  assert.equal(latestSeries([]),null);
  assert.equal(isCfs('ft^3/s'),true);
  for (const unit of [undefined, 'm3/s','ft']) assert.equal(isCfs(unit),false);
});
