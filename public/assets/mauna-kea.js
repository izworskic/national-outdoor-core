(() => {
  const root = document.querySelector('[data-tool-id="mauna-kea-tonight"]');
  if (!root) return;
  const OWNER = document.currentScript?.src ? new URL(document.currentScript.src).origin : 'https://national-outdoor-core.vercel.app';
  const TZ = 'Pacific/Honolulu';
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const event = (name, data = {}) => { try { window.va?.('event', { name, data }); window.gtag?.('event', name, data); } catch {} };
  const clock = (iso) => iso ? new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(iso)).replace(' AM', ' a.m.').replace(' PM', ' p.m.') : '—';
  const stamp = (iso) => iso ? new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(iso)) : 'unavailable';
  const ymdHst = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
  const plusDays = (ymd, n) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10); };
  const labelYmd = (ymd, long) => { const [y, m, d] = ymd.split('-').map(Number); return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', ...(long ? {} : {}) }).format(new Date(Date.UTC(y, m - 1, d, 12))); };
  const cToF = (c) => Math.round(c * 9 / 5 + 32);
  const CARD = { GO: 'go', MIXED: 'verify', CHECK: 'verify', UNCERTAIN: 'verify', TOO_FAR: 'verify', NO_GO: 'stop' };
  const CALL = { GO: 'GO', MIXED: 'PARTLY', NO_GO: 'NO-GO', UNKNOWN: 'NO DATA' };
  const PLAIN = {
    GO: 'Both halves look good',
    MIXED: 'One half should work',
    NO_GO: 'Not tonight',
    CHECK: 'The forecaster and the model disagree',
    UNCERTAIN: 'No weather call available',
    TOO_FAR: 'Moon and daylight are exact; the cloud call opens a week out'
  };
  const CONF = { MODERATE: 'Moderate confidence', LOW: 'Low confidence', NONE: 'No weather call' };

  const sel = $('#mk-evening'), dateIn = $('#mk-date');
  let chosen = '';
  let loadSeq = 0;

  // "Tonight" is decided by the server (it changes at dawn, not at midnight), so the picker is built from its answer.
  let serverToday = '';
  function buildPicker(today) {
    serverToday = today;
    let html = '<option value="">Tonight</option>';
    for (let i = 1; i < 7; i++) { const v = plusDays(today, i); html += `<option value="${v}">${esc(labelYmd(v))}</option>`; }
    html += '<option value="__other">Another date…</option>';
    sel.innerHTML = html;
    dateIn.min = today; dateIn.max = plusDays(today, 365);
    if (chosen) {
      if ([...sel.options].some((o) => o.value === chosen)) { sel.value = chosen; dateIn.hidden = true; }
      else { sel.value = '__other'; dateIn.hidden = false; dateIn.value = chosen; }
    } else { sel.value = ''; dateIn.hidden = true; }
  }
  function setChosen(v, fromUser) {
    chosen = v && DATE_RE.test(v) && v !== serverToday ? v : '';
    try { history.replaceState(null, '', chosen ? `#date=${chosen}` : location.pathname + location.search); } catch {}
    if (fromUser) event('maunakea_evening_picked', { days_ahead: chosen && serverToday ? Math.round((Date.parse(chosen) - Date.parse(serverToday)) / 864e5) : 0 });
    if (serverToday) buildPicker(serverToday);
    load();
  }
  sel.addEventListener('change', () => {
    if (sel.value === '__other') { dateIn.hidden = false; dateIn.focus(); return; }
    dateIn.hidden = true; setChosen(sel.value, true);
  });
  dateIn.addEventListener('change', () => { if (dateIn.value) setChosen(dateIn.value, true); });
  $('#mkRefresh').addEventListener('click', () => { event('maunakea_refresh'); load(true); });

  function fact(label, value) { return `<div class="fact"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`; }

  const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`);
  function renderNights(p) {
    const box = $('#mkNights');
    box.innerHTML = (p.nights || []).map((n) => {
      const win = Math.max(1, n.visitorMinutes || 0), free = n.visitorMoonFreeMinutes || 0;
      const h = Math.max(4, Math.round(Math.min(1, free / win) * 100));
      const sel = n.date === p.date;
      const pct = Math.round(n.moonIllumination * 100);
      return `<button type="button" role="listitem" class="mk-night${sel ? ' on' : ''}" data-date="${esc(n.date)}" aria-pressed="${sel}" aria-label="${esc(labelYmd(n.date))}: ${free} of ${win} minutes before 9 p.m. free of the moon, moon ${pct} percent lit">
        <span class="mk-bar-wrap"><span class="mk-bar" style="height:${h}%"></span></span>
        <b>${esc(free ? mins(free) : '0')}</b>
        <small>${esc(labelYmd(n.date).replace(/^(\w+), /, '$1 '))}</small>
        <em>${pct}%</em>
      </button>`;
    }).join('');
    box.querySelectorAll('.mk-night').forEach((b) => b.addEventListener('click', () => {
      const d = b.dataset.date; if (d && d !== p.date) setChosen(d, true);
    }));
    const a = p.astronomy || {}, v = a.visitor || {};
    const rise = a.moonriseIso ? `, moonrise ${clock(a.moonriseIso)}` : '';
    const set = a.moonsetIso ? `, moonset ${clock(a.moonsetIso)}` : '';
    $('#mkNightsNote').textContent = `Selected evening: ${a.moonPhase || ''}, ${Math.round((a.moonIllumination || 0) * 100)}% lit${rise}${set}. Stars come out about ${clock(v.fromIso)}; the Visitor Station closes at 9 p.m. A crescent under 25% lit is counted as dark.`;
  }

  const WEEK_STATE = { GO: 'Go', MIXED: 'Partly', NO_GO: 'No-go', CHECK: 'Check', UNCERTAIN: 'No call' };
  const WEEK_MOON = { DARK: 'Dark sky', PARTIAL: 'Part dark', MOONLIT: 'Moonlit', SHORT: 'Short' };
  const HALF = { GO: 'clear', MIXED: 'gaps', NO_GO: 'cloud', UNKNOWN: 'no data' };
  function renderWeek(p) {
    const wrap = $('#mkWeekWrap'), box = $('#mkWeek'), head = $('#mkWeekHead');
    if (!p.week?.length) { wrap.hidden = true; return; }
    wrap.hidden = false;
    const best = p.weekBest;
    head.textContent = !best
      ? 'No evening this week looks clear for stars before 9 p.m. yet. Tap a day to see why.'
      : best.allMoonlit
        ? `Every clear evening this week has the moon up before 9 p.m. Least moonlit: ${labelYmd(best.date)} (${best.moonPct}% lit).`
        : `Best evening this week for stars: ${labelYmd(best.date)}, clear with ${best.moon === 'DARK' ? 'a dark sky until 9 p.m.' : 'some moon-free sky before 9 p.m.'}`;
    box.innerHTML = p.week.map((n) => {
      const sel = n.date === p.date, isBest = best && n.date === best.date;
      const day = labelYmd(n.date).replace(/^(\w+), (\w+) /, '$1 ');
      return `<button type="button" role="listitem" class="mk-day${sel ? ' on' : ''}" data-date="${esc(n.date)}" data-state="${esc(n.state)}" aria-pressed="${sel}" aria-label="${esc(labelYmd(n.date))}: ${esc(WEEK_STATE[n.state] || n.state)}. Sunset ${esc(HALF[n.sunset] || '')}, stars ${esc(HALF[n.stars] || '')}, ${esc(WEEK_MOON[n.moon] || '')}${isBest ? '. Best evening this week' : ''}">
        <small>${esc(day)}</small>
        <b>${esc(WEEK_STATE[n.state] || n.state)}</b>
        <span>Sunset ${esc(HALF[n.sunset] || "—")}</span>
        <span>Stars ${esc(HALF[n.stars] || '—')}</span>
        <em data-moon="${esc(n.moon || '')}">${esc(WEEK_MOON[n.moon] || '')}</em>
        ${isBest ? '<i>Best</i>' : ''}
      </button>`;
    }).join('');
    box.querySelectorAll('.mk-day').forEach((b) => b.addEventListener('click', () => {
      const d = b.dataset.date; if (d && d !== p.date) { event('maunakea_week_pick', { state: b.dataset.state }); setChosen(d, true); }
    }));
  }

  function renderHalf(prefix, half, fallback) {
    const chip = $(`#mk${prefix}Chip`), why = $(`#mk${prefix}Why`), meta = $(`#mk${prefix}Meta`);
    if (!half) { chip.textContent = 'No call'; chip.dataset.call = 'NONE'; why.textContent = fallback; meta.textContent = ''; return; }
    chip.textContent = CALL[half.call] || half.call; chip.dataset.call = half.call; why.textContent = half.why;
    if (prefix === 'Sunset') {
      meta.textContent = half.seaOfClouds ? `Humidity at summit height ${half.rh600 ?? '—'}%. Low cloud ${half.lowCloudPct ?? '—'}% under a dry summit.` : `Humidity at summit height ${half.rh600 ?? '—'}%, mid-level cloud ${half.midCloudPct ?? '—'}%.`;
    } else {
      const late = half.lateNightClear == null ? '' : half.lateNightClear >= 0.7 ? ' Later in the night stays clear too.' : half.lateNightClear > 0 ? ' Later in the night turns patchy.' : ' Later in the night clouds over.';
      meta.textContent = (half.visitorStationInCloud ? 'The Visitor Station may sit in cloud (humidity near 9,000 feet is very high).' : 'Judged from the stars coming out until the 9 p.m. close.') + late;
    }
  }

  function render(p) {
    const d = p.decision || {};
    $('.live-card').setAttribute('data-state', d.state === 'TOO_FAR' ? 'info' : (CARD[d.state] || 'verify'));
    root.dataset.mode = p.mode;
    if (p.today && p.today !== serverToday) buildPicker(p.today);
    const evening = `evening of ${labelYmd(p.date)}`;
    $('#mkEyebrow').textContent = p.mode === 'tonight' ? (p.phase === 'night' ? `Tonight, under way · ${evening}` : `Tonight · ${evening}`) : `Planned · ${evening}`;
    root.dataset.horizon = p.decision?.state === 'TOO_FAR' ? 'far' : 'near';
    $('#mkStatus').textContent = d.label || 'No call';
    const conf = CONF[d.confidence];
    $('#mkPlain').textContent = `${PLAIN[d.state] || ''}${conf ? ` · ${conf}` : ''}`;
    $('#mkPlan').textContent = d.plan || '';
    $('#mkReasons').innerHTML = (d.reasons || []).map((r) => `<li>${esc(r)}</li>`).join('');

    const a = p.astronomy || {}, w = p.weather || {}, now = p.summitNow, v = p.visitor || a.visitor || {};
    const rows = [
      ['Sunset at the summit', `${clock(a.sunsetIso)} HST · summit closes ${clock(v.summitCloseIso)}`],
      ['Stars at the Visitor Station', v.minutes >= 20 ? `${clock(v.fromIso)} to 9 p.m.` : 'Twilight until close to 9 p.m.'],
      ['Moon before 9 p.m.', v.moonFaint ? `${Math.round((a.moonIllumination || 0) * 100)}% crescent, too faint to matter` : v.moonFreeMinutes >= (v.minutes || 0) - 10 ? `Down · ${Math.round((a.moonIllumination || 0) * 100)}% lit` : v.moonFreeMinutes >= 30 ? `Dark ${clock(v.moonFreeFromIso)} to ${clock(v.moonFreeToIso)}` : `Up · ${Math.round((a.moonIllumination || 0) * 100)}% lit, ${a.moonPhase || ''}`]
    ];
    if (w.tempSunsetC != null) rows.push(['Summit air at sunset (model)', `${cToF(w.tempSunsetC)}°F${w.sunsetFeelsLikeF != null && w.sunsetFeelsLikeF < cToF(w.tempSunsetC) - 1 ? `, feels like ${w.sunsetFeelsLikeF}°F` : ''}${w.sunsetWindMph != null ? ` · wind ${w.sunsetWindMph} mph` : ''}`]);
    if (w.maxWindMph != null) rows.push(['Strongest wind in the evening (model)', `${w.maxWindMph} mph`]);
    if (w.freezingLevelM != null) rows.push(['Freezing level', `${Math.round(w.freezingLevelM * 3.281).toLocaleString('en-US')} ft`]);
    if (now) rows.push(['Summit now (MKWC)', `${cToF(now.tempC)}°F, ${now.rh}% RH, wind ${now.windDir} ${now.windMph} mph`]);
    $('#mkFacts').innerHTML = rows.map(([l, v]) => fact(l, v)).join('');

    renderHalf('Sunset', p.sunset, d.state === 'TOO_FAR' ? 'The weather model reaches about a week ahead. Moon and sunset below are exact.' : 'The weather model was unavailable.');
    renderHalf('Stars', p.stars, d.state === 'TOO_FAR' ? 'Pick a night inside the week for a cloud call, or use the moon bars below to choose your best dark night.' : 'The weather model was unavailable.');

    // Road gate
    const rg = p.roadGate || {};
    const off = rg.official;
    if (off) {
      $('#mkRoadOfficial').textContent = off.status || 'Unavailable';
      $('#mkRoadOfficialNote').textContent = `Written ${stamp(off.messageIso)}${off.isDefault ? '. This is the quiet-season default and may not reflect today.' : ''}`;
    } else {
      $('#mkRoadOfficial').textContent = p.mode === 'tonight' ? 'Message unavailable' : 'Only shown for tonight';
      $('#mkRoadOfficialNote').textContent = p.mode === 'tonight' ? 'Call (808) 935-6268 before you drive.' : 'The weather center’s message describes today, not a future evening.';
    }
    const m = rg.model;
    const MODEL = { OPEN: 'No closure signal', CAUTION: 'Caution', AT_RISK: 'Road may close' };
    $('#mkRoadModel').textContent = m ? (MODEL[m.state] || m.state) : 'No model data';
    $('#mkRoadModelNote').textContent = m ? (m.why.join(' ') || 'Wind and freezing level look fine for the road.') : '';

    renderNights(p);
    renderWeek(p);

    // Forecaster
    const f = p.mkwc;
    const box = $('#mk-forecaster');
    if (f?.cloudText && p.mode === 'tonight') {
      box.hidden = false;
      $('#mkFcText').textContent = `${f.cloudText}${f.summaryText ? ' ' + f.summaryText : ''}`;
      $('#mkFcMeta').textContent = `Forecast for the night starting ${stamp(f.issuedIso)}${f.fresh ? '' : ' (out of date, not used as a cross-check)'}. Warnings: ${f.warning || 'none listed'}. Seeing ${f.seeingArcsec ? f.seeingArcsec.join('–') + ' arcsec' : 'not given'}; precipitable water ${f.precipitableWaterMm ? f.precipitableWaterMm.join('–') + ' mm' : 'not given'}.`;
    } else box.hidden = true;

    // Thresholds
    const t = p.thresholds || {};
    $('#mkThresholds').innerHTML = [
      ['Road wind limit', `${t.windStopMph} mph sustained or ${t.windGustStopMph} mph gusts`],
      ['Summit saturated', `humidity at 14,000 ft at or above ${t.summitMoistRh}%`],
      ['Summit damp', `humidity at or above ${t.summitDampRh}%`],
      ['Visitor Station in cloud', `humidity at 9,000 ft at or above ${t.visCloudRh}%`],
      ['Mid-level cloud', `cover at or above ${t.midCloudPct}%`],
      ['Stars window', 'stars out (sun 12° down) until the 9 p.m. close'],
      ['Stars GO', `${Math.round(t.starsGoFraction * 100)}% of that window clear`],
      ['Stars PARTLY', `${Math.round(t.starsMixedFraction * 100)}% of that window clear`]
    ].map(([l, v]) => fact(l, v)).join('');

    // Sources
    $('#mkSources').innerHTML = (p.sources || []).map((s) => `<li><strong>${esc(s.name)}</strong><span>${esc(s.note || (s.asOf ? `As of ${stamp(s.asOf)}` : ''))}</span><em>${s.ok === null ? 'N/A' : s.ok ? 'OK' : 'DOWN'}</em></li>`).join('');
    $('#mkFresh').textContent = `Updated ${stamp(p.updated)}. ${p.validated ? '' : 'Sky thresholds are unvalidated starting rules.'}`;
    $('#mkError').hidden = true;
  }

  let lastLoaded = 0;
  async function load(bust) {
    const seq = ++loadSeq;
    const qs = `${chosen ? `&date=${encodeURIComponent(chosen)}` : ''}${bust ? `&_=${Date.now()}` : ''}`;
    $('#mkStatus').textContent = 'Checking the summit…';
    $('.live-card').setAttribute('data-state', 'verify');
    for (const id of ['mkFacts', 'mkReasons', 'mkPlan', 'mkSources']) $('#' + id).replaceChildren();
    for (const css of ['.mk-halves', '.mk-road', '.mk-moon-section', '#mk-forecaster', '#mkWeekWrap']) $(css).hidden = true;
    $('#mkPlain').textContent = 'Checking the selected evening.';
    $('#mkFresh').textContent = 'Refreshing the forecast; previous ratings are hidden.';
    $('#mkError').hidden = true;
    try {
      const res = await fetch(`${OWNER}/api/mauna-kea?v=2${qs}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(25000) });
      const p = await res.json();
      if (seq !== loadSeq) return;
      if (res.status === 400 && /already passed/i.test(p.detail || '')) {
        // An old bookmark or a page left open past dawn: never show a past evening, fall back to tonight.
        chosen = '';
        try { history.replaceState(null, '', location.pathname + location.search); } catch {}
        await load(true);
        const f = $('#mkFresh'); if (f) f.textContent = 'That evening has passed, so this shows tonight. ' + f.textContent;
        return;
      }
      if (!res.ok || !p.ok) throw new Error(p.detail || p.error || `HTTP ${res.status}`);
      // A shared cache can hand back an old copy. If what we got is more than 15 minutes old, ask once for a fresh one.
      const age = Date.now() - Date.parse(p.updated);
      if (!Number.isFinite(age) || age < -5 * 60000 || age > 15 * 60000) {
        if (!bust) return load(true);
        throw new Error('The forecast could not be refreshed. Older ratings are hidden');
      }
      lastLoaded = Date.now();
      render(p);
      for (const css of ['.mk-halves', '.mk-road', '.mk-moon-section']) $(css).hidden = false;
      event('maunakea_loaded', { state: p.decision?.state, mode: p.mode });
    } catch (e) {
      if (seq !== loadSeq) return;
      lastLoaded = Date.now();
      $('.live-card').setAttribute('data-state', 'verify');
      for (const id of ['mkFacts', 'mkReasons', 'mkPlan', 'mkSources']) $('#' + id).replaceChildren();
      for (const css of ['.mk-halves', '.mk-road', '.mk-moon-section', '#mk-forecaster', '#mkWeekWrap']) $(css).hidden = true;
      $('#mkStatus').textContent = 'Could not load the evening';
      $('#mkPlain').textContent = 'No current rating is available. Check the official road and visitor information before leaving.';
      $('#mkPlan').textContent = '';
      const err = $('#mkError'); err.hidden = false;
      err.textContent = `${String(e.message || e)}. Check the Maunakea Weather Center directly before you drive: mkwc.ifa.hawaii.edu.`;
    }
  }
  // A tab left open must not keep showing yesterday's call.
  const stale = () => lastLoaded && Date.now() - lastLoaded > 10 * 60000;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && stale()) load(true); });
  setInterval(() => { if (!document.hidden && stale()) load(true); }, 60000);

  const hash = /#date=(\d{4}-\d{2}-\d{2})/.exec(location.hash)?.[1];
  chosen = hash || '';
  buildPicker(ymdHst(new Date())); // provisional until the server says what tonight is
  load();
})();
