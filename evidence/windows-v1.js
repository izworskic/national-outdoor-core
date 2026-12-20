'use strict';

// All ranges are [startMs, endMs). A boundary may separate different
// departures or observations. Never glue neighbouring ranges together.
const validTime = t => Number.isSafeInteger(t) && Math.abs(t) <= 8640000000000000;
const key = s => typeof s === 'string' && s.length > 0 && s === s.trim();
const stop = (status, reason, source) => ({ status, reason, source, windows: [] });

function rangeList(source) {
  if (!Array.isArray(source.ranges) || !source.ranges.length) return null;
  const ranges = [];
  for (const range of source.ranges) {
    const { startMs, endMs } = range || {};
    if (!validTime(startMs) || !validTime(endMs) || endMs <= startMs ||
        !Number.isSafeInteger(endMs - startMs)) return null;
    ranges.push({ startMs, endMs, starts: [source.id], ends: [source.id] });
  }
  ranges.sort((a, b) => a.startMs - b.startMs);
  return ranges.some((r, i) => i && r.startMs < ranges[i - 1].endMs) ? null : ranges;
}

function intersect(a, b) {
  const result = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    const left = a[i], right = b[j];
    const startMs = Math.max(left.startMs, right.startMs);
    const endMs = Math.min(left.endMs, right.endMs);
    if (startMs < endMs) {
      const starts = left.startMs === right.startMs ? left.starts.concat(right.starts)
        : left.startMs > right.startMs ? left.starts : right.starts;
      const ends = left.endMs === right.endMs ? left.ends.concat(right.ends)
        : left.endMs < right.endMs ? left.ends : right.ends;
      result.push({ startMs, endMs, starts, ends });
    }
    if (left.endMs <= right.endMs) i++;
    if (right.endMs <= left.endMs) j++;
  }
  return result;
}

// The caller names every required input independently of the supplied rows.
// Report expiry governs use at decision time. Ranges govern the visit itself.
function fitWindows(request) {
  const { subject, nowMs, durationMs, required, sources } = request || {};
  if (!key(subject) || !validTime(nowMs) || !Number.isSafeInteger(durationMs) || durationMs <= 0 ||
      !Array.isArray(required) || !required.length || required.includes('now') || !Array.from(required).every(key) ||
      new Set(required).size !== required.length || !Array.isArray(sources)) {
    return stop('unknown', 'invalid_request', null);
  }

  const rows = new Map();
  let problem, empty;
  for (const s of sources) {
    if (s?.subject !== subject || !required.includes(s.id)) {
      problem ??= stop('unknown', 'scope', null);
      continue;
    }
    if (rows.has(s.id)) problem ??= stop('unknown', 'duplicate', s.id);
    if (s.kind === 'report') {
      if (!validTime(s.checkedMs) || !validTime(s.expiresMs) ||
          s.checkedMs > nowMs || nowMs >= s.expiresMs) {
        problem ??= stop('unknown', 'report_time', s.id);
        continue;
      }
      if (s.state === 'closed') return stop('closed', 'closure', s.id);
    } else if (s.kind !== 'constraint' || 'checkedMs' in s || 'expiresMs' in s) {
      problem ??= stop('unknown', 'source_kind', s.id);
      continue;
    }
    if (s.state === 'none' && s.ranges === undefined) {
      empty ??= stop('no-fit', 'none', s.id);
      rows.set(s.id, []);
      continue;
    }
    const ranges = s.state === 'ranges' && rangeList(s);
    if (!ranges) problem ??= stop('unknown', s.state === 'unknown' ? 'unavailable' : 'invalid_ranges', s.id);
    rows.set(s.id, ranges);
  }
  if (problem) return problem;
  for (const id of required) if (!rows.has(id)) return stop('unknown', 'missing', id);
  if (empty) return empty;

  let common = rows.get(required[0]);
  for (const id of required.slice(1)) common = intersect(common, rows.get(id));
  if (!common.length) return stop('no-fit', 'disjoint', null);
  const windows = [];
  let longestMs = 0;
  for (const range of common) {
    const startMs = Math.max(nowMs, range.startMs);
    const availableMs = range.endMs - startMs;
    if (availableMs <= 0) continue;
    longestMs = Math.max(longestMs, availableMs);
    if (availableMs < durationMs) continue;
    windows.push({ ...range, startMs, starts: startMs > range.startMs ? ['now'] : range.starts,
      latestStartMs: range.endMs - durationMs });
  }
  if (!longestMs) return stop('no-fit', 'elapsed', null);
  if (!windows.length) return { ...stop('no-fit', 'too_short', null), longestMs };
  return { status: 'fits', windows };
}

module.exports = { fitWindows };
