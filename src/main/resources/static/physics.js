// The physics engine: light and motion for the rarest effects, in place of drawn pictures.
//
// particles.js moves each spark along a path fixed when it is born (start, drift, easing). That
// is cheap, but a spark can't react to anything. Here every particle has a position and a
// velocity, and forces act on it each frame: gravity, drag, wind, a swirling flow, attractors
// and vortices that pull it in or spin it round, shockwaves that blow it outwards, and springs
// that pull it towards a target point. Springs are how figures appear: thousands of particles
// are each given one point of a shape (a hippocamp, Pegasus, a word) and fly there, so the
// figure forms out of light, holds, and can be let go to scatter or be blown away.
//
// A World is one full-window canvas in #fx-back or #fx-front. It draws with additive light, so
// where particles crowd together they glow brighter, and it can leave motion trails. The canvas
// has the class fx, so clearFx() removes it, and the world stops when fxGen changes.
//
// Timing: like the rest of the effects, times given in milliseconds are script time (slowed by
// FX_SLOW). Speeds are pixels per second of the normal speed (FX_SLOW 2). When the preview plays
// faster (?effects&speed=4, which makes FX_SLOW smaller), the physics clock runs faster to match,
// so the whole effect is fast-forwarded rather than cut short.
//
// This file loads after particles.js and before effects.js; it reads FX_SLOW and fxGen from
// effects.js only while an effect is playing.
const Physics = (() => {
  const TAU = Math.PI * 2;
  const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
  const NORMAL_SLOW = 2;   // FX_NORMAL_SLOW in effects.js (which loads later): the physics clock counts seconds at that speed
  const sec = scriptMs => scriptMs * NORMAL_SLOW / 1000;   // script ms -> physics seconds

  // ---------- Colours and the glow sprite ----------
  const probe = document.createElement('canvas').getContext('2d');
  const rgbCache = new Map();
  /** Any CSS colour as [r, g, b]. */
  function rgb(c) {
    if (Array.isArray(c)) return c;
    if (rgbCache.has(c)) return rgbCache.get(c);
    probe.fillStyle = '#000';
    probe.fillStyle = c;
    const v = probe.fillStyle;
    let out = [255, 255, 255];
    if (v[0] === '#') out = [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
    else { const m = v.match(/[\d.]+/g); if (m) out = [+m[0], +m[1], +m[2]]; }
    rgbCache.set(c, out);
    return out;
  }
  // A soft round light with a hot white middle, drawn once per colour and stamped at any size.
  const sprites = new Map();
  function sprite(col, soft = false) {
    const key = col.join(',') + (soft ? 's' : '');
    let s = sprites.get(key);
    if (s) return s;
    s = document.createElement('canvas');
    s.width = s.height = 64;
    const g = s.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    const [r, gr, b] = col, w = k => Math.round(255 - (255 - k) * 0.35);
    if (soft) {   // smoke and mist: a soft puff with no bright middle
      grad.addColorStop(0, 'rgba(' + r + ',' + gr + ',' + b + ',0.55)');
      grad.addColorStop(0.5, 'rgba(' + r + ',' + gr + ',' + b + ',0.25)');
    } else {
      grad.addColorStop(0, 'rgba(' + w(r) + ',' + w(gr) + ',' + w(b) + ',1)');
      grad.addColorStop(0.12, 'rgba(' + r + ',' + gr + ',' + b + ',0.9)');
      grad.addColorStop(0.35, 'rgba(' + r + ',' + gr + ',' + b + ',0.3)');
    }
    grad.addColorStop(1, 'rgba(' + r + ',' + gr + ',' + b + ',0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    sprites.set(key, s);
    return s;
  }

  // ---------- Smooth noise, for the swirling flow ----------
  // A few sine waves at odd angles added together: smooth, never repeating in a way you'd see,
  // and cheap. flowAngle gives the direction the air moves at x, y and time t.
  function flowAngle(x, y, t) {
    return Math.sin(x * 1.0 + t * 0.7) * 1.3 + Math.sin(y * 1.3 - t * 0.5) * 1.1
         + Math.sin((x + y) * 0.7 + t * 0.3) * 0.9 + Math.sin((x - y) * 1.7 - t * 0.9) * 0.5;
  }

  // ---------- Shapes: points to form figures from ----------
  /**
   * A figure's outline and body as points, from an SVG drawing (art.js), drawn off screen and
   * never shown. Returns { ready, pts } straight away; pts fills in once the drawing has been
   * read (a few milliseconds). Each point is [x, y] from the figure's middle, for a figure
   * 1 unit wide, so the caller scales it to any size. Edge points come first in the list's
   * mix, so even a few hundred particles show a crisp outline.
   */
  const svgCache = new Map();
  function fromSvg(svgText, n = 900, key = null, res = 220) {   // res: how many pixels wide it is sampled at (more for fine detail)
    if (key && svgCache.has(key + '|' + n)) return svgCache.get(key + '|' + n);
    const shape = { ready: false, pts: [], aspect: 1 };
    if (key) svgCache.set(key + '|' + n, shape);
    const vb = /viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)/.exec(svgText);
    const vw = vb ? +vb[3] : 100, vh = vb ? +vb[4] : 100, RES = res;
    const w = RES, h = Math.round(RES * vh / vw);
    const text = svgText.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"');
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, w, h);
      shape.pts = sampleAlpha(g.getImageData(0, 0, w, h).data, w, h, n, w);
      shape.aspect = h / w;
      shape.ready = true;
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
    return shape;
  }
  /** A word or line as points, in the given CSS font (ready at once). */
  function fromText(text, font = '700 120px Georgia, serif', n = 900) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    g.font = font;
    const w = Math.ceil(g.measureText(text).width) + 20, h = Math.ceil(parseFloat(/(\d+)px/.exec(font)[1]) * 1.3);
    c.width = w; c.height = h;
    g.font = font; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText(text, 10, h / 2);
    return { ready: true, pts: sampleAlpha(g.getImageData(0, 0, w, h).data, w, h, n, w), aspect: h / w };
  }
  /** Points on a solid shape's pixels: about 45% along its edge, the rest inside. Edge points carry a third value, 1. */
  function sampleAlpha(data, w, h, n, scale) {
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 110;
    const edge = [], inside = [];
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (!solid(x, y)) continue;
        const onEdge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
        (onEdge ? edge : inside).push([x, y]);
      }
    }
    const take = (list, k) => {
      const out = [];
      for (let i = 0; i < k && list.length; i++) out.push(list[Math.floor(Math.random() * list.length)]);
      return out;
    };
    const nEdge = Math.round(n * 0.45), pts = take(edge, nEdge).concat(take(inside, n - nEdge));
    return pts.map(([x, y], i) => [(x + rnd(-0.5, 0.5) - w / 2) / scale, (y + rnd(-0.5, 0.5) - h / 2) / scale, i < nEdge ? 1 : 0]);
  }

  // ---------- The world ----------
  const live = new Set();   // the worlds running now (handy when debugging in the console)
  class World {
    /**
     * layer: #fx-back or #fx-front. Options: trail (0 clears each frame; 0.85 leaves long
     * streaks), z (CSS z-index, to lie above the paper grain), max particles.
     */
    constructor(layer, o = {}) {
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'fx fx-canvas fx-phys';
      Object.assign(this.canvas.style, { left: '0', top: '0' });
      if (o.z !== undefined) this.canvas.style.zIndex = o.z;
      layer.appendChild(this.canvas);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.w = layer.clientWidth || innerWidth;
      this.h = layer.clientHeight || innerHeight;
      this.canvas.width = Math.ceil(this.w * dpr);
      this.canvas.height = Math.ceil(this.h * dpr);
      this.canvas.style.width = this.w + 'px';
      this.canvas.style.height = this.h + 'px';
      this.ctx = this.canvas.getContext('2d');
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.trail = o.trail ?? 0;
      this.max = o.max ?? 6000;
      this.p = [];        // particles
      this.forces = [];   // { fn(p, dt, t), until }
      this.marks = [];    // drawn things that aren't particles: bolts, rings, ropes; { step(dt), draw(ctx), done }
      this.t = 0;
      this.gen = fxGen;
      this.last = performance.now();
      this.stopped = false;
      live.add(this);
      requestAnimationFrame(now => this.frame(now));
    }

    /**
     * Adds one particle. o: x, y, vx, vy, s (size, px), c (colour), a (brightness 0-1),
     * life (script ms), drag (share of speed lost per second), g (gravity, px/s²),
     * twinkle (0-1), fade (share of life spent fading in and out), free (no forces),
     * kind: 'light' (added light, the default), 'over' (painted on top, so it still shows on a
     * bright sky), 'dot' (a crisp solid dot, s px in radius, painted on top: for fine detail),
     * 'smoke' or 'mist' (soft puffs).
     */
    add(o) {
      if (this.p.length >= this.max) return null;
      const p = {
        x: o.x, y: o.y, vx: o.vx ?? 0, vy: o.vy ?? 0, s: o.s ?? 4, col: rgb(o.c ?? '#fff'), a: o.a ?? 1,
        age: -(o.delay ? sec(o.delay) : 0), life: sec(o.life ?? 2000), drag: o.drag ?? 0.6, g: o.g ?? 0,
        twinkle: o.twinkle ?? 0, ph: rnd(0, TAU), fadeIn: o.fadeIn ?? 0.12, fadeOut: o.fadeOut ?? 0.35,
        free: !!o.free, bounce: !!o.bounce, tx: null, ty: null, k: 0, damp: 0, onDie: o.onDie ?? null, kind: o.kind ?? 'light',
      };
      for (const key in o) if (!(key in p) && key !== 'c' && key !== 'delay') p[key] = o[key];   // any extra fields an effect wants to keep on it
      this.p.push(p);
      return p;
    }
    /** n particles: make(i) returns add() options. */
    emit(n, make) { const out = []; for (let i = 0; i < n; i++) { const p = this.add(make(i)); if (p) out.push(p); } return out; }

    /** A force on every particle: fn(p, dt, t). For life script ms (or for ever). Returns it. */
    force(fn, life = Infinity) { const f = { fn, until: this.t + sec(life) }; this.forces.push(f); return f; }
    /** A floor at height y: particles made with bounce: true hit it and bounce, losing speed (bounce 0-1). */
    floor(y, bounce = 0.35, life) {
      return this.force(p => { if (p.bounce && p.y > y && p.vy > 0) { p.y = y; p.vy *= -bounce; p.vx *= 0.75; } }, life);
    }
    gravity(gy, life) { return this.force((p, dt) => { p.vy += gy * dt; }, life); }
    wind(gx, gy = 0, life) { return this.force((p, dt) => { p.vx += gx * dt; p.vy += gy * dt; }, life); }
    /** The air swirls: particles are pushed along a smooth, slowly changing flow. */
    flow(strength = 60, scale = 0.004, speed = 1, life) {
      return this.force((p, dt, t) => {
        const a = flowAngle(p.x * scale, p.y * scale, t * speed);
        p.vx += Math.cos(a) * strength * dt; p.vy += Math.sin(a) * strength * dt;
      }, life);
    }
    /**
     * A point that pulls (strength > 0) or pushes, and spins particles round it (swirl, in the
     * same units). o.eat: particles closer than this are swallowed (their onDie runs).
     * The point can move: pass an object with x, y and change them.
     */
    attractor(at, o = {}) {
      const strength = o.strength ?? 400, swirl = o.swirl ?? 0, soft = o.soft ?? 40, eat = o.eat ?? 0, reach = o.reach ?? Infinity;
      return this.force((p, dt) => {
        const dx = at.x - p.x, dy = at.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d > reach) return;
        if (d < eat) { p.age = p.life; return; }
        const f = strength * 200 / (d + soft);
        p.vx += (dx / d * f - dy / d * swirl * 200 / (d + soft)) * dt;
        p.vy += (dy / d * f + dx / d * swirl * 200 / (d + soft)) * dt;
      }, o.life);
    }
    /** A blast ring from x, y: its front runs outwards at speed px/s and shoves what it passes. */
    shock(x, y, o = {}) {
      const speed = o.speed ?? 900, power = o.power ?? 700, width = o.width ?? 60, reach = o.reach ?? Math.hypot(this.w, this.h);
      let r = 0;
      const f = this.force((p, dt) => {
        const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
        if (Math.abs(d - r) < width) { p.vx += dx / d * power * dt * 8; p.vy += dy / d * power * dt * 8; }
      }, reach / speed * 1000 / NORMAL_SLOW);
      if (o.ring !== false) {
        const col = rgb(o.c ?? '#fff');
        this.marks.push({
          step: dt => { r += speed * dt; },
          draw: ctx => {
            const a = Math.max(0, 1 - r / reach) * (o.a ?? 0.7);
            ctx.strokeStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')';
            ctx.lineWidth = Math.max(1, (o.w ?? 6) * (1 - r / reach));
            ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
          },
          get done() { return r >= reach; },
        });
      } else this.marks.push({ step: dt => { r += speed * dt; }, draw() {}, get done() { return r >= reach; } });
      return f;
    }

    /**
     * Forms a figure: n particles fly from where from(i) says to the points of shape, placed by
     * pose = { x, y, w (width in px), rot (radians), flip (true faces the other way) }. pose can
     * be changed afterwards (the figure moves, its particles follow on springs).
     * o: c (colour or function of i), cAt (colour from the particle's point of the shape), s (size), sAt,
     * k (spring stiffness), life (script ms), kind,
     * wobble (px the points drift), delay (script ms spread of the arrivals).
     * Returns { pose, parts, release(kick) }: release lets go of the springs (kick(p) can give
     * each particle a push), so the figure falls apart into the world's forces.
     */
    form(shape, from, pose, o = {}) {
      const handle = { pose, parts: [], released: false, shape };
      const start = () => {
        const pts = shape.pts, n = Math.min(o.n ?? pts.length, pts.length);
        for (let i = 0; i < n; i++) {
          const [sx, sy] = from(i);
          const p = this.add({ x: sx, y: sy, vx: o.vx ? o.vx(i) : 0, vy: o.vy ? o.vy(i) : 0, s: o.sAt ? o.sAt(pts[i]) : typeof o.s === 'function' ? o.s(i) : (o.s ?? 3),
            c: o.cAt ? o.cAt(pts[i]) : typeof o.c === 'function' ? o.c(i) : (o.c ?? '#fff'), a: o.a ?? 0.9, life: o.life ?? 6000, drag: o.drag ?? 2.5,
            twinkle: o.twinkle ?? 0.25, delay: o.delay ? rnd(0, o.delay) : 0, fadeIn: 0.05, fadeOut: o.fadeOut ?? 0.2, kind: o.kind });
          if (!p) break;
          p.home = pts[i]; p.k = o.k ?? 30; p.damp = o.damp ?? 7; p.wob = o.wobble ?? 0; p.form = handle;
          handle.parts.push(p);
        }
      };
      if (shape.ready) start();
      else { const wait = () => { if (this.stopped) return; if (shape.ready) start(); else requestAnimationFrame(wait); }; wait(); }
      handle.release = (kick = null) => {
        handle.released = true;
        for (const p of handle.parts) { p.form = null; p.home = null; if (kick) kick(p); }
      };
      return handle;
    }

    /** Lightning from (x1, y1) to (x2, y2): a branching bolt that flickers and fades. */
    bolt(x1, y1, x2, y2, o = {}) {
      const col = rgb(o.c ?? '#cfe0ff'), life = sec(o.life ?? 260), width = o.w ?? 3;
      const split = (ax, ay, bx, by, rough, depth, out) => {
        if (depth === 0) { out.push([bx, by]); return; }
        const mx = (ax + bx) / 2 + rnd(-rough, rough), my = (ay + by) / 2 + rnd(-rough, rough) * 0.5;
        split(ax, ay, mx, my, rough / 2, depth - 1, out);
        split(mx, my, bx, by, rough / 2, depth - 1, out);
      };
      const make = (ax, ay, bx, by, rough, depth) => { const pts = [[ax, ay]]; split(ax, ay, bx, by, rough, depth, pts); return pts; };
      const len = Math.hypot(x2 - x1, y2 - y1);
      const main = make(x1, y1, x2, y2, len * 0.18, 6), branches = [];
      for (let i = 0; i < (o.branches ?? 5); i++) {
        const [bx, by] = main[Math.floor(rnd(main.length * 0.15, main.length * 0.8))], a = Math.atan2(y2 - y1, x2 - x1) + rnd(-1, 1), bl = len * rnd(0.12, 0.3);
        branches.push(make(bx, by, bx + Math.cos(a) * bl, by + Math.sin(a) * bl, bl * 0.25, 4));
      }
      let age = 0;
      const line = (ctx, pts, w, a) => {
        ctx.lineWidth = w; ctx.strokeStyle = 'rgba(' + col + ',' + a + ')';
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.stroke();
      };
      this.marks.push({
        step: dt => { age += dt; },
        draw: ctx => {
          const k = age / life, flick = k < 0.5 ? (Math.random() < 0.25 ? 0.35 : 1) : 1, a = Math.max(0, 1 - k) * flick;
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          line(ctx, main, width * 7, (a * 0.12).toFixed(3));
          line(ctx, main, width * 2.5, (a * 0.35).toFixed(3));
          for (const b of branches) { line(ctx, b, width * 3, (a * 0.12).toFixed(3)); line(ctx, b, width * 0.8, (a * 0.7).toFixed(3)); }
          ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; ctx.lineWidth = width;
          ctx.beginPath(); ctx.moveTo(main[0][0], main[0][1]); for (const [x, y] of main) ctx.lineTo(x, y); ctx.stroke();
        },
        get done() { return age >= life; },
      });
      return main;
    }

    /**
     * A glowing thread hanging from a pinned top (x, y), len px long, that sways in the world's
     * forces: a chain of points held together at fixed distances (Verlet). Returns the rope;
     * set rope.pull = { x, y } to draw its end towards a point, rope.cut = true to drop it.
     */
    rope(x, y, len, o = {}) {
      const n = o.segments ?? 28, seg = len / n, col = rgb(o.c ?? '#ffe08a');
      const pts = Array.from({ length: n + 1 }, (_, i) => ({ x, y: y + i * seg, ox: x, oy: y + i * seg }));
      const rope = { pts, pull: null, pin: { x, y }, a: 0, fade: 0, gone: false };
      let t = 0;
      const life = sec(o.life ?? 6000), wind = o.wind ?? 30;
      this.marks.push({
        step: dt => {
          t += dt;
          rope.a = Math.min(1, t / 0.8) * Math.min(1, Math.max(0, (life - t) / 1.2));
          for (let i = 1; i < pts.length; i++) {
            const q = pts[i], vx = (q.x - q.ox) * 0.985, vy = (q.y - q.oy) * 0.985;
            q.ox = q.x; q.oy = q.y;
            q.x += vx + Math.sin(t * 1.3 + i * 0.3) * wind * dt * dt * 40; q.y += vy + 500 * dt * dt;
          }
          if (rope.pull) { const e = pts[pts.length - 1]; e.x += (rope.pull.x - e.x) * 0.08; e.y += (rope.pull.y - e.y) * 0.08; }
          for (let it = 0; it < 12; it++) {
            pts[0].x = rope.pin.x; pts[0].y = rope.pin.y;
            for (let i = 0; i < n; i++) {
              const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, diff = (d - seg) / d * 0.5;
              if (i > 0) { a.x += dx * diff; a.y += dy * diff; }
              b.x -= dx * diff; b.y -= dy * diff;
            }
          }
        },
        draw: ctx => {
          const k = rope.a;
          if (k <= 0) return;
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          for (const [w, a] of [[9, 0.1], [4, 0.3], [1.6, 1]]) {
            ctx.lineWidth = w; ctx.strokeStyle = w < 2 ? 'rgba(255,250,230,' + (k * a) + ')' : 'rgba(' + col + ',' + (k * a) + ')';
            ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length - 1; i++) { const m = pts[i], nx = pts[i + 1]; ctx.quadraticCurveTo(m.x, m.y, (m.x + nx.x) / 2, (m.y + nx.y) / 2); }
            const e = pts[pts.length - 1]; ctx.lineTo(e.x, e.y); ctx.stroke();
          }
        },
        get done() { return t >= life; },
      });
      return rope;
    }

    /**
     * A steady stream: make(i) returns add() options, called rate times a second for life
     * script ms (fire, fountains, smoke). Returns the stream; set stream.stop = true to end it.
     */
    stream(rate, life, make) {
      let t = 0, owed = 0, i = 0;
      const len = sec(life), st = { stop: false };
      this.marks.push({
        step: dt => { t += dt; owed += rate * dt; while (owed >= 1 && !st.stop) { owed--; this.add(make(i++)); } },
        draw() {},
        get done() { return st.stop || t >= len; },
      });
      return st;
    }

    /**
     * Glowing lines: paths is a list of point lists ([[x, y], ...]), drawn in colour c, w px
     * wide, fading in and out over life script ms. Returns it; set lines.life shorter to end early.
     */
    lines(paths, o = {}) {
      const col = rgb(o.c ?? '#ffe08a'), w = o.w ?? 2, L = { life: sec(o.life ?? 4000), t: 0 };
      this.marks.push({
        step: dt => { L.t += dt; },
        draw: ctx => {
          const a = Math.min(1, L.t / 0.5, Math.max(0, (L.life - L.t) / 0.6)) * (o.a ?? 0.9);
          if (a <= 0) return;
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          for (const [k, al] of [[5, 0.12], [2.2, 0.3], [1, 1]]) {
            ctx.lineWidth = w * k; ctx.strokeStyle = k === 1 ? 'rgba(255,250,235,' + (a * al) + ')' : 'rgba(' + col + ',' + (a * al) + ')';
            for (const pts of paths) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.stroke(); }
          }
        },
        get done() { return L.t >= L.life; },
      });
      return L;
    }

    /**
     * A tree of light that grows from its foot (x, y) up to about h px tall, bough by bough,
     * over o.grow script ms, and stays for o.life. Returns { tips: [{ x, y, at }] }: where each
     * branch ends and when (script ms after it starts growing), so lights can open there.
     * o.solid paints plain branches in o.c instead of glowing ones.
     */
    tree(x, y, h, o = {}) {
      const depth = o.depth ?? 7, grow = sec(o.grow ?? 3000), step = grow / (depth + 1), segs = [], tips = [];
      const col = rgb(o.c ?? '#bfefff'), life = sec(o.life ?? 10000), spread = o.spread ?? 0.5;
      const branch = (x1, y1, ang, len, w, d) => {
        const x2 = x1 + Math.cos(ang) * len, y2 = y1 + Math.sin(ang) * len;
        segs.push({ x1, y1, x2, y2, w, t0: d * step + rnd(0, step * 0.2), t1: (d + 1) * step });
        if (d === depth) { tips.push({ x: x2, y: y2, at: (d + 1) * step * 1000 / NORMAL_SLOW }); return; }
        const n = Math.random() < 0.3 && d > 1 ? 3 : 2;
        for (let k = 0; k < n; k++) {
          const a = ang + (n === 2 ? (k ? 1 : -1) : k - 1) * spread * rnd(0.6, 1.2) + rnd(-0.12, 0.12);
          branch(x2, y2, a, len * rnd(0.7, 0.82), w * 0.7, d + 1);
        }
      };
      branch(x, y, -Math.PI / 2, h * 0.27, o.w ?? 14, 0);
      let t = 0;
      this.marks.push({
        step: dt => { t += dt; },
        draw: ctx => {
          const a = Math.min(1, Math.max(0, (life - t) / 1.4));
          if (a <= 0) return;
          ctx.lineCap = 'round';
          if (o.solid) ctx.globalCompositeOperation = 'source-over';   // painted branches instead of light
          for (const [k, al, white] of o.solid ? [[1, 1, false]] : [[3, 0.1, false], [1.3, 0.35, false], [0.45, 0.95, true]]) {
            ctx.strokeStyle = white ? 'rgba(245,252,255,' + (a * al) + ')' : 'rgba(' + col + ',' + (a * al) + ')';
            for (const s of segs) {
              if (t <= s.t0) continue;
              const f = Math.min(1, (t - s.t0) / (s.t1 - s.t0));
              ctx.lineWidth = Math.max(1, s.w * k);
              ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x1 + (s.x2 - s.x1) * f, s.y1 + (s.y2 - s.y1) * f); ctx.stroke();
            }
          }
          if (o.solid) ctx.globalCompositeOperation = 'lighter';
        },
        get done() { return t >= life; },
      });
      return { tips, segs };
    }

    /** Gives a formed figure a new shape: its particles fly to the points of shape instead. */
    morph(handle, shape) {
      const pts = shape.pts;
      if (!pts.length) return;
      handle.parts.forEach((p, i) => { p.home = pts[i % pts.length]; });
      handle.shape = shape;
    }

    // ---------- Each frame ----------
    frame(now) {
      if (this.gen !== fxGen || !this.canvas.isConnected) { this.stopped = true; live.delete(this); return; }
      // Real seconds, sped up when the preview is faster; capped so springs stay steady.
      const dt = Math.min(0.1, Math.min(0.05, (now - this.last) / 1000) * NORMAL_SLOW / FX_SLOW);
      this.last = now;
      this.t += dt;
      this.forces = this.forces.filter(f => f.until > this.t);
      const ctx = this.ctx;
      if (this.trail > 0) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = 'rgba(0,0,0,' + (1 - this.trail).toFixed(3) + ')';
        ctx.fillRect(0, 0, this.w, this.h);
      } else ctx.clearRect(0, 0, this.w, this.h);
      ctx.globalCompositeOperation = 'lighter';

      const alive = [];
      for (const p of this.p) {
        p.age += dt;
        if (p.age < 0) { alive.push(p); continue; }
        if (p.age >= p.life) { if (p.onDie) p.onDie(p); continue; }
        if (p.form && p.home) {
          // On its spring: pulled to its point of the figure, wherever the figure now is.
          const f = p.form.pose, cos = Math.cos(f.rot || 0), sin = Math.sin(f.rot || 0);
          let hx = p.home[0] * f.w * (f.flip ? -1 : 1), hy = p.home[1] * f.w;
          if (p.wob) { hx += Math.sin(this.t * 1.7 + p.ph) * p.wob; hy += Math.cos(this.t * 1.3 + p.ph * 1.3) * p.wob; }
          const tx = f.x + hx * cos - hy * sin, ty = f.y + hx * sin + hy * cos;
          p.vx += ((tx - p.x) * p.k - p.vx * p.damp) * dt;
          p.vy += ((ty - p.y) * p.k - p.vy * p.damp) * dt;
        } else if (!p.free) {
          for (const f of this.forces) f.fn(p, dt, this.t);
          p.vy += p.g * dt;
          const keep = Math.max(0, 1 - p.drag * dt);
          p.vx *= keep; p.vy *= keep;
        }
        p.x += p.vx * dt; p.y += p.vy * dt;
        // Brightness: fade in, hold, fade out, with an optional twinkle.
        const k = p.age / p.life;
        let a = p.a * Math.min(1, k / p.fadeIn, (1 - k) / p.fadeOut);
        if (p.twinkle) a *= 1 - p.twinkle * (0.5 + 0.5 * Math.sin(this.t * 9 + p.ph));
        if (a > 0.01 && p.x > -50 && p.y > -50 && p.x < this.w + 50 && p.y < this.h + 50) {
          ctx.globalAlpha = Math.min(1, a);
          if (p.kind === 'smoke') { ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(sprite(p.col, true), p.x - p.s, p.y - p.s, p.s * 2, p.s * 2); ctx.globalCompositeOperation = 'lighter'; }
          else if (p.kind === 'over') { ctx.globalCompositeOperation = 'source-over'; const r = p.s * 1.6; ctx.drawImage(sprite(p.col), p.x - r, p.y - r, r * 2, r * 2); ctx.globalCompositeOperation = 'lighter'; }
          else if (p.kind === 'dot') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgb(' + p.col + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 2 * Math.PI); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; }
          else if (p.kind === 'mist') ctx.drawImage(sprite(p.col, true), p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
          else { const r = p.s * 2.2; ctx.drawImage(sprite(p.col), p.x - r, p.y - r, r * 2, r * 2); }
        }
        alive.push(p);
      }
      this.p = alive;
      ctx.globalAlpha = 1;
      this.marks = this.marks.filter(m => { m.step(dt); m.draw(ctx); return !m.done; });
      requestAnimationFrame(n => this.frame(n));
    }
  }

  // ---------- Shapes from maths ----------
  /** n points along a curve: f(u) gives [x, y] for u from 0 to 1 (a figure about 1 unit wide). */
  const curve = (n, f) => ({ ready: true, pts: Array.from({ length: n }, (_, i) => f(i / n)), aspect: 1 });
  /** n points scattered inside a region: inside(x, y) for x, y from -0.5 to 0.5; edge points lead. */
  function fill(n, inside, edgeShare = 0.4) {
    const pts = [], edge = [];
    for (let tries = 0; pts.length < n && tries < n * 60; tries++) {
      const x = rnd(-0.5, 0.5), y = rnd(-0.5, 0.5);
      if (!inside(x, y)) continue;
      const e = 0.02, onEdge = !inside(x + e, y) || !inside(x - e, y) || !inside(x, y + e) || !inside(x, y - e);
      if (onEdge && edge.length < n * edgeShare) edge.push([x, y]); else if (!onEdge && pts.length < n * (1 - edgeShare)) pts.push([x, y]);
    }
    return { ready: true, pts: edge.concat(pts), aspect: 1 };
  }
  /** A heart, about 1 unit wide. */
  const heart = n => fill(n, (x, y) => { const X = x * 2.4, Y = -y * 2.4 + 0.25; return (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3 <= 0; });

  return {
    curve, fill, heart,
    world: (layer, o) => new World(layer, o),
    fromSvg, fromText, rgb, sec, live,
  };
})();
