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
 * stretch below), and sound.js and physics.js use it too, so this one number slows everything
 * together. The preview can play faster for a quick look: ?effects&speed=2 or 4 (set on page load,
 * because the stylesheet is stretched once then). Real rolls always play at the normal speed.
 */
const FX_SPEED = (() => {
  const query = new URLSearchParams(location.search), speed = Number(query.get('speed'));
  return query.has('effects') && [2, 4].includes(speed) ? speed : 1;
})();
const FX_NORMAL_SLOW = 2;   // real rolls; the server's Tier.effectMillis() is FX_MS times this
const FX_SLOW = FX_NORMAL_SLOW / FX_SPEED;

/**
 * Each effect's length as its script is written, in milliseconds (2 s for Noted up to 30 s
 * for Mythic; Transcendent and Infinite carry on up the same curve to 37.7 s). The twelve top
 * tiers, Ethereal to Zenith, are 15% longer than the curve: each gained a closing act. It really plays
 * for FX_SLOW times this: fxLength gives that, and the server's
 * Tier.effectMillis() matches it at the normal speed (FX_NORMAL_SLOW).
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

  // Relic (36.4 s): an ancient relic unearthed, with painted figures and real sand, fire and gold.
  //   1. A desert at dusk, pyramids far off. The wind blows sand across the dunes, a dust devil
  //      whirls across the floor, the ground shakes, and a great painted sphinx rises out of the
  //      sand; its eyes blaze open, then it sinks back into the desert in a cloud of dust.
  //   2. Great stone doors close over the desert and grind open onto a tomb hall, pillars marching
  //      back to a glowing doorway. A cloud of bats bursts out past the card, the torches catch pair
  //      by pair in real fire, sand trickles from cracks in the ceiling, and two painted cartouches
  //      glow into view on the walls either side of the card.
  //   3. The far doorway blazes with gold and "UNEARTHED". A painted scarab of gold whirs out of it,
  //      circles the card and lands on top; gold dust swirls round the card, two fountains of
  //      gold burst up from the floor, and the gold pours up into the card.
  //   4. The treasure: a painted golden mask rises beside the card, the cartouches melt into gold
  //      that streams into it, and gold rains down.
  Relic() {
    const c = cardCenter(), T = FX_MS.Relic, W = innerWidth, H = innerHeight;
    backdrop('radial-gradient(ellipse at 50% 50%, #3a2a12, #0c0803 72%)', 0, 800, T - 2000, 1200, 0.92);
    paintSky(['150,110,60', '190,150,90', '110,80,40', '170,130,80'], 0, 800, T - 2000, 1200, 0.85, 32);
    storyPage(T);
    // A storybook desert at dusk: pyramids far off, inked dunes rolling in front of them.
    const desert = fx(back(), 'storyhills');
    const pyramid = ART.storyPyramid();
    desert.innerHTML = [[0.12, 0.16], [0.24, 0.1], [0.82, 0.13]].map(([x, s2]) => {
      const pw = W * s2 + 60;
      return '<div style="position:absolute;left:' + px(W * x - pw / 2) + ';top:' + px(H * 0.66 - pw * 0.7) + ';width:' + px(pw) + '">' + pyramid + '</div>';
    }).join('') + ART.storyHills(W, H, [{ y: H * 0.68, rise: H * 0.07, color: '#b08a52', inkOp: 0.55 },
      { y: H * 0.82, rise: H * 0.07, color: '#9a7442' }, { y: H * 0.95, rise: H * 0.05, color: '#7e5c32' }]);
    for (const el of desert.querySelectorAll('div')) el.firstChild.style.width = '100%';
    desert.lastChild.style.position = 'absolute';
    desert.lastChild.style.inset = '0';
    appear(desert, 0, 800, T - 2000, 1200);
    quake(4, 4800);
    move('ancient 9s ease-in-out');
    spray(resultCard(), 60, () => ({ x: rand(0, 100) + '%', y: '0%', dx: rand(-30, 30), dy: rand(120, 300), s: rand(2, 5),
                                     c: '#c8a96a', life: rand(1000, 1800), delay: rand(0, 4000), fall: true, g: 0, s0: 1, cls: 'grain' }));
    const SAND = ['#d8b878', '#c8a060', '#e8cc90', '#b08850', '#a07840'], GOLD = ['#ffd86b', '#f0c040', '#e0a92e', '#fff2b0'];
    const sand = Physics.world(back(), { z: 7 });
    // Act 1: the wind blows sand in streams across the dunes, rippling on an unsteady breeze.
    sand.flow(50, 0.004, 0.7, 4800);
    sand.stream(90, 4600, () => ({ x: -10, y: H * rand(0.6, 0.99), vx: rand(180, 340), vy: rand(-30, 10), g: 40, drag: 0.15, s: rand(1, 1.8),
                                   c: pick(['#f4dca8', '#fae6b8', '#6a4a26']), life: rand(2400, 3400), kind: 'dot', twinkle: 0, fadeIn: 0.1 }));
    // A dust devil whirls across the desert floor: sand spirals up a column that leans and sways.
    {
      const grains = [], floor = H * 0.93;
      run(400, 3800, t => {
        const bx = W * (0.12 + 0.66 * t);
        if (grains.length < 260) for (let k = 0; k < 3; k++) {
          const p = sand.add({ x: bx, y: floor, s: rand(0.8, 1.7), c: pick(SAND), life: rand(1400, 2200), free: true, kind: 'dot', twinkle: 0, fadeOut: 0.3 });
          if (p) grains.push({ p, a: rand(0, 2 * Math.PI), h: 0, up: rand(0.5, 0.9), spin: rand(7, 11) });
        }
        for (const g of grains) {
          g.h = Math.min(1, g.h + g.up / 60); g.a += g.spin / 60;
          const r = 8 + g.h * 70, lean = Math.sin(t * 9 + g.h * 2) * 24 * g.h;
          g.p.x = bx + lean + Math.cos(g.a) * r; g.p.y = floor - g.h * H * 0.3 + Math.sin(g.a) * r * 0.25;
        }
      });
    }
    // The hero: a great painted sphinx rises up out of the dunes, sand pouring off it, opens its
    // glowing eyes, and sinks back into the sand in a cloud of dust just before the doors close.
    const sphW = Math.min(W * 0.4, 500), sphX = Math.max(c.right + sphW * 0.25, W - sphW * 0.52), sphH = sphW / 2, ground = H * 0.9 - sphW * 0.22 + sphH / 2;
    const sphinx = fx(back(), 'ssphinx');
    sphinx.innerHTML = ART.storySphinx();
    Object.assign(sphinx.style, { width: px(sphW), left: px(sphX - sphW / 2), top: px(ground - sphH), zIndex: 7, opacity: 0 });   // above the paper and the blowing sand haze
    const rise = u => {   // u = how much of it is out of the sand, 0 to 1
      const down = (1 - u) * sphH * 0.98;
      sphinx.style.transform = 'translateY(' + down.toFixed(1) + 'px)';
      sphinx.style.clipPath = 'inset(0 -20px ' + down.toFixed(1) + 'px -20px)';
      sphinx.style.opacity = u > 0 ? '1' : '0';
    };
    rise(0);
    run(700, 1600, t => {
      const u = 1 - (1 - t) ** 2;
      rise(u);
      for (let k = 0; k < 4; k++) sand.add({ x: sphX + rand(-sphW * 0.48, sphW * 0.48), y: ground - sphH * u * rand(0.2, 0.9), vx: rand(-20, 20), vy: rand(0, 40), g: 700, drag: 0.2, s: rand(0.8, 1.5), c: pick(SAND), life: 800, kind: 'dot', twinkle: 0 });
      if (Math.random() < 0.3) sand.add({ x: sphX + rand(-sphW * 0.5, sphW * 0.5), y: ground, vx: rand(-40, 40), vy: -rand(10, 40), drag: 1, s: rand(20, 36), c: pick(SAND), a: 0.3, kind: 'smoke', life: 1200 });
    });
    later(700, () => quake(6, 1600));
    // Its eyes blaze open...
    later(3000, () => {
      const [ex, ey] = ART.SPHINX_EYE, px0 = sphX - sphW / 2 + ex / 240 * sphW, py0 = ground - sphH + ey / 240 * sphW;
      sphinx.classList.add('lit');
      glow(back(), px0, py0, { c: 'rgba(255,216,107,.9)', s: sphW * 0.22, life: 1300, peak: 0.9 }).style.zIndex = 7;
      quake(5, 600);
    });
    // ...and it sinks back into the desert in a cloud of dust.
    later(4000, () => {
      run(0, 700, t => rise(1 - t * t));
      sand.emit(30, () => ({ x: sphX + rand(-sphW * 0.5, sphW * 0.5), y: ground - rand(0, 10), vx: rand(-80, 80), vy: -rand(20, 80), drag: 1, s: rand(24, 44), c: pick(SAND), a: 0.4, kind: 'smoke', life: rand(900, 1500) }));
      sand.emit(50, () => ({ x: sphX + rand(-sphW * 0.5, sphW * 0.5), y: ground, vx: rand(-120, 120), vy: -rand(80, 240), g: 700, s: rand(1, 1.8), c: pick(SAND), kind: 'dot', twinkle: 0, life: rand(600, 1000) }));
      quake(7, 700);
      later(720, () => sphinx.remove());
    });

    // Act 2: great stone doors close over the desert, then grind open onto a tomb hall.
    const k = Math.max(W / 1000, H / 700), ox = (W - 1000 * k) / 2, oy = (H - 700 * k) / 2;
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
    const air = Physics.world(back(), { z: 7 }), flames = Physics.world(back(), { z: 3 });   // the flames stand behind the hall's paper grain, like the old torches
    // As the doors grind open a cloud of bats bursts out of the dark, fluttering away past the card.
    later(5600, () => {
      const bats = Physics.world(front());
      bats.flow(160, 0.01, 2.5, 2000);
      bats.emit(70, () => { const a = rand(0, 2 * Math.PI), v = rand(200, 520);
        return { x: c.x + rand(-40, 40), y: c.y + rand(-30, 30), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 60, drag: 0.2, s: rand(2, 3.4), c: pick(['#1a120c', '#2a1e14']),
                 life: rand(1400, 1900), kind: 'dot', twinkle: 0.6, fadeIn: 0.05, fadeOut: 0.2, delay: rand(0, 400) }; });
    });
    // The torches catch, pair by pair, going back into the dark: real fire, with smoke.
    for (let i = 0; i < 4; i++) later(6400 + i * 650, () => {
      for (const [tx, ty, sz] of torches.slice(i * 2, i * 2 + 2)) {
        const x = hx(tx), y = hy(ty), w = 34 * sz * k, left = T - 6400 - i * 650 - 1200;
        flameStream(flames, x, y - w * 0.2, w * 0.28, 50 + sz * 30, left, 0.5 + sz * 0.4);
        flames.stream(3, left, () => ({ x: x + rand(-3, 3), y: y - w * 0.8, vx: rand(-10, 10), vy: -rand(20, 50), drag: 0.4, s: rand(8, 16), c: '#3a2a1a', a: 0.35, kind: 'smoke', life: rand(1400, 2000) }));
        glow(back(), x, y - w * 0.8, { c: 'rgba(255,170,70,.75)', s: w * 7, life: left - 200, peak: 0.6 });
        flames.emit(12, () => ({ x, y: y - w * 0.3, vx: rand(-60, 60), vy: -rand(80, 200), g: 300, drag: 0.5, s: rand(1, 2), c: '#ffe08a', life: rand(400, 700) }));
      }
    });
    // Sand trickles in thin streams from cracks in the ceiling, splashing where it lands.
    for (let s = 0; s < 4; s++) later(6600 + s * 500, () => {
      const sx = W * rand(0.1, 0.9), floor = H * rand(0.9, 0.98);
      air.stream(45, 3200, () => ({ x: sx + rand(-2, 2), y: hy(150), vy: rand(20, 60), g: 800, drag: 0, s: rand(0.8, 1.4), c: pick(SAND), kind: 'dot', twinkle: 0,
        life: 1000, onDie: p => { if (Math.random() < 0.3) air.add({ x: p.x, y: Math.min(p.y, floor), vx: rand(-60, 60), vy: -rand(30, 80), g: 600, s: 1, c: pick(SAND), kind: 'dot', twinkle: 0, life: 300 }); } }));
    });
    // Painted cartouches glow into view on the walls either side of the card, each a gold rope
    // ring round a name written in hieroglyphs.
    const cartouches = [];
    [[c.left - 60, 7000], [c.right + 60, 7300]].forEach(([x, when]) => later(when, () => {
      if (x < 30 || x > W - 30) return;
      const cw = Math.min(62, W * 0.05), el = fx(back(), 'scartouche');
      el.innerHTML = ART.storyCartouche();
      Object.assign(el.style, { width: px(cw), left: px(x - cw / 2), top: px(c.y - cw * 1.25), zIndex: 6 });
      appear(el, 900, 1200, T - when - 900 - 1200 - 1500, 600);
      cartouches.push({ el, x, y: c.y });
      glow(back(), x, c.y, { c: 'rgba(255,214,120,.6)', s: 220, life: 2600, peak: 0.6, delay: 900 });
    }));

    // Act 3: the far doorway blazes with gold, and the card gleams back to life.
    const dx = hx(500), dy = hy(400);
    later(10000, () => {
      glow(back(), dx, dy, { c: 'rgba(255,224,150,.9)', s: 260 * k, life: T - 10000 - 600, peak: 0.85 });
      rays(back(), dx, dy, { c: 'rgba(255, 220, 140, .4)', size: Math.max(W, H) * 1.6, life: T - 10000 - 600, spin: 25 });
      move('gleam 2s ease-out, gleam 2s ease-out 2s');
      // The last of the stone crust cracks off the card in flakes as it comes back to life.
      spray(back(), 30, () => { const side = Math.floor(rand(0, 4)), along = rand(0, 1);
        return { x: side < 2 ? c.left + c.width * along : side === 2 ? c.left : c.right, y: side === 0 ? c.top : side === 1 ? c.bottom : c.top + c.height * along,
                 dx: rand(-80, 80), dy: rand(40, 160), s: rand(8, 14), c: pick(['#b8a07a', '#9a8a6a', '#c8b48a']), life: rand(900, 1400), fall: true, spin: rand(-400, 400), g: 0, shape: 'sshard', cls: 'inked' }; });
      title('UNEARTHED', 'relic', 600, 4400);
      // Gold dust pours out of the doorway and swirls round the card, faster as it closes in.
      // Each mote is steered onto an oval just outside the card's edge and carried round it.
      const swirl = Physics.world(back(), { z: 7, trail: 0.85 }), RX = c.width * 0.5 + 60, RY = c.height * 0.5 + 40;
      swirl.force((p, dt) => {
        const ex = (p.x - c.x) / RX, ey = (p.y - c.y) / RY, r = Math.hypot(ex, ey) || 1, a = Math.atan2(ey, ex);
        const tx = c.x + Math.cos(a) * RX, ty = c.y + Math.sin(a) * RY;   // the nearest point on the oval, roughly
        p.vx += ((tx - p.x) * 4 - Math.sin(a) * RX * 1.6 - p.vx) * dt * 2;
        p.vy += ((ty - p.y) * 4 + Math.cos(a) * RY * 1.6 - p.vy) * dt * 2;
        void r;
      }, 4800);
      swirl.stream(60, 3600, () => ({ x: dx + rand(-20, 20), y: dy + rand(-20, 20), vx: rand(-120, 120), vy: rand(-120, 120), drag: 0.6, s: rand(1.4, 2.6), c: pick(GOLD), life: rand(1600, 2400), twinkle: 0.4, kind: 'over' }));
    });
    // A painted scarab of gold whirs out of the doorway on beating wings, circles the card twice
    // and lands on its top corner, folding its wings and shedding gold dust.
    later(11200, () => {
      const sw = Math.min(150, W * 0.11), rx = c.width * 0.5 + 70, ry = c.height * 0.5 + 50;
      const bug = fx(front(), 'sscarab wscarab');
      bug.innerHTML = ART.storyScarabOfGold();
      bug.style.width = px(sw);
      const life = T - 11200 - 900;
      run(0, life, t => {
        const u = Math.min(1, t * life / 3200), a = Math.PI / 2 + u * 4 * Math.PI, out = Math.min(1, u * 4), land = Math.max(0, (u - 0.8) / 0.2);
        const x = dx + (c.x + Math.cos(a) * rx * (1 - land) + (c.width * 0.5 - sw * 0.25) * land - dx) * out;
        const y = dy + (c.y + Math.sin(a) * ry * (1 - land) - (c.height * 0.5 + sw * 0.34) * land - dy) * out;   // perched above the corner, clear of the card's text
        const rot = (1 - land) * (Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx) + Math.PI / 2);
        bug.style.transform = 'translate(' + (x - sw / 2).toFixed(1) + 'px, ' + (y - sw * 0.375).toFixed(1) + 'px) rotate(' + rot.toFixed(3) + 'rad) scale(' + (0.4 + 0.6 * out).toFixed(3) + ')';
        bug.style.opacity = Math.min(1, out * 2, (1 - t) * life / 300).toFixed(2);
        if (land === 1) bug.classList.add('landed');
        if (u < 1 && Math.random() < 0.5) sand.add({ x: x + rand(-sw * 0.3, sw * 0.3), y: y + rand(-sw * 0.2, sw * 0.2), vy: rand(20, 60), g: 80, s: rand(1, 1.8), c: pick(GOLD), life: 800 });
        if (t === 1) bug.remove();
      });
    });
    // Two fountains of gold burst up out of the floor either side of the card, the coins bouncing
    // where they land...
    const floorY = H * 0.93, spouts = [Math.max(40, c.left - 110), Math.min(W - 40, c.right + 110)];
    air.floor(floorY, 0.35);
    const coins = [];
    later(12400, () => {
      for (const chX of spouts) {
        glow(back(), chX, floorY, { c: 'rgba(255,224,140,.8)', s: 300, life: 1600, peak: 0.8 });
        air.stream(70, 900, () => { const p = { x: chX + rand(-10, 10), y: floorY - 4, vx: rand(-150, 150), vy: -rand(380, 640), g: 900, drag: 0.1, s: rand(2.2, 3.4),
          c: pick(GOLD), kind: 'dot', twinkle: 0.3, life: 2600, bounce: true }; coins.push(p); return p; });
        air.emit(10, () => ({ x: chX, y: floorY - 4, vx: rand(-120, 120), vy: -rand(300, 500), g: 900, s: rand(2.5, 3.5), c: pick(['#e0403a', '#4ac0a0', '#4a7ad8']), kind: 'dot', twinkle: 0.4, life: 1800, bounce: true }));
      }
      quake(3, 300);
    });
    // ...then the gold lifts off the floor and pours up into the card, which flares with it.
    later(13700, () => {
      air.force(p => { if (!p.bounce || p.kind !== 'dot') return; p.g = 0; p.bounce = false; p.pull = true; }, 100);
      air.force((p, dt) => { if (!p.pull) return; const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1;
        p.vx += (dx / d * 1400 - p.vx * 1.5) * dt; p.vy += (dy / d * 1400 - p.vy * 1.5) * dt; if (d < 40) p.life = Math.min(p.life, p.age + 0.05); }, 1000);
      later(700, () => { glow(back(), c.x, c.y, { c: 'rgba(255,216,107,.85)', s: Math.max(c.width, c.height) * 1.8, life: 900, peak: 0.8 }); move('gleam 1.2s ease-out'); });
      void coins;
    });
    // Closing act: the treasure. A painted golden mask rises beside the card in a blaze of light,
    // its headdress striped gold and lapis blue; the cartouches dissolve into gold that streams
    // into it, and gold rains down.
    later(14800, () => {
      const c2 = cardCenter(), life = T - 14800 - 300, side = c2.left, roomy = side > 170;
      // Beside the card if there is room for it, otherwise smaller, above it.
      const mw = roomy ? Math.min(side * 0.82, H * 0.4, 340) : Math.min(c2.top * 0.7, 170), mh = mw * 1.25, mx = roomy ? side / 2 : c2.x;
      const y1 = roomy ? H * 0.52 : c2.top * 0.5;
      rays(back(), mx, y1, { c: 'rgba(255, 216, 107, .45)', life, spin: 30 });
      glow(back(), mx, y1, { c: 'rgba(255, 200, 90, .55)', s: mw * 2, life, peak: 0.6 });
      const mask = fx(back(), 'smask');
      mask.innerHTML = ART.storyGoldMask();
      Object.assign(mask.style, { width: px(mw), left: px(mx - mw / 2), top: px(y1 - mh * 0.45), zIndex: 7 });
      run(0, life, t => {
        const u = Math.min(1, t * life / 2600), e = 1 - (1 - u) ** 3;
        mask.style.transform = 'translateY(' + (60 * (1 - e)).toFixed(1) + 'px)';
        mask.style.opacity = Math.min(1, u * 2.5, (1 - t) * life / 400).toFixed(2);
        if (t === 1) mask.remove();
      });
      // The cartouches melt into gold dust that streams into the mask.
      for (const { el, x, y } of cartouches) {
        el.style.animation = 'none'; el.style.opacity = '1'; void el.offsetWidth;
        el.style.transition = 'opacity ' + ms(900); el.style.opacity = '0';
        air.emit(110, () => ({ x: x + rand(-20, 20), y: y + rand(-60, 60), vx: rand(-60, 60), vy: rand(-60, 60), s: rand(1.4, 2.4), c: pick(GOLD), kind: 'over', life: 1400, toMask: true, delay: rand(0, 600) }));
      }
      air.force((p, dt) => { if (!p.toMask) return; p.vx += ((mx - p.x) * 3 - p.vx) * dt * 2; p.vy += ((y1 - p.y) * 3 - p.vy) * dt * 2; }, 2000);
      const rain = Physics.world(front());
      rain.stream(70, 2600, () => ({ x: rand(0, W), y: -10, vx: rand(-30, 30), vy: rand(80, 200), g: 500, s: rand(2, 3.2), c: pick(GOLD), kind: 'dot', twinkle: 0.5, life: rand(1600, 2400) }));
      caption('The treasure was real.', 'whisper', 700, 1700);
    });
  },

  // Exalted (40.8 s): raised on high, with painted figures among real light, mist and gold.
  //   1. Darkness, then a shaft of light comes down onto the card between great banks of mist; bells
  //      peal somewhere high above in rings of gold, and a flock of white doves spirals up the light.
  //   2. Light swells from below, the mist banks part like curtains, and a stairway of cloud builds
  //      itself up to the card from both corners as it is lifted; lanterns climb it one after
  //      another. Two heralds of light swoop in beside the card and blow fanfares in bursts of gold,
  //      a painted golden harp beside the stairway rings with every one, and painted feathers drift down.
  //   3. A painted rose window glows behind the card, a halo, "ALL RISE", petals circle
  //      the card, golden light streams up the page, and great painted angel wings unfold behind it.
  //   4. A road of gold runs up to the card, doves pour out, "Welcome home.", and a painted laurel
  //      crown of gold comes down and settles on the card.
  Exalted() {
    const c = cardCenter(), T = FX_MS.Exalted, W = innerWidth, ih = innerHeight;
    backdrop('radial-gradient(ellipse at 50% 30%, #2a1a10, #050302 72%)', 0, 900, T - 2100, 1200, 0.94);
    paintSky(['120,80,40', '170,120,60', '70,45,25', '150,110,80'], 0, 900, T - 2100, 1200, 0.8, 32);
    storyPage(T);
    at(fx(back(), 'pillar down', { '--life': ms(T - 1600) }), c.x, null).style.width = px(c.width * 0.8);
    const GOLD = ['#ffd86b', '#f0c040', '#ffe9a8', '#fff2d6'], WHITE = ['#ffffff', '#fffaf0', '#fff2d6'];
    const sky = Physics.world(back(), { z: 7 }), air = Physics.world(back(), { z: 7 }), near = Physics.world(front());
    // Motes of light drift down the shaft.
    sky.stream(18, 6000, () => ({ x: c.x + rand(-c.width * 0.35, c.width * 0.35), y: rand(-10, c.y * 0.6), vy: rand(20, 60), drag: 0.2, s: rand(1.2, 2.2), c: '#fff2d6', life: rand(2500, 4000), twinkle: 0.5, delay: rand(0, 800) }));
    // Great banks of mist hang either side of the dark; when the light swells they part like
    // curtains and drift away.
    const banks = sky.emit(260, i => { const side = i % 2 ? 1 : -1, u = Math.random();
      return { x: W / 2 + side * rand(W * 0.22, W * 0.55), y: ih * (0.12 + u * 0.8) + rand(-30, 30), vx: rand(-4, 4), vy: rand(-3, 3), drag: 0.6, s: rand(110, 200), c: pick(['#e8dcc8', '#d8c8b0', '#f4ecdc']),
               a: rand(0.08, 0.14), kind: 'mist', life: T - 1600, fadeIn: 0.03, fadeOut: 0.06, side }; });
    later(4800, () => banks.forEach(p => { p.vx = p.side * rand(120, 220); p.drag = 0.5; }));
    // Bells peal high above: rings of gold ripple out of the dark, with a shiver of sparks.
    const bx = W - Math.max(70, (W - c.right) * 0.45), by = Math.max(60, c.top * 0.55);
    for (const when of [1800, 5000, 12000, 17400]) later(when, () => {
      for (const d of [0, 180, 360]) ring(back(), bx, by, { c: '#ffe08a', to: 6, life: 1100, w: 3, delay: d });
      sky.emit(24, () => { const a = rand(0, 2 * Math.PI), v = rand(60, 160); return { x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.2, s: rand(1.2, 2), c: pick(GOLD), life: rand(700, 1100) }; });
    });
    // A flock of white doves spirals up the shaft of light, round and round, higher and higher.
    later(900, () => {
      const birds = air.emit(110, i => ({ x: c.x + rand(-60, 60), y: ih + rand(10, 120), s: rand(2.4, 3.4), c: pick(WHITE), kind: 'over', twinkle: 0.2, life: 3900, free: true,
        phase: rand(0, 2 * Math.PI) + (i % 7), dir: i % 2 ? 1 : -1, lag: rand(0, 0.25), r: rand(0.8, 1.15) }));
      run(0, 3600, t => birds.forEach(b => {
        const u = Math.max(0, t - b.lag) / (1 - b.lag), a = b.phase + b.dir * u * 3 * Math.PI;
        const tx = c.x + Math.cos(a) * c.width * 0.68 * (1 - u * 0.3) * b.r, ty = ih + 30 - u * (ih + 90) + Math.sin(a * 2) * 10;
        b.x += (tx - b.x) * 0.15; b.y += (ty - b.y) * 0.15;
      }));
    });
    // Act 2: light swells from below.
    later(4800, () => {
      move('exalt ' + ms(T - 5400) + ' ease-in-out');
      glow(back(), c.x, ih, { c: 'rgba(255, 232, 200, .9)', s: Math.max(W, ih), life: 1600, peak: 0.85 });
      quake(4, 600);
    });
    // A stairway of cloud builds itself, step by step, up from both corners of the page to the card:
    // each step a puff of mist with a bright, flat top.
    const stair = (side, u) => [side < 0 ? W * 0.02 + (c.left - W * 0.02 + 20) * u : W * 0.98 - (W * 0.98 - c.right + 20) * u, ih * 1.02 + (c.bottom + 30 - ih * 1.02) * u];
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const u = i / 6, [x, y] = stair(side, u), cw = Math.max(120, Math.min(260, W * 0.16)) * (1 - u * 0.35), left = T - 5000 - i * 260 - 2600;
      later(5000 + i * 260 + (side > 0 ? 130 : 0), () => {
        sky.emit(6, () => ({ x: x + rand(-cw * 0.35, cw * 0.35), y: y + rand(-6, 10), s: rand(cw * 0.25, cw * 0.4), c: '#fff6e8', a: 0.4, kind: 'mist', life: left, fadeIn: 0.05, fadeOut: 0.1, drag: 3 }));
        air.emit(40, () => { const k = rand(-1, 1); return { x: x + k * cw * 0.45, y: y - cw * 0.08 + Math.abs(k) * cw * 0.05 + rand(-3, 3), s: rand(1.6, 2.6), c: pick(WHITE), kind: 'over', twinkle: 0.15,
          life: left, fadeIn: 0.05, fadeOut: 0.1, drag: 4, vx: rand(-20, 20), vy: rand(-20, 20) }; });
      });
    }
    // Lanterns climb the cloud stairs, one after another, up towards the card, and go out in a puff of light.
    for (let i = 0; i < 6; i++) later(6600 + i * 700, () => {
      const side = i % 2 ? 1 : -1, lamp = air.add({ x: 0, y: 0, s: 5, c: '#ffe2a0', kind: 'over', twinkle: 0.4, life: 3500, free: true });
      run(0, 3400, t => {
        const [x, y] = stair(side, t * 0.95);
        lamp.x = x; lamp.y = y - 26 - Math.abs(Math.sin(t * 20)) * 3;
        if (Math.random() < 0.5) air.add({ x: lamp.x, y: lamp.y, vx: rand(-15, 15), vy: rand(-30, -5), s: rand(0.8, 1.5), c: pick(GOLD), life: 600 });
        if (t === 1) air.emit(16, () => { const a = rand(0, 2 * Math.PI); return { x: lamp.x, y: lamp.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, drag: 2, s: rand(1, 2), c: pick(GOLD), life: 600 }; });
      });
    });
    // Two heralds of light swoop down to either side of the card, shining there like stars...
    const hw = Math.min(W * 0.21, 250), hy = Math.max(60, c.top - hw * 0.25);
    const heralds = [-1, 1].map(side => ({ side, x: side < 0 ? Math.max(40, c.left - hw * 0.35) : Math.min(W - 40, c.right + hw * 0.35) }));
    later(6300, () => {
      const trail = Physics.world(back(), { z: 7, trail: 0.88 });
      heralds.forEach(h => {
        const star = trail.add({ x: h.x + h.side * W * 0.4, y: hy - ih * 0.5, s: 6, c: '#fff6d8', kind: 'over', twinkle: 0.3, life: T - 6300 - 2600, free: true });
        run(0, 1400, t => { const e = backOut(t, 1.2); star.x = h.x + h.side * (1 - e) * W * 0.4; star.y = hy - (1 - e) * ih * 0.5; });
        later(1400, () => run(0, T - 6300 - 1400 - 3000, t => { star.x = h.x + Math.sin(t * 30 + h.side) * 4; star.y = hy + Math.sin(t * 20 + h.side) * 8; }));
        glow(back(), h.x, hy, { c: 'rgba(255, 236, 180, .7)', s: 180, life: T - 6300 - 2600, peak: 0.6, delay: 1200 }).style.zIndex = 7;
      });
    });
    // ...and blow fanfares: cones of gold sparks burst out of them, with a ring of sound.
    for (const when of [7800, 9200, 12400]) later(when, () => heralds.forEach(h => {
      ring(back(), h.x, hy, { c: '#ffe08a', to: 5, life: 700, w: 3 });
      near.emit(when < 12000 ? 40 : 20, () => { const a = -Math.PI / 2 - h.side * rand(0.3, 1.1), v = rand(220, 480);
        return { x: h.x, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.4, g: 60, s: rand(1.4, 2.6), c: pick(GOLD), kind: 'over', life: rand(900, 1400) }; });
    }));
    // A painted golden harp stands beside the stairway. Every fanfare plucks its strings, which
    // quiver and settle back, and gold sparks fly off them.
    const harpW = Math.min(150, W * 0.11), harpX = Math.max(harpW * 0.6, c.left - harpW * 1.3), harpY = ih * 0.62;
    let harp = null;
    later(7000, () => {
      harp = figure(back(), 'sharp', ART.storyHarp(), harpW * 1.3, harpX, harpY);
      appear(harp, 0, 900, T - 7000 - 900 - 2400, 900);
    });
    for (const when of [7800, 9200, 11000, 12400]) later(when, () => {
      if (!harp) return;
      harp.classList.remove('pluck'); void harp.offsetWidth; harp.classList.add('pluck');
      air.emit(8, () => ({ x: harpX + rand(-harpW * 0.3, harpW * 0.3), y: harpY + rand(-harpW * 0.5, harpW * 0.5), vx: rand(20, 60), vy: -rand(30, 80), s: rand(1.2, 2), c: pick(GOLD), kind: 'over', life: 1200 }));
    });
    // Painted feathers drift down, swaying and turning like falling leaves.
    later(6200, () => {
      const feather = ART.storyFeather();
      for (let i = 0; i < 14; i++) later(rand(200, T - 14000), () => {
        const el = fx(i % 3 ? back() : front(), 'sfeather'), w = rand(18, 34), x0 = rand(0, W), sway = rand(30, 80), k = rand(2.5, 4.5), p = rand(0, 6);
        el.style.width = px(w);
        el.innerHTML = feather;
        run(0, rand(6000, 8500), t => {
          const x = x0 + Math.sin(t * k * Math.PI + p) * sway, y = -100 + t * (ih + 200);
          el.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px) rotate(' + (Math.cos(t * k * Math.PI + p) * 40 + 20).toFixed(1) + 'deg)';
          if (t === 1) el.remove();
        });
      });
    });
    // Golden pollen rises from the foot of the page as the light swells.
    later(5200, () => air.stream(8, 6000, () => ({ x: rand(0, W), y: ih + 4, vx: rand(-20, 20), vy: -rand(40, 110), drag: 0.3, s: rand(1, 2), c: pick(GOLD), life: rand(1800, 2600), twinkle: 0.5 })));
    // Act 3: a cathedral's rose window glows behind the card.
    later(11000, () => {
      const rose = at(fx(back(), 'rosewin'), c.x, c.y), rs = Math.hypot(c.width, c.height) * 1.6;   // big enough that its glass shows round the card
      rose.style.width = px(rs);
      rose.innerHTML = ART.storyRoseWindow();
      appear(rose, 0, 1400, T - 11000 - 2600, 1200);
      // As the wings of light unfold over it, the window dims so they stand out against it.
      later(2000, () => { rose.style.transition = 'filter ' + ms(1200); rose.style.filter = 'brightness(.4) saturate(.7) drop-shadow(0 0 24px rgba(255, 220, 150, .4))'; });
      fx(resultCard(), 'halo', { '--life': ms(T - 11400) });
      glow(back(), c.x, c.y, { c: '#fff2d6', s: 1200, life: T - 11600, peak: 0.6 });
      rays(back(), c.x, c.y, { c: 'rgba(255, 230, 180, .45)', life: T - 11600, spin: 25 });
      title('ALL RISE', 'exalted', 1000, 4500, null, Math.max(50, c.top - 80));   // above the card, not behind its text
      // Rose petals circle the card and drift away.
      const petals = near.emit(60, i => ({ x: c.x, y: c.y, s: rand(2, 3), c: pick(['#ff9fb8', '#ffd0dc', '#fff2d6']), kind: 'dot', twinkle: 0, life: 4400, free: true, phase: (i / 60) * 2 * Math.PI, rr: rand(0.9, 1.1), delay: 400 }));
      run(400, 3600, t => petals.forEach(p => { const a = p.phase + t * 2 * Math.PI, e = Math.min(1, t * 3);
        p.x = c.x + Math.cos(a) * (c.width * 0.5 + 70) * p.rr * e; p.y = c.y + Math.sin(a) * (c.height * 0.5 + 50) * p.rr * e + t * t * 60; }));
      later(4000, () => petals.forEach(p => { p.free = false; p.vx = rand(-40, 40); p.vy = rand(20, 80); p.g = 60; p.drag = 0.6; }));
      // Golden light streams up the page.
      air.stream(12, T - 14200, () => ({ x: rand(0, W), y: ih + 10, vx: rand(-15, 15), vy: -rand(ih * 0.25, ih * 0.5), drag: 0.1, s: rand(1.4, 2.6), c: pick(['#ffe08a', '#fff2d6', '#ffb86b']), life: rand(1800, 3000), twinkle: 0.4 }));
    });
    // The hero: great painted angel wings unfold behind the card and beat slowly.
    later(13200, () => {
      const c2 = cardCenter(), ww = Math.min(W * 0.92, c2.width * 2.1), life = T - 13200 - 500, cy = c2.y - ww * 0.1;
      const wings = figure(back(), 'swings', ART.storyAngelWings(), ww, c2.x, cy);
      const [gl, gr] = wings.querySelectorAll('.awing');
      run(0, life, t => {
        const ms2 = t * life, open = backOut(Math.min(1, ms2 / 1600), 1.1), beat = ms2 > 1600 ? Math.sin((ms2 - 1600) / 1000 * Math.PI * 0.9) * 4 : 0;
        const fold = (1 - open) * 55;
        gl.style.rotate = (fold - beat).toFixed(2) + 'deg'; gr.style.rotate = (-fold + beat).toFixed(2) + 'deg';
        wings.place(c2.x, cy, { scale: 0.55 + 0.45 * Math.min(1, open), op: Math.min(1, ms2 / 500, (1 - t) * life / 500) });
        if (t === 1) wings.remove();
      });
      glow(back(), c2.x, cy, { c: 'rgba(255, 246, 214, .8)', s: ww * 0.9, life, peak: 0.5 });
    });
    // Closing act: a road of gold runs up the page to the card, doves pour out, and the card is welcomed home.
    later(16700, () => {
      const c2 = cardCenter(), life = T - 16700 - 900;
      glow(back(), c2.x, c2.y, { c: 'rgba(255,246,214,.95)', s: Math.max(W, ih) * 0.9, life: life - 300, peak: 0.6, delay: 500 });
      air.stream(120, life - 600, () => { const u = Math.random(), x0 = c2.x + (u - 0.5) * Math.min(W * 0.6, 600);
        return { x: x0, y: ih + 6, vx: (c2.x + (u - 0.5) * c2.width * 0.3 - x0) * 0.9, vy: -(ih - c2.bottom) * 0.9, drag: 0, s: rand(1.2, 2.2), c: pick(GOLD), kind: 'over', twinkle: 0.2, life: 1100 }; });
      caption('Welcome home.', 'whisper', 900, 1600);
      later(800, () => near.emit(80, () => { const a = -Math.PI / 2 + rand(-1.2, 1.2), v = rand(300, 600);
        return { x: c2.x + rand(-40, 40), y: c2.top + 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.4, s: rand(2, 3), c: pick(WHITE), kind: 'over', twinkle: 0.2, life: rand(1600, 2200) }; }));
    });
    // The second hero: a painted laurel crown of gold comes down out of the light above the card
    // and settles on its top edge with a ring of gold.
    later(17000, () => {
      const c2 = cardCenter(), lw = Math.min(c2.width * 0.55, 260), life = T - 17000 - 300;
      const topNow = () => resultCard().getBoundingClientRect().top - lw * 0.1;   // the card is still settling, so follow it
      const laurel = figure(front(), 'slaurel', ART.storyLaurel(), lw, c2.x, -lw);
      run(0, life, t => { const k = Math.min(1, t * life / 1400), y = -lw + (topNow() + lw) * (1 - (1 - k) ** 3);
        laurel.place(c2.x, y, { op: Math.min(1, k * 3, (1 - t) * life / 300) }); if (t === 1) laurel.remove(); });
      later(1400, () => {
        const c2 = cardCenter();
        ring(front(), c2.x, c2.top, { c: '#ffd86b', to: 10, life: 1100, w: 4 });
        glow(back(), c2.x, c2.top, { c: 'rgba(255, 216, 107, .9)', s: c2.width * 1.6, life: 1600, peak: 0.85 });
        near.emit(30, () => { const a = rand(0, 2 * Math.PI), v = rand(80, 240); return { x: c2.x, y: c2.top, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.5, s: rand(1.4, 2.4), c: '#ffe9a8', life: rand(700, 1200) }; });
        move('gleam 1.4s ease-out');
      });
    });
  },

  // Legendary (45.8 s): the stuff of legends, with painted figures among real fire and light.
  //   1. A storybook land at night, a castle on the far hill; a campfire crackles at the foot of
  //      the page as the tale begins, and embers rise.
  //   2. A painted knight's shield rises on the near hill, and the castle's beacon bursts into flame.
  //   3. The drawn dragon comes out of the night, small and hazy far off, swoops on the shield and
  //      breathes a torrent of flame that breaks on it in a spray of bouncing sparks; a painted
  //      sword rises over the shield and flashes, and the dragon flees over it.
  //   4. A painted crown comes down onto the card, fireworks, "LEGENDARY" in flames; torches bob along
  //      the foot of the page as the crowd cheers, and riders' pennants stream along the far hill.
  //   5. A ring of little shields pops up round the card, and the sword comes down into a mossy stone.
  Legendary() {
    const c = cardCenter(), T = FX_MS.Legendary, W = innerWidth, H = innerHeight;
    backdrop('radial-gradient(ellipse at 50% 70%, #3a0d02, #080100 72%)', 0, 900, T - 2100, 1200, 0.92);
    paintSky(['150,40,10', '200,80,20', '80,15,5', '120,50,30'], 0, 900, T - 2100, 1200, 0.9, 36);
    storyPage(T);
    // A storybook land at night: dark hills, a castle with lit windows on the far one.
    const hills = fx(back(), 'storyhills');
    hills.innerHTML = ART.storyHills(W, H, [{ y: H * 0.62, rise: H * 0.12, color: '#4a1a16', inkOp: 0.6 },
      { y: H * 0.78, rise: H * 0.08, color: '#2e110e' }, { y: H * 0.93, rise: H * 0.05, color: '#1c0a08' }], W * 0.86);
    appear(hills, 0, 900, T - 2100, 1200);
    quake(3, 3800);
    const GOLD = ['#ffd86b', '#f0c040', '#ffe9a8', '#fff2b0'];
    const air = Physics.world(back(), { z: 7 }), fire = Physics.world(back(), { z: 7 }), near = Physics.world(front());
    // Embers rise all through the first acts.
    air.stream(14, 13000, () => ({ x: rand(0, W), y: H + 4, vx: rand(-40, 40), vy: -rand(H * 0.25, H * 0.5), drag: 0.4, s: rand(1, 2), c: pick(['#ffe08a', '#ffb03b', '#ff7a1a']), life: rand(1800, 3000), twinkle: 0.6 }));
    // Act 1: a campfire at the foot of the page, beside the card, as the tale begins.
    const fireX = Math.min(W - 60, c.right + Math.max(60, (W - c.right) * 0.45)), fireY = H * 0.95;
    flameStream(fire, fireX, fireY, 16, 60, 13000, 1.1);
    fire.stream(4, 13000, () => ({ x: fireX + rand(-6, 6), y: fireY - 50, vx: rand(-10, 10), vy: -rand(30, 60), drag: 0.4, s: rand(14, 24), c: '#2a1a14', a: 0.3, kind: 'smoke', life: rand(1600, 2400) }));
    glow(back(), fireX, fireY - 20, { c: 'rgba(255, 150, 60, .75)', s: 260, life: 13000, peak: 0.65 });
    caption('Gather round, and hear the legend...', 'story', 500, 2600);
    for (let k = 0; k < 9; k++) later(600 + k * 1300, () => fire.emit(10, () => ({ x: fireX + rand(-8, 8), y: fireY - 20, vx: rand(-40, 40), vy: -rand(150, 320), g: 120, drag: 0.5, s: rand(1, 1.8), c: pick(['#ffb03b', '#ffe08a']), life: rand(900, 1400), twinkle: 0.5 })));
    // Act 2: a shield of light forms on the near hill: a heater shield, silver-blue, with a gold cross.
    const sw = Math.min(W * 0.1, 120), shieldX = Math.max(sw, Math.min(c.left - sw * 0.9, W * 0.2)), shieldY = H * 0.8;
    let shield = null;
    later(3600, () => {
      const life = T - 3600 - 9400;
      shield = figure(back(), 'sshield', ART.storyShield(), sw * 1.05, shieldX, H + sw);
      run(0, life, t => { const ms2 = t * life, k = 1 - (1 - Math.min(1, ms2 / 1000)) ** 3;
        const shake = shield.shaking ? rand(-3, 3) : 0;
        shield.place(shieldX + shake, H + sw + (shieldY - H - sw) * k + (shield.shaking ? rand(-2, 2) : 0), { op: Math.min(1, ms2 / 400, (1 - t) * life / 500) });
        if (t === 1) shield.remove(); });
      glow(back(), shieldX, shieldY, { c: 'rgba(170, 200, 255, .55)', s: sw * 2.6, life, peak: 0.5 });
    });
    // The castle's beacon bursts into flame.
    const beaconX = W * 0.86, beaconY = H * 0.62 - H * 0.12 - (H / 1500) * 140;
    later(4200, () => {
      flameStream(fire, beaconX, beaconY, 6, 40, T - 4200 - 1600, 0.6);
      glow(back(), beaconX, beaconY, { c: 'rgba(255, 150, 60, .7)', s: Math.min(W, H) * 0.35, life: T - 4200 - 1600, peak: 0.6 });
      glow(back(), W / 2, H * 1.05, { c: 'rgba(255, 140, 40, .6)', s: Math.max(W, H) * 1.1, life: 2000, peak: 0.6 });
      quake(4, 600);
    });
    // Act 3: the drawn dragon comes out of the night, swoops on the shield and breathes flame;
    // it breaks on the shield in a spray of sparks that bounce down the hill.
    const D = 6000, dw = Math.min(W * 0.55, 600);
    const keys = [   // where the mouth is and how big the dragon is (k), at moments through the flight
      { t: 0, x: W * 1.05, y: H * 0.14, k: 0.24 },
      { t: 0.35, x: W * 0.72, y: H * 0.1, k: 0.42 },
      { t: 0.52, x: shieldX + sw * 2.2, y: Math.max(dw * 0.62 * 0.31, c.top - dw * 0.62 * 0.36), k: 0.62 },   // over the card, so it isn't hidden
      { t: 0.74, x: shieldX + sw * 2.4, y: Math.max(dw * 0.64 * 0.31, c.top - dw * 0.64 * 0.38), k: 0.64 },
      { t: 1, x: -dw * 1.3, y: -H * 0.2, k: 1.25 },
    ];
    later(5800, () => {
      // The drawn dragon (its wings flap, head and tail sway, jaw opens as it breathes).
      const dragon = fx(back(), 'dragon');
      dragon.innerHTML = ART.storyDragon();
      dragon.style.width = px(dw);
      dragon.style.zIndex = 3;
      let haze = -1;
      run(0, D, t => {
        const p = flight(keys, t), size = dw * p.k, bob = Math.sin(t * D / 1000 * Math.PI * 2) * 8 * p.k;
        at(dragon, p.x - size * 0.045, p.y - size * 0.298 + bob);   // the mouth sits at p
        dragon.style.transform = 'scale(' + p.k.toFixed(3) + ')';
        const level = Math.round(Math.max(0, Math.min(1, (0.7 - p.k) / 0.45)) * 6) / 6;   // hazy far off, sharp close up
        if (level !== haze) {
          haze = level;
          dragon.style.filter = 'blur(' + (level * 5).toFixed(1) + 'px) brightness(' + (1 - level * 0.4).toFixed(2) + ') drop-shadow(0 0 26px #ff5e1a)';
        }
        const breathing = t > 0.5 && t < 0.76;
        dragon.classList.toggle('breathing', breathing);
        // Fire pours from its mouth at the shield.
        if (breathing) for (let k = 0; k < 5; k++) {
          const mx = p.x + size * 0.004, my = p.y + size * 0.016 + bob;
          const vx = shieldX - mx + rand(-30, 30), vy = shieldY - my + rand(-40, 40), f = rand(1.6, 2.2), u = rand(0, 0.06);   // born a little way along, so the stream is unbroken
          fire.add({ x: mx + vx * f * u, y: my + vy * f * u, vx: vx * f, vy: vy * f, drag: 0.8, s: rand(4, 9), c: pick(FIRE), life: rand(420, 620), fadeIn: 0.05, fadeOut: 0.5 });
        }
        if (t === 1) dragon.remove();
      });
    });
    // The fire breaks on the shield: sparks bounce down the hill, it glows white-hot, and holds.
    const sparks = Physics.world(back(), { z: 7 });
    sparks.floor(H * 0.93, 0.4);
    later(5800 + D * 0.53, () => {
      glow(back(), shieldX, shieldY, { c: 'rgba(255, 140, 40, .85)', s: sw * 4, life: D * 0.24, peak: 0.85 });
      quake(7, 1200);
      sparks.stream(70, D * 0.22, () => ({ x: shieldX + sw * 0.4 + rand(-6, 6), y: shieldY + rand(-sw * 0.4, sw * 0.4), vx: rand(-60, 260), vy: rand(-260, 40), g: 900, drag: 0.2, s: rand(1, 2),
        c: pick(['#ffe08a', '#fff2b0', '#ffb03b']), life: rand(700, 1300), bounce: true, twinkle: 0.4 }));
      if (shield) { shield.shaking = true; later(D * 0.22, () => { shield.shaking = false; }); }   // the shield shudders
    });
    // A painted sword rises over the shield, point up, and flashes; the dragon flees.
    const swordLen = Math.min(H * 0.34, 260);
    later(10600, () => {
      const y1 = shieldY - sw * 0.6 - swordLen * 0.4, blade = figure(back(), 'ssword', ART.storySword(), swordLen / 4, shieldX, shieldY);
      run(0, 2600, t => { const ms2 = t * 2600, k = 1 - (1 - Math.min(1, ms2 / 500)) ** 3, lift = ms2 > 2200 ? (ms2 - 2200) / 400 : 0;
        blade.place(shieldX, shieldY + (y1 - shieldY) * k - lift * 40, { rot: Math.PI, op: Math.min(1, ms2 / 200, 1 - lift) }); if (t === 1) blade.remove(); });
      const tip = [shieldX, y1 - swordLen * 0.5];
      later(400, () => { glow(back(), tip[0], tip[1], { c: 'rgba(255, 244, 200, .95)', s: sw * 3, life: 1300, peak: 0.95 }).style.zIndex = 7; ring(back(), tip[0], tip[1], { c: '#fff2c8', to: 10, life: 900, w: 3 });
        air.emit(24, () => { const a = rand(0, 2 * Math.PI), v = rand(80, 260); return { x: tip[0], y: tip[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.5, s: rand(1.2, 2.2), c: '#fff6d8', life: rand(500, 900) }; }); });
    });
    // Act 4: a crown of gold gathers on the card, and the fireworks go up.
    later(13600, () => {
      const cw = Math.min(c.width * 0.36, 170), life = T - 13600 - 700, y1 = c.top - cw * 0.22;
      const crown = figure(front(), 'scrown', ART.storyCrown(), cw, c.x, y1 - 120);
      run(0, life, t => { const ms2 = t * life, k = 1 - (1 - Math.min(1, ms2 / 800)) ** 3;
        crown.place(c.x, y1 - 120 * (1 - k), { op: Math.min(1, ms2 / 300, (1 - t) * life / 400) }); if (t === 1) crown.remove(); });
      later(700, () => {
        glow(back(), c.x, c.top - 10, { c: 'rgba(255, 215, 90, .9)', s: 460, life: 2000, peak: 0.9 });
        rays(back(), c.x, c.top - 10, { c: 'rgba(255, 220, 140, .3)', size: 900, life: 3200, spin: 20 });
      });
      move('gleam 2s ease-out .6s');
      title('LEGENDARY', 'flaming', 1200, 4800);
      [['#ffd23f', 1400], ['#ff9f43', 1900], ['#ff5e1a', 2400], ['#fff2b0', 3000], ['#ffd23f', 3500], ['#ff9f43', 4100]].forEach(([col, when]) =>
        firework(rand(W * 0.1, W * 0.9), rand(H * 0.1, H * 0.45), col, 60, 200, when));
    });
    // The crowd cheers along the foot of the page: torches bob and wave either side of the card.
    later(13700, () => {
      const c2 = cardCenter(), torches = [];
      for (let i = 0; i < 14; i++) {
        const onLeft = i % 2 === 0, x = onLeft ? rand(20, Math.max(40, c2.left - 20)) : rand(Math.min(W - 40, c2.right + 20), W - 20);
        torches.push({ x, y: H - rand(20, 70) });
      }
      const life = T - 13700 - 1400;
      for (const tc of torches) flameStream(fire, tc.x, tc.y, 4, 22, life, 0.45);
      glow(back(), W * 0.15, H, { c: 'rgba(255, 150, 60, .5)', s: W * 0.5, life, peak: 0.5 });
      glow(back(), W * 0.85, H, { c: 'rgba(255, 150, 60, .5)', s: W * 0.5, life, peak: 0.5 });
    });
    // Riders ride along the far hill to the castle, pennants streaming behind them.
    const trail = Physics.world(back(), { z: 7, trail: 0.9 });
    ['#e04a2a', '#5a8aff', '#4ac07a', '#ffd86b'].forEach((col, i) => later(14400 + i * 900, () => {
      const ry = H * 0.6 - i * 2, rider = trail.add({ x: -20, y: ry, s: 3, c: col, kind: 'over', life: 7200, free: true });
      run(0, 7000, t => {
        rider.x = -20 + (W * 0.86 + 20) * t; rider.y = ry - Math.abs(Math.sin(t * 70)) * 3;
        if (Math.random() < 0.4) trail.add({ x: rider.x, y: ry + 4, vx: -rand(10, 40), vy: -rand(5, 20), s: rand(4, 8), c: '#5a3a2a', a: 0.25, kind: 'smoke', life: 800 });
      });
    }));
    // Closing act: a ring of twelve shields lights up round the card, one after another.
    later(18400, () => {
      const c2 = cardCenter(), R = Math.hypot(c2.width, c2.height) * 0.62, shieldSvg = ART.storyShield();
      for (let k = 0; k < 12; k++) later(900 + k * 160, () => {
        const a = k / 12 * 2 * Math.PI - Math.PI / 2, x = c2.x + Math.cos(a) * R, y = c2.y + Math.sin(a) * R * 0.85, life = T - 18400 - 900 - k * 160 - 1300;
        const small = figure(back(), 'sshield small', shieldSvg, 34, x, y);
        run(0, life, t => { const ms2 = t * life; small.place(x, y, { scale: backOut(Math.min(1, ms2 / 400), 1.6), op: Math.min(1, (1 - t) * life / 400) }); if (t === 1) small.remove(); });
        ring(back(), x, y, { c: '#ffe08a', to: 3, life: 600, w: 2 });
      });
    });
    // The sword comes down out of the sky into a stone beside the card, and light breaks from it.
    later(18800, () => {
      const c2 = cardCenter(), room = W - c2.right, sx = room > 110 ? c2.right + room / 2 : c2.x, len = Math.min(H * 0.55, room > 110 ? room * 2.2 : c2.height * 1.4);
      const stW = len * 0.5, stoneTop = H - 8 - stW * (90 - 14) / 160, life = T - 18800 - 300;   // the whole stone in view, its slot at stoneTop
      const stone = figure(back(), 'sstone', ART.storyStone(), stW, sx, stoneTop + stW * 0.195 + 60);   // the slot in its top sits at stoneTop
      run(0, life, t => { const ms2 = t * life, k = 1 - (1 - Math.min(1, ms2 / 700)) ** 3;
        stone.place(sx, stoneTop + stW * (45 - 14) / 160 + 60 * (1 - k), { op: Math.min(1, ms2 / 300, (1 - t) * life / 400) }); if (t === 1) stone.remove(); });
      const rest = stoneTop - len * 0.38, sword = figure(back(), 'ssword', ART.storySword(), len / 4, sx, -len, 8);
      run(0, life, t => { const ms2 = t * life, k = Math.min(1, ms2 / 900);
        sword.place(sx, -len + (rest + len) * k * k, { op: Math.min(1, (1 - t) * life / 400) }); if (t === 1) sword.remove(); });
      later(900, () => {
        rays(back(), sx, rest, { c: 'rgba(255, 233, 168, .45)', life: T - 19700 - 300, spin: 30 });
        glow(back(), sx, rest, { c: 'rgba(255,233,168,.95)', s: Math.max(c2.width, c2.height) * 1.2, life: T - 19700 - 300, peak: 0.75 });
        ring(back(), sx, stoneTop, { c: '#ffe9a8', to: 20, life: 1200 });
        air.emit(40, () => ({ x: sx + rand(-10, 10), y: stoneTop - 4, vx: rand(-200, 200), vy: -rand(100, 300), g: 700, s: rand(1.4, 2.4), c: pick(['#8a7a78', '#ffe9a8']), kind: 'dot', life: rand(500, 900) }));
        quake(5, 600);
      });
      caption('The legend was true.', 'story', 1100, 1700);
    });
  },

  // Titanic (51.2 s): a giant's work, in stone, dust and fire, with painted columns, boulders, mountains and chains.
  //   1. Giant footsteps shake the page, each closer, as a vast shadow falls over it: shockwaves
  //      roll out along the ground, dust billows up and gravel jumps and bounces.
  //   2. A colossal stone tablet grinds up out of the ground behind the card, and the titans'
  //      names on it light up in gold one by one, each struck with a burst of stone chips.
  //   3. The ground splits along its foot and lava fountains up; two great drawn columns rise
  //      beside it; unseen titans hurl drawn boulders across the sky, and a far mountain range
  //      crumbles to rubble peak by peak.
  //   4. Two great chains strain across the sky and burst, their links raining down; "TITANIC" in
  //      stone, the biggest quake, and rocks fall.
  //   5. Storm mist swirls round the top of the tablet and lightning strikes it three times.
  Titanic() {
    const c = cardCenter(), T = FX_MS.Titanic, W = innerWidth, H = innerHeight;
    backdrop('radial-gradient(ellipse at 50% 70%, #2a2216, #050403 72%)', 0, 900, T - 2100, 1200, 0.92);
    paintSky(['110,90,60', '80,65,45', '140,120,85', '60,50,40'], 0, 900, T - 2100, 1200, 0.9, 36);
    storyPage(T);
    appear(fx(back(), 'giant-shadow'), 300, 5000, 1200, 1200, 0.9);
    const STONE = ['#8a8070', '#7a7060', '#9a9080', '#6a6050'], DUST = ['#c8b898', '#b8a888', '#a89878'];
    const sw = Math.max(c.width + 40, Math.min(W * 0.96 - 2 * (90 + 26), c.width * 1.45)), sh = Math.min(c.height * 2.1, H - 16);
    const sy = Math.min(Math.max(c.y, sh / 2 + 8), H - sh / 2 - 8), bottom = sy + sh / 2;
    const ground = fx(back(), 'storyhills');
    ground.innerHTML = ART.storyHills(W, H, [{ y: bottom + 6, rise: 14, color: '#4a3f30' }]);
    appear(ground, 0, 900, T - 2100, 1200);
    const far = Physics.world(back(), { z: 7 });   // first, so the far mountains lie under everything else
    const dust = Physics.world(back(), { z: 7 }), rocks = Physics.world(back(), { z: 7 }), fire = Physics.world(back(), { z: 7 });
    rocks.floor(Math.min(H - 6, bottom + 8), 0.35);
    // A cloud of dust bursting up from the ground at x, n puffs, and gravel that jumps and bounces.
    const burst = (x, spread, n, up = 1) => {
      dust.emit(n, () => ({ x: x + rand(-spread, spread), y: Math.min(H - 4, bottom + 4), vx: rand(-120, 120), vy: -rand(20, 90) * up, drag: 1.2, s: rand(24, 50), c: pick(DUST), a: 0.5, kind: 'smoke', life: rand(1200, 1800) }));
      rocks.emit(Math.round(n * 1.5), () => ({ x: x + rand(-spread, spread), y: bottom, vx: rand(-160, 160), vy: -rand(150, 420) * up, g: 900, drag: 0.1, s: rand(1.2, 2.6), c: pick(DUST), kind: 'dot', life: rand(900, 1500), bounce: true }));
    };
    // Act 1: the giant's footsteps, left, right, left, right, each nearer and heavier.
    [[600, -1], [2000, 1], [3300, -1], [4500, 1]].forEach(([when, side], i) => later(when, () => {
      const x = side < 0 ? W * 0.17 : W * 0.83;
      quake(4 + i * 3, 500 + i * 120);
      dust.shock(x, H, { speed: 900, power: 500 + i * 150, c: '#d8c8a8', a: 0.35 });
      burst(x, 60 + i * 30, 10 + i * 6, 0.8 + i * 0.25);
    }));
    // Between them, the stamp of a nearer foot beside the card, dust bursting out from under it.
    [[1500, -1], [3100, 1], [4700, -1]].forEach(([when, side]) => later(when + 350, () => {
      const x = side < 0 ? Math.max(80, c.left - 120) : Math.min(W - 80, c.right + 120);
      quake(8, 400);
      burst(x, 80, 14, 1);
    }));
    // Act 2: the tablet rises out of the ground behind the card, grinding, shedding earth.
    let slab = null;
    later(5900, () => {
      slab = at(fx(back(), 'slab story rise', { '--life': ms(T - 6700) }), c.x, sy);
      Object.assign(slab.style, { width: px(sw), height: px(sh) });
      slab.innerHTML = ART.storySlab(sw, sh) + ART.storySlabNames(sw, sh);
      quake(6, 2600);
      rocks.stream(40, 2400, () => ({ x: c.x + rand(-sw / 2, sw / 2), y: bottom - rand(0, 20), vx: rand(-200, 200), vy: -rand(60, 300), g: 900, s: rand(1.4, 3), c: pick(DUST), kind: 'dot', life: rand(900, 1500), bounce: true }));
      dust.stream(12, 2000, () => ({ x: c.x + rand(-sw / 2, sw / 2), y: bottom, vx: rand(-80, 80), vy: -rand(30, 90), drag: 1, s: rand(24, 44), c: pick(DUST), a: 0.35, kind: 'smoke', life: rand(1600, 2400) }));
    });
    // The titans' names light up in gold, one by one, each struck with a burst of stone chips.
    const names = ['ΚΡΟΝΟΣ', 'ΑΤΛΑΣ', 'ΥΠΕΡΙΩΝ', 'ΩΚΕΑΝΟΣ', 'ΘΕΙΑ', 'ΡΕΑ', 'ΜΝΗΜΟΣΥΝΗ'], line = names.join(' · ');
    names.forEach((n, i) => later(8600 + i * 420, () => {
      const lit = slab && slab.querySelectorAll('.tname')[i];
      if (!lit) return;
      lit.classList.add('lit');
      const at0 = line.indexOf(n), mid = (at0 + n.length / 2) / line.length, len = sw - 2 * 16 - 90, nx = c.x - len / 2 + mid * len;
      for (const ly of [sy - sh / 2 + 16 + 58, sy + sh / 2 - 16 - 40]) glow(back(), nx, ly - 8, { c: 'rgba(255, 207, 90, .8)', s: 90 + n.length * 10, life: 900, peak: 0.8 });
      const ly = sy - sh / 2 + 16 + 58;
      rocks.emit(14, () => ({ x: nx + rand(-20, 20), y: ly, vx: rand(-140, 140), vy: -rand(80, 260), g: 900, s: rand(1.2, 2.2), c: pick(['#c8bca4', '#ffe08a', '#b8ac94']), kind: 'dot', life: rand(700, 1100), bounce: true }));
      quake(3 + i, 260);
    }));
    // Act 3: the ground splits open along the foot of the tablet, and lava fountains up.
    later(11800, () => {
      const lava = cracks(back(), 'lava story', c.x, bottom + 4, 12, Math.hypot(W, H) * 0.7, 0, 700);
      for (const path of [...lava.children]) { const edge = path.cloneNode(); edge.classList.add('edge'); lava.insertBefore(edge, path); }
      for (let i = 0; i < 6; i++) glow(back(), W * (i + 0.5) / 6, bottom + 10, { c: 'rgba(255, 110, 30, .75)', s: W / 3, life: T - 11800 - 1500, peak: 0.55, delay: i * 90 });
      quake(12, 1800);
      for (let k = 0; k < 5; k++) later(k * 500, () => {
        const x = W * rand(0.08, 0.92);
        fire.stream(90, 900, () => ({ x: x + rand(-8, 8), y: bottom + 4, vx: rand(-90, 90), vy: -rand(300, 560), g: 800, drag: 0.2, s: rand(2, 4), c: pick(['#ffe08a', '#ffb03b', '#ff7a1a', '#e8401a']), life: rand(800, 1300), fadeOut: 0.5 }));
      });
      dust.stream(10, 2600, () => ({ x: rand(0, W), y: bottom + rand(0, 30), vx: rand(-40, 40), vy: -rand(80, 200), drag: 0.8, s: rand(26, 50), c: '#6a6460', a: 0.35, kind: 'smoke', life: rand(1600, 2600) }));
    });
    // Two great drawn columns rise beside the tablet, each standing on its ground and rising
    // exactly to its top.
    later(11000, () => {
      const w = Math.max(50, Math.min(140, (W - sw) / 2 - 30));   // a margin to the screen edge
      for (const side of [-1, 1]) {
        const col = fx(back(), 'column story', { '--life': ms(T - 11800), '--h': px(sh) });
        Object.assign(col.style, { width: px(w), left: px(c.x + side * (sw / 2 + w / 2 + 6) - w / 2), bottom: px(H - bottom) });
        col.innerHTML = ART.storyColumn(w, sh);
        rocks.stream(20, 1800, () => ({ x: c.x + side * (sw / 2 + w / 2 + 6) + rand(-w / 2, w / 2), y: bottom - rand(0, 10), vx: rand(-120, 120), vy: -rand(60, 220), g: 900, s: rand(1.2, 2.6), c: pick(DUST), kind: 'dot', life: rand(800, 1300), bounce: true }));
      }
      quake(6, 2200);
    });
    // Unseen titans hurl drawn boulders across the sky from beyond the edges of the page,
    // spinning, trailing dust.
    const boulder = ART.storyBoulder();
    for (let i = 0; i < 9; i++) later(12600 + i * 380 + rand(0, 160), () => {
      const el = fx(back(), 'sboulder', { '--s': px(rand(50, 110)) }), fromLeft = i % 2 === 0;
      el.innerHTML = boulder;
      const x0 = fromLeft ? -120 : W + 120, x1 = fromLeft ? W + 120 : -120, y0 = H * rand(0.35, 0.7), peak = H * rand(0.02, 0.2), spin = rand(200, 520) * (fromLeft ? 1 : -1);
      run(0, rand(1800, 2400), t => { const x = x0 + (x1 - x0) * t, y = y0 + (peak - y0) * 4 * t * (1 - t);
        el.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px) rotate(' + (spin * t).toFixed(1) + 'deg)';
        if (Math.random() < 0.35) dust.add({ x, y, vx: rand(-20, 20), vy: rand(-20, 20), drag: 1.5, s: rand(10, 22), c: pick(DUST), a: 0.3, kind: 'smoke', life: 700 });
        if (t === 1) el.remove(); });
    });
    // Far off, either side of the tablet, a painted mountain range crumbles to rubble, peak by peak.
    later(11000, () => {
      const base = H * 0.7, rh = W * 0.2, life = T - 11000 - 1800, xs = [0.06, 0.2, 0.33, 0.5, 0.66, 0.8, 0.94];
      const range = figure(back(), 'srange', ART.storyFarRange(), W, W / 2, base - rh / 2, 6);
      // Far off: just in front of the sky, behind the hills, the tablet, the columns and the dust.
      range.style.zIndex = '';
      const sky = [...range.parentNode.querySelectorAll(':scope > .scene, :scope > .zsky')].pop();
      if (sky) sky.after(range); else range.parentNode.prepend(range);
      range.place(W / 2, base - rh / 2, { op: 0 });
      run(0, life, t => { const ms2 = t * life; range.style.opacity = Math.min(0.9, ms2 / 2000, (life - ms2) / 1200).toFixed(2); if (t === 1) range.remove(); });
      const peaks = range.querySelectorAll('.rpeak'), heights = [95, 130, 160, 110, 140, 170, 100].map(h => h / 200 * rh);   // rh is the drawing's height: 200 of its 1000 units
      // Peak by peak, from the outside in, it breaks up and slides down in a cloud of rubble.
      [0, 6, 1, 5, 2, 4, 3].forEach((j, k) => later(3400 + k * 600, () => {
        peaks[j].classList.add('fall');
        const x = xs[j] * W, top = base - heights[j];
        rocks.emit(40, () => ({ x: x + rand(-W * 0.06, W * 0.06), y: rand(top, base - 10), vx: rand(-50, 50), vy: rand(-20, 40), g: 500, drag: 0.3, s: rand(1.5, 3), c: pick(['#8a88a0', '#56546c', '#f0f2ff', '#4e4c62']), kind: 'dot', life: rand(900, 1500) }));
        dust.emit(8, () => ({ x: x + rand(-40, 40), y: base - heights[j] * 0.5, vx: rand(-50, 50), vy: -rand(10, 50), drag: 1, s: rand(20, 40), c: '#7a7888', a: 0.3, kind: 'smoke', life: 1600 }));
      }));
    });
    // Act 4: two great chains hang across the sky, the bonds of the titans. They strain as the
    // title lands, and burst, their links flying apart and raining down the page.
    later(16000, () => {
      const L = Math.max(16, W / 60), chains = [], flatSvg = ART.storyChainLink(true), ringSvg = ART.storyChainLink(false);
      for (const [x0, x1, y0, sag] of [[-20, W * 0.5, H * 0.08, H * 0.14], [W * 0.5, W + 20, H * 0.12, H * 0.12]]) {
        const len = x1 - x0, n = Math.ceil(len / (L * 0.78)), links = [];
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n, x = x0 + len * u, y = y0 + sag * 4 * u * (1 - u), rot = Math.atan2(sag * 4 * (1 - 2 * u), len);
          const el = figure(back(), 'slink', i % 2 ? flatSvg : ringSvg, L, x, -40);
          links.push({ el, x, y, rot, home: [x, y], vx: 0, vy: 0, spin: 0, u });
        }
        chains.push({ x0, x1, links });
      }
      // The links drop into place from above the page, then hang.
      const all = chains.flatMap(ch => ch.links);
      let strain = 0, snapped = false;
      run(0, 5000, t => {
        const ms2 = t * 5000;
        for (const k of all) {
          if (!snapped) { const d = Math.min(1, Math.max(0, (ms2 - k.u * 300) / 600)), e = 1 - (1 - d) ** 3;
            k.x = k.home[0] + rand(-1, 1) * strain; k.y = -40 + (k.home[1] + 40) * e + rand(-1, 1) * strain; }
          k.el.place(k.x, k.y, { rot: k.rot, op: snapped ? Math.max(0, 1 - (ms2 - 1900) / k.fade) : 1 });
        }
        if (t === 1) all.forEach(k => k.el.remove());
      });
      later(700, () => run(0, 1200, t => { strain = t * 5; }));   // they strain
      later(1900, () => {
        quake(14, 900);
        for (const x of [W * 0.27, W * 0.73]) {
          glow(back(), x, H * 0.15, { c: 'rgba(255, 220, 160, .7)', s: 260, life: 700, peak: 0.7 }).style.zIndex = 7;
          rocks.emit(20, () => { const a = rand(0, 2 * Math.PI), v = rand(100, 300); return { x, y: H * 0.15, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.2, s: rand(1, 2), c: '#ffe08a', life: rand(500, 900) }; });
        }
        // Each chain snaps in the middle of its span; the two halves whip apart and the links fall.
        snapped = true;
        for (const ch of chains) for (const k of ch.links) { const side = Math.sign(k.x - (ch.x0 + ch.x1) / 2) || 1;
          k.vx = side * rand(80, 260); k.vy = -rand(40, 200); k.spin = rand(-8, 8); k.fade = rand(1800, 2600); }
        let last = performance.now();
        run(0, 3100, () => { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000 / FX_SLOW); last = now;
          for (const k of all) { k.vy += 900 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.rot += k.spin * dt; if (k.y > H - 10 && k.vy > 0) { k.y = H - 10; k.vy *= -0.35; k.vx *= 0.6; } } });
      });
    });
    later(16300, () => {
      title('TITANIC', 'stone', 0, 5200);
      quake(22, 2200, 400);
      glow(back(), c.x, c.y, { c: 'rgba(255, 241, 204, .85)', s: Math.max(sw, sh) * 1.3, life: 900, peak: 0.7 });
      later(400, () => rocks.stream(35, 3400, () => ({ x: rand(0, W), y: -10, vx: rand(-40, 40), vy: rand(100, 300), g: 900, s: rand(1.6, 4), c: pick(STONE), kind: 'dot', life: rand(1600, 2400), bounce: true })));
    });
    // Closing act: storm mist swirls round the top of the tablet, and lightning strikes it three
    // times, lighting up the names.
    later(22400, () => {
      const c2 = cardCenter(), R = sw * 0.62, cy = Math.max(40, sy - sh / 2), storm = Physics.world(back(), { z: 7 });
      storm.emit(90, i => { const a = i / 90 * 2 * Math.PI; return { x: c2.x + Math.cos(a) * R, y: cy + Math.sin(a) * R * 0.22, s: rand(40, 80), c: pick(['#5a6070', '#6a7080', '#4a5060']), a: 0.35, kind: 'mist', life: T - 22400 - 1300, fadeIn: 0.15, free: true, ang: a, rr: rand(0.85, 1.15) }; });
      run(0, T - 22400 - 1300, t => storm.p.forEach(p => { if (p.ang === undefined) return; const a = p.ang + t * 2.2; p.x = c2.x + Math.cos(a) * R * p.rr; p.y = cy + Math.sin(a) * R * 0.22 * p.rr; }));
      for (const when of [800, 1700, 2500]) later(when, () => {
        const tx = c2.x + rand(-sw * 0.35, sw * 0.35), ty = cy + 6;
        storm.bolt(tx + rand(-200, 200), -10, tx, ty, { c: '#d8f0ff', life: 320, w: when === 2500 ? 5 : 3, branches: 6 });
        strike(when === 2500, true);
        glow(back(), tx, ty, { c: 'rgba(255, 233, 168, .7)', s: sw * 0.5, life: 700, peak: 0.6 }).style.zIndex = 7;
        rocks.emit(24, () => ({ x: tx + rand(-8, 8), y: ty, vx: rand(-220, 220), vy: -rand(80, 300), g: 900, s: rand(1.2, 2.4), c: pick(STONE), kind: 'dot', life: rand(900, 1400), bounce: true }));
        quake(6, 500);
      });
    });
  },

  // Primordial (57.4 s): the dawn of time, in six acts: painted figures among real light and matter.
  //   1. Total darkness; a single point of light, drawing in what little light there is.
  //   2. The big bang: a blast of light and matter flung out in every direction, with a shockwave.
  //      Far off, a ring of dust circles a newborn star and clumps into the painted young Earth,
  //      molten; a wandering world smashes into it and the splash gathers into the Moon, which
  //      swings round it.
  //   3. The dust settles into a stormy sky; the first sea rolls in from below, band after band,
  //      and volcano islands erupt on its horizon in fountains of lava and smoke.
  //   4. Life in the ancient sea: painted jellyfish pulse up through the water and ammonites swim
  //      past; lightning strikes the sea and the first living cells burst out of the glow; a
  //      painted plesiosaur glides through, lifting its long neck; the cells drift up into the card.
  //   5. "PRIMORDIAL", and a shower of meteors streaks down into the sea.
  //   6. The first dawn: a sun of light climbs out of the sea, painted tree ferns grow along the
  //      shore, fireflies dart about, and a long-necked dinosaur plods along the far shore while
  //      pterosaurs glide overhead.
  Primordial() {
    const c = cardCenter(), T = FX_MS.Primordial, W = innerWidth, H = innerHeight, horizon = H * 0.6;
    backdrop('#000', 0, 500, T - 1700, 1200, 0.98);
    storyPage(T);
    move('dimcard 3.2s ease-in-out');
    const space = Physics.world(back(), { z: 7 }), sea = Physics.world(back(), { z: 7 }), near = Physics.world(front());
    const seed = at(fx(front(), 'seed'), c.x, c.y);
    later(3000, () => seed.remove());
    // Act 1: faint light drifts in from the dark and pours into the point.
    space.attractor({ x: c.x, y: c.y }, { strength: 260, swirl: 120, soft: 30, eat: 12, life: 3000 });
    space.stream(60, 2800, () => { const a = rand(0, 2 * Math.PI), d = rand(200, Math.max(W, H) * 0.6);
      return { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, s: rand(0.8, 1.6), c: pick(['#fff', '#fff2d6', '#cfe0ff']), life: 3000, twinkle: 0.4, drag: 0.5 }; });
    // Act 2: the big bang.
    later(3000, () => {
      glow(back(), c.x, c.y, { c: '#fff6d8', s: Math.max(W, H) * 0.8, life: 1600, peak: 0.85 });
      at(fx(front(), 'bang'), c.x, c.y);
      for (const delay of [0, 160, 340, 600]) ring(front(), c.x, c.y, { c: '#ffd23f', to: 36, life: 1500, delay, w: 5 });
      quake(18, 1800);
      space.shock(c.x, c.y, { speed: 1400, power: 1200, c: '#fff2c8', a: 0.6 });
      space.emit(700, () => { const a = rand(0, 2 * Math.PI), v = rand(200, 1100);
        return { x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: rand(0.6, 1.6), s: rand(1, 2.6), c: pick(['#fff', '#ffe27a', '#ff9f43', '#9fd8ff', '#ff6a3a']), life: rand(1400, 2800), twinkle: 0.3 }; });
    });
    // Far off in the new sky a ring of dust circles a newborn star and clumps into the young Earth.
    const ex = W * 0.74, ey = H * 0.24, es = Math.min(W, H) * 0.2, disk = Physics.world(back(), { z: 7, trail: 0.8 });
    later(4000, () => {
      glow(back(), ex, ey, { c: 'rgba(255, 190, 120, .5)', s: es * 2.5, life: 3400, peak: 0.5 });
      const motes = disk.emit(260, () => ({ x: ex, y: ey, s: rand(0.8, 1.8), c: pick(['#d89a5a', '#ffc87a', '#8a5a3a', '#ffe0a0']), life: 1400, free: true, ang: rand(0, 2 * Math.PI), rad: rand(0.3, 1.2), spd: rand(3, 6) }));
      run(0, 1400, t => motes.forEach(m => { m.ang += m.spd / 60; const r = es * m.rad * (1 - t * 0.85); m.x = ex + Math.cos(m.ang) * r; m.y = ey + Math.sin(m.ang) * r * 0.35 * (1 - t) + Math.sin(m.ang) * r * t; }));
    });
    // The dust clumps into the young Earth, painted molten, glowing through its cracked crust.
    later(5300, () => {
      const earth = figure(back(), 'searth', ART.storyYoungEarth(), es * 1.1, ex, ey);
      run(0, 3100, t => { const ms2 = t * 3100; earth.place(ex, ey, { scale: 0.25 + 0.75 * (1 - (1 - Math.min(1, ms2 / 800)) ** 3), op: Math.min(1, ms2 / 300, (3100 - ms2) / 500), rot: ms2 / 9000 }); if (t === 1) earth.remove(); });
      glow(back(), ex, ey, { c: 'rgba(255, 120, 40, .7)', s: es * 2.2, life: 3000, peak: 0.6 }).style.zIndex = 7;
      // A smaller world streaks in and strikes it.
      const imp = figure(back(), 'simpact', ART.storyImpactor(), es * 0.37, ex - es * 1.6, ey - es * 0.9);
      imp.place(ex - es * 1.6, ey - es * 0.9, { op: 0 });
      run(300, 700, t => { imp.place(ex - es * 1.6 + es * 1.25 * t, ey - es * 0.9 + es * 0.6 * t, { op: Math.min(1, t * 4), rot: t * 2 }); if (t === 1) imp.remove(); });
      later(1000, () => {
        const hx = ex - es * 0.35, hy = ey - es * 0.3;
        glow(back(), hx, hy, { c: 'rgba(255, 230, 160, .95)', s: es * 1.6, life: 700, peak: 0.9 }).style.zIndex = 7;
        quake(6, 500);
        space.emit(110, () => { const a = rand(-2.6, -0.4), v = rand(80, es * 2.4); return { x: hx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.2, s: rand(1, 2.2), c: pick(['#ffb03b', '#ff7a1a', '#ffe08a', '#c8c4b8']), life: rand(600, 1100) }; });
        // The splash gathers into the Moon, which swings once round the Earth.
        const moon = figure(back(), 'smoonling', ART.storyYoungMoon(), es * 0.3, hx, hy);
        run(100, 1600, t => { const a = -2.3 + t * 2 * Math.PI, r = es * (0.4 + 0.45 * Math.min(1, t * 3)), front = Math.sin(a) > 0;
          moon.style.zIndex = front ? 8 : 6;   // passes in front of the Earth, then behind it
          moon.place(ex + Math.cos(a) * r, ey + Math.sin(a) * r * 0.5, { scale: Math.min(1, t * 4), op: Math.min(1, (1 - t) * 6) }); if (t === 1) moon.remove(); });
      });
    });
    // Act 3: the dust of the bang settles into a stormy sky, full of stars.
    later(5600, () => {
      paintSky(['30,60,90', '70,40,110', '20,80,90', '90,50,60', '40,40,90'], 0, 2000, T - 5600 - 3200, 1200, 0.85, 30);
      space.emit(140, () => ({ x: rand(0, W), y: rand(0, horizon), s: rand(0.6, 1.6), c: '#fff', a: rand(0.4, 0.9), life: T - 7000, delay: rand(0, 2500), twinkle: 0.7, free: true }));
    });
    // Volcano islands on the horizon.
    const volcanoes = [[W * 0.14, 0.9], [W * 0.82, 1.15], [W * 0.5, 0.55]].map(([x, k]) => ({ x, w: Math.min(W * 0.3, 360) * k }));
    later(6800, () => {
      const cone = ART.storyVolcano();
      for (const v of volcanoes) {
        const el = fx(back(), 'svolcano', { '--w': px(v.w) });
        Object.assign(el.style, { left: px(v.x - v.w / 2), top: px(horizon - v.w * 0.62) });
        el.innerHTML = cone;
        appear(el, 0, 1200, T - 6800 - 1200 - 2400, 1200);
        v.top = [v.x + v.w * 0.007, horizon - v.w * 0.62 + v.w * 0.147];
      }
    });
    // Three bands of sea, the far one first; each slides up into place and keeps rolling.
    [[0, '#1e4a5e', 0.6], [1, '#24607a', 0.72], [2, '#2f7a8e', 0.86]].forEach(([i, color, y]) => {
      later(7200 + i * 500, () => {
        const band = fx(back(), 'seaband b' + i);
        band.innerHTML = ART.storyWaves(W + 160, H, H * (y - 0.02), 10 + i * 6, color);
        if (i === 2) band.style.zIndex = 2;
        appear(band, 0, 900, T - 7200 - i * 500 - 900 - 1500, 1200);
        quake(3 + i * 2, 500);
      });
    });
    // Under the near waves: the sea floor, shafts of light slanting down, and bubbles rising.
    later(8400, () => {
      const fH = H * 0.3, floor = fx(back(), 'seafloor');
      Object.assign(floor.style, { top: px(H - fH), height: px(fH), zIndex: 2 });
      floor.innerHTML = ART.storySeaFloor(W, fH);
      appear(floor, 0, 1200, T - 8400 - 1200 - 2600, 1200, 0.95);
      for (let k = 0; k < 5; k++) appear(at(fx(back(), 'seashaft', { '--w': px(rand(40, 110)) }), W * (0.1 + k * 0.2) + rand(-40, 40), H * 0.66), 400 + k * 200, 1400, T - 8400 - 4000, 1200, rand(0.4, 0.7)).style.zIndex = 2;
      sea.flow(30, 0.01, 1.2, T - 8400 - 2600);
      sea.stream(6, T - 8400 - 9000, () => ({ x: rand(0, W), y: H * rand(0.9, 1), vy: -rand(40, 90), drag: 0.3, s: rand(2, 4), c: '#dcf8ff', a: 0.55, kind: 'over', life: rand(2600, 4200), twinkle: 0 }));
    });
    // The volcanoes erupt in turn: fountains of lava, glowing smoke, rocks splashing into the sea.
    for (let n = 0; n < 7; n++) later(8600 + n * 1250, () => {
      const v = volcanoes[n % 3];
      if (!v.top) return;
      const [x, y] = v.top;
      glow(back(), x, y, { c: 'rgba(255, 120, 30, .8)', s: v.w * 1.4, life: 1400, peak: 0.8 });
      space.stream(80, 600, () => ({ x: x + rand(-4, 4), y, vx: rand(-v.w * 0.6, v.w * 0.6), vy: -rand(v.w * 0.8, v.w * 1.8), g: v.w * 3, drag: 0.1, s: rand(1.4, 3), c: pick(['#ff7a1a', '#ffb03b', '#ffe08a']), life: rand(900, 1500) }));
      space.emit(8, () => ({ x: x + rand(-10, 10), y, vx: rand(-40, 40), vy: -rand(60, 140), drag: 0.5, s: rand(20, 40), c: '#504850', a: 0.45, kind: 'smoke', life: rand(2200, 3200), delay: rand(0, 600) }));
      quake(4, 500);
    });
    // Act 4: life in the ancient sea. Glowing jellyfish pulse up through the water...
    for (let i = 0; i < 6; i++) later(9400 + i * 800, () => {
      const js = rand(36, 60), x = W * (0.08 + (i / 5) * 0.84) + rand(-30, 30), y0 = H * rand(0.9, 1.02), col = pick(['#c8a8ff', '#a8e8ff', '#ffb8e8']);
      const jelly = figure(back(), 'sjelly', ART.storyJellyfish(col), js * 1.2, x, y0);
      run(0, 6000, t => { const beat = Math.sin(t * 24), ms2 = t * 6000;
        jelly.place(x + Math.sin(t * 5 + i) * 14, y0 - t * H * 0.3 - Math.max(0, beat) * 4, { scale: 1 + beat * 0.06, op: Math.min(1, ms2 / 600, (6000 - ms2) / 600) });
        jelly.firstChild.style.transform = 'scale(' + (1 + beat * 0.1).toFixed(3) + ', ' + (1 - beat * 0.08).toFixed(3) + ')';
        if (t === 1) jelly.remove(); });
    });
    // ...and ammonites spiral past.
    for (let i = 0; i < 5; i++) later(9800 + i * 900, () => {
      const as = rand(34, 56), dir = i % 2 ? -1 : 1, y = H * rand(0.74, 0.94), dur = rand(5200, 7000);
      const amm = figure(back(), 'sammon', ART.storyAmmonite(), as * 1.5, dir > 0 ? -as : W + as, y);
      run(0, dur, t => { const ms2 = t * dur;
        amm.place(dir > 0 ? -as + (W + as * 2) * t : W + as - (W + as * 2) * t, y + Math.sin(t * 9 + i) * 10, { rot: Math.cos(t * 9 + i) * 0.12 * dir, flip: dir < 0, op: Math.min(1, ms2 / 400, (dur - ms2) / 400) });
        if (t === 1) amm.remove(); });
    });
    // Lightning strikes the sea; where it hits, the water glows and the first living cells burst out.
    const cells = [];
    const seaStrike = (x1, big) => {
      const y1 = H * rand(0.66, 0.74);
      space.bolt(x1 + rand(-120, 120), -10, x1, y1, { c: '#e0ecff', life: big ? 420 : 300, w: big ? 5 : 3, branches: big ? 7 : 4 });
      glow(back(), x1, 0, { c: 'rgba(190, 215, 255, .55)', s: 700, life: 500 });
      glow(back(), x1, y1, { c: 'rgba(160, 255, 140, .8)', s: 340, life: 2200, peak: 0.85 }).style.zIndex = 7;
      ring(back(), x1, y1, { c: '#b8ffd0', to: 6, life: 1100, w: 3 });
      cells.push(...sea.emit(big ? 40 : 24, () => ({ x: x1 + rand(-30, 30), y: y1 + rand(-10, 20), vx: rand(-120, 120), vy: -rand(20, 140), drag: 1.4, s: rand(2.2, 3.6), c: pick(['#9dff7a', '#c8ffb0', '#6aff9a']), kind: 'over', life: T - 11600, twinkle: 0.5, fadeOut: 0.05 })));
      quake(big ? 10 : 6, big ? 800 : 450);
    };
    [[11600, 0.24], [13000, 0.7], [14300, 0.4], [15600, 0.86]].forEach(([when, u], i) => later(when, () => seaStrike(W * u, i === 3)));
    // The hero: a painted plesiosaur glides through the ancient sea, rowing with its flippers,
    // and lifts its long neck to look at the card as it passes.
    later(12200, () => {
      const pw = Math.min(W * 0.36, 440), py = H * 0.85;
      const beast = figure(back(), 'splesio pplesio', ART.storyPlesiosaur(), pw, -pw, py);
      run(0, 5200, t => {
        const lift = Math.sin(Math.min(1, Math.max(0, (t - 0.35) / 0.3)) * Math.PI), x = -pw * 0.5 + (W + pw) * t, y = py + Math.sin(t * 14) * 6 - lift * H * 0.06;
        beast.place(x, y, { rot: -lift * 0.14, op: Math.min(1, t * 5200 / 400, (1 - t) * 5200 / 400) });
        if (Math.random() < 0.2) sea.add({ x: x + pw * 0.4, y: y - pw * 0.1, vy: -rand(40, 90), drag: 0.3, s: rand(2, 3.5), c: '#dcf8ff', a: 0.55, kind: 'over', life: 1400 });
        if (t === 1) beast.remove();
      });
    });
    // The glowing cells drift up out of the sea and gather into the card.
    later(16800, () => {
      for (const p of cells) { p.toCard = true; }
      sea.force((p, dt) => { if (!p.toCard) return; const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy) || 1;
        p.vx += (dx / d * 700 - p.vx) * dt * 2; p.vy += (dy / d * 700 - p.vy) * dt * 2; if (d < 50) fadeSoon(p, 100); }, 2200);
      later(1700, () => { glow(back(), c.x, c.y, { c: 'rgba(170, 255, 150, .85)', s: Math.max(c.width, c.height) * 1.6, life: 1200, peak: 0.85 }); move('gleam 1.2s ease-out'); });
    });
    // Act 5: the title, and a shower of meteors streaking down into the sea.
    later(18800, () => {
      title('PRIMORDIAL', 'primordial', 600, 5000);
      caption('the dawn of time', 'divine', 1400, 4000);
      quake(12, 1800, 600);
    });
    const streaks = Physics.world(back(), { z: 7, trail: 0.86 });
    for (let i = 0; i < 9; i++) later(19200 + i * 520, () => {
      const mx = rand(W * 0.15, W * 1.05), my = rand(-40, H * 0.1), fall = H * 0.62 - my, dx = -fall * 0.68;
      const head = streaks.add({ x: mx, y: my, s: 3, c: '#fff2c8', kind: 'over', life: 1000, free: true });
      run(0, 900, t => {
        head.x = mx + dx * t; head.y = my + fall * t;
        streaks.add({ x: head.x, y: head.y, vx: rand(-20, 20), vy: rand(-20, 20), s: rand(1, 2), c: pick(['#ffb03b', '#ffe08a']), life: 400 });
        if (t === 1) {
          glow(back(), head.x, H * 0.62, { c: 'rgba(255, 200, 120, .8)', s: 160, life: 600, peak: 0.8 }).style.zIndex = 7;
          sea.emit(16, () => ({ x: head.x, y: H * 0.62, vx: rand(-80, 80), vy: -rand(80, 220), g: 700, s: rand(1.2, 2.2), c: '#dcf8ff', kind: 'over', life: 800 }));
        }
      });
    });
    // Closing act: the first dawn. A sun of light climbs out of the steaming sea...
    later(24000, () => {
      const c2 = cardCenter(), life = T - 24000 - 300, sunS = Math.min(W, H) * 0.5;
      const sun = glow(back(), c2.x, H * 0.75, { c: 'rgba(255, 214, 140, .95)', s: sunS, life, peak: 1 });
      sun.style.zIndex = 1;
      const halo = glow(back(), c2.x, H * 0.75, { c: 'rgba(255,200,120,.85)', s: Math.max(W, H), life, peak: 0.7 });
      const sunRays = rays(back(), c2.x, H * 0.75, { c: 'rgba(255, 220, 150, .35)', life, spin: 15 });
      run(0, life, t => { const y = H * 0.75 - H * 0.2 * (1 - (1 - t) ** 2); for (const el of [sun, halo, sunRays]) el.style.top = px(y); });
      caption('...and then, life.', 'story', 900, 1800);
      // ...fern trees grow up along the shore...
      const fernSvg = ART.storyTreeFern();
      for (let i = 0; i < 9; i++) later(300 + i * 90, () => {
        const x = (i / 8) * W + rand(-20, 20), h = rand(H * 0.2, H * 0.34), fl = life - 300 - i * 90;
        if (Math.abs(x - c2.x) < c2.width * 0.45) return;   // not hidden behind the card
        const fern = figure(back(), 'stfern', fernSvg, h * 160 / 260, x, H + 4 - h / 2);
        run(0, fl, t => { const ms2 = t * fl, k = 1 - (1 - Math.min(1, ms2 / 1600)) ** 3;   // it grows up from its foot
          fern.place(x, H + 4 - h * k / 2, { scale: k, op: Math.min(1, (fl - ms2) / 600), flip: i % 2 === 1 }); if (t === 1) fern.remove(); });
      });
      // ...and fireflies dart about over the ferns.
      const flies = Physics.world(front());
      flies.flow(120, 0.008, 3, life);
      flies.emit(26, () => ({ x: rand(0, W), y: H * rand(0.62, 0.92), s: rand(1.6, 2.4), c: pick(['#e8ff8a', '#fff2a0']), life: life - 400, twinkle: 0.8, drag: 1.2, delay: rand(300, 1500) }));
    });
    // In the first dawn a long-necked dinosaur plods along the far shore in silhouette, a smaller
    // one following, and pterosaurs glide overhead.
    later(24000, () => {
      const c2 = cardCenter(), life = T - 24000 - 900, dinoSvg = ART.storySauropod();
      const spaceLeft = c2.left, dw = Math.max(120, Math.min(W * 0.26, 320, spaceLeft * 0.9));
      [[0, 1], [700, 0.6]].forEach(([delay, k]) => later(delay, () => {
        const w = dw * k, h = w * 150 / 260, y = horizon - h * 0.5 + 4, dl = life - delay, goal = Math.max(w * 0.6, spaceLeft - w * 0.7);
        const dino = figure(back(), 'ssauro', dinoSvg, w, -w * 0.6, y);
        run(0, dl, t => { const ms2 = t * dl; dino.place(-w * 0.6 + (goal + w * 0.6) * t, y - Math.abs(Math.sin(t * 40)) * 2, { op: Math.min(1, ms2 / 500, (dl - ms2) / 600) }); if (t === 1) dino.remove(); });
      }));
      // Pterosaurs glide across the dawn sky, flapping now and then.
      const pteroSvg = ART.storyPterosaurDrawn();
      for (let i = 0; i < 4; i++) later(400 + i * 700, () => {
        const py = H * rand(0.08, 0.3), ps = rand(50, 80) * 1.6;
        const ptero = figure(back(), 'sptero', pteroSvg, ps, W + 60, py);
        run(0, 4200, t => { ptero.place(W + 60 - (W + 120) * t, py + Math.sin(t * 8) * 20, { rot: Math.cos(t * 8) * 0.12, op: Math.min(1, t * 20, (1 - t) * 20) }); if (t === 1) ptero.remove(); });
      });
    });
  },

  // Immortal (64.6 s): the phoenix, with painted figures among real fire and light, in six acts.
  //   1. Darkness: embers rise, the card glows with heat, and columns of fire spring up either
  //      side of it, one after another from the card outwards.
  //   2. Time: a painted brass hourglass stands beside the card and its sand really falls, grain by
  //      grain, through the neck into a growing heap, while the sky turns through the seasons
  //      (blossom, fireflies, falling leaves, snow) and the card fades with the years. Star
  //      trails wheel as the last grains fall; the glass shatters and the sand blows into a ring
  //      of fire round the card.
  //   3. In the embers a heart of fire gathers and beats, faster and stronger.
  //   4. Rebirth: the heart bursts and a giant painted phoenix rises out of the card in fire,
  //      shrinks, circles it trailing flame and lands on top; fountains of fire leap along the
  //      foot of the page.
  //   5. "IMMORTAL", and a serpent of fire with a painted horned head chases its own tail round the card.
  //   6. The phoenix folds itself into a glowing egg, which cracks and bursts into a ring of fire,
  //      and a little firebird flutters out of it.
  Immortal() {
    const c = cardCenter(), T = FX_MS.Immortal, W = innerWidth, H = innerHeight;
    backdrop('#060302', 0, 800, T - 2200, 1400, 0.96);
    paintSky(['90,30,10', '140,60,20', '50,15,10', '110,40,40'], 0, 800, T - 2200, 1400, 0.85, 34);
    storyPage(T);
    const world = Physics.world(back(), { z: 7 }), fire = Physics.world(front());
    const FIRE = ['#fff2b0', '#ffd27a', '#ffb03b', '#ff7a1a', '#e8401a'];
    /** A flame: a stream of fire rising from (x, y), spread px wide, for life ms. */
    const flame = (wld, x, y, spread, rate, life, tall = 1) => wld.stream(rate, life, () => ({ x: x + rand(-spread, spread), y, vx: rand(-18, 18),
      vy: -rand(120, 260) * tall, g: -40, drag: 1.3, s: rand(2.5, 5), c: pick(FIRE), life: rand(450, 900), fadeIn: 0.08, fadeOut: 0.6 }));
    glow(back(), c.x, c.y, { c: '#ff7a1a', s: 520, life: 5200, peak: 0.6 });
    spray(back(), 90, () => ({ x: rand(c.left - 140, c.right + 140), y: rand(c.bottom - 20, H + 20), dx: rand(-40, 40), dy: -rand(160, 420),
                               s: rand(2, 5), c: pick(['#ffb03b', '#ff7a1a', '#ffe08a']), life: rand(1800, 2800), delay: rand(0, 4400), g: 8, s0: 1, s1: 0.3 }));
    move('shiver .07s linear 30 1.6s');
    // Act 1: columns of fire catch either side of the card, from the card outwards.
    const bzw = Math.min(64, W * 0.05);
    [[-1, 0.9, 600], [1, 0.9, 1100], [-1, 2.3, 1700], [1, 2.3, 2200]].forEach(([side, out, when]) => {
      const x = c.x + side * (c.width / 2 + bzw * out), y = H * 0.96;
      if (x < bzw / 2 || x > W - bzw / 2) return;
      later(when, () => {
        flame(world, x, y, bzw * 0.22, 70, 4800 - when, 1.4);
        glow(back(), x, y - bzw, { c: 'rgba(255, 140, 50, .8)', s: bzw * 4, life: 4400 - when, peak: 0.7 });
        world.emit(18, () => ({ x, y: y - bzw * 0.3, vx: rand(-80, 80), vy: -rand(200, 420), g: 600, drag: 0.3, s: rand(1.5, 3), c: pick(['#ffe08a', '#fff2b0']), life: rand(700, 1100) }));
      });
    });

    // Act 2: time itself. The sky turns through the seasons while sand runs in an hourglass.
    const gw = Math.max(80, Math.min(170, c.left - 40, W * 0.16)), gh = gw * 260 / 160, gx = Math.max(gw * 0.55, c.left - gw * 0.75), gy = H * 0.94 - gh;
    const seasons = ['spring', 'summer', 'autumn', 'winter'], tx = Math.min(W - 60, c.right + Math.min(190, (W - c.right) / 2)), ty = H * 0.5, tw = 240;
    const skies = ['radial-gradient(ellipse at 70% 30%, rgba(255, 190, 220, .55), rgba(150, 190, 240, .35) 60%, transparent)',
                   'radial-gradient(ellipse at 70% 20%, rgba(255, 230, 140, .6), rgba(120, 190, 240, .35) 60%, transparent)',
                   'radial-gradient(ellipse at 70% 40%, rgba(255, 140, 60, .55), rgba(140, 60, 40, .35) 60%, transparent)',
                   'radial-gradient(ellipse at 50% 30%, rgba(210, 225, 255, .5), rgba(90, 110, 150, .4) 60%, transparent)'];
    const skyEls = skies.map(bg => { const el = fx(back(), 'seasonsky'); el.style.background = bg; el.style.opacity = 0; return el; });
    const seasonAir = {
      spring: () => ({ x: rand(W * 0.2, W), y: rand(-10, H * 0.4), dx: rand(-260, -40), dy: rand(60, 220), s: rand(8, 13), c: pick(['#f4b8d0', '#fbe0ea']), life: rand(2200, 3200), spin: rand(-300, 300), g: 0, cls: 'tpetal' }),
      summer: () => ({ x: rand(0, W), y: rand(H * 0.4, H), dx: rand(-60, 60), dy: rand(-80, 20), s: rand(4, 7), c: '#fff27a', life: rand(1600, 2600), g: 12, s0: 0.4, s1: 1 }),
      autumn: () => ({ x: rand(W * 0.2, W), y: rand(-10, H * 0.3), dx: rand(-220, 80), dy: rand(H * 0.2, H * 0.4), s: rand(12, 18), c: pick(['#e07a2a', '#f0b040', '#b84a1a']), life: rand(2400, 3400), spin: rand(-400, 400), g: 0, cls: 'tleaf' }),
      winter: () => ({ x: rand(0, W), y: -10, dx: rand(-60, 60), dy: H * rand(0.6, 1), s: rand(3, 7), c: '#f4f8ff', life: rand(2600, 3800), g: 4 }),
    };
    seasons.forEach((sn, i) => later(4800 + i * 2000, () => {
      glow(back(), tx, ty, { c: ['rgba(255, 190, 220, .6)', 'rgba(255, 240, 140, .55)', 'rgba(255, 150, 60, .55)', 'rgba(200, 225, 255, .55)'][i], s: tw * 2.2, life: 2000, peak: 0.5 });
      skyEls[i].style.transition = 'opacity ' + ms(800); skyEls[i].style.opacity = 1;
      if (i) skyEls[i - 1].style.opacity = 0;
      if (i === 3) later(1800, () => { skyEls[3].style.opacity = 0; });
      sprayIn(back(), 30, 1800, seasonAir[sn], '', 6);
      if (sn === 'summer') spray(back(), 8, () => ({ x: rand(W * 0.1, W * 0.9), y: rand(H * 0.55, H * 0.85), dx: rand(-160, 160), dy: rand(-120, 40), s: rand(14, 20), c: pick(['#f0a040', '#8ab8f0', '#f070a0']),
        life: rand(1600, 2000), g: 0, cls: 'butterfly' }));
      if (sn === 'autumn') for (let k = 0; k < 7; k++) {   // geese flying south in a V
        const v = Math.abs(k - 3), el = at(fx(back(), 'goose', { '--dx': px(-W * 1.3), '--life': ms(2000) }), W + 40 + v * 28, H * 0.12 + v * 14);
        el.textContent = '\u2228'; }
      caption(['spring', 'summer', 'autumn', 'winter'][i], 'story', 300, 1300);
    }));
    later(4800, () => move('agecard 11.6s linear'));   // the card fades slowly with the years
    // The hourglass: a painted frame of brass and wood round a glass of real sand. Each grain leaves the top
    // of the upper heap, drops through the neck under gravity and settles on the lower heap.
    const hw = gw * 0.45, neck = gy + gh / 2, side = u => 3 + (hw - 3) * Math.abs(1 - 2 * u) ** 0.75;
    let glassLines = null;
    const N = 280, topPts = [], lowPts = [];
    while (topPts.length < N) { const u = rand(0.1, 0.46), x = rand(-1, 1) * side(u) * 0.82; if (Math.abs(x) < side(u) * 0.82) topPts.push([gx + x, gy + gh * u]); }
    while (lowPts.length < N) { const u = rand(0.56, 0.95), x = rand(-1, 1) * side(u) * 0.85; if (Math.abs(x) < side(u) * 0.85) lowPts.push([gx + x, gy + gh * u]); }
    topPts.sort((a, b) => a[1] - b[1]);                                                  // the top of the heap leaves first
    lowPts.sort((a, b) => (b[1] - Math.abs(b[0] - gx) * 0.8) - (a[1] - Math.abs(a[0] - gx) * 0.8));   // the heap fills from the bottom middle
    let upper = null;
    const lower = { pose: { x: 0, y: 0, w: 1, rot: 0 }, parts: [] }, falling = [];
    later(4200, () => {
      glassLines = figure(back(), 'shourglass', ART.storyHourglass(), gw, gx, gy + gh / 2);   // the painted frame round the real sand
      glassLines.place(gx, gy + gh / 2, { op: 0 });
      run(0, 800, t => glassLines.place(gx, gy + gh / 2, { op: t }));
      upper = world.form({ ready: true, pts: topPts }, () => [gx + rand(-hw, hw), gy - rand(20, 120)], { x: 0, y: 0, w: 1, rot: 0 },
        { c: () => pick(['#f2c46a', '#e8b050', '#ffd98a']), s: () => rand(1.5, 2.3), k: 40, damp: 9, life: T, twinkle: 0, kind: 'over', delay: 500 });
    });
    run(4800, 8000, t => {
      if (!upper) return;
      const want = Math.floor(t * N * 0.96);
      while (lower.parts.length + falling.length < want && upper.parts.length) {
        const p = upper.parts.shift();
        p.form = null; p.home = null; p.x = gx + rand(-1.2, 1.2); p.y = neck; p.vx = 0; p.vy = 40; p.g = 900; p.drag = 0;
        falling.push({ p, spot: lowPts[lower.parts.length + falling.length] });
      }
      for (let i = falling.length - 1; i >= 0; i--) {
        const { p, spot } = falling[i];
        if (p.y < spot[1] - 2) continue;
        p.form = lower; p.home = spot; p.k = 70; p.damp = 14; p.g = 0;
        lower.parts.push(p);
        falling.splice(i, 1);
      }
    });
    later(12400, () => quake(3, 600));
    // The last grains fall; the glass shatters and the sand blows into a ring of fire round the card.
    later(13000, () => {
      if (glassLines) glassLines.remove();
      glow(back(), gx, neck, { c: 'rgba(255, 244, 220, .9)', s: gw * 3, life: 900, peak: 0.9 });
      ring(back(), gx, neck, { c: '#e8f4ff', to: 6, life: 800, w: 3 });
      spray(back(), 40, () => { const a = rand(0, 2 * Math.PI), d = rand(80, 360);   // glass shards
        return { x: gx, y: neck, dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: rand(5, 12), c: '#dfeefa', life: rand(700, 1200), spin: rand(-600, 600), g: 0, fall: true, s0: 1, cls: 'gshard' }; });
      const sand = (upper ? upper.parts : []).concat(lower.parts, falling.map(f => f.p));
      for (const p of sand) {
        p.form = null; p.home = null; p.g = 0; p.drag = 1.1;
        const d = Math.hypot(c.x - p.x, c.y - p.y) || 1;
        p.vx = (c.x - p.x) / d * rand(500, 900) + rand(-80, 80); p.vy = (c.y - p.y) / d * rand(500, 900) + rand(-120, 60);
        p.life = Math.min(p.life, p.age + Physics.sec(rand(700, 1100)));
      }
      world.shock(gx, neck, { speed: 700, power: 250, reach: 380, c: '#ffe8b0', a: 0.5 });
      quake(9, 900);
      later(500, () => {
        glow(back(), c.x, c.y, { c: 'rgba(255, 140, 40, .85)', s: c.width * 2.4, life: 2800, peak: 0.85 });
        for (let i = 0; i < 18; i++) {
          const a = i / 18 * 2 * Math.PI;
          later(i * 30, () => flame(fire, c.x + Math.cos(a) * c.width * 0.6, c.y + Math.sin(a) * c.height * 0.62 + 20, 14, 26, 2700 - i * 30, 0.9));
        }
        quake(7, 900);
      });
    });
    // Night falls for the heartbeat: star trails wheel slowly round the card, centuries passing.
    later(12800, () => {
      const sky = Physics.world(back(), { z: 7, trail: 0.965 }), R = Math.hypot(W, H) * 0.7;
      const stars = sky.emit(150, () => ({ x: 0, y: 0, s: rand(0.9, 1.6), c: pick(['#ffffff', '#dfe8ff', '#ffeedd']), life: 3600, free: true, fadeIn: 0.15, fadeOut: 0.25, twinkle: 0 }));
      const orbit = stars.map(() => ({ r: Math.sqrt(rand(0.01, 1)) * R, a: rand(0, 2 * Math.PI) }));
      run(0, 3600, t => stars.forEach((p, i) => { const o = orbit[i], a = o.a + t * 1.1; p.x = c.x + Math.cos(a) * o.r; p.y = c.y + Math.sin(a) * o.r; }));
    });

    // Act 3: in the embers, a painted heart of fire gathers and beats, faster and stronger.
    const heartW = Math.min(180, c.width * 0.45), heartPose = { x: c.x, y: c.y, w: heartW, rot: 0 };
    let heart = null;
    later(13200, () => {
      // Embers fly in from all round and a painted heart of fire swells out of them. They fly on the
      // layer behind the heart, so they slip under it instead of freckling it.
      world.emit(160, () => { const a = rand(0, 2 * Math.PI), d = rand(200, 420), v = d * rand(1.6, 2.2);
        return { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, vx: -Math.cos(a) * v, vy: -Math.sin(a) * v, drag: 2.2, s: rand(1.6, 2.8), c: pick(['#ff5e1a', '#ff7a1a', '#ffb03b', '#e8401a']), life: rand(500, 800) }; });
      heart = figure(back(), 'sfheart', ART.storyFireHeart(), heartW * 1.2, c.x, c.y);
      run(0, 3000, t => { const ms2 = t * 3000; heart.place(heartPose.x, heartPose.y, { scale: heartPose.w / heartW * Math.min(1, ms2 / 600), op: Math.min(1, ms2 / 400) });
        if (Math.random() < 0.5) world.add({ x: c.x + rand(-heartW * 0.3, heartW * 0.3), y: c.y - heartW * 0.3, vx: rand(-20, 20), vy: -rand(60, 140), g: -30, drag: 1.4, s: rand(2, 4), c: pick(FIRE), life: rand(400, 700), fadeOut: 0.6 }); });
    });
    for (const [k, when] of [[0, 13400], [1, 14300], [2, 15000], [3, 15550]]) {
      later(when, () => {
        glow(back(), c.x, c.y, { c: '#ff5e1a', s: 180 + k * 110, life: 500 });
        quake(2 + k * 2, 300);
        run(0, 380, t => { heartPose.w = heartW * (1 + Math.sin(t * Math.PI) * (0.18 + k * 0.07)); });
      });
    }

    // Act 4: rebirth. The heart bursts, and the phoenix rises out of the card in fire.
    later(16200, () => {
      if (heart) { heart.remove(); fire.emit(260, () => { const a = rand(0, 2 * Math.PI), v = rand(300, 800); return { x: c.x + rand(-heartW * 0.3, heartW * 0.3), y: c.y + rand(-heartW * 0.3, heartW * 0.3), vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.5, s: rand(1.6, 3), c: pick(FIRE), life: rand(500, 900) }; }); }   // it bursts
      glow(back(), c.x, c.y, { c: '#fff3c0', s: Math.hypot(W, H), life: 2000, peak: 1 });
      glow(front(), c.x, c.y, { c: 'rgba(255, 236, 180, .8)', s: c.width * 1.1, life: 1000, peak: 0.7 });
      for (const delay of [0, 200, 450]) ring(front(), c.x, c.y, { c: '#ffb03b', to: 40, life: 1600, delay, w: 6 });
      quake(16, 1600);
      rays(back(), c.x, c.y, { c: 'rgba(255, 150, 60, .35)', size: 2000, life: 11000, spin: 50 });
      spray(front(), 70, () => ({ x: c.x + rand(-c.width, c.width), y: c.top - 20, dx: rand(-140, 140), dy: rand(140, 380), s: rand(4, 8),
                                  c: pick(['#ffe08a', '#ffb03b', '#ff7a1a']), life: rand(1800, 3000), delay: rand(300, 6000), g: 12, fall: true, s0: 1, s1: 0.3 }));
      move('exalt 9s ease-in-out .4s');
      phoenixOfFire(fire, c, T);
    });
    // Where its burning feathers land, fountains of fire leap up along the foot of the page.
    for (let i = 0; i < 12; i++) later(17600 + i * 260, () => {
      const x = W * (i + 0.5) / 12 + rand(-20, 20);
      world.emit(34, () => ({ x: x + rand(-6, 6), y: H + 4, vx: rand(-60, 60), vy: -rand(260, 520), g: 520, drag: 0.35, s: rand(2, 4), c: pick(FIRE), life: rand(1100, 1700) }));
      glow(back(), x, H, { c: 'rgba(255, 150, 60, .6)', s: 120, life: 700 });
    });
    // Act 5: the title, and a serpent of fire that eats its own tail chases round the card.
    later(23000, () => {
      title('IMMORTAL', 'immortal', 0, 4800);
      title('it cannot die.', 'immortal-sub', 900, 3800, null, cardCenter().y + Math.min(100, W * 0.13));
      for (let i = 0; i < 6; i++) firework(rand(W * 0.1, W * 0.9), rand(H * 0.1, H * 0.45), pick(['#ffb03b', '#ff7a1a', '#ffe08a']), 50, 170, 600 + i * 650);
    });
    later(22800, () => {
      const c2 = cardCenter(), rx = Math.min(W * 0.46, c2.width * 0.78), ry = Math.min(H * 0.46, c2.height * 0.8);
      const path = t => { const a = -Math.PI / 2 + t * 2 * Math.PI * 2.4; return [c2.x + Math.cos(a) * rx, c2.y + Math.sin(a) * ry]; };
      serpent(world, path, 3700, { n: 80, spacing: 7, size: 9, colours: ['#fff2b0', '#ffd27a', '#ffb03b', '#ff7a1a', '#e8401a'], sparks: FIRE });
      // A painted horned head leads the chain of fire round.
      const hw2 = 64, head = figure(back(), 'sserphead', ART.storyFireSerpentHead(), hw2, ...path(0));
      run(0, 3700, t => { const [x, y] = path(t), [x2, y2] = path(Math.min(1, t + 0.004)), ang = Math.atan2(y2 - y, x2 - x);
        head.place(x + Math.cos(ang) * hw2 * 0.25, y + Math.sin(ang) * hw2 * 0.25, { rot: ang, op: Math.min(1, t * 3700 / 200, (1 - t) * 3700 / 300) }); if (t === 1) head.remove(); });
      glow(back(), c2.x, c2.y, { c: 'rgba(255, 140, 40, .6)', s: Math.max(rx, ry) * 2.4, life: 3800, peak: 0.5 });
    });
  },

  // Mythic (69 s): the gods themselves, with painted figures among real light and motion.
  //   1. The storm: a black cloud wheels over the card, driving rain, seven lightning strikes
  //      that throw sparks and blow shockwaves through the cloud.
  //   2. Heaven breaks: a blast of light tears the cloud apart; gold light, a beam, a halo, an
  //      aurora. A painted hippocamp bursts out of the sea and leaps across the page, then
  //      another, and each breaks back into spray.
  //   3. The pantheon: the zodiac turns, a painted star lion gathers out of stars, and a light for every tier
  //      below Mythic is flung into orbit round the card and spirals in, the lion's stars last.
  //   4. Ascension: the card rises on painted rainbow wings while fireworks fill the sky, and a
  //      painted Pegasus gallops across the heavens trailing stars.
  //   5. The title: "MYTHIC", 1 in 50,000,000, a blast of light, confetti and fireworks.
  //   6. Peace: golden dust drifts on the air, a painted golden halo floats over the card, and the Fates'
  //      golden thread comes down out of the sky, sways, and touches the card with a spark.
  Mythic() {
    const c = cardCenter(), T = FX_MS.Mythic, W = innerWidth, H = innerHeight;
    backdrop('radial-gradient(ellipse at 50% 20%, #1c1640, #04030c 72%)', 0, 600, 4600, 1200, 0.96);
    paintSky(['50,40,110', '30,30,70', '70,60,130'], 0, 600, 4600, 1200, 0.9, 30);
    storyPage(T);
    const world = Physics.world(back(), { z: 7 });

    // Act 1: the storm. A great dark cloud wheels slowly round a point above the card.
    const eye = { x: c.x, y: Math.max(40, c.top * 0.35) };
    world.emit(230, () => {
      const a = rand(0, 2 * Math.PI), d = rand(40, Math.max(W, H) * 0.55);
      return { x: eye.x + Math.cos(a) * d, y: eye.y + Math.sin(a) * d * 0.35, vx: -Math.sin(a) * 60, vy: Math.cos(a) * 20,
               s: rand(70, 150), c: pick(['#232946', '#2d3456', '#3a4268', '#1a1e34']), a: rand(0.45, 0.8), kind: 'smoke',
               life: 6200, drag: 0.5, fadeIn: 0.12, fadeOut: 0.08 };
    });
    world.attractor(eye, { strength: 6, swirl: 55, soft: 260, life: 5400 });
    spray(back(), 260, () => ({ x: rand(-100, W), y: -20, dx: 120, dy: H + 60, s: 2, c: '#9fb4d8',
                                life: rand(500, 800), delay: rand(0, 5200), g: 0, op: 0.7, s0: 1, cls: 'rain' }));
    // Lightning out of the cloud onto the card. Each strike throws sparks that fall and bounce
    // off the air, and its shockwave shoves the cloud.
    MYTHIC_STRIKES.forEach((when, i) => later(when, () => {
      const huge = i === MYTHIC_STRIKES.length - 1, c2 = cardCenter();
      for (let b = 0; b < (huge ? 2 : 1); b++) {
        const x0 = eye.x + rand(-W * 0.3, W * 0.3), x1 = c2.x + rand(-c2.width / 3, c2.width / 3);
        world.bolt(x0, eye.y + rand(-20, 30), x1, c2.top + 6, { w: huge ? 4.5 : 3, branches: huge ? 8 : 5, life: huge ? 420 : 280 });
        glow(back(), x0, eye.y, { c: 'rgba(190, 215, 255, .55)', s: 700, life: 500 });
        world.emit(huge ? 70 : 36, () => ({ x: x1, y: c2.top + 4, vx: rand(-320, 320), vy: -rand(120, 520), g: 1100, drag: 0.3,
                                            s: rand(1.5, 3), c: pick(['#e6eeff', '#bcd2ff', '#ffffff']), life: rand(700, 1200) }));
        world.shock(x1, c2.top, { speed: 800, power: huge ? 700 : 350, reach: huge ? 520 : 300, c: '#bcd0ff', a: 0.5, w: 5 });
      }
      glow(back(), c2.x, c2.top, { c: 'rgba(220, 235, 255, .7)', s: 360, life: 450 });
      quake(huge ? 14 : 7, huge ? 900 : 450);
    }));

    // Act 2: heaven breaks. A blast of light from above tears the cloud apart.
    later(5300, () => {
      world.shock(c.x, -40, { speed: 700, power: 900, width: 140, ring: false });
      for (const p of world.p) if (p.kind === 'smoke') p.life = Math.min(p.life, p.age + Physics.sec(1500));
    });
    later(5500, () => {
      backdrop('radial-gradient(ellipse at 50% 0%, #b8913f, #4a3510 40%, #100b03 80%)', 0, 1200, T - 8200, 1500, 0.95);
      paintSky(['220,170,80', '170,110,40', '255,220,140', '120,80,30'], 0, 1200, T - 8200, 1500, 0.8, 34);
      glow(back(), c.x, 0, { c: '#fffbe6', s: Math.max(W, H) * 0.9, life: 1800, peak: 0.9 });   // heaven's light pours down
      at(fx(back(), 'beam', { '--life': ms(T - 7000) }), c.x, 0).style.height = px(c.y);
      fx(back(), 'aurora', { '--life': ms(T - 7000) });
      fx(resultCard(), 'halo', { '--life': ms(26800 - 5500) });   // the painted halo takes over in act 6
      caption(pick(['The gods have spoken.', 'Written in the stars.', 'A legend among legends.']), 'divine', 700, 3800);
      // Golden light hangs low like mist, and motes rise through it on a slow swirling air.
      world.emit(70, i => ({ x: (i / 70) * W + rand(-30, 30), y: H - rand(0, H * 0.18), vx: rand(-8, 8), s: rand(60, 120),
                             c: pick(['#ffd98a', '#f2c45e', '#fff0c0']), a: rand(0.18, 0.32), kind: 'mist', life: T - 8500, drag: 1, fadeIn: 0.1, fadeOut: 0.15, free: true }));
      world.flow(45, 0.004, 0.6, T - 5500);
      world.emit(200, () => ({ x: rand(0, W), y: H + 10, vy: -rand(50, 130), s: rand(1.5, 3), c: pick(['#fff0b8', '#ffd27a', '#ffffff']),
                               life: rand(3500, 5500), delay: rand(0, 9000), drag: 0.2, twinkle: 0.4 }));
    });
    // Hippocamps, the sea horses of the gods, painted in detail, burst out of the golden sea in a
    // spray of foam, leap across in an arc and break back into spray.
    const hippoSvg = ART.storyHippocampDrawn();
    const leap = (start, fromLeft, height) => later(start, () => {
      const hw = Math.min(W * 0.3, 390), x0 = fromLeft ? W * 0.14 : W * 0.86, x1 = fromLeft ? W * 0.86 : W * 0.14, y0 = H * 0.86, dir = fromLeft ? 1 : -1;
      // The sea sprays up where it will break the surface...
      world.emit(70, () => ({ x: x0 + rand(-hw * 0.3, hw * 0.3), y: H + 4, vx: rand(-60, 60), vy: -rand(300, 700), g: 900, drag: 0.3, s: rand(1.4, 2.6), c: pick(['#f2fdff', '#b8eef6', '#6fd0e0', '#ffffff']), life: rand(800, 1300) }));
      // ...and the hippocamp bursts out of it, leaps across in an arc, and dives back in as spray.
      const horse = figure(back(), 'shippo', hippoSvg, hw, x0, y0 + H * 0.2);
      let px0 = x0, py0 = y0;
      run(0, 3300, t => {
        const ms2 = t * 3300;
        if (ms2 < 500) { const u = ms2 / 500; horse.place(x0, y0 + H * 0.2 * (1 - u), { rot: -0.45 * dir, flip: !fromLeft, op: u }); return; }
        const u = (ms2 - 500) / 2800, e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
        px0 = x0 + (x1 - x0) * e; py0 = y0 - Math.sin(u * Math.PI) * H * height;
        horse.place(px0, py0, { rot: -Math.cos(u * Math.PI) * 0.45 * dir, flip: !fromLeft, op: Math.min(1, (1 - u) * 14) });
        if (Math.random() < 0.9) world.add({ x: px0 + rand(-hw * 0.4, hw * 0.3) * dir, y: py0 + rand(-hw * 0.1, hw * 0.25), vx: rand(-40, 40), vy: rand(0, 60), g: 700, drag: 0.2, s: rand(1, 2), c: '#d8f7ff', life: 900 });   // drops fall from it
        if (t === 1) {
          horse.remove();
          world.emit(120, () => ({ x: px0 + rand(-hw * 0.4, hw * 0.4), y: py0 + rand(-hw * 0.2, hw * 0.2), vx: dir * rand(80, 260), vy: -rand(0, 320), g: 900, drag: 0.4, s: rand(1.4, 2.6), c: pick(['#f2fdff', '#b8eef6', '#6fd0e0', '#ffffff']), life: rand(500, 1100) }));
          glow(back(), px0, py0, { c: 'rgba(200, 245, 255, .6)', s: hw * 1.2, life: 700 });
        }
      });
    });
    leap(6300, true, 0.68);   // high enough to arc over the card
    leap(7900, false, 0.6);

    // Act 3: the zodiac turns, a lion forms out of stars, and every tier below flies into orbit.
    later(10500, () => {
      runeCircle('#ffe9a8', Math.min(1300, W * 2), ZODIAC, 0.9, 6.4);   // gone before the ascension: less clutter round the wings
      runeCircle('#ffffff', Math.min(760, W * 1.2), RUNES, 0.6, 6, 300)
        .querySelector('svg').style.animation = 'turn 9s linear infinite reverse';
      const c2 = cardCenter(), orbit = Physics.world(back(), { z: 7, trail: 0.88 }), core = { x: c2.x, y: c2.y };
      orbit.attractor(core, { strength: 150, swirl: 0, soft: 80, eat: 26, life: 6400 });
      const all = [...BAD_TIERS].reverse().concat(TIERS.slice(0, TIERS.indexOf('Mythic')));
      const gap = 4800 / all.length;   // they all arrive within 4.8 s, however many tiers there are
      all.forEach((tier, i) => {
        // Flung in sideways, so gravity bends each one into a spiral instead of a straight line.
        const a = (i / all.length) * 2 * Math.PI, d = Math.max(W, H) * 0.55;
        orbit.add({ x: c2.x + Math.cos(a) * d, y: c2.y + Math.sin(a) * d, vx: -Math.sin(a) * 330 - Math.cos(a) * 60, vy: Math.cos(a) * 330 - Math.sin(a) * 60,
                    s: 5, c: colorOf(tier), life: 3600, drag: 1.4, delay: i * gap, fadeIn: 0.03, fadeOut: 0.08,
                    onDie: p => { if (Math.hypot(p.x - core.x, p.y - core.y) < 40) glow(back(), core.x, core.y, { c: colorOf(tier), s: 220, life: 450 }); } });
      });
      // The lion of the zodiac, painted in the blue of the night sky with its constellation on it,
      // gathers out of stars high up, facing the card, steps forward, then breaks into stars that
      // fall in with the rest.
      const right = W - c2.right >= c2.left, lw = Math.min(W * 0.3, 380);
      let lx = right ? W * 0.82 : W * 0.18;
      const ly = Math.max(lw * 0.36, H * 0.2), dir = right ? -1 : 1;
      // Stars stream in from the sky and the painted lion gathers out of them.
      orbit.emit(90, () => { const x = rand(0, W), y = rand(0, H * 0.5), dx = lx - x, dy = ly - y; return { x, y, vx: dx * 1.4, vy: dy * 1.4, drag: 1.6, s: rand(1.2, 2), c: pick(['#ffffff', '#fff0c8', '#ffc83a']), life: 900, twinkle: 0.4 }; });
      const lion = figure(back(), 'sstarlion', ART.storyStarLion(), lw, lx, ly);
      run(0, 4400, t => { const ms2 = t * 4400; lx += dir * 0.12;
        lion.place(lx, ly, { flip: right, op: Math.min(1, Math.max(0, (ms2 - 500) / 900)) });
        if (t === 1) {   // then its stars fall in with the rest
          lion.remove();
          orbit.emit(140, () => ({ x: lx + rand(-0.45, 0.45) * lw, y: ly + rand(-0.25, 0.28) * lw, vx: rand(-60, 60), vy: rand(-20, 20), drag: 0.3, s: rand(1.2, 2.3), c: pick(['#ffffff', '#fff0c8', '#ffc83a', '#ff9418']), life: 3000, twinkle: 0.35 }));
        } });
      later(4800 + 1500, () => { glow(back(), c2.x, c2.y, { c: '#fff', s: c2.width * 1.8, life: 1000, peak: 0.9 }); move('gleam 1.6s ease-out'); quake(8, 900);
                                 world.shock(c2.x, c2.y, { speed: 900, power: 300, c: '#fff4d0', a: 0.6 }); });
    });

    // Act 4: ascension. The card rises on painted rainbow wings, which beat as it climbs.
    later(16500, () => {
      move('exalt 11s ease-in-out');
      for (let i = 0; i < 9; i++) firework(rand(W * 0.1, W * 0.9), rand(H * 0.08, H * 0.45), 'rainbow', 60, 220, 600 + i * 520);
      const ww = Math.min(c.width * 0.95, W * 0.34) * 2, life = 10800;
      const wings = figure(back(), 'srwings', ART.storyAngelWings(true), ww, c.x, c.y);
      const [gl, gr] = wings.querySelectorAll('.awing');
      run(0, life, t => {
        const c3 = cardCenter(), ms2 = t * life, open = backOut(Math.min(1, Math.max(0, ms2 - 700) / 1400), 1.1);
        const beat = Math.sin(ms2 * FX_SLOW / 1000 * 1.6) * 6 * Math.min(1, ms2 / 1400), fold = (1 - open) * 50;
        gl.style.rotate = (fold - beat).toFixed(2) + 'deg'; gr.style.rotate = (-fold + beat).toFixed(2) + 'deg';
        wings.place(c3.x, c3.top + c3.height * 0.15 - ww * 60 / 400, { op: Math.min(1, Math.max(0, ms2 - 700) / 500, (life - ms2) / 600) });   // shoulders at the card's upper corners
        if (t === 1) wings.remove();
      });
    });
    // Pegasus, painted, gathers out of starlight in the sky and gallops across it, trailing stars.
    later(16800, () => {
      const pw = Math.min(W * 0.32, 400), x0 = W * 0.84, x1 = W * 0.12, y0 = H * 0.2;
      world.emit(80, () => { const a = rand(0, 2 * Math.PI), d = rand(pw * 0.3, pw * 0.7); return { x: x0 + Math.cos(a) * d, y: y0 + Math.sin(a) * d * 0.6, vx: -Math.cos(a) * d * 1.6, vy: -Math.sin(a) * d, drag: 1.8, s: rand(1.2, 2.3), c: pick(['#ffffff', '#fff3cf', '#ffe08a', '#dfe9ff']), life: 800, twinkle: 0.4 }; });
      glow(back(), x0, y0, { c: 'rgba(255, 246, 210, .8)', s: pw * 1.4, life: 900 });
      const horse = figure(back(), 'spegasus', ART.storyPegasusDrawn(), pw, x0, y0);   // the drawing gallops left already
      horse.place(x0, y0, { op: 0 });
      run(500, 400, t => horse.place(x0, y0, { op: t }));
      run(900, 3900, t => {
        const e = t * t * (3 - 2 * t), x = x0 + (x1 - x0) * e, y = y0 - Math.sin(t * Math.PI) * H * 0.06 + Math.sin(t * 22) * 5;
        horse.place(x, y, { rot: Math.sin(t * 22) * 0.04, op: Math.min(1, (1 - t) * 10) });
        for (let k = 0; k < 3; k++) world.add({ x: x + rand(0.1, 0.45) * pw, y: y + rand(-0.15, 0.25) * pw, vx: rand(40, 160), vy: rand(-10, 30), drag: 1.2, s: rand(1, 2), c: pick(['#ffe08a', '#fff']), life: rand(900, 1600), twinkle: 0.5 });   // a trail of stars
        if (t === 1) { horse.remove(); world.emit(120, () => ({ x: x + rand(-0.4, 0.4) * pw, y: y + rand(-0.25, 0.25) * pw, vx: -rand(100, 300), vy: rand(-80, 80), drag: 0.8, s: rand(1.2, 2.3), c: pick(['#ffffff', '#fff3cf', '#ffe08a', '#dfe9ff']), life: rand(600, 1400), twinkle: 0.4 })); }
      });
    });

    // Act 5: the title, with a blast of light that sweeps everything outwards.
    later(21500, () => {
      const c2 = cardCenter();
      glow(back(), c2.x, c2.y, { c: '#fff', s: Math.max(W, H) * 0.9, life: 1200, peak: 0.9 });
      world.shock(c2.x, c2.y, { speed: 1100, power: 900, width: 90, c: '#fff6e0', a: 0.8, w: 8 });
      title('MYTHIC', 'mythic', 200, 6000);
      title('1 in 50,000,000', 'mythic-sub', 900, 5200, null, cardCenter().y + Math.min(110, W * 0.15));
      spray(front(), 240, () => ({ x: rand(0, W), y: -20, dx: rand(-120, 120), dy: H + 60, s: rand(7, 12),
                                   c: hue(), spin: rand(-900, 900), life: rand(3000, 5000), delay: rand(0, 3200), fall: true,
                                   cls: 'confetti', s0: 1, g: 0 }));
      for (let i = 0; i < 12; i++) firework(rand(W * 0.05, W * 0.95), rand(H * 0.05, H * 0.5), 'rainbow', 70, 240, 300 + i * 420);
      quake(10, 1200);
    });

    // Act 6: peace. Golden dust drifts on the air and a painted golden halo floats over the card.
    later(26800, () => {
      world.emit(140, () => ({ x: rand(0, W), y: rand(0, H), vx: rand(-10, 10), vy: -rand(5, 25), s: rand(1.2, 2.6),
                               c: pick(['#ffe9a8', '#fff', '#ffd27a']), life: rand(4500, 7000), drag: 0.6, twinkle: 0.5, fadeIn: 0.3 }));
      const c2 = cardCenter(), life = T - 26800 - 400, hw = c2.width * 0.7;
      const halo = figure(back(), 'shalo', ART.storyHalo(), hw, c2.x, c2.top - 40);
      run(0, life, t => { const ms2 = t * life, c3 = cardCenter();
        halo.place(c3.x, c3.top - 40 + Math.sin(ms2 / 700) * 4, { op: Math.min(1, Math.max(0, ms2 - 900) / 900, (life - ms2) / 600) }); if (t === 1) halo.remove(); });
    });
    // The Fates' golden thread comes down out of the sky, sways, and its end touches the card.
    later(27400, () => {
      const c2 = cardCenter(), x = c2.x + Math.min(c2.width * 0.3, 90);
      const thread = world.rope(x, -10, c2.top * 0.92 + 10, { c: '#ffd86b', life: T - 27400 - 300, wind: 40, segments: 30 });
      later(2800, () => { const c3 = cardCenter(); thread.pull = { x: c3.x + c3.width * 0.15, y: c3.top + 2 }; });
      later(3400, () => {
        const c3 = cardCenter(), tx = c3.x + c3.width * 0.15, ty = c3.top + 2;
        glow(back(), tx, ty, { c: 'rgba(255,250,220,.95)', s: Math.max(c3.width, c3.height) * 2.4, life: T - 30800 - 300, peak: 0.9 });
        ring(front(), tx, ty, { c: '#fffae0', to: 24, life: 1300, w: 5 });
        world.emit(70, () => { const a = rand(0, 2 * Math.PI), v = rand(60, 360);
          return { x: tx, y: ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, drag: 1.2, s: rand(1.4, 3), c: pick(['#fffae0', '#ffe08a']), life: rand(900, 1700) }; });
        world.shock(tx, ty, { speed: 600, power: 200, reach: 420, c: '#fff2c0', a: 0.5 });
        quake(6, 500);
        move('gleam 1.6s ease-out');
      });
    });
  },

  // Transcendent (77.6 s): beyond, with painted figures of light among real light and motion, in six acts.
  //   1. Stillness: deep indigo, and everything starts to float upwards: motes and soft glows
  //      rise through the air, and a painted whale of starlight swims slowly across the sky.
  //   2. The world tree: a painted tree of light grows up from behind the card, roots to crown.
  //   3. A light opens at every bough tip, one for each tier below, worst first, until the crown
  //      glows like a tree of lanterns; luminous leaves drift down.
  //   4. The lights let go and fall into orbit round the card, spiralling in, while a dragon of
  //      light with a painted head winds up round the trunk; the tree blossoms white, the card
  //      lifts, and a painted lotus of light opens beneath it. A bell tolls three times in rings of light.
  //   5. White light, "TRANSCENDENT", a painted mandala of light turning behind the tree, and lanterns
  //      rising from the foot of the page.
  //   6. A jewelled ring of light opens behind the card and pours light, and a painted spirit stag
  //      steps out and stands beside the card, lights in its antlers.
  Transcendent() {
    const c = cardCenter(), T = FX_MS.Transcendent, W = innerWidth, H = innerHeight;
    backdrop('radial-gradient(circle at 50% 45%, #1b1440, #07051a 70%)', 0, 1600, T - 3200, 1600, 0.97);
    paintSky(['60,40,140', '30,20,90', '100,70,170', '40,60,140'], 0, 1600, T - 3200, 1600, 0.85, 34);
    storyPage(T);
    at(fx(front(), 'beacon', { '--life': ms(5200) }), c.x, Math.max(40, c.top - 50));
    const world = Physics.world(back(), { z: 7 });
    world.flow(22, 0.003, 0.35);   // a slow, gentle air that everything loose drifts on
    const all = [...BAD_TIERS].reverse().concat(TIERS.slice(0, TIERS.indexOf('Transcendent')));
    // Act 1: everything floats upwards: motes of light, and big soft glows far off.
    world.emit(170, () => ({ x: rand(0, W), y: rand(H * 0.1, H * 1.2), vy: -rand(10, 35), s: rand(1, 2.2), c: pick(['#d8ccff', '#bfefff', '#fff3c8']),
                             life: rand(9000, 16000), delay: rand(0, 14000), drag: 0.3, twinkle: 0.5, fadeIn: 0.2, fadeOut: 0.3 }));
    world.emit(36, () => ({ x: rand(0, W), y: H + rand(40, 220), vy: -rand(20, 45), s: rand(50, 100), c: pick(['#5b4aa8', '#3a5a9a', '#7a5ab8']), a: rand(0.18, 0.32),
                            kind: 'mist', life: rand(14000, 20000), delay: rand(0, 12000), drag: 0.15 }));
    // A great painted whale of starlight gathers out of the stars and swims slowly across the sky, singing.
    later(2000, () => {
      const ww = Math.min(W * 0.46, 580), pose = { x: W * 0.8, y: H * 0.1 + ww * 0.24, w: ww, rot: 0, flip: false };   // the drawing swims left
      const STAR = ['#eef4ff', '#cfe0ff', '#fff6d8', '#bfefff'];
      world.emit(160, () => { const x = rand(0, W), y = rand(0, H * 0.45); return { x, y, vx: (pose.x - x) * 1.3, vy: (pose.y - y) * 1.3, drag: 1.5, s: rand(1, 2), c: pick(STAR), life: 1100, twinkle: 0.4 }; });
      const whale = figure(back(), 'slwhale', ART.storyLightWhaleDrawn(), ww, pose.x, pose.y);
      whale.place(pose.x, pose.y, { op: 0 });
      run(600, 900, t => whale.place(pose.x, pose.y, { op: t }));
      run(1500, 10500, t => {
        pose.x = W * 0.8 - (W * 0.8 + ww * 0.7) * t * t * (1.5 - 0.5 * t);
        pose.y = H * 0.1 + ww * 0.24 + Math.sin(t * 5) * H * 0.03;
        pose.rot = Math.cos(t * 5) * 0.06;
        whale.place(pose.x, pose.y, { rot: pose.rot, op: Math.min(1, (1 - t) * 12) });
        if (Math.random() < 0.5) world.add({ x: pose.x + rand(-0.2, 0.45) * ww, y: pose.y + rand(-0.15, 0.15) * ww, vx: rand(20, 80), vy: rand(-10, 10), drag: 1.5, s: rand(0.8, 1.6), c: '#e8f0ff', life: 1200 });   // stars shed in its wake
        if (t === 1) { whale.remove(); world.emit(140, () => ({ x: pose.x + rand(-0.45, 0.5) * ww, y: pose.y + rand(-0.18, 0.18) * ww, vx: rand(-40, 40), vy: rand(-30, 10), drag: 0.6, s: rand(1.1, 2.2), c: pick(STAR), life: rand(800, 1600), twinkle: 0.4 })); }
      });
      for (let k = 0; k < 3; k++) later(2500 + k * 3200, () => ring(back(), pose.x - ww * 0.3, pose.y, { c: 'rgba(230, 220, 255, .6)', to: 6, life: 1600, w: 2 }));   // its songs
      for (let k = 0; k < 2; k++) later(4200 + k * 3200, () => world.emit(22, () => ({ x: pose.x - ww * 0.1, y: pose.y - ww * 0.14, vx: rand(-50, 50), vy: -rand(120, 260), g: 160, drag: 0.6, s: rand(1.2, 2.4), c: '#fff6d8', life: 1300 })));   // a spout of stars
    });

    // Act 2: the painted world tree of light grows up from behind the card, from the roots to the crown.
    let tips = [];
    const lights = [];
    later(4600, () => {
      const th = Math.min(H * 0.86, W * 0.95 * 700 / 600), tw = th * 600 / 700, tx = c.x, ty = H + 8 - th / 2;
      const tree = figure(back(), 'sworldtree', ART.storyWorldTree(), tw, tx, ty, 6);   // under the lights that open on it
      run(0, 2300, t => { tree.style.clipPath = 'inset(' + ((1 - Math.pow(t, 0.8)) * 100).toFixed(1) + '% -30% -5% -30%)'; });
      later(31200 - 4600 - 900, () => run(0, 900, t => { tree.style.opacity = 1 - t; if (t === 1) tree.remove(); }));
      tips = ART.WORLD_TREE_TIPS.map(([x, y]) => ({ x: tx + (x - 300) / 600 * tw, y: ty + (y - 350) / 700 * th }));   // lowest first
      glow(back(), c.x, H, { c: 'rgba(170, 225, 255, .75)', s: Math.max(W, H) * 0.9, life: 2400, peak: 0.7 });
      quake(5, 1600);
      world.stream(40, 2600, () => ({ x: c.x + rand(-8, 8), y: H, vy: -rand(300, 600), drag: 0.6, s: rand(1.2, 2.4), c: pick(['#e8f8ff', '#bfefff']), life: rand(900, 1400) }));   // light rising up the trunk
    });
    // Act 3: the lights. At every bough tip a light opens, one for each tier, worst first.
    later(7000, () => tips.forEach((tip, i) => {
      const tier = all[Math.floor(i * all.length / tips.length)];
      const p = world.add({ x: tip.x, y: Math.max(14, tip.y), s: 5, c: colorOf(tier), life: 15200 - 7000 + 6000, delay: i * 120 * Math.min(1, 48 / tips.length), free: true, twinkle: 0.25, fadeIn: 0.02, fadeOut: 0.02 });
      if (p) { p.tier = tier; lights.push(p); }
    }));
    later(9000, () => sprayIn(back(), 50, 9000, () => ({ x: c.x + rand(-W * 0.4, W * 0.4), y: rand(H * 0.05, H * 0.45), dx: rand(-140, 140), dy: rand(H * 0.3, H * 0.6), s: rand(8, 13),
      c: pick(['#c8f0ff', '#e8d8ff', '#fff3c8']), life: rand(3200, 4600), spin: rand(-300, 300), g: 10, cls: 'tleaf' }), '', 12));
    // Act 4: the lights let go, worst first, and fall into orbit round the card, spiralling in.
    later(15200, () => {
      const c2 = cardCenter(), orbit = Physics.world(back(), { z: 7, trail: 0.86 }), core = { x: c2.x, y: c2.y };
      orbit.attractor(core, { strength: 150, soft: 80, eat: 26, life: 7400 });
      const gap = 4200 / Math.max(1, lights.length);
      lights.forEach((light, i) => later(i * gap, () => {
        light.life = light.age;   // it leaves the tree...
        const dx = light.x - core.x, dy = light.y - core.y, d = Math.hypot(dx, dy) || 1, col = colorOf(light.tier);
        orbit.add({ x: light.x, y: light.y, vx: -dy / d * 260, vy: dx / d * 260, s: 5, c: col, life: 3600, drag: 1.4, fadeIn: 0.02, fadeOut: 0.08,   // ...and falls in sideways
                    onDie: p => { if (Math.hypot(p.x - core.x, p.y - core.y) < 40) glow(back(), core.x, core.y, { c: col, s: 220, life: 450 }); } });
      }));
      later(4200 + 1500, () => { glow(back(), c2.x, c2.y, { c: '#fff', s: c2.width * 1.8, life: 1000, peak: 0.9 }); move('gleam 1.6s ease-out'); quake(8, 900); });
      // A dragon of light winds up round the trunk from the roots to the crown and away.
      later(200, () => {
        const path = t => [c2.x + Math.sin(t * Math.PI * 3) * Math.min(W * 0.42, c2.width * 0.95), H * 1.08 - t * H * 1.35];
        serpent(orbit, path, 5600, { n: 95, spacing: 7, size: 8, colours: ['#fffbe8', '#ffe08a', '#d8f4ff', '#bfefff', '#9ad8ff', '#7ab8ff'], sparks: ['#ffe08a', '#bfefff', '#fff'] });
        // A painted dragon's head, antlered and whiskered, leads it.
        const hw = 130, head = figure(back(), 'sldragon', ART.storyLightDragonHead(), hw, ...path(0));
        run(0, 5600, t => { const [x, y] = path(t), [x2, y2] = path(Math.min(1, t + 0.004)), ang = Math.atan2(y2 - y, x2 - x);
          head.place(x + Math.cos(ang) * hw * 0.3, y + Math.sin(ang) * hw * 0.3, { rot: ang, op: Math.min(1, t * 5600 / 200, (1 - t) * 5600 / 300) }); if (t === 1) head.remove(); });
      });
    });
    later(21400, () => {
      glow(back(), c.x, H * 0.25, { c: 'rgba(240, 235, 255, .85)', s: W * 1.1, life: 2600, peak: 0.75 });
      spray(back(), 70, () => ({ x: c.x + rand(-W * 0.42, W * 0.42), y: rand(H * 0.03, H * 0.4), dx: rand(-60, 60), dy: rand(-40, 60), s: rand(7, 12), c: pick(['#fff', '#fbe0ea', '#f4efff']),
        life: rand(2400, 4000), delay: rand(0, 1400), spin: rand(-200, 200), g: 8, cls: 'tpetal' }));
      later(800, () => move('exalt 6s ease-in-out'));
      later(2000, () => rays(back(), c.x, c.y, { c: 'rgba(220, 205, 255, .3)', size: 2200, life: 9000, spin: 25 }));
    });
    // As the card lifts, a painted lotus of light opens beneath it, its petals unfolding.
    later(21600, () => {
      const c2 = cardCenter(), lw = Math.min(W * 0.8, c2.width * 1.6), baseY = Math.min(H - lw * 0.12, c2.bottom + lw * 0.06), life = 27000 - 21600;
      const lotus = figure(back(), 'slotus', ART.storyLotus(), lw, c2.x, baseY - lw * 0.147);
      run(0, life, t => { const ms2 = t * life; lotus.place(c2.x, baseY - lw * 0.147, { scale: 0.3 + 0.7 * (1 - (1 - Math.min(1, ms2 / 2600)) ** 3), op: Math.min(1, ms2 / 400, (life - ms2) / 600) }); if (t === 1) lotus.remove(); });
      later(2600, () => glow(back(), c2.x, baseY, { c: 'rgba(255, 230, 250, .7)', s: lw, life: 2400, peak: 0.6 }));
      world.stream(14, life - 800, () => ({ x: c2.x + rand(-0.3, 0.3) * lw, y: baseY - rand(0, 0.2) * lw, vx: rand(-10, 10), vy: -rand(30, 70), drag: 0.5, s: rand(1, 2), c: pick(['#ffe4f4', '#fff3fb', '#ffd8ec']), life: rand(1200, 2000), twinkle: 0.4 }));   // motes rising off it
    });
    // The temple bell tolls three times (the sound), each stroke a ring of light from the card.
    [26800, 28200, 29600].forEach(when => later(when, () => { const c2 = cardCenter(); ring(back(), c2.x, c2.bottom, { c: 'rgba(255, 220, 160, .7)', to: 12, life: 1800, w: 3 }); }));
    // Act 5: white light and the title.
    later(27000, () => {
      glow(back(), c.x, c.y, { c: '#f4efff', s: Math.max(W, H) * 1.1, life: 1800, peak: 0.95 });
      for (const delay of [0, 250, 550]) ring(front(), c.x, c.y, { c: '#ece4ff', to: 44, life: 1800, delay, w: 4 });
      quake(10, 1400);
      move('dimcard 7.6s ease-in-out .3s');   // the card steps back so the title can be read
      title('TRANSCENDENT', 'transcendent', 500, 5600);
      title('top 10 of 400,000,001', 'infinite-sub', 1500, 4600, null, c.y + Math.min(110, W * 0.14));
      sprayIn(front(), 60, 5400, () => ({ x: rand(0, W), y: rand(0, H), s: 18, c: pick(['#ece4ff', '#fff', '#d9c9ff']),
                                          life: rand(900, 1400), delay: rand(600, 5600), spin: 90, g: 12, cls: 'pop' }), '✦');
      // A painted mandala of light unfolds behind the tree: petals, gold beads, a star and a jewel,
      // each ring turning its own way.
      const M = Math.min(Math.max(W, H) * 0.9, 900), life = T - 27000 - 1600;
      const mandala = figure(back(), 'smandala', ART.storyMandala(), M, c.x, c.y, 6);   // over the paper's grain (z 6, made first)...
      document.querySelector('.sworldtree')?.before(mandala);   // ...but under the tree
      run(0, life, t => { const ms2 = t * life; mandala.place(c.x, c.y, { scale: 0.6 + 0.4 * (1 - (1 - Math.min(1, ms2 / 1800)) ** 3), op: Math.min(0.85, ms2 / 1200, (life - ms2) / 800) }); if (t === 1) mandala.remove(); });
      // Lanterns rise from the foot of the page, glowing amber, and drift away up into the light.
      world.emit(18, i => ({ x: rand(0.04, 0.96) * W, y: H + 10, vy: -rand(60, 110), vx: rand(-15, 15), drag: 0.1, s: rand(5, 8), c: pick(['#ffc870', '#ffb050', '#ffe0a0']),
                             life: rand(4200, 5200), delay: 400 + i * 220, twinkle: 0.15, fadeIn: 0.08 }));
    });
    // Closing act: a painted ring of light, set with jewels, opens behind the card and pours light out.
    later(32300, () => {
      const c2 = cardCenter(), R = Math.min(H * 0.9, c2.height * 2.4), life = T - 32300 - 300;
      const gems = Array.from({ length: 8 }, (_, k) => colorOf(all[Math.floor(k * all.length / 8)]));   // jewels in the tiers' colours, worst to best
      const gate = figure(back(), 'slring', ART.storyLightRing(gems), R, c2.x, c2.y);   // over the paper's grain (z 6)
      run(0, life, t => { const ms2 = t * life; gate.place(c2.x, c2.y, { scale: 0.2 + 0.8 * (1 - (1 - Math.min(1, ms2 / 1200)) ** 3), op: Math.min(1, ms2 / 300, (life - ms2) / 400) }); if (t === 1) gate.remove(); });
      later(1000, () => {
        glow(back(), c2.x, c2.y, { c: 'rgba(255,248,224,.95)', s: Math.max(W, H), life: T - 33300 - 300, peak: 0.8 });
        rays(back(), c2.x, c2.y, { c: 'rgba(255, 243, 200, .35)', life: T - 33300 - 300, spin: 30 });
        gather(front(), 70, c2.x, c2.y, 0, 1400, { c: () => pick(['#fff3c8', '#c8b4ff', '#9af0ff']), s: 5 });
      });
      caption('Beyond.', 'whisper pale', 1600, 1800);
    });
    // And a painted spirit stag of light steps out of it and stands beside the card, lights in its antlers.
    later(34200, () => {
      const c2 = cardCenter(), dw = Math.min(W * 0.17, 220), side = c2.x < W / 2 || W - c2.right >= c2.left ? 1 : -1;
      const x1 = side > 0 ? Math.min(W - dw * 0.55, c2.right + dw * 0.6) : Math.max(dw * 0.55, c2.left - dw * 0.6), y1 = c2.bottom - dw * 0.5, life = T - 34200 - 800;
      const deer = figure(back(), 'sspdeer walk', ART.storySpiritDeerDrawn(all.map(colorOf).filter((_, k) => k % 3 === 0)), dw, c2.x, y1);   // the drawing faces right
      run(0, life, t => { const ms2 = t * life, u = Math.min(1, ms2 / 1800);
        deer.place(c2.x + (x1 - c2.x) * u, y1, { flip: side < 0, op: Math.min(1, ms2 / 600, (life - ms2) / 600) });
        if (u === 1) deer.classList.remove('walk');   // it stops and stands
        if (t === 1) deer.remove(); });
      for (let k = 1; k <= 5; k++) later(k * 340, () => glow(back(), c2.x + (x1 - c2.x) * k / 6, y1 + dw * 0.55, { c: 'rgba(200, 240, 255, .7)', s: 26, life: 1400, peak: 0.8 }));   // glowing hoofprints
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
  //      A painted golden eagle flies out of the sunrise and soars in wide circles round the
  //      peak; the card is lit from behind and a light for every tier rises out of the sea of
  //      clouds and drifts up into the dawn; "ZENITH", and a firework for every tier.
  // Also, in light and physics: at the end a murmuration of birds swirls over the sea of clouds
  // under the rainbow, a flock that moves as one.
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
    const air = Physics.world(back(), { z: 7 });   // above the paper grain (z 6), which would wash it out
    // The summit: the card is lit from behind, and a light for every tier rises out of the sea of
    // clouds below it, worst first, and drifts up into the dawn on the breeze.
    later(27300, () => {
      glow(back(), c.x, c.y, { c: '#ffe2a8', s: Math.max(c.width, c.height) * 2.2, life: T - 27300 - 600, peak: 0.8 }).style.zIndex = 5;
      quake(6, 700);
      air.flow(30, 0.004, 0.5, T - 27300);
      all.forEach((tier, i) => air.add({ x: rand(W * 0.05, W * 0.95), y: ih * rand(0.8, 0.95), vx: rand(-20, 20), vy: -rand(50, 110), drag: 0.15, s: rand(3.5, 5.5),
        c: colorOf(tier), life: rand(5200, 6600), delay: i * 70, twinkle: 0.25, fadeIn: 0.08 }));
      spray(front(), 60, () => { const a = rand(0, 2 * Math.PI), r = rand(120, 320);
        return { x: c.x, y: c.y, dx: Math.cos(a) * r, dy: Math.sin(a) * r, s: rand(3, 6), c: colorOf(pick(all)), life: rand(1000, 1700), g: 10, s0: 1.4, s1: 0.2 }; });
    });
    // A painted golden eagle flies out of the sunrise and soars in wide circles round the peak:
    // its wings beat, then it glides; its tail tilts to steer and its head turns to look about.
    later(23200, () => {
      const ew = Math.min(W * 0.34, 420), life = T - 23200 - 1800, eagle = fx(back(), 'seagle');
      eagle.innerHTML = ART.storyGoldenEagle();
      eagle.style.width = px(ew);
      eagle.style.zIndex = 7;   // above the paper grain (z 6), which would wash it out
      glow(back(), sunAt[0], sunAt[1], { c: 'rgba(255, 233, 168, .9)', s: ew * 1.2, life: 1400, peak: 0.8 });
      const place = (x, y, k, rot, flip, op) => {
        at(eagle, x, y);
        eagle.style.transform = 'translate(-50%, -50%) rotate(' + rot.toFixed(3) + 'rad) scale(' + (flip ? -k : k).toFixed(3) + ', ' + k.toFixed(3) + ')';
        eagle.style.opacity = op.toFixed(2);
      };
      const circle = t => { const a = -0.6 + t * 5.2; return [c.x + Math.cos(a) * W * 0.36, ih * 0.44 + Math.sin(a) * ih * 0.1, a]; };   // round the peak, under the sun
      // Out of the sun: small and faint at first, growing as it flies to where it starts circling.
      const [x0, y0] = circle(0);
      run(0, 1200, t => { const e = 1 - (1 - t) ** 2; place(sunAt[0] + (x0 - sunAt[0]) * e, sunAt[1] + (y0 - sunAt[1]) * e, 0.25 + 0.75 * e, 0, x0 < sunAt[0], Math.min(1, t * 3)); });
      let lx = x0;
      run(1200, life - 1200, t => {
        const [x, y, a] = circle(t), flip = x < lx;
        place(x, y, 1, Math.sin(a) * 0.12, flip, Math.min(1, (1 - t) * (life - 1200) / 600));
        lx = x;
        // Golden dust streams off its wingtips.
        if (Math.random() < 0.5) { const side = Math.random() < 0.5 ? -1 : 1; air.add({ x: x + side * ew * 0.46, y: y - ew * 0.08, vx: rand(-20, 20), vy: rand(0, 30), drag: 1.2, s: rand(0.8, 1.6), c: '#ffe9b0', life: 900 }); }
        if (t === 1) eagle.remove();
      });
    });
    title('ZENITH', 'zenith', 28200, 6400, c.x, c.y);
    title('top 2 of 400,000,001', 'infinite-sub', 29600, 6000, c.x, c.bottom + 36 < ih - 30 ? c.bottom + 36 : Math.max(30, c.top - 36));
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
      // A murmuration: a flock of birds follows a leader that loops across the sky. Each bird
      // steers, a little late, towards its own spot in a cloud round the leader, and the spots
      // slowly stretch and churn, so the flock bends, thins and folds as one.
      const flock = Physics.world(front()), lead = { x: -W * 0.25, y: H * 0.3 }, life = T - 40800 - 600, R = Math.min(W, H) * 0.13;
      const birds = flock.emit(420, () => ({ x: -rand(40, W * 0.3), y: H * rand(0.2, 0.4), vx: rand(80, 160), s: rand(2, 2.9), c: pick(['#2a2440', '#3a3050', '#1e1a30']),
                                             kind: 'over', life, drag: 0, twinkle: 0, fadeIn: 0.05, fadeOut: 0.1 }));
      birds.forEach(p => { p.r = R * Math.sqrt(Math.random()); p.th = rand(0, 2 * Math.PI); p.sp = rand(0.6, 1.4); p.lag = rand(1.6, 3.2); });
      flock.force((p, dt, t) => {
        if (p.r === undefined) return;
        const stretch = 1.6 + Math.sin(t * 0.7) * 0.9, a = p.th + t * 0.5 * p.sp;   // the cloud breathes and churns
        const tx = lead.x + Math.cos(a) * p.r * stretch + Math.sin(t * 1.3 + p.th * 3) * R * 0.3;
        const ty = lead.y + Math.sin(a) * p.r / stretch * 0.8 + Math.cos(t * 0.9 + p.th * 2) * R * 0.2;
        p.vx += ((tx - p.x) * p.lag - p.vx * 1.6) * dt;
        p.vy += ((ty - p.y) * p.lag - p.vy * 1.6) * dt;
      }, life);
      run(0, life, t => { lead.x = -W * 0.25 + t * W * 1.5; lead.y = H * (0.3 + Math.sin(t * 9) * 0.1 + Math.sin(t * 4) * 0.05); });
      sprayIn(front(), 40, 1600, () => ({ x: rand(0, W), y: -20, dx: rand(-60, 60), dy: H + 40, s: rand(14, 20), c: pick(['#ffb8ea', '#fff3c8', '#c8e0ff']),
        life: rand(2600, 3400), delay: rand(0, 1800), spin: rand(-400, 400), g: 0, fall: true, s0: 1, shape: 'spetal', cls: 'inked' }));
    });
  },

  // Infinite (86.8 s): the whole universe, in seven acts (act 7: the galaxy). It plays only for the top five rolls.
  //   1. Hush: the page goes black and the stars come out one by one.
  //   2. Pulling back: the card shrinks and drifts aside at each step out. The Earth (clouds, city
  //      lights, its Moon) and then the Solar System (the Sun, eight planets, the asteroid belt) each
  //      shrink to a point of light.
  //   3. The galaxy: we fly backwards out of the Milky Way, see "you are here" on one of its arms,
  //      and it shrinks to a point among countless other galaxies.
  //   4. The book of everything: out past the last galaxy a great book floats open in the dark;
  //      its pages turn by themselves, listing every tier in its own colour, worst first, and the
  //      last page is this roll. It shines, and its pages burst out into the ribbon.
  //   5. Infinity: a thick ∞ ribbon made of every tier's colour (all 49 below this one), the
  //      roll's digits travelling round it and stars bursting off it, and "INFINITE".
  //   6. Home: a rush back in past a galaxy and the Earth, landing on the card: a flash and
  //      "top 5 of 400,000,001". Then the stars stay a while and fade.
  // Also, in light and physics: a glowing nebula, a black hole that swallows the stars around it,
  // two supernovae whose shockwaves fling out shells of gas, and at the end a spiral galaxy of
  // a thousand stars that turns, its middle faster than its arms.
  Infinite(roll) {
    const c = cardCenter(), T = FX_MS.Infinite, far = Math.hypot(innerWidth, innerHeight);
    backdrop('radial-gradient(ellipse at 50% 50%, #0a0b1e, #000 70%)', 0, 1800, T - 3400, 1600, 0.99);
    paintSky(['40,50,120', '70,40,120', '20,60,100', '60,60,140'], 0, 1800, T - 3400, 1600, 0.55, 30);
    storyPage(T);
    const world = Physics.world(back(), { z: 7 });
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
    // The Solar System: the Sun and its corona, eight planets on their orbits (Saturn with rings)
    // and the asteroid belt.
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
    // The loop runs worst tier to best, so its two ends (near-black and near-white) meet at the
    // right-hand tip. The last BLEND of the loop fades from one to the other, so there is no seam.
    const BLEND = 0.045;
    const tierAt = u => all[Math.min(all.length - 1, Math.floor(Math.min(1, (((u % 1) + 1) % 1) / (1 - BLEND)) * all.length))];
    later(26400, () => {
      // The earlier acts' scenes are gone from view by now but would keep animating unseen: clear them.
      document.querySelectorAll('#fx-back .cosmos-scene, #fx-back .mway, .here-dot, .here-arrow, .mini-gal, .scale-label, .cbtext')
        .forEach(el => { if (+getComputedStyle(el).opacity < 0.02) el.remove(); });
      glow(back(), c.x, c.y, { c: '#fff', s: Math.max(innerWidth, innerHeight) * 0.9, life: 1800, peak: 0.9 });   // the burst, from behind the card
      quake(12, 1600);
      // Every other point is smooth enough under a thick ribbon, and halves the cost of ~50 animated paths.
      const d = points.filter((p, i) => i % 2 === 0).map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ') + ' Z';   // closed, so the ends join cleanly
      const sign = screenSvg(back(), 'infribbon');
      const thick = Math.max(16, Math.min(30, w * 0.05)), seg = (1 - BLEND) / all.length;
      sign.appendChild(svg('path', { d, class: 'halo', style: 'stroke-width:' + (thick * 2.6).toFixed(0) }));
      // An ink outline round the ribbon, with a thin cream edge outside it so it shows against black space.
      sign.appendChild(svg('path', { d, class: 'inkline paper', style: 'stroke-width:' + (thick + 12).toFixed(0) + ';--delay:' + ms(200) }));
      sign.appendChild(svg('path', { d, class: 'inkline', style: 'stroke-width:' + (thick + 7).toFixed(0) + ';--delay:' + ms(200) }));
      const band = (col, from, len) => sign.appendChild(svg('path', { d, pathLength: 1, class: 'infband',   // not 'band': that class belongs to another effect's glitch stripes, whose screen blending lit up every band edge
        style: 'stroke:' + col + ';stroke-width:' + thick + ';stroke-dasharray:' + (len + 0.003).toFixed(4) + ' 2;stroke-dashoffset:' + (-from).toFixed(4) + ';opacity:1;animation:none' }));
      all.forEach((tier, i) => band(colorOf(tier), i * seg, seg));   // all at once with the burst: fading fifty big paths in one by one cost every frame
      // The blend: small steps from the best tier's colour back round to the worst's.
      const [r1, g1, b1] = Physics.rgb(colorOf(all[all.length - 1])), [r2, g2, b2] = Physics.rgb(colorOf(all[0])), steps = 12;
      for (let k = 0; k < steps; k++) {
        const f = (k + 0.5) / steps, mix = (a, b) => Math.round(a + (b - a) * f);
        band('rgb(' + mix(r1, r2) + ',' + mix(g1, g2) + ',' + mix(b1, b2) + ')', 1 - BLEND + k * BLEND / steps, k === steps - 1 ? BLEND / steps - 0.003 : BLEND / steps);
      }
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
    title('top 5 of 400,000,001', 'infinite-sub', 33900, 3000, c.x, c.bottom + 36 < innerHeight - 30 ? c.bottom + 36 : Math.max(30, c.top - 36));   // below the card, or above it if it is tall
    // Act 6: stillness.
    later(34200, () => spray(back(), 90, () => ({ x: rand(0, innerWidth), y: rand(0, innerHeight), dx: rand(-15, 15), dy: rand(-15, 15),
                                                   s: rand(2, 5), c: '#e6dcff', life: rand(2400, 3200), g: 10 })));
    const W = innerWidth, H = innerHeight;
    // As we fly out of the Milky Way, a nebula glows off to one side: slow clouds of rose and teal
    // light turning on themselves, new stars twinkling in them.
    later(11200, () => {
      const nx = W * 0.82, ny = H * 0.45, core = { x: nx, y: ny };   // the card has drifted off to the left
      world.attractor(core, { strength: 4, swirl: 30, soft: 200, life: 5200 });
      world.emit(60, () => { const a = rand(0, 2 * Math.PI), d = rand(0, Math.min(W, H) * 0.22);
        return { x: nx + Math.cos(a) * d, y: ny + Math.sin(a) * d * 1.4, s: rand(40, 90), c: pick(['#c8509a', '#4ab0b0', '#7a5ad0', '#e07a9a']), a: rand(0.18, 0.35), kind: 'mist', life: 5200, drag: 0.6, fadeIn: 0.25, fadeOut: 0.3 }; });
      world.emit(40, () => ({ x: nx + rand(-W * 0.12, W * 0.12), y: ny + rand(-H * 0.25, H * 0.25), s: rand(1, 2), c: '#fff', life: 5000, delay: rand(0, 2000), twinkle: 0.7, drag: 1 }));
    });
    // Further out, a black hole: a disc of matter whirls round it, faster the closer it is, and
    // the stars around it are pulled in and vanish into the dark.
    later(17000, () => {
      const hole = Physics.world(back(), { z: 7, trail: 0.9 }), R = Math.min(W * 0.16, 190), side = c.x < W / 2 ? -1 : 1, hx = side > 0 ? W - R * 1.6 : R * 1.6, hy = H * 0.26, core = { x: hx, y: hy }, S = 220, soft = 20;
      hole.attractor(core, { strength: S, soft, eat: R * 0.14, life: 2800 });
      hole.emit(300, () => {   // the disc: each piece set going at the speed that keeps it in orbit
        const d = rand(R * 0.2, R), a = rand(0, 2 * Math.PI), v = Math.sqrt(S * 200 / (d + soft) * d) * rand(0.92, 1.02);
        return { x: hx + Math.cos(a) * d, y: hy + Math.sin(a) * d, vx: -Math.sin(a) * v, vy: Math.cos(a) * v, s: rand(1, 2.4), drag: 0.25,
                 c: d < R * 0.45 ? pick(['#fff6e0', '#ffe0a0']) : pick(['#ffb060', '#ff8a50', '#c86aff']), life: 2800, fadeIn: 0.15, fadeOut: 0.2 };
      });
      hole.emit(60, () => { const a = rand(0, 2 * Math.PI), d = rand(R * 1.6, R * 3);   // stars wandering too close
        return { x: hx + Math.cos(a) * d, y: hy + Math.sin(a) * d, vx: -Math.sin(a) * 60, vy: Math.cos(a) * 60, s: rand(1, 1.8), c: '#ffffff', life: 2800, delay: rand(0, 800), drag: 0.1 }; });
      let t = 0;
      hole.marks.push({   // the hole itself: perfectly black, rimmed with bent light
        step: dt => { t += dt; },
        draw: ctx => {
          const a = Math.min(1, t / 0.6, Math.max(0, (Physics.sec(2800) - t) / 0.6)), r = R * 0.14;
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = 'rgba(0,0,0,' + a + ')'; ctx.beginPath(); ctx.arc(hx, hy, r, 0, 2 * Math.PI); ctx.fill();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(255,230,190,' + (a * 0.8) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx, hy, r * 1.15, 0, 2 * Math.PI); ctx.stroke();
        },
        get done() { return t >= Physics.sec(2800); },
      });
    });
    // As the ribbon of infinity forms, two supernovae blaze up in the far corners: a blinding
    // flash, a shockwave, and shells of glowing gas flung outwards, slowing as they spread.
    [[29000, 0.12, 0.2], [30200, 0.86, 0.75]].forEach(([when, u, v]) => later(when, () => {
      const x = W * u, y = H * v, size = Math.min(W, H) * 0.32;
      glow(back(), x, y, { c: 'rgba(255, 240, 220, .8)', s: size * 1.4, life: 1400, peak: 0.7 });
      world.shock(x, y, { speed: 500, power: 160, reach: size * 1.2, c: '#fff0e0', a: 0.6, w: 4 });
      world.emit(200, () => { const a = rand(0, 2 * Math.PI), sp = rand(160, 420);
        return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 1.3, s: rand(1.2, 2.8), c: pick(['#ffffff', '#cfe0ff', '#ffb0d0', '#ffd090']), life: rand(1600, 2600) }; });
      world.emit(26, () => { const a = rand(0, 2 * Math.PI), sp = rand(60, 160);
        return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.9, s: rand(30, 60), c: pick(['#ff7ab0', '#7ab0ff', '#ffb070']), a: 0.25, kind: 'mist', life: 2600 }; });
    }));
    // Closing act: a spiral galaxy of stars blooms behind the card and turns, filling the sky:
    // its bright middle spins faster than its trailing arms, as real galaxies do.
    later(36200, () => {
      const c2 = cardCenter(), R = Math.max(W, H) * 0.62, life = T - 36200 - 300, arms = 3;
      glow(back(), c2.x, c2.y, { c: 'rgba(255,232,160,.85)', s: R * 0.8, life, peak: 0.7 });
      const sky = Physics.world(back(), { z: 7, trail: 0.8 }), stars = [], orbit = [];
      for (let i = 0; i < 1800; i++) {
        const r = R * Math.pow(Math.random(), 0.75), arm = i % arms, a = arm / arms * 2 * Math.PI + Math.log(1 + r / (R * 0.08)) * 1.9 + rand(-0.3, 0.3) * (1 - r / R * 0.5);
        const p = sky.add({ x: c2.x, y: c2.y, s: r < R * 0.12 ? rand(1.8, 3) : rand(1.1, 2.3), life, delay: rand(0, 1200), free: true, twinkle: 0.3, fadeIn: 0.15, fadeOut: 0.15,
          c: r < R * 0.15 ? pick(['#fff6d8', '#ffe8a8', '#ffffff']) : pick(['#cfe0ff', '#a8c8ff', '#ffd6f2', '#ffffff', '#b8a8ff']) });
        if (p) { stars.push(p); orbit.push({ r, a }); }
      }
      for (let i = 0; i < 110; i++) {   // soft clouds of gas along the arms
        const r = R * rand(0.15, 0.95), arm = i % arms, a = arm / arms * 2 * Math.PI + Math.log(1 + r / (R * 0.08)) * 1.9 + rand(-0.15, 0.15);
        const p = world.add({ x: c2.x, y: c2.y, s: rand(40, 80) * (0.6 + r / R), a: rand(0.14, 0.24), kind: 'mist', life, delay: rand(0, 1500), free: true, twinkle: 0, fadeIn: 0.2, fadeOut: 0.15,
          c: pick(['#6a5ad8', '#4a7ae0', '#c86ab8', '#8a6ae0']) });
        if (p) { stars.push(p); orbit.push({ r, a }); }
      }
      run(0, life, t => {
        const sec = t * life * FX_SLOW / 1000;
        stars.forEach((p, i) => { const o = orbit[i], a = o.a + sec * 0.32 * Math.sqrt(R * 0.15 / (o.r + R * 0.05));
          p.x = c2.x + Math.cos(a) * o.r; p.y = c2.y + Math.sin(a) * o.r * 0.55; });
      });
      sprayIn(back(), 80, 2000, () => ({ x: rand(0, W), y: rand(0, H), s: rand(14, 22), c: pick(['#fff3c8', '#c8e0ff', '#ffd6f2']), life: rand(1000, 1600),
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
      const vw = Math.min(W * 0.13, 160) * (1 - i * 0.15), v = fx(back(), 'dvulture', { '--w': px(vw), '--life': ms(T - 2200 - i * 500) });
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
    // One whisper at a time, each gone before the next (and before the last line at 6900).
    ["you shouldn't have rolled that...", 'the numbers are watching...', 'it follows you now...'].forEach((text, i) =>
      caption(text, 'whisper', 3600 + i * 1100, 1000));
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
    caption('the curse is upon you.', 'whisper grey', 6900, 1400);   // as the candles blow out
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
      const rows = ['#save-image', '#record-badge', '#found-new', '#matches', '#more', '#near', '.featured', '#card-note', '#tally', '#card-rare', '#next-tier', '#card-odds', '#card-points', '#card-tier'];
      rows.forEach((sel, i) => swallow(resultCard().querySelector(sel), c.x, c.y, i * 115 * K, 1200 * K));   // hidden or empty rows are skipped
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

// ---------- Serpents and the phoenix (light and fire, for the physics effects) ----------
// A painted figure from art.js in an effect layer: drawn svg inside a div of class cls, w pixels
// wide and centred on (x, y); z above the paper grain by default. Move it with place().
function figure(layer, cls, svg, w, x, y, z = 7) {
  const el = fx(layer, 'sfig ' + cls);
  el.innerHTML = svg;
  Object.assign(el.style, { width: px(w), left: px(x), top: px(y), zIndex: z });
  el.place = (x2, y2, o = {}) => {
    el.style.left = px(x2); el.style.top = px(y2);
    // It grows by its real size rather than a scale(): a scaled figure is painted once at one size
    // and stretched, which looks pixelated; at its real size it is painted sharp at every size.
    if (o.scale !== undefined) el.style.width = px(w * Math.max(0.001, o.scale));
    el.style.transform = 'translate(-50%, -50%)' + (o.rot ? ' rotate(' + o.rot.toFixed(3) + 'rad)' : '') + (o.flip ? ' scaleX(-1)' : '');
    if (o.op !== undefined) el.style.opacity = o.op.toFixed(2);
  };
  el.place(x, y);
  return el;
}

const FIRE = ['#fff2b0', '#ffd27a', '#ffb03b', '#ff7a1a', '#e8401a'];
/** Cut a particle's life short: it fades out over the next ms (script time) instead of blinking out. */
function fadeSoon(p, ms) {
  const rest = Physics.sec(ms);
  if (p.age + rest >= p.life) return;
  p.life = Math.max(0, p.age) + rest;
  p.fadeOut = rest / p.life;
}
/** A flame: a stream of fire rising from (x, y), spread px wide, rate particles a second, for life ms (tall stretches it). */
function flameStream(world, x, y, spread, rate, life, tall = 1, cols = FIRE) {
  // Each puff starts wide and hot at the base and drifts up, drawn in towards the middle, so the
  // flame tapers to a point.
  return world.stream(rate, life, () => { const dx = rand(-spread, spread);
    return { x: x + dx, y, vx: -dx * 1.6 + rand(-10, 10), vy: -rand(70, 150) * tall, g: -30, drag: 2.2, s: rand(4, 8) * Math.min(1.4, tall),
             c: pick(cols), life: rand(380, 700), fadeIn: 0.05, fadeOut: 0.7 }; });
}

/**
 * A serpent of light: n particles in a chain, each one spacing px behind the one ahead along
 * the path the head has taken, so the body follows every turn. path(t) gives the head's [x, y]
 * for t from 0 to 1 over dur ms. o: n, spacing, size (the head's; the tail tapers), colours
 * (head to tail), sparks (colours shed along the body). At the end the body drifts apart.
 */
function serpent(world, path, dur, o = {}) {
  const n = o.n ?? 80, spacing = o.spacing ?? 6, size = o.size ?? 7, cols = o.colours ?? ['#fff', '#cfe0ff'];
  const body = Array.from({ length: n }, (_, i) => world.add({ x: -999, y: -999, s: size * (1 - (i / n) * 0.75), c: cols[Math.min(cols.length - 1, Math.floor(i / n * cols.length))],
    a: 1, life: dur + 900, free: true, fadeIn: 0.02, fadeOut: 0.12, twinkle: 0 })).filter(Boolean);
  const trail = [];   // the head's past positions, newest first
  run(0, dur, t => {
    const [hx, hy] = path(t);
    if (!trail.length || Math.hypot(hx - trail[0][0], hy - trail[0][1]) > 1) trail.unshift([hx, hy]);
    if (trail.length > n * spacing * 2) trail.length = n * spacing * 2;
    // Walk back along the trail, placing a segment every spacing px.
    let k = 0, walked = 0;
    body.forEach((p, i) => {
      const want = i * spacing;
      while (k < trail.length - 1) {
        const d = Math.hypot(trail[k + 1][0] - trail[k][0], trail[k + 1][1] - trail[k][1]);
        if (walked + d >= want) break;
        walked += d; k++;
      }
      const q = trail[Math.min(k, trail.length - 1)];
      p.x = q[0]; p.y = q[1];
    });
    if (o.sparks && Math.random() < 0.8) {
      const p = pick(body);
      world.add({ x: p.x, y: p.y, vx: rand(-40, 40), vy: rand(-60, 20), drag: 1.2, s: rand(1, 2.4), c: pick(o.sparks), life: rand(500, 900) });
    }
    if (t === 1) body.forEach(p => { p.free = false; p.vx = rand(-60, 60); p.vy = rand(-60, 20); p.drag = 1; });
  });
  return body;
}

/**
 * Immortal's phoenix, a painted bird (ART.storyPhoenixDrawn) wreathed in real fire. It rises huge
 * out of the card, two slow beats, shrinks, circles the card trailing flame and lands on top,
 * burning. 10.7 s later it folds itself into a glowing egg, which cracks and bursts into a ring of
 * fire, and a little firebird flutters out over the card to the end.
 */
function phoenixOfFire(world, c, T) {
  const W = innerWidth, H = innerHeight, start = 16200;   // Immortal's act 4
  const FIRE = ['#fff2b0', '#ffd27a', '#ffb03b', '#ff7a1a', '#e8401a'];
  const w = Math.min(460, Math.max(300, c.width * 0.9)), big = Math.min(W * 0.85, 1100);
  const rx = Math.min(W * 0.42, c.width * 0.85), ry = Math.min(H * 0.4, c.height * 0.75);
  const top = [c.x, c.y - ry], perch = [c.x, c.top - w * 0.13];   // its talons (0.16 w below its middle) on the card
  const pose = { x: c.x, y: c.y + H * 0.35, w: big, rot: 0, flip: false, op: 0 };   // the drawing faces right
  const bird = figure(back(), 'sphoenix', ART.storyPhoenixDrawn(), w, pose.x, pose.y);
  run(0, T - start, t => { bird.place(pose.x, pose.y, { scale: pose.w / w, rot: pose.rot, flip: pose.flip, op: pose.op }); if (t === 1) bird.remove(); });
  // Fire licks off it all the time, from anywhere on its body and wings.
  const shed = (n, spread = 1) => { for (let k = 0; k < n; k++) { const ox = rand(-0.34, 0.3) * pose.w, oy = rand(-0.3, 0.2) * pose.w;
    world.add({ x: pose.x + (pose.flip ? -ox : ox), y: pose.y + oy, vx: rand(-30, 30) * spread, vy: -rand(30, 110), g: -30, drag: 1.2, s: rand(1.5, 3.5) * Math.min(2, pose.w / w), c: pick(FIRE), life: rand(400, 800), fadeOut: 0.6 }); } };
  glow(back(), c.x, c.y - H * 0.1, { c: '#ff7a1a', s: Math.max(W, H) * 1.1, life: 3200, peak: 0.45 });
  later(700, () => { quake(10, 1200); ring(back(), c.x, c.y - H * 0.05, { c: '#ffb03b', to: 30, life: 1400, w: 6 }); });   // the scream
  // The giant: rising out of the card, then shrinking to fly.
  run(0, 3000, t => {
    pose.op = Math.min(1, t * 6);
    if (t < 0.75) { const u = t / 0.75, e = 1 - (1 - u) ** 3; pose.y = c.y + H * 0.35 - e * H * 0.5; pose.w = big * (0.45 + 0.55 * e); }
    else { const u = (t - 0.75) / 0.25, e = u * u; pose.y = c.y - H * 0.15 + (top[1] - c.y + H * 0.15) * e; pose.w = big + (w - big) * e; }
    shed(8);
  });
  // The flight, from the top of its circle round the card, then down onto it.
  let last = top.slice();
  run(3000, 3500, t => {
    let x, y;
    if (t < 0.85) { const a = -Math.PI / 2 + (t / 0.85) * 2 * Math.PI; x = c.x + Math.cos(a) * rx; y = c.y + Math.sin(a) * ry; }
    else { const u = (t - 0.85) / 0.15, e = u * u * (3 - 2 * u); x = top[0] + (perch[0] - top[0]) * e; y = top[1] + (perch[1] - top[1]) * e; }
    const dx = x - last[0], dy = y - last[1];
    if (Math.abs(dx) > 0.5) pose.flip = dx < 0;
    pose.rot = Math.max(-0.5, Math.min(0.5, Math.atan2(dy, Math.abs(dx) + 0.01))) * 0.6 * (pose.flip ? -1 : 1);
    pose.x = x; pose.y = y; last = [x, y];
    for (let k = 0; k < 5; k++) {   // a trail of fire behind it
      const ox = rand(-0.3, 0.1) * pose.w;
      world.add({ x: x + (pose.flip ? -ox : ox), y: y + rand(-0.15, 0.2) * pose.w, vx: -dx * 20 + rand(-30, 30), vy: -dy * 20 + rand(-20, 40), drag: 2, s: rand(2, 4), c: pick(FIRE), life: rand(500, 900), fadeOut: 0.7 });
    }
  });
  later(6600, () => {   // landing: a burst of flame, then it sits there burning, wings slowing
    Object.assign(pose, { x: perch[0], y: perch[1], rot: 0, flip: false });
    bird.classList.add('perched');
    ring(front(), perch[0], perch[1] + w * 0.14, { c: '#ffb03b', to: 16, life: 900, w: 4 });
    world.emit(50, () => { const a = rand(Math.PI, 2 * Math.PI), v = rand(100, 300);
      return { x: perch[0], y: perch[1] + w * 0.15, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 200, drag: 1, s: rand(2, 4), c: pick(['#ffe08a', '#ffb03b']), life: rand(600, 1100) }; });
  });
  run(6600, 4000, () => shed(3, 0.3));
  // Act 6: it folds itself into a glowing egg above the card...
  later(10700, () => {
    const c2 = cardCenter(), ew = Math.min(130, c2.height * 0.6), ex = c2.x, ey = c2.top - 14 - ew * 0.7;
    run(0, 600, t => { pose.op = 1 - t; pose.w = w * (1 - t * 0.6); pose.y = perch[1] + (ey - perch[1]) * t; shed(4); });
    const egg = figure(back(), 'sfegg', ART.storyFireEgg(), ew * 0.8, ex, ey);
    let eggRot = 0;
    run(0, 2600, t => { const ms2 = t * 2600; egg.place(ex, ey, { scale: Math.min(1, ms2 / 700), rot: eggRot, op: Math.min(1, ms2 / 300) }); });
    // ...which trembles as it cracks...
    later(1600, () => { egg.classList.add('cracking'); run(0, 1000, t => { eggRot = Math.sin(t * 60) * 0.06 * t; }); });
    // ...and bursts into a ring of fire, and a little firebird flies out of it.
    later(2600, () => {
      egg.remove();
      glow(back(), c2.x, c2.top, { c: 'rgba(255,176,59,.95)', s: Math.max(W, H) * 0.9, life: T - 29500 - 300, peak: 0.85 });
      for (const [col, d] of [['#ffd27a', 0], ['#ff7a1a', 150], ['#e0401a', 300]]) ring(back(), c2.x, c2.top, { c: col, to: 30, life: 1500, delay: d, w: 7 });
      world.shock(c2.x, c2.top - ew * 0.5, { speed: 800, power: 500, reach: 500, c: '#ffd27a', a: 0.6 });
      world.emit(160, () => { const a = rand(0, 2 * Math.PI), v = rand(200, 600); return { x: ex, y: ey, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.4, s: rand(1.6, 3.4), c: pick(FIRE), life: rand(700, 1300) }; });
      for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * Math.PI;
        world.stream(22, T - 29500 - 400, () => ({ x: c2.x + Math.cos(a) * c2.width * 0.62 + rand(-10, 10), y: c2.y + Math.sin(a) * c2.height * 0.7, vx: rand(-15, 15), vy: -rand(100, 220), g: -30, drag: 1.3,
          s: rand(2.5, 4.5), c: pick(FIRE), life: rand(400, 800), fadeOut: 0.6 })); }
      quake(8, 700);
      caption('Reborn.', 'story', 300, 1500);
      bird.classList.remove('perched');
      const cw = Math.min(150, c2.width * 0.34), life2 = T - 29700 - 900;
      run(200, life2, t => {   // it flutters about over the card, hopping
        const hop = Math.abs(Math.sin(t * 9 * Math.PI)) * cw * 0.25;
        pose.w = cw; pose.rot = 0; pose.op = Math.min(1, t * life2 / 300, (1 - t) * life2 / 500);
        pose.x = c2.x + Math.sin(t * 3 * Math.PI) * c2.width * 0.25 * Math.min(1, t * 3);
        pose.flip = Math.cos(t * 3 * Math.PI) < 0;
        pose.y = c2.top - cw * 0.55 - hop;
        if (Math.random() < 0.6) shed(1, 0.3);
      });
    });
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
      + '<label>Speed <select id="preview-speed"><option value="1">Normal</option><option value="2">2× faster</option>'
      + '<option value="4">4× faster</option></select></label>'
      + '<button type="button" id="play-all">Play all</button> <span id="play-all-now" class="muted"></span>'
      + '<div id="preview-tiers"></div>';
  $('view-roll').appendChild(panel);
  // The speed is read when the page loads, so changing it reloads the page with ?speed= set.
  $('preview-speed').value = String(FX_SPEED);
  $('preview-speed').addEventListener('change', e => {
    const query = new URLSearchParams(location.search);
    if (e.target.value === '1') query.delete('speed'); else query.set('speed', e.target.value);
    location.search = query.toString().replace('effects=', 'effects');
  });
  // Play all: every tier in turn, worst first, then Common up to Zenith. Press again to stop
  // (Escape just skips the one playing).
  let playingAll = false;
  $('play-all').addEventListener('click', async () => {
    if (playingAll) { playingAll = false; return; }
    playingAll = true;
    $('play-all').textContent = 'Stop';
    const wait = ms => new Promise(r => setTimeout(r, ms));
    for (const tier of [...[...BAD_TIERS].reverse(), ...TIERS]) {
      if (!playingAll) break;
      if (!FX_MS[tier]) continue;   // Common has no effect
      $('play-all-now').textContent = 'Now: ' + tier;
      await preview(tier);
      const asked = performance.now();
      while (playingAll && !fxPlaying && performance.now() - asked < 20000) await wait(50);   // the number spinning in
      while (playingAll && fxPlaying) await wait(100);   // the effect
      if (playingAll) await wait(800);   // a breath between tiers
    }
    if (!playingAll && fxPlaying) clearFx();
    playingAll = false;
    $('play-all').textContent = 'Play all';
    $('play-all-now').textContent = '';
  });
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
  Infinite: 'Out past the Earth, the Solar System and the Milky Way; a nebula, a black hole and supernovae; the book of every tier, an ∞ of every tier, a spiral galaxy, then home',
  Zenith: 'The climb through forest, storm, ice and cloud past every tier, to a sunrise summit: a painted golden eagle, a firework for every tier, a murmuration under a rainbow',
  Transcendent: 'A starlight whale, a world tree of light hung with every tier, a dragon of light, a lotus, a turning mandala, a jewelled ring of light and a spirit stag',
  Mythic: "Storm and lightning, heaven breaks, hippocamps leap, a star lion, every tier spirals in, rainbow wings, Pegasus, a golden halo and the Fates' thread",
  Immortal: 'Columns of fire, a brass hourglass of real sand, a beating heart of fire, a phoenix that circles and perches, a fire serpent, an egg and a firebird reborn',
  Primordial: 'The big bang, the young Earth and Moon, the first sea with jellyfish, ammonites and a plesiosaur, meteors, then a dawn of ferns, a dinosaur and pterosaurs',
  Titanic: "A giant's footsteps, a tablet of the titans' names, lava, columns and hurled boulders, a mountain range crumbles, great chains burst, lightning",
  Legendary: "A campfire, a castle beacon, a knight's shield, the dragon's fire, a sword, a crown, fireworks, riders, a ring of shields and the sword in the stone",
  Exalted: 'A shaft of light and doves, a cloud stair, heralds, a golden harp, feathers, a rose window, "ALL RISE", angel wings, a road of gold and a laurel crown',
  Relic: 'A desert with a dust devil and a rising sphinx; the tomb hall with bats, torches and cartouches; "UNEARTHED", a golden scarab, fountains of gold and the golden mask',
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
  const hundredths = Math.floor((r / 2 ** 32) * 400_000_001) - 200_000_000;   // -2,000,000.00 to 2,000,000.00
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
