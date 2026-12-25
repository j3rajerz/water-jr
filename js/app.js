(() => {
  const S = JR.store.settings, C = JR.cal, n = C.num, VERSION = '1.5.0';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let loc, data = null, stale = false, fetchedAt = 0, models = null, extra = {}, range = 24, metric = 'temperature_2m', req = 0;

  /* ---------- formatting & icons ---------- */
  const COND = { 0: 'صاف', 1: 'عمدتاً صاف', 2: 'نیمه‌ابری', 3: 'ابری', 45: 'مه', 48: 'مه یخ‌زن', 51: 'نم‌نم سبک', 53: 'نم‌نم', 55: 'نم‌نم شدید', 56: 'نم‌نم یخ‌زن', 57: 'نم‌نم یخ‌زن', 61: 'باران سبک', 63: 'باران', 65: 'باران شدید', 66: 'باران یخ‌زن', 67: 'باران یخ‌زن شدید', 71: 'برف سبک', 73: 'برف', 75: 'برف سنگین', 77: 'دانه برف', 80: 'رگبار سبک', 81: 'رگبار', 82: 'رگبار شدید', 85: 'رگبار برف', 86: 'رگبار برف شدید', 95: 'رعدوبرق', 96: 'رعدوبرق و تگرگ', 99: 'رعدوبرق و تگرگ شدید' };
  const kind = c => c == null ? 'na' : c <= 1 ? 'clear' : c === 2 ? 'partly' : c === 3 ? 'cloud' : c <= 48 ? 'fog' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 95 ? 'storm' : 'rain';
  const sun = (x, y, r) => `<g class="i-sun"><circle cx="${x}" cy="${y}" r="${r * 1.45}" fill="url(#gGlow)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#gSun)"/></g>`;
  const moon = (x, y, r) => `<path fill="url(#gMoon)" d="M${x + r * .3} ${y - r}a${r} ${r} 0 1 0 ${r * .7} ${r * 1.6}a${r * .85} ${r * .85} 0 0 1 ${-r * .7} ${-r * 1.6}z"/>`;
  const cloud = (dy = 0, g = 'gCloud') => `<path class="i-cloud" transform="translate(0 ${dy})" fill="url(#${g})" d="M17 48a11 11 0 0 1-1-22 15 15 0 0 1 28-5 12 12 0 0 1 5 0 13.5 13.5 0 0 1 0 27z"/>`;
  const drops = `<g class="i-rain" stroke="#4db5ff" stroke-width="3.4" stroke-linecap="round"><path d="M22 48l-3 8M33 48l-3 8M44 48l-3 8"/></g>`;
  const flake = (x, y, r) => `<path d="M${x - r} ${y}h${2 * r}M${x - r / 2} ${y - r * .87}l${r} ${r * 1.74}M${x + r / 2} ${y - r * .87}l${-r} ${r * 1.74}"/>`;
  function icon(code, day = 1) {
    const k = kind(code), orb = day ? sun : moon;
    const body = {
      clear: orb(32, 32, 16), partly: orb(45, 21, 14) + `<g transform="translate(-2 9) scale(.92)">${cloud()}</g>`, cloud: cloud(-6, 'gCloud2') + cloud(3),
      fog: cloud(-8) + '<g stroke="#cfe0f5" stroke-width="3.5" stroke-linecap="round"><path d="M14 47h36M19 55h28"/></g>',
      rain: cloud(-7) + drops, storm: cloud(-7, 'gCloud2') + '<path fill="#ffd23f" d="M33 37l-10 15h7l-3 11 14-17h-8l4-9z"/>',
      snow: cloud(-8) + `<g class="i-snow" stroke="#e8f6ff" stroke-width="2.4" stroke-linecap="round">${flake(21, 50, 5)}${flake(34, 56, 5)}${flake(46, 49, 5)}</g>`,
      na: '<text x="32" y="42" text-anchor="middle" font-size="30" fill="currentColor">؟</text>' }[k];
    return `<svg class="wi" viewBox="0 0 68 64" role="img" aria-label="${COND[code] || 'نامشخص'}">${body}</svg>`;
  }
  const UI = {
    chart: '<path d="M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z"/>', home: '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>',
    clock: '<path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 2.4a7.6 7.6 0 110 15.2 7.6 7.6 0 010-15.2zM10.8 6.5v6.2l4.6 2.8 1.2-2-3.4-2V6.5z"/>',
    pin: '<path d="M12 2a8 8 0 00-8 8c0 6 8 12 8 12s8-6 8-12a8 8 0 00-8-8zm0 11a3 3 0 110-6 3 3 0 010 6z"/>',
    gear: '<path d="M10 2h4l.5 2.7 1.7.7 2.3-1.6 2.8 2.8-1.6 2.3.7 1.7L23 11v4l-2.6.5-.7 1.7 1.6 2.3-2.8 2.8-2.3-1.6-1.7.7-.5 2.6h-4l-.5-2.6-1.7-.7-2.3 1.6-2.8-2.8 1.6-2.3-.7-1.700L2 14v-4l2.6-.5.7-1.7-1.6-2.3 2.8-2.8 2.3 1.6 1.7-.7zM12 8.500a3.5 3.5 0 100 7 3.5 3.5 0 000-7z" transform="translate(-.5 -.3)"/>',
    refresh: '<path d="M12 4a8 8 0 017.4 5H16v2h7V4h-2v3A10 10 0 002 12h2a8 8 0 018-8zm8 8a8 8 0 01-15.4 3H8v-2H1v7h2v-3a10 10 0 0019-5z"/>',
    star: '<path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.300l7-.8z"/>',
    wind: '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M3 8h11a3 3 0 10-3-3M3 12h16a3 3 0 11-3 3M3 16h7"/>',
    drop: '<path d="M12 2s7 8 7 13a7 7 0 01-14 0c0-5 7-13 7-13z"/>',
    gauge: '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M4 18a9 9 0 1116 0M12 14l4-4"/>',
    eye: '<path d="M12 5C5 5 1 12 1 12s4 7 11 7 11-7 11-7-4-7-11-7zm0 11a4 4 0 110-8 4 4 0 010 8z"/>',
    cal: '<path d="M7 2v2H4v17h16V4h-3V2h-2v2H9V2zM6 9h12v10H6zm2 2v2h2v-2zm4 0v2h2v-2z"/>',
    warn: '<path d="M12 2L1 21h22zm-1 7h2v6h-2zm0 8h2v2h-2z"/>'
  };
  const ic = k => `<svg class="ui" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${UI[k]}</svg>`;
  const temp = (v, unit = true) => v == null || !isFinite(v) ? '—' : `<bdi dir="ltr">${n(S.temp === 'f' ? v * 9 / 5 + 32 : v)}°${unit ? (S.temp === 'f' ? 'F' : 'C') : ''}</bdi>`;
  const wind = v => v == null || !isFinite(v) ? '—' : `<bdi dir="ltr">${S.wind === 'ms' ? n(v / 3.6, 1) + ' m/s' : n(v) + ' km/h'}</bdi>`;
  const unit = (v, u, d = 0) => v == null ? '—' : `<bdi dir="ltr">${n(v, d)} ${u}</bdi>`;
  const pct = v => v == null ? '—' : `${n(v)}٪`;
  const dir = d => d == null ? '—' : ['شمالی', 'شمال شرقی', 'شرقی', 'جنوب شرقی', 'جنوبی', 'جنوب غربی', 'غربی', 'شمال غربی'][Math.round(d / 45) % 8];
  const condition = c => COND[c] || 'نامشخص';
  JR.ui = { icon, temp: v => temp(v), wind, condition };

  /* ---------- data ---------- */
  const key = l => `cache.${l.lat},${l.lon}`;
  const valid = x => x?.data?.hourly?.time?.at(-1) * 1000 > Date.now();

  async function load() {
    const my = ++req, l = loc;
    document.body.classList.add('loading'); renderSelectors();
    let cached = JR.store.get(key(l), null); if (!valid(cached)) cached = null;
    models = null; extra = {};
    JR.voice.stop();
    if (cached) { data = cached.data; fetchedAt = cached.at; stale = true; renderAll(); } else { data = null; skeleton(); }
    try {
      const d = await JR.api.forecast(l);
      if (my !== req) return;
      data = d; fetchedAt = Date.now(); stale = false;
      JR.store.set(key(l), { at: fetchedAt, data: d }) || JR.store.clearCache();
      renderAll(); $('error').hidden = true;
      improve(l, d, my);
    } catch (e) {
      if (my !== req) return;
      try {
        const b = await JR.fallback.forecast(l);
        if (my !== req) return;
        data = b; fetchedAt = Date.now(); stale = false;
        JR.store.set(key(l), { at: fetchedAt, data: b });
        renderAll(); document.body.classList.remove('loading');
        $('error').hidden = false;
        $('errorText').textContent = 'Open-Meteo در دسترس نیست. پیش‌بینی پشتیبان MET Norway نمایش داده می‌شود: کوتاه‌تر است و بعضی مقادیر (مثل احتمال بارش) را ندارد.';
        $('blendNote').textContent = 'منبع نمایش: MET Norway (پشتیبان)';
        JR.notify.push(l.name, JR.fc.alerts(b, S.alerts));
        JR.obs.nearest(l).then(o => { if (my === req) { extra.obs = o; renderHome(); $('blendNote').textContent = 'منبع نمایش: MET Norway (پشتیبان)' + (o ? ` · اکنون: ایستگاه ${o.station}` : ''); } }).catch(() => {});
        return;
      } catch {}
      if (my !== req) return;
      stale = true;
      $('error').hidden = false;
      $('errorText').textContent = `سرویس Open-Meteo در دسترس نیست (${e.status ? 'خطای ' + e.status : 'خطای شبکه یا پایان مهلت'}).` + (data ? '' : ' داده ذخیره‌شده‌ای هم برای این مکان وجود ندارد.');
      if (data) renderAll(); else { ['stats', 'rain', 'hourStrip', 'weekStrip', 'details', 'timeline', 'hourList', 'daily', 'alertList'].forEach(i => $(i).innerHTML = ''); $('hero').innerHTML = '<p class="pad">داده‌ای برای نمایش نیست. دوباره تلاش کنید.</p>'; }
    }
    document.body.classList.remove('loading');
    JR.obs.nearest(l).then(o => { if (my !== req) return; extra.obs = o; JR.verify.score(l, o); if (data) { renderHome(); renderModels(); } }).catch(() => {});
    for (const [k, fn] of [['air', JR.api.air], ['clim', JR.api.climate]])
      fn(l).then(v => { extra[k] = v; }).catch(() => { extra[k] = false; }).finally(() => { if (my === req) renderDetails(); });
    if (stale) JR.models.load(l).then(m => { if (my !== req) return; models = m; renderModels(); renderAgreement(); });
  }

  // Blend all models and ensembles into the base forecast, then cache what is shown.
  async function improve(l, base, my) {
    $('blendNote').textContent = 'در حال ترکیب منابع برای دقت بیشتر…';
    const [m, ens] = await Promise.all([JR.models.load(l),
      Promise.allSettled(['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless'].map(x => JR.api.ensemble(l, x)))]);
    if (my !== req) return;
    models = m;
    const good = ens.filter(r => r.status === 'fulfilled' && r.value?.hourly).map(r => r.value);
    extra.ens = good.find(e => e) || false;
    JR.verify.record(l, m);
    JR.verify.score(l, extra.obs);
    if (S.blend) data = JR.blend.apply(base, m, good, JR.verify.corrections(l));
    JR.store.set(key(l), { at: fetchedAt, data }) || JR.store.clearCache();
    renderAll();
    JR.notify.push(l.name, JR.fc.alerts(data, S.alerts));
  }

  /* ---------- rendering ---------- */
  function skeleton() {
    $('hero').innerHTML = '<div class="skel" style="height:260px"></div>';
    ['stats', 'rain', 'hourStrip', 'weekStrip', 'agree', 'details', 'timeline', 'hourList', 'daily', 'alertList'].forEach(i => $(i).innerHTML = '<div class="skel"></div>');
    $('updated').textContent = '—';
  }
  function now() {
    const i = JR.fc.nowIndex(data), h = data.hourly, pick = k => h[k][i];
    const c = data.current, fresh = c && Date.now() / 1000 - c.time < 3600;
    const o = extra.obs && !stale ? extra.obs : null;
    const ob = o ? { temperature_2m: o.temp, relative_humidity_2m: o.humidity, wind_speed_10m: o.wind, wind_direction_10m: o.dir } : {};
    if (o?.temp != null && pick('apparent_temperature') != null) ob.apparent_temperature = pick('apparent_temperature') + (o.temp - pick('temperature_2m'));
    const get = k => ob[k] != null ? ob[k] : data.blend && ['temperature_2m', 'apparent_temperature', 'wind_speed_10m'].includes(k) ? pick(k) : fresh && c[k] != null ? c[k] : pick(k);
    return { i, get, obs: o, vis: o?.visibility ?? pick('visibility') };
  }
  function todayIndex() { const k = C.key(Date.now() / 1000, data.timezone); return Math.max(0, data.daily.time.findIndex(t => C.key(t, data.timezone) === k)); }

  function renderAll() {
    renderSelectors(); renderHome(); renderHourly(); renderDaily(); renderDetails(); renderModels(); renderAgreement(); renderChart();
  }
  const groups = label => [['ایران', p => p.country !== 'DE'], ['آلمان', p => p.country === 'DE']]
    .map(([title, f]) => `<optgroup label="${title}">${JR.loc.provinces.filter(f).map(p => `<option value="${p.id}">${label(p)}</option>`).join('')}</optgroup>`).join('');
  function renderSelectors() {
    $('cityBtn').innerHTML = `<span>${esc(loc.name)}</span>${ic('pin')}`;
    const opts = groups(p => `${p.country === 'DE' ? 'ایالت' : 'استان'} ${p.name}`);
    $('province').innerHTML = opts + (loc.province ? '' : `<option value="">${esc(loc.provinceName)}</option>`);
    $('province').value = loc.province;
    $('favBtn').classList.toggle('on', JR.loc.isFav(loc));
    $('date').textContent = C.full(Date.now() / 1000, 'Asia/Tehran');
  }

  function renderHome() {
    const tz = data.timezone, d = data.daily, t = todayIndex(), { get, vis, obs } = now(), code = get('weather_code'), h = data.hourly;
    $('updated').textContent = C.time(fetchedAt / 1000, tz);
    $('tzNote').hidden = tz !== 'Europe/Berlin';
    $('stale').hidden = !stale;
    $('staleTime').textContent = `زمان دریافت: ${C.dayMonth(fetchedAt / 1000, tz)}، ${C.time(fetchedAt / 1000, tz)}`;
    const k = kind(code);
    $('hero').className = `hero glass k-${k} ${get('is_day') ? '' : 'night'} ${loc.province === 'yazd' ? 'yazd' : ''}`;
    $('hero').innerHTML = `<div class="fx ${k}">${'<i></i>'.repeat(k === 'rain' || k === 'snow' || k === 'storm' ? 18 : 0)}</div>
      <div class="bigicon">${icon(code, get('is_day'))}</div>
      <div class="now"><div class="big">${temp(get('temperature_2m'))}</div>
        <div class="cond">${condition(code)} ${icon(code, get('is_day'))}</div>
        <div class="feels">احساس دما: ${temp(get('apparent_temperature'))}</div></div>
      <div class="minmax"><div><b><em class="up">▲</em> ${temp(d.temperature_2m_max[t])}</b><span>بیشینه امروز</span></div>
        <div><b><em class="down">▼</em> ${temp(d.temperature_2m_min[t])}</b><span>کمینه امروز</span></div></div>`;
    const b = data.blend;
    $('blendNote').textContent = data.backup ? `منبع نمایش: ${data.backup} (پشتیبان)` : b && b.centres >= 3 ? `ترکیب ${n(b.sources)} منبع از ${n(b.centres)} مرکز پیش‌بینی${b.members ? ` و ${n(b.members)} عضو مجموعه` : ''}` : 'منبع نمایش: Open-Meteo (ترکیب چندمنبعی فعال نیست)';
    if (obs) $('blendNote').textContent += ` · دمای اکنون: اندازه‌گیری ایستگاه ${obs.station}، ساعت ${C.time(obs.time, tz)}`;
    const card = (i, title, val, sub = '') => `<div class="stat glass"><h4>${ic(i)} ${title}</h4><b>${val}</b>${sub && `<small>${sub}</small>`}</div>`;
    $('stats').innerHTML = card('wind', 'باد', wind(get('wind_speed_10m')), `<span class="arrow" style="transform:rotate(${get('wind_direction_10m') + 180}deg)">↑</span> ${dir(get('wind_direction_10m'))}`)
      + card('drop', 'رطوبت', pct(get('relative_humidity_2m'))) + card('gauge', 'فشار هوا', unit(get('pressure_msl'), 'hPa'))
      + card('eye', 'دید افقی', unit(vis == null ? null : vis / 1000, 'km'));

    const p = JR.fc.next24(data), w = JR.fc.windows(data), first = w[0], al = JR.fc.alerts(data, S.alerts);
    const when = first ? `${C.relDay(first.start, tz)} از ساعت ${C.time(first.start, tz)}` : 'تا ۷۲ ساعت آینده بارشی دیده نمی‌شود';
    const msgs = [];
    if (first) {
      msgs.push(`احتمال شروع ${first.type} ${when}${first.openEnd ? '' : ` تا ${C.relDay(first.end, tz)} ساعت ${C.time(first.end, tz)}`}.`);
      msgs.push(`بیشترین شدت پیش‌بینی‌شده (${JR.fc.intensity(first.peak)}) بین ساعت ${C.time(first.peakStart, tz)} تا ${C.time(first.peakEnd, tz)} است.`);
    }
    const hi = JR.fc.upcoming(data), maybe = [...Array(24).keys()].map(k => hi + k).find(i => h.all_centres?.[i] && h.precipitation[i] < 0.1 && h.wet_centres[i] / h.all_centres[i] >= 0.25);
    if (maybe !== undefined) msgs.push(`احتمال ضعیف‌تر: ${n(h.wet_centres[maybe])} مرکز از ${n(h.all_centres[maybe])} مرکز حدود ساعت ${C.time(h.time[maybe] - 3600, tz)} (${C.relDay(h.time[maybe] - 3600, tz)}) بارش می‌بینند.`);
    if (w.some(x => x.snow > 0)) msgs.push('احتمال بارش برف در ساعات آینده وجود دارد.');
    $('rain').innerHTML = `<button class="precip glass" data-go="hourly"><div class="p-ic">${icon(p.snow > 0 ? 73 : p.total >= 0.1 ? 61 : 3)}</div>
        <div><span>احتمال بارش</span><strong>${pct(p.prob)}</strong></div>
        <div class="sep"><span>${ic('drop')} بارش ۲۴ ساعت</span><b>${unit(p.total, 'mm', 1)}</b>${p.snow > 0 ? `<b>برف ${unit(p.snow, 'cm', 1)}</b>` : ''}<small>${when}</small></div></button>
      <button class="warn glass ${al.length ? 'active' : ''}" data-go="alerts"><h4>${ic('warn')} هشدار هواشناسی</h4><p>${al.length ? al[0].m : 'طبق داده فعلی، هشداری برای ۲۴ ساعت آینده نیست.'}</p>${al.length > 1 ? `<small>و ${n(al.length - 1)} مورد دیگر</small>` : ''}</button>
      ${msgs.length ? `<div class="msg glass">${msgs.map(m => `<p>${m}</p>`).join('')}</div>` : ''}`;

    const from = JR.fc.nowIndex(data);
    $('hourStrip').innerHTML = h.time.slice(from, from + 25).map((tm, k2) => { const i = from + k2; return `<button class="hcard ${k2 ? '' : 'cur'}" data-hour="${i}">
      <span>${k2 ? C.time(tm, tz) : 'اکنون'}</span>${icon(h.weather_code[i], h.is_day[i])}<b>${temp(h.temperature_2m[i], false)}</b><small>${pct(h.precipitation_probability[i])}</small></button>`; }).join('');
    $('weekStrip').innerHTML = d.time.slice(t, t + 7).map((tm, k2) => { const i = t + k2; return `<button class="dcard ${k2 ? '' : 'cur'}" data-day="${i}">
      <span>${C.weekday(tm, tz)}</span><span>${C.dayMonth(tm, tz)}</span>${icon(d.weather_code[i])}<b>${temp(d.temperature_2m_max[i], false)}<i>/${temp(d.temperature_2m_min[i], false)}</i></b></button>`; }).join('');
    $('alertList').innerHTML = al.length ? al.map(a => `<div class="alert glass"><h4>${ic('warn')} ${a.t}</h4><p>${a.m}</p></div>`).join('') : '<p class="muted">هشدار فعالی وجود ندارد. این هشدارها از داده پیش‌بینی ساخته می‌شوند و هشدار رسمی سازمان هواشناسی نیستند.</p>';
  }

  function renderHourly() {
    const h = data.hourly, tz = data.timezone, w = JR.fc.windows(data), from = JR.fc.nowIndex(data);
    const row = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;
    $('timeline').innerHTML = (w.length ? w.map(x => `<div class="glass window"><h4>${x.type} · ${C.relDay(x.start, tz)}</h4><div class="kv">
        ${row('شروع', C.time(x.start, tz))}${row('پایان', x.openEnd ? 'بعد از بازه بررسی' : `${C.relDay(x.end, tz)} ${C.time(x.end, tz)}`)}
        ${row('مدت بارش', n(x.hours) + ' ساعت')}${row('مقدار کل', unit(x.total, 'mm', 1))}${row('برف', unit(x.snow, 'cm', 1))}
        ${row('بیشینه شدت', `${unit(x.peak, 'mm/h', 1)} (${JR.fc.intensity(x.peak)})`)}${row('بیشینه احتمال', pct(x.prob))}
        ${row('دما حین بارش', `${temp(x.tmin)} تا ${temp(x.tmax)}`)}${x.tmin <= 0 || x.freezing ? row('یخبندان', 'احتمال یخ‌زدگی') : ''}</div></div>`).join('')
      : '<div class="glass window"><p>در ۷۲ ساعت آینده بارشی پیش‌بینی نشده است.</p></div>')
      + `<div class="glass window"><h4>خط زمان بارش (۲۴ ساعت) – احتمال و مقدار</h4><div class="bars">${h.time.slice(from + 1, from + 25).map((t, k) => { const i = from + 1 + k, p = h.precipitation_probability[i]; return `<div><small>${pct(p)}</small><span><i style="height:${p || 0}%"></i></span><em>${n(h.precipitation[i], 1)}</em><small>${C.time(t - 3600, tz)}</small></div>`; }).join('')}</div><p class="muted">عدد زیر هر ستون مقدار بارش (mm) آن ساعت است؛ ساعت، ابتدای بازه است.</p></div>`;
    let day = '';
    $('hourList').innerHTML = h.time.slice(from, from + 72).map((t, k) => {
      const i = from + k, dk = C.key(t, tz), head = dk !== day ? `<h3>${C.relDay(t, tz)}، ${C.dayMonth(t, tz)}</h3>` : ''; day = dk;
      return `${head}<button class="hrow glass ${k ? '' : 'cur'}" data-hour="${i}"><b>${C.time(t, tz)}</b>${icon(h.weather_code[i], h.is_day[i])}<strong>${temp(h.temperature_2m[i], false)}</strong>
        <span>احساس ${temp(h.apparent_temperature[i], false)}</span><span class="rainv">${pct(h.precipitation_probability[i])} · ${unit(h.precipitation[i], 'mm', 1)}${h.snowfall[i] > 0 ? ` · برف ${unit(h.snowfall[i], 'cm', 1)}` : ''}</span>
        <span>رطوبت ${pct(h.relative_humidity_2m[i])}</span><span>باد ${wind(h.wind_speed_10m[i])} ${dir(h.wind_direction_10m[i])}</span><span>ابر ${pct(h.cloud_cover[i])}</span><span>${unit(h.pressure_msl[i], 'hPa')}</span></button>`;
    }).join('');
  }

  function renderDaily() {
    const d = data.daily, tz = data.timezone, t = todayIndex();
    $('daily').innerHTML = d.time.slice(t).map((tm, k) => { const i = t + k; if (d.temperature_2m_max[i] == null) return '';
      return `${k === 7 ? '<p class="note">از روز هشتم به بعد قطعیت پیش‌بینی بسیار کمتر است؛ فقط روند کلی را نشان می‌دهد.</p>' : ''}<button class="drow glass ${k >= 7 ? 'far' : ''}" data-day="${i}">
        <div><b>${C.weekday(tm, tz)}</b><small>${C.dayMonth(tm, tz)}</small></div>${icon(d.weather_code[i])}<div><b>${temp(d.temperature_2m_max[i], false)} / ${temp(d.temperature_2m_min[i], false)}</b><small>${condition(d.weather_code[i])}</small></div>
        <small>احتمال ${pct(d.precipitation_probability_max[i])} · ${unit(d.precipitation_sum[i], 'mm', 1)}<br>برف ${unit(d.snowfall_sum[i], 'cm', 1)}<br>باد ${wind(d.wind_speed_10m_max[i])} · رطوبت ${pct(d.relative_humidity_2m_mean[i])}</small></button>`; }).join('');
  }

  function renderDetails() {
    if (!data) return;
    const { i, get, vis } = now(), h = data.hourly, d = data.daily, t = todayIndex(), tz = data.timezone;
    const box = (title, rows) => `<div class="glass window"><h4>${title}</h4><div class="kv">${rows.filter(r => r[1] !== '—').map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div></div>`;
    const trend = h.temperature_2m[Math.min(i + 6, h.time.length - 1)] - h.temperature_2m[i], w = JR.fc.windows(data)[0];
    let html = box('دما', [['اکنون', temp(get('temperature_2m'))], ['احساسی', temp(get('apparent_temperature'))], ['بیشینه', temp(d.temperature_2m_max[t])], ['کمینه', temp(d.temperature_2m_min[t])], ['روند ۶ ساعت', trend > 1 ? 'افزایشی' : trend < -1 ? 'کاهشی' : 'تقریباً ثابت']])
      + box('بارش', [['احتمال ۲۴ ساعت', pct(JR.fc.next24(data).prob)], ['مقدار ۲۴ ساعت', unit(JR.fc.next24(data).total, 'mm', 1)], ['شدت بیشینه', w ? JR.fc.intensity(w.peak) : '—'], ['شروع احتمالی', w ? `${C.relDay(w.start, tz)} ${C.time(w.start, tz)}` : '—']])
      + box('باد', [['سرعت', wind(get('wind_speed_10m'))], ['تندباد', wind(get('wind_gusts_10m'))], ['جهت', dir(get('wind_direction_10m'))]])
      + `<div class="compass glass"><span class="n">ش</span><span class="s">ج</span><span class="e">خ</span><span class="w">غ</span><div style="transform:rotate(${get('wind_direction_10m') + 180}deg)">↑</div></div>`
      + box('جو', [['رطوبت', pct(get('relative_humidity_2m'))], ['فشار (سطح دریا)', unit(get('pressure_msl'), 'hPa')], ['نقطه شبنم', temp(h.dew_point_2m[i])], ['دید افقی', unit(vis == null ? null : vis / 1000, 'km')], ['پوشش ابر', pct(get('cloud_cover'))]])
      + box('خورشید', [['طلوع', C.time(d.sunrise[t], tz)], ['غروب', C.time(d.sunset[t], tz)], ['طول روز', d.daylight_duration[t] ? `${n(Math.floor(d.daylight_duration[t] / 3600))} ساعت و ${n(Math.floor(d.daylight_duration[t] % 3600 / 60))} دقیقه` : '—'], ['شاخص UV اکنون', h.uv_index[i] == null ? '—' : n(h.uv_index[i], 1)], ['بیشینه UV', d.uv_index_max[t] == null ? '—' : n(d.uv_index_max[t], 1)]]);
    const a = extra.air?.current;
    html += a ? box('کیفیت هوا (مدل CAMS)', [['شاخص US AQI', n(a.us_aqi)], ['PM2.5', unit(a.pm2_5, 'µg/m³', 1)], ['PM10', unit(a.pm10, 'µg/m³', 1)], ['گردوغبار', unit(a.dust, 'µg/m³', 1)]])
      : `<div class="glass window muted">${extra.air === false ? 'سرویس کیفیت هوا در دسترس نیست.' : 'در حال دریافت کیفیت هوا…'}</div>`;
    html += box('سایر', [['ارتفاع تراز یخ', unit(h.freezing_level_height[i], 'm')], ['CAPE (ناپایداری)', unit(h.cape[i], 'J/kg')], ['نشانه رعدوبرق ۲۴ ساعت', h.weather_code.slice(i, i + 24).some(c => c >= 95) ? 'دارد' : 'ندارد']]);
    const e = extra.ens?.hourly;
    if (e) {
      const members = Object.keys(e).filter(k => k.startsWith('precipitation')), start = e.time.findIndex(x => x > Date.now() / 1000);
      const totals = members.map(m => e[m].slice(start, start + 24)).filter(a2 => start >= 0 && a2.every(v => v != null)).map(JR.fc.sum);
      if (totals.length) html += box('مجموعه (Ensemble) ECMWF – ۲۴ ساعت', [['اعضای دارای بارش', `${n(totals.filter(v => v >= 0.2).length)} از ${n(totals.length)}`], ['میانه مقدار', unit([...totals].sort((x, y) => x - y)[Math.floor(totals.length / 2)], 'mm', 1)], ['بیشینه مقدار', unit(Math.max(...totals), 'mm', 1)]]);
    } else if (extra.ens === false) html += '<div class="glass window muted">سرویس Ensemble در دسترس نیست.</div>';
    const cl = extra.clim?.properties?.parameter;
    if (cl) {
      const m = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][new Date().getMonth()];
      html += box('اقلیم بلندمدت همین ماه میلادی (NASA POWER – پیش‌بینی نیست)', [['میانگین دما', temp(cl.T2M?.[m])], ['میانگین بارش روزانه', unit(cl.PRECTOTCORR?.[m], 'mm', 2)]]);
    } else if (extra.clim === false) html += '<div class="glass window muted">سرویس NASA POWER در دسترس نیست.</div>';
    $('details').innerHTML = html;
  }

  function renderAgreement() {
    if (!models) { $('agree').innerHTML = '<div class="skel"></div>'; return; }
    const c = JR.models.consensus(models);
    $('agree').innerHTML = `<button class="agree glass l-${c.level}" data-go="models"><h4>${ic('chart')} توافق مدل‌ها: ${c.label}</h4><p>${c.text}</p>
      <div class="chips">${['ECMWF IFS', 'GFS (NOAA)', 'ICON (DWD)'].map(name => { const m = models.find(x => x.name === name), s = JR.models.summary(m); return `<span><b>${name.split(' ')[0]}</b>${s ? unit(s.total, 'mm', 1) : 'ناموجود'}</span>`; }).join('')}</div></button>`;
  }
  function renderModels() {
    if (!models) { $('modelList').innerHTML = '<div class="skel"></div>'; return; }
    const tz = data?.timezone || 'Asia/Tehran', c = JR.models.consensus(models);
    $('modelList').innerHTML = `<div class="glass window agree l-${c.level}"><h4>${c.label} <small dir="ltr">${c.en}</small></h4><p>${c.text}</p><p class="muted">قاعده: «توافق بالا» یعنی دست‌کم ۳ مدل، همگی درباره بارش/عدم بارش هم‌نظر، اختلاف بیشینه دما حداکثر ۴ درجه و اختلاف زمان شروع حداکثر ۶ ساعت. «متوسط» یعنی دست‌کم دوسوم مدل‌ها هم‌نظرند. این احتمال علمی کالیبره‌شده نیست و توافق مدل‌ها تضمین وقوع نیست. IFS و AIFS هر دو از ECMWF هستند و کاملاً مستقل نیستند.</p></div>`
      + models.map(m => { const s = JR.models.summary(m);
        if (!s) return `<div class="glass window"><h4>${m.name}</h4><p class="muted">در دسترس نیست${m.error ? ': ' + esc(m.error) : ''}</p></div>`;
        const rows = [['بارش', s.wet ? 'پیش‌بینی می‌شود' : 'قابل‌توجه نیست'], ['مقدار', unit(s.total, 'mm', 1)], ['شروع', s.start ? `${C.relDay(s.start, tz)} ${C.time(s.start, tz)}` : '—'], ['احتمال', pct(s.prob)], ['برف', unit(s.snow, 'cm', 1)], ['دما', `${temp(s.tmin)} تا ${temp(s.tmax)}`], ['بیشینه باد', wind(s.wind)], ['وضعیت شاخص', s.code == null ? '—' : condition(s.code)],
          ['آغاز اجرای مدل', m.run ? `${C.dayMonth(m.run, 'Asia/Tehran')} ${C.time(m.run, 'Asia/Tehran')}` : 'اعلام نشده'], ['بازه', '۲۴ ساعت آینده']];
        return `<div class="glass window"><h4>${m.name}</h4><div class="kv">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div></div>`; }).join('');
    const o = extra.obs;
    if (o) {
      const t = Math.round(o.time / 3600) * 3600;
      const rows = models.filter(m => m.data).map(m => [m.name, m.data.hourly.temperature_2m[m.data.hourly.time.indexOf(t)]]).filter(r => r[1] != null);
      if (rows.length) $('modelList').insertAdjacentHTML('afterbegin', `<div class="glass window"><h4>مقایسه با ایستگاه ${esc(o.name)} (${C.time(o.time, tz)})</h4><div class="kv"><div><span>اندازه‌گیری واقعی</span><b>${temp(o.temp)}</b></div>${rows.map(r => `<div><span>${r[0]}</span><b>${temp(r[1])} · خطا ${n(Math.abs(r[1] - o.temp), 1)}</b></div>`).join('')}</div><p class="muted">این فقط یک لحظه است و رتبه‌بندی دائمی مدل‌ها نیست.</p></div>`);
    }
    const names = { ecmwf: 'ECMWF', noaa: 'NOAA', dwd: 'DWD', eccc: 'کانادا', ukmo: 'بریتانیا', mf: 'فرانسه', jma: 'ژاپن', cma: 'چین' }, sk = JR.verify.report(loc);
    $('modelList').insertAdjacentHTML('beforeend', `<div class="glass window"><h4>کارنامهٔ دما در ${esc(loc.name)}</h4>${sk.length ? `<div class="kv">${sk.map(r => `<div><span>${names[r.centre] || r.centre} · ${n(r.n)} نمونه</span><b>میانگین خطا ${n(r.mae, 1)}°${r.active ? ' · تصحیح فعال' : ''}</b></div>`).join('')}</div>` : '<p>هنوز نمونه‌ای ثبت نشده است.</p>'}<p class="muted">با هر بار استفاده، پیش‌بینی‌ها با گزارش ایستگاه نزدیک مقایسه می‌شوند. تصحیح پس از دست‌کم ۱۲ نمونه در ۳ روز فعال می‌شود. بدون ایستگاه نزدیک، چیزی ثبت نمی‌شود.</p></div>`);
    renderModelChart();
  }
  function renderModelChart() {
    const ok = (models || []).filter(m => m.data); if (!ok.length) return;
    const base = ok[0].data.hourly.time, start = base.findIndex(t => t > Date.now() / 1000 - 3600), times = base.slice(start, start + Math.min(range, 168));
    const colors = ['#f5c451', '#ff8fa3', '#4db5ff', '#5ee0c1', '#c4a5ff', '#ffffff', '#ff9d4d', '#a6e36b', '#e87bff', '#8aa0c8'], k = $('modelVar').value;
    JR.charts.draw('modelChart', 'line', times.map(t => range > 48 ? C.dayMonth(t, data?.timezone || 'Asia/Tehran') : C.time(t, data?.timezone || 'Asia/Tehran')),
      ok.map((m, j) => { const map = new Map(m.data.hourly.time.map((t, i) => [t, m.data.hourly[k][i]])); return { label: m.name, borderColor: colors[j], backgroundColor: colors[j], data: times.map(t => map.get(t) ?? null) }; }));
  }
  function renderChart() {
    if (!data) return;
    const tz = data.timezone, h = data.hourly, from = JR.fc.nowIndex(data), bar = metric === 'precipitation';
    let labels, values;
    if (range === 384) {
      const d = data.daily, k = { temperature_2m: 'temperature_2m_max', precipitation: 'precipitation_sum', precipitation_probability: 'precipitation_probability_max', wind_speed_10m: 'wind_speed_10m_max', relative_humidity_2m: 'relative_humidity_2m_mean' }[metric];
      labels = d.time.map(t => C.dayMonth(t, tz)); values = d[k];
    } else {
      labels = h.time.slice(from, from + range).map(t => range > 48 ? C.dayMonth(t, tz) : C.time(t, tz)); values = h[metric].slice(from, from + range);
    }
    if (metric === 'temperature_2m' && S.temp === 'f') values = values.map(v => v == null ? v : v * 9 / 5 + 32);
    if (metric === 'wind_speed_10m' && S.wind === 'ms') values = values.map(v => v == null ? v : +(v / 3.6).toFixed(1));
    const name = $('chartVar').selectedOptions[0].text + (range === 384 ? (metric === 'temperature_2m' || metric === 'wind_speed_10m' ? ' (بیشینه روزانه)' : ' (روزانه)') : '');
    $('chartTitle').textContent = name;
    JR.charts.draw('mainChart', bar ? 'bar' : 'line', labels, [{ label: name, data: values, borderColor: '#f5c451', backgroundColor: bar ? '#4db5ff' : 'rgba(245,196,81,.18)', fill: !bar }]);
  }

  /* ---------- source self-test ---------- */
  async function testSources() {
    const l = loc, list = [['پیش‌بینی Open-Meteo', () => JR.api.forecast(l)], ...JR.models.LIST.map(m => [m.name, () => JR.api.model(l, m.id)]),
      ['MET Norway', () => JR.api.metno(l)], ['مجموعه (Ensemble)', () => JR.api.ensemble(l)], ['کیفیت هوا', () => JR.api.air(l)],
      ['ایستگاه‌های واقعی', () => JR.obs.nearest(l).then(o => { if (!o) return 'وصل است؛ گزارش تازه‌ای نزدیک این شهر نیست'; return `${o.station}، فاصله ${n(o.dist)} کیلومتر`; })],
      ['NASA POWER', () => JR.api.climate(l)], ['جستجوی شهر', () => JR.api.geocode('یزد')], ['رادار RainViewer', () => JR.api.json('https://api.rainviewer.com/public/weather-maps.json')]];
    modal('آزمایش منابع', list.map((x, i) => `<p class="src-row">${x[0]}: <b id="t${i}">در حال بررسی…</b></p>`).join(''));
    await Promise.all(list.map(async ([, fn], i) => {
      let out;
      try { const r = await fn(); out = '✅ ' + (typeof r === 'string' ? r : 'وصل است'); }
      catch (e) { out = '❌ ' + (e.status ? 'خطای ' + n(e.status) : 'پاسخ دریافت نشد'); }
      const el = $('t' + i); if (el) el.textContent = out;
    }));
  }
  async function shareReport() {
    const text = document.querySelector('.report')?.textContent; if (!text) return;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); $('voiceMsg').textContent = 'متن کپی شد.'; } }
    catch (e) { if (e.name !== 'AbortError') $('voiceMsg').textContent = 'اشتراک‌گذاری انجام نشد.'; }
  }

  /* ---------- province overview & picture card ---------- */
  async function provinceSheet() {
    const p = JR.loc.provinces.find(x => x.id === loc.province) || JR.loc.provinces[0];
    modal(`نمای ${p.country === 'DE' ? 'ایالت' : 'استان'} ${p.name}`, '<div class="skel"></div>');
    try {
      const rows = await JR.extras.province(p), tz = rows[0]?.tz || 'Asia/Tehran';
      $('sheetBody').innerHTML = rows.map(r => `<button class="item prov ${r.window ? 'wet' : ''}" data-city="${p.id}/${r.city.id}"><b>${esc(r.city.name)}</b> <span>${temp(r.temp)}</span><small>${r.window ? `${r.window.type} از ${C.relDay(r.window.start, tz)} ${C.time(r.window.start, tz)} · حدود ${unit(r.window.total, 'mm', 1)}` : 'تا ۴۸ ساعت بارشی دیده نمی‌شود'}</small></button>`).join('') + '<p class="muted">مرتب بر اساس زمان شروع بارش. منبع: Open-Meteo (بدون ترکیب چندمنبعی؛ برای دقت بیشتر روی شهر بزنید).</p>';
    } catch { $('sheetBody').innerHTML = '<p>دریافت داده استان/ایالت ناموفق بود.</p>'; }
  }
  async function shareCard() {
    if (!data) return alert('هنوز داده‌ای دریافت نشده است.');
    if (stale) return alert('داده فعلی ذخیره‌شده و قدیمی است؛ برای ساخت کارت ابتدا به‌روزرسانی کنید.');
    const blob = await JR.extras.card(data, loc.name, now().get('temperature_2m'), loc.province === 'yazd');
    const file = new File([blob], 'jr-weather.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* ---------- voice ---------- */
  async function report(which) {
    if (!data) return alert('هنوز داده‌ای دریافت نشده است.');
    const t = (data.timezone === 'Europe/Berlin' ? 'ساعت‌ها به وقت محلی آلمان است. ' : '') + JR.voice.text(data, loc.name, which, { stale, temp: now().get('temperature_2m') });
    modal(which ? 'گزارش صوتی فردا' : 'گزارش صوتی امروز', `<p class="report">${esc(t)}</p><p class="muted" id="voiceMsg"></p>
      <div class="row"><button class="btn" data-say="${which}">پخش دوباره</button><button class="btn" data-act="share">اشتراک متن</button><button class="btn" data-act="hush">توقف صدا</button></div>`);
    const err = await JR.voice.speak(t, m => { const el = $('voiceMsg'); if (el) el.textContent = m; });
    if (err) $('voiceMsg').textContent = err;
  }

  /* ---------- UI actions ---------- */
  function go(page) {
    document.querySelectorAll('.page').forEach(p => p.hidden = p.id !== 'p-' + page);
    document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.go === page));
    scrollTo(0, 0);
    if (page === 'map') JR.map.show(loc);
    if (page === 'hourly') renderChart();
    if (page === 'models') renderModelChart();
  }
  function choose(l) { loc = l; JR.store.set('last', l); $('sheet').close(); load(); }
  function modal(title, html) { $('sheetTitle').innerHTML = title; $('sheetBody').innerHTML = html; if (!$('sheet').open) $('sheet').showModal(); }
  const item = (l, i) => `<button class="item" data-pick="${i}">${esc(l.name)} <small>${esc(l.provinceName)}</small></button>`;
  let pickList = [];
  function citySheet() {
    const favs = JR.loc.favorites(), cities = JR.loc.all().filter(c => c.province === (loc.province || S.province));
    pickList = [...favs, ...cities];
    modal('انتخاب مکان', `<form id="searchForm"><input id="q" type="search" placeholder="جستجوی شهر در ایران…" required minlength="2"><button class="btn">جستجو</button></form>
      <div class="row"><button class="btn" data-act="gps">${ic('pin')} موقعیت من</button><button class="btn" data-act="fav">${ic('star')} ${JR.loc.isFav(loc) ? 'حذف از علاقه‌مندی' : 'ذخیره این مکان'}</button><button class="btn" data-act="compare">مقایسه دو شهر</button></div>
      <div id="results"></div>${favs.length ? `<h4>علاقه‌مندی‌ها</h4><div class="grid">${favs.map(item).join('')}</div>` : ''}<h4>شهرها</h4><div class="grid">${cities.map((c, i) => item(c, favs.length + i)).join('')}</div>`);
  }
  function compareSheet() {
    const list = [...JR.loc.all(), ...JR.loc.favorites().filter(f => !f.id || String(f.id).startsWith('g'))];
    const opts = sel => list.map((c, i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    modal('مقایسه دو شهر', `<div class="row"><select id="cmpA">${opts(0)}</select><select id="cmpB">${opts(11)}</select></div><div id="cmp"></div>`);
    const run = async () => {
      const a = list[$('cmpA').value], b = list[$('cmpB').value]; $('cmp').innerHTML = '<div class="skel"></div>';
      try {
        const [x, y] = await Promise.all([JR.api.forecast(a), JR.api.forecast(b)]);
        const vals = d => { const p = JR.fc.next24(d), w = JR.fc.windows(d)[0]; return [temp(d.current?.temperature_2m), condition(d.current?.weather_code), temp(d.daily.temperature_2m_max[0]), temp(d.daily.temperature_2m_min[0]), pct(p.prob), unit(p.total, 'mm', 1), unit(p.snow, 'cm', 1), w ? `${C.relDay(w.start, d.timezone)} ${C.time(w.start, d.timezone)}` : '—', wind(d.current?.wind_speed_10m), pct(d.current?.relative_humidity_2m)]; };
        const A = vals(x), B = vals(y);
        $('cmp').innerHTML = `<table><tr><th></th><th>${esc(a.name)}</th><th>${esc(b.name)}</th></tr>${['دمای اکنون', 'وضعیت', 'بیشینه', 'کمینه', 'احتمال بارش', 'بارش ۲۴س', 'برف ۲۴س', 'شروع بارش', 'باد', 'رطوبت'].map((r, i) => `<tr><th>${r}</th><td>${A[i]}</td><td>${B[i]}</td></tr>`).join('')}</table>`;
      } catch { $('cmp').innerHTML = '<p>دریافت داده برای مقایسه ناموفق بود.</p>'; }
    };
    $('cmpA').onchange = $('cmpB').onchange = run; run();
  }
  function hourSheet(i) {
    const h = data.hourly, tz = data.timezone;
    const rows = [['دما', temp(h.temperature_2m[i])], ['احساسی', temp(h.apparent_temperature[i])], ['احتمال بارش', pct(h.precipitation_probability[i])], ['مقدار بارش', unit(h.precipitation[i], 'mm', 1)], ['برف', unit(h.snowfall[i], 'cm', 1)], ['رطوبت', pct(h.relative_humidity_2m[i])], ['باد', wind(h.wind_speed_10m[i])], ['جهت باد', dir(h.wind_direction_10m[i])], ['ابر', pct(h.cloud_cover[i])], ['فشار', unit(h.pressure_msl[i], 'hPa')], ['وضعیت', condition(h.weather_code[i])]];
    modal(`${C.relDay(h.time[i], tz)} · ${C.time(h.time[i], tz)}`, `<div class="center">${icon(h.weather_code[i], h.is_day[i])}</div><div class="kv">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div><p class="muted">مقدار بارش مربوط به یک ساعت منتهی به این زمان است. منبع: Open-Meteo</p>`);
  }
  function daySheet(i) {
    const d = data.daily, tz = data.timezone;
    const rows = [['بیشینه', temp(d.temperature_2m_max[i])], ['کمینه', temp(d.temperature_2m_min[i])], ['احتمال بارش', pct(d.precipitation_probability_max[i])], ['بارش کل', unit(d.precipitation_sum[i], 'mm', 1)], ['برف', unit(d.snowfall_sum[i], 'cm', 1)], ['بیشینه باد', wind(d.wind_speed_10m_max[i])], ['تندباد', wind(d.wind_gusts_10m_max[i])], ['رطوبت', pct(d.relative_humidity_2m_mean[i])], ['طلوع', C.time(d.sunrise[i], tz)], ['غروب', C.time(d.sunset[i], tz)]];
    modal(`${C.weekday(d.time[i], tz)} ${C.dayMonth(d.time[i], tz)}`, `<div class="center">${icon(d.weather_code[i])}<p>${condition(d.weather_code[i])}</p></div><div class="kv">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div>`);
  }

  function applyPrefs() {
    document.body.classList.toggle('light', S.theme === 'light');
    document.body.classList.toggle('still', S.motion);
  }
  function initSettings() {
    const provinceSel = $('sProvince'), citySel = $('sCity');
    provinceSel.innerHTML = groups(p => p.name);
    const cities = () => citySel.innerHTML = JR.loc.provinces.find(p => p.id === provinceSel.value).cities.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    provinceSel.value = S.province; cities(); citySel.value = S.city;
    provinceSel.onchange = () => { cities(); S.province = provinceSel.value; S.city = citySel.value; JR.store.save(); };
    citySel.onchange = () => { S.province = provinceSel.value; S.city = citySel.value; JR.store.save(); };
    const redraw = () => { applyPrefs(); JR.store.save(); if (data) renderAll(); JR.map.paint(); };
    $('sTemp').value = S.temp; $('sTemp').onchange = e => { S.temp = e.target.value; redraw(); };
    $('sWind').value = S.wind; $('sWind').onchange = e => { S.wind = e.target.value; redraw(); };
    $('sTheme').value = S.theme; $('sTheme').onchange = e => { S.theme = e.target.value; redraw(); };
    $('sBlend').checked = S.blend; $('sBlend').onchange = e => { S.blend = e.target.checked; JR.store.save(); load(); };
    $('sheet').addEventListener('close', () => JR.voice.stop());
    $('sMotion').checked = S.motion; $('sMotion').onchange = e => { S.motion = e.target.checked; redraw(); };
    $('sGps').checked = S.gps;
    $('sGps').onchange = async e => {
      if (e.target.checked) { try { choose(await JR.loc.gps()); S.gps = true; } catch (err) { alert(err.message); e.target.checked = false; S.gps = false; } } else S.gps = false;
      JR.store.save();
    };
    $('sNotify').checked = S.notify && window.Notification?.permission === 'granted';
    $('sNotify').onchange = async e => { S.notify = e.target.checked && await JR.notify.enable(); if (e.target.checked && !S.notify) { e.target.checked = false; alert('مرورگر اجازه اعلان نداد یا پشتیبانی نمی‌کند.'); } JR.store.save(); };
    document.querySelectorAll('[data-alert]').forEach(x => { x.checked = S.alerts[x.dataset.alert]; x.onchange = () => { S.alerts[x.dataset.alert] = x.checked; redraw(); }; });
    $('clear').onclick = () => { JR.store.clearCache(); alert('داده‌های ذخیره‌شده پاک شد.'); };
    $('version').textContent = 'نسخه ' + VERSION;
  }

  document.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.go) go(d.go);
    else if (d.hour) hourSheet(+d.hour);
    else if (d.day) daySheet(+d.day);
    else if (d.pick) choose(pickList[d.pick]);
    else if (d.say !== undefined) report(+d.say);
    else if (d.act === 'hush') JR.voice.stop();
    else if (d.act === 'share') shareReport();
    else if (d.act === 'test') testSources();
    else if (d.city) { const [p, c] = d.city.split('/'); const l = JR.loc.find(p, c); if (l) { choose(l); go('home'); } }
    else if (d.act === 'province') provinceSheet();
    else if (d.act === 'card') shareCard();
    else if (d.range) { range = +d.range; document.querySelectorAll('[data-range]').forEach(x => x.classList.toggle('on', x === b)); renderChart(); renderModelChart(); }
    else if (d.metric) { document.querySelectorAll('[data-metric]').forEach(x => x.classList.toggle('on', x === b)); JR.map.setMetric(d.metric); }
    else if (d.layer) { const on = await JR.map.toggle(d.layer); b.classList.toggle('on', !!on); }
    else if (d.act === 'refresh') load();
    else if (d.act === 'city') citySheet();
    else if (d.act === 'close') $('sheet').close();
    else if (d.act === 'fav') { JR.loc.toggleFav(loc); renderSelectors(); citySheet(); }
    else if (d.act === 'compare') compareSheet();
    else if (d.act === 'favs') citySheet();
    else if (d.act === 'gps') { try { choose(await JR.loc.gps()); } catch (err) { alert(err.message); } }
    else if (d.act === 'update') { const r = await navigator.serviceWorker.getRegistration(); r?.waiting?.postMessage('skip'); }
  });
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'searchForm') return;
    e.preventDefault(); $('results').innerHTML = '<div class="skel"></div>';
    try {
      const r = await JR.loc.search($('q').value.trim()), offset = pickList.length; pickList.push(...r);
      $('results').innerHTML = r.length ? `<div class="grid">${r.map((l, i) => item(l, offset + i)).join('')}</div>` : '<p>موردی پیدا نشد. نام را به فارسی یا انگلیسی امتحان کنید.</p>';
    } catch { $('results').innerHTML = '<p>جستجو در دسترس نیست.</p>'; }
  });

  async function start() {
    applyPrefs();
    document.querySelectorAll('[data-ic]').forEach(el => el.insertAdjacentHTML('afterbegin', ic(el.dataset.ic)));
    try { await JR.loc.init(); } catch { $('error').hidden = false; $('errorText').textContent = 'فایل مکان‌ها بارگذاری نشد. برنامه باید از طریق وب‌سرور (مثل GitHub Pages) باز شود.'; return; }
    loc = JR.store.get('last', null) || JR.loc.find(S.province, S.city) || JR.loc.all()[0];
    initSettings();
    $('province').onchange = e => { const p = JR.loc.provinces.find(x => x.id === e.target.value); if (p) choose(JR.loc.find(p.id, p.cities[0].id)); };
    $('chartVar').onchange = e => { metric = e.target.value; renderChart(); };
    $('modelVar').onchange = renderModelChart;
    if (S.gps) { try { loc = await JR.loc.gps(); } catch {} }
    load();
    setInterval(() => { if (!document.hidden) load(); }, 30 * 60e3);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - fetchedAt > 15 * 60e3) load(); });
    addEventListener('online', load);
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('service-worker.js').then(reg => {
        if (reg.waiting) $('update').hidden = false;
        reg.addEventListener('updatefound', () => reg.installing.addEventListener('statechange', e => { if (e.target.state === 'installed' && hadController) $('update').hidden = false; }));
      }).catch(() => {});
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) location.reload(); });
    }
  }
  start();
})();
