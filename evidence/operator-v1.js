'use strict';

// The adapter establishes identity, the scope of the notice and its validity
// interval. Retrieval time alone never extends a notice. This returns evidence,
// never a judgment about physical conditions or authorization to proceed.
function operatorEvidence(records, subject, nowMs) {
  const unknown = reason => ({ status: 'unknown', reason });
  const keys = ['authority', 'facility', 'activity'];
  if (!Array.isArray(records) || !Number.isFinite(nowMs) ||
      !keys.every(k => typeof subject?.[k] === 'string' && subject[k].trim())) return unknown('invalid_request');
  const matches = records.filter(r => keys.every(k => r?.[k] === subject[k]));
  if (!matches.length) return unknown('no_match');
  const active = matches.filter(r => Number.isFinite(r.fromMs) && Number.isFinite(r.untilMs)
    && r.fromMs <= nowMs && nowMs < r.untilMs);
  if (!active.length) return unknown('outside_window');
  if (active.some(r => r.status === 'closed')) return { status: 'closed', reason: 'operator_closure' };
  if (matches.length !== 1) return unknown('ambiguous');
  const { status } = active[0];
  return ['available', 'conditional'].includes(status) ? { status, reason: 'operator_report' } : unknown('unrecognized');
}

module.exports = { operatorEvidence };
