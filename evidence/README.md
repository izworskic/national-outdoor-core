# Reusable decision evidence

These CommonJS subpaths are independent of the existing root export. Pin a tested revision and change one adapter at a time. Neither module performs I/O or reads the wall clock.

- `@izworskic/national-outdoor-core/observations/v1` accepts timestamped readings with an explicit UTC offset. Select a station, parameter and unit before calling `samples` separately for each sensor. Supply the evaluation instant in milliseconds and the caller's bounds and missing codes. Pass those sorted sequences as objects with a `points` field to `latestSeries`. A tie cannot supply history across sensors. `priorAt` requires an exact elapsed interval from the observation. `percent` needs a positive comparison value. Ages round up. A zero observation is distinct from no observation.
- `@izworskic/national-outdoor-core/operator/v1` evaluates records keyed by authority, facility and activity within a half-open interval in epoch milliseconds. A matching active closure prevails. Conflicting positive reports, expiry or a mismatch withhold availability. The adapter owns source verification and dating. The consuming product owns how an operator report relates to measurements, official warnings and the visitor's decision.

Run `node --test tests/evidence-v1.test.js`. To undo adoption, restore the consuming adapter and its previous package pin together. Keep these paths available while a consumer still uses them.
