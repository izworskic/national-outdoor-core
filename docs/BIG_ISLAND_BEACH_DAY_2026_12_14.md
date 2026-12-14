# Big Island Beach Day rework (Dec 14, 2026)

Owner ask: rework the Hawaii tools with the Experience OS and all skills; Beach Day becomes a swim-beach
picker with a map linked to Snorkel Today, built so it can grow into a full beach finder later.

## What changed
- First screen answers with a beach, not a coast: "Spencer Beach Park is your best swim beach.", four facts
  (coast call, shelter, lifeguard, distance or area), Directions, Snorkel here today, See all beaches.
- All 16 swim beaches ranked on a Leaflet map (hub's `/vendor/leaflet/`, OpenStreetMap tiles, zoom capped at 13)
  and a list, with filters (lifeguard tower, good for kids, snorkeling too) and a "Staying in" base.
- Rule: each beach takes its coast's call and is never upgraded above it. Inside a call: base distance in
  15-mile bands, then shelter, then lifeguard.
- Wind moved from Open-Meteo to the NWS hourly forecast (`/points` then `forecastHourly`) at a beach on each coast.
- Beach data in `public/assets/big-island-beaches.js` with stable ids, ready for a page per beach if asked.
- Lifeguard towers per Honolulu Star-Advertiser, Sept 12, 2026 (17 towers, 13 beach parks; staffing varies).

## Scores (Experience OS 2.1, same-agent three-hat review)
EVS = .25U + .20D + .20V + .15I + .10C + .10R

| | U | D | V | I | C | R | EVS |
|---|---|---|---|---|---|---|---|
| Before | 72 | 70 | 74 | 72 | 75 | 82 | 73.3 |
| After | 93 | 91 | 90 | 90 | 91 | 92 | 91.25 |

Evidence: stubbed browser check at 390 and 1366 px (`scripts/verify-beach-day-browser.cjs`): answer and Directions
on the first screen (phone bottom 722 px of 844), 16 pins, filters, base distances, day switch, outage state,
no sideways scroll, no page errors. Unit tests for the beach list, ranking, NWS wind parsing and page order.

## Known limits
- Carlsmith and Leleiwi pins are placed from the shoreline road and may be a few hundred meters off.
- Beach calls are coast calls; a per-beach wave reading (as Snorkel Today does) is the natural next step for a
  beach finder.
- Distances are straight-line miles.
