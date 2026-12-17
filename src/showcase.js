// The showcase: a page of your makes to share, built as one file (its pictures inside it) that anyone can open.
// It's a copy: nothing in it reaches back to this site, and it can't change anything here.
//
// What goes in: each make you leave in, with its picture, name, what it is (from its pattern), and as you choose
// its price, whether it's available, the yarn in it, and the photos of the ones you made (sold ones as examples).
// What never goes in: notes, who something's saved for (it just says "spoken for"), dates, your yarn stash,
// materials, patterns, and the Picture tool.
import { swatchBackground } from './color'
import { money } from './makes'

export const SHOWCASE_DEFAULTS = { title: 'My makes', intro: '', contact: '', prices: true, stock: 'available', yarn: true, sold: true }

export const TYPE_LABELS = { fidget: '\u{1F300} Fidget', plushie: '\u{1F9F8} Plushie', scrunchie: '\u{1F380} Scrunchie', clothing: '\u{1F455} Clothing', bag: '\u{1F45C} Bag' }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// items: [{ name, price, qty, types: ['plushie'], picture (data URL or null), yarn: [yarn], photos: [{ src, name,
// variant, status: null | 'sold' | 'spoken', yarn: [yarn] }] }], already filtered to what's being shown
export function buildShowcase(items, settings) {
  const s = { ...SHOWCASE_DEFAULTS, ...settings }
  const images = []
  const img = (src) => { let i = images.indexOf(src); if (i < 0) { i = images.length; images.push(src) } return i }
  const stock = (qty) => {
    if (s.stock === 'none') return ''
    if (!qty) return '<span class="stock out">Sold out</span>'
    return `<span class="stock">${s.stock === 'count' ? `${qty} available` : 'Available'}</span>`
  }
  const swatches = (yarn) => yarn.map((yn) => `<span class="yarn"><i style="background:${esc(swatchBackground(yn))}"></i>${esc(yn.name)}</span>`).join('')
  const types = [...new Set(items.flatMap((it) => it.types))].filter((t) => TYPE_LABELS[t])
  const picture = (src, alt) => (src == null
    ? '<span class="none">\u{1F9F6}</span>'
    : `<img class="blur" data-img="${img(src)}" alt="" aria-hidden="true"><img class="whole" data-img="${img(src)}" alt="${esc(alt)}">`)

  const cards = items.map((it, i) => `
    <button class="card" data-types="${esc(it.types.join(' '))}" data-available="${it.qty ? 1 : 0}" data-open="${i}" style="--tilt:${[-1.2, 0.8, -0.4, 1.1][i % 4]}deg">
      <span class="pin"></span>
      <span class="pic">${picture(it.picture, it.name)}${it.photos.length ? `<span class="count">\u{1F9F6} ${it.photos.length} photo${it.photos.length === 1 ? '' : 's'}</span>` : ''}</span>
      ${s.prices && it.price != null && it.price !== '' ? `<span class="price">${esc(money(it.price))}</span>` : ''}
      <span class="name">${esc(it.name)}</span>
      <span class="meta">${it.types.map((t) => `<span class="tag">${esc(TYPE_LABELS[t] ?? t)}</span>`).join('')}${stock(it.qty)}</span>
    </button>`).join('')

  const dialogs = items.map((it, i) => `
    <dialog id="make-${i}">
      <button class="close" aria-label="Close">✕</button>
      <div class="big">${picture(it.picture ?? it.photos[0]?.src ?? null, it.name)}</div>
      <div class="about">
        <h2>${esc(it.name)}</h2>
        <p class="meta">${s.prices && it.price != null && it.price !== '' ? `<span class="price-inline">${esc(money(it.price))}</span>` : ''}${it.types.map((t) => `<span class="tag">${esc(TYPE_LABELS[t] ?? t)}</span>`).join('')}${stock(it.qty)}</p>
        ${s.yarn && it.yarn.length ? `<p class="made-with">Made with</p><div class="yarns">${swatches(it.yarn)}</div>` : ''}
        ${it.photos.length ? `<p class="made-with">The ones I made</p><div class="photos">${it.photos.map((p) => `
          <button class="snap" data-show="${img(p.src)}" data-caption="${esc([p.name, p.variant].filter(Boolean).join(' · '))}" data-yarn="${esc(s.yarn ? swatches(p.yarn) : '')}">
            <img data-img="${img(p.src)}" alt="${esc(p.name || p.variant || it.name)}">
            ${p.status === 'sold' ? '<b class="stamp">Sold</b>' : p.status === 'spoken' ? '<b class="stamp soft">Spoken for</b>' : ''}
            <span>${esc(p.name || p.variant || '')}</span>
          </button>`).join('')}</div>` : ''}
        <p class="shown"></p>
      </div>
    </dialog>`).join('')

  const chips = [
    ...types.map((t) => `<button class="chip" data-type="${esc(t)}">${esc(TYPE_LABELS[t])}</button>`),
    ...(s.stock !== 'none' && items.some((it) => it.qty) ? ['<button class="chip" data-type="available">Available now</button>'] : []),
  ]

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(s.title)}</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>\u{1F9F6}</text></svg>">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Fraunces:wght@600;700&family=Nunito:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root { --page:#f4ecdf; --card:#fffaf2; --ink:#3a2a2f; --muted:#7d6a68; --line:#e2d3c0; --accent:#a23e6f; --soft:#f6dfe7;
  --display:"Fraunces",Georgia,serif; --body:"Nunito",system-ui,sans-serif; --hand:"Caveat","Segoe Print",cursive; }
* { box-sizing:border-box; }
body { margin:0; font-family:var(--body); color:var(--ink); background-color:var(--page);
  background-image:repeating-linear-gradient(0deg,rgba(120,90,60,.035) 0 1px,transparent 1px 4px),repeating-linear-gradient(90deg,rgba(120,90,60,.035) 0 1px,transparent 1px 4px); }
main { max-width:1100px; margin:0 auto; padding:40px 20px 60px; }
header h1 { font-family:var(--display); font-size:2.6rem; margin:0; }
header p { color:var(--muted); margin:.4rem 0 0; max-width:60ch; white-space:pre-wrap; }
header .contact { color:var(--accent); font-weight:600; }
.chips { display:flex; flex-wrap:wrap; gap:8px; margin:24px 0 0; }
.chip { font:inherit; font-size:.9rem; border:1px solid var(--line); background:var(--card); color:var(--ink); border-radius:999px; padding:5px 14px; cursor:pointer; }
.chip:hover { border-color:var(--accent); color:var(--accent); }
.chip.on { background:var(--accent); border-color:var(--accent); color:#fff; }
.grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:28px; margin-top:32px; }
.card { position:relative; display:flex; flex-direction:column; text-align:left; font:inherit; color:inherit; border:0; cursor:pointer;
  background:#fff; padding:10px 10px 12px; border-radius:2px; box-shadow:0 4px 14px rgba(80,50,20,.18); rotate:var(--tilt); transition:translate .15s; }
.card:hover { translate:0 -4px; }
.card[hidden] { display:none; }
.pin { position:absolute; top:-8px; left:50%; width:16px; height:16px; margin-left:-8px; border-radius:50%; background:var(--accent); box-shadow:0 1px 3px rgba(0,0,0,.3), 0 0 0 2px rgba(255,255,255,.7); z-index:2; }
.pic { position:relative; display:flex; align-items:center; justify-content:center; aspect-ratio:1; overflow:hidden; background:var(--page); }
.pic .blur, .big .blur { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; filter:blur(12px); opacity:.6; transform:scale(1.1); }
.pic .whole, .big .whole { position:relative; width:100%; height:100%; object-fit:contain; }
.none { font-size:3rem; }
.count { position:absolute; left:6px; bottom:6px; background:rgba(255,255,255,.9); border-radius:999px; padding:1px 8px; font-size:.75rem; }
.price { position:absolute; right:4px; top:20px; rotate:6deg; background:var(--card); border:1px solid #d9c7ab; border-radius:2px; padding:2px 8px; font-family:var(--hand); font-size:1.3rem; line-height:1; color:var(--accent); box-shadow:0 1px 2px rgba(0,0,0,.1); }
.name { margin-top:8px; font-family:var(--hand); font-size:1.6rem; line-height:1; }
.meta { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-top:6px; font-size:.75rem; }
.tag { background:var(--soft); color:var(--accent); border-radius:999px; padding:1px 8px; }
.stock { color:#2f6b45; font-weight:700; }
.stock.out { color:var(--muted); font-weight:400; }
.empty { grid-column:1/-1; text-align:center; color:var(--muted); padding:40px 0; }
dialog { width:min(900px,calc(100% - 24px)); max-height:90dvh; border:0; border-radius:24px; padding:20px; background:var(--card); color:var(--ink);
  display:none; grid-template-columns:minmax(0,1.1fr) minmax(0,1fr); gap:20px; }
dialog[open] { display:grid; }
dialog::backdrop { background:rgba(58,42,47,.45); }
@media (max-width:640px) { dialog[open] { grid-template-columns:1fr; } }
.close { position:absolute; right:12px; top:10px; z-index:3; font-size:1.2rem; background:none; border:0; color:var(--muted); cursor:pointer; padding:6px 10px; }
.close:hover { color:var(--accent); }
.big { position:relative; display:flex; align-items:center; justify-content:center; min-height:260px; max-height:70dvh; overflow:hidden; border-radius:12px; background:var(--page); }
.big .whole { max-height:70dvh; }
.about { overflow-y:auto; }
.about h2 { font-family:var(--display); font-size:1.8rem; margin:0 30px 0 0; }
.price-inline { font-family:var(--hand); font-size:1.5rem; color:var(--accent); margin-right:4px; }
.made-with { margin:16px 0 6px; font-size:.85rem; font-weight:700; }
.yarns { display:flex; flex-wrap:wrap; gap:6px; }
.yarn { display:inline-flex; align-items:center; gap:6px; border:1px solid var(--line); border-radius:999px; padding:2px 10px 2px 3px; font-size:.85rem; background:var(--page); }
.yarn i { width:18px; height:18px; border-radius:50%; border:1px solid rgba(0,0,0,.1); }
.photos { display:flex; flex-wrap:wrap; gap:12px; }
.snap { position:relative; display:flex; flex-direction:column; font:inherit; color:inherit; border:0; cursor:pointer; background:#fff; padding:5px 5px 2px; border-radius:2px; box-shadow:0 3px 8px rgba(80,50,20,.2); }
.snap img { height:88px; width:auto; min-width:60px; max-width:180px; object-fit:cover; display:block; background:var(--page); }
.snap span { width:0; min-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-family:var(--hand); font-size:1.05rem; height:1.3rem; text-align:left; }
.snap.on { outline:2px solid var(--accent); }
.stamp { position:absolute; left:50%; top:42%; translate:-50% -50%; rotate:-12deg; border:2px solid var(--accent); background:rgba(255,255,255,.85); color:var(--accent); border-radius:6px; padding:0 6px; font-size:.7rem; text-transform:uppercase; letter-spacing:.1em; }
.stamp.soft { border-color:var(--muted); color:var(--muted); }
.shown { margin-top:10px; font-size:.9rem; color:var(--muted); }
.shown .yarns { margin-top:6px; }
footer { text-align:center; color:var(--muted); font-size:.8rem; margin-top:48px; }
</style>
</head>
<body>
<main>
  <header>
    <h1>${esc(s.title)}</h1>
    ${s.intro ? `<p>${esc(s.intro)}</p>` : ''}
    ${s.contact ? `<p class="contact">${esc(s.contact)}</p>` : ''}
  </header>
  ${chips.length ? `<div class="chips"><button class="chip on" data-type="">All</button>${chips.join('')}</div>` : ''}
  <div class="grid">${cards || '<p class="empty">Nothing here yet.</p>'}<p class="empty" id="none" hidden>Nothing matches.</p></div>
  <footer>Handmade with \u{1F9F6}</footer>
</main>
${dialogs}
<script>
const IMG = ${JSON.stringify(images).replace(/</g, '\\u003c')};
document.querySelectorAll('[data-img]').forEach((el) => { el.src = IMG[el.dataset.img]; });
// filters
document.querySelectorAll('.chip').forEach((chip) => chip.addEventListener('click', () => {
  document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === chip));
  const t = chip.dataset.type;
  let shown = 0;
  document.querySelectorAll('.card').forEach((card) => {
    const ok = !t || (t === 'available' ? card.dataset.available === '1' : card.dataset.types.split(' ').includes(t));
    card.hidden = !ok; if (ok) shown++;
  });
  document.getElementById('none').hidden = shown > 0;
}));
// a make, close up; its photos show in the big picture when clicked
document.querySelectorAll('.card').forEach((card) => card.addEventListener('click', () => {
  const d = document.getElementById('make-' + card.dataset.open);
  d.showModal();
}));
document.querySelectorAll('dialog').forEach((d) => {
  const big = d.querySelectorAll('.big img');
  const first = [...big].map((el) => el.src);
  d.querySelector('.close').addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { big.forEach((el, i) => { el.src = first[i]; }); d.querySelectorAll('.snap').forEach((s) => s.classList.remove('on')); d.querySelector('.shown').innerHTML = ''; });
  d.querySelectorAll('.snap').forEach((snap) => snap.addEventListener('click', () => {
    big.forEach((el) => { el.src = IMG[snap.dataset.show]; });
    d.querySelectorAll('.snap').forEach((s) => s.classList.toggle('on', s === snap));
    const shown = d.querySelector('.shown');
    shown.textContent = snap.dataset.caption;
    if (snap.dataset.yarn) { const y = document.createElement('div'); y.className = 'yarns'; y.innerHTML = snap.dataset.yarn; shown.appendChild(y); }
  }));
});
</script>
</body>
</html>`
}
