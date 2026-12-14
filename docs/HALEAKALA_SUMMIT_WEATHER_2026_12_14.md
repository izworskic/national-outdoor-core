# Haleakalā sunrise: summit weather first, NOAA GFS, seven mornings (Dec 14 2026)

Experience OS 2.1 pass, run at the owner's request ("use the IS system and all skills on the other hawaiian tools",
Dec 14 2026). Mode: IMPLEMENT (redesign of a live page). Creative review: same-agent, three-hat. Risk: moderate.

## Visitor and decision

Someone staying on Maui, deciding the evening before (or at 1 a.m.) whether the 3 a.m. drive to a 10,023 ft summit is
worth it, and planners comparing mornings for a reservation. Search Console (28 days to Dec 10 2026): 508 impressions,
5 clicks, position about 14. Queries: "haleakala summit weather", "haleakala sunrise weather", "haleakala national park
weather", "haleakala temperature at sunrise". The page had the call on the first screen but the temperature, feels-like
and wind sat in the sixth section, and mornings were a drop-down that showed nothing until chosen.

## Baseline defects found

- Production returned `climate: null` (no monthly base rate) because `lib/haleakala-planner.mjs` read the JSON with a
  runtime require that Vercel's file tracing did not bundle. Tests passed because they read from disk.
- NWS "near sunrise" picked the nearest hourly period with no limit, so a far date could show a different day's hour.
- Weather profile came from Open-Meteo's free API on an ad-supported page.
- Every branch push built a Vercel preview of this project.

## Three concepts

1. **Summit weather card plus a seven-morning strip (selected).** The call, then sunrise time, temperature, feels-like
   and wind as large numbers, then the reservation line; above it, seven mornings as buttons with a forecast lean,
   temperature and wind each. Answers the search intent and the planning intent on one screen.
2. **Live sky first.** All-sky camera and summit sensor trend at the top. Strong at 1 a.m., empty or stale in the day
   when most planning happens. Kept lower on the page.
3. **Cross-section hero.** The mountain and cloud-layer diagram as the hero. Distinctive, but the numbers people
   search for would sit below it. Used as the second block instead.

## Data contract

`.github/workflows/hawaii-gfs-profile.yml` runs every 3 hours, reads NOAA GFS 0.25° from NOAA's public bucket on AWS
(range requests for RH 850/700/600 hPa and 700 hPa height, the steps nearest each of the next eight sunrises, about
27 MB, about 10 s) and publishes `hawaii-gfs-profile.json` as a release asset. `lib/hawaii-gfs.mjs` reads it; a file
older than 30 hours is refused and the page shows the profile as unavailable. Check on Dec 14 2026: the 18Z run gave
rh850 78, rh700 2.1, rh600 3.1, z700 3186 m for the Dec 14 sunrise hour; Open-Meteo served 78, 2, 3, 3185 m. The
validated part of the call (summit humidity against 19 labeled mornings) is unchanged.

## States

Loading: dates show at once, numbers read "…". API down: UNCERTAIN, "Live evidence is unavailable", dates still shown.
Beyond the NWS hourly range: "Not forecast yet". No JavaScript: reservation rules, timeline, packing list, FAQ.

## Cost

No new Vercel function (the strip reuses the GFS file and NWS read the call already made, cached 10 minutes per
instance). No Vercel build from the data (release asset). Preview builds off via `vercel.json` ignoreCommand.

## Evidence and scores

Before/after renders at 390 and 1366 px: Haleakala sunrise browser QA workflow on the PR (artifact and SHOT log lines),
inspected Dec 14 2026 at 01:25 UTC (evening before a sunrise, Haleakalā time).

Same-agent three-hat scores (EVS = .25U + .20D + .20V + .15I + .10C + .10R):

| | Utility | Decision | Visual | Interaction | Communication | Return | EVS |
|---|---|---|---|---|---|---|---|
| Before (main) | 80 | 74 | 72 | 74 | 72 | 78 | 75.3 |
| After, first pass | 90 | 90 | 85 | 88 | 86 | 86 | 87.9 |
| After, photo pass | 91 | 90 | 90 | 90 | 88 | 89 | 89.9 |

Before: the first screen led with "Not enough evidence to call it" the evening before, sunrise and wind were small facts,
mornings were a drop-down, the page ran long with three overlapping evidence sections, and the monthly base rate was
missing in production. After: summit numbers and the reservation line fit the first screen at 390x844 (bottom at 802 px)
and 1366x900 (809 px); the evening before leads with the forecast lean and says when the full call starts; seven
mornings compare at a glance; A-B-A and keyboard selection pass; API down and no-JavaScript states are plain.

Below 90. Thinnest: Visual 85 (no photograph of the place; the card grid is close to the other breakout pages) and
Communication 86 (phone page still about 9,900 px, mostly FAQ and plan sections). Next lifts: a rights-cleared NPS
photograph of the summit at sunrise (public domain, needs a CI fetch because nps.gov and Commons are blocked from
agent sessions), and folding the FAQ behind the plan sections on phones.

## Photo pass (owner: "Add the photo first", Dec 14 2026)

Two National Park Service photos, public domain (`docs/HALEAKALA_PHOTO_CREDITS.md`): summit sunrise over a sea of
cloud (desktop hero beside the heading; phone heading background with credit) and sunrise from Kalahaku Overlook
(plan B section). FAQ became tap-to-open questions (phone page 9,903 to about 9,160 px). "Another date" moved beside the
strip label. "Share this morning" copies or shares a link that opens on the chosen morning.

Renders at head 3aebfbb: summit numbers end at 809 px on 390x844 and 807 px on 1366x900; photo loads with credit; A-B-A,
keyboard, API down and no-JavaScript checks pass. Score 89.9, a tenth short of 90 under the no-rounding rule.
Thinnest: Communication 88 (the reservation status appears both on the first screen and in its own section, and the
phone page is still long). Next lift if wanted: drop the duplicate reservation status line from the section.
