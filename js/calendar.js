JR.cal = (() => {
  const cache = {};
  const f = (tz, o) => { const k = tz + JSON.stringify(o); return cache[k] || (cache[k] = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: tz, ...o })); };
  const num = (v, d = 0) => (v === null || v === undefined || Number.isNaN(v)) ? '—' : new Intl.NumberFormat('fa-IR', { maximumFractionDigits: d, useGrouping: false }).format(Object.is(Math.round(v * 10 ** d), -0) ? 0 : v);
  return {
    num,
    time: (t, tz) => t ? f(tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t * 1000) : '—',
    weekday: (t, tz) => f(tz, { weekday: 'long' }).format(t * 1000),
    dayMonth: (t, tz) => f(tz, { day: 'numeric', month: 'long' }).format(t * 1000),
    full: (t, tz) => `${f(tz, { weekday: 'long' }).format(t * 1000)} ${f(tz, { day: 'numeric' }).format(t * 1000)} ${f(tz, { month: 'long' }).format(t * 1000)} ${f(tz, { year: 'numeric' }).format(t * 1000).replace(/[^۰-۹]/g, '')}`,
    key: (t, tz) => f(tz, { year: 'numeric', month: 'numeric', day: 'numeric' }).format(t * 1000),
    relDay: (t, tz) => { const k = JR.cal.key(t, tz), n = Date.now() / 1000; return k === JR.cal.key(n, tz) ? 'امروز' : k === JR.cal.key(n + 86400, tz) ? 'فردا' : JR.cal.weekday(t, tz); }
  };
})();
