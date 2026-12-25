/* kit.js: optional helpers for stage.js pages. Use only what the idea needs.
 * Every one works with keyboard, touch and calm mode.
 *
 * Kit.canvas(el, max)          2D canvas sized for the screen. Call fit() at the top of draw:
 *                              const c = Kit.canvas('#gl'); stage.draw(() => { const { ctx, w, h } = c.fit(); ... })
 * Kit.split(el, 'char'|'word') wraps letters or words in spans, readable by screen readers. Returns the spans.
 * Kit.reading(stage, el)       lights a paragraph word by word as it passes through the screen.
 * Kit.gauge(stage, el, opt)    makes el a draggable, keyboard-usable page gauge.
 *                              It drags by page position. Show the story's own value (hours, degrees) from
 *                              your state inside change(), or it will contradict the words.
 *                              opt: { axis: 'x'|'y', length: 900, flip: false, text: p => '14 hours', change: p => {} }
 * Kit.spring({ k, c, x })      a number with weight: s.goal = 1; stage.wake(s.step); read s.x
 *                              k 170 / c 14 bounces a little, c 26 does not bounce.
 * Kit.fill(selector)           buttons fill from where the pointer came in. Needs the .fill rules below.
 * Kit.tone(y)                  data-tone of the section or scene at screen height y, for fixed nav and gauge.
 * Kit.once(key)                true only the first time in this browser session. For loaders.
 * Kit.visit()                  { seconds, metres } spent and scrolled so far.
 * Kit.frames(urls)             image sequence: coarse frames first, then the rest. seq.at(p) is the nearest loaded image.
 * Kit.sound()                  WebAudio, silent until snd.toggle() runs inside a click.
 *                              snd.noise({ f, q, t, g }) for rubs and taps, snd.tone({ f, t, g }) for notes.
 *
 * .fill { position: relative; overflow: hidden; isolation: isolate }
 * .fill::before { content: ''; position: absolute; z-index: -1; left: var(--x, 50%); top: var(--y, 50%); width: 250%; aspect-ratio: 1;
 *   border-radius: 50%; background: var(--to, #fff); transform: translate(-50%, -50%) scale(0); transition: transform .6s var(--e) }
 * .fill:hover::before, .fill:focus-visible::before { transform: translate(-50%, -50%) scale(1) }
 */
const Kit = {
  $: s => typeof s === 'string' ? document.querySelector(s) : s,

  canvas(el, max = 2) {
    el = Kit.$(el);
    const ctx = el.getContext('2d');
    return { el, ctx, fit() {
      const r = Math.min(devicePixelRatio || 1, max), w = el.clientWidth, h = el.clientHeight;
      if (el.width !== Math.round(w * r) || el.height !== Math.round(h * r)) { el.width = Math.round(w * r); el.height = Math.round(h * r); }
      ctx.setTransform(r, 0, 0, r, 0, 0); ctx.clearRect(0, 0, w, h);
      return { ctx, w, h, r };
    } };
  },

  split(el, by = 'char') {
    el = Kit.$(el);
    const full = el.textContent.trim().replace(/\s+/g, ' '), out = [];
    const walk = node => {
      if (node.nodeType !== 3) { [...node.childNodes].forEach(walk); return; }
      const f = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(w => {
        if (!w.trim()) { if (w) f.append(' '); return; }
        const s = document.createElement('span'); s.style.display = 'inline-block'; s.style.whiteSpace = 'nowrap';
        if (by === 'word') { s.textContent = w; out.push(s); }
        else for (const ch of w) { const c = document.createElement('span'); c.style.display = 'inline-block'; c.textContent = ch; s.append(c); out.push(c); }
        f.append(s);
      });
      node.replaceWith(f);
    };
    walk(el);
    const inner = document.createElement('span'); inner.ariaHidden = 'true'; inner.setAttribute('aria-hidden', 'true');
    inner.append(...el.childNodes);
    const say = document.createElement('span'); say.textContent = full;
    say.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
    el.append(say, inner);
    return out;
  },

  reading(stage, el, { low = .22, from = .85, to = .35 } = {}) {
    el = Kit.$(el);
    const words = Kit.split(el, 'word');
    stage.draw(f => {
      const r = el.getBoundingClientRect(); if (r.bottom < -50 || r.top > f.vh + 50) return;
      const p = stage.clamp((f.vh * from - r.top) / (r.height + f.vh * (from - to)));
      words.forEach((w, i) => { w.style.opacity = f.calm ? 1 : low + (1 - low) * stage.clamp(p * (words.length + 5) - i); });
    });
    return words;
  },

  gauge(stage, el, { axis = 'x', length = 900, flip = false, text, change } = {}) {
    el = Kit.$(el);
    let now = 0, from;
    const pos = e => (axis === 'x' ? e.clientX : -e.clientY) * (flip ? 1 : axis === 'x' ? -1 : 1);
    el.setAttribute('role', 'slider'); el.tabIndex = 0; el.style.touchAction = axis === 'x' ? 'pan-y' : 'pan-x';
    if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', 'Position on the page');
    el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', 100); el.setAttribute('aria-orientation', axis === 'x' ? 'horizontal' : 'vertical');
    el.addEventListener('pointerdown', e => { from = { at: pos(e), p: now }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (from) stage.to(from.p + (pos(e) - from.at) / length); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => from = null);
    el.addEventListener('keydown', e => {
      const d = { ArrowRight: .02, ArrowUp: .02, PageUp: .1, ArrowLeft: -.02, ArrowDown: -.02, PageDown: -.1 }[e.key];
      const p = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : d ? now + d : null;
      if (p !== null) { e.preventDefault(); stage.to(p); }
    });
    stage.draw(f => {
      now = f.progress; el.style.setProperty('--p', now.toFixed(4));
      el.setAttribute('aria-valuenow', Math.round(now * 100)); if (text) el.setAttribute('aria-valuetext', text(now));
      change?.(now, f);
    });
  },

  spring({ k = 170, c = 14, x = 0 } = {}) {
    const s = { x, v: 0, goal: x, step(dt) {
      for (let i = 0; i < 2; i++) { s.v += (-(s.x - s.goal) * k - s.v * c) * dt / 2; s.x += s.v * dt / 2; }
      if (Math.abs(s.v) < .005 && Math.abs(s.x - s.goal) < .001) { s.x = s.goal; s.v = 0; return false; }
    } };
    return s;
  },

  fill(sel) {
    for (const b of document.querySelectorAll(sel)) for (const n of ['pointerenter', 'pointerleave']) b.addEventListener(n, e => {
      const r = b.getBoundingClientRect(); b.style.setProperty('--x', e.clientX - r.left + 'px'); b.style.setProperty('--y', e.clientY - r.top + 'px');
    });
  },

  tone(y) {
    let t = '';
    for (const s of document.querySelectorAll('main > [data-tone]')) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) t = s.dataset.tone; }
    return t;
  },

  once(key) { try { if (sessionStorage.getItem(key)) return false; sessionStorage.setItem(key, 1); } catch {} return true; },

  visit: (() => {
    let px = 0, last = typeof scrollY === 'number' ? scrollY : 0;
    addEventListener('scroll', () => { px += Math.abs(scrollY - last); last = scrollY; }, { passive: true });
    return () => ({ seconds: Math.round(performance.now() / 1000), metres: px / 96 * .0254 });
  })(),

  frames(urls, onload) {
    const img = [], order = [];
    for (const step of [8, 4, 2, 1]) urls.forEach((_, i) => { if (i % step === 0 && !order.includes(i)) order.push(i); });
    let n = 0;
    const next = () => { const i = order[n++]; if (i === undefined) return; const m = new Image(); m.decoding = 'async'; m.onload = () => { img[i] = m; onload?.(i); next(); }; m.onerror = next; m.src = urls[i]; };
    for (let i = 0; i < 4; i++) next();
    return { at(p) { const i = Math.round(Math.min(1, Math.max(0, p)) * (urls.length - 1)); for (let d = 0; d < urls.length; d++) { if (img[i - d]) return img[i - d]; if (img[i + d]) return img[i + d]; } return null; } };
  },

  sound() {
    let ac, out, buf;
    const s = { on: false,
      toggle() {
        s.on = !s.on;
        try {
          if (!ac) {
            ac = new AudioContext(); out = ac.createGain(); out.connect(ac.destination);
            buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          }
          ac.resume(); out.gain.setTargetAtTime(s.on ? .6 : 0, ac.currentTime, .03);
        } catch { s.on = false; }
        return s.on;
      },
      noise({ f = 2000, q = 1, t = .08, g = .3, type = 'bandpass' } = {}) {
        if (!s.on) return; const n = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(), at = ac.currentTime;
        n.buffer = buf; n.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q;
        v.gain.setValueAtTime(g, at); v.gain.exponentialRampToValueAtTime(.0001, at + t);
        n.connect(b).connect(v).connect(out); n.start(at, Math.random() * .5); n.stop(at + t);
      },
      tone({ f = 440, t = .25, g = .15 } = {}) {
        if (!s.on) return; const o = ac.createOscillator(), v = ac.createGain(), at = ac.currentTime;
        o.frequency.value = f; v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(g, at + .006); v.gain.exponentialRampToValueAtTime(.0001, at + t);
        o.connect(v).connect(out); o.start(at); o.stop(at + t);
      },
    };
    return s;
  },
};
