/* stage.js: scroll-driven scenes with no dependencies.
 *
 * The picture is a pure function of scroll position, so scrolling back, resizing
 * and jumping always give the right frame.
 *
 * const stage = Stage({ smooth: 9 })         higher = tighter to the scrollbar
 * const s = stage.state({ size: 1, bg: '#ffffff' })    numbers or #rrggbb colours
 * stage.tween(s, 'sceneId', 0, .5, { size: 2, bg: '#000000' }, 'swing')
 *     Values may be functions, re-run on resize:  { size: () => innerWidth < 900 ? 1 : 2 }
 *     Use the same for starting values. For one key, keep slices from overlapping.
 * stage.keys(s, 'sceneId', { 0: { size: 1 }, .4: { size: 2 }, 1: { size: 1 } }, 'swing')
 *     The same as tweens, written as keyframes. The first key is where movement starts;
 *     its values are ignored, because the page arrives there with whatever came before.
 * The #gl canvas and anything marked data-ride move up with a scene that leaves for an
 * ordinary section, and come in with the next one. Paint as if the scene stood still.
 *
 * stage.cut(s, 'sceneId', { bg: '#0a1c55', size: .6 })
 *     A hard change made while an ordinary section hides the canvas, before the scene comes
 *     into view. Use it after every opaque section, or the old picture shows for a moment.
 * stage.draw(f => ...)   f = { y, vh, time, dt, calm, id, t, progress, covered }
 *     id/t: current scene and its 0..1 position. progress: 0..1 for the whole page.
 *     covered: ordinary sections hide the whole canvas, so skip painting.
 *     stage.t('sceneId') gives the 0..1 position in any scene.
 * stage.wake(fn)         run fn(dt) every frame until it returns false (springs, balls)
 * stage.to(p)            scroll the page to overall progress p (for a draggable gauge)
 * stage.start()          call once, after tweens and draw are registered
 *
 * stage.room(id)         { top, height, mid } free space above the tallest caption of a scene,
 *     in pixels. On phones, size and place the object from it so that words never cover it.
 *
 * Scene progress runs 0 to 1 while the scene is pinned. Neighbouring scenes overlap by one
 * screen (stage.css), so t = 1 of one is t = 0 of the next and nothing is ever idle. That is
 * why the last caption of a scene leaves before the next scene starts, even with an end of 1,
 * and why anything else inside a .stage is hidden outside its own scene: move it out by t = 1.
 * Scene lengths therefore need one screen for the pin: --h:300 gives two screens of movement.
 *
 * <div data-show=".1 .4"> is visible for that slice; --in and --out go 0..1 over the
 * first and last part of it. Start at 0 to be visible on entry, end at 1 to stay.
 * Slices in one scene must not overlap; the console warns if they do. Add
 * data-with to a caption that is meant to share the screen.
 *
 * Links to #sceneId land on that scene's data-poster position, where its words are visible.
 * Tabbing to a control in a caption that is not showing yet scrolls to it.
 * Add ?debug to the URL to see the scene, its position and every state value.
 *
 * Calm mode (reduced motion, or ?calm in the URL): each scene is one still frame at
 * its data-poster position (default .5).
 */
function Stage(opt = {}) {
  const root = document.documentElement, ease = {
    linear: t => t,
    in: t => t * t * t,
    out: t => 1 - (1 - t) ** 3,
    swing: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2,
    back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  };
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const forced = new URLSearchParams(location.search).has('calm');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const val = v => { v = typeof v === 'function' ? v() : v; return isHex(v) ? hex(v) : v; };
  const mix = (a, b, t) => Array.isArray(a) ? a.map((n, i) => n + (b[i] - n) * t) : a + (b - a) * t;
  const show = v => Array.isArray(v) ? `rgb(${v.map(Math.round).join(' ')})` : v;

  const tracks = [], painters = [], alive = new Set();
  let scenes = [], caps = [], calm = false, vh = 1, max = 1, y = 0, last = 0, raf = 0, dirty = true;

  function state(base) {
    const out = {};
    for (const k in base) tracks.push({ out, k, base: base[k], segs: [] });
    return out;
  }
  function tween(out, id, a, b, to, e = 'linear') {
    for (const k in to) {
      const tr = tracks.find(t => t.out === out && t.k === k);
      if (!tr) throw Error(`stage: "${k}" is not in that state`);
      tr.segs.push({ id, a, b, to: to[k], e: typeof e === 'function' ? e : ease[e] });
    }
  }
  function cut(out, id, to) {
    for (const k in to) { const tr = tracks.find(t => t.out === out && t.k === k); if (!tr) throw Error(`stage: "${k}" is not in that state`); tr.segs.push({ id, a: 0, b: 0, to: to[k], e: ease.linear }); }
  }
  function keys(out, id, map, e) {
    const at = Object.keys(map).map(Number).sort((a, b) => a - b);
    at.slice(1).forEach((b, i) => tween(out, id, at[i], b, map[b], e));
  }
  let solid = [], debug;
  /* Where to scroll so that position t of a scene is on screen. */
  const spot = (s, t) => calm ? s.top : s.top + t * s.len;
  function jump(y, smooth) { scrollTo({ top: Math.min(max, Math.max(0, y)), behavior: smooth && !calm ? 'smooth' : 'instant' }); }
  function layout() {
    calm = forced || mq.matches;
    root.classList.add('js'); root.classList.toggle('calm', calm);
    vh = innerHeight; max = Math.max(1, root.scrollHeight - vh);
    scenes = [...document.querySelectorAll('.scene')].map(el => {
      const top = el.getBoundingClientRect().top + scrollY;
      const kin = d => { let n = el; do n = n[d]; while (n && !n.offsetHeight); return n; }, before = kin('previousElementSibling'), after = kin('nextElementSibling');
      return { el, id: el.id, joined: !!before?.classList.contains('scene'), joins: !!after?.classList.contains('scene'), first: !before, top, len: Math.max(1, el.offsetHeight - vh), h: el.offsetHeight, poster: +(el.dataset.poster || .5) };
    });
    solid = [...document.querySelectorAll('main > :not(.scene)')].map(el => { const top = el.getBoundingClientRect().top + scrollY; return { top, end: top + el.offsetHeight }; }).filter(s => s.end > s.top);
    const at = (id, t) => { const s = scenes.find(s => s.id === id); if (!s) throw Error(`stage: no scene #${id}`); return scenes.indexOf(s) + t; };
    for (const tr of tracks) {
      tr.v0 = val(tr.base);
      for (const s of tr.segs) { s.p0 = at(s.id, s.a); s.p1 = at(s.id, s.b); s.v = val(s.to); }
      tr.segs.sort((a, b) => a.p0 - b.p0);
    }
    caps = scenes.flatMap((s, i) => {
      const list = [...s.el.querySelectorAll('[data-show]')].map(el => {
        const [a, b] = el.dataset.show.trim().split(/\s+/).map(Number);
        if (!(b > a)) console.error(`stage: data-show="${el.dataset.show}" needs a start and a later end`);
        return { el, i, a, b, f: Math.min(+(el.dataset.fade || .06), (b - a) / 3) };
      });
      list.filter(c => !('with' in c.el.dataset)).sort((p, q) => p.a - q.a).forEach((c, n, l) => {
        if (n && c.a < l[n - 1].b) console.warn(`stage: captions overlap in #${s.id} at ${c.a}`);
      });
      return list;
    });
    for (const s of scenes) {
      const list = [...s.el.querySelectorAll('.cap')].filter(c => !c.classList.contains('top')), edge = c => parseFloat(getComputedStyle(c).bottom) || 0;
      const h = list.length ? Math.max(...list.map(c => c.offsetHeight + edge(c))) : 0, top = 72;
      s.room = { top, height: Math.max(120, vh - h - top - 12) }; s.room.mid = top + s.room.height / 2;
    }
    dirty = true; kick();
  }
  const within = (s, y) => clamp((y - s.top) / s.len);
  /* Position as sceneIndex + t. Between scenes it rests at t = 1, then moves on. */
  function where(y) {
    let i = 0;
    const line = calm ? y + vh / 2 : y + .5;
    /* After an ordinary section a scene counts as begun as soon as its edge shows. */
    scenes.forEach((s, n) => { if (s.top <= line + (!calm && !s.joined && !s.first ? vh : 0)) i = n; });
    return { i, t: scenes[i] ? (calm ? scenes[i].poster : within(scenes[i], y)) : 0 };
  }
  function covered(y) {
    let at = y;
    for (const s of solid) if (s.top <= at + 1 && s.end > at) at = s.end;
    return at >= y + vh - 1;
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    const goal = clamp(scrollY, 0, max), gap = goal - y;
    y = calm || Math.abs(gap) < .4 || Math.abs(gap) > vh * 2.5 ? goal : y + gap * (1 - Math.exp(-dt * (opt.smooth || 9)));
    const moving = Math.abs(goal - y) > .01;
    for (const fn of alive) if (fn(dt) === false) alive.delete(fn);
    if (scenes.length) {
      const { i, t } = where(y), p = i + Math.min(t, .9999);
      for (const tr of tracks) {
        let v = tr.v0;
        for (const s of tr.segs) {
          if (p >= s.p1) v = s.v; else if (p > s.p0) v = mix(v, s.v, s.e((p - s.p0) / (s.p1 - s.p0))); else break;
        }
        tr.out[tr.k] = show(v);
      }
      if (!calm) for (const c of caps) {
        const s = scenes[c.i], ct = within(s, y), near = y > s.top - vh && y < s.top + s.h;
        const a = c.a <= 0 && !s.joined ? 1 : clamp((ct - c.a) / c.f), b = c.b >= 1 && !s.joins ? 0 : clamp((ct - c.b + c.f) / c.f);
        const on = near && a > 0 && b < 1;
        c.el.classList.toggle('on', on);
        c.el.style.setProperty('--in', a.toFixed(3)); c.el.style.setProperty('--out', b.toFixed(3));
      }
      /* Between neighbours only one stage is on: move or fade your own pieces out by t = 1. */
      if (!calm) for (const s of scenes) s.el.classList.toggle('off', (s.joins && y > s.top + s.len + 1) || (s.joined && y < s.top - 1));
      /* Beside an ordinary section the picture travels with the words instead of being wiped over. */
      let ride = 0;
      if (!calm) { const s = scenes[i], at = scrollY; if (!s.joins && at > s.top + s.len) ride = s.top + s.len - at; else if (!s.joined && !s.first && at < s.top) ride = s.top - at; }
      root.style.setProperty('--ride', Math.round(ride) + 'px');
      const f = { y, vh, dt, calm, time: now / 1000, covered: covered(y), id: scenes[i].id, t, progress: clamp(y / max) };
      for (const fn of painters) fn(f);
      if (debug) debug.textContent = `#${f.id}  t ${t.toFixed(3)}  page ${f.progress.toFixed(3)}${f.covered ? '  covered' : ''}\n` +
        tracks.map(tr => `${tr.k}: ${typeof tr.out[tr.k] === 'number' ? +tr.out[tr.k].toFixed(3) : tr.out[tr.k]}`).join('\n');
    }
    dirty = false;
    if (moving || alive.size) kick();
  }
  function kick() { if (!raf) { if (!last || performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(frame); } }

  return {
    state, tween, keys, cut, ease, clamp,
    draw: fn => painters.push(fn),
    wake: fn => { alive.add(fn); kick(); },
    redraw: kick,
    t: id => { const s = scenes.find(s => s.id === id); return s ? (calm ? s.poster : within(s, y)) : 0; },
    room: id => scenes.find(s => s.id === id)?.room || { top: 72, height: vh - 72, mid: vh / 2 },
    to: (p, smooth) => jump(clamp(p) * max, smooth),
    /* Scroll to position t (default: its poster) of a scene. */
    go: (id, t, smooth) => { const s = scenes.find(s => s.id === id); if (s) jump(spot(s, t ?? s.poster), smooth); },
    get calm() { return calm; },
    start() {
      if (new URLSearchParams(location.search).has('debug')) {
        debug = document.createElement('pre');
        debug.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:999;margin:0;padding:8px 10px;background:#000c;color:#fff;font:12px/1.4 monospace;pointer-events:none';
        document.body.append(debug);
      }
      layout();
      const hash = h => { const s = scenes.find(s => '#' + s.id === h); if (s) requestAnimationFrame(() => jump(spot(s, s.poster))); return s; };
      addEventListener('click', e => {
        const a = e.target.closest?.('a[href^="#"]');
        if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
        if (hash(a.getAttribute('href'))) e.preventDefault();
      });
      /* The browser does its own jump to the section top while loading, so ours comes after. */
      const land = () => setTimeout(() => location.hash && hash(location.hash), 60);
      if (document.readyState === 'complete') land(); else addEventListener('load', land);
      addEventListener('hashchange', land);
      addEventListener('focusin', e => {
        const c = !calm && caps.find(c => c.el.contains(e.target));
        if (c && !c.el.classList.contains('on')) jump(spot(scenes[c.i], c.a <= 0 ? c.b / 2 : c.b >= 1 ? (c.a + 1) / 2 : (c.a + c.b) / 2));
      });
      addEventListener('scroll', kick, { passive: true });
      let w = innerWidth, t;
      /* Phone toolbars change height only; ignore that or the picture jumps. */
      addEventListener('resize', () => { if (innerWidth === w && matchMedia('(pointer: coarse)').matches) return; w = innerWidth; clearTimeout(t); t = setTimeout(layout, 80); });
      mq.addEventListener('change', layout);
      /* Late fonts, images and opened details move things, so measure again whenever the page changes height. */
      document.fonts?.addEventListener?.('loadingdone', layout); addEventListener('load', layout);
      let tall = document.body.offsetHeight;
      new ResizeObserver(() => { const n = document.body.offsetHeight; if (Math.abs(n - tall) > 1) { tall = n; layout(); } }).observe(document.body);
    },
  };
}
