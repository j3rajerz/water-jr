JR.charts = (() => {
  const inst = {};
  function draw(id, type, labels, sets, opts = {}) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!window.Chart) { el.parentElement.innerHTML = '<p class="muted">کتابخانه نمودار بارگذاری نشد (اتصال اینترنت را بررسی کنید).</p>'; return; }
    inst[id]?.destroy();
    const ink = getComputedStyle(document.body).getPropertyValue('--text').trim(), grid = 'rgba(140,170,220,.18)';
    Chart.defaults.font.family = 'Vazirmatn, sans-serif';
    inst[id] = new Chart(el, { type, data: { labels, datasets: sets.map(s => ({ borderWidth: 2, pointRadius: 0, tension: .35, spanGaps: false, ...s })) },
      options: { responsive: true, maintainAspectRatio: false, animation: !JR.store.settings.motion, locale: 'fa-IR',
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: sets.length > 1, rtl: true, labels: { color: ink, boxWidth: 12 } }, tooltip: { rtl: true, textDirection: 'rtl' } },
        scales: { x: { reverse: true, ticks: { color: ink, maxTicksLimit: 7, maxRotation: 0 }, grid: { color: grid } },
          y: { position: 'right', ticks: { color: ink }, grid: { color: grid }, ...opts.y } } } });
  }
  return { draw };
})();
