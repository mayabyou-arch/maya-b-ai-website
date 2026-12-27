// בונה את מדור החדשות מתוך news/news.json:
//   news/index.html, news/<id>/index.html, אזור החדשות בעמוד הבית, sitemap.xml
// הרצה מתיקיית האתר:  node tools/build-news.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { art as drawing } from './art.mjs';
import { wordmark } from './wordmark.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://mayab-ai.co.il';
const APP = 'https://muse.ai/s/khdshvt-ai-shl-m-yh-tsybvry-qxv7exkxfxuzxcxsxe/Ueu80WQ1UUOSQwPBwbA_WvJCpZUxjhVfBBDMyrDkSAA';
const NAME = 'מAIה';
const CATS = { tools: 'כלים חדשים', tips: 'טיפים ומדריכים', news: 'פיתוחים', israel: 'ישראל', opps: 'הזדמנויות' };
const file = p => path.join(ROOT, p);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// תמונה לידיעה: news/img/<id>.webp, ואם אין, תמונה לפי נושא מתוך news/img/topics/<art>-N.webp. בלי שתיהן מוצג איור
const topic = new Map();
const img = x => fs.existsSync(file(`news/img/${x.id}.webp`)) ? `/news/img/${x.id}.webp` : topic.get(x.id) || '';
const art = (x, eager) => img(x) ? `<img class="art" src="${img(x)}" alt="" width="1280" height="720"${eager ? '' : ' loading="lazy"'}>` : drawing(x);
const ogImg = x => SITE + (x && img(x) || '/assets/maya.jpg');
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const heDate = (s, o = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date(s.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('he-IL', { timeZone: 'UTC', ...o });

// קלט ובדיקות: עדיף לעצור מאשר לפרסם ידיעה שבורה
const data = JSON.parse(fs.readFileSync(file('news/news.json'), 'utf8'));
const info = data.find(x => x.id === '_meta') || {};
const items = data.filter(x => x.id !== '_meta');
// תמונות הנושא מתחלפות לפי סדר, מהידיעה הישנה לחדשה, כדי שידיעות סמוכות לא יקבלו אותה תמונה
const turn = {};
for (const x of [...items].sort((a, b) => (a.t || a.date).localeCompare(b.t || b.date))) {
  if (fs.existsSync(file(`news/img/${x.id}.webp`))) continue;
  let n = 0;
  while (fs.existsSync(file(`news/img/topics/${x.art}-${n + 1}.webp`))) n++;
  if (n) topic.set(x.id, `/news/img/topics/${x.art}-${(turn[x.art] = (turn[x.art] ?? -1) + 1) % n + 1}.webp`);
}
const ids = new Set();
for (const x of items) {
  const bad = m => { throw new Error(`ידיעה ${x.id}: ${m}`); };
  if (!/^[a-z0-9][a-z0-9-]*$/.test(x.id || '')) bad('מזהה לא תקין');
  if (ids.has(x.id)) bad('מזהה כפול'); ids.add(x.id);
  if (!Object.hasOwn(CATS, x.cat)) bad('מדור לא מוכר');
  if (!/^\d{4}-\d\d-\d\d$/.test(x.date || '')) bad('תאריך לא תקין');
  if (!x.title || !x.sub || !x.body?.length) bad('חסר טקסט');
  if (!x.src?.length || !x.src.every(s => /^https:\/\//.test(s[1]))) bad('חסר מקור תקין');
}
if (!items.length || isNaN(new Date(info.updated))) throw new Error('news.json ריק או בלי שעת עדכון');
items.sort((a, b) => b.date.localeCompare(a.date) || Date.parse(b.t) - Date.parse(a.t) || 0);

const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
const live = x => !(x.deadline && x.deadline < today);
const stream = items.filter(x => x.cat !== 'opps');
const lead = stream.find(x => x.id === info.lead) || stream[0];
const wa = t => `https://wa.me/972528042689?text=${encodeURIComponent(t)}`;
const url = x => `/news/${x.id}/`;

const meta = x => `<p class="n-meta"><b>${CATS[x.cat]}</b><span>${x.deadline ? 'עד ' + heDate(x.deadline) : heDate(x.date)}</span></p>`;
// מילות חיפוש: כל הטקסט והמקורות, ושמות כלים בעברית ובאנגלית
const ALIAS = [['claude', 'קלוד'], ['gemini', 'גמיני', "ג'מיני"], ['google', 'גוגל'], ['meta', 'מטא'], ['whatsapp', 'וואטסאפ', 'ווטסאפ'], ['chatgpt', "צ'אט gpt", 'ציאט'], ['canva', 'קנבה'], ['microsoft', 'מיקרוסופט'], ['apple', 'אפל'], ['iphone', 'אייפון'], ['instagram', 'אינסטגרם'], ['anthropic', 'אנתרופיק'], ['muse', 'מיוז']];
const words = x => {
  const t = [x.title, x.sub, ...x.body, ...(x.steps || []), ...x.src.map(s => s[0])].join(' ').toLowerCase();
  return [...new Set((t + ' ' + ALIAS.filter(g => g.some(w => t.includes(w))).flat().join(' ')).split(/[\s,.:;?!()"]+/))].join(' ');
};
const card = (x, cls = '', h = 'h3', find = false) => `<a class="n-card ${cls}" href="${url(x)}" data-cat="${x.cat}"${x.deadline ? ` data-end="${x.deadline}"` : ''}${find ? ` data-s="${esc(words(x))}"` : ''}><span class="n-pic">${art(x)}</span><span class="n-txt">${meta(x).replace(/^<p/, '<span').replace(/p>$/, 'span>')}<${h}>${esc(x.title)}</${h}><span class="n-sub">${esc(x.sub)}</span></span></a>`;

const page = ({ title, desc, canon, image = ogImg(), type = 'website', extra = '', body, script = '' }) => `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${canon}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${canon}">
<meta property="og:type" content="${type}">
<meta property="og:image" content="${image}">
<meta property="og:locale" content="he_IL">
<link rel="icon" href="/assets/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Hebrew:wght@300;400;600;700&family=Michroma&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/news/cards.css">
<link rel="stylesheet" href="/news/news.css">
${extra}
</head>
<body>
<a class="skip" href="#main">דילוג לתוכן</a>
<header><div class="wrap bar">
  <a class="brand" href="/" aria-label="Maya .B. AI, לעמוד הבית"><img src="/assets/logo.png" alt="" width="480" height="216"><span class="latin">MAYA <i>.B.</i> AI</span></a>
  <nav aria-label="ניווט ראשי"><a href="/">האתר</a><a href="/news/"${canon === '/news/' ? ' aria-current="page"' : ''}>חדשות AI</a></nav>
  <a class="btn btn-main" href="/#contact">פגישת ייעוץ ללא עלות</a>
</div></header>
<main id="main">
${body}
</main>
<footer><div class="wrap">
  <p>הידיעות מסוכמות בעזרת AI, ולכל אחת מצורף קישור למקור. מחירים וזמינות משתנים, וכדאי לבדוק במקור לפני שמחליטים.</p>
  <p>© ${today.slice(0, 4)} מאיה ברכה · <a href="/">מערכות AI מותאמות לעסקים</a></p>
</div></footer>
${script}
</body>
</html>
`;

const cta = (h, p, msg) => `<aside class="n-cta"><div><h2>${h}</h2><p>${p}</p></div><a class="btn btn-main" href="${wa(msg)}" target="_blank" rel="noopener">לכתוב למאיה בוואטסאפ</a></aside>`;

// עמוד החדשות
const upd = new Date(info.updated);
const updText = `${upd.toLocaleDateString('he-IL', { day: 'numeric', month: 'long', timeZone: 'Asia/Jerusalem' })}, ${upd.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })}`;
const opps = items.filter(x => x.cat === 'opps' && live(x)).sort((a, b) => (a.deadline || '9').localeCompare(b.deadline || '9'));
const rest = [...stream.filter(x => x !== lead), ...opps];
fs.writeFileSync(file('news/index.html'), page({
  title: `${NAME} | חדשות AI בעברית: כלים, טיפים ועדכונים`,
  desc: 'מה חדש ב-AI, בעברית פשוטה: כלים חדשים, טיפים שאפשר ליישם, הזדמנויות וחדשות מישראל. לכל ידיעה יש קישור למקור.',
  canon: '/news/',
  extra: ld({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: NAME, alternateName: 'חדשות AI של מאיה', url: `${SITE}/news/`, inLanguage: 'he', dateModified: info.updated, publisher: { '@type': 'Organization', name: 'Maya .B. AI', url: SITE + '/' } }),
  body: `<div class="wrap">
  <div class="n-head"><div><h1>${wordmark}</h1><p>חדשות AI בעברית פשוטה, ומה אפשר לעשות עם זה בעסק.</p></div><p class="n-upd">עודכן: ${updText}</p></div>
  <div class="n-tools">
    <div class="n-tabs" role="group" aria-label="סינון לפי מדור"><button type="button" data-f="" aria-pressed="true">הכל</button>${Object.entries(CATS).map(([k, v]) => `<button type="button" data-f="${k}" aria-pressed="false">${v}</button>`).join('')}</div>
    <input id="q" type="search" placeholder="חיפוש כלי, חברה או נושא" aria-label="חיפוש בחדשות">
  </div>
  <div class="n-grid" id="list">
${card(lead, 'n-lead', 'h2', true)}
${rest.map(x => card(x, '', 'h2', true)).join('\n')}
  </div>
  <p class="n-none" id="none" role="status" hidden>לא נמצאו ידיעות. אפשר לנסות מילה אחרת, למשל שם של כלי.</p>
  <p class="n-more"><button type="button" class="btn btn-ghost" id="more" hidden>עוד ידיעות</button></p>
  ${cta('קראתם על כלי ולא בטוחים אם הוא מתאים לכם?', 'לא צריך להכיר את כולם. נבין יחד מה באמת יעזור לעסק שלכם.', 'היי מאיה, הגעתי מחדשות ה-AI באתר ואשמח להתייעץ')}
  <p class="n-app">יש גם <a href="${APP}" target="_blank" rel="noopener">גרסת אפליקציה, שנבנתה ב-Muse</a>, עם מהדורת בוקר משלה.</p>
</div>`,
  script: '<script src="/news/news.js" defer></script>'
}));

// דף לכל ידיעה; ידיעות שירדו מהמאגר נמחקות
for (const d of fs.readdirSync(file('news'), { withFileTypes: true })) if (d.isDirectory() && d.name !== 'img' && !ids.has(d.name)) fs.rmSync(file('news/' + d.name), { recursive: true });
for (const x of items) {
  const more = items.filter(y => y !== x && y.cat === x.cat && live(y)).slice(0, 3);
  const full = SITE + url(x);
  fs.mkdirSync(file('news/' + x.id), { recursive: true });
  fs.writeFileSync(file(`news/${x.id}/index.html`), page({
    title: `${x.title} | ${NAME}, חדשות AI`, desc: x.sub, canon: url(x), type: 'article', image: ogImg(x),
    extra: ld({ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: x.title, description: x.sub, datePublished: x.t || x.date, inLanguage: 'he', mainEntityOfPage: full, image: ogImg(x), isBasedOn: x.src.map(s => s[1]), author: { '@type': 'Organization', name: 'Maya .B. AI', url: SITE + '/' }, publisher: { '@type': 'Organization', name: 'Maya .B. AI', url: SITE + '/' } }),
    body: `<article class="wrap n-art">
  <p><a class="n-back" href="/news/#${x.cat}">חזרה ל${CATS[x.cat]}</a></p>
  <h1>${esc(x.title)}</h1>
  <p class="n-lede">${esc(x.sub)}</p>
  ${meta({ ...x, deadline: null })}
  <div class="n-pic">${art(x, true)}</div>
  ${x.body.map(p => `<p>${esc(p)}</p>`).join('\n  ')}
  ${x.steps ? `<h2>איך עושים את זה</h2><ol>${x.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
  ${x.deadline ? `<div class="n-box"><h2>התאריך האחרון</h2><p>${heDate(x.deadline, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>` : ''}
  ${x.il ? `<div class="n-box"><h2>ומה לגבי ישראל?</h2><p>${esc(x.il)}</p></div>` : ''}
  <p class="n-src">מקורות: ${x.src.map(s => `<a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>`).join(' · ')}</p>
  <p><a class="btn btn-ghost" href="https://wa.me/?text=${encodeURIComponent(x.title + '\n' + full)}" target="_blank" rel="noopener">לשתף בוואטסאפ</a></p>
</article>
<div class="wrap">
  ${cta('רוצים להבין אם זה מתאים לעסק שלכם?', 'פגישת ייעוץ ראשונה ללא עלות, בזום או פנים מול פנים.', `היי מאיה, קראתי באתר על "${x.title}" ואשמח להתייעץ`)}
  ${more.length ? `<h2 class="n-h2">עוד ב${CATS[x.cat]}</h2><div class="n-grid">${more.map(y => card(y)).join('')}</div>` : ''}
</div>`
  }));
}

// אזור החדשות בעמוד הבית
const three = stream.filter(x => x !== lead).slice(0, 3);
const home = fs.readFileSync(file('index.html'), 'utf8');
const re = /(<!-- NEWS:START -->)[\s\S]*?(<!-- NEWS:END -->)/;
if (!re.test(home)) throw new Error('חסרים סימוני NEWS בעמוד הבית');
const block = `
  <section id="news">
    <div class="wrap">
      <h2 class="reveal">${wordmark}</h2>
      <p class="intro reveal" style="--i:1">עולם ה-AI משתנה כל יום. אני מרכזת לכם את החדשות החשובות, בעברית פשוטה.</p>
      <div class="n-grid reveal">${card(lead, 'n-lead')}${three.map(x => card(x)).join('')}</div>
      <p class="n-more"><a class="btn btn-ghost" href="/news/">לכל החדשות</a></p>
    </div>
  </section>
  `;
fs.writeFileSync(file('index.html'), home.replace(re, (_, a, b) => a + block + b));

const day = upd.toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
fs.writeFileSync(file('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[['/', day], ['/news/', day], ...items.map(x => [url(x), (x.t || x.date).slice(0, 10)])].map(([u, d]) => `  <url><loc>${SITE}${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}
</urlset>
`);
console.log(`נבנו ${items.length} ידיעות. ראשית: ${lead.title}`);
