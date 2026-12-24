/* Real METAR reports from airport stations, via Iowa Environmental Mesonet. */
JR.obs = (() => {
  const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) * r / 2), y = (c - a) * r; return 6371 * Math.hypot(x, y); };
  const num = v => (v === null || v === undefined || v === '' || isNaN(+v)) ? null : +v;
  return {
    async nearest(l) {
      const j = await JR.api.json('https://mesonet.agron.iastate.edu/json/current.py?network=IR__ASOS', 10000, 0);
      const best = (j.data || []).map(s => ({ s, dist: km(l.lat, l.lon, +s.lat, +s.lon), at: Date.parse(s.utc_valid) / 1000 }))
        .filter(x => x.dist <= 40 && Date.now() / 1000 - x.at < 90 * 60 && num(x.s.tmpf) !== null)
        .sort((a, b) => a.dist - b.dist)[0];
      if (!best) return null;
      const s = best.s, kt = num(s.sknt), mi = num(s.vsby);
      return { name: s.name || s.station, station: s.station, dist: best.dist, time: best.at,
        temp: (num(s.tmpf) - 32) * 5 / 9, humidity: num(s.relh), wind: kt === null ? null : kt * 1.852,
        dir: num(s.drct), visibility: mi === null ? null : mi * 1609.34 };
    }
  };
})();
