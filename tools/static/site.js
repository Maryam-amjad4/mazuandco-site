/* Shared by every page: menu, crayon pictures, Amazon store choice, age picker. */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], NS = 'http://www.w3.org/2000/svg';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const track = (name, data) => { try { window.gtag?.('event', name, data); } catch {} };
const keep = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

/* menu on phones */
const menu = $('.menu');
if (menu) { const set = on => menu.setAttribute('aria-expanded', on); menu.onclick = () => set(menu.getAttribute('aria-expanded') !== 'true'); addEventListener('keydown', e => { if (e.key === 'Escape') { set(false); } }); addEventListener('click', e => { if (!e.target.closest('header.site')) set(false); }); }

/* crayon wax: a small tile of color with paper showing through, one per color */
const COLORS = { red: '#ff5a4f', orange: '#ff9a3c', yellow: '#ffd23f', green: '#6fcf5b', blue: '#58bdf0', 'dark blue': '#2f7fe6', violet: '#b58cff', pink: '#ff8fb8' };
const defs = document.createElementNS(NS, 'svg'); defs.setAttribute('aria-hidden', 'true'); defs.style.cssText = 'position:absolute;width:0;height:0'; defs.innerHTML = '<defs></defs>'; document.body.append(defs);
const made = {};
const wax = c => {
  if (made[c]) return made[c];
  const k = document.createElement('canvas'); k.width = k.height = 160; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 160, 160);
  let a = 9; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647; g.fillStyle = '#fff';
  for (let i = 0; i < 1500; i++) { g.globalAlpha = .25 + rnd() * .55; g.fillRect(rnd() * 160, rnd() * 160, 1 + rnd() * 2.6, 1 + rnd() * 1.2); }
  const id = 'wax' + Object.keys(made).length, p = document.createElementNS(NS, 'pattern'); p.id = id; p.setAttribute('patternUnits', 'userSpaceOnUse'); p.setAttribute('width', 100); p.setAttribute('height', 100);
  p.innerHTML = `<image href="${k.toDataURL()}" width="100.5" height="100.5"/>`; defs.firstChild.append(p); return made[c] = `url(#${id})`;
};
let n = 0;
const erase = part => { part._wax?.remove(); part._wax = null; };
const paint = (part, color, now) => {
  erase(part); if (!color || color === '#ffffff') return;
  const p = document.createElementNS(NS, 'path'); let g = p;
  if ('line' in part.dataset) { p.setAttribute('d', part.getAttribute('d')); p.setAttribute('stroke-width', part.getAttribute('stroke-width')); }
  else {
    const b = part.getBBox(), s = Math.max(9, Math.min(30, Math.min(b.width, b.height) * .3)), r = (b.width + b.height) / 2 + s, cx = b.x + b.width / 2, cy = b.y + b.height / 2; let d = '', k = 0;
    for (let v = -r; v <= r; v += s * .72, k++) for (const u of k % 2 ? [r, -r] : [-r, r]) d += `${d ? 'L' : 'M'}${(cx + (u - v) * .707).toFixed(1)} ${(cy + (u + v) * .707).toFixed(1)}`;
    const clip = document.createElementNS(NS, 'clipPath'), id = 'clip' + n++; clip.id = id; const copy = part.cloneNode(); copy.removeAttribute('class'); clip.append(copy); g = document.createElementNS(NS, 'g'); g.append(clip, p); p.setAttribute('d', d); p.setAttribute('clip-path', `url(#${id})`); p.setAttribute('stroke-width', s);
  }
  g.classList.add('wax'); p.setAttribute('stroke', wax(color)); p.setAttribute('fill', 'none'); part.after(g); part._wax = g;
  if (!calm && !now) { const L = p.getTotalLength(); p.style.strokeDasharray = `${L} ${L}`; p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: Math.min(900, 260 + L * .12), easing: 'ease-in-out' }).onfinish = () => p.style.strokeDasharray = ''; }
};
const picture = fig => {
  const svg = $('svg', fig), parts = $$('.f', svg), hint = $('.hint', fig), row = $('.wax-row', fig), auto = $('.auto', fig); let pen = 'red', done = false, busy = 0;
  const label = () => { auto.textContent = done ? 'Start again' : 'Color it for me'; };
  const check = () => { if (done || parts.filter(p => p._wax).length < Math.ceil(parts.length * .7)) return; done = true; svg.classList.add('done'); hint.textContent = fig.dataset.say; label(); track('picture_finished', { picture: fig.dataset.pic }); };
  const clear = () => { clearInterval(busy); busy = 0; parts.forEach(erase); done = false; svg.classList.remove('done'); hint.textContent = fig.dataset.hint; label(); };
  row.innerHTML = Object.entries(COLORS).map(([k, c]) => `<button type="button" style="--c:${c}" aria-label="${k}" aria-pressed="${k === pen}"></button>`).join('');
  row.onclick = e => { const b = e.target.closest('button'); if (!b) return; pen = b.ariaLabel || b.getAttribute('aria-label'); for (const o of row.children) o.setAttribute('aria-pressed', o === b); };
  parts.forEach(p => { p.tabIndex = 0; p.setAttribute('role', 'button'); p.setAttribute('aria-label', 'Color ' + p.dataset.n); const go = () => { paint(p, COLORS[pen]); if (!done) hint.textContent = `You colored ${p.dataset.n} ${pen}.`; check(); }; p.onclick = go; p.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
  auto.onclick = () => { if (busy) return; if (done) return clear(); const todo = parts.filter(p => !p._wax); if (calm) { todo.forEach(p => paint(p, p.dataset.c, 1)); done = false; return finish(); } let i = 0; busy = setInterval(() => { if (i < todo.length) return paint(todo[i], todo[i++].dataset.c); clearInterval(busy); busy = 0; finish(); }, 190); };
  const finish = () => { if (done) return; done = true; svg.classList.add('done'); hint.textContent = fig.dataset.say; label(); };
  svg.setAttribute('role', 'group'); hint.textContent = fig.dataset.hint; label(); return { clear, parts };
};
$$('.pic').filter(f => $('.wax-row', f)).forEach(picture);

/* the coloring table: one frame, many pictures */
const thumbs = $('.thumbs');
if (thumbs) {
  const fig = $('.pic'), show = b => { const src = $('#t-' + b.dataset.pic); { const p = $('.print', fig); if (p && !p.dataset.live) p.href = p.getAttribute('href').replace(/[^/]+\.pdf$/, b.dataset.pic + '.pdf'); } fig.dataset.pic = b.dataset.pic; fig.dataset.say = b.dataset.say; $('svg', fig).replaceWith(src.content.firstElementChild.cloneNode(true)); picture(fig); for (const o of $$('button', thumbs)) o.setAttribute('aria-pressed', o === b); };
  thumbs.onclick = e => { const b = e.target.closest('button'); if (b) { show(b); if (innerWidth < 900) fig.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); } };
  const want = $(`[data-pic="${location.hash.slice(1)}"]`, thumbs); if (want) show(want);
}

/* two crayons, one page */
for (const s of $$('[data-duet]')) {
  const svg = $('svg', s), parts = $$('.f', svg); let t = 0; parts.forEach(p => p.classList.remove('f'));
  const play = () => { clearInterval(t); parts.forEach(erase); if (calm) return parts.forEach(p => paint(p, p.dataset.c, 1)); let i = 0; t = setInterval(() => { const a = parts[i], b = parts[parts.length - 1 - i]; if (i > parts.length - 1 - i) return clearInterval(t); paint(a, a.dataset.c); if (b !== a) paint(b, b.dataset.c); i++; }, 620); };
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); play(); } }, { threshold: .35 }).observe(svg); $('button', s)?.addEventListener('click', play);
}

/* which Amazon: remembered, first guess from the visitor's time zone or language */
const sel = $('#store'), buy = $('#buy');
if (sel) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '', lang = (navigator.language || '').split('-')[1] || '';
  const byZone = { 'Europe/London': 'co.uk', 'Europe/Berlin': 'de', 'Europe/Vienna': 'de', 'Europe/Paris': 'fr', 'Europe/Rome': 'it', 'Europe/Madrid': 'es', 'Europe/Amsterdam': 'nl', 'Europe/Warsaw': 'pl', 'Europe/Stockholm': 'se', 'Asia/Tokyo': 'co.jp', 'America/Toronto': 'ca', 'America/Vancouver': 'ca' }, byLang = { GB: 'co.uk', DE: 'de', FR: 'fr', IT: 'it', ES: 'es', NL: 'nl', PL: 'pl', SE: 'se', JP: 'co.jp', CA: 'ca', AU: 'com.au' };
  const has = v => [...sel.options].some(o => o.value === v), first = [keep.get('store'), byZone[zone], zone.startsWith('Australia/') && 'com.au', byLang[lang]].find(v => v && has(v)); if (first) sel.value = first;
  const set = () => { buy.href = `https://www.amazon.${sel.value}/dp/${buy.dataset.asin}`; }; set(); sel.onchange = () => { keep.set('store', sel.value); set(); };
  buy.addEventListener('click', () => track('buy_click', { book: buy.dataset.book, store: sel.value }));
}

/* how old is the artist: books that fit stay in color */
const ages = $('.ages');
if (ages) {
  const items = $$('.shelf li'), fit = $('#fit'), say = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
  const go = age => { let k = 0; for (const li of items) { const ok = !age || (age >= +li.dataset.from && age <= +li.dataset.to); li.classList.toggle('no', !ok); k += ok; } fit.textContent = age ? `${say[k]} book${k === 1 ? '' : 's'} for ${age === 8 ? "an" : "a"} ${age} year old. The rest can wait, or are already too easy.` : 'Six books. Pick an age and the right ones stay in color.'; };
  ages.onchange = e => { go(+e.target.value); track('age_picked', { age: e.target.value }); };
  const h = +(location.hash.match(/^#age-(\d+)$/) || [])[1]; if (h) { const i = $(`input[value="${h}"]`, ages); if (i) { i.checked = true; go(h); } }
}
for (const a of $$('[data-live]')) a.addEventListener('click', e => { e.preventDefault(); a.textContent = a.dataset.live; });
}
