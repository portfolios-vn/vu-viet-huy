(function () {

/* Images open larger; the dialog exists only once it is needed. */
(function () {
  'use strict';
  var dlg;
  function openLarge(img) {
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.className = 'lightbox';
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'Close';
      dlg.appendChild(b); dlg.appendChild(document.createElement('img')); document.body.appendChild(dlg);
      dlg.addEventListener('click', function () { dlg.close(); });
    }
    var big = dlg.querySelector('img'); big.src = (img.getAttribute('srcset') || '').split(',').pop().trim().split(' ')[0] || img.src; big.alt = img.alt; dlg.showModal();
  }
  document.querySelectorAll('main figure img').forEach(function (im) {
    im.tabIndex = 0; im.setAttribute('role', 'button'); im.setAttribute('aria-label', im.alt + '. Open larger');
    im.addEventListener('click', function () { openLarge(im); });
    im.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLarge(im); } });
  });
  document.querySelectorAll('[data-copy-addr]').forEach(function (b) {
    b.addEventListener('click', function () { if (navigator.clipboard) navigator.clipboard.writeText(b.getAttribute('data-copy-addr')).then(function () { b.textContent = 'Copied'; }); });
  });
})();


;

/* Pull: one thick laid rope, simulated with verlet nodes, and letters tied to it.
   Each stage is a tug: scrolling hauls the word to the left and drags the next chapter in behind it. */
(function () {
  'use strict';
  var root = document.documentElement, css = getComputedStyle(root), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (q, e) { return [].slice.call((e || document).querySelectorAll(q)); }, clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var hex = function (n) { var h = css.getPropertyValue('--color-' + n).trim().slice(1); return [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };
  var mix = function (a, b, t) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }); }, str = function (c, a) { return 'rgba(' + c.join() + ',' + (a === undefined ? 1 : a) + ')'; };
  var C; function colours() { C = { mid: hex('line'), light: hex('accent'), deep: hex('deep'), text: hex('text'), lime: hex('primary'), blue: hex('background') }; C.dark = mix(C.mid, [0, 0, 0], 0.55); C.pale = mix(C.light, [255, 255, 255], 0.45); }
  colours();
  root.classList.add('js');
  // Pulling words are plain text in the page; here each letter gets its own box so it can lean
  $('.word').forEach(function (e) {
    var words = e.textContent.trim().normalize('NFC').split(/\s+/); e.setAttribute('aria-label', words.join(' ')); e.textContent = '';
    words.forEach(function (w, i) { if (i) e.appendChild(document.createTextNode(' ')); var b = document.createElement('span'); b.className = 'w'; Array.from(w).forEach(function (c) { var l = document.createElement('span'); l.className = 'l'; l.textContent = c; b.appendChild(l); }); e.appendChild(b); });
  });

  // One strand lobe, drawn once and stamped along the rope
  var D = 30, sprite, SR = 2;
  function makeSprite() {
    var L = D * 1.5, W = D * 0.74, c = document.createElement('canvas'), pad = 6; c.width = (L + pad * 2) * SR; c.height = (W + pad * 2) * SR; var g = c.getContext('2d'); g.scale(SR, SR); g.translate(pad + L / 2, pad + W / 2);
    var shape = function () { g.beginPath(); g.moveTo(-L / 2, 0); g.bezierCurveTo(-L * 0.36, -W * 0.62, L * 0.2, -W * 0.6, L / 2, 0); g.bezierCurveTo(L * 0.36, W * 0.62, -L * 0.2, W * 0.6, -L / 2, 0); };
    shape(); var gr = g.createLinearGradient(0, -W / 2, 0, W / 2); gr.addColorStop(0, str(C.dark)); gr.addColorStop(0.16, str(mix(C.mid, C.dark, 0.2))); gr.addColorStop(0.36, str(mix(C.mid, C.light, 0.55))); gr.addColorStop(0.5, str(C.pale)); gr.addColorStop(0.62, str(mix(C.mid, C.light, 0.6))); gr.addColorStop(0.8, str(C.mid)); gr.addColorStop(1, str(C.dark)); g.fillStyle = gr; g.fill();
    g.save(); shape(); g.clip(); var s = 5; var rnd = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (var i = 0; i < 46; i++) { var y = (rnd() - 0.5) * W, x = (rnd() - 0.5) * L; g.beginPath(); g.moveTo(x - L * 0.35, y + W * 0.06); g.quadraticCurveTo(x, y - W * 0.07, x + L * 0.35, y + W * 0.03); g.lineWidth = 0.5 + rnd() * 0.7; g.strokeStyle = rnd() > 0.5 ? str(C.dark, 0.34) : str(C.pale, 0.55); g.stroke(); }
    var e = g.createLinearGradient(-L / 2, 0, L / 2, 0); e.addColorStop(0, str(C.dark, 0.75)); e.addColorStop(0.26, str(C.dark, 0)); e.addColorStop(0.74, str(C.dark, 0)); e.addColorStop(1, str(C.dark, 0.75)); g.fillStyle = e; g.fillRect(-L / 2, -W, L, W * 2); g.restore();
    sprite = c; sprite.w = L + pad * 2; sprite.h = W + pad * 2;
  }
  // Smooth path through the nodes, resampled at one lobe per step
  function resample(p, step, carry) {
    var out = [], d = carry || 0, i, k;
    for (i = 0; i < p.length - 1; i++) {
      var a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)], px = b.x, py = b.y;
      for (k = 1; k <= 6; k++) { var t = k / 6, t2 = t * t, t3 = t2 * t, x = 0.5 * (2 * b.x + (c.x - a.x) * t + (2 * a.x - 5 * b.x + 4 * c.x - e.x) * t2 + (3 * b.x - a.x - 3 * c.x + e.x) * t3), y = 0.5 * (2 * b.y + (c.y - a.y) * t + (2 * a.y - 5 * b.y + 4 * c.y - e.y) * t2 + (3 * b.y - a.y - 3 * c.y + e.y) * t3);
        var l = Math.hypot(x - px, y - py), an = Math.atan2(y - py, x - px); while (d <= l && l > 0) { out.push([px + (x - px) * d / l, py + (y - py) * d / l, an]); d += step; } d -= l; px = x; py = y; }
    }
    return out;
  }
  function stamp(g, pts, k) { var w = sprite.w * k, h = sprite.h * k, s = g.canvas.k; for (var i = 0; i < pts.length; i++) { var a = pts[i][2] - 0.72, co = Math.cos(a) * s, si = Math.sin(a) * s; g.setTransform(co, si, -si, co, pts[i][0] * s, pts[i][1] * s); g.drawImage(sprite, -w / 2, -h / 2, w, h); } g.setTransform(s, 0, 0, s, 0, 0); }
  function drawRope(g, nodes, k, phase, shade) {
    var pts = resample(nodes, D * 0.4 * k, phase); if (!pts.length) return;
    if (shade) { g.beginPath(); nodes.forEach(function (n, i) { g[i ? 'lineTo' : 'moveTo'](n.x + 5 * k, n.y + 15 * k); }); g.lineWidth = D * 0.8 * k; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = str(C.deep, 0.26); g.stroke(); }
    stamp(g, pts, k); return pts;
  }
  function fray(g, x, y, a, k, t) { g.save(); g.translate(x, y); g.rotate(a); for (var i = -7; i <= 7; i++) { g.beginPath(); g.moveTo(-4, i * 1.4 * k); g.quadraticCurveTo(16 * k, i * 2.2 * k + Math.sin(t + i) * 2, (30 + (i * 37 % 11)) * k, i * (3.6 + (i * 13 % 5) * 0.3) * k); g.lineWidth = 2.1 * k; g.strokeStyle = str(i % 3 ? C.light : C.mid); g.stroke(); } g.rotate(-a); g.restore(); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = str(C.lime); g.fillRect(-22 * k, -D * 0.52 * k, 17 * k, D * 1.04 * k); g.fillStyle = str(C.deep, 0.3); g.fillRect(-22 * k, D * 0.18 * k, 17 * k, D * 0.34 * k); g.restore(); }

  function fitCanvas(c, w, h) { var k = Math.min(devicePixelRatio || 1, 1.5); c.width = Math.round(w * k); c.height = Math.round(h * k); c.k = k; c.w = w; c.h = h; }
  var GRIP = { V: 0.27, 'Ũ': 0.17, U: 0.17, I: 0.5, 'Ế': 0.22, E: 0.22, T: 0.5, H: 0.5, Y: 0.5, P: 0.2, S: 0.5, C: 0.18, O: 0.14, L: 0.2, N: 0.17, R: 0.2, D: 0.18, F: 0.2, '1': 0.62 };
  var W = 0, H = 0, live = false, vy = 0, lastY = scrollY;

  // Words sized to the window: --fit is the share of the width, --tall the share of the height
  // Where the baseline and the capitals sit in the current display face, so any font pair stands on the ground
  var CAP = 0.7;
  function face() { var g = document.createElement('canvas').getContext('2d'); g.font = '700 200px ' + css.getPropertyValue('--font-display'); var m = g.measureText('H'), b = 0.5 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 400, s = document.querySelector('main').style; if (!(b > 0.5 && b < 1.2)) b = 0.855; CAP = m.actualBoundingBoxAscent / 200 || 0.7; s.setProperty('--base', (b * 100).toFixed(2) + '%'); s.setProperty('--drop', (b - 1).toFixed(4) + 'em'); }
  function fit() {
    face();
    $('[data-fit]').forEach(function (e) {
      e.style.fontSize = '100px'; e.style.setProperty('--sy', 1); var narrow = W < 760, box = e.closest('.stage, .field, .wrapfit') || root, bw = Math.min(W, box.clientWidth || W), share = +e.getAttribute(narrow && e.hasAttribute('data-fit-s') ? 'data-fit-s' : 'data-fit'), w = e.offsetWidth, fs = 100 * bw * share / w, tall = +e.getAttribute('data-tall') || 0.4;
      var max = +e.getAttribute('data-max') || 9999; fs = Math.min(fs, max, e.hasAttribute('data-line') ? H * 0.27 / (CAP + 0.02) : 9999); e.style.fontSize = fs.toFixed(1) + 'px'; var sy = e.hasAttribute('data-line') || (narrow && e.tagName === 'H1') ? 1 : narrow ? clamp(H * tall * 0.62 / (fs * CAP), 1, 1.7) : clamp(H * tall / (fs * CAP), 1, 1.75); e.style.setProperty('--sy', sy.toFixed(3)); e.sy = sy; e.fs = fs;
    });
  }

  function Tug(el) {
    var self = this; this.el = el; this.stage = el.querySelector('.stage'); this.word = el.querySelector('.word'); this.back = el.querySelector('.back'); this.front = el.querySelector('.front'); this.field = document.querySelector(el.getAttribute('data-hauls') + ' .field'); this.haul = this.field.parentNode.parentNode;
    this.shift = 0; this.pull = 0.3; this.vp = 0; this.dust = []; this.seen = false;
    new IntersectionObserver(function (es) { self.seen = es[es.length - 1].isIntersecting; if (self.seen) wake(); }, { rootMargin: '10% 0px' }).observe(el);
  }
  Tug.prototype.measure = function () {
    var w = W, h = this.stage.offsetHeight, me = this; fitCanvas(this.back, w, h); fitCanvas(this.front, w, h); this.w = w; this.h = h; var word = this.word; this.k = clamp(word.fs / 262, 0.3, 1.25); this.letters = $('.l', word).filter(function (l) { return l.offsetParent && (W >= 760 || !l.closest('h1') || l.closest('.w:last-child')); });
    $('.l', word).forEach(function (l) { l.style.transform = ''; });
    var x0 = 0, e = word; while (e && e !== this.stage) { x0 += e.offsetLeft; e = e.offsetParent; }
    this.floor = this.stage.querySelector('.floor').offsetTop; this.cap = word.fs * CAP * word.sy;
    this.L = this.letters.map(function (l) { var x = 0, p = l; while (p && p !== me.stage) { x += p.offsetLeft; p = p.offsetParent; } return { el: l, x: x, w: l.offsetWidth, g: GRIP[l.textContent.trim().toUpperCase()] || 0.5, a: 0, va: 0, s: 1, vs: 0 }; });
    var tied = -1e4; this.L.forEach(function (l) { var x = l.x + l.w * l.g; l.tie = x - tied > D * 2.7 * me.k; if (l.tie) tied = x; });
    var last = this.L[this.L.length - 1]; this.right = last.x + last.w; this.left = this.L[0].x; this.gripY = this.floor - this.cap * 0.5;
    this.gap = Math.max(W * 0.13, this.w - this.right + W * 0.06); this.nodes = null; var eye = this.field.querySelector('.eye'); if (eye) eye.style.top = this.gripY - 17 + 'px'; this.start = W * (W >= 760 ? 0.045 : 0); this.line = Math.round(this.right + (this.w - this.right) * 0.42);
    var r = this.el.getBoundingClientRect(); this.top = r.top + scrollY; this.run = this.el.offsetHeight - h;
  };
  Tug.prototype.grip = function (i, sh) { var l = this.L[i], up = this.floor - this.gripY; return { x: l.x + l.w * l.g + sh - Math.tan(l.a) * up, y: this.gripY + (1 - l.s) * this.cap * 0.5 }; };
  Tug.prototype.build = function (sh, fx) {
    var n = [], p = [], me = this, first = this.grip(0, sh), tail = 13, len = (this.floor - first.y) * 1.0 + 120 * this.k;
    for (var i = 0; i < tail; i++) n.push({ x: first.x - 24 - (tail - i) * 9, y: Math.min(this.floor + 14, first.y + (tail - i) * len / tail), r: len / tail });
    this.L.forEach(function (l, j) { var g = me.grip(j, sh); p.push(n.length); n.push({ x: g.x, y: g.y, pin: j }); var nx = j + 1 < me.L.length ? me.grip(j + 1, sh) : { x: fx, y: me.gripY }, c = j + 1 < me.L.length ? 4 : 15; for (var q = 1; q < c; q++) n.push({ x: g.x + (nx.x - g.x) * q / c, y: g.y + (nx.y - g.y) * q / c }); if (j + 1 === me.L.length) { p.push(n.length); n.push({ x: nx.x, y: nx.y, pin: 'field' }); } });
    n.forEach(function (o) { o.px = o.x; o.py = o.y; }); this.nodes = n; this.pins = p; this.tail = tail;
  };
  Tug.prototype.step = function (t) {
    var p = live ? clamp((scrollY - this.top) / this.run, 0, 1) : 0, travel = this.right + this.gap + this.start, tug = p < 0.16 ? p / 0.16 * 0.1 : 0.1 + (p - 0.16) / 0.84 * 0.9; tug = tug * tug * 0.25 + tug * 0.75;
    var idle = reduce ? 0 : (Math.sin(t * 1.7) * 5 + Math.sin(t * 2.9 + 1) * 3) * (1 - p), goal = this.start - tug * travel + (p >= 1 ? 0 : idle), before = this.shift, sh = live ? before + (goal - before) * 0.22 : this.start; if (Math.abs(goal - sh) < 0.3) sh = goal;
    this.shift = sh; var v = sh - before, me = this, T = clamp(Math.abs(v) / 16 + (reduce || !live ? 0.45 : 0.3 + 0.12 * Math.sin(t * 1.3)), 0, 1.25); this.pull += (T - this.pull) * 0.2; T = this.pull;
    this.L.forEach(function (l, i) {
      var walk = Math.sin(sh / (46 * me.k) + i * 2.1) * clamp(Math.abs(v) / 9, 0, 1), a = 0.05 + 0.2 * T + walk * 0.05 + (reduce ? 0 : Math.sin(t * 2.1 + i * 1.3) * 0.008), s = 1 + 0.045 * T - Math.abs(walk) * 0.07;
      l.va = (l.va + (a - l.a) * 0.2) * 0.7; l.a += l.va; l.vs = (l.vs + (s - l.s) * 0.24) * 0.66; l.s += l.vs; if (reduce) { l.a = a; l.s = s; }
      l.el.style.transform = 'translate(' + sh.toFixed(1) + 'px,' + (6 * T * me.k).toFixed(1) + 'px) skewX(' + (l.a * 57.3).toFixed(2) + 'deg) scale(' + (1 + 0.015 * T).toFixed(3) + ',' + (me.word.sy * l.s).toFixed(3) + ')';
      if (live && Math.abs(v) > 5 && Math.random() < 0.34) me.dust.push({ x: l.x + l.w * (0.2 + Math.random() * 0.6) + sh, y: me.floor + 4, vx: 1 + Math.random() * 3.4, vy: -1 - Math.random() * 4.6, r: 2 + Math.random() * 5, o: 1 });
    });
    var fx = this.right + sh + this.gap; if (live) { this.field.style.transform = 'translate3d(' + Math.max(0, fx).toFixed(1) + 'px,0,0)'; } this.fx = fx;
    if (!this.nodes) this.build(sh, fx);
    var n = this.nodes, i, k, slack = 1.0 + 0.05 * (1 - clamp(T, 0, 1));
    for (i = 0; i < n.length; i++) { var o = n[i]; if (o.pin !== undefined) { var g = o.pin === 'field' ? { x: fx + 26 * this.k, y: this.gripY } : this.grip(o.pin, sh); o.x = o.px = g.x; o.y = o.py = g.y; } else { var ox = o.x, oy = o.y; o.x += (o.x - o.px) * 0.965; o.y += (o.y - o.py) * 0.965 + 0.75; o.px = ox; o.py = oy; } }
    for (i = this.tail; i < n.length - 1;) { var j = i + 1; while (n[j].pin === undefined) j++; var rest = Math.hypot(n[j].x - n[i].x, n[j].y - n[i].y) / (j - i) * (n[j].pin === 'field' ? slack - 0.012 : slack + 0.01); for (k = i; k < j; k++) n[k].r = rest; i = j; }
    for (k = 0; k < 22; k++) for (i = 0; i < n.length - 1; i++) { var a = n[i], b = n[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - a.r) / d, fa = a.pin !== undefined ? 0 : b.pin !== undefined ? 1 : 0.5; a.x += dx * f * fa; a.y += dy * f * fa; if (b.pin === undefined) { b.x -= dx * f * (1 - fa); b.y -= dy * f * (1 - fa); } if (i < this.tail && a.y > this.floor + 12) { a.y = this.floor + 12; a.px += (a.x - a.px) * 0.35; } }
  };
  Tug.prototype.draw = function (t) {
    var g = this.back.getContext('2d'), f = this.front.getContext('2d'), k = this.k, K = this.back.k, me = this; [g, f].forEach(function (c) { c.setTransform(K, 0, 0, K, 0, 0); c.clearRect(0, 0, me.w, me.h); });
    // the line on the ground
    if (W >= 760) { g.beginPath(); g.moveTo(this.line, this.floor); g.lineTo(this.line + 18 * k, this.floor); g.lineTo(this.line + 40 * k, this.h); g.lineTo(this.line + 8 * k, this.h); g.fillStyle = str(C.text); g.fill(); g.setLineDash([12, 12]); g.beginPath(); g.moveTo(this.line + 9 * k, this.floor); g.lineTo(this.line + 9 * k, this.gripY - this.cap * 0.62); g.lineWidth = 3; g.strokeStyle = str(C.text); g.stroke(); g.setLineDash([]); }
    // heel marks
    this.L.forEach(function (l) { g.beginPath(); g.ellipse(l.x + l.w * 0.52 + me.shift + 10, me.floor + 7, l.w * 0.56, 8 * k, 0, 0, 7); g.fillStyle = str(C.deep, 0.42); g.fill(); });
    var n = this.nodes; drawRope(g, n, k, 2, true);
    var a = Math.atan2(n[0].y - n[2].y, n[0].x - n[2].x); fray(g, n[0].x, n[0].y, a, k, t);
    // each letter is lashed on with three turns
    this.L.forEach(function (l, i) { if (!l.tie) return; var q = me.grip(i, me.shift), h = D * 1.02 * k, sl = l.a * 0.6; for (var c = -1; c <= 1; c++) { var x = q.x + c * D * 0.62 * k; f.beginPath(); f.moveTo(x + 6 * k + sl * h, q.y - h + 6); f.lineTo(x + 6 * k - sl * h, q.y + h + 8); f.lineWidth = D * 0.66 * k; f.lineCap = 'round'; f.strokeStyle = str(C.deep, 0.2); f.stroke(); } for (c = -1; c <= 1; c++) { x = q.x + c * D * 0.62 * k; stamp(f, resample([{ x: x - sl * h * -1, y: q.y - h }, { x: x, y: q.y }, { x: x - sl * h, y: q.y + h }], D * 0.3 * k, 0), k * 0.72); } });
    // ribbon at the middle of the free rope
    var s = n.length - 9, m = n[s], e = n[s + 1]; if (m) { var q = Math.atan2(e.y - m.y, e.x - m.x), dir = this.stage.classList.contains('t-blue') ? C.lime : C.blue; f.save(); f.translate(m.x, m.y); f.rotate(q); f.fillStyle = str(dir); f.fillRect(-11 * k, -D * 0.62 * k, 22 * k, D * 1.24 * k); f.restore(); for (var z = 0; z < 2; z++) { var sw = Math.sin(t * 2.3 + z) * 8 + clamp(-vy * 0.35, -46, 46) + (z ? 16 : -10); f.beginPath(); f.moveTo(m.x - 9 * k, m.y + D * 0.5 * k); f.quadraticCurveTo(m.x - 9 * k + sw * 0.2, m.y + 60 * k, m.x - 15 * k + sw, m.y + (112 - z * 14) * k); f.lineTo(m.x + 2 * k + sw, m.y + (98 - z * 14) * k); f.lineTo(m.x + 17 * k + sw, m.y + (114 - z * 14) * k); f.quadraticCurveTo(m.x + 11 * k + sw * 0.2, m.y + 60 * k, m.x + 9 * k, m.y + D * 0.5 * k); f.fillStyle = str(z ? dir : mix(dir, C.deep, 0.32)); f.fill(); } }
    this.dust = this.dust.filter(function (d) { d.x += d.vx; d.y += d.vy; d.vy += 0.32; d.o -= 0.03; if (d.o <= 0) return false; f.beginPath(); f.arc(d.x, d.y, d.r * k, 0, 7); f.fillStyle = str(C.mid, d.o); f.fill(); return true; });
  };

  // Pictures hang from a rope strung across the page
  function Line(el) { var self = this; this.el = el; this.c = document.createElement('canvas'); this.c.className = 'strung'; this.c.setAttribute('aria-hidden', 'true'); el.insertBefore(this.c, el.firstChild); this.e = 0; this.seen = false; new IntersectionObserver(function (es) { self.seen = es[es.length - 1].isIntersecting; if (self.seen) wake(); }, { rootMargin: '10% 0px' }).observe(el); }
  Line.prototype.measure = function () { var r = this.el.getBoundingClientRect(); this.h = 132; fitCanvas(this.c, W, this.h); this.c.style.left = -r.left + 'px'; this.items = $('.row > *', this.el).map(function (f) { var b = f.getBoundingClientRect(); return { x: b.left, w: b.width, top: b.top - r.top }; }).filter(function (f, i, a) { return f.top - a[0].top < 4; }); this.c.style.top = this.items[0].top - 112 + 'px'; this.done = false; };
  Line.prototype.draw = function (t) {
    this.e += (clamp(vy, -60, 60) - this.e) * 0.12; var e = this.e; if (this.done && Math.abs(e) < 0.15) return; this.done = true;
    var g = this.c.getContext('2d'), k = W < 760 ? 0.45 : 0.62, me = this, pins = []; g.setTransform(this.c.k, 0, 0, this.c.k, 0, 0); g.clearRect(0, 0, W, this.h);
    pins.push([-30, 12]); this.items.forEach(function (f) { pins.push([f.x + f.w * 0.12, 62]); pins.push([f.x + f.w * 0.88, 62]); }); pins.push([W + 30, 12]);
    var n = []; for (var i = 0; i < pins.length - 1; i++) { var a = pins[i], b = pins[i + 1], c = 7, sag = Math.min(26, (b[0] - a[0]) * 0.055); for (var q = 0; q < c; q++) { var u = q / c; n.push({ x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u + 4 * u * (1 - u) * (sag + e * 0.55 * (i % 2 ? 1 : 0.6)) + (q ? Math.sin(u * 9 + t * 5) * e * 0.05 : 0) }); } } n.push({ x: W + 30, y: 12 });
    drawRope(g, n, k, 0, true);
    pins.slice(1, -1).forEach(function (p) { stamp(g, resample([{ x: p[0], y: p[1] - 14 }, { x: p[0] + 1, y: p[1] + 14 }, { x: p[0], y: 116 }], D * 0.3 * k, 0), k * 0.62); stamp(g, resample([{ x: p[0] - 9, y: p[1] - 15 * k }, { x: p[0] - 7, y: p[1] + 20 * k }], D * 0.3 * k, 0), k * 0.8); stamp(g, resample([{ x: p[0] + 9, y: p[1] - 15 * k }, { x: p[0] + 7, y: p[1] + 20 * k }], D * 0.3 * k, 0), k * 0.8); });
  };

  // Four strands of different weight are laid into one rope: the paper's four sources
  function Lay(el) { var self = this; this.el = el; this.c = el.querySelector('canvas'); this.seen = false; this.p = -1; new IntersectionObserver(function (es) { self.seen = es[es.length - 1].isIntersecting; if (self.seen) wake(); }, { rootMargin: '10% 0px' }).observe(el); }
  Lay.prototype.measure = function () { var r = this.el.getBoundingClientRect(); this.top = r.top + scrollY; this.h = this.c.offsetHeight; fitCanvas(this.c, W, this.h); this.c.style.left = -(this.c.parentNode.getBoundingClientRect().left) + 'px'; var cr = this.c.getBoundingClientRect(); this.y = $('.src', this.el).map(function (e) { var b = e.getBoundingClientRect(); return { x: b.right + 14, y: b.top + b.height / 2 - cr.top }; }); this.p = -1; };
  Lay.prototype.draw = function (t) {
    var p = reduce ? 1 : clamp((scrollY + H * 0.86 - this.top) / (H * 0.72), 0, 1); if (Math.abs(p - this.p) < 0.0015 && this.p >= 0) return; this.p = p;
    var g = this.c.getContext('2d'), K = this.c.k, me = this, small = W < 760, w = [0.92, 0.72, 1.12, 0.56], ks = small ? 0.5 : 1; g.setTransform(K, 0, 0, K, 0, 0); g.clearRect(0, 0, W, this.h);
    var mid = (this.y[0].y + this.y[3].y) / 2, x0 = Math.max.apply(null, this.y.map(function (o) { return o.x; })), join = x0 + (W - x0) * (0.74 - p * 0.38), end = small ? W + 60 : W + 80;
    this.y.forEach(function (o, i) { var n = [], tw; for (var q = 0; q <= 26; q++) { var u = q / 26, x = o.x + (join + 60 - o.x) * u, e = u * u * (3 - 2 * u); tw = Math.sin(u * 9 + i * 1.57 + p * 6) * 34 * ks * Math.max(0, u - 0.55) * (1 - u) * 5; n.push({ x: x, y: o.y + (mid - o.y) * e + tw + Math.sin(u * 3.1) * 16 * (1 - p) * (i % 2 ? 1 : -1) }); } drawRope(g, n, w[i] * ks, p * 40, true); });
    var f = []; for (var q = 0; q <= 14; q++) f.push({ x: join + (end - join) * q / 14, y: mid + Math.sin(q * 0.5 + p * 4) * 7 * (1 - p) }); drawRope(g, f, 2.5 * ks, p * 60, true);
    for (q = -1; q <= 1; q++) stamp(g, resample([{ x: join + 26 * ks + q * 20 * ks, y: mid - 46 * ks }, { x: join + 32 * ks + q * 20 * ks, y: mid }, { x: join + 26 * ks + q * 20 * ks, y: mid + 46 * ks }], D * 0.3 * ks, 0), ks * 0.8);
  };

  var tugs, lines, raf = 0;
  function measure() {
    W = root.clientWidth; H = innerHeight; live = !reduce && W >= 760 && H >= 560; root.classList.toggle('live', live); $('.field').forEach(function (f) { f.style.transform = ''; });
    fit(); D = 30; if (!sprite) makeSprite(); tugs.forEach(function (o) { o.measure(); }); lines.forEach(function (o) { o.measure(); }); wake(); if (reduce) tick(0);
  }
  function tick(ts) {
    raf = 0; var t = reduce ? 1.2 : ts / 1000, any = false; vy = vy * 0.7 + (scrollY - lastY) * 0.3; lastY = scrollY;
    tugs.forEach(function (o) { if (reduce) { for (var i = 0; i < 90; i++) o.step(t); o.draw(t); return; } if (!o.seen) { if (live) o.field.style.transform = 'translate3d(' + (scrollY > o.top + o.run / 2 ? 0 : W + 40) + 'px,0,0)'; return; } any = true; o.step(t); o.draw(t); });
    lines.forEach(function (o) { if (reduce || o.seen) { any = true; o.draw(t); } });
    if (any && !reduce && !document.hidden) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }
  tugs = $('.tug').map(function (e) { return new Tug(e); }); lines = $('[data-hang]').map(function (e) { return new Line(e); }).concat($('.lay').map(function (e) { return new Lay(e); }));
  measure(); var to, seenStyle = root.getAttribute('style');
  // The look studio swaps colours and fonts on the page: redraw the rope in the new ones
  new MutationObserver(function () { var s = root.getAttribute('style'); if (s === seenStyle) return; seenStyle = s; colours(); makeSprite(); measure(); if (document.fonts) document.fonts.ready.then(measure); }).observe(root, { attributes: true, attributeFilter: ['style'] });
  var again = function () { clearTimeout(to); to = setTimeout(measure, 90); };
  addEventListener('resize', again); addEventListener('load', measure); if (document.fonts) document.fonts.ready.then(measure); addEventListener('scroll', wake, { passive: true }); document.addEventListener('visibilitychange', wake);
})();


;

/* Clips play while they are on screen; reduced motion keeps the poster and shows controls. */
(function () {
  var vs = [].slice.call(document.querySelectorAll('main video'));
  if (!vs.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { vs.forEach(function (v) { v.controls = true; }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting && !v.dataset.held) { var p = v.play(); if (p) p.catch(function () {}); } else v.pause();
    });
  }, { threshold: 0.25 });
  vs.forEach(function (v) {
    v.muted = true; v.tabIndex = 0; io.observe(v);
    function toggle() { if (v.paused) { delete v.dataset.held; v.play(); } else { v.dataset.held = '1'; v.pause(); } }
    v.addEventListener('click', toggle);
    v.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
})();


})();
