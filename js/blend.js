/* Multi-source blend. Models from one forecasting centre are averaged first, so that
   centre gets ONE vote; then the median across centres is used. */
JR.blend = (() => {
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const KEYS = ['temperature_2m', 'precipitation', 'snowfall', 'wind_speed_10m'];

  function ensembleShare(list) {
    // time -> fraction of all ensemble members with >= 0.1 mm in that hour
    const acc = new Map();
    for (const e of list) {
      const h = e.hourly, members = Object.keys(h).filter(k => k.startsWith('precipitation'));
      h.time.forEach((t, i) => members.forEach(m => {
        const v = h[m][i]; if (v == null) return;
        const a = acc.get(t) || [0, 0]; a[0] += v >= 0.1; a[1]++; acc.set(t, a);
      }));
    }
    return new Map([...acc].map(([t, a]) => [t, 100 * a[0] / a[1]]));
  }

  function apply(base, sources, ensembles, corrections = {}) {
    const d = structuredClone(base), h = d.hourly;
    const maps = sources.filter(s => s.data).map(s => ({ centre: s.centre, h: s.data.hourly, at: new Map(s.data.hourly.time.map((t, i) => [t, i])) }));
    const share = ensembleShare(ensembles), centresUsed = new Set();
    const info = { centres: 0, sources: maps.length, members: ensembles.reduce((n, e) => n + Object.keys(e.hourly).filter(k => k.startsWith('precipitation')).length, 0) };
    h.wet_centres = []; h.all_centres = [];
    h.time.forEach((t, i) => {
      for (const key of KEYS) {
        const by = {};
        for (const m of maps) { const j = m.at.get(t), v = j === undefined ? null : m.h[key]?.[j]; if (v != null) (by[m.centre] ||= []).push(v); }
        const vals = Object.entries(by).map(([c, v]) => mean(v) - (key === 'temperature_2m' ? corrections[c] || 0 : 0));
        if (vals.length < 3) continue; // not enough independent centres: keep the base value
        // feels-like moves with the blended air temperature, so the two stay consistent
        if (key === 'temperature_2m' && h.apparent_temperature[i] != null) h.apparent_temperature[i] = Math.round((h.apparent_temperature[i] + median(vals) - h[key][i]) * 10) / 10;
        h[key][i] = Math.round(median(vals) * 10) / 10;
        if (key === 'precipitation') { h.wet_centres[i] = vals.filter(v => v >= 0.1).length; h.all_centres[i] = vals.length; Object.keys(by).forEach(c => centresUsed.add(c)); }
      }
      if (h.all_centres[i]) {
        const p = h.precipitation[i], snow = h.snowfall[i] || 0, code = h.weather_code[i];
        h.rain[i] = Math.max(0, p - snow / 0.7); h.showers[i] = 0;
        if (p >= 0.1 && code < 51) h.weather_code[i] = snow > 0 ? 71 : 61;
        if (p < 0.1 && snow === 0 && code >= 51 && code < 95) h.weather_code[i] = 3;
      }
      const s = share.get(t);
      if (s != null) { const om = h.precipitation_probability[i]; h.precipitation_probability[i] = Math.round(om == null ? s : (om + s) / 2); }
    });
    info.centres = centresUsed.size;
    // Daily values from the blended hours (local calendar day).
    d.daily.time.forEach((start, k) => {
      const idx = h.time.map((t, i) => i).filter(i => h.time[i] >= start && h.time[i] < start + 86400);
      if (idx.length >= 23 && idx.every(i => h.all_centres[i])) {
        const col = key => idx.map(i => h[key][i]);
        d.daily.temperature_2m_max[k] = Math.max(...col('temperature_2m'));
        d.daily.temperature_2m_min[k] = Math.min(...col('temperature_2m'));
        d.daily.precipitation_sum[k] = col('precipitation').reduce((a, b) => a + (b || 0), 0);
        d.daily.snowfall_sum[k] = col('snowfall').reduce((a, b) => a + (b || 0), 0);
        d.daily.wind_speed_10m_max[k] = Math.max(...col('wind_speed_10m'));
        const probs = col('precipitation_probability').filter(v => v != null);
        if (probs.length) d.daily.precipitation_probability_max[k] = Math.max(...probs);
        const wet = d.daily.precipitation_sum[k] >= 0.2, code = d.daily.weather_code[k];
        if (wet && code < 51) d.daily.weather_code[k] = d.daily.snowfall_sum[k] > 0 ? 71 : 61;
        if (!wet && code >= 51 && code < 95) d.daily.weather_code[k] = 3;
      }
    });
    d.blend = info;
    return d;
  }
  return { apply, median };
})();
