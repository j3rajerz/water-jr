JR.fc = (() => {
  // Open-Meteo precipitation at time T is the total of the hour ENDING at T.
  const isSnow = (h, i) => (h.snowfall[i] || 0) > 0;
  const isWet = (h, i) => (h.precipitation[i] || 0) >= 0.1 || isSnow(h, i);
  const nowIndex = d => { const n = Date.now() / 1000; let i = d.hourly.time.findIndex(t => t > n); return i < 0 ? d.hourly.time.length - 1 : Math.max(0, i - 1); };
  const upcoming = d => { const n = Date.now() / 1000; const i = d.hourly.time.findIndex(t => t > n); return i < 0 ? d.hourly.time.length : i; };
  const intensity = r => r >= 7.6 ? 'شدید' : r >= 2.5 ? 'متوسط' : 'سبک';
  const sum = a => a.reduce((x, y) => x + (y || 0), 0);

  function windows(d, hours = 72) {
    const h = d.hourly, from = upcoming(d), to = Math.min(h.time.length, from + hours), out = [];
    let cur = null, gap = 0;
    for (let i = from; i < to; i++) {
      if (isWet(h, i)) { if (!cur) cur = { idx: [] }; cur.idx.push(i); gap = 0; }
      else if (cur && ++gap > 1) { out.push(cur); cur = null; }
    }
    if (cur) out.push(cur);
    return out.map(w => {
      const first = w.idx[0], last = w.idx[w.idx.length - 1];
      let peak = first; w.idx.forEach(i => { if (h.precipitation[i] > h.precipitation[peak]) peak = i; });
      const snow = sum(w.idx.map(i => h.snowfall[i])), rain = sum(w.idx.map(i => h.rain[i])), showers = sum(w.idx.map(i => h.showers[i]));
      const temps = w.idx.map(i => h.temperature_2m[i]), probs = w.idx.map(i => h.precipitation_probability[i]).filter(v => v !== null);
      const freezing = w.idx.some(i => [56, 57, 66, 67].includes(h.weather_code[i]));
      const type = freezing ? 'بارش یخ‌زن' : snow > 0 && (rain + showers) > 0 ? 'باران و برف' : snow > 0 ? 'برف' : showers > rain ? 'رگبار' : 'باران';
      return { start: h.time[first] - 3600, end: h.time[last], hours: w.idx.length, total: sum(w.idx.map(i => h.precipitation[i])), snow,
        peak: h.precipitation[peak], peakStart: h.time[peak] - 3600, peakEnd: h.time[peak], prob: probs.length ? Math.max(...probs) : null,
        tmin: Math.min(...temps), tmax: Math.max(...temps), type, freezing, openEnd: last >= to - 1 };
    });
  }

  function next24(d) {
    const h = d.hourly, from = upcoming(d), r = [...Array(24).keys()].map(k => from + k).filter(i => i < h.time.length);
    const probs = r.map(i => h.precipitation_probability[i]).filter(v => v !== null);
    return { prob: probs.length ? Math.max(...probs) : null, total: sum(r.map(i => h.precipitation[i])), snow: sum(r.map(i => h.snowfall[i])) };
  }

  function alerts(d, enabled) {
    const h = d.hourly, from = upcoming(d), r = [...Array(24).keys()].map(k => from + k).filter(i => i < h.time.length), c = JR.cal, tz = d.timezone, out = [];
    const max = k => Math.max(...r.map(i => h[k][i] ?? -Infinity)), min = k => Math.min(...r.map(i => h[k][i] ?? Infinity));
    const at = fn => { const i = r.find(fn); return i === undefined ? '' : `${c.relDay(h.time[i], tz)} ساعت ${c.time(h.time[i], tz)}`; };
    const n = next24(d);
    if (enabled.rain && (n.total >= 10 || max('precipitation') >= 4)) out.push({ t: 'هشدار بارندگی', m: `احتمال بارش قابل‌توجه؛ مجموع ۲۴ ساعت حدود ${c.num(n.total, 1)} میلی‌متر.` });
    else if (enabled.rain && n.prob >= 70 && n.total >= 0.2) out.push({ t: 'احتمال بالای بارش', m: `بیشینه احتمال بارش ${c.num(n.prob)}٪ در ۲۴ ساعت آینده.` });
    if (enabled.snow && n.snow > 0) out.push({ t: 'هشدار برف', m: `احتمال بارش برف از ${at(i => h.snowfall[i] > 0)}؛ حدود ${c.num(n.snow, 1)} سانتی‌متر.` });
    if (enabled.wind && (max('wind_gusts_10m') >= 60 || max('wind_speed_10m') >= 40)) out.push({ t: 'هشدار باد شدید', m: `تندباد تا ${JR.ui.wind(max('wind_gusts_10m'))} پیش‌بینی می‌شود.` });
    if (enabled.cold && min('temperature_2m') <= 0) out.push({ t: 'هشدار یخبندان', m: `دما تا ${JR.ui.temp(min('temperature_2m'))} پایین می‌آید (${at(i => h.temperature_2m[i] <= 0)}).` });
    if (enabled.storm && r.some(i => h.weather_code[i] >= 95)) out.push({ t: 'خطر رعدوبرق', m: `نشانه توفان تندری: ${at(i => h.weather_code[i] >= 95)}.` });
    return out;
  }
  return { nowIndex, upcoming, windows, next24, alerts, intensity, sum };
})();
