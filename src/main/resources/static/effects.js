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
  const s = screenSvg(layer, cls), glass = cls.split(' ').includes('glasscrack');
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI + rand(-0.2, 0.2), len = rand(reach * 0.5, reach);
    const style = '--delay:' + ms(startMs + rand(0, spread)), d = jagged(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 14, 30).d;
    // Glass cracks glow with a wide faint halo stroke under each line (cheaper than a filter).
    if (glass) s.appendChild(svg('path', { class: 'halo', pathLength: 1, style, d }));
    s.appendChild(svg('path', { pathLength: 1, style, d }));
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

/**
 * A painted picture (SVG text from art.js) as an effect element, its middle at x, y and w px
 * wide. cls names its look and motion in effects.css; vars are extra CSS custom properties.
 * The centring uses the translate property, so the class's animations can use transform freely.
 */
function picture(layer, cls, art, x, y, w, vars = {}) {
  const el = fx(layer, 'pic ' + cls, { '--w': px(w), ...vars });
  el.innerHTML = art;
  return at(el, x, y);
}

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
    // The card is left a bit dizzy: a painted swirl spins over its corner, and inked
    // "wobble" lines twitch at both sides as it tilts.
    const card = resultCard();
    at(picture(card, 'dizzy', ART.storySwirl(), 0, 0, 46), '12%', '8%');
    for (const [side, k] of [['l', -1], ['r', 1]]) {
      const lines = at(fx(card, 'wobble ' + side), side === 'l' ? '-4%' : '104%', '50%');
      lines.innerHTML = '<svg viewBox="0 0 20 40">' + [8, 20, 32].map(y => '<path d="M' + (10 - k * 4) + ' ' + y + ' q' + (k * 6) + ' -4 ' + (k * 10) + ' 0" />').join('') + '</svg>';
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
    // A pool of light under the glass slides along with it, so each digit lights up as it is looked at.
    const spot = fx(resultCard(), 'lensspot', { '--from': px(b.x - 30 + 40), '--to': px(b.x + b.w - 50 + 40) });
    spot.style.top = px(b.y + b.h / 2);
    // Then the card wonders about it: a thought bubble puffs up over its corner, "hmm...",
    // with the dots appearing one by one.
    const bubble = at(picture(resultCard(), 'ponder', ART.storyThought(), 0, 0, 96), '86%', '-4%');
    const hmm = bubble.appendChild(document.createElement('b'));
    hmm.textContent = 'hmm';
    [0, 1, 2].forEach(k => later(1500 + k * 180, () => { hmm.textContent += '.'; }));
    // Tiptoed inky footprints follow the glass along the bottom of the card, and fade.
    for (let k = 0; k < 6; k++) {
      const step = at(fx(resultCard(), 'tiptoe' + (k % 2 ? ' r' : ''), { '--delay': ms(150 + k * 320) }), px(b.x - 10 + k * (b.w / 5.5)), px(b.y + b.h + 18 + (k % 2) * 8));
      step.innerHTML = '<svg viewBox="0 0 12 20"><ellipse cx="6" cy="12" rx="4" ry="6"/><circle cx="3" cy="3.5" r="1.6"/><circle cx="6.5" cy="2.5" r="1.6"/><circle cx="9.5" cy="4" r="1.4"/></svg>';
    }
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
    // The bulb that went out: it hangs over the card on its flex, swinging, flickers and dies as
    // the lights cut, and when the face has gone it buzzes back on, still swinging from the scare.
    const bw = Math.max(24, Math.min(60, (c.top - 16) / 3)), bulb = picture(front(), 'bulb', ART.storyBulb(), c.x, 0, bw);
    later(2350, () => { bulb.classList.add('relit'); glow(back(), c.x, bw * 2.3, { c: 'rgba(255,240,190,.8)', s: 260, life: 900, peak: 0.6 }); });
    // Something scratches at the dark while the eyes stare: claw marks rake the corners of the page.
    for (const [x, y, k] of [[0.08, 0.2, 1], [0.9, 0.75, -1]]) {
      const marks = screenSvg(back(), 'claws');
      marks.style.setProperty('--delay', ms(700 + (k > 0 ? 0 : 350)));
      for (let i = 0; i < 4; i++) {
        const x0 = innerWidth * x + i * 16 * k, y0 = innerHeight * y;
        marks.appendChild(svg('path', { pathLength: 1, d: 'M' + x0 + ' ' + y0 + ' q' + (k * 18) + ' 40 ' + (k * 8) + ' ' + (90 + i * 6) }));
      }
    }
  },

  // Rare (6.4 s): a gem. A jeweller's case opens on top of the card, the gem rises out of it
  // and splits light into a rainbow fan, a ring of glints turns round it, the card catches the
  // light, stars twinkle, and a faint painted rainbow arches behind the card.
  Rare() {
    move('gleam 1.6s ease-out');
    fx(resultCard(), 'fx-clip glint');
    const c = cardCenter();
    // The case: its lid swings open before the gem comes up out of it.
    at(picture(resultCard(), 'jewelbox', ART.storyJewelBox(), 0, 0, 92), '50%', '0%');
    at(fx(resultCard(), 'gem story'), '50%', '0%').innerHTML = ART.storyGem();
    // Glints turn in a ring round the gem once it has risen, each one flaring in turn.
    later(700, () => {
      const halo = at(fx(resultCard(), 'gemhalo'), '50%', px(-44));
      for (let k = 0; k < 8; k++) {
        const g = halo.appendChild(document.createElement('i'));
        g.style.setProperty('--a', (k * 45) + 'deg');
        g.style.setProperty('--k', k);
        g.innerHTML = SHAPES.sstar;
      }
    });
    // A painted rainbow fades up behind the card as the light splits.
    const bow = picture(back(), 'rarebow', ART.storyRainbow(), c.x, c.top + c.height * 0.2, Math.min(innerWidth * 0.8, c.width * 1.5));
    appear(bow, 600, 900, 1400, 800, 0.32);
    ['#ff5c5c', '#ffb347', '#ffe85a', '#5cff9d', '#5cc8ff', '#8c7bff', '#ff6bd6'].forEach((col, i) =>
      at(fx(back(), 'prism', { '--c': col, '--a': (-54 + i * 18) + 'deg', '--delay': ms(450 + i * 50) }), c.x, c.top - 20));
    spray(resultCard(), 9, i => ({ x: rand(5, 95) + '%', y: rand(10, 90) + '%', c: '#9ab8ff', s: 22, delay: 300 + i * 220,
                                   life: 1100, spin: 180, g: 0, shape: 'sstar', cls: 'pop inked' }));
    // The case was full: a ruby, an emerald, a topaz and an amethyst spill out of it, tumble
    // down the card in little arcs, land along its bottom edge and wink in turn.
    const stones = [['#e8485a', '#ffd0d6', '#8a1a2a'], ['#3ac47a', '#c8ffd8', '#1a6a3a'], ['#f0b020', '#fff0b0', '#8a5a0a'], ['#a05ae0', '#e8d0ff', '#4a1a7a']];
    stones.forEach((cols, k) => {
      const side = k % 2 ? 1 : -1, land = 50 + side * (14 + Math.floor(k / 2) * 22);
      const gem = picture(resultCard(), 'spillgem', ART.storyCutGem(...cols), 0, 0, 30,
                          { '--dx': px((land - 50) / 100 * c.width), '--dy': px(c.height * 0.9), '--spin': (side * rand(300, 540)).toFixed(0) + 'deg', '--delay': ms(900 + k * 160) });
      at(gem, '50%', '4%');
      later(900 + k * 160 + 800, () => bit(resultCard(), land + '%', '96%', { c: '#fff', s: 12, life: 600, spin: 90, g: 0, shape: 'sstar', cls: 'pop inked' }));
    });
    // The facets throw spots of coloured light that drift slowly over the page behind the card.
    for (let k = 0; k < 10; k++) {
      at(fx(back(), 'facetspot', { '--c': pick(['#ff8a9a', '#8affc0', '#ffe28a', '#c8a0ff', '#9ab8ff']), '--dx': px(rand(-160, 160)), '--dy': px(rand(-90, 90)),
                                   '--delay': ms(700 + k * 90) }), c.x + rand(-c.width, c.width), c.y + rand(-c.height, c.height));
    }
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
    // Party blowers unroll from both sides of the card with a toot, twice, and curly paper
    // streamers drop from the top of the page and sway as they fall.
    for (const [when, k] of [[600, 0], [1500, 1]]) {
      later(when, () => {
        for (const side of [-1, 1]) {
          const horn = picture(front(), 'blower', ART.storyPartyHorn(pick(['#ff5c8a', '#5c8dff', '#5cff9d'])), c.x + side * (c.width / 2 + 40), c.y - 40 + k * 70, 130);
          horn.style.setProperty('--flip', side);
        }
      });
    }
    // A gold medal on its ribbon swings down beside the rosette, catches the light and twinkles.
    const medal = picture(card, 'medal', ART.storyMedal(), 0, 0, 44, { '--delay': ms(700) });
    at(medal, '14%', '-2%');
    later(1350, () => spray(card, 6, i => ({ x: rand(6, 22) + '%', y: rand(8, 30) + '%', c: '#fff3b0', s: 14, delay: i * 90, life: 600, spin: 90, g: 0, shape: 'sstar', cls: 'pop inked' })));
    const streamer = [ART.storyStreamer('#5c8dff'), ART.storyStreamer('#ff5c8a'), ART.storyStreamer('#ffd23f')];
    for (let i = 0; i < 12; i++) {
      picture(front(), 'streamer', streamer[i % 3], rand(0, innerWidth), -80, rand(22, 34),
              { '--delay': ms(900 + i * 120), '--fall': px(innerHeight + 200), '--sway': rand(-30, 30) + 'deg' });
    }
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
    // It makes the papers: a front page spins in from the dark, stops beside the card with the
    // headline, and a second edition ("EXTRA! EXTRA!") spins in on the other side.
    const side = c.left > 230 ? [c.left / 2, innerWidth - c.left / 2] : [c.x - c.width * 0.3, c.x + c.width * 0.3];
    [['REMARKABLE ROLL!', 1700, 0], ['EXTRA! EXTRA!', 2500, 1]].forEach(([headline, when, k]) => {
      const paper = picture(front(), 'newspaper', ART.storyNewspaper(headline), side[k], c.y + (k ? 40 : -30),
                            Math.min(230, Math.max(150, c.left * 0.8)), { '--tilt': (k ? 8 : -7) + 'deg', '--delay': ms(when) });
      later(when + 500, () => ring(front(), side[k], c.y + (k ? 40 : -30), { c: '#fff', to: 3, life: 500, w: 2 }));
      paper.style.zIndex = 2;
    });
    caption('Hold the front page!', 'story', 1900, 1700);
    // The news crew is here: a painted TV camera on its tripod rolls in at the side, its red
    // light comes on, and a "breaking news" strip slides across the bottom of the page.
    const camX = c.right + Math.min(140, (innerWidth - c.right) * 0.55), camW = Math.min(150, Math.max(90, (innerWidth - c.right) * 0.5));
    const cam = picture(back(), 'newscam', ART.storyNewsCamera(), Math.min(innerWidth - camW / 2, camX), innerHeight - camW * 0.75, camW, { '--life': ms(6800) });
    cam.style.transform = 'scaleX(-1)';   // its lens faces the card...
    cam.querySelector('text').setAttribute('transform', 'translate(122 0) scale(-1 1)');   // ...but its lettering still reads the right way
    // Reporters push in from both sides with microphones held out to the card, jostling for a word.
    [[-1, 1000], [1, 1350], [-1, 2300]].forEach(([k, when], i) => {
      const mw = Math.min(200, Math.max(120, c.width * 0.5)), mic = picture(front(), 'mic', ART.storyMic(), k < 0 ? c.left - mw * 0.2 : c.right + mw * 0.2,
        c.y + (i - 1) * c.height * 0.3, mw, { '--delay': ms(when), '--k': k });
      mic.style.zIndex = 2;
    });
    later(1200, () => {
      const strip = fx(front(), 'breaking story');
      strip.appendChild(document.createElement('b')).textContent = 'BREAKING';
      strip.appendChild(document.createElement('span')).textContent = 'A remarkable roll has just landed · Witnesses say "wow" · More at eleven · ';
    });
  },

  // Dazzling (9 s): the lights go down and a disco ball drops in above the card. Spots of
  // coloured light sweep the whole page, a lit dance floor flashes along the bottom with dancers
  // bouncing on it, two spotlights swing their beams across, sparkles pop on the card, and at
  // the peak glitter rains down as the card twirls and shines.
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
    // A lit dance floor rises along the bottom of the page, its tiles flashing to the beat.
    const fh = Math.min(170, innerHeight * 0.2), floor = fx(back(), 'dancefloor', { '--h': px(fh), '--life': ms(T - 500) });
    floor.innerHTML = ART.storyDanceFloor(innerWidth, fh);
    // Two spotlights in the bottom corners swing their beams across the page, crossing on the card.
    for (const side of ['l', 'r']) fx(back(), 'spotbeam ' + side, { '--life': ms(T - 900), '--h': px(innerHeight * 1.2) });
    // Silhouettes of dancers along the floor, bouncing to the beat.
    const dancers = screenSvg(back(), 'dancers');
    dancers.style.setProperty('--life', ms(T - 900));
    for (let x = rand(20, 60); x < innerWidth; x += rand(70, 120)) {
      if (x > c.left - 20 && x < c.right + 20) continue;
      const y = innerHeight - fh * 0.55, s = rand(0.8, 1.15), up = Math.random() < 0.5 ? -1 : 1;
      const g = svg('g', { class: 'dancer', style: '--p:' + rand(0, 0.5).toFixed(2) + 's', transform: 'translate(' + x.toFixed(0) + ' ' + y.toFixed(0) + ') scale(' + s.toFixed(2) + ')' });
      g.append(svg('circle', { cx: 0, cy: -62, r: 9 }),
               svg('path', { d: 'M-10 -50 Q0 -54 10 -50 L8 -18 L-8 -18 Z' }),
               svg('path', { class: 'limb', d: 'M-8 -46 L' + (up < 0 ? '-24 -72' : '-22 -30') + ' M8 -46 L' + (up < 0 ? '22 -30' : '24 -72') + ' M-6 -18 L-12 6 M6 -18 L14 6' }));
      dancers.append(g);
    }
    // At the peak, glitter rains down from the ball over everything, and the card spins once.
    later(2600, () => {
      sprayIn(front(), 60, 900, () => ({ x: rand(0, innerWidth), y: -20, dx: rand(-60, 60), dy: innerHeight * rand(0.7, 1.05), c: pick(['#ffd6f4', '#cfefff', '#fff3c8', '#e6dcff']),
                                         s: rand(9, 15), spin: rand(-540, 540), life: rand(1800, 2600), delay: rand(0, 900), g: 0, fall: true, s0: 1, shape: 'sstar', cls: 'inked' }));
      move('discospin 1.2s ease-in-out, gleam 1.2s ease-out 1.1s');   // replaces the last gleam, so it plays after the spin
    });
    // Bunting strung across the top of the page, its pennants fluttering, and a neon sign that
    // buzzes on in stutters beside the card and then glows steady.
    // A record player on the far side of the card spins the disc, its arm down, music notes rising from it.
    const rw = Math.min(170, Math.max(100, (innerWidth - c.right) * 0.6)), rx = c.left > 260 ? innerWidth - c.left / 2 : c.right - rw * 0.3, ry = innerHeight - fh - rw * 0.25;
    picture(back(), 'turntable', ART.storyTurntable(), rx, ry, rw, { '--life': ms(T - 900) });
    spray(back(), 14, i => ({ x: rx + rand(-rw * 0.2, rw * 0.2), y: ry - rw * 0.25, dx: rand(-60, 60), dy: -rand(120, 220), c: pick(['#ff6bd6', '#5cc8ff', '#ffd23f']),
                              s: rand(18, 26), life: 1600, delay: 500 + i * 230, spin: rand(-40, 40), g: 0, shape: pick(['snote', 'snotes']), cls: 'inked' }));
    const bunt = fx(back(), 'bunting', { '--life': ms(T - 700) });
    bunt.innerHTML = ART.storyBunting(innerWidth);
    const room = c.left > 260, nw = room ? Math.min(260, c.left - 30) : Math.min(260, c.width * 0.7);
    const neon = picture(room ? back() : front(), 'neonsign', ART.storyNeon(), room ? c.left / 2 : c.x, room ? c.y - c.height * 0.25 : Math.max(40, c.top - 50), nw, { '--life': ms(T - 1500) });
    neon.style.setProperty('--tilt', room ? '-6deg' : '0deg');
    // The sign buzzes and flickers once, as neon does, then holds steady.
    later(900, () => { neon.classList.add('buzz'); later(500, () => neon.classList.remove('buzz')); });
    // A spotlight beam from the corner swings onto the card and stays on it.
    at(fx(back(), 'searchlight dazzle', { '--b': px(-40), '--h': px(innerHeight * 0.95) }), innerWidth * 0.92, null).style.setProperty('--life', ms(FX_MS.Dazzling - 1200));
  },

  // Exceptional (10 s): the program can't cope. An exception is thrown, the whole screen tears
  // and glitches, error toasts pile up, bugs scuttle across while a code window types out the
  // fix, the page crashes to a blue screen for a moment, and finally it's handled: the last
  // bug is caught in a jar, and a status bar slides up: BUILD PASSED, with green confetti.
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
    // The crash left a crack across the card: it is patched with two crossed sticking plasters.
    later(2900, () => {
      const cracked = screenSvg(front(), 'cardcrack'), c = cardCenter();
      cracked.appendChild(svg('path', { pathLength: 1, d: jagged(c.left + c.width * 0.62, c.top + 6, c.left + c.width * 0.82, c.top + c.height * 0.45, 7, 10).d }));
      [[-28, 0], [32, 160]].forEach(([tilt, delay]) => picture(front(), 'plaster', ART.storyPlaster(), c.left + c.width * 0.72, c.top + c.height * 0.22, Math.min(110, c.width * 0.3),
                                                              { '--tilt': tilt + 'deg', '--delay': ms(450 + delay) }));
    });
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
    // Somebody starts debugging: a code window opens at the side of the page and the fix types
    // itself out, line by line, while the screen is still tearing.
    const code = ['try {', '  roll();', '} catch (ExceptionalRollException e) {', '  luck.handle(e);', '  celebrate();', '}'];
    const c0 = cardCenter(), editor = fx(front(), 'editor story');
    at(editor, c0.left > 300 ? Math.max(16, c0.left / 2 - 140) : 16, Math.max(16, c0.top - 30));
    editor.appendChild(document.createElement('header')).textContent = '● ● ●   Roll.java';
    const pre = editor.appendChild(document.createElement('pre'));
    let typedAt = 600;
    for (const line of code) {
      [...line, '\n'].forEach((ch, k) => later(typedAt + k * 22, () => { pre.textContent += ch; }));
      typedAt += line.length * 22 + 120;
    }
    // The debugger's rubber duck waddles up under the code window and is talked to: it bobs and
    // squeaks at each line, with a little speech bubble of "?" and then "!".
    const duck = picture(front(), 'rubberduck', ART.storyDuck(), Math.max(50, Math.min(innerWidth - 50, (parseFloat(editor.style.left) || 16) + 240)),
                         Math.min(innerHeight - 40, Math.max(16, c0.top - 30) + 200), 64, { '--delay': ms(700) });
    duck.style.zIndex = 3;
    [[1300, '?'], [2000, '?'], [2700, '!']].forEach(([when, ch]) => later(when, () => {
      duck.classList.remove('squeak'); void duck.offsetWidth; duck.classList.add('squeak');
      bit(front(), parseFloat(duck.style.left) + 20, parseFloat(duck.style.top) - 34, { c: ch === '!' ? '#2f7a52' : '#c8301e', s: 22, dy: -26, life: 700, g: 0, cls: 'inkq' }, ch);
    }));
    // Then the last bug is caught: a jar drops onto the card, the beetle scuttles in, the cork
    // slams down and the jar gives a satisfied little hop.
    later(3400, () => {
      const c = cardCenter(), jx = c.right - 70, jy = c.bottom - 60;
      const jar = picture(front(), 'bugjar', ART.storyJar(), jx, jy, 58);
      const bug = fx(front(), 'beetle');
      bug.innerHTML = beetle;
      run(300, 900, t => {
        const e = 1 - (1 - t) ** 2;
        at(bug, c.left - 40 + (jx - c.left + 40) * e, jy + 14 + Math.sin(t * 20) * 6);
        bug.style.transform = 'translate(-50%, -50%) rotate(90deg) scale(' + (1 - t * 0.45).toFixed(2) + ')';
      });
      later(1250, () => { jar.classList.add('caught'); ring(front(), jx, jy - 30, { c: '#9dff7a', to: 3, life: 500, w: 2 });
        bit(front(), jx, jy - 46, { c: '#2f7a52', s: 14, dy: -30, life: 900, g: 0, cls: 'inkq' }, '✓'); });
      later(1350, () => { bug.style.transition = 'opacity ' + ms(250); bug.style.opacity = 0; });   // fades with the jar
      // A status bar slides up the bottom of the page: the build passes, and green confetti pops.
      later(1500, () => {
        fx(front(), 'buildbar story', { '--life': ms(1800) }, 'BUILD PASSED  ·  0 errors  ·  0 warnings');
        spray(front(), 30, () => ({ x: rand(innerWidth * 0.3, innerWidth * 0.7), y: innerHeight - 30, dx: rand(-120, 120), dy: -rand(80, 220), c: pick(['#3ac46a', '#9dff7a', '#ffffff']), s: rand(6, 10), life: 1100, fall: true, spin: rand(-400, 400), g: 0, cls: 'confetti' }));
      });
    });
  },

  // Majestic (11.2 s): a royal coronation. Velvet curtains open on the card and a red carpet rolls
  // up to it. Two heralds' trumpets with fleur-de-lis banners rise and sound the call, a crown is
  // lowered onto the card, a gold portrait frame snaps round it, and a royal salute of purple
  // and gold fireworks goes up as gold glitter falls and rose petals are tossed onto the carpet.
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
    // A herald unrolls the royal proclamation beside the card, and the seal is pressed on it.
    const sw = Math.min(190, Math.max(120, c.left - 40)), roomy = c.left > 170;
    const decree = picture(roomy ? back() : front(), 'decree', ART.storyScroll(), roomy ? c.left / 2 : c.x, roomy ? c.y : c.bottom - 40, sw,
                           { '--delay': ms(3100), '--life': ms(T - 3100 - 500) });
    later(3900, () => { ring(decree.parentNode, parseFloat(decree.style.left) + sw * 0.24, parseFloat(decree.style.top) + sw * 0.4, { c: '#ffd23f', to: 2.5, life: 500, w: 2 });
      spray(decree.parentNode, 8, () => ({ x: parseFloat(decree.style.left) + sw * 0.24, y: parseFloat(decree.style.top) + sw * 0.4, dx: rand(-40, 40), dy: rand(-40, 20), c: '#ffd86b', s: rand(2, 4), life: 600, g: 8 })); });
    // Rose petals are tossed onto the red carpet from either side as the decree is sealed.
    for (const side of [-1, 1]) later(4200, () => {
      spray(back(), 14, () => ({ x: side < 0 ? 0 : innerWidth, y: innerHeight * 0.7, dx: -side * rand(120, 360), dy: -rand(40, 160), c: pick(['#c0303a', '#ff8aa8', '#fff2d6']), s: rand(10, 16), life: rand(1300, 1800), fall: true, spin: rand(-300, 300), g: 0, shape: 'spetal', cls: 'inked' }));
      later(700, () => spray(back(), 8, () => ({ x: side < 0 ? 0 : innerWidth, y: innerHeight * 0.75, dx: -side * rand(80, 260), dy: -rand(20, 100), c: '#c0303a', s: rand(10, 14), life: 1500, fall: true, spin: rand(-300, 300), g: 0, shape: 'spetal', cls: 'inked' })));   // a second handful
    });
  },

  // Epic (12.6 s): an epic film, in two beats. A clapperboard snaps for the take. Beat 1: widescreen bars, lens flares, a huge
  // movie-title "EPIC" with a subtitle, light drifting in the air, sparks, and the camera pushes
  // in. Beat 2: the closing credits roll up between the bars (starring the roll), and a last
  // great lens flare sweeps across before the bars open.
  Epic(roll) {
    const c = cardCenter(), T = FX_MS.Epic, W = innerWidth, H = innerHeight;
    // An epic vista: a painted dawn sky, and a sun rising behind three ranges of inked mountains.
    paintSky(['70,40,110', '200,110,90', '40,24,70', '240,170,100'], 0, 600, T - 1600, 900, 0.95, 32);
    storyPage(T);
    // The take begins: a clapperboard swings in front of the card and snaps shut, then is pulled away.
    const clapper = picture(front(), 'clapper', ART.storyClapper(Math.floor(rand(2, 40))), c.x, c.y, Math.min(220, c.width * 0.6));
    clapper.style.zIndex = 3;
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
    // An old projector at the back of the page rolls film: its reels turn and a dusty beam of
    // light reaches from its lens to the card, with motes turning in it.
    const pw = Math.min(170, Math.max(100, c.left * 0.6)), px0 = Math.max(pw / 2 + 6, c.left / 2), py0 = Math.min(H - pw * 0.4, H * 0.82);
    picture(back(), 'projector', ART.storyProjector(), px0, py0, pw, { '--life': ms(T - 900) });
    const lx = px0 + pw * 0.47, ly = py0 + pw * 0.02, beamLen = Math.hypot(c.x - lx, c.y - ly);
    at(fx(back(), 'projbeam', { '--len': px(beamLen), '--a': Math.atan2(c.y - ly, c.x - lx) + 'rad', '--life': ms(T - 1400) }), lx, ly);
    spray(back(), 26, () => { const t = rand(0.1, 0.95); return { x: lx + (c.x - lx) * t, y: ly + (c.y - ly) * t + rand(-30, 30) * t, dx: rand(-20, 20), dy: rand(-20, 20),
      c: '#fff3c8', s: rand(2, 3.5), life: rand(1800, 2600), delay: rand(600, T - 3000), g: 6 }; });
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
    // A last shower of glittering stars spills down over the card from the flare.
    later(5500, () => {
      spray(front(), 24, () => ({ x: c.x + rand(-c.width * 0.4, c.width * 0.4), y: c.top - 20, dx: rand(-60, 60), dy: rand(80, 220), c: pick(['#efe4ff', '#ffe9a8', '#bfe0ff']), s: rand(10, 16), life: rand(900, 1400), fall: true, spin: rand(-300, 300), g: 0, shape: 'sstar', cls: 'inked' }));
      ring(back(), c.x, c.y, { c: '#efe4ff', to: 16, life: 1200, w: 4 });
      ring(back(), c.x, c.y, { c: '#bfe0ff', to: 12, life: 1200, w: 3, delay: 150 });
    });
    // The card settles with a last soft pulse of light round its edge.
    later(5600, () => {
      glow(back(), c.x, c.y, { c: 'rgba(191,224,255,.6)', s: Math.max(c.width, c.height) * 1.6, life: 600, peak: 0.6 });
      move('gleam 1s ease-out');
    });
  },

  // Heroic (14.2 s): a comic-book hero, in three panels. Panel 1: the page turns into a comic
  // panel over a night city, the card lands with a shake, a cape unfurls, the hero's emblem stamps
  // onto it and it speaks ("Fear not!"). Panel 2: the villain, Doctor Odds, rises over the
  // rooftops shaking his fist; a giant gloved fist punches in from the edge of the page, WHAM!,
  // and he spins away into the sky. Panel 3: BOOM!, searchlights sweep the city, three little
  // comic panels of the story so far slap down along the top, and "TO BE CONTINUED...!".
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

    // Panel 1: the city at night along the bottom of the page, its windows flickering.
    const W = innerWidth, H = innerHeight, sh = Math.min(260, H * 0.32);
    const city = fx(back(), 'skyline', { '--h': px(sh), '--life': ms(T - 500) });
    city.innerHTML = ART.storySkyline(W, sh);
    // The hero's emblem stamps onto the top of the card, and the card speaks.
    const hero = pick(['#c4203a', '#2a5ac4', '#2a9a5a']);
    later(600, () => {
      at(picture(resultCard(), 'emblem', ART.storyEmblem(hero), 0, 0, Math.min(76, c.width * 0.2), { '--life': ms(T - 1300) }), '50%', '-6%');
      ring(front(), c.x, c.top, { c: '#ffd23f', to: 5, life: 600, w: 3 });
      spray(front(), 16, () => { const a = rand(0, 2 * Math.PI), d = rand(40, 90); return { x: c.x, y: c.top, dx: Math.cos(a) * d, dy: Math.sin(a) * d, c: '#fff3b0', s: rand(12, 18), life: 700, spin: 90, g: 0, shape: 'sstar', cls: 'inked' }; });
    });
    const say = (text, x, y, w, when, life, flip = false) => later(when, () => {
      const b = picture(front(), 'speech', ART.storySpeech(flip), x, y, w, { '--life': ms(life) });
      b.appendChild(document.createElement('b')).textContent = text;
      b.style.zIndex = 3;
      return b;
    });
    const bw = Math.min(230, Math.max(150, c.left - 20));
    say(pick(['FEAR NOT! THE ROLL IS HERE!', 'STAND BACK, CITIZENS!', 'THIS IS A JOB FOR ME!']), c.left > 200 ? c.left - bw * 0.42 : c.x - c.width * 0.2, c.top - 10, bw, 1000, 1700, true);
    // Panel 2: Doctor Odds rises over the rooftops on the far side, shaking his fist.
    const vw = Math.min(150, Math.max(96, (W - c.right) * 0.42)), vx = W - c.right > 200 ? Math.min(W - vw * 0.7, c.right + (W - c.right) * 0.5) : c.right - vw * 0.35;
    const vy = H - sh * 0.55 - vw * 0.5;
    const villain = picture(back(), 'villain', ART.storyVillain(), vx, vy, vw);
    say(pick(['CURSES! THOSE ODDS!', 'NOT THAT ROLL! NOOO!', 'I\'LL GET YOU, LUCK!']), vx - vw * 0.2, vy - vw * 0.95, Math.min(200, vw * 1.6), 1700, 1100);
    // The fist: in from the near edge of the page, square on the villain's jaw.
    const fw = Math.min(260, Math.max(140, vx - c.right + 40));
    later(2600, () => {
      const fist = picture(front(), 'fistpunch', ART.storyFist(pick(['#d8303a', '#e0a92e']), hero), vx - vw * 0.38 - fw * 0.42, vy - vw * 0.1, fw, { '--from': px(-(vx + fw)) });
      fist.style.zIndex = 2;
    });
    later(2900, () => {
      villain.classList.add('ko');
      at(fx(back(), 'starburst story', { '--c': '#ffd23f' }), vx - vw * 0.3, vy - vw * 0.1).innerHTML = ART.storyBurst('#ffd23f');
      at(fx(front(), 'kapow story small', { '--c': '#ffd23f', '--tilt': '8deg' }, 'POW!'), vx - vw * 0.1, vy - vw * 0.6);
      quake(8, 400);
      spray(front(), 10, () => ({ x: vx, y: vy - vw * 0.2, dx: rand(-90, 90), dy: rand(-110, 20), c: '#ffe27a', s: rand(16, 24), life: 900, spin: rand(-360, 360), g: 0, shape: 'sstar', cls: 'inked' }));
      // A twinkle where he vanishes into the sky.
      later(1000, () => bit(back(), Math.min(W - 30, vx + W * 0.3), Math.max(30, vy - H * 0.65), { c: '#fff', s: 30, life: 700, spin: 180, g: 0, shape: 'sstar', cls: 'pop inked' }));
    });
    // Panel 3: searchlights from the rooftops sweep across the sky, crossing behind the card.
    later(3600, () => {
      for (const [k, x] of [[-1, W * 0.18], [1, W * 0.82]]) {
        at(fx(back(), 'searchlight', { '--k': k, '--h': px(H * 1.1), '--life': ms(T - 3600 - 400), '--b': px(sh * 0.55) }), x, null);
      }
    });
    // The story so far, as three little comic panels slapped down along the top of the page.
    const scenes = [[ART.storyFist('#d8303a', hero), 'WHAM!'], [ART.storyEmblem(hero), 'A HERO!'], [ART.storyVillain(), 'CURSES!']];
    const pw = Math.min(170, (W - 60) / 3);
    scenes.forEach(([art, label], k) => later(4300 + k * 260, () => {
      const panel = picture(front(), 'minipanel', '<div class="inner">' + art + '</div>', W / 2 + (k - 1) * (pw + 14), Math.max(pw * 0.42, c.top * 0.42), pw,
                            { '--tilt': rand(-5, 5).toFixed(1) + 'deg', '--life': ms(T - 4300 - k * 260 - 300) });
      panel.appendChild(document.createElement('b')).textContent = label;
      panel.style.zIndex = 2;
      quake(3, 200);
    }));
    later(5500, () => {
      for (let k = 0; k < 3; k++) firework(W * (0.2 + k * 0.3), H * rand(0.18, 0.32), pick(['#ffd23f', '#ff5c5c', '#5cc8ff']), 50, 170, k * 220);
      move('gleam 1.2s ease-out');
    });
  },

  // Storied (15.8 s): the stuff of legend, told in a pop-up book. A great book opens behind the
  // card between two candles, pages flutter, and paper scenery pops up from it: a castle, then
  // trees. An illuminated capital is painted on the card, the legend writes itself above it, and
  // a paper knight gallops across the foot of the page with his lance. A quill signs underneath
  // and a wax seal is pressed beside the name; then the loose pages fold themselves into paper
  // birds and fly away.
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

    const W = innerWidth, H = innerHeight, side = Math.max(60, (bw - c.width) / 2), bookBottom = c.y + bh * 0.42;
    // Candles stand either side of the book and light it.
    const candle = ART.storyCandle();
    [-1, 1].forEach(k => [0, 1].forEach(j => {
      const x = c.x + k * (bw / 2 + 18 + j * 30), y = bookBottom - j * 16;
      if (x < 10 || x > W - 10) return;
      at(fx(back(), 'floatcandle still', { '--delay': ms(300 + j * 200), '--life': ms(T - 1200), '--bob': '2s' }), x, y).innerHTML = candle;
      if (!j) glow(back(), x, y - 30, { c: 'rgba(255, 214, 140, .7)', s: 200, life: T - 1000, delay: 300, peak: 0.6 });
    }));
    // The pop-ups: a castle stands up from the left page, trees from the right.
    const popW = Math.min(190, side * 0.95);
    later(700, () => picture(back(), 'popup', ART.storyPopCastle(), c.left - side * 0.5, bookBottom - popW * 0.4, popW, { '--life': ms(T - 700 - 600) }));
    [[0.3, '#5a9a4a', 1000], [0.72, '#4a8a5a', 1200], [0.52, '#7ab05a', 1400]].forEach(([f, col, when]) =>
      later(when, () => picture(back(), 'popup', ART.storyPopTree(col), c.right + side * f, bookBottom - popW * 0.36, popW * 0.42, { '--life': ms(T - when - 600) })));
    // A paper dragon rears up from the right page, breathing paper fire, until the knight's lance
    // knocks it flat as he passes.
    const dw = Math.min(200, side * 1.05), dragonX = c.right + side * 0.55;
    later(2500, () => {
      const dragon = picture(back(), 'popup dragon', ART.storyPopDragon(), dragonX, bookBottom - dw * 0.45, dw, { '--life': ms(T - 2500 - 600) });
      const passes = 1900 + 2700 * (dragonX - dw * 0.3 + kw) / (W + kw * 2);   // when the knight reaches it
      later(Math.max(400, passes - 2500), () => {
        dragon.classList.add('fold');
        // The knight cheers as he rides on.
        const cheer = picture(front(), 'speech', ART.storySpeech(), Math.min(W - 70, dragonX + dw * 0.2), Math.max(40, ky - kw * 0.75), 130, { '--life': ms(1100) });
        cheer.appendChild(document.createElement('b')).textContent = pick(['HUZZAH!', 'TALLY HO!', 'FOR THE ROLL!']);
        cheer.style.zIndex = 3;
        ring(back(), dragonX, bookBottom - dw * 0.3, { c: '#fff3c8', to: 4, life: 600, w: 3 });
        spray(back(), 10, () => ({ x: dragonX, y: bookBottom - dw * 0.4, dx: rand(-80, 80), dy: rand(-90, 10), c: '#fff3b0', s: rand(14, 20), life: 800, spin: 180, g: 0, shape: 'sstar', cls: 'inked' }));
      });
    });
    // The old owl who tells the tale sits on the corner of the book, blinking.
    const ow = Math.min(76, side * 0.5);
    later(500, () => picture(back(), 'owl', ART.storyOwl(), Math.max(ow / 2, c.x - bw / 2 + ow * 0.4), c.y - bh * 0.4 - ow * 0.45, ow, { '--life': ms(T - 1100) }));
    // A ribbon bookmark slides down out of the book with the chapter number on it.
    later(1500, () => {
      const mark = fx(back(), 'bookmark', { '--len': px(Math.min(140, bh * 0.25 + 40)), '--life': ms(T - 2300) }, 'Chapter ' + pick(['I', 'VII', 'XII', 'XLII', '∞']));
      at(mark, c.x, c.y + bh * 0.42);
    });
    // An illuminated capital is painted onto the card's corner just before the legend is written.
    later(1000, () => at(picture(resultCard(), 'dropcap', ART.storyDropCap(pick(['O', 'L', 'T'])), 0, 0, Math.min(64, c.width * 0.16), { '--life': ms(T - 1700) }), '6%', '10%'));
    // The paper knight gallops across the foot of the page, bobbing, his pennant streaming.
    const kw = Math.min(170, Math.max(110, c.width * 0.36)), ky = Math.min(H - kw * 0.42, c.bottom + kw * 0.3);
    const knight = picture(front(), 'paperknight', ART.storyPaperKnight(), -kw, ky, kw);
    knight.style.zIndex = 2;
    run(1900, 2700, t => {
      at(knight, -kw + (W + kw * 2) * t, ky - Math.abs(Math.sin(t * Math.PI * 9)) * 10);
      if (Math.random() < 0.3) bit(back(), -kw + (W + kw * 2) * t - kw * 0.3, ky + kw * 0.36, { c: '#c8b090', s: rand(4, 8), dx: rand(-40, -10), dy: rand(-20, 0), life: 700, g: 0 });
      if (t === 1) knight.remove();
    });
    // The seal is pressed beside the signature.
    const signed = 1200 + line.length * 45 + 300;
    later(signed + 700, () => {
      const sx = Math.min(W - 40, c.right + 10), sy = c.bottom + 20;
      picture(front(), 'waxseal', ART.storyWaxSeal('S'), sx, sy, 58, { '--life': ms(Math.max(800, T - signed - 1300)) }).style.zIndex = 2;
      ring(front(), sx, sy, { c: '#ffb0a0', to: 3, life: 500, w: 2 });
      quake(3, 200);
    });
    // Two leaves of the great book turn over the spine, as the tale moves on a chapter.
    for (const when of [4700, 5150]) later(when, () => {
      const lw = bw * 0.46, lh = bh * 0.8, leaf = fx(back(), 'leaf', { '--w': px(lw), '--h': px(lh) });
      leaf.innerHTML = ART.storyLeaf(lw, lh);
      at(leaf, c.x, c.y - lh / 2 + bh * 0.06);
    });
    // The end: pages fold themselves into paper birds and fly off the top of the page.
    const bird = ART.storyPaperBird();
    for (let i = 0; i < 14; i++) {
      const x0 = c.x + rand(-bw / 2, bw / 2), y0 = c.y + rand(-bh / 3, bh / 3), dir = x0 < c.x ? -1 : 1;
      later(6000 + i * 70, () => {
        const b = picture(back(), 'paperbird', bird, x0, y0, rand(34, 52), { '--dx': px(dir * rand(120, 360)), '--dy': px(-(y0 + 80)), '--flap': rand(0.25, 0.4).toFixed(2) + 's', '--life': ms(1600) });
        b.style.scale = dir < 0 ? '-1 1' : '1 1';
      });
    }
  },

  // Fabled (17.8 s): a fairy tale. Night falls over a storybook castle, stars come out, and a
  // unicorn grazes in the meadow. "Once upon a roll...": a fairy loops around the card leaving a
  // trail of dust, a pumpkin coach rolls along the road to the castle, and the fairy's dust turns
  // the frog on the lily pond into a frog prince. The unicorn's horn shines, a shooting star falls
  // for a wish, "...happily ever after", and "The End" is drawn under the card.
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

    const W = innerWidth, H = innerHeight;
    // The unicorn grazes in the meadow at the near side of the page.
    const uw = Math.min(220, Math.max(130, c.left * 0.6)), ux = Math.max(uw * 0.5, Math.min(c.left - uw * 0.45, W * 0.16)), uy = H - uw * 0.42;
    const unicorn = picture(back(), 'unicorn', ART.storyUnicorn(), ux, uy, uw, { '--life': ms(T - 600 - 700) });
    unicorn.style.setProperty('--delay', ms(600));
    later(3300, () => {
      unicorn.classList.add('shine');
      glow(back(), ux + uw * 0.36, uy - uw * 0.42, { c: 'rgba(255, 233, 168, .9)', s: 180, life: 1600, peak: 0.9 });
      spray(back(), 14, () => ({ x: ux + uw * 0.38, y: uy - uw * 0.46, dx: rand(-70, 70), dy: rand(-90, 20), c: pick(['#fff3b0', '#ffb8ea', '#c8a8ff']), s: rand(12, 18), life: 1000, spin: 180, g: 0, shape: 'sstar', cls: 'inked' }));
    });
    // A thatched cottage by the road; its windows light up as night falls and its chimney smokes.
    const hw = Math.min(150, Math.max(90, W * 0.09)), hx = Math.min(c.left - hw * 0.3, W * 0.36), hy = H - hw * 0.62;
    if (hx > hw * 0.5 + uw * 0.6) {
      picture(back(), 'cottage', ART.storyCottage(), hx, hy, hw, { '--life': ms(T - 500 - 700), '--delay': ms(500) });
      sprayIn(back(), 18, T - 2600, i => ({ x: hx + hw * 0.21, y: hy - hw * 0.42, dx: rand(10, 50), dy: -rand(60, 120), c: '#c8c0d8', s: rand(8, 14), s0: 0.5, s1: 2, op: 0.5, life: 2400, delay: 1200 + i * 60, g: 14 }), '', 6);
    }
    // A pumpkin coach rolls along the road towards the castle.
    const cw = Math.min(190, Math.max(120, W * 0.12)), cy = H - cw * 0.28;
    const coach = picture(back(), 'coach', ART.storyCoach(), -cw, cy, cw);
    run(1800, 3800, t => {
      const x = -cw + (W * 0.78 + cw) * t;
      at(coach, x, cy - Math.abs(Math.sin(t * Math.PI * 14)) * 3);
      coach.style.opacity = t > 0.85 ? (1 - t) / 0.15 : Math.min(1, t * 10);   // it fades as it reaches the castle gate
      if (Math.random() < 0.25) bit(back(), x - cw * 0.4, cy + cw * 0.3, { c: '#fff3b0', s: rand(2, 4), dx: rand(-30, -10), dy: rand(-30, -5), life: 900, g: 8 });
      if (t === 1) coach.remove();
    });
    // The frog on the lily pond, under the far side of the card; the fairy's dust makes him a prince.
    const fw = Math.min(110, Math.max(70, (W - c.right) * 0.3)), fx0 = Math.min(W - fw * 0.6, c.right + fw * 0.5), fy = H - fw * 0.55;
    const frog = picture(back(), 'frog', ART.storyFrog(), fx0, fy, fw, { '--life': ms(T - 1400 - 600) });
    frog.style.setProperty('--delay', ms(1400));
    later(4300, () => {
      // The fairy darts down to him: a trail of dust from the card to the pond, then the poof.
      spray(back(), 24, i => { const t = i / 24; return { x: c.x + (fx0 - c.x) * t, y: c.bottom + (fy - c.bottom) * t - Math.sin(t * Math.PI) * 80, s: rand(3, 6), c: pick(['#ffe9a8', '#ff9fe0']), delay: t * 500, life: 900, g: 8 }; });
    });
    later(4900, () => {
      frog.classList.add('prince');
      const said = picture(front(), 'speech', ART.storySpeech(true), Math.max(80, fx0 - fw * 0.9), fy - fw * 1.1, 150, { '--life': ms(1500) });
      said.appendChild(document.createElement('b')).textContent = pick(['RIBBIT! I MEAN... HOORAY!', 'A PRINCE AT LAST!']);
      said.style.zIndex = 3;
      // Toadstools spring up round the pond.
      const shroom = ART.storyMushroom('#e0507a');
      for (let k = 0; k < 5; k++) at(fx(back(), 'toadstool', { '--s': px(rand(18, 26)), '--delay': ms(k * 90) }), fx0 + (k - 2) * fw * 0.32, fy + fw * 0.34 - Math.abs(k - 2) * 6).innerHTML = shroom;
      ring(back(), fx0, fy - fw * 0.2, { c: '#ff9fe0', to: 4, life: 700, w: 3 });
      spray(back(), 18, () => ({ x: fx0, y: fy - fw * 0.2, dx: rand(-90, 90), dy: rand(-100, 20), c: pick(['#ffe9a8', '#ff9fe0', '#fff']), s: rand(12, 18), life: 900, spin: 180, g: 0, shape: 'sstar', cls: 'inked' }));
      spray(back(), 6, () => ({ x: fx0 + rand(-20, 20), y: fy - fw * 0.3, dy: -rand(60, 110), dx: rand(-30, 30), c: '#ff6b9a', s: rand(14, 20), life: 1300, g: 0, shape: 'sheart', cls: 'inked' }));
    });
    // Two swans glide across the misty lake at the foot of the castle hill, one after the other.
    const swan = ART.storySwan();
    [[1600, 0.7], [2300, 0.64]].forEach(([when, f]) => later(when, () => {
      const sw = Math.min(80, W * 0.06), s = picture(back(), 'swan', swan, 0, 0, sw, { '--dx': px(-W * 0.25), '--life': ms(5200) });
      at(s, W * 0.66, H * f + (f < 0.7 ? 0 : 14));
    }));
    // A dragon's shadow flies across the face of the moon.
    later(2300, () => {
      const mx = W * 0.82, my = H * 0.16, dw = 130;
      const shadow = picture(back(), 'dragonshadow', ART.storyDragonShadow(), mx - W * 0.4, my + 30, dw);
      run(0, 2600, t => { at(shadow, mx - W * 0.4 + W * 0.7 * t, my + 30 - Math.sin(t * Math.PI) * 50); shadow.style.opacity = Math.min(1, t * 6, (1 - t) * 6); if (t === 1) shadow.remove(); });
    });
    // A beanstalk shoots up beside the card, unfurling its leaves up to a nest with a golden egg.
    const stalkH = Math.min(H - 20, Math.max(300, H * 0.8)), stalkX = c.right + Math.min(90, (W - c.right) * 0.22);
    if (stalkX < W - 30) later(5400, () => {
      const stalk = fx(back(), 'beanstalk', { '--h': px(stalkH), '--life': ms(T - 5400 - 500) });
      stalk.innerHTML = ART.storyBeanstalk(stalkH);
      at(stalk, stalkX, null);
      later(1500, () => spray(back(), 12, () => ({ x: stalkX, y: H - stalkH + 30, dx: rand(-60, 60), dy: rand(-70, 20), c: '#fff3b0', s: rand(10, 16), life: 900, spin: 180, g: 0, shape: 'sstar', cls: 'inked' })));
    });
    // A shooting star falls across the sky: make a wish.
    later(6100, () => {
      const sx = W * rand(0.15, 0.35), sy = H * rand(0.06, 0.14);
      at(fx(back(), 'shootstar', { '--dx': px(W * 0.45), '--dy': px(H * 0.18) }), sx, sy);
      spray(back(), 20, i => ({ x: sx + W * 0.45 * (i / 20), y: sy + H * 0.18 * (i / 20), s: rand(2, 4), c: '#fff6d8', delay: i * 30, life: 900, g: 10 }));
    });
    // A clock in the sky sweeps round to midnight and strikes: the magic hour.
    const clockW = Math.min(110, Math.max(70, c.left * 0.3));
    later(6300, () => {
      const clock = picture(back(), 'fclock', ART.storyClock(), Math.max(clockW, c.left * 0.4), Math.max(clockW, H * 0.2), clockW, { '--life': ms(T - 6300 - 400) });
      later(1000, () => { clock.classList.add('strike'); ring(back(), parseFloat(clock.style.left), parseFloat(clock.style.top), { c: '#fff3c8', to: 6, life: 900, w: 2 }); });
    });
    // "The End", drawn under the card.
    later(7200, () => picture(front(), 'theend', ART.storyTheEnd(), c.x, Math.min(H - 50, c.bottom + 56), Math.min(240, c.width * 0.6), { '--life': ms(T - 7200 - 300) }).style.zIndex = 2);
  },

  // Enchanted (20 s): under a spell, in three acts. Act 1: dusk in a glowing forest, fireflies
  // wander, vines grow around the card and burst into flower, and an old oak at the edge of the
  // wood opens its eyes and speaks. A gate of living roots grows up over the card, its runes
  // lighting one by one, and an enchanted rose glows under its glass. Act 2: a circle of light
  // glows under the card, petals rain down, a spiral of sparkles winds in, and the spell goes
  // off in a shower of sparkles. Act 3: the rose blooms bright and butterflies of light rise
  // from the card's flowers and flutter away into the trees.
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
      // The mushroom folk come out and dance round the circle of light, hand-waving and hopping.
      const folk = [ART.storyMushroomFolk('#e0507a'), ART.storyMushroomFolk('#b06bff'), ART.storyMushroomFolk('#ff9f40')];
      const rx = Math.min(240, innerWidth * 0.32), dancers = [];
      for (let i = 0; i < 8; i++) {
        const el = fx(back(), 'mfolk', { '--hop': rand(0.25, 0.4).toFixed(2) + 's', '--life': ms(T - 4800 - 1200), '--delay': ms(400 + i * 80) });
        el.innerHTML = '<div class="walker">' + folk[i % 3] + '</div>';
        dancers.push(el);
      }
      run(0, T - 4800 - 600, t => dancers.forEach((el, i) => {   // round and round the ellipse of light, smaller at the back
        const a = (i / 8 + t * 1.6) * 2 * Math.PI, depth = (Math.sin(a) + 1) / 2;
        at(el, c.x + Math.cos(a) * rx, c.bottom + 6 + Math.sin(a) * rx * 0.24).style.scale = (0.75 + depth * 0.35).toFixed(3);
      }));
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

    const W = innerWidth, H = innerHeight;
    // The old oak at the edge of the wood wakes: its eyes open, it blinks, and it speaks.
    const ow = Math.min(220, Math.max(120, (W - c.right) * 0.6)), ox = Math.min(W - ow * 0.4, c.right + (W - c.right) * 0.55);
    const oak = picture(back(), 'oakface', ART.storyTreeFace(), ox, H - ow * 0.94, ow, { '--life': ms(T - 900 - 900) });
    oak.style.setProperty('--delay', ms(900));
    // A fox sleeps curled at the oak's roots; the oak's voice wakes it and it lifts its head to look.
    const fox = picture(back(), 'fox', ART.storyFox(), ox - ow * 0.42, H - ow * 0.12, Math.min(110, ow * 0.55), { '--life': ms(T - 1400 - 900), '--delay': ms(1400) });
    later(2600, () => {
      fox.classList.add('awake');
      const fr = fox.getBoundingClientRect();   // its ears prick up: a little "?" over its head
      bit(back(), fr.left + fr.width * 0.25, fr.top, { c: '#ffd86b', s: 20, dy: -30, life: 900, g: 0, cls: 'inkq' }, '?');
    });
    later(2300, () => {
      oak.classList.add('talk');
      const words = at(fx(back(), 'treesay', { '--life': ms(2200) }, pick(['Who wakes the old wood?', 'Hmmm... such a roll...', 'The forest remembers this one.'])), Math.min(W - 120, ox - ow * 0.1), H - ow * 1.75);
      words.style.zIndex = 2;
    });
    // A gate of living roots grows up over the card, its runes lighting one by one.
    later(2600, () => {
      const gw = Math.min(W * 0.95, c.width * 1.5), gh = Math.min(c.bottom + 10, c.height * 1.7), gate = fx(back(), 'rootarch', { '--life': ms(T - 2600 - 700) });
      gate.innerHTML = ART.storyRootArch(gw, gh);
      Object.assign(gate.style, { width: px(gw), height: px(gh), left: px(c.x - gw / 2), top: px(c.bottom + 20 - gh) });
    });
    // Bluebells arch out from the trees on both sides and ring when the spell goes off.
    const bells = [];
    for (const k of [-1, 1]) {
      const bw = Math.min(170, W * 0.13), b = picture(back(), 'bluebells', ART.storyBluebells(), k < 0 ? bw * 0.45 : W - bw * 0.45, H * 0.46, bw, { '--life': ms(T - 1600 - 800), '--delay': ms(1600) });
      if (k > 0) b.style.scale = '-1 1';
      bells.push(b);
    }
    later(6950, () => bells.forEach(b => b.classList.add('ring')));
    // At the height of the spell the gate of roots bursts into blossom along its arch.
    later(7200, () => {
      const gw = Math.min(W * 0.95, c.width * 1.5), gh = Math.min(c.bottom + 10, c.height * 1.7), top = c.bottom + 20 - gh;
      spray(back(), 26, i => { const t = i / 25, k = t < 0.5 ? -1 : 1, u = k < 0 ? t * 2 : (1 - t) * 2;   // up one side, down the other
        return { x: c.x + k * (gw / 2 - 16 - u * u * gw * 0.34), y: top + gh - u * gh * 0.92, s: rand(16, 24), c: pick(['#ffb8ea', '#fff0a8', '#c9a8ff']), delay: i * 30, life: T - 7400 - i * 30, spin: 90, g: 0, shape: 'sflower', cls: 'bloom inked' }; });
    });
    // Glowing moths circle the rose's glass, drawn to its light.
    run(3800, T - 3800 - 900, t => {
      if (!document.querySelector('.rosedome')) return;
      for (let k = 0; k < 3; k++) { const a = t * 18 + k * 2.1, r = rw * (0.7 + 0.15 * Math.sin(t * 30 + k));
        if (Math.random() < 0.08) bit(back(), rx + Math.cos(a) * r, ry - rw * 0.3 + Math.sin(a) * r * 0.8, { c: '#fff6c8', s: rand(2.5, 4), life: 500, g: 8 }); }   // a few sparks a second, not one a frame
    });
    // The enchanted rose under its glass, on a stump at the foot of the card.
    const rw = Math.min(80, Math.max(56, c.width * 0.15)), rx = Math.max(rw, c.left - rw * 0.7), ry = Math.min(H - rw * 0.8, c.bottom - rw * 0.3);
    const rose = picture(back(), 'rosedome', ART.storyRoseDome(), rx, ry, rw, { '--life': ms(T - 3400 - 700) });
    rose.style.setProperty('--delay', ms(3400));
    glow(back(), rx, ry - rw * 0.3, { c: 'rgba(255, 120, 150, .6)', s: rw * 3, life: T - 4000, delay: 3400, peak: 0.6 });
    // A spiral of sparkles winds in round the card before the spell goes off.
    run(5800, 1150, t => {
      for (let k = 0; k < 2; k++) {
        if (Math.random() < 0.5) continue;   // about one spark a frame in all
        const a = t * 6 * Math.PI + k * Math.PI, r = (1 - t) * Math.max(c.width, c.height) * 0.9 + 30;
        bit(back(), c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.7, { c: k ? '#ff9fe0' : '#d8ff7a', s: rand(4, 7), life: 700, g: 10 });
      }
    });
    // Act 3: the rose blooms bright, and butterflies of light rise from the card's flowers.
    later(7100, () => {
      rose.classList.add('bloom');
      ring(back(), rx, ry - rw * 0.3, { c: '#ff9fb0', to: 4, life: 800, w: 2 });
      // Its glow spills out through the glass as a few drifting red petals of light.
      spray(back(), 8, () => ({ x: rx, y: ry - rw * 0.4, dx: rand(-60, 60), dy: rand(-80, -20), c: '#ff6b8a', s: rand(10, 14), spin: rand(-200, 200), life: 1400, g: 0, shape: 'spetal', cls: 'inked' }));
    });
    const flutter = [ART.storyButterfly('#ff9fe0'), ART.storyButterfly('#c9a8ff'), ART.storyButterfly('#fff0a8')];
    for (let i = 0; i < 12; i++) {
      later(7400 + i * 110, () => {
        const x0 = c.left + rand(0, c.width), y0 = pick([c.top, c.bottom]) + rand(-10, 10), dir = x0 < c.x ? -1 : 1;
        picture(front(), 'butterfly', flutter[i % 3], x0, y0, rand(26, 38), { '--dx': px(dir * rand(160, W * 0.45)), '--dy': px(-rand(120, H * 0.5)), '--flap': rand(0.12, 0.2).toFixed(2) + 's', '--life': ms(rand(1800, 2400)) });
      });
    }
  },

  // Arcane (22.4 s): high magic in a wizard's study, in four acts. Act 1: the page goes violet,
  // shelves of glowing potions stand either side, the wizard's cat pads onto a shelf, three rune
  // circles draw themselves, a crystal ball swirls and shows the roll, and a staff rises with its
  // crystal lit while sigils are written in the air. Act 2: the staff's beam pours into the card,
  // spellbooks orbit it, and magic gathers from every edge as it lifts into the air. Act 3: it all
  // goes off: a flash, shockwaves, a storm of runes, the potions boil over and the cat's fur
  // stands on end. Act 4: the spell is sealed: a great seal of runes turns behind the card and a
  // small one is stamped on it.
  Arcane(roll) {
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

    const W = innerWidth, H = innerHeight;
    // The wizard's study: potion shelves at both sides of the page, bubbling.
    const sw = Math.min(190, Math.max(110, c.left * 0.55)), shelves = [];
    for (const k of [-1, 1]) {
      const x = k < 0 ? sw * 0.55 : W - sw * 0.55, sh = picture(back(), 'shelf', ART.storyPotionShelf(), x, H - sw * 0.78, sw, { '--life': ms(T - 900) });
      shelves.push(sh);
      sprayIn(back(), 30, T - 2000, () => ({ x: x + rand(-sw * 0.4, sw * 0.4), y: H - sw * rand(0.3, 1.4), dy: -rand(30, 80), dx: rand(-8, 8), c: pick(['#9dff7a', '#ff6bd6', '#5cc8ff', '#c58bff']),
                                                s: rand(3, 6), life: rand(900, 1400), delay: rand(300, T - 2400), op: 0.8, g: 8 }), '', 8);
    }
    // The cat pads onto the top of the near shelf and sits, eyes glowing.
    const catW = Math.min(80, sw * 0.45), cat = picture(back(), 'wizcat', ART.storyCat(), sw * 0.62, H - sw * 1.62 - catW * 0.3, catW, { '--life': ms(T - 400 - 800), '--delay': ms(400) });
    // A crystal ball on its stand by the card swirls, and the roll shows in its mist.
    const bw = Math.min(110, Math.max(70, c.width * 0.22)), bx = Math.min(W - sw - bw * 0.3, c.right + bw * 0.4), by = Math.min(H - bw * 0.7, c.bottom + bw * 0.1);
    const ball = picture(back(), 'crystalball', ART.storyCrystalBall(), bx, by, bw, { '--life': ms(T - 900 - 800), '--delay': ms(900) });
    later(2400, () => { const seen = ball.appendChild(document.createElement('b')); seen.textContent = roll ? roll.display : '?'; });
    // The staff rises on the far side of the card with its crystal lit.
    const stW = Math.min(50, c.width * 0.1), stX = c.left - stW * 1.4, stY = c.y + c.height * 0.05, stH = stW * 5.2;
    const staff = picture(back(), 'wizstaff', ART.storyStaff('#c9a8ff'), stX, stY, stW, { '--life': ms(T - 2000 - 700), '--delay': ms(2000) });
    const tipX = stX, tipY = stY - stH * 0.4;
    // Sigils are written in the air around the card, stroke by stroke.
    later(2500, () => {
      const sig = screenSvg(back(), 'sigils');
      sig.style.setProperty('--life', ms(T - 2500 - 1000));
      for (let k = 0; k < 4; k++) {
        const a = k / 4 * 2 * Math.PI + 0.6, x = c.x + Math.cos(a) * (c.width / 2 + 90), y = c.y + Math.sin(a) * (c.height / 2 + 60), r = rand(26, 40), n = pick([5, 7]);
        const pts = Array.from({ length: n + 1 }, (_, i) => { const b = (i * (n === 5 ? 2 : 3) / n) * 2 * Math.PI - Math.PI / 2; return (x + Math.cos(b) * r).toFixed(1) + ' ' + (y + Math.sin(b) * r).toFixed(1); });
        sig.appendChild(svg('path', { pathLength: 1, d: 'M' + pts.join(' L'), style: '--delay:' + ms(k * 220) }));
        sig.appendChild(svg('circle', { cx: x, cy: y, r: r * 1.15, pathLength: 1, style: '--delay:' + ms(k * 220 + 300) }));
      }
    });
    // The wizard's raven flies out of the mirror's glass and lands on the staff, beside its crystal.
    later(2700, () => {
      const mr = mirror.getBoundingClientRect(), x0 = mr.left + mr.width / 2, y0 = mr.top + mr.height / 2, rw = Math.min(70, W * 0.05);
      const raven = picture(back(), 'raven', ART.storyRaven(), x0, y0, rw);
      raven.style.scale = '-1 1';   // it flies to the left, towards the staff
      run(0, 1300, t => {
        const e = 1 - (1 - t) ** 2;
        at(raven, x0 + (tipX + rw * 0.3 - x0) * e, y0 + (tipY - rw * 0.5 - y0) * e - Math.sin(t * Math.PI) * 120);
        if (t === 1) {   // it lands with a shake of its feathers, and two drift down
          raven.classList.add('perched');
          spray(back(), 2, () => ({ x: tipX + rw * 0.3, y: tipY - rw * 0.4, dx: rand(-40, 40), dy: rand(60, 120), c: '#3a3444', s: rand(14, 18), spin: rand(-200, 200), life: 1600, fall: true, g: 0, shape: 'feather' }));
        }
      });
      later(T - 2700 - 900, () => { raven.style.transition = 'opacity ' + ms(600); raven.style.opacity = 0; });
    });
    // Act 2: the staff's beam pours into the card, and spellbooks orbit it.
    later(3500, () => {
      at(fx(back(), 'arcbeam', { '--len': px(Math.hypot(c.x - tipX, c.y - tipY)), '--a': Math.atan2(c.y - tipY, c.x - tipX) + 'rad', '--life': ms(3600) }), tipX, tipY);
      staff.classList.add('cast');
      const tomes = [0, 1, 2, 3].map(() => picture(back(), 'orbitbook', ART.storySpellbook(), c.x, c.y, Math.min(90, c.width * 0.2)));
      run(0, 3600, t => tomes.forEach((b, k) => {
        const a = t * 3 * Math.PI + k * Math.PI / 2;
        at(b, c.x + Math.cos(a) * (c.width / 2 + 70), c.y + Math.sin(a) * (c.height / 2 + 40));
        b.style.opacity = Math.min(1, t * 8, (1 - t) * 8).toFixed(2);
        if (t === 1) b.remove();
      }));
    });
    // A cauldron bubbles over its little fire at the foot of the page, breathing green steam.
    const cw = Math.min(150, Math.max(90, c.width * 0.28)), cx0 = c.x, cy0 = H - cw * 0.42;
    if (H - c.bottom > cw * 0.5) {
      picture(back(), 'cauldron', ART.storyCauldron(), cx0, cy0, cw, { '--life': ms(T - 600 - 800), '--delay': ms(600) });
      sprayIn(back(), 26, T - 2400, () => ({ x: cx0 + rand(-cw * 0.3, cw * 0.3), y: cy0 - cw * 0.2, dx: rand(-30, 30), dy: -rand(80, 160), c: '#a8ffa0', s: rand(10, 18), s0: 0.4, s1: 2, op: 0.35, life: rand(1600, 2200), delay: rand(800, T - 2800), g: 16 }), '', 8);
    }
    // A magic mirror hangs above the far shelf, another sky turning in its glass.
    const mw = Math.min(100, sw * 0.6), mirror = picture(back(), 'magicmirror', ART.storyMagicMirror(), W - sw * 0.55, Math.max(mw * 0.8, H - sw * 1.75 - mw * 0.8), mw, { '--life': ms(T - 1200 - 800), '--delay': ms(1200) });
    // An armillary sphere turns on the near shelf's top, its rings all spinning on their own axes.
    const aw = Math.min(90, sw * 0.5);
    picture(back(), 'armillary', ART.storyArmillary(), sw * 0.26, H - sw * 1.62 - aw * 0.62, aw, { '--life': ms(T - 800 - 800), '--delay': ms(800) });
    // A scroll floats up above the card and a spell writes itself onto it, line by line.
    later(1400, () => {
      const scw = Math.min(220, c.width * 0.5), scy = Math.max(scw * 0.32, c.top - scw * 0.36);
      const scroll = picture(front(), 'spellscroll', ART.storySpellScroll(), c.x, scy, scw, { '--life': ms(3800) });
      scroll.style.zIndex = 2;
      spray(front(), 18, i => ({ x: c.x - scw * 0.36 + (i % 6) * scw * 0.12, y: scy - scw * 0.14 + Math.floor(i / 6) * scw * 0.13, c: '#ffd6f2', s: rand(2, 4), delay: 300 + i * 110, life: 600, g: 8 }));
    });
    // An enchanted broom sweeps itself across the room, raising sparkly dust.
    const broomW = Math.min(170, W * 0.13), broom = picture(back(), 'broom', ART.storyBroom(), -broomW, H * 0.3, broomW);
    run(600, 2400, t => {
      const x = -broomW + (W + broomW * 2) * t, y = H * 0.3 + Math.sin(t * Math.PI * 3) * 40;
      at(broom, x, y);
      if (Math.random() < 0.5) bit(back(), x - broomW * 0.45, y + 8, { c: pick(['#ffd6f2', '#fff3c8']), s: rand(2, 4), dx: rand(-40, -10), dy: rand(-10, 30), life: 800, g: 8 });
      if (t === 1) broom.remove();
    });
    // The four elements, each in its orb, circle the card through act 2 and then rush into it.
    later(3600, () => {
      const orbs = [0, 1, 2, 3].map(e => picture(back(), 'elemorb', ART.storyElementOrb(e), c.x, c.y, Math.min(60, c.width * 0.14)));
      run(0, 3500, t => orbs.forEach((o, k) => {
        const a = -t * 4 * Math.PI + k * Math.PI / 2, pull = t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;   // the last fifth: drawn into the card
        at(o, c.x + Math.cos(a) * (c.width / 2 + 120) * pull, c.y + Math.sin(a) * (c.height / 2 + 80) * pull);
        o.style.opacity = Math.min(1, t * 6, pull * 1.5).toFixed(2);
        if (t === 1) o.remove();
      }));
      later(3500, () => { ring(back(), c.x, c.y, { c: '#fff3c8', to: 12, life: 600, w: 4 }); glow(back(), c.x, c.y, { c: 'rgba(255,240,220,.9)', s: Math.max(c.width, c.height) * 1.4, life: 500 }); });
    });
    // Act 3 extras: the potions boil over, the shelves rattle, the cat's fur stands on end, the mirror ripples.
    later(7200, () => {
      cat.classList.add('startle');
      // The blast blows out every candle in the room, and a moment later they flicker back alight.
      for (const el of document.querySelectorAll('#fx-back .floatcandle')) { el.classList.add('out'); later(900, () => el.classList.remove('out')); }
      mirror.classList.add('shake');
      // The cauldron slops over in a splash of green, and the armillary's rings whirl.
      if (document.querySelector('.cauldron')) spray(back(), 24, () => ({ x: cx0 + rand(-cw * 0.3, cw * 0.3), y: cy0 - cw * 0.25, dx: rand(-120, 120), dy: -rand(60, 200), c: '#7aff6a', s: rand(5, 9), life: rand(800, 1200), fall: true, g: 8 }));
      const arm = document.querySelector('.armillary');
      if (arm) arm.classList.add('whirl');
      glow(back(), bx, by - bw * 0.1, { c: 'rgba(255, 159, 224, .9)', s: bw * 2.4, life: 700 });   // the crystal ball flashes
      shelves.forEach(sh => { sh.classList.add('rattle'); const x = parseFloat(sh.style.left);
        spray(back(), 30, () => ({ x: x + rand(-sw * 0.4, sw * 0.4), y: H - sw * rand(0.4, 1.5), dx: rand(-60, 60), dy: -rand(80, 200), c: pick(['#9dff7a', '#ff6bd6', '#5cc8ff']), s: rand(4, 8), life: rand(900, 1500), g: 10 })); });
    });
    // Act 4: the spell is sealed.
    later(8500, () => {
      const seal = picture(back(), 'arcseal', ART.storyArcaneSeal(colors.Arcane), c.x, c.y, Math.min(W * 0.9, Math.max(c.width, c.height) * 1.6), { '--life': ms(T - 8500 - 300) });
      seal.style.zIndex = 0;
      later(500, () => {
        at(picture(resultCard(), 'arcstamp', ART.storyArcaneSeal('#c9a8ff'), 0, 0, Math.min(70, c.width * 0.18), { '--life': ms(T - 9000 - 300) }), '90%', '86%');
        ring(front(), c.right - c.width * 0.1, c.bottom - c.height * 0.14, { c: '#f05ca8', to: 3, life: 600, w: 2 });
        quake(4, 300);   // the stamp lands with a thump
      });
      caption('The spell is sealed.', 'story', 300, 2000);
      // The wizard's hat floats down and settles, a little askew, on top of the card.
      later(900, () => at(picture(front(), 'wizhat', ART.storyWizardHat(), c.left + c.width * 0.22, c.top - 10, Math.min(120, c.width * 0.28), { '--drop': px(-(c.top + 140)), '--life': ms(T - 9400 - 300) }), c.left + c.width * 0.22, c.top - 10));
      // Stars spill out of the magic mirror's other sky into the room.
      const mr = mirror.getBoundingClientRect();
      spray(back(), 30, () => ({ x: mr.left + mr.width / 2, y: mr.top + mr.height / 2, dx: rand(-260, 40), dy: rand(-80, 200), c: pick(['#fff6d8', '#c58bff', '#9adcff']), s: rand(10, 16), life: rand(1400, 2200), delay: rand(0, 900), spin: 180, g: 0, shape: 'sstar', cls: 'inked' }));
      sprayIn(back(), 40, 1800, () => ({ x: rand(0, W), y: H + 10, dx: rand(-30, 30), dy: -rand(H * 0.4, H * 0.9), c: pick(['#ffd6f2', '#c9a8ff', '#fff3c8']), s: rand(2, 4), life: rand(2000, 2800), g: 8 }));
      ring(back(), c.x, c.y, { c: '#c58bff', to: 18, life: 1400, w: 4 });   // the seal's power rolls out in a last violet ring
    });
  },

  // Ethereal (29 s): not of this world, in four acts. Act 1: the world fades to a pale dusk by a
  // lake, mist rolls through, lanterns rise and the card floats; far-off islands float in the sky
  // with waterfalls pouring into nothing, jellyfish of light drift up through the air as if it were
  // water, a paper boat carries a lantern across the lake, and spirit fish leap from it in glowing
  // arcs. Act 2: a ghostly stag steps out of the mist and walks the shore while the moon rises and
  // lays a road of light on the water. Act 3: wisps drift up from the lake, follow the stag, circle
  // the card and rush into it; it shines out again, "Not of this world.", and the stag turns to
  // light. Act 4: the aurora, every lantern let go, and the stag back in the sky as a constellation,
  // its stars lit one by one and joined, while the jellyfish and fish swim up to it.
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
    // Jellyfish of light drift up through the dusk sky as if it were water, pulsing as they go.
    const jellies = [ART.storySkyJelly('#c9b8ff'), ART.storySkyJelly('#a8d8ff'), ART.storySkyJelly('#ffc8ec')];
    for (let i = 0; i < 6; i++) {
      const jx = pick([rand(W * 0.04, c.left - 30), rand(c.right + 30, W * 0.96)]);
      picture(back(), 'skyjelly', jellies[i % 3], jx, H * rand(0.55, 0.9), rand(34, 60),
              { '--rise': px(-H * rand(0.45, 0.75)), '--sway': px(rand(-60, 60)), '--life': ms(rand(7000, 9500)), '--delay': ms(800 + i * 900), '--pulse': rand(1.2, 1.8).toFixed(2) + 's' });
    }
    // Far off, islands float in the sky, bobbing, waterfalls pouring off their edges into nothing.
    const isle = ART.storyFloatIsle();
    [[0.2, 0.47, 110], [0.84, 0.3, 100], [0.66, 0.1, 70]].forEach(([fx0, fy0, w], i) => {
      if (Math.abs(W * fx0 - c.x) < c.width * 0.5 + w * 0.5) return;   // not behind the card
      picture(back(), 'floatisle', isle, W * fx0, H * fy0, Math.min(w, W * 0.12), { '--life': ms(T - 1600 - 1000), '--delay': ms(1000 + i * 300), '--bob': rand(2.6, 3.6).toFixed(2) + 's' });
    });
    // Seeds of light drift off the shore on the evening air.
    sprayIn(back(), 40, T - 3000, () => ({ x: rand(0, W), y: H * rand(0.84, 0.95), dx: rand(40, 160), dy: -rand(80, 220), c: '#fff6e0', s: rand(2, 3.5), life: rand(2600, 3600), delay: rand(400, T - 3400), g: 8 }), '', 8);
    // A paper boat with a lantern drifts slowly across the lake.
    const boatW = Math.min(110, W * 0.08), boatY = H * 0.93 - boatW * 0.3;
    const boat = picture(back(), 'lanternboat', ART.storyLanternBoat(), -boatW, boatY, boatW);
    run(1200, T - 2400, t => {
      at(boat, -boatW + (W + boatW * 2) * t, boatY + Math.sin(t * 40) * 2);
      boat.style.opacity = Math.min(1, t * 12, (1 - t) * 12).toFixed(2);
      if (t === 1) boat.remove();
    });
    // Spirit fish leap from the lake in glowing arcs, scattering droplets of light.
    const fish = ART.storySpiritFish();
    [2600, 5200, 7600, 9400, 11200].forEach((when, i) => later(when, () => {
      const fw = rand(54, 80), x0 = W * rand(0.12, 0.88), dir = pick([-1, 1]), jump = picture(back(), 'spiritfish', fish, x0, H * 0.92, fw,
            { '--dx': px(dir * 170), '--up': px(-rand(90, 170)), '--dir': dir });
      spray(back(), 10, () => ({ x: x0, y: H * 0.92, dx: rand(-50, 50), dy: -rand(30, 90), c: '#dff2ff', s: rand(2, 4), life: 700, fall: true, g: 8 }));
      later(900, () => spray(back(), 10, () => ({ x: x0 + dir * 170, y: H * 0.92, dx: rand(-50, 50), dy: -rand(20, 70), c: '#dff2ff', s: rand(2, 4), life: 700, fall: true, g: 8 })));
      // Rings spread on the water where it leaves the lake and where it dives back in.
      at(fx(back(), 'fishripple', { '--w': px(fw * 1.4) }), x0, H * 0.93);
      later(1000, () => at(fx(back(), 'fishripple', { '--w': px(fw * 1.4) }), x0 + dir * 170, H * 0.93));
      later(1300, () => jump.remove());
    }));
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
      // The boat's lantern lifts off it and rises with the rest.
      const br = boat.isConnected && boat.getBoundingClientRect();
      if (br) at(fx(back(), 'slantern', { '--s': px(30), '--dx': px(20), '--rise': px(H * 0.9), '--life': ms(2600), '--delay': '0s' }), br.left + br.width * 0.3, br.top).innerHTML = lamp;
      // The stag has gone up into the sky: its stars light one by one above the card and are
      // joined into its shape, and the jellyfish and spirit fish swim up to it.
      // In the open sky left of the card if there is room, else small above it.
      const side = c2.left > 220, sw2 = side ? Math.min(c2.left - 40, 300) : Math.min(W * 0.3, 160);
      const sx = side ? c2.left / 2 : c2.x, sy = side ? H * 0.26 : Math.max(sw2 * 0.55, c2.top - sw2 * 0.5);
      picture(back(), 'starstag', ART.storyStarStag(), sx, sy, sw2, { '--life': ms(T - 11700 - 600) });
      later(1400, () => { spray(back(), 30, () => ({ x: sx + rand(-sw2 / 2, sw2 / 2), y: sy + rand(-sw2 * 0.3, sw2 * 0.3), dx: rand(-20, 20), dy: rand(-20, 20), c: '#fffbe8', s: rand(2, 4), life: 1400, cls: 'starry', g: 8 }));
        ring(back(), sx, sy, { c: '#dcd6ff', to: 14, life: 1600, w: 3 }); });
      const jelly = ART.storySkyJelly('#dcd6ff'), fish2 = ART.storySpiritFish();
      for (let i = 0; i < 6; i++) {
        const x0 = i % 2 ? rand(W * 0.7, W * 0.95) : rand(W * 0.05, W * 0.3), el = picture(back(), i < 3 ? 'skyswim' : 'skyswim fish', i < 3 ? jelly : fish2, x0, H * 0.95, i < 3 ? 40 : 56);
        run(i * 180, 2200, t => { const e = t * t * (3 - 2 * t); at(el, x0 + (sx - x0) * e + Math.sin(t * 9 + i) * 20, H * 0.95 + (sy - H * 0.95) * e); el.style.opacity = Math.min(1, t * 5, (1 - t) * 5).toFixed(2); if (t === 1) el.remove(); });
      }
    });
  },

  // Celestial (32.4 s): the heavens, in four acts. Act 1: night falls over an observatory on a
  // hill, the stars come out and the Milky Way appears; an old astronomer points up as a comet
  // sweeps over, ringed planets drift, the moon dozes in its nightcap, and a ship of the sky with
  // starry sails drifts across. Act 2: a great brass orrery rises behind the card, its rings
  // turning round a painted sun. Act 3: a star archer is drawn in the sky and looses an arrow of
  // light; a storm of meteors follows it, and where it strikes a new star is born in shells of
  // colour and a nebula; the moon wakes, the astronomer jumps for joy and rings the new star on his
  // chart. Act 4: the star whale is drawn, painted in, and swims away with two calves, blowing a
  // fountain of stars, while the moon tips its nightcap and the astronomer waves them off. Also: a
  // lamplighter climbing a moonlight ladder to light stars, the view through the telescope, the
  // archer's star hound, fallen stars caught in a jar and the planets swinging round the card.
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
    // The old astronomer stands by his observatory, a star chart under his arm. He points up at
    // each wonder as it comes, and jumps for joy when the new star is born.
    const aw = Math.min(70, W * 0.06), astro = picture(back(), 'astronomer', ART.storyAstronomer(), W * 0.04 + ow * 1.05 + aw * 0.5, H * 0.875 - aw * 0.7, aw);
    [[1500, 2600], [6200, 9300]].forEach(([a, b]) => { later(a, () => astro.classList.add('point')); later(b, () => astro.classList.remove('point')); });
    later(10300, () => astro.classList.add('cheer'));
    // The moon dozes in its nightcap high in the corner, little z's drifting off it, until the new star wakes it.
    const mw = Math.min(110, W * 0.09), mx = W - mw * 1.1, my = mw * 1.25;
    const moonF = picture(back(), 'moonface', ART.storyMoonFace(), mx, my, mw, { '--life': ms(T - 1800) });
    for (let i = 0; i < 9; i++) later(900 + i * 1000, () => { if (moonF.classList.contains('awake')) return;
      bit(back(), mx - mw * 0.2, my - mw * 0.1, { s: 14 + (i % 3) * 4, c: '#fff1b8', dx: -rand(30, 60), dy: -rand(40, 70), life: 1600, g: 4, cls: 'zz' }, 'z'); });
    later(10500, () => { moonF.classList.add('awake'); spray(back(), 14, () => ({ x: mx, y: my, dx: rand(-60, 60), dy: rand(-60, 60), c: '#fff1b8', s: rand(2, 4), life: 900, g: 8 })); });
    // Ringed planets drift slowly across the sky, turning.
    [[0.22, 0.16, 120, '#e8b87a', '#c88a52', 1], [0.6, 0.06, 70, '#9ad0ff', '#5a8ad0', -1]].forEach(([fx0, fy0, w, col, bnd, dir], i) => {
      const pl = picture(back(), 'ringplanet', ART.storyRingedPlanet(col, bnd), W * fx0, H * fy0 + w * 0.3, Math.min(w, W * 0.1), { '--life': ms(T - 2200), '--delay': ms(700 + i * 500) });
      run(700, T - 2000, t => at(pl, W * fx0 + dir * t * W * 0.12, H * fy0 + w * 0.3 + Math.sin(t * 5) * 8));
    });
    // The lamplighter of the stars climbs a ladder of moonlight from the hill, lighting new stars
    // with his pole as he goes, each one popping into flame.
    const lx0 = W * 0.04 + ow * 0.3, ly0 = H * 0.87, lx1 = Math.min(c.left * 0.55, W * 0.3), ly1 = H * 0.2, lw = Math.min(46, W * 0.04);
    const ladder = screenSvg(back(), 'moonladder');
    for (const off of [-9, 9]) ladder.appendChild(svg('path', { d: 'M' + (lx0 + off) + ' ' + ly0 + ' L' + (lx1 + off) + ' ' + ly1, pathLength: 1 }));
    for (let k = 1; k < 12; k++) { const t = k / 12, x = lx0 + (lx1 - lx0) * t, y = ly0 + (ly1 - ly0) * t; ladder.appendChild(svg('path', { d: 'M' + (x - 9) + ' ' + y + ' L' + (x + 9) + ' ' + y, pathLength: 1, style: '--delay:' + ms(500 + k * 60) })); }
    const lamp = picture(back(), 'lamplighter', ART.storyLamplighter(), lx0, ly0 - lw * 0.8, lw);
    run(1300, 3400, t => {
      at(lamp, lx0 + (lx1 - lx0) * t, ly0 + (ly1 - ly0) * t - lw * 0.8 + Math.abs(Math.sin(t * 40)) * -3);
      lamp.style.opacity = Math.min(1, t * 10, (1 - t) * 10).toFixed(2);
    });
    for (let k = 0; k < 8; k++) later(1500 + k * 400, () => {
      const r = lamp.getBoundingClientRect(), sx2 = r.right + rand(-10, 40), sy2 = r.top - rand(10, 40);
      bit(back(), sx2, sy2, { c: '#ffe9a8', s: 26, life: 700, g: 0, cls: 'pop' });
      bit(back(), sx2, sy2, { c: '#fff4d6', s: 4, life: T - 4000 - k * 400, g: 6, cls: 'starry' });
    });
    later(5000, () => ladder.classList.add('gone'));
    // Through his telescope we see what the astronomer sees: a ringed planet up close, its moons
    // turning, framed in a brass eyepiece.
    later(2600, () => {
      const es = Math.min(c.left * 0.75, H * 0.36, 260);
      if (es < 120) return;
      picture(front(), 'eyepiece', ART.storyEyepiece(), c.left * 0.5, c.y - es * 0.15, es, { '--life': ms(1600) });
    });
    // A comet sweeps across the top of the sky, shedding glittering dust.
    later(1400, () => {
      const cw = Math.min(380, W * 0.32), cm = picture(back(), 'skycomet', ART.storyComet(), -cw, H * 0.1, cw);
      run(0, 2800, t => {
        const x = -cw + (W + cw * 2) * t, y = H * 0.1 + t * H * 0.12;
        at(cm, x, y);
        cm.style.opacity = Math.min(1, t * 6, (1 - t) * 6).toFixed(2);
        if (Math.random() < 0.3) bit(back(), x + cw * 0.4, y, { c: pick(['#dff2ff', '#fff6d8']), s: rand(2, 4), dx: -rand(30, 90), dy: rand(10, 40), life: 900, g: 6, fall: true });
        if (t === 1) cm.remove();
      });
    });
    // A ship of the sky, its sails spangled with stars, drifts across high over the hill.
    const shw = Math.min(170, W * 0.14), ship = picture(back(), 'skyship', ART.storySkyShip(), W + shw, H * 0.3, shw);
    run(1800, 5200, t => {
      const x = W + shw - (W + shw * 2) * t, y = H * 0.3 + Math.sin(t * 9) * 10;
      at(ship, x, y);
      ship.style.rotate = (Math.cos(t * 9) * 3).toFixed(1) + 'deg';
      ship.style.opacity = Math.min(1, t * 10, (1 - t) * 10).toFixed(2);
      if (Math.random() < 0.12) bit(back(), x + shw * 0.45, y + shw * 0.3, { c: '#ffe9a8', s: rand(2, 3.5), dx: rand(20, 60), dy: rand(-10, 20), life: 900, g: 6 });
      if (t === 1) ship.remove();
    });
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
    // His hound is drawn in stars at his feet, and leaps beside him, eager for the hunt.
    {
      const hs = bs * 0.42, hx = bx + bs * 0.42, hy = by + bs * 0.74;
      const HP = { nose: [96, 14], head: [86, 10], ear: [80, 0], neck: [76, 20], back: [40, 22], tail: [18, 12], tip: [4, 0], rump: [24, 26],
                   hind: [18, 46], hfoot: [8, 58], belly: [52, 34], fore: [74, 44], ffoot: [88, 56] };
      const hedges = [['nose', 'head'], ['head', 'ear'], ['head', 'neck'], ['neck', 'back'], ['back', 'rump'], ['rump', 'tail'], ['tail', 'tip'], ['rump', 'hind'], ['hind', 'hfoot'],
                      ['rump', 'belly'], ['belly', 'neck'], ['neck', 'fore'], ['fore', 'ffoot']];
      const HX = q => hx + HP[q][0] / 100 * hs, HY = q => hy + HP[q][1] / 100 * hs;
      const hound = screenSvg(back(), 'constellation hound'), g = svg('g', { class: 'hleap' });
      hedges.forEach(([u, v], i) => g.appendChild(svg('path', { d: 'M' + HX(u) + ' ' + HY(u) + ' L' + HX(v) + ' ' + HY(v), pathLength: 1, style: '--delay:' + ms(7000 + i * 120) })));
      Object.keys(HP).forEach((q, i) => g.appendChild(svg('use', { href: q === 'nose' ? '#sstar4' : '#sstar', x: HX(q) - 9, y: HY(q) - 9, width: 18, height: 18, class: 'cstar', style: '--delay:' + ms(6900 + i * 110) })));
      hound.appendChild(g);
      later(8700, () => g.classList.add('go'));
      // When the arrow flies, the hound bounds off after it across the sky, leaving a trail of
      // star dust, and comes trotting back once the new star is born.
      const chase = (from, to, when, dur) => run(when, dur, t => {
        const e = t * t * (3 - 2 * t), dx = (to[0] - from[0]) * e, dy = (to[1] - from[1]) * e - Math.sin(t * Math.PI) * 80;
        hound.style.transform = 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)';
        if (Math.random() < 0.4) bit(back(), hx + hs * 0.5 + dx, hy + hs * 0.3 + dy, { c: '#f6e7b8', s: rand(2, 4), dy: rand(10, 30), life: 700, g: 6 });
      });
      const away = [Math.max(60, c.left - 120) - hx - hs * 0.5, Math.max(50, c.top * 0.45) - hy];
      chase([0, 0], away, 9000, 1300);
      chase(away, [0, 0], 11600, 1600);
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
    // A few of the meteors fall all the way down: they land on the hill, bounce and glow, and the
    // astronomer runs a little way and catches the last one in a jar, which glows from then on.
    for (let i = 0; i < 5; i++) later(9800 + i * 200, () => {
      const lx = rand(W * 0.05, W * 0.95), ly = H * rand(0.9, 0.97), star = picture(back(), 'fallenstar', ART.storyStar(5, '#ffe07a'), lx, -30, 22);
      run(0, 900, t => { const b = t < 0.75 ? (t / 0.75) ** 2 : 1 - Math.sin((t - 0.75) / 0.25 * Math.PI) * 0.06; at(star, lx - (1 - t) * 160, -30 + (ly + 30) * b);
        if (t === 1) { bit(back(), lx, ly, { c: '#ffe07a', s: 40, life: 700, g: 0, cls: 'pop' }); star.classList.add('landed'); } });
    });
    later(10900, () => {
      const ar = astro.getBoundingClientRect(), jar = picture(back(), 'starjar', ART.storyStarJar(), ar.right + 6, ar.top + ar.height * 0.6, aw * 0.45, { '--life': ms(T - 10900 - 1000) });
      spray(back(), 12, () => ({ x: ar.right + 6, y: ar.top + ar.height * 0.6, dx: rand(-40, 40), dy: -rand(20, 60), c: '#ffe07a', s: rand(2, 4), life: 700, g: 8 }));
      jar.classList.add('caught');
    });
    // The planets come to see the new star: they swing round the card one after another, passing
    // in front of it and behind it.
    later(10800, () => {
      const kinds = [['rock', '#c87a5a', 34], ['gas', '#e8c48a', 58], ['ice', '#bfe0ff', 40], ['rock', '#9a8ab0', 26], ['gas', '#8ab8e8', 48]];
      const rx = c.width * 0.5 + 90, ry = c.height * 0.5 + 40;
      kinds.forEach(([kind, col, w], i) => {
        const pl = picture(back(), 'orbitplanet', ART.storyPlanet(kind, col), c.x, c.y, w);
        run(i * 160, 4200, t => {
          const a = t * 2 * Math.PI * 1.2 + i * 1.25, depth = Math.sin(a), k2 = 0.75 + 0.3 * depth;
          if ((depth > 0) !== (pl.parentNode === front())) (depth > 0 ? front() : back()).appendChild(pl);
          at(pl, c.x + Math.cos(a) * rx, c.y + depth * ry);
          pl.style.scale = k2.toFixed(2);
          pl.style.opacity = Math.min(1, t * 6, (1 - t) * 6).toFixed(2);
          if (t === 1) pl.remove();
        });
      });
    });
    // The astronomer unrolls his chart beside the card and rings the new star in red ink.
    later(11200, () => {
      const chw = Math.min(200, W * 0.16), chx = c.right + 30 + chw / 2 < W - 10 ? c.right + 30 + chw / 2 : c.x, chy = c.right + 30 + chw / 2 < W - 10 ? c.bottom - chw * 0.3 : c.bottom + chw * 0.4;
      const chart = picture(back(), 'starchart', ART.storyStarChart(), chx, chy, chw, { '--life': ms(T - 11200 - 800) });
      later(800, () => { chart.classList.add('found'); bit(back(), chx + chw * 0.19, chy - chw * 0.18, { c: '#fff1b8', s: 6, life: 900, g: 12, cls: 'pop' }); });
      const ar = astro.getBoundingClientRect(), b = picture(back(), 'speech', ART.storySpeech(), ar.right + 50, ar.top - 30, 120, { '--life': ms(1800) });
      b.appendChild(document.createElement('b')).textContent = 'A new star!';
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
      // Then the whale itself is painted in over its stars, swims off through the sky with its
      // tail beating, and blows a fountain of stars from its head.
      const wk = 720 * k, whaleP = picture(back(), 'starwhale', ART.storyStarWhale(), ox + 380 * k, oy + 135 * k, wk, { '--life': ms(T - 13100 - 900) });
      run(1000, T - 13100 - 900, t => at(whaleP, ox + 380 * k - t * W * 0.22, oy + 135 * k + Math.sin(t * 6) * 14));
      // Two little star calves swim along after her, bobbing out of step.
      const calf = ART.storyStarWhale();
      [[0.3, 0.42, 0.6], [0.24, 0.55, 2.1]].forEach(([size, back2, ph]) => {
        const cp = picture(back(), 'starwhale calf', calf, 0, 0, wk * size, { '--life': ms(T - 13100 - 900) });
        run(1000, T - 13100 - 900, t => at(cp, ox + 380 * k + wk * back2 - t * W * 0.22, oy + 135 * k + wk * 0.12 + Math.sin(t * 8 + ph) * 18));
      });
      // The moon, wide awake now, tips its nightcap to them, and the astronomer waves them off.
      later(1800, () => { moonF.classList.add('tip'); astro.classList.remove('cheer'); astro.classList.add('point'); });
      later(1400, () => { const r = whaleP.getBoundingClientRect();
        spray(back(), 36, () => ({ x: r.left + r.width * 0.2, y: r.top + r.height * 0.2, dx: rand(-70, 70), dy: -rand(80, 180), c: pick(['#fff6d8', '#bfe4ff', '#ffe07a']), s: rand(8, 14), life: rand(1000, 1500), fall: true, g: 0, spin: 200, shape: 'sstar', cls: 'inked' })); });
      for (let i = 0; i < 30; i++) shooter('shooting big', rand(-40, -25), 300 + i * 50, 240, 22, rand(W * 0.3, W * 1.2), rand(-40, H * 0.5));
      caption('The sky remembers.', 'whisper pale', 700, 1600);
    });
  },

  // Relic (36.4 s): an ancient relic unearthed, in four acts. Act 1: a desert at dusk; a camel
  // train plods along the far dunes, the explorer strides in with his lantern and digs, the
  // ground shakes, a sphinx heaves up out of the sand with blazing eyes, sand pours down and the
  // card turns to old stone. In the tomb hall golden cartouches light up, a sarcophagus opens and
  // its mummy waves (the explorer yelps "Eek!"); Anubis statues' eyes light, a winged golden scarab
  // circles the card and lands on it, the Eye of Horus opens over the doorway, a chest bursts open
  // by the card, and at the end golden cobras rear beside the mask, treasure heaps rise and the
  // explorer flings his hat. In the desert the sun sinks in its golden boat and a dust devil spins. Act 2: great stone doors
  // close over the desert and grind open onto a tomb hall, pillars marching back to a glowing
  // door; its torches catch pair by pair, and scarabs scuttle over the floor. Act 3: the far
  // doorway blazes with gold, gold dust swirls and "UNEARTHED". Act 4: the golden mask.
  Relic(roll) {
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
    // The sun sinks in its golden boat, sailing slowly down the dusk sky behind the pyramids.
    {
      const bw = Math.min(240, innerWidth * 0.18), barque = picture(back(), 'barque', ART.storySunBarque(), innerWidth * 0.2, innerHeight * 0.12, bw, { '--life': ms(4400) });
      run(0, 4600, t => at(barque, innerWidth * (0.2 + 0.18 * t), innerHeight * (0.12 + 0.3 * t * t) + Math.sin(t * 12) * 4));
    }
    // A dust devil spins across the desert floor, whirling sand up into a column.
    run(400, 3800, t => {
      const bx = innerWidth * (0.15 + 0.7 * t), by = innerHeight * 0.9;
      for (let k = 0; k < 2; k++) {
        const h = rand(0, 1), a = t * 60 + rand(0, 2 * Math.PI), r = 8 + h * 50;
        if (Math.random() < 0.5) bit(back(), bx + Math.cos(a) * r, by - h * 160, { c: '#c8a96a', s: rand(2, 4), dx: -Math.sin(a) * 40, dy: -rand(10, 40), life: 600, g: 0, cls: 'grain' });
      }
    });
    // A camel train plods along the far dunes against the dusk.
    {
      const W = innerWidth, H = innerHeight, cw = Math.min(260, W * 0.22), train = picture(back(), 'cameltrain', ART.storyCamelTrain(), -cw, H * 0.6, cw, { '--life': ms(4600) });
      run(200, 4400, t => at(train, -cw / 2 + (W + cw) * t, H * 0.6 + Math.sin(t * 50) * 1.5));
    }
    // A great sphinx heaves itself up out of the sand as the ground shakes, sand pouring off it,
    // and its eyes blaze open.
    const sphW = Math.min(300, innerWidth * 0.24), sphX = Math.max(c.right + sphW * 0.35, innerWidth - sphW * 0.55), sphY = innerHeight * 0.86 - sphW * 0.3;
    const sphinx = picture(back(), 'sphinx', ART.storySphinx(), sphX, sphY, sphW, { '--life': ms(5200) });
    later(1200, () => sphinx.classList.add('rise'));
    for (let i = 0; i < 6; i++) later(1300 + i * 300, () => spray(back(), 10, () => ({ x: sphX + rand(-sphW * 0.4, sphW * 0.4), y: sphY - sphW * 0.2, dx: rand(-30, 30), dy: rand(60, 140), s: rand(2, 4), c: '#c8a96a', life: 900, fall: true, g: 0, cls: 'grain' })));
    later(3300, () => { sphinx.classList.add('awake'); glow(back(), sphX - sphW * 0.2, sphY - sphW * 0.12, { c: 'rgba(255,216,107,.7)', s: sphW * 0.8, life: 1500, peak: 0.7 }); });
    // The explorer strides in with his lantern, stops, and digs where the map says; the sand
    // flies up from his spade with every stroke.
    const exW = Math.min(64, innerWidth * 0.05), exX1 = Math.max(exW, c.left - exW * 1.6), exY = innerHeight * 0.9 - exW * 0.75;
    const explorer = picture(back(), 'explorer', ART.storyExplorer(), -exW, exY, exW, { '--life': ms(5200) });
    run(500, 2200, t => at(explorer, -exW + (exX1 + exW) * t, exY - Math.abs(Math.sin(t * 22)) * 3));
    // He stops and holds up his map: X marks the spot, right here.
    later(2300, () => { const m = picture(back(), 'tmap', ART.storyTreasureMap(), exX1 + exW * 0.4, exY - exW * 0.9, exW * 1.1, { '--life': ms(900) });
      bit(back(), exX1 + exW * 0.8, exY - exW * 1.05, { c: '#ff6a4a', s: 18, life: 500, g: 0, cls: 'pop' }); return m; });
    later(2800, () => explorer.classList.add('dig'));
    for (let i = 0; i < 7; i++) later(2900 + i * 280, () => spray(back(), 8, () => ({ x: exX1 - exW * 0.45, y: exY + exW * 0.7, dx: rand(-70, -10), dy: -rand(30, 90), s: rand(2, 4), c: '#c8a96a', life: 700, fall: true, g: 0, cls: 'grain' })));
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
    // As the doors grind open a cloud of bats bursts out of the dark, wheeling past the card.
    const bat = ART.storyBat();
    for (let i = 0; i < 16; i++) later(5600 + i * 70, () => {
      const el = picture(front(), 'sbat', bat, c.x + rand(-40, 40), c.y + rand(-30, 30), rand(26, 44)), ang = rand(0, 2 * Math.PI), dist = Math.max(W, H) * 0.7, curl = rand(-1, 1);
      run(0, rand(1200, 1700), t => { const a = ang + curl * t * 2; at(el, c.x + Math.cos(a) * dist * t, c.y + Math.sin(a) * dist * t * 0.7 - Math.sin(t * Math.PI) * 60); el.style.scale = (0.5 + t).toFixed(2); if (t === 1) el.remove(); });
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
    // Sand trickles in thin streams from cracks in the ceiling, and loose stones patter down.
    for (let k = 0; k < 4; k++) later(6600 + k * 500, () => {
      const sx = W * rand(0.1, 0.9);
      sprayIn(back(), 40, 3200, () => ({ x: sx + rand(-3, 3), y: hy(150) + rand(-20, 20), dy: H * 0.6, s: rand(1.5, 3), c: '#d8b878', life: 900, delay: rand(0, 500), fall: true, g: 0, cls: 'grain' }), '', 10);
      spray(back(), 3, () => ({ x: sx + rand(-10, 10), y: hy(150), dy: H * 0.7, dx: rand(-20, 20), s: rand(8, 12), c: '#9a7a4a', life: 1000, delay: rand(0, 2000), fall: true, spin: rand(-300, 300), g: 0, shape: 'sshard', cls: 'inked' }));
    });
    // Golden cartouches on the walls either side of the card light up, glyph by glyph.
    [[c.left - 60, 7000], [c.right + 60, 7300]].forEach(([x, when]) => later(when, () => {
      if (x < 30 || x > W - 30) return;
      const cart = picture(back(), 'cartouche', ART.storyCartouche(), x, c.y, Math.min(56, W * 0.045), { '--life': ms(T - when - 1500) });
      glow(back(), x, c.y, { c: 'rgba(255,214,120,.6)', s: 220, life: 2600, peak: 0.6 });
      return cart;
    }));
    // A painted sarcophagus stands by a pillar. Its lid creaks aside, the mummy inside waves at
    // us, and the explorer, peeking round the far pillar with his lantern, yelps.
    const sarW = Math.min(80, W * 0.06), sarX = Math.max(sarW, Math.min(hx(210), c.left - sarW)), sarY = H * 0.86 - sarW * 1.15;
    let sarc;
    later(6200, () => { sarc = picture(back(), 'sarcophagus', ART.storySarcophagus(), sarX, sarY, sarW, { '--life': ms(T - 6200 - 1200), '--delay': '0s' }); });   // made now, so it stands in front of the hall
    later(7900, () => sarc.classList.add('open'));
    later(8400, () => sarc.classList.add('wave'));
    later(9500, () => sarc.classList.remove('wave', 'open'));
    later(8600, () => {
      const px2 = Math.min(W - exW, Math.max(hx(800), c.right + exW)), py2 = H * 0.9 - exW * 0.75, peek = picture(back(), 'explorer peek', ART.storyExplorer(), px2, py2, exW, { '--life': ms(2200) });
      peek.style.scale = '-1 1';
      const b = picture(front(), 'speech', ART.storySpeech(true), px2 - exW * 0.3, py2 - exW * 1.1, 90, { '--life': ms(1100) });
      b.appendChild(document.createElement('b')).textContent = 'Eek!';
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
      // The last of the stone crust cracks off the card in flakes as it comes back to life.
      spray(back(), 30, () => { const side = Math.floor(rand(0, 4)), along = rand(0, 1);
        return { x: side < 2 ? c.left + c.width * along : side === 2 ? c.left : c.right, y: side === 0 ? c.top : side === 1 ? c.bottom : c.top + c.height * along,
                 dx: rand(-80, 80), dy: rand(40, 160), s: rand(8, 14), c: pick(['#b8a07a', '#9a8a6a', '#c8b48a']), life: rand(900, 1400), fall: true, spin: rand(-400, 400), g: 0, shape: 'sshard', cls: 'inked' }; });
      title('UNEARTHED', 'relic', 600, 4400);
      // Anubis statues guard the hall either side of the card; as the gold blazes their eyes light.
      const anW = Math.min(110, W * 0.085);
      for (const [ax, flip] of [[c.left - anW * 0.75, false], [c.right + anW * 0.75, true]]) {
        if (ax < anW * 0.5 || ax > W - anW * 0.5) continue;
        const an = picture(back(), 'anubis', ART.storyAnubis(), ax, H * 0.86 - anW, anW, { '--life': ms(T - 10000 - 900) });
        if (flip) an.style.scale = '-1 1';
        later(900, () => { an.classList.add('lit'); bit(back(), ax + (flip ? -1 : 1) * anW * 0.15, H * 0.86 - anW * 1.6, { c: '#ffd86b', s: 30, life: 600, g: 0, cls: 'pop' }); });
      }
      // A golden scarab whirs out of the doorway on jewelled wings, circles the card twice and
      // lands on top of it, shedding gold dust.
      later(1200, () => {
        const sw = Math.min(90, W * 0.07), sc = picture(front(), 'wscarab', ART.storyWingedScarab(), dx, dy, sw), rx = c.width * 0.5 + 60, ry = c.height * 0.5 + 40;
        run(0, 3200, t => {
          const a = Math.PI / 2 + t * 4 * Math.PI, out = Math.min(1, t * 4), land = Math.max(0, (t - 0.8) / 0.2);
          const x = dx + (c.x + Math.cos(a) * rx - dx) * out, y = dy + (c.y + Math.sin(a) * ry * (1 - land) - c.height * 0.5 * land - dy) * out;
          at(sc, x, y);
          sc.style.rotate = (Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx) * 180 / Math.PI + 90).toFixed(0) + 'deg';
          if (Math.random() < 0.3) bit(back(), x, y, { c: '#ffd86b', s: rand(2, 4), dy: rand(20, 50), life: 700, g: 6, fall: true });
          if (t === 1) { sc.style.rotate = '0deg'; sc.classList.add('landed'); }
        });
      });
      // Above the doorway the Eye of Horus opens, gold, and looks down on the card.
      const eyeW = Math.min(190 * k, W * 0.2), eyeP = picture(back(), 'horus', ART.storyEyeHorus(), dx, Math.max(eyeW * 0.35, c.top - eyeW * 0.45), eyeW, { '--life': ms(T - 10000 - 900) });   // just above the card
      later(500, () => eyeP.classList.add('open'));
      run(0, 4800, t => {
        if (Math.random() > 0.55) return;
        const a = t * 10 + rand(0, 2 * Math.PI), d = rand(c.width * 0.6, Math.max(W, H) * 0.6);
        bit(back(), c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, { s: rand(3, 6), c: pick(['#ffd86b', '#fff2b0', '#e0a92e']),
            dx: -Math.sin(a) * 160, dy: Math.cos(a) * 160, life: 1500, g: 8 });
      });
    });
    // A treasure chest by the card bursts open, gold coins and jewels leaping out of it.
    later(12000, () => {
      const chW = Math.min(110, W * 0.09), chX = c.x - c.width * 0.3, chY = Math.min(H - chW * 0.45, c.bottom + chW * 0.9);   // on the floor in front of the card
      const chest = picture(back(), 'chest', ART.storyChest(), chX, chY, chW, { '--life': ms(T - 12000 - 900) });
      later(500, () => { chest.classList.add('open'); quake(3, 300);
        glow(back(), chX, chY - chW * 0.2, { c: 'rgba(255,224,140,.8)', s: chW * 3, life: 1600, peak: 0.8 });
        spray(back(), 26, () => ({ x: chX, y: chY - chW * 0.2, dx: rand(-140, 140), dy: -rand(60, 220), s: rand(12, 18), c: '#e0a92e', life: rand(1000, 1500), fall: true, g: 0, spin: rand(-400, 400), shape: 'scoin', cls: 'inked' }));
        spray(back(), 10, () => ({ x: chX, y: chY - chW * 0.2, dx: rand(-100, 100), dy: -rand(80, 200), s: rand(10, 14), c: pick(['#c0302a', '#4ac0a0', '#4a7ad8']), life: 1300, fall: true, g: 0, spin: 300, shape: 'sshard', cls: 'inked' })); });
    });
    // A papyrus unrolls on the floor before the card, the roll's number written in its cartouche
    // in red-brown ink, stroke by stroke.
    later(12600, () => {
      const pw = Math.min(280, W * 0.22), ppx = c.x + c.width * 0.28, ppy = Math.min(H - pw * 0.2, c.bottom + pw * 0.3);
      const pap = picture(back(), 'papyrus', ART.storyPapyrus(), ppx, ppy, pw, { '--life': ms(T - 12600 - 900) });
      const num = pap.appendChild(document.createElement('b'));
      num.textContent = roll.display;
      num.style.setProperty('--n', String(roll.display).length);
      // When the last stroke is written the cartouche glints gold.
      later(2600, () => { bit(back(), ppx, ppy, { c: '#ffd86b', s: pw * 0.5, life: 800, g: 0, cls: 'bloom', op: 0.5 }); ring(back(), ppx, ppy, { c: '#ffd86b', to: 4, life: 900, w: 3 }); });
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
      // Golden cobras rear up either side of the mask, swaying, hoods spread, tongues flicking.
      for (const side of [-1, 1]) {
        const cbw = mw * 0.22, cb = picture(back(), 'cobra', ART.storyCobra(), c2.x + side * mw * 0.62, c2.top - mw * 0.05, cbw, { '--life': ms(T - 14800 - 900), '--delay': ms(900) });
        if (side < 0) cb.style.scale = '-1 1';
      }
      // Heaps of treasure rise up either side of the card, glinting, and the explorer climbs one
      // and flings his hat in the air.
      const W2 = innerWidth, H2 = innerHeight, tw = Math.min(c2.left * 0.9, 360);
      if (tw > 120) for (const tx of [c2.left / 2, W2 - c2.left / 2]) picture(back(), 'treasure', ART.storyTreasurePile(), tx, H2 - tw * 0.24, tw, { '--life': ms(T - 14800 - 900) });
      const exT = picture(back(), 'explorer cheer', ART.storyExplorer(), W2 - c2.left / 2, H2 - tw * 0.5 - exW * 0.4, exW, { '--life': ms(T - 14800 - 900), '--delay': ms(700) });
      later(1400, () => { const r = exT.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top, hat = picture(back(), 'flyhat', ART.storyHat(), x0, y0, exW * 0.8);
        run(0, 1500, t => { at(hat, x0 - t * 80, y0 - Math.sin(t * Math.PI) * 180 + t * 40); hat.style.rotate = (t * 720).toFixed(0) + 'deg'; if (t === 1) hat.remove(); }); });
    });
  },

  // Exalted (40.8 s): raised on high, in four acts. Act 1: darkness, then a shaft of light comes
  // down onto the card between great banks of cloud; a belfry in the clouds peals, white doves
  // spiral up the light and cherubs peep out on little clouds, singing and strumming lyres.
  // Act 2: light swells from below, the cloud banks part like curtains, and a stairway of clouds
  // builds itself up to the card from both corners as it is lifted; angels with lanterns climb
  // it one after another; two herald angels swoop down beside
  // it, banners unfurling from their trumpets, and blow fanfares, notes flying, while a great harp
  // of light ripples beside the stairway and painted feathers drift down. Act 3: a rose window
  // glows behind the card, a baroque glory of rays and clouds opens round it, a golden throne
  // rises behind it, a halo, "ALL RISE", the cherubs fly round it scattering petals, and golden
  // light streams up the page. Act 4: a golden road unrolls to the gates of heaven, which open on
  // a far city of gold; doves pour out, and choirs of angels rise either side to sing.
  // Also: white lilies open along the foot of the page, the organ of the heavens rises and sounds
  // its pipes, and an archangel descends to set a laurel crown on the card.
  Exalted() {
    const c = cardCenter(), T = FX_MS.Exalted;
    backdrop('radial-gradient(ellipse at 50% 30%, #2a1a10, #050302 72%)', 0, 900, T - 2100, 1200, 0.94);
    paintSky(['120,80,40', '170,120,60', '70,45,25', '150,110,80'], 0, 900, T - 2100, 1200, 0.8, 32);
    storyPage(T);
    at(fx(back(), 'pillar down', { '--life': ms(T - 1600) }), c.x, null).style.width = px(c.width * 0.8);
    spray(back(), 60, () => ({ x: c.x + rand(-c.width * 0.35, c.width * 0.35), y: rand(0, c.y), dy: rand(20, 80), dx: rand(-10, 10),
                               s: rand(2, 4), c: '#fff2d6', life: rand(2500, 4000), delay: rand(800, 4500), g: 6 }));
    // Great banks of cloud hang either side of the dark; when the light swells they part like
    // curtains and drift away.
    const bankW = Math.max(innerWidth * 0.42, 380);
    const banks = [-1, 1].map(side => picture(back(), 'cloudbank', ART.storyCloudBank(), innerWidth / 2 + side * bankW * 0.68, innerHeight * 0.45, bankW, { '--life': ms(T - 1600) }));
    later(4800, () => banks.forEach((b, i) => { b.style.setProperty('--dx', px((i ? 1 : -1) * bankW * 0.7)); b.classList.add('part'); }));
    // A belfry stands in the clouds high above; its golden bells peal as the light comes down.
    const bfW = Math.min(130, innerWidth * 0.1), bfX = innerWidth - Math.max(bfW * 0.7, (innerWidth - c.right) * 0.45), belfry = picture(back(), 'belfry', ART.storyBelfry(), bfX, Math.max(bfW * 0.7, c.top * 0.6), bfW, { '--life': ms(T - 2400), '--delay': ms(600) });
    for (const when of [1800, 5000, 12000, 17400]) later(when, () => { belfry.classList.remove('ring'); void belfry.offsetWidth; belfry.classList.add('ring');
      const r = belfry.getBoundingClientRect(); ring(back(), r.left + r.width / 2, r.top + r.height * 0.45, { c: '#ffe08a', to: 6, life: 900, w: 3 }); });
    // White doves fly up through the shaft of light, circling higher and higher.
    const dove = ART.storyDove();
    for (let i = 0; i < 7; i++) later(900 + i * 420, () => {
      const el = picture(back(), 'dove', dove, c.x, innerHeight + 30, rand(34, 52)), ph = rand(0, 2 * Math.PI), dir = i % 2 ? 1 : -1;
      run(0, 3600, t => {
        const a = ph + dir * t * 3 * Math.PI, x = c.x + Math.cos(a) * c.width * 0.35 * (1 - t * 0.5), y = innerHeight + 30 - t * (innerHeight + 90);
        at(el, x, y);
        el.style.scale = (Math.sin(a) * dir > 0 ? '-1 1' : '1 1');
        el.style.opacity = Math.min(1, t * 8, (1 - t) * 6).toFixed(2);
        if (t === 1) el.remove();
      });
    });
    // Cherubs peep out on little clouds high up either side, singing and strumming their lyres.
    const cherub = ART.storyCherub(), chw = Math.min(90, innerWidth * 0.07);
    const cherubs = [[0.1, 0.22, 1], [0.9, 0.2, -1], [0.18, 0.5, 1], [0.82, 0.52, -1]].map(([fx0, fy0, dir], i) => {
      const el = picture(back(), 'cherub', cherub, innerWidth * fx0, innerHeight * fy0, chw, { '--life': ms(T - 2600 - 1400 - i * 300), '--delay': ms(1400 + i * 300), '--bob': (2.2 + i * 0.3).toFixed(1) + 's' });
      if (dir < 0) el.style.scale = '-1 1';
      return el;
    });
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
    // Angels carrying lanterns climb the cloud stairs, one after another, up towards the card.
    const walker = ART.storyAngelWalker();
    for (let i = 0; i < 6; i++) later(6600 + i * 700, () => {
      const side = i % 2 ? 1 : -1, aw = Math.min(46, W * 0.035), el = picture(back(), 'angelwalk', walker, 0, 0, aw);
      if (side > 0) el.style.scale = '-1 1';
      el.style.zIndex = 11;
      run(0, 3400, t => {
        const u = t * 0.95, x = side < 0 ? W * 0.02 + (c.left - W * 0.02 + 20) * u : W * 0.98 - (W * 0.98 - c.right + 20) * u, y = ih * 1.02 + (c.bottom + 30 - ih * 1.02) * u;
        at(el, x, y - aw * 1.1 - Math.abs(Math.sin(t * 20)) * 3);
        el.style.opacity = Math.min(1, t * 8, (1 - t) * 8).toFixed(2);
        if (t === 1) { bit(back(), x, y - aw, { c: '#ffe9a8', s: 30, life: 600, g: 0, cls: 'pop' }); el.remove(); }
      });
    });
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
    // Banners unfurl from the heralds' trumpets as they arrive, blue and gold, swaying.
    later(7400, () => heralds.forEach(h => {
      const ban = fx(h.el, 'hbanner');
      ban.innerHTML = ART.storyBanner();
    }));
    // A great harp of light stands beside the stairway; its strings ripple as unseen hands play
    // with every fanfare.
    const harpW = Math.min(150, W * 0.11), harpX = Math.max(harpW * 0.6, c.left - harpW * 1.3), harp = picture(back(), 'lightharp', ART.storyLightHarp(), harpX, ih * 0.62, harpW, { '--life': ms(T - 7000 - 2400), '--delay': ms(7000) });
    for (const when of [7800, 9200, 11000, 12400]) later(when, () => { harp.classList.remove('play'); void harp.offsetWidth; harp.classList.add('play');
      const r = harp.getBoundingClientRect(); sprayIn(back(), 10, 600, () => ({ x: r.left + r.width * rand(0.3, 0.7), y: r.top + r.height * rand(0.2, 0.8), dx: rand(20, 80), dy: -rand(20, 80), s: rand(12, 18), c: '#ffe08a', life: 1200, g: 0, spin: rand(-40, 40), shape: pick(['snote', 'snotes']), cls: 'inked' })); });
    // Each fanfare: notes spray out of the trumpet bells.
    for (const when of [7800, 9200, 12400]) later(when, () => heralds.forEach(h => {   // (the last, as "ALL RISE" lands, without notes: the title is busy enough)
      const r = h.el.getBoundingClientRect(), bx = h.side < 0 ? r.right - 4 : r.left + 4, by = r.top + r.height * 0.14;
      h.el.classList.remove('blow'); void h.el.offsetWidth; h.el.classList.add('blow');
      ring(back(), bx, by, { c: '#ffe08a', to: 5, life: 700, w: 3 });
      if (when < 12000) sprayIn(back(), 8, 400, () => ({ x: bx, y: by, dx: -h.side * rand(80, 220), dy: -rand(20, 140), s: rand(16, 24), c: '#ffd24a', life: rand(1100, 1600), spin: rand(-60, 60), g: 8, shape: pick(['snote', 'snotes']), cls: 'inked' }), '', 2);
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
      // A baroque glory of gold rays and clouds opens round the card, turning slowly.
      picture(back(), 'glory', ART.storyGlory(), c.x, c.y, Math.hypot(c.width, c.height) * 1.25, { '--life': ms(T - 11000 - 5700 - 400) });
      // A golden throne rises up behind the card, so the card sits enthroned on high.
      const tw = Math.min(c.width * 1.5, innerWidth * 0.6);
      picture(back(), 'throne', ART.storyThrone(), c.x, c.y + c.height * 0.15, tw, { '--life': ms(T - 11000 - 5700 - 400) });
      // The cherubs fly in round the card, scattering rose petals over it.
      cherubs.forEach((el, i) => { el.classList.add('fly'); const r = el.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
        run(400 + i * 200, 3600, t => {
          const a = i * Math.PI / 2 + t * 2 * Math.PI, e = Math.min(1, t * 3), x = x0 + (c.x + Math.cos(a) * (c.width * 0.5 + 70) - x0) * e, y = y0 + (c.y + Math.sin(a) * (c.height * 0.5 + 50) - y0) * e;
          at(el, x, y);
          if (Math.random() < 0.25) bit(back(), x, y, { c: pick(['#ff9fb8', '#fff2d6', '#ffd0dc']), s: rand(10, 16), dy: rand(60, 140), dx: rand(-40, 40), spin: rand(-300, 300), life: 1500, fall: true, g: 0, shape: 'spetal', cls: 'inked' });
        }); });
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
      // A golden road unrolls from the bottom of the page up to the gates...
      picture(back(), 'goldroad', ART.storyGoldRoad(), c2.x, innerHeight - Math.min(innerHeight * 0.18, 140), Math.min(innerWidth * 0.7, 700), { '--life': ms(T - 16700 - 900) });
      // Through the gates a city of gold glows far off on its clouds...
      const cw2 = Math.min(gw * 0.9, 560);
      picture(back(), 'goldcity', ART.storyGoldCity(), c2.x, Math.max(cw2 * 0.2, c2.top - cw2 * 0.12), cw2, { '--life': ms(T - 16700 - 900), '--delay': ms(600) });
      // ...doves pour out of the gates, and choirs of angels on cloud banks rise either side to sing.
      for (let i = 0; i < 12; i++) later(800 + i * 90, () => {
        const el = picture(front(), 'dove', dove, c2.x + rand(-40, 40), c2.y, rand(30, 46)), ang = -Math.PI / 2 + rand(-1.2, 1.2), d = Math.max(innerWidth, innerHeight) * 0.7;
        if (Math.cos(ang) < 0) el.style.scale = '-1 1';
        run(0, 2200, t => { at(el, c2.x + Math.cos(ang) * d * t, c2.y + Math.sin(ang) * d * t); el.style.opacity = Math.min(1, t * 6, (1 - t) * 4).toFixed(2); if (t === 1) el.remove(); });
      });
      const crw = Math.min(c2.left * 0.95, 340);
      if (crw > 140) for (const x of [c2.left / 2, innerWidth - c2.left / 2]) picture(back(), 'choirrow', ART.storyChoirRow(), x, innerHeight - crw * 0.22, crw, { '--life': ms(T - 16700 - 900), '--delay': ms(1000) });
      later(1600, () => sprayIn(back(), 30, 3000, () => ({ x: rand(0, innerWidth), y: innerHeight * 0.85, dx: rand(-40, 40), dy: -rand(120, 260), s: rand(14, 20), c: '#ffe08a', life: 1800, g: 0, spin: rand(-40, 40), shape: pick(['snote', 'snotes']), cls: 'inked' })));
    });
    // As the light swells from below, white lilies spring up all along the foot of the page and
    // open, one flower after another, each breathing out a little puff of golden pollen.
    const lily = ART.storyLily(), lilyW = Math.min(90, W * 0.07);
    for (let i = 0; i < 11; i++) {
      const x = W * (i + 0.5) / 11 + rand(-12, 12), w = lilyW * rand(0.8, 1.15);
      later(5200 + i * 120, () => {
        const el = fx(back(), 'exlily', { '--w': px(w), '--life': ms(T - 5200 - i * 120 - 1400) });
        el.innerHTML = lily;
        at(el, x - w / 2, ih - w * 1.5 + 6);
        el.style.zIndex = 12;   // in front of the cloud stair
        later(900, () => spray(back(), 6, () => ({ x, y: ih - w * 1.1, dx: rand(-30, 30), dy: -rand(40, 120),
          s: rand(2, 4), c: '#ffe08a', life: rand(1200, 1800), g: 8 })));
      });
    }
    // In Act 3 a great organ of the heavens rises on the right, beside the throne; with every
    // chord its pipes light up from the middle outwards and the air shimmers above them.
    const orgW = Math.min(300, Math.max(160, W - c.right - 20)), orgX = Math.min(W - orgW * 0.52, c.right + orgW * 0.5), orgY = ih * 0.74;
    later(10600, () => {
      const organ = fx(back(), 'exorgan', { '--w': px(orgW), '--life': ms(T - 10600 - 2400) });
      organ.innerHTML = ART.storyOrgan();
      at(organ, orgX - orgW / 2, orgY - orgW * 0.8);   // on the clouds above the right-hand stair
      organ.style.zIndex = 11;
      for (const when of [400, 1400, 2900, 4400]) later(when, () => {
        organ.classList.remove('sound');
        void organ.offsetWidth;
        organ.classList.add('sound');
        glow(back(), orgX, orgY - orgW * 0.5, { c: 'rgba(255, 236, 190, .7)', s: orgW * 1.4, life: 1400, peak: 0.55 });
        sprayIn(back(), 12, 600, () => ({ x: orgX + rand(-orgW * 0.35, orgW * 0.35), y: orgY - orgW * 0.72, dx: rand(-20, 20), dy: -rand(80, 200),
          s: rand(12, 18), c: '#fff2b0', life: 1500, spin: rand(-40, 40), g: 0, shape: pick(['snote', 'snotes']), cls: 'inked' }), '', 3);
      });
    });
    // Act 4: an archangel with six wings descends through the gates, holding a laurel crown high,
    // and lowers it onto the card; the crown lands with a ring of gold.
    later(17000, () => {
      const c2 = cardCenter(), aw = Math.min(W * 0.55, 540), ah = aw * 280 / 320;
      const y1 = Math.max(-ah * 0.12, c2.top - ah * 0.62);
      glow(back(), c2.x, Math.max(0, y1 + ah * 0.3), { c: 'rgba(255, 248, 220, .9)', s: aw * 1.4, life: T - 17000 - 1300, peak: 0.6 });   // first, so it lights the angel from behind
      const angel = fx(back(), 'exarch', { '--w': px(aw), '--life': ms(T - 17000 - 1300) });   // behind the card: it rises above it
      angel.innerHTML = ART.storyArchangel();
      run(0, 1500, t => {
        const e = backOut(t, 1.1);
        at(angel, c2.x - aw / 2, -ah + (y1 + ah) * e + Math.sin(t * 6) * 6);
      });
      later(1500, () => run(0, T - 17000 - 3000, t => at(angel, c2.x - aw / 2, y1 + Math.sin(t * 9) * 5)));
      later(1400, () => {
        angel.classList.add('give');
        later(700, () => {
          ring(front(), c2.x, c2.top, { c: '#ffd86b', to: 10, life: 1100, w: 4 });
          glow(back(), c2.x, c2.top, { c: 'rgba(255, 216, 107, .9)', s: c2.width * 1.6, life: 1600, peak: 0.85 });
          fx(resultCard(), 'exlaurel', { '--life': ms(T - 17000 - 2100 - 1200) }).innerHTML = ART.storyCrownLaurel();
          spray(front(), 30, () => { const a = rand(0, 2 * Math.PI), d = rand(40, 160);
            return { x: c2.x, y: c2.top, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(3, 5), c: '#ffe9a8', life: rand(700, 1200), g: 10 }; });
          move('gleam 1.4s ease-out');
        });
      });
    });
  },

  // Legendary (45.8 s): the stuff of legends, in five acts. Act 1: a storybook land at night,
  // a castle on the far hill; rumbling, embers rise. Act 2: a knight strides onto the near hill,
  // shield up, and the castle's beacon is lit. Act 3: a dragon comes out of the night, small and
  // hazy far off, swoops on the knight and breathes fire; it breaks on his shield in a spray of
  // sparks, he holds, raises his sword and it flashes, and the dragon flees over his head.
  // Act 4: a crown drops onto the card, gold flashes, fireworks, and "LEGENDARY" in flames.
  // Act 5: the sword in the stone.
  // Also: a bard sings the tale while villagers gather and throw their hats, riders gallop past, and
  // the Round Table appears.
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
    // Act 1 opens on a bard by his campfire at the foot of the page, strumming his lute as he
    // begins the tale; notes and sparks drift up into the night with every strum.
    const bw = Math.min(W * 0.2, 240), bx = Math.min(W - bw * 0.52, c.right + bw * 0.6), by = H - bw * 0.86;
    const bard = fx(back(), 'lbard', { '--w': px(bw), '--life': ms(13000) });
    bard.innerHTML = ART.storyBard();
    at(bard, bx - bw / 2, by);
    bard.style.zIndex = 4;
    const fireX = bx - bw / 2 + bw * 0.84, fireY = by + bw * 0.62;
    glow(back(), fireX, fireY, { c: 'rgba(255, 150, 60, .75)', s: bw * 1.6, life: 13000, peak: 0.65 });
    caption('Gather round, and hear the legend...', 'story', 500, 2600);
    for (let k = 0; k < 9; k++) later(600 + k * 1300, () => {
      sprayIn(back(), 3, 400, () => ({ x: bx - bw * 0.05, y: by + bw * 0.5, dx: rand(-60, 20), dy: -rand(80, 160), s: rand(12, 16), c: '#ffe08a',
        life: 1600, spin: rand(-40, 40), g: 0, shape: pick(['snote', 'snotes']), cls: 'inked' }), '', 3);
      spray(back(), 6, () => ({ x: fireX + rand(-8, 8), y: fireY, dx: rand(-20, 20), dy: -rand(60, 160), s: rand(2, 3), c: pick(['#ffb03b', '#ffe08a']), life: rand(900, 1400), g: 8 }));
    });
    // Act 4: as the crown lands, the villagers crowd in along the foot of the page and cheer,
    // jumping and waving tankards, torches and pennants, and hats go flying up.
    later(13700, () => {
      // Two crowds, one either side of the card, so neither hides it.
      const c2 = cardCenter(), cw = Math.max(240, Math.min(460, c2.left - 10, W - c2.right - 10));
      for (const x of [Math.max(4, c2.left - cw - 4), Math.min(W - cw - 4, c2.right + 4)]) {
        const crowd = fx(back(), 'lcrowd', { '--w': px(cw), '--life': ms(T - 13700 - 1400) });
        crowd.innerHTML = ART.storyVillagers();
        at(crowd, x, H - cw / 3 + cw * 0.04);
        crowd.style.zIndex = 5;
      }
      // Their hats go flying up, spinning, and fall back into the crowd.
      const hat = ART.storyHat();
      for (let k = 0; k < 8; k++) later(500 + k * 420, () => {
        const x0 = rand(W * 0.05, W * 0.95), y0 = H - cw * 0.18, up = rand(H * 0.25, H * 0.45), drift = rand(-80, 80), hw = rand(26, 38);
        const el = fx(back(), 'lhat', { '--w': px(hw) });
        el.innerHTML = hat;
        el.style.zIndex = 5;
        run(0, 1500, t => {
          at(el, x0 + drift * t - hw / 2, y0 - up * 4 * t * (1 - t));
          el.style.rotate = (t * 900 * (k % 2 ? 1 : -1)).toFixed(0) + 'deg';
          if (t === 1) el.remove();
        });
      });
    });
    // Closing act: behind the card the Round Table appears, seen from above, turning slowly as
    // each knight's shield lights up in turn, until all twelve shine round the card.
    later(18400, () => {
      const c2 = cardCenter(), tw = Math.min(Math.max(W, H) * 0.9, Math.hypot(c2.width, c2.height) * 1.9);
      const table = fx(back(), 'ltable', { '--w': px(tw), '--life': ms(T - 18400 - 1300) });
      table.innerHTML = ART.storyRoundTable();
      at(table, c2.x - tw / 2, c2.y - tw / 2);
      for (let k = 0; k < 12; k++) later(900 + k * 160, () => {
        const a = k / 12 * 2 * Math.PI, r = tw * 140 / 400;
        bit(back(), c2.x + Math.cos(a) * r, c2.y + Math.sin(a) * r, { s: 26, c: '#ffe08a', life: 600, g: 0, cls: 'pop' });
      });
    });
    // A royal procession of knights rides along the far hill, pennants streaming, to the castle.
    const riderColours = ['#a8301e', '#3a5ab8', '#2a7a4a', '#e0a92e'];
    for (let i = 0; i < 4; i++) later(14400 + i * 900, () => {
      const rw = Math.min(110, W * 0.08), ry = H * 0.62 - rw * 0.7 - i * 2;
      const rider = fx(back(), 'lrider', { '--w': px(rw) });
      rider.innerHTML = ART.storyRider(riderColours[i]);
      rider.style.zIndex = 1;
      run(0, 7000, t => {
        at(rider, -rw + (W * 0.86 + rw) * t, ry - Math.abs(Math.sin(t * 70)) * 3);
        rider.style.opacity = Math.min(1, t * 10, (1 - t) * 8).toFixed(2);
        if (t === 1) rider.remove();
      });
    });
  },

  // Titanic (51.2 s): a giant's work, in five acts. Act 1: giant footsteps shake the page, each
  // closer, as a vast shadow falls over it. Act 2: a colossal stone tablet grinds up out of the
  // ground behind the card, shedding earth, and the titans' names on it light up in gold one by
  // one, each with a blow. Act 3: the ground splits along its foot, red light welling up; two
  // great columns rise beside it and unseen titans hurl boulders across the sky, and a far mountain
  // range crumbles peak by peak. (In Act 1 a giant's sandalled foot stamps down with each step.) Act 4:
  // "TITANIC" in stone, and the last, biggest quake. Act 5: the titan rises.
  // Also: chisels carve, chains snap, a village and its tiny folk cower at the titan's feet, Atlas
  // shoulders the sky, a stone hand rises, and a collar of cloud rings the peak.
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
    // With each footstep a giant's sandalled foot stamps down into view beside the card, the
    // ground jumping and dust bursting out from under it.
    [[1500, -1], [3100, 1], [4700, -1]].forEach(([when, side]) => later(when, () => {
      const fw = Math.min(300, innerWidth * 0.24), fx0 = side < 0 ? Math.max(fw * 0.3, c.left - fw * 0.55) : Math.min(innerWidth - fw * 0.3, c.right + fw * 0.55);
      const foot = picture(back(), 'giantfoot', ART.storyGiantFoot(), fx0, innerHeight - fw * 0.38, fw, { '--life': ms(1300) });
      if (side > 0) foot.style.scale = '-1 1';
      later(350, () => { quake(8, 400); spray(back(), 24, () => ({ x: fx0 + rand(-fw / 2, fw / 2), y: innerHeight - 10, dx: rand(-160, 160), dy: -rand(30, 120), s: rand(30, 60), c: 'rgba(150, 120, 90, .5)', life: 1200, g: 0, s0: 0.4, s1: 1.6, cls: 'puffball' })); });
    }));
    // Far off, a whole mountain range crumbles peak by peak as the titans hurl their boulders.
    const mtn = picture(back(), 'mrange', ART.storyMountainRange(), innerWidth / 2, innerHeight * 0.68, Math.max(innerWidth, 900), { '--life': ms(T - 11000 - 1800), '--delay': ms(11000) });
    later(13000, () => mtn.classList.add('crumble'));
    // As each name lights, a giant's mallet and chisel strike it into the stone, stone chips flying.
    const chiselW = Math.min(110, innerWidth * 0.08), nameLine = names.join(' · ');
    let chisel = null;
    later(8300, () => {
      chisel = fx(back(), 'tchisels', { '--w': px(chiselW), '--life': ms(names.length * 420 + 600) });
      chisel.innerHTML = ART.storyMalletChisel();
      chisel.style.zIndex = 3;
    });
    names.forEach((n, i) => later(8450 + i * 420, () => {
      if (!chisel) return;
      const mid = (nameLine.indexOf(n) + n.length / 2) / nameLine.length, len = sw - 2 * 16 - 90, nx = c.x - len / 2 + mid * len, ly = sy - sh / 2 + 16 + 58;
      at(chisel, nx - chiselW * 0.45, ly - chiselW * 0.86);
      chisel.classList.remove('strike');
      void chisel.offsetWidth;
      chisel.classList.add('strike');
      later(150, () => spray(back(), 8, () => ({ x: nx, y: ly, dx: rand(-70, 70), dy: -rand(20, 90), s: rand(3, 6), c: '#c8bca4', life: 600, fall: true, g: 0, s0: 1, cls: 'rock' })));
    }));
    // Act 4: two great chains hang across the sky, the bonds of the titans. They strain as the
    // title lands, and burst, their links flying apart and tumbling down the page.
    later(16000, () => {
      const W = innerWidth, gw = W * 0.62;
      const chains = [[-0.04, 0.04], [0.42, 0.1]].map(([x, y], k) => {
        const el = fx(back(), 'tchain', { '--w': px(gw) });
        el.innerHTML = ART.storyGreatChain();
        at(el, W * x, innerHeight * y);
        el.style.zIndex = 3;
        if (k) el.style.scale = '-1 1';
        return el;
      });
      later(700, () => chains.forEach(el => el.classList.add('strain')));
      later(1900, () => {
        chains.forEach(el => { el.classList.remove('strain'); el.classList.add('burst'); });
        quake(14, 900);
        for (const x of [W * 0.27, W * 0.73]) {
          glow(back(), x, innerHeight * 0.15, { c: 'rgba(255, 220, 160, .7)', s: 260, life: 700, peak: 0.7 });
          spray(back(), 16, () => ({ x, y: innerHeight * 0.15, dx: rand(-140, 140), dy: rand(-80, 60), s: rand(2, 4), c: '#ffe08a', life: rand(500, 900), g: 8 }));
        }
      });
      later(4600, () => chains.forEach(el => el.remove()));
    });
    // Act 1, for scale: a tiny village sits at the foot of the page. With every footstep its
    // houses jump and its windmill spins, and its villagers run for their lives.
    const vw = Math.min(innerWidth * 0.5, 560), village = fx(back(), 'tvillage', { '--w': px(vw), '--life': ms(5600) });
    village.innerHTML = ART.storyVillage();
    at(village, c.x - vw / 2, innerHeight - vw * 0.3 + 2);
    village.style.zIndex = 1;
    [600, 2000, 3300, 4500].forEach((when, i) => later(when, () => {
      village.classList.remove('jolt');
      void village.offsetWidth;
      village.classList.add('jolt');
      spray(back(), 8 + i * 3, () => ({ x: c.x + rand(-vw / 2, vw / 2), y: innerHeight - vw * 0.05, dx: rand(-30, 30), dy: -rand(20, 60),
        s: rand(3, 6), c: '#6e604a', life: 700, fall: true, g: 0, s0: 1, cls: 'rock' }));
    }));
    const folkColours = ['#3a5a8a', '#a8301e', '#5a7a2a', '#8a5a2a', '#6a3a8a'];
    for (let i = 0; i < 12; i++) later(900 + i * 360, () => {
      const dir = i % 2 ? 1 : -1, fw = rand(14, 20), y = innerHeight - rand(6, 22) - fw * 1.5;
      const x0 = c.x + rand(-vw * 0.3, vw * 0.3), dist = innerWidth * 0.6;
      const folk = fx(back(), 'tfolk', { '--w': px(fw) });
      folk.innerHTML = ART.storyTinyFolk(folkColours[i % folkColours.length]);
      folk.style.zIndex = 2;
      if (dir < 0) folk.style.scale = '-1 1';
      run(0, 2400, t => {
        at(folk, x0 + dir * dist * t, y - Math.abs(Math.sin(t * 40)) * 3);
        folk.style.opacity = Math.min(1, t * 10, (1 - t) * 6).toFixed(2);
        if (t === 1) folk.remove();
      });
    });
    // Act 3: far off, behind the crumbling range, Atlas rises on one knee, the globe of the
    // heavens on his shoulders, its gold bands turning, its constellations glinting.
    later(11200, () => {
      const ah = innerHeight * 0.72, aw = ah * 300 / 360, ax = c.x < innerWidth / 2 ? innerWidth * 0.86 : innerWidth * 0.14;
      const atlas = fx(back(), 'tatlas', { '--w': px(aw), '--life': ms(21100 - 11200 - 600) });
      atlas.innerHTML = ART.storyAtlas();
      at(atlas, (c.x < innerWidth / 2 ? Math.min(ax, innerWidth - aw * 0.4) : Math.max(ax, aw * 0.4)) - aw / 2, innerHeight * 0.7 - ah);
      mtn.parentNode.insertBefore(atlas, mtn);   // behind the mountains
      later(2600, () => glow(back(), ax, innerHeight * 0.7 - ah * 0.75, { c: 'rgba(120, 150, 255, .55)', s: aw * 1.4, life: 6000, peak: 0.5 }));
      later(2800, () => quake(5, 900));
    });
    // Closing act: storm clouds gather round the rising titan's shoulders, birds wheeling in them,
    // and the old gods hurl lightning at it, three times; the bolts only light it up, and the
    // little villagers come back out to wave up at their giant.
    later(22400, () => {
      const c2 = cardCenter(), cw = Math.min(innerWidth * 1.1, 1100);
      const collar = fx(back(), 'tcollar', { '--w': px(cw), '--life': ms(T - 22400 - 1300) });
      collar.innerHTML = ART.storyCloudCollar();
      at(collar, c2.x - cw / 2, Math.max(-cw * 0.1, c2.top - cw * 0.2));
      for (const when of [800, 1700, 2500]) later(when, () => {
        strike(when === 2500, true);
        glow(back(), c2.x, Math.max(0, c2.top - 60), { c: 'rgba(122, 255, 216, .6)', s: cw * 0.4, life: 700, peak: 0.6 });
      });
      for (let i = 0; i < 8; i++) {
        const fw = rand(14, 18), x = (i < 4 ? rand(0.04, 0.3) : rand(0.7, 0.96)) * innerWidth;
        const folk = fx(back(), 'tfolk wave', { '--w': px(fw) });
        folk.innerHTML = ART.storyTinyFolk(folkColours[i % folkColours.length]);
        at(folk, x, innerHeight - fw * 1.6 - rand(2, 10));
        folk.style.zIndex = 4;
        appear(folk, 300 + i * 120, 400, T - 22400 - 2400 - i * 120, 800);
      }
    });
    // A giant stone hand bursts up out of the earth at the side of the page, catches one of the
    // titans' boulders in mid-air and crushes it to gravel.
    later(13800, () => {
      const W = innerWidth, H = innerHeight, hw = Math.min(200, W * 0.15), hx = c.x < W / 2 ? W - hw * 0.65 : hw * 0.65, hy = H - hw * 1.38;
      const hand = fx(back(), 'thand', { '--w': px(hw), '--life': ms(4200) });
      hand.innerHTML = ART.storyStoneHand();
      at(hand, hx - hw / 2, hy);
      hand.style.zIndex = 3;
      quake(7, 700);
      spray(back(), 26, () => ({ x: hx + rand(-hw / 2, hw / 2), y: H - 10, dx: rand(-120, 120), dy: -rand(80, 220), s: rand(6, 14), c: '#6e604a',
        spin: rand(-400, 400), life: rand(900, 1300), fall: true, g: 0, s0: 1, cls: 'rock' }));
      // The boulder it catches comes from the far side.
      const bs = rand(70, 90), rock = fx(back(), 'sboulder', { '--s': px(bs) }), palmX = hx, palmY = hy + hw * 0.4;
      rock.innerHTML = boulder;
      rock.style.zIndex = 3;
      const x0 = c.x < W / 2 ? -bs : W + bs;
      run(700, 1300, t => {
        const x = x0 + (palmX - x0) * t, y = H * 0.3 + (palmY - H * 0.3) * t - Math.sin(t * Math.PI) * H * 0.2;
        rock.style.transform = 'translate(' + (x - bs / 2).toFixed(1) + 'px, ' + (y - bs / 2).toFixed(1) + 'px) rotate(' + (t * 400).toFixed(0) + 'deg)';
      });
      later(2000, () => { hand.classList.add('grab'); quake(9, 500); });
      later(2300, () => {
        rock.remove();
        spray(back(), 40, () => { const a = rand(0, 2 * Math.PI), d = rand(40, 200);
          return { x: palmX, y: palmY, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(4, 10), c: '#6e604a', spin: rand(-500, 500), life: rand(800, 1300), fall: true, g: 0, s0: 1, cls: 'rock' }; });
        spray(back(), 14, () => ({ x: palmX + rand(-30, 30), y: palmY, dx: rand(-80, 80), dy: -rand(20, 100), s: rand(30, 50), c: 'rgba(150, 135, 110, .45)', life: 1400, g: 0, cls: 'puffball' }));
      });
    });
  },

  // Primordial (57.4 s): the dawn of time, in six acts. Act 1: total darkness and a single point
  // of light. Act 2: the big bang. Act 3: the dust settles into a stormy sky; the first sea rolls
  // in from below, band after band, and volcano islands erupt on its horizon. Act 4: life in the
  // ancient sea: ammonites, trilobites and jellyfish swim past; lightning strikes the water and
  // the first glowing cells appear, then drift up into the card. Act 5: "PRIMORDIAL".
  // Act 6: the first dawn, with long-necked dinosaurs plodding along the shore and pterosaurs
  // gliding overhead.
  // Also: a dust disk, the molten Earth and its new moon, a plesiosaur, the first fish crawling onto
  // a volcano's shore, and meteors; at dawn a rex roars at the sauropod leaning in, a stegosaur
  // grazes, a nest, dragonflies and an opening magnolia.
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
    // In the first dawn, long-necked dinosaurs plod across the shore and pterosaurs glide overhead.
    later(24000, () => {
      // They walk along the far shore line, small with distance, from the left.
      const dw = Math.min(150, innerWidth * 0.11), dino = ART.storyDino(), shore = innerHeight * 0.57;
      [[0, 1], [1, 0.7]].forEach(([i, k]) => { const y = shore - dw * 0.3 * k, el = picture(back(), 'dino', dino, dw * 0.4, y, dw * k, { '--life': ms(T - 24000 - 900) });
        run(i * 600, T - 24000 - 1200 - i * 600, t => at(el, dw * (0.4 - i * 0.7) + innerWidth * 0.8 * t, y - Math.abs(Math.sin(t * 60)) * 2)); });
      const ptero = ART.storyPterosaur();
      for (let i = 0; i < 4; i++) { const py = innerHeight * rand(0.08, 0.3), el = picture(back(), 'ptero', ptero, innerWidth + 60, py, rand(60, 100));
        run(400 + i * 700, 4200, t => { at(el, innerWidth + 60 - (innerWidth + 120) * t, py + Math.sin(t * 8) * 20); el.style.scale = '-1 1'; if (t === 1) el.remove(); }); }
    });
    // After the bang: far off in the new sky a ring of dust gathers round a newborn star, and in
    // it the young Earth forms, glowing molten. A wandering world smashes into it, and the
    // splash flies off to become the Moon, which swings once round it before the sea rolls in.
    const ex = W * 0.74, ey = H * 0.24, es = Math.min(W, H) * 0.2, dw2 = Math.min(W * 0.42, 480);
    later(4000, () => {
      const disk = fx(back(), 'pdisk', { '--w': px(dw2), '--life': ms(2000) });
      disk.innerHTML = ART.storyDustDisk();
      at(disk, ex - dw2 / 2, ey - dw2 * 0.175);
      gather(back(), 50, ex, ey, 0, 1200, { c: () => pick(['#d89a5a', '#ffc87a', '#8a5a3a']), s: 4, life: 1200 });
    });
    later(4500, () => {
      const earth = fx(back(), 'pearth', { '--w': px(es), '--life': ms(2600) });
      earth.innerHTML = ART.storyMoltenEarth();
      at(earth, ex - es / 2, ey - es / 2);
      glow(back(), ex, ey, { c: 'rgba(255, 120, 40, .7)', s: es * 2.2, life: 3000, peak: 0.6 });
      // The impact: a smaller world streaks in and strikes it.
      const iw = es * 0.32, imp = fx(back(), 'pearth', { '--w': px(iw), '--life': ms(1200) });
      imp.innerHTML = ART.storyMoltenEarth();
      run(500, 800, t => at(imp, ex - es * 1.6 + es * 1.25 * t - iw / 2, ey - es * 0.9 + es * 0.6 * t - iw / 2));
      later(1300, () => {
        imp.remove();
        glow(back(), ex - es * 0.35, ey - es * 0.3, { c: 'rgba(255, 230, 160, .95)', s: es * 1.6, life: 700, peak: 0.9 });
        quake(6, 500);
        spray(back(), 40, () => { const a = rand(-2.6, -0.4), d = rand(40, es * 1.2);
          return { x: ex - es * 0.35, y: ey - es * 0.3, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(3, 7), c: pick(['#ffb03b', '#ff7a1a', '#ffe08a']), life: rand(600, 1100), g: 10, fall: true }; });
        const mw = es * 0.28, moon = fx(back(), 'pmoon', { '--w': px(mw) });
        moon.innerHTML = ART.storyMoon();
        run(100, 1500, t => {
          const a = -2.3 + t * 2 * Math.PI, r = es * (0.4 + 0.45 * Math.min(1, t * 3));
          at(moon, ex + Math.cos(a) * r - mw / 2, ey + Math.sin(a) * r * 0.5 - mw / 2);
          moon.style.opacity = Math.min(1, t * 6, (1 - t) * 4).toFixed(2);
          if (t === 1) moon.remove();
        });
      });
    });
    // Act 4: a plesiosaur glides through the ancient sea under the waves, rowing with its four
    // flippers, and lifts its long neck to look at the card as it passes.
    later(12200, () => {
      const pw = Math.min(W * 0.32, 400), py = H * 0.8, ples = fx(back(), 'pplesio', { '--w': px(pw) });
      ples.innerHTML = ART.storyPlesiosaur();
      ples.style.zIndex = 3;
      run(0, 5200, t => {
        const lift = Math.sin(Math.min(1, Math.max(0, (t - 0.35) / 0.3)) * Math.PI);
        at(ples, -pw + (W + pw) * t, py - pw * 0.24 + Math.sin(t * 14) * 6 - lift * H * 0.06);
        ples.style.rotate = (-lift * 8).toFixed(1) + 'deg';
        if (Math.random() < 0.15) bit(back(), -pw + (W + pw) * t + pw * 0.9, py - pw * 0.3, { s: rand(4, 8), c: 'rgba(220, 250, 255, .6)', dy: -rand(40, 90), life: 1400, g: 0, cls: 'bubble' });
        if (t === 1) ples.remove();
      });
    });
    // As the cells gather, the first fish heaves itself out of the shallows onto the shore on its
    // stubby fins, looks about, and flops on, the first creature ever to walk on land.
    later(16400, () => {
      // It crawls up the shore of the nearest volcano island, out of the far sea.
      const v = volcanoes[0], fw = Math.min(W * 0.09, 110), fy = horizon - fw * 0.28, fish = fx(back(), 'pfish', { '--w': px(fw) });
      fish.innerHTML = ART.storyFirstFish();
      const x0 = v.x - v.w * 0.62;
      run(0, 2400, t => {
        const step = Math.floor(t * 8) + Math.min(1, (t * 8 % 1) * 2);
        at(fish, x0 + step * fw * 0.14, fy - step * v.w * 0.006 + (t < 0.2 ? (0.2 - t) * fw * 1.2 : 0) - Math.abs(Math.sin(t * 8 * Math.PI)) * 3);
        fish.style.opacity = Math.min(1, t * 6).toFixed(2);
      });
      later(2400, () => { fish.classList.add('gone'); spray(back(), 6, () => ({ x: x0 + fw * 1.6, y: fy - v.w * 0.05, dx: rand(-20, 20), dy: -rand(20, 50), s: rand(3, 5), c: '#dff6ff', life: 600, fall: true, g: 4 })); });
      later(3400, () => fish.remove());
    });
    // During the title, a shower of meteors streaks down the sky and splashes into the sea.
    for (let i = 0; i < 9; i++) later(19200 + i * 520, () => {
      const len = rand(120, 200), mx = rand(W * 0.15, W * 1.05), my = rand(-40, H * 0.1), met = fx(back(), 'pmeteor');
      met.innerHTML = ART.storyMeteor(len, len * 0.11);
      met.style.width = px(len);
      met.style.rotate = '-34deg';
      const fall = H * 0.62 - my, dx = -fall * 0.68;
      run(0, 900, t => {
        at(met, mx + dx * t, my + fall * t);
        if (t === 1) {
          met.remove();
          glow(back(), mx + dx, H * 0.62, { c: 'rgba(255, 200, 120, .8)', s: 160, life: 600, peak: 0.8 });
          spray(back(), 10, () => ({ x: mx + dx, y: H * 0.62, dx: rand(-50, 50), dy: -rand(40, 120), s: rand(3, 5), c: '#dff6ff', life: 700, fall: true, g: 4 }));
        }
      });
    });
    // In the first dawn a tyrannosaur climbs onto a crag and roars at the rising sun; a
    // stegosaurus plods along the near shore, and giant dragonflies dart over the ferns.
    later(24400, () => {
      const rw = Math.min(W * 0.24, 300), rx = c.x < W / 2 ? rw * 0.02 : W - rw * 1.02;   // across from the sauropod
      const rex = fx(back(), 'prex', { '--w': px(rw), '--life': ms(T - 24400 - 1300) });
      rex.innerHTML = ART.storyRex();
      at(rex, rx, H * 0.62 - rw * 0.8);
      if (rx > W / 2) rex.style.scale = '-1 1';   // it faces the sun, in the middle
      for (const when of [1400, 3200]) later(when, () => {
        rex.classList.remove('roar'); void rex.offsetWidth; rex.classList.add('roar');
        quake(7, 900);
        ring(back(), rx + rw * (rx > W / 2 ? 0.15 : 0.85), H * 0.62 - rw * 0.55, { c: 'rgba(255, 220, 180, .6)', to: 8, life: 900, w: 3 });
      });
      const sw2 = Math.min(W * 0.2, 240), stego = fx(back(), 'pstego', { '--w': px(sw2) });
      stego.innerHTML = ART.storyStego();
      stego.style.zIndex = 3;
      run(300, T - 24400 - 1500, t => {
        at(stego, W + sw2 * 0.1 - (W + sw2 * 1.2) * t, H - sw2 * 0.64 - Math.abs(Math.sin(t * 50)) * 2);
        stego.style.opacity = Math.min(1, t * 12, (1 - t) * 12).toFixed(2);
      });
      stego.style.scale = '-1 1';
      // In the ferns at the card's foot, a nest of eggs hatches one by one.
      const nw = Math.min(W * 0.16, 190), nest = fx(back(), 'pnest', { '--w': px(nw), '--life': ms(T - 24400 - 1300) });
      nest.innerHTML = ART.storyNest();
      at(nest, c.x - c.width * 0.3 - nw / 2, H - nw * 0.62);
      nest.style.zIndex = 4;
      later(1800, () => nest.classList.add('hatch'));
      for (let i = 0; i < 5; i++) later(1800 + i * 380, () => spray(back(), 5, () => ({ x: c.x - c.width * 0.3 - nw * 0.2 + i * nw * 0.1, y: H - nw * 0.3, dx: rand(-30, 30), dy: -rand(20, 60),
        s: rand(4, 7), c: '#f4ecd8', life: 700, fall: true, spin: rand(-300, 300), g: 0, shape: 'sshard', cls: 'inked' })));
      // A huge sauropod leans its long neck in from the edge of the page, chewing a fern, and
      // blinks at the card with a big, kind eye.
      const shw = Math.min(W * 0.34, 420), side = c.x < W / 2 ? 1 : -1;
      const sauro = fx(back(), 'psauro', { '--w': px(shw), '--life': ms(T - 24400 - 1300), '--from': px(side * shw * 0.8) });
      sauro.innerHTML = ART.storySauropodHead();
      at(sauro, side > 0 ? W - shw : 0, Math.max(0, c.top - shw * 0.3));
      if (side < 0) sauro.style.scale = '-1 1';
      sauro.style.zIndex = 2;
      // And beside the nest the very first flower opens, petal by petal.
      later(2800, () => {
        const fw = Math.min(70, W * 0.05), flower = fx(back(), 'pflower', { '--w': px(fw), '--life': ms(T - 24400 - 2800 - 1300) });
        flower.innerHTML = ART.storyMagnolia();
        at(flower, c.x + c.width * 0.05 - fw / 2, H - fw * 1.3);
        flower.style.zIndex = 4;
        later(1200, () => glow(back(), c.x + c.width * 0.05, H - fw * 0.8, { c: 'rgba(255, 220, 235, .8)', s: fw * 3, life: 1600, peak: 0.7 }));
      });
      const fly = ART.storyDragonfly();
      for (let i = 0; i < 6; i++) later(600 + i * 400, () => {
        const fw = rand(50, 80), el = fx(back(), 'pfly', { '--w': px(fw) }), y0 = H * rand(0.5, 0.8), dir = i % 2 ? 1 : -1, ph = rand(0, 6);
        el.innerHTML = fly;
        el.style.zIndex = 4;
        if (dir < 0) el.style.scale = '-1 1';
        run(0, 3000, t => {
          const x = dir > 0 ? -fw + (W + fw * 2) * t : W + fw - (W + fw * 2) * t;
          at(el, x, y0 + Math.sin(t * 9 + ph) * 40 + (Math.sin(t * 31) > 0.9 ? -10 : 0));
          if (t === 1) el.remove();
        });
      });
    });
  },

  // Immortal (64.6 s): the phoenix, in six acts. Act 1: darkness, rising embers, the card glows
  // with heat. Act 2: time itself: an hourglass stands beside the card and a tree beside it goes
  // through the seasons (blossom, summer, autumn, snow) as the sand runs and the card fades with
  // the years; the last grain falls, the glass shatters and the spilled years catch fire in a
  // ring round the card. Act 3: in the embers a heart beats. Act 4: rebirth: a flash, the card returns, and a giant
  // phoenix rises out of it, wings wider than the screen, and screams; it shrinks, circles the
  // card trailing fire and lands on top of it, wings spread. Act 5: "IMMORTAL". Act 6: the egg hatches.
  // Also: bronze braziers light outward, the moon runs through its phases over a crumbling king's
  // statue, star trails wheel, an ember heart beats, fire flowers bloom, an ouroboros turns, and a
  // phoenix chick hatches: cheep!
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
    // Act 1: the card stands in an ancient fire temple. Bronze braziers either side of it catch
    // light one after another, from the card outwards, each with a burst of sparks.
    const bzw = Math.min(64, W * 0.05);
    [[-1, 0.9, 600], [1, 0.9, 1100], [-1, 2.3, 1700], [1, 2.3, 2200]].forEach(([side, out, when]) => {
      const x = c.x + side * (c.width / 2 + bzw * out), y = H * 0.94 - bzw * 1.83;
      if (x < bzw / 2 || x > W - bzw / 2) return;
      const bz = fx(back(), 'ibrazier', { '--w': px(bzw), '--life': ms(5000) });
      bz.innerHTML = ART.storyBrazier();
      at(bz, x - bzw / 2, y);
      bz.style.zIndex = 2;
      later(when, () => {
        bz.classList.add('lit');
        glow(back(), x, y + bzw * 0.4, { c: 'rgba(255, 140, 50, .8)', s: bzw * 4, life: 4400 - when, peak: 0.7 });
        spray(back(), 14, () => ({ x, y: y + bzw * 0.4, dx: rand(-40, 40), dy: -rand(60, 160), s: rand(2, 4), c: pick(['#ffb03b', '#ffe08a']), life: rand(700, 1100), g: 8 }));
      });
    });
    // Act 2: as the seasons turn, the Moon passes through its phases across the sky, new to full
    // to new, a month for every grain of sand.
    for (let k = 0; k < 9; k++) later(4900 + k * 850, () => {
      const u = k / 8, mw = Math.min(54, W * 0.04), x = W * (0.12 + 0.76 * u), y = H * (0.2 - Math.sin(u * Math.PI) * 0.1);
      const phase = fx(back(), 'imoon', { '--w': px(mw), '--life': ms(1600) });
      phase.innerHTML = ART.storyMoon() + '<i style="--k:' + ((u < 0.5 ? -1 : 1) * Math.sin(u * Math.PI)).toFixed(2) + '"></i>';   // the shadow slides off and back on
      at(phase, x - mw / 2, y - mw / 2);
    });
    // Beside the hourglass the statue of an old king watches the years go by; through the
    // seasons it cracks and crumbles, piece by piece, to rubble. The card does not.
    const kw = Math.min(96, W * 0.07), kx = Math.min(W - kw * 0.6, c.right + kw * 0.7), ky = H * 0.95 - kw * 2.2;
    later(4600, () => {
      const king = fx(back(), 'iking', { '--w': px(kw), '--life': ms(13000 - 4600) });
      king.innerHTML = ART.storyKingStatue();
      at(king, kx - kw / 2, ky);
      king.style.zIndex = 3;
      later(3000, () => king.classList.add('aged'));
      for (let i = 0; i < 5; i++) later(5000 + i * 1300, () => {
        king.classList.add('k' + i);
        spray(back(), 10, () => ({ x: kx + rand(-kw / 3, kw / 3), y: ky + kw * (0.5 + i * 0.35), dx: rand(-50, 50), dy: rand(20, 80), s: rand(4, 8), c: '#b8b0a0', spin: rand(-400, 400), life: 900, fall: true, g: 0, s0: 1, cls: 'rock' }));
        spray(back(), 4, () => ({ x: kx, y: H * 0.94, dx: rand(-60, 60), dy: -rand(10, 40), s: rand(20, 34), c: 'rgba(180, 170, 150, .4)', life: 1200, g: 0, cls: 'puffball' }));
      });
    });
    // Night falls for the heartbeat: star trails wheel slowly round the sky, centuries passing.
    later(12800, () => {
      const sw = Math.hypot(W, H) * 1.2, trails = fx(back(), 'itrails', { '--w': px(sw), '--life': ms(3400) });
      trails.innerHTML = ART.storyStarTrails();
      at(trails, c.x - sw / 2, c.y - sw / 2);
    });
    // Act 3: in the ashes a heart of embers appears, and beats with the heartbeat, glowing
    // brighter each time, until the rebirth bursts out of it.
    later(13200, () => {
      const hw = Math.min(110, c.width * 0.3), heart = fx(front(), 'iheart', { '--w': px(hw), '--life': ms(2900) });
      heart.innerHTML = ART.storyEmberHeart();
      at(heart, c.x - hw / 2, c.y - hw * 0.45);
      for (const when of [200, 1100, 1800, 2350]) later(when, () => { heart.classList.remove('beat'); void heart.offsetWidth; heart.classList.add('beat'); });
    });
    // Where the phoenix's burning feathers land, flowers of fire spring up all along the foot of
    // the page and open, swaying in the heat.
    const flower = ART.storyFireFlower();
    for (let i = 0; i < 12; i++) later(17600 + i * 260, () => {
      const fw = Math.min(56, W * 0.04) * rand(0.8, 1.2), x = W * (i + 0.5) / 12 + rand(-20, 20);
      const el = fx(back(), 'iflower', { '--w': px(fw), '--life': ms(T - 17600 - i * 260 - 1600) });
      el.innerHTML = flower;
      at(el, x - fw / 2, H - fw * 1.75);
      el.style.zIndex = 3;
      bit(back(), x, H - fw * 1.1, { s: 22, c: '#ffb03b', life: 500, g: 0, cls: 'pop' });
    });
    // Act 5: as the title lands, the ouroboros, the serpent of fire that eats its own tail,
    // curls into a ring round the card and turns, its scales glowing in a wave.
    later(22800, () => {
      const c2 = cardCenter(), ow = Math.min(Math.max(W, H) * 0.95, Math.hypot(c2.width, c2.height) * 1.5);
      const snake = fx(back(), 'iouro', { '--w': px(ow), '--life': ms(26900 - 22800 - 400) });
      snake.innerHTML = ART.storyOuroboros();
      at(snake, c2.x - ow / 2, c2.y - ow / 2);
      glow(back(), c2.x, c2.y, { c: 'rgba(255, 140, 40, .6)', s: ow * 1.1, life: 3800, peak: 0.5 });
    });
    // Closing act: out of the hatched egg pops a phoenix chick. It shakes off the shell, flaps
    // its stubby wings, hops about on top of the card, and gives a tiny fiery cheep.
    later(29700, () => {
      const c2 = cardCenter(), cw = Math.min(90, c2.width * 0.22);
      const chick = fx(front(), 'ichick', { '--w': px(cw), '--life': ms(T - 29700 - 900) });
      chick.innerHTML = ART.storyPhoenixChick();
      run(0, T - 29700 - 900, t => {
        const hop = Math.abs(Math.sin(t * 9 * Math.PI)) * cw * 0.25 * (t > 0.2 ? 1 : 0);
        at(chick, c2.x - cw / 2 + Math.sin(t * 3 * Math.PI) * c2.width * 0.25 * Math.min(1, t * 3), c2.top - cw * 1.25 - hop - (1 - Math.min(1, t * 6)) * -cw * 0.4);
      });
      for (const when of [900, 2000]) later(when, () => spray(front(), 10, () => ({ x: c2.x, y: c2.top - cw, dx: rand(-60, 60), dy: -rand(40, 120), s: rand(2, 4), c: pick(['#ffb03b', '#ffe08a']), life: 800, g: 8 })));
      // Its first word, in a speech bubble.
      later(1400, () => {
        const r = chick.getBoundingClientRect(), b = picture(front(), 'speech', ART.storySpeech(), r.right + 40, r.top - 10, 80, { '--life': ms(1400) });
        b.appendChild(document.createElement('b')).textContent = 'cheep!';
      });
    });
  },
  // Mythic (69 s): the gods themselves, in seven acts (act 7: the hand from the clouds).
  //   1. The storm: black sky, driving rain, seven lightning strikes on the card.
  //   2. Heaven breaks: a beam of light, a halo, a rainbow aurora and a choir.
  //   3. The pantheon: the zodiac turns, and a light for every tier below spirals into the card.
  //   4. Ascension: the card rises on wings while fireworks fill the sky, and a golden chariot
  //      drawn by winged horses races across the sky and back.
  //   5. The title: "MYTHIC", 1 in 50,000,000, confetti and fireworks everywhere.
  //   6. Peace: golden light settles and everything fades.
  // Also: a storm god's face blows the clouds, Olympus appears with hippocamps in the sea, zodiac
  // star beasts, three muses, a griffin, six Olympians, the Fates, Pegasus landing, an owl and a
  // laurel.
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
    // Act 3: the zodiac, and one light for every tier below Mythic, worst first.
    later(10500, () => {
      runeCircle('#ffe9a8', Math.min(1300, innerWidth * 2), ZODIAC, 0.9, (T - 11200) / 1000);
      runeCircle('#ffffff', Math.min(760, innerWidth * 1.2), RUNES, 0.6, (T - 11600) / 1000, 300)
        .querySelector('svg').style.animation = 'turn 9s linear infinite reverse';
      const all = [...BAD_TIERS].reverse().concat(TIERS.slice(0, TIERS.indexOf('Mythic')));
      const gap = 4800 / all.length;   // they all arrive within 4.8 s, however many tiers there are
      all.forEach((tier, i) => {
        const a = (i / all.length) * 2 * Math.PI, d = Math.max(innerWidth, innerHeight) * 0.6;
        bit(back(), c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, { s: 14, c: colorOf(tier), dx: -Math.cos(a) * d, dy: -Math.sin(a) * d,
            life: 1500, delay: i * gap, s0: 1, s1: 0.2, g: 16, cls: 'inward' });
        later(i * gap + 1450, () => glow(back(), c.x, c.y, { c: colorOf(tier), s: 260, life: 500 }));
      });
      later(4800 + 1500, () => { glow(back(), c.x, c.y, { c: '#fff', s: c.width * 1.8, life: 1000, peak: 0.9 }); move('gleam 1.6s ease-out'); quake(8, 900); });
    });
    // Act 4: ascension.
    later(16500, () => {
      move('exalt 11s ease-in-out');
      wings('rainbow', T - 17300, '#fff6f0', true);
      rays(back(), c.x, c.y, { c: 'rgba(255, 255, 255, .35)', size: 2600, life: T - 17200, spin: 60, cls: 'rainbow' });
      for (let i = 0; i < 9; i++) {
        firework(rand(innerWidth * 0.1, innerWidth * 0.9), rand(innerHeight * 0.08, innerHeight * 0.45), 'rainbow', 60, 220, 600 + i * 520);
      }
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
    // During the ascension, a golden chariot drawn by winged horses races across the sky on a cloud,
    // trailing sparks, and circles back the other way higher up.
    later(16800, () => {
      const cw = Math.min(380, innerWidth * 0.3), ch = picture(back(), 'chariot', ART.storyChariot(), -cw, innerHeight * 0.3, cw, { '--life': ms(4200) });
      run(0, 4200, t => {
        const back2 = t > 0.5, u = back2 ? (t - 0.5) * 2 : t * 2, x = back2 ? innerWidth + cw / 2 - (innerWidth + cw) * u : -cw / 2 + (innerWidth + cw) * u, y = innerHeight * (back2 ? 0.12 : 0.3) + Math.sin(u * 6) * 12;
        at(ch, x, y); ch.style.scale = back2 ? '-1 1' : '1 1';
        if (Math.random() < 0.4) bit(back(), x - (back2 ? -1 : 1) * cw * 0.4, y + cw * 0.15, { c: pick(['#ffe08a', '#fff2d6']), s: rand(3, 5), dy: rand(20, 60), dx: (back2 ? 1 : -1) * rand(20, 60), life: 900, g: 8 });
        if (t === 1) ch.remove();
      });
    });
    const H = innerHeight;
    // Act 1: in the storm clouds a great scowling face of the storm god forms, thunderbolt raised.
    // Its eyes flash with every lightning strike, and it blows a gale before heaven breaks.
    const sfw = Math.min(W * 0.6, 620), face = fx(back(), 'mstormface', { '--w': px(sfw), '--life': ms(5600 - 700) });
    face.innerHTML = ART.storyStormFace();
    at(face, c.x - sfw / 2, -sfw * 0.12);
    MYTHIC_STRIKES.forEach(when => later(when + 400, () => { face.classList.remove('flash'); void face.offsetWidth; face.classList.add('flash'); }));
    later(4400, () => {
      face.classList.add('blow');
      spray(back(), 40, () => ({ x: c.x, y: sfw * 0.55, dx: rand(-W * 0.4, W * 0.4), dy: rand(H * 0.2, H * 0.6), s: rand(14, 30), c: 'rgba(200, 210, 240, .3)', life: rand(700, 1100), g: 0, cls: 'puffball' }));
    });
    // Act 2: far behind the temple, Mount Olympus rises out of golden cloud, temples on its slopes.
    later(5800, () => {
      const ow = Math.min(W * 1.1, 1300), oly = fx(back(), 'molympus', { '--w': px(ow), '--life': ms(16500 - 5800) });
      oly.innerHTML = ART.storyOlympus();
      at(oly, c.x - ow / 2, H - ow * 0.6);
      const sky = [...back().querySelectorAll('.zsky')].pop();   // just in front of the painted sky, behind everything else
      if (sky) { sky.after(oly); oly.style.zIndex = getComputedStyle(sky).zIndex; }
    });
    // Hippocamps, the sea horses of the gods, leap through the golden clouds as heaven opens.
    for (let i = 0; i < 4; i++) later(6600 + i * 700, () => {
      const hw = Math.min(W * 0.13, 170), hip = fx(back(), 'mhippo', { '--w': px(hw), '--life': ms(2600) });
      hip.innerHTML = ART.storyHippocamp();
      const fromLeft = i % 2 === 0, y0 = H * 0.86 - hw * 0.4;
      run(0, 2600, t => {
        at(hip, fromLeft ? -hw + (W + hw) * t : W - (W + hw) * t, y0 - Math.sin(t * Math.PI * 2) * hw * 0.5);
        hip.style.rotate = (Math.cos(t * Math.PI * 2) * -18 * (fromLeft ? 1 : -1)).toFixed(1) + 'deg';
      });
      if (!fromLeft) hip.style.scale = '-1 1';
    });
    // Act 3: the zodiac's beasts come alive in stars: the lion, ram, fish, bull and scorpion leap
    // across the sky, their star knots twinkling.
    ['lion', 'ram', 'fish', 'bull', 'scorpion'].forEach((kind, i) => later(10800 + i * 1000, () => {
      const bw = Math.min(W * 0.2, 240), beast = fx(back(), 'mstarbeast', { '--w': px(bw), '--life': ms(4200) });
      beast.innerHTML = ART.storyStarBeast(kind);
      const left = i % 2 === 0, y0 = H * (0.1 + (i % 3) * 0.13);
      run(0, 4200, t => at(beast, left ? -bw + (W * 0.42) * t : W - (W * 0.42) * t, y0 - Math.sin(t * Math.PI) * H * 0.08));
      if (!left) beast.style.scale = '-1 1';
    }));
    // Act 5: as the title lands, the Olympians appear on their cloud thrones either side of the
    // card, Zeus nearest, and raise what they hold to hail the card.
    const gods = ['zeus', 'poseidon', 'athena', 'apollo', 'artemis', 'hermes'];
    later(22400, () => {
      const c2 = cardCenter(), gw = Math.min(130, (c2.left - 10) / 3.1, (W - c2.right - 10) / 3.1);
      if (gw < 50) return;   // no room beside the card on a narrow screen
      gods.forEach((kind, i) => later(i * 260, () => {
        const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), x = side < 0 ? c2.left - gw * (1.05 + k * 1.02) : c2.right + gw * (0.05 + k * 1.02);
        const god = fx(back(), 'mgod', { '--w': px(gw), '--life': ms(T - 22400 - i * 260 - 1400) });
        god.innerHTML = ART.storyOlympian(kind);
        at(god, x, c2.y - gw * 0.4 - k * gw * 0.35);
        if (side < 0) god.style.scale = '-1 1';
        later(1600 + i * 180, () => {
          god.classList.add('hail');
          glow(back(), x + gw / 2, c2.y - k * gw * 0.35, { c: 'rgba(255, 240, 200, .7)', s: gw * 2.4, life: 1600, peak: 0.6 });
        });
      }));
    });
    // During the ascension three muses drift in on little clouds along the top and sing the card
    // upwards, notes rising from their lyre, flute and scroll.
    ['lyre', 'flute', 'scroll'].forEach((kind, i) => later(16700 + i * 400, () => {
      const mw = Math.min(W * 0.08, 100), x = W * (0.2 + i * 0.3) - mw / 2, y = H * 0.04 + (i === 1 ? 0 : mw * 0.25);
      const muse = fx(back(), 'mmuse', { '--w': px(mw), '--life': ms(4400 - i * 400) });
      muse.innerHTML = ART.storyMuse(kind);
      at(muse, x, y);
      for (let k = 0; k < 5; k++) later(600 + k * 700, () => bit(back(), x + mw * 0.8, y + mw * 0.5, { shape: pick(['snote', 'snotes']), cls: 'inked', c: '#ffe08a', s: 16, dx: rand(-20, 30), dy: -rand(40, 90), life: 1600, g: 0 }));
    }));
    // During the ascension a griffin flies up past the card, wings beating, and wheels away.
    later(17400, () => {
      const gw = Math.min(W * 0.22, 260), gr = fx(back(), 'mgriffin', { '--w': px(gw), '--life': ms(4600) });
      gr.innerHTML = ART.storyGriffin();
      const fromLeft = c.x > W / 2;
      run(0, 4600, t => at(gr, fromLeft ? -gw + (W * 0.5) * t : W - (W * 0.5) * t, H * 0.8 - t * H * 0.75 + Math.sin(t * 10) * 10));
      if (!fromLeft) gr.style.scale = '-1 1';
      // It drops golden feathers as it passes over the card.
      for (let k = 0; k < 5; k++) later(1600 + k * 260, () => { const r = gr.getBoundingClientRect();
        bit(back(), r.left + r.width / 2, r.top + r.height / 2, { shape: 'feather', cls: 'inked', c: '#ffd86b', s: 18, dx: rand(-40, 40), dy: rand(60, 140), spin: rand(-200, 200), life: 2200, g: 0 }); });
    });
    // Act 6: peace. The three Fates sit at the foot of the page and spin this card's thread: it
    // glows gold, is measured, and Atropos lowers her shears without cutting it.
    later(26800, () => {
      const fw = Math.min(W * 0.26, 320), fates = fx(back(), 'mfates', { '--w': px(fw), '--life': ms(T - 26800 - 1400) });
      fates.innerHTML = ART.storyFates();
      at(fates, c.x < W / 2 ? W - fw * 1.02 : fw * 0.02, H - fw * 0.68);
      later(1800, () => { fates.classList.add('spare'); glow(back(), (c.x < W / 2 ? W - fw * 0.5 : fw * 0.5), H - fw * 0.28, { c: 'rgba(255, 216, 107, .7)', s: fw * 1.4, life: 1800, peak: 0.6 }); });
    });
    // And Pegasus glides down to land beside the card, folds its wings and stands guard.
    later(27400, () => {
      const c2 = cardCenter(), pw = Math.min(W * 0.2, 240), side = c.x < W / 2 ? 1 : -1;
      const peg = fx(back(), 'pegasus mpegasus', { '--w': px(pw), '--life': ms(T - 27400 - 1200) });
      peg.innerHTML = ART.storyPegasus();
      const x1 = side > 0 ? Math.min(W - pw, c2.right + 10) : Math.max(0, c2.left - pw - 10), y1 = c2.bottom - pw * 0.62;
      run(0, 1800, t => { const e = 1 - (1 - t) * (1 - t); at(peg, x1 + side * (1 - e) * W * 0.3, y1 - (1 - e) * H * 0.4); if (t === 1) peg.classList.add('perched'); });
      if (side < 0) peg.style.scale = '-1 1';
    });
    // Athena's owl flies in from her throne and perches on the corner of the card, blinking.
    later(29800, () => {
      const c2 = cardCenter(), ow = Math.min(64, c2.width * 0.16), owl = fx(front(), 'mowl', { '--w': px(ow), '--life': ms(T - 29800 - 900) });
      owl.innerHTML = ART.storyLittleOwl();
      const x1 = c2.right - ow * 1.1, y1 = c2.top - ow * 1.05;
      run(0, 1400, t => { const e = 1 - (1 - t) * (1 - t); at(owl, x1 + (1 - e) * W * 0.25, y1 - (1 - e) * H * 0.3 - Math.sin(t * Math.PI) * 30); if (t === 1) owl.classList.add('perched'); });
    });
    // Closing act: after the touch, a golden laurel wreath settles on top of the card.
    later(31200, () => {
      const c2 = cardCenter(), lw = Math.min(c2.width * 0.7, 300), wreath = fx(front(), 'mlaurel', { '--w': px(lw), '--life': ms(T - 31200 - 900) });
      wreath.innerHTML = ART.storyLaurel();
      at(wreath, c2.x - lw / 2, c2.top - lw * 0.42);
      later(900, () => {
        ring(front(), c2.x, c2.top, { c: '#ffe08a', to: 10, life: 900, w: 4 });
        spray(front(), 24, () => ({ x: c2.x + rand(-lw / 2, lw / 2), y: c2.top, dx: rand(-40, 40), dy: -rand(30, 90), s: rand(2, 4), c: '#ffe08a', life: 900, g: 8 }));
      });
    });
  },

  // Transcendent (77.6 s): beyond, in six acts. Act 1: stillness, deep indigo, and everything
  // starts to float upwards: great islands drift up past the card. Act 2: roots of light spread
  // under the card and a world tree grows up from behind it, bough by bough. Act 3: a light opens
  // at every bough tip, one for each tier below, worst first, until the crown glows like a tree
  // of lanterns; luminous leaves drift down. Act 4: the lights let go and stream into the card,
  // the tree blossoms white and the card lifts. Act 5: white light, "TRANSCENDENT", and a mandala
  // of light unfolds behind the tree, its rings turning.
  // Act 6: the portal.
  // Also: a cairn and prayer flags, paper cranes, a whale of light, bubble worlds, moths, wind
  // chimes, a monk, a pagoda, koi, a light dragon, a lotus, swans, a hummingbird, a temple bell,
  // incense, sky lanterns, a third eye, and a stair of light climbed by a spirit deer.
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
    // As the white light comes, a mandala of light unfolds behind the tree, its rings turning.
    later(27000, () => { const m = picture(back(), 'mandala', ART.storyMandala(), c.x, c.y, Math.min(Math.max(innerWidth, innerHeight) * 0.9, 900), { '--life': ms(T - 27000 - 1600) }); m.parentNode.prepend(m); });   // behind the tree
    const W = innerWidth;
    // Act 1: a flock of paper cranes folds itself out of the stillness and flies up across the
    // sky in a long, loose V.
    const crane = ART.storyPaperCrane();
    for (let i = 0; i < 12; i++) later(800 + i * 160, () => {
      const cw = Math.min(70, W * 0.05) * (1 - Math.abs(i - 5.5) * 0.04), el = fx(back(), 'tcrane', { '--w': px(cw), '--life': ms(5600) });
      el.innerHTML = crane;
      const lag = Math.abs(i - 5.5) * 0.05, y0 = H * 0.7 + Math.abs(i - 5.5) * cw * 0.6, x0 = W * 0.1 + (i - 5.5) * cw * 0.9;
      run(0, 5600, t => at(el, x0 + t * W * 0.8, y0 - (t - lag) * H * 0.75 + Math.sin(t * 8 + i) * 6));
    });
    // A great whale of light swims slowly across the sky above the drifting islands, its star
    // freckles twinkling, and sings.
    later(2000, () => {
      const ww = Math.min(W * 0.5, 620), whale = fx(back(), 'twhale', { '--w': px(ww), '--life': ms(12000) });
      whale.innerHTML = ART.storyLightWhale();
      run(0, 12000, t => { at(whale, W + ww * 0.1 - (W + ww * 1.2) * t, H * 0.08 + Math.sin(t * 5) * H * 0.03); whale.style.rotate = (Math.cos(t * 5) * 3).toFixed(2) + 'deg'; });
      for (let k = 0; k < 3; k++) later(2500 + k * 3200, () => { const r = whale.getBoundingClientRect(); ring(back(), r.left + r.width * 0.15, r.top + r.height * 0.5, { c: 'rgba(230, 220, 255, .6)', to: 6, life: 1600, w: 2 }); });
      // Between songs it blows a spout of stars from its back.
      for (let k = 0; k < 2; k++) later(4200 + k * 3200, () => { const r = whale.getBoundingClientRect();
        spray(back(), 16, () => ({ x: r.left + r.width * 0.3, y: r.top + r.height * 0.2, dx: rand(-40, 40), dy: -rand(60, 140), s: rand(2, 4), c: '#fff6d8', life: 1000, g: 0 })); });
    });
    // On one of the islands' clouds a monk sits in meditation, rising slowly with everything else,
    // his halo breathing in and out.
    later(5000, () => {
      const mw = Math.min(W * 0.08, 110), side = c.x < W / 2 ? 1 : -1, x = side > 0 ? Math.min(W - mw * 1.1, c.right + mw * 0.6) : Math.max(mw * 0.1, c.left - mw * 1.6);
      const monk = fx(back(), 'tmonk', { '--w': px(mw), '--life': ms(10000) });
      monk.innerHTML = ART.storyMonk();
      run(0, 10000, t => at(monk, x, H * 0.8 - t * H * 0.55));
    });
    // In the stillness, a cairn of river stones balances itself at the foot of the page, stone by
    // stone, each settling with a little wobble.
    const cairnW = Math.min(70, W * 0.05), cairn = fx(back(), 'tcairn', { '--w': px(cairnW), '--life': ms(15000) });
    cairn.innerHTML = ART.storyCairn();
    at(cairn, c.left - cairnW * 1.8, H - cairnW * 2.2);   // beside the card, clear of the islands at the edges
    // Prayer flags are strung between the boughs as the tree spreads, fluttering in the wind.
    later(6600, () => [[0.08, 0.3, 0.46, 0.18], [0.54, 0.18, 0.92, 0.3]].forEach(([u0, v0, u1, v1], j) => {
      const fw = trw * (u1 - u0), el = fx(back(), 'tflags', { '--w': px(fw), '--life': ms(21400 - 6600 - j * 200) });
      el.innerHTML = ART.storyPrayerFlags();
      at(el, trl + trw * u0, trt + trh * Math.min(v0, v1));
      el.style.rotate = (Math.atan2((v1 - v0) * trh, fw) * 180 / Math.PI).toFixed(1) + 'deg';
    }));
    // Tiny worlds in soap bubbles float up past the card with the islands: a meadow cottage, a
    // snowy one, and a lighthouse in a little sea.
    for (let i = 0; i < 6; i++) later(2400 + i * 1500, () => {
      const bw = Math.min(90, W * 0.065) * rand(0.8, 1.2), x = (i % 2 ? rand(0.62, 0.9) : rand(0.1, 0.38)) * W, el = fx(back(), 'tbubble', { '--w': px(bw), '--life': ms(7600) });
      el.innerHTML = ART.storyBubbleWorld(i % 3);
      run(0, 8000, t => at(el, x + Math.sin(t * 7 + i) * 24, H + 10 - t * (H + bw * 1.5)));
    });
    // When the lights open, moths of light come to them and flutter round the crown.
    const moth = ART.storyLightMoth();
    later(7400, () => lights.forEach(({ el }, i) => { if (i % 4) return;
      const r = el.getBoundingClientRect(), mw = Math.min(40, W * 0.03), m = fx(back(), 'tmoth', { '--w': px(mw), '--life': ms(7600 - i * 20) });
      m.innerHTML = moth;
      const rx = rand(20, 50), ry = rand(14, 34), sp = rand(2.5, 4) * (i % 8 ? 1 : -1);
      run(0, 8000 - i * 20, t => at(m, r.left + r.width / 2 - mw / 2 + Math.cos(t * sp * Math.PI * 2 + i) * rx, r.top - mw / 2 + Math.sin(t * sp * Math.PI * 4 + i) * ry));
    }));
    // Wind chimes hang from three boughs; when the lights let go, the wind rings them.
    const chimes = [];
    later(9000, () => [0.22, 0.5, 0.78].forEach((u, j) => {
      const cw = Math.min(50, W * 0.035), el = fx(back(), 'tchime', { '--w': px(cw), '--life': ms(21400 - 9000) });
      el.innerHTML = ART.storyWindChime();
      at(el, trl + trw * u - cw / 2, trt + trh * (j === 1 ? 0.06 : 0.2));
      chimes.push(el);
    }));
    later(15200, () => chimes.forEach((el, j) => later(j * 300, () => el.classList.add('ring'))));
    // A pagoda on a cloud drifts up past the far side of the tree, its little bells swinging.
    later(10400, () => {
      const pw = Math.min(W * 0.09, 120), x = c.x < W / 2 ? W * 0.9 - pw / 2 : W * 0.1 - pw / 2;
      const pag = fx(back(), 'tpagoda', { '--w': px(pw), '--life': ms(9000) });
      pag.innerHTML = ART.storyPagoda();
      run(0, 9400, t => at(pag, x, H + 10 - t * (H + pw * 1.6)));
    });
    // Two koi of light, one gold and one rose, circle the card like yin and yang, round and round.
    later(9400, () => {
      const c2 = cardCenter(), kw = Math.min(110, c2.width * 0.3), rx = c2.width * 0.62, ry = c2.height * 0.62;
      ['#ffd27a', '#ff9ab0'].forEach((col, j) => {
        const koi = fx(back(), 'tkoi', { '--w': px(kw), '--life': ms(5200) });
        koi.innerHTML = ART.storyLightKoi(col);
        let lx = 0, ly = 0;
        run(0, 5600, t => {
          const a = t * Math.PI * 3 + j * Math.PI, x = c2.x + Math.cos(a) * rx, y = c2.y + Math.sin(a) * ry;
          at(koi, x - kw / 2, y - kw / 4);
          koi.style.rotate = (Math.atan2(y - ly, x - lx) * 180 / Math.PI + 180).toFixed(1) + 'deg';
          lx = x; ly = y;
        });
        // Where they turn, the air ripples as if it were water.
        for (let k = 0; k < 3; k++) later(900 + k * 1600 + j * 800, () => {
          const r = koi.getBoundingClientRect();
          ring(back(), r.left + r.width / 2, r.top + r.height / 2, { c: 'rgba(255, 240, 220, .55)', to: 5, life: 1200, w: 2 });
        });
      });
    });
    // Act 4: as the lights spiral in, a dragon of light winds up round the trunk from the roots
    // to the crown, a pearl before its mouth, and curls away into the sky.
    later(15400, () => {
      const dw = Math.min(W * 0.55, 640), dragon = fx(back(), 'tdragon', { '--w': px(dw), '--life': ms(5200) });
      dragon.innerHTML = ART.storyLightDragon();
      run(0, 5600, t => {
        const y = H * 1.05 - t * H * 1.3, x = c.x - dw * 0.15 + Math.sin(t * Math.PI * 3) * c.width * 0.6;
        at(dragon, x, y);
        dragon.style.rotate = (70 + Math.cos(t * Math.PI * 3) * 40).toFixed(1) + 'deg';   // head first, upwards
      });
    });
    // As the card lifts, a great lotus of light opens beneath it, ring after ring of petals.
    later(21600, () => {
      const c2 = cardCenter(), lw = Math.min(W * 0.9, c2.width * 2), lotus = fx(back(), 'tlotus', { '--w': px(lw), '--life': ms(27000 - 21600 - 400) });
      lotus.innerHTML = ART.storyLotus();
      at(lotus, c2.x - lw / 2, c2.bottom - lw * 0.38);
      later(2600, () => glow(back(), c2.x, c2.bottom, { c: 'rgba(255, 230, 250, .7)', s: lw, life: 2400, peak: 0.6 }));
    });
    // A hummingbird darts in to the opening lotus, hovers at each ring of petals and darts off.
    later(22400, () => {
      const c2 = cardCenter(), hw = Math.min(56, W * 0.04), bird = fx(front(), 'thum', { '--w': px(hw), '--life': ms(4200) });
      bird.innerHTML = ART.storyHummingbird();
      const stops = [[W + hw, c2.bottom - 40], [c2.right + hw * 0.4, c2.bottom - 10], [c2.x + c2.width * 0.3, c2.bottom + 20], [c2.left - hw * 1.4, c2.bottom - 4], [-hw * 2, c2.top]];
      run(0, 4600, t => {
        const f = t * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(f)), u = f - k, e = u < 0.3 ? u / 0.3 : 1;   // a dart, then a hover
        const [x0, y0] = stops[k], [x1, y1] = stops[k + 1];
        at(bird, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e + Math.sin(t * 60) * 2);
      });
    });
    // A pair of swans of light glides across under the rising card, wings arched.
    for (let j = 0; j < 2; j++) later(22000 + j * 500, () => {
      const sw = Math.min(W * 0.11, 140), el = fx(back(), 'tswan', { '--w': px(sw), '--life': ms(4600) });
      el.innerHTML = ART.storyLightSwan();
      run(0, 5000, t => at(el, -sw + (W + sw * 2) * t - j * sw * 0.8, H * (0.62 + j * 0.06) + Math.sin(t * 6) * 10));
      el.style.scale = '-1 1';   // swimming left to right, beak first
    });
    // A great temple bell hangs beside the lotus; as the white light comes the striker swings and
    // the bell booms three times, rings of sound spreading over the page.
    later(24600, () => {
      const c2 = cardCenter(), bw = Math.min(W * 0.11, 150), side = c.x < W / 2 ? 1 : -1;
      const x = side > 0 ? Math.min(W - bw * 1.05, c2.right + bw * 0.3) : Math.max(bw * 0.05, c2.left - bw * 1.3), y = H - bw * 1.2;
      const bell = fx(back(), 'tbell', { '--w': px(bw), '--life': ms(32000 - 24600) });
      bell.innerHTML = ART.storyTempleBell();
      at(bell, x, y);
      if (side < 0) bell.style.scale = '-1 1';
      [2200, 3600, 5000].forEach(when => later(when, () => {
        bell.classList.remove('strike'); void bell.offsetWidth; bell.classList.add('strike');
        later(250, () => ring(back(), x + bw / 2, y + bw * 0.5, { c: 'rgba(255, 220, 160, .7)', to: 12, life: 1800, w: 3 }));
      }));
    });
    // Beside the bell an incense burner smokes, the smoke curling up in slow ribbons.
    later(25000, () => {
      const c2 = cardCenter(), iw = Math.min(56, W * 0.04), side = c.x < W / 2 ? -1 : 1;
      const x = side > 0 ? Math.min(W - iw * 1.2, c2.right + iw * 0.4) : Math.max(iw * 0.2, c2.left - iw * 1.4);
      const burner = fx(back(), 'tincense', { '--w': px(iw), '--life': ms(32000 - 25000) });
      burner.innerHTML = ART.storyIncenseBurner();
      at(burner, x, H - iw * 1.65);
    });
    // When the title fades, a third eye of light opens over the card, looks, and closes again.
    later(29800, () => {
      const c2 = cardCenter(), ew = Math.min(c2.width * 0.8, 260), eye = fx(front(), 'teye', { '--w': px(ew), '--life': ms(2200) });
      eye.innerHTML = ART.storyThirdEye();
      at(eye, c2.x - ew / 2, Math.max(4, c2.top - ew * 0.66));
      later(600, () => {
        glow(back(), c2.x, c2.top - ew * 0.3, { c: 'rgba(200, 180, 255, .7)', s: ew * 2, life: 1800, peak: 0.6 });
        spray(front(), 30, () => { const a = rand(0, 2 * Math.PI); return { x: c2.x, y: c2.top - ew * 0.33, dx: Math.cos(a) * rand(60, 200), dy: Math.sin(a) * rand(40, 140), s: rand(2, 4), c: pick(['#fff3c8', '#c8b4ff']), life: 1000, g: 0 }; });
      });
    });
    // Act 5: with the title, sky lanterns rise from the foot of the page, one for every tier
    // above Legendary, glowing amber, and drift away up into the light.
    const lantern = ART.storySkyLantern();
    for (let i = 0; i < 18; i++) later(27400 + i * 220, () => {
      const lw = Math.min(44, W * 0.03) * rand(0.8, 1.2), x = rand(0.04, 0.96) * W, el = fx(back(), 'tlantern', { '--w': px(lw), '--life': ms(4200) });
      el.innerHTML = lantern;
      const drift = rand(-60, 60);
      run(0, 4600, t => at(el, x + drift * t + Math.sin(t * 6 + i) * 8, H + 10 - t * H * 0.95));
    });
    // Closing act: out of the portal a stair of light climbs away into the sky to a gate of
    // light, and a spirit deer steps out and stands beside the card, its antlers hung with lights.
    later(33600, () => {
      // It climbs from the foot of the page on the far side from the deer, up into the sky.
      const c2 = cardCenter(), sw = Math.min(H * 0.46, (W - c2.width) / 2 - 20), side = c.x < W / 2 ? -1 : 1;
      if (sw < 80) return;
      const sx = side > 0 ? W - sw * 1.05 : sw * 0.05, stair = fx(back(), 'tstair', { '--w': px(sw), '--life': ms(T - 33600 - 1200) });
      stair.innerHTML = ART.storyLightStair();
      at(stair, sx, H - sw * 2);
      // The gate at the top of the stair lights up once the last step appears.
      later(1300, () => glow(back(), sx + sw / 2, H - sw * 2 + sw * 0.2, { c: 'rgba(255, 244, 200, .9)', s: sw * 0.8, life: T - 33600 - 2600, peak: 0.8 }));
    });
    later(34200, () => {
      const c2 = cardCenter(), dw = Math.min(W * 0.14, 180), side = c.x < W / 2 ? 1 : -1, deer = fx(back(), 'tdeer', { '--w': px(dw), '--life': ms(T - 34200 - 1000) });
      deer.innerHTML = ART.storySpiritDeer();
      const x1 = side > 0 ? Math.min(W - dw, c2.right + 10) : Math.max(0, c2.left - dw - 10), y1 = c2.bottom - dw * 1.05;
      run(0, 1800, t => { at(deer, c2.x - dw / 2 + (x1 - c2.x + dw / 2) * t, y1); if (t === 1) deer.classList.add('still'); });
      // Each step leaves a glowing hoofprint on the air that fades behind it.
      for (let k = 1; k <= 5; k++) later(k * 340, () => glow(back(), c2.x + (x1 + dw / 2 - c2.x) * k / 6, y1 + dw, { c: 'rgba(200, 240, 255, .7)', s: 26, life: 1400, peak: 0.8 }));
      if (side < 0) deer.style.scale = '-1 1';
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
  // Also: base camp, a wolf, a bear, a marmot, an owl, a mountain hut and rope team, a goat, a
  // snowman and a yeti, a paraglider, the summit flag, cloud sheep, a cable car, a brass band, an
  // airship, kites, paper planes and a picnic on the top.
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
    // Act 1: base camp at the foot of the mountain: tents, a campfire with a kettle on, and a
    // climber warming their hands. When the climb begins it drops away below.
    const campW = Math.min(W * 0.36, 440), camp = fx(back(), 'zcamp', { '--w': px(campW), '--life': ms(3600) });
    camp.innerHTML = ART.storyBaseCamp();
    camp.style.zIndex = 4;
    run(0, 4400, t => at(camp, c.x - campW * 1.05, ih - campW * 0.43 + Math.max(0, t * 4400 - 2300) / 2100 * ih * 0.6));
    later(600, () => glow(back(), c.x - campW * 0.48, ih - campW * 0.1, { c: 'rgba(255, 150, 60, .6)', s: campW * 0.6, life: 2600, peak: 0.6 }).style.zIndex = 4);
    // On a rock across from the camp, a wolf lifts its head and howls at the Moon.
    later(300, () => {
      const ww = Math.min(W * 0.1, 120), wolf = fx(back(), 'zwolf', { '--w': px(ww), '--life': ms(3400) });
      wolf.innerHTML = ART.storyWolf();
      wolf.style.zIndex = 4;
      run(0, 4100, t => at(wolf, c.x + c.width * 0.6 + ww * 0.4, ih - ww * 1.05 + Math.max(0, t * 4100 - 2300) / 1800 * ih * 0.6));
    });
    // In the forest a bear peeks round a pine and waves as the card goes by.
    later(plan.climb[0] + 1400, () => {
      const bw = Math.min(W * 0.12, 150), bear = fx(front(), 'zbear', { '--w': px(bw), '--life': ms(3000) });
      bear.innerHTML = ART.storyBear();
      run(0, 3600, t => at(bear, W * 0.06, ih * 0.55 + t * ih * 0.5));
    });
    // On a boulder at the edge of the trees, a marmot stands up and whistles a warning.
    later(plan.climb[0] + 2600, () => {
      const mw = Math.min(W * 0.05, 64), marmot = fx(front(), 'zmarmot', { '--w': px(mw), '--life': ms(2600) });
      marmot.innerHTML = ART.storyMarmot();
      run(0, 3000, t => at(marmot, c.x - c.width * 0.62 - mw, ih * 0.45 + t * ih * 0.5));
      for (let k = 0; k < 3; k++) later(700 + k * 500, () => { const r = marmot.getBoundingClientRect(); ring(front(), r.left + r.width / 2, r.top + r.height * 0.45, { c: 'rgba(255, 255, 255, .6)', to: 3, life: 600, w: 1.5 }); });
    });
    // An owl watches from the pines as the forest ends.
    later(plan.climb[0] + 4200, () => {
      const ow = Math.min(W * 0.05, 64), owl = fx(front(), 'zowl', { '--w': px(ow), '--life': ms(2600) });
      owl.innerHTML = ART.storyLittleOwl();
      run(0, 3000, t => at(owl, W * 0.88, ih * 0.3 + t * ih * 0.5));
    });
    // In the storm, a rope team of three climbers trudges along a ledge past a stone hut whose
    // window glows, smoke tearing from its chimney.
    later(storm[0] + 600, () => {
      const hw = Math.min(W * 0.14, 170), hut = fx(front(), 'zhut', { '--w': px(hw), '--life': ms(storm[1] - storm[0] - 1600) });
      hut.innerHTML = ART.storyMountainHut();
      run(0, storm[1] - storm[0] - 1200, t => at(hut, c.x < W / 2 ? W - hw * 1.2 : hw * 0.2, ih * 0.25 + t * ih * 0.55));
      const rw = Math.min(W * 0.26, 320), team = fx(front(), 'zteam', { '--w': px(rw), '--life': ms(storm[1] - storm[0] - 1600) });
      team.innerHTML = ART.storyRopeTeam();
      run(0, storm[1] - storm[0] - 1200, t => at(team, (c.x < W / 2 ? W * 0.6 : W * 0.02) + t * rw * 0.15, ih * 0.65 + t * ih * 0.3));
    });
    // In the ice, a mountain goat leaps from ledge to ledge across the face, and a friendly yeti
    // waves through the driving snow.
    later(ice[0] + 400, () => {
      const gw = Math.min(W * 0.11, 130), goat = fx(front(), 'zgoat', { '--w': px(gw), '--life': ms(2600) });
      goat.innerHTML = ART.storyMountainGoat();
      run(0, 3000, t => { const hop = t * 3 % 1; at(goat, W * 0.95 - t * W * 0.35, ih * 0.3 + t * ih * 0.35 - Math.sin(hop * Math.PI) * gw * 0.5); });
    });
    // Someone has built a snowman by the trail; it waves a stick arm as the card passes.
    later(ice[0] + (ice[1] - ice[0]) * 0.2, () => {
      const sw = Math.min(W * 0.07, 90), snowman = fx(front(), 'zsnowman', { '--w': px(sw), '--life': ms(2800) });
      snowman.innerHTML = ART.storyTrailSnowman();
      run(0, 3200, t => at(snowman, c.x + c.width * 0.62, ih * 0.35 + t * ih * 0.6));
    });
    later(ice[0] + (ice[1] - ice[0]) * 0.45, () => {
      const yw = Math.min(W * 0.14, 170), yeti = fx(front(), 'zyeti', { '--w': px(yw), '--life': ms(2800) });
      yeti.innerHTML = ART.storyYeti();
      run(0, 3200, t => at(yeti, c.x < W / 2 ? W - yw * 1.3 : yw * 0.3, ih * 0.5 - yw * 0.4 + t * ih * 0.45));
    });
    // In the clouds a paraglider sails out of the mist and away.
    later(cloud[0] + 300, () => {
      const pw = Math.min(W * 0.12, 150), glider = fx(front(), 'zglider', { '--w': px(pw), '--life': ms(cloud[1] - cloud[0] - 700) });
      glider.innerHTML = ART.storyParaglider();
      run(0, cloud[1] - cloud[0] - 300, t => { at(glider, -pw + t * (W + pw * 1.5), ih * 0.2 + Math.sin(t * 5) * ih * 0.06); glider.style.rotate = (Math.cos(t * 5) * 8).toFixed(1) + 'deg'; });
    });
    // At the summit the card plants a flag in its own colour, which unfurls in the dawn wind.
    later(cloud[1] + 1800, () => {
      const fw = Math.min(W * 0.06, 76), flag = fx(back(), 'zflag', { '--w': px(fw), '--life': ms(T - cloud[1] - 1800 - 1400) });
      flag.innerHTML = ART.storySummitFlag(colorOf('Zenith'));
      flag.style.zIndex = 5;
      // On the mountain's shoulder, clear of the card even when it is full size again at the end.
      const dx = c.width * 0.5 + 14, fy = plan.peakY + dx * 0.41;
      at(flag, c.x + dx, fy - fw * 1.62);
      ring(back(), c.x + dx + fw * 0.15, fy, { c: '#fff6c8', to: 4, life: 700, w: 2 }).style.zIndex = 5;
    });
    // Out on the sea of clouds, cloud sheep graze, dipping their heads.
    later(cloud[1] + 2200, () => [0.12, 0.3, 0.7, 0.86].forEach((u, i) => {
      const sw = Math.min(W * 0.07, 90) * (i % 2 ? 0.8 : 1), sheep = fx(back(), 'zsheep', { '--w': px(sw), '--life': ms(T - cloud[1] - 2200 - 1400) });
      sheep.innerHTML = ART.storyCloudSheep();
      sheep.style.zIndex = 4;
      at(sheep, W * u - sw / 2, ih * (0.8 + (i % 2) * 0.05));
      if (i > 1) sheep.style.scale = '-1 1';
    }));
    // And beside the flag a picnic is laid out on the summit: tea, cakes and a loaf.
    later(38400, () => {
      const pw = Math.min(W * 0.12, 150), picnic = fx(back(), 'zpicnic', { '--w': px(pw), '--life': ms(T - 38400 - 1400) });
      picnic.innerHTML = ART.storyPicnic();
      picnic.style.zIndex = 5;
      const px0 = c.left - pw - 10;   // on the other shoulder, clear of the full-size card
      at(picnic, px0, plan.peakY + (c.x - px0 - pw / 2) * 0.41 - pw * 0.36);
    });
    // A cable car climbs its wire up to the summit, passengers waving from every window.
    later(25200, () => {
      const cw = Math.min(W * 0.09, 110), car = fx(back(), 'zcable', { '--w': px(cw), '--life': ms(5400) });
      car.innerHTML = ART.storyCableCar();
      car.style.zIndex = 5;
      const x0 = c.x < W / 2 ? W * 1.02 : -cw, x1 = c.x < W / 2 ? c.right + cw * 0.6 : c.left - cw * 1.6, y0 = ih * 0.95, y1 = top - cw * 0.4;
      const wire = fx(back(), 'zwire', { '--life': ms(5400) });
      wire.style.zIndex = 5;
      wire.innerHTML = '<svg width="' + W + '" height="' + ih + '"><path d="M' + (x0 + cw * 0.5) + ' ' + y0 + ' L' + (x1 + cw * 0.5) + ' ' + y1 + ' L' + (x1 + cw * 0.5 + (x1 - x0) * 0.3) + ' ' + (y1 - (y0 - y1) * 0.3) + '" stroke="#3a3a4a" stroke-width="1.6" fill="none"/></svg>';
      run(0, 5800, t => { const e = Math.min(1, t / 0.7); at(car, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e - cw * 0.05); });
    });
    // A little brass band strikes up on the near cloud below the card as the title comes.
    later(28400, () => {
      const bw = Math.min(W * 0.2, 240), band = fx(back(), 'zband', { '--w': px(bw), '--life': ms(T - 28400 - 1400) });
      band.innerHTML = ART.storyBrassBand();
      band.style.zIndex = 5;
      const bx = c.x < W / 2 ? W - bw * 0.62 : bw * 0.62;   // out by the edge, clear of the picnic on the shoulder
      at(band, bx - bw / 2, ih - bw * 0.56);
      for (let k = 0; k < 8; k++) later(600 + k * 900, () => bit(back(), bx + rand(-bw / 3, bw / 3), ih - bw * 0.5, { shape: pick(['snote', 'snotes']), cls: 'inked', c: '#ffd86b', s: 18, dx: rand(-30, 30), dy: -rand(60, 120), life: 1800, g: 0 }));
    });
    // Paper planes glide out from the sky towns in long, lazy loops.
    const plane = ART.storyPaperPlane();
    for (let i = 0; i < 6; i++) later(36000 + i * 700, () => {
      const pw = Math.min(W * 0.04, 50), el = fx(back(), 'zplane', { '--w': px(pw), '--life': ms(4400) }), dir = i % 2 ? 1 : -1, y0 = ih * (0.25 + (i % 3) * 0.12);
      el.innerHTML = plane;
      el.style.zIndex = 5;
      if (dir < 0) el.style.scale = '-1 1';
      run(0, 4800, t => at(el, (dir > 0 ? -pw : W) + dir * t * (W + pw), y0 + Math.sin(t * Math.PI * 2) * ih * 0.08 + t * ih * 0.1));
    });
    // After the fireworks a festive airship sails slowly past behind the peak, bunting fluttering,
    // passengers waving from the portholes; and kites fly up from the sky islands.
    later(33400, () => {
      const aw = Math.min(W * 0.32, 400), ship = fx(back(), 'zairship', { '--w': px(aw), '--life': ms(T - 33400 - 1200) });
      ship.innerHTML = ART.storyAirship();
      ship.style.zIndex = 3;   // in front of the rainbow when it comes
      run(0, T - 33400 - 900, t => at(ship, W + 10 - t * (W + aw * 1.2), ih * 0.1 + Math.sin(t * 4) * 12));
    });
    [['#e8485a', '#ffd84a'], ['#3a8aff', '#fff3c8'], ['#3ac46a', '#ff7a5a'], ['#a05ad4', '#ffd8f0']].forEach(([c1, c2], i) => later(34400 + i * 500, () => {
      const kw = Math.min(W * 0.04, 54), kite = fx(back(), 'zkite', { '--w': px(kw), '--life': ms(T - 34400 - i * 500 - 1200) }), x0 = (i % 2 ? 0.7 : 0.1) * W + i * W * 0.05;
      kite.innerHTML = ART.storyKite(c1, c2);
      kite.style.zIndex = 5;
      run(0, T - 34400 - i * 500 - 900, t => { at(kite, x0 + Math.sin(t * 7 + i) * 30, ih * 0.75 - Math.min(1, t * 3) * ih * 0.4 + Math.cos(t * 9 + i) * 12); kite.style.rotate = (Math.sin(t * 11 + i) * 14).toFixed(1) + 'deg'; });
    }));
    // Above the summit, eagles soar in wide circles round the peak.
    later(23200, () => { const eagle = ART.storyEagle(); for (let i = 0; i < 3; i++) {
      const ew = 70 + i * 26, el = picture(back(), 'eagle', eagle, c.x, c.y, ew, { '--life': ms(T - 23200 - 1800 - i * 400), '--delay': ms(i * 400) }), ph = i * 2.1;
      run(i * 400, T - 23200 - 1800 - i * 400, t => { const a = ph + t * 6; at(el, c.x + Math.cos(a) * innerWidth * (0.28 + i * 0.06), innerHeight * (0.18 + i * 0.05) + Math.sin(a) * 40); el.style.scale = Math.sin(a) > 0 ? '-1 1' : '1 1'; });
    } });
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
  // Also: a space dog, a satellite and lunar lander, an astronaut, a probe, the Pillars of Creation,
  // a pulsar, an exoplanet, a black hole, a space telescope, supernovae, a rocket, Orion, a saucer
  // saying hello, and a stargazer.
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
    const W = innerWidth, H = innerHeight;
    // Act 1: as the stars come out, a little space dog in a glass helmet paddles across the
    // dark, tail wagging.
    later(600, () => {
      const dw = Math.min(W * 0.07, 90), dog = fx(front(), 'idog', { '--w': px(dw), '--life': ms(2700) });
      dog.innerHTML = ART.storySpaceDog();
      run(0, 3100, t => { at(dog, W * 0.9 - t * W * 0.3, H * 0.25 + Math.sin(t * 6) * 14); dog.style.rotate = (Math.sin(t * 4) * 12).toFixed(1) + 'deg'; });
    });
    // Act 2: as the Earth shrinks away, an astronaut drifts past on a tether, turning slowly,
    // and waves.
    later(3800, () => {
      const aw = Math.min(W * 0.1, 130), astro = fx(front(), 'iastro', { '--w': px(aw), '--life': ms(3000) });
      astro.innerHTML = ART.storyAstronaut();
      run(0, 3400, t => { at(astro, W * 0.06 + t * W * 0.22, H * 0.62 - t * H * 0.25); astro.style.rotate = (-20 + t * 50).toFixed(1) + 'deg'; });
      // A puff of thruster gas now and then nudges the astronaut along.
      for (let k = 0; k < 4; k++) later(400 + k * 800, () => { const r = astro.getBoundingClientRect(); bit(front(), r.left + r.width * 0.2, r.top + r.height * 0.6, { s: 14, c: 'rgba(230, 240, 255, .6)', dx: -40, dy: 20, life: 700, g: 0, cls: 'puffball' }); });
    });
    // Beside the shrinking Earth the first satellite beeps its way round, and down in the corner
    // the Moon's grey ground goes by with a lander, a flag and a trail of bootprints.
    later(3600, () => {
      const sw = Math.min(W * 0.09, 110), sat = fx(back(), 'isat', { '--w': px(sw), '--life': ms(3000) });
      sat.innerHTML = ART.storySatellite();
      run(0, 3400, t => at(sat, c.x + Math.cos(t * 5) * W * 0.22 - sw / 2, c.y + Math.sin(t * 5) * H * 0.18));
      const lw = Math.min(W * 0.22, 280), lander = fx(back(), 'ilander', { '--w': px(lw), '--life': ms(3000) });
      lander.innerHTML = ART.storyLunarLander();
      run(0, 3400, t => at(lander, -lw * 0.1 + t * W * 0.05, H - lw * 0.62 + t * lw * 0.06));
    });
    // Out past the planets, a lonely deep-space probe drifts by, its golden record glinting.
    later(7400, () => {
      const pw = Math.min(W * 0.18, 220), probe = fx(back(), 'iprobe', { '--w': px(pw), '--life': ms(3400) });
      probe.innerHTML = ART.storyProbe();
      run(0, 3800, t => { at(probe, W + pw * 0.2 - t * (W * 0.45), H * 0.1 + t * H * 0.08); probe.style.rotate = (t * -12).toFixed(1) + 'deg'; });
      // Its dish sends a faint ring of signal home, again and again.
      for (let k = 0; k < 3; k++) later(600 + k * 1000, () => { const r = probe.getBoundingClientRect();
        ring(back(), r.left + r.width / 2, r.top + r.height * 0.3, { c: 'rgba(200, 230, 255, .5)', to: 4, life: 900, w: 1.5 }); });
    });
    // As we fly out of the Milky Way, the Pillars of Creation tower in a glowing nebula off to one
    // side, new stars twinkling at their tips.
    later(11200, () => {
      const nw = Math.min(H * 0.8, W * 0.36), side = c.x < W / 2 ? 1 : -1, neb = fx(back(), 'ipillars', { '--w': px(nw), '--life': ms(5000) });
      neb.innerHTML = ART.storyNebulaPillars();
      at(neb, side > 0 ? W - nw * 1.02 : nw * 0.02, H * 0.5 - nw / 2);
      neb.style.zIndex = 0;
    });
    // A pulsar sweeps its two beams round like a lighthouse in the dark between the stars.
    later(13600, () => {
      const pw = Math.min(H * 0.3, 200), side = c.x < W / 2 ? -1 : 1, pul = fx(back(), 'ipulsar', { '--w': px(pw * 0.6), '--life': ms(3000) });
      pul.innerHTML = ART.storyPulsar();
      at(pul, side > 0 ? W * 0.82 : W * 0.12, H * 0.5);
    });
    // On the way out we pass a strange living world: pink seas, purple forests, little domed
    // towns, a ring of ice and two moons going round.
    later(15000, () => {
      const ew = Math.min(H * 0.3, W * 0.18), side = c.x < W / 2 ? 1 : -1, world = fx(back(), 'iworld', { '--w': px(ew), '--life': ms(2400) });
      world.innerHTML = ART.storyExoplanet();
      run(0, 2800, t => at(world, (side > 0 ? W * 0.72 : W * 0.12) + t * side * W * 0.06, H * 0.6 - t * H * 0.1));
    });
    // Further out, a black hole: its disc swirls, light bends over the top, and nearby stars are
    // pulled in and vanish.
    later(17000, () => {
      const bw = Math.min(W * 0.3, 360), side = c.x < W / 2 ? -1 : 1, x = side > 0 ? W - bw * 1.05 : bw * 0.05, y = H * 0.18;
      const hole = fx(back(), 'iblackhole', { '--w': px(bw), '--life': ms(2000) });
      hole.innerHTML = ART.storyBlackHole();
      at(hole, x, y);
      gather(back(), 40, x + bw / 2, y + bw / 3, 200, 1800, { c: () => pick(['#fff', '#ffd890', '#cfe0ff']), s: 3 });
    });
    // As the book of everything opens, a great space telescope floats in the corner, turned
    // towards it, its gold mirrors catching the light one after another.
    later(19600, () => {
      const tw = Math.min(W * 0.16, 200), side = c.x < W / 2 ? 1 : -1, scope = fx(back(), 'iscope', { '--w': px(tw), '--life': ms(26000 - 19600 - 800) });
      scope.innerHTML = ART.storySpaceTelescope();
      at(scope, side > 0 ? W - tw * 1.1 : tw * 0.1, H - tw * 1.05);
      scope.style.rotate = (side * -12) + 'deg';
    });
    // As the ribbon of infinity forms, two supernovae blaze up in the far corners, shells of gas
    // flung outward.
    [[29000, 0.12, 0.2], [30200, 0.86, 0.75]].forEach(([when, u, v]) => later(when, () => {
      const sw = Math.min(W, H) * 0.32, nova = fx(back(), 'inova', { '--w': px(sw), '--life': ms(2400) });
      nova.innerHTML = ART.storySupernova();
      at(nova, W * u - sw / 2, H * v - sw / 2);
      glow(back(), W * u, H * v, { c: 'rgba(255, 240, 220, .8)', s: sw * 1.4, life: 1400, peak: 0.7 });
    }));
    // The closing pictures are drawn ahead, while the book is open, so the landing stays smooth.
    let rocketArt = '', orionArt = '', ufoArt = '', gazerArt = '';
    later(21000, () => { rocketArt = ART.storyRocket(); orionArt = ART.storyOrion(); ufoArt = ART.storySaucer(); gazerArt = ART.storyStargazer(); });
    // In the rush home a little rocket races us back in, flame streaming, and peels off as the
    // card lands.
    later(32000, () => {
      const rw = Math.min(W * 0.05, 70), rocket = fx(front(), 'irocket', { '--w': px(rw), '--life': ms(1500) });
      rocket.innerHTML = rocketArt;
      const c2 = cardCenter();
      run(0, 1700, t => { const e = t * t; at(rocket, W * 0.15 + (c2.left - rw * 1.5 - W * 0.15) * e, H + rw * 2.4 - (H + rw * 2.4 - c2.y + rw) * Math.min(1, t * 1.3)); rocket.style.rotate = (25 - t * 25).toFixed(1) + 'deg'; });
    });
    // In the stillness, Orion the hunter is drawn in stars above, club raised, his belt twinkling.
    later(34400, () => {
      const ow = Math.min(H * 0.32, W * 0.16), side = c.x < W / 2 ? 1 : -1, orion = fx(back(), 'iorion', { '--w': px(ow), '--life': ms(T - 34400 - 900) });
      orion.innerHTML = orionArt;
      at(orion, side > 0 ? W * 0.78 - ow / 2 : W * 0.22 - ow / 2, H * 0.06);
    });
    // In the stillness after the landing, a flying saucer swoops in, hovers over the card, looks
    // it over with its beam, its little green pilot waves, and it zips away.
    later(34800, () => {
      const c2 = cardCenter(), uw = Math.min(W * 0.14, 170), ufo = fx(front(), 'iufo', { '--w': px(uw), '--life': ms(3600) });
      ufo.innerHTML = ufoArt;
      const hx = c2.x - uw / 2, hy = Math.max(4, c2.top - uw * 0.9);
      run(0, 3800, t => {
        const e = t < 0.25 ? t / 0.25 : t > 0.8 ? (t - 0.8) / 0.2 : 1, x = t < 0.25 ? -uw + (hx + uw) * (1 - (1 - e) ** 2) : t > 0.8 ? hx + e * e * (W + uw) : hx + Math.sin(t * 20) * 6;
        at(ufo, x, t > 0.8 ? hy - e * e * H * 0.3 : hy + Math.sin(t * 12) * 4);
        ufo.classList.toggle('beam', t > 0.3 && t < 0.75);
      });
      // Its pilot says hello.
      later(1300, () => picture(front(), 'speech', ART.storySpeech(), hx + uw * 1.2, hy - uw * 0.1, 90, { '--life': ms(1400) }).appendChild(document.createElement('b')).textContent = 'hello!');
    });
    // Closing act: on a hilltop in the corner a child at a telescope gazes up at the galaxy, a
    // dog asleep beside them and a lantern glowing on the grass.
    later(37200, () => {
      const sw = Math.min(W * 0.26, 320), side = c.x < W / 2 ? 1 : -1, gazer = fx(back(), 'igazer', { '--w': px(sw), '--life': ms(T - 37200 - 900) });
      gazer.innerHTML = gazerArt;
      at(gazer, side > 0 ? W - sw : 0, H - sw * 0.62);
      if (side < 0) gazer.style.scale = '-1 1';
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
  // by one. The card sags with it. A watering can tips over it to help and gives one drop
  // ("plip."), and a bee buzzes over, finds nothing, and wanders off.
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
    // A watering can tips over the flower to save it... and out comes one single drop.
    const fr = card.getBoundingClientRect(), cx2 = fr.left + bx + 30, cy2 = fr.top + by - 110;
    picture(front(), 'wcan', ART.storyWateringCan(), cx2, cy2, 56);
    later(800, () => bit(front(), cx2 + 26, cy2 - 6, { c: '#7ac0ff', s: 7, dy: 70, life: 600, g: 0, fall: true, s0: 1 }));
    at(fx(front(), 'pfft wiltsay story', {}, 'plip.'), cx2 + 40, cy2 + 30).style.animationDelay = ms(1300);
    // A bee buzzes over hopefully, finds nothing worth having, and wanders off.
    const bee = picture(front(), 'wbee', ART.storyBee(), -40, fr.top, 30);
    run(1300, 1600, t => {
      const e = t < 0.5 ? t * 2 : 1, x = -40 + (cx2 + 20) * e + (t > 0.5 ? (t - 0.5) * 2 * (innerWidth - cx2 + 60) : 0), y = fr.top - 20 + Math.sin(t * 30) * 10 + (t > 0.5 ? -(t - 0.5) * 300 : (cy2 - fr.top) * e);
      at(bee, x, y);
      if (t === 1) bee.remove();
    });
  },

  // Flat (6.6 s): all the air goes out of it. A party balloon tied to the card springs a leak:
  // "PFFFFFT", it zooms wildly round the page, shrinking, and lands limp on the card. The number
  // goes flat like a tyre, little puffs of air escape, and the card sags. The rest of the party
  // goes flat with it: the cake's one candle blows out, the party hat slides off the card, and a
  // party blower wheezes out and flops.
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
    // It was meant to be a party. The cake by the card has its one candle blown out by the
    // balloon's gust, a thin curl of smoke rising...
    const cakeX = Math.max(50, c.left - 50), cake = picture(back(), 'fcake', ART.storyCake(), cakeX, c.bottom - 30, 64);
    later(900, () => cake.classList.add('out'));
    // ...the party hat on the card slides off and drops...
    const hat = picture(front(), 'fhat', ART.storyPartyHat(), c.left + c.width * 0.2, c.top - 18, 34);
    later(2000, () => hat.classList.add('slide'));
    // ...and a party blower rolls out with a sad, wheezing "pfwee" and flops down.
    const horn = picture(front(), 'blower flat', ART.storyPartyHorn('#5cff9d'), c.right + 60, c.bottom - 40, 110);
    later(2500, () => horn.classList.add('flop'));
  },

  // Dud (7.4 s): a firework launches from the bottom of the page, wobbles up past the card...
  // and gives up: a sad sputter of sparks, a puff of smoke and a big "pffft...". Then its stick
  // falls back down, bonks the card on the head, bounces off and lies on the floor, fizzling out.
  // A little crowd that came to watch slumps one by one, a judge holds up a scorecard (0), and a
  // second rocket on the ground just topples over.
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
    // A little crowd at the bottom of the page watches it go up... and slumps, one by one, when
    // it fizzles. A judge in the crowd holds up a scorecard: 0.
    const crw = Math.min(innerWidth * 0.5, 420), crowd = picture(front(), 'fancrowd', ART.storyCrowd(), innerWidth * 0.5 + (x < c.x ? crw * 0.3 : -crw * 0.3), innerHeight - crw * 0.1, crw);
    later(1200, () => crowd.classList.add('aww'));
    later(2200, () => { const r = crowd.getBoundingClientRect(); picture(front(), 'scorecard', ART.storyScoreCard(), r.left + r.width * 0.72, r.top - 10, 34); });
    // A second rocket on the ground, its fuse lit for a moment, just topples over with a "fft".
    later(3000, () => { const rx = x + off * -1.2, r2 = picture(front(), 'toprocket', '<svg viewBox="0 0 16 60"><path d="M8 0 L14 12 L14 44 L2 44 L2 12 Z" fill="#c0302a" stroke="#221a2e" stroke-width="1.4"/><path d="M8 44 L8 60" stroke="#8a5a2a" stroke-width="2"/></svg>', rx, innerHeight - 30, 14);
      r2.classList.add('fall'); bit(front(), rx, innerHeight - 62, { c: '#ffb03b', s: 6, life: 400, g: 8 }); });
  },

  // Bleak (8.4 s): a bleak winter. Frost creeps over the card, it shivers, its breath fogs, and
  // snow falls over the whole page. Icicles grow from its bottom edge, a lonely snowman on the hill
  // loses his carrot nose to the wind, and icy gusts blow snow sideways.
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
    // Icicles grow down from the card's bottom edge, one by one.
    picture(resultCard(), 'icicles', ART.storyIcicles(), '50%', '100%', resultCard().offsetWidth * 0.92).style.translate = '-50% 0';
    // A lopsided snowman stands alone on the hill; the cold wind knocks his carrot nose off.
    const sm = picture(back(), 'snowman', ART.storySnowman(), innerWidth * 0.86, innerHeight * 0.86 - 36, Math.min(80, innerWidth * 0.07), { '--life': ms(T - 1600) });
    later(2200, () => sm.classList.add('nose'));
    // An icy wind sweeps snow sideways across the page in gusts.
    for (const when of [1200, 2600]) later(when, () => sprayIn(back(), 40, 600, () => ({ x: -20, y: rand(0, innerHeight), dx: innerWidth + 40, dy: rand(-40, 60), s: rand(2, 4), c: '#f4f9ff', life: rand(900, 1300), g: 0 }), '', 6));
  },

  // Dismal (10.6 s): a dismal day. A storm cloud parks over the card, the page goes grey, rain pours
  // everywhere, puddles ripple, and thunder rumbles far away while lightning flickers on the
  // horizon. A puddle spreads and a paper boat on it sinks, an umbrella blows inside out and
  // tumbles away, a soggy sparrow huddles dripping on the card, the card's roof leaks into a
  // bucket, and a snail crawls happily through the wet.
  // A wet cat sulks under a sheet of newspaper.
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
    // A puddle spreads along the bottom of the page and a paper boat bobs on it... and sinks.
    const W = innerWidth, H = innerHeight, c = cardCenter();
    fx(back(), 'puddle', { '--life': ms(T - 1400) });
    const boat = picture(back(), 'sinkboat', ART.storyPaperBoat(), W * 0.3, H * 0.95, 48);
    run(600, 3600, t => at(boat, W * (0.3 + 0.12 * t), H * 0.95 + Math.sin(t * 20) * 3 + Math.max(0, t - 0.7) * 60));
    // Someone's umbrella turns inside out in a gust and goes tumbling away across the page.
    later(1800, () => { const um = picture(back(), 'umbrellaout', ART.storyUmbrellaOut(), -60, H * 0.5, 70);
      run(0, 2200, t => { at(um, -60 + (W + 120) * t, H * 0.5 - Math.sin(t * Math.PI) * H * 0.25 + Math.sin(t * 14) * 20); um.style.rotate = (t * 900).toFixed(0) + 'deg'; if (t === 1) um.remove(); }); });
    // A soggy sparrow lands on the card, fluffs up against the rain, and drips.
    later(1200, () => { const bird = picture(front(), 'soggybird', ART.storySoggyBird(), c.right - 50, c.top - 14, 40, { '--life': ms(T - 1200 - 1600) });
      for (let i = 0; i < 6; i++) later(600 + i * 600, () => bit(front(), c.right - 54 + rand(-8, 8), c.top - 2, { c: '#a9c6e8', s: 4, dy: 50, life: 600, g: 0, fall: true, s0: 1 }));
      bird.classList.add('wet'); });
    // Lightning flickers far off on the horizon.
    for (const when of [2400, 3800]) later(when, () => { const bx = rand(W * 0.1, W * 0.9); at(fx(back(), 'farbolt story'), bx, H * 0.2).innerHTML = '<svg viewBox="-30 0 60 130" style="overflow:visible">' + ART.storyBolt(jagged(0, 0, rand(-12, 12), 130, 6, 14).points, 10) + '</svg>'; });
    // The card's roof leaks: drips fall from its bottom edge into a bucket, which slowly fills.
    const bk = picture(back(), 'dbucket', ART.storyBucket(), c.x + c.width * 0.3, c.bottom + 34, 50, { '--life': ms(T - 1400) });
    for (let i = 0; i < 10; i++) later(700 + i * 420, () => bit(front(), c.x + c.width * 0.3, c.bottom, { c: '#a9c6e8', s: 5, dy: 28, life: 300, g: 0, fall: true, s0: 1 }));
    bk.classList.add('fill');
    // A snail crawls slowly along the bottom of the page through the wet, the only one enjoying this.
    const sn = picture(back(), 'dsnail', ART.storySnail(), -30, H * 0.97, 40);
    run(400, T - 1800, t => at(sn, -30 + t * W * 0.35, H * 0.97));
    // A soaked cat shelters under a sheet of newspaper at the foot of the page, glaring at the sky.
    later(900, () => {
      const cw = Math.min(W * 0.08, 100), cat = fx(back(), 'dwetcat', { '--w': px(cw), '--life': ms(T - 900 - 1400) });
      cat.innerHTML = ART.storyWetCat();
      at(cat, c.x - c.width * 0.5 - cw * 1.2, H - cw * 0.8);
    });
  },

  // Grim (11.8 s): the Grim Reaper passes by. The page darkens, a scythe's shadow sweeps across
  // the card twice, an hourglass runs out on it, and a cold voice speaks. Tombstones heave up
  // out of the ground (the nearest carved with the roll's number) and the candles round the card
  // go out one by one.
  // A fresh grave waits beside them, a spade still in it.
  Grim(roll) {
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
    // Tombstones heave up out of the ground along the bottom of the page; the nearest has the
    // roll's number carved under its R.I.P.
    const tw = Math.min(70, innerWidth * 0.055);
    [0.08, 0.2, 0.8, 0.92].forEach((fx0, i) => {
      const st = picture(back(), 'tomb', ART.storyTombstone(), innerWidth * fx0, innerHeight - tw * 0.6, tw * (i % 3 ? 0.85 : 1.1), { '--delay': ms(600 + i * 350), '--life': ms(T - 1600 - 600 - i * 350), '--tilt': rand(-10, 10).toFixed(0) + 'deg' });
      if (i === 2) st.appendChild(document.createElement('b')).textContent = roll.display;
    });
    // Around the card, candles gutter and go out one by one as the reaper passes.
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.15 + 0.7 * (i / 5)), x = c.x + Math.cos(a) * (c.width * 0.62), y = c.bottom + 10 - Math.sin(a) * -20;
      const cd = at(fx(back(), 'floatcandle still', { '--delay': ms(300 + i * 100), '--life': ms(T - 2200) }), x, y);
      cd.innerHTML = ART.storyCandle();
      later(1400 + i * 450, () => { cd.classList.add('out'); bit(back(), x, y - 20, { s: 18, c: 'rgba(160,160,170,.5)', dy: -40, life: 1200, g: 0, cls: 'puffball' }); });
    }
    // A fresh grave waits beside the tombstones, a spade still standing in the earth, a dead flower on it.
    const gw = Math.min(90, innerWidth * 0.07), grave = fx(back(), 'ggrave', { '--w': px(gw), '--life': ms(T - 1500) });
    grave.innerHTML = ART.storyGraveMound();
    at(grave, innerWidth * 0.68 - gw / 2, innerHeight - gw * 1.3);
    // Clods of earth tumble off the mound as the spade settles.
    later(900, () => spray(back(), 10, () => ({ x: innerWidth * 0.68 + rand(-gw / 3, gw / 3), y: innerHeight - gw * 0.4, dx: rand(-30, 30), dy: rand(10, 30), s: rand(3, 6), c: '#3a2a22', life: 700, g: 0, fall: true, s0: 1 })));
  },

  // Doomed (13.2 s): doom, in two acts. Act 1: the page throbs blood-red like a heartbeat, the card
  // thumps and splits, and cracks run out across the page, under a rising skull-faced moon. Act 2:
  // the sky turns red, a funeral bell tolls with ravens circling it, ash falls, "DOOMED", and a
  // funeral procession files slowly across the bottom of the page carrying a coffin, bats pour
  // out of the belfry, and a vast shadowy hand reaches down and points at the card.
  // A crooked clock tower strikes midnight (twelve red rings), and vultures circle, one perching on
  // its weathervane.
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
    // A skull-faced moon rises blood-red over the scene as the sky turns.
    const mw = Math.min(130, innerWidth * 0.1);
    picture(back(), 'skullmoon', ART.storySkullMoon(), innerWidth - mw * 1.1, mw * 0.9, mw, { '--life': ms(T - 1800 - 1400), '--delay': ms(1400) });
    // Ravens gather and circle the funeral bell.
    later(3800, () => { for (let i = 0; i < 5; i++) { const rv = picture(back(), 'raven', ART.storyRaven(), c.x, c.top - 150, rand(34, 48)), ph = i / 5 * 2 * Math.PI;
      run(0, T - 3800 - 1400, t => { const a = ph + t * 5; at(rv, c.x + Math.cos(a) * 160, Math.max(30, c.top - 150) + Math.sin(a) * 40); rv.style.scale = Math.sin(a) > 0 ? '-1 1' : '1 1'; rv.style.opacity = Math.min(1, t * 8, (1 - t) * 8).toFixed(2); if (t === 1) rv.remove(); }); } });
    // A funeral procession files slowly across the bottom of the page, hooded bearers carrying a coffin.
    later(4200, () => { const pw = Math.min(260, innerWidth * 0.22), proc = picture(back(), 'pallbearers', ART.storyPallbearers(), -pw, innerHeight - pw * 0.2, pw);
      run(0, T - 4200 - 1000, t => { at(proc, -pw / 2 + (innerWidth + pw) * t, innerHeight - pw * 0.2 + Math.abs(Math.sin(t * 40)) * -2); if (t === 1) proc.remove(); }); });
    // A vast shadowy hand reaches down out of the red sky and points one bony finger at the card.
    later(3600, () => { const hw = Math.min(160, innerWidth * 0.12); picture(back(), 'doomfinger', ART.storyDoomFinger(), c.x + c.width * 0.25, Math.max(hw * 0.4, c.top - hw * 1.2), hw, { '--life': ms(T - 3600 - 1400) }); });
    // Bats pour out of the belfry as the bell tolls.
    later(3900, () => { const bat = ART.storyBat(); for (let i = 0; i < 12; i++) later(i * 80, () => {
      const el = picture(back(), 'sbat', bat, c.x, Math.max(10, c.top - 150), rand(22, 36)), ang = rand(Math.PI * 1.05, Math.PI * 1.95), d = Math.max(innerWidth, innerHeight) * 0.6;
      run(0, 1600, t => { at(el, c.x + Math.cos(ang) * d * t, Math.max(10, c.top - 150) + Math.sin(ang) * d * t * 0.6); if (t === 1) el.remove(); }); }); });
    const W = innerWidth, H = innerHeight;
    // A crooked clock tower stands against the red sky; its hands sweep round to midnight and the
    // bell in its belfry swings as it strikes.
    const dw = Math.min(W * 0.09, 120), clock = fx(back(), 'dclock', { '--w': px(dw), '--life': ms(T - 1400) });
    clock.innerHTML = ART.storyDoomClock();
    at(clock, c.x < W / 2 ? W - dw * 1.4 : dw * 0.4, H - dw * 2);
    later(2600, () => clock.classList.add('strike'));
    // Vultures circle slowly overhead, waiting.
    const vulture = ART.storyVulture();
    for (let i = 0; i < 3; i++) later(800 + i * 500, () => {
      const vw = Math.min(W * 0.1, 120) * (1 - i * 0.15), v = fx(back(), 'dvulture', { '--w': px(vw), '--life': ms(T - 2200 - i * 500) });
      v.innerHTML = vulture;
      run(0, T - 1800 - i * 500, t => { const a = t * Math.PI * 2.4 + i * 2.1; at(v, c.x + Math.cos(a) * W * (0.25 + i * 0.05) - vw / 2, H * (0.12 + i * 0.04) + Math.sin(a) * 30); v.style.scale = Math.sin(a) > 0 ? '-1 1' : '1 1'; });
    });
    // Each stroke of midnight sends a dark red ring rolling out from the tower, twelve in all.
    later(3700, () => { for (let k = 0; k < 12; k++) later(k * 160, () => ring(back(), (c.x < W / 2 ? W - dw * 0.9 : dw * 0.9), H - dw * 1.5, { c: 'rgba(160, 20, 20, .6)', to: 10, life: 1100, w: 2 })); });
    later(3700, () => glow(back(), (c.x < W / 2 ? W - dw * 0.9 : dw * 0.9), H - dw * 1.55, { c: 'rgba(200, 40, 30, .6)', s: dw * 3, life: 2200, peak: 0.6 }));
    // When the bell has finished, one vulture glides down and perches on the tower's weathervane.
    later(5000, () => {
      const vw = Math.min(W * 0.07, 84), tx = (c.x < W / 2 ? W - dw * 1.4 : dw * 0.4) + dw / 2 - vw / 2, ty = H - dw * 2 - vw * 0.45;
      const perch = fx(back(), 'dvulture dperch', { '--w': px(vw), '--life': ms(T - 5000 - 900) });
      perch.innerHTML = vulture;
      run(0, 900, t => at(perch, tx - (1 - t) * W * 0.2, ty - (1 - t) * H * 0.2));
    });
  },

  // Haunted (15 s): something lives here, in two acts. Act 1: night falls under a cold moon, the
  // lights flicker, pale wisps drift by, ghosts peek out from behind the card and float across
  // the page. Act 2: the lights fail, a great ghost sweeps across with a wail, the card is
  // possessed, ectoplasm drips, "HAUNTED", and: boo. All the while an old portrait's eyes follow
  // you, an empty rocking chair rocks by itself, and a ghostly finger writes "GET OUT".
  // A cold breath fogs the card and a ghostly handprint appears in it.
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
    // An old portrait hangs in the dark beside the card; its eyes slide to follow you.
    const pw = Math.min(90, innerWidth * 0.07), pr = picture(back(), 'portrait', ART.storyPortrait(), Math.max(pw, c.left - pw * 1.2), c.y - c.height * 0.15, pw, { '--life': ms(T - 1800), '--delay': ms(900) });
    later(2600, () => pr.classList.add('look'));
    // An empty rocking chair rocks by itself on the other side, creaking.
    const cw2 = Math.min(90, innerWidth * 0.07);
    picture(back(), 'rocker', ART.storyRockingChair(), Math.min(innerWidth - cw2, c.right + cw2 * 1.2), c.bottom - cw2 * 0.3, cw2, { '--life': ms(T - 1800), '--delay': ms(1200) });
    // A ghostly hand writes on the misted page: "GET OUT".
    later(3200, () => at(fx(front(), 'ghostwrite story', {}, 'GET OUT'), c.x, Math.max(40, c.top - 40)));
    // A cold ghostly breath fogs the card, a handprint appears in it, and it fades.
    later(4200, () => { const fog = fx(resultCard(), 'hfog', { '--life': ms(2400) });
      fog.innerHTML = '<svg viewBox="0 0 60 70"><path d="M20 70 L18 40 L10 14 Q12 8 16 12 L24 34 L24 6 Q28 0 31 6 L32 32 L36 4 Q40 0 42 6 L40 34 L48 12 Q53 10 52 16 L44 44 C46 56 40 70 34 70 Z" fill="rgba(230, 240, 255, .5)"/></svg>'; });
  },

  // Cursed (16.8 s): a curse, in two acts. Act 1: a sickly green hex circle, the page flickers green,
  // the card is possessed and ghostly wisps rise. Act 2: six candles light around the card,
  // whispers come from nowhere... then every candle blows out at once. Pins drive into a voodoo
  // doll of the card (it flinches each time), a cursed amulet swings over it, and a black cat
  // crosses the bottom of the page, glowing eyes open in the dark all round, and green fog crawls
  // along the floor.
  // A crystal ball clouds over and a skull swims up in it, sparks crackle, and a violet sigil glows
  // on the card.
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
    // A voodoo doll of the card hangs at its side; pins drive into it one by one, and the card
    // flinches each time.
    const dw = Math.min(70, innerWidth * 0.055), doll = picture(back(), 'vdoll', ART.storyVoodooDoll(), Math.max(dw, c.left - dw * 1.1), c.y, dw, { '--life': ms(T - 1800) });
    [1200, 1800, 2400].forEach((when, i) => later(when, () => { doll.classList.add('p' + i); move('flinch .3s ease-out'); bit(back(), c.left - dw * 1.1, c.y, { c: '#7aff4a', s: 30, life: 500, g: 0, cls: 'pop' }); }));
    // A cursed amulet swings like a pendulum over the card, its gem pulsing sick green.
    picture(front(), 'amulet', ART.storyAmulet(), c.x, Math.max(30, c.top - 70), 46, { '--life': ms(T - 1600) });
    // A black cat crosses the bottom of the page, glaring.
    later(1600, () => { const cw2 = Math.min(80, innerWidth * 0.06), cat = picture(back(), 'wizcat blackcat', ART.storyCat(), -cw2, innerHeight - cw2 * 0.5, cw2);
      run(0, 3600, t => { at(cat, -cw2 + (innerWidth + cw2 * 2) * t, innerHeight - cw2 * 0.5); if (t === 1) cat.remove(); }); });
    // Glowing eyes open in the dark all round the page, blink, and watch.
    for (let i = 0; i < 7; i++) later(800 + i * 500, () => {
      const ex = pick([rand(20, c.left - 40), rand(c.right + 40, innerWidth - 20)]), ey = rand(40, innerHeight - 40);
      picture(back(), 'glow-eyes', ART.storyGlowEyes(), ex, ey, rand(40, 60), { '--life': ms(T - 800 - i * 500 - 1400) });
    });
    // Sickly green fog crawls along the floor.
    sprayIn(back(), 40, T - 3000, () => ({ x: rand(-40, innerWidth), y: innerHeight - rand(0, 60), dx: rand(60, 160), dy: -rand(0, 20), s: rand(60, 110), c: 'rgba(90, 140, 50, .35)', life: rand(2400, 3400), g: 0, s0: 0.6, s1: 1.4, cls: 'puffball' }), '', 10);
    // On a clawed stand a crystal ball clouds over with violet mist, and a grinning skull swims up in it.
    later(1600, () => {
      const W = innerWidth, ow = Math.min(W * 0.08, 100), orb = fx(back(), 'corb', { '--w': px(ow), '--life': ms(T - 1600 - 1400) });
      orb.innerHTML = ART.storyCursedOrb();
      const x = c.x < W / 2 ? c.right + ow * 0.5 : c.left - ow * 1.5, y = innerHeight - ow * 1.25;
      at(orb, x, y);
      later(1800, () => glow(back(), x + ow / 2, y + ow * 0.5, { c: 'rgba(170, 100, 230, .6)', s: ow * 2.6, life: 2600, peak: 0.6 }));
    });
    // When the skull appears, the card shudders.
    later(3600, () => move('shiver .07s linear 8'));
    // Its gaze leaves a faint violet sigil glowing on the card.
    later(4400, () => fx(resultCard(), 'csigil', { '--life': ms(2600) }).textContent = '\u26e7');
    // Violet sparks crackle off the orb as the curse takes hold, twice.
    for (const when of [3400, 4600]) later(when, () => { const o = document.querySelector('.corb'); if (!o) return; const r = o.getBoundingClientRect();
      spray(back(), 18, () => { const a = rand(0, 2 * Math.PI); return { x: r.left + r.width / 2, y: r.top + r.height * 0.45, dx: Math.cos(a) * rand(40, 110), dy: Math.sin(a) * rand(40, 110), s: rand(2, 4), c: pick(['#c890ff', '#90ffc8']), life: 700, g: 0 }; });
      move('shiver .07s linear 6'); });
    later(5400, () => caption('the curse is upon you.', 'whisper grey', 0, 1800));
  },

  // Abyssal (18.8 s): the deep, in two acts. Act 1: the page fills with dark water from the top,
  // light rays fade, bubbles stream up and the card sinks. Act 2: in the black, a glowing lure
  // bobs... and a giant eye opens behind the card, looks around, and closes, while great tentacles
  // rise out of the black either side of it. A shipwreck lies on the floor leaking bubbles, pale
  // jellyfish drift by, and skeleton fish swim past an old diving helmet.
  // An anglerfish glides past and snaps its jaws, small fish flee its lure, and pale eyes open far
  // below.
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
    // A shipwreck lies on the sea floor, its rags of flag stirring; bubbles leak from its portholes.
    const sw = Math.min(320, innerWidth * 0.26), wx = Math.max(sw * 0.5, c.left - sw * 0.2);
    picture(back(), 'wreck', ART.storyShipwreck(), wx, innerHeight - sw * 0.2, sw, { '--life': ms(T - 2000), '--delay': ms(1200) });
    sprayIn(back(), 30, T - 4000, () => ({ x: wx + rand(-sw * 0.1, sw * 0.2), y: innerHeight - sw * 0.2, dx: rand(-20, 20), dy: -rand(200, 400), s: rand(4, 9), c: 'rgba(180,220,255,.5)', life: 2000, g: 0, cls: 'bubble' }), '', 10);
    // Pale jellyfish drift through the dark, faintly glowing.
    const jelly = ART.storySkyJelly('#7ad8ff');
    for (let i = 0; i < 5; i++) picture(back(), 'skyjelly deep', jelly, rand(innerWidth * 0.05, innerWidth * 0.95), innerHeight * rand(0.6, 0.95), rand(30, 50), { '--rise': px(-innerHeight * 0.5), '--sway': px(rand(-50, 50)), '--life': ms(rand(6000, 8000)), '--delay': ms(1500 + i * 700), '--pulse': '1.6s' });
    // Then great tentacles rise out of the black either side of the card and curl towards it.
    later(5600, () => { for (const side of [-1, 1]) { const tw = Math.min(90, innerWidth * 0.07), tn = picture(back(), 'tentacle', ART.storyTentacle(), c.x + side * (c.width * 0.5 + tw * 0.6), innerHeight - tw * 1.6, tw, { '--life': ms(T - 5600 - 1600) });
      if (side > 0) tn.style.scale = '-1 1'; } quake(3, 600); });
    // An old diving helmet lies on the floor, and skeleton fish swim slowly past it.
    picture(back(), 'wreck', ART.storyDiverHelmet(), Math.min(innerWidth - 50, c.right + 80), innerHeight - 40, 64, { '--life': ms(T - 2000), '--delay': ms(1600) });
    const bone = ART.storyBoneFish();
    for (let i = 0; i < 6; i++) later(2000 + i * 600, () => { const fy = innerHeight * rand(0.5, 0.85), dir = i % 2 ? 1 : -1, bf = picture(back(), 'bonefish', bone, dir > 0 ? -40 : innerWidth + 40, fy, rand(40, 60));
      if (dir < 0) bf.style.scale = '-1 1';
      run(0, 5000, t => { at(bf, (dir > 0 ? -40 : innerWidth + 40) + dir * (innerWidth + 80) * t, fy + Math.sin(t * 12) * 8); if (t === 1) bf.remove(); }); });
    // Out of the dark, an anglerfish's lure glows... then the fish behind it drifts past, jaws agape.
    later(2600, () => {
      const W = innerWidth, aw = Math.min(W * 0.2, 240), fish = fx(back(), 'aangler', { '--w': px(aw), '--life': ms(4600) });
      fish.innerHTML = ART.storyAnglerfish();
      const fromRight = c.x < W / 2;
      run(0, 5000, t => at(fish, fromRight ? W - t * (W * 0.55) : -aw + t * (W * 0.55), innerHeight * 0.62 + Math.sin(t * 5) * 14));
      if (fromRight) fish.style.scale = '1 1'; else fish.style.scale = '-1 1';
    });
    // Little silver fish dart away from the angler's lure in a panic.
    later(3200, () => spray(back(), 14, () => { const a = rand(-0.6, 0.6) + (c.x < innerWidth / 2 ? Math.PI : 0);
      return { x: innerWidth * 0.5, y: innerHeight * 0.62, dx: Math.cos(a) * rand(200, 400), dy: Math.sin(a) * rand(80, 200), s: rand(4, 7), c: '#c8d8e8', life: 900, g: 0 }; }));
    later(2600, () => glow(back(), c.x < innerWidth / 2 ? innerWidth * 0.95 : innerWidth * 0.05, innerHeight * 0.6, { c: 'rgba(160, 255, 220, .4)', s: 200, life: 4600, peak: 0.5 }));
    // Halfway across it snaps its jaws shut on nothing, and a burst of bubbles escapes.
    later(4900, () => { const f = document.querySelector('.aangler'); if (!f) return; f.classList.add('snap');
      const r = f.getBoundingClientRect(); spray(back(), 12, () => ({ x: r.left + r.width * 0.5, y: r.top + r.height * 0.5, dx: rand(-30, 30), dy: -rand(60, 140), s: rand(4, 8), c: 'rgba(200, 230, 255, .6)', life: 1200, g: 0 })); });
    later(2800, () => quake(3, 500));   // something big brushes past in the dark
    // The lure's light catches the card for a moment, a sickly green-white.
    later(3600, () => tint(front(), '#a0ffe0', 'pulse', 0.1, 500));
    later(4400, () => caption('...something is down here.', 'whisper pale', 0, 1600));
    // Far below, pairs of pale eyes open in the black, one after another.
    for (let i = 0; i < 4; i++) later(5600 + i * 300, () => {
      const e = fx(back(), 'aeyes', { '--life': ms(2400) }); e.textContent = '\u25cf \u25cf';
      at(e, innerWidth * (0.15 + i * 0.22), innerHeight * (0.85 + (i % 2) * 0.06));
    });
  },

  // Forsaken (21 s): abandoned, in two acts. Act 1: night falls on a lonely road that runs away
  // behind the card to a vanishing point. A street lamp flickers beside it, crows cross the sky,
  // and far down the road a lit doorway... slams shut, and the crow on the lamp flies off.
  // Act 2: grey ash falls, a bell tolls, "FORSAKEN...", footprints walk away up the road, and the
  // lamp sputters and dies. The card drifts away down the road all the while, tumbleweeds roll
  // across it, and a sign by the road creaks on one hook: CLOSED.
  // A dead tree's empty swing creaks on its own; a leaf falls on it and a crow rides it.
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
    // Tumbleweeds roll across the empty road on the wind.
    const tumble = ART.storyTumbleweed();
    for (let i = 0; i < 3; i++) later(1000 + i * 2400, () => { const tw = rand(40, 64), ty = innerHeight - tw * 0.5 - rand(0, 30), el = picture(back(), 'tumble', tumble, -tw, ty, tw);
      run(0, 3400, t => { at(el, -tw + (innerWidth + tw * 2) * t, ty - Math.abs(Math.sin(t * 14)) * 30); el.style.rotate = (t * 1080).toFixed(0) + 'deg'; if (t === 1) el.remove(); }); });
    // A sign by the road creaks on one hook: CLOSED.
    const sgw = Math.min(110, innerWidth * 0.08);
    picture(back(), 'swingsign', ART.storySwingSign(), Math.min(innerWidth - sgw * 0.6, c.right + sgw), innerHeight - sgw * 0.65, sgw, { '--life': ms(T - 1600), '--delay': ms(600) });
    // By the road a dead tree holds an empty rope swing that creaks to and fro on its own.
    const sw = Math.min(innerWidth * 0.12, 150), swing = fx(back(), 'fswing', { '--w': px(sw), '--life': ms(T - 1400) });
    swing.innerHTML = ART.storySwingTree();
    at(swing, vx < innerWidth / 2 ? innerWidth - sw * 1.6 : sw * 0.6, innerHeight - sw * 1.55);
    // A last leaf lets go of the swing's tree and spins down onto the empty seat.
    later(3000, () => bit(back(), (vx < innerWidth / 2 ? innerWidth - sw * 1.6 : sw * 0.6) + sw * 0.2, innerHeight - sw * 1.4, { shape: 'spetal', cls: 'inked', c: '#8a6a3a', s: 14, dx: sw * 0.5, dy: sw * 1.1, spin: 540, life: 2600, g: 0, fall: true, s0: 1 }));
    later(5400, () => caption('no one comes here any more.', 'whisper grey', 0, 1800));
    // A crow drops onto the swing's seat and rides it, the only visitor.
    later(4200, () => { const sx = (vx < innerWidth / 2 ? innerWidth - sw * 1.6 : sw * 0.6) + sw * 0.72;
      picture(back(), 'raven perched', ART.storyRaven(), sx, innerHeight - sw * 0.38, sw * 0.24); });
  },

  // Shattered (23.6 s): broken, in three acts. Act 1: the card trembles and a crack runs across
  // the glass of the screen. Act 2: the glass gives way and falls in shards, leaving jagged glass
  // stuck round the edges of the page like a broken window. Act 3: "SHATTERED...", big shards
  // left in the frame show broken reflections of the roll, the card itself cracks, and a piece
  // of it falls out. Before all that, a teacup on the card topples and smashes ("CRASH!"), a
  // stained-glass window beside it bursts in a rain of coloured glass, and later a pocket watch
  // swings down ticking until its glass cracks and its hands stop dead.
  // A chandelier sways, then plunges and explodes, an ornate mirror cracks, a stack of plates
  // topples and a vase smashes.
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
    // A teacup perched on the card's top edge topples off and smashes.
    const cup = picture(front(), 'teacup', ART.storyTeacup(), c.right - 60, c.top - 18, 48);
    later(1400, () => cup.classList.add('tip'));
    later(2000, () => { const r = cup.getBoundingClientRect(); cup.remove();
      spray(front(), 14, () => ({ x: r.left + r.width / 2, y: innerHeight - 20, dx: rand(-120, 120), dy: -rand(40, 160), s: rand(8, 14), c: '#ffffff', life: 900, fall: true, spin: rand(-500, 500), g: 0, shape: 'sshard', cls: 'inked' }));
      at(fx(front(), 'bonk story', {}, 'CRASH!'), r.left, innerHeight - 70); });
    // A stained-glass window beside the card bursts, its coloured glass raining down.
    const gw = Math.min(140, innerWidth * 0.1), gx = Math.max(gw * 0.6, c.left - gw * 1.1), pane = picture(back(), 'gpane', ART.storyStainedPane(), gx, c.y - c.height * 0.1, gw);
    later(3200, () => { pane.classList.add('gone'); quake(5, 400);
      spray(back(), 40, () => ({ x: gx + rand(-gw / 2, gw / 2), y: c.y - c.height * 0.1 + rand(-gw * 0.6, gw * 0.6), dx: rand(-140, 140), dy: rand(80, innerHeight * 0.6), s: rand(10, 20), c: pick(['#3a5ab8', '#c0302a', '#e0a92e', '#3aa86a', '#9a4ac8']), life: rand(1200, 1800), fall: true, spin: rand(-500, 500), g: 0, shape: 'sshard', cls: 'inked' })); });
    // A pocket watch swings down on its chain, ticking... its glass cracks, and its hands stop dead.
    const ww = Math.min(80, innerWidth * 0.06), watch = picture(back(), 'bwatch', ART.storyBrokenWatch(), Math.min(innerWidth - ww, c.right + ww * 1.2), c.y - c.height * 0.2, ww, { '--life': ms(T - 4000 - 1600), '--delay': ms(4000) });
    later(7000, () => { watch.classList.add('stop'); bit(back(), Math.min(innerWidth - ww, c.right + ww * 1.2), c.y - c.height * 0.2, { c: '#fff', s: 40, life: 400, g: 0, cls: 'pop', op: 0.6 }); });
    const W = innerWidth, H = innerHeight;
    // A crystal chandelier sways overhead, its drops tinkling... its chain gives, and it plunges
    // to the floor in a burst of crystal.
    const chw = Math.min(W * 0.16, 200), chx = c.x < W / 2 ? W * 0.8 - chw / 2 : W * 0.2 - chw / 2;
    const chand = fx(back(), 'schand', { '--w': px(chw), '--life': ms(5600) });
    chand.innerHTML = ART.storyChandelier();
    at(chand, chx, H * 0.06);
    later(4600, () => run(0, 700, t => { at(chand, chx, H * 0.06 + t * t * (H * 0.85 - chw * 0.75)); if (t === 1) {
      chand.remove(); quake(6, 500);
      spray(back(), 30, () => ({ x: chx + chw / 2, y: H - 20, dx: rand(-180, 180), dy: -rand(60, 220), s: rand(4, 9), c: pick(['#e8f4ff', '#c8e0ff', '#fff6c8']), spin: rand(-600, 600), life: 1000, g: 0, fall: true, s0: 1 }));
    } }));
    // An ornate mirror on the wall cracks, and a wedge of glass falls out of it.
    const mw = Math.min(W * 0.09, 110), mx = c.x < W / 2 ? c.left - mw * 1.4 : c.right + mw * 0.4;
    const mirror = fx(back(), 'smirror', { '--w': px(mw), '--life': ms(T - 1600) });
    mirror.innerHTML = ART.storyBrokenMirror();
    at(mirror, mx, H * 0.2);
    later(2600, () => { mirror.classList.add('broken'); bit(back(), mx + mw * 0.66, H * 0.2 + mw * 0.8, { s: 16, c: '#cfe6ff', dy: H * 0.5, spin: 300, life: 1200, g: 0, fall: true, s0: 1 }); });
    // A stack of china plates totters at the foot of the page and topples, plate by plate.
    const pw = Math.min(W * 0.07, 84), plates = fx(back(), 'splates', { '--w': px(pw), '--life': ms(T - 1600) });
    plates.innerHTML = ART.storyPlateStack();
    at(plates, mx + (c.x < W / 2 ? -pw * 0.4 : pw * 0.6), H - pw * 1.5);
    later(5800, () => plates.classList.add('topple'));
    // A porcelain vase rocks on the card's corner, tips over the edge and smashes on the floor.
    later(6200, () => {
      const vw = Math.min(40, W * 0.03), vase = fx(back(), 'svase', { '--w': px(vw) });
      vase.innerHTML = ART.storyVase();
      run(0, 1300, t => { const f = Math.max(0, t - 0.45) / 0.55; at(vase, c.left - vw * 0.6 - f * 30, c.bottom - vw * 1.8 + f * f * (H - c.bottom)); vase.style.rotate = (t < 0.45 ? Math.sin(t * 40) * 8 : -f * 120).toFixed(0) + 'deg';
        if (t === 1) { vase.remove(); spray(back(), 16, () => ({ x: c.left - vw, y: H - 10, dx: rand(-120, 120), dy: -rand(40, 160), s: rand(4, 8), c: pick(['#fafcff', '#3a6ab8']), spin: rand(-500, 500), life: 900, g: 0, fall: true, s0: 1 })); } });
    });
    later(9600, () => caption('some things cannot be mended.', 'whisper grey', 0, 1800));
    later(5300, () => glow(back(), chx + chw / 2, H - 30, { c: 'rgba(220, 235, 255, .6)', s: chw * 1.6, life: 700, peak: 0.6 }));   // the crash, in a flash of crystal
  },
  // Wretched (26.4 s): stuck in the swamp, in three acts. Act 1: fog rolls in, reeds and cattails
  // grow at the sides, and murky water rises up the page until the card is sinking in it.
  // Act 2: flies buzz in loops round the card, and a pair of alligator eyes surfaces and drifts
  // towards it. Act 3: mud splats onto the card and drips down, and "WRETCHED...". Meanwhile a
  // rotten rowboat sinks, will-o'-the-wisps bob over the murk, and toads croak in the reeds.
  // A muddy hand reaches up out of the bog and sinks back.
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
    // A rotten rowboat drifts on the murk and slowly goes under.
    later(2000, () => { const bw = Math.min(140, innerWidth * 0.1), boat = picture(back(), 'rowboat', ART.storyRowboat(), Math.max(bw, c.left - bw), innerHeight * 0.86, bw, { '--life': ms(T - 2000 - 1600) });
      run(0, 7000, t => at(boat, Math.max(bw, c.left - bw) + t * 30, innerHeight * 0.86 + t * t * bw * 0.4)); });
    // Will-o'-the-wisps bob over the swamp, luring the eye away into the fog.
    const wisp = ART.storyWisp();
    for (let i = 0; i < 4; i++) later(1500 + i * 900, () => { const wx = rand(0, innerWidth), wy = innerHeight * rand(0.5, 0.75), el = picture(back(), 'wwisp', wisp, wx, wy, rand(20, 30), { '--life': ms(T - 1500 - i * 900 - 1600) });
      run(0, T - 1500 - i * 900 - 1600, t => at(el, wx + Math.sin(t * 7 + i) * 80 + t * 60, wy + Math.cos(t * 9 + i) * 30)); });
    // Toads squat in the reeds and croak, throats puffing.
    later(5000, () => { for (const [x, flip] of [[innerWidth * 0.12, false], [innerWidth * 0.88, true]]) { const tf = picture(back(), 'frog wtoad', ART.storyFrog(), x, innerHeight * 0.9, Math.min(70, innerWidth * 0.05), { '--life': ms(T - 5000 - 1400) }); if (flip) tf.style.scale = '-1 1'; } });
    // A muddy hand reaches up out of the bog, grasps at the air, and sinks back down.
    later(5200, () => {
      const W = innerWidth, hw = Math.min(W * 0.06, 70), hand = fx(front(), 'wboghand', { '--w': px(hw), '--life': ms(3600) });
      hand.innerHTML = ART.storyBogHand();
      at(hand, c.x < W / 2 ? c.right + hw * 0.8 : c.left - hw * 1.8, innerHeight - hw * 1.6);
      // As it sinks back, rings spread across the mud where it went down.
      later(2800, () => { for (let k = 0; k < 3; k++) later(k * 250, () => ring(back(), (c.x < W / 2 ? c.right + hw * 1.3 : c.left - hw * 1.3), innerHeight - hw * 0.1, { c: 'rgba(120, 140, 80, .7)', to: 4, life: 1200, w: 2 })); });
    });
  },
  // Plagued (29.8 s): a plague, in three acts. Act 1: a sickly yellow haze, and the card coughs.
  // Act 2: three waves of locusts sweep across the page, each thicker, until they blot out the
  // light. Act 3: boils swell up on the card and pop, a red X is daubed across it like the mark
  // on a plague door, and quarantine tape is stretched over it: "PLAGUED...". All the while the
  // windows either side are boarded up and crossed in red, and rats pour across in waves.
  // A feverish moon, cobwebs with spiders, a quack's fuming bottles, swarming cockroaches, a black
  // quarantine flag, and the dead-cart: "bring out your dead..."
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
    // The windows of the houses either side are boarded up and daubed with red crosses.
    const bw = Math.min(100, innerWidth * 0.075);
    for (const x of [c.left - bw * 0.9, c.right + bw * 0.9]) if (x > bw * 0.5 && x < innerWidth - bw * 0.5) picture(back(), 'boarded', ART.storyBoardedWindow(), x, c.y - c.height * 0.2, bw, { '--life': ms(T - 1600), '--delay': ms(700) });
    // Rats pour across the bottom of the page in waves.
    const rat = ART.storyRat();
    for (let wave = 0; wave < 3; wave++) for (let i = 0; i < 5 + wave * 3; i++) later(1600 + wave * 2600 + i * 120, () => {
      const dir = wave % 2 ? -1 : 1, ry = innerHeight - rand(10, 60), el = picture(back(), 'rat', rat, dir > 0 ? -40 : innerWidth + 40, ry, rand(40, 60));
      if (dir < 0) el.style.scale = '-1 1';
      run(0, rand(1600, 2200), t => { at(el, (dir > 0 ? -40 : innerWidth + 40) + dir * (innerWidth + 80) * t, ry - Math.abs(Math.sin(t * 30)) * 4); if (t === 1) el.remove(); });
    });
    const W = innerWidth, H = innerHeight;
    // A sickly moon rises, feverish, a thermometer in its mouth, a scarf round its throat.
    const smw = Math.min(W * 0.08, 100), smoon = fx(back(), 'psmoon', { '--w': px(smw), '--life': ms(T - 1600) });
    smoon.innerHTML = ART.storySickMoon();
    at(smoon, c.x < W / 2 ? W * 0.8 : W * 0.12, H * 0.08);
    // Heavy cobwebs are spun across the top corners, fat spiders dropping on their threads.
    [0, 1].forEach(side => later(1200 + side * 600, () => {
      const ww = Math.min(W * 0.14, 170), web = fx(back(), 'pweb', { '--w': px(ww), '--life': ms(T - 1200 - side * 600 - 1400) });
      web.innerHTML = ART.storyCobweb();
      at(web, side ? W - ww : 0, 0);
      if (side) web.style.scale = '-1 1';
    }));
    // The dead-cart creaks across the bottom of the page, its driver ringing a hand bell.
    later(5400, () => {
      const cw = Math.min(W * 0.3, 360), cart = fx(back(), 'pcart', { '--w': px(cw), '--life': ms(T - 5400 - 1000) });
      cart.innerHTML = ART.storyPlagueCart();
      cart.style.zIndex = 3;
      run(0, T - 5400 - 800, t => at(cart, -cw + t * (W + cw * 0.6), H - cw * 0.5 + Math.abs(Math.sin(t * 40)) * 2));
      caption('bring out your dead...', 'whisper plague', 1400, 2400);
    });
    // Cockroaches scuttle out of the cracks and swarm over the floor, then across the card itself.
    const roach = ART.storyRoach();
    for (let i = 0; i < 16; i++) later(3200 + i * 180, () => {
      const rw = Math.min(30, W * 0.022), r = fx(i < 12 ? back() : front(), 'proach', { '--w': px(rw), '--life': ms(3200) }), onCard = i >= 12;
      r.innerHTML = roach;
      const y0 = onCard ? c.bottom - rand(10, c.height * 0.4) : H - rand(10, 60), x0 = onCard ? c.left : (i % 2 ? W : -rw), x1 = onCard ? c.right : (i % 2 ? -rw : W), wig = rand(0, 6);
      if ((onCard ? 0 : i % 2)) r.style.scale = '1 1'; else r.style.scale = '-1 1';
      run(0, 3400, t => at(r, x0 + (x1 - x0) * t, y0 + Math.sin(t * 12 + wig) * 8));
    });
    // A quack's apothecary shelf of murky bottles hangs on the wall; one of them fumes green.
    later(2000, () => {
      const aw = Math.min(W * 0.13, 160), shelf = fx(back(), 'papoth', { '--w': px(aw), '--life': ms(T - 2000 - 1400) });
      shelf.innerHTML = ART.storyApothecary();
      at(shelf, c.x < W / 2 ? c.right + aw * 0.35 : c.left - aw * 1.35, c.bottom - aw * 0.6);   // below the boarded windows
    });
    // A black quarantine flag is planted beside the card and flaps in the foul wind.
    later(7800, () => {
      const qw = Math.min(W * 0.06, 74), flag = fx(back(), 'pqflag', { '--w': px(qw), '--life': ms(T - 7800 - 1200) });
      flag.innerHTML = ART.storyQuarantineFlag();
      at(flag, c.x < W / 2 ? c.left - qw * 1.4 : c.right + qw * 0.4, H - qw * 1.75);
      quake(3, 300);
    });
  },
  // Damned (33.4 s): damned, in four acts. Act 1: the ground splits under the card and glows red.
  // Act 2: hellfire roars up from below. Act 3: two great chains slam across the card. Act 4: a
  // bell tolls, embers fall like snow, and "DAMNED...". A demon's claw bursts up beside the card
  // and grasps at it, lava geysers spout from the cracks, and an infernal contract signs itself in
  // red and bursts into flame.
  // Beside the card the gates of the underworld grind open under ABANDON HOPE; imps pour out, lost
  // souls are drawn in, Cerberus snarls, the ferryman punts by on the fire, and the gates slam.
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
    // A demon's claw bursts up out of the fissure beside the card and grasps at it, again and again.
    later(3200, () => { const cw = Math.min(200, innerWidth * 0.14); picture(front(), 'dclaw', ART.storyDemonClaw(), c.left + c.width * 0.12, innerHeight - cw * 0.95, cw, { '--life': ms(T - 3200 - 1600) });
      quake(6, 400); spray(back(), 30, () => ({ x: c.left + c.width * 0.12, y: innerHeight, dx: rand(-60, 60), dy: -rand(100, 300), s: rand(3, 6), c: pick(['#ff8a2a', '#ffd23f', '#ff3a1a']), life: 900, fall: true, g: 8 })); });
    // Lava geysers spout from the cracks.
    for (const when of [4200, 5400, 7800, 11000]) later(when, () => { const gx = rand(innerWidth * 0.1, innerWidth * 0.9);
      sprayIn(back(), 50, 700, () => ({ x: gx + rand(-10, 10), y: innerHeight, dx: rand(-50, 50), dy: -rand(innerHeight * 0.3, innerHeight * 0.6), s: rand(4, 9), c: pick(['#ff8a2a', '#ffd23f', '#ff3a1a']), life: 1300, fall: true, g: 10 }), '', 5); });
    // An infernal contract unrolls before the card, signs itself in red, and bursts into flame.
    later(9800, () => { const kw = Math.min(130, innerWidth * 0.1), kx = Math.min(innerWidth - kw * 0.6, c.right + kw * 0.8), doc = picture(back(), 'contract', ART.storyContract(), kx, c.y, kw, { '--life': ms(3200) });
      later(600, () => doc.classList.add('signed'));
      later(2200, () => { doc.classList.add('burn'); sprayIn(back(), 30, 900, () => ({ x: kx + rand(-kw / 2, kw / 2), y: c.y + rand(-kw * 0.6, kw * 0.6), dy: -rand(40, 120), dx: rand(-20, 20), s: rand(3, 6), c: pick(['#ff8a2a', '#ffd23f']), life: 1000, g: 8 }), '', 5); }); });
    const W = innerWidth, H = innerHeight, side = c.x < W / 2 ? 1 : -1;
    // Beside the card the gates of the underworld rise out of the rock and grind open on a furnace.
    const gw = Math.min(W * 0.28, 340), gx = side > 0 ? Math.max(4, c.left - gw * 1.05) : Math.min(W - gw - 4, c.right + gw * 0.05), gcx = gx + gw / 2, gate = fx(back(), 'dgate', { '--w': px(gw), '--life': ms(T - 1800) });
    gate.innerHTML = ART.storyHellGate();
    gate.style.zIndex = 2;
    at(gate, gx, H - gw * 0.9);
    later(2200, () => { gate.classList.add('open'); quake(5, 900); glow(back(), gcx, H - gw * 0.35, { c: 'rgba(255, 110, 30, .7)', s: gw * 1.2, life: 3000, peak: 0.6 }); });
    // Imps tumble out of the gate, cackling, and caper about the card with their pitchforks.
    const imp = ART.storyImp();
    for (let i = 0; i < 5; i++) later(3000 + i * 320, () => {
      const iw = Math.min(W * 0.045, 54), im = fx(front(), 'dimp', { '--w': px(iw), '--life': ms(T - 3000 - i * 320 - 1600) });
      im.innerHTML = imp;
      const tx = c.x + (i - 2) * c.width * 0.4, ty = c.top - iw * (0.8 + (i % 2) * 0.5), x0 = gcx, y0 = H - gw * 0.3;
      run(0, 900, t => at(im, x0 + (tx - x0) * t - iw / 2, y0 + (ty - y0) * t - Math.sin(t * Math.PI) * 120));
      later(900, () => run(0, T - 3000 - i * 320 - 3000, t => at(im, tx - iw / 2 + Math.sin(t * 18 + i) * 16, ty - Math.abs(Math.sin(t * 24 + i)) * 20)));
    });
    // Cerberus pads out of the furnace light, all three heads snarling at the card.
    later(5200, () => {
      const cbw = Math.min(W * 0.24, 290), dog = fx(back(), 'dcerb', { '--w': px(cbw), '--life': ms(T - 5200 - 1600) });
      dog.innerHTML = ART.storyCerberus();
      const x1 = side > 0 ? c.right + cbw * 0.1 : c.left - cbw * 1.1;
      if (side < 0) dog.style.scale = '-1 1';
      run(0, 1600, t => at(dog, x1 - side * (1 - t) * cbw * 0.6, H - cbw * 0.66));
      later(1800, () => { dog.classList.add('snarl'); quake(4, 500); caption('GRRRRR', 'whisper damned', 0, 1600); });
    });
    // On the river of fire at the foot of the page, the ferryman punts his skiff slowly past.
    later(7400, () => {
      const fw = Math.min(W * 0.2, 240), boat = fx(back(), 'dferry', { '--w': px(fw), '--life': ms(T - 7400 - 1000) });
      boat.innerHTML = ART.storyFerryman();
      boat.style.zIndex = 2;
      run(0, T - 7400 - 800, t => at(boat, side > 0 ? -fw + t * W * 0.6 : W - t * W * 0.6, H - fw * 0.74 + Math.sin(t * 10) * 3));
      if (side < 0) boat.style.scale = '-1 1';
    });
    // The gate slams shut at the end with a boom and a gout of sparks.
    later(T - 2600, () => { gate.classList.remove('open'); quake(6, 400);
      spray(back(), 24, () => ({ x: gcx + rand(-gw * 0.25, gw * 0.25), y: H - gw * 0.4, dx: rand(-160, 160), dy: -rand(100, 260), s: rand(3, 6), c: pick(['#ffb03b', '#ff6a1a', '#ffe08a']), life: 1100, g: 0, fall: true, s0: 1 })); });
    // Embers drift up out of the open gate all the while.
    later(2600, () => spray(back(), 40, () => ({ x: gcx + rand(-gw * 0.2, gw * 0.2), y: H - gw * 0.2, dx: rand(-60, 60), dy: -rand(H * 0.4, H * 0.8), s: rand(2, 5), c: pick(['#ffb03b', '#ff6a1a']), life: rand(1800, 3000), delay: rand(0, T - 6000), g: 0, s0: 1, s1: 0.2 })));
    // Over the arch, a scorched tablet glows into view: ABANDON HOPE.
    later(2800, () => { const sw = gw * 0.7, sign = fx(back(), 'dhope', { '--w': px(sw), '--life': ms(T - 2800 - 1800) });
      sign.innerHTML = ART.storyHopeSign(); sign.style.zIndex = 2; at(sign, gcx - sw / 2, H - gw * 0.9 - sw * 0.3); });   // over the arch
    // Lost souls drift in wailing from the edges of the page and are drawn down into the gate.
    const soul = ART.storyLostSoul();
    for (let i = 0; i < 8; i++) later(3600 + i * 600, () => {
      const sw = Math.min(W * 0.03, 40), s = fx(back(), 'dsoul', { '--w': px(sw), '--life': ms(2600) }), x0 = i % 2 ? W + sw : -sw, y0 = rand(H * 0.1, H * 0.5);
      s.innerHTML = soul;
      run(0, 2800, t => { at(s, x0 + (gcx - x0) * t + Math.sin(t * 9) * 30, y0 + (H - gw * 0.35 - y0) * t * t); s.style.scale = (1 - t * 0.6).toFixed(2);
        if (t === 1) { s.remove(); glow(back(), gcx, H - gw * 0.35, { c: 'rgba(255, 140, 40, .5)', s: 90, life: 500, peak: 0.6 }); } });   // swallowed in a flare
    });
  },
  // Blighted (37.4 s): the blight, in three acts. Act 1: the colour drains and black rot creeps
  // in from the edges of the page. Act 2: it reaches the card, spreads across it, and spores
  // drift up. Act 3: the digits wither, dead leaves fall, and "BLIGHTED...". Out in the dead field a
  // scarecrow slumps on its pole as its crow flies off, rotten apples drop from the dead tree (a
  // worm poking out), and clouds of spores roll over the ground.
  // An abandoned farmhouse, a dead windmill, a dry well, dead corn and a cow skull with flies;
  // sunflowers wither, rotten pumpkins glow, toadstools puff spores, and the great dead tree behind
  // the card wakes.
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
        // A wide faint halo stroke under each vein gives it its sickly glow (a drop-shadow filter on
        // dozens of growing paths was too slow).
        for (const cls of ['halo', '']) rot.appendChild(svg('path', { class: cls, pathLength: 1, d, style: '--delay:' + ms(delay) + ';--w:' + width.toFixed(1) }));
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
    // A scarecrow in the dead field slumps on its pole as the blight takes it; its crow leaves.
    const sw = Math.min(110, innerWidth * 0.08), sx = Math.min(innerWidth - sw * 0.6, c.right + sw * 1.2), scare = picture(back(), 'scarecrow', ART.storyScarecrow(), sx, innerHeight - sw * 0.85, sw, { '--life': ms(T - 1600), '--delay': ms(600) });
    later(5200, () => scare.classList.add('slump'));
    later(5600, () => { const cr = picture(back(), 'raven', ART.storyRaven(), sx + sw * 0.4, innerHeight - sw * 1.3, 40); run(0, 2400, t => { at(cr, sx + sw * 0.4 + t * innerWidth * 0.4, innerHeight - sw * 1.3 - t * innerHeight * 0.6); if (t === 1) cr.remove(); }); });
    // Rotten apples drop from the dead tree and lie there, a worm poking out of one.
    for (let i = 0; i < 5; i++) later(6400 + i * 700, () => { const ax = rand(innerWidth * 0.04, innerWidth * 0.26), ay = innerHeight - rand(14, 40), ap = picture(back(), 'rotapple', ART.storyRotApple(), ax, -30, rand(28, 40), { '--life': ms(T - 6400 - i * 700 - 1400) });
      run(0, 700, t => at(ap, ax, -30 + (ay + 30) * t * t)); });
    // Grey dust clouds of spores roll over the ground.
    sprayIn(back(), 40, T - 6000, () => ({ x: rand(-40, innerWidth), y: innerHeight - rand(0, 80), dx: rand(40, 140), dy: -rand(10, 40), s: rand(50, 100), c: 'rgba(110, 120, 80, .35)', life: rand(2600, 3600), g: 0, s0: 0.6, s1: 1.5, cls: 'puffball' }), '', 10);
    const W = innerWidth, H = innerHeight;
    // An abandoned farmhouse sags on the far side of the dead field; a sick light burns in one
    // window, and its door creaks open and shut in the wind.
    const fw = Math.min(W * 0.16, 200), farm = fx(back(), 'bfarm', { '--w': px(fw), '--life': ms(T - 1800) });
    farm.innerHTML = ART.storyFarmhouse();
    at(farm, W * 0.3 - fw / 2, H - fw * 1.05);
    // Beyond it a dead windmill turns its broken sails, creaking.
    const mw = Math.min(W * 0.07, 90), mill = fx(back(), 'bmill', { '--w': px(mw), '--life': ms(T - 1800) });
    mill.innerHTML = ART.storyDeadWindmill();
    at(mill, W * 0.12 - mw / 2, H - mw * 1.95);
    // Sunflowers along the fence wither: their heads blacken and droop, shedding brown petals.
    const sunflower = ART.storyDeadSunflower();
    for (let i = 0; i < 5; i++) {
      const fw2 = Math.min(W * 0.04, 50), x = W * (0.44 + i * 0.045), f = fx(back(), 'bsunf', { '--w': px(fw2), '--delay': ms(2400 + i * 400), '--life': ms(T - 1800) });
      f.innerHTML = sunflower;
      at(f, x, H - fw2 * 2.5);
      later(2800 + i * 400, () => spray(back(), 4, () => ({ x: x + fw2 * 0.7, y: H - fw2 * 2.1, dx: rand(-30, 30), dy: fw2 * 2, s: 7, c: '#8a6a2a', spin: rand(-300, 300), life: 1600, g: 0, fall: true, s0: 1 })));
    }
    // Rotten jack-o'-lanterns slump in the field, their mouldy grins glowing sick green.
    const pumpkin = ART.storyRotPumpkin();
    for (let i = 0; i < 4; i++) later(4200 + i * 300, () => {
      const pw = Math.min(W * 0.045, 56) * (i % 2 ? 0.8 : 1), p = fx(back(), 'bpump', { '--w': px(pw), '--life': ms(T - 4200 - i * 300 - 1400) });
      p.innerHTML = pumpkin;
      at(p, W * (0.36 + i * 0.1), H - pw * 0.85);
    });
    // At the last, the great dead tree behind the card wakes: its bark becomes a face, its eyes
    // open green, and it groans, shedding grey moss.
    later(10600, () => {
      const bw = Math.min(W * 0.45, 560), mother = fx(back(), 'bmother', { '--w': px(bw), '--life': ms(T - 10600 - 1800) });
      mother.innerHTML = ART.storyBlightMother();
      at(mother, c.x - bw / 2, H - bw * 0.92);
      later(2000, () => { mother.classList.add('awake'); quake(5, 1200); caption('the land is dead.', 'whisper blight', 4000, 1600);   // after the act's own whisper
        glow(back(), c.x, H - bw * 0.92 + bw * 0.6, { c: 'rgba(184, 240, 74, .45)', s: bw * 0.5, life: 3000, peak: 0.5 });
        spray(back(), 30, () => ({ x: c.x + rand(-bw * 0.4, bw * 0.4), y: H - bw * 0.7, dx: rand(-40, 40), dy: rand(H * 0.3, H * 0.6), s: rand(4, 9), c: 'rgba(160, 164, 140, .8)', spin: rand(-200, 200), life: 2400, g: 0, fall: true, s0: 1 })); });
    });
    // A row of dead corn rattles along the far fence; a cow skull is nailed to the corner post.
    const cnw = Math.min(W * 0.2, 240), corn = fx(back(), 'bcorn', { '--w': px(cnw), '--life': ms(T - 1800) });
    corn.innerHTML = ART.storyDeadCorn();
    at(corn, W * 0.62, H - cnw * 0.55);
    const skw = Math.min(W * 0.04, 50), skull = fx(back(), 'bskull', { '--w': px(skw), '--life': ms(T - 1800) });
    skull.innerHTML = ART.storyCowSkull();
    at(skull, W * 0.62 - skw * 0.6, H - skw * 1.85);
    // A dried-up well by the farmhouse, its empty bucket swinging on a frayed rope.
    const ww = Math.min(W * 0.06, 74), well = fx(back(), 'bwell', { '--w': px(ww), '--life': ms(T - 1800) });
    well.innerHTML = ART.storyDryWell();
    at(well, W * 0.3 + fw * 0.55, H - ww * 1.25);
    // Bloated grey toadstools push up through the soil and puff spores, one after another.
    later(7600, () => {
      const tw = Math.min(W * 0.11, 130), ts = fx(back(), 'btoad', { '--w': px(tw), '--life': ms(T - 7600 - 1400) });
      ts.innerHTML = ART.storyToadstools();
      const tx = c.x < W / 2 ? c.left - tw * 1.1 : c.right + tw * 0.1;
      at(ts, tx, H - tw * 0.5);
      for (let k = 0; k < 5; k++) later(1600 + k * 300, () => spray(back(), 6, () => ({ x: tx + tw * (0.1 + k * 0.2), y: H - tw * 0.5, dx: rand(-40, 40), dy: -rand(60, 140), s: rand(10, 22), c: 'rgba(170, 174, 150, .45)', life: 1800, g: 0, s0: 0.4, s1: 1.6, cls: 'puffball' })));
    });
    // Flies circle the cow skull in a lazy, buzzing cloud.
    for (let i = 0; i < 10; i++) later(3000 + i * 120, () => {
      const fl = fx(back(), 'bfly', { '--life': ms(T - 3000 - 1800) }), ph = rand(0, 6.3), rr = rand(10, skw * 0.9);
      run(0, T - 3000 - 1800, t => at(fl, W * 0.62 - skw * 0.1 + Math.cos(t * 40 + ph) * rr, H - skw * 1.6 + Math.sin(t * 52 + ph) * rr * 0.6));
    });
    // The farmhouse's lit window goes dark as the tree wakes; something inside has given up.
    later(12600, () => farm.classList.add('dark'));
  },
  // Oblivion (56.8 s): nothing, in five acts. Act 1: blackout. Act 2: a vortex opens behind the
  // card and pulls in everything around it (even ordinary things torn loose from the edges of the
  // world: a chair, a clock, a book, a lamp, a house). Act 3: the number crumbles into it, the card
  // shrinks, a great eraser scrubs out what is left of the page,
  // and the void takes the screen. Act 4: total darkness and silence: "OBLIVION", and one small
  // candle flame appears in the middle of the dark and is blown out. Act 5: very
  // slowly, the world comes back. It was written for 34.4 s (17.2 s of script); when the wider
  // range made the lowest score rarer it was stretched evenly by K, so every act lasts longer.
  // First the stars go out, and remembered things fade before they are taken (a photo goes blank, a
  // clock unwinds, a book's words lift away); a paper world crumples and is swallowed; a last lit
  // doorway closes; the stars return with the world.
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
    // Ordinary things are torn loose from the edges of the world and spiral into the vortex: a
    // chair, a clock, a book, a lamp, a little house.
    const things = ['chair', 'clock', 'book', 'lamp', 'house'].map(k => ART.storyVoidThing(k));
    for (let i = 0; i < 14; i++) later((2600 + i * 260) * K, () => {
      const a0 = rand(0, 2 * Math.PI), r0 = Math.min(innerWidth, innerHeight) * 0.55, el = picture(back(), 'voidthing', things[i % 5], c.x + Math.cos(a0) * r0, c.y + Math.sin(a0) * r0, rand(56, 84));
      run(0, 2600 * K, t => { const r = r0 * (1 - t) ** 1.5, a = a0 + t * 5; at(el, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); el.style.scale = (1 - t * 0.9).toFixed(2); el.style.rotate = (t * 720).toFixed(0) + 'deg'; if (t === 1) el.remove(); });
    });
    // A great eraser rubs across the page, scrubbing out what is left of it, leaving crumbs.
    later(8400 * K, () => { const ew = Math.min(320, innerWidth * 0.25), er = picture(front(), 'eraser', ART.storyEraser(), -ew, c.y, ew);
      run(0, 1200 * K, t => { const x = -ew + (innerWidth + ew * 2) * t, y = c.y + Math.sin(t * 30) * 60; at(er, x, y);
        if (Math.random() < 0.5) bit(front(), x - ew * 0.45, y, { c: '#e8a0a8', s: rand(3, 6), dy: rand(30, 80), dx: rand(-30, 30), life: 700, fall: true, g: 0 });
        if (t === 1) er.remove(); }); });
    // In the total dark, one small candle flame appears in the middle... and is blown out.
    later(10600 * K, () => { const cd = at(fx(front(), 'floatcandle still lastcandle', { '--delay': '0s', '--life': ms(1600 * K) }), c.x, c.y);
      cd.innerHTML = ART.storyCandle(); cd.style.zIndex = 5;
      later(1200 * K, () => { cd.classList.add('out'); bit(front(), c.x, c.y - 20, { s: 18, c: 'rgba(160,160,170,.5)', dy: -40, life: 1200, g: 0, cls: 'puffball' }); }); });
    const W = innerWidth, H = innerHeight;
    // Before anything else goes, the stars go: a sky full of them, snuffed out one by one.
    const stars = [];
    // The very last of them falls: a shooting star streaks down into the middle and is gone.
    later(3400 * K, () => { const x0 = c.x < W / 2 ? W * 0.9 : W * 0.1, st = fx(back(), 'ostar fall', { '--life': ms(9000) });
      if (x0 > c.x) st.style.scale = '-1 1';   // its tail trails behind it
      run(0, 900 * K, t => { at(st, x0 + (c.x - x0) * t, H * 0.05 + (c.y - H * 0.05) * t); if (t === 1) st.remove(); }); });
    for (let i = 0; i < 40; i++) stars.push(at(fx(back(), 'ostar', { '--life': ms(rand(1400, 5400) * K) }), rand(0, W), rand(0, H * 0.6)));
    // Remembered things drift up out of the dark around the card, and fade before they are taken:
    // a family photograph goes blank, a clock's numerals fall away as its hands run backwards, a
    // storybook's words lift off its pages.
    later(1000 * K, () => {
      const pw = Math.min(W * 0.08, 100), photo = fx(back(), 'ophoto', { '--w': px(pw), '--life': ms(3600 * K) });
      photo.innerHTML = ART.storyFadingPhoto();
      at(photo, c.left - pw * 1.6, c.y - pw * 0.8);
      const cw = Math.min(W * 0.1, 120), clock = fx(back(), 'oclock', { '--w': px(cw), '--life': ms(3800 * K) });
      clock.innerHTML = ART.storyUnwindClock();
      at(clock, c.right + cw * 0.5, c.y - cw * 1.1);
      const bw = Math.min(W * 0.13, 150), book = fx(back(), 'obook', { '--w': px(bw), '--life': ms(4000 * K) });
      book.innerHTML = ART.storyEmptyBook();
      at(book, c.right + bw * 0.3, c.bottom - bw * 0.2);
      // Each of them is then pulled spinning into the vortex.
      [[photo, pw, 4400], [clock, cw, 4600], [book, bw, 4800]].forEach(([el, w, when]) => later((when - 1000) * K, () => {
        const r = el.getBoundingClientRect(), x0 = r.left, y0 = r.top;
        run(0, 1400 * K, t => { at(el, x0 + (c.x - w / 2 - x0) * t * t, y0 + (c.y - w / 2 - y0) * t * t); el.style.scale = (1 - t * 0.95).toFixed(2); el.style.rotate = (t * 540).toFixed(0) + 'deg'; if (t === 1) el.remove(); });
      }));
    });
    // Then the world itself: a painted paper Earth floats up, crumples into a ball, and is swallowed.
    later(5600 * K, () => {
      const gw = Math.min(W * 0.12, 140), globe = fx(back(), 'oglobe', { '--w': px(gw) });
      globe.innerHTML = ART.storyPaperGlobe();
      const x0 = c.x < W / 2 ? W * 0.8 : W * 0.2;
      at(globe, x0 - gw / 2, H * 0.2);
      later(800 * K, () => globe.classList.add('crumple'));
      later(1800 * K, () => run(0, 1200 * K, t => { at(globe, x0 - gw / 2 + (c.x - x0) * t * t, H * 0.2 + (c.y - H * 0.2 - gw / 2) * t * t); globe.style.scale = (0.5 - t * 0.45).toFixed(2); if (t === 1) { globe.remove(); quake(4, 600); } }));
      caption('everything you knew...', 'whisper pale', 200, 2200 * K);
    });
    // When the world comes back, the stars come back with it, one by one.
    later(15400 * K, () => stars.forEach((st, i) => later(i * 40 * K, () => { st.remove(); at(fx(back(), 'ostar back', { '--life': ms(2200 * K) }), rand(0, W), rand(0, H * 0.6)); })));
    // And the star that fell climbs back up out of the middle, to its place in the sky.
    later(15600 * K, () => { const x1 = c.x < W / 2 ? W * 0.9 : W * 0.1, st = fx(back(), 'ostar fall', { '--life': ms(9000) });
      if (x1 < c.x) st.style.scale = '-1 1';   // its tail trails behind it
      run(0, 1200 * K, t => { at(st, c.x + (x1 - c.x) * t, c.y + (H * 0.05 - c.y) * t); if (t === 1) { st.remove(); at(fx(back(), 'ostar back', { '--life': ms(2200 * K) }), x1, H * 0.05); } }); });
    // In the black, far off, one lit doorway is left, someone standing in the light... and the
    // door swings slowly shut on it. Then the last candle.
    later(9400 * K, () => {
      const dw = Math.min(W * 0.06, 72), door = fx(front(), 'odoor', { '--w': px(dw), '--life': ms(1400 * K) });
      door.innerHTML = ART.storyLastDoor();
      door.style.zIndex = 5;
      at(door, c.x - dw / 2, c.y - dw * 1.1);
      later(600 * K, () => { door.classList.add('shut'); quake(2, 300); });
      const halo = glow(front(), c.x, c.y - dw * 0.35, { c: 'rgba(255, 216, 138, .5)', s: dw * 3, life: 900 * K, peak: 0.6 });
      halo.style.zIndex = 5;   // the doorway's warm light on the dark, gone when the door closes
      // Motes of light drift into the doorway before it closes, the last things to leave.
      later(100 * K, () => spray(front(), 24, () => { const a = rand(0, 2 * Math.PI), d = rand(dw, dw * 3);
        return { x: c.x + Math.cos(a) * d, y: c.y - dw * 0.4 + Math.sin(a) * d, dx: -Math.cos(a) * d, dy: -Math.sin(a) * d, s: 3, c: '#ffe8b0', life: 900, delay: rand(0, 500 * K), s0: 1, s1: 0.2, g: 8 }; }));
      caption('goodbye.', 'whisper pale', 400 * K, 1000 * K);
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
  Infinite: 'Out past the Earth (dog, astronaut, probe), the Sun, nebulae, a black hole, the galaxy and universe, an ∞ of every tier, then home',
  Zenith: 'The climb past bears, goats and a yeti: forest, storm, ice and cloud, every tier, to a sunrise summit with a band and kites',
  Transcendent: 'Sacred geometry, a light whale, cranes, koi, a light dragon, lanterns, a temple bell, a stair of light and a spirit deer',
  Mythic: 'Storm god, Olympus, hippocamps, star beasts, heaven breaks, every tier spirals in, muses, gods, the Fates, Pegasus',
  Immortal: 'Braziers, moon phases, a crumbling king, the card burns to ash, a heartbeat, fire flowers, a phoenix reborn and a chick',
  Primordial: 'Darkness, the big bang, nebulas, a molten world and moon, sea monsters, first life crawling ashore, a dinosaur dawn',
  Titanic: "A giant's footsteps, a stone tablet slams down, columns and lightning, a village at its feet, Atlas and a stone hand",
  Legendary: 'Embers, a wall of fire, a dragon, a bard and villagers, riders, the Round Table, a crown and fireworks',
  Exalted: 'A shaft of light, doves and cherubs, a cloud stair, heralds with banners, a harp of light, lilies, an organ, an archangel with a crown, a throne, "ALL RISE", the gates and a city of gold',
  Relic: 'A desert with camels, an explorer and a rising sphinx; the tomb hall with cartouches and a waving mummy; the Eye of Horus, a chest, "UNEARTHED", the mask and treasure heaps',
  Celestial: 'The heavens: an astronomer, a comet, ringed planets, a sky ship, the orrery, the star archer, a new star, the star whale',
  Ethereal: 'A lake at dusk: lanterns, sky jellyfish, a lantern boat, spirit fish, a ghostly stag, the moon, wisps, the aurora',
  Arcane: "A wizard's study: potions, a cat, a crystal ball, rune circles, a staff's beam, orbiting tomes, a blast, a seal",
  Enchanted: 'A glowing forest: vines in flower, an oak wakes, a gate of roots, a rose under glass, a spell, petals, butterflies',
  Fabled: 'A storybook castle, a unicorn, a fairy, a pumpkin coach, a frog prince, a wish, "The End"',
  Storied: 'A pop-up book: castle and trees stand up, a knight gallops by, the legend is written and sealed, pages fly off as birds',
  Heroic: 'Comic-book city: an emblem, KA-POW!, a villain punched into the sky, BOOM!, the story in panels',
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
  Wilted: 'A little flower droops and drops its petals; a watering can gives one drop; a bee wanders off',
  Flat: 'A balloon zooms off, pfffft, and lands limp; the candle blows out, the party hat slides off, a blower flops',
  Dud: 'A firework that fizzles, its stick bonks the card, the crowd slumps, a judge scores 0',
  Bleak: 'Frost, snow, a shiver, icicles, a snowman losing his nose, icy gusts',
  Dismal: 'A rain cloud, pouring rain, a sinking paper boat, an umbrella blown inside out, a soggy sparrow, a wet cat',
  Grim: 'The reaper looms, its scythe swings, an hourglass runs out, tombstones rise by a fresh grave and candles go out',
  Doomed: 'Red heartbeat, cracks, a skull moon, a clock striking midnight, vultures, a funeral bell, a procession with a coffin',
  Haunted: 'Ghosts peek out and fly past; a portrait\'s eyes follow you, a chair rocks itself, a handprint, "GET OUT"',
  Cursed: 'A hex, possession, candles that blow out, a pinned voodoo doll, an amulet, a skull in a crystal ball, a black cat',
  Abyssal: 'Sinks into the deep past a shipwreck and jellyfish... an anglerfish, a giant eye opens, tentacles rise',
  Forsaken: 'A lonely road, crows, an empty swing, tumbleweeds, a CLOSED sign creaking, a door slams, the lamp dies',
  Shattered: 'A teacup smashes, a chandelier falls, a mirror cracks, plates topple, stained glass bursts, the screen shatters, a watch stops',
  Wretched: 'A murky swamp, a sinking rowboat, wisps, toads, flies, a hand from the bog, mud drips down the card',
  Plagued: 'A sickly haze and fevered moon, cobwebs, rats, cockroaches, locusts, boils, the dead-cart, a quarantine flag',
  Damned: 'The ground splits, the gates of hell open, imps, Cerberus, the ferryman, a demon claw, lava, chains, a burning contract',
  Blighted: 'Black rot, a dead farm and windmill, a scarecrow slumps, sunflowers wither, toadstools, the dead tree wakes',
  Oblivion: 'The stars go out, memories fade, a paper world crumples, a vortex swallows the page, an eraser, a last door and candle',
};

async function preview(tier) {
  if (reveal) return;   // let the current reveal finish first
  wakeAudio();
  // A random number from the whole range, described by /api/check: that only looks a number up,
  // so nothing is saved and it doesn't count as a roll. (POST /api/roll would save one.)
  const [r] = crypto.getRandomValues(new Uint32Array(1));
  const hundredths = Math.floor((r / 2 ** 32) * 1_000_000_001) - 500_000_000;   // -5,000,000.00 to 5,000,000.00
  const text = (hundredths < 0 ? '-' : '') + Math.floor(Math.abs(hundredths) / 100) + '.'
             + String(Math.abs(hundredths) % 100).padStart(2, '0');
  const response = await fetch('/api/check?number=' + encodeURIComponent(text));
  if (!response.ok) return;   // the server isn't reachable; the button can be pressed again
  const roll = await response.json();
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
