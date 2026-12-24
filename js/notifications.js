JR.notify = {
  async enable() {
    if (!('Notification' in window)) return false;
    return (await Notification.requestPermission()) === 'granted';
  },
  // Only works while the app is open; there is no push server.
  async push(city, alerts) {
    if (!JR.store.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    const sent = JR.store.get('sent', {}), now = Date.now();
    for (const a of alerts) {
      const key = city + a.t;
      if (now - (sent[key] || 0) < 6 * 3600e3) continue;
      const opt = { body: `${city}: ${a.m}`, icon: 'assets/icons/icon-192.png', tag: key, lang: 'fa', dir: 'rtl' };
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg) await reg.showNotification(a.t, opt); else new Notification(a.t, opt);
        sent[key] = now;
      } catch {}
    }
    JR.store.set('sent', sent);
  }
};
