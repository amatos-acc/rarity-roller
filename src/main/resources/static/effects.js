// Tier effects: one for every tier from Noted up and from Bland down, each themed on the
// tier's name. Common, Uncommon, Meh and Dull have none.
//
// The guiding rule: each tier is twice as rare as the one before it, so its effect should feel
// about twice as good. Every step up therefore:
//   - lasts about 12.5% longer (4 s for Noted, rising with rarity to 69 s for Mythic and
//     97 s for Zenith; the twelve top tiers are 15% past the curve),
//   - reaches further: the card, then the space around it, then the whole page,
//   - adds a layer: more particles, a backdrop, a bigger sound, then a second, third... act.
// Ten steps up, a two-second flourish has become a full show; the last few are small films.
//
// The page's main script calls tierEffect(roll) when a roll lands and clearFx() to stop it all.
// This file runs after the main script and sound.js, so it can use $, colors, burst, banner,
// stopSound and so on. Pressing Escape skips the effect that is playing.

/**
 * How slowly every effect plays: 2 means each one takes twice as long as its script below says.
 * All the timing goes through a few tools (later, run, ms, move, appear and the stylesheet
 * stretch below), and sound.js uses it too, so this one number slows everything together.
 */
const FX_SLOW = 2;

/**
 * Each effect's length as its script is written, in milliseconds (2 s for Noted up to 30 s
 * for Mythic; Transcendent and Infinite carry on up the same curve to 37.7 s). The twelve top
 * tiers, Ethereal to Zenith, are 15% longer than the curve: each gained a closing act. It really plays
 * for FX_SLOW times this: fxLength gives that, and the server's
 * Tier.effectMillis() matches it.
 */
const FX_MS = {
  Noted: 2000, Unusual: 2200, Curious: 2500, Scarce: 2800, Rare: 3200, Prized: 3600, Remarkable: 4000,
  Dazzling: 4500, Exceptional: 5000, Majestic: 5600, Epic: 6300, Heroic: 7100, Storied: 7900, Fabled: 8900,
  Enchanted: 10000, Arcane: 11200, Ethereal: 14500, Celestial: 16200, Relic: 18200, Exalted: 20400,
  Legendary: 22900, Titanic: 25600, Primordial: 28700, Immortal: 32300, Mythic: 34500, Transcendent: 38800,
  Infinite: 43400,
  Zenith: 48600,
  Bland: 2700, Wilted: 3000, Flat: 3300, Dud: 3700, Bleak: 4200, Dismal: 5300, Grim: 5900,
  Doomed: 6600, Haunted: 7500, Cursed: 8400, Abyssal: 9400, Forsaken: 10500,
  Shattered: 11800, Wretched: 13200, Plagued: 14900, Damned: 16700, Blighted: 18700, Oblivion: 28400,
};
const fxLength = tier => (FX_MS[tier] || 0) * FX_SLOW;   // how long it really plays
// Oblivion's script was written for 17,200 ms; this stretches all of it to its length now.
const OBLIVION_STRETCH = FX_MS.Oblivion / 17200;

// ---------- Tools ----------

let fxTimers = [];
let fxGen = 0;          // goes up on every clearFx(), so running animations know to stop
let fxPlaying = false;  // an effect is still on screen (Escape can skip it)

/** Runs fn after ms (script time, slowed by FX_SLOW), unless clearFx() runs first. */
function later(ms, fn) {
  fxTimers.push(setTimeout(fn, ms * FX_SLOW));
}

/**
 * A smooth path through key moments: keys are { t, ...values } with t from 0 to 1. Returns the
 * values at t, curving through each key (a cubic Hermite spline), so a flight has no sharp turns.
 */
function flight(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], u = (t - a.t) / (b.t - a.t), u2 = u * u, u3 = u2 * u;
  const slope = (j, f) => {
    const prev = keys[Math.max(0, j - 1)], next = keys[Math.min(keys.length - 1, j + 1)];
    return (next[f] - prev[f]) / (next.t - prev.t) * (b.t - a.t);
  };
  const out = {};
  for (const f of Object.keys(a)) {
    if (f === 't') continue;
    out[f] = (2 * u3 - 3 * u2 + 1) * a[f] + (u3 - 2 * u2 + u) * slope(i, f) + (-2 * u3 + 3 * u2) * b[f] + (u3 - u2) * slope(i + 1, f);
  }
  return out;
}

/** Calls fn(t) every frame for dur ms, from start, with t going from 0 to 1. */
function run(start, dur, fn) {
  later(start, () => {
    const gen = fxGen, t0 = performance.now();
    const step = now => {
      if (gen !== fxGen) return;
      const t = Math.min(1, (now - t0) / (dur * FX_SLOW));
      fn(t);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/** Makes an effect element inside parent. vars sets CSS custom properties, like { '--dx': '10px' }. */
function fx(parent, className, vars = {}, text = '') {
  const el = document.createElement('div');
  el.className = 'fx ' + className;
  for (const [name, value] of Object.entries(vars)) el.style.setProperty(name, value);
  if (text) el.textContent = text;
  parent.appendChild(el);
  return el;
}

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = list => list[Math.floor(Math.random() * list.length)];
const shuffle = list => [...list].sort(() => Math.random() - 0.5);
const px = n => n + 'px';
const ms = n => Math.round(n * FX_SLOW) + 'ms';   // a script time as CSS, slowed by FX_SLOW
const hue = () => 'hsl(' + Math.round(rand(0, 360)) + ' 95% 65%)';

// The card effects play on: the solo result card, or in PvP the round winner's card (pvp.js
// sets fxTarget). A card marks its number with the class fx-number and its badge with fx-badge.
let fxTarget = null;
const resultCard = () => fxTarget || $('result');
const fxPart = name => resultCard().querySelector('.fx-' + name);
const back = () => $('fx-back');     // behind the card, above the page
const front = () => $('fx-front');   // in front of everything

/** The card's middle and edges, in window coordinates, for effects that fill the page. */
function cardCenter() {
  const r = resultCard().getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, bottom: r.bottom, left: r.left,
           right: r.right, width: r.width, height: r.height };
}

/** Puts an element's anchor point at x, y: numbers are pixels, strings are used as they are ('40%'). */
function at(el, x, y) {
  if (x !== null) el.style.left = typeof x === 'number' ? px(x) : x;
  if (y !== null) el.style.top = typeof y === 'number' ? px(y) : y;
  return el;
}

/** Plays a CSS animation on the card (or another element), restarting it if it just ran. */
function move(animation, el = resultCard()) {
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = slowAnimation(animation);
}

/**
 * Stretches the times in a CSS animation or transition value by FX_SLOW, so
 * 'gleam 1.6s ease-out .35s' becomes 'gleam 3.2s ease-out .7s'. Two kinds stay at their own
 * speed: endless loops (a flickering flame) and quick repeats such as 'shiver .07s linear 22',
 * which play more times instead, so a shiver stays a shiver rather than turning into a sway.
 */
function slowAnimation(value) {
  return splitTop(value, ',').map(part => {
    const tokens = splitTop(part.trim(), ' ');
    if (tokens.includes('infinite')) return part;
    const isTime = t => /^\d*\.?\d+m?s$/.test(t), isCount = t => /^\d*\.?\d+$/.test(t);
    const seconds = t => parseFloat(t) / (t.endsWith('ms') ? 1000 : 1);
    const first = tokens.find(isTime), count = tokens.find(isCount);
    const quick = first && seconds(first) < 0.25 && count && parseFloat(count) > 1;
    let times = 0;
    return tokens.map(t => {
      if (isTime(t)) return quick && times++ === 0 ? t : Math.round(seconds(t) * FX_SLOW * 1000) + 'ms';
      if (isCount(t) && quick) return String(parseFloat(t) * FX_SLOW);
      return t;
    }).join(' ');
  }).join(', ');
}
/** Splits text on sep, but not inside brackets (so cubic-bezier(.3, .7, .4, 1) stays whole). */
function splitTop(text, sep) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')') depth--;
    else if (text[i] === sep && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  parts.push(text.slice(start));
  return parts.filter(p => p.trim() !== '');
}

/** Stretches every animation and transition written in effects.css, once, when the page loads. */
(function slowStylesheet() {
  const sheet = [...document.styleSheets].find(s => s.href && s.href.endsWith('effects.css'));
  if (!sheet) return;
  const walk = rules => {
    for (const rule of rules) {
      if (rule instanceof CSSKeyframesRule) continue;
      if (rule.cssRules) walk(rule.cssRules);
      if (!rule.style || /preview/.test(rule.selectorText || '')) continue;   // the preview panel's own buttons keep their speed
      for (const prop of ['animation', 'transition']) {
        const value = rule.style.getPropertyValue(prop);
        if (value) rule.style.setProperty(prop, slowAnimation(value), rule.style.getPropertyPriority(prop));
        // Written as separate properties instead. An endless loop keeps its speed here too, as
        // slowAnimation does for one written whole (a flame's frames must stay in step with the
        // offsets its other rules give them).
        else if (!(prop === 'animation' && rule.style.getPropertyValue('animation-iteration-count').includes('infinite'))) for (const part of ['-duration', '-delay']) {
          const v = rule.style.getPropertyValue(prop + part);
          if (v) rule.style.setProperty(prop + part, slowAnimation(v));
        }
      }
    }
  };
  walk(sheet.cssRules);
})();

/** Fades an element in at start, holds it, then fades it out. */
function appear(el, start, fadeIn, hold, fadeOut, peak = 1) {
  el.style.opacity = 0;
  later(start, () => {
    void el.offsetWidth;
    el.style.transition = 'opacity ' + ms(fadeIn) + ' ease-out';
    el.style.opacity = peak;
  });
  later(start + fadeIn + hold, () => {
    el.style.transition = 'opacity ' + ms(fadeOut) + ' ease-in';
    el.style.opacity = 0;
  });
  return el;
}

/** A full-window backdrop (colour or gradient) that fades in, holds and fades out. */
function backdrop(bg, start, fadeIn, hold, fadeOut, peak = 0.9, layer = back()) {
  const el = fx(layer, 'scene');
  el.style.background = bg;
  return appear(el, start, fadeIn, hold, fadeOut, peak);
}

// ---------- Storybook ----------
// Every effect is painted like a picture book (Zenith's look): pictures get an ink outline and
// watercolour tones, skies are painted blotches, and paper grain lies over the scene. The magic
// (glows, sparks, beams, fireworks) keeps glowing on top of the painted world.

/*
 * Storybook pictures: an element with the class "inked" draws a dark ink line round its picture
 * (see effects.css), and the paper grain over the scene gives the paint its texture. (An SVG
 * filter that also wobbled the edges and added a watercolour rim was tried: browsers work SVG
 * filters out on the processor, and each picture took 100-275 ms to appear, a visible stutter.
 * The ink line is four small CSS shadows, which the graphics card draws almost for free.)
 */
/** Marks an effect element as a storybook picture (see the filter above). Returns it. */
function inked(el) { el.classList.add('inked'); return el; }

/**
 * Paper over the scene for an effect T ms long: grain, darker edges. It lies above everything
 * behind the card (z) but under the card itself. The paper is made once and copied after that.
 */
let paperCache = null;
/**
 * Storybook flames: draws n hand-drawn flames once (three frames each) into a hidden SVG and
 * returns a function that puts one on layer, its foot at x, w wide, bottom px up from the bottom
 * of the window, at opacity o, living life ms from delay ms. Every flame shows one of the n
 * drawings with <use>, so a whole fire costs little to make.
 */
function storyFire(n = 6) {
  const ids = Array.from({ length: n }, () => uid('flame'));
  fx(back(), 'flamedefs').innerHTML = '<svg width="0" height="0"><defs>' + ids.map(id => ART.storyFlame(id)).join('') + '</defs></svg>';
  return (layer, x, w, bottom, o, life, delay = 0) => {
    const id = pick(ids), el = fx(layer, 'sflame', { '--w': px(w), '--b': px(bottom), '--o': o, '--p': rand(0, 1).toFixed(2), '--life': ms(life), '--delay': ms(delay) });
    el.innerHTML = '<svg viewBox="0 0 40 90" preserveAspectRatio="none">' + [0, 1, 2].map(f => '<use class="f' + f + '" href="#' + id + '-' + f + '"/>').join('') + '</svg>';
    return at(el, x - w / 2, null);
  };
}

function storyPage(T, z = 6, start = 200) {
  const W = innerWidth, H = innerHeight;
  if (!paperCache || paperCache.width !== W || paperCache.height !== H) {
    paperCache = document.createElement('canvas');
    paperCache.width = W; paperCache.height = H;
    storyPaper(paperCache.getContext('2d'), W, H);
  }
  const page = fx(back(), 'zsky');
  page.style.zIndex = z;
  page.innerHTML = '<canvas width="' + W + '" height="' + H + '"></canvas>';
  page.firstChild.getContext('2d').drawImage(paperCache, 0, 0);
  return appear(page, start, 1200, Math.max(0, T - start - 2400), 1000, 0.9);
}

/**
 * A painted sky: watercolour blotches in the given colours ('r,g,b' each) over the whole window,
 * so a smooth backdrop looks brushed on. Fades like a backdrop.
 */
function paintSky(colors, start, fadeIn, hold, fadeOut, peak = 1, n = 40, layer = back()) {
  const sky = fx(layer, 'zsky');
  sky.innerHTML = '<canvas width="' + innerWidth + '" height="' + innerHeight + '"></canvas>';
  storyWash(sky.firstChild.getContext('2d'), innerWidth, innerHeight, colors, n);
  return appear(sky, start, fadeIn, hold, fadeOut, peak);
}

/** A see-through colour over the whole page. style 'pulse' fades out from peak; 'flick' flickers. */
function tint(layer, color, style = 'pulse', peak = 0.5, life = 1000) {
  return fx(layer, 'tint ' + style, { '--c': color, '--peak': peak, '--life': ms(life) });
}
const flash = (color, peak = 0.8, life = 600) => tint(front(), color, 'pulse', peak, life);

/** One particle: a dot (or a character, with text) that fades in at x, y and drifts by dx, dy.
    Options: s size, c colour, life, delay, dx, dy, spin, s0/s1 start and end scale, op peak
    opacity, g glow, fall (falls like it has weight), cls (extra classes for its shape).
    Plain particles are drawn by the particle engine (particles.js), with real glow and
    trails; it returns null for those. Text, pictures and special shapes stay page elements. */
function bit(layer, x, y, o = {}, text = '') {
  if (Sparks.add(layer, x, y, o, text)) return null;
  const el = fx(layer, 'bit' + (text ? ' t' : '') + (o.shape ? ' shape' : '') + (o.fall ? ' fall' : '') + (o.cls ? ' ' + o.cls : ''), {
    '--s': px(o.s ?? 6), '--c': o.c ?? '#fff', '--life': ms(o.life ?? 1600), '--delay': ms(o.delay ?? 0),
    '--dx': px(o.dx ?? 0), '--dy': px(o.dy ?? 0), '--spin': (o.spin ?? 0) + 'deg',
    '--s0': o.s0 ?? 0.6, '--s1': o.s1 ?? 1, '--op': o.op ?? 1, '--g': px(o.g ?? 6),
  }, text);
  if (o.shape) el.innerHTML = SHAPES[o.shape];   // a little picture from art.js instead of a dot
  return at(el, x, y);
}
/** n particles: make(i) returns { x, y, ...bit options }; text may be a string or a function of i. */
function spray(layer, n, make, text = '') {
  for (let i = 0; i < n; i++) {
    const o = make(i);
    bit(layer, o.x, o.y, o, typeof text === 'function' ? text(i) : text);
  }
}

/**
 * Like spray, but builds the particles in a few batches spread over `over` ms instead of all in
 * one go. Making hundreds of page elements at once (text particles such as runes, petals and
 * stars, which the particle engine can't draw) stalls the page for a moment, right when a
 * climax should be smoothest. Each particle keeps the delay make(i) gives it, counted from now.
 */
function sprayIn(layer, n, over, make, text = '', batches = 6) {
  const per = Math.ceil(n / batches), step = over / batches;
  for (let b = 0; b < batches; b++) {
    later(b * step, () => {
      for (let i = b * per; i < Math.min(n, (b + 1) * per); i++) {
        const o = make(i);
        o.delay = Math.max(0, (o.delay ?? 0) - b * step);
        bit(layer, o.x, o.y, o, typeof text === 'function' ? text(i) : text);
      }
    });
  }
}

/** Shakes the card and both effect layers: amp px at first, dying away over dur ms. */
function quake(amp, dur = 600, start = 0) {
  run(start, dur, t => {
    const a = amp * (1 - t) ** 1.5;
    const shift = t < 1 ? px(rand(-a, a)) + ' ' + px(rand(-a, a)) : '';
    for (const el of [resultCard(), back(), front()]) el.style.translate = shift;
  });
}

/** An expanding ring (a shockwave) at x, y. */
function ring(layer, x, y, o = {}) {
  return at(fx(layer, 'ring', { '--c': o.c ?? '#fff', '--to': o.to ?? 20, '--life': ms(o.life ?? 1200),
                                '--delay': ms(o.delay ?? 0), '--w': px(o.w ?? 4) }), x, y);
}

/** A soft round glow that swells and fades at x, y. */
function glow(layer, x, y, o = {}) {
  return at(fx(layer, 'glow', { '--c': o.c ?? '#fff', '--s': px(o.s ?? 300), '--life': ms(o.life ?? 1500),
                                '--delay': ms(o.delay ?? 0), '--peak': o.peak ?? 1 }), x, y);
}

/** Slowly turning light rays from x, y: c is the ray colour, size the diameter. */
function rays(layer, x, y, o = {}) {
  return at(fx(layer, 'rays' + (o.cls ? ' ' + o.cls : ''), {
    '--c': o.c ?? 'rgba(255, 220, 140, .5)', '--size': px(o.size ?? 1600), '--life': ms(o.life ?? 4000),
    '--delay': ms(o.delay ?? 0), '--spin': (o.spin ?? 30) + 'deg', '--a': (o.ray ?? 6) + 'deg', '--b': (o.gap ?? 18) + 'deg',
  }), x, y);
}

/** A big title over the middle of the card (or at x, y), held for life ms. */
function title(text, cls, start, life, x = null, y = null) {
  later(start, () => {
    const c = cardCenter();
    at(fx(front(), 'title ' + cls, { '--life': ms(life) }, text), x ?? c.x, y ?? c.y);
  });
}

/** A line of text just above the card, like a narrator. */
function caption(text, cls, start, life) {
  later(start, () => fx(resultCard(), 'caption ' + cls, { '--life': ms(life) }, text));
}

/** Fireworks: a burst of n sparks at x, y (colour 'rainbow' for every colour). */
function firework(x, y, color, n = 50, reach = 170, start = 0) {
  later(start, () => {
    glow(front(), x, y, { c: color === 'rainbow' ? '#fff' : color, s: 160, life: 600 });
    spray(front(), n, i => {
      const a = (i / n) * 2 * Math.PI + rand(-0.08, 0.08), d = reach * rand(0.7, 1);
      return { x, y, dx: Math.cos(a) * d, dy: Math.sin(a) * d + 50, s: rand(3, 6), life: rand(1100, 1700),
               c: color === 'rainbow' ? hue() : color, fall: true, s0: 1, s1: 0.3, g: 8 };
    });
  });
}

/** The roll's characters as separate spans, so effects can move each digit. */
function digits() {
  const number = fxPart('number');
  if (!number.querySelector('.dg')) {
    number.replaceChildren(...[...number.textContent].map(ch => {
      const span = document.createElement('span');
      span.className = 'dg';
      span.textContent = ch;
      return span;
    }));
  }
  return [...number.querySelectorAll('.dg')];
}

/** Where the number's digits are on the card, in pixels from the card's corner. */
function numberBox() {
  const range = document.createRange();
  range.selectNodeContents(fxPart('number'));
  const b = range.getBoundingClientRect(), card = resultCard().getBoundingClientRect();
  return { x: b.left - card.left, y: b.top - card.top, w: b.width, h: b.height };
}

/** An SVG element with attributes, for lightning, cracks and lava. */
function svg(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  return el;
}

/** A jagged line from (x1, y1) to (x2, y2), as SVG path data: lightning, cracks and lava. */
function jagged(x1, y1, x2, y2, steps, wobble) {
  let d = 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1);
  const points = [[x1, y1]];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t + rand(-wobble, wobble);
    const y = y1 + (y2 - y1) * t + rand(-wobble, wobble) * 0.4;
    points.push([x, y]);
    d += ' L' + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  points.push([x2, y2]);
  return { d: d + ' L' + x2.toFixed(1) + ' ' + y2.toFixed(1), points };
}

/** A whole-window SVG in a layer, sized in pixels. */
function screenSvg(layer, className) {
  const el = svg('svg', { class: 'fx ' + className, viewBox: '0 0 ' + innerWidth + ' ' + innerHeight });
  layer.appendChild(el);
  return el;
}

/** Cracks running out from x, y in every direction ('lava' or 'rift' style). */
function cracks(layer, cls, x, y, n, reach, startMs = 0, spread = 600) {
  const s = screenSvg(layer, cls);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI + rand(-0.2, 0.2), len = rand(reach * 0.5, reach);
    s.appendChild(svg('path', { pathLength: 1, style: '--delay:' + ms(startMs + rand(0, spread)),
      d: jagged(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 14, 30).d }));
  }
  return s;
}

/** A circle of runes behind the card: magic circles, hexes and the zodiac. */
function runeCircle(color, size, glyphs, peak = 0.9, life = 3.6, delay = 0, story = false) {
  const c = cardCenter();
  const el = at(fx(back(), 'magic' + (story ? ' story' : ''), { '--c': color, '--size': px(size), '--peak': peak, '--life': ms(life * 1000),
                                      '--delay': ms(delay) }), c.x, c.y);
  const ring = [...glyphs].map((g, i, all) =>
    '<text transform="rotate(' + (i * 360 / all.length) + ') translate(0 -86.5)">' + g + '\uFE0E</text>').join('');
  const triangle = r => [0, 120, 240].map(a => {
    const rad = (a - 90) * Math.PI / 180;
    return (r * Math.cos(rad)).toFixed(1) + ',' + (r * Math.sin(rad)).toFixed(1);
  }).join(' ');
  el.innerHTML = '<svg viewBox="-100 -100 200 200">'
      + '<g class="turn"><circle r="96" stroke-width=".9"/><circle r="80" stroke-width=".5"/>' + ring + '</g>'
      + '<g class="back"><circle r="62" stroke-width=".7" stroke-dasharray="3 2"/>'
      + '<polygon points="' + triangle(60) + '" stroke-width=".6"/>'
      + '<polygon points="' + triangle(60) + '" stroke-width=".6" transform="rotate(180)"/>'
      + '<circle r="30" stroke-width=".5"/></g></svg>';
  if (story) el.innerHTML = ART.storyRuneCircle(glyphs, color);   // painted: brushed rings, lettered runes
  return el;
}

/** Particles that start all around the edge of the window and fly into x, y. */
function gather(layer, n, x, y, start, spread, o = {}) {
  spray(layer, n, i => {
    const a = rand(0, 2 * Math.PI), d = Math.hypot(innerWidth, innerHeight) * rand(0.45, 0.7);
    return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, dx: -Math.cos(a) * d, dy: -Math.sin(a) * d,
             s: o.s ?? rand(4, 9), c: o.c ? o.c(i) : '#fff', life: o.life ?? rand(1200, 1800),
             delay: start + rand(0, spread), s0: 1, s1: 0.2, g: 10, cls: 'inward' };
  });
}

/** Lightning from the top of the window down onto the card, with branches. */
function strike(huge = false, story = false) {
  const c = cardCenter();
  const bolt = screenSvg(front(), 'bolt' + (huge ? ' huge' : '') + (story ? ' story' : ''));
  let art = '';
  for (let b = 0; b < (huge ? 2 : 1); b++) {
    const x0 = rand(innerWidth * 0.1, innerWidth * 0.9), main = jagged(x0, -10, c.x + rand(-c.width / 3, c.width / 3), c.top + 10, 14, 50);
    if (story) art += ART.storyBolt(main.points, huge ? 26 : 18);
    else bolt.appendChild(svg('path', { d: main.d }));
    for (let i = 0; i < 4; i++) {
      const [x, y] = main.points[Math.floor(rand(2, main.points.length - 3))], branch = jagged(x, y, x + rand(-160, 160), y + rand(60, 180), 5, 20);
      if (story) art += ART.storyBolt(branch.points, 9);
      else bolt.appendChild(svg('path', { class: 'branch', d: branch.d }));
    }
    // Storybook: no white-out over the page; the sky lights up where the bolt starts, and the card where it lands.
    if (story) { glow(back(), x0, 0, { c: 'rgba(190, 215, 255, .55)', s: 700, life: 500 }); glow(back(), c.x, c.top, { c: 'rgba(220, 235, 255, .7)', s: 360, life: 450 }); }
  }
  if (story) bolt.innerHTML = art;
  bolt.addEventListener('animationend', () => bolt.remove());
  if (!story) fx(front(), 'whiteout').addEventListener('animationend', e => e.target.remove());
  quake(huge ? 14 : 7, huge ? 900 : 450);
}

/** Two angel wings behind the card, unfolding. */
function wings(cls, life, tintColor = '#e9d3a4', story = false) {
  const c = cardCenter(), W = ART.WING, w = Math.min(c.width * 1.25, innerWidth * 0.5), h = w * W.h / W.w;
  const rootX = w * W.x / W.w, rootY = h * W.y / W.h;   // where the wing joins the back, in pixels
  for (const side of ['l', 'r']) {
    const wing = fx(back(), 'wing ' + cls + ' ' + side, { '--life': ms(life) });
    wing.innerHTML = story ? ART.storyWing(tintColor) : ART.wing(tintColor);   // storybook: painted, inked feathers
    Object.assign(wing.style, { width: px(w), height: px(h), top: px(c.top + c.height * 0.15 - rootY),
                                left: px(side === 'l' ? c.x - rootX + 6 : c.x - (w - rootX) - 6) });
  }
}

// ---------- Pictures ----------

// The pictures themselves (ART and SHAPES) are drawn in art.js.

const REMARKS = ['Whoa!', 'Nice!', 'Look at that!', 'Remarkable!', 'Wow!', 'Oh!', 'Did you see that?', 'Not bad!', 'Huh!'];
const SUBTITLES = ['It was a roll for the ages.', 'Somewhere, a crowd gasps.', 'And so it began...',
                   'No one saw it coming.', 'The odds never stood a chance.'];
const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
const ZODIAC = '♈♉♊♋♌♍♎♏♐♑♒♓♈♉♊♋♌♍♎♏♐♑♒♓';
// When Mythic's lightning strikes, in ms after landing (sound.js times its thunder to these).
const MYTHIC_STRIKES = [200, 900, 1500, 2300, 3000, 3700, 4700];

// ---------- Good tiers ----------

const TIER_FX = {
  // Noted (4 s): duly noted. A sticky note slaps onto the card's corner, a pen doodles a star on
  // it, and it peels off.
  Noted() {
    const note = fx(resultCard(), 'sticky story');
    note.innerHTML = ART.storyNote().replace('<svg ', '<svg class="note" ') + '<svg viewBox="0 0 40 40"><path pathLength="1" d="M20 7 L23.5 16 L33 16.5 L25.5 22.5 L28 32 L20 26.5 L12 32 L14.5 22.5 L7 16.5 L16.5 16 Z"/></svg>';
    move('nudge .5s ease-out .12s');
  },

  // Unusual (4.4 s): huh, that's odd. A big "?!" drops onto the top of the card and bounces,
  // the card tilts its head, and two of the digits swap places... then snap back.
  Unusual() {
    move('tilt 1.3s ease-in-out');
    fx(resultCard(), 'huh big story', {}, '?!');
    const ds = digits().filter(d => /\d/.test(d.textContent));
    if (ds.length >= 2) {
      const i = Math.floor(rand(0, ds.length - 1)), j = Math.min(ds.length - 1, i + 1 + Math.floor(rand(0, 3)));
      const dx = ds[j].offsetLeft - ds[i].offsetLeft;
      ds[i].style.setProperty('--sw', px(dx)); ds[i].style.setProperty('--arc', '-22px');
      ds[j].style.setProperty('--sw', px(-dx)); ds[j].style.setProperty('--arc', '22px');
      for (const d of [ds[i], ds[j]]) move('swap 1.5s ease-in-out .5s', d);
    }
  },

  // Curious (5 s): a closer look. A magnifying glass drifts across, each digit swells as it
  // passes, and question marks float up.
  Curious() {
    const b = numberBox(), left = resultCard().getBoundingClientRect().left;
    const lens = fx(resultCard(), 'lens story', { '--from': px(b.x - 30), '--to': px(b.x + b.w - 50) });
    lens.innerHTML = ART.storyLens();
    lens.style.top = px(b.y + b.h / 2 - 40);
    for (const d of digits()) {
      const r = d.getBoundingClientRect(), t = (r.left + r.width / 2 - left - b.x) / b.w;
      move('peer .55s ease-in-out ' + ms(250 + t * 1500), d);
    }
    spray(resultCard(), 4, i => ({ x: rand(10, 90) + '%', y: rand(10, 35) + '%', c: '#4dbcc6', s: rand(18, 26),
                                   dy: -50, dx: rand(-20, 20), life: 1300, delay: 300 + i * 380, g: 0, cls: 'inkq' }), '?');
  },

  // Scarce (5.6 s): a jump-scare. The lights cut out, and eyes open one by one all over the
  // dark page. They all blink together... and are gone. A beat of nothing, then a face lunges
  // out of the dark at the screen.
  Scarce() {
    const c = cardCenter();
    move('flicker .5s steps(1)');
    backdrop('#000', 0, 80, 2000, 500, 0.9);
    const eyes = [];
    for (let i = 0; i < 16; i++) {
      let x, y, tries = 0;
      do { x = rand(40, innerWidth - 40); y = rand(30, innerHeight - 30); }   // anywhere but on the card
      while (tries++ < 40 && x > c.left - 50 && x < c.right + 50 && y > c.top - 30 && y < c.bottom + 30);
      const pair = at(fx(back(), 'eyes stare story' + (Math.random() < 0.3 ? ' red' : ''),
                         { '--delay': ms(250 + i * 55), '--k': rand(0.6, 1.5).toFixed(2) }), x, y);
      pair.append(document.createElement('i'), document.createElement('i'));
      eyes.push(pair);
    }
    later(1300, () => eyes.forEach(pair => pair.classList.add('wink')));
    later(1750, () => eyes.forEach(pair => pair.classList.add('gone')));
    later(2050, () => {
      at(fx(front(), 'ghoul story'), c.x, c.y).innerHTML = ART.storyGhoul();
      glow(back(), c.x, c.y, { c: 'rgba(255,255,255,.8)', s: Math.max(c.width, c.height) * 1.8, life: 300, peak: 0.6 });
      move('startle .7s ease-out');
      quake(9, 500);
    });
  },

  // Rare (6.4 s): a gem. It rises out of the card and splits light into a rainbow fan, the card
  // catches the light, and stars twinkle.
  Rare() {
    move('gleam 1.6s ease-out');
    fx(resultCard(), 'fx-clip glint');
    const c = cardCenter();
    at(fx(resultCard(), 'gem story'), '50%', '0%').innerHTML = ART.storyGem();
    ['#ff5c5c', '#ffb347', '#ffe85a', '#5cff9d', '#5cc8ff', '#8c7bff', '#ff6bd6'].forEach((col, i) =>
      at(fx(back(), 'prism', { '--c': col, '--a': (-54 + i * 18) + 'deg', '--delay': ms(450 + i * 50) }), c.x, c.top - 20));
    spray(resultCard(), 9, i => ({ x: rand(5, 95) + '%', y: rand(10, 90) + '%', c: '#9ab8ff', s: 22, delay: 300 + i * 220,
                                   life: 1100, spin: 180, g: 0, shape: 'sstar', cls: 'pop inked' }));
  },

  // Prized (7.2 s): first prize. A gold glow opens behind the card, a big rosette drops onto
  // it, swings and pins itself to the corner, confetti cannons fire from both corners of the
  // page, confetti rains down, and a shine runs across the card.
  Prized() {
    const c = cardCenter();
    move('gleam 1.8s ease-out .35s');
    glow(back(), c.x, c.y, { c: '#ffd23f', s: Math.max(c.width, c.height) * 2.4, life: 2800, peak: 0.5 });
    const card = resultCard();
    const rosette = fx(card, 'rosette big', { '--to-x': px(card.offsetWidth / 2 - 14), '--to-y': px(-card.offsetHeight / 2 + 4) });
    rosette.innerHTML = ART.storyRosette();
    // A painted trophy rises behind the card.
    at(fx(back(), 'trophy', { '--s': px(Math.min(220, c.height * 0.9)) }), c.x, c.top + 20).innerHTML = ART.storyTrophy();
    const colours = ['#ffd23f', '#5c8dff', '#ff5c8a', '#fff', '#5cff9d', '#ffb347'];
    // The rosette lands: a pop of confetti out of it.
    later(380, () => spray(front(), 40, () => {
      const a = rand(0, 2 * Math.PI), d = rand(60, 220);
      return { x: c.x, y: c.y, dx: Math.cos(a) * d, dy: Math.sin(a) * d + 80, c: pick(colours), s: rand(7, 11),
               spin: rand(-720, 720), life: rand(1300, 2000), fall: true, cls: 'confetti', s0: 1 };
    }));
    // Confetti cannons from both bottom corners of the page, twice.
    for (const [when, n] of [[500, 60], [1200, 45]]) {
      later(when, () => {
        for (const side of [-1, 1]) {
          const x = side < 0 ? 10 : innerWidth - 10;
          spray(front(), n, () => ({ x, y: innerHeight + 10, dx: -side * rand(60, innerWidth * 0.5), dy: -rand(0.45, 0.95) * innerHeight,
                                     c: pick(colours), s: rand(7, 12), spin: rand(-900, 900), life: rand(1400, 2000), cls: 'confetti', s0: 1 }));
        }
      });
    }
    // Then it rains down over the whole page.
    later(1000, () => spray(front(), 70, () => ({ x: rand(0, innerWidth), y: -20, dx: rand(-60, 60), dy: innerHeight * rand(0.7, 1.05),
      c: pick(colours), s: rand(6, 10), spin: rand(-720, 720), life: rand(1800, 2400), delay: rand(0, 300), cls: 'confetti', s0: 1 })));
    later(900, () => fx(card, 'fx-clip shine'));
  },

  // Remarkable (8 s): everyone remarks on it. The lights go down, a crowd rises along the bottom
  // of the page in three rows, backlit, heads bobbing; phones go up and camera flashes from them
  // light up the whole page, bystanders chime in all around, and the card nods along.
  Remarkable() {
    move('nod .6s ease-out, nod .6s ease-out 1.6s');
    backdrop('linear-gradient(to top, #3a4060 0%, #1a1e2c 26%, #06080d 55%)', 0, 300, 3000, 600, 0.75);
    paintSky(['40,50,90', '70,80,120', '20,24,40', '90,90,140'], 0, 300, 3000, 600, 0.6, 26);
    storyPage(FX_MS.Remarkable, 6, 0);
    // The crowd: rows further back are smaller, higher and hazier. A pale copy of each person,
    // nudged up, peeks out above them: the light behind the crowd catching heads and shoulders.
    const crowd = screenSvg(back(), 'crowd story');
    crowd.style.setProperty('--life', ms(7200));
    const phones = [];
    const rows = [
      { base: 0.8, r: [8, 11], step: [24, 34], fill: '#4a4a6a', rim: 0.2, phone: 0.12 },
      { base: 0.87, r: [12, 16], step: [34, 48], fill: '#34344e', rim: 0.4, phone: 0.22 },
      { base: 0.95, r: [18, 24], step: [50, 70], fill: '#221e34', rim: 0.65, phone: 0.3 },
    ];
    const H = innerHeight;
    for (const row of rows) {
      for (let x = rand(-30, 0); x < innerWidth + 40; x += rand(...row.step)) {
        const r = rand(...row.r), y = H * row.base + rand(-6, 6);
        const shape = 'M' + (x - 2.2 * r) + ' ' + H + ' L' + (x - 2.2 * r) + ' ' + (y + 2.4 * r) + ' Q' + (x - 2.1 * r) + ' ' + (y + 1.1 * r) + ' '
          + (x - 0.5 * r) + ' ' + (y + 0.9 * r) + ' L' + (x + 0.5 * r) + ' ' + (y + 0.9 * r) + ' Q' + (x + 2.1 * r) + ' ' + (y + 1.1 * r) + ' '
          + (x + 2.2 * r) + ' ' + (y + 2.4 * r) + ' L' + (x + 2.2 * r) + ' ' + H + ' Z';
        const person = svg('g', { class: 'person', style: '--b:' + rand(0.45, 0.8).toFixed(2) + 's;--p:' + rand(0, 1).toFixed(2) });
        const rim = svg('g', { fill: '#c4cef0', opacity: row.rim, transform: 'translate(' + rand(-1, 1).toFixed(1) + ' -2)' });
        rim.append(svg('path', { d: shape }), svg('circle', { cx: x, cy: y, r: r + 0.5 }));
        const body = svg('g', { fill: row.fill });
        body.append(svg('path', { d: shape }), svg('circle', { cx: x, cy: y, r }));
        person.append(rim, body);
        if (Math.random() < row.phone) {
          // An arm up, holding a phone with a lit screen.
          const side = pick([-1, 1]), hx = x + side * 1.7 * r, hy = y - 2.3 * r, delay = rand(0, 2400);
          const arm = svg('g', { class: 'phone', style: '--from:' + px(r * 5) + ';--delay:' + ms(delay) });
          arm.append(
            svg('path', { d: 'M' + (x + side * 1.4 * r) + ' ' + (y + 1.6 * r) + ' Q' + (x + side * 2.1 * r) + ' ' + (y - 0.2 * r) + ' ' + hx + ' ' + hy,
                          stroke: row.fill, 'stroke-width': r * 0.55, 'stroke-linecap': 'round', fill: 'none' }),
            svg('rect', { x: hx - r * 0.38, y: hy - r * 1.05, width: r * 0.76, height: r * 1.25, rx: r * 0.12, fill: '#1a1d24' }),
            svg('rect', { x: hx - r * 0.3, y: hy - r * 0.95, width: r * 0.6, height: r * 1.0, rx: r * 0.08, fill: '#bcd4ff', opacity: 0.85 }));
          person.append(arm);
          phones.push({ x: hx, y: hy - r * 0.5, at: delay + 300 });
        }
        crowd.append(person);
      }
    }
    const spots = [['4%', '-6%'], ['62%', '-8%'], ['68%', '40%'], ['4%', '50%'], ['34%', '82%'], ['70%', '80%']];
    const words = shuffle(REMARKS);
    shuffle(spots).slice(0, 4).forEach(([left, top], i) =>
      at(fx(resultCard(), 'remark story', { '--delay': ms(i * 330) }, words[i]), left, top));
    // More voices from around the page, away from the card.
    const c = cardCenter();
    [[0.12, 0.22], [0.82, 0.3], [0.1, 0.62], [0.86, 0.66]].forEach(([fxp, fyp], i) => {
      const x = innerWidth * fxp, y = innerHeight * fyp;
      if (x > c.left - 60 && x < c.right + 60) return;
      at(fx(front(), 'remark story', { '--delay': ms(500 + i * 380) }, words[(i + 4) % words.length]), x, y);
    });
    // Camera flashes, each from a phone that is up: it lights up the page.
    for (let i = 0; i < 14; i++) {
      const when = 300 + i * 230 + rand(0, 120);
      later(when, () => {
        const up = phones.filter(p => p.at <= when);
        const from = up.length ? pick(up) : { x: rand(0, innerWidth), y: H * rand(0.75, 0.9) };
        glow(back(), c.x, c.y, { c: 'rgba(255,255,255,.7)', s: Math.max(c.width, c.height) * rand(1.3, 1.8), life: 260, peak: rand(0.25, 0.45) });
        glow(front(), from.x, from.y, { c: '#fff', s: rand(160, 260), life: 380 });
        spray(front(), 6, () => ({ x: from.x, y: from.y, dx: rand(-40, 40), dy: rand(-40, 40), c: '#fff', s: rand(3, 5), life: 420, g: 10, cls: 'pop' }));
      });
    }
  },

  // Dazzling (9 s): the lights go down and a disco ball drops in above the card. Spots of
  // coloured light sweep the whole page, sparkles pop on the card, and it shines.
  Dazzling() {
    const c = cardCenter(), T = FX_MS.Dazzling;
    backdrop('#0b0a14', 0, 400, T - 1300, 700, 0.6);
    paintSky(['50,20,80', '90,30,110', '20,10,40', '110,50,140'], 0, 400, T - 1300, 700, 0.7, 28);
    storyPage(T, 6, 0);
    const ball = at(fx(back(), 'disco story', { '--life': ms(T - 200) }), c.x, Math.max(70, c.top - 80));
    const spots = at(fx(back(), 'discospots', { '--life': ms(T - 400) }), c.x, Math.max(70, c.top - 80));
    const far = Math.hypot(innerWidth, innerHeight) * 0.6;
    for (let i = 0; i < 34; i++) {
      const spot = document.createElement('i');
      spot.style.setProperty('--c', pick(['#ff6bd6', '#5cc8ff', '#ffd23f', '#9dff7a', '#c58bff', '#fff']));
      spot.style.transform = 'rotate(' + rand(0, 360) + 'deg) translateY(' + px(rand(90, far)) + ')';
      spots.appendChild(spot);
    }
    ball.innerHTML = '<div class="spin">' + ART.storyDisco() + '</div>';
    later(700, () => move('gleam 1.4s ease-out, gleam 1.4s ease-out 1.6s, gleam 1.2s ease-out 3s'));
    spray(back(), 18, i => ({ x: c.x + rand(-c.width * 0.8, c.width * 0.8), y: c.y + rand(-c.height, c.height), c: pick(['#e6dcff', '#fff', '#ffd6f4']),
                              s: rand(16, 28), delay: 600 + i * 190, life: 1000, spin: 180, g: 0, shape: 'sstar', cls: 'pop inked' }));
  },

  // Exceptional (10 s): the program can't cope. An exception is thrown, the whole screen tears
  // and glitches, error toasts pile up, the page crashes to a blue screen for a moment, and
  // finally it's handled.
  Exceptional(roll) {
    const box = fx(resultCard(), 'exception story', {}, '⚠ Uncaught ExceptionalRollException');
    for (const line of ['    at Luck.beat(odds = ' + oneIn(roll.oneIn) + ')', '    at RarityRoller.roll(index.html)']) {
      const small = document.createElement('small');
      small.textContent = line;
      box.appendChild(small);
    }
    later(350, () => { move('glitch .45s steps(1) 3', fxPart('number')); move('glitchcard .45s steps(1) 3'); });
    // The whole screen tears: everything jumps sideways in steps, twice.
    for (const [start, dur] of [[350, 700], [1500, 500]]) {
      run(start, dur, t => {
        const shift = t < 1 && Math.random() < 0.6 ? px(pick([-1, 1]) * rand(6, 22)) + ' 0' : '';
        for (const el of [resultCard(), back(), front()]) el.style.translate = shift;
      });
    }
    later(300, () => fx(front(), 'scanlines'));
    for (let i = 0; i < 24; i++) {
      later(300 + i * 110 + rand(0, 80), () => {
        const band = fx(front(), 'band' + (Math.random() < 0.35 ? ' thick' : ''));
        Object.assign(band.style, { top: px(rand(0, innerHeight)), height: px(rand(6, 70)) });
      });
    }
    ['⚠ ExceptionalRollException', '⚠ OddsOverflowError', '⚠ LuckOutOfBoundsException'].forEach((text, i) =>
      later(900 + i * 420, () => fx(front(), 'toast story', { '--i': i }, text)));
    // A blue screen, just for a moment.
    later(2300, () => {
      const crash = fx(front(), 'bsod story', {}, ':(');
      const note = document.createElement('small');
      note.textContent = 'Your roll ran into a problem: it was too exceptional. Collecting luck... 100% complete';
      crash.appendChild(note);
    });
    later(3300, () => fx(resultCard(), 'handled', {}, '✓ Exception handled: it was just that good'));
    // The cause: painted bugs scuttle out across the card and away.
    const beetle = ART.storyBeetle();
    [[400, 1], [1100, -1], [1900, 1]].forEach(([when, dir]) => later(when, () => {
      const c = cardCenter(), bug = fx(front(), 'beetle');
      bug.innerHTML = beetle;
      const y0 = c.top + rand(c.height * 0.2, c.height * 0.8), y1 = c.top + rand(c.height * 0.2, c.height * 0.8);
      run(0, 1800, t => {
        const x = dir > 0 ? c.left - 60 + t * (c.width + 120) : c.right + 60 - t * (c.width + 120), y = y0 + (y1 - y0) * t + Math.sin(t * 14) * 10;
        at(bug, x, y);
        bug.style.transform = 'translate(-50%, -50%) rotate(' + (dir > 0 ? 90 : -90) + 'deg)';
        if (t === 1) bug.remove();
      });
    }));
  },

  // Majestic (11.2 s): a royal coronation. Velvet curtains open on the card and a red carpet rolls
  // up to it. Two heralds' trumpets with fleur-de-lis banners rise and sound the call, a crown is
  // lowered onto the card, a gold portrait frame snaps round it, and a royal salute of purple
  // and gold fireworks goes up as gold glitter falls.
  Majestic() {
    const c = cardCenter(), T = FX_MS.Majestic;
    paintSky(['70,20,110', '110,40,140', '30,8,50', '150,70,160'], 0, 500, T - 1300, 800, 0.9, 30);
    storyPage(T);
    const curtain = ART.storyCurtain();
    fx(front(), 'curtain story l').innerHTML = curtain;
    fx(front(), 'curtain story r').innerHTML = curtain;
    // The red carpet, wider as it comes towards us, unrolls from the bottom of the page.
    later(500, () => {
      const carpet = screenSvg(back(), 'carpet story'), top = c.bottom - 8, tw = c.width * 0.36, bw = Math.max(c.width * 1.15, 300);
      carpet.style.setProperty('--out', ms(T - 1500));
      const edge = (k, d) => 'M' + (c.x + k * tw / 2) + ' ' + top + ' L' + (c.x + k * bw / 2) + ' ' + (innerHeight + 4);
      carpet.appendChild(svg('path', { class: 'rug', d: 'M' + (c.x - tw / 2) + ' ' + top + ' L' + (c.x + tw / 2) + ' ' + top
        + ' L' + (c.x + bw / 2) + ' ' + (innerHeight + 4) + ' L' + (c.x - bw / 2) + ' ' + (innerHeight + 4) + ' Z' }));
      for (const k of [-1, 1]) carpet.appendChild(svg('path', { class: 'trim', d: edge(k * 0.92) }));
    });
    // The trumpets rise either side of the card and sound the call.
    const tw = Math.min(230, Math.max(130, (innerWidth - c.width) / 2));
    later(900, () => {
      for (const side of ['l', 'r']) {
        const k = side === 'l' ? -1 : 1;
        at(fx(back(), 'trumpet ' + side, { '--w': px(tw) }), c.x + k * (c.width / 2 + tw * 0.32), c.top + 24).innerHTML = ART.storyTrumpet();
      }
    });
    // The crown is lowered from above and settles on the top of the card.
    later(1600, () => {
      at(fx(front(), 'crown-drop', { '--drop': px(-(c.top + 140)), '--out': ms(T - 1600 - 600) }), c.x, c.top + 16).innerHTML = ART.storyCrown();
    });
    later(2450, () => {
      move('gleam 1.4s ease-out');
      ring(front(), c.x, c.top, { c: '#ffd23f', to: 6, life: 700 });
      spray(front(), 24, () => { const a = rand(Math.PI, 2 * Math.PI), d = rand(40, 110);
        return { x: c.x, y: c.top - 20, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(2, 4), c: '#fff3b0', life: rand(600, 1000), g: 10 }; });
    });
    // A gold portrait frame snaps round the card.
    later(2650, () => {
      const frame = fx(resultCard(), 'royal-frame', { '--out': ms(T - 2650 - 700) });
      for (const corner of ['tl', 'tr', 'bl', 'br']) frame.appendChild(fx(frame, 'jewel ' + corner, {}, '❖'));
    });
    // The royal salute.
    [[0.22, 0.18, '#ffd23f'], [0.78, 0.16, '#b06bff'], [0.36, 0.08, '#b06bff'], [0.64, 0.1, '#ffd23f'], [0.5, 0.05, '#fff3b0']]
      .forEach(([fxX, fxY, color], i) => firework(innerWidth * fxX, Math.max(30, c.top * fxY * 3), color, 60, 190, 3000 + i * 260));
    spray(back(), 90, () => ({ x: rand(0, innerWidth), y: -10, dy: rand(innerHeight * 0.6, innerHeight), dx: rand(-40, 40),
                               s: rand(2, 5), c: pick(['#ffd86b', '#fff2b0', '#ffb000']), life: rand(2200, 3400),
                               delay: rand(3000, 4300), fall: true, g: 6, s0: 1 }));
    caption('Long live the roll!', 'royal', 3500, 1900);
  },

  // Epic (12.6 s): an epic film, in two beats. Beat 1: widescreen bars, lens flares, a huge
  // movie-title "EPIC" with a subtitle, light drifting in the air, sparks, and the camera pushes
  // in. Beat 2: the closing credits roll up between the bars (starring the roll), and a last
  // great lens flare sweeps across before the bars open.
  Epic(roll) {
    const c = cardCenter(), T = FX_MS.Epic, W = innerWidth, H = innerHeight;
    // An epic vista: a painted dawn sky, and a sun rising behind three ranges of inked mountains.
    paintSky(['70,40,110', '200,110,90', '40,24,70', '240,170,100'], 0, 600, T - 1600, 900, 0.95, 32);
    storyPage(T);
    const sun = at(fx(back(), 'epicsun', { '--s': px(Math.min(W, H) * 0.45), '--life': ms(T - 600) }), Math.min(W - 80, c.right + Math.max(60, (W - c.right) * 0.5)), H * 0.6);
    sun.innerHTML = ART.storySun(400);
    const vista = fx(back(), 'storyhills');
    vista.innerHTML = ART.storyHills(W, H, [{ y: H * 0.62, rise: H * 0.22, color: '#7a5a8a', inkOp: 0.5 }, { y: H * 0.78, rise: H * 0.16, color: '#5a3a6a', inkOp: 0.7 },
      { y: H * 0.93, rise: H * 0.1, color: '#3a2448' }]);
    vista.firstChild.style.position = 'absolute';
    vista.firstChild.style.inset = '0';
    appear(vista, 0, 900, T - 1800, 900);
    glow(back(), c.x, c.y, { c: 'rgba(255,240,220,.9)', s: Math.max(c.width, c.height) * 2, life: 600, peak: 0.7 });
    fx(front(), 'letterbox top');
    fx(front(), 'letterbox bottom', {}, pick(SUBTITLES));
    fx(front(), 'shade');
    const flare = (big) => {
      at(fx(front(), 'flare' + (big ? ' big' : '')), 0, c.y);
      for (let i = 0; i < (big ? 7 : 4); i++) {
        at(fx(front(), 'flare-dot', { '--s': px(rand(30, big ? 140 : 90)), '--dx': px(rand(-260, 260)), '--delay': ms(150 + i * 80) }),
           c.x + rand(-160, 160), c.y + rand(-20, 20));
      }
    };
    for (const when of [100, 2600]) later(when, () => flare(false));
    title('EPIC', 'film', 300, 3500);
    burst(colors.Epic, 40, 1.2);
    spray(back(), 70, () => ({ x: rand(0, innerWidth), y: rand(innerHeight * 0.15, innerHeight), dx: rand(-60, 60),
                               dy: -rand(80, 260), s: 6, c: '#eadcff', life: rand(1800, 3000), delay: rand(0, 3600), g: 12 }));
    move('pushin 5.8s ease-in-out');
    // Beat 2: the credits, on both sides of the card if there is room, or over it if not.
    later(3700, () => {
      const lines = [['DIRECTED BY', 'Pure Luck'], ['STARRING', roll.display], ['WITH', 'The Random Number Generator'],
                     ['MUSIC BY', 'Two Dice and a Coin'], ['FILMED ON LOCATION', 'In Your Browser'], ['', 'No numbers were harmed']];
      const room = c.left;
      const columns = room > 190 ? [room / 2, innerWidth - room / 2] : [c.x];
      columns.forEach((x, k) => {
        const column = at(fx(front(), 'credits' + (columns.length === 1 ? ' over' : ''), { '--h': px(innerHeight) }), x, innerHeight);
        for (const [role, name] of lines.filter((_, i) => columns.length === 1 || i % 2 === k)) {
          const entry = column.appendChild(document.createElement('div'));
          entry.appendChild(document.createElement('small')).textContent = role;
          entry.appendChild(document.createElement('b')).textContent = name;
        }
      });
    });
    later(5300, () => { flare(true); glow(back(), c.x, c.y, { c: 'rgba(239,228,255,.95)', s: Math.max(W, H) * 0.7, life: 900, peak: 0.8 }); });
  },

  // Heroic (14.2 s): a comic-book hero. The page turns into a comic panel, the card lands with a
  // shake, and three huge sound effects go off: KA-POW!, WHAM!, BOOM!
  Heroic() {
    const c = cardCenter(), T = FX_MS.Heroic;
    backdrop('radial-gradient(ellipse at 50% 45%, #ffcf3f, #e0457b 75%)', 0, 200, 6200, 700, 0.85);   // bright comic colours under the paint
    paintSky(['255,220,90', '240,110,130', '255,170,70', '220,80,130'], 0, 200, 6200, 700, 0.8, 30);
    storyPage(T, 6, 0);
    backdrop('radial-gradient(circle, rgba(34,26,46,.3) 1.3px, transparent 1.8px) 0 0 / 11px 11px', 0, 200, 6200, 700, 0.6);   // printed dots over the paint
    fx(front(), 'panel-frame story');
    move('land .7s cubic-bezier(.3, .7, .4, 1)');
    // The card is the hero: a cape unfurls behind it.
    const cape = at(fx(back(), 'cape', { '--w': px(c.width * 0.95), '--life': ms(T - 900) }), c.x, c.top + 10);
    cape.innerHTML = ART.storyCape(pick(['#c4203a', '#2a5ac4', '#7a2ac4']));
    at(fx(back(), 'speedlines'), c.x, c.y);
    quake(7, 500, 300);
    for (const [side, spot, dx] of [['left', '4%', -34], ['left', '24%', -14], ['right', '4%', 34], ['right', '24%', 14]]) {
      fx(resultCard(), 'puff', { '--dx': px(dx) }).style[side] = spot;
    }
    const words = [['KA-POW!', 300, c.x + c.width * 0.42, c.top + 10, '#ffd23f', -12],
                   ['WHAM!', 2000, c.x - c.width * 0.45, c.y + 20, '#5cc8ff', 10],
                   ['BOOM!', 3700, c.x + c.width * 0.1, c.bottom + 40, '#ff5c5c', -6]];
    for (const [word, when, x, y, color, tiltDeg] of words) {
      later(when, () => {
        at(fx(back(), 'starburst story', { '--c': color }), x, y).innerHTML = ART.storyBurst(color);
        at(fx(front(), 'kapow story', { '--c': color, '--tilt': tiltDeg + 'deg' }, word), x, y);
        burst(color, 30, 1.1);
        if (when > 300) quake(5, 350);
      });
    }
    fx(resultCard(), 'comic story', {}, pick(['MEANWHILE, A HERO ROLLS...', 'THIS LOOKS LIKE A JOB FOR LUCK!', 'WITH GREAT ROLLS...']));
    later(5000, () => at(fx(front(), 'comic bottom story', {}, 'TO BE CONTINUED...!'), c.x, innerHeight - 70));
  },

  // Storied (15.8 s): the stuff of legend. A great book opens behind the card, pages flutter,
  // the legend writes itself above the card, and a quill signs underneath.
  Storied(roll) {
    const c = cardCenter(), T = FX_MS.Storied;
    paintSky(['90,60,30', '130,90,50', '40,26,12', '150,110,60'], 0, 600, T - 1300, 700, 0.9, 30);
    storyPage(T);
    const book = at(fx(back(), 'book'), c.x, c.y), bw = Math.min(innerWidth * 0.98, c.width * 2), bh = c.height * 1.5;
    Object.assign(book.style, { width: px(bw), height: px(bh) });
    book.innerHTML = ART.storyBook(bw, bh);
    // Loose pages blow across: each tumbles in 3D while its paper bends and flaps.
    for (let i = 0; i < 30; i++) {
      const size = rand(34, 58);
      const page = fx(back(), 'page story', { '--w': px(size), '--dx': px(innerWidth + 160), '--dy': px(rand(-200, 200)),
        '--rx': rand(-540, 540) + 'deg', '--ry': rand(-720, 720) + 'deg', '--rz': rand(-360, 360) + 'deg',
        '--flap': rand(0.35, 0.7).toFixed(2) + 's', '--life': ms(rand(2200, 3400)), '--delay': ms(rand(400, 4200)) });
      page.innerHTML = '<i></i>';
      at(page, -80, rand(innerHeight * 0.1, innerHeight * 0.85));
    }
    const line = 'On this day, ' + roll.display + ' was rolled, and the tale is told still.';
    const typed = at(fx(front(), 'typed'), c.x, c.top - 16);
    [...line].forEach((ch, i) => later(1200 + i * 45, () => { typed.textContent += ch; }));
    later(1200 + line.length * 45 + 300, () => {
      const ink = screenSvg(front(), 'ink');
      ink.appendChild(svg('path', { pathLength: 1, d: 'M' + (c.left + 20) + ' ' + (c.bottom + 26) + ' C' + (c.x - 60) + ' '
        + (c.bottom + 4) + ' ' + (c.x + 60) + ' ' + (c.bottom + 50) + ' ' + (c.right - 20) + ' ' + (c.bottom + 22) }));
      at(fx(front(), 'quill story', { '--dx': px(c.width - 40) }), c.left + 20, c.bottom + 26).innerHTML = ART.storyQuill();
    });
    later(5600, () => banner('Storied', false, 'storybook', 'STORIED!'));
  },

  // Fabled (17.8 s): a fairy tale. Night falls over a storybook castle, stars come out, a fairy
  // loops around the card leaving a trail of dust, and the tale begins and ends.
  Fabled() {
    const c = cardCenter(), T = FX_MS.Fabled;
    paintSky(['50,30,80', '80,50,110', '20,14,40', '110,70,130'], 0, 700, T - 1600, 800, 0.95, 32);
    storyPage(T);
    spray(back(), 50, () => ({ x: rand(0, innerWidth), y: rand(0, innerHeight * 0.7), s: rand(1.5, 3.5), c: '#fff6d8',
                               life: T - 600, delay: rand(200, 1800), op: rand(0.5, 1), g: 6, cls: 'starry' }));
    // The moon, up to the right: it lights the castle's right-hand walls and the mountains.
    glow(back(), innerWidth * 0.82, innerHeight * 0.16, { c: '#fff3c8', s: 260, life: T - 400, peak: 0.8 });
    appear(at(fx(back(), 'moon small story'), innerWidth * 0.82, innerHeight * 0.16), 300, 1500, T - 2600, 800).innerHTML = ART.storyMoon();
    // A fairy-tale tower on a hill, a cottage beside it and a winding path.
    const castle = fx(back(), 'castle story');
    castle.innerHTML = ART.storyTower();
    appear(castle, 500, 1500, T - 3000, 800);
    const mist = ART.storyMist();
    for (let i = 0; i < 5; i++) {
      const w = rand(500, 900);
      at(fx(back(), 'emist', { '--w': px(w), '--dx': px(rand(120, 300) * pick([-1, 1])), '--life': ms(rand(6000, 8000)), '--delay': ms(800 + i * 700) }),
         rand(-w / 2, innerWidth - w / 2), innerHeight * rand(0.55, 0.85)).innerHTML = mist;
    }
    const fairy = fx(front(), 'fairy story');
    fairy.innerHTML = ART.storyFairy();
    run(900, 5600, t => {
      const a = t * 4 * Math.PI - Math.PI / 2;
      const x = c.x + Math.cos(a) * (c.width / 2 + 50), y = c.y + Math.sin(2 * a) * (c.height / 2 + 30);
      at(fairy, x, y);
      if (Math.random() < 0.6) bit(back(), x, y, { s: rand(3, 6), c: pick(['#ffe9a8', '#ff9fe0', '#fff']), dy: rand(10, 50),
                                                  dx: rand(-15, 15), life: 1100, g: 8 });
      if (t === 1) fairy.remove();
    });
    caption('Once upon a roll...', 'story', 1000, 3400);
    later(3300, () => banner('Fabled', false, 'storybook', 'FABLED!'));
    caption('...and it was rolled happily ever after.', 'story', 5200, 3300);
    spray(back(), 100, () => ({ x: rand(0, innerWidth), y: rand(innerHeight * 0.3, innerHeight), dx: rand(-50, 50),
                                dy: -rand(120, 340), s: 5, c: '#ffe9a8', life: rand(2000, 3400), delay: rand(600, T - 3400), g: 10 }));
  },

  // Enchanted (20 s): under a spell, in two acts. Act 1: dusk in a glowing forest, fireflies
  // wander, and vines grow around the card and burst into flower. Act 2: a circle of light
  // glows under the card, petals rain down, and the spell goes off in a shower of sparkles.
  Enchanted() {
    const c = cardCenter(), T = FX_MS.Enchanted;
    paintSky(['40,16,50', '70,30,80', '14,24,20', '90,40,100'], 0, 700, T - 1700, 1000, 0.95, 34);
    storyPage(T);
    // A far row of painted trees across the page, hazy, then mist, then the near trees at the sides (one drawing, reused).
    const tree = ART.storyTree();
    appear(fx(back(), 'trees far story'), 0, 1600, T - 2800, 1000).innerHTML = tree.repeat(7);
    const mist = ART.storyMist();
    for (let i = 0; i < 4; i++) {
      const w = rand(500, 900);
      at(fx(back(), 'emist', { '--w': px(w), '--dx': px(rand(120, 300) * pick([-1, 1])), '--life': ms(rand(6000, 8000)), '--delay': ms(600 + i * 900) }),
         rand(-w / 2, innerWidth - w / 2), innerHeight * rand(0.6, 0.85)).innerHTML = mist;
    }
    for (const side of ['l', 'r']) appear(fx(back(), 'trees story ' + side), 0, 1200, T - 2400, 1000).innerHTML = tree + tree;
    // Glowing toadstools along the forest floor.
    const shrooms = [ART.storyMushroom('#e0507a'), ART.storyMushroom('#b06bff'), ART.storyMushroom('#ff9f40')];
    for (let i = 0; i < 9; i++) {
      at(fx(back(), 'toadstool', { '--s': px(rand(26, 46)), '--delay': ms(400 + i * 160) }), rand(0, innerWidth), innerHeight - rand(6, 40)).innerHTML = shrooms[i % 3];
    }
    for (const tree of document.querySelectorAll('#fx-back .trees svg')) tree.style.animationDelay = '-' + rand(0, 4).toFixed(1) + 's';
    spray(back(), 70, () => ({ x: rand(0, innerWidth), y: rand(innerHeight * 0.2, innerHeight), dx: rand(-90, 90), dy: rand(-90, 60),
                               s: rand(3, 6), c: '#d8ff7a', life: rand(3000, 5000), delay: rand(200, T - 5000), g: 12, cls: 'firefly' }));
    // Vines along every edge of the card, with flowers blooming on them.
    const w = resultCard().offsetWidth, h = resultCard().offsetHeight;
    const vines = svg('svg', { class: 'fx vines story', viewBox: '0 0 ' + w + ' ' + h });
    [[0, h, 0, 0], [0, 0, w, 0], [w, h, w, 0], [w, 0, 0, 0], [0, h, w, h]].forEach(([x1, y1, x2, y2], e) => {
      const len = Math.hypot(x2 - x1, y2 - y1), steps = Math.max(3, Math.round(len / 46));
      const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
      let d = 'M' + x1 + ' ' + y1;
      for (let i = 1; i <= steps; i++) {
        const t0 = (i - 0.5) / steps, t1 = i / steps, side = (i % 2 ? 1 : -1) * 14;
        d += ' Q' + (x1 + (x2 - x1) * t0 + nx * side).toFixed(1) + ' ' + (y1 + (y2 - y1) * t0 + ny * side).toFixed(1)
           + ' ' + (x1 + (x2 - x1) * t1).toFixed(1) + ' ' + (y1 + (y2 - y1) * t1).toFixed(1);
        if (Math.random() < 0.5) {
          const delay = 600 + e * 250 + t1 * 1200;
          bit(resultCard(), x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1, { s: 20, c: pick(['#ffb8ea', '#fff0a8', '#c9a8ff']),
              delay, life: T - 1500 - delay, spin: 120, g: 6, cls: 'bloom inked', shape: 'sflower' });
        }
      }
      vines.appendChild(svg('path', { d, pathLength: 1, class: 'vink', style: '--delay:' + ms(e * 250) }));   // ink under the green
      vines.appendChild(svg('path', { d, pathLength: 1, style: '--delay:' + ms(e * 250) }));
    });
    resultCard().appendChild(vines);
    move('gleam 2s ease-out .5s');
    // Act 2.
    later(4800, () => {
      at(fx(back(), 'spell-ring story'), c.x, c.bottom + 10);
      // A fairy ring of toadstools springs up round the circle of light.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 2 * Math.PI;
        at(fx(back(), 'toadstool', { '--s': px(rand(24, 34)), '--delay': ms(200 + i * 90) }), c.x + Math.cos(a) * 250, c.bottom + 4 + Math.sin(a) * 58).innerHTML = shrooms[i % 3];
      }
      caption('A spell is cast...', 'story', 0, 2600);
      sprayIn(back(), 90, 1800, () => ({ x: rand(-40, innerWidth + 40), y: -20, dx: rand(-120, 120), dy: innerHeight + 60,
                                          s: rand(12, 20), c: pick(['#ffb8ea', '#ff8fd0', '#ffd6f2']), spin: rand(-400, 400),
                                          life: rand(3000, 4500), delay: rand(0, 1800), g: 4, fall: true, s0: 1, shape: 'spetal', cls: 'inked' }));
    });
    later(7000, () => {
      glow(back(), c.x, c.y, { c: 'rgba(255,214,242,.9)', s: Math.max(c.width, c.height) * 2.4, life: 1300, peak: 0.8 });
      ring(back(), c.x, c.y, { c: '#ff9fe0', to: 28, life: 1300 });
      firework(c.x, c.y, '#ffb8ea', 70, 260);
      move('gleam 1.6s ease-out');
    });
  },

  // Arcane (22.4 s): high magic, in three acts. Act 1: the page goes violet and three rune circles
  // draw themselves. Act 2: magic gathers from every edge into the card, which lifts into the
  // air. Act 3: it all goes off: a blinding flash, shockwaves and a storm of runes.
  Arcane() {
    const c = cardCenter(), T = FX_MS.Arcane;
    paintSky(['70,16,60', '110,36,100', '28,6,36', '140,50,130'], 0, 600, T - 1600, 1000, 0.95, 34);
    storyPage(T);
    runeCircle(colors.Arcane, Math.min(1100, innerWidth * 1.7), RUNES, 0.95, (T - 400) / 1000, 0, true);
    runeCircle('#c9a8ff', Math.min(680, innerWidth * 1.1), [...RUNES].reverse().join(''), 0.85, (T - 800) / 1000, 400, true)
      .querySelector('svg').style.animation = 'turn 7s linear infinite reverse';
    runeCircle('#ffd6f2', Math.min(380, innerWidth * 0.7), RUNES.slice(0, 12), 0.8, (T - 1200) / 1000, 800, true);
    // A spellbook floats up under the card, and painted candles drift round it.
    const book = at(fx(back(), 'spellbook', { '--life': ms(T - 900) }), c.x, Math.min(innerHeight - 50, c.bottom + 40));
    book.innerHTML = ART.storySpellbook();
    const candle = ART.storyCandle();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 2 * Math.PI, el = at(fx(back(), 'floatcandle', { '--delay': ms(600 + i * 200), '--life': ms(T - 1400 - i * 200), '--bob': rand(1.6, 2.6).toFixed(2) + 's' }),
        c.x + Math.cos(a) * (c.width / 2 + rand(60, 140)), c.y + Math.sin(a) * (c.height / 2 + rand(40, 110)));
      el.innerHTML = candle;
    }
    spray(resultCard(), 30, () => ({ x: rand(0, 100) + '%', y: rand(30, 100) + '%', dx: rand(-50, 50), dy: rand(-220, -90),
                                     s: 18, c: '#fbf2dc', life: rand(1600, 2600), delay: rand(100, 3000), g: 8 }),
          () => pick([...RUNES]));
    // Act 2.
    later(3500, () => {
      move('levitate 3.8s ease-in-out');
      glow(back(), c.x, c.y, { c: '#f05ca8', s: 700, life: 3800, peak: 0.7 });
    });
    gather(back(), 60, c.x, c.y, 3500, 3000, { c: () => pick(['#f05ca8', '#c9a8ff', '#fff']) });
    // Act 3.
    later(7200, () => {
      glow(back(), c.x, c.y, { c: 'rgba(255,214,242,.95)', s: Math.max(innerWidth, innerHeight) * 0.8, life: 1200, peak: 0.85 });
      quake(10, 900);
      for (const delay of [0, 180, 400]) ring(front(), c.x, c.y, { c: pick(['#f05ca8', '#c9a8ff']), to: 34, life: 1400, delay });
      // 45 runes (page elements) built over 0.9 s, and the rest of the blast as plain particles,
      // which the particle engine draws without stalling. The runes all share one font size and
      // vary by scale instead: runic letters come from a fallback font, and every new size makes
      // the browser draw the glyphs again, which froze the page here.
      const blast = () => {
        const a = rand(0, 2 * Math.PI), d = rand(200, Math.hypot(innerWidth, innerHeight) / 1.6);
        return { x: c.x, y: c.y, dx: Math.cos(a) * d, dy: Math.sin(a) * d, c: pick(['#f05ca8', '#c9a8ff', '#ffd6f2']),
                 life: rand(1400, 2600), spin: rand(-180, 180), g: 10 };
      };
      sprayIn(back(), 45, 900, () => ({ ...blast(), s: 20, s0: 0.3, s1: rand(0.7, 1.2) }), () => pick([...RUNES]));
      spray(back(), 160, () => ({ ...blast(), s: rand(3, 7), s0: 0.3, g: 12 }));
      banner('Arcane', false, '', 'ARCANE!');
    });
  },

  // Ethereal (29 s): not of this world, in four acts. Act 1: the world fades to a pale dusk by a
  // lake, mist rolls through, lanterns rise and the card floats. Act 2: a ghostly stag steps out
  // of the mist and walks the shore while the moon rises and lays a road of light on the water.
  // Act 3: wisps drift up from the lake, follow the stag, circle the card and rush into it; it
  // shines out again, "Not of this world.", and the stag turns to light. Act 4: the aurora and
  // every lantern let go.
  Ethereal(roll) {
    const c = cardCenter(), T = FX_MS.Ethereal, W = innerWidth, H = innerHeight;
    paintSky(['56,48,92', '96,80,136', '32,28,58', '120,104,160'], 0, 900, T - 2000, 1100, 0.97, 32);
    storyPage(T);
    // A still, pale dusk: a lake shore with weeping willows at either side.
    const shore = fx(back(), 'storyhills');
    const willow = ART.storyWillow(), ww = Math.min(W * 0.3, 320);
    shore.innerHTML = ART.storyHills(W, H, [{ y: H * 0.86, rise: H * 0.04, color: '#5a5478', inkOp: 0.5 }, { y: H * 0.97, rise: H * 0.03, color: '#443e62', inkOp: 0.6 }])
      + [[-0.04, 1], [0.86, -1]].map(([x, flip]) => '<div class="willow" style="left:' + px(W * x) + ';top:' + px(H * 0.9 - ww * 1.1) + ';width:' + px(ww)
        + (flip < 0 ? ';transform:scaleX(-1)' : '') + '">' + willow + '</div>').join('');
    shore.firstChild.style.position = 'absolute';
    shore.firstChild.style.inset = '0';
    appear(shore, 0, 1200, T - 2400, 1200, 0.9);
    // Painted mist drifting through.
    const mists = Array.from({ length: 4 }, () => ART.storyMist());
    for (let i = 0; i < 8; i++) {
      const w = rand(420, 900), el = at(fx(i < 7 ? back() : front(), 'emist', { '--w': px(w), '--dx': px(rand(200, 480) * pick([-1, 1])),
          '--life': ms(rand(5000, 7000)), '--delay': ms(rand(0, T - 7500)) }), rand(-w / 2, W - w / 2), rand(H * 0.1, H - w * 0.3));
      el.innerHTML = mists[i % 4];
    }
    // Paper lanterns rising slowly into the sky.
    const lantern = ART.storyLantern();
    for (let i = 0; i < 12; i++) {
      const s2 = rand(26, 54);
      at(fx(back(), 'slantern', { '--s': px(s2), '--dx': px(rand(-80, 80)), '--rise': px(H * rand(0.7, 1.1)), '--life': ms(rand(9000, 13000)),
          '--delay': ms(rand(600, T - 11000)) }, ''), rand(0, W), H * rand(0.75, 0.95)).innerHTML = lantern;
    }
    later(1500, () => move('float 7s ease-in-out'));
    // Act 2: a ghostly stag steps out of the mist and walks slowly along the shore, wisps of
    // light drifting up from the lake behind it.
    const sw = Math.min(W * 0.27, 310), shoreY = H * 0.88, stag = fx(back(), 'gstag', { '--w': px(sw) });
    stag.innerHTML = ART.storyStag();
    stag.style.opacity = 0;
    const stopX = Math.max(c.right + 10, W * 0.72) > W - sw * 0.6 ? W - sw * 1.05 : Math.max(c.right + 10, W * 0.72);
    // Reeds along the water's edge, and fireflies drifting over them.
    const reeds = ART.storyLakeReeds();
    for (const [x, s2] of [[0.02, 0.13], [0.3, 0.08], [0.58, 0.1], [0.9, 0.12]]) {
      const rw = Math.min(W * s2, 170), el = at(fx(back(), 'lakereeds', { '--w': px(rw) }), W * x, shoreY + H * 0.03 - rw * 0.8);
      el.innerHTML = reeds;
      appear(el, 1200, 1500, T - 1200 - 1500 - 2400, 1200, 0.9);
    }
    spray(back(), 26, () => ({ x: rand(0, W), y: rand(H * 0.6, H * 0.92), dx: rand(-60, 60), dy: -rand(10, 60), s: rand(3, 5), c: '#e8ff9a',
                               life: rand(2600, 4200), delay: rand(1500, 9500), g: 10, cls: 'firefly' }));
    // It walks: its legs swing in diagonal pairs and its head nods, and each step leaves a
    // glowing hoofprint on the shore that slowly fades.
    let lastPrint = -1e9, printSide = 0;
    later(3600, () => stag.classList.add('walk'));
    later(3600 + 6400 * 0.85, () => stag.classList.remove('walk'));
    run(3600, 6400, t => {
      const e = t < 0.85 ? t / 0.85 : 1, x = -sw + (stopX + sw) * (1 - (1 - e) ** 1.4), step = t < 0.85 ? Math.sin(t * 60) : 0;
      stag.style.opacity = Math.min(1, t * 6).toFixed(2);
      stag.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + (shoreY - sw * 0.8 - Math.abs(step) * 2).toFixed(1) + 'px)';
      if (t < 0.85 && x - lastPrint > sw * 0.22) {
        lastPrint = x; printSide ^= 1;
        const hp = at(fx(back(), 'hoofprint'), x + sw * (printSide ? 0.28 : 0.72), shoreY - 2 + printSide * 4);
        appear(hp, 0, 200, 1800, 1600, 0.9);
      }
      if (t < 0.85 && Math.random() < 0.2) bit(back(), x + sw * rand(0.3, 0.75), shoreY - 4, { s: rand(3, 5), c: '#efe6ff', dy: -rand(10, 30), life: rand(700, 1100), g: 8 });
    });
    // Its antlers glow as it walks.
    later(4200, () => { const g2 = glow(back(), 0, 0, { c: 'rgba(255,246,216,.7)', s: sw * 0.9, life: 6200, peak: 0.7 });
      run(0, 6200, () => { const r = stag.getBoundingClientRect(); at(g2, r.left + r.width * 0.86, r.top + r.height * 0.05); }); });
    caption('...', 'whisper pale', 5200, 2400);
    // The moon rises over the lake and lays a shimmering road of light across the water.
    const mX = Math.min(W * 0.2, Math.max(70, c.left * 0.5)), moon = at(fx(back(), 'moon story'), mX, H * 0.17);
    moon.innerHTML = ART.storyMoon();
    appear(moon, 4400, 2200, T - 4400 - 2200 - 2600, 1200, 0.9);
    run(4400, 3000, t => { moon.style.transform = 'translate(-50%, ' + ((1 - backOut(t, 1.1)) * H * 0.25 - 50).toFixed(1) + '%)'; });
    for (let i = 0; i < 9; i++) {
      const y = H * 0.9 + i * H * 0.011, w = (30 + i * 20) * rand(0.6, 1.2);
      appear(at(fx(back(), 'moonroad', { '--w': px(w), '--d': ms(i * 170) }), mX - w / 2 + rand(-14, 14), y), 5600 + i * 80, 1200, T - 5600 - 1200 - 2800, 1000, 0.65 - i * 0.05);
    }
    // Wisps rise from the lake, follow the stag, then gather round the card in a ring.
    const wisps = Array.from({ length: 12 }, () => fx(back(), 'ewisp', { '--s': px(rand(26, 40)) }));
    const wx = wisps.map(() => rand(W * 0.1, W * 0.9)), ph = wisps.map(() => rand(0, 6)), up = wisps.map(() => rand(0.1, 0.16));
    wisps.forEach(o => appear(o, 4800, 900, 5000, 400));
    run(4800, 5400, t => {
      const r = stag.getBoundingClientRect(), now = t * 5400;
      wisps.forEach((o, i) => {
        const rise = Math.min(1, t * 3), fx0 = wx[i], fy0 = shoreY - rise * H * up[i] - 30;   // off the lake...
        const sx = r.left + r.width * (0.2 + (i % 5) * 0.12) - (i * 18), sy = r.top - 30 - (i % 3) * 26;   // ...behind the stag...
        const a = (i / wisps.length) * 2 * Math.PI + now / 900, rx = c.width * 0.5 + 60, ry = c.height * 0.5 + 50;   // ...round the card
        const toStag = Math.min(1, Math.max(0, (t - 0.15) / 0.3)), toCard = Math.min(1, Math.max(0, (t - 0.62) / 0.3));
        let x = fx0 + (sx - fx0) * toStag, y = fy0 + (sy - fy0) * toStag;
        x += (c.x + Math.cos(a) * rx - x) * toCard; y += (c.y + Math.sin(a) * ry - y) * toCard;
        x += Math.sin(now / 400 + ph[i]) * 10; y += Math.cos(now / 500 + ph[i]) * 8;
        o.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px)';
      });
    });
    // They rush into the card, and it shines out again: "Not of this world."
    later(10200, () => {
      wisps.forEach(o => { const r = o.getBoundingClientRect(); bit(back(), r.left, r.top, { s: 8, c: '#f4efff', dx: c.x - r.left, dy: c.y - r.top, life: 450, g: 14, s0: 1, s1: 0.2 }); o.remove(); });
      gather(front(), 60, c.x, c.y, 0, 500, { c: () => '#f4efff', s: 4, life: 600 });
    });
    later(10700, () => {
      glow(back(), c.x, c.y, { c: 'rgba(244,239,255,.95)', s: Math.max(c.width, c.height) * 2.2, life: 1400, peak: 0.8 });
      for (const [color, delay] of [['#ffffff', 0], ['#cda7d3', 140], ['#a8c8ff', 280]]) ring(front(), c.x, c.y, { c: color, to: 34, life: 1500, delay, w: 5 });
      move('gleam 1.6s ease-out');
      quake(4, 500);
      caption('Not of this world.', 'ethereal', 300, 2000);
      // The stag lifts its head, turns to light and is gone.
      spray(back(), 70, () => { const r = stag.getBoundingClientRect();
        return { x: r.left + rand(0, r.width), y: r.top + rand(0, r.height), dx: rand(-40, 40), dy: -rand(60, 200), s: rand(2, 5), c: pick(['#f4efff', '#fff6d8', '#cfe8ff']), life: rand(900, 1500), g: 10 }; });
      stag.style.transition = 'opacity ' + ms(900) + ' ease-in';
      stag.style.opacity = 0;
    });
    // Closing act: an aurora unfurls across the sky and every lantern is let go at once.
    later(11700, () => {
      const W = innerWidth, H = innerHeight, c2 = cardCenter();
      fx(back(), 'aurora', { '--life': ms(T - 11700 - 300) }).innerHTML = ART.storyAurora();
      const lamp = ART.storyLantern();
      for (let i = 0; i < 26; i++) at(fx(back(), 'slantern', { '--s': px(rand(22, 46)), '--dx': px(rand(-60, 60)), '--rise': px(H * rand(0.8, 1.2)),
        '--life': ms(rand(2200, 2700)), '--delay': ms(rand(0, 500)) }), rand(0, W), H * rand(0.85, 1.02)).innerHTML = lamp;
      glow(back(), c2.x, c2.y, { c: 'rgba(200,255,230,.7)', s: Math.max(c2.width, c2.height) * 2.6, life: T - 11700 - 300, peak: 0.6 });
      caption('...and the sky answered.', 'whisper pale', 600, 1800);
    });
  },

  // Celestial (32.4 s): the heavens, in four acts. Act 1: night falls over an observatory on a
  // hill, the stars come out and the Milky Way appears. Act 2: a great brass orrery rises behind
  // the card, its rings turning round a painted sun. Act 3: a star archer is drawn in the sky and
  // looses an arrow of light; a storm of meteors follows it, and where it strikes a new star is
  // born in shells of colour and a nebula. Act 4: the star whale.
  Celestial() {
    const c = cardCenter(), T = FX_MS.Celestial, W = innerWidth, H = innerHeight;
    paintSky(['20,30,80', '40,50,110', '8,12,40', '60,40,100'], 0, 900, T - 2000, 1100, 0.96, 36);
    storyPage(T);
    appear(fx(back(), 'milky'), 600, 2500, T - 4600, 1500);
    spray(back(), 200, () => ({ x: rand(0, W), y: rand(0, H), s: rand(1, 3), c: '#fff4d6', op: rand(0.4, 1),
                                life: T - 1200, delay: rand(0, 3500), g: 3, cls: 'starry' }));
    // Hand-drawn stars, one drawing shared by all of them, twinkling.
    const sky = screenSvg(back(), 'storystars');
    sky.innerHTML = '<defs><symbol id="sstar" viewBox="0 0 100 100" overflow="visible">' + ART.storyStar(5).replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</symbol>'
      + '<symbol id="sstar4" viewBox="0 0 100 100" overflow="visible">' + ART.storyStar(4, '#fff1b8').replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</symbol></defs>'
      + Array.from({ length: 22 }, (_, i) => { const s2 = rand(14, 34), x = rand(0, W), y = rand(0, H * 0.7);
          return '<use href="#sstar' + (i % 3 ? '' : '4') + '" x="' + (x - s2 / 2) + '" y="' + (y - s2 / 2) + '" width="' + s2 + '" height="' + s2
            + '" style="--delay:' + ms(rand(200, 3400)) + ';--tw:' + rand(1.6, 3.2).toFixed(2) + 's"/>'; }).join('');
    // A little observatory on a hill, its telescope pointed at the sky.
    const hill = fx(back(), 'storyhills'), ow = Math.min(W * 0.2, 190);
    hill.innerHTML = ART.storyHills(W, H, [{ y: H * 0.9, rise: H * 0.05, color: '#2a2a4e', inkOp: 0.9 }, { y: H * 0.99, rise: H * 0.02, color: '#1c1c38', inkOp: 0.9 }])
      + '<div class="observatory" style="left:' + px(W * 0.04) + ';top:' + px(H * 0.875 - ow * 0.7) + ';width:' + px(ow) + '">' + ART.storyObservatory() + '</div>';
    hill.firstChild.style.position = 'absolute';
    hill.firstChild.style.inset = '0';
    appear(hill, 0, 1200, T - 2400, 1200);
    const shooter = (cls, angle, delay, len, h, x, y) => at(fx(back(), cls + ' story', { '--angle': angle + 'deg', '--delay': ms(delay) }), x, y).innerHTML = ART.storyShootingStar(len, h);
    for (let i = 0; i < 4; i++) shooter('shooting', rand(-38, -22), 800 + i * 900, 160, 16, rand(W * 0.3, W * 1.1), rand(-20, H * 0.4));
    // Act 2: a great brass orrery rises behind the card, its rings turning, the sun at its heart.
    // It stands to the left of the card, so its rings, gears and planets all show.
    const os = Math.max(260, Math.min(c.left * 1.3, H * 0.62)), ox2 = Math.max(os * 0.45, c.left * 0.5);
    const orrery = at(fx(back(), 'orrery', { '--s': px(os), '--life': ms(8400) }), ox2, Math.min(H * 0.86 - os * 0.47, c.y + os * 0.05));
    later(4400, () => { orrery.innerHTML = ART.storyOrrery(); orrery.classList.add('on'); quake(3, 400); });
    later(4600, () => glow(back(), ox2, Math.min(H * 0.86 - os * 0.47, c.y + os * 0.05), { c: 'rgba(255,214,120,.6)', s: os * 0.9, life: 7800, peak: 0.55 }));
    // Act 3: a star archer is drawn in the sky beside the card, bow bent.
    const bs = Math.min(400, H * 0.56), bx = Math.min(W - bs - 10, Math.max(c.right - bs * 0.25, W * 0.58)), by = Math.max(10, c.top - bs * 0.35);
    const P = { h: [150, 30], n: [150, 62], s: [152, 116], lh: [94, 82], rh: [206, 74], lf: [118, 206], rf: [190, 200], bt: [118, 14], bb: [118, 150], tip: [30, 80] };
    const edges = [['h', 'n'], ['n', 's'], ['n', 'lh'], ['n', 'rh'], ['s', 'lf'], ['s', 'rf'], ['bt', 'lh'], ['lh', 'bb'], ['bt', 'rh'], ['rh', 'bb'], ['rh', 'tip']];
    const X = p2 => bx + P[p2][0] / 300 * bs, Y = p2 => by + P[p2][1] / 300 * bs;
    const archer = screenSvg(back(), 'constellation archer');
    edges.forEach(([u, v], i) => archer.appendChild(svg('path', { d: 'M' + X(u) + ' ' + Y(u) + ' L' + X(v) + ' ' + Y(v), pathLength: 1, style: '--delay:' + ms(6200 + i * 180) })));
    Object.keys(P).forEach((k, i) => archer.appendChild(svg('use', { href: k === 'h' || k === 'tip' ? '#sstar4' : '#sstar', x: X(k) - 12, y: Y(k) - 12, width: 24, height: 24, class: 'cstar', style: '--delay:' + ms(6000 + i * 150) })));
    // Over the stars, the hunter himself is painted in pale light: a hooded figure in a tunic,
    // a quiver of arrows on his back, the bow bent and the string drawn back to his cheek.
    {
      const m = (x, y) => r1(bx + x / 300 * bs) + ' ' + r1(by + y / 300 * bs), poly = pts => 'M' + pts.map(([x, y]) => m(x, y)).join(' L') + ' Z';
      const ln = (pts, w2, op) => '<path d="M' + pts.map(([x, y]) => m(x, y)).join(' L') + '" stroke="#dff0ff" stroke-width="' + r1(w2 * bs / 300) + '" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="' + op + '"/>';
      const shape = (pts) => '<path d="' + poly(pts) + '" fill="#bfe0ff" fill-opacity=".16" stroke="#f6f0d8" stroke-width="1.4" stroke-opacity=".75" stroke-linejoin="round"/>';
      let fig = '';
      fig += shape([[164, 38], [184, 30], [190, 92], [172, 98]]);   // the quiver
      for (const [x, y] of [[170, 30], [178, 26], [186, 24]]) fig += ln([[x, y + 8], [x + 2, y - 10]], 1.6, 0.8) + '<path d="M' + m(x + 2, y - 10) + ' l' + r1(-3 * bs / 300) + ' ' + r1(-7 * bs / 300) + ' l' + r1(6 * bs / 300) + ' 0 z" fill="#f6f0d8" opacity=".85"/>';
      fig += shape([[138, 58], [162, 56], [168, 92], [178, 140], [126, 142], [136, 92]]);   // the tunic
      fig += shape(Array.from({ length: 14 }, (_, k) => { const a = -Math.PI / 2 + k / 14 * 2 * Math.PI, r = k === 0 ? 26 : 17; return [151 + Math.cos(a) * r * 0.95, 32 + Math.sin(a) * r]; }));   // the hooded head, the hood peaked
      fig += ln([[140, 66], [118, 76], [94, 82]], 9, 0.28) + ln([[140, 66], [118, 76], [94, 82]], 2, 0.85);   // the bow arm
      fig += ln([[160, 64], [188, 58], [206, 74]], 9, 0.28) + ln([[160, 64], [188, 58], [206, 74]], 2, 0.85);   // the drawing arm
      fig += ln([[142, 140], [130, 172], [118, 206]], 10, 0.25) + ln([[142, 140], [130, 172], [118, 206]], 2, 0.8) + ln([[164, 140], [178, 170], [190, 200]], 10, 0.25) + ln([[164, 140], [178, 170], [190, 200]], 2, 0.8);
      fig += '<path d="M' + m(118, 14) + ' Q' + m(46, 82) + ' ' + m(118, 150) + '" stroke="#ffe9a8" stroke-width="' + r1(4 * bs / 300) + '" fill="none" stroke-linecap="round"/>';   // the bow
      fig += '<path class="astring drawn" d="M' + m(118, 14) + ' L' + m(206, 74) + ' L' + m(118, 150) + '" stroke="#fff6d8" stroke-width="1.2" fill="none"/>'
           + '<path class="astring loose" d="M' + m(118, 14) + ' L' + m(118, 150) + '" stroke="#fff6d8" stroke-width="1.2" fill="none"/>'
           + '<path class="astring drawn" d="M' + m(206, 74) + ' L' + m(30, 80) + '" stroke="#fff6d8" stroke-width="2" fill="none"/><path class="astring drawn" d="M' + m(30, 80) + ' l' + r1(12 * bs / 300) + ' ' + r1(-6 * bs / 300) + ' l0 ' + r1(12 * bs / 300) + ' z" fill="#fff6d8"/>';
      const g = svg('g', { class: 'afig' });
      g.innerHTML = fig;
      screenSvg(back(), 'archerfig').appendChild(g);
      later(9000, () => g.classList.add('shot'));   // the string snaps straight as the arrow flies
    }
    caption('The hunter of the sky.', 'whisper pale', 7400, 1800);
    // The arrow flies: a bright shooting star from the bow to a point high over the card...
    const nx = Math.max(60, c.left - Math.min(120, c.left * 0.5)), ny = Math.max(50, c.top * 0.45);
    later(9000, () => {
      const ang = Math.atan2(ny - Y('tip'), nx - X('tip')), len = Math.hypot(nx - X('tip'), ny - Y('tip'));
      const arrow = at(fx(back(), 'sarrow'), X('tip'), Y('tip'));
      arrow.innerHTML = ART.storyShootingStar(200, 26);
      run(0, 1300, t => { const e = t * t; arrow.style.transform = 'rotate(' + (ang * 180 / Math.PI + 180) + 'deg) translateX(' + (-e * len).toFixed(1) + 'px) translateY(-50%)';
        arrow.style.transformOrigin = '0 0'; if (t === 1) arrow.remove(); });
    });
    // ...and the sky answers with a storm of meteors.
    for (let i = 0; i < 26; i++) shooter('shooting big', rand(-40, -25), 9500 + i * 100 + rand(0, 200), 240, 22, rand(W * 0.3, W * 1.2), rand(-40, H * 0.4));
    // Where it strikes, a new star is born: light, shells of colour, a nebula.
    later(10300, () => {
      glow(back(), nx, ny, { c: 'rgba(255,244,214,.95)', s: Math.max(W, H) * 0.8, life: 1800, peak: 0.85 });
      glow(front(), nx, ny, { c: '#fff4d6', s: 360, life: 1300, peak: 0.8 });
      [['#ffffff', 0, 40], ['#ffe07a', 120, 34], ['#7fe3ff', 260, 28], ['#c58bff', 400, 22]].forEach(([color, delay, to]) => ring(back(), nx, ny, { c: color, to, life: 1800, delay, w: 6 }));
      [['#ffffff', 0], ['#ffd27a', 200], ['#7fe3ff', 400], ['#ff8fb8', 600]].forEach(([color, delay]) => firework(nx, ny, color, 60, 240 + delay * 0.4, delay));
      at(fx(back(), 'nebula', { '--life': ms(T - 10300 - 400) }), nx, ny);
      at(fx(back(), 'newstar'), nx, ny).innerHTML = ART.storyStar(8, '#fff1b8');
      move('gleam 1.6s ease-out');
      quake(7, 800);
    });
    // Closing act: a great whale of stars is drawn across the sky and swims away; a last meteor shower.
    later(13100, () => {
      const W = innerWidth, H = innerHeight, k = Math.min(W / 900, H / 600), ox = W * 0.5 - 360 * k, oy = H * 0.06;
      const whale = [[40, 120], [120, 70], [240, 50], [380, 60], [500, 100], [600, 150], [660, 110], [720, 60], [700, 150], [620, 190], [480, 210], [320, 200], [180, 180], [80, 160]];
      const sky2 = screenSvg(back(), 'constellation whale');
      sky2.style.setProperty('--life', ms(T - 13100 - 300));
      whale.forEach(([x, y], i) => {
        const [nx, ny] = whale[(i + 1) % whale.length], X = ox + x * k, Y = oy + y * k;
        sky2.appendChild(svg('path', { d: 'M' + X + ' ' + Y + ' L' + (ox + nx * k) + ' ' + (oy + ny * k), pathLength: 1, style: '--delay:' + ms(i * 70) }));
        sky2.appendChild(svg('use', { href: '#sstar', x: X - 12, y: Y - 12, width: 24, height: 24, class: 'cstar', style: '--delay:' + ms(i * 70) }));
      });
      sky2.appendChild(svg('use', { href: '#sstar4', x: ox + 200 * k - 10, y: oy + 100 * k - 10, width: 20, height: 20, class: 'cstar', style: '--delay:' + ms(900) }));
      for (let i = 0; i < 30; i++) shooter('shooting big', rand(-40, -25), 300 + i * 50, 240, 22, rand(W * 0.3, W * 1.2), rand(-40, H * 0.5));
      caption('The sky remembers.', 'whisper pale', 700, 1600);
    });
  },

  // Relic (36.4 s): an ancient relic unearthed, in four acts. Act 1: a desert at dusk; the
  // ground shakes, sand pours down and the card turns to old stone. Act 2: great stone doors
  // close over the desert and grind open onto a tomb hall, pillars marching back to a glowing
  // door; its torches catch pair by pair, and scarabs scuttle over the floor. Act 3: the far
  // doorway blazes with gold, gold dust swirls and "UNEARTHED". Act 4: the golden mask.
  Relic() {
    const c = cardCenter(), T = FX_MS.Relic;
    backdrop('radial-gradient(ellipse at 50% 50%, #3a2a12, #0c0803 72%)', 0, 800, T - 2000, 1200, 0.92);
    paintSky(['150,110,60', '190,150,90', '110,80,40', '170,130,80'], 0, 800, T - 2000, 1200, 0.85, 32);
    storyPage(T);
    // A storybook desert at dusk: pyramids far off, inked dunes rolling in front of them.
    const desert = fx(back(), 'storyhills');
    const pyramid = ART.storyPyramid();
    desert.innerHTML = [[0.12, 0.16], [0.24, 0.1], [0.82, 0.13]].map(([x, s2]) => {
      const pw = innerWidth * s2 + 60;
      return '<div style="position:absolute;left:' + px(innerWidth * x - pw / 2) + ';top:' + px(innerHeight * 0.66 - pw * 0.7) + ';width:' + px(pw) + '">' + pyramid + '</div>';
    }).join('') + ART.storyHills(innerWidth, innerHeight, [{ y: innerHeight * 0.68, rise: innerHeight * 0.07, color: '#b08a52', inkOp: 0.55 },
      { y: innerHeight * 0.82, rise: innerHeight * 0.07, color: '#9a7442' }, { y: innerHeight * 0.95, rise: innerHeight * 0.05, color: '#7e5c32' }]);
    for (const el of desert.querySelectorAll('div')) el.firstChild.style.width = '100%';
    desert.lastChild.style.position = 'absolute';
    desert.lastChild.style.inset = '0';
    appear(desert, 0, 800, T - 2000, 1200);
    quake(4, 4800);
    move('ancient 9s ease-in-out');
    spray(back(), 160, () => ({ x: rand(0, innerWidth), y: -10, dx: rand(-30, 30), dy: innerHeight + 40, s: rand(2, 5),
                                c: '#c8a96a', life: rand(1800, 3000), delay: rand(0, 4600), fall: true, g: 0, s0: 1,
                                spin: rand(-200, 200), cls: 'grain' }));
    spray(resultCard(), 60, () => ({ x: rand(0, 100) + '%', y: '0%', dx: rand(-30, 30), dy: rand(120, 300), s: rand(2, 5),
                                     c: '#c8a96a', life: rand(1000, 1800), delay: rand(0, 4000), fall: true, g: 0, s0: 1, cls: 'grain' }));
    // Act 2: great stone doors close over the desert, then grind open onto a tomb hall:
    // painted pillars marching back to a glowing doorway.
    const W = innerWidth, H = innerHeight, k = Math.max(W / 1000, H / 700), ox = (W - 1000 * k) / 2, oy = (H - 700 * k) / 2;
    const hx = x => ox + x * k, hy = y => oy + y * k;
    let torches = [];
    later(3000, () => {   // built early, unseen, so the moment the doors come has less to do
      const hall = fx(back(), 'tombhall'), drawn = ART.storyTombHall();
      hall.innerHTML = drawn.svg;
      torches = drawn.torches.slice().reverse();   // the near ones first
      appear(hall, 1800, 300, T - 4800 - 300 - 1200, 1200);
    });
    later(4800, () => {
      for (const side of ['l', 'r']) fx(back(), 'door ' + side, { '--life': ms(T - 5600) }).innerHTML = ART.storyDoor(W / 2, H, side === 'r');
      glow(back(), c.x, c.y, { c: 'rgba(255, 216, 138, .9)', s: c.width * 2, life: 1400, peak: 0.9, delay: 300 });   // light blazes out from between the doors
      quake(5, 1200);
    });
    // The torches catch, pair by pair, going back into the dark.
    const put = storyFire(4);
    for (let i = 0; i < 4; i++) later(6400 + i * 650, () => {
      for (const [tx, ty, sz] of torches.slice(i * 2, i * 2 + 2)) {
        const x = hx(tx), y = hy(ty), w = 34 * sz * k;
        put(back(), x, w, H - y + 2, 0.95, T - 6400 - i * 650 - 1200).style.zIndex = 3;   // above the doorway's rays
        glow(back(), x, y - w * 0.8, { c: 'rgba(255,170,70,.75)', s: w * 7, life: T - 6400 - i * 650 - 1400, peak: 0.6 });
        bit(back(), x, y - w, { s: 10, c: '#ffd27a', life: 500, g: 14 });
      }
    });
    // Scarabs scuttle across the floor.
    const scarab = ART.storyScarab();
    for (let i = 0; i < 9; i++) later(8600 + i * 260, () => {
      const el = fx(back(), 'sscarab', { '--s': px(rand(22, 34) * Math.min(1.4, k * 1.2)) });
      el.innerHTML = scarab;
      const fromLeft = i % 2 === 0, y0 = H * rand(0.8, 0.97), y1 = H * rand(0.72, 0.95), x0 = fromLeft ? -40 : W + 40, x1 = fromLeft ? W + 40 : -40;
      const ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI + 90;
      run(0, rand(2600, 3600), t => { const wob = Math.sin(t * 40) * 3;
        el.style.transform = 'translate(' + (x0 + (x1 - x0) * t).toFixed(1) + 'px, ' + (y0 + (y1 - y0) * t + wob).toFixed(1) + 'px) rotate(' + (ang + wob * 2).toFixed(1) + 'deg)';
        if (t === 1) el.remove(); });
    });
    // The far doorway blazes with gold, and the card gleams back to life.
    later(10000, () => {
      const dx = hx(500), dy = hy(400);
      glow(back(), dx, dy, { c: 'rgba(255,224,150,.9)', s: 260 * k, life: T - 10000 - 600, peak: 0.85 });
      rays(back(), dx, dy, { c: 'rgba(255, 220, 140, .4)', size: Math.max(W, H) * 1.6, life: T - 10000 - 600, spin: 25 });
      move('gleam 2s ease-out, gleam 2s ease-out 2s');
      title('UNEARTHED', 'relic', 600, 4400);
      run(0, 4800, t => {
        if (Math.random() > 0.55) return;
        const a = t * 10 + rand(0, 2 * Math.PI), d = rand(c.width * 0.6, Math.max(W, H) * 0.6);
        bit(back(), c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, { s: rand(3, 6), c: pick(['#ffd86b', '#fff2b0', '#e0a92e']),
            dx: -Math.sin(a) * 160, dy: Math.cos(a) * 160, life: 1500, g: 8 });
      });
    });
    // Closing act: the treasure. A golden mask rises behind the card in a blaze of light, and gold rains down.
    later(14800, () => {
      const c2 = cardCenter(), mw = Math.min(innerHeight * 0.55, c2.width * 0.7);
      rays(back(), c2.x, c2.y, { c: 'rgba(255, 216, 107, .45)', life: T - 14800 - 300, spin: 30 });
      at(fx(back(), 'gmask', { '--w': px(mw), '--life': ms(T - 14800 - 300) }), c2.x, c2.top).innerHTML = ART.storyMask();
      glow(back(), c2.x, c2.y, { c: 'rgba(255,216,107,.9)', s: Math.max(c2.width, c2.height) * 2.4, life: T - 14800 - 300, peak: 0.75 });
      sprayIn(front(), 60, 1200, () => ({ x: rand(0, innerWidth), y: -20, dx: rand(-40, 40), dy: innerHeight + 40, s: rand(14, 22), c: '#e0a92e',
        life: rand(1600, 2400), delay: rand(0, 1400), spin: rand(-500, 500), g: 0, fall: true, s0: 1, shape: 'scoin', cls: 'inked' }));
      caption('The treasure was real.', 'whisper', 700, 1700);
    });
  },

  // Exalted (40.8 s): raised on high, in four acts. Act 1: darkness, then a shaft of light comes
  // down onto the card. Act 2: light swells from below and a stairway of clouds builds itself
  // up to the card from both corners as it is lifted; two herald angels swoop down beside it
  // and blow their trumpets, notes flying, while painted feathers drift down. Act 3: a rose
  // window glows behind the card, a halo, "ALL RISE", a last fanfare and golden light streams
  // up the page. Act 4: the gates of heaven.
  Exalted() {
    const c = cardCenter(), T = FX_MS.Exalted;
    backdrop('radial-gradient(ellipse at 50% 30%, #2a1a10, #050302 72%)', 0, 900, T - 2100, 1200, 0.94);
    paintSky(['120,80,40', '170,120,60', '70,45,25', '150,110,80'], 0, 900, T - 2100, 1200, 0.8, 32);
    storyPage(T);
    at(fx(back(), 'pillar down', { '--life': ms(T - 1600) }), c.x, null).style.width = px(c.width * 0.8);
    spray(back(), 60, () => ({ x: c.x + rand(-c.width * 0.35, c.width * 0.35), y: rand(0, c.y), dy: rand(20, 80), dx: rand(-10, 10),
                               s: rand(2, 4), c: '#fff2d6', life: rand(2500, 4000), delay: rand(800, 4500), g: 6 }));
    // Act 2: light swells from below and a stairway of clouds builds itself, step by step, up
    // from both corners of the page to the card, which is lifted up it.
    later(4800, () => {
      move('exalt ' + ms(T - 5400) + ' ease-in-out');
      glow(back(), c.x, innerHeight, { c: 'rgba(255, 232, 200, .9)', s: Math.max(innerWidth, innerHeight), life: 1600, peak: 0.85 });   // light swells from below
      quake(4, 600);
    });
    const W = innerWidth, ih = innerHeight, stepArt = ART.storyCloudStep();
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const u = i / 6, x = side < 0 ? W * 0.02 + (c.left - W * 0.02 + 20) * u : W * 0.98 - (W * 0.98 - c.right + 20) * u;
      const y = ih * 1.02 + (c.bottom + 30 - ih * 1.02) * u, cw = Math.max(120, Math.min(260, W * 0.16)) * (1 - u * 0.35);
      later(5000 + i * 260 + (side > 0 ? 130 : 0), () => {
        const step = at(fx(back(), 'cloudstep', { '--w': px(cw * 1.3) }), x, y);
        step.innerHTML = stepArt;
        step.style.zIndex = 10 - i;   // the nearer, lower steps in front of the higher ones
        appear(step, 0, 300, T - 5000 - i * 260 - 300 - 2400 - 2000, 1200);
        bit(back(), x, y - cw * 0.1, { s: 14, c: '#fff6e0', life: 500, g: 12 });
      });
    }
    // Two heralds swoop down to either side of the card and blow their trumpets.
    const hw = Math.min(W * 0.21, 250), hy = Math.max(hw * 0.12, c.top - hw * 0.6);
    const herald = ART.storyHerald(), heralds = [-1, 1].map(side => {
      const el = fx(back(), 'herald' + (side > 0 ? ' flip' : ''), { '--w': px(hw) });
      el.style.opacity = 0;
      el.style.zIndex = 2;   // in front of the rose window that comes later
      return { el, side, x: side < 0 ? Math.max(4, c.left - hw * 0.8) : Math.min(W - hw - 4, c.right - hw * 0.2) };
    });
    later(6200, () => heralds.forEach(h => { h.el.innerHTML = herald; }));
    run(6300, T - 6300 - 2600, t => {
      const now = t * (T - 6300 - 2600), inT = Math.min(1, now / 1400), e = backOut(inT, 1.2), out = t > 0.92 ? (t - 0.92) / 0.08 : 0;
      heralds.forEach(h => {
        const x = h.x + h.side * (1 - e) * W * 0.4 + h.side * out * W * 0.3, y = hy - (1 - e) * ih * 0.5 - out * ih * 0.4 + Math.sin(now / 600 + h.side) * 8;
        h.el.style.opacity = Math.min(1, inT * 2, 1 - out).toFixed(2);
        h.el.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px)' + (h.side > 0 ? ' scaleX(-1)' : '') + ' rotate(' + (Math.sin(now / 900) * 3).toFixed(1) + 'deg)';
      });
    });
    // Each fanfare: notes spray out of the trumpet bells.
    for (const when of [7800, 9200, 12400]) later(when, () => heralds.forEach(h => {   // (the last, as "ALL RISE" lands, without notes: the title is busy enough)
      const r = h.el.getBoundingClientRect(), bx = h.side < 0 ? r.right - 4 : r.left + 4, by = r.top + r.height * 0.14;
      h.el.classList.remove('blow'); void h.el.offsetWidth; h.el.classList.add('blow');
      ring(back(), bx, by, { c: '#ffe08a', to: 5, life: 700, w: 3 });
      if (when < 12000) sprayIn(back(), 8, 400, () => ({ x: bx, y: by, dx: -h.side * rand(80, 220), dy: -rand(20, 140), s: rand(16, 24), c: '#ffd24a', life: rand(1100, 1600), spin: rand(-60, 60), g: 8, cls: 'note' }), () => pick(['♪', '♫', '♩']), 2);
    }));
    later(6200, () => {
      // Painted feathers drift down, swaying and turning like falling leaves.
      const feather = ART.storyFeather();
      for (let i = 0; i < 14; i++) later(rand(200, T - 14000), () => {
        const el = fx(i % 3 ? back() : front(), 'sfeather'), w = rand(18, 34), x0 = rand(0, innerWidth), sway = rand(30, 80), k = rand(2.5, 4.5), p = rand(0, 6);
        el.style.width = px(w);
        el.innerHTML = feather;
        run(0, rand(6000, 8500), t => {
          const x = x0 + Math.sin(t * k * Math.PI + p) * sway, y = -100 + t * (innerHeight + 200);
          el.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px) rotate(' + (Math.cos(t * k * Math.PI + p) * 40 + 20).toFixed(1) + 'deg)';
          if (t === 1) el.remove();
        });
      });
    });
    // Act 3.
    later(11000, () => {
      // A cathedral's rose window glows behind the card.
      const rose = at(fx(back(), 'rosewin'), c.x, c.y), rs = Math.hypot(c.width, c.height) * 1.6;   // big enough that its glass shows round the card
      rose.style.width = px(rs);
      rose.innerHTML = ART.storyRoseWindow();
      appear(rose, 0, 1400, T - 11000 - 2600, 1200);
      fx(resultCard(), 'halo', { '--life': ms(T - 11400) });
      glow(back(), c.x, c.y, { c: '#fff2d6', s: 1200, life: T - 11600, peak: 0.6 });
      rays(back(), c.x, c.y, { c: 'rgba(255, 230, 180, .45)', life: T - 11600, spin: 25 });
      title('ALL RISE', 'exalted', 1000, 4500, null, Math.max(50, c.top - 80));   // above the card, not behind its text
      spray(back(), 170, () => ({ x: rand(0, innerWidth), y: innerHeight + 10, dx: rand(-30, 30), dy: -rand(innerHeight * 0.5, innerHeight),
                                  s: rand(3, 6), c: pick(['#ffe08a', '#fff2d6', '#ffb86b']), life: rand(1800, 3000),
                                  delay: rand(0, T - 14200), g: 10 }));
    });
    // Closing act: the gates of heaven appear above the card and swing open, pouring out light.
    later(16700, () => {
      const c2 = cardCenter(), gw = Math.min(innerWidth * 0.9, c2.width * 1.7);
      at(fx(back(), 'gates', { '--w': px(gw), '--life': ms(T - 16700 - 300) }), c2.x, c2.y).innerHTML = ART.storyGates();
      later(500, () => {
        glow(back(), c2.x, c2.y, { c: 'rgba(255,246,214,.95)', s: Math.max(innerWidth, innerHeight) * 0.9, life: T - 17200 - 300, peak: 0.8 });
        rays(back(), c2.x, c2.y, { c: 'rgba(255, 243, 200, .45)', life: T - 17200 - 300, spin: 30 });
        spray(front(), 24, () => ({ x: c2.x + rand(-gw / 2, gw / 2), y: c2.y + rand(-60, 60), dx: rand(-200, 200), dy: rand(-160, 120), s: rand(18, 30), c: '#fffaf0',
          life: rand(1600, 2200), spin: rand(-180, 180), g: 0, shape: 'feather', cls: 'inked' }));
      });
      caption('Welcome home.', 'whisper', 900, 1600);
    });
  },

  // Legendary (45.8 s): the stuff of legends, in five acts. Act 1: a storybook land at night,
  // a castle on the far hill; rumbling, embers rise. Act 2: a knight strides onto the near hill,
  // shield up, and the castle's beacon is lit. Act 3: a dragon comes out of the night, small and
  // hazy far off, swoops on the knight and breathes fire; it breaks on his shield in a spray of
  // sparks, he holds, raises his sword and it flashes, and the dragon flees over his head.
  // Act 4: a crown drops onto the card, gold flashes, fireworks, and "LEGENDARY" in flames.
  // Act 5: the sword in the stone.
  Legendary() {
    const c = cardCenter(), T = FX_MS.Legendary;
    backdrop('radial-gradient(ellipse at 50% 70%, #3a0d02, #080100 72%)', 0, 900, T - 2100, 1200, 0.92);
    paintSky(['150,40,10', '200,80,20', '80,15,5', '120,50,30'], 0, 900, T - 2100, 1200, 0.9, 36);
    storyPage(T);
    // A storybook land at night: dark hills, a castle with lit windows on the far one.
    const hills = fx(back(), 'storyhills');
    hills.innerHTML = ART.storyHills(innerWidth, innerHeight, [{ y: innerHeight * 0.62, rise: innerHeight * 0.12, color: '#4a1a16', inkOp: 0.6 },
      { y: innerHeight * 0.78, rise: innerHeight * 0.08, color: '#2e110e' }, { y: innerHeight * 0.93, rise: innerHeight * 0.05, color: '#1c0a08' }], innerWidth * 0.86);
    appear(hills, 0, 900, T - 2100, 1200);
    quake(3, 3800);
    spray(back(), 80, () => ({ x: rand(0, innerWidth), y: innerHeight, dx: rand(-80, 80), dy: -rand(innerHeight * 0.4, innerHeight),
                               s: 4, c: '#ffe08a', life: rand(1600, 3000), delay: rand(0, 3800), g: 10 }));
    // Act 2: a knight strides onto the near hill, shield up, and the castle's beacon is lit.
    const W = innerWidth, H = innerHeight, kw = Math.min(W * 0.16, 190), kh = kw * 220 / 140;
    const kx = Math.max(8, Math.min(c.left - kw * 1.15, W * 0.2)), ky = H * 0.965 - kh;   // the knight's top-left
    const knight = at(fx(back(), 'sknight', { '--w': px(kw) }), kx, ky);
    knight.style.zIndex = 2;
    later(3600, () => { knight.innerHTML = ART.storyKnight(); knight.classList.add('on'); });
    later(4200, () => {
      glow(back(), W * 0.86, H * 0.5, { c: 'rgba(255, 150, 60, .7)', s: Math.min(W, H) * 0.35, life: T - 4200 - 1600, peak: 0.6 });   // the castle's beacon
      glow(back(), W / 2, H * 1.05, { c: 'rgba(255, 140, 40, .6)', s: Math.max(W, H) * 1.1, life: 2000, peak: 0.6 });
      quake(4, 600);
    });
    spray(back(), 120, () => ({ x: rand(0, W), y: H * rand(0.6, 1), dx: rand(-60, 60), dy: -rand(H * 0.3, H * 0.7), s: rand(2, 4), c: '#ffe08a', life: rand(1600, 2800), delay: rand(3800, 13000), g: 10 }));
    // Act 3: the dragon comes out of the night, swoops on the knight and breathes fire; the fire
    // breaks on his shield in a spray of sparks.
    const D = 6000, dw = Math.min(W * 0.55, 600);
    const shieldX = kx + kw * 38 / 140, shieldY = ky + kh * 105 / 220;
    later(5800, () => {
      const dragon = fx(back(), 'dragon');
      dragon.innerHTML = ART.storyDragon();
      dragon.style.width = px(dw);
      dragon.style.zIndex = 3;
      // Where the mouth is and how big the dragon is (k), at moments through the flight.
      const keys = [
        { t: 0, x: W * 1.05, y: H * 0.14, k: 0.24 },
        { t: 0.35, x: W * 0.72, y: H * 0.1, k: 0.42 },
        { t: 0.52, x: shieldX + kw * 0.9, y: Math.max(dw * 0.62 * 0.32, c.top - dw * 0.62 * 0.22), k: 0.62 },   // above the card, so it isn't hidden
        { t: 0.74, x: shieldX + kw * 1.1, y: Math.max(dw * 0.64 * 0.32, c.top - dw * 0.64 * 0.26), k: 0.64 },
        { t: 1, x: -dw * 1.3, y: -H * 0.2, k: 1.25 },
      ];
      const breathe = (x, y) => {
        const vx = shieldX + rand(-10, 20) - x, vy = shieldY + rand(-20, 20) - y, r = Math.random(), jx = rand(-12, 12), jy = rand(-12, 12);
        if (r < 0.2) bit(back(), x, y, { s: rand(6, 10), c: '#ffe7a8', dx: vx * rand(0.2, 0.4) + jx, dy: vy * rand(0.2, 0.4) + jy, life: rand(200, 320), g: 8, s0: 0.6, s1: 1.4 });
        else if (r < 0.6) bit(back(), x, y, { s: rand(12, 20), c: pick(['#ffa53b', '#ff8a2a']), dx: vx * rand(0.5, 0.8) + jx * 2, dy: vy * rand(0.5, 0.8) + jy * 2, life: rand(380, 560), g: 12, s0: 0.4, s1: 2, op: 0.8 });
        else bit(back(), x, y, { s: rand(18, 28), c: pick(['#e8480c', '#ff5e1a', '#c22a00']), dx: vx + jx * 3, dy: vy + jy * 3, life: rand(560, 760), g: 14, s0: 0.3, s1: 2.4, op: 0.75 });
      };
      let last = performance.now(), owed = 0, haze = -1;
      run(0, D, t => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const p = flight(keys, t), size = dw * p.k, bob = Math.sin(now / 1000 * Math.PI * 2) * 8 * p.k;
        const left = p.x - size * 0.045, top = p.y - size * 0.298 + bob;
        at(dragon, left, top);
        dragon.style.transform = 'scale(' + p.k.toFixed(3) + ')';
        const level = Math.round(Math.max(0, Math.min(1, (0.7 - p.k) / 0.45)) * 6) / 6;   // hazy far off, sharp close up
        if (level !== haze) {
          haze = level;
          dragon.style.filter = 'blur(' + (level * 5).toFixed(1) + 'px) brightness(' + (1 - level * 0.4).toFixed(2) + ') drop-shadow(0 0 26px #ff5e1a)';
        }
        const breathing = t > 0.5 && t < 0.76;
        dragon.classList.toggle('breathing', breathing);
        if (breathing) { owed += dt * 140; for (; owed >= 1; owed--) breathe(left + size * 0.049, top + size * 0.314); }
        if (t === 1) dragon.remove();
      });
    });
    // The fire breaks on the shield: sparks, a hot glow, and the knight holds.
    later(5800 + D * 0.53, () => {
      glow(back(), shieldX, shieldY, { c: 'rgba(255, 140, 40, .85)', s: kw * 3.4, life: D * 0.24, peak: 0.85 });
      knight.classList.add('brace');
      quake(7, 1200);
      run(0, D * 0.22, () => { if (Math.random() < 0.6) bit(back(), shieldX + rand(-6, 6), shieldY + rand(-10, 10), { s: rand(3, 6), c: pick(['#ffe08a', '#fff2b0', '#ffb03b']),
        dx: rand(-160, 60), dy: rand(-160, 80), life: rand(400, 800), g: 10, fall: true, s0: 1 }); });
    });
    // He raises his sword and it flashes in the firelight; the dragon flees.
    later(10600, () => {
      knight.classList.remove('brace');
      knight.classList.add('raise');
      const tx = kx + kw * 111 / 140, ty = ky + kh * -78 / 220;
      later(400, () => { glow(back(), tx, ty, { c: 'rgba(255, 244, 200, .95)', s: kw * 2.4, life: 1300, peak: 0.95 }); ring(back(), tx, ty, { c: '#fff2c8', to: 10, life: 900, w: 3 });
        spray(back(), 20, () => { const a = rand(0, 2 * Math.PI), d = rand(30, 120); return { x: tx, y: ty, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(2, 4), c: '#fff6d8', life: rand(500, 900), g: 10 }; }); });
    });
    // Act 4: the crown and the fireworks.
    later(13600, () => {
      fx(resultCard(), 'crown', { '--life': ms(T - 14000) }).innerHTML = ART.storyCrown();
      // A gold burst and slow rays round the crown as it lands (not a flash over the whole page).
      later(250, () => {
        glow(back(), c.x, c.top - 10, { c: 'rgba(255, 215, 90, .9)', s: 460, life: 2000, peak: 0.9 });
        rays(back(), c.x, c.top - 10, { c: 'rgba(255, 220, 140, .3)', size: 900, life: 3200, spin: 20 });
      });
      move('gleam 2s ease-out .6s');
      title('LEGENDARY', 'flaming', 1200, 4800);
      [['#ffd23f', 1400], ['#ff9f43', 1900], ['#ff5e1a', 2400], ['#fff2b0', 3000], ['#ffd23f', 3500], ['#ff9f43', 4100]].forEach(([col, when]) =>
        firework(rand(innerWidth * 0.1, innerWidth * 0.9), rand(innerHeight * 0.1, innerHeight * 0.45), col, 60, 200, when));
    });
    // Closing act: the sword in the stone rises up behind the card, and light breaks from its blade.
    later(18800, () => {
      // Beside the card where there is room, so the whole blade shows; else behind it.
      const c2 = cardCenter(), room = innerWidth - c2.right, sx = room > 110 ? c2.right + room / 2 : c2.x, sh = Math.min(innerHeight * 0.8, room > 110 ? room * 3.4 : c2.height * 2.2);
      at(fx(back(), 'stonesword', { '--h': px(sh), '--life': ms(T - 18800 - 300) }), sx, innerHeight + 10).innerHTML = ART.storySword();
      const sy = innerHeight + 10 - sh * 0.62;
      later(900, () => {
        rays(back(), sx, sy, { c: 'rgba(255, 233, 168, .45)', life: T - 19700 - 300, spin: 30 });
        glow(back(), sx, sy, { c: 'rgba(255,233,168,.95)', s: Math.max(c2.width, c2.height) * 1.6, life: T - 19700 - 300, peak: 0.85 });
        ring(back(), sx, sy, { c: '#ffe9a8', to: 20, life: 1200 });
        quake(5, 600);
      });
      caption('The legend was true.', 'story', 1100, 1700);
    });
  },

  // Titanic (51.2 s): a giant's work, in five acts. Act 1: giant footsteps shake the page, each
  // closer, as a vast shadow falls over it. Act 2: a colossal stone tablet grinds up out of the
  // ground behind the card, shedding earth, and the titans' names on it light up in gold one by
  // one, each with a blow. Act 3: the ground splits along its foot, red light welling up; two
  // great columns rise beside it and unseen titans hurl boulders across the sky. Act 4:
  // "TITANIC" in stone, and the last, biggest quake. Act 5: the titan rises.
  Titanic() {
    const c = cardCenter(), T = FX_MS.Titanic;
    backdrop('radial-gradient(ellipse at 50% 70%, #2a2216, #050403 72%)', 0, 900, T - 2100, 1200, 0.92);
    paintSky(['110,90,60', '80,65,45', '140,120,85', '60,50,40'], 0, 900, T - 2100, 1200, 0.9, 36);
    storyPage(T);
    appear(fx(back(), 'giant-shadow'), 300, 5000, 1200, 1200, 0.9);
    // The giant's stone feet: each step drops in from above (speeding up), slams down and squashes,
    // wobbles still, then lifts away, stretching. Left, right, left, right, each nearer and bigger.
    [[600, -1, 0.55], [2000, 1, 0.75], [3300, -1, 0.95], [4500, 1, 1.2]].forEach(([when, side, k]) => later(when - 350, () => {
      const fw = Math.min(innerWidth, innerHeight) * 0.42 * k, h = fw * 278 / 248, x = (side < 0 ? innerWidth * 0.17 : innerWidth * 0.83) - fw / 2;
      const foot = fx(back(), 'giantfoot');
      foot.style.width = px(fw);
      foot.style.zIndex = 2;
      foot.innerHTML = ART.giantFoot();
      if (side > 0) foot.firstChild.style.transform = 'scaleX(-1)';   // toes towards the middle
      run(0, 1500, t => {
        let y = 0, sx = 1, sy = 1;
        if (t < 0.23) y = -h * (1 - (t / 0.23) ** 2);
        else if (t < 0.45) { const u = (t - 0.23) / 0.22, sq = Math.exp(-4 * u) * Math.cos(u * 9); sx = 1 + 0.08 * sq; sy = 1 - 0.1 * sq; }
        else if (t > 0.7) { const u = (t - 0.7) / 0.3; y = -h * 1.2 * u * u; sy = 1 + 0.06 * u; sx = 1 - 0.03 * u; }
        foot.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + (innerHeight - h + y).toFixed(1) + 'px) scale(' + sx.toFixed(3) + ', ' + sy.toFixed(3) + ')';
      });
      later(1500, () => foot.remove());
    }));
    [600, 2000, 3300, 4500].forEach((when, i) => later(when, () => {
      quake(4 + i * 3, 500 + i * 120);
      spray(back(), 14 + i * 8, () => ({ x: rand(0, innerWidth), y: innerHeight, dx: rand(-60, 60), dy: -rand(30, 90 + i * 30),
                                         s: rand(18, 40), c: 'rgba(150, 135, 110, .35)', life: 1400, g: 0, cls: 'puffball' }));
    }));
    // Act 2: the tablet.
    // The tablet stands behind the card but always fits in the window, so both lines of its
    // inscription can be read, however tall the card is.
    const sw = Math.max(c.width + 40, Math.min(innerWidth * 0.96 - 2 * (90 + 26), c.width * 1.45)), sh = Math.min(c.height * 2.1, innerHeight - 16);   // sw leaves room for a column each side
    const sy = Math.min(Math.max(c.y, sh / 2 + 8), innerHeight - sh / 2 - 8), bottom = sy + sh / 2;
    // The ground the tablet will stand on: a painted, inked strip of earth.
    const ground = fx(back(), 'storyhills');
    ground.innerHTML = ART.storyHills(innerWidth, innerHeight, [{ y: bottom + 6, rise: 14, color: '#4a3f30' }]);
    appear(ground, 0, 900, T - 2100, 1200);
    // Act 2: the tablet rises out of the ground behind the card, grinding, shedding earth.
    let slab = null;
    later(5900, () => {
      slab = at(fx(back(), 'slab story rise', { '--life': ms(T - 6700) }), c.x, sy);
      Object.assign(slab.style, { width: px(sw), height: px(sh) });
      slab.innerHTML = ART.storySlab(sw, sh) + ART.storySlabNames(sw, sh);
      quake(6, 2600);
      sprayIn(back(), 90, 2400, () => ({ x: c.x + rand(-sw / 2, sw / 2), y: bottom - rand(0, 20), dx: rand(-200, 200), dy: rand(-260, -60), s: rand(4, 12),
        c: '#6e604a', spin: rand(-400, 400), life: rand(900, 1500), fall: true, g: 0, s0: 1, cls: 'rock' }));
      spray(back(), 30, () => ({ x: c.x + rand(-sw / 2, sw / 2), y: bottom, dx: rand(-80, 80), dy: -rand(30, 90), s: rand(30, 60), c: 'rgba(150, 135, 110, .4)', life: rand(1600, 2400), delay: rand(0, 1800), g: 0, cls: 'puffball' }));
    });
    // The titans' names light up in gold, one by one, each with a blow that shakes the page.
    const names = ['ΚΡΟΝΟΣ', 'ΑΤΛΑΣ', 'ΥΠΕΡΙΩΝ', 'ΩΚΕΑΝΟΣ', 'ΘΕΙΑ', 'ΡΕΑ', 'ΜΝΗΜΟΣΥΝΗ'], line = names.join(' · ');
    names.forEach((n, i) => later(8600 + i * 420, () => {
      const lit = slab && slab.querySelectorAll('.tname')[i];
      if (!lit) return;
      lit.classList.add('lit');
      const at0 = line.indexOf(n), mid = (at0 + n.length / 2) / line.length, len = sw - 2 * 16 - 90, nx = c.x - len / 2 + mid * len;
      for (const ly of [sy - sh / 2 + 16 + 58, sy + sh / 2 - 16 - 40]) glow(back(), nx, ly - 8, { c: 'rgba(255, 207, 90, .8)', s: 90 + n.length * 10, life: 900, peak: 0.8 });
      quake(3 + i, 260);
    }));
    // The ground splits open along the foot of the tablet, red light welling up from below.
    later(11800, () => {
      const lava = cracks(back(), 'lava story', c.x, bottom + 4, 12, Math.hypot(innerWidth, innerHeight) * 0.7, 0, 700);
      for (const path of [...lava.children]) { const edge = path.cloneNode(); edge.classList.add('edge'); lava.insertBefore(edge, path); }
      for (let i = 0; i < 6; i++) glow(back(), innerWidth * (i + 0.5) / 6, bottom + 10, { c: 'rgba(255, 110, 30, .75)', s: innerWidth / 3, life: T - 11800 - 1500, peak: 0.55, delay: i * 90 });
      quake(12, 1800);
      spray(back(), 40, () => ({ x: rand(0, innerWidth), y: bottom + rand(0, 30), dx: rand(-40, 40), dy: -rand(80, 220), s: rand(26, 50), c: 'rgba(120, 110, 100, .45)', life: rand(1600, 2600), delay: rand(0, 2400), g: 0, cls: 'puffball' }));
    });
    // Act 3: two great columns rise beside the tablet...
    later(11000, () => {
      const w = Math.max(50, Math.min(140, (innerWidth - sw) / 2 - 30));   // a margin to the screen edge
      for (const side of [-1, 1]) {
        // Each column stands on the same ground as the tablet and rises exactly to its top.
        const col = fx(back(), 'column story', { '--life': ms(T - 11800), '--h': px(sh) });
        Object.assign(col.style, { width: px(w), left: px(c.x + side * (sw / 2 + w / 2 + 6) - w / 2), bottom: px(innerHeight - bottom) });
        col.innerHTML = ART.storyColumn(w, sh);
      }
      quake(6, 2200);
    });
    // ...and unseen titans hurl boulders across the sky from beyond the edges of the page.
    const boulder = ART.storyBoulder();
    for (let i = 0; i < 9; i++) later(12600 + i * 380 + rand(0, 160), () => {
      const el = fx(back(), 'sboulder', { '--s': px(rand(50, 110)) }), fromLeft = i % 2 === 0, W = innerWidth, H = innerHeight;
      el.innerHTML = boulder;
      const x0 = fromLeft ? -120 : W + 120, x1 = fromLeft ? W + 120 : -120, y0 = H * rand(0.35, 0.7), peak = H * rand(0.02, 0.2), spin = rand(200, 520) * (fromLeft ? 1 : -1);
      run(0, rand(1800, 2400), t => { const x = x0 + (x1 - x0) * t, y = y0 + (peak - y0) * 4 * t * (1 - t) + (t > 0.5 ? 0 : 0);
        el.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px) rotate(' + (spin * t).toFixed(1) + 'deg)';
        if (Math.random() < 0.3) bit(back(), x, y, { s: rand(14, 26), c: 'rgba(150, 135, 110, .35)', life: 700, g: 0, cls: 'puffball' });
        if (t === 1) el.remove(); });
    });
    // Act 4.
    later(16300, () => {
      title('TITANIC', 'stone', 0, 5200);
      quake(22, 2200, 400);
      glow(back(), c.x, c.y, { c: 'rgba(255, 241, 204, .85)', s: Math.max(sw, sh) * 1.3, life: 900, peak: 0.7 });
      spray(back(), 120, () => ({ x: rand(0, innerWidth), y: -20, dx: rand(-40, 40), dy: innerHeight + 60, s: rand(4, 16),
                                  c: '#6e6555', spin: rand(-300, 300), life: rand(1600, 2800), delay: rand(400, 3800), fall: true,
                                  g: 0, s0: 1, cls: 'rock' }));
    });
    // Closing act: a stone titan rises from the earth behind the card and opens its eyes.
    later(21100, () => {
      const c2 = cardCenter(), tw = Math.min(innerWidth * 1.1, 1100);
      const top = Math.max(-tw * 0.1, c2.top - 50 - tw * 0.65 * 0.354);   // its eyes end up just above the card
      at(fx(back(), 'titan', { '--w': px(tw), '--rise': px(innerHeight + 4 - top), '--life': ms(T - 21100 - 300) }), c2.x, innerHeight + 4).innerHTML = ART.storyTitan();
      quake(8, 2200);
      spray(back(), 70, () => ({ x: rand(0, innerWidth), y: innerHeight - rand(0, 40), dx: rand(-80, 80), dy: -rand(60, 220), s: rand(20, 46),
        c: 'rgba(150,140,120,.5)', life: rand(1400, 2200), delay: rand(0, 1400), g: 0, s0: 0.5, s1: 1.6, cls: 'puffball' }));
      later(1500, () => glow(back(), c2.x, top + tw * 0.23, { c: 'rgba(122,255,216,.8)', s: tw * 0.4, life: T - 22600 - 300, peak: 0.6 }));
    });
  },

  // Primordial (57.4 s): the dawn of time, in six acts. Act 1: total darkness and a single point
  // of light. Act 2: the big bang. Act 3: the dust settles into a stormy sky; the first sea rolls
  // in from below, band after band, and volcano islands erupt on its horizon. Act 4: life in the
  // ancient sea: ammonites, trilobites and jellyfish swim past; lightning strikes the water and
  // the first glowing cells appear, then drift up into the card. Act 5: "PRIMORDIAL".
  // Act 6: the first dawn.
  Primordial() {
    const c = cardCenter(), T = FX_MS.Primordial;
    backdrop('#000', 0, 500, T - 1700, 1200, 0.98);
    storyPage(T);
    move('dimcard 3.2s ease-in-out');
    const seed = at(fx(front(), 'seed'), c.x, c.y);
    later(3000, () => seed.remove());
    // Act 2: the big bang.
    later(3000, () => {
      // The light of the bang pours out from the card (behind it, so the page is not washed flat).
      glow(back(), c.x, c.y, { c: '#fff6d8', s: Math.max(innerWidth, innerHeight) * 0.8, life: 1600, peak: 0.85 });
      at(fx(front(), 'bang'), c.x, c.y);
      for (const delay of [0, 160, 340, 600]) ring(front(), c.x, c.y, { c: '#ffd23f', to: 36, life: 1500, delay, w: 5 });
      quake(18, 1800);
      spray(back(), 240, () => {
        const a = rand(0, 2 * Math.PI), d = rand(200, Math.hypot(innerWidth, innerHeight) / 1.4);
        return { x: c.x, y: c.y, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(2, 6), c: pick(['#fff', '#ffe27a', '#ff9f43', '#9fd8ff']),
                 life: rand(1200, 2600), g: 10, s0: 1, s1: 0.4 };
      });
    });
    // Act 3: the dust of the bang settles into a stormy sky, and the first sea rolls in from
    // below, wave band after wave band, with volcano islands smoking on the horizon.
    const W = innerWidth, H = innerHeight, horizon = H * 0.6;
    later(5600, () => {
      paintSky(['30,60,90', '70,40,110', '20,80,90', '90,50,60', '40,40,90'], 0, 2000, T - 5600 - 3200, 1200, 0.85, 30);   // a stormy primeval sky
      spray(back(), 120, () => ({ x: rand(0, W), y: rand(0, horizon), s: rand(1, 3), c: '#fff', op: rand(0.3, 0.9), life: T - 7000, delay: rand(0, 2500), g: 5, cls: 'starry' }));
    });
    const volcanoes = [[W * 0.14, 0.9], [W * 0.82, 1.15], [W * 0.5, 0.55]].map(([x, k]) => ({ x, w: Math.min(W * 0.3, 360) * k }));
    later(6800, () => {
      const cone = ART.storyVolcano();
      for (const v of volcanoes) {
        const el = fx(back(), 'svolcano', { '--w': px(v.w) });
        Object.assign(el.style, { left: px(v.x - v.w / 2), top: px(horizon - v.w * 0.62) });
        el.innerHTML = cone;
        appear(el, 0, 1200, T - 6800 - 1200 - 2400, 1200);
        v.top = [v.x + v.w * 0.007, horizon - v.w * 0.62 + v.w * 0.147];   // the crater
      }
    });
    // Three bands of sea, the far one first; each slides up into place and keeps rolling.
    [[0, '#1e4a5e', 0.6], [1, '#24607a', 0.72], [2, '#2f7a8e', 0.86]].forEach(([i, color, y], _, all) => {
      later(7200 + i * 500, () => {
        const band = fx(back(), 'seaband b' + i);
        band.innerHTML = ART.storyWaves(W + 160, H, H * (y - 0.02) + (i ? 0 : 0), 10 + i * 6, color);
        if (i === 2) band.style.zIndex = 2;   // the near waves stay in front of the dawn's sun
        appear(band, 0, 900, T - 7200 - i * 500 - 900 - 1500, 1200);
        quake(3 + i * 2, 500);
      });
    });
    // Under the near waves: the sea floor with swaying sea lilies and corals, shafts of light
    // slanting down through the water, and bubbles rising.
    later(8400, () => {
      const fH = H * 0.3, floor = fx(back(), 'seafloor');
      Object.assign(floor.style, { top: px(H - fH), height: px(fH), zIndex: 2 });
      floor.innerHTML = ART.storySeaFloor(W, fH);
      appear(floor, 0, 1200, T - 8400 - 1200 - 2600, 1200, 0.95);
      for (let k = 0; k < 5; k++) appear(at(fx(back(), 'seashaft', { '--w': px(rand(40, 110)) }), W * (0.1 + k * 0.2) + rand(-40, 40), H * 0.66), 400 + k * 200, 1400, T - 8400 - 4000, 1200, rand(0.4, 0.7)).style.zIndex = 2;
      spray(back(), 40, () => ({ x: rand(0, W), y: H * rand(0.85, 1), dx: rand(-20, 20), dy: -H * rand(0.15, 0.3), s: rand(4, 9), c: 'rgba(220, 250, 255, .6)', life: rand(2600, 4200), delay: rand(0, 8000), g: 0, cls: 'bubble' }));
    });
    // The volcanoes erupt in turn: lava fountains, glowing smoke, rocks splashing into the sea.
    for (let n = 0; n < 7; n++) later(8600 + n * 1250, () => {
      const v = volcanoes[n % 3];
      if (!v.top) return;
      const [x, y] = v.top;
      glow(back(), x, y, { c: 'rgba(255, 120, 30, .8)', s: v.w * 1.4, life: 1400, peak: 0.8 });
      sprayIn(back(), 26, 500, () => ({ x, y, dx: rand(-v.w * 0.5, v.w * 0.5), dy: -rand(v.w * 0.4, v.w * 1.1), s: rand(4, 10), c: pick(['#ff7a1a', '#ffb03b', '#ffe08a']),
        life: rand(900, 1500), g: 10, fall: true, s0: 1 }), '', 3);
      spray(back(), 8, () => ({ x: x + rand(-10, 10), y, dx: rand(-60, 60), dy: -rand(120, 240), s: rand(30, 60), c: 'rgba(80, 70, 80, .5)', life: rand(2200, 3200), delay: rand(0, 600), g: 0, cls: 'puffball' }));
      quake(4, 500);
    });
    // Act 4: life in the ancient sea. Ammonites, trilobites and jellyfish swim past under the waves.
    const kinds = { ammonite: ART.storyCreature('ammonite'), trilobite: ART.storyCreature('trilobite'), jelly: ART.storyCreature('jelly') };
    for (let i = 0; i < 16; i++) {
      const kind = ['ammonite', 'trilobite', 'jelly', 'ammonite', 'jelly', 'trilobite'][i % 6], dir = i % 2 ? -1 : 1;
      const size = rand(60, 110) * (kind === 'jelly' ? 1.1 : 1), y0 = H * rand(0.72, 0.94), dur = rand(5200, 7600), bob = rand(6, 16), ph = rand(0, 6);
      later(9400 + i * 420, () => {
        const el = fx(back(), 'screature ' + kind + (dir < 0 ? ' left' : ''), { '--s': px(size) });
        el.style.zIndex = 3;
        el.innerHTML = kinds[kind];
        run(0, dur, t => {
          const x = dir > 0 ? -size + (W + size * 2) * t : W + size - (W + size * 2) * t;
          const y = y0 + Math.sin(t * 9 + ph) * bob - (kind === 'jelly' ? t * H * 0.12 : 0);
          el.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px)' + (dir < 0 ? ' scaleX(-1)' : '');
          if (t === 1) el.remove();
        });
      });
    }
    // Lightning strikes the sea; where it hits, the water glows and the first living cells appear.
    const seaStrike = (x1, big) => {
      const y1 = H * rand(0.66, 0.74), bolt = screenSvg(front(), 'bolt story');
      const main = jagged(x1 + rand(-120, 120), -10, x1, y1, 14, 50);
      let art = ART.storyBolt(main.points, big ? 24 : 16);
      for (let i = 0; i < 3; i++) { const [x, y] = main.points[Math.floor(rand(2, main.points.length - 3))]; art += ART.storyBolt(jagged(x, y, x + rand(-140, 140), y + rand(60, 160), 5, 20).points, 8); }
      bolt.innerHTML = art;
      bolt.addEventListener('animationend', () => bolt.remove());
      glow(back(), x1, 0, { c: 'rgba(190, 215, 255, .55)', s: 700, life: 500 });
      glow(back(), x1, y1, { c: 'rgba(160, 255, 140, .8)', s: 340, life: 2200, peak: 0.85 });
      ring(back(), x1, y1, { c: '#b8ffd0', to: 6, life: 1100, w: 3 });
      spray(back(), big ? 30 : 18, () => ({ x: x1 + rand(-40, 40), y: y1 + rand(-10, 30), dx: rand(-120, 120), dy: -rand(40, 200), s: rand(8, 16), c: '#9dff7a', life: rand(2000, 3200), g: 14, cls: 'cell' }));
      quake(big ? 10 : 6, big ? 800 : 450);
    };
    [[11600, 0.24], [13000, 0.7], [14300, 0.4], [15600, 0.86]].forEach(([when, u], i) => later(when, () => seaStrike(W * u, i === 3)));
    // The glowing cells drift up out of the sea and gather into the card.
    later(16800, () => {
      spray(back(), 46, () => { const x = rand(0, W), y = H * rand(0.7, 0.95); return { x, y, dx: c.x + rand(-40, 40) - x, dy: c.y + rand(-30, 30) - y, s: rand(8, 14), c: '#9dff7a',
        life: rand(1400, 1900), delay: rand(0, 900), g: 14, s0: 1, s1: 0.4, cls: 'cell' }; });
      later(1700, () => { glow(back(), c.x, c.y, { c: 'rgba(170, 255, 150, .85)', s: Math.max(c.width, c.height) * 1.6, life: 1200, peak: 0.85 }); move('gleam 1.2s ease-out'); });
    });
    // Act 5: the title.
    later(18800, () => {
      title('PRIMORDIAL', 'primordial', 600, 5000);
      caption('the dawn of time', 'divine', 1400, 4000);
      quake(12, 1800, 600);
    });
    // Closing act: the first dawn. A painted sun climbs out of the steaming sea, and ferns unfurl.
    later(24000, () => {
      const W = innerWidth, H = innerHeight, c2 = cardCenter();
      at(fx(back(), 'epicsun', { '--s': px(Math.min(W, H) * 0.5), '--life': ms(T - 24000 - 300) }), c2.x, H * 0.75).innerHTML = ART.storySun(400);
      glow(back(), c2.x, H * 0.6, { c: 'rgba(255,200,120,.85)', s: Math.max(W, H), life: T - 24000 - 300, peak: 0.7 });
      const fern = ART.storyFern();
      for (let i = 0; i < 16; i++) at(fx(back(), 'fern', { '--h': px(rand(H * 0.18, H * 0.34)), '--delay': ms(300 + i * 90), '--r': rand(-14, 14).toFixed(0) + 'deg' }),
        (i / 15) * W + rand(-20, 20), H + 6).innerHTML = fern;
      caption('...and then, life.', 'story', 900, 1800);
    });
  },

  // Immortal (64.6 s): the phoenix, in six acts. Act 1: darkness, rising embers, the card glows
  // with heat. Act 2: time itself: an hourglass stands beside the card and a tree beside it goes
  // through the seasons (blossom, summer, autumn, snow) as the sand runs and the card fades with
  // the years; the last grain falls, the glass shatters and the spilled years catch fire in a
  // ring round the card. Act 3: in the embers a heart beats. Act 4: rebirth: a flash, the card returns, and a giant
  // phoenix rises out of it, wings wider than the screen, and screams; it shrinks, circles the
  // card trailing fire and lands on top of it, wings spread. Act 5: "IMMORTAL". Act 6: the egg hatches.
  Immortal() {
    const c = cardCenter(), T = FX_MS.Immortal;
    backdrop('#060302', 0, 800, T - 2200, 1400, 0.96);
    paintSky(['90,30,10', '140,60,20', '50,15,10', '110,40,40'], 0, 800, T - 2200, 1400, 0.85, 34);
    storyPage(T);
    glow(back(), c.x, c.y, { c: '#ff7a1a', s: 520, life: 5200, peak: 0.6 });
    spray(back(), 90, () => ({ x: rand(c.left - 140, c.right + 140), y: rand(c.bottom - 20, innerHeight + 20), dx: rand(-40, 40), dy: -rand(160, 420),
                               s: rand(2, 5), c: pick(['#ffb03b', '#ff7a1a', '#ffe08a']), life: rand(1800, 2800), delay: rand(0, 4400), g: 8, s0: 1, s1: 0.3 }));
    move('shiver .07s linear 30 1.6s');
    // Act 2: time itself. An hourglass stands to the left of the card and a tree to the right;
    // as the sand runs, the tree goes through the seasons: blossom, summer, autumn, winter.
    const W = innerWidth, H = innerHeight;
    const gw = Math.max(80, Math.min(170, c.left - 40, W * 0.16)), gh = gw * 260 / 160, gx = Math.max(gw * 0.55, c.left - gw * 0.75), gy = H * 0.94 - gh;
    const tw = Math.max(130, Math.min(380, W - c.right - 10, W * 0.3)), th = tw * 240 / 200, tx = Math.min(W - tw * 0.5, c.right + tw * 0.45), ty = H * 0.97 - th;
    const glass = fx(back(), 'tglass', { '--w': px(gw), '--run': ms(8000) });
    Object.assign(glass.style, { left: px(gx - gw / 2), top: px(gy), zIndex: 2 });
    const seasons = ['spring', 'summer', 'autumn', 'winter'], trees = [];
    // An old garden round them: a broken arch and column stubs in long grass, under a sky that
    // changes colour with each season.
    const skies = ['radial-gradient(ellipse at 70% 30%, rgba(255, 190, 220, .55), rgba(150, 190, 240, .35) 60%, transparent)',
                   'radial-gradient(ellipse at 70% 20%, rgba(255, 230, 140, .6), rgba(120, 190, 240, .35) 60%, transparent)',
                   'radial-gradient(ellipse at 70% 40%, rgba(255, 140, 60, .55), rgba(140, 60, 40, .35) 60%, transparent)',
                   'radial-gradient(ellipse at 50% 30%, rgba(210, 225, 255, .5), rgba(90, 110, 150, .4) 60%, transparent)'];
    const skyEls = skies.map(bg => { const el = fx(back(), 'seasonsky'); el.style.background = bg; el.style.opacity = 0; return el; });
    const garden = fx(back(), 'sgarden'), gH = H * 0.34;
    Object.assign(garden.style, { top: px(H - gH), height: px(gH) });
    later(4200, () => {
      // The broken arch stands clear of the hourglass: beside it if there is room, otherwise big
      // enough that the hourglass stands inside it, framed by the ruin.
      const room = gx - gw / 2 - 16, hgTop = gy - (H - gH);
      const arch = room >= 110 ? { x: Math.max(8, room - Math.min(230, room - 8)), w: Math.min(230, room - 8), top: Math.max(gH * 0.08, hgTop + 30), stub: false }
                               : { x: gx - gw * 0.95, w: gw * 1.9, top: hgTop - gw * 0.1, stub: false };
      garden.innerHTML = ART.storyGardenRuin(W, gH, arch);
      appear(garden, 0, 900, 8800 - 900, 1600, 0.95);
      glass.innerHTML = ART.storyTimeGlass();
      appear(glass, 0, 700, 8800 - 700, 0);
      // The four trees are built one at a time, a little apart, and painted at once (nearly
      // invisible), so no season change has to draw a whole tree in the middle of the show.
      seasons.forEach((sn, i) => later(i * 250, () => {
        const el = fx(back(), 'stree', { '--w': px(tw) });
        Object.assign(el.style, { left: px(tx - tw / 2), top: px(ty), zIndex: 2 });
        el.innerHTML = ART.storySeasonTree(sn);
        el.style.opacity = 0.001;
        trees[i] = el;
      }));
    });
    later(4800, () => { glass.classList.add('run'); move('agecard 11.6s linear'); });   // the sand runs; the card fades slowly with the years
    const seasonAir = {
      spring: () => ({ x: tx + rand(-tw * 0.4, tw * 0.4), y: ty + rand(th * 0.1, th * 0.45), dx: rand(-260, -40), dy: rand(60, 220), s: rand(8, 13), c: pick(['#f4b8d0', '#fbe0ea']), life: rand(2200, 3200), spin: rand(-300, 300), g: 0, cls: 'tpetal' }),
      summer: () => ({ x: rand(0, W), y: rand(H * 0.4, H), dx: rand(-60, 60), dy: rand(-80, 20), s: rand(4, 7), c: '#fff27a', life: rand(1600, 2600), g: 12, s0: 0.4, s1: 1 }),
      autumn: () => ({ x: tx + rand(-tw * 0.45, tw * 0.45), y: ty + rand(th * 0.1, th * 0.5), dx: rand(-220, 80), dy: rand(H * 0.2, H * 0.4), s: rand(12, 18), c: pick(['#e07a2a', '#f0b040', '#b84a1a']), life: rand(2400, 3400), spin: rand(-400, 400), g: 0, cls: 'tleaf' }),
      winter: () => ({ x: rand(0, W), y: -10, dx: rand(-60, 60), dy: H * rand(0.6, 1), s: rand(3, 7), c: '#f4f8ff', life: rand(2600, 3800), g: 4 }),
    };
    seasons.forEach((sn, i) => later(4800 + i * 2000, () => {
      if (!trees[i]) return;
      trees[i].style.transition = 'opacity ' + ms(700);
      trees[i].style.opacity = 1;
      if (i) { const old = trees[i - 1]; old.style.transition = 'opacity ' + ms(900); later(200, () => { old.style.opacity = 0; }); later(1300, () => old.remove()); }   // gone once faded, so it costs nothing
      glow(back(), tx, ty + th * 0.4, { c: ['rgba(255, 190, 220, .6)', 'rgba(255, 240, 140, .55)', 'rgba(255, 150, 60, .55)', 'rgba(200, 225, 255, .55)'][i], s: tw * 2.2, life: 2000, peak: 0.6 });
      skyEls[i].style.transition = 'opacity ' + ms(800); skyEls[i].style.opacity = 1;
      if (i) skyEls[i - 1].style.opacity = 0;
      if (i === 3) later(1800, () => { skyEls[3].style.opacity = 0; });
      sprayIn(back(), 26, 1800, seasonAir[sn], '', 6);
      if (sn === 'summer') spray(back(), 8, () => ({ x: rand(W * 0.1, W * 0.9), y: rand(H * 0.55, H * 0.85), dx: rand(-160, 160), dy: rand(-120, 40), s: rand(14, 20), c: pick(['#f0a040', '#8ab8f0', '#f070a0']),
        life: rand(1600, 2000), g: 0, cls: 'butterfly' }));   // butterflies
      if (sn === 'autumn') for (let k = 0; k < 7; k++) {   // geese flying south in a V
        const v = Math.abs(k - 3), el = at(fx(back(), 'goose', { '--dx': px(-W * 1.3), '--life': ms(2000) }), W + 40 + v * 28, H * 0.12 + v * 16 * (k < 3 ? -1 : 1) * 0 + v * 14);
        el.textContent = '\u2228'; }
      caption(['spring', 'summer', 'autumn', 'winter'][i], 'story', 300, 1300);
    }));
    // The last grains fall; the glass trembles, cracks and shatters, and the spilled years catch fire.
    later(12400, () => glass.classList.add('shake'));
    later(13000, () => {
      const gcx = gx, gcy = gy + gh / 2;
      glass.remove();
      trees.forEach(t => { t.style.transition = 'opacity ' + ms(1600); t.style.opacity = 0; });
      glow(back(), gcx, gcy, { c: 'rgba(255, 244, 220, .9)', s: gw * 3, life: 900, peak: 0.9 });
      ring(back(), gcx, gcy, { c: '#e8f4ff', to: 6, life: 800, w: 3 });
      spray(back(), 40, () => { const a = rand(0, 2 * Math.PI), d = rand(80, 360);   // glass shards
        return { x: gcx, y: gcy, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(5, 12), c: '#dfeefa', life: rand(700, 1200), spin: rand(-600, 600), g: 0, fall: true, s0: 1, cls: 'gshard' }; });
      spray(back(), 70, () => ({ x: gcx + rand(-gw * 0.3, gw * 0.3), y: gcy, dx: c.x - gcx + rand(-c.width * 0.6, c.width * 0.6), dy: rand(-c.height * 0.6, c.height * 0.4), s: rand(2, 4), c: '#e8b860', life: rand(900, 1400), g: 6, s0: 1, s1: 0.4 }));   // the sand blows to the card
      quake(9, 900);
      // A ring of fire springs up around the card where the sand lands, and burns down to embers.
      later(500, () => {
        const put = storyFire(5);
        glow(back(), c.x, c.y, { c: 'rgba(255, 140, 40, .85)', s: c.width * 2.4, life: 2800, peak: 0.85 });
        for (let i = 0; i < 18; i++) {
          const a = i / 18 * 2 * Math.PI, delay = i * 30;
          put(front(), c.x + Math.cos(a) * c.width * 0.6, rand(46, 80), H - (c.y + Math.sin(a) * c.height * 0.62) - 30, 0.92, 2800 - delay, delay);
        }
        spray(front(), 120, () => ({ x: c.x + rand(-c.width * 0.6, c.width * 0.6), y: c.y + rand(-c.height * 0.5, c.height * 0.6), dx: rand(-40, 40), dy: -rand(140, 380),
          s: rand(8, 18), c: pick(['#ff3a1a', '#ff7a1a', '#ffb03b']), life: rand(800, 1400), delay: rand(0, 2200), g: 14, s0: 1, s1: 0.2, cls: 'wisp' }));
        quake(7, 900);
      });
    });
    // Act 3: in the embers, a heart beats, faster and stronger.
    for (const [k, at] of [[0, 13400], [1, 14300], [2, 15000], [3, 15550]]) {
      later(at, () => { glow(back(), c.x, c.y, { c: '#ff5e1a', s: 180 + k * 110, life: 500 }); quake(2 + k * 2, 300); });
    }
    later(14000, () => gather(back(), 90, c.x, c.y, 0, 1800, { c: () => pick(['#8a8580', '#ff7a1a', '#ffb03b']), s: rand(3, 6), life: 1500 }));
    // Act 4: rebirth.
    later(16200, () => {
      // Rebirth: a blaze of light from the card, behind it, and a smaller one over it.
      glow(back(), c.x, c.y, { c: '#fff3c0', s: Math.hypot(innerWidth, innerHeight), life: 2000, peak: 1 });
      glow(front(), c.x, c.y, { c: 'rgba(255, 236, 180, .8)', s: c.width * 1.1, life: 1000, peak: 0.7 });
      for (const delay of [0, 200, 450]) ring(front(), c.x, c.y, { c: '#ffb03b', to: 40, life: 1600, delay, w: 6 });
      quake(16, 1600);
      rays(back(), c.x, c.y, { c: 'rgba(255, 150, 60, .45)', size: 2000, life: 11000, spin: 50 });
      phoenixFlight(c);
      spray(front(), 70, () => ({ x: c.x + rand(-c.width, c.width), y: c.top - 20, dx: rand(-140, 140), dy: rand(140, 380), s: rand(4, 8),
                                  c: pick(['#ffe08a', '#ffb03b', '#ff7a1a']), life: rand(1800, 3000), delay: rand(300, 6000), g: 12, fall: true, s0: 1, s1: 0.3 }));
      move('exalt 9s ease-in-out .4s');
    });
    // Act 5: the title.
    later(23000, () => {
      title('IMMORTAL', 'immortal', 0, 4800);
      title('it cannot die.', 'immortal-sub', 900, 3800, null, cardCenter().y + Math.min(100, innerWidth * 0.13));   // under the title: the phoenix sits above the card
      for (let i = 0; i < 6; i++) firework(rand(innerWidth * 0.1, innerWidth * 0.9), rand(innerHeight * 0.1, innerHeight * 0.45),
                                           pick(['#ffb03b', '#ff7a1a', '#ffe08a']), 50, 170, 600 + i * 650);
    });
    // Closing act: rebirth. A glowing egg settles above the card, cracks, and bursts into a ring of fire.
    later(26900, () => {
      const c2 = cardCenter(), ew = Math.min(130, c2.height * 0.6);
      const egg = at(fx(front(), 'pegg', { '--w': px(ew) }), c2.x, c2.top - 10);
      egg.innerHTML = ART.storyEgg();
      later(1600, () => egg.classList.add('cracking'));
      later(2600, () => {
        egg.classList.add('hatch');
        glow(back(), c2.x, c2.top, { c: 'rgba(255,176,59,.95)', s: Math.max(innerWidth, innerHeight) * 0.9, life: T - 29500 - 300, peak: 0.85 });
        for (const [col, d] of [['#ffd27a', 0], ['#ff7a1a', 150], ['#e0401a', 300]]) ring(back(), c2.x, c2.top, { c: col, to: 30, life: 1500, delay: d, w: 7 });
        const put = storyFire(4);
        for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI; put(back(), c2.x + Math.cos(a) * (c2.width * 0.62), rand(50, 90), innerHeight - (c2.y + Math.sin(a) * c2.height * 0.7), 0.9, T - 29500 - 400, rand(0, 300)); }
        spray(front(), 40, () => { const a = rand(0, 2 * Math.PI), d = rand(120, 380);
          return { x: c2.x, y: c2.top, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(16, 26), c: '#ffb03b', life: rand(1200, 1800), spin: rand(-300, 300), g: 0, shape: 'feather', cls: 'inked' }; });
        quake(8, 700);
        caption('Reborn.', 'story', 300, 1500);
      });
    });
  },
  // Mythic (69 s): the gods themselves, in seven acts (act 7: the hand from the clouds).
  //   1. The storm: black sky, driving rain, seven lightning strikes on the card.
  //   2. Heaven breaks: the temple rises on golden clouds, a beam of light, a halo, a choir.
  //   3. Pegasus sweeps down out of the light, loops round the card trailing a rainbow, and
  //      alights on top of it, wings raised.
  //   4. A golden laurel wreath floats down and crowns the card; rainbow rays and fireworks.
  //   5. The title: "MYTHIC", 1 in 50,000,000, confetti and fireworks everywhere.
  //   6. Peace: golden light settles and everything fades.
  Mythic() {
    const c = cardCenter(), T = FX_MS.Mythic;
    backdrop('radial-gradient(ellipse at 50% 20%, #1c1640, #04030c 72%)', 0, 600, 4600, 1200, 0.96);
    paintSky(['50,40,110', '30,30,70', '70,60,130'], 0, 600, 4600, 1200, 0.9, 30);
    storyPage(T);
    // Storybook storm clouds roll across the top; when heaven breaks they are pushed apart.
    const W = innerWidth, ih = innerHeight, stormHalf = side => {
      const list = Array.from({ length: 6 }, (_, i) => [side < 0 ? W * (i / 10) : W * (0.5 + i / 10), rand(-20, ih * 0.22), rand(320, 520)]);
      const el = fx(back(), 'storyclouds');
      el.innerHTML = ART.storyClouds(W, ih, list, '#343a5c', '#4d5478');
      appear(el, 0, 800, 5600, 600);
      run(0, 5300, t => { el.style.transform = 'translateX(' + (side * 30 * Math.sin(t * 6)).toFixed(1) + 'px)'; });   // they churn
      // Pushed apart: a small lean inwards first (anticipation), then away to the sides.
      run(5300, 1100, t => { const e = t < 0.25 ? -Math.sin(t / 0.25 * Math.PI) * 0.06 : ((t - 0.25) / 0.75) ** 2; el.style.transform = 'translateX(' + (side * e * W * 0.7).toFixed(1) + 'px)'; });
    };
    stormHalf(-1); stormHalf(1);
    spray(back(), 260, () => ({ x: rand(-100, innerWidth), y: -20, dx: 120, dy: innerHeight + 60, s: 2, c: '#9fb4d8',
                                life: rand(500, 800), delay: rand(0, 5200), g: 0, op: 0.7, s0: 1, cls: 'rain' }));
    MYTHIC_STRIKES.forEach((when, i) => later(when, () => strike(i === MYTHIC_STRIKES.length - 1, true)));
    // Act 2: heaven breaks.
    later(5500, () => {
      backdrop('radial-gradient(ellipse at 50% 0%, #b8913f, #4a3510 40%, #100b03 80%)', 0, 1200, T - 8200, 1500, 0.95);
      paintSky(['220,170,80', '170,110,40', '255,220,140', '120,80,30'], 0, 1200, T - 8200, 1500, 0.8, 34);
      // The temple of the gods rises behind the card on the golden clouds, its roof above the card.
      const base = c.bottom + c.height * 0.12, th = Math.min(Math.min(innerWidth * 0.96, c.width * 1.7) * 230 / 300, base - 14), tw = th * 300 / 230;   // the roof stays on screen
      const temple = at(fx(back(), 'storytemple'), c.x - tw / 2, base - th);
      temple.style.width = px(tw);
      temple.innerHTML = ART.storyTemple();
      appear(temple, 0, 900, T - 8200, 1500);
      run(0, 2200, t => { temple.style.transform = 'translateY(' + ((1 - backOut(t, 1.1)) * ih * 0.5).toFixed(1) + 'px)'; });
      // Golden storybook clouds rise along the bottom, overshooting a little and settling.
      const gold = fx(back(), 'storyclouds');
      gold.innerHTML = ART.storyClouds(W, ih, Array.from({ length: 9 }, (_, i) => [W * (i / 8) + rand(-40, 40), ih * rand(0.9, 1.02), rand(300, 460)]), '#f2d79c', '#fff3d0', 0.6);
      appear(gold, 0, 900, T - 8200, 1500);
      run(0, 1800, t => { gold.style.transform = 'translateY(' + ((1 - backOut(t, 1.3)) * ih * 0.3).toFixed(1) + 'px)'; });
      glow(back(), c.x, 0, { c: '#fffbe6', s: Math.max(innerWidth, innerHeight) * 0.9, life: 1800, peak: 0.9 });   // heaven's light pours down from the top
      at(fx(back(), 'beam', { '--life': ms(T - 7000) }), c.x, 0).style.height = px(c.y);
      fx(back(), 'aurora', { '--life': ms(T - 7000) });
      fx(resultCard(), 'halo', { '--life': ms(T - 6500) });
      caption(pick(['The gods have spoken.', 'Written in the stars.', 'A legend among legends.']), 'divine', 700, 3800);
      spray(back(), 140, () => ({ x: rand(0, innerWidth), y: rand(innerHeight * 0.3, innerHeight + 20), dx: rand(-40, 40),
                                  dy: -rand(200, 500), s: 6, c: '#fff0b8', life: rand(2200, 3800), delay: rand(0, 4500), g: 12 }));
    });
    // Act 3: Pegasus. The winged horse of the gods sweeps down out of the light, loops round the
    // card trailing a rainbow, and alights on top of it, wings raised.
    const pw = Math.min(W * 0.3, 340), ph = pw * 200 / 300;
    const perch = { x: Math.min(W - pw - 4, c.right - pw * 0.8), y: c.top + 4 - ph * 0.93 };   // the horse's top-left when perched, hooves on the card's top edge, at its right corner
    const rx = c.width * 0.5 + pw * 0.45, ry = c.height * 0.5 + ph * 0.35;
    const keys = [
      { t: 0, x: W + pw * 0.2, y: ih * 0.02, k: 0.45 },
      { t: 0.16, x: W * 0.62, y: ih * 0.08, k: 0.6 },
      { t: 0.3, x: c.x - rx - pw / 2, y: c.y - ph / 2, k: 0.85 },   // down the left side
      { t: 0.44, x: c.x - pw / 2, y: c.y + ry - ph / 2, k: 1.05 },  // under the card, near and big
      { t: 0.58, x: c.x + rx - pw / 2, y: c.y - ph / 2, k: 0.9 },   // up the right side
      { t: 0.76, x: c.x + c.width * 0.25, y: Math.max(-ph * 0.2, c.top - ph * 1.6), k: 0.8 },   // over the top, then down onto the corner
      { t: 1, x: perch.x, y: perch.y, k: 1 },
    ];
    let horse = null;
    later(10200, () => {
      horse = fx(back(), 'pegasus', { '--w': px(pw) });
      horse.innerHTML = ART.storyPegasus();
      horse.style.zIndex = 3;
      glow(back(), W, 0, { c: 'rgba(255, 252, 235, .9)', s: Math.max(W, ih) * 0.7, life: 1400, peak: 0.8 });
    });
    let lastX = null, facing = 1;
    run(10300, 5600, t => {
      if (!horse) return;
      const e = t < 0.9 ? t : 0.9 + (1 - (1 - (t - 0.9) / 0.1) ** 2) * 0.1;   // it eases into the landing
      const p = flight(keys, e), cx = p.x + pw / 2, cy = p.y + ph / 2;
      if (lastX !== null && Math.abs(p.x - lastX) > 0.6) facing = p.x < lastX ? 1 : -1;   // the drawing faces left
      if (t > 0.93) facing = 1;   // lands facing left, into the card
      lastX = p.x;
      horse.style.transform = 'translate(' + p.x.toFixed(1) + 'px, ' + p.y.toFixed(1) + 'px) scale(' + (p.k * facing).toFixed(3) + ', ' + p.k.toFixed(3) + ')';
      // In front of the card while it passes below it, behind it otherwise.
      const under = (e > 0.36 && e < 0.52) || e > 0.95;   // and when it stands on the card
      if (horse.dataset.under !== String(under)) { horse.dataset.under = under; (under ? front() : back()).appendChild(horse); }
      if (t < 0.96) for (let j = 0; j < 2; j++) bit(back(), cx + rand(-pw * 0.1, pw * 0.1) * p.k + facing * pw * 0.3 * p.k, cy + rand(-10, 10), { s: rand(10, 16) * p.k, c: 'hsl(' + Math.round((t * 900 + j * 30) % 360) + ' 90% 70%)', life: rand(800, 1200), g: 12, s0: 1, s1: 0.3 });
      if (t === 1) {
        horse.classList.add('perched');
        // If its raised wings would poke off the top of the screen, it settles a little smaller,
        // shrinking round its hooves so they stay on the card.
        requestAnimationFrame(() => {
          const top = Math.min(...[...horse.querySelectorAll('.pwing'), horse].map(el => el.getBoundingClientRect().top));
          const hoof = c.top + 4, tall = (hoof - top) * 1.12, room = hoof - 10;
          if (tall > room) {
            horse.style.transformOrigin = '50% 93%';
            horse.style.transition = 'transform ' + ms(500) + ' ease-out';
            horse.style.transform += ' scale(' + Math.max(0.5, room / tall).toFixed(3) + ')';
          }
        });
        glow(back(), perch.x + pw / 2, c.top, { c: 'rgba(255, 246, 200, .9)', s: pw * 2, life: 1400, peak: 0.85 });
        ring(back(), perch.x + pw / 2, c.top, { c: '#fff0b8', to: 8, life: 900, w: 3 });
        spray(back(), 30, () => ({ x: perch.x + pw * rand(0.3, 0.8), y: c.top, dx: rand(-160, 160), dy: -rand(40, 200), s: rand(3, 6), c: '#ffe9a8', life: rand(700, 1200), g: 10 }));
        quake(5, 400);
        move('gleam 1.4s ease-out');
      }
    });
    // Act 4: a golden laurel wreath floats down from heaven and crowns the card; fireworks.
    later(16700, () => {
      const lw = Math.min(c.width * 0.5, 260), wreath = at(fx(back(), 'slaurel', { '--w': px(lw) }), c.x - c.width * 0.12 - lw / 2, 0);   // left of the horse
      wreath.innerHTML = ART.storyLaurel();
      wreath.style.zIndex = 3;
      const y1 = c.top - 28 - lw * 130 / 200 * 0.85;   // above the card as it rises
      run(0, 2200, t => { const e = 1 - (1 - t) ** 3; wreath.style.transform = 'translateY(' + (-lw + (y1 + lw) * e).toFixed(1) + 'px) rotate(' + (Math.sin(t * 8) * 6 * (1 - t)).toFixed(1) + 'deg)'; });
      appear(wreath, 0, 600, T - 16700 - 600 - 9000, 1200);
      later(2200, () => {
        glow(back(), c.x, c.top, { c: 'rgba(255, 220, 120, .95)', s: c.width * 1.6, life: 1600, peak: 0.9 });
        rays(back(), c.x, c.y, { c: 'rgba(255, 255, 255, .35)', size: 2600, life: T - 19000, spin: 60, cls: 'rainbow' });
        move('exalt 9s ease-in-out');
        quake(8, 800);
      });
      for (let i = 0; i < 7; i++) firework(rand(innerWidth * 0.1, innerWidth * 0.9), rand(innerHeight * 0.08, innerHeight * 0.45), 'rainbow', 60, 220, 2600 + i * 360);
    });
    // The horse takes off again as the title comes, over the card and away up to the left.
    later(21300, () => {
      if (!horse) return;
      horse.classList.remove('perched');
      run(0, 2600, t => { const e = t * t; horse.style.transform = 'translate(' + (perch.x - e * (perch.x + pw * 1.6)).toFixed(1) + 'px, ' + (perch.y - e * (perch.y + ph * 1.5)).toFixed(1) + 'px) scale(' + (1 - e * 0.5).toFixed(3) + ')';
        if (t === 1) horse.remove(); });
    });
    // Act 5: the title.
    later(21500, () => {
      glow(back(), c.x, c.y, { c: '#fff', s: Math.max(innerWidth, innerHeight) * 0.9, life: 1200, peak: 0.9 });
      title('MYTHIC', 'mythic', 200, 6000);
      title('1 in 50,000,000', 'mythic-sub', 900, 5200, null, cardCenter().y + Math.min(110, innerWidth * 0.15));
      spray(front(), 240, () => ({ x: rand(0, innerWidth), y: -20, dx: rand(-120, 120), dy: innerHeight + 60, s: rand(7, 12),
                                   c: hue(), spin: rand(-900, 900), life: rand(3000, 5000), delay: rand(0, 3200), fall: true,
                                   cls: 'confetti', s0: 1, g: 0 }));
      for (let i = 0; i < 12; i++) {
        firework(rand(innerWidth * 0.05, innerWidth * 0.95), rand(innerHeight * 0.05, innerHeight * 0.5), 'rainbow', 70, 240, 300 + i * 420);
      }
      quake(10, 1200);
    });
    // Act 6: peace.
    later(27200, () => spray(back(), 80, () => ({ x: rand(0, innerWidth), y: rand(0, innerHeight), dx: rand(-20, 20), dy: -rand(40, 120),
                                                   s: 5, c: '#ffe9a8', life: rand(2000, 2700), g: 12 })));
    // Closing act: a great hand reaches down out of the clouds and touches the card with a spark.
    later(28700, () => {
      const c2 = cardCenter(), hw = Math.min(innerWidth * 0.62, 640);
      const hand = at(fx(front(), 'godhand', { '--w': px(hw), '--life': ms(T - 28700 - 300) }), 0, Math.max(0, c2.top - hw * 0.5));
      hand.innerHTML = ART.storyGodHand();
      const tipX = hw * 0.97, tipY = Math.max(0, c2.top - hw * 0.5) + hw * 0.38;
      later(1500, () => {
        glow(back(), Math.min(tipX, c2.left + 30), tipY, { c: 'rgba(255,250,220,.95)', s: Math.max(c2.width, c2.height) * 2.4, life: T - 30200 - 300, peak: 0.9 });
        ring(front(), Math.min(tipX, c2.left + 30), tipY, { c: '#fffae0', to: 24, life: 1300, w: 5 });
        spray(front(), 60, () => { const a = rand(0, 2 * Math.PI), d = rand(40, 260);
          return { x: Math.min(tipX, c2.left + 30), y: tipY, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(3, 6), c: '#fffae0', life: rand(700, 1300), g: 10 }; });
        quake(6, 500);
        move('gleam 1.6s ease-out');
      });
    });
  },

  // Transcendent (77.6 s): beyond, in six acts. Act 1: stillness, deep indigo, and everything
  // starts to float upwards: great islands drift up past the card. Act 2: roots of light spread
  // under the card and a world tree grows up from behind it, bough by bough. Act 3: a light opens
  // at every bough tip, one for each tier below, worst first, until the crown glows like a tree
  // of lanterns; luminous leaves drift down. Act 4: the lights let go and stream into the card,
  // the tree blossoms white and the card lifts. Act 5: white light, "TRANSCENDENT".
  // Act 6: the portal.
  Transcendent() {
    const c = cardCenter(), T = FX_MS.Transcendent;
    // Big enough that the geometry's outer rings (and the tesseract) reach well past the card.
    const size = Math.max(Math.min(innerWidth, innerHeight) * 0.95, Math.hypot(c.width, c.height) * 1.35);
    backdrop('radial-gradient(circle at 50% 45%, #1b1440, #07051a 70%)', 0, 1600, T - 3200, 1600, 0.97);
    paintSky(['60,40,140', '30,20,90', '100,70,170', '40,60,140'], 0, 1600, T - 3200, 1600, 0.85, 34);
    storyPage(T);
    at(fx(front(), 'beacon', { '--life': ms(5200) }), c.x, Math.max(40, c.top - 50));
    // Everything floats upwards: painted islands drift slowly up past the card at three depths:
    // small pale ones far off, bigger ones nearer, and one huge island that passes in front at
    // the edge. Each has something on top (a temple, a ruined arch, trees), and some a waterfall.
    const m = Math.min(innerWidth, innerHeight), isles = [
      // [delay, duration, width, side, depth: 0 far, 1 middle, 2 near, what's on top, waterfall]
      [0, 26000, m * 0.22, -1, 0, 'trees', null], [1800, 21000, m * 0.4, 1, 1, 'temple', 'right'],
      [5200, 26000, m * 0.2, 1, 0, 'arch', null], [8200, 21000, m * 0.36, -1, 1, 'arch', 'left'],
      [11600, 26000, m * 0.24, -1, 0, 'temple', null], [14200, 9500, m * 0.9, 1, 2, 'trees', 'left'], [15500, 20000, m * 0.38, 1, 1, 'trees', 'right'],
    ];
    isles.forEach(([delay, dur, w, side, depth, on, fall]) => later(delay, () => {   // each is drawn when it sets off, so the start has less to draw
      const h = w * 330 / 200, cx = side < 0 ? rand(0.08, 0.2) * innerWidth : rand(0.8, 0.92) * innerWidth;
      // The near one passes in front, so it keeps to the edge of the screen, clear of the card.
      const left = depth === 2 ? (side < 0 ? Math.min(c.left + 30, w * 0.45) - w : Math.max(c.right - 30, innerWidth - w * 0.45)) : cx - w / 2;
      const isle = at(fx(depth === 2 ? front() : back(), 'isle'), left, innerHeight);
      isle.style.width = px(w);
      isle.style.opacity = 0;
      if (depth === 0) isle.style.filter = 'saturate(.6) brightness(.7)';
      isle.innerHTML = ART.storyIsle({ on, fall });
      const turn = rand(0, 6);
      run(0, dur, t => {
        isle.style.opacity = Math.min(depth === 0 ? 0.85 : 1, t * 10, (1 - t) * 10).toFixed(2);
        isle.style.transform = 'translateY(' + (-t * (innerHeight + h * 0.9)).toFixed(1) + 'px) rotate(' + (Math.sin(t * 3 + turn) * 3).toFixed(2) + 'deg)';
      });
    }));
    // Act 2: the world tree. Roots of light spread under the card, and a great tree grows up from
    // behind it, bough by bough, its crown spreading high above the floating islands.
    const H = innerHeight, all = [...BAD_TIERS].reverse().concat(TIERS.slice(0, TIERS.indexOf('Transcendent')));
    // Wide enough that its crown spreads well out past the card on both sides (the drawing is stretched to fit).
    const trh = H * 1.02, trw = Math.max(trh * 600 / 700, Math.min(innerWidth * 1.02, c.width * 2.4)), trl = c.x - trw / 2, trt = H + 8 - trh;
    let tree = null, lights = [];
    later(4600, () => {
      const drawn = ART.storyWorldTree();
      tree = fx(back(), 'wtree', { '--w': px(trw) });
      Object.assign(tree.style, { left: px(trl), top: px(trt), height: px(trh) });
      tree.innerHTML = drawn.svg.replace('<svg ', '<svg preserveAspectRatio="none" ').replace(/--d:(\d+)ms/g, (_, n) => '--d:' + ms(+n));   // its boughs grow in on the effect's slowed clock
      appear(tree, 0, 400, 31200 - 4600 - 400, 1400);
      glow(back(), c.x, H, { c: 'rgba(170, 225, 255, .75)', s: Math.max(innerWidth, H) * 0.9, life: 2400, peak: 0.7 });
      quake(5, 1600);
      // The bough tips, in the order they grow; each will hang a light of one tier.
      const tips = drawn.tips.slice().sort((a, b) => a[2] - b[2]);
      lights = tips.map(([x, y, d], i) => {
        const el = fx(tree, 'tlight', { '--c': colorOf(all[Math.floor(i * all.length / tips.length)]) });
        Object.assign(el.style, { left: (x / 6).toFixed(2) + '%', top: (y / 7).toFixed(2) + '%' });
        return { el, d };
      });
    });
    // Act 3: the lights. At every bough tip a light opens, one for each tier below, worst first,
    // until the whole crown glows like a tree of lanterns; luminous leaves drift down.
    later(7000, () => lights.forEach(({ el }, i) => later(i * 120, () => el.classList.add('on'))));
    later(9000, () => {
      sprayIn(back(), 50, 9000, () => ({ x: trl + trw * rand(0.1, 0.9), y: trt + trh * rand(0.05, 0.45), dx: rand(-140, 140), dy: rand(H * 0.3, H * 0.6), s: rand(8, 13),
        c: pick(['#c8f0ff', '#e8d8ff', '#fff3c8']), life: rand(3200, 4600), spin: rand(-300, 300), g: 10, cls: 'tleaf' }), '', 12);
      tree && tree.classList.add('sway');
    });
    // Act 4: the lights let go, worst first, and spiral down round the trunk into the card; the
    // tree blossoms white; the card lifts.
    later(15200, () => {
      const gap = 4200 / Math.max(1, lights.length);
      lights.forEach(({ el }, i) => later(i * gap, () => {
        const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, col = el.style.getPropertyValue('--c');
        el.classList.add('gone');
        bit(back(), x, y, { s: 14, c: col, dx: c.x + rand(-30, 30) - x, dy: c.y + rand(-20, 20) - y, life: 1500, g: 16, s0: 1, s1: 0.3, cls: 'inward' });
        later(1450, () => glow(back(), c.x, c.y, { c: col, s: 240, life: 500 }));
      }));
      later(4200 + 1500, () => { glow(back(), c.x, c.y, { c: '#fff', s: c.width * 1.8, life: 1000, peak: 0.9 }); move('gleam 1.6s ease-out'); quake(8, 900); });
    });
    later(21400, () => {
      glow(back(), c.x, trt + trh * 0.25, { c: 'rgba(240, 235, 255, .85)', s: trw * 1.1, life: 2600, peak: 0.75 });
      spray(back(), 70, () => ({ x: trl + trw * rand(0.08, 0.92), y: trt + trh * rand(0.03, 0.4), dx: rand(-60, 60), dy: rand(-40, 60), s: rand(7, 12), c: pick(['#fff', '#fbe0ea', '#f4efff']),
        life: rand(2400, 4000), delay: rand(0, 1400), spin: rand(-200, 200), g: 8, cls: 'tpetal' }));
      later(800, () => move('exalt 6s ease-in-out'));
      later(2000, () => rays(back(), c.x, c.y, { c: 'rgba(220, 205, 255, .4)', size: 2200, life: 9000, spin: 25 }));
    });
    // Act 5: white light and the title.
    later(27000, () => {
      glow(back(), c.x, c.y, { c: '#f4efff', s: Math.max(innerWidth, innerHeight) * 1.1, life: 1800, peak: 0.95 });   // white light from behind the card
      for (const delay of [0, 250, 550]) ring(front(), c.x, c.y, { c: '#ece4ff', to: 44, life: 1800, delay, w: 4 });
      quake(10, 1400);
      move('dimcard 7.6s ease-in-out .3s');   // the card steps back so the title can be read
      title('TRANSCENDENT', 'transcendent', 500, 5600);
      title('top 10 of 1,000,000,001', 'infinite-sub', 1500, 4600, null, c.y + Math.min(110, innerWidth * 0.14));
      sprayIn(front(), 60, 5400, () => ({ x: rand(0, innerWidth), y: rand(0, innerHeight), s: 18, c: pick(['#ece4ff', '#fff', '#d9c9ff']),
                                          life: rand(900, 1400), delay: rand(600, 5600), spin: 90, g: 12, cls: 'pop' }), '✦');
    });
    // Closing act: a stone portal rises behind the card; light swirls inside it and pours out.
    later(32300, () => {
      const c2 = cardCenter(), ph = Math.min(innerHeight * 0.9, c2.height * 2.4);
      at(fx(back(), 'portal', { '--h': px(ph), '--life': ms(T - 32300 - 300) }), c2.x, innerHeight + 4).innerHTML = ART.storyPortal();
      later(1000, () => {
        glow(back(), c2.x, c2.y, { c: 'rgba(255,248,224,.95)', s: Math.max(innerWidth, innerHeight), life: T - 33300 - 300, peak: 0.8 });
        rays(back(), c2.x, c2.y, { c: 'rgba(255, 243, 200, .45)', life: T - 33300 - 300, spin: 30 });
        gather(front(), 70, c2.x, c2.y, 0, 1400, { c: () => pick(['#fff3c8', '#c8b4ff', '#9af0ff']), s: 5 });
      });
      caption('Beyond.', 'whisper pale', 1600, 1800);
    });
  },
  // Zenith (97.2 s): the summit climb, ending beyond the summit under a rainbow. It plays only for the top two rolls.
  //   1. Night: the page fades, the stars and the Moon come out, and the card (you) steps back
  //      to the foot of a mountain whose summit is lost in the clouds.
  //   2. The climb (40 s): the mountain scrolls down past the card, with far ranges sliding slowly
  //      behind it and dark crags rushing past in front: a pine forest with fireflies, a storm of
  //      rain and lightning, ice and driving snow, thick cloud. Every tier is carved on a stone
  //      marker by the trail, worst at the bottom, and lights up in its colour as the card passes.
  //   3. The summit (30 s): the card breaks out above a sea of clouds at dawn and the sun rises.
  //      Beyond the summit, little sky islands with towns on them (a windmill, cottages) drift
  //      past, far ones small and slow behind the peak, near ones big; hot-air balloons rise out
  //      of the clouds; a lighthouse island sails in beside the card and lights its lamp, its
  //      beam sweeping over the card, and a paper lantern for every tier floats up from it;
  //      "ZENITH", and a firework for every tier.
  Zenith() {
    const c = cardCenter(), T = FX_MS.Zenith, W = innerWidth, ih = innerHeight, plan = zenithPlan();
    const H = plan.H;
    // Act 1: night.
    backdrop('linear-gradient(#02040c, #0a1024 60%, #141a33)', 0, 1400, T - 2600, 1200, 1);
    // The night sky, painted once on a canvas: watercolour blotches, sparkle stars and the Moon.
    const sky = fx(back(), 'zsky');
    sky.innerHTML = '<canvas width="' + W + '" height="' + ih + '"></canvas>';
    const g = sky.firstChild.getContext('2d');
    storyWash(g, W, ih * 0.9, ['74,88,150', '96,78,150', '40,60,120', '120,130,190'], 46);
    g.strokeStyle = '#fff4d8'; g.fillStyle = '#fff4d8'; g.lineCap = 'round';
    for (let i = 0; i < 150; i++) {   // stars: little hand-drawn crosses and dots
      const x = rand(0, W), y = rand(0, ih * 0.75), r = rand(1.5, 5);
      g.globalAlpha = rand(0.5, 1);
      if (r > 3.6) { g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r * 1.2); g.lineTo(x, y + r * 1.2); g.stroke(); }
      else { g.beginPath(); g.arc(x, y, r * 0.4, 0, 2 * Math.PI); g.fill(); }
    }
    g.globalAlpha = 1;
    const mx = W * 0.16, my = ih * 0.15, mr = Math.min(W, ih) * 0.05, halo = g.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 3.5);
    halo.addColorStop(0, 'rgba(255,240,210,.3)'); halo.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = halo; g.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
    const moon = new Path2D(brush(blob(mx, my, mr, 12, 1, 0.04), mr * 0.04));   // the Moon: cream wash, craters, ink
    g.fillStyle = '#f6eed6'; g.fill(moon);
    g.fillStyle = 'rgba(190,175,150,.45)';
    [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.3], [-0.05, 0.45, 0.14]].forEach(([dx, dy, r]) => g.fill(new Path2D(brush(blob(mx + dx * mr, my + dy * mr, r * mr, 8, 1, 0.15), 1))));
    g.strokeStyle = INK; g.globalAlpha = 0.75; g.lineWidth = 2.2; g.stroke(moon); g.globalAlpha = 1;
    appear(sky, 300, 1500, T - 2600, 1000);
    // Paper: grain, faint stains and darker edges over the whole picture (but behind the card).
    const paper = fx(back(), 'zsky');
    paper.style.zIndex = 6;
    paper.innerHTML = '<canvas width="' + W + '" height="' + ih + '"></canvas>';
    storyPaper(paper.firstChild.getContext('2d'), W, ih);
    appear(paper, 200, 1600, T - 2400, 1000, 0.9);
    document.body.classList.add('fx-cosmos');   // the page fades away (Infinite's rule)
    later(T - 800, () => document.body.classList.remove('fx-cosmos'));
    // The card climbs (climbcard) and rocks from foot to foot as it walks (zstep, the rotate
    // property, which adds to the transform the climb animates). 16 steps of 1.2 s = the climb.
    move('climbcard ' + (T / 1000).toFixed(1) + 's linear, zstep 1.2s ease-in-out ' + (plan.climb[0] / 1000) + 's 16');
    caption('The summit waits.', 'divine', 500, 1900);
    // Three layers that scroll at different speeds: far ranges, the mountain, near crags.
    const layer = (cls, z, height, inner) => {
      const el = fx(back(), cls);
      el.style.height = px(height);
      el.style.zIndex = z;   // above the dawn sky, the sun and its rays (1), which come later
      el.innerHTML = inner;
      appear(el, 200, 1600, T - 2400, 1000);
      return el;
    };
    // Built a few frames apart (each is a big drawing), the mountain first; all fade in together.
    const mtn = ART.mountain(W, H, ih, plan.peakY), strip = layer('zstrip', 3, H, mtn.lower);
    later(250, () => strip.insertAdjacentHTML('afterbegin', mtn.upper()));   // the upper half, still far off-screen
    let far = null, near = null;
    later(60, () => { far = layer('zstrip', 2, plan.farH, ART.ranges(W, plan.farH, ih)); place(0); });
    later(140, () => { near = layer('zstrip', 4, plan.nearH, ART.foreground(W, plan.nearH, ...plan.nearZones)); place(0); });
    const all = [...BAD_TIERS].reverse().concat(TIERS.slice(0, TIERS.indexOf('Zenith')));   // every tier below Zenith, worst first
    all.forEach((tier, i) => {
      const m = fx(strip, 'zmark', { '--c': colorOf(tier), '--r': rand(-5, 5).toFixed(1) + 'deg' }, tier);
      m.style.left = px(W / 2 + (i % 2 ? 1 : -1) * plan.off);
      m.style.top = px(plan.markY[i]);
      later(plan.markAt[i], () => m.classList.add('lit'));
    });
    const place = tm => {
      const sh = plan.shift(tm);
      strip.style.transform = 'translateY(' + sh.toFixed(1) + 'px)';
      if (far) far.style.transform = 'translateY(' + (sh * plan.farK).toFixed(1) + 'px)';
      if (near) near.style.transform = 'translateY(' + (sh * plan.nearK).toFixed(1) + 'px)';
    };
    place(0);
    run(plan.climb[0], plan.climb[1] - plan.climb[0], t => place(plan.climb[0] + t * (plan.climb[1] - plan.climb[0])));
    // The forest: fireflies.
    later(400, () => spray(front(), 70, () => ({ x: rand(0, W), y: rand(ih * 0.3, ih), dx: rand(-40, 40), dy: rand(-40, 40), s: rand(2.5, 4), c: '#d8ff8a',
                                life: rand(1800, 3000), delay: rand(1800, plan.zones[0] - 1600), g: 14, cls: 'firefly' })));
    // The storm: rain, wind and lightning.
    const storm = [plan.zones[0], plan.zones[1]];
    later(storm[0], () => backdrop('#0a0e14', 0, 500, storm[1] - storm[0] - 800, 600, 0.35, front()));
    sprayIn(front(), 420, storm[1] - storm[0], () => ({ x: rand(-40, W), y: -20, dx: 90, dy: ih + 40, s: 2, c: '#b8cde8', life: rand(450, 700),
                                                        delay: storm[0] + rand(0, storm[1] - storm[0] - 500), g: 0, s0: 1, op: 0.8, cls: 'rain' }), undefined, 8);
    plan.lightning.forEach(tm => later(tm, () => { flash('#e8f0ff', 0.75, 350); strike(); quake(4, 400); }));
    // The ice: driving snow and frost.
    const ice = [plan.zones[1], plan.zones[2]];
    later(ice[0], () => backdrop('radial-gradient(ellipse at 50% 50%, transparent 40%, rgba(200, 230, 255, .5))', 0, 600, ice[1] - ice[0] - 1000, 700, 1, front()));
    sprayIn(front(), 340, ice[1] - ice[0], () => ({ x: rand(-W * 0.3, W), y: rand(-30, ih * 0.6), dx: rand(160, 320), dy: rand(120, 260), s: rand(2, 4.5), c: '#ffffff',
                                                     life: rand(900, 1500), delay: ice[0] + rand(0, ice[1] - ice[0] - 700), g: 6, op: 0.9 }), undefined, 8);
    // The clouds: mist streams past, thicker and thicker.
    const cloud = [plan.zones[2], plan.zones[3]];
    for (let i = 0; i < 28; i++) {
      later(cloud[0] + (i / 28) * (cloud[1] - cloud[0] - 500), () =>
        at(fx(front(), 'mist', { '--s': px(rand(W * 0.35, W * 0.8)), '--life': ms(rand(1200, 1700)), '--delay': '0ms' }), rand(0, W), ih / 2));
    }
    later(cloud[0], () => backdrop('#e8ecf4', 0, cloud[1] - cloud[0] - 300, 0, 500, 0.55, front()));
    // Act 3: the summit. Breaking out of the clouds into the dawn.
    later(cloud[1], () => {
      flash('#fff', 0.85, 900);
      const dawn = fx(back(), 'scene zdawn');
      dawn.style.zIndex = 1;
      dawn.style.background = 'linear-gradient(#1c2a66 0%, #6a4a8c 30%, #e88a6a 58%, #ffd29a 75%, #fff0c8 100%)';
      dawn.innerHTML = '<canvas width="' + W + '" height="' + ih + '"></canvas>';
      storyWash(dawn.firstChild.getContext('2d'), W, ih, ['255,170,140', '255,210,150', '200,120,170', '255,235,190'], 40);   // painted, not smooth
      appear(dawn, 0, 2400, T - cloud[1] - 2200, 1000);
      strip.querySelector('.dawnlit').classList.add('on');
    });
    const sunAt = [W * 0.76, ih * 0.2], top = c.y + ih * 0.1 - c.height * 0.23;   // the small card's top, on the peak
    later(22500, () => {   // the sun rises from behind the clouds on the right
      const size = Math.min(W, ih) * 0.2, sun = at(fx(back(), 'zsun', { '--s': px(size) }), sunAt[0], ih * 0.9);
      sun.style.zIndex = 1;
      sun.innerHTML = ART.storySun(Math.round(size * 2.2));
      // It rises, overshoots a little and settles, like a sun on a stick in a puppet show.
      run(0, 2600, t => at(sun, sunAt[0], ih * 0.9 + (sunAt[1] - ih * 0.9) * backOut(t, 1.6)));
      later(2400, () => rays(back(), sunAt[0], sunAt[1], { c: 'rgba(255, 220, 150, .18)', size: Math.max(W, ih) * 2.2, life: T - 24900 - 1000, spin: 20 }).style.zIndex = 1);
    });
    // The voyage of the sky islands. Beyond the summit, little islands with towns on them drift
    // past over the sea of clouds, far ones small and slow, near ones big; hot-air balloons rise
    // around the peak; and a lighthouse island sails in beside the card and lights its lamp.
    const town = { mill: ART.storySkyTown('mill'), houses: ART.storySkyTown('houses'), lighthouse: ART.storySkyTown('lighthouse') };
    const drift = (kind, z, w, y, from, to, start, dur, op = 1, ease = t => t) => later(start, () => {
      const el = fx(back(), 'skytown', { '--w': px(w) });
      el.style.zIndex = z;
      el.style.opacity = 0;
      el.innerHTML = town[kind];
      run(0, dur, t => {
        const e = ease(t), x = from + (to - from) * e;
        el.style.opacity = Math.min(op, t * 8, kind === 'lighthouse' ? op : (1 - t) * 8).toFixed(2);
        el.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + (y + Math.sin(t * 7 + w) * 6).toFixed(1) + 'px)';
        if (t === 1 && kind !== 'lighthouse') el.remove();
      });
      return el;
    });
    // Far islands drift slowly across the dawn sky, behind the mountain.
    [['houses', 0.1, 23600], ['mill', 0.22, 25000], ['houses', 0.05, 27600], ['mill', 0.16, 30400]].forEach(([kind, yk, start], i) =>
      drift(kind, 2, Math.min(W * 0.11, 150), ih * yk, i % 2 ? -W * 0.15 : W * 1.05, i % 2 ? W * 1.05 : -W * 0.15, start, 15000, 0.75));
    // Near islands sweep past in front, clear of the card, low over the clouds.
    [['mill', 0.7, 24400, 1], ['houses', 0.76, 29000, -1]].forEach(([kind, yk, start, dir]) =>
      drift(kind, 5, Math.min(W * 0.26, 340), ih * yk, dir > 0 ? W * 1.05 : -W * 0.3, dir > 0 ? -W * 0.3 : W * 1.05, start, 9000));
    // The lighthouse island sails in from the left and comes to rest beside the card.
    const lw = Math.min(W * 0.22, 280), lx = Math.max(10, c.left - lw * 1.05), ly = Math.max(ih * 0.18, c.y - lw * 0.55);
    const lamp = [lx + lw * 120 / 240, ly + lw * -51 / 240];   // its lamp, on screen
    drift('lighthouse', 5, lw, ly, -lw * 1.2, lx, 24000, 3200, 1, t => backOut(t, 1));
    // Hot-air balloons rise out of the clouds and float up past the peak.
    const balloonColors = [['#e8485a', '#ffe27a'], ['#3a8aff', '#fff3c8'], ['#3ac46a', '#ffe27a'], ['#ffb02e', '#e8485a'], ['#a05ad4', '#ffd8f0'], ['#ff7a5a', '#fff3c8']];
    balloonColors.forEach(([c1, c2], i) => later(24600 + i * 700, () => {
      const bw = rand(44, 80) * (i % 3 ? 1 : 1.3), el = fx(back(), 'skyballoon', { '--w': px(bw) }), x0 = i % 2 ? rand(W * 0.62, W * 0.95) : rand(W * 0.03, W * 0.3);
      el.style.zIndex = i % 3 ? 4 : 5;
      el.innerHTML = ART.storyHotAirBalloon(c1, c2);
      run(0, 12000, t => { el.style.transform = 'translate(' + (x0 + Math.sin(t * 5 + i) * 30).toFixed(1) + 'px, ' + (ih * 0.85 - t * (ih * 0.85 + bw * 2)).toFixed(1) + 'px)';
        el.style.opacity = Math.min(1, t * 10).toFixed(2); if (t === 1) el.remove(); });
    }));
    // The lamp lights: a glow, a turning beam of light that sweeps over the card, and from the
    // lighthouse a paper lantern for every tier floats up into the dawn, worst first.
    later(27300, () => {
      glow(back(), lamp[0], lamp[1], { c: 'rgba(255, 246, 200, .95)', s: lw * 1.6, life: T - 27300 - 1500, peak: 0.85 }).style.zIndex = 5;
      ring(back(), lamp[0], lamp[1], { c: '#fff6c8', to: 8, life: 900, w: 3 }).style.zIndex = 5;
      const beam = at(fx(back(), 'lhbeam', { '--h': px(Math.hypot(W, ih)), '--life': ms(T - 27300 - 1500) }), lamp[0], lamp[1]);
      beam.style.zIndex = 5;
      glow(back(), c.x, c.y, { c: '#ffe2a8', s: Math.max(c.width, c.height) * 2.2, life: T - 27300 - 600, peak: 0.8 }).style.zIndex = 5;   // the card lit, from behind
      quake(6, 700);
      all.forEach((tier, i) => later(i * 70, () => bit(back(), lamp[0] + rand(-10, 10), lamp[1] + 10, { s: rand(10, 14), c: colorOf(tier), dx: rand(-W * 0.4, W * 0.5), dy: -rand(ih * 0.3, ih * 0.6),
        life: rand(4200, 5600), g: 12, s0: 0.5, s1: 1 })));   // plain lights: the particle engine draws them, cheaply, under the fireworks
      spray(front(), 60, () => { const a = rand(0, 2 * Math.PI), r = rand(120, 320);
        return { x: c.x, y: c.y, dx: Math.cos(a) * r, dy: Math.sin(a) * r, s: rand(3, 6), c: colorOf(pick(all)), life: rand(1000, 1700), g: 10, s0: 1.4, s1: 0.2 }; });
    });
    title('ZENITH', 'zenith', 28200, 6400, c.x, c.y);
    title('top 2 of 1,000,000,001', 'infinite-sub', 29600, 6000, c.x, c.bottom + 36 < ih - 30 ? c.bottom + 36 : Math.max(30, c.top - 36));
    // A firework for every tier, worst first, the best last and biggest.
    all.forEach((tier, i) => firework(rand(W * 0.06, W * 0.94), rand(ih * 0.06, ih * 0.5), colorOf(tier), 30 + Math.round(i / 3), 140 + i * 2, 29000 + i * 175));
    for (let i = 0; i < 24; i++) later(31000 + i * 260, () =>   // golden motes drifting up in the light
      spray(front(), 4, () => ({ x: rand(0, W), y: rand(ih * 0.4, ih), dx: rand(-20, 20), dy: rand(-140, -60), s: rand(2, 4), c: '#ffe9b0', life: rand(1800, 2600), g: 10 })));
    // Closing act: beyond the summit. A rainbow arcs over the sea of clouds and a flock of birds flies past.
    later(40800, () => {
      const W = innerWidth, H = innerHeight, c2 = cardCenter(), rw = Math.max(W * 1.1, 900);
      // Above the dawn sky (1) and below the mountain (3), and high enough that its arc clears the card.
      const bow = at(fx(back(), 'srainbow', { '--w': px(rw), '--life': ms(T - 40800 - 300) }), c2.x, Math.min(H * 0.82, c2.y + rw * 0.1));
      bow.innerHTML = ART.storyRainbow();
      bow.style.zIndex = 2;
      glow(back(), c2.x, c2.y, { c: 'rgba(255,240,200,.8)', s: Math.max(W, H) * 0.9, life: T - 40800 - 300, peak: 0.6 });
      const bird = ART.storyBird();
      for (let i = 0; i < 14; i++) {
        const b = fx(front(), 'sbird', { '--s': px(rand(30, 56)) }), y0 = H * rand(0.12, 0.42), sp = rand(3200, 4200), d = rand(400, 2400);
        b.innerHTML = bird;
        b.firstChild.style.animationDelay = '-' + rand(0, 0.4).toFixed(2) + 's';
        later(d, () => run(0, sp, t => { at(b, -80 + t * (W + 160), y0 + Math.sin(t * 6 + i) * 20); if (t === 1) b.remove(); }));
      }
      sprayIn(front(), 40, 1600, () => ({ x: rand(0, W), y: -20, dx: rand(-60, 60), dy: H + 40, s: rand(14, 20), c: pick(['#ffb8ea', '#fff3c8', '#c8e0ff']),
        life: rand(2600, 3400), delay: rand(0, 1800), spin: rand(-400, 400), g: 0, fall: true, s0: 1, shape: 'spetal', cls: 'inked' }));
    });
  },

  // Infinite (86.8 s): the whole universe, in seven acts (act 7: the galaxy). It plays only for the top five rolls.
  //   1. Hush: the page goes black and the stars come out one by one.
  //   2. Pulling back: the card shrinks and drifts aside at each step out. The Earth (clouds, city
  //      lights, its Moon) and then the Solar System (the Sun, eight planets, the asteroid belt, a
  //      comet) each shrink to a point of light.
  //   3. The galaxy: we fly backwards out of the Milky Way, see "you are here" on one of its arms,
  //      and it shrinks to a point among countless other galaxies.
  //   4. The book of everything: out past the last galaxy a great book floats open in the dark;
  //      its pages turn by themselves, listing every tier in its own colour, worst first, and the
  //      last page is this roll. It shines, and its pages burst out into the ribbon.
  //   5. Infinity: a thick ∞ ribbon made of every tier's colour (all 49 below this one), the
  //      roll's digits travelling round it and stars bursting off it, and "INFINITE".
  //   6. Home: a rush back in past a galaxy and the Earth, landing on the card: a flash and
  //      "top 5 of 1,000,000,001". Then the stars stay a while and fade.
  Infinite(roll) {
    const c = cardCenter(), T = FX_MS.Infinite, far = Math.hypot(innerWidth, innerHeight);
    backdrop('radial-gradient(ellipse at 50% 50%, #0a0b1e, #000 70%)', 0, 1800, T - 3400, 1600, 0.99);
    paintSky(['40,50,120', '70,40,120', '20,60,100', '60,60,140'], 0, 1800, T - 3400, 1600, 0.55, 30);
    storyPage(T);
    move('gleam 3s ease-in-out');
    spray(back(), 320, () => ({ x: rand(0, innerWidth), y: rand(0, innerHeight), s: rand(1, 3), c: pick(['#fff', '#dfe8ff', '#ffeedd']),
                                op: rand(0.3, 1), life: T - 1500, delay: rand(300, 3800), g: 5, cls: 'starry' }));
    caption('Everything goes quiet.', 'divine', 900, 2600);
    later(500, galaxyImage);   // drawn now, while all is quiet, ready for act 3
    // A word at the bottom of the screen for each step out, like a map's scale.
    const scale = (text, start, life) => appear(at(fx(front(), 'scale-label', {}, text), '50%', null), start, 500, life - 1000, 500);
    // Act 2: pulling back. Stars stream outward faster and faster as the view pulls away, and the
    // card (you) shrinks and drifts aside at each step out, so each new scene has the middle.
    later(3500, () => {
      spray(back(), 260, i => {
        const a = rand(0, 2 * Math.PI), d0 = rand(10, 160);
        return { x: c.x + Math.cos(a) * d0, y: c.y + Math.sin(a) * d0, dx: Math.cos(a) * far, dy: Math.sin(a) * far,
                 s: rand(1.5, 3.5), c: '#e8f0ff', life: rand(900, 1500), delay: (i / 260) ** 0.7 * 7000, g: 6, s0: 0.4, s1: 1.6, cls: 'inward' };
      });
      move('zoomout 30.1s linear');
      document.body.classList.add('fx-cosmos');   // the page fades away, leaving only space and the card
    });
    const small = Math.min(innerWidth, innerHeight);
    // A scene: everything in it shrinks together into one point, which then flares and is gone.
    const scene = (start, life) => {
      const box = at(fx(back(), 'cosmos-scene', { '--life': ms(life) }), c.x, c.y);
      later(start + life * 0.93, () => { glow(back(), c.x, c.y, { c: '#fff', s: 70, life: 700 }); ring(back(), c.x, c.y, { c: '#cfe0ff', to: 6, life: 700, w: 2 }); });
      return box;
    };
    // The Earth, with its Moon going round it.
    later(3500, () => {
      const box = scene(3500, 3600), g = small * 0.62;
      const earth = at(fx(box, 'globe story'), 0, 0);
      earth.style.width = px(g);
      earth.innerHTML = ART.storyGlobe();
      const orbit = at(fx(box, 'moon-orbit'), 0, 0);
      orbit.style.width = orbit.style.height = px(g * 1.55);
      const moon = fx(orbit, 'gmoon');
      moon.style.width = px(g * 0.16);
      moon.innerHTML = ART.storyMoon();
    });
    scale('the Earth', 3700, 3200);
    // The Solar System: the Sun and its corona, eight planets on their orbits (Saturn with rings),
    // the asteroid belt, and a comet going by.
    later(7000, () => {
      const box = scene(7000, 3800), R = small * 0.068;
      box.classList.add('story');   // inked planets and orbits
      const sun = at(fx(box, 'sun story'), 0, 0);
      sun.style.setProperty('--s', px(R * 1.3));
      sun.innerHTML = ART.storySun(Math.round(R * 1.3 / 0.46));   // the painted sun with curling flames (its glow stays)
      [[1, 4, '#c9b79c', 2], [1.4, 7, '#ffcf8a', 3.4], [1.85, 8, '#6fb7ff', 5], [2.3, 6, '#ff7b5c', 7],
       [3.4, 20, '#e8c08f', 12], [4.15, 17, '#f2dca6', 17, true], [4.85, 12, '#9fe6f0', 24], [5.45, 12, '#5a7dff', 30]].forEach(([k, size, color, speed, ringed]) => {
        const orbit = at(fx(box, 'sorbit2', { '--r': px(R * k) }), 0, 0);
        orbit.style.transform = 'translate(-50%, -50%) rotate(' + rand(0, 360).toFixed(0) + 'deg)';
        fx(orbit, 'planet' + (ringed ? ' ringed' : ''), { '--s': px(size), '--c': color, '--speed': speed / 2 + 's', '--r': px(R * k) });
      });
      const belt = at(fx(box, 'belt'), 0, 0);
      belt.style.width = belt.style.height = px(R * 2.85 * 2);
      const comet = fx(box, 'comet story');
      comet.innerHTML = ART.storyMeteor(150, 16);   // an inked comet, its tail streaming behind it
      // It waits off to the side, hidden, until it sets off (it used to wait on top of the Sun).
      at(comet, -small * 0.75, -small * 0.42);
      comet.style.opacity = 0;
      run(600, 3000, t => { comet.style.opacity = 1; at(comet, -small * 0.75 + t * small * 1.3, -small * 0.42 + t * small * 0.3); });
    });
    scale('the Solar System', 7200, 3400);
    // Act 3: the Milky Way. We fly out of it backwards: stars all round at first, then the whole
    // galaxy with a marker where the Sun is, then it too shrinks to a point.
    later(11000, () => {
      const box = at(fx(back(), 'mway', { '--life': ms(7600) }), c.x, c.y);
      box.style.setProperty('--s', px(small * 0.95));
      box.style.backgroundImage = 'url(' + galaxyImage() + ')';
      quake(3, 3000);
      later(7600 * 0.93, () => glow(back(), c.x, c.y, { c: '#fff', s: 90, life: 800 }));
    });
    later(14400, () => {   // "you are here", on an arm two thirds of the way out
      const a = -0.6, r = small * 0.95 * 0.5 * 0.6, hx = c.x + Math.cos(a) * r, hy = c.y + Math.sin(a) * r;
      appear(at(fx(back(), 'here-dot'), hx, hy), 0, 300, 2600, 400);
      const arrow = at(fx(back(), 'here-arrow'), hx - 4, hy - 46);   // a hand-drawn arrow, its tip on the dot
      arrow.innerHTML = ART.storyArrow();
      appear(arrow, 100, 400, 2500, 400);
      appear(at(fx(back(), 'here-label story', {}, 'you are here'), hx + 58, hy - 50), 150, 400, 2400, 400);
      ring(back(), hx, hy, { c: '#ffe08a', to: 3, life: 1200, w: 2 });
    });
    scale('the Milky Way', 11300, 4800);
    const galaxies = Array.from({ length: 34 }, () => [rand(innerWidth * 0.04, innerWidth * 0.96), rand(innerHeight * 0.06, innerHeight * 0.94)]);
    later(16800, () => {
      const image = 'url(' + galaxyImage() + ')';
      galaxies.forEach(([x, y], i) => {
        const el = at(fx(back(), 'mini-gal', { '--life': ms(6800), '--delay': ms(i * 60) }), x, y);
        el.style.setProperty('--s', px(rand(70, 170)));
        el.style.setProperty('--tilt', rand(0, 360) + 'deg');
        el.style.backgroundImage = image;
        el.style.filter = 'brightness(1.7) hue-rotate(' + rand(-40, 40).toFixed(0) + 'deg)';
      });
    });
    scale('the observable universe', 17200, 3000);
    // Act 4: the book of everything. Out past the last galaxy a great book floats open in the
    // dark; its pages turn by themselves, each listing tiers in their own colours, worst first,
    // and the last page is this roll. Then it shines, and its pages burst out into the ribbon.
    later(T - 800, () => document.body.classList.remove('fx-cosmos'));   // the page returns as the dark lifts
    const below = [...BAD_TIERS].reverse().concat(TIERS.slice(0, TIERS.indexOf('Infinite')));
    const bw = Math.min(innerWidth * 0.66, 800), bh = bw * 400 / 640, bl = c.x - bw / 2, bt = c.y - bh / 2;
    const pageBox = (x0, x1) => ({ left: px(bl + bw * (x0 + 14) / 640), top: px(bt + bh * 36 / 400), width: px(bw * (x1 - x0 - 28) / 640), height: px(bh * 328 / 400) });
    const leftBox = pageBox(20, 318), rightBox = pageBox(322, 620);
    const perPage = 4, pages = [];
    for (let i = 0; i < below.length; i += perPage) pages.push(below.slice(i, i + perPage));
    // Each entry: a painted wax seal in the tier's colour stamped with its initial, the name in
    // hand lettering (its first letter illuminated in gold), and a little flourish under it.
    const listing = (tiers, n) => tiers.map(t => '<div class="cbrow" style="--c:' + colorOf(t) + '"><span class="cbseal">' + t[0] + '</span><span class="cbname"><b>' + t[0] + '</b>' + t.slice(1) + '</span></div>').join('')
      + (n ? '<div class="cbfolio">~ ' + n + ' ~</div>' : '');
    let book = null, leftText = null, rightText = null;   // in front of the shrunken card, which waits small below
    later(19400, () => {
      book = fx(front(), 'cbook', { '--life': ms(26400 - 19400 + 300) });
      Object.assign(book.style, { left: px(bl), top: px(bt), width: px(bw), height: px(bh) });
      book.innerHTML = ART.storyCosmicBook();
      glow(back(), c.x, c.y, { c: 'rgba(200, 190, 255, .7)', s: bw * 1.3, life: 2000, peak: 0.7 });
      leftText = Object.assign(fx(front(), 'cbtext', { '--life': ms(26400 - 19900) }), { innerHTML: '<div class="cbtitle"><span class="cbstar">\u2726</span><span><b>T</b>he Book</span><span>of Everything</span><span class="cbrule"></span><small>every roll there ever was</small></div>' });
      rightText = Object.assign(fx(front(), 'cbtext', { '--life': ms(26400 - 19900) }), { innerHTML: listing(pages[0], 1) });
      Object.assign(leftText.style, leftBox); Object.assign(rightText.style, rightBox);
    });
    scale('the book of everything', 20400, 5600);
    // Each turn: a page lifts from the right, carrying what was on the right page, swings over,
    // and lands on the left; the right page now shows the next tiers.
    const turnGap = 4600 / pages.length;
    pages.forEach((tiers, i) => later(20400 + i * turnGap, () => {
      if (!book) return;
      const leaf = fx(front(), 'cbleaf');
      Object.assign(leaf.style, { left: px(bl + bw * 320 / 640), top: px(bt + bh * 18 / 400), width: px(bw * 300 / 640), height: px(bh * 364 / 400) });
      leaf.innerHTML = '<div class="front">' + listing(tiers, i + 1) + '</div><div class="back"></div>';
      leaf.addEventListener('animationend', () => leaf.remove());
      rightText.innerHTML = i + 1 < pages.length ? listing(pages[i + 1], i + 2) : '<div class="cbroll"><span class="cbseal big">\u221e</span>' + roll.display + '<small>the one in a billion</small></div>';
      later(turnGap * 0.55, () => { leftText.innerHTML = listing(tiers, i + 1); });
      bit(back(), bl + bw * 0.5, bt + rand(0, bh), { s: 4, c: '#fff3c8', dx: rand(-60, 60), dy: rand(-60, 0), life: 600, g: 8 });
    }));
    // The last page: the roll itself, glowing; the book shines and bursts.
    later(20400 + 4600, () => {
      glow(back(), bl + bw * 0.73, c.y, { c: 'rgba(255, 236, 170, .9)', s: bw * 0.6, life: 1400, peak: 0.85 });
      ring(back(), bl + bw * 0.73, c.y, { c: '#fff0b8', to: 6, life: 900, w: 3 });
      quake(4, 600);
    });
    later(25900, () => {
      glow(back(), c.x, c.y, { c: 'rgba(255, 250, 230, .95)', s: bw * 1.4, life: 900, peak: 0.95 });
      spray(back(), 40, () => { const a = rand(0, 2 * Math.PI), d = rand(160, 520);   // the pages fly out
        return { x: c.x + rand(-bw * 0.3, bw * 0.3), y: c.y + rand(-bh * 0.3, bh * 0.3), dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(14, 24), c: '#fbf3dc', life: rand(900, 1400), spin: rand(-500, 500), g: 0, cls: 'bpage' }; });
    });
    // Act 5: infinity. ...and burst into a ribbon of every tier.
    const all = [...BAD_TIERS].reverse().concat(TIERS.slice(0, TIERS.indexOf('Infinite')));   // every tier below Infinite, worst first
    const w = Math.min(innerWidth * 0.44, 720), points = [];
    for (let i = 0; i <= 600; i++) {   // a lemniscate (∞), as 600 points along it
      const t = (i / 600) * 2 * Math.PI, k = 1 + Math.sin(t) ** 2;
      points.push([c.x + w * Math.cos(t) / k, c.y + w * 1.15 * Math.sin(t) * Math.cos(t) / k]);
    }
    const along = u => points[Math.floor((((u % 1) + 1) % 1) * 600)];   // u from 0 to 1 round the loop
    const tierAt = u => all[Math.min(all.length - 1, Math.floor((((u % 1) + 1) % 1) * all.length))];
    later(26400, () => {
      // The earlier acts' scenes are gone from view by now but would keep animating unseen: clear them.
      document.querySelectorAll('#fx-back .cosmos-scene, #fx-back .mway, .here-dot, .here-arrow, .mini-gal, .scale-label, .cbtext')
        .forEach(el => { if (+getComputedStyle(el).opacity < 0.02) el.remove(); });
      glow(back(), c.x, c.y, { c: '#fff', s: Math.max(innerWidth, innerHeight) * 0.9, life: 1800, peak: 0.9 });   // the burst, from behind the card
      quake(12, 1600);
      // Every other point is smooth enough under a thick ribbon, and halves the cost of ~50 animated paths.
      const d = points.filter((p, i) => i % 2 === 0).map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      const sign = screenSvg(back(), 'infribbon');
      const thick = Math.max(16, Math.min(30, w * 0.05)), seg = 1 / all.length;
      sign.appendChild(svg('path', { d, class: 'halo', style: 'stroke-width:' + (thick * 2.6).toFixed(0) }));
      // An ink outline round the ribbon, with a thin cream edge outside it so it shows against black space.
      sign.appendChild(svg('path', { d, class: 'inkline paper', style: 'stroke-width:' + (thick + 12).toFixed(0) + ';--delay:' + ms(200) }));
      sign.appendChild(svg('path', { d, class: 'inkline', style: 'stroke-width:' + (thick + 7).toFixed(0) + ';--delay:' + ms(200) }));
      all.forEach((tier, i) => sign.appendChild(svg('path', { d, pathLength: 1, class: 'band',
        style: 'stroke:' + colorOf(tier) + ';stroke-width:' + thick + ';stroke-dasharray:' + (seg + 0.003).toFixed(4) + ' 1;stroke-dashoffset:' + (-i * seg).toFixed(4) + ';opacity:1;animation:none' })));   // all at once with the burst: fading fifty big paths in one by one cost every frame
      sign.appendChild(svg('path', { d, class: 'shine', style: 'stroke-width:' + (thick * 0.18).toFixed(1) + ';--delay:' + ms(2200) }));
      appear(sign, 0, 150, 5400, 600);
      // The moving sweep gets a layer of its own, so the fifty still bands are not repainted every frame.
      const sweep = screenSvg(back(), 'infribbon');
      sweep.appendChild(svg('path', { d, pathLength: 1, class: 'sweep', style: 'stroke-width:' + (thick * 0.9).toFixed(0) + ';--delay:' + ms(2400) }));
      appear(sweep, 0, 150, 5400, 600);
    });
    later(27400, () => {
      // The roll's digits ride round the ribbon, one behind another.
      const chars = [...roll.display], gap = 38 / (w * 6.2);   // about 38 px apart (the loop is about 6.2 w long)
      const riders = chars.map(ch => fx(front(), 'rider', {}, ch));
      riders.forEach(r => { r.style.left = '0px'; r.style.top = '0px'; });
      riders.forEach(r => appear(r, 0, 500, 3700, 500));
      run(0, 4700, t => {
        const head = t * 1.3;
        riders.forEach((r, i) => { const [x, y] = along(head - i * gap); r.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px) translate(-50%, -50%)'; });
      });
    });
    title('INFINITE', 'infinite', 27000, 4900, c.x, c.y);
    for (let i = 0; i < 26; i++) {   // stars burst off the ribbon, in the colour where they leave it
      later(28400 + i * 130, () => {
        const u = Math.random(), [x, y] = along(u), color = colorOf(tierAt(u));
        spray(back(), 9, () => { const a = rand(0, 2 * Math.PI), r = rand(30, 110);
          return { x, y, dx: Math.cos(a) * r, dy: Math.sin(a) * r, s: rand(3, 6), c: color, life: rand(700, 1200), g: 12, s0: 1.3, s1: 0.2 }; });
      });
    }
    // Act 6: home. A rush back in, past a galaxy and the Earth, onto the card.
    later(32000, () => {
      spray(back(), 240, i => {
        const a = rand(0, 2 * Math.PI), d = far * rand(0.55, 0.75);
        return { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, dx: -Math.cos(a) * d * 0.95, dy: -Math.sin(a) * d * 0.95,
                 s: rand(1.5, 3.5), c: '#e8f0ff', life: rand(500, 800), delay: (i / 240) * 1300, g: 6, s0: 1.6, s1: 0.3, cls: 'inward' };
      });
      const galaxy = at(fx(back(), 'rush', { '--life': ms(900) }), c.x, c.y);
      galaxy.style.setProperty('--s', px(small * 0.8));
      galaxy.style.backgroundImage = 'url(' + galaxyImage() + ')';
      later(800, () => {
        const earth = at(fx(back(), 'rush', { '--life': ms(800) }), c.x, c.y);
        earth.style.setProperty('--s', px(small * 0.5));
        earth.innerHTML = ART.storyGlobe();
      });
    });
    later(33600, () => {   // the card lands
      glow(back(), c.x, c.y, { c: '#fff', s: c.width * 1.8, life: 1000, peak: 0.9 });
      quake(6, 700);
      glow(back(), c.x, c.y, { c: '#d9c9ff', s: 700, life: 1800, peak: 0.8 });
      TIERS.slice(TIERS.indexOf('Infinite') - 7, TIERS.indexOf('Infinite')).reverse().forEach((tier, i) => ring(front(), c.x, c.y, { c: colorOf(tier), to: 24, life: 1500, w: 3, delay: i * 90 }));
      spray(front(), 70, () => { const a = rand(0, 2 * Math.PI), r = rand(80, 260);
        return { x: c.x, y: c.y, dx: Math.cos(a) * r, dy: Math.sin(a) * r, s: rand(3, 6), c: colorOf(pick(all)), life: rand(900, 1500), g: 10, s0: 1.4, s1: 0.2 }; });
    });
    title('top 5 of 1,000,000,001', 'infinite-sub', 33900, 3000, c.x, c.bottom + 36 < innerHeight - 30 ? c.bottom + 36 : Math.max(30, c.top - 36));   // below the card, or above it if it is tall
    // Act 6: stillness.
    later(34200, () => spray(back(), 90, () => ({ x: rand(0, innerWidth), y: rand(0, innerHeight), dx: rand(-15, 15), dy: rand(-15, 15),
                                                   s: rand(2, 5), c: '#e6dcff', life: rand(2400, 3200), g: 10 })));
    // Closing act: a painted galaxy blooms behind the card and turns, filling the sky.
    later(36200, () => {
      const c2 = cardCenter(), gw = Math.max(innerWidth, innerHeight) * 1.3;
      at(fx(back(), 'sgalaxy', { '--w': px(gw), '--life': ms(T - 36200 - 300) }), c2.x, c2.y).innerHTML = ART.storyGalaxy();
      glow(back(), c2.x, c2.y, { c: 'rgba(255,232,160,.85)', s: gw * 0.5, life: T - 36200 - 300, peak: 0.7 });
      sprayIn(back(), 80, 2000, () => ({ x: rand(0, innerWidth), y: rand(0, innerHeight), s: rand(14, 22), c: pick(['#fff3c8', '#c8e0ff', '#ffd6f2']), life: rand(1000, 1600),
        delay: rand(0, 2400), spin: 120, g: 0, shape: 'sstar', cls: 'pop inked' }));
      caption('...and on, forever.', 'whisper pale', 1400, 2200);
    });
  },
};

// ---------- Bad tiers ----------

Object.assign(TIER_FX, {
  // Bland (5.4 s): no flavour at all. The digits lose their style, the card's colour washes out,
  // and a little receipt printer prints the roll out: TIER BLAND, FLAVOUR 0.00. A rubber stamp
  // thumps "MEH." across it, and the receipt is torn off and dropped.
  Bland(roll) {
    const c = cardCenter();
    move('bland 2.5s steps(1)', fxPart('number'));
    move('pale 2.5s ease-in-out');
    const room = innerWidth - c.right, x = room > 200 ? c.right + Math.min(room / 2, 120) : c.right - 90, y = c.top + 6;
    at(fx(front(), 'printer story'), x, y).innerHTML = ART.storyPrinter();
    const receipt = at(fx(front(), 'receipt story'), x, y + 24);
    const paper = fx(receipt, 'paper');
    for (const line of ['RARITY ROLLER', '- - - - - - - - -', 'ROLL  ' + roll.display, 'TIER       BLAND', 'FLAVOUR     0.00',
                        'EXCITEMENT  0.00', '- - - - - - - - -', 'THANK YOU', 'COME AGAIN']) {
      paper.appendChild(document.createElement('p')).textContent = line;
    }
    later(1700, () => { fx(paper, 'stamp', {}, 'MEH.'); quake(2, 250); });
    later(2200, () => receipt.classList.add('torn'));
  },

  // Wilted (6 s): a little flower sprouts on the card's edge, droops, and drops its petals one
  // by one. The card sags with it.
  Wilted() {
    const card = resultCard(), w = card.clientWidth, h = card.clientHeight, bx = w * 0.84, by = h;
    const flower = at(fx(card, 'wilt story'), bx, by);
    flower.innerHTML = '<svg viewBox="0 0 40 80"><path class="stem" d="M20 80 C20 60 18 45 20 22"/>'
        + '<path class="leaf" d="M20 58 C10 52 8 46 6 42 C14 44 18 50 20 58Z"/><path class="leaf" d="M20 48 C30 42 33 37 34 33 C26 35 22 40 20 48Z"/>'
        + '<g class="head">' + [0, 60, 120, 180, 240, 300].map(a =>
              '<ellipse cx="20" cy="12" rx="5" ry="9" transform="rotate(' + a + ' 20 21)"/>').join('')
        + '<circle cx="20" cy="21" r="4.5"/></g></svg>';
    // Once it has drooped (about 40 degrees), the head is up and to the right of the stem's foot.
    spray(card, 6, i => ({ x: bx + 38, y: by - 50, dx: rand(-40, 10), dy: rand(40, 90), s: rand(7, 10), c: pick(['#c98a9a', '#b88a6a', '#a8806e']),
                           life: rand(1300, 1700), delay: 1300 + i * 230, spin: rand(-200, 200), g: 0, s0: 1, s1: 0.8, fall: true, shape: 'spetal', cls: 'inked' }));
    later(1100, () => move('droop 2.6s ease-in-out'));
  },

  // Flat (6.6 s): all the air goes out of it. A party balloon tied to the card springs a leak:
  // "PFFFFFT", it zooms wildly round the page, shrinking, and lands limp on the card. The number
  // goes flat like a tyre, little puffs of air escape, and the card sags.
  Flat() {
    const c = cardCenter();
    const balloon = fx(front(), 'balloon');
    balloon.classList.add('story');
    balloon.innerHTML = ART.storyBalloon(pick(['#e8485a', '#3a8aff', '#3ac46a', '#ffb02e']));
    const home = [c.right - 50, c.top - 46];
    at(balloon, ...home);
    // The flight: a wild wandering path through random points, ending on top of the card.
    const pts = [home];
    for (let i = 0; i < 5; i++) pts.push([rand(60, innerWidth - 60), rand(50, innerHeight * 0.75)]);
    const land = [c.x + rand(-c.width * 0.25, c.width * 0.25), c.top - 6];
    pts.push(land);
    let last = home;
    run(400, 1500, t => {
      const f = t * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), u = f - k;
      const e = u * u * (3 - 2 * u), [x1, y1] = pts[k], [x2, y2] = pts[k + 1];
      const x = x1 + (x2 - x1) * e + Math.sin(t * 60) * 6 * (1 - t), y = y1 + (y2 - y1) * e + Math.cos(t * 47) * 6 * (1 - t);
      const ang = Math.atan2(y - last[1], x - last[0]) * 180 / Math.PI + 90;
      last = [x, y];
      at(balloon, x, y);
      balloon.style.transform = 'translate(-50%, -50%) rotate(' + ang.toFixed(0) + 'deg) scale(' + (1 - 0.35 * t).toFixed(2) + ')';
    });
    later(1900, () => { balloon.classList.add('limp'); balloon.style.transform = ''; at(balloon, ...land); quake(2, 200); });
    at(fx(front(), 'pfft gust story', {}, 'PFFFFFFT!'), Math.min(c.right - 40, innerWidth - 240), Math.max(20, c.top - 90));
    later(1000, () => move('deflate 3s ease-in-out', fxPart('number')));
    later(1950, () => move('droop 2.6s ease-in-out'));
    const b = numberBox();
    spray(resultCard(), 10, i => ({ x: b.x + b.w * rand(0.1, 0.9), y: b.y + b.h * 0.5, dx: rand(-40, 40), dy: -rand(20, 60),
                                    s: rand(8, 14), c: 'rgba(200, 200, 200, .4)', life: 900, delay: 1100 + i * 140, g: 0 }));
    at(fx(resultCard(), 'pfft', {}, 'ssss...'), '76%', '34%').style.animationDelay = ms(1100);
  },

  // Dud (7.4 s): a firework launches from the bottom of the page, wobbles up past the card...
  // and gives up: a sad sputter of sparks, a puff of smoke and a big "pffft...". Then its stick
  // falls back down, bonks the card on the head, bounces off and lies on the floor, fizzling out.
  Dud() {
    const c = cardCenter();
    const x = c.x + rand(-c.width * 0.3, c.width * 0.3), peak = Math.max(40, c.top - 60);
    at(fx(front(), 'skyrocket story', { '--rise': px(peak - innerHeight - 10) }), x, innerHeight + 10);
    const side = x < c.x ? -1 : 1, off = c.x + side * (c.width / 2 + 40) - x;   // just past the card's edge
    later(1100, () => {
      for (let i = 0; i < 8; i++) at(fx(front(), 'smoke big', { '--dx': px(rand(-40, 40)), '--delay': ms(i * 70) }), x + rand(-10, 10), peak);
      spray(front(), 12, () => ({ x, y: peak, dx: rand(-50, 50), dy: rand(70, 160), s: 5, c: '#d9b26b', life: 1000,
                                  delay: rand(0, 200), fall: true, g: 4, s0: 1 }));
      at(fx(front(), 'pfft huge story', {}, 'pffft...'), Math.min(x + 20, innerWidth - 190), Math.max(10, peak - 34));
      at(fx(front(), 'stick', { '--fall': px(c.top - peak - 6), '--off': px(off), '--floor': px(innerHeight - peak - 14) }), x, peak);
    });
    // The stick lands on the card's head.
    later(1750, () => {
      at(fx(front(), 'bonk story', {}, 'BONK!'), x + 16 * side, c.top - 30);
      spray(front(), 6, i => ({ x, y: c.top - 6, dx: Math.cos(i) * 40, dy: Math.sin(i) * 18 - 22, s: 16, c: '#ffe07a',
                                life: 900, g: 0, spin: 200, shape: 'sstar', cls: 'inked' }));
      move('bonked 2s ease-out');
      quake(3, 300);
    });
    // On the floor, it fizzes a few last times and dies.
    [2600, 2850, 3100, 3350].forEach((t, i) => later(t, () => {
      const fx0 = x + off, fy = innerHeight - 16;
      spray(front(), 8 - i * 2, () => ({ x: fx0, y: fy, dx: rand(-30, 30), dy: -rand(20, 70) / (i + 1), s: 3, c: '#ffb03b', life: 500, g: 8 }));
      at(fx(front(), 'smoke', { '--dx': px(rand(-12, 12)) }), fx0, fy);
    }));
  },

  // Bleak (8.4 s): a bleak winter. Frost creeps over the card, it shivers, its breath fogs, and
  // snow falls over the whole page.
  Bleak() {
    const T = FX_MS.Bleak;
    paintSky(['110,130,160', '150,170,200', '70,85,110', '180,195,215'], 0, 500, 2800, 800, 0.6, 26);
    storyPage(T, 6, 0);
    // A bare tree on a snowy hill, at the side of the page.
    const W = innerWidth, H = innerHeight, hill = fx(back(), 'storyhills');
    hill.innerHTML = ART.storyHills(W, H, [{ y: H * 0.9, rise: H * 0.05, color: '#e8eef6', inkOp: 0.7 }]) + '<div class="baretree" style="left:' + px(W * 0.06) + ';top:' + px(H * 0.88 - Math.min(W * 0.28, 300) * 1.2) + ';width:' + px(Math.min(W * 0.28, 300)) + '">' + ART.storyBareTree() + '</div>';
    hill.firstChild.style.position = 'absolute';
    hill.firstChild.style.inset = '0';
    appear(hill, 0, 700, T - 1500, 800);
    move('shiver .07s linear 22');
    const clip = fx(resultCard(), 'fx-clip');
    fx(clip, 'fx-clip frost');
    spray(clip, 24, () => ({ x: rand(2, 96) + '%', y: '-4%', dx: rand(-30, 30), dy: resultCard().offsetHeight + 30, s: rand(12, 20),
                             c: '#f4f9ff', life: rand(2600, 3800), delay: rand(0, 1800), spin: 180, g: 0, s0: 1, shape: 'ssnow', cls: 'inked' }));
    spray(back(), 60, () => ({ x: rand(0, innerWidth), y: -14, dx: rand(-40, 40), dy: innerHeight + 40, s: rand(10, 18),
                               c: '#f4f9ff', life: rand(3200, 4200), delay: rand(0, 1600), spin: 180, g: 0, s0: 1, shape: 'ssnow', cls: 'inked' }));
    const c = cardCenter();
    for (const when of [600, 1700, 2800]) {
      later(when, () => bit(front(), c.x + rand(-40, 40), c.bottom - 10, { s: 40, c: 'rgba(220, 235, 255, .35)', dx: rand(-30, 30),
                                                                        dy: 30, life: 1100, g: 0, s0: 0.3, s1: 1.8, cls: 'puffball' }));
    }
  },

  // Dismal (10.6 s): a dismal day. A storm cloud parks over the card, the page goes grey, rain pours
  // everywhere, puddles ripple, and thunder rumbles far away.
  Dismal() {
    const T = FX_MS.Dismal;
    backdrop('#1b1f26', 0, 500, 3900, 900, 0.45);
    paintSky(['70,76,90', '100,106,120', '40,44,54', '120,126,140'], 0, 500, 3900, 900, 0.7, 30);
    storyPage(T, 6, 0);
    // Storm clouds roll over the whole sky, and one parks over the card.
    const cloud = ART.storyStormCloud();
    for (let i = 0; i < 5; i++) at(fx(back(), 'skycloud', { '--w': px(rand(280, 460)), '--dx': px(rand(-80, 80)), '--delay': ms(i * 250), '--life': ms(T - 900 - i * 250) }),
      innerWidth * (i / 4) + rand(-60, 60), rand(10, innerHeight * 0.18)).innerHTML = cloud;
    fx(resultCard(), 'cloud story').innerHTML = cloud;
    const clip = fx(resultCard(), 'fx-clip'), fall = resultCard().offsetHeight + 40;
    spray(clip, 120, () => ({ x: rand(15, 85) + '%', y: '-6%', dy: fall, s: 2, c: '#a9c6e8', life: rand(450, 750),
                              delay: rand(300, 4200), g: 0, s0: 1, cls: 'rain' }));
    spray(back(), 220, () => ({ x: rand(0, innerWidth), y: -20, dx: 30, dy: innerHeight + 40, s: 2, c: '#a9c6e8', life: rand(700, 1100),
                                delay: rand(200, 4300), g: 0, s0: 1, op: 0.8, cls: 'rain' }));
    for (let i = 0; i < 16; i++) {
      at(fx(back(), 'ripple', { '--delay': ms(rand(500, 4300)) }), rand(0, innerWidth), rand(innerHeight * 0.82, innerHeight));
    }
    for (const when of [2400, 3800]) later(when, () => tint(front(), '#cfe0ff', 'pulse', 0.12, 400));
  },

  // Grim (11.8 s): the Grim Reaper passes by. The page darkens, a scythe's shadow sweeps across
  // the card twice, an hourglass runs out on it, and a cold voice speaks.
  Grim() {
    const c = cardCenter(), T = FX_MS.Grim;
    backdrop('#0b0b0d', 0, 400, 4600, 900, 0.6);
    paintSky(['40,40,50', '60,60,74', '20,20,26', '80,76,96'], 0, 400, 4600, 900, 0.8, 30);
    storyPage(T, 6, 0);
    at(fx(back(), 'reaper story'), c.x, c.y).innerHTML = ART.storyReaper();   // looming behind the card
    [[200, 'scythe'], [2700, 'scythe back']].forEach(([when, cls]) => later(when, () => {
      at(fx(front(), cls), c.x + c.width * 0.15, c.y + c.height * 0.4).innerHTML = ART.storyScythe();
      later(700, () => move('shiver .07s linear 10'));
    }));
    fx(resultCard(), 'hourglass').innerHTML = ART.storyHourglass();
    // The ragged hem trails smoke.
    const rw = Math.min(innerWidth * 0.8, 540), hem = c.y + rw * 1.6 * 0.42;
    spray(back(), 46, () => ({ x: c.x + rand(-rw * 0.45, rw * 0.45), y: hem + rand(-30, 10), dx: rand(-140, 140), dy: -rand(20, 90),
                               s: rand(30, 60), c: 'rgba(16, 16, 22, .6)', life: rand(1800, 2800), delay: rand(200, 4600), g: 0, s0: 0.5, s1: 1.8, cls: 'puffball' }));
    // A bony hand creeps out from the right and curls its fingers over the edge of the card.
    later(1100, () => {
      const hand = at(fx(front(), 'bonehand', { '--life': ms(4200) }), c.right - 92, c.y - 30);
      hand.innerHTML = ART.storyBonehand();
    });
    caption(pick(['not today...', 'your time will come...', 'the reaper takes note.']), 'whisper grey', 3500, 2300);
  },

  // Doomed (13.2 s): doom, in two acts. Act 1: the page throbs blood-red like a heartbeat, the card
  // thumps and splits, and cracks run out across the page. Act 2: the sky turns red, a funeral
  // bell tolls, ash falls, and "DOOMED".
  Doomed() {
    const c = cardCenter(), T = FX_MS.Doomed;
    paintSky(['60,20,20', '90,30,30', '30,8,8', '110,40,40'], 0, 600, 2600, 600, 0.5, 26);
    storyPage(T, 6, 0);
    fx(front(), 'vignette');
    move('thump 3.6s ease-in-out');
    const w = resultCard().offsetWidth, h = resultCard().offsetHeight;
    const crack = svg('svg', { class: 'fx crack', viewBox: '0 0 ' + w + ' ' + h });
    const main = jagged(rand(w * 0.3, w * 0.7), 0, rand(w * 0.3, w * 0.7), h, 10, 30);
    crack.appendChild(svg('path', { d: main.d, pathLength: 1 }));
    for (let i = 0; i < 4; i++) {
      const [x, y] = main.points[Math.floor(rand(2, main.points.length - 2))];
      crack.appendChild(svg('path', { class: 'thin', pathLength: 1, d: jagged(x, y, x + rand(-120, 120), y + rand(-30, 60), 5, 12).d }));
    }
    resultCard().appendChild(crack);
    cracks(back(), 'rift', c.x, c.y, 9, Math.hypot(innerWidth, innerHeight) / 2, 700, 700);
    // Act 2.
    later(3400, () => {
      backdrop('radial-gradient(ellipse at 50% 40%, #4a0606, #0c0101 72%)', 0, 500, 2000, 700, 0.6);
      paintSky(['120,20,10', '160,40,20', '60,8,4', '180,60,30'], 0, 500, 2000, 700, 0.8, 30);
      // A funeral bell swings and tolls above the card.
      at(fx(back(), 'tollbell', { '--life': ms(T - 3600) }), c.x, Math.max(10, c.top - 150)).innerHTML = ART.storyBell();
      banner('Doomed', false, 'gloom doom', 'DOOMED');
      quake(4, 500);
    });
    spray(back(), 80, () => ({ x: rand(0, innerWidth), y: -10, dx: rand(-30, 30), dy: innerHeight + 30, s: rand(2, 5), c: '#6d6262',
                               life: rand(3000, 4200), delay: rand(0, 2400), g: 0, fall: true, s0: 1 }));
  },

  // Haunted (15 s): something lives here, in two acts. Act 1: night falls under a cold moon, the
  // lights flicker, pale wisps drift by, ghosts peek out from behind the card and float across
  // the page. Act 2: the lights fail, a great ghost sweeps across with a wail, the card is
  // possessed, ectoplasm drips, "HAUNTED", and: boo.
  Haunted() {
    const c = cardCenter(), T = FX_MS.Haunted, ghostArt = ART.storyGhost();
    backdrop('radial-gradient(ellipse at 50% 18%, #2a3d5e 0%, #0b1424 42%, #02040a 78%)', 0, 500, 5600, 900, 0.7);
    paintSky(['40,60,100', '60,80,120', '14,20,40', '80,100,140'], 0, 500, 5600, 900, 0.8, 30);
    storyPage(T, 6, 0);
    // A cold moon over a crooked house on the hill.
    appear(at(fx(back(), 'moon small story'), innerWidth * 0.84, innerHeight * 0.14), 200, 1200, T - 2200, 800).innerHTML = ART.storyMoon();
    const hw = Math.min(innerWidth * 0.42, 420);
    appear(at(fx(back(), 'hauntedhouse', { '--w': px(hw) }), Math.max(hw * 0.4, c.left - hw * 0.15), innerHeight), 300, 1400, T - 2600, 900).innerHTML = ART.storyHauntedHouse();
    tint(front(), '#bcd6ff', 'flick', 0.3, 2600);
    move('shiver .07s linear 16');
    // Pale wisps drifting through.
    spray(back(), 26, () => {
      const left = Math.random() < 0.5;
      return { x: left ? -40 : innerWidth + 40, y: rand(innerHeight * 0.1, innerHeight * 0.9), dx: (left ? 1 : -1) * rand(innerWidth * 0.5, innerWidth * 1.1),
               dy: rand(-80, 80), s: rand(18, 40), c: pick(['#cfe3ff', '#e6f0ff', '#a9c6e8']), op: rand(0.25, 0.5),
               life: rand(3500, 5200), delay: rand(0, 3500), cls: 'wisp', s0: 0.8, s1: 1.2 };
    });
    [[-1, 200], [1, 1500]].forEach(([side, when]) => later(when, () => {
      at(fx(back(), 'ghost peek story', { '--dx': px(side * 70) }), c.x + side * (c.width / 2 - 40), c.y - 30).innerHTML = ghostArt;
    }));
    // Ghosts drift across the page, some near, some far.
    const drift = (start, dur, y, size, alpha, leftToRight) => later(start, () => {
      const ghost = fx(back(), 'ghost drift story', { '--w': px(size), '--a': alpha });
      ghost.innerHTML = ghostArt;
      run(0, dur, t => {
        const x = leftToRight ? -size + t * (innerWidth + 2 * size) : innerWidth + size - t * (innerWidth + 2 * size);
        at(ghost, x, y + Math.sin(t * Math.PI * 3) * 30);
        if (t === 1) ghost.remove();
      });
    });
    drift(600, 3200, innerHeight * 0.22, 110, 0.55, true);
    drift(1300, 2600, innerHeight * 0.72, 80, 0.4, false);
    drift(2200, 3000, innerHeight * 0.45, 140, 0.35, true);
    // Act 2.
    later(3500, () => {
      tint(front(), '#000', 'flick', 0.65, 1400);   // the lights fail
      const ghost = fx(front(), 'ghost fly story');
      ghost.innerHTML = ghostArt;
      run(0, 2600, t => {
        at(ghost, -120 + t * (innerWidth + 240), c.y - 40 + Math.sin(t * Math.PI * 4) * 50);
        if (t === 1) ghost.remove();
      });
      move('possessed 1.8s linear');
      quake(3, 600, 200);
      caption(pick(['boo.', 'who rolled that...?', 'leave this place...']), 'whisper ghostly', 900, 2800);
      spray(resultCard(), 14, () => ({ x: rand(5, 95) + '%', y: '100%', dy: rand(30, 90), s: rand(5, 9), c: '#cfffe0', life: rand(1400, 2200),
                                       delay: rand(0, 2000), fall: true, g: 8, s0: 1, cls: 'drip' }));
    });
    later(4300, () => banner('Haunted', false, 'gloom haunt', 'HAUNTED'));
    drift(4600, 2600, innerHeight * 0.3, 100, 0.45, false);
  },

  // Cursed (16.8 s): a curse, in two acts. Act 1: a sickly green hex circle, the page flickers green,
  // the card is possessed and ghostly wisps rise. Act 2: six candles light around the card,
  // whispers come from nowhere... then every candle blows out at once.
  Cursed() {
    const c = cardCenter(), T = FX_MS.Cursed;
    backdrop('radial-gradient(ellipse at 50% 50%, #142a0c, #030602 72%)', 0, 600, 6800, 900, 0.6);
    paintSky(['30,60,20', '50,90,30', '10,24,6', '70,110,40'], 0, 600, 6800, 900, 0.8, 30);
    storyPage(T, 6, 0);
    runeCircle(badColors.Cursed, Math.min(760, innerWidth * 1.3), '◬⛤◭⌬◬⛤◭⌬◬⛤◭⌬◬⛤◭⌬', 0.85, 7.8, 0, true);
    tint(front(), '#3f6b1f', 'flick', 0.3, 2400);
    move('possessed 2.4s steps(1)');
    spray(resultCard(), 28, () => ({ x: rand(0, 92) + '%', y: '88%', dx: rand(-40, 40), dy: -150, s: 30, c: 'rgba(150, 220, 110, .6)',
                                     life: rand(1600, 2800), delay: rand(0, 3000), spin: rand(-40, 40), g: 0, cls: 'wisp' }));
    // Act 2: the candles and the whispers.
    const candles = [];
    later(3600, () => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 2 * Math.PI + Math.PI / 6;
        const candle = at(fx(back(), 'candle story', { '--delay': ms(i * 180) }), c.x + Math.cos(a) * (c.width / 2 + 50), c.y + Math.sin(a) * (c.height / 2 + 40));
        candle.innerHTML = ART.storyCandle();
        candles.push(candle);
      }
    });
    ["you shouldn't have rolled that...", 'the numbers are watching...', 'it follows you now...'].forEach((text, i) =>
      caption(text, 'whisper', 3800 + i * 1300, 1500));
    later(7700, () => {
      for (const candle of candles) {
        candle.classList.add('out');
        const r = candle.getBoundingClientRect();
        at(fx(back(), 'smoke', { '--dx': px(rand(-20, 20)) }), r.left + r.width / 2, r.top);
      }
      tint(front(), '#000', 'pulse', 0.6, 700);
    });
  },

  // Abyssal (18.8 s): the deep, in two acts. Act 1: the page fills with dark water from the top,
  // light rays fade, bubbles stream up and the card sinks. Act 2: in the black, a glowing lure
  // bobs... and a giant eye opens behind the card, looks around, and closes.
  Abyssal() {
    const c = cardCenter(), T = FX_MS.Abyssal;
    fx(back(), 'water');
    storyPage(T, 6, 0);
    // Painted kelp sways up from the sea floor.
    const kelp = [ART.storyKelp('#2a5a4a'), ART.storyKelp('#3a6a3a')];
    for (let i = 0; i < 9; i++) {
      const x = i < 5 ? rand(0, innerWidth * 0.25) : rand(innerWidth * 0.75, innerWidth);
      at(fx(back(), 'kelpstrand', { '--h': px(rand(innerHeight * 0.35, innerHeight * 0.7)), '--delay': ms(rand(300, 2000)), '--sw': rand(2.4, 4).toFixed(2) + 's' }), x, innerHeight + 10).innerHTML = kelp[i % 2];
    }
    for (let i = 0; i < 5; i++) fx(back(), 'godray', { '--i': i });
    move('sinkdeep 9s ease-in-out');
    spray(back(), 120, () => ({ x: rand(0, innerWidth), y: innerHeight + 40, dx: rand(-40, 40), dy: -rand(innerHeight * 0.6, innerHeight * 1.2),
                                s: rand(6, 30), c: 'rgba(160, 190, 255, .55)', life: rand(2200, 3800), delay: rand(100, 7000), g: 0, cls: 'bubble' }));
    // Act 2.
    later(4000, () => {
      backdrop('#010208', 0, 1200, 3600, 1000, 0.9);
      at(fx(back(), 'lure'), c.x + c.width * 0.62, c.top - 20);
      banner('Abyssal', false, 'gloom', 'ABYSSAL...');
    });
    later(5600, () => {
      // The giant eye opens above the card, where its pupil can be seen, looks about, then fixes on it.
      const ew = Math.min(innerWidth * 0.75, 900);
      const eye = at(fx(back(), 'eye story'), c.x, Math.max(ew * 0.2, c.top - ew * 0.06));
      eye.innerHTML = ART.storyEye();
      eye.style.width = px(ew);
    });
  },

  // Forsaken (21 s): abandoned, in two acts. Act 1: night falls on a lonely road that runs away
  // behind the card to a vanishing point. A street lamp flickers beside it, crows cross the sky,
  // and far down the road a lit doorway... slams shut, and the crow on the lamp flies off.
  // Act 2: grey ash falls, a bell tolls, "FORSAKEN...", footprints walk away up the road, and the
  // lamp sputters and dies. The card drifts away down the road all the while.
  Forsaken() {
    const c = cardCenter(), T = FX_MS.Forsaken;
    const vx = c.x, vy = Math.max(36, c.top - 70), ground = innerHeight - vy + 20;
    // A dim night sky down to the horizon, and dark ground below it.
    backdrop('linear-gradient(#222a48, #10142a ' + vy + 'px, #050507 ' + (vy + 1) + 'px, #030304)', 0, 1400, T - 2600, 1200, 0.97);
    paintSky(['40,46,80', '60,66,100', '16,18,34', '80,80,110'], 0, 1400, T - 2600, 1200, 0.5, 26);
    storyPage(T, 6, 0);
    move('roadaway 10s ease-in-out');
    appear(at(fx(back(), 'moon dim story'), innerWidth * 0.84, Math.max(30, vy * 0.45)), 600, 1500, T - 3800, 1200, 0.7).innerHTML = ART.storyMoon();
    // Bare trees along the horizon.
    const tree = ART.storyBareTree('#1c1a26');
    for (const [x, s2] of [[0.08, 1], [0.2, 0.6], [0.78, 0.7], [0.92, 1.1]]) {
      const tw = Math.min(innerWidth * 0.14, 150) * s2;
      appear(at(fx(back(), 'bare', { '--w': px(tw) }), innerWidth * x, vy + 4), 800, 1500, T - 3600, 1200).innerHTML = tree;
    }
    // The road, its centre line in dashes that shrink towards the horizon.
    const road = screenSvg(back(), 'road story'), bw = Math.max(innerWidth * 0.9, c.width * 1.6);
    road.style.setProperty('--out', ms(T - 1400));
    road.appendChild(svg('path', { class: 'tarmac', d: 'M' + (vx - 4) + ' ' + vy + ' L' + (vx + 4) + ' ' + vy + ' L' + (vx + bw / 2) + ' '
      + (innerHeight + 4) + ' L' + (vx - bw / 2) + ' ' + (innerHeight + 4) + ' Z' }));
    road.appendChild(svg('line', { class: 'horizon', x1: 0, y1: vy, x2: innerWidth, y2: vy }));
    for (let k = 0; k < 12; k++) {
      const y0 = vy + ground / (1 + k * 0.45), y1 = vy + ground / (1 + (k + 0.5) * 0.45);
      road.appendChild(svg('line', { class: 'dash', x1: vx, y1: y0, x2: vx, y2: y1, 'stroke-width': (8 * (y0 - vy) / ground + 0.5).toFixed(1) }));
    }
    // A street lamp beside the road, flickering, with a crow on top.
    const lx = Math.max(40, c.left - 70), lb = Math.min(innerHeight - 10, c.bottom + 60);
    const lamp = at(fx(back(), 'lamp'), lx, lb);
    lamp.innerHTML = '<div class="cone"></div>' + ART.storyLamppost();
    const crow = ART.storyCrow(), perched = at(fx(back(), 'crow perched story'), lx, lb - 258);
    perched.innerHTML = crow;
    // Crows cross the sky.
    [[1200, 0.5], [1900, 0.75], [2500, 0.3]].forEach(([t, h]) => {   // across the sky band, h is a share of it
      at(fx(back(), 'crow cross story', { '--delay': ms(t), '--dx': px(-innerWidth - 160), '--life': ms(rand(2600, 3200)) }),
         innerWidth + 60, 20 + (vy - 10) * h).innerHTML = crow;
    });
    // Far down the road, a house with a lit doorway.
    const house = at(fx(back(), 'farhouse'), vx + 46, vy + 4);
    house.innerHTML = '<i class="door"></i>';
    later(4200, () => {
      house.classList.add('slam');
      perched.classList.add('fly');
      quake(3, 400);
    });
    spray(back(), 40, () => ({ x: rand(0, innerWidth), y: rand(vy, innerHeight), dx: rand(-260, -120), dy: rand(-20, 20), s: 2,
                               c: '#7a7882', life: rand(2600, 3800), delay: rand(600, 4800), g: 2 }));
    // Act 2.
    later(5000, () => {
      banner('Forsaken', false, 'gloom', 'FORSAKEN...');
      spray(back(), 90, () => ({ x: rand(0, innerWidth), y: -10, dx: rand(-60, 20), dy: innerHeight + 30, s: rand(2, 5), c: '#7a7882',
                                 life: rand(3500, 5000), delay: rand(0, 2500), g: 0, fall: true, s0: 1 }));
    });
    // Footprints walk away up the road, smaller with distance.
    for (let k = 0; k < 14; k++) {
      const y = vy + ground / (1 + k * 0.32) - 20, scale = (y - vy) / ground, foot = k % 2 ? 1 : -1;
      at(fx(back(), 'step', { '--k': Math.max(0.12, scale).toFixed(2), '--delay': ms(5600 + k * 260), '--r': (foot * 6) + 'deg' }),
         vx + foot * 14 * scale, y);
    }
    later(7000, () => lamp.classList.add('dead'));
    caption('no one is coming.', 'whisper grey', 7500, 2400);
  },

  // Shattered (23.6 s): broken, in three acts. Act 1: the card trembles and a crack runs across
  // the glass of the screen. Act 2: the glass gives way and falls in shards, leaving jagged glass
  // stuck round the edges of the page like a broken window. Act 3: "SHATTERED...", big shards
  // left in the frame show broken reflections of the roll, the card itself cracks, and a piece
  // of it falls out.
  Shattered(roll) {
    const c = cardCenter(), T = FX_MS.Shattered;
    backdrop('#07090c', 0, 900, T - 2100, 1200, 0.6);
    paintSky(['30,40,56', '50,64,84', '14,18,26', '70,84,104'], 0, 900, T - 2100, 1200, 0.8, 30);
    storyPage(T, 6, 0);
    move('shiver .07s linear 12');
    later(1300, () => {
      glow(back(), c.x, c.y, { c: 'rgba(223,241,255,.85)', s: Math.max(c.width, c.height) * 2, life: 400, peak: 0.6 });
      cracks(front(), 'glasscrack', c.x + rand(-30, 30), c.y + rand(-20, 20), 16, Math.hypot(innerWidth, innerHeight), 0, 500);
      quake(5, 400);
    });
    later(2300, () => cracks(front(), 'glasscrack thin', rand(innerWidth * 0.2, innerWidth * 0.8), rand(innerHeight * 0.2, innerHeight * 0.8), 9, 500, 0, 300));
    // Act 2: the screen falls apart.
    later(3800, () => {
      glow(back(), c.x, c.y, { c: 'rgba(255,255,255,.9)', s: Math.max(innerWidth, innerHeight) * 0.8, life: 700, peak: 0.7 });
      quake(10, 900);
      // Painted shards tumble down (one shared drawing), and the clipped glass pieces with them.
      sprayIn(front(), 40, 500, () => ({ x: rand(0, innerWidth), y: rand(0, innerHeight * 0.8), s: rand(26, 60), c: '#cfe6ff', life: rand(1600, 2600), delay: rand(0, 500),
        dx: rand(-120, 120), dy: innerHeight * rand(0.7, 1.2), spin: rand(-540, 540), s0: 1, s1: 0.9, g: 0, fall: true, shape: 'sshard', cls: 'inked' }));
      for (let i = 0; i < 50; i++) {
        // One corner in each of three regions of the square, so every shard is a wide triangle, never a sliver.
        const s = rand(30, 100), pts = [[rand(0, 35), rand(0, 40)], [rand(65, 100), rand(10, 50)], [rand(20, 80), rand(70, 100)]]
            .map(([x, y]) => x.toFixed(0) + '% ' + y.toFixed(0) + '%');
        const el = bit(front(), rand(0, innerWidth), rand(0, innerHeight * 0.9), { s, c: '#cfe6ff', life: rand(1600, 2600), delay: rand(0, 700),
            dx: rand(-120, 120), dy: innerHeight * rand(0.7, 1.2), spin: rand(-540, 540), s0: 1, s1: 0.9, g: 0, fall: true, cls: 'shard' });
        if (el) el.style.clipPath = 'polygon(' + pts.join(', ') + ')';
      }
      move('droop 3s ease-in-out .4s');
      // What is left of the window: jagged glass along every edge of the page.
      const frame = screenSvg(front(), 'glassframe story'), W = innerWidth, H = innerHeight;
      frame.style.setProperty('--out', ms(T - 3800 - 900));
      const edge = (len, tooth) => { let d = ''; for (let a = 0; a < len;) { const b = Math.min(len, a + rand(40, 120)); d += tooth(a, b, rand(14, 80), rand(a, b)); a = b; } return d; };
      const d = edge(W, (a, b, k, m) => 'M' + a + ' 0 L' + b + ' 0 L' + m + ' ' + k + ' Z ')
              + edge(W, (a, b, k, m) => 'M' + a + ' ' + H + ' L' + b + ' ' + H + ' L' + m + ' ' + (H - k) + ' Z ')
              + edge(H, (a, b, k, m) => 'M0 ' + a + ' L0 ' + b + ' L' + k + ' ' + m + ' Z ')
              + edge(H, (a, b, k, m) => 'M' + W + ' ' + a + ' L' + W + ' ' + b + ' L' + (W - k) + ' ' + m + ' Z ');
      frame.appendChild(svg('path', { d }));
    });
    // Act 3.
    later(6600, () => {
      banner('Shattered', false, 'gloom', 'SHATTERED...');
      caption("it can't be put back together.", 'whisper grey', 1200, 3400);
    });
    // Big shards stuck in the corners, each with a broken reflection of the roll.
    later(6900, () => {
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([cx, cy], i) => {
        const size = rand(190, 270), P = (x, y) => (cx ? 100 - x : x) + '% ' + (cy ? 100 - y : y) + '%';
        const shard = fx(front(), 'bigshard', { '--delay': ms(i * 180), '--out': ms(T - 6900 - 900 - i * 180) });
        Object.assign(shard.style, { width: px(size), height: px(size), left: px(cx * (innerWidth - size)), top: px(cy * (innerHeight - size)),
          clipPath: 'polygon(' + [P(0, 0), P(100, rand(0, 12)), P(rand(55, 70), rand(25, 42)), P(rand(30, 45), rand(55, 70)), P(rand(0, 12), 100)].join(', ') + ')' });
        const ref = fx(shard, 'reflection', {}, roll.display);
        Object.assign(ref.style, { left: (cx ? 66 : 34) + '%', top: (cy ? 66 : 34) + '%',
          transform: 'translate(-50%, -50%) rotate(' + rand(-30, 30).toFixed(0) + 'deg)' + (i % 2 ? ' scaleX(-1)' : '') });
      });
      spray(front(), 24, () => { const top = Math.random() < 0.5;
        return { x: top ? rand(0, innerWidth) : pick([rand(0, 60), rand(innerWidth - 60, innerWidth)]), y: top ? pick([rand(0, 50), rand(innerHeight - 50, innerHeight)]) : rand(0, innerHeight),
                 s: 18, c: '#dff1ff', life: rand(700, 1100), delay: rand(0, 3800), spin: 90, g: 0, shape: 'sstar', cls: 'pop inked' }; });
    });
    // The card cracks...
    const hx = c.left + rand(60, Math.min(160, c.width * 0.35)), hy = c.top + rand(c.height * 0.35, c.height * 0.6);
    later(7600, () => {
      cracks(front(), 'glasscrack cardcrack', hx, hy, 7, Math.min(hx - c.left, c.bottom - hy, c.height * 0.4) * 0.95 + 20, 0, 300);
      quake(4, 300);
      move('shiver .07s linear 6');
    });
    // ...and a piece of it falls out, leaving a hole.
    later(8500, () => {
      const pts = [[0, rand(0, 20)], [rand(70, 100), 0], [100, rand(60, 90)], [rand(20, 45), 100]].map(([x, y]) => x.toFixed(0) + '% ' + y.toFixed(0) + '%').join(', ');
      const hole = at(fx(resultCard(), 'cardhole'), hx - c.left, hy - c.top);
      const piece = at(fx(front(), 'cardpiece', { '--fall': px(innerHeight - hy + 120), '--dx': px(rand(-60, 60)), '--spin': rand(-200, 200).toFixed(0) + 'deg' }), hx, hy);
      hole.style.clipPath = piece.style.clipPath = 'polygon(' + pts + ')';
      quake(3, 250);
    });
    // The last of the glass lets go.
    later(9800, () => spray(front(), 10, () => ({ x: rand(0, innerWidth), y: rand(0, 40), s: rand(18, 40), c: '#cfe6ff', life: rand(1200, 1700),
                                                  dx: rand(-40, 40), dy: innerHeight, spin: rand(-360, 360), s0: 1, s1: 0.9, g: 0, fall: true, cls: 'shard' })));
  },
  // Wretched (26.4 s): stuck in the swamp, in three acts. Act 1: fog rolls in, reeds and cattails
  // grow at the sides, and murky water rises up the page until the card is sinking in it.
  // Act 2: flies buzz in loops round the card, and a pair of alligator eyes surfaces and drifts
  // towards it. Act 3: mud splats onto the card and drips down, and "WRETCHED...".
  Wretched() {
    const c = cardCenter(), T = FX_MS.Wretched;
    backdrop('linear-gradient(#0c1208, #1d2a12 60%, #2c3a16)', 0, 1200, T - 2700, 1200, 0.7);
    paintSky(['40,56,24', '60,76,34', '20,28,10', '80,90,40'], 0, 1200, T - 2700, 1200, 0.8, 30);
    storyPage(T, 6, 0);
    // Dead trees at the swamp's edge, and painted swamp fog drifting.
    const tree = ART.storyBareTree('#2a2a1c');
    for (const [x, s2] of [[0.04, 1.2], [0.16, 0.8], [0.86, 1], [0.97, 0.7]]) {
      const tw = Math.min(innerWidth * 0.2, 220) * s2;
      appear(at(fx(back(), 'bare', { '--w': px(tw) }), innerWidth * x, innerHeight * 0.72), 400, 1500, T - 3000, 1200).innerHTML = tree;
    }
    const fog = [ART.storyMist('#9ab070', '#b8c890'), ART.storyMist('#8aa060', '#a8b880')];
    for (let i = 0; i < 8; i++) {
      const w = rand(420, 900);
      at(fx(i < 6 ? back() : front(), 'emist', { '--w': px(w), '--dx': px(rand(160, 380) * pick([-1, 1])),
          '--life': ms(rand(5200, 6400)), '--delay': ms(rand(0, 2400)) }), rand(-w / 2, innerWidth - w / 2), rand(innerHeight * 0.35, innerHeight - w * 0.3)).innerHTML = fog[i % 2];
    }
    // The water rises until it covers the bottom of the card (which sinks into it), and goes down at the end.
    const line = Math.min(innerHeight - 60, c.bottom - c.height * 0.4 + 30);
    fx(front(), 'swamp-water', { '--line': px(line), '--life': ms(T - 200) });
    move('sinkswamp 13s ease-in-out');
    const reeds = ART.storyCattails();
    for (const side of ['l', 'r']) fx(front(), 'reeds ' + side).innerHTML = reeds;
    spray(front(), 40, () => ({ x: rand(0, innerWidth), y: innerHeight + 10, dy: line - innerHeight + rand(-10, 20), dx: rand(-20, 20), s: rand(6, 16),
                                c: 'rgba(170, 200, 100, .7)', life: rand(1800, 2800), delay: rand(3200, T - 3600), g: 0, cls: 'bubble' }));
    // Act 2: flies.
    later(3600, () => {
      const flies = Array.from({ length: 12 }, () => fx(front(), 'fly'));
      const seeds = flies.map(() => ({ a: rand(0, 6.3), b: rand(0, 6.3), sa: rand(2.5, 4.5), sb: rand(3, 6), r: rand(0.5, 0.8) }));
      run(0, 7800, t => flies.forEach((f, i) => {
        const s = seeds[i], k = t * 7800 / 1000;
        f.style.opacity = t < 0.04 ? t * 25 : t > 0.94 ? (1 - t) * 16 : 1;
        at(f, c.x + Math.cos(s.a + k * s.sa) * c.width * s.r + Math.sin(k * 11 + i) * 8,
              c.y - c.height * 0.15 + Math.sin(s.b + k * s.sb) * c.height * s.r * 0.8 + Math.cos(k * 13 + i) * 6);
      }));
    });
    // The alligator surfaces at the waterline and drifts towards the card.
    later(6300, () => {
      const x0 = Math.max(70, c.left - 170);
      at(fx(front(), 'gator story', { '--glide': px(Math.min(260, c.left - x0 + 60)) }), x0, line).innerHTML = ART.storyGator();
    });
    // Act 3: mud.
    later(7400, () => {
      banner('Wretched', false, 'gloom', 'WRETCHED...');
      for (let i = 0; i < 8; i++) {
        const x = rand(6, 94), y = rand(4, 50), r = () => rand(35, 65).toFixed(0) + '%';
        const splat = at(fx(resultCard(), 'mudsplat', { '--delay': ms(i * 170), '--s': px(rand(18, 36)) }), x + '%', y + '%');
        splat.style.borderRadius = [r(), r(), r(), r()].join(' ') + ' / ' + [r(), r(), r(), r()].join(' ');
        spray(resultCard(), 2, () => ({ x: x + rand(-2, 2) + '%', y: y + 3 + '%', dy: rand(40, 120), s: rand(5, 9), c: '#4a3d22',
                                        life: rand(1800, 2600), delay: i * 170 + rand(200, 700), g: 0, fall: true, s0: 1, s1: 1.1, cls: 'drip' }));
      }
      caption('what a miserable roll.', 'whisper swamp', 1300, 3600);
    });
  },
  // Plagued (29.8 s): a plague, in three acts. Act 1: a sickly yellow haze, and the card coughs.
  // Act 2: three waves of locusts sweep across the page, each thicker, until they blot out the
  // light. Act 3: boils swell up on the card and pop, a red X is daubed across it like the mark
  // on a plague door, and quarantine tape is stretched over it: "PLAGUED...".
  Plagued() {
    const c = cardCenter(), T = FX_MS.Plagued;
    backdrop('radial-gradient(circle at 50% 45%, #7a7424, #2e2c0e 75%)', 0, 1200, T - 2700, 1200, 0.7);
    paintSky(['120,116,40', '150,140,60', '60,58,20', '170,160,70'], 0, 1200, T - 2700, 1200, 0.75, 30);
    storyPage(T, 6, 0);
    later(600, () => tint(front(), '#a8a82a', 'flick', 0.18, 1600));
    for (const delay of [900, 1500, 2300]) later(delay, () => move('shiver .07s linear 5'));
    // Act 2: three waves of locusts, each one thicker (the particle engine draws them).
    later(3200, () => {
      for (const [wave, n] of [[0, 160], [1700, 260], [3400, 420]]) {
        later(wave, () => tint(back(), '#000', 'pulse', 0.3 + n / 900, 2000));
        spray(front(), n, () => ({ x: -30, y: rand(-40, innerHeight + 40), dx: innerWidth + 60, dy: rand(-120, 120), s: rand(9, 15),
                                   c: '#2a2414', life: rand(1300, 2100), delay: wave + rand(0, 1000), g: 0, s0: 1, s1: 1, cls: 'locust' }));
      }
      quake(3, 4000);
    });
    // Act 3: the plague doctor looms out of the haze behind the card; boils swell and pop.
    later(8000, () => {
      const dw = Math.min(innerWidth * 0.5, 420);
      at(fx(back(), 'plaguedoc', { '--w': px(dw), '--life': ms(T - 8000 - 900) }), c.x, c.y).innerHTML = ART.storyPlagueDoctor();
    });
    later(8400, () => {
      banner('Plagued', false, 'gloom', 'PLAGUED...');
      // On the front layer, not inside the card: a bad tier's card is drained of colour.
      for (let i = 0; i < 14; i++) {
        const x = c.left + c.width * rand(0.08, 0.92), y = c.top + c.height * rand(0.1, 0.9);
        bit(front(), x, y, { s: rand(14, 26), c: pick(['#d8c84a', '#b8c03a', '#e0b048']), life: 2600, delay: i * 160, g: 8, s0: 0, s1: 1.15, cls: 'boil' });
        spray(front(), 7, () => { const a = rand(0, 2 * Math.PI), d = rand(14, 40);
          return { x, y, dx: Math.cos(a) * d, dy: Math.sin(a) * d + 10, s: rand(3, 6), c: '#9ac43a', life: 700, delay: i * 160 + 2550, g: 4, fall: true }; });
      }
      spray(back(), 26, () => {
        const a = rand(0, 2 * Math.PI), d = rand(c.width * 0.6, c.width);
        return { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, dx: rand(-60, 60), dy: rand(-60, 60), s: 4, c: '#141410',
                 life: rand(1400, 2400), delay: rand(0, 3500), g: 0, op: 0.9, cls: 'buzz' };
      });
      caption('keep your distance.', 'whisper plague', 1300, 3600);
    });
    // The red X of a plague house, daubed corner to corner.
    later(11400, () => {
      const w = c.width, h = c.height, mx = w * 0.14, my = h * 0.14;
      const mark = svg('svg', { class: 'fx plaguex', viewBox: '0 0 ' + w + ' ' + h });
      Object.assign(mark.style, { left: px(c.left), top: px(c.top), width: px(w), height: px(h) });
      [[mx, my, w - mx, h - my], [w - mx, my, mx, h - my]].forEach(([x1, y1, x2, y2], i) => {
        mark.appendChild(svg('path', { pathLength: 1, style: '--delay:' + ms(i * 500),
          d: 'M' + x1 + ' ' + y1 + ' Q' + ((x1 + x2) / 2 + rand(-20, 20)) + ' ' + ((y1 + y2) / 2 + rand(-20, 20)) + ' ' + x2 + ' ' + y2 }));
      });
      front().appendChild(mark);
      spray(front(), 10, i => ({ x: c.left + w * rand(0.16, 0.84), y: c.top + h * rand(0.2, 0.8), dy: rand(30, 80), s: rand(4, 7), c: '#8a1010',
                                      life: rand(1600, 2200), delay: 400 + i * 90, g: 0, fall: true, s0: 1, cls: 'drip' }));
    });
    // Quarantine tape across the card.
    [[12500, -9, -0.18], [12850, 7, 0.2]].forEach(([t, deg, k]) => later(t, () => {
      const tape = at(fx(front(), 'tape', { '--deg': deg + 'deg', '--w': px(Math.min(innerWidth, c.width * 1.4)) }), c.x, c.y + c.height * k);
      tape.textContent = 'QUARANTINE · KEEP OUT · '.repeat(6);
    }));
  },
  // Damned (33.4 s): damned, in four acts. Act 1: the ground splits under the card and glows red.
  // Act 2: hellfire roars up from below. Act 3: two great chains slam across the card. Act 4: a
  // bell tolls, embers fall like snow, and "DAMNED...".
  Damned() {
    const c = cardCenter(), T = FX_MS.Damned;
    backdrop('linear-gradient(#0a0202, #2a0505 65%, #5a0d02)', 0, 1000, T - 2400, 1200, 0.75);
    paintSky(['90,16,8', '130,30,10', '40,6,4', '160,50,20'], 0, 1000, T - 2400, 1200, 0.8, 32);
    storyPage(T, 6, 0);
    later(500, () => { cracks(back(), 'rift', c.x, innerHeight, 12, innerHeight * 0.9, 0, 900); quake(6, 1200); });
    // Act 2: hellfire.
    later(2600, () => {
      glow(back(), innerWidth / 2, innerHeight * 1.05, { c: 'rgba(255,90,20,.8)', s: Math.max(innerWidth, innerHeight) * 1.2, life: 1400, peak: 0.8 });
      fx(back(), 'hellfire', { '--life': ms(T - 4200) });
      // Painted hellfire: hand-drawn flames (a few drawings, shared) roar up all along the bottom.
      const put = storyFire(5), L = T - 4400;
      for (let i = 0; i < 18; i++) { const d = rand(0, 1600); put(back(), rand(0, innerWidth), rand(40, 70), innerHeight * rand(0.1, 0.2), 0.55, L - d, d); }
      for (let i = 0; i < 20; i++) { const d = rand(0, 1400); put(back(), rand(-40, innerWidth + 40), rand(80, 150), rand(-50, -10), 0.9, L - d, d); }
      spray(back(), 240, () => ({ x: rand(-20, innerWidth + 20), y: innerHeight + 20, dx: rand(-40, 40), dy: -rand(innerHeight * 0.3, innerHeight * 0.75),
                                  s: rand(8, 22), c: pick(['#ff3a1a', '#ff7a1a', '#ffb03b', '#c21a00']), life: rand(1200, 2200),
                                  delay: rand(0, 6000), g: 14, s0: 1, s1: 0.2, cls: 'wisp' }));
      quake(4, 2000);
    });
    // Act 3: the chains.
    later(6200, () => {
      const len = Math.hypot(c.width, c.height) + 260;
      [-24, 24].forEach((angle, k) => {
        const chain = at(fx(front(), 'chain story', { '--a': angle + 'deg', '--delay': ms(k * 650) }), c.x, c.y);
        chain.style.width = px(len);
        for (let i = 0; i < Math.ceil(len / 26); i++) chain.appendChild(document.createElement('i'));
        later(k * 650 + 260, () => { quake(12, 600); glow(back(), c.x, c.y, { c: 'rgba(255,58,26,.8)', s: Math.max(c.width, c.height) * 2, life: 400, peak: 0.6 }); move('shiver .07s linear 6'); });
      });
    });
    // Act 4.
    later(9600, () => {
      banner('Damned', false, 'doom', 'DAMNED...');
      at(fx(back(), 'tollbell', { '--life': ms(T - 9600 - 600) }), c.x, Math.max(10, c.top - 160)).innerHTML = ART.storyBell('#4a2a1a');
      spray(back(), 80, () => ({ x: rand(0, innerWidth), y: -10, dx: rand(-40, 40), dy: innerHeight + 30, s: rand(2, 5), c: pick(['#ff7a1a', '#ffb03b', '#6a6060']),
                                 life: rand(3200, 4800), delay: rand(0, 3000), g: 6, fall: true, s0: 1 }));
      caption('abandon all hope.', 'whisper damned', 1400, 3800);
    });
  },
  // Blighted (37.4 s): the blight, in three acts. Act 1: the colour drains and black rot creeps
  // in from the edges of the page. Act 2: it reaches the card, spreads across it, and spores
  // drift up. Act 3: the digits wither, dead leaves fall, and "BLIGHTED...".
  Blighted() {
    const c = cardCenter(), T = FX_MS.Blighted;
    backdrop('#0b0d08', 0, 1500, T - 3000, 1400, 0.7);
    paintSky(['50,56,36', '70,74,50', '24,26,16', '86,84,60'], 0, 1500, T - 3000, 1400, 0.8, 32);
    storyPage(T, 6, 0);
    // A dead orchard: blighted trees all along the bottom of the page.
    const tree = ART.storyBareTree('#2a2618');
    for (let i = 0; i < 7; i++) {
      const tw = Math.min(innerWidth * 0.18, 200) * rand(0.6, 1.2);
      appear(at(fx(back(), 'bare', { '--w': px(tw) }), innerWidth * (i / 6) + rand(-30, 30), innerHeight + 6), 600 + i * 200, 1600, T - 3600, 1400).innerHTML = tree;
    }
    later(400, () => tint(front(), '#2f3a24', 'pulse', 0.4, 2400));
    // Act 1: rot creeps in from every edge towards the card.
    later(900, () => {
      const rot = screenSvg(back(), 'rot');
      // A vein: a smooth curve through a few wandering points (each corner rounded off), so it
      // creeps like roots rather than zigzagging like lightning.
      const vein = (x0, y0, x1, y1, delay, width) => {
        const { points } = jagged(x0, y0, x1, y1, 7, 90);
        let d = 'M' + points[0][0].toFixed(1) + ' ' + points[0][1].toFixed(1);
        for (let k = 1; k < points.length - 1; k++) {
          const [x, y] = points[k], [nx, ny] = points[k + 1];
          d += ' Q' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + ((x + nx) / 2).toFixed(1) + ' ' + ((y + ny) / 2).toFixed(1);
        }
        const last = points[points.length - 1];
        d += ' L' + last[0].toFixed(1) + ' ' + last[1].toFixed(1);
        rot.appendChild(svg('path', { pathLength: 1, d, style: '--delay:' + ms(delay) + ';--w:' + width.toFixed(1) }));
        return points;
      };
      for (let i = 0; i < 18; i++) {
        const side = i % 4, x0 = side === 0 ? 0 : side === 1 ? innerWidth : rand(0, innerWidth),
              y0 = side === 2 ? 0 : side === 3 ? innerHeight : rand(0, innerHeight);
        const tx = c.x + rand(-c.width * 0.45, c.width * 0.45), ty = c.y + rand(-c.height * 0.45, c.height * 0.45);
        const delay = rand(0, 2200), points = vein(x0, y0, tx, ty, delay, rand(6, 12));
        for (let b = 0; b < 2; b++) {   // two thinner side shoots
          const k = 2 + Math.floor(rand(0, points.length - 4)), [bx, by] = points[k];
          vein(bx, by, bx + rand(-180, 180), by + rand(-180, 180), delay + k * 450, rand(2, 5));
        }
      }
    });
    // Act 2: across the card, and spores.
    later(5200, () => {
      fx(fx(resultCard(), 'fx-clip'), 'rotspread', { '--life': ms(T - 6600) });
      move('shiver .07s linear 8');
      spray(back(), 45, () => ({ x: rand(c.left - 80, c.right + 80), y: rand(c.top, c.bottom + 60), dx: rand(-60, 60), dy: -rand(120, 360),
                                 s: rand(6, 14), c: 'rgba(130, 140, 100, .55)', life: rand(2600, 4200), delay: rand(0, 4500), g: 0, cls: 'puffball' }));
    });
    // Act 3: wither, leaves, and the title.
    later(10400, () => {
      digits().forEach((d, i) => d.style.animation = slowAnimation('wither 6s ease-in-out ' + (i * 0.08).toFixed(2) + 's'));
      spray(back(), 50, () => ({ x: rand(0, innerWidth), y: -20, dx: rand(-120, 60), dy: innerHeight + 40, s: rand(8, 14),
                                 c: pick(['#5a4a2a', '#4a3a22', '#3a3a22']), life: rand(4200, 6000), delay: rand(0, 4000),
                                 spin: rand(-500, 500), g: 0, fall: true, s0: 1, s1: 1, shape: 'sleaf', cls: 'inked' }));
      banner('Blighted', false, 'gloom', 'BLIGHTED...');
      caption('nothing grows here anymore.', 'whisper blight', 1500, 4200);
    });
  },
  // Oblivion (56.8 s): nothing, in five acts. Act 1: blackout. Act 2: a vortex opens behind the
  // card and pulls in everything around it. Act 3: the number crumbles into it, the card shrinks,
  // and the void takes the screen. Act 4: total darkness and silence: "OBLIVION". Act 5: very
  // slowly, the world comes back. It was written for 34.4 s (17.2 s of script); when the wider
  // range made the lowest score rarer it was stretched evenly by K, so every act lasts longer.
  Oblivion(roll) {
    const c = cardCenter(), K = OBLIVION_STRETCH, s = n => (n * K).toFixed(2) + 's';
    // The page dims (but stays in sight, so you can watch it go), then goes black once it is gone.
    backdrop('#000', 0, 1200 * K, 14000 * K, 1600 * K, 0.6);
    backdrop('#000', 5800 * K, 1400 * K, 8000 * K, 1600 * K, 1);
    // Act 2: the vortex, with a dark eye.
    later(2200 * K, () => {
      at(fx(back(), 'vortex'), c.x, c.y).style.animationDuration = ms(9000 * K);
      const painted = at(fx(back(), 'vortex painted'), c.x, c.y);   // a painted whirlpool over the old swirl
      painted.style.animationDuration = ms(9000 * K);
      painted.innerHTML = ART.storyVortex();
      at(fx(back(), 'vortex inner'), c.x, c.y).style.animationDuration = ms(8400 * K);
      at(fx(back(), 'vortex-eye'), c.x, c.y).style.animationDuration = ms(9000 * K);
      quake(2, 4500 * K);
    });
    gather(back(), 200, c.x, c.y, 2400 * K, 5000 * K, { c: () => '#c8c4d8', s: 3 });
    // It swallows the page, one piece at a time: the lines under the card, the Roll button, the
    // range, each tab and the title. Then the card's own rows are pulled into its middle.
    later(3000 * K, () => {
      const page = ['#best-line', '#total', '#key-hint', '#roll', '#view-roll > .muted', ...[...document.querySelectorAll('nav button')].reverse(), 'main > h1'];
      page.forEach((sel, i) => swallow(typeof sel === 'string' ? document.querySelector(sel) : sel, c.x, c.y, i * 230 * K, 1500 * K));
    });
    later(5000 * K, () => {
      const rows = ['#found-new', '#more', '#near', '.featured', '#card-note', '#card-rare', '#next-tier', '#card-odds', '#card-points', '#card-tier'];
      rows.forEach((sel, i) => swallow(resultCard().querySelector(sel), c.x, c.y, i * 150 * K, 1200 * K));
    });
    // Act 3: the number crumbles in, the card shrinks, the void takes the screen.
    later(6800 * K, () => {
      digits().forEach(d => {
        d.style.setProperty('--fall', px(rand(140, 260)));
        d.style.setProperty('--spin', rand(-200, 200) + 'deg');
        move('fxcrumble ' + s(1.8) + ' cubic-bezier(.55, 0, .9, .4) ' + ms(rand(0, 900 * K)) + ' forwards', d);
      });
      move('fxshrink ' + s(8) + ' ease-in-out forwards');
    });
    backdrop('#000', 9600 * K, 1400 * K, 3600 * K, 1800 * K, 1, front());
    // Act 4: silence and the word.
    title('OBLIVION', 'oblivion', 11200 * K, 3200 * K);
    // Act 5: the world comes back.
    later(14800 * K, () => {
      const number = fxPart('number');
      number.textContent = roll.display;
      move('fxreturn ' + s(2.4) + ' ease-out', number);
      const page = unswallow();   // the page comes back with it
      // The card too: its shrink ended see-through and held there, so it stayed hidden.
      for (const el of [resultCard(), ...page]) move('fxreturn ' + s(2.4) + ' ease-out', el);
      later(2350 * K, () => { for (const el of [resultCard(), ...page]) el.style.animation = ''; });
    });
  },
});

// ---------- Infinite's galaxy ----------
let fxGalaxy = null;

/**
 * A picture of a spiral galaxy, drawn once on a canvas and kept: a bright yellow core, four
 * spiral arms of blue-white stars with pink star-forming knots, dark dust lanes along the arms,
 * and a faint haze. Returns it as an image URL for CSS.
 */
function galaxyImage() {
  if (fxGalaxy) return fxGalaxy;
  const n = 900, canvas = document.createElement('canvas'), g = canvas.getContext('2d'), mid = n / 2;
  canvas.width = canvas.height = n;
  const haze = g.createRadialGradient(mid, mid, 0, mid, mid, mid);
  haze.addColorStop(0, 'rgba(255,236,200,.5)'); haze.addColorStop(0.35, 'rgba(150,160,230,.16)'); haze.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = haze; g.fillRect(0, 0, n, n);
  const arm = (k, i) => { const t = Math.random() ** 0.8 * 3.6, a = k * Math.PI / 2 + t * 1.25, r = 26 + t * 104;
    const spread = 10 + t * 9; return [mid + Math.cos(a) * r + (Math.random() - 0.5) * spread * 2, mid + Math.sin(a) * r + (Math.random() - 0.5) * spread * 2]; };
  for (let i = 0; i < 9000; i++) {
    const [x, y] = arm(i % 4, i);
    g.fillStyle = Math.random() < 0.75 ? 'rgba(200,215,255,' + (0.3 + Math.random() * 0.6).toFixed(2) + ')' : 'rgba(255,240,210,.7)';
    const size = Math.random() < 0.97 ? 1.2 : 2.6;
    g.fillRect(x, y, size, size);
  }
  for (let i = 0; i < 140; i++) {   // pink knots where stars are being born
    const [x, y] = arm(i % 4, i), knot = g.createRadialGradient(x, y, 0, x, y, 7);
    knot.addColorStop(0, 'rgba(255,150,200,.7)'); knot.addColorStop(1, 'rgba(255,120,180,0)');
    g.fillStyle = knot; g.fillRect(x - 7, y - 7, 14, 14);
  }
  g.strokeStyle = 'rgba(20,10,20,.45)'; g.lineWidth = 5;   // dust lanes on the inside of each arm
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    for (let t = 0.2; t < 3.2; t += 0.05) { const a = k * Math.PI / 2 + t * 1.25 - 0.18, r = 26 + t * 104; g.lineTo(mid + Math.cos(a) * r, mid + Math.sin(a) * r); }
    g.stroke();
  }
  const core = g.createRadialGradient(mid, mid, 0, mid, mid, 110);
  core.addColorStop(0, 'rgba(255,252,240,1)'); core.addColorStop(0.2, 'rgba(255,226,170,.9)'); core.addColorStop(0.6, 'rgba(255,200,140,.25)'); core.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = core; g.fillRect(0, 0, n, n);
  // A short blob: link, not a data: URL: a megabyte of text in every element's style is slow to parse.
  fxGalaxy = canvas.toDataURL();
  canvas.toBlob(blob => { fxGalaxy = URL.createObjectURL(blob); });
  return fxGalaxy;
}

// ---------- Zenith's storybook painting ----------
/** Ease out with a little overshoot: goes past 1 and settles back (k sets how far past). */
const backOut = (t, k = 1.7) => 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2;

/**
 * Paints watercolour blotches over a canvas w by h: n soft, uneven patches of the given colours
 * (each 'r,g,b'), each made of a few overlapping faint circles, so a smooth sky looks painted.
 */
function storyWash(g, w, h, colors, n) {
  for (let i = 0; i < n; i++) {
    const x = rand(-0.1, 1.1) * w, y = rand(-0.1, 1) * h, r = rand(0.08, 0.22) * Math.max(w, h), col = colors[i % colors.length];
    for (let k = 0; k < 4; k++) {
      const cx = x + rand(-0.4, 0.4) * r, cy = y + rand(-0.25, 0.25) * r, cr = r * rand(0.5, 1);
      const grad = g.createRadialGradient(cx, cy, cr * 0.2, cx, cy, cr);
      grad.addColorStop(0, 'rgba(' + col + ',' + rand(0.05, 0.1).toFixed(3) + ')');
      grad.addColorStop(0.85, 'rgba(' + col + ',' + rand(0.04, 0.08).toFixed(3) + ')');   // a faint darker rim, like a dried edge
      grad.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = grad;
      g.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);
    }
  }
}

/** Paper over a canvas w by h: fine grain, a few faint stains and softly darkened edges. */
function storyPaper(g, w, h) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const t = tile.getContext('2d'), img = t.createImageData(192, 192), px4 = img.data;
  for (let i = 0; i < px4.length; i += 4) {   // grain: each pixel a faint light or dark fleck, or nothing
    const r = Math.random();
    if (r < 0.06) { px4[i] = 255; px4[i + 1] = 248; px4[i + 2] = 230; px4[i + 3] = 10 + Math.random() * 25; }
    else if (r < 0.12) { px4[i] = 40; px4[i + 1] = 25; px4[i + 2] = 20; px4[i + 3] = 10 + Math.random() * 22; }
  }
  t.putImageData(img, 0, 0);
  g.fillStyle = g.createPattern(tile, 'repeat');
  g.fillRect(0, 0, w, h);
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  v.addColorStop(0, 'rgba(40,25,20,0)'); v.addColorStop(1, 'rgba(40,25,20,.35)');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
}

// ---------- Zenith's mountain ----------
/**
 * The geometry and timing of Zenith's climb, worked out from the window size, so the effect and
 * its sound agree: the mountain strip's height H; cy, the card's height on screen while it climbs;
 * shift(tm), how far the strip has scrolled at script time tm (from showing its foot when the
 * climb starts to its summit when it ends, eased); the far ranges and near crags, which scroll
 * farK and nearK times as fast; each tier marker's place on the strip (markY) and the moment it
 * passes the card (markAt); when the card reaches the storm, the ice, the clouds and the clear sky
 * above them (zones); and when lightning strikes.
 */
function zenithPlan() {
  const W = innerWidth, ih = innerHeight, H = Math.round(ih * 8), c = cardCenter();
  const climb = [2300, 22300], cy = c.y + ih * 0.18, travel = H - ih;
  const ease = u => 0.4 * u + 0.6 * u * u * (3 - 2 * u);   // eased, but never crawling
  const shift = tm => -travel * (1 - ease(Math.min(1, Math.max(0, (tm - climb[0]) / (climb[1] - climb[0])))));
  // When does the point y on the strip pass the card? Solve shift(tm) + y = cy by halving.
  const passes = y => { let lo = climb[0], hi = climb[1];
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (shift(m) + y > cy) hi = m; else lo = m; }
    return Math.round((lo + hi) / 2); };
  const count = BAD_TIERS.length + TIERS.indexOf('Zenith');
  const first = travel + cy + ih * 0.08, last = ih * 1.7;
  const markY = Array.from({ length: count }, (_, i) => first + (last - first) * (i / (count - 1)));
  const zones = [5.4 * ih, 3.8 * ih, 2.2 * ih, 0.85 * ih].map(passes);
  const lightning = [0.25, 0.55, 0.85].map(f => Math.round(zones[0] + (zones[1] - zones[0]) * f));
  // The near crags: a point y on the mountain is level with the card at the same moment as the
  // point 1.5y - 0.5cy on the near strip, which scrolls 1.5 times as fast.
  const nearK = 1.5, toNear = y => nearK * y - (nearK - 1) * cy, farH = Math.round(ih * 2.6);
  return { H, cy, climb, shift, markY, markAt: markY.map(passes), zones, lightning,
           farH, farK: (farH - ih) / travel, nearK, nearH: toNear(H) + ih,
           nearZones: [[toNear(5.6 * ih), toNear(H)], [toNear(3.9 * ih), toNear(5.4 * ih)], [toNear(2.3 * ih), toNear(3.8 * ih)]],
           peakY: c.y + ih * 0.1 + c.height * 0.23 - 4, off: Math.max(150, Math.min(W * 0.25, 330)) };
}

// ---------- Oblivion's swallowed page ----------
// Oblivion pulls real parts of the page into its vortex (the title, the tabs, the Roll button).
// They are not effect elements, so every one is listed here and always put back afterwards.
let fxSwallowed = [];

/** Spins el into the point x, y (window pixels) and leaves it hidden there, after delay ms. */
function swallow(el, x, y, delay, dur) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) return;   // not on screen
  fxSwallowed.push(el);
  el.style.setProperty('--tx', px(x - (r.left + r.width / 2)));
  el.style.setProperty('--ty', px(y - (r.top + r.height / 2)));
  el.style.setProperty('--turn', (pick([-1, 1]) * rand(300, 620)).toFixed(0) + 'deg');
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.style.zIndex = '3';   // above the dark and the vortex while it goes in
  move('swallow ' + (dur / 1000).toFixed(2) + 's cubic-bezier(.5, 0, .85, .55) ' + (delay / 1000).toFixed(2) + 's both', el);
}

/** Puts every swallowed part of the page back as it was, and returns them. */
function unswallow() {
  const list = fxSwallowed;
  fxSwallowed = [];
  for (const el of list) for (const name of ['animation', 'position', 'z-index', '--tx', '--ty', '--turn']) el.style.removeProperty(name);
  return list;
}

// ---------- Immortal's phoenix ----------
/**
 * The phoenix rises from the ashes as a giant, its wings wider than the screen, and screams; it
 * shrinks down above the card, circles it trailing fire, and lands on top of it with its wings
 * spread, where it stays to the end.
 */
function phoenixFlight(c) {
  const w = Math.min(520, Math.max(320, c.width * 0.95)), big = Math.min(innerWidth * 1.15, 1600);
  const rx = Math.min(innerWidth * 0.42, c.width * 0.85), ry = Math.min(innerHeight * 0.4, c.height * 0.75);
  const top = [c.x, c.y - ry], perch = [c.x, c.top - w * 0.2];
  // The giant: rising out of the card, two slow beats of its wings, then shrinking to fly.
  const giant = fx(front(), 'phoenix giant'), drawing = ART.storyPhoenix();   // drawn once, shown by the giant and the bird
  giant.style.width = px(big);
  giant.innerHTML = drawing;
  glow(back(), c.x, c.y - innerHeight * 0.1, { c: '#ff7a1a', s: Math.max(innerWidth, innerHeight) * 1.1, life: 3200, peak: 0.7 });
  run(0, 3000, t => {
    let x = c.x, y, k;
    if (t < 0.75) { const u = t / 0.75, e = 1 - (1 - u) ** 3; y = c.y + innerHeight * 0.35 - e * innerHeight * 0.5; k = 0.35 + 0.65 * e; }
    else { const u = (t - 0.75) / 0.25, e = u * u; y = c.y - innerHeight * 0.15 + (top[1] - c.y + innerHeight * 0.15) * e; k = 1 + (w / big - 1) * e; }
    at(giant, x, y);
    giant.style.transform = 'translate(-62%, -60%) scale(' + k.toFixed(3) + ')';
    giant.style.opacity = Math.min(1, t * 6).toFixed(2);
  });
  later(700, () => { quake(10, 1200); ring(back(), c.x, c.y - innerHeight * 0.05, { c: '#ffb03b', to: 30, life: 1400, w: 6 }); });   // the scream
  spray(back(), 90, () => ({ x: c.x + rand(-big * 0.4, big * 0.4), y: c.y + rand(-80, 120), dx: rand(-60, 60), dy: rand(-260, -80), s: rand(3, 7),
                             c: pick(['#ffe08a', '#ffb03b', '#ff7a1a']), life: rand(900, 1600), delay: rand(0, 1800), g: 10, s0: 1, s1: 0.2 }));
  later(3000, () => giant.remove());
  // The flight, from the top of its circle round the card.
  const bird = fx(front(), 'phoenix flying');
  bird.style.width = px(w);
  bird.innerHTML = drawing;
  bird.style.opacity = 0;
  let last = top, lastEmber = 0;
  run(3000, 3500, t => {
    let x, y;
    bird.style.opacity = 1;
    if (t < 0.85) {                         // circling the card
      const a = -Math.PI / 2 + (t / 0.85) * 2 * Math.PI;
      x = c.x + Math.cos(a) * rx; y = c.y + Math.sin(a) * ry;
    } else {                                // gliding down onto the card
      const u = (t - 0.85) / 0.15, e = u * u * (3 - 2 * u);
      x = top[0] + (perch[0] - top[0]) * e; y = top[1] + (perch[1] - top[1]) * e;
    }
    const dx = x - last[0], dy = y - last[1];
    const face = dx < -0.5 ? -1 : 1, tilt = Math.max(-35, Math.min(35, Math.atan2(dy, Math.abs(dx) + 0.01) * 180 / Math.PI));
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) bird.style.setProperty('--face', face);
    at(bird, x, y);
    bird.style.transform = 'translate(-62%, -60%) scaleX(var(--face, 1)) rotate(' + (tilt * 0.6).toFixed(0) + 'deg)';
    last = [x, y];
    const now = performance.now();
    if (now - lastEmber > 40) {             // a trail of fire behind it
      lastEmber = now;
      for (let k = 0; k < 4; k++) bit(front(), x - face * w * 0.3 + rand(-14, 14), y + rand(-10, 10), { s: rand(3, 8), c: pick(['#ffe08a', '#ffb03b', '#ff7a1a']),
        dx: rand(-30, 30), dy: rand(10, 60), life: rand(500, 900), g: 10, s0: 1, s1: 0.2 });
    }
  });
  later(6600, () => {                       // landing: wings spread, a burst of flame
    bird.classList.replace('flying', 'perched');
    bird.style.transform = '';
    bird.style.setProperty('--face', 1);
    at(bird, ...perch);
    ring(front(), perch[0], perch[1] + w * 0.1, { c: '#ffb03b', to: 16, life: 900, w: 4 });
    spray(front(), 50, () => { const a = rand(Math.PI, 2 * Math.PI), d = rand(50, 170);
      return { x: perch[0], y: perch[1] + w * 0.12, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(3, 6), c: pick(['#ffe08a', '#ffb03b']), life: rand(600, 1100), g: 10 }; });
  });
}

/** Plays the effect for this roll's tier, if it has one. */
function tierEffect(roll) {
  const effect = TIER_FX[roll.tier];
  if (!effect) return;
  effect(roll);
  fxPlaying = true;
  later(FX_MS[roll.tier], () => {   // every part has faded by now: sweep them all away
    fxPlaying = false;
    for (const el of document.querySelectorAll('.fx')) el.remove();
  });
}

/** Stops every tier effect: pending steps, effect elements, motion on the card, and sound. */
function clearFx() {
  fxTimers.forEach(clearTimeout);
  fxTimers = [];
  fxGen++;
  fxPlaying = false;
  for (const el of [...document.querySelectorAll('.fx-card'), back(), front()]) el.style.translate = '';
  fxTarget = null;   // back to the solo card
  for (const el of document.querySelectorAll('.fx')) el.remove();
  for (const el of document.querySelectorAll('.fx-card, .fx-number, .dg')) el.style.animation = '';
  for (const el of unswallow()) el.style.animation = '';   // Oblivion: put the page back
  document.body.classList.remove('fx-cosmos');             // Infinite: and this one too
  if (typeof stopSound === 'function') stopSound();
}

// Escape skips the effect that is playing (the result stays on the card).
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !fxPlaying) return;
  const number = fxPart('number');
  if (number && number.querySelector('.dg')) number.textContent = number.textContent;   // whole digits again
  clearFx();
  for (const old of document.querySelectorAll('.banner, .spark')) old.remove();
});

// ---------- Preview ----------
// Open the site with ?effects on the end of the address (http://localhost:8080/?effects) to get
// a button for every tier. Each plays that tier's reveal on a random number. Nothing is saved:
// not the collection, the history or the records.
if (new URLSearchParams(location.search).has('effects')) {
  const panel = document.createElement('div');
  panel.id = 'preview';
  panel.innerHTML = '<h2>Effects preview</h2>'
      + '<p class="muted">Plays a tier\'s reveal on a random number. Nothing is saved. Escape skips an effect.</p>'
      + '<label><input type="checkbox" id="full-spin"> Full-length spin</label>'
      + '<div id="preview-tiers"></div>';
  $('view-roll').appendChild(panel);
  const groups = [[...BAD_TIERS].reverse(), TIERS];   // worst first, then Common up to Infinite
  for (const group of groups) {
    for (const tier of group) {
      const button = document.createElement('button');
      const dot = document.createElement('i');
      dot.style.background = colorOf(tier);
      button.append(dot, tier);
      button.addEventListener('click', () => preview(tier));
      $('preview-tiers').appendChild(button);
    }
    const gap = document.createElement('div');   // starts the good tiers on a new line
    gap.className = 'gap';
    $('preview-tiers').appendChild(gap);
  }
}

// One line about each tier's effect, for the Details tab.
const EFFECT_NOTES = {
  Infinite: 'Out past the Earth, the Sun, the galaxy and the universe, an ∞ of every tier, then home',
  Zenith: 'The climb: forest, storm, ice and cloud, past every tier, to the summit at sunrise',
  Transcendent: 'Sacred geometry, a turning tesseract, every tier rises, white light',
  Mythic: 'Storm, heaven breaks, every tier spirals in, wings, the title',
  Immortal: 'The card burns to ash, a heartbeat, and a phoenix is reborn',
  Primordial: 'Darkness, the big bang, nebulas, a molten world, first life',
  Titanic: "A giant's footsteps, a stone tablet slams down, columns and lightning",
  Legendary: 'Embers, a wall of fire, a dragon, a crown and fireworks',
  Exalted: 'A shaft of light, angel wings, a halo, "ALL RISE"',
  Relic: 'Sand and stone, the tomb doors open, golden light, "UNEARTHED"',
  Celestial: 'Night sky, planets, meteors, a star swells and goes supernova',
  Ethereal: 'Mist and echoes; the card dissolves into light and forms again',
  Arcane: 'Three rune circles, magic gathers, an arcane blast',
  Enchanted: 'A glowing forest, vines in flower, a spell and a rain of petals',
  Fabled: 'A storybook castle, a fairy, "Once upon a roll..."',
  Storied: 'A great book opens and the legend writes itself',
  Heroic: 'Comic-book landing: KA-POW! WHAM! BOOM!',
  Epic: 'Movie title, widescreen bars, lens flares, closing credits',
  Majestic: 'A coronation: red carpet, trumpets, a crown, a royal salute',
  Exceptional: 'An exception, screen glitches, error toasts, handled',
  Dazzling: 'A disco ball drops in and spots of light sweep the page',
  Remarkable: 'Bystanders remark and cameras flash',
  Prized: 'A gold rosette and a pop of confetti',
  Rare: 'A gem rises and splits light into a rainbow',
  Scarce: 'Eyes open in the dark... then a face lunges at you',
  Curious: 'A magnifying glass takes a closer look',
  Unusual: 'A bouncing ?!, and two digits swap places',
  Noted: 'A sticky note slaps on and a star is doodled',
  Bland: 'A receipt prints out and gets stamped MEH.',
  Wilted: 'A little flower droops and drops its petals',
  Flat: 'A balloon zooms off, pfffft, and lands limp on the card',
  Dud: 'A firework that fizzles, and its stick bonks the card',
  Bleak: 'Frost, snow, a shiver',
  Dismal: 'A rain cloud, pouring rain, distant thunder',
  Grim: "The reaper looms, its scythe swings, and an hourglass runs out",
  Doomed: 'Red heartbeat, cracks, a funeral bell',
  Haunted: 'Ghosts peek out, then one flies past',
  Cursed: 'A hex, possession, candles that blow out',
  Abyssal: 'Sinks into the deep... a giant eye opens',
  Forsaken: 'A lonely road, crows, a door slams, the lamp dies',
  Shattered: 'The screen cracks and falls in shards',
  Wretched: 'A murky swamp, bubbles, flies, mud drips down the card',
  Plagued: 'A sickly haze, a locust swarm, boils on the card',
  Damned: 'The ground splits, hellfire, two chains slam across the card',
  Blighted: 'Black rot creeps in, spores drift, the digits wither',
  Oblivion: 'A vortex swallows the page, then the card, then the void',
};

async function preview(tier) {
  if (reveal) return;   // let the current reveal finish first
  wakeAudio();
  const roll = await (await fetch('/api/roll')).json();
  roll.tier = tier;
  roll.bad = BAD_TIERS.includes(tier);
  roll.bottomOneIn = roll.bottomOneIn || 1000;
  show('roll');
  clearEffects();
  $('card-note').textContent = '';
  $('record-badge').textContent = '';
  const perDigit = $('full-spin')?.checked ? undefined : 120;   // the checkbox only exists with ?effects
  startReveal(roll, [], () => {
    $('card-note').textContent = 'Effects preview · not a real roll, nothing was saved';
  }, perDigit);
}
