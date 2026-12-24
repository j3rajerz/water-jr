/* Learns each centre's temperature bias at this place from real station reports.
   Stored only on this device; samples are collected while the app is used. */
JR.verify = (() => {
  const key = l => `skill.${l.lat},${l.lon}`;
  const load = l => JR.store.get(key(l), { pending: {}, errors: {} });
  const MIN = 12, DAYS = 3;
  return {
    // Keep the earliest forecast (made at least 3 h ahead) for each coming hour.
    record(l, models) {
      const s = load(l), now = Date.now() / 1000;
      for (const m of models) {
        if (!m.data) continue;
        m.data.hourly.time.forEach((t, i) => {
          const v = m.data.hourly.temperature_2m[i];
          if (v == null || t < now + 3 * 3600 || t > now + 30 * 3600) return;
          (s.pending[t] ||= {})[m.centre] ??= {};
          s.pending[t][m.centre][m.id] ??= v;
        });
      }
      for (const t in s.pending) if (+t < now - 6 * 3600) delete s.pending[t];
      JR.store.set(key(l), s);
    },
    score(l, obs) {
      if (!obs || obs.temp == null) return;
      const s = load(l), hour = Object.keys(s.pending).find(t => Math.abs(+t - obs.time) <= 20 * 60);
      if (!hour) return;
      for (const [centre, ids] of Object.entries(s.pending[hour])) {
        const v = Object.values(ids), err = v.reduce((a, b) => a + b, 0) / v.length - obs.temp;
        const list = (s.errors[centre] ||= []);
        list.push([+hour, Math.round(err * 10) / 10]); if (list.length > 80) list.shift();
      }
      delete s.pending[hour];
      JR.store.set(key(l), s);
    },
    report(l) {
      return Object.entries(load(l).errors).map(([centre, list]) => {
        const n = list.length, bias = list.reduce((a, x) => a + x[1], 0) / n, mae = list.reduce((a, x) => a + Math.abs(x[1]), 0) / n;
        const days = new Set(list.map(x => Math.floor(x[0] / 86400))).size;
        const active = n >= MIN && days >= DAYS;
        // Shrunk and capped, so a few odd reports cannot move the forecast much.
        return { centre, n, days, bias, mae, active, correction: active ? Math.max(-4, Math.min(4, bias)) * n / (n + 10) : 0 };
      });
    },
    corrections: l => Object.fromEntries(JR.verify.report(l).map(r => [r.centre, r.correction]))
  };
})();
