/* Real METAR reports from airport stations, via Iowa Environmental Mesonet.
   1) all stations of the Iranian network in one request
   2) if that fails, ask single known stations one by one */
JR.obs = (() => {
  const API = 'https://mesonet.agron.iastate.edu/';
  const KNOWN = [{ station: 'OIYY', name: 'Yazd', lat: 31.905, lon: 54.277 }, { station: 'OICI', name: 'Ilam', lat: 33.587, lon: 46.405 },
    ...[['EDDB', 'Berlin', 52.362, 13.501], ['EDDH', 'Hamburg', 53.630, 9.988], ['EDDM', 'München', 48.354, 11.786], ['EDDF', 'Frankfurt', 50.033, 8.571],
      ['EDDK', 'Köln', 50.866, 7.143], ['EDDL', 'Düsseldorf', 51.289, 6.767], ['EDDS', 'Stuttgart', 48.690, 9.222], ['EDDV', 'Hannover', 52.461, 9.685],
      ['EDDW', 'Bremen', 53.047, 8.787], ['EDDN', 'Nürnberg', 49.499, 11.078], ['EDDC', 'Dresden', 51.133, 13.767], ['EDDP', 'Leipzig', 51.424, 12.236]]
      .map(([station, name, lat, lon]) => ({ station, name, lat, lon }))];
  const net = l => JR.loc.isDE(l) ? 'DE__ASOS' : 'IR__ASOS';
  const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) * r / 2), y = (c - a) * r; return 6371 * Math.hypot(x, y); };
  const num = v => (v === null || v === undefined || v === '' || v === 'M' || isNaN(+v)) ? null : +v;
  const pick = (o, ...keys) => { for (const k of keys) if (num(o[k]) !== null) return num(o[k]); return null; };
  const stamp = v => v ? Date.parse(/Z$|[+-]\d\d:?\d\d$/.test(v) ? v : v + 'Z') / 1000 : NaN;

  function parse(s, meta) {
    const f = pick(s, 'tmpf', 'airtemp[F]'), kt = pick(s, 'sknt', 'windspeed[kt]'), mi = pick(s, 'vsby', 'visibility[mile]');
    return { station: meta.station, name: meta.name, lat: +meta.lat, lon: +meta.lon, time: stamp(s.utc_valid),
      temp: f === null ? null : (f - 32) * 5 / 9, humidity: pick(s, 'relh', 'relative_humidity[%]'),
      wind: kt === null ? null : kt * 1.852, dir: pick(s, 'drct', 'winddirection[deg]'), visibility: mi === null ? null : mi * 1609.34 };
  }
  async function network(l) {
    const j = await JR.api.json(API + 'api/1/currents.json?network=' + net(l), 10000, 0);
    if (!Array.isArray(j.data)) throw new Error('پاسخ نامعتبر');
    return j.data.map(s => parse(s, s));
  }
  async function single(l) {
    const near = KNOWN.filter(s => km(l.lat, l.lon, s.lat, s.lon) <= 40);
    return Promise.all(near.map(async s => parse((await JR.api.json(`${API}json/current.py?network=${net(l)}&station=${s.station}`, 10000, 0)).last_ob || {}, s)));
  }

  return {
    async nearest(l) {
      let list;
      try { list = await network(l); }
      catch (e) {
        if (!KNOWN.some(s => km(l.lat, l.lon, s.lat, s.lon) <= 40)) throw e;
        list = await single(l);
      }
      const now = Date.now() / 1000;
      return list.map(o => ({ ...o, dist: km(l.lat, l.lon, o.lat, o.lon) }))
        .filter(o => o.dist <= 40 && now - o.time < 90 * 60 && o.temp !== null)
        .sort((a, b) => a.dist - b.dist)[0] || null;
    }
  };
})();
