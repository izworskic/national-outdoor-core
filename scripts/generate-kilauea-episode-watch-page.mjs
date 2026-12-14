#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const out = path.join(root, 'public', 'national-tools', 'kilauea-episode-watch', 'index.html');
fs.mkdirSync(path.dirname(out), { recursive: true });

const canonical = 'https://chrisizworski.com/national-tools/kilauea-episode-watch/';
const title = 'Kīlauea Next Eruption Episode: USGS Forecast Window | Chris Izworski';
const description = "When is Kīlauea's next lava fountaining episode? The USGS forecast window day by day, whether today is in it, summit cloud and rain for the next 36 hours, and every 2026 episode.";
const jsonLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': 'https://chrisizworski.com/#website', url: 'https://chrisizworski.com/', name: 'Chris Izworski' },
    { '@type': 'WebApplication', '@id': `${canonical}#app`, name: 'Kīlauea Next Episode Watch', applicationCategory: 'TravelApplication', operatingSystem: 'Any', url: canonical, description },
    { '@type': 'WebPage', '@id': `${canonical}#page`, url: canonical, name: 'Kīlauea Next Episode Watch', isPartOf: { '@id': 'https://chrisizworski.com/#website' }, mainEntity: { '@id': `${canonical}#app` }, dateModified: '2026-12-14', inLanguage: 'en-US' }
  ]
}).replace(/</g, '\\u003c');

const html = `<!doctype html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:title" content="Kīlauea Next Eruption Episode: USGS Forecast Window">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="Kīlauea Next Eruption Episode: USGS Forecast Window">
<meta name="twitter:description" content="${description}">
<meta name="google-adsense-account" content="ca-pub-8222782620788075">
<link rel="stylesheet" href="https://national-outdoor-core.vercel.app/assets/breakout-live.css">
<link rel="stylesheet" href="https://national-outdoor-core.vercel.app/assets/big-island-beach-day.css">
<link rel="stylesheet" href="https://national-outdoor-core.vercel.app/assets/kilauea-episode-watch.css">
<script type="application/ld+json">${jsonLd}</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-Y5D2V2W7HN"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-Y5D2V2W7HN');</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8222782620788075" crossorigin="anonymous"></script>
<script defer src="/_vercel/insights/script.js"></script>
<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>
<script defer src="https://national-outdoor-core.vercel.app/assets/hawaii-charts.js"></script>
<script defer src="https://national-outdoor-core.vercel.app/assets/kilauea-engine.js"></script>
<script defer src="https://national-outdoor-core.vercel.app/assets/kilauea-episode-watch.js"></script>
</head>
<body class="beachday kilaueawatch" data-tool-id="kilauea-episode-watch">
<header class="site-header"><a class="brand" href="/">Chris Izworski</a><nav class="nav"><a href="/tools/">Tools</a><a href="/national-tools/">National tools</a><a href="/national-tools/live-decisions/">Live destinations</a></nav></header>
<main class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/national-tools/">National tools</a> / Hawaii / K&#299;lauea Next Episode Watch</nav>

<section class="kv-hero">
<p class="eyebrow">Hawai&#699;i Volcanoes National Park &middot; Live USGS read</p>
<h1>K&#299;lauea&#8217;s next eruption episode</h1>
<p class="lede">When the USGS expects the next lava fountains, whether today falls in that window, and whether the summit will be clear enough to see them.</p>
</section>

<section class="live-card kv-card" aria-labelledby="kvHeadline" data-state="verify">
<div class="kv-top"><span class="kv-label" id="kvLabel">Checking the volcano</span><span class="kv-pill" id="kvAlert" hidden></span></div>
<h2 class="status" id="kvHeadline">Reading the latest USGS update&hellip;</h2>
<p class="bd-plain" id="kvPlain">USGS forecast window, summit weather and the 2026 record.</p>
<div class="kv-cal" id="kvCal" aria-label="Days around the USGS forecast window"></div>
<p class="kv-calnote" id="kvCalNote"></p>
<div class="kv-nums" id="kvNums">
<div><span>Since the last episode ended</span><strong id="kvSince">&hellip;</strong></div>
<div><span>Typical gap in 2026</span><strong id="kvTypical">&hellip;</strong></div>
<div><span>Clear night hours at the overlook</span><strong id="kvNight">&hellip;</strong></div>
</div>
<div class="kv-actions">
<a class="kv-btn primary" id="kvLive" href="https://www.youtube.com/@usgs/streams" rel="noopener" data-track="kilauea_livestream">Watch the USGS livestream</a>
<a class="kv-btn" href="/national-tools/kilauea-live/" data-track="kilauea_live_link">Should I drive up now?</a>
<a class="kv-btn" id="kvAlerts" href="https://volcanoes.usgs.gov/vns2/" rel="noopener" data-track="kilauea_usgs_alerts">Get USGS alerts by email</a>
</div>
<ul class="kv-reasons" id="kvReasons"></ul>
<div class="fresh-row"><p class="fresh" id="kvFresh">Loading source freshness&hellip;</p><span class="fresh-actions"><button class="refresh" id="kvShare" type="button">Share</button><button class="refresh" id="kvRefresh" type="button">Refresh</button></span></div>
<div class="error" id="kvError" hidden></div>
<noscript><style>.kv-card .kv-top,.kv-card .status,.kv-card .bd-plain,.kv-cal,.kv-calnote,.kv-nums,.kv-card .fresh-row{display:none}</style><p class="kv-sub">This page reads the USGS update in your browser, so it needs JavaScript. The <a href="https://www.usgs.gov/volcanoes/kilauea/volcano-updates" rel="noopener">USGS K&#299;lauea updates page</a> has the same forecast window in words.</p></noscript>
</section>

<section class="kv-box panel" aria-labelledby="kvHvoHead">
<p class="eyebrow">In the USGS&#8217;s words</p>
<h2 id="kvHvoHead">Latest Hawaiian Volcano Observatory update</h2>
<div class="kv-meta" id="kvMeta"></div>
<blockquote class="kv-quote" id="kvQuote">Loading&hellip;</blockquote>
<p class="method-note" id="kvHvoNote"></p>
</section>

<section class="hc-wrap panel" aria-labelledby="kvWxHead">
<p class="eyebrow">Can you see it?</p>
<h2 id="kvWxHead">Summit sky at the U&#275;kahuna overlook, next 36 hours</h2>
<p>Fog and rain at the summit are the most common reason people drive up and see nothing. Each block is one hour, Hawai&#699;i time; the darker band is night, when the glow shows best.</p>
<div id="kvStrip" class="kv-strip"></div>
<div class="hc-key"><span><i style="background:#2e7d57"></i>clear enough</span><span><i style="background:#c58a1f"></i>mostly cloudy or showers possible</span><span><i style="background:#b23b3b"></i>fog, rain or very low visibility</span></div>
<p class="kv-sub" id="kvWxLine"></p>
</section>

<section class="kv-box panel" aria-labelledby="kvChanceHead">
<p class="eyebrow">Planning a trip</p>
<h2 id="kvChanceHead">Would an episode fall in your dates?</h2>
<div class="kv-calc"><label>First day<input type="date" id="kvFrom"></label><label>Last day<input type="date" id="kvTo"></label></div>
<p class="kv-answer" id="kvChanceAnswer" aria-live="polite"></p>
<p class="kv-sub" id="kvChanceHvo"></p>
<p class="method-note" id="kvChanceNote">This counts, across every window of that length in the 2026 record, how many contained at least one episode start. Nothing guarantees the pattern continues: after episode 54 the pause lasted 53 days.</p>
</section>

<section class="hc-wrap panel" aria-labelledby="kvRecHead">
<p class="eyebrow">The 2026 record</p>
<h2 id="kvRecHead">Every episode this year</h2>
<div id="kvTimeline" class="kv-timeline"></div>
<div class="kv-stats" id="kvStats"></div>
<div class="kv-grid">
<div><h3>Days between episodes</h3><div id="kvGaps"></div><p class="method-note">Each bar is the gap before that episode. The dashed line is how long it has been since the last one ended.</p></div>
<div><h3>What hour episodes started (Hawai&#699;i time)</h3><div id="kvHours"></div><p class="method-note" id="kvHoursNote">Count of episodes by starting hour.</p></div>
</div>
</section>

<section class="kv-box panel" aria-labelledby="kvMissHead">
<p class="eyebrow">How far to trust a window</p>
<h2 id="kvMissHead">Windows the USGS published, and what happened</h2>
<p class="kv-sub">USGS forecast windows come from how fast the summit is re-inflating. Most are close. Two I checked against the USGS&#8217;s own later notices were missed:</p>
<ul class="kv-miss" id="kvMiss"></ul>
<p class="method-note">This is not a hit rate: I read only these two cases by hand. The USGS says its windows are preliminary and can change.</p>
</section>

<section class="faq-section">
<p class="eyebrow">The questions visitors actually ask</p>
<h2>Seeing K&#299;lauea erupt</h2>
<div class="faq-list">
<details><summary>Is K&#299;lauea erupting right now?</summary><p>The summit has erupted in episodes since December 2024. Between episodes it is paused, with a glow and sometimes small overflows in the crater but no tall fountains. The top of this page says which one it is today, from the latest USGS update.</p></details>
<details><summary>When is the next episode?</summary><p>The USGS publishes a forecast window, usually a few days wide, from how fast the summit is re-inflating. The calendar at the top shows that window against today. Nobody can give the start hour.</p></details>
<details><summary>How long does an episode last?</summary><p id="kvFaqDur">In 2026 episodes lasted roughly 6 to 10 hours, and the two in November under 6. An episode can start and end while you are driving, so keep the day flexible.</p></details>
<details><summary>Where do I watch from?</summary><p>From the overlooks along Crater Rim Drive in Hawai&#699;i Volcanoes National Park, such as U&#275;kahuna and K&#299;lauea Overlook. The eruption area is closed. Parking can fill by about 10 a.m. during an episode.</p></details>
<details><summary>Can I watch it without going?</summary><p>Yes. The USGS runs livestream cameras on the summit, linked at the top of this page. Watching the stream is also the quickest way to see whether overflows or fountaining have started.</p></details>
<details><summary>What stops people seeing it?</summary><p>Low cloud, fog and rain at the summit, and sometimes gas or ash blowing across the overlooks. The weather strip covers cloud, rain, visibility and wind. Gas and closures are on the park&#8217;s own pages.</p></details>
<details><summary>How far is it?</summary><p>Hilo is under an hour away, Kailua-Kona about two to two and a half hours, before traffic.</p></details>
</div>
</section>

<details class="method-details">
<summary>How the call is made, and the sources behind it</summary>
<section class="bd-method" aria-labelledby="kvMethodHead">
<h2 id="kvMethodHead">The rules, published</h2>
<ol class="bd-rules">
<li><b>Fountaining now.</b> The latest USGS daily update says an episode is under way.</li>
<li><b>Watch closely.</b> The update describes precursor overflows, today falls inside the forecast window, or the window opens within <span id="kvSoon">3</span> days.</li>
<li><b>Not yet.</b> The window is more than <span id="kvSoon2">3</span> days away. <b>Past the window</b> means it has closed without fountaining. <b>No window yet</b> means the update gave no dates.</li>
<li><b>Summit weather</b> comes from the National Weather Service forecast grid at the overlook and is rated hourly: red for fog, visibility under 1.5 km, rain of 0.5 mm an hour or more, or a rain chance of 60 percent or more; gold for sky cover of 75 percent or more, a rain chance of 30 percent or more, light rain or visibility under 5 km; otherwise green.</li>
<li><b>Gas.</b> Wind from the south or southeast (100 to 210 degrees) can push volcanic gas toward the U&#275;kahuna and K&#299;lauea Overlook side, so the page flags it.</li>
<li><b>The record</b> lists only episodes whose start and end the USGS stated to the minute. When a new episode ends, its times are read from the &#8220;Summary of episode&#8221; paragraph of the next USGS update.</li>
</ol>
<p class="method-note"><b>Honest limit:</b> nobody can give the start time of an episode, only a range, and the page says so. The weather cutoffs are starting rules, not validated against real viewing trips. The NWS grid is about 2.5 km wide and its sky cover counts all cloud, so it can miss fog that sits on the crater rim or call a high-cloud night cloudy. The page never replaces the park&#8217;s webcams, its air quality alerts or the closures posted at the overlooks.</p>
</section>
<section class="bd-sources" aria-labelledby="kvSrcHead">
<h2 id="kvSrcHead">What the engine used</h2>
<ul class="source-list" id="kvSources"><li><strong>Loading sources&hellip;</strong></li></ul>
<p class="method-note">Official pages: <a href="https://www.usgs.gov/volcanoes/kilauea/volcano-updates" rel="noopener">USGS K&#299;lauea updates</a> &middot; <a href="https://www.usgs.gov/volcanoes/kilauea/webcams" rel="noopener">USGS webcams</a> &middot; <a href="https://www.nps.gov/havo/planyourvisit/eruption-viewing.htm" rel="noopener">NPS eruption viewing</a> &middot; <a href="https://www.nps.gov/havo/learn/nature/air-quality-alerts.htm" rel="noopener">NPS air quality</a></p>
</section>
</details>

<section class="network">
<p class="eyebrow">Hawaii decision tools</p>
<h2>More live Hawaii planning</h2>
<div class="network-grid"><a href="/national-tools/kilauea-live/">K&#299;lauea Live: should you go right now</a><a href="/big-island-snorkel/">Big Island snorkel today</a><a href="/national-tools/mauna-kea-tonight/">Mauna Kea stargazing tonight</a><a href="/national-tools/haleakala-sunrise/">Haleakal&#257; sunrise and summit weather</a></div>
<p class="disclaimer">This is decision support, not a safety system. The U.S. Geological Survey and the National Park Service control, and conditions at an active volcano change quickly. An independent site, not affiliated with any agency.</p>
</section>
</main>
<footer><div class="wrap">&copy; 2026 Chris Izworski &middot; <a href="/about/">About</a> &middot; <a href="/tools/">Tools</a></div></footer>
</body>
</html>`;

fs.writeFileSync(out, html);
console.log('Generated Kilauea Episode Watch page.');
