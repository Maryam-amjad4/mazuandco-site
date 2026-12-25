{
const $ = Kit.$, stage = Stage(), small = () => innerWidth < 900, C = stage.clamp, TAU = Math.PI * 2;
const RED = '#ff5a4f', BLUE = '#58bdf0', DEEP = '#2f7fe6', VIOLET = '#b58cff', GREEN = '#6fcf5b', LIME = '#c8e85a', YELLOW = '#ffd23f', ORANGE = '#ff9a3c', PINK = '#ff8fb8';
const c = Kit.canvas('#gl', 1.5);
const rnd = s => { let a = s; return () => { a = (a * 16807 + 11) % 2147483647; return (a & 65535) / 65535; }; };

/* ---- wax: everything coloured goes on this layer, gets paper grain cut out of it, then multiplies onto the ink ---- */
const wax = document.createElement('canvas'), W = wax.getContext('2d');
const grain = document.createElement('canvas'); grain.width = grain.height = 220;
{ const g = grain.getContext('2d'), d = g.createImageData(220, 220), r = rnd(7); let n = 0;
  for (let i = 0; i < d.data.length; i += 4) { n = n * .45 + r() * .55; d.data[i + 3] = n > .62 ? 150 * r() + 40 : n > .5 ? 40 * r() : 0; } g.putImageData(d, 0, 0); }
/* Only the box that holds the marks is cleared, grained and multiplied. Finished layers are kept as pictures. */
const kept = {}; let size = '';
const layer = (ctx, r, [bx, by, bw, bh], paint, key) => {
  const cw = ctx.canvas.width, ch = ctx.canvas.height, X = Math.max(0, Math.floor(bx * r)), Y = Math.max(0, Math.floor(by * r)), X2 = Math.min(cw, Math.ceil((bx + bw) * r)), Y2 = Math.min(ch, Math.ceil((by + bh) * r)), dw = X2 - X, dh = Y2 - Y;
  if (dw <= 0 || dh <= 0) return;
  if (wax.width !== cw || wax.height !== ch) { wax.width = cw; wax.height = ch; }
  W.setTransform(1, 0, 0, 1, 0, 0); W.globalCompositeOperation = 'source-over'; W.save(); W.beginPath(); W.rect(X, Y, dw, dh); W.clip(); W.clearRect(X, Y, dw, dh); W.setTransform(r, 0, 0, r, 0, 0);
  W.lineCap = W.lineJoin = 'round'; paint(W);
  W.setTransform(1, 0, 0, 1, 0, 0); W.globalCompositeOperation = 'destination-out'; W.fillStyle = grit || (grit = W.createPattern(grain, 'repeat')); W.fillRect(X, Y, dw, dh); W.restore();
  if (key) { const k = kept[key] = document.createElement('canvas'); k.width = dw; k.height = dh; k.getContext('2d').drawImage(wax, X, Y, dw, dh, 0, 0, dw, dh); k.x = X; k.y = Y; }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(wax, X, Y, dw, dh, X, Y, dw, dh); ctx.restore();
};
let grit;
const reuse = (ctx, r, key, dy = 0, alpha = 1) => { const k = kept[key]; if (!k) return false; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(k, k.x, k.y + Math.round(dy * r)); ctx.restore(); return true; };

/* zigzag through a shape: rows are found by testing points, so the scribble hugs the outline and slips over it a little */
const probe = document.createElement('canvas').getContext('2d');
const rows = (path, [x, y, w, h], gap, ang, seed) => {
  const r = rnd(seed), cs = Math.cos(ang), sn = Math.sin(ang), cx = x + w / 2, cy = y + h / 2, R = Math.hypot(w, h) / 2, pts = [];
  for (let v = -R, k = 0; v < R; v += gap, k++) {
    let a = null, b = null;
    for (let u = -R; u < R; u += 5) if (!path || probe.isPointInPath(path, cx + u * cs - v * sn, cy + u * sn + v * cs)) { if (a === null) a = u; b = u; }
    if (a === null) continue; a -= r() * gap * .7; b += r() * gap * .7;
    const at = u => [cx + u * cs - (v + r() * gap * .5) * sn, cy + u * sn + (v + r() * gap * .5) * cs]; pts.push(...(k % 2 ? [at(b), at(a)] : [at(a), at(b)]));
  }
  let len = 0; const L = [0]; for (let i = 1; i < pts.length; i++) L.push(len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, L, len };
};
const rub = (g, z, t, color, lw) => {   /* draw the first t of a scribble; returns the crayon tip */
  if (t <= 0 || !z.pts.length) return null; const end = z.len * Math.min(1, t); let tip = z.pts[0];
  g.strokeStyle = color; g.lineWidth = lw; g.beginPath(); g.moveTo(...tip);
  for (let i = 1; i < z.pts.length; i++) { const p = z.pts[i - 1], q = z.pts[i]; if (z.L[i] <= end) { g.lineTo(...q); tip = q; } else { const k = (end - z.L[i - 1]) / (z.L[i] - z.L[i - 1]); tip = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; g.lineTo(...tip); break; } }
  g.stroke(); return t < 1 ? tip : null;
};
const crayon = (g, x, y, color, len, a = .62, k = 1) => {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#000'; g.fillStyle = color;
  g.beginPath(); g.moveTo(-9, 0); g.quadraticCurveTo(0, 7, 9, 0); g.lineTo(27, -62); g.lineTo(-27, -62); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.rect(-34, -62 - len, 68, len); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.rect(-34, -40 - len, 68, len - 44); g.fill(); g.stroke();
  g.lineWidth = 5; g.beginPath(); for (const y of [-96, -26 - len]) { g.moveTo(-34, y - 6); g.lineTo(34, y - 6); } g.stroke();
  if (len > 210) { g.save(); g.rotate(-Math.PI / 2); g.fillStyle = '#000'; g.font = '900 32px Grandstander'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MAZU & CO.', 62 + len / 2, 4); g.restore(); }
  g.restore();
};

/* ---- creatures, in their own 400-unit boxes ---- */
const P = d => new Path2D(d);
const octo = { head: P('M118 210C60 150 78 28 200 24C322 28 340 150 282 210C262 236 138 236 118 210Z'),
  arms: ['M138 206C90 236 78 300 30 296C2 292 6 262 28 262', 'M160 222C130 270 132 330 86 356C62 368 46 350 58 336', 'M184 228C176 286 190 340 158 384C146 400 124 392 130 376', 'M262 206C310 236 322 300 370 296C398 292 394 262 372 262', 'M240 222C270 270 268 330 314 356C338 368 354 350 342 336', 'M216 228C224 286 210 340 242 384C254 400 276 392 270 376'] };
const heart = P('M0 14C-30 -8 -22 -30 -8 -28C-2 -27 0 -20 0 -16C0 -20 2 -27 8 -28C22 -30 30 -8 0 14Z');
const Z = { head: rows(octo.head, [60, 20, 280, 220], 15, -.5, 3) };
const ink = (g, p, lw = 9, fill = '#fff') => { if (fill) { g.fillStyle = fill; g.fill(p); } g.strokeStyle = '#000'; g.lineWidth = lw; g.lineJoin = g.lineCap = 'round'; g.stroke(p); };
const eye = (g, x, y, r = 11) => { g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * .3, y - r * .35, r * .36, 0, TAU); g.fill(); };

/* ---- score ---- */
const s = stage.state({ title: 0, sea: 0, sky: 0, ox: () => small() ? .5 : .83, os: () => small() ? .92 : .66, body: 0, arms: 0, hearts: 0, blood: 0 });
stage.keys(s, 'blank', { .03: {}, .6: { title: 1 } });
stage.keys(s, 'blank', { .78: {}, 1: { sea: .7 } }); stage.keys(s, 'octopus', { 0: {}, .07: { sea: 1 } });
stage.keys(s, 'octopus', { 0: {}, .12: { ox: () => small() ? .5 : .7, os: 1 } }, 'swing'); stage.keys(s, 'octopus', { .08: {}, .3: { body: 1 } }); stage.keys(s, 'octopus', { .28: {}, .42: { hearts: 1 } }, 'out'); stage.keys(s, 'octopus', { .54: {}, .8: { arms: 1 } });
/* ---- shared pieces ---- */
const title = [...document.querySelectorAll('.line span')], tz = [];
let seaZ;
Kit.gauge(stage, '#gauge', { axis: 'y', length: 300, text: p => `${Math.round((1 - p) * 100)} percent of the crayon left`, change(p, f) {
  $('#cr').setAttribute('transform', `translate(0 ${p * 160})`); $('#tip').setAttribute('fill', f.id === 'octopus' ? VIOLET : ORANGE);
  $('#gauge').classList.toggle('off', $('#books').getBoundingClientRect().top < f.vh * .85);
} });
stage.draw(f => {
  if (f.covered) return;
  const { ctx: g, w, h, r } = c.fit(), vh = f.vh;
  if (size !== w + 'x' + h) { size = w + 'x' + h; tz.length = 0; for (const k in kept) delete kept[k]; const big = small() ? 90 : 150; seaZ = rows(null, [0, 0, w, h], big * .72, -.42, 4); }
  const top = id => $('#' + id).getBoundingClientRect(); let tip = null, tc = ORANGE; const big = small() ? 90 : 150, left = 1 - f.progress;
  const boxed = (id, fn) => { if (!f.calm) return fn(); const q = top(id); g.save(); g.beginPath(); g.rect(0, q.top, w, q.height); g.clip(); fn(); g.restore(); };
  const at = (id, lead = 0) => { const q = top(id); return q.top < vh * (1 - lead) && q.bottom > 0; };
  /* 1 title */
  if (at('blank')) boxed('blank', () => {
    const cols = [ORANGE, PINK, BLUE], n = title.length, fade = f.calm ? 1 : 1 - C((stage.t('blank') - .74) / .06), all = title.map(e => e.getBoundingClientRect()), H = all[0].height;
    const box = [all[0].left - H * .3, all[0].top - H * .2, Math.max(...all.map(q => q.width)) + H * .6, all[n - 1].bottom - all[0].top + H * .4], done = s.title >= 1 && !f.calm;
    if (fade > 0 && !(done && reuse(g, r, 'title', 0, fade))) layer(g, r, box, W => title.forEach((el, i) => {
      const q = all[i];
      if (!tz[i]) { const p = new Path2D(); p.rect(H * .02, H * .12, q.width - H * .04, H * .68); tz[i] = rows(p, [0, 0, q.width, H], H * .13, -1.12, 20 + i); }
      W.save(); W.translate(q.left, q.top); const e = rub(W, tz[i], C(s.title * n - i), cols[i], H * .16); W.restore();
      if (e || (f.y < 4 && !i)) { const o = e || tz[0].pts[0]; tip = [o[0] + q.left, o[1] + q.top]; tc = cols[i]; }
    }), done ? 'title' : '');
  });
  /* 2 sea and octopus */
  if (at('octopus') || (!f.calm && at('blank')) || (f.calm && at('blank'))) {
    const calmBlank = f.calm && !at('octopus', .5); boxed(calmBlank ? 'blank' : 'octopus', () => { const q = top(calmBlank ? 'blank' : 'octopus'), dy = f.calm ? Math.max(0, q.top) : 0, out = f.calm ? Math.min(0, q.bottom - vh) : 0;
    if (s.sea > 0 && !(s.sea >= 1 && reuse(g, r, 'sea', out))) layer(g, r, [0, 0, w, h], W => { const e = rub(W, seaZ, s.sea, BLUE, big); if (e) { tip = e; tc = BLUE; } }, s.sea >= 1 && !out ? 'sea' : '');
    if (dy < vh) {
      const room = stage.room(stage.t('blank') < 1 ? 'blank' : 'octopus'), k = (small() ? Math.min(w * .84, room.height) / 400 : Math.min(w * .42, h * .84) / 400) * s.os, x = w * s.ox - 200 * k, y = (small() ? room.mid - 200 * k : h * .52 - 200 * k) + dy + out;
      const sway = Math.sin(f.y / 260) * .03;
      const place = g => { g.translate(x + 200 * k, y + 200 * k); g.rotate(sway); g.scale(k, k); g.translate(-200, -200); };
      g.save(); place(g); g.lineCap = g.lineJoin = 'round';
      for (const [lw, col] of [[50, '#000'], [32, '#fff']]) { g.lineWidth = lw; g.strokeStyle = col; for (const a of octo.arms) g.stroke(P(a)); }
      ink(g, octo.head); g.lineWidth = 32; g.strokeStyle = '#fff'; for (const a of octo.arms) { g.save(); g.beginPath(); g.rect(110, 200, 180, 40); g.clip(); g.stroke(P(a)); g.restore(); }
      g.restore();
      if (s.body > 0) layer(g, r, [x - 20 * k, y - 20 * k, 440 * k, 440 * k], W => { W.save(); place(W); const a = W.getTransform(); const e = rub(W, Z.head, s.body, VIOLET, 19); if (e && s.sea >= 1) { tip = [(a.a * e[0] + a.c * e[1] + a.e) / r, (a.b * e[0] + a.d * e[1] + a.f) / r]; tc = VIOLET; }
        W.lineWidth = 30; for (const p of octo.arms) { W.strokeStyle = VIOLET; if (s.body > .5) { W.setLineDash([(s.body - .5) * 2 * 330, 999]); W.stroke(P(p)); } if (s.arms > 0) { W.globalCompositeOperation = 'source-atop'; W.strokeStyle = DEEP; W.setLineDash([s.arms * 330, 999]); W.stroke(P(p)); W.globalCompositeOperation = 'source-over'; } }
        if (s.arms > 0) { W.globalCompositeOperation = 'source-atop'; W.fillStyle = DEEP; const l = 240 - s.arms * 230; W.fillRect(60, l, 280, 260); } W.restore(); });
      g.save(); place(g); eye(g, 160, 168, 13); eye(g, 240, 168, 13); g.lineWidth = 8; g.strokeStyle = '#000'; g.beginPath(); g.arc(200, 180, 16, .3, Math.PI - .3); g.stroke();
      [[200, 78, 1.25], [138, 116, .95], [262, 116, .95]].forEach(([hx, hy, z], i) => { const v = stage.ease.back(C(s.hearts * 3 - i)); if (v <= 0) return; const b = f.calm ? 1 : 1 + .12 * Math.max(0, Math.sin(f.y / 45 + i)); g.save(); g.translate(hx, hy); g.scale(v * z * b, v * z * b); ink(g, heart, 6, RED); g.restore(); });
      g.restore();
    }
    });
  }
  if (tip && !f.calm) crayon(g, tip[0], tip[1], tc, 90 + 260 * left, .62, small() ? .55 : .95);
});
document.fonts?.addEventListener?.('loadingdone', () => { size = ''; stage.redraw(); });
stage.start();
}
