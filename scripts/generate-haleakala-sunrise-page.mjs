#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'..');
const out=path.join(root,'public','national-tools','haleakala-sunrise','index.html');
fs.mkdirSync(path.dirname(out),{recursive:true});

const canonical='https://chrisizworski.com/national-tools/haleakala-sunrise/';
const title='Haleakalā Sunrise & Summit Weather Forecast | Chris Izworski';
const description='Haleakalā summit weather at sunrise for the next seven mornings: temperature, wind chill, wind and whether the summit sits above the clouds, plus when sunrise reservations open.';
const jsonLd=JSON.stringify({
  '@context':'https://schema.org',
  '@graph':[
    {'@type':'WebSite','@id':'https://chrisizworski.com/#website','url':'https://chrisizworski.com/','name':'Chris Izworski'},
    {'@type':'WebApplication','@id':`${canonical}#app`,'name':'Haleakalā Sunrise Conditions','applicationCategory':'TravelApplication','operatingSystem':'Any','url':canonical,description},
    {'@type':'WebPage','@id':`${canonical}#page`,'url':canonical,'name':'Haleakalā Sunrise Conditions','isPartOf':{'@id':'https://chrisizworski.com/#website'},'mainEntity':{'@id':`${canonical}#app`},'dateModified':'2026-12-14','inLanguage':'en-US'}
  ]
}).replace(/</g,'\\u003c');

const html=`<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:title" content="Haleakalā Sunrise & Summit Weather: Clouds, Cold & Wind">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="Haleakalā Sunrise Conditions">
<meta name="twitter:description" content="${description}">
<meta name="google-adsense-account" content="ca-pub-8222782620788075">
<link rel="stylesheet" href="https://national-outdoor-core.vercel.app/assets/breakout-live.css">
<link rel="stylesheet" href="https://national-outdoor-core.vercel.app/assets/haleakala-sunrise.css">
<script type="application/ld+json">${jsonLd}</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-Y5D2V2W7HN"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-Y5D2V2W7HN');</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8222782620788075" crossorigin="anonymous"></script>
<script defer src="/_vercel/insights/script.js"></script>
<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>
<!-- legacy shared asset intentionally replaced for this specialized product: https://national-outdoor-core.vercel.app/assets/breakout-live.js -->
<script defer src="https://national-outdoor-core.vercel.app/assets/haleakala-sunrise.js"></script>
</head>
<body class="haleakala" data-tool-id="haleakala-sunrise">
<header class="site-header"><a class="brand" href="/">Chris Izworski</a><nav class="nav"><a href="/tools/">Tools</a><a href="/national-tools/">National tools</a><a href="/national-tools/live-decisions/">Live destinations</a></nav></header>
<main class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/national-tools/">National tools</a> / Hawaii / Haleakalā Sunrise &amp; Summit Weather</nav>

<section class="hero hero-photo">
<div class="hero-copy">
<p class="eyebrow">Live destination decision · Haleakalā summit, Maui</p>
<h1>Haleakalā sunrise and summit weather</h1>
<p class="lede">Will the summit be above the clouds, and how cold is it at the rim? Pick a morning.</p>
</div>
<figure class="hero-fig"><img src="https://national-outdoor-core.vercel.app/assets/haleakala-photo-summit-sunrise.jpg" width="1200" height="800" loading="lazy" decoding="async" alt="The sun breaking through high cloud over a sea of cloud, seen from the summit of Haleakalā at dawn"><figcaption>The view the call is about: sunrise above the cloud from the summit. National Park Service photo, public domain.</figcaption></figure>
</section>

<section class="live-card" aria-labelledby="liveStatus">
<div class="week-strip" id="hs-week-wrap">
<p class="week-label" id="hs-week-label">Pick a morning</p>
<div class="week-days" id="hs-week" role="group" aria-labelledby="hs-week-label"></div>
<div class="week-other"><button type="button" class="week-more" id="hs-other" aria-controls="hs-date">Another date</button><input type="date" id="hs-date" aria-label="Pick any date in the next year" hidden></div>
<noscript><style>#hs-week-label,.week-other,.live-card .live-row,.summit-now,.release-line,.fresh-row,.live-card .facts{display:none}</style><p class="method-note">The forecast needs JavaScript. The reservation rules, timeline and packing list below work without it.</p></noscript>
</div>
<div class="live-row"><div>
<p class="eyebrow" id="liveEyebrow">Next summit sunrise</p>
<p class="plain-odds" id="livePlain">Reading the summit…</p>
<h2 class="status" id="liveStatus">Checking evidence…</h2>
<p class="headline" id="liveHeadline">Comparing summit observations, vertical moisture, hazards and access.</p>
</div></div>
<div class="summit-now" id="hs-summit" aria-label="Summit weather at sunrise">
<div><span>Sunrise</span><strong id="haleSunriseTime">…</strong></div>
<div><span>Temperature</span><strong id="haleTemperature">…</strong></div>
<div><span>Feels like</span><strong id="haleFeelsLike">…</strong></div>
<div><span>Wind</span><strong id="haleWind">…</strong></div>
</div>
<p class="release-line" id="hs-release-line"></p>
<div class="facts" id="liveFacts"></div>
<div class="fresh-row"><p class="fresh" id="liveFresh">Loading source freshness…</p><button class="refresh" id="refreshLive" type="button">Refresh</button></div>
<div class="error" id="liveError" hidden></div>
</section>

<section class="sky-section" aria-labelledby="skyHead">
<p class="eyebrow">Where the clouds are</p>
<h2 id="skyHead">Cloud below the rim, at the rim, or above it</h2>
<figure class="sky-fig"><img src="https://national-outdoor-core.vercel.app/assets/haleakala-photo-summit-sunrise-720.jpg" width="720" height="480" loading="lazy" decoding="async" alt="The sun breaking through high cloud over a sea of cloud, seen from the summit of Haleakalā at dawn"><figcaption>Cloud below the rim: a sea of cloud at sunrise. National Park Service photo, public domain.</figcaption></figure>
<div class="profile-band" id="haleProfile"><p>Loading the forecast humidity at three heights…</p></div>
<p class="section-lede">The summit stands 10,023 feet above the Pacific and often sits above Maui&#8217;s low trade-wind cloud, but not every morning. A generic &#8220;cloudy&#8221; forecast describes the lowlands. What matters up here is the humidity at three heights: cloud below you becomes a glowing sea, cloud at summit level means fog and wind.</p>
<p class="method-note"><span class="experimental-tag">Experimental</span> <strong id="haleAboveCloudState">INSUFFICIENT EVIDENCE</strong> · <span id="haleAboveCloudText">Cloud below summit elevation does not guarantee a clear summit.</span></p>
</section>

<section class="decision-core" aria-label="Decision explanation">
<article class="decision-action">
<p class="eyebrow">Is it worth going?</p>
<h2 id="haleAction">Waiting for the evidence engine.</h2>
<span class="agreement" id="haleAgreement">Checking source agreement…</span>
<p class="recheck-note" id="haleRecheck"></p>
</article>
<article>
<p class="eyebrow">Why this call?</p>
<ul id="haleReasons"><li>The tool is loading current evidence.</li></ul>
<ul id="haleCautions"></ul>
</article>
</section>

<section class="release-section" id="hs-release" aria-labelledby="releaseHead">
<p class="eyebrow">Reservation timing</p>
<h2 id="releaseHead">When can you book this morning?</h2>
<p class="release-status" id="hs-release-status">Checking the release schedule…</p>
<dl class="release-grid">
<div><dt>Main release</dt><dd id="hs-release-60">—</dd></div>
<div><dt>Two-day release</dt><dd id="hs-release-2">—</dd></div>
<div><dt>Summit access today</dt><dd id="haleAccess">Checking NPS…</dd></div>
<div><dt>Sunrise reservation</dt><dd id="haleReservation">Checking rule…</dd></div>
</dl>
<ul class="release-rules">
<li>NPS limits you to one sunrise reservation per 3-day period, so you cannot hold a backup morning in the same stretch.</li>
<li>Reservations are not refunded or exchanged for weather, and the reservation holder must be present with ID.</li>
<li>Calling or visiting in person will not get you a reservation. <span id="haleAvailability">This page does not claim live ticket availability.</span></li>
</ul>
<p class="method-note">Dates are computed from NPS&#8217;s rule (about 60 days ahead, plus a portion 2 days ahead, both at 7:00 a.m. HST). Recreation.gov shows the exact opening for your date.</p>
<div class="official-actions">
<a href="https://www.recreation.gov/ticket/facility/253731" target="_blank" rel="noopener" data-track="haleakala_reservation_click">Check Recreation.gov →</a>
<a href="https://www.nps.gov/hale/planyourvisit/sunrise.htm" target="_blank" rel="noopener" data-track="haleakala_nps_sunrise">NPS sunrise page →</a>
<a href="https://www.nps.gov/hale/planyourvisit/conditions.htm" target="_blank" rel="noopener" data-track="haleakala_nps_conditions">NPS current conditions →</a>
</div>
</section>

<section class="climate-section" id="hs-climate" aria-labelledby="climateHead" hidden>
<p class="eyebrow">How often is it clear?</p>
<h2 id="climateHead">Summit humidity at sunrise in <span id="hs-climate-month">this month</span></h2>
<div class="climate-bar" id="hs-climate-bar" role="img"></div>
<p class="climate-legend" id="hs-climate-legend"></p>
<p class="method-note" id="hs-climate-note"></p>
</section>

<section class="morning-section" aria-labelledby="morningHead">
<p class="eyebrow">Plan the morning</p>
<h2 id="morningHead">Your sunrise morning, in order</h2>
<ol class="morning-timeline" id="haleTimeline">
<li><time>3:00 a.m. HST</time><div><strong>Summit entry window opens</strong><p>Vehicles entering the Summit District between 3:00 and 7:00 a.m. need a sunrise reservation.</p></div></li>
<li><time id="haleCivilTwilight">Loading…</time><div><strong>The sky starts to glow</strong><p>Civil twilight. Be parked and bundled up before this; the color build-up is often the best part.</p></div></li>
<li><time id="haleSunriseClock">Loading…</time><div><strong>Sun clears the horizon</strong><p>Sunrise bearing <span id="haleAzimuth">—</span> from the summit.</p></div></li>
<li><time>7:00 a.m. HST</time><div><strong>Reservation window ends</strong><p>Entry rules go back to normal after 7:00 a.m.</p></div></li>
</ol>
<p class="method-note">The road climbs a long series of switchbacks to the summit. Most visitors from the Kahului and south-shore resort areas allow roughly two hours of driving, and less from Upcountry. Parking is limited to designated lots and closes when full, and the entrance gate is about 30 minutes from the summit, so arrive early. Check road and parking notices on the NPS page before leaving.</p>
</section>

<section class="feel-section" aria-labelledby="feelHead">
<p class="eyebrow">What to bring</p>
<h2 id="feelHead">Cold, thin air and wind at the rim</h2>
<p class="method-note">Chance of rain near sunrise: <strong id="haleRain">loading</strong>.</p>
<div class="bring-grid">
<article><h3>Dress for winter</h3><p>The National Park Service warns that summit temperatures can drop below freezing around dawn, and wind makes it feel colder. Bring a warm jacket, hat and gloves, long pants and closed shoes, even if the beach you left was 78°F.</p></article>
<article><h3>Expect thin air</h3><p>At 10,023 feet, the air holds roughly 30 percent less oxygen than at sea level. Walk slowly, drink water, and watch for headache, dizziness or nausea. People with heart or lung conditions, and anyone pregnant, should talk to a doctor before going.</p></article>
<article><h3>Bring something to sit on</h3><p>Many visitors wait 30 to 60 minutes in the cold before the sun appears. A blanket, a thermos and a small flashlight make the wait far more comfortable.</p></article>
</div>
</section>

<section class="fallback-section" id="hs-fallback" aria-labelledby="fallbackHead">
<p class="eyebrow">If it is clouded in</p>
<h2 id="fallbackHead">Your plan B on the same road</h2>
<figure class="plan-b-fig"><img src="https://national-outdoor-core.vercel.app/assets/haleakala-photo-kalahaku.jpg" width="960" height="720" loading="lazy" decoding="async" alt="The sun low over broken cloud and ridges, seen from Kalahaku Overlook below the Haleakalā summit"><figcaption>Sunrise from Kalahaku Overlook, one of the lower viewpoints on the summit road. National Park Service photo, public domain.</figcaption></figure>
<div class="bring-grid">
<article><h3>Go lower, not home</h3><p>NPS points to Leleiwi and Kalahaku overlooks as the quieter alternatives to the summit at dawn. They sit lower on the same road, so conditions there can differ from the summit. Nothing here predicts that, so look at the sky as you climb.</p></article>
<article><h3>Decide where you are driving from</h3><p>Allow about two hours from Kahului and the south-shore resorts. Summit sensors count from eight hours before sunrise, so check this page when you wake and again before you leave the hotel, not at the gate.</p></article>
<article><h3>Know what you cannot change</h3><p>The reservation is not refunded or exchanged for weather, and only one is allowed per 3-day period. If the call is poor, the choice is between going anyway for the crater at daylight or keeping the morning free.</p></article>
</div>
</section>

<section class="hale-grid">
<article class="panel">
<p class="eyebrow">Safety</p>
<h2>Hazards can override visibility</h2>
<ul class="hazard-list" id="haleHazards"><li>Checking active NWS alerts for the summit point.</li></ul>
<p class="method-note">An active high-impact wind or winter warning is a hard decision gate even if the visibility signal is otherwise favorable.</p>
</article>
<article class="panel camera-panel live-only">
<p class="eyebrow">The sky right now</p>
<h2>Haleakalā all-sky camera</h2>
<div id="haleImagery"><p>Checking whether the newest LCO image is fresh enough to use.</p></div>
<p class="method-note">Imagery corroborates the decision only when freshness can be verified. A stale camera is explicitly excluded.</p>
</article>
</section>

<section class="faq-section">
<p class="eyebrow">The questions visitors actually ask</p>
<h2>How to read Haleakalā sunrise weather</h2>
<div class="faq-grid faq-list">
<details><summary>Will Haleakalā sunrise be cloudy?</summary><p>A sea-level or generic total-cloud forecast is not enough. Haleakalā reaches 10,023 feet, so the important question is whether moisture and cloud are at summit level, below it, or changing toward it.</p></details>
<details><summary>Can the summit be clear when an app says &#8220;cloudy&#8221;?</summary><p>Yes. Low marine cloud can cover much of Maui while the summit sits above that layer. This tool therefore uses the vertical atmospheric profile and summit observations rather than total cloud percentage as the core signal.</p></details>
<details><summary>Will I definitely be above the clouds?</summary><p>No. The above-cloud component is experimental. Local cap cloud, fast transitions and small-scale cloud can obscure the summit even when the broader moisture layer is lower.</p></details>
<details><summary>How cold and windy can sunrise be?</summary><p>The page shows the NWS near-sunrise temperature and wind for the summit, plus a calculated wind chill. Haleakalā National Park warns that summit conditions can change rapidly and can be below freezing around dawn.</p></details>
<details><summary>Do I need a reservation?</summary><p>For vehicle entry to the Summit District from 3:00–7:00 a.m. HST, NPS requires a sunrise reservation. This tool links to the official booking page but does not invent live ticket availability.</p></details>
<details><summary>What if the summit is clouded in?</summary><p>The reservation is not refunded for cloud. Lower viewpoints on the same road can sit below the cap cloud, and daylight views of the crater can still be striking. Check the call again before you leave the car.</p></details>
<details><summary>When should I check this page?</summary><p>Summit sensors only count toward the call within eight hours of sunrise. Check the evening before for the forecast picture, then again before you leave for the mountain.</p></details>
<details><summary>What does LOW confidence mean?</summary><p>It means key evidence is missing, stale, contradictory, or near an operating threshold. LOW confidence does not get silently converted into a favorable answer.</p></details>
</div>
</section>

<details class="method-details">
<summary>How the call is made, and the evidence behind it</summary>
<section class="scenario-section" aria-labelledby="scenarioHead">
<h2 id="scenarioHead">What each call means, and what flips it</h2>
<div class="scenario-grid" id="haleScenarios">
<article data-state="FAVORABLE"><span class="scn-tag go">FAVORABLE</span><h3>Good odds of a clear sunrise</h3><p>Dry air at summit level and a dry, steady summit reading. Small cap clouds can still form, so it is not a guarantee.</p><p class="flip"><b>Flips if:</b> summit humidity climbs quickly, or a wind or winter warning is issued.</p></article>
<article data-state="CHANGING"><span class="scn-tag verify">CHANGING</span><h3>Could go either way</h3><p>Humidity at the summit is moving fast, or the forecast and the summit sensors disagree. The view now may not be the view at sunrise.</p><p class="flip"><b>Resolves when:</b> the trend settles. Recheck shortly before you leave.</p></article>
<article data-state="UNFAVORABLE"><span class="scn-tag stop">UNFAVORABLE</span><h3>Plan for fog, cloud or rain</h3><p>Moist air at summit level, a wet summit reading, or a high-impact warning. Reservations are not refunded for cloud, so decide with this in mind.</p><p class="flip"><b>Flips if:</b> the air dries out and the summit trend improves before sunrise.</p></article>
<article data-state="UNCERTAIN"><span class="scn-tag verify">UNCERTAIN</span><h3>Not enough evidence</h3><p>Key data is missing, stale or too far ahead of sunrise to count. The tool abstains rather than guess.</p><p class="flip"><b>Resolves when:</b> summit readings fall inside the eight-hour decision window before sunrise.</p></article>
</div>
</section>
<section class="evidence-section live-only">
<h2>The evidence behind the call</h2>
<p class="section-lede">Everything above comes from these sources, using vertical GFS moisture, measured summit humidity and trend, hazards, access, sunrise geometry and live imagery. Each row shows what kind of evidence it is and how fresh it is.</p>
<div class="evidence-list" id="haleEvidence">
<article class="evidence-row"><div class="evidence-copy"><span class="evidence-type">LOADING</span><strong>Current evidence</strong><p>Retrieving source data and timestamps.</p></div></article>
</div>
<div class="degraded-box" id="haleDegraded" hidden></div>
</section>
<section class="hale-grid">
<article class="panel">
<h2>What the engine used</h2>
<ul class="source-list" id="haleSources"><li><strong>Loading sources…</strong></li></ul>
<p class="method-note">Generic total-cloud wording is context only. It does not select FAVORABLE, CHANGING, UNFAVORABLE or UNCERTAIN. The seven-morning strip is a forecast-only lean from GFS humidity at summit level; it has not been validated against past mornings at that lead time.</p>
</article>
<article class="panel">
<h2>No sunrise score. No beauty prediction. No guaranteed horizon.</h2>
<p>The decision engine uses deterministic rules. A dry 700 hPa profile can support a favorable call, but it cannot overrule a wet or rapidly changing summit observation. Boltwood sky-minus-ambient temperature is supporting evidence only. Camera and satellite-style spatial evidence are corroboration, not ground truth. When evidence is missing or contradictory, the valid answer is UNCERTAIN or CHANGING.</p>
<p class="eyebrow">How to use this result</p>
<p>Use the call, confidence and freshness together. Recheck close to departure. FAVORABLE is not a guarantee, CHANGING means conditions may not persist, and UNCERTAIN means the evidence is not strong enough to justify confidence.</p>
</article>
</section>
</details>

<section class="network">
<p class="eyebrow">Hawaii decision tools</p>
<h2>More live Hawaii planning</h2>
<div class="network-grid"><a href="/national-tools/kilauea-live/">Kīlauea live decision tool</a><a href="/national-tools/mauna-kea-tonight/">Mauna Kea stargazing tonight</a><a href="/big-island-snorkel/">Big Island snorkel today</a><a href="/national-tools/">Browse national live tools</a></div>
<p class="disclaimer">Official closures, warnings and reservation systems control. This tool is decision support, not a guarantee of visibility or access.</p>
</section>
</main>
<footer><div class="wrap">© 2026 Chris Izworski · <a href="/about/">About</a> · <a href="/tools/">Tools</a></div></footer>
</body>
</html>`;

fs.writeFileSync(out,html);
console.log('Generated custom Haleakalā sunrise decision page.');
