/* Province-wide rain overview and a shareable picture card. */
JR.extras = (() => {
  const C = JR.cal, n = C.num;

  async function province(p) {
    const list = p.cities.map(c => ({ ...c, province: p.id }));
    const q = new URLSearchParams({ latitude: list.map(c => c.lat).join(','), longitude: list.map(c => c.lon).join(','),
      hourly: 'temperature_2m,precipitation,snowfall,rain,showers,weather_code,precipitation_probability,wind_speed_10m,wind_gusts_10m',
      forecast_days: 3, timezone: 'auto', timeformat: 'unixtime' });
    let res = await JR.api.json('https://api.open-meteo.com/v1/forecast?' + q);
    if (!Array.isArray(res)) res = [res];
    return list.map((city, i) => {
      const d = res[i], w = JR.fc.windows(d, 48)[0], now = JR.fc.upcoming(d);
      return { city, tz: d.timezone, window: w, temp: d.hourly.temperature_2m[Math.max(0, now - 1)], total: JR.fc.next24(d).total };
    }).sort((a, b) => (a.window?.start ?? Infinity) - (b.window?.start ?? Infinity));
  }

  function card(d, place, temp, scenery) {
    return new Promise(done => {
      const img = new Image();
      const draw = async () => {
        await document.fonts?.ready;
        const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
        const x = cv.getContext('2d'), tz = d.timezone, now = Date.now() / 1000;
        const g = x.createLinearGradient(0, 0, 0, 1350); g.addColorStop(0, '#0a2250'); g.addColorStop(.7, '#123a70'); g.addColorStop(1, scenery ? '#123a70' : '#050f26');
        x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
        if (img.naturalWidth) x.drawImage(img, 0, 1350 - 1080 * img.naturalHeight / img.naturalWidth, 1080, 1080 * img.naturalHeight / img.naturalWidth);
        x.direction = 'rtl'; x.textAlign = 'center';
        const text = (t, y, size, color = '#fff', weight = 700) => { x.fillStyle = color; x.font = `${weight} ${size}px Vazirmatn, Tahoma, sans-serif`; x.fillText(t, 540, y, 1000); };
        const k = Math.max(0, d.daily.time.findIndex(t => C.key(t, tz) === C.key(now, tz)));
        const deg = v => (v < -0.5 ? '−' : '') + n(Math.abs(Math.round(v))) + '°';
        text('هواشناسی JR', 110, 64, '#f5c451', 900);
        text(C.full(now, 'Asia/Tehran'), 180, 36, '#cfe0ff');
        text(place, 290, 70);
        text(deg(temp), 510, 200, '#fff', 900);
        text(JR.ui.condition(d.daily.weather_code[k]), 590, 52);
        text(`بیشینه ${deg(d.daily.temperature_2m_max[k])}  |  کمینه ${deg(d.daily.temperature_2m_min[k])} (سلسیوس)`, 670, 40);
        const w = JR.fc.windows(d, 48)[0];
        if (w) {
          text(`${w.type}: ${C.relDay(w.start, tz)} از ساعت ${C.time(w.start, tz)}`, 770, 46, '#8fd4ff');
          text(`${w.openEnd ? '' : `تا ${C.relDay(w.end, tz)} ساعت ${C.time(w.end, tz)} · `}حدود ${n(w.total, 1)} میلی‌متر`, 835, 38, '#8fd4ff');
        } else text('تا ۴۸ ساعت آینده بارشی پیش‌بینی نشده', 790, 42, '#8fd4ff');
        text(`دریافت‌شده در ساعت ${C.time(now, tz)} · پیش‌بینی قطعی نیست`, 910, 28, '#cfe0ff', 400);
        text('Open-Meteo · MET Norway', 955, 26, '#9fb6dd', 400);
        cv.toBlob(done, 'image/png');
      };
      img.onload = img.onerror = draw;
      if (scenery) img.src = 'assets/images/hero-yazd.jpg'; else draw();
    });
  }
  return { province, card };
})();
