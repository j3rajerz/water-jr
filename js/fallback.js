/* Full backup forecast from MET Norway, used only when Open-Meteo cannot be reached.
   Fields that MET does not provide stay null and are shown as "—". */
JR.fallback = (() => {
  const codeOf = s => !s ? null : /thunder/.test(s) ? 95 : /snow/.test(s) ? 73 : /sleet/.test(s) ? 67 : /rain/.test(s) ? (/heavy/.test(s) ? 65 : /light/.test(s) ? 61 : 63)
    : /fog/.test(s) ? 45 : /^cloudy/.test(s) ? 3 : /partlycloudy/.test(s) ? 2 : /fair/.test(s) ? 1 : /clearsky/.test(s) ? 0 : null;
  const HOURLY = 'temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,precipitation_probability,precipitation,rain,showers,snowfall,weather_code,pressure_msl,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,freezing_level_height,cape,is_day'.split(',');
  const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,rain_sum,showers_sum,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max,relative_humidity_2m_mean,sunrise,sunset,daylight_duration,uv_index_max'.split(',');
  const nums = a => a.filter(v => v != null);

  async function forecast(l) {
    const j = await JR.api.json(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${(+l.lat).toFixed(4)}&lon=${(+l.lon).toFixed(4)}`, 15000, 1);
    const rows = new Map(), row = t => rows.get(t) || rows.set(t, {}).get(t);
    for (const x of j.properties.timeseries) {
      const t = Date.parse(x.time) / 1000, i = x.data.instant.details, next = x.data.next_1_hours;
      if (!next) continue; // keep only the hourly part of the series
      Object.assign(row(t), { temperature_2m: i.air_temperature, relative_humidity_2m: i.relative_humidity, pressure_msl: i.air_pressure_at_sea_level,
        cloud_cover: i.cloud_area_fraction, wind_speed_10m: i.wind_speed * 3.6, wind_direction_10m: i.wind_from_direction });
      // Amount and symbol describe the hour after t; stamp them at its end, like Open-Meteo.
      const sym = next.summary?.symbol_code, p = next.details?.precipitation_amount ?? 0, snowy = /snow/.test(sym || '');
      Object.assign(row(t + 3600), { precipitation: p, snowfall: snowy ? p * 0.7 : 0, rain: snowy ? 0 : p, showers: 0, weather_code: codeOf(sym), is_day: /_night/.test(sym || '') ? 0 : 1 });
    }
    const time = [...rows.keys()].sort((a, b) => a - b).filter(t => rows.get(t).temperature_2m != null);
    if (time.length < 24) throw new Error('داده پشتیبان کافی نیست');
    const hourly = { time };
    HOURLY.forEach(k => hourly[k] = time.map(t => rows.get(t)[k] ?? null));
    const zone = JR.loc.isDE(l) ? 'Europe/Berlin' : 'Asia/Tehran';
    const clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    const sinceMidnight = t => clock.format(t * 1000).split(':').reduce((a, x) => a * 60 + +x, 0);
    const days = [...new Set(time.map(t => t - sinceMidnight(t)))];
    const daily = { time: [] };
    DAILY.forEach(k => daily[k] = []);
    days.forEach((start, d) => {
      const idx = time.map((t, i) => i).filter(i => time[i] >= start && time[i] < start + 86400);
      if (d > 0 && idx.length < 20) return; // an incomplete later day would give a wrong max/min
      const col = k => nums(idx.map(i => hourly[k][i])), total = k => col(k).reduce((a, b) => a + b, 0), codes = col('weather_code');
      daily.time.push(start);
      DAILY.forEach(k => daily[k].push(null));
      const set = (k, v) => daily[k][daily[k].length - 1] = v;
      set('temperature_2m_max', Math.max(...col('temperature_2m'))); set('temperature_2m_min', Math.min(...col('temperature_2m')));
      set('precipitation_sum', total('precipitation')); set('snowfall_sum', total('snowfall')); set('rain_sum', total('rain'));
      set('wind_speed_10m_max', Math.max(...col('wind_speed_10m'))); set('relative_humidity_2m_mean', total('relative_humidity_2m') / col('relative_humidity_2m').length);
      set('weather_code', codes.length ? Math.max(...codes) : null);
    });
    return { timezone: zone, hourly, daily, current: null, backup: 'MET Norway' };
  }
  return { forecast };
})();
