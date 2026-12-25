JR.map = (() => {
  let map, markers, userMarker, overlays = {}, metric = 'temp', lastDE = false, points = [], data = [];
  const $ = id => document.getElementById(id);
  const msg = t => { $('mapMsg').textContent = t; $('mapMsg').hidden = !t; };

  function paint() {
    if (!map) return;
    markers.clearLayers();
    points.forEach((p, i) => {
      const c = data[i]?.current; if (!c) return;
      const n = JR.cal.num;
      const label = metric === 'temp' ? `${JR.ui.icon(c.weather_code, c.is_day)}<b>${JR.ui.temp(c.temperature_2m)}</b>`
        : metric === 'rain' ? `<b>${n(c.precipitation, 1)}</b><small>mm</small>`
        : metric === 'snow' ? `<b>${n(c.snowfall, 1)}</b><small>cm</small>`
        : `<span class="arrow" style="transform:rotate(${c.wind_direction_10m + 180}deg)">↑</span><b>${JR.ui.wind(c.wind_speed_10m)}</b>`;
      L.marker([p.lat, p.lon], { icon: L.divIcon({ className: 'wm', html: `<div>${label}</div>`, iconSize: null }) })
        .bindPopup(`<b>${p.name}</b><br>${JR.ui.condition(c.weather_code)}<br>${JR.ui.temp(c.temperature_2m)} · باد ${JR.ui.wind(c.wind_speed_10m)}<br><button class="btn" data-city="${p.province}/${p.id}">مشاهده پیش‌بینی</button>`)
        .addTo(markers);
    });
  }

  async function addRadar() {
    const j = await JR.api.json('https://api.rainviewer.com/public/weather-maps.json');
    const f = j.radar?.past?.at(-1); if (!f) throw new Error();
    msg(`رادار RainViewer – تصویر ساعت ${JR.cal.time(f.time, 'Asia/Tehran')}. پوشش رادار در آلمان خوب ولی در ایران بسیار محدود است؛ در ایران خالی بودن نقشه به معنی نبود بارش نیست.`);
    return L.tileLayer(`${j.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, { maxNativeZoom: 7, opacity: .7, attribution: 'RainViewer' });
  }
  function gibs(layer, set, zoom, date, ext, note) {
    msg(note);
    const l = L.tileLayer(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer}/default/${date}/${set}/{z}/{y}/{x}.${ext}`, { maxNativeZoom: zoom, opacity: .65, attribution: 'NASA GIBS' });
    l.once('tileerror', () => msg('لایه ماهواره‌ای در دسترس نیست.'));
    return l;
  }

  return {
    paint,
    async toggle(name) {
      if (!map) return;
      if (overlays[name]) { map.removeLayer(overlays[name]); delete overlays[name]; msg(''); return false; }
      try {
        const y = new Date(Date.now() - 86400e3).toISOString().slice(0, 10);
        const layer = name === 'radar' ? await addRadar()
          : name === 'cloud' ? gibs('VIIRS_NOAA20_CorrectedReflectance_TrueColor', 'GoogleMapsCompatible_Level9', 9, y, 'jpg', `تصویر روزانه ماهواره (نه زنده)، تاریخ میلادی ${y} – NASA`)
          : gibs('IMERG_Precipitation_Rate', 'GoogleMapsCompatible_Level6', 6, 'default', 'png', 'برآورد ماهواره‌ای بارش NASA IMERG؛ با چند ساعت تأخیر است و پیش‌بینی نیست.');
        overlays[name] = layer.addTo(map); return true;
      } catch { msg('این لایه در حال حاضر در دسترس نیست.'); return false; }
    },
    setMetric(m) { metric = m; paint(); },
    async show(current) {
      if (!window.L) { msg('کتابخانه نقشه بارگذاری نشد (اتصال اینترنت را بررسی کنید).'); return; }
      if (!map) {
        map = L.map('map', { zoomControl: true }).setView([32.6, 50.6], 6);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
        markers = L.layerGroup().addTo(map);
      }
      setTimeout(() => map.invalidateSize(), 60);
      const de = current && JR.loc.isDE(current);
      points = JR.loc.all().filter(p => (p.country === 'DE') === !!de);
      if (lastDE !== !!de) { map.setView(de ? [51.2, 10.4] : [32.6, 50.6], 6); lastDE = !!de; }
      if (current && !points.some(p => p.lat === current.lat && p.lon === current.lon)) points.push(current);
      try { data = await JR.api.many(points); paint(); } catch { msg('داده نشانگرهای هوا دریافت نشد.'); }
      userMarker?.remove();
      if (current) userMarker = L.circleMarker([current.lat, current.lon], { radius: 9, color: '#f5c451', weight: 3 }).addTo(map);
    },
    focus(l) { map?.setView([l.lat, l.lon], 9); }
  };
})();
