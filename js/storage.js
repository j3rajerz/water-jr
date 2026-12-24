window.JR = window.JR || {};
JR.store = (() => {
  const P = 'jr.';
  const get = (k, d) => { try { const v = localStorage.getItem(P + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } };
  const clearCache = () => { try { Object.keys(localStorage).filter(k => k.startsWith(P + 'cache.')).forEach(k => localStorage.removeItem(k)); } catch {} };
  const defaults = { province: 'yazd', city: 'yazd', temp: 'c', wind: 'kmh', theme: 'dark', motion: false, notify: false, gps: false, blend: true,
    alerts: { rain: true, snow: true, wind: true, cold: true, storm: true } };
  const saved = get('settings', {});
  const settings = { ...defaults, ...saved, alerts: { ...defaults.alerts, ...(saved.alerts || {}) } };
  return { get, set, clearCache, settings, save: () => set('settings', settings) };
})();
