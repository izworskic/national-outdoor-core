# Reusable decision evidence

These CommonJS subpaths are independent of the existing root export. Pin a tested revision and change one adapter at a time. No module performs I/O or reads the wall clock.

- `@izworskic/national-outdoor-core/observations/v1` accepts timestamped readings with an explicit UTC offset. Select a station, parameter and unit before calling `samples` separately for each sensor. Supply the evaluation instant in milliseconds and the caller's bounds and missing codes. Pass those sorted sequences as objects with a `points` field to `latestSeries`. A tie cannot supply history across sensors. `priorAt` requires an exact elapsed interval from the observation. `percent` needs a positive comparison value. Ages round up. A zero observation is distinct from no observation.
- `@izworskic/national-outdoor-core/operator/v1` evaluates records keyed by authority, facility and activity within a half-open interval in epoch milliseconds. A matching active closure prevails. Conflicting positive reports, expiry or a mismatch withhold availability. The adapter owns source verification and dating. The consuming product owns how an operator report relates to measurements, official warnings and the visitor's decision.

Run `node --test tests/evidence-v1.test.js`. To undo adoption, restore the consuming adapter and its previous package pin together. Keep these paths available while a consumer still uses them.

## Time available for one continuous visit

Use `@izworskic/national-outdoor-core/windows/v1` after validating identity, coverage, units and local clocks in the consumer. The common question is whether an uninterrupted activity can fit between arrival and a hard deadline. Examples include daylight between scheduled ferry trips and consecutive low-tide predictions within visiting hours.

```js
const { fitWindows } = require('@izworskic/national-outdoor-core/windows/v1');
const subject = 'example:day-trip';
const nowMs = Date.parse('2026-06-01T13:00Z');
const minute = 60000;
const result = fitWindows({
  subject, nowMs, durationMs: 90 * minute,
  required: ['timetable', 'daylight'],
  sources: [
    { id: 'timetable', subject, kind: 'report', state: 'ranges',
      checkedMs: nowMs - minute, expiresMs: nowMs + 60 * minute,
      ranges: [{startMs: nowMs + 30 * minute, endMs: nowMs + 180 * minute}] },
    { id: 'daylight', subject, kind: 'constraint', state: 'ranges',
      ranges: [{startMs: nowMs, endMs: nowMs + 150 * minute}] }
  ]
});
// Earliest 13:30 UTC, latest start 14:00 UTC, daylight ends at 15:30.
```

- All times and durations are integer milliseconds. Convert local times to UTC before calling. Reject ambiguous clocks without enough evidence to choose an offset. Reserve the source ID `now` for clipping at evaluation time.
- Declare the required IDs separately. Supply one row per ID with the same subject, including the relevant date, place, service and direction where needed. Resolve operators and alternatives independently. Choose the correct travel and return margins before intersection.
- A report needs `checkedMs <= nowMs < expiresMs`. That is the validity of the evidence for planning **now**. The separate half-open ranges represent when the activity could fit. Bound a live condition by its actual coverage. Do not extend an observation into a forecast. Calculated constraints such as daylight need no invented check time.
- A current, matching report of `closed` overrides other inputs for that subject. Give partial closures separate allowed ranges. An explicit `none` with no ranges describes confirmed absence. Missing, empty, overlapping, conflicting or stale inputs withhold a fit. Leave gaps in coverage intact. Even touching ranges are independent alternatives.
- A `fits` response lists the start, inclusive latest start, end and the binding source IDs at each edge. The visit may finish at the end. `no-fit` distinguishes elapsed, disjoint, confirmed absence and insufficient time, including the longest positive overlap for the last case. `unknown` requires a recheck. No result proves physical access, inventory or safety.

Test with `node --test tests/windows-v1.test.js`. This is opt-in. The original package root and previous subpaths have no dependency on this module. Revert the consumer and pin first. Keep the export while any adopter needs it.
