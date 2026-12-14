# Kīlauea Next Episode Watch rework, Dec 14, 2026

Owner ask (Dec 14): bring every Experience OS step and skill to bear on this page and get it above 90.
Reworked in place; folding it into Kīlauea Live is a separate decision.

## What the visitor came for

"When is the next episode, is it today, and will I see anything?" Search lands on "Kilauea next episode",
"is Kilauea erupting", "Kilauea eruption forecast". The answer is a date range from the USGS, today's place
in it, and whether the summit is clear tonight. The fastest way to check whether it has started is the
USGS livestream.

## What was wrong (live page, Dec 14)

- The USGS window on Dec 13 read "between Dec. 13 and 15". The parser only knew full month names, so the
  page showed no window at all while the volcano was in it.
- The episode record stopped at episode 55 (Oct 17). Episodes 56 (Nov 5) and 57 (Nov 23) were missing, so
  "days since the last episode" was hidden and the stats said "16 episodes this year".
- Summit weather came from Open-Meteo, which the owner is moving the network off.
- First screen was a long lede and a text headline; the window, the one thing people want, had no visual.
  No livestream link. FAQ and method fully open.

## What changed

- First screen: state and USGS alert level, a headline naming the next episode and its window, a day
  calendar with the window filled and today ringed, "Today is day 2 of 3", three numbers (days since the
  last episode, typical gap, clear night hours at the overlook), and buttons for the USGS livestream,
  Kīlauea Live and USGS email alerts. Share and Refresh.
- Parser: abbreviated months ("Dec.", "Sept."), the next episode number, and the "Summary of episode N"
  times, so the record grows by itself when a new episode ends (only by the next number, never a gap).
- Record: episodes 56 and 57 added from HVO notices; a gap is counted only between consecutive episodes.
- Weather: NWS forecast grid HFO/262,61 read in the browser (sky cover, rain chance, rain, visibility, fog,
  wind). Ratings and their limits are published in the method section.
- New timeline of every episode, charts drawn at their real width so phone text is readable, FAQ and method
  folded into details, honest outage and no-JavaScript states.
- Cost: no function, no new build step, no Open-Meteo. Core preview builds stay off.

## Evidence

- `tests/kilauea-episode-watch.test.js`: 21 tests, including the real Dec 13 USGS wording end to end and an
  NWS grid fixture with fog, rain and clear hours.
- `scripts/verify-kilauea-browser.cjs` (workflow "Kilauea episode watch browser QA"): renders main and this
  branch at 390 and 1366 px with every outside source stubbed from fixtures at a fixed clock; checks the
  headline, the window calendar, the three numbers on the first screen (phone bottom 616 px of 844,
  desktop 811 of 900), the livestream link, trip dates, keyboard use, no sideways scroll, outage and
  no-JavaScript states. Screenshots are in the job log and artifact.

## Score (Experience OS 2.1, same-agent three-hat review)

EVS = .25U + .20D + .20V + .15I + .10C + .10R. Pass is 90 or more with every dimension 85 or more.

| Dimension | Before | After | Why |
| --- | --- | --- | --- |
| U usefulness | 72 | 93 | Window, today's place in it, days since, night sky and the livestream on one screen |
| D design | 70 | 91 | One card answers it; details fold; phone and desktop first screens checked |
| V visual | 66 | 88 | Day calendar, episode timeline and sky strip; no real photograph yet |
| I interaction | 68 | 90 | Trip dates, share, refresh, keyboard, charts redraw on resize |
| C content | 74 | 91 | Plain words, the USGS's own text, honest limits, numbers named by source |
| R reliability | 70 | 92 | Record repairs itself, real-notice tests, outage and no-JS states, no live calls in QA |
| **EVS** | **69.8** | **90.85** | |

Still open: a public-domain USGS photo of fountaining would lift V; the session could not reach
Wikimedia Commons or USGS media to pick one.
