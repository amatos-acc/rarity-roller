// Tier effects: one effect for every tier from Notable up and from Dull down, each themed on
// the tier's name (Scarce gets a scare, Primordial gets the dawn of time). The commonest of
// these tiers get something small; the rarest take over the whole page.
//
// They play on top of the older shared effects (sparks from Epic, a banner from Fabled,
// a shake from Relic, a dimmed page from Legendary, and the gloom of the bad tiers).
// The page's main script calls tierEffect(roll) when a roll lands and clearFx() to stop it all.
// This file runs after the main script, so it can use $, colors, burst, banner and so on.

let fxTimers = [];

/** Runs fn after ms, unless clearFx() runs first. */
function later(ms, fn) {
  fxTimers.push(setTimeout(fn, ms));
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

/** Restarts a CSS animation class on an element, even if it played a moment ago. */
function replay(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;   // makes the browser notice the class was gone
  el.classList.add(className);
}

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = list => list[Math.floor(Math.random() * list.length)];
const px = n => n + 'px';
const ms = n => n + 'ms';
// The card effects play on: the solo result card, or in PvP the round winner's card (pvp.js
// sets fxTarget). A card marks its number with the class fx-number and its badge with fx-badge.
let fxTarget = null;
const resultCard = () => fxTarget || $('result');
const fxPart = name => resultCard().querySelector('.fx-' + name);
const back = () => $('fx-back');
const front = () => $('fx-front');

/** The middle of the card, in page-window coordinates, for effects that fill the page. */
function cardCenter() {
  const r = resultCard().getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, width: r.width, height: r.height };
}

/** Puts an element's anchor point (usually its middle) at x, y: numbers are pixels, strings
    are used as they are (like '40%'), and null leaves that side to the stylesheet. */
function at(el, x, y) {
  if (x !== null) el.style.left = typeof x === 'number' ? px(x) : x;
  if (y !== null) el.style.top = typeof y === 'number' ? px(y) : y;
  return el;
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

/** A circle of runes (Arcane's magic circle, Cursed's hex) behind the card. */
function runeCircle(color, size, glyphs, peak = 0.9, life = 3.6) {
  const c = cardCenter();
  const el = at(fx(back(), 'magic', { '--c': color, '--size': px(size), '--peak': peak, '--life': life + 's' }), c.x, c.y);
  const ring = [...glyphs].map((g, i, all) =>
    '<text transform="rotate(' + (i * 360 / all.length) + ') translate(0 -86.5)">' + g + '</text>').join('');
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
  return el;
}

// ---------- Good tiers ----------

const REMARKS = ['Whoa!', 'Nice!', 'Look at that!', 'Remarkable!', 'Wow!', 'Oh!', 'Did you see that?', 'Not bad!', 'Huh!'];
const SUBTITLES = ['It was a roll for the ages.', 'Somewhere, a crowd gasps.', 'And so it began...',
                   'No one saw it coming.', 'The odds never stood a chance.'];
const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
// When Mythic's lightning strikes, in milliseconds after landing (sound.js times its thunder to these).
const MYTHIC_STRIKES = [0, 350, 700, 1100, 1450, 1800, 2300];
const MYTHIC_HEAVEN = 2700;   // when the storm breaks into heavenly light (and the choir starts)

/** A see-through colour over the whole page. style 'pulse' fades out from peak; 'flick' flickers. */
function tint(layer, color, style = 'pulse', peak = 0.5, life = 1000) {
  return fx(layer, 'tint ' + style, { '--c': color, '--peak': peak, '--life': ms(life) });
}

/** Shakes the card and the effects behind it: amp is how far (px), times how many shakes. */
function quake(amp, times) {
  for (const el of [resultCard(), back()]) {
    el.style.setProperty('--amp', px(amp));
    el.style.setProperty('--times', times);
    replay(el, 'rumble');
  }
}

/** Snowflakes, raindrops or dust falling over the whole window, behind the card. */
function pageFall(className, count, text, extra = () => ({})) {
  for (let i = 0; i < count; i++) {
    at(fx(back(), className, { '--fall': px(innerHeight + 40), ...extra() }, text), rand(0, innerWidth), null);
  }
}

const TIER_FX = {
  // Notable: worth a note. A highlighter swipes under the number.
  Notable() {
    const b = numberBox();
    const mark = fx(resultCard(), 'highlight');
    Object.assign(mark.style, { left: px(b.x - 6), top: px(b.y + b.h * 0.5), width: px(b.w + 12), height: px(b.h * 0.42) });
  },

  // Unusual: huh, that's unusual. The card tilts its head and a "!?" pops up by the badge.
  Unusual() {
    replay(resultCard(), 'tilt');
    const badge = fxPart('badge');
    at(fx(resultCard(), 'huh', {}, '!?'), badge.offsetLeft + badge.offsetWidth + 8, badge.offsetTop - 6);
  },

  // Curious: curiouser and curiouser. A magnifying glass drifts over the digits for a closer look.
  Curious() {
    const b = numberBox();
    const lens = fx(resultCard(), 'lens', { '--from': px(b.x - 30), '--to': px(b.x + b.w - 50) });
    lens.style.top = px(b.y + b.h / 2 - 40);
    replay(fxPart('number'), 'peer');
  },

  // The lights flicker out, the card jumps, and two pairs of eyes blink at you from the dark.
  Scarce() {
    replay(resultCard(), 'flicker');
    tint(back(), '#000', 'pulse', 0.45, 900);
    later(420, () => replay(resultCard(), 'startle'));
    for (const side of ['right', 'left']) {
      const eyes = fx(resultCard(), 'eyes ' + side, { '--delay': side === 'right' ? '.3s' : '.9s' });
      eyes.append(document.createElement('i'), document.createElement('i'));
    }
  },

  // The card flares with its colour, two shines sweep across it, and stars twinkle all over it.
  Rare() {
    replay(resultCard(), 'gleam');
    fx(resultCard(), 'fx-clip glint');
    const badge = fxPart('badge');
    const spots = [[badge.offsetLeft + badge.offsetWidth, badge.offsetTop]];
    for (let i = 0; i < 4; i++) spots.push([rand(8, 92) + '%', rand(15, 85) + '%']);
    spots.forEach(([x, y], i) => at(fx(resultCard(), 'twinkle', { '--delay': ms(120 + i * 230) }, '✦'), x, y));
  },

  // Prized: a prize-winning number. A ribbon rosette is pinned to its corner, and it gleams.
  Prized() {
    replay(resultCard(), 'gleam');
    fx(resultCard(), 'rosette').innerHTML = '<svg viewBox="0 0 60 92">'
        + '<path d="M18 40 L8 90 L20 80 L28 92 L32 46 Z" fill="#c23b5a"/><path d="M42 40 L52 90 L40 80 L32 92 L28 46 Z" fill="#a52f4b"/>'
        + Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * 2 * Math.PI;
            return '<circle cx="' + (30 + Math.cos(a) * 19).toFixed(1) + '" cy="' + (30 + Math.sin(a) * 19).toFixed(1) + '" r="9" fill="#5c7cff"/>';
          }).join('')
        + '<circle cx="30" cy="30" r="19" fill="#7d9bff" stroke="#e8eaed" stroke-width="2"/>'
        + '<text x="30" y="37" font-size="20" text-anchor="middle" fill="#fff">★</text></svg>';
  },

  // The card nods, and four bystanders chime in with remarks.
  Remarkable() {
    replay(resultCard(), 'nod');
    const spots = [['4%', '-6%'], ['62%', '-8%'], ['66%', '42%'], ['6%', '52%'], ['36%', '78%'], ['70%', '76%']];
    const words = [...REMARKS].sort(() => Math.random() - 0.5);
    [...spots].sort(() => Math.random() - 0.5).slice(0, 4).forEach(([left, top], i) => {
      at(fx(resultCard(), 'remark', { '--delay': ms(i * 220) }, words[i]), left, top);
    });
  },

  // Splendid: a splendid sight. A fan of light opens up behind the card, and it sparkles.
  Splendid() {
    const c = cardCenter();
    at(fx(back(), 'fan'), c.x, c.y);
    replay(resultCard(), 'gleam');
    for (let i = 0; i < 7; i++) {
      at(fx(resultCard(), 'twinkle', { '--delay': ms(200 + i * 190) }, '✦'), rand(4, 96) + '%', pick([rand(-8, 10), rand(90, 108)]) + '%');
    }
  },

  // A red error box with a stack trace, the border flashes red, and the card and number glitch.
  Exceptional(roll) {
    const box = fx(resultCard(), 'exception', {}, '⚠ Uncaught ExceptionalRollException');
    for (const line of ['    at Luck.beat(odds = ' + oneIn(roll.oneIn) + ')', '    at RarityRoller.roll(index.html)']) {
      const small = document.createElement('small');
      small.textContent = line;
      box.appendChild(small);
    }
    later(380, () => { replay(fxPart('number'), 'glitch'); replay(resultCard(), 'glitchcard'); });
  },

  // Majestic: royal splendour. The page glows royal purple, a velvet banner with a gold
  // fleur-de-lis unrolls above the card, and gold glitter falls.
  Majestic() {
    fx(back(), 'sky', { '--life': '3.6s', '--peak': '.45' }).style.background = 'radial-gradient(ellipse at 50% 40%, #3a1060, #12041f 70%)';
    replay(resultCard(), 'gleam');
    fx(resultCard(), 'drape', {}, '⚜');
    for (let i = 0; i < 40; i++) {
      at(fx(resultCard(), 'grit', { '--s': px(rand(2, 5)), '--dx': px(rand(-30, 30)), '--dy': px(rand(120, 260)), '--spin': rand(-200, 200) + 'deg',
                                    '--life': ms(rand(1400, 2400)), '--delay': ms(rand(300, 1600)) }), rand(20, 80) + '%', '-10%')
        .classList.add('gold');
    }
  },

  // An epic film: a camera flash, black widescreen bars, a lens flare streaks across, a huge
  // movie-title "EPIC" settles over the card, light drifts in the air, and the camera pushes in.
  Epic() {
    const c = cardCenter();
    tint(front(), '#fff', 'pulse', 0.4, 500);
    fx(front(), 'letterbox top');
    fx(front(), 'letterbox bottom', {}, pick(SUBTITLES));
    fx(front(), 'shade');
    at(fx(front(), 'flare'), 0, c.y);
    for (let i = 0; i < 4; i++) {
      at(fx(front(), 'flare-dot', { '--s': px(rand(30, 90)), '--dx': px(rand(-260, 260)), '--delay': ms(150 + i * 80) }),
         c.x + rand(-120, 120), c.y);
    }
    at(fx(front(), 'title-card', { '--tier': colors.Epic }, 'EPIC'), c.x, c.y);
    for (let i = 0; i < 50; i++) {
      at(fx(back(), 'dust violet', { '--dx': px(rand(-60, 60)), '--dy': px(-rand(80, 260)),
                                     '--life': ms(rand(1800, 3000)), '--delay': ms(rand(0, 1600)) }),
         rand(0, innerWidth), rand(innerHeight * 0.15, innerHeight * 0.95));
    }
    replay(resultCard(), 'pushin');
  },

  // A comic-book hero landing: it drops from the sky, the page shakes, KA-POW!
  Heroic() {
    replay(resultCard(), 'land');
    const c = cardCenter();
    at(fx(back(), 'speedlines'), c.x, c.y);
    later(300, () => quake(4, 6));
    for (const [side, spot, dx] of [['left', '4%', -34], ['left', '24%', -14], ['right', '4%', 34], ['right', '24%', 14]]) {
      fx(resultCard(), 'puff', { '--dx': px(dx) }).style[side] = spot;
    }
    at(fx(front(), 'kapow', {}, pick(['KA-POW!', 'WHAM!', 'BOOM!', 'ZAP!'])), c.x + c.width * 0.42, c.top + 10);
    fx(resultCard(), 'comic', {}, pick(['MEANWHILE, A HERO ROLLS...', 'THIS LOOKS LIKE A JOB FOR LUCK!', 'TO BE CONTINUED...?']));
  },

  // Storied: the stuff of stories. Pages from an old book flutter past behind the card,
  // and a line from the story appears.
  Storied() {
    for (let i = 0; i < 22; i++) {
      at(fx(back(), 'leaf', { '--dx': px(innerWidth + 200), '--dy': px(rand(-200, 200)), '--spin': rand(200, 720) + 'deg',
                              '--life': ms(rand(2200, 3400)), '--delay': ms(rand(0, 1600)) }), -80, rand(innerHeight * 0.1, innerHeight * 0.85));
    }
    replay(resultCard(), 'gleam');
    fx(resultCard(), 'tale', {}, pick(['And so the story goes...', 'They still tell of this roll.', 'Chapter one: the roll.']));
  },

  // A storybook comes to life: a warm golden glow, fairy dust everywhere, and the tale begins.
  Fabled() {
    fx(back(), 'sky', { '--life': '4.5s', '--peak': '.55' }).style.background =
        'radial-gradient(ellipse at 50% 40%, #3a1f3a, #120814 70%)';
    replay(resultCard(), 'gleam');
    for (let i = 0; i < 26; i++) {   // golden storybook stars twinkling across the page
      at(fx(back(), 'twinkle', { '--tier': '#ffd23f', '--delay': ms(rand(100, 2200)) }, '✦'),
         rand(0, innerWidth), rand(0, innerHeight));
    }
    for (let i = 0; i < 80; i++) {
      at(fx(resultCard(), 'dust', { '--dx': px(rand(-50, 50)), '--dy': px(rand(-220, -60)),
                                    '--life': ms(rand(1600, 3000)), '--delay': ms(rand(0, 1400)) }),
         rand(0, 100) + '%', rand(20, 110) + '%');
    }
    for (let i = 0; i < 60; i++) {   // more dust drifting up the whole page
      at(fx(back(), 'dust', { '--dx': px(rand(-60, 60)), '--dy': px(-rand(120, 360)),
                              '--life': ms(rand(2000, 3400)), '--delay': ms(rand(0, 1800)) }),
         rand(0, innerWidth), rand(innerHeight * 0.2, innerHeight));
    }
    fx(resultCard(), 'tale', {}, pick(['Once upon a roll...', 'And they rolled happily ever after.', 'A tale as old as time...']));
  },

  // Enchanted: under a spell. The page goes dusky, glowing vines grow around the card,
  // flowers bloom on them, and pink fairy lights drift up.
  Enchanted() {
    fx(back(), 'sky', { '--life': '4.6s', '--peak': '.55' }).style.background = 'radial-gradient(ellipse at 50% 45%, #2b0f2a, #0a0410 70%)';
    replay(resultCard(), 'gleam');
    const w = resultCard().offsetWidth, h = resultCard().offsetHeight;
    const vines = svg('svg', { class: 'fx vines', viewBox: '0 0 ' + w + ' ' + h });
    const edges = [[0, h, 0, 0], [0, 0, w, 0], [w, h, w, 0], [w, 0, 0, 0], [0, h, w, h]];
    edges.forEach(([x1, y1, x2, y2], e) => {
      const steps = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 46));
      const nx = -(y2 - y1) / Math.hypot(x2 - x1, y2 - y1), ny = (x2 - x1) / Math.hypot(x2 - x1, y2 - y1);
      let d = 'M' + x1 + ' ' + y1;
      for (let i = 1; i <= steps; i++) {
        const t0 = (i - 0.5) / steps, t1 = i / steps, side = (i % 2 ? 1 : -1) * 14;
        d += ' Q' + (x1 + (x2 - x1) * t0 + nx * side).toFixed(1) + ' ' + (y1 + (y2 - y1) * t0 + ny * side).toFixed(1)
           + ' ' + (x1 + (x2 - x1) * t1).toFixed(1) + ' ' + (y1 + (y2 - y1) * t1).toFixed(1);
        if (Math.random() < 0.45) {
          at(fx(resultCard(), 'bloom', { '--delay': ms(300 + e * 250 + t1 * 1200) }, pick(['✿', '❀', '✾'])),
             x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1);
        }
      }
      vines.appendChild(svg('path', { d, pathLength: 1, style: '--delay:' + ms(e * 250) }));
    });
    resultCard().appendChild(vines);
    for (let i = 0; i < 50; i++) {
      at(fx(back(), 'dust pink', { '--dx': px(rand(-60, 60)), '--dy': px(-rand(120, 320)),
                                   '--life': ms(rand(2000, 3200)), '--delay': ms(rand(0, 2000)) }),
         rand(0, innerWidth), rand(innerHeight * 0.2, innerHeight));
    }
  },

  // Magic takes over: the page glows violet, two rune circles spin opposite ways, runes pour off the card.
  Arcane() {
    fx(back(), 'sky', { '--life': '4.6s', '--peak': '.6' }).style.background =
        'radial-gradient(ellipse at 50% 45%, #3b0f2e, #0c0410 70%)';
    runeCircle(colors.Arcane, Math.min(1000, innerWidth * 1.6), RUNES, 0.95, 4.4);
    runeCircle('#c9a8ff', Math.min(440, innerWidth * 0.8), [...RUNES].reverse().join(''), 0.8, 4.2)
      .querySelector('svg').style.animation = 'turn 6s linear infinite reverse';
    replay(resultCard(), 'gleam');
    for (let i = 0; i < 36; i++) {
      at(fx(resultCard(), 'glyph', { '--c': colors.Arcane, '--dx': px(rand(-50, 50)), '--dy': px(rand(-220, -90)),
                                     '--life': ms(rand(1600, 2800)), '--delay': ms(rand(100, 1800)) }, pick([...RUNES])),
         rand(0, 100) + '%', rand(30, 100) + '%');
    }
  },

  // Ethereal: not quite of this world. The page fades to a pale dusk, soft mist drifts
  // across it, the card turns half see-through and floats, and pale light rises.
  Ethereal() {
    fx(back(), 'sky', { '--life': '5.2s', '--peak': '.7' }).style.background = 'radial-gradient(ellipse at 50% 40%, #2c2642, #0b0a14 70%)';
    replay(resultCard(), 'ethereal');
    for (let i = 0; i < 9; i++) {
      const w = rand(380, 820);
      at(fx(back(), 'mist', { '--w': px(w), '--dx': px(rand(160, 420) * pick([-1, 1])),
                              '--life': ms(rand(3800, 5000)), '--delay': ms(rand(0, 900)) }), rand(-w / 2, innerWidth - w / 2), rand(0, innerHeight - w * 0.4));
    }
    for (let i = 0; i < 70; i++) {
      at(fx(back(), 'dust pale', { '--dx': px(rand(-30, 30)), '--dy': px(-rand(100, 300)),
                                   '--life': ms(rand(2600, 4000)), '--delay': ms(rand(200, 2600)) }),
         rand(0, innerWidth), rand(innerHeight * 0.2, innerHeight));
    }
  },

  // Night falls on the whole page: a sky full of stars, a constellation drawn around the card,
  // and a meteor shower.
  Celestial() {
    fx(back(), 'sky', { '--life': '6.5s', '--peak': '.94' });
    for (let i = 0; i < 220; i++) {
      at(fx(back(), 'star', { '--s': px(rand(1, 3.6)), '--delay': ms(rand(100, 1800)) }), rand(0, innerWidth), rand(0, innerHeight));
    }
    for (let i = 0; i < 9; i++) {
      at(fx(back(), 'shooting', { '--angle': rand(-38, -22) + 'deg', '--delay': ms(500 + i * 520 + rand(0, 250)) }),
         rand(innerWidth * 0.3, innerWidth * 1.1), rand(-20, innerHeight * 0.45));
    }
    // A constellation: stars around the card joined up one by one.
    const c = cardCenter();
    const lines = screenSvg(back(), 'constellation');
    const points = Array.from({ length: 7 }, (_, i) => {
      const angle = (i / 7) * 2 * Math.PI + rand(-0.3, 0.3);
      return [c.x + Math.cos(angle) * (c.width / 2 + rand(30, 110)), c.y + Math.sin(angle) * (c.height / 2 + rand(30, 90))];
    });
    points.forEach(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      lines.appendChild(svg('path', { d: 'M' + x + ' ' + y + ' L' + nx + ' ' + ny, pathLength: 1, style: '--delay:' + ms(600 + i * 220) }));
      lines.appendChild(svg('circle', { cx: x, cy: y, r: 3.5, style: '--delay:' + ms(500 + i * 220) }));
    });
  },

  // An ancient relic unearthed: the ground shakes, golden light blazes out from behind it,
  // it gleams from old stone back to life, and dust and sand pour down the page.
  Relic() {
    const c = cardCenter();
    quake(5, 10);
    at(fx(back(), 'rays'), c.x, c.y);
    at(fx(back(), 'rays slow'), c.x, c.y);
    tint(front(), '#ffd88a', 'pulse', 0.45, 900);
    replay(resultCard(), 'ancient');
    for (let i = 0; i < 110; i++) {
      at(fx(resultCard(), 'grit', { '--s': px(rand(2, 6)), '--dx': px(rand(-40, 40)), '--dy': px(rand(140, 340)),
                                    '--spin': rand(-200, 200) + 'deg', '--life': ms(rand(900, 1900)), '--delay': ms(rand(0, 1400)) }),
         rand(0, 100) + '%', pick(['0%', '100%', rand(0, 100) + '%']));
    }
    pageFall('grit', 70, '', () => ({ '--s': px(rand(2, 4)), '--dx': px(rand(-30, 30)), '--dy': px(innerHeight + 40),
                                       '--spin': rand(-200, 200) + 'deg', '--life': ms(rand(1800, 3000)), '--delay': ms(rand(0, 1800)) }));
  },

  // Exalted: raised on high. A pillar of light rises from the bottom of the page, the card is
  // lifted up into it, light streams upward, and a voice proclaims it.
  Exalted() {
    const c = cardCenter();
    quake(3, 6);
    fx(back(), 'sky', { '--life': '5s', '--peak': '.6' }).style.background = 'radial-gradient(ellipse at 50% 100%, #3a1a10, #0a0503 70%)';
    at(fx(back(), 'pillar'), c.x, null).style.width = px(c.width * 0.9);
    tint(front(), '#ffe2c4', 'pulse', 0.45, 900);
    replay(resultCard(), 'exalt');
    for (let i = 0; i < 90; i++) {
      at(fx(back(), 'ember', { '--dx': px(rand(-20, 20)), '--dy': px(-rand(innerHeight * 0.5, innerHeight)),
                               '--life': ms(rand(1600, 2800)), '--delay': ms(rand(0, 2600)) }),
         c.x + rand(-c.width * 0.4, c.width * 0.4), innerHeight);
    }
    fx(resultCard(), 'tale divine', { '--delay': '.7s' }, pick(['Raised on high.', 'All rise.', 'Lifted above the rest.']));
  },

  // Crowned in a blaze: a wall of fire climbs the page, embers fly, gold flashes, and a crown drops.
  Legendary() {
    quake(4, 8);
    tint(front(), '#ff9f43', 'pulse', 0.5, 700);
    later(900, () => tint(front(), '#ffd23f', 'pulse', 0.35, 700));
    fx(back(), 'firewall');
    for (let i = 0; i < 180; i++) {
      at(fx(back(), 'flame', { '--w': px(rand(30, 80)), '--dx': px(rand(-40, 40)), '--rise': px(-rand(innerHeight * 0.4, innerHeight * 0.9)),
                               '--life': ms(rand(1300, 2400)), '--delay': ms(rand(0, 3400)) }), rand(-60, innerWidth), null);
    }
    for (let i = 0; i < 90; i++) {
      at(fx(back(), 'ember', { '--dx': px(rand(-80, 80)), '--dy': px(-rand(innerHeight * 0.4, innerHeight)),
                               '--life': ms(rand(1600, 3000)), '--delay': ms(rand(0, 3000)) }), rand(0, innerWidth), innerHeight);
    }
    const crown = fx(resultCard(), 'crown');
    crown.innerHTML = '<svg viewBox="0 0 64 42"><path d="M4 38 L7 12 L20 25 L32 4 L44 25 L57 12 L60 38 Z" '
        + 'fill="currentColor" stroke="#a8641a" stroke-width="2" stroke-linejoin="round"/>'
        + '<rect x="4" y="33" width="56" height="6" fill="#ffb53b"/>'
        + '<circle cx="32" cy="22" r="3.5" fill="#ff5c8a"/><circle cx="18" cy="30" r="2.5" fill="#5c8dff"/>'
        + '<circle cx="46" cy="30" r="2.5" fill="#5cff9d"/></svg>';
  },

  // Titanic: built by giants. The page darkens, a colossal stone tablet slams down behind the
  // card, the whole page shakes, rubble flies, a dust ring rolls out and the ground cracks.
  Titanic() {
    const c = cardCenter();
    fx(back(), 'sky', { '--life': '6s', '--peak': '.88' }).style.background = 'radial-gradient(ellipse at 50% 70%, #2a2216, #070604 70%)';
    const slab = at(fx(back(), 'slab'), c.x, c.y);
    const sw = Math.min(innerWidth * 0.96, c.width * 1.4), sh = c.height * 2;
    Object.assign(slab.style, { width: px(sw), height: px(sh) });
    const bottom = c.y + sh / 2;
    later(520, () => {   // the moment it lands
      quake(10, 18);
      tint(front(), '#fff1cc', 'pulse', 0.55, 500);
      for (const delay of [0, 220]) at(fx(front(), 'shockwave dusty', { '--delay': ms(delay) }), c.x, bottom);
      for (let i = 0; i < 110; i++) {
        at(fx(back(), 'grit', { '--s': px(rand(4, 14)), '--dx': px(rand(-480, 480)), '--dy': px(rand(-320, 140)),
                                '--spin': rand(-400, 400) + 'deg', '--life': ms(rand(900, 1800)), '--delay': ms(rand(0, 250)) }),
           c.x + rand(-sw / 2, sw / 2), bottom).classList.add('stone');
      }
      const ground = screenSvg(back(), 'fissure');
      for (let i = 0; i < 6; i++) {
        const dir = i % 2 ? 1 : -1, x = c.x + rand(-sw / 3, sw / 3);
        ground.appendChild(svg('path', { pathLength: 1, style: '--delay:' + ms(rand(0, 300)),
          d: jagged(x, bottom, x + dir * rand(innerWidth * 0.3, innerWidth * 0.7), bottom + rand(-40, 80), 12, 22).d }));
      }
      pageFall('grit', 60, '', () => ({ '--s': px(rand(2, 5)), '--dx': px(rand(-30, 30)), '--dy': px(innerHeight + 40),
                                         '--spin': rand(-200, 200) + 'deg', '--life': ms(rand(1800, 3000)), '--delay': ms(rand(200, 2200)) }));
      fx(resultCard(), 'tale divine', { '--delay': '.4s' }, pick(['Carved in stone.', 'A roll of titanic size.', 'Colossal.']));
    });
  },

  // The dawn of time: darkness, a blinding big bang, meteors rain down, the ground splits with
  // lava, primordial ooze boils up, and a long earthquake.
  Primordial() {
    const c = cardCenter();
    fx(back(), 'sky', { '--life': '7s', '--peak': '.95' }).style.background = 'radial-gradient(ellipse at 50% 60%, #2a0c00, #050100 70%)';
    at(fx(front(), 'bang'), c.x, c.y);
    tint(front(), '#fff', 'pulse', 0.9, 700);
    for (const delay of [0, 180, 380, 650]) at(fx(front(), 'shockwave', { '--delay': ms(delay) }), c.x, c.y);
    later(150, () => quake(7, 26));
    const cracks = screenSvg(back(), 'lava');
    const reach = Math.hypot(innerWidth, innerHeight);
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * 2 * Math.PI + rand(-0.15, 0.15);
      const line = jagged(c.x, c.y, c.x + Math.cos(angle) * reach, c.y + Math.sin(angle) * reach, 18, 45);
      cracks.appendChild(svg('path', { d: line.d, pathLength: 1, style: '--delay:' + ms(400 + rand(0, 700)) }));
    }
    for (let i = 0; i < 8; i++) {   // meteors streaking down, each lighting the sky as it lands
      const delay = 900 + i * 380 + rand(0, 200);
      at(fx(back(), 'meteor', { '--angle': rand(-40, -25) + 'deg', '--delay': ms(delay) }),
         rand(innerWidth * 0.3, innerWidth * 1.2), rand(-40, innerHeight * 0.3));
      later(delay + 800, () => tint(back(), '#ff7a1a', 'pulse', 0.25, 500));
    }
    for (let i = 0; i < 80; i++) {
      at(fx(back(), 'bubble', { '--s': px(rand(10, 56)), '--dx': px(rand(-50, 50)), '--rise': px(-rand(innerHeight * 0.5, innerHeight * 1.1)),
                                '--life': ms(rand(2200, 4000)), '--delay': ms(rand(500, 3400)),
                                '--b': pick(['rgba(155, 209, 74, .75)', 'rgba(255, 179, 71, .75)']),
                                '--fill': pick(['rgba(110, 160, 40, .3)', 'rgba(255, 140, 40, .25)']) }),
         rand(0, innerWidth), null);
    }
  },

  // The wrath and blessing of the gods: a black storm, seven lightning strikes with thunder,
  // then the clouds part for a beam of heavenly light, a halo, a rainbow aurora, rainbow
  // fireworks, golden light rising all over the page, and a choir.
  Mythic() {
    const sky = fx(back(), 'sky', { '--life': '9s', '--peak': '.95' });
    sky.style.background = 'radial-gradient(ellipse at 50% 20%, #1c1640, #04030c 70%)';
    MYTHIC_STRIKES.forEach((when, i) => later(when, () => strike(i === MYTHIC_STRIKES.length - 1)));
    later(MYTHIC_HEAVEN, () => {
      const c = cardCenter();
      tint(front(), '#fffbe6', 'pulse', 0.95, 1400);
      at(fx(back(), 'beam'), c.x, 0).style.height = px(c.y);
      fx(back(), 'aurora');
      fx(resultCard(), 'halo');
      fx(resultCard(), 'tale divine', { '--delay': '.5s' }, pick(['The gods have spoken.', 'Written in the stars.', 'A legend among legends.']));
      replay(resultCard(), 'pushin');
      [0, 500, 1000, 1600].forEach(delay => later(delay, () => burst(null, 140, 2.6, true)));
      for (let i = 0; i < 120; i++) {   // golden light rising everywhere
        at(fx(back(), 'dust', { '--dx': px(rand(-40, 40)), '--dy': px(-rand(200, 500)),
                                '--life': ms(rand(2200, 3800)), '--delay': ms(rand(0, 2400)) }),
           rand(0, innerWidth), rand(innerHeight * 0.3, innerHeight + 20));
      }
    });
  },
};

/** One Mythic lightning strike from the top of the window onto the card, with branches.
    The last strike is a double bolt with a bigger shake. */
function strike(last) {
  const c = cardCenter();
  const bolt = screenSvg(front(), 'bolt' + (last ? ' huge' : ''));
  for (let b = 0; b < (last ? 2 : 1); b++) {
    const main = jagged(rand(innerWidth * 0.1, innerWidth * 0.9), -10, c.x + rand(-c.width / 3, c.width / 3), c.top + 10, 14, 50);
    bolt.appendChild(svg('path', { d: main.d }));
    for (let i = 0; i < 4; i++) {   // side branches that split off and fizzle out
      const [x, y] = main.points[Math.floor(rand(2, main.points.length - 3))];
      bolt.appendChild(svg('path', { class: 'branch', d: jagged(x, y, x + rand(-160, 160), y + rand(60, 180), 5, 20).d }));
    }
  }
  bolt.addEventListener('animationend', () => bolt.remove());
  fx(front(), 'whiteout').addEventListener('animationend', e => e.target.remove());
  quake(last ? 9 : 5, last ? 10 : 4);
}

// ---------- Bad tiers ----------

Object.assign(TIER_FX, {
  // The card droops and dims, and a stream of Zs floats up.
  Dull() {
    replay(resultCard(), 'droop');
    [16, 19, 23, 27, 31].forEach((size, i) =>
      fx(resultCard(), 'zzz', { '--s': px(size), '--delay': ms(150 + i * 320) }, i > 2 ? 'Z' : 'z'));
  },

  // Bland: no flavour at all. The digits lose their style and print plain, like a receipt. meh.
  Bland() {
    replay(fxPart('number'), 'bland');
    at(fx(resultCard(), 'pfft', {}, 'meh.'), '80%', '30%');
  },

  // A thick, dreary beige-grey wash slides down the card twice, and it sags a little.
  Drab() {
    fx(fx(resultCard(), 'fx-clip'), 'wash');
    later(200, () => replay(resultCard(), 'droop'));
  },

  // Flat: all the air goes out of it. The number deflates and lies flat, and the card sags.
  Flat() {
    replay(fxPart('number'), 'deflate');
    later(350, () => replay(resultCard(), 'droop'));
    at(fx(resultCard(), 'pfft', {}, 'ssss...'), '76%', '34%');
  },

  // A big firework launches from the bottom of the page, wobbles up past the card... and
  // gives up above it: a sad sputter of sparks that droop, a cloud of smoke, "pfft.", and the
  // card sags in disappointment.
  Dud() {
    const c = cardCenter();
    const x = c.x + rand(-c.width * 0.3, c.width * 0.3);
    const peak = Math.max(30, c.top - 50);              // where the rocket gives up
    const RISE_MS = 1100;
    at(fx(front(), 'skyrocket', { '--rise': px(peak - innerHeight - 10) }), x, innerHeight + 10);
    later(RISE_MS, () => {
      for (let i = 0; i < 8; i++) {
        at(fx(front(), 'smoke big', { '--dx': px(rand(-40, 40)), '--delay': ms(i * 70) }), x + rand(-10, 10), peak);
      }
      for (let i = 0; i < 12; i++) {   // the "explosion": a few weak sparks that just fall
        at(fx(front(), 'fizzle', { '--dx': px(rand(-50, 50)), '--dy': px(rand(70, 160)), '--delay': ms(rand(0, 200)) }), x, peak);
      }
      at(fx(front(), 'pfft big', {}, 'pfft.'), x + 26, peak - 18);
      replay(resultCard(), 'droop');
    });
  },

  // A bleak winter: thick frost on the card, it shivers, and snow falls over the whole page.
  Bleak() {
    replay(resultCard(), 'shiver');
    const clip = fx(resultCard(), 'fx-clip');
    fx(clip, 'fx-clip frost');
    const fall = resultCard().offsetHeight + 30;
    for (let i = 0; i < 32; i++) {
      fx(clip, 'flake', { '--s': px(rand(10, 20)), '--dx': px(rand(-30, 30)), '--fall': px(fall),
                          '--life': ms(rand(2600, 3800)), '--delay': ms(rand(0, 1800)) }, '❄').style.left = rand(2, 96) + '%';
    }
    pageFall('flake', 40, '❄', () => ({ '--s': px(rand(8, 16)), '--dx': px(rand(-40, 40)),
                                         '--life': ms(rand(3500, 5000)), '--delay': ms(rand(0, 2000)) }));
  },

  // Gloomy: the gloom rolls in. The page dims to grey, banks of fog drift past, and the card droops.
  Gloomy() {
    fx(back(), 'sky', { '--life': '4.4s', '--peak': '.5' }).style.background = '#23272d';
    replay(resultCard(), 'droop');
    for (let i = 0; i < 10; i++) {
      const w = rand(420, 900);
      at(fx(i < 7 ? back() : front(), 'mist grey', { '--w': px(w), '--dx': px(rand(200, 480) * pick([-1, 1])),
                                                    '--life': ms(rand(3600, 4600)), '--delay': ms(rand(0, 900)) }),
         rand(-w / 2, innerWidth - w / 2), rand(innerHeight * 0.1, innerHeight - w * 0.3));
    }
  },

  // A dark storm cloud parks over the card, the page goes grey, and rain pours everywhere.
  Dismal() {
    fx(back(), 'sky', { '--life': '4.4s', '--peak': '.45' }).style.background = '#1b1f26';
    fx(resultCard(), 'cloud');
    const clip = fx(resultCard(), 'fx-clip');
    const fall = resultCard().offsetHeight + 40;
    for (let i = 0; i < 120; i++) {
      fx(clip, 'drop', { '--fall': px(fall), '--life': ms(rand(450, 750)), '--delay': ms(rand(300, 3400)) })
        .style.left = rand(15, 85) + '%';
    }
    pageFall('drop', 140, '', () => ({ '--life': ms(rand(700, 1100)), '--delay': ms(rand(300, 3400)) }));
  },

  // Grim: the Grim Reaper passes by. The page darkens, the shadow of a scythe sweeps across
  // the card, the card shivers, and a cold voice speaks.
  Grim() {
    const c = cardCenter();
    fx(back(), 'sky', { '--life': '3.6s', '--peak': '.6' }).style.background = '#0b0b0d';
    const blade = at(fx(front(), 'scythe'), c.x + c.width * 0.15, c.y + c.height * 0.4);
    blade.innerHTML = '<svg viewBox="0 0 200 300"><path d="M104 300 L112 24" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>'
        + '<path d="M112 22 C70 -4 18 18 0 74 C36 42 78 38 114 52 Z" fill="currentColor"/></svg>';
    later(800, () => replay(resultCard(), 'shiver'));
    fx(resultCard(), 'tale whisper grim', { '--delay': '1s' }, pick(['not today...', 'your time will come...', 'the reaper takes note.']));
  },

  // Doom: the page throbs blood-red like a heartbeat, the card thumps with it and splits,
  // the cracks run out across the page, and ash falls.
  Doomed() {
    fx(front(), 'vignette');
    replay(resultCard(), 'thump');
    const c = cardCenter();
    const rifts = screenSvg(back(), 'rift');
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * 2 * Math.PI + rand(-0.25, 0.25);
      const fromX = c.x + Math.cos(angle) * c.width / 2, fromY = c.y + Math.sin(angle) * c.height / 2;
      const length = rand(220, Math.hypot(innerWidth, innerHeight) / 2);
      rifts.appendChild(svg('path', { pathLength: 1, style: '--delay:' + ms(700 + rand(0, 600)),
        d: jagged(fromX, fromY, fromX + Math.cos(angle) * length, fromY + Math.sin(angle) * length, 10, 26).d }));
    }
    pageFall('flake ash', 50, '', () => ({ '--s': px(rand(2, 5)), '--dx': px(rand(-30, 30)),
                                            '--life': ms(rand(3000, 4500)), '--delay': ms(rand(0, 1800)) }));
    const w = resultCard().offsetWidth, h = resultCard().offsetHeight;
    const crack = svg('svg', { class: 'fx crack', viewBox: '0 0 ' + w + ' ' + h });
    const main = jagged(rand(w * 0.3, w * 0.7), 0, rand(w * 0.3, w * 0.7), h, 10, 30);
    crack.appendChild(svg('path', { d: main.d, pathLength: 1 }));
    for (let i = 0; i < 4; i++) {
      const [x, y] = main.points[Math.floor(rand(2, main.points.length - 2))];
      crack.appendChild(svg('path', { class: 'thin', pathLength: 1, d: jagged(x, y, x + rand(-120, 120), y + rand(-30, 60), 5, 12).d }));
    }
    resultCard().appendChild(crack);
  },

  // Haunted: something lives here. The page flickers a cold blue, a ghost peeks out from
  // behind the card, the card shivers, and something says boo.
  Haunted() {
    const c = cardCenter();
    tint(front(), '#9fc4ff', 'flick', 0.2, 2400);
    replay(resultCard(), 'shiver');
    const side = pick([-1, 1]);
    const ghost = at(fx(back(), 'ghost', { '--dx': px(side * 70) }), c.x + side * (c.width / 2 - 40), c.y - 30);
    ghost.innerHTML = '<svg viewBox="0 0 80 100"><path d="M8 100 L8 40 A32 32 0 0 1 72 40 L72 100 L62 90 L52 100 L40 90 L28 100 L18 90 Z" fill="#eef3ff"/>'
        + '<ellipse cx="29" cy="40" rx="6" ry="9" fill="#14171c"/><ellipse cx="51" cy="40" rx="6" ry="9" fill="#14171c"/>'
        + '<ellipse cx="40" cy="64" rx="7" ry="9" fill="#14171c"/></svg>';
    fx(resultCard(), 'tale whisper ghostly', { '--delay': '.9s' }, pick(['boo.', 'who rolled that...?', 'leave this place...']));
  },

  // A curse: a sickly green hex circle, the page flickers green, the card is possessed,
  // ghostly wisps rise, and something whispers.
  Cursed() {
    runeCircle(badColors.Cursed, Math.min(720, innerWidth * 1.3), '◬⛤◭⌬◬⛤◭⌬◬⛤◭⌬◬⛤◭⌬', 0.85, 4.4);
    tint(front(), '#3f6b1f', 'flick', 0.3, 2400);
    replay(resultCard(), 'possessed');
    for (let i = 0; i < 26; i++) {
      fx(resultCard(), 'wisp', { '--dx': px(rand(-40, 40)), '--spin': rand(-40, 40) + 'deg',
                                 '--life': ms(rand(1600, 2800)), '--delay': ms(rand(0, 2000)) }).style.left = rand(0, 92) + '%';
    }
    fx(resultCard(), 'tale whisper', { '--delay': '.6s' }, pick(["you shouldn't have rolled that...", 'the numbers are watching...', 'it follows you now...']));
  },

  // The abyss: the page sinks into deep dark water, the card sinks with it, bubbles stream up.
  Abyssal() {
    fx(back(), 'sky', { '--life': '4s', '--peak': '.7' }).style.background = 'radial-gradient(ellipse at 50% 10%, #0b1a3a, #010208 70%)';
    replay(resultCard(), 'sinking');
    for (let i = 0; i < 100; i++) {
      at(fx(back(), 'bubble', { '--s': px(rand(6, 30)), '--dx': px(rand(-40, 40)), '--rise': px(-rand(innerHeight * 0.6, innerHeight * 1.2)),
                                '--life': ms(rand(2200, 3800)), '--delay': ms(rand(100, 2400)) }), rand(0, innerWidth), null);
    }
  },

  // Forsaken: abandoned by everyone. The page goes almost black, leaving the card alone in a
  // faint cold pool of light, drifting away, as the last specks of light leave it.
  Forsaken() {
    const c = cardCenter();
    fx(back(), 'sky', { '--life': '4.8s', '--peak': '.92' }).style.background = '#050507';
    at(fx(back(), 'spot'), c.x, c.y);
    replay(resultCard(), 'adrift');
    for (let i = 0; i < 50; i++) {
      const angle = rand(0, 2 * Math.PI), dist = rand(260, Math.hypot(innerWidth, innerHeight) / 1.8);
      at(fx(back(), 'dust grey', { '--dx': px(Math.cos(angle) * dist), '--dy': px(Math.sin(angle) * dist),
                                   '--life': ms(rand(2400, 3600)), '--delay': ms(rand(200, 2000)) }), c.x, c.y);
    }
  },

  // Oblivion: a huge vortex in the blackout pulls specks in from every edge, and the card shrinks.
  Oblivion() {
    const c = cardCenter();
    at(fx(back(), 'vortex'), c.x, c.y);
    at(fx(back(), 'vortex inner'), c.x, c.y);
    replay(resultCard(), 'shrink');
    for (let i = 0; i < 90; i++) {
      const angle = rand(0, 2 * Math.PI);
      const dist = rand(300, Math.hypot(innerWidth, innerHeight) / 1.6);
      at(fx(back(), 'mote', { '--dx': px(Math.cos(angle) * dist), '--dy': px(Math.sin(angle) * dist),
                              '--life': ms(rand(1400, 2400)), '--delay': ms(rand(200, 2200)) }), c.x, c.y);
    }
  },
});

/** Plays the effect for this roll's tier, if it has one. */
function tierEffect(roll) {
  const effect = TIER_FX[roll.tier];
  if (effect) effect(roll);
}

/** Stops every tier effect: pending steps, effect elements, and classes on the card. */
function clearFx() {
  fxTimers.forEach(clearTimeout);
  fxTimers = [];
  fxTarget = null;   // back to the solo card
  for (const el of document.querySelectorAll('.fx')) el.remove();
  for (const card of document.querySelectorAll('.fx-card')) {
    card.classList.remove('startle', 'land', 'ancient', 'rumble', 'possessed', 'flicker', 'gleam', 'nod',
                          'glitchcard', 'pushin', 'droop', 'shiver', 'thump', 'sinking', 'shrink',
                          'tilt', 'ethereal', 'exalt', 'adrift');
  }
  back().classList.remove('rumble');
  for (const number of document.querySelectorAll('.fx-number')) number.classList.remove('glitch', 'peer', 'bland', 'deflate');
}

// ---------- Preview ----------
// Open the site with ?effects on the end of the address (http://localhost:8080/?effects) to get
// a button for every tier. Each plays that tier's reveal on a random number. Nothing is saved:
// not the collection, the history or the records.
if (new URLSearchParams(location.search).has('effects')) {
  const panel = document.createElement('div');
  panel.id = 'preview';
  panel.innerHTML = '<h2>Effects preview</h2>'
      + '<p class="muted">Plays a tier\'s reveal on a random number. Nothing is saved.</p>'
      + '<label><input type="checkbox" id="full-spin"> Full-length spin</label>'
      + '<div id="preview-tiers"></div>';
  $('view-roll').appendChild(panel);
  const groups = [[...BAD_TIERS].reverse(), TIERS];   // worst first, then Common up to Mythic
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
  Mythic: 'Lightning storm, heavenly beam, halo, choir', Primordial: 'Big bang, meteors, lava cracks, earthquake',
  Legendary: 'Wall of fire, embers, a crown, fanfare', Relic: 'Earthquake, golden rays, falling sand',
  Celestial: 'Night sky, meteor shower, a constellation', Arcane: 'Two spinning rune circles',
  Fabled: 'Storybook glow, fairy dust, golden stars', Heroic: 'Comic-book landing, KA-POW!',
  Epic: 'Movie title, widescreen bars, lens flare', Exceptional: 'A thrown exception and a glitch',
  Remarkable: 'Bystanders remark in speech bubbles', Rare: 'A gem-like flare and twinkles',
  Titanic: 'A stone tablet slams down, rubble, cracks', Exalted: 'A pillar of light lifts the card',
  Ethereal: 'Mist, a see-through floating card', Enchanted: 'Glowing vines and flowers grow',
  Storied: 'Pages of an old book flutter past', Majestic: 'A velvet banner and gold glitter',
  Splendid: 'A fan of light opens behind the card', Prized: 'A ribbon rosette is pinned on',
  Scarce: 'The lights flicker, eyes in the dark', Curious: 'A magnifying glass takes a closer look',
  Unusual: 'The card tilts its head: !?', Notable: 'A highlighter underlines the number',
  Bland: 'Prints plain, like a receipt: meh.', Flat: 'The number deflates: ssss...',
  Gloomy: 'Grey fog rolls in', Grim: "A scythe's shadow sweeps past", Haunted: 'A ghost peeks out: boo.',
  Forsaken: 'Left alone in the dark, drifting away',
  Dull: 'Nods off: z z Z', Drab: 'A dreary grey wash', Dud: 'A firework that fizzles: pfft.',
  Bleak: 'Frost and falling snow', Dismal: 'A rain cloud and pouring rain',
  Doomed: 'Red heartbeat, spreading cracks, ash, a bell', Cursed: 'Hex circle, green flicker, ghostly wisps',
  Abyssal: 'Sinks into the deep, bubbles', Oblivion: 'Blackout, a vortex, the number crumbles',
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
