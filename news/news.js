(() => {
  const STEP = 13;
  const list = document.getElementById('list'), q = document.getElementById('q');
  const more = document.getElementById('more'), none = document.getElementById('none');
  const tabs = [...document.querySelectorAll('[data-f]')];
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  // הזדמנות שהמועד שלה עבר לא מוצגת
  const cards = [...list.children].filter(c => !(c.dataset.end && c.dataset.end < today) || (c.remove(), false));
  let cat = '', shown = STEP;
  const show = () => {
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hits = cards.filter(c => (!cat || c.dataset.cat === cat) && words.every(w => c.dataset.s.includes(w)));
    const vis = new Set(hits.slice(0, shown));
    cards.forEach(c => { c.hidden = !vis.has(c); });
    more.hidden = hits.length <= shown;
    none.hidden = hits.length > 0;
    tabs.forEach(t => t.setAttribute('aria-pressed', String(t.dataset.f === cat)));
  };
  const fromHash = () => { const h = location.hash.slice(1); cat = tabs.some(t => t.dataset.f === h) ? h : ''; q.value = ''; shown = STEP; show(); };
  tabs.forEach(t => t.addEventListener('click', () => { cat = t.dataset.f; shown = STEP; history.replaceState(null, '', cat ? '#' + cat : location.pathname); show(); }));
  q.addEventListener('input', () => { shown = STEP; show(); });
  more.addEventListener('click', () => { shown += 12; show(); });
  addEventListener('hashchange', fromHash);
  fromHash();
})();
