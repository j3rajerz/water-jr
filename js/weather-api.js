JR.api = (() => {
  const HOURLY = 'temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,precipitation_probability,precipitation,rain,showers,snowfall,weather_code,pressure_msl,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,freezing_level_height,cape,is_day';
  const CURRENT = 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,pressure_msl,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day';
  const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,rain_sum,showers_sum,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max,relative_humidity_2m_mean,sunrise,sunset,daylight_duration,uv_index_max';

  async function json(url, timeout = 15000, retry = 1) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), timeout);
    try {
      const r = await fetch(url, { signal: c.signal });
      if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
      return await r.json();
    } catch (e) {
      if (retry > 0 && (!e.status || e.status >= 500)) return json(url, timeout, retry - 1);
      throw e;
    } finally { clearTimeout(t); }
  }
  const qs = o => new URLSearchParams(o).toString();
  const base = l => ({ latitude: l.lat, longitude: l.lon, timezone: 'auto', timeformat: 'unixtime' });
  const validSeries = d => d && d.hourly && Array.isArray(d.hourly.time) && Array.isArray(d.hourly.temperature_2m);

  return {
    json,
    async forecast(l) {
      const d = await json('https://api.open-meteo.com/v1/forecast?' + qs({ ...base(l), current: CURRENT, hourly: HOURLY, daily: DAILY, forecast_days: 16 }));
      if (!validSeries(d) || !d.daily || !Array.isArray(d.daily.time)) throw new Error('پاسخ نامعتبر');
      return d;
    },
    async model(l, id) {
      const d = await json('https://api.open-meteo.com/v1/forecast?' + qs({ ...base(l), models: id, forecast_days: 7,
        hourly: 'temperature_2m,precipitation,precipitation_probability,snowfall,wind_speed_10m,weather_code' }));
      if (!validSeries(d) || !d.hourly.temperature_2m.some(v => v !== null)) throw new Error('داده‌ای برای این مکان نیست');
      return d;
    },
    async metno(l) {
      const j = await json(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${(+l.lat).toFixed(4)}&lon=${(+l.lon).toFixed(4)}`, 12000, 0);
      const rows = new Map(), row = t => rows.get(t) || rows.set(t, {}).get(t);
      for (const x of j.properties.timeseries) {
        const t = Date.parse(x.time) / 1000, i = x.data.instant.details, next = x.data.next_1_hours?.details;
        row(t).temperature_2m = i.air_temperature; row(t).wind_speed_10m = i.wind_speed * 3.6;
        // MET gives rain for the hour AFTER t; Open-Meteo stamps it at the END of the hour.
        if (next) row(t + 3600).precipitation = next.precipitation_amount;
      }
      const time = [...rows.keys()].sort((a, b) => a - b), col = k => time.map(t => rows.get(t)[k] ?? null);
      return { hourly: { time, temperature_2m: col('temperature_2m'), precipitation: col('precipitation'), wind_speed_10m: col('wind_speed_10m') } };
    },
    meta: dir => json(`https://api.open-meteo.com/data/${dir}/static/meta.json`, 8000, 0),
    air: l => json('https://air-quality-api.open-meteo.com/v1/air-quality?' + qs({ ...base(l), current: 'us_aqi,pm10,pm2_5,dust' })),
    ensemble: (l, model = 'ecmwf_ifs025') => json('https://ensemble-api.open-meteo.com/v1/ensemble?' + qs({ ...base(l), models: model, hourly: 'precipitation', forecast_days: 3 })),
    climate: l => json('https://power.larc.nasa.gov/api/temporal/climatology/point?' + qs({ parameters: 'PRECTOTCORR,T2M', community: 'AG', latitude: l.lat, longitude: l.lon, format: 'JSON' }), 20000, 0),
    async many(list) {
      const d = await json('https://api.open-meteo.com/v1/forecast?' + qs({ latitude: list.map(x => x.lat).join(','), longitude: list.map(x => x.lon).join(','),
        current: 'temperature_2m,weather_code,precipitation,snowfall,wind_speed_10m,wind_direction_10m,is_day', timezone: 'Asia/Tehran', timeformat: 'unixtime' }));
      return Array.isArray(d) ? d : [d];
    },
    async geocode(name) {
      const find = countryCode => json('https://geocoding-api.open-meteo.com/v1/search?' + qs({ name, count: 8, language: 'fa', countryCode }));
      const r = await Promise.allSettled([find('IR'), find('DE')]);
      if (r.every(x => x.status === 'rejected')) throw r[0].reason;
      return r.flatMap(x => x.value?.results || []);
    }
  };
})();
