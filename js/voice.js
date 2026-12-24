/* Persian spoken forecast, built only from the loaded forecast data. */
JR.voice = (() => {
  const C = JR.cal, n = C.num;
  const spokenTime = (t, tz) => { const [h, m] = C.time(t, tz).split(':'); const hh = n([...h].reduce((a, c) => a * 10 + '۰۱۲۳۴۵۶۷۸۹'.indexOf(c), 0)); return m === '۰۰' ? `ساعت ${hh}` : `ساعت ${hh} و ${m} دقیقه`; };
  const deg = v => `${v < -0.5 ? 'منفی ' : ''}${n(Math.abs(Math.round(v)))} درجه`;

  function text(d, place, which, extra = {}) {
    const tz = d.timezone, now = Date.now() / 1000, key = C.key(now + (which ? 86400 : 0), tz);
    const k = d.daily.time.findIndex(t => C.key(t, tz) === key);
    if (k < 0) return 'برای این روز داده‌ای در دسترس نیست.';
    const day = which ? 'فردا' : 'امروز', out = [];
    out.push(`هواشناسی جِی آر. ${day}، ${C.weekday(d.daily.time[k], tz)} ${C.dayMonth(d.daily.time[k], tz)}، در ${place}.`);
    if (extra.stale) out.push('توجه؛ این اطلاعات ذخیره‌شده است و ممکن است به‌روز نباشد.');
    if (!which && extra.temp != null) out.push(`دمای اکنون ${deg(extra.temp)} است.`);
    out.push(`وضعیت کلی ${JR.ui.condition(d.daily.weather_code[k])}. بیشترین دما ${deg(d.daily.temperature_2m_max[k])} و کمترین دما ${deg(d.daily.temperature_2m_min[k])}.`);
    const wins = JR.fc.windows(d).filter(w => C.key(w.start, tz) === key || C.key(w.end - 1, tz) === key);
    if (!wins.length) out.push(`${which ? 'برای فردا' : 'برای باقی‌ماندهٔ امروز'} بارش قابل توجهی پیش‌بینی نشده است.`);
    wins.forEach(w => {
      const started = w.start <= now;
      const from = started ? 'از هم‌اکنون' : `از ${C.key(w.start, tz) !== key ? 'امروز ' : ''}${spokenTime(w.start, tz)}`;
      const to = w.openEnd ? '' : ` تا ${C.key(w.end, tz) !== key ? C.relDay(w.end, tz) + ' ' : ''}${spokenTime(w.end, tz)}`;
      out.push(`احتمال ${w.type} ${from}${to}. مقدار حدود ${n(w.total, 1)} میلی‌متر${w.snow > 0 ? `، و برف حدود ${n(w.snow, 1)} سانتی‌متر` : ''}.${w.prob != null ? ` احتمال تا ${n(w.prob)} درصد.` : ''}`);
    });
    if (d.daily.wind_speed_10m_max[k] != null) out.push(`بیشترین سرعت باد ${n(d.daily.wind_speed_10m_max[k])} کیلومتر در ساعت.`);
    if (d.daily.temperature_2m_min[k] <= 0) out.push('احتمال یخبندان وجود دارد.');
    return out.join(' ');
  }

  const supported = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const voices = () => new Promise(res => {
    const v = speechSynthesis.getVoices(); if (v.length) return res(v);
    const done = () => res(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true }); setTimeout(done, 1200);
  });

  // Returns '' on start, or a Persian explanation when it cannot speak.
  async function speak(t, onState = () => {}) {
    const help = 'روی این دستگاه صدای فارسی پیدا نشد. متن گزارش را بخوانید. در اندروید می‌توانید از تنظیمات «تبدیل متن به گفتار» موتوری با صدای فارسی نصب کنید؛ آیفون معمولاً صدای فارسی ندارد.';
    if (!supported()) return 'این مرورگر خواندن صوتی را پشتیبانی نمی‌کند.';
    speechSynthesis.cancel();
    const list = await voices(), fa = list.find(v => /^fa([-_]|$)/i.test(v.lang));
    if (!fa && list.length) return help;
    // Short sentences: some browsers cut off long utterances.
    const parts = t.match(/[^.]+\.?/g) || [t];
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p.trim());
      u.lang = 'fa-IR'; if (fa) u.voice = fa; u.rate = .95;
      u.onerror = e => { if (!['canceled', 'interrupted'].includes(e.error)) onState(help); };
      if (i === parts.length - 1) u.onend = () => onState('');
      speechSynthesis.speak(u);
    });
    return '';
  }
  return { text, speak, stop: () => supported() && speechSynthesis.cancel() };
})();
