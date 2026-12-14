(() => {
  const root = document.querySelector('[data-tool-id="kilauea-episode-watch"]');
  if (!root) return;
  const TZ = 'Pacific/Honolulu';
  // A missing element (an older copy of the page HTML) gets a detached stand-in, so the rest still renders.
  const $ = (s) => document.querySelector(s) || document.createElement('div');
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const event = (name, d = {}) => { try { window.va?.('event', { name, data: d }); window.gtag?.('event', name, d); } catch {} };
  const stamp = (iso) => iso ? new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(iso)) : 'unavailable';
  const dlab = (ymd) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(`${ymd}T12:00:00Z`));
  const wday = (ymd) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' }).format(new Date(`${ymd}T12:00:00Z`));
  const STATE = { GO: 'go', SOON: 'soon', OVERDUE: 'verify', NO_WINDOW: 'verify', WAIT: 'wait', NO_DATA: 'verify' };
  let data = null, loadSeq = 0, lastLoaded = 0;

  const dayNum = (ymd) => Math.floor(Date.parse(`${ymd}T12:00:00Z`) / 86400000);
  const ymdOf = (n) => new Date(n * 86400000 + 43200000).toISOString().slice(0, 10);
  function chance(starts, len) {
    const s = starts.map(dayNum); const a = s[0], b = s[s.length - 1];
    let hit = 0, total = 0;
    for (let d = a - len + 1; d <= b; d++) { total++; if (s.some((x) => x >= d && x <= d + len - 1)) hit++; }
    return { hit, total };
  }

  /** Nine or more days around the USGS window: past days faded, window days filled, today ringed. */
  function calendar(today, w) {
    const t = dayNum(today);
    let from = t - 1, to = t + 7;
    if (w) { from = Math.min(t - 1, dayNum(w.start) - 1); to = Math.max(from + 8, Math.min(dayNum(w.end) + 2, from + 13)); }
    const cells = [];
    for (let d = from; d <= to; d++) {
      const ymd = ymdOf(d), inWin = Boolean(w && ymd >= w.start && ymd <= w.end);
      const cls = ['kv-day', inWin ? 'win' : '', d < t ? 'past' : '', d === t ? 'today' : ''].filter(Boolean).join(' ');
      const tag = d === t ? 'Today' : inWin ? 'Window' : '';
      const [mon, num] = dlab(ymd).split(' ');
      cells.push(`<div class="${cls}" role="listitem" aria-label="${esc(`${wday(ymd)} ${dlab(ymd)}${inWin ? ', in the USGS window' : ''}${d === t ? ', today' : ''}`)}"><span>${esc(wday(ymd))}</span><b>${esc(num)}</b><small>${esc(mon)}</small>${tag ? `<em>${tag}</em>` : ''}</div>`);
    }
    return `<div class="kv-days" role="list">${cells.join('')}</div>`;
  }

  function calNote(today, w, call, hvo) {
    if (!hvo) return 'Without the USGS update there is no forecast window to show. Try Refresh, or the USGS page.';
    if (!w) return call.state === 'GO' ? 'Fountaining is under way now.' : 'The latest USGS update gives no date range for the next episode.';
    const len = dayNum(w.end) - dayNum(w.start) + 1;
    if (today < w.start) { const d = dayNum(w.start) - dayNum(today); return `The window opens in ${d} day${d === 1 ? '' : 's'} and runs ${len} day${len === 1 ? '' : 's'}.`; }
    if (today > w.end) { const d = dayNum(today) - dayNum(w.end); return `The window closed ${d} day${d === 1 ? '' : 's'} ago without fountaining.`; }
    return `Today is day ${dayNum(today) - dayNum(w.start) + 1} of ${len} in the USGS window.`;
  }

  /** One block per hour; colour is the viewing rating, the band behind marks night in Hawaiʻi. */
  // Charts are drawn at the width they will show at, so text stays readable on a phone.
  const widthOf = (sel) => Math.max(320, Math.min(900, Math.round(document.querySelector(sel)?.clientWidth || 720)));
  function strip(hours, W = 720) {
    if (!hours.length) return '';
    const H = 84, cw = W / hours.length, RC = { GOOD: '#2e7d57', FAIR: '#c58a1f', POOR: '#b23b3b' };
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Summit viewing conditions at the Uēkahuna overlook, hour by hour" class="hc-svg kv-svg">`;
    hours.forEach((h, i) => {
      const x = i * cw, night = h.hstHour < 6 || h.hstHour >= 18;
      if (night) s += `<rect x="${x.toFixed(1)}" y="4" width="${(cw + 0.3).toFixed(1)}" height="50" fill="#1d2a3a" opacity=".16"/>`;
      const bits = [`${h.hstHour}:00 HST`, h.rating.toLowerCase(), h.sky != null ? `sky ${h.sky}%` : '', h.pop != null ? `rain chance ${h.pop}%` : '', h.fog ? 'fog' : '', h.visKm != null ? `visibility ${h.visKm} km` : ''].filter(Boolean).join(', ');
      s += `<g><rect x="${(x + 0.5).toFixed(1)}" y="12" width="${Math.max(cw - 1, 1).toFixed(1)}" height="34" rx="3" fill="${RC[h.rating] || '#cfd5d1'}"/><title>${esc(bits)}</title></g>`;
      if (h.hstHour % 6 === 0) {
        const lab = h.hstHour === 0 ? 'midnight' : h.hstHour === 12 ? 'noon' : h.hstHour < 12 ? `${h.hstHour} am` : `${h.hstHour - 12} pm`;
        if ((W >= 500 || h.hstHour % 12 === 0) && x < W - 44) s += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="46" y2="60" stroke="#5a675f"/><text x="${(x + 3).toFixed(1)}" y="74" class="hc-tick">${lab}</text>`;
      }
    });
    return s + '</svg>';
  }

  /** Episode starts along a line from the first in the record to today; the run since the last is dashed. */
  function timeline(eps, today, W = 720) {
    const first = dayNum(eps[0].start.slice(0, 10)), last = Math.max(dayNum(today), dayNum(eps[eps.length - 1].start.slice(0, 10)));
    const H = 106, L = 14, R = 30, y = 58, every = W < 500 ? 4 : 3, x = (d) => L + ((d - first) / Math.max(last - first, 1)) * (W - L - R);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Each Kīlauea episode start in the record, from January to today" class="hc-svg kv-svg">`;
    s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#9aa89f" stroke-width="2"/>`;
    const y0 = new Date(`${eps[0].start.slice(0, 7)}-01T12:00:00Z`);
    for (let m = 0; m < 15; m++) {
      const d = new Date(Date.UTC(y0.getUTCFullYear(), y0.getUTCMonth() + m, 1, 12)); const n = Math.floor(d.getTime() / 86400000);
      if (n < first || n > last) continue;
      s += `<line x1="${x(n).toFixed(1)}" x2="${x(n).toFixed(1)}" y1="${y + 6}" y2="${y + 14}" stroke="#7c8a82"/><text x="${(x(n) + 3).toFixed(1)}" y="${y + 30}" class="hc-tick">${new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short' }).format(d)}</text>`;
    }
    const lastStart = dayNum(eps[eps.length - 1].start.slice(0, 10));
    if (dayNum(today) > lastStart) s += `<line x1="${x(lastStart).toFixed(1)}" x2="${x(dayNum(today)).toFixed(1)}" y1="${y}" y2="${y}" stroke="#b23b3b" stroke-width="3" stroke-dasharray="5 4"/><circle cx="${x(dayNum(today)).toFixed(1)}" cy="${y}" r="4" fill="#14201a"/><text x="${x(dayNum(today)).toFixed(1)}" y="${y - 32}" class="hc-tick" text-anchor="end" font-weight="700">today</text>`;
    const lastX = x(dayNum(eps[eps.length - 1].start.slice(0, 10)));
    eps.forEach((e, i) => {
      const cx = x(dayNum(e.start.slice(0, 10))).toFixed(1);
      const labelled = i === eps.length - 1 || (i % every === 0 && lastX - cx > 30);
      s += `<g><circle cx="${cx}" cy="${y}" r="7" fill="#d2511f" stroke="#fff" stroke-width="2"/><title>Episode ${e.n}: ${dlab(e.start.slice(0, 10))}</title></g>`;
      if (labelled) s += `<text x="${cx}" y="${y - 14}" class="hc-tick" text-anchor="middle">${e.n}</text>`;
    });
    return s + '</svg>';
  }

  function renderCalc() {
    const from = $('#kvFrom').value, to = $('#kvTo').value;
    const A = $('#kvChanceAnswer'), B = $('#kvChanceHvo');
    if (!from || !to || to < from) { A.textContent = 'Pick a first and last day.'; B.textContent = ''; return; }
    const len = Math.min(dayNum(to) - dayNum(from) + 1, 60);
    const c = chance(data.history.stats.starts, len);
    const pct = Math.round((c.hit / c.total) * 100);
    A.textContent = `In the 2026 record, ${pct}% of ${len}-day stretches (${c.hit} of ${c.total}) had an episode start in them.`;
    const w = data.hvo && data.hvo.window;
    if (!w) B.textContent = 'The USGS has not published a forecast window right now.';
    else if (w.end < from) B.textContent = `The USGS window (${dlab(w.start)} to ${dlab(w.end)}) ends before your dates, so the episode after that is the one that matters.`;
    else if (w.start > to) B.textContent = `The USGS window (${dlab(w.start)} to ${dlab(w.end)}) opens after your dates.`;
    else B.textContent = `The USGS window (${dlab(w.start)} to ${dlab(w.end)}) overlaps your dates. That raises the odds, but the start can fall on any day in the window, or after it.`;
    event('kilauea_dates_checked', { days: len, share: pct });
  }

  function render() {
    const c = data.call, hvo = data.hvo, h = data.history, st = h.stats, w = hvo && hvo.window;
    $('.kv-card').setAttribute('data-state', STATE[c.state] || 'verify');
    $('#kvLabel').textContent = c.label;
    const alert = $('#kvAlert');
    if (hvo && hvo.alertLevel) { alert.hidden = false; alert.dataset.c = hvo.colorCode || ''; alert.textContent = `${hvo.alertLevel}${hvo.colorCode ? ` / ${hvo.colorCode}` : ''}`; alert.title = 'USGS volcano alert level and aviation color code'; } else alert.hidden = true;
    $('#kvHeadline').textContent = c.headline;
    $('#kvPlain').textContent = c.plain;
    $('#kvCal').innerHTML = calendar(data.today, w);
    $('#kvCalNote').textContent = calNote(data.today, w, c, hvo);
    const last = h.episodes[h.episodes.length - 1];
    $('#kvSince').innerHTML = h.daysSinceLast != null ? `${Math.floor(h.daysSinceLast)} days <em>(ep. ${h.lastEpisodeNumber || last.n})</em>` : 'Not in the record';
    $('#kvTypical').innerHTML = `${Math.round(st.medianIntervalDays)} days <em>(median)</em>`;
    const cond = data.conditions;
    $('#kvNight').innerHTML = cond ? (cond.nightHours ? `${cond.nightGood} of ${cond.nightHours} <em>hours</em>` : `${cond.goodHours} of ${cond.hours.length} <em>hours</em>`) : 'Unavailable';
    $('#kvReasons').innerHTML = (c.reasons || []).map((r) => `<li>${esc(r)}</li>`).join('');
    $('#kvMeta').innerHTML = hvo ? `${hvo.alertLevel ? `<span class="kv-pill" data-c="${esc(hvo.colorCode)}">Alert level ${esc(hvo.alertLevel)}</span>` : ''}<span>Issued ${esc(stamp(hvo.issued))}</span><a href="${esc(hvo.noticeUrl)}" rel="noopener">Full USGS notice</a>` : '';
    $('#kvQuote').textContent = hvo ? hvo.summary : 'The USGS update could not be read right now. See the USGS Kīlauea page.';
    $('#kvHvoNote').textContent = hvo && h.historyStale ? `The USGS is now past episode ${last.n}, the last episode in the record below.` : (last.live ? `Episode ${last.n} was added to the record from this update.` : '');

    $('#kvStrip').innerHTML = cond ? strip(cond.hours, widthOf('#kvStrip')) : '<p class="method-note">Summit weather could not be read right now. The National Weather Service forecast for Volcano village is the next best check.</p>';
    $('#kvWxLine').textContent = cond ? `${cond.goodHours} of the next ${cond.hours.length} hours rate clear enough.${cond.nextGoodMs && cond.nowRating !== 'GOOD' ? ` The next clear hour is ${stamp(new Date(cond.nextGoodMs).toISOString())}.` : ''}${cond.nowGas ? ' Wind right now is from the south or southeast: check the park air quality page.' : ''}` : '';

    $('#kvTimeline').innerHTML = timeline(h.episodes, data.today, widthOf('#kvTimeline'));
    const HC = window.HawaiiCharts;
    if (HC) {
      $('#kvGaps').innerHTML = HC.bars(st.intervals.map((i) => i.days), st.intervals.map((i) => String(i.to)), { label: 'Days between Kīlauea episodes', unit: ' days', highlight: st.intervals.length - 1, line: h.daysSinceLast, lineLabel: h.daysSinceLast != null ? `${Math.round(h.daysSinceLast)} days so far` : '', everyLabel: 2 });
      $('#kvHours').innerHTML = HC.bars(st.startHour, st.startHour.map((_, i) => (i % 6 === 0 ? (i === 0 ? '12a' : i === 12 ? '12p' : i < 12 ? `${i}a` : `${i - 12}p`) : '')), { label: 'Episode start hour', unit: ' episodes' });
    }
    $('#kvHoursNote').textContent = `Count of the ${st.count} episodes by starting hour, Hawaiʻi time.`;
    $('#kvStats').innerHTML = [[`${st.count}`, `episodes, ${st.first} to ${st.last}`], [`${st.medianIntervalDays} days`, 'median gap'], [`${st.longestIntervalDays} days`, 'longest gap'], [`${st.minDurationHours} to ${st.maxDurationHours} h`, 'how long each lasted']].map(([b, s]) => `<div><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
    $('#kvFaqDur').textContent = `In 2026 episodes lasted ${st.minDurationHours} to ${st.maxDurationHours} hours. An episode can start and end while you are driving, so keep the day flexible.`;
    $('#kvMiss').innerHTML = h.knownMisses.map((m) => `<li><b>Episode ${m.episode}.</b> Window ${esc(m.window)}; it began ${esc(m.began)}, ${esc(m.note)}.</li>`).join('');
    const t = data.thresholds || {};
    const set = (id, v) => { const el = $(id); if (el && v != null) el.textContent = v; };
    set('#kvSoon', t.soonDays); set('#kvSoon2', t.soonDays);
    $('#kvSources').innerHTML = (data.sources || []).map((s) => `<li><strong>${esc(s.name)}</strong><span>${esc(s.note || (s.asOf ? `As of ${stamp(s.asOf)}` : ''))}</span><em>${s.ok ? 'OK' : 'DOWN'}</em></li>`).join('');
    $('#kvFresh').textContent = `USGS update ${hvo ? stamp(hvo.issued) : 'unavailable'}. Checked ${stamp(data.updated)}, and again while this page is open.`;
    const fromEl = $('#kvFrom'), toEl = $('#kvTo');
    if (!fromEl.value) { fromEl.value = data.today; toEl.value = ymdOf(dayNum(data.today) + 6); }
    renderCalc();
  }

  // Everything is read in this browser straight from USGS and the National Weather Service: no server function.
  // A 5-minute per-tab cache keeps repeat opens from re-calling them.
  const CACHE = 'kv-watch-v2', KNOWN = 'kv-episodes-v1';
  // Episodes this browser has already read from USGS updates, so the record keeps growing between releases.
  const known = () => { try { const k = JSON.parse(localStorage.getItem(KNOWN) || '[]'); return Array.isArray(k) ? k.slice(-12) : []; } catch { return []; } };
  const remember = (eps) => { try { localStorage.setItem(KNOWN, JSON.stringify(eps.filter((e) => e.live).map(({ n, start, end }) => ({ n, start, end })))); } catch {} };
  const cached = () => { try { const c = JSON.parse(sessionStorage.getItem(CACHE) || 'null'); return c && Date.now() - c.at < 300000 ? c.data : null; } catch { return null; } };
  const keep = (d) => { try { sessionStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), data: d })); } catch {} };
  async function load(bust) {
    const seq = ++loadSeq;
    try {
      const hit = bust ? null : cached();
      const json = hit || await window.KilaueaEngine.buildEpisodeWatch(Date.now(), { known: known() });
      if (seq !== loadSeq) return;
      if (!json || json.ok === false) throw new Error('Live source unavailable');
      if (!hit) { keep(json); remember(json.history.episodes); }
      data = json; lastLoaded = Date.now();
      const err = $('#kvError');
      err.hidden = !json.errors?.hvo;
      if (json.errors?.hvo) err.textContent = `The USGS update could not be read (${json.errors.hvo}). The USGS Kīlauea updates page has the forecast window in words.`;
      render();
      event('kilauea_watch_loaded', { state: json.call.state });
    } catch (e) {
      if (seq !== loadSeq) return;
      $('#kvError').hidden = false;
      $('#kvError').textContent = `Could not load the live read (${e.message}). The USGS Kīlauea updates page has the same forecast in words.`;
      $('#kvHeadline').textContent = 'Live read unavailable.';
      $('#kvLabel').textContent = 'No data';
      ['#kvSince', '#kvTypical', '#kvNight'].forEach((id) => { $(id).textContent = 'Unavailable'; });
    }
  }

  $('#kvRefresh').addEventListener('click', () => { event('kilauea_refresh'); load(true); });
  $('#kvShare').addEventListener('click', async () => {
    const url = location.href.split('#')[0], text = data ? data.call.headline : 'Kīlauea next eruption episode';
    try {
      if (navigator.share) await navigator.share({ title: document.title, text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); $('#kvShare').textContent = 'Link copied'; setTimeout(() => { $('#kvShare').textContent = 'Share'; }, 2500); }
      event('kilauea_share');
    } catch {}
  });
  document.querySelectorAll('[data-track]').forEach((a) => a.addEventListener('click', () => event(a.dataset.track)));
  let rs; window.addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if (!data) return; if (data.conditions) $('#kvStrip').innerHTML = strip(data.conditions.hours, widthOf('#kvStrip')); $('#kvTimeline').innerHTML = timeline(data.history.episodes, data.today, widthOf('#kvTimeline')); }, 250); });
  $('#kvFrom').addEventListener('change', () => data && renderCalc());
  $('#kvTo').addEventListener('change', () => data && renderCalc());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastLoaded > 15 * 60000) load(true); });
  setInterval(() => { if (!document.hidden && Date.now() - lastLoaded > 10 * 60000) load(true); }, 600000);
  load(false);
})();
