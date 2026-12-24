JR.models = (() => {
  const LIST = [
    { id: 'ecmwf_ifs025', name: 'ECMWF IFS', meta: 'ecmwf_ifs025', centre: 'ecmwf' },
    { id: 'ecmwf_aifs025_single', name: 'ECMWF AIFS', meta: 'ecmwf_aifs025_single', centre: 'ecmwf' },
    { id: 'gfs_seamless', name: 'GFS (NOAA)', meta: 'ncep_gfs013', centre: 'noaa' },
    { id: 'icon_seamless', name: 'ICON (DWD)', meta: 'dwd_icon', centre: 'dwd' },
    { id: 'gem_seamless', name: 'GEM (کانادا)', meta: 'cmc_gem_gdps', centre: 'eccc' },
    { id: 'ukmo_seamless', name: 'UKMO (بریتانیا)', centre: 'ukmo' },
    { id: 'meteofrance_seamless', name: 'Météo-France', centre: 'mf' },
    { id: 'jma_seamless', name: 'JMA (ژاپن)', centre: 'jma' },
    { id: 'cma_grapes_global', name: 'CMA (چین)', centre: 'cma' }
  ];
  const load = l => Promise.all([...LIST.map(async m => {
    const [d, meta] = await Promise.allSettled([JR.api.model(l, m.id), m.meta ? JR.api.meta(m.meta) : Promise.reject()]);
    return { ...m, data: d.status === 'fulfilled' ? d.value : null, error: d.status === 'rejected' ? d.reason.message : null,
      run: meta.status === 'fulfilled' ? meta.value.last_run_initialisation_time : null };
  }), met(l)]);

  // MET Norway: a separate service; outside the Nordics its forecast is based on ECMWF.
  const met = l => JR.api.metno(l).then(data => ({ id: 'metno', name: 'MET Norway', centre: 'ecmwf', data, run: null }))
    .catch(e => ({ id: 'metno', name: 'MET Norway', centre: 'ecmwf', data: null, error: e.message, run: null }));

  function summary(m, hours = 24) {
    if (!m.data) return null;
    const h = m.data.hourly, now = Date.now() / 1000;
    const idx = h.time.map((t, i) => i).filter(i => h.time[i] > now && h.time[i] <= now + hours * 3600);
    const vals = k => idx.map(i => h[k]?.[i]).filter(v => v !== null && v !== undefined);
    const p = vals('precipitation');
    if (p.length < hours * 0.75) return null; // model does not cover the window
    const total = p.reduce((a, b) => a + b, 0), first = idx.find(i => h.precipitation[i] >= 0.1);
    const temps = vals('temperature_2m'), wind = vals('wind_speed_10m'), prob = vals('precipitation_probability'), snow = vals('snowfall'), codes = vals('weather_code');
    return { total, wet: total >= 0.2, start: first === undefined ? null : h.time[first] - 3600,
      tmin: Math.min(...temps), tmax: Math.max(...temps), wind: wind.length ? Math.max(...wind) : null,
      prob: prob.length ? Math.max(...prob) : null, snow: snow.length ? snow.reduce((a, b) => a + b, 0) : null,
      code: codes.length ? Math.max(...codes) : null };
  }

  // Transparent rule set; this is NOT a calibrated probability.
  function consensus(models) {
    const s = models.map(m => summary(m)).filter(Boolean), n = s.length;
    if (n < 2) return { level: 'none', n, label: 'داده کافی نیست', en: 'INSUFFICIENT DATA', text: 'برای مقایسه حداقل دو مدل لازم است.' };
    const wet = s.filter(x => x.wet).length, share = Math.max(wet, n - wet) / n, majorityWet = wet > n / 2;
    const starts = s.filter(x => x.start).map(x => x.start);
    const spread = starts.length > 1 ? (Math.max(...starts) - Math.min(...starts)) / 3600 : 0;
    const temps = s.map(x => x.tmax), tSpread = Math.max(...temps) - Math.min(...temps);
    let level = 'low';
    if (n >= 3 && share === 1 && tSpread <= 4 && (!majorityWet || spread <= 6)) level = 'high';
    else if (share >= 2 / 3) level = 'mid';
    const L = { high: ['توافق بالای مدل‌ها', 'HIGH MODEL AGREEMENT'], mid: ['اطمینان متوسط', 'MODERATE CONFIDENCE'], low: ['اطمینان کم', 'LOW CONFIDENCE'] }[level];
    const num = JR.cal.num;
    const text = wet === 0 ? `هر ${num(n)} مدل برای ۲۴ ساعت آینده بارش قابل‌توجهی نمی‌بینند.` : `${num(wet)} مدل از ${num(n)} مدل در ۲۴ ساعت آینده بارش پیش‌بینی می‌کنند.`;
    return { level, n, wet, label: L[0], en: L[1], text };
  }
  return { LIST, load, summary, consensus };
})();
