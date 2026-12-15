(() => {
  const root = document.querySelector('[data-tool-id="kona-manta-ray-night"]');
  if (!root) return;
  const OWNER = document.currentScript?.src ? new URL(document.currentScript.src).origin : 'https://national-outdoor-core.vercel.app';
  const TZ = 'Pacific/Honolulu';
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const event = (name, data = {}) => { try { window.va?.('event', { name, data }); window.gtag?.('event', name, data); } catch {} };
  const stamp = (iso) => iso ? new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(iso)) : 'unavailable';
  const clock = (iso) => iso ? new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(iso)).replace('AM', 'a.m.').replace('PM', 'p.m.') : '';
  const DOT = { GOOD: 'calm', WATCH: 'rougher', CHECK: 'unclear', ROUGH: 'rough', NO_DATA: 'no call' };
  const MEANS = {
    GOOD: 'Trips normally run on a night like this.',
    WATCH: 'Trips often still run, but the boat ride and the water can be bumpy. Ask about seasickness.',
    ROUGH: 'Expect your operator to cancel or move to the other site.',
    CHECK: 'The sources disagree. Your operator is the one to ask.',
    NO_DATA: 'No source could be read for this site.'
  };
  const dateLabel = (ymd) => { const [y, m, d] = ymd.split('-').map(Number); return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(Date.UTC(y, m - 1, d, 12))); };
  const CARD = { GOOD: 'go', WATCH: 'verify', CHECK: 'verify', ROUGH: 'stop', NO_DATA: 'verify' };
  const CHIP = { GOOD: 'CALM', WATCH: 'MODERATE', CHECK: 'CHECK', ROUGH: 'ROUGH', NO_DATA: 'NO_DATA' }; // reuse the beach-day chip colours
  const CONF = { MODERATE: 'Moderate confidence', LOW: 'Low confidence', NONE: 'No call' };
  const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const compass = (deg) => DIRS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
  const RANK = { GOOD: 0, WATCH: 1, CHECK: 2, ROUGH: 3, NO_DATA: 4 };

  let data = null, picked = '', loadSeq = 0, lastLoaded = 0;

  $('#mnDays').setAttribute('role', 'group');
  function renderDays() {
    $('#mnDays').innerHTML = data.nights.map((d) => {
      const dots = d.sites.map((s) => `<i class="mn-dot" data-call="${esc(s.decision.state)}" title="${esc(`${s.short}: ${DOT[s.decision.state] || ''}`)}"></i>`).join('');
      const said = d.sites.map((s) => `${s.short} ${DOT[s.decision.state] || ''}`).join(', ');
      const best = data.calmest === d.date && data.nights.length > 1;
      return `<button type="button" class="bd-day${d.date === picked ? ' on' : ''}" aria-pressed="${d.date === picked}" aria-label="${esc(`${d.label}, ${dateLabel(d.date)}: ${said}${best ? '. Calmest night' : ''}`)}" data-date="${esc(d.date)}"><b>${esc(d.label)}</b><small>${esc(dateLabel(d.date))}${best ? ' <em class="mn-best">Calmest</em>' : ''}</small><span class="mn-dots" aria-hidden="true">${dots}</span></button>`;
    }).join('');
    $('#mnDays').querySelectorAll('.bd-day').forEach((b) => b.addEventListener('click', () => { picked = b.dataset.date; event('manta_night_picked', { days_ahead: data.nights.findIndex((d) => d.date === picked) }); render(); }));
  }

  // Older production HTML shells also load this owner-hosted client.
  const nwsMethod = $('#mnNwsMod')?.closest('li');
  for (const node of nwsMethod?.childNodes || []) {
    if (node.nodeType === 3) node.textContent = node.textContent.replace('for west-facing leeward shores gives feet for the day.', 'for west-facing leeward shores gives a daytime or overnight range. The period is labeled on each site card.');
  }
  function siteCard(s, covered) {
    const d = s.decision;
    const nws = s.nws ? `${s.nws.lowFt}–${s.nws.highFt} ft (west-facing, ${s.nws.period === 'night' ? 'overnight outlook' : 'daytime context'})` : (covered ? 'not listed' : 'not available for this date');
    const m = s.sea;
    const sea = m ? `${m.peakM.toFixed(2)} m${m.periodS ? `, ${m.periodS} s` : ''}${m.dirDeg != null ? ` from ${compass(m.dirDeg)}` : ''} · rougher than ${m.percentile}% of evenings` : 'no reading';
    const w = s.wind ? `${s.wind.mph} mph from ${compass(s.wind.fromDeg)}${s.wind.onshoreMph >= 15 ? ' (onshore)' : ''}` : 'no reading';
    const chance = s.rain && s.rain.chancePct != null ? ` (${s.rain.chancePct}% chance)` : '';
    const before = s.rain ? (s.rain.prior24Mm == null ? 'the 24 h before is not in the forecast yet' : `${s.rain.prior24Mm} mm in the 24 h before`) : '';
    const rain = s.rain ? `${s.rain.windowMm == null ? 'no rain figure' : `${s.rain.windowMm} mm`}, 6–9 p.m.${chance}; ${before}` : 'no reading';
    const al = (s.alerts || []).map((a) => `<p class="bd-alert">${esc(a.event)}${a.endsIso ? ` until ${esc(stamp(a.endsIso))}` : ''}</p>`).join('');
    return `<article class="bd-coast" data-state="${esc(CARD[d.state] || 'verify')}">
      <header><h3>${esc(s.short)}</h3><span class="bd-chip" data-call="${esc(CHIP[d.state] || d.state)}">${esc(d.label)}</span></header>
      <p class="bd-say">${esc(d.plain)}${CONF[d.confidence] ? ` · ${esc(CONF[d.confidence])}` : ''}</p>
      <p class="mn-means">${esc(MEANS[d.state] || '')}</p>
      ${al}
      <dl class="bd-nums"><div><dt>NWS forecast</dt><dd>${esc(nws)}</dd></div><div><dt>Wave model, 6–9 p.m.</dt><dd>${esc(sea)}</dd></div><div><dt>Wind, 6–9 p.m.</dt><dd>${esc(w)}</dd></div><div><dt>Rain</dt><dd>${esc(rain)}</dd></div></dl>
      <ul class="bd-why">${(d.reasons || []).filter((r) => !/^(NWS west-facing|Wave model,)/.test(r)).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <p class="bd-ex">${esc(s.name)}</p>
    </article>`;
  }

  function render() {
    const night = data.nights.find((d) => d.date === picked) || data.nights[0];
    picked = night.date;
    renderDays();
    const best = Math.min(...night.sites.map((s) => RANK[s.decision.state]));
    $('.live-card').setAttribute('data-state', best === 0 ? 'go' : night.sites.every((s) => s.decision.state === 'ROUGH') ? 'stop' : 'verify');
    $('#mnEyebrow').textContent = `${night.label} · ${dateLabel(night.date)}${night.sunsetIso ? ` · sunset ${clock(night.sunsetIso)}` : ''} · rated 6 to 9 p.m. HST`;
    const names = night.sites.filter((s) => RANK[s.decision.state] === best).map((s) => s.short || s.name).join(' and ');
    $('#mnHeadline').textContent = night.summary ? `${night.label}: ${night.summary.title.charAt(0).toLowerCase()}${night.summary.title.slice(1)}` : best === 0 ? `${night.label}: calmer conditions at ${names}` : best === 1 ? `${night.label}: ask your operator about ${names}` : best === 3 ? `${night.label}: rough conditions reported; check each site below` : `${night.label}: no clear recommendation`;
    const note = night.nwsCovered ? 'Your boat goes to one of the two sites; your booking or the captain says which. This does not predict manta sightings.' : 'No NWS surf forecast reaches this date yet, so the sea call rests on the wave model. This does not predict manta sightings.';
    $('#mnPlain').replaceChildren(...(night.summary ? [Object.assign(document.createElement('b'), { className: 'mn-next', textContent: night.summary.action }), ' '] : []), Object.assign(document.createElement('span'), { className: 'mn-note', textContent: note }));
    $('#mnSites').innerHTML = night.sites.map((s) => siteCard(s, night.nwsCovered)).join('');
    const HC = window.HawaiiCharts;
    if (HC && $('#mnRuler')) {
      $('#mnRuler').innerHTML = HC.ruler(night.sites.map((s) => ({ name: s.short || s.name, value: s.sea ? s.sea.peakM : null, record: s.record })), 'm');
      $('#mnGrid').innerHTML = HC.grid(data.nights.map((d) => ({ label: d.label, states: d.sites.map((s) => s.decision.state) })), night.sites.map((s) => s.short || s.name));
    }
    const t = data.thresholds || {};
    const set = (id, v) => { const el = $(id); if (el && v != null) el.textContent = v; };
    set('#mnNwsMod', 4); set('#mnNwsLarge', 7); set('#mnModPct', t.modelModeratePct); set('#mnLargePct', t.modelLargePct);
    set('#mnFloorMod', t.seaMinModerateM); set('#mnFloorLarge', t.seaMinLargeM); set('#mnWind', t.onshoreWatchMph); set('#mnWindRough', t.onshoreRoughMph); set('#mnRain', t.rainWatchMm); set('#mnRainRough', t.rainRoughMm); set('#mnRunoff', t.runoffWatchMm);
    $('#mnSources').innerHTML = (data.sources || []).map((s) => `<li><strong>${esc(s.name)}</strong><span>${esc(s.note || (s.asOf ? `As of ${stamp(s.asOf)}` : ''))}</span><em>${s.ok ? 'OK' : 'DOWN'}</em></li>`).join('');
    $('#mnFresh').textContent = `Updated ${stamp(data.updated)}. The cutoffs are unvalidated starting rules.`;
    $('#mnError').hidden = true;
  }

  async function load(bust) {
    const seq = ++loadSeq;
    data = null;
    $('.live-card').setAttribute('data-state', 'verify');
    for (const id of ['mnSites', 'mnDays', 'mnRuler', 'mnGrid', 'mnSources']) $('#' + id).replaceChildren();
    $('#mnHeadline').textContent = 'Updating the forecast…';
    $('#mnPlain').textContent = 'Checking the selected date.';
    $('#mnFresh').textContent = 'Checking for a current forecast.';
    $('#mnError').hidden = true;
    try {
      const res = await fetch(`${OWNER}/api/kona-manta-ray-night?v=1${bust ? `&_=${Date.now()}` : ''}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(25000) });
      const p = await res.json();
      if (seq !== loadSeq) return;
      if (!res.ok || !p.ok) throw new Error(p.detail || p.error || `HTTP ${res.status}`);
      const age = Date.now() - Date.parse(p.updated);
      if (!Number.isFinite(age) || age < -5 * 60000 || age > 15 * 60000) {
        if (!bust) return load(true);
        throw new Error('The forecast could not be refreshed. Older ratings are hidden');
      }
      if (!Array.isArray(p.nights) || !p.nights.length) throw new Error('No forecast dates were returned');
      lastLoaded = Date.now();
      data = p;
      // Never keep showing a night that has passed: if the picked night is no longer offered, go to the first.
      if (!picked || !data.nights.some((d) => d.date === picked)) picked = data.nights[0].date;
      render();
      event('manta_loaded', { good: data.nights.filter((n) => n.sites.some((s) => s.decision.state === 'GOOD')).length });
    } catch (e) {
      if (seq !== loadSeq) return;
      lastLoaded = Date.now();
      data = null;
      $('.live-card').setAttribute('data-state', 'verify');
      for (const id of ['mnSites', 'mnDays', 'mnRuler', 'mnGrid', 'mnSources']) $('#' + id).replaceChildren();
      $('#mnHeadline').textContent = 'Could not load the sea conditions';
      $('#mnPlain').textContent = 'No current rating is available. Use the official checks below.';
      $('#mnFresh').textContent = 'Forecast unavailable; previous ratings have been removed.';
      const err = $('#mnError'); err.hidden = false;
      err.textContent = `${String(e.message || e)}. Check the National Weather Service Honolulu surf forecast (weather.gov/hfo) and ask your operator.`;
      err.append(' ', Object.assign(document.createElement('a'), { href: 'https://www.weather.gov/hfo/', textContent: 'Open the official Honolulu forecast' }));
    }
  }
  $('#mnRefresh').addEventListener('click', () => { event('manta_refresh'); load(true); });
  const stale = () => lastLoaded && Date.now() - lastLoaded > 10 * 60000;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && stale()) load(true); });
  setInterval(() => { if (!document.hidden && stale()) load(true); }, 60000);
  load();
})();
