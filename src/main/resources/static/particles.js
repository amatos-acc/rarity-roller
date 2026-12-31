// The particle engine: draws the effects' plain particles (sparks, embers, dust, stars,
// confetti, rain, smoke) on canvases instead of making one page element for each.
//
// A page element per particle is slow past a few hundred, and CSS can't blend light. A canvas
// redraws every particle each frame, so effects can throw thousands, and it can add light:
// where bright sparks overlap they glow brighter, like real light. On top of what the old
// particles did, this gives each spark a soft halo, a white-hot middle and a motion trail, and
// lets falling particles move like they have weight (out fast, then pulled down).
//
// effects.js still describes every particle the same way, through bit(): where it starts,
// how far it drifts (dx, dy), its size, colour, glow, life and delay. bit() asks Sparks.add()
// first; anything the engine can't draw the same (text, the little pictures from art.js, a
// few special shapes such as bubbles and leaves) stays a page element, exactly as before.
//
// There are two canvases, one in each full-window layer (#fx-back behind the card, #fx-front
// in front of everything). Particles an effect puts on the card itself are drawn on the front
// canvas, at wherever the card is in that frame, so they follow it when it shakes; ones meant
// to stay inside the card are clipped to its rounded edge. (A canvas on the card would have
// to stick out past it for particles to fly free, and that could make the page scroll.)
// Each canvas has the class fx, so clearFx() sweeps it away with everything else.
//
// This file loads before effects.js. It reads FX_SLOW and fxGen from there when a particle is
// added, not when this file loads.
const Sparks = (() => {
  // The particle looks the engine draws. Others (bubble, leaf, drip, rock, blob, cell,
  // feather) are drawn by effects.css as before.
  const DRAWN = new Set(['inward', 'firefly', 'starry', 'pop', 'bloom', 'confetti', 'grain', 'rain', 'wisp', 'puffball', 'locust']);

  // ---------- Easing: the same curves CSS uses ----------
  /** A CSS cubic-bezier(x1, y1, x2, y2) as a function of t (0 to 1). */
  function bezier(x1, y1, x2, y2) {
    const curve = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
    const slope = (a, b, t) => 3 * a * (1 - t) ** 2 + 6 * (b - a) * t * (1 - t) + 3 * (1 - b) * t * t;
    return x => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {   // Newton's method: find the t whose curve x is x
        const s = slope(x1, x2, t);
        if (Math.abs(s) < 1e-6) break;
        t -= (curve(x1, x2, t) - x) / s;
      }
      return curve(y1, y2, Math.min(1, Math.max(0, t)));
    };
  }
  const EASE = {
    out: bezier(0, 0, 0.58, 1),
    in: bezier(0.42, 0, 1, 1),
    inOut: bezier(0.42, 0, 0.58, 1),
    inward: bezier(0.6, 0, 0.9, 0.5),
    fall: bezier(0.35, 0, 0.85, 0.55),   // .bit.fall in effects.css: slow at first, then faster and faster
    linear: t => t,
  };

  // ---------- Colours ----------
  // The canvas reads any CSS colour (#hex, rgb(), hsl(), names) and gives it back as #rrggbb
  // or rgba(), which is easy to take apart.
  const probe = document.createElement('canvas').getContext('2d');
  const colourCache = new Map();
  /** A colour as [r, g, b, a], or null if it isn't a plain colour (var(), gradients...). */
  function parseColour(c) {
    if (colourCache.has(c)) return colourCache.get(c);
    let rgba = null;
    if (typeof c === 'string' && !/var\(|gradient|currentcolor/i.test(c)) {
      probe.fillStyle = '#010203';
      probe.fillStyle = c;
      const v = probe.fillStyle;
      if (v !== '#010203' || /^#0?10?20?3$/i.test(c)) {
        if (v[0] === '#') rgba = [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), 1];
        else {
          const m = v.match(/[\d.]+/g);
          if (m) rgba = [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]];
        }
      }
    }
    colourCache.set(c, rgba);
    return rgba;
  }
  const luminance = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  /** The colour mixed toward white: the hot middle of a spark. */
  const whiter = ([r, g, b], k) => [r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k];
  const css = ([r, g, b], a = 1) => 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + a + ')';

  // A soft glow, drawn once per colour on a small canvas and then stamped at any size.
  const glows = new Map();
  function glowSprite(rgb) {
    const key = rgb.join(',');
    let sprite = glows.get(key);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = 64;
      const g = sprite.getContext('2d');
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, css(rgb, 1));
      grad.addColorStop(0.25, css(rgb, 0.55));
      grad.addColorStop(0.6, css(rgb, 0.16));
      grad.addColorStop(1, css(rgb, 0));
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      glows.set(key, sprite);
    }
    return sprite;
  }

  // ---------- Little pictures ----------
  // The painted particle shapes from art.js (SHAPES: petals, stars, flowers, notes...) used to be
  // a page element each, an inline SVG. A few dozen of those falling over a busy scene made the
  // page drop frames (each is its own layer for the graphics card to blend). Instead each shape is
  // drawn once per colour into an image, and the canvas stamps that image, turned and scaled.
  const SHAPE_KINDS = new Set(['inked', 'pop', 'bloom']);
  const sprites = new Map();
  /** The image for a shape in a colour: { img, w, h (its size for a particle 1 px wide), ready }. */
  function shapeSprite(name, colour) {
    const key = name + '|' + colour;
    let sprite = sprites.get(key);
    if (sprite) return sprite;
    const src = typeof SHAPES !== 'undefined' && SHAPES[name];
    const vb = src && /viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)/.exec(src);
    if (!vb) return null;
    // A margin round the picture, so ink lines that stick out past its box aren't cut off.
    const [x0, y0, vw, vh] = vb.slice(1).map(Number), pad = Math.max(vw, vh) * 0.15;
    const fit = 1 / Math.max(vw, vh);   // the picture fits a particle's square, as the old element's SVG did
    const W = (vw + 2 * pad) * fit, H = (vh + 2 * pad) * fit, RES = 112;   // pixels on the longer side
    const text = src.replace(/viewBox="[^"]*"/, 'viewBox="' + (x0 - pad) + ' ' + (y0 - pad) + ' ' + (vw + 2 * pad) + ' ' + (vh + 2 * pad) + '"')
      .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.round(RES * W / Math.max(W, H)) + '" height="' + Math.round(RES * H / Math.max(W, H)) + '" color="' + colour + '"');
    const img = new Image();
    sprite = { img, w: W, h: H, ready: false };
    img.onload = () => { sprite.ready = true; };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
    sprites.set(key, sprite);
    return sprite;
  }

  // ---------- Layers ----------
  const layers = new Map();   // #fx-back or #fx-front -> { canvas, ctx, w, h, dpr, list }
  let frame = 0;

  /** The canvas for a full-window layer, made the first time a particle lands there (and again after clearFx). */
  function layerFor(host) {
    let layer = layers.get(host);
    if (layer && layer.canvas.isConnected) return layer;
    const canvas = document.createElement('canvas');
    canvas.className = 'fx fx-canvas';
    canvas.style.left = canvas.style.top = '0';
    layer = { canvas, ctx: canvas.getContext('2d'), w: 0, h: 0, dpr: 1, list: layer ? layer.list : [] };
    host.appendChild(canvas);
    layers.set(host, layer);
    fit(host, layer);
    return layer;
  }

  /** Sizes a canvas to the window (sharp on high-density screens). */
  function fit(host, layer) {
    const w = host.clientWidth, h = host.clientHeight;
    if (w === layer.w && h === layer.h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    layer.canvas.width = Math.ceil(w * dpr);
    layer.canvas.height = Math.ceil(h * dpr);
    layer.canvas.style.width = w + 'px';
    layer.canvas.style.height = h + 'px';
    Object.assign(layer, { w, h, dpr });
  }

  /** A bit() position as pixels in the layer: numbers are pixels, '40%' is a share of the layer. */
  function place(value, size) {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      if (/^-?[\d.]+%$/.test(value)) return parseFloat(value) / 100 * size;
      if (/^-?[\d.]+px$/.test(value)) return parseFloat(value);
    }
    return null;
  }

  // ---------- Adding a particle ----------
  /**
   * Draws a bit() particle on a canvas if it can be drawn the same way. Returns false to leave
   * it to effects.css (text, pictures, special shapes, colours a canvas can't read).
   */
  function add(parent, x, y, o, text) {
    if (text || !parent || !parent.isConnected) return false;
    const kinds = (o.cls || '').split(/\s+/).filter(Boolean);
    if (!kinds.every(k => (o.shape ? SHAPE_KINDS : DRAWN).has(k))) return false;
    const rgba = parseColour(o.c ?? '#fff');
    if (!rgba) return false;
    const sprite = o.shape ? shapeSprite(o.shape, o.c ?? '#fff') : null;
    if (o.shape && !sprite) return false;
    const whole = parent.id === 'fx-back' || parent.id === 'fx-front';
    // A particle on the card (or inside it) is placed from the card's corner, like a page
    // element would be: that only works if the card is what it is placed from.
    const style = whole ? null : getComputedStyle(parent);
    if (style && style.position === 'static') return false;
    const host = whole ? parent : document.getElementById('fx-front');
    if (!host) return false;
    const layer = layerFor(host);
    const px0 = place(x, whole ? layer.w : parent.clientWidth), py0 = place(y, whole ? layer.h : parent.clientHeight);
    if (px0 === null || py0 === null) return false;
    const anchor = whole ? null : parent;
    const clip = style && style.overflow !== 'visible' ? parseFloat(style.borderTopLeftRadius) || 0 : null;

    const kind = kinds.find(k => k !== 'inked') || (sprite ? 'shape' : 'dot');
    const inked = kinds.includes('inked');
    const glow = o.g ?? 6;
    const light = luminance(rgba);
    const soft = kind === 'wisp' || kind === 'puffball';
    const flat = kind === 'confetti' || kind === 'rain';
    // Light adds up only for bright, glowing particles: dark smoke and ash must stay dark.
    const additive = !sprite && !flat && (soft ? light > 0.6 : light > 0.3 && glow >= 2);
    layer.list.push({
      kind, x: px0, y: py0, dx: o.dx ?? 0, dy: o.dy ?? 0,
      start: performance.now() + (o.delay ?? 0) * FX_SLOW, life: Math.max(16, (o.life ?? 1600) * FX_SLOW),
      s: o.s ?? 6, s0: o.s0 ?? 0.6, s1: o.s1 ?? 1, op: (o.op ?? 1) * rgba[3], glow, rgb: rgba.slice(0, 3),
      spin: (o.spin ?? 0) * Math.PI / 180, fall: !!o.fall && !sprite, additive,
      // A picture moves along its old CSS curve: falling ones speed up as they go.
      ease: sprite ? (o.fall ? EASE.fall : EASE.out) : kind === 'inward' ? EASE.inward : kind === 'rain' || kind === 'locust' ? EASE.linear
          : kind === 'firefly' || kind === 'blob' ? EASE.inOut : EASE.out,
      sprite, glowing: sprite && !inked,   // an inked picture has no halo (as .bit.shape.inked had none)
      flip: rand01() * 6 + 4,   // confetti: how fast it tumbles
      gen: fxGen, anchor, clip,
    });
    // Newer particles go on top of whatever the effect added before them, as page elements did.
    if (layer.canvas !== host.lastElementChild) host.appendChild(layer.canvas);
    if (!frame) frame = requestAnimationFrame(draw);
    return true;
  }
  const rand01 = Math.random;

  // ---------- Drawing ----------
  /** How opaque a particle is at time t (0 to 1), following its CSS keyframes. */
  function opacity(p, t) {
    const ramp = (a, b, va, vb) => va + (vb - va) * EASE.out((t - a) / (b - a));
    if (p.kind === 'starry') {   // a slow twinkle
      if (t < 0.08) return ramp(0, 0.08, 0, p.op);
      if (t < 0.4) return ramp(0.08, 0.4, p.op, p.op * 0.45);
      if (t < 0.6) return ramp(0.4, 0.6, p.op * 0.45, p.op);
      if (t < 0.92) return ramp(0.6, 0.92, p.op, p.op * 0.7);
      return ramp(0.92, 1, p.op * 0.7, 0);
    }
    if (p.kind === 'pop') return t < 0.4 ? ramp(0, 0.4, 0, 1) : ramp(0.4, 1, 1, 0);
    if (p.kind === 'bloom') return t < 0.1 ? ramp(0, 0.1, 0, 1) : t < 0.88 ? 1 : ramp(0.88, 1, 1, 0);
    if (t < 0.15) return ramp(0, 0.15, 0, p.op);
    if (t < 0.75) return p.op;
    return ramp(0.75, 1, p.op, 0);
  }

  /** How big a particle is at time t, as a share of its size. */
  function scale(p, t, e) {
    if (p.kind === 'pop') return t < 0.4 ? 1.1 * EASE.out(t / 0.4) : 1.1 * (1 - EASE.out((t - 0.4) / 0.6));
    if (p.kind === 'bloom') return t < 0.1 ? 1.25 * (t / 0.1) : t < 0.16 ? 1.25 - 0.25 * ((t - 0.1) / 0.06)
                                  : t < 0.88 ? 1 : 1 - 0.4 * ((t - 0.88) / 0.12);
    return p.s0 + (p.s1 - p.s0) * e;
  }

  /** Where a particle is at time t. Falling ones shoot out, then gravity takes over. */
  function position(p, t) {
    if (p.kind === 'pop' || p.kind === 'bloom') return [p.x, p.y];
    if (p.fall) {
      const out = EASE.out(t);
      return [p.x + p.dx * out, p.y + p.dy * (0.45 * out + 0.55 * t * t)];
    }
    const e = p.ease(t);
    return [p.x + p.dx * e, p.y + p.dy * e];
  }

  function drawParticle(ctx, p, t) {
    const e = p.ease(t);
    const alpha = Math.max(0, Math.min(1, opacity(p, t)));
    if (alpha <= 0.003) return;
    const [x, y] = position(p, t);
    const k = Math.max(0, scale(p, t, e));
    const size = p.s * k;
    ctx.globalCompositeOperation = p.additive ? 'lighter' : 'source-over';

    if (p.sprite) {
      // A little picture: stamped, turning by its spin as it goes (a pop turns half way by its peak).
      if (!p.sprite.ready) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.spin * (p.kind === 'pop' ? Math.min(1, t * 1.25) : p.kind === 'bloom' ? t : e));
      if (p.glowing) drawGlow(ctx, p, 0, 0, size, alpha * 0.7);
      ctx.globalAlpha = alpha;
      ctx.drawImage(p.sprite.img, -p.sprite.w * size / 2, -p.sprite.h * size / 2, p.sprite.w * size, p.sprite.h * size);
      ctx.restore();
      return;
    }

    if (p.kind === 'confetti' || p.kind === 'rain' || p.kind === 'grain') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.spin * e);
      if (p.kind === 'confetti') {
        // A paper scrap tumbling: it narrows and widens as it turns over.
        const turn = Math.abs(Math.cos(t * p.flip * Math.PI));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = css(whiter(p.rgb, 0.12 * (1 - turn)));
        ctx.fillRect(-size / 2, -size * 0.225 * (0.25 + 0.75 * turn), size, size * 0.45 * (0.25 + 0.75 * turn));
      } else if (p.kind === 'rain') {
        // A streak, brightest at its lower end.
        const grad = ctx.createLinearGradient(0, -11, 0, 11);
        grad.addColorStop(0, css(p.rgb, 0));
        grad.addColorStop(1, css(p.rgb, alpha));
        ctx.fillStyle = grad;
        ctx.fillRect(-1, -11 * k, 2, 22 * k);
      } else {
        drawGlow(ctx, p, 0, 0, size, alpha);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = css(p.additive ? whiter(p.rgb, 0.35) : p.rgb);
        ctx.fillRect(-size / 2, -size / 2, size, size);
      }
      ctx.restore();
      return;
    }

    if (p.kind === 'locust') {
      // An insect side on, pointing the way it flies: a long body, a head, legs, and two pale
      // wings that beat fast (each locust at its own speed and phase).
      const [bx, by] = position(p, Math.max(0, t - 0.02));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(y - by, x - bx) || 0);
      ctx.globalAlpha = alpha;
      const len = size * 1.5, beat = Math.sin(t * p.life / 16 + p.flip * 7);
      ctx.fillStyle = 'rgba(70, 62, 34, .55)';
      ctx.beginPath();
      ctx.ellipse(-len * 0.05, -size * 0.25 - beat * size * 0.3, len * 0.55, size * (0.15 + 0.2 * Math.abs(beat)), -0.25, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = css(p.rgb);
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.6, size * 0.3, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(len * 0.6, -size * 0.04, size * 0.2, 0, 2 * Math.PI);
      ctx.fill();
      ctx.strokeStyle = css(p.rgb);
      ctx.lineWidth = Math.max(0.6, size * 0.07);
      ctx.beginPath();
      ctx.moveTo(-len * 0.1, size * 0.15); ctx.lineTo(-len * 0.5, size * 0.5);
      ctx.moveTo(len * 0.2, size * 0.15); ctx.lineTo(len * 0.05, size * 0.45);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (p.kind === 'wisp' || p.kind === 'puffball') {
      // Smoke and fluff: a soft, blurred puff (the old CSS blurred these by 5-6 px).
      const r = size / 2 + 6;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, css(p.rgb, alpha * 0.9));
      grad.addColorStop(0.55, css(p.rgb, alpha * 0.45));
      grad.addColorStop(1, css(p.rgb, 0));
      ctx.globalAlpha = 1;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (p.kind === 'wisp' ? 0.9 : 1), 0, 0, 2 * Math.PI);
      ctx.fill();
      return;
    }

    // A glowing dot: a trail behind it if it is moving fast, a halo, then a white-hot middle.
    // The trail is where the dot was 80 ms ago, stretched a little, so it looks the same at
    // any frame rate.
    if (p.additive && p.kind !== 'starry' && t > 0.01) {
      const [bx, by] = position(p, Math.max(0, t - 80 / p.life));
      const vx = x - bx, vy = y - by, speed = Math.hypot(vx, vy);
      if (speed > 2.5) {
        const len = Math.min(60, speed * 2.2);
        const tx = x - vx / speed * len, ty = y - vy / speed * len;
        const grad = ctx.createLinearGradient(tx, ty, x, y);
        grad.addColorStop(0, css(p.rgb, 0));
        grad.addColorStop(1, css(p.rgb, alpha * 0.55));
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1, size * 0.7);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    drawGlow(ctx, p, x, y, size, alpha);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = css(p.additive ? whiter(p.rgb, 0.45) : p.rgb);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.4, size / 2), 0, 2 * Math.PI);
    ctx.fill();
    if (p.kind === 'starry' && size >= 3) {
      // Stars get a faint four-pointed glint.
      ctx.globalAlpha = alpha * 0.55;
      ctx.strokeStyle = css(whiter(p.rgb, 0.6));
      ctx.lineWidth = Math.max(0.6, size * 0.18);
      const arm = size * 2.2;
      ctx.beginPath();
      ctx.moveTo(x - arm, y); ctx.lineTo(x + arm, y);
      ctx.moveTo(x, y - arm); ctx.lineTo(x, y + arm);
      ctx.stroke();
    }
  }

  /** The halo: as wide as the old CSS glow reached, brighter where light adds up. */
  function drawGlow(ctx, p, x, y, size, alpha) {
    if (p.glow <= 0) return;
    const d = size + p.glow * 2.6;
    ctx.globalAlpha = alpha * (p.additive ? 0.85 : 0.6);
    ctx.drawImage(glowSprite(p.rgb), x - d / 2, y - d / 2, d, d);
  }

  function draw(now) {
    frame = 0;
    let alive = false;
    for (const [host, layer] of layers) {
      if (!layer.canvas.isConnected) { layers.delete(host); continue; }
      fit(host, layer);
      const { ctx, dpr } = layer;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
      // Drop particles that have finished, that belong to an effect clearFx() stopped, or whose card is gone.
      layer.list = layer.list.filter(p => p.gen === fxGen && now < p.start + p.life && (!p.anchor || p.anchor.isConnected));
      // Where each card is this frame (the canvas itself may be shifted by a quake too).
      const base = layer.canvas.getBoundingClientRect();
      const spots = new Map();
      for (const p of layer.list) {
        if (now < p.start) continue;
        let ox = 0, oy = 0;
        if (p.anchor) {
          let spot = spots.get(p.anchor);
          if (!spot) {
            const r = p.anchor.getBoundingClientRect();
            spot = { x: r.left + p.anchor.clientLeft - base.left, y: r.top + p.anchor.clientTop - base.top,
                     w: p.anchor.clientWidth, h: p.anchor.clientHeight };
            spots.set(p.anchor, spot);
          }
          ox = spot.x;
          oy = spot.y;
          if (p.clip !== null) {   // stays inside the card: clip to its rounded edge
            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.beginPath();
            ctx.roundRect(spot.x, spot.y, spot.w, spot.h, p.clip);
            ctx.clip();
          }
        }
        ctx.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
        drawParticle(ctx, p, (now - p.start) / p.life);
        if (p.anchor && p.clip !== null) ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      if (layer.list.length) alive = true;
    }
    if (alive) frame = requestAnimationFrame(draw);
  }

  /** How many particles are flying now (for testing). */
  const count = () => [...layers.values()].reduce((n, l) => n + l.list.length, 0);

  return { add, count };
})();
