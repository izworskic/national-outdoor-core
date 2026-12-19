'use strict';

// Callers own station/parameter/unit selection. Never combine different series.
// No implicit wall clock in comparisons, no rounding before matching an instant.
function number(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim())) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function instant(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.test(s)) return null;
  const ms = Date.parse(s);
  const day = s.slice(0, 10);
  if (!Number.isFinite(ms) || new Date(day).toISOString().slice(0, 10) !== day) return null;
  return ms;
}

function ageMinutes(time, nowMs) {
  const ms = instant(time);
  return ms === null || !Number.isFinite(nowMs) || ms > nowMs ? null : Math.ceil((nowMs - ms) / 60000);
}

function samples(rows, nowMs, { min = -Infinity, max = Infinity, missing = [] } = {}) {
  if (!Number.isFinite(nowMs) || !Array.isArray(rows)) return [];
  const byTime = new Map();
  for (const point of rows) {
    const ms = instant(point?.time);
    const value = number(point?.value);
    if (ms === null || ms > nowMs || value === null || value < min || value > max || missing.includes(value)) continue;
    if (!byTime.has(ms)) byTime.set(ms, { ...point, value, ms });
    else if (byTime.get(ms)?.value !== value) byTime.set(ms, null);
  }
  return [...byTime.values()].filter(Boolean).sort((a, b) => a.ms - b.ms);
}

// Input is one validated series, possibly with gaps. A missing anchor is unknown.
function priorAt(points, hours, reference = points.at(-1)?.time) {
  const end = instant(reference);
  if (end === null || !Number.isFinite(hours) || hours <= 0) return null;
  const target = end - hours * 3600000;
  return points.find(p => instant(p.time) === target) ?? null;
}

function percent(current, previous) {
  const a = number(current), b = number(previous);
  if (a === null || b === null || b <= 0) return null;
  const result = Math.round((a - b) / b * 100);
  return Number.isFinite(result) ? result : null;
}

// Each candidate owns one sorted sample sequence and optional adapter metadata.
// Multiple sensors reporting the same latest value only prove that one point.
function latestSeries(candidates) {
  const valid = candidates.filter(c => c.points.length);
  const newest = valid.reduce((ms, c) => Math.max(ms, c.points.at(-1).ms), -Infinity);
  const tied = valid.filter(c => c.points.at(-1).ms === newest);
  if (tied.length < 2) return tied[0] ?? null;
  const point = tied[0].points.at(-1);
  if (tied.some(c => c.points.at(-1).value !== point.value)) return null;
  return { ...tied[0], points: [point] };
}

function isCfs(unit) {
  return typeof unit === 'string' && ['ft^3/s', 'ft3/s', 'ft³/s', 'cfs'].includes(unit.trim().toLowerCase());
}

module.exports = { number, instant, ageMinutes, samples, priorAt, percent, latestSeries, isCfs };
