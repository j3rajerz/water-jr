JR.loc = (() => {
  let provinces = [];
  const all = () => provinces.flatMap(p => p.cities.map(c => ({ ...c, province: p.id, provinceName: p.name, country: p.country || 'IR' })));
  return {
    async init() { provinces = (await JR.api.json('data/locations.json')).provinces; },
    get provinces() { return provinces; },
    all,
    // by coordinates, so it also works for GPS, search results and saved places
    isDE: l => l.lat > 47.2 && l.lat < 55.1 && l.lon > 5.8 && l.lon < 15.1,
    find: (p, c) => all().find(x => x.province === p && x.id === c),
    gps: () => new Promise((res, rej) => {
      if (!navigator.geolocation) return rej(new Error('مرورگر از موقعیت‌یابی پشتیبانی نمی‌کند'));
      navigator.geolocation.getCurrentPosition(
        p => res({ id: 'gps', name: 'موقعیت من', province: '', provinceName: 'GPS', lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }),
        e => rej(new Error(e.code === 1 ? 'اجازه دسترسی به موقعیت داده نشد' : 'موقعیت پیدا نشد')), { timeout: 12000, maximumAge: 300000 });
    }),
    async search(q) {
      const local = all().filter(c => c.name.includes(q));
      let remote = [];
      try {
        remote = (await JR.api.geocode(q)).map(r => ({ id: 'g' + r.id, name: r.name, province: '', provinceName: (r.admin1 || r.country || '').replace(/^استان /, ''), lat: r.latitude, lon: r.longitude }));
      } catch (e) { if (!local.length) throw e; }
      return [...local, ...remote];
    },
    favorites: () => JR.store.get('favorites', []),
    isFav: l => JR.loc.favorites().some(f => f.lat === l.lat && f.lon === l.lon),
    toggleFav(l) {
      const f = JR.loc.favorites(), i = f.findIndex(x => x.lat === l.lat && x.lon === l.lon);
      i >= 0 ? f.splice(i, 1) : f.push(l);
      JR.store.set('favorites', f);
    }
  };
})();
