// Art for the tier effects: every picture the effects show (the dragon, the angel wings, the
// castle, the ghost...) drawn as SVG with gradients for shading, highlights for shine and a
// few layers for depth. effects.js puts these on the page.
//
// Each picture is a function that returns SVG text. A function, not a fixed string, because
// gradients are looked up by id: every copy gets fresh ids (uid) so two dragons or a pair of
// wings never fight over the same gradient, and the trees and castles come out a little
// different each time.

let artCount = 0;
const uid = name => 'art-' + name + '-' + (++artCount);
const r1 = n => Math.round(n * 10) / 10;
const between = (lo, hi) => lo + Math.random() * (hi - lo);

/** A linear gradient: stops is a list of [offset, colour], (x1, y1) to (x2, y2) in 0-1 units. */
function linear(id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) {
  return '<linearGradient id="' + id + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '">'
       + stops.map(([o, c]) => '<stop offset="' + o + '" stop-color="' + c + '"/>').join('') + '</linearGradient>';
}
/** A radial gradient centred at (cx, cy) in 0-1 units. */
function radial(id, stops, cx = 0.5, cy = 0.5, r = 0.5) {
  return '<radialGradient id="' + id + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '">'
       + stops.map(([o, c]) => '<stop offset="' + o + '" stop-color="' + c + '"/>').join('') + '</radialGradient>';
}
/** A soft glow filter: blurs the shape and lays the sharp shape back on top. */
const glowFilter = (id, blur = 2) => '<filter id="' + id + '" x="-100%" y="-100%" width="300%" height="300%">'
  + '<feGaussianBlur stdDeviation="' + blur + '" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';


// ---------- Storybook brushes (Zenith) ----------
// Zenith is painted like a picture book: ink outlines and watercolour washes instead of clean
// shapes. Three tricks make code-drawn shapes look hand-made:
//   * wobble: every point is nudged by smooth noise (a value that wanders gently rather than
//     jumping), so lines waver like a hand, and corners are rounded off with curves;
//   * ink: each line is drawn twice, slightly apart and at different widths, so it thickens and
//     thins like a pen;
//   * wash: each shape is laid down as a few see-through layers, each wobbled a little
//     differently, so the paint is darker where they overlap and the edges look soft and uneven,
//     like watercolour that bled into the paper. (This costs nothing per frame, unlike a blur
//     or displacement filter, which would have to repaint the whole mountain as it moves.)
const INK = '#221a2e';

/** Smooth noise: a function of x that wanders between -1 and 1 and changes gently as x does. */
function smoothNoise() {
  const v = Array.from({ length: 97 }, () => Math.random() * 2 - 1);
  return x => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
    const a = v[((i % 97) + 97) % 97], b = v[(((i + 1) % 97) + 97) % 97]; return a + (b - a) * s; };
}
/** Path data through points [[x, y], ...], each nudged by up to wob pixels, with soft curves. */
function brush(pts, wob = 3, closed = true) {
  const n = smoothNoise(), q = pts.map(([x, y], i) => [x + n(i * 0.8) * wob, y + n(i * 0.8 + 40) * wob]);
  const mid = (a, b) => r1((a[0] + b[0]) / 2) + ' ' + r1((a[1] + b[1]) / 2);
  if (q.length < 3) return 'M' + q.map(p => r1(p[0]) + ' ' + r1(p[1])).join(' L');
  let d = closed ? 'M' + mid(q[q.length - 1], q[0]) : 'M' + r1(q[0][0]) + ' ' + r1(q[0][1]);
  const last = closed ? q.length : q.length - 1;
  for (let i = closed ? 0 : 1; i < last; i++) d += ' Q' + r1(q[i][0]) + ' ' + r1(q[i][1]) + ' ' + mid(q[i], q[(i + 1) % q.length]);
  return closed ? d + ' Z' : d + ' L' + r1(q[q.length - 1][0]) + ' ' + r1(q[q.length - 1][1]);
}
/** An ink line along path data d: a main stroke and a thinner second pass beside it. */
function ink(d, w = 2, op = 0.85, color = INK) {
  return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" opacity="' + op + '"/>'
       + '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + r1(w * 0.55) + '" stroke-linecap="round" opacity="' + r1(op * 0.5)
       + '" transform="translate(' + r1(between(-1.2, 1.2)) + ' ' + r1(between(0.4, 1.4)) + ')"/>';
}
/** A watercolour wash over points: a solid base, then see-through layers with looser edges. */
function wash(pts, fill, wob = 4, layers = 2, op = 0.35) {
  let out = '<path d="' + brush(pts, wob * 0.5) + '" fill="' + fill + '"/>';
  for (let k = 1; k <= layers; k++) out += '<path d="' + brush(pts, wob * (1 + k)) + '" fill="' + fill + '" opacity="' + op + '" stroke="' + fill + '" stroke-opacity=".5" stroke-width="2"/>';
  return out;
}
/** Points around a lumpy blob (a rock, a puff) of radius r at (x, y), flatter if squash < 1. */
function blob(x, y, r, k = 9, squash = 0.75, lump = 0.25) {
  return Array.from({ length: k }, (_, i) => { const a = (i / k) * 2 * Math.PI, m = 1 + between(-lump, lump);
    return [x + Math.cos(a) * r * m, y + Math.sin(a) * r * m * squash]; });
}
/** A storybook pine at (x, y) (its foot), t tall: stacked drooping tiers with an ink outline. */
function storyPine(x, y, t, fill, shade) {
  let out = '<path d="M' + r1(x - t * 0.03) + ' ' + r1(y) + ' l0 ' + r1(-t * 0.14) + ' l' + r1(t * 0.06) + ' 0 l0 ' + r1(t * 0.14) + '" fill="#4a3424" stroke="' + INK + '" stroke-width="1.2"/>';
  const tiers = 3 + Math.round(Math.random());
  for (let k = 0; k < tiers; k++) {
    const base = y - t * 0.12 - k * t * 0.22, top = base - t * 0.42, w = t * (0.36 - k * 0.07) * between(0.9, 1.1);
    const pts = [[x, top], [x - w * 0.55, base - t * 0.12], [x - w, base], [x - w * 0.4, base + t * 0.05], [x, base - t * 0.01], [x + w * 0.4, base + t * 0.05], [x + w, base], [x + w * 0.55, base - t * 0.12]];
    const d = brush(pts, t * 0.015);
    out += '<path d="' + d + '" fill="' + fill + '"/>'
         + '<path d="' + brush([[x, top], [x - w * 0.55, base - t * 0.12], [x - w, base], [x - w * 0.4, base + t * 0.05], [x - w * 0.05, base]], t * 0.015) + '" fill="' + shade + '" opacity=".55"/>'
         + '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + r1(Math.max(1, t * 0.018)) + '" stroke-linejoin="round" opacity=".8"/>';
  }
  return out;
}
/**
 * A small set of hand-varied pines drawn once, for an SVG's defs, and copies of them placed
 * by <use>: each copy only says which pine, where, how tall and whether it is flipped, so a forest
 * of a hundred trees costs a hundredth of drawing them all. key names the set in one drawing.
 */
function pineSet(key, fills, shade, variants = 5) {
  let defs = '';
  for (let k = 0; k < variants; k++) defs += '<g id="' + key + '-' + k + '">' + storyPine(0, 0, 100, fills[k % fills.length], shade) + '</g>';
  return defs;
}
function pineAt(key, x, y, t, variants = 5) {
  const k = Math.floor(Math.random() * variants), sx = (Math.random() < 0.5 ? -1 : 1) * t / 100;
  return '<use href="#' + key + '-' + k + '" transform="translate(' + r1(x) + ' ' + r1(y) + ') scale(' + sx.toFixed(3) + ' ' + (t / 100).toFixed(3) + ')"/>';
}
/** A few short parallel ink strokes: the hatching a storybook artist uses for shadow. */
function hatch(x, y, n, len, color = INK, op = 0.45) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const sx = x + i * len * 0.32, sy = y + between(-2, 2);
    out += '<path d="M' + r1(sx) + ' ' + r1(sy) + ' q' + r1(len * 0.2) + ' ' + r1(len * 0.3) + ' ' + r1(len * 0.45) + ' ' + r1(len * 0.85) + '" fill="none" stroke="' + color + '" stroke-width="1.3" stroke-linecap="round" opacity="' + op + '"/>';
  }
  return out;
}

/**
 * Makes an existing picture look hand-drawn: every point of its paths and polygons is nudged by
 * smooth noise (the same nudge for points that are close together, so lines waver gently rather
 * than jitter), once, as the picture is made, so it costs nothing while it moves. amount is in
 * pixels at the size the picture will be shown (px wide). Paths drawn with relative or arc
 * commands are left as they are, since nudging them would add up along the path.
 */
function handDrawn(svgText, pxWide, amount = 2.2) {
  const vb = /viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)[\s,]+([-\d.]+)/.exec(svgText);
  const unit = vb ? parseFloat(vb[3]) / pxWide : 1, wob = amount * unit, scale = 22 * unit;   // the noise changes over about 22 px
  const nx = smoothNoise(), ny = smoothNoise();
  const nudge = (x, y) => [x + (nx(x / scale) + nx(y / scale + 30)) * 0.5 * wob, y + (ny(y / scale) + ny(x / scale + 60)) * 0.5 * wob];
  const pairs = text => text.replace(/(-?\d*\.?\d+)[\s,]+(-?\d*\.?\d+)/g, (m, a, b) => { const [x, y] = nudge(+a, +b); return r1(x) + ' ' + r1(y); });
  return svgText
    .replace(/ d="([^"]*)"/g, (m, d) => /[a-ik-y]|[AHV]/.test(d) ? m : ' d="' + pairs(d) + '"')   // absolute M L Q C S T Z only
    .replace(/ points="([^"]*)"/g, (m, p) => ' points="' + pairs(p) + '"');
}

/**
 * Points along SVG path data written with absolute M, L, Q, C and Z commands, about step units
 * apart, so a shape drawn with curves can be painted with the brushes (wash, brush) above.
 */
function pathPoints(d, step = 6) {
  const tok = d.match(/[MLQCZ]|-?\d*\.?\d+/g), pts = [];
  let i = 0, cmd = 'M', cur = [0, 0], start = [0, 0];
  const num = () => parseFloat(tok[i++]);
  const curve = (ctrl, end) => {
    const all = [cur, ...ctrl, end], n = all.length - 1;
    const at = t => { let p = all.map(q => q.slice()); for (let r = 1; r <= n; r++) for (let k = 0; k <= n - r; k++) p[k] = [p[k][0] + (p[k + 1][0] - p[k][0]) * t, p[k][1] + (p[k + 1][1] - p[k][1]) * t]; return p[0]; };
    const len = all.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - all[k][0], q[1] - all[k][1]), 0), m = Math.max(2, Math.ceil(len / step));
    for (let k = 1; k <= m; k++) pts.push(at(k / m));
    cur = end;
  };
  while (i < tok.length) {
    if (/[MLQCZ]/.test(tok[i])) cmd = tok[i++];
    if (cmd === 'M') { cur = start = [num(), num()]; pts.push(cur); cmd = 'L'; }
    else if (cmd === 'L') curve([], [num(), num()]);
    else if (cmd === 'Q') curve([[num(), num()]], [num(), num()]);
    else if (cmd === 'C') curve([[num(), num()], [num(), num()]], [num(), num()]);
    else if (cmd === 'Z') { curve([], start); }
  }
  return pts;
}
/**
 * Points round a box from (x0, y0) to (x1, y1), about step apart. The brushes round off every
 * corner they are given, so a box given as only its four corners comes out as an oval; with
 * points along each side it stays a box with softly rounded corners.
 */
function boxPts(x0, y0, x1, y1, step = 24) {
  const pts = [], side = (ax, ay, bx, by) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); };
  side(x0, y0, x1, y0); side(x1, y0, x1, y1); side(x1, y1, x0, y1); side(x0, y1, x0, y0);
  return pts;
}
/** The same for any polygon: extra points along each side, so its corners stay corners. */
function polyPts(corners, step = 24) {
  const pts = [];
  corners.forEach(([ax, ay], i) => { const [bx, by] = corners[(i + 1) % corners.length], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); });
  return pts;
}
function pickA(list) { return list[Math.floor(Math.random() * list.length)]; }
/** A band painted along a line of points: from y - up to y + down at each point. */
function band(pts, up, down) {
  return pts.map(([x, y]) => [x, y - up]).concat(pts.slice().reverse().map(([x, y]) => [x, y + down]));
}

const ART = {
  // ---------- Good tiers ----------

  /** Rare: a brilliant-cut sapphire, with light and dark facets and a glint. */
  gem() {
    const a = uid('gem'), shine = uid('shine');
    const facets = [
      ['12,2 48,2 38,16 22,16', '#dbe7ff'], ['12,2 22,16 0,18', '#a8c2ff'], ['48,2 60,18 38,16', '#5f86f0'],
      ['0,18 22,16 30,52', '#4a74ee'], ['22,16 38,16 30,52', '#86a8ff'], ['38,16 60,18 30,52', '#2e55c4'],
      ['22,16 30,26 38,16', '#c3d6ff'], ['0,18 14,22 30,52', '#3d66dc'], ['60,18 46,22 30,52', '#2648ae'],
    ];
    return '<svg viewBox="0 0 60 54"><defs>' + linear(a, [[0, '#9bb8ff'], [1, '#1c3c9a']]) + radial(shine, [[0, '#fff'], [1, 'rgba(255,255,255,0)']]) + '</defs>'
      + '<polygon points="12,2 48,2 60,18 30,52 0,18" fill="url(#' + a + ')"/>'
      + facets.map(([p, c]) => '<polygon points="' + p + '" fill="' + c + '" stroke="rgba(255,255,255,.35)" stroke-width=".5"/>').join('')
      + '<polygon points="12,2 48,2 60,18 30,52 0,18" fill="none" stroke="#e6eeff" stroke-width="1.2"/>'
      + '<ellipse cx="22" cy="8" rx="7" ry="3" fill="url(#' + shine + ')" opacity=".9"/>'
      + '<path d="M44 5 L45 8 L48 9 L45 10 L44 13 L43 10 L40 9 L43 8 Z" fill="#fff"/></svg>';
  },

  /** Prized: a first-place rosette: a pleated gold ring, a medal and two notched ribbons. */
  rosette() {
    const gold = uid('gold'), medal = uid('medal'), rib = uid('rib'), rib2 = uid('rib');
    let pleats = '';
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * 2 * Math.PI, b = ((i + 0.5) / 28) * 2 * Math.PI, c = ((i + 1) / 28) * 2 * Math.PI;
      pleats += '<polygon points="' + r1(30 + Math.cos(a) * 18) + ',' + r1(30 + Math.sin(a) * 18) + ' '
        + r1(30 + Math.cos(b) * 29) + ',' + r1(30 + Math.sin(b) * 29) + ' ' + r1(30 + Math.cos(c) * 18) + ',' + r1(30 + Math.sin(c) * 18)
        + '" fill="' + (i % 2 ? '#c98a12' : '#f2c040') + '"/>';
    }
    return '<svg viewBox="0 0 60 96"><defs>'
      + linear(gold, [[0, '#fff3b0'], [0.5, '#ffcf3f'], [1, '#b37400']], 0, 0, 1, 1)
      + radial(medal, [[0, '#fff8d0'], [0.6, '#ffd23f'], [1, '#c98a12']], 0.35, 0.3, 0.7)
      + linear(rib, [[0, '#e0466a'], [0.5, '#b02848'], [1, '#7a1530']], 0, 0, 1, 0)
      + linear(rib2, [[0, '#7a1530'], [0.5, '#b02848'], [1, '#e0466a']], 0, 0, 1, 0) + '</defs>'
      + '<path d="M18 42 L6 94 L16 86 L26 96 L34 48 Z" fill="url(#' + rib + ')"/>'
      + '<path d="M42 42 L54 94 L44 86 L34 96 L26 48 Z" fill="url(#' + rib2 + ')"/>'
      + '<path d="M14 62 L28 64 M12 74 L26 76" stroke="rgba(255,255,255,.25)" stroke-width="1"/>'
      + pleats
      + '<circle cx="30" cy="30" r="18" fill="url(#' + medal + ')" stroke="#8a5a00" stroke-width="1"/>'
      + '<circle cx="30" cy="30" r="14" fill="none" stroke="#fff6c8" stroke-width=".8" stroke-dasharray="2 1.5"/>'
      + '<text x="30" y="35.5" font-size="14" font-weight="900" text-anchor="middle" fill="#7a4b00" font-family="Georgia, serif">1st</text>'
      + '<path d="M18 22 Q24 14 34 15" stroke="rgba(255,255,255,.8)" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>';
  },

  /** Majestic: a gold fleur-de-lis. */
  fleur() {
    const g = uid('fleur');
    return '<svg viewBox="0 0 100 92"><defs>' + linear(g, [[0, '#fff3b0'], [0.45, '#ffd23f'], [1, '#a8640a']], 0, 0, 1, 1) + '</defs>'
      + '<path d="M50 4 C38 20 36 38 45 52 L40 52 C30 38 12 38 8 52 C6 64 18 70 26 62 C22 72 32 76 40 70 L44 70 L44 77 L32 77 L32 85 L68 85 L68 77 L56 77 L56 70 L60 70 C68 76 78 72 74 62 C82 70 94 64 92 52 C88 38 70 38 60 52 L55 52 C64 38 62 20 50 4 Z" '
      + 'fill="url(#' + g + ')" stroke="#7a4a08" stroke-width="2" stroke-linejoin="round"/>'
      + '<path d="M50 12 C44 24 43 38 48 50" stroke="rgba(255,255,255,.7)" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
  },

  /** Fabled: a storybook castle on a hill: towers with pointed roofs, battlements, flags, a
      gate, and windows lit warm from inside (some flicker). */
  castle() {
    const stone = uid('stone'), roof = uid('roof'), win = uid('win'), hill = uid('hill'), glow = uid('glow');
    const base = 300;
    let back = '', front = '';
    const merlons = (x, w, y) => {
      let s = '';
      for (let mx = x + 2; mx < x + w - 6; mx += 12) s += '<rect x="' + mx + '" y="' + (y - 8) + '" width="7" height="9" fill="url(#' + stone + ')"/>';
      return s;
    };
    const windows = (x, w, top, bottom, step) => {
      let s = '';
      for (let y = top + 22; y < bottom - 26; y += step) {
        const cols = w > 60 ? [x + w * 0.25, x + w * 0.5, x + w * 0.75] : [x + w / 2];
        for (const cx of cols) {
          const lit = Math.random() < 0.7, flicker = lit && Math.random() < 0.6;
          s += '<path' + (flicker ? ' class="lit" style="animation-duration:' + r1(between(0.6, 1.8)) + 's;animation-delay:-' + r1(between(0, 2)) + 's"' : '') + ' d="M' + r1(cx - 4) + ' ' + (y + 13) + ' L' + r1(cx - 4) + ' ' + (y + 4)
            + ' A4 4 0 0 1 ' + r1(cx + 4) + ' ' + (y + 4) + ' L' + r1(cx + 4) + ' ' + (y + 13) + ' Z" fill="' + (lit ? 'url(#' + win + ')' : '#07030c') + '"'
            + (lit ? ' filter="url(#' + glow + ')"' : '') + '/>';
        }
      }
      return s;
    };
    const tower = (x, w, top, roofH, flag) => {
      let s = '<rect x="' + x + '" y="' + top + '" width="' + w + '" height="' + (base - top) + '" fill="url(#' + stone + ')"/>'
        + '<rect x="' + (x + w - 3) + '" y="' + top + '" width="3" height="' + (base - top) + '" fill="rgba(215,205,255,.32)"/>'   // moonlit edge
        + '<rect x="' + (x - 3) + '" y="' + (top - 4) + '" width="' + (w + 6) + '" height="5" fill="#1a1030"/>'
        + '<path d="M' + (x - 5) + ' ' + top + ' L' + (x + w / 2) + ' ' + (top - roofH) + ' L' + (x + w + 5) + ' ' + top + ' Z" fill="url(#' + roof + ')"/>'
        + '<path d="M' + (x + w / 2) + ' ' + (top - roofH) + ' L' + (x + w + 5) + ' ' + top + ' L' + (x + w / 2 + 2) + ' ' + top + ' Z" fill="rgba(215,205,255,.16)"/>'
        + '<path d="M' + (x + w / 2) + ' ' + (top - roofH) + ' L' + (x + w + 5) + ' ' + top + '" stroke="rgba(225,215,255,.45)" stroke-width="1.2"/>'
        + windows(x, w, top, base, 30);
      if (flag) {
        const fx = x + w / 2, fy = top - roofH;
        s += '<line x1="' + fx + '" y1="' + fy + '" x2="' + fx + '" y2="' + (fy - 20) + '" stroke="#2a1a3a" stroke-width="1.5"/>'
          + '<path class="flag" d="M' + fx + ' ' + (fy - 20) + ' q8 -3 16 0 t16 0 l0 9 q-8 3 -16 0 t-16 0 Z" fill="' + flag + '"/>';
      }
      return s;
    };
    back += tower(140, 26, 128, 46, '#5c8dff') + tower(434, 26, 118, 50, '#5c8dff');
    front += '<rect x="90" y="206" width="420" height="' + (base - 206) + '" fill="url(#' + stone + ')"/>' + merlons(90, 420, 206)
      + windows(100, 120, 206, base, 40) + windows(380, 120, 206, base, 40);
    front += tower(80, 40, 150, 64, '#c23b5a') + tower(480, 40, 150, 64, '#c23b5a');
    front += '<rect x="220" y="140" width="160" height="' + (base - 140) + '" fill="url(#' + stone + ')"/>' + merlons(220, 160, 140)
      + windows(220, 160, 140, base - 40, 34);
    front += tower(198, 34, 112, 58, '#ffd23f') + tower(368, 34, 112, 58, '#ffd23f') + tower(275, 50, 78, 72, '#ffd23f');
    front += '<path d="M280 ' + base + ' L280 268 A20 20 0 0 1 320 268 L320 ' + base + ' Z" fill="#2a1608" stroke="#120a1c" stroke-width="3"/>'
      + [286, 293, 300, 307, 314].map(x => '<line x1="' + x + '" y1="252" x2="' + x + '" y2="' + base + '" stroke="#5a3a1a" stroke-width="1.5"/>').join('')
      + '<line x1="282" y1="272" x2="318" y2="272" stroke="#5a3a1a" stroke-width="1.5"/><line x1="282" y1="286" x2="318" y2="286" stroke="#5a3a1a" stroke-width="1.5"/>';
    // Mountains far behind, pale with distance, their moonlit faces to the right; a dark ridge nearer.
    let range = '';
    for (let x = -700; x < 1400; x += between(110, 170)) {
      const w = between(110, 180), py = between(130, 205);
      range += '<path d="M' + r1(x - w) + ' 300 L' + r1(x) + ' ' + r1(py) + ' L' + r1(x + w) + ' 300 Z" fill="#2a2150"/>'
        + '<path d="M' + r1(x) + ' ' + r1(py) + ' L' + r1(x + w) + ' 300 L' + r1(x + w * 0.15) + ' 300 Z" fill="rgba(200,190,255,.13)"/>'
        + '<path d="M' + r1(x) + ' ' + r1(py) + ' L' + r1(x + w * 0.22) + ' ' + r1(py + 26) + ' L' + r1(x + w * 0.06) + ' ' + r1(py + 20) + ' L' + r1(x - w * 0.12) + ' ' + r1(py + 24) + ' Z" fill="rgba(230,225,255,.35)"/>';
    }
    const ridge = '<path d="M-1400 300 L-1400 262 Q-500 240 -60 258 Q40 236 120 252 Q300 226 480 250 Q560 238 660 256 Q1100 244 2000 262 L2000 300 Z" fill="#150d28"/>';
    const hillPath = '<path d="M-1400 340 L-1400 306 Q-700 296 0 304 Q80 290 160 298 Q240 286 300 296 Q380 284 450 298 Q530 288 600 302 Q1300 296 2000 306 L2000 340 Z" fill="url(#' + hill + ')"/>'
      + '<path d="M286 300 Q300 320 280 340 L320 340 Q300 320 314 300 Z" fill="#2a1a12"/>';
    return '<svg viewBox="0 0 600 340" preserveAspectRatio="xMidYMax meet" overflow="visible"><defs>'
      + linear(stone, [[0, '#0d0718'], [0.55, '#1d1235'], [1, '#3a2a62']], 0, 0, 1, 0)   // the moon is up to the right
      + linear(roof, [[0, '#160c26'], [1, '#4a2a6e']], 0, 0, 1, 1)
      + radial(win, [[0, '#fff6c0'], [0.5, '#ffc04a'], [1, '#c2641a']], 0.5, 0.6, 0.7)
      + '<linearGradient id="' + hill + '" gradientUnits="userSpaceOnUse" x1="0" y1="290" x2="0" y2="340"><stop offset="0" stop-color="#140c22"/><stop offset="1" stop-color="#05030a"/></linearGradient>' + glowFilter(glow, 2.5) + '</defs>'
      + '<g opacity=".55">' + range + '</g>' + ridge + '<g opacity=".75">' + back + '</g>' + front + hillPath + '</svg>';
  },

  /** Enchanted: a forest tree: roots, a twisting trunk, branches, a deep layered canopy, hanging
      vines with glowing beads, and glowing mushrooms at its foot. */
  tree() {
    const bark = uid('bark'), leaf = uid('leaf'), leafBack = uid('leafb'), inner = uid('inner'), cap = uid('cap'), glow = uid('glow');
    let canopy = '', light = '', vines = '', shrooms = '';
    // The canopy in two layers of leafy clumps: the back ones darker, the front ones lit from below
    // by the forest's glow. Each clump has small leaves round its edge, so the outline is ragged.
    const clump = (cx, cy, r, fill) => {
      let c = '<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(r) + '" fill="' + fill + '"/>';
      for (let k = 0; k < 6; k++) {
        const a = between(0, 2 * Math.PI), lx = cx + Math.cos(a) * r * 0.95, ly = cy + Math.sin(a) * r * 0.95;
        c += '<ellipse cx="' + r1(lx) + '" cy="' + r1(ly) + '" rx="' + r1(r * 0.32) + '" ry="' + r1(r * 0.16) + '" transform="rotate(' + r1(a * 57.3) + ' ' + r1(lx) + ' ' + r1(ly) + ')" fill="' + fill + '"/>';
      }
      return c;
    };
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * 2 * Math.PI, d = Math.sqrt(Math.random());
      canopy += clump(110 + Math.cos(a) * d * 100 + 8, 142 + Math.sin(a) * d * 108 - 6, between(30, 50), 'url(#' + leafBack + ')');
    }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 2 * Math.PI, d = Math.sqrt(Math.random());
      canopy += clump(110 + Math.cos(a) * d * 92, 152 + Math.sin(a) * d * 104, between(26, 44), 'url(#' + leaf + ')');
    }
    for (let i = 0; i < 7; i++) {
      light += '<circle cx="' + r1(between(40, 180)) + '" cy="' + r1(between(90, 220)) + '" r="' + r1(between(26, 46)) + '" fill="url(#' + inner + ')"/>';
    }
    for (let i = 0; i < 5; i++) {
      const x = between(40, 180), y = between(170, 220), len = between(60, 130);
      vines += '<path d="M' + r1(x) + ' ' + r1(y) + ' q' + r1(between(-10, 10)) + ' ' + r1(len / 2) + ' ' + r1(between(-6, 6)) + ' ' + r1(len) + '" stroke="#0e2a1a" stroke-width="2" fill="none"/>';
      for (let b = 1; b <= 3; b++) vines += '<circle cx="' + r1(x + between(-4, 4)) + '" cy="' + r1(y + (len * b) / 3.3) + '" r="2.2" fill="#ff9fe0" filter="url(#' + glow + ')"/>';
    }
    for (const [x, s] of [[70, 1], [84, 0.7], [150, 0.9], [164, 0.6], [40, 0.55]]) {
      const y = 436;
      shrooms += '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">'
        + '<path d="M-3 0 Q-4 -12 -2 -18 L2 -18 Q4 -12 3 0 Z" fill="#e8d8f0"/>'
        + '<path d="M-14 -16 Q0 -34 14 -16 Z" fill="url(#' + cap + ')" filter="url(#' + glow + ')"/>'
        + '<circle cx="-5" cy="-21" r="1.6" fill="#fff"/><circle cx="4" cy="-24" r="1.2" fill="#fff"/></g>';
    }
    return '<svg viewBox="0 0 220 440" preserveAspectRatio="xMidYMax meet"><defs>'
      + linear(bark, [[0, '#0a1a12'], [0.5, '#13281c'], [1, '#050c08']], 0, 0, 1, 0)
      + radial(leaf, [[0, '#3f9a6a'], [0.4, '#1a4e33'], [1, '#07160e']], 0.5, 0.9, 0.95)
      + radial(leafBack, [[0, '#164030'], [1, '#040c08']], 0.5, 0.9, 0.95)
      + radial(inner, [[0, 'rgba(160,255,190,.4)'], [0.5, 'rgba(255,140,220,.14)'], [1, 'rgba(255,140,220,0)']])
      + radial(cap, [[0, '#ffd6f2'], [0.6, '#ff6bd6'], [1, '#a0207a']], 0.4, 0.3, 0.8) + glowFilter(glow, 2) + '</defs>'
      + '<path d="M94 440 C98 400 90 360 98 318 C102 288 92 258 100 226 L120 226 C126 258 116 290 122 320 C128 362 124 402 128 440 Z" fill="url(#' + bark + ')"/>'
      + '<path d="M94 440 C78 430 60 434 42 440 Z M128 440 C146 428 164 432 182 440 Z" fill="#06100a"/>'
      + '<path d="M104 246 C80 226 58 226 36 206 M116 262 C142 240 164 238 186 216 M108 230 C100 206 88 194 76 176 M114 232 C124 204 140 192 150 172" '
      + 'stroke="#0a1a12" stroke-width="8" stroke-linecap="round" fill="none"/>'
      + canopy + '<g style="mix-blend-mode:screen">' + light + '</g>'
      + vines + shrooms + '</svg>';
  },

  /** Exalted and Mythic: an angel's wing, root on the right, made of three rows of shaded
      feathers (long flight feathers, then coverts, then small coverts) under a curved arm. */
  wing(tip = '#e9d3a4') {
    const g = uid('feather'), g2 = uid('covert');
    const at = t => [(1 - t) ** 2 * 330 + 2 * (1 - t) * t * 240 + t * t * 150, (1 - t) ** 2 * 70 + t * t * 20];
    const feather = (t, len, w, ang, fill) => {
      const [x, y] = at(t);
      return '<g transform="translate(' + r1(x) + ' ' + r1(y) + ') rotate(' + r1(ang) + ')">'
        + '<path d="M0 0 C' + r1(len * 0.3) + ' ' + -w + ' ' + r1(len * 0.8) + ' ' + r1(-w * 0.55) + ' ' + len + ' 0 C' + r1(len * 0.8) + ' ' + r1(w * 0.55) + ' '
        + r1(len * 0.3) + ' ' + w + ' 0 0 Z" fill="url(#' + fill + ')" stroke="rgba(150,110,60,.45)" stroke-width=".8"/>'
        + '<path d="M2 0 L' + r1(len * 0.93) + ' 0" stroke="rgba(170,130,80,.5)" stroke-width=".8"/></g>';
    };
    let s = '';
    for (let i = 15; i >= 0; i--) { const t = i / 15; s += feather(t, r1(95 + 55 * t), 11, 90 + 55 * t, g); }
    for (let i = 12; i >= 0; i--) { const t = (i / 12) * 0.97; s += feather(t, r1(55 + 22 * t), 10, 92 + 50 * t, g2); }
    for (let i = 10; i >= 0; i--) { const t = (i / 10) * 0.95; s += feather(t, 26, 9, 95 + 45 * t, g2); }
    return '<svg viewBox="0 0 345 180"><defs>'
      + linear(g, [[0, '#ffffff'], [0.55, '#fff4e0'], [1, tip]], 0, 0, 1, 0)
      + linear(g2, [[0, '#fffdf8'], [1, '#f3e4c6']], 0, 0, 1, 0) + '</defs>' + s
      + '<path d="M330 70 Q240 0 150 20" fill="none" stroke="#fffaf0" stroke-width="7" stroke-linecap="round"/>'
      + '<path d="M330 66 Q240 -4 152 16" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="2" stroke-linecap="round"/></svg>';
  },
  /** Where a wing's root sits in its picture, and the picture's size, for lining up wings. */
  WING: { w: 345, h: 180, x: 330, y: 70 },

  /** Legendary: a dragon in flight, facing left, drawn as one long S-shaped body (head, neck,
      back and a whip-like tail in a single outline, so there are no seams), lit from below by
      its own fire. Belly plates run along the underside, spines along the back, the legs are
      tucked back as it flies, and two wide swept-back wings have scalloped membranes between
      their finger bones (they flap: class dwing). The mouth is at (18, 78); the picture's
      viewBox starts at (0, -64) and is 490 wide. */
  dragon() {
    const body = uid('body'), belly = uid('belly'), wing = uid('wing'), wingFar = uid('wing'), scales = uid('scales'),
          glow = uid('glow'), horn = uid('horn'), clip = uid('clip'), under = uid('under'), shade = uid('shade'),
          wingLit = uid('wlit'), mouth = uid('mouth'), headClip = uid('hclip'), midClip = uid('mclip'), tailClip = uid('tclip');
    // The top of the body (neck, back, tail) as cubic curves, so the spines can follow it.
    const top = [[[82, 58], [100, 64], [112, 84], [146, 92]], [[146, 92], [186, 82], [232, 86], [266, 104]],
                 [[266, 104], [304, 124], [344, 146], [384, 136]], [[384, 136], [414, 128], [434, 108], [456, 100]]];
    const outline = 'M16 72 C20 62 34 56 50 54 C62 50 74 52 82 58 '
      + top.map(([, a, b, c]) => 'C' + a + ' ' + b + ' ' + c).join(' ')
      + ' L452 110 C432 120 414 150 382 156 C340 164 300 150 266 146 C232 166 180 166 148 146 C122 132 104 106 84 92'
      + ' C74 96 62 98 56 94 L22 80 Z';
    const bez = ([p0, p1, p2, p3], t) => [0, 1].map(k => (1 - t) ** 3 * p0[k] + 3 * (1 - t) ** 2 * t * p1[k] + 3 * (1 - t) * t * t * p2[k] + t ** 3 * p3[k]);
    let spines = '', n = 0;
    top.forEach((seg, si) => {
      for (let t = 0.1; t < 1; t += 0.2) {
        const [x, y] = bez(seg, t), [x2, y2] = bez(seg, t + 0.02);
        const len = Math.hypot(x2 - x, y2 - y), nx = (y2 - y) / len, ny = -(x2 - x) / len;   // pointing up and out
        const h = Math.max(4, 15 - n * 0.6), w = Math.max(3, 7 - n * 0.2);
        spines += '<path d="M' + r1(x - (x2 - x) / len * w) + ' ' + r1(y - (y2 - y) / len * w) + ' L' + r1(x + nx * h + (x2 - x) / len * 4) + ' '
          + r1(y + ny * h + (y2 - y) / len * 4) + ' L' + r1(x + (x2 - x) / len * w) + ' ' + r1(y + (y2 - y) / len * w) + ' Z"/>';
        n++;
      }
    });
    // The belly plates: a pale band along the underside (clipped to the body), crossed by lines.
    const plates = 'M92 104 C108 120 124 140 150 152 C190 170 232 164 266 154 C304 162 344 170 386 162 C416 154 436 126 456 108';
    // Teeth one by one: the top row points down, the bottom row up.
    let teethTop = '', teethBottom = '';
    for (let i = 0; i < 7; i++) teethTop += '<path d="M' + r1(25 + i * 4.6) + ' ' + r1(81 + i * 1.05) + ' l1.7 4.2 l1.7 -4.2 Z"/>';
    for (let i = 0; i < 5; i++) teethBottom += '<path d="M' + r1(28 + i * 5) + ' ' + r1(93 + i * 0.9) + ' l1.6 -3.8 l1.6 3.8 Z"/>';
    // A wing: an arm up to the wrist, three long fingers fanning back, and a membrane whose edge
    // curves in between the fingertips.
    const wingSvg = (fill, cls, dx, dy, k) => {
      const P = ([x, y]) => r1(168 + (x - 168) * k + dx) + ' ' + r1(106 + (y - 106) * k + dy - 16);
      const wrist = [250, 10], tips = [[322, -8], [372, 30], [374, 78]];
      const d = 'M' + P([166, 108]) + ' C' + P([182, 70]) + ' ' + P([190, 50]) + ' ' + P([204, 38]) + ' C' + P([220, 26]) + ' ' + P([236, 16]) + ' ' + P(wrist)
        + ' L' + P(tips[0]) + ' Q' + P([322, 22]) + ' ' + P(tips[1]) + ' Q' + P([340, 52]) + ' ' + P(tips[2]) + ' Q' + P([304, 86]) + ' ' + P([262, 124]) + ' Z';
      const bones = 'M' + P([166, 108]) + ' Q' + P([186, 56]) + ' ' + P(wrist) + tips.map(t => ' M' + P(wrist) + ' L' + P(t)).join('');
      return '<g class="' + cls + '"><path d="' + d + '" fill="url(#' + fill + ')" stroke="#ff8a4a" stroke-opacity=".45" stroke-width="1.2"/>'
        + '<path class="dlit" d="' + d + '" fill="url(#' + wingLit + ')"/>'
        + '<path d="' + bones + '" stroke="#2a0804" stroke-width="' + r1(4 * k) + '" stroke-linecap="round" fill="none"/>'
        + '<path d="' + bones + '" stroke="rgba(255,160,100,.35)" stroke-width="1" fill="none"/>'
        + '<path d="M' + P(wrist) + ' l' + r1(-6 * k) + ' ' + r1(-12 * k) + ' l' + r1(10 * k) + ' ' + r1(6 * k) + ' Z" fill="#efe0c8"/></g>';
    };
    // A leg tucked back: thigh, shin swept towards the tail, and three pale claws.
    const leg = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">'
      + '<path d="M-18 -10 C-4 -18 16 -12 22 2 C26 12 30 18 40 22 C44 24 46 28 44 32 C30 34 14 30 4 20 C-6 12 -16 6 -18 -10 Z" fill="url(#' + body + ')" stroke="#ff7a3a" stroke-opacity=".4"/>'
      + '<path d="M-10 -4 C0 -8 12 -2 14 8" stroke="rgba(255,190,120,.35)" stroke-width="2" fill="none" stroke-linecap="round"/>'
      + '<path d="M42 22 q8 -6 12 -4 M45 27 q8 0 11 3 M42 32 q6 4 7 8" stroke="#f4e8d0" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>';
    // The body is drawn three times, each copy clipped to one part: the middle stays put, while
    // the head (with the neck) and the tail turn about their joints. The copies overlap a little
    // at each joint, so the seams stay hidden as they move.
    const bodyArt = '<g fill="#5a1508" stroke="#ff8a4a" stroke-opacity=".45" stroke-width=".8">' + spines + '</g>'
      + '<path d="' + outline + '" fill="url(#' + body + ')"/>'
      + '<g clip-path="url(#' + clip + ')"><path d="' + outline + '" fill="url(#' + scales + ')"/>'
      + '<path d="' + plates + '" stroke="url(#' + belly + ')" stroke-width="20" fill="none"/>'
      + '<path d="' + plates + '" stroke="#7a3010" stroke-width="20" stroke-dasharray="1.4 8" fill="none" opacity=".5"/>'
      + '<path d="' + outline + '" fill="url(#' + shade + ')"/>'                  // the back, away from the fire, in shadow
      + '<path class="dlit" d="' + outline + '" fill="url(#' + under + ')"/></g>' // the underside lit by the fire below
      + '<path d="' + outline + '" fill="none" stroke="#ff8a4a" stroke-opacity=".6" stroke-width="1.3"/>';
    const part = (id, x1, x2) => '<clipPath id="' + id + '"><rect x="' + x1 + '" y="-80" width="' + (x2 - x1) + '" height="300"/></clipPath>';
    return '<svg viewBox="0 -64 490 260"><defs>'
      + linear(body, [[0, '#5a1508'], [0.45, '#8a2a10'], [1, '#d8601e']])
      + linear(belly, [[0, '#f2c27a'], [1, '#c2702e']])
      + linear(under, [[0, 'rgba(255,170,60,0)'], [0.5, 'rgba(255,150,50,0)'], [1, 'rgba(255,200,100,.9)']])
      + linear(shade, [[0, 'rgba(12,0,0,.6)'], [0.45, 'rgba(12,0,0,0)']])
      + linear(wingLit, [[0, 'rgba(255,150,50,0)'], [0.55, 'rgba(255,150,50,.05)'], [1, 'rgba(255,190,90,.75)']])
      + radial(mouth, [[0, '#ffffff'], [0.35, '#ffe08a'], [0.7, '#ff7a1a'], [1, '#c22a00']], 0.2, 0.45, 0.9)
      + radial(wing, [[0, '#d84a20'], [0.55, '#7a1c0a'], [1, '#3a0804']], 0.15, 0.9, 1.1)
      + radial(wingFar, [[0, '#6a1608'], [1, '#1e0402']], 0.15, 0.9, 1.1)
      + linear(horn, [[0, '#f4e8d0'], [1, '#7a6a50']], 0, 0, 1, 0)
      + '<pattern id="' + scales + '" width="8" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 Q4 0 8 6" fill="none" stroke="rgba(255,170,110,.25)" stroke-width="1"/></pattern>'
      + '<clipPath id="' + clip + '"><path d="' + outline + '"/></clipPath>'
      + part(headClip, -20, 96) + part(midClip, 74, 392) + part(tailClip, 378, 500) + glowFilter(glow, 2.5) + '</defs>'
      + wingSvg(wingFar, 'dwing far', -30, 2, 1.2)
      + leg(270, 146, 1.1)
      + '<g clip-path="url(#' + midClip + ')">' + bodyArt + '</g>'
      + '<g class="dtail"><path d="M454 104 L478 88 L472 106 L486 118 L456 112 Z" fill="#6a1a0a" stroke="#ff7a3a" stroke-opacity=".5"/>'
      + '<g clip-path="url(#' + tailClip + ')">' + bodyArt + '</g></g>'
      + leg(156, 148, 1.3)
      // The head: swept-back horns, a brow ridge over a glowing slit eye, a nostril, cheek spikes,
      // and a jaw full of teeth that opens on a mouth full of fire.
      + '<g class="dhead"><g clip-path="url(#' + headClip + ')">' + bodyArt + '</g>'
      + '<path d="M62 56 C78 40 98 30 122 28 C102 38 88 48 80 62 Z M52 56 C62 42 76 34 94 34 C80 42 70 50 66 62 Z" fill="url(#' + horn + ')" stroke="#5a4a34" stroke-width=".6"/>'
      + '<path d="M80 74 L100 70 L88 80 L104 84 L86 88 Z" fill="#5a1508" stroke="#ff8a4a" stroke-opacity=".5" stroke-width=".8"/>'
      + '<path class="dmouth" d="M24 78 L68 90 L18 108 Z" fill="url(#' + mouth + ')" filter="url(#' + glow + ')"/>'
      + '<g class="djaw"><path d="M22 80 L56 88 C60 94 68 98 76 96 L72 104 C58 108 38 102 20 90 Z" fill="#3a0a04" stroke="#ff8a4a" stroke-opacity=".55"/>'
      + '<g fill="#f4e8d0">' + teethBottom + '</g></g>'
      + '<g fill="#f4e8d0">' + teethTop + '</g>'
      + '<path d="M38 60 C46 56 58 56 66 60" stroke="#2a0602" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
      + '<ellipse cx="56" cy="65" rx="5" ry="2.8" fill="#ffd23f" filter="url(#' + glow + ')"/><ellipse cx="56" cy="65" rx="1.1" ry="2.5" fill="#2a0602"/>'
      + '<path d="M23 67 q3 -2 6 0" stroke="#1a0402" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>'
      + wingSvg(wing, 'dwing', 0, 0, 1.35) + '</svg>';
  },

  /** Legendary: a jewelled crown over a red velvet cap: five points, pearls and three stones. */
  crown() {
    const gold = uid('gold'), velvet = uid('velvet'), ruby = uid('ruby');
    let pearls = '';
    for (let x = 12; x <= 108; x += 8) pearls += '<circle cx="' + x + '" cy="63" r="2" fill="#fff8e8" stroke="#c9b48a" stroke-width=".4"/>';
    return '<svg viewBox="0 0 120 90"><defs>'
      + linear(gold, [[0, '#fff3b0'], [0.3, '#ffd23f'], [0.7, '#e09a1a'], [1, '#8a5a0a']])
      + linear(velvet, [[0, '#c01a3a'], [1, '#4a0414']]) + radial(ruby, [[0, '#ffb0c0'], [0.5, '#e01a4a'], [1, '#6a0018']], 0.35, 0.3, 0.7) + '</defs>'
      + '<path d="M22 64 C24 32 96 32 98 64 Z" fill="url(#' + velvet + ')"/>'
      + '<path d="M8 76 L12 30 L30 56 L37 18 L52 54 L60 6 L68 54 L83 18 L90 56 L108 30 L112 76 Z" fill="url(#' + gold + ')" stroke="#7a4a08" stroke-width="1.5" stroke-linejoin="round"/>'
      + '<path d="M12 32 L14 70 M37 20 L40 60 M60 9 L60 58" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/>'
      + [[12, 28], [37, 16], [83, 16], [108, 28]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="4.5" fill="url(#' + gold + ')" stroke="#7a4a08"/><circle cx="' + (x - 1.5) + '" cy="' + (y - 1.5) + '" r="1.3" fill="#fff"/>').join('')
      + '<path d="M60 -2 L60 12 M54 4 L66 4" stroke="#ffd23f" stroke-width="3" stroke-linecap="round"/>'
      + '<rect x="6" y="64" width="108" height="16" rx="3" fill="url(#' + gold + ')" stroke="#7a4a08" stroke-width="1.5"/>' + pearls
      + '<ellipse cx="60" cy="72" rx="7" ry="5" fill="url(#' + ruby + ')" stroke="#7a4a08"/>'
      + '<rect x="27" y="68" width="9" height="8" rx="1.5" fill="#3a6aff" stroke="#7a4a08" transform="rotate(45 31.5 72)"/>'
      + '<rect x="84" y="68" width="9" height="8" rx="1.5" fill="#2fc46a" stroke="#7a4a08" transform="rotate(45 88.5 72)"/>'
      + '<circle cx="57.5" cy="70" r="1.5" fill="#fff" opacity=".8"/></svg>';
  },

  /** Titanic: one Ionic column: a capital with scrolled volutes, a fluted shaft (CSS), a base. */
  column() {
    const stone = uid('stone');
    const volute = x => '<circle cx="' + x + '" cy="30" r="14" fill="url(#' + stone + ')" stroke="#3a3328" stroke-width="2"/>'
      + '<circle cx="' + x + '" cy="30" r="9" fill="none" stroke="#3a3328" stroke-width="1.6"/><circle cx="' + x + '" cy="30" r="4" fill="none" stroke="#3a3328" stroke-width="1.4"/>'
      + '<circle cx="' + x + '" cy="30" r="1.5" fill="#3a3328"/>';
    return '<svg class="cap" viewBox="0 0 140 50" preserveAspectRatio="none"><defs>' + linear(stone, [[0, '#d8ccb0'], [0.5, '#a89c86'], [1, '#6e6555']], 0, 0, 1, 0) + '</defs>'
      + '<rect x="2" y="2" width="136" height="12" fill="url(#' + stone + ')" stroke="#3a3328" stroke-width="1.5"/>'
      + '<path d="M18 14 L122 14 Q120 34 70 40 Q20 34 18 14 Z" fill="url(#' + stone + ')" stroke="#3a3328" stroke-width="1.5"/>'
      + '<path d="M40 20 Q70 34 100 20" fill="none" stroke="#5a5144" stroke-width="1.2" stroke-dasharray="4 3"/>'
      + volute(20) + volute(120) + '<rect x="24" y="42" width="92" height="8" fill="url(#' + stone + ')" stroke="#3a3328" stroke-width="1.2"/></svg>'
      + '<div class="shaft"></div>'
      + '<svg class="foot" viewBox="0 0 140 34" preserveAspectRatio="none"><defs>' + linear(stone + 'f', [[0, '#d8ccb0'], [0.5, '#a89c86'], [1, '#6e6555']], 0, 0, 1, 0) + '</defs>'
      + '<rect x="22" y="0" width="96" height="8" rx="4" fill="url(#' + stone + 'f)" stroke="#3a3328"/><rect x="14" y="8" width="112" height="10" rx="5" fill="url(#' + stone + 'f)" stroke="#3a3328"/>'
      + '<rect x="6" y="18" width="128" height="16" fill="url(#' + stone + 'f)" stroke="#3a3328"/></svg>';
  },

  /** Titanic: the colossal stone tablet, w by h pixels: a chiselled border, inscriptions in
      Greek along the top and bottom, cracks and weathering. */
  slab(w, h) {
    const face = uid('face'), cut = uid('cut'), mottle = uid('mottle'), light = uid('light'), clip = uid('clip');
    const b = 16;   // how wide the bevelled edge is
    let cracks = '';
    for (let i = 0; i < 5; i++) {
      const x = between(w * 0.1, w * 0.9), y = i % 2 ? 0 : h;
      const d = jagged(x, y, x + between(-80, 80), y + (y ? -1 : 1) * between(h * 0.15, h * 0.35), 7, 14).d;
      cracks += '<path d="' + d + '" stroke="rgba(255,240,210,.2)" stroke-width="1.5" fill="none" transform="translate(1.5 1.5)"/>'
        + '<path d="' + d + '" stroke="#221d16" stroke-width="2.4" fill="none"/>';
    }
    const line = 'ΚΡΟΝΟΣ · ΑΤΛΑΣ · ΥΠΕΡΙΩΝ · ΩΚΕΑΝΟΣ · ΘΕΙΑ · ΡΕΑ · ΜΝΗΜΟΣΥΝΗ';
    // textLength squeezes or stretches the line to fit exactly between the borders.
    const fs = Math.min(30, w / 24);
    const text = (y, fill) => '<text x="' + (w / 2) + '" y="' + r1(y) + '" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="' + r1(fs)
      + '" textLength="' + r1(w - 2 * b - 90) + '" lengthAdjust="spacingAndGlyphs" fill="' + fill + '">' + line + '</text>';
    // Each line is cut into a smooth recessed band, so the mottled stone doesn't break it up: the
    // band's top edge is in shadow and its bottom edge catches the light. The letters are cut deep:
    // dark inside, with a bright lit edge below.
    const inscribe = y => {
      const x = b + 30, bw = w - 2 * b - 60, top = y - fs * 1.2, bh = fs * 1.85;
      return '<rect x="' + r1(x) + '" y="' + r1(top) + '" width="' + r1(bw) + '" height="' + r1(bh) + '" rx="4" fill="#b4a990" opacity=".6"/>'
        + '<path d="M' + r1(x + 4) + ' ' + r1(top + 1.5) + ' H' + r1(x + bw - 4) + '" stroke="rgba(30,24,16,.55)" stroke-width="3"/>'
        + '<path d="M' + r1(x + 4) + ' ' + r1(top + bh - 1) + ' H' + r1(x + bw - 4) + '" stroke="rgba(255,246,225,.45)" stroke-width="2"/>'
        + text(y + 1.8, 'rgba(255,248,230,.7)') + text(y, '#17130d');
    };
    const W = r1(w), H = r1(h);
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="100%"><defs>'
      + radial(face, [[0, '#a2978a'], [0.7, '#6e6556'], [1, '#4a4236']], 0.35, 0.25, 0.95)
      + linear(light, [[0, 'rgba(255,244,220,.2)'], [0.45, 'rgba(255,244,220,0)'], [1, 'rgba(0,0,0,.3)']], 0, 0, 1, 1)
      + filterNoise(cut)
      // Big soft blotches of lighter and darker stone.
      + '<filter id="' + mottle + '"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="' + Math.floor(between(1, 99)) + '"/>'
      + '<feColorMatrix type="matrix" values="0 0 0 0 .16  0 0 0 0 .14  0 0 0 0 .11  0 0 0 -1.6 1.05"/></filter>'
      + '<clipPath id="' + clip + '"><rect width="' + W + '" height="' + H + '" rx="14"/></clipPath></defs>'
      + '<g clip-path="url(#' + clip + ')">'
      + '<rect width="' + W + '" height="' + H + '" fill="url(#' + face + ')"/>'
      + '<rect width="' + W + '" height="' + H + '" filter="url(#' + mottle + ')" opacity=".55"/>'
      + '<rect width="' + W + '" height="' + H + '" filter="url(#' + cut + ')" opacity=".4"/>'
      + '<rect width="' + W + '" height="' + H + '" fill="url(#' + light + ')"/>'
      // The bevel: the top and left faces catch the light, the bottom and right fall into shadow.
      + '<path d="M0 0 L' + W + ' 0 L' + r1(w - b) + ' ' + b + ' L' + b + ' ' + b + ' Z" fill="rgba(255,244,220,.26)"/>'
      + '<path d="M0 0 L' + b + ' ' + b + ' L' + b + ' ' + r1(h - b) + ' L0 ' + H + ' Z" fill="rgba(255,244,220,.13)"/>'
      + '<path d="M0 ' + H + ' L' + b + ' ' + r1(h - b) + ' L' + r1(w - b) + ' ' + r1(h - b) + ' L' + W + ' ' + H + ' Z" fill="rgba(0,0,0,.38)"/>'
      + '<path d="M' + W + ' 0 L' + W + ' ' + H + ' L' + r1(w - b) + ' ' + r1(h - b) + ' L' + r1(w - b) + ' ' + b + ' Z" fill="rgba(0,0,0,.26)"/></g>'
      // A chiselled frame: a dark groove with a lit lower edge.
      + '<rect x="' + (b + 12) + '" y="' + (b + 12) + '" width="' + r1(w - 2 * b - 24) + '" height="' + r1(h - 2 * b - 24) + '" rx="8" fill="none" stroke="#2a241b" stroke-width="4"/>'
      + '<rect x="' + (b + 14) + '" y="' + (b + 14) + '" width="' + r1(w - 2 * b - 24) + '" height="' + r1(h - 2 * b - 24) + '" rx="8" fill="none" stroke="rgba(255,240,210,.18)" stroke-width="2"/>'
      + inscribe(b + 58) + inscribe(h - b - 40) + cracks + '</svg>';
  },

  /** Storied: an open book, w by h pixels: a leather cover with gold corners, stacked page
      edges, two pages shaded towards the spine, lines of writing and an illuminated letter. */
  book(w, h) {
    const leather = uid('leather'), pageL = uid('page'), pageR = uid('page');
    const pw = (w - 40) / 2, top = 18, ph = h - 36;
    let lines = '';
    for (const left of [true, false]) {
      const x0 = left ? 20 + pw * 0.12 : w / 2 + pw * 0.1;
      for (let y = top + 34; y < top + ph - 24; y += 13) {
        const indent = left && y < top + 80 ? 46 : 0;
        lines += '<rect x="' + r1(x0 + indent) + '" y="' + y + '" width="' + r1(pw * between(0.62, 0.78) - indent) + '" height="3" rx="1.5" fill="rgba(70,45,20,.32)"/>';
      }
    }
    const corner = (x, y, sx, sy) => '<path transform="translate(' + x + ' ' + y + ') scale(' + sx + ' ' + sy + ')" d="M0 0 L34 0 Q22 6 18 18 Q6 22 0 34 Z" fill="#e0b84a" stroke="#7a5a10"/>';
    return '<svg viewBox="0 0 ' + r1(w) + ' ' + r1(h) + '" width="100%" height="100%"><defs>'
      + linear(leather, [[0, '#6a3a1a'], [1, '#2e1608']])
      + linear(pageL, [[0, '#efe2c0'], [0.8, '#f8eed6'], [1, '#c8b488']], 0, 0, 1, 0)
      + linear(pageR, [[0, '#c8b488'], [0.2, '#f8eed6'], [1, '#efe2c0']], 0, 0, 1, 0) + '</defs>'
      + '<rect x="0" y="0" width="' + r1(w) + '" height="' + r1(h) + '" rx="14" fill="url(#' + leather + ')" stroke="#1a0c04" stroke-width="2"/>'
      + corner(4, 4, 1, 1) + corner(w - 4, 4, -1, 1) + corner(4, h - 4, 1, -1) + corner(w - 4, h - 4, -1, -1)
      + [0, 3, 6].map(o => '<rect x="' + (14 + o) + '" y="' + (top - 4 + o / 2) + '" width="' + r1(w - 28 - o * 2) + '" height="' + r1(ph + 8 - o) + '" rx="4" fill="#d8c8a0" stroke="#a8946a" stroke-width=".8"/>').join('')
      + '<rect x="20" y="' + top + '" width="' + r1(pw) + '" height="' + r1(ph) + '" fill="url(#' + pageL + ')"/>'
      + '<rect x="' + r1(w / 2) + '" y="' + top + '" width="' + r1(pw) + '" height="' + r1(ph) + '" fill="url(#' + pageR + ')"/>'
      + '<rect x="' + r1(20 + pw * 0.12) + '" y="' + (top + 30) + '" width="38" height="44" rx="3" fill="#8a1530" stroke="#e0b84a" stroke-width="2"/>'
      + '<text x="' + r1(20 + pw * 0.12 + 19) + '" y="' + (top + 64) + '" text-anchor="middle" font-family="Georgia, serif" font-size="34" font-weight="700" fill="#ffd86b">O</text>'
      + lines + '<line x1="' + r1(w / 2) + '" y1="' + top + '" x2="' + r1(w / 2) + '" y2="' + r1(top + ph) + '" stroke="rgba(80,50,20,.5)" stroke-width="2"/></svg>';
  },

  /** Storied: a quill pen. */
  quill() {
    const g = uid('quill');
    return '<svg viewBox="0 0 40 40"><defs>' + linear(g, [[0, '#ffffff'], [1, '#d8c8a8']], 0, 0, 1, 1) + '</defs>'
      + '<path d="M38 2 C26 4 14 14 8 28 L12 30 C20 18 30 10 38 2 Z" fill="url(#' + g + ')" stroke="#8a7a5a" stroke-width=".8"/>'
      + '<path d="M36 4 L10 29" stroke="#8a7a5a" stroke-width=".8"/>'
      + '<path d="M8 28 L4 37 L12 30 Z" fill="#2a1a08"/></svg>';
  },

  /** Fabled: a tiny fairy: a glowing figure with four see-through wings that flutter. */
  fairy() {
    const body = uid('fairy'), glow = uid('glow');
    return '<svg viewBox="-20 -20 40 40"><defs>' + radial(body, [[0, '#ffffff'], [0.5, '#fff3c8'], [1, 'rgba(255,200,240,0)']]) + glowFilter(glow, 1.5) + '</defs>'
      + '<circle r="16" fill="url(#' + body + ')" opacity=".7"/>'
      + '<g class="fwings"><ellipse cx="-8" cy="-6" rx="8" ry="5" fill="rgba(210,235,255,.6)" stroke="rgba(255,255,255,.8)" stroke-width=".5" transform="rotate(-30 -8 -6)"/>'
      + '<ellipse cx="8" cy="-6" rx="8" ry="5" fill="rgba(210,235,255,.6)" stroke="rgba(255,255,255,.8)" stroke-width=".5" transform="rotate(30 8 -6)"/>'
      + '<ellipse cx="-6" cy="3" rx="5" ry="3" fill="rgba(255,210,240,.55)" transform="rotate(25 -6 3)"/><ellipse cx="6" cy="3" rx="5" ry="3" fill="rgba(255,210,240,.55)" transform="rotate(-25 6 3)"/></g>'
      + '<g filter="url(#' + glow + ')" fill="#fff"><circle cx="0" cy="-6" r="2.4"/><path d="M-2 -3 L2 -3 L4 7 L-4 7 Z"/></g></svg>';
  },

  /** Celestial: a full moon with craters, seas and a soft shadow on one side. */
  moon() {
    const g = uid('moon'), shade = uid('shade');
    const craters = [[38, 34, 9], [62, 52, 6], [44, 66, 7], [66, 30, 4], [30, 54, 4], [56, 74, 3.5], [72, 64, 3]]
      .map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="rgba(140,130,110,.35)" stroke="rgba(255,250,235,.35)" stroke-width=".8"/>').join('');
    return '<svg viewBox="0 0 100 100"><defs>' + radial(g, [[0, '#fffdf0'], [0.7, '#e2dcc6'], [1, '#a8a088']], 0.38, 0.35, 0.7)
      + radial(shade, [[0.6, 'rgba(0,0,20,0)'], [1, 'rgba(0,0,20,.28)']], 0.32, 0.3, 0.9) + '</defs>'
      + '<circle cx="50" cy="50" r="46" fill="url(#' + g + ')"/>'
      + '<path d="M24 40 Q34 28 48 36 Q52 48 40 50 Q28 52 24 40 Z M54 58 Q66 50 74 60 Q70 72 58 70 Z" fill="rgba(150,140,118,.3)"/>'
      + craters + '<circle cx="50" cy="50" r="46" fill="url(#' + shade + ')"/></svg>';
  },

  /** Relic: one of the stone tomb doors, w by h pixels: stone blocks, a carved frame and
      columns of hieroglyphs with traces of gold. */
  door(w, h, flip) {
    const stone = uid('stone');
    const glyphs = [
      'M10 2 C6 2 6 8 10 9 C14 8 14 2 10 2 Z M4 10 L16 10 M10 9 L10 19',
      'M2 9 Q10 3 18 9 Q10 13 2 9 Z M8 9 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0 M8 12 L7 18 M12 12 Q16 16 18 14',
      'M6 8 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M3 15 Q10 11 17 15',
      'M2 8 l3 -3 l3 3 l3 -3 l3 3 l3 -3 M2 14 l3 -3 l3 3 l3 -3 l3 3 l3 -3',
      'M3 14 Q8 6 13 9 L18 7 L15 11 Q12 16 6 16 Z M8 16 L8 19 M11 16 L11 19',
      'M10 4 a5 6 0 1 0 0.1 0 M4 8 L1 6 M4 12 L1 14 M16 8 L19 6 M16 12 L19 14 M10 4 L10 16',
    ];
    let carvings = '', blocks = '';
    for (let y = 0; y < h; y += 64) blocks += '<line x1="0" y1="' + y + '" x2="' + r1(w) + '" y2="' + y + '" stroke="#241a0c" stroke-width="3"/>';
    const cols = Math.max(2, Math.floor((w - 80) / 46));
    for (let c = 0; c < cols; c++) {
      const x = 44 + c * ((w - 88) / Math.max(1, cols - 1)) - 14;
      for (let y = 50, i = 0; y < h - 60; y += 40, i++) {
        const d = glyphs[(c * 3 + i) % glyphs.length];
        carvings += '<g transform="translate(' + r1(x) + ' ' + y + ') scale(1.4)"><path d="' + d + '" fill="none" stroke="rgba(255,220,150,.22)" stroke-width="1.6" transform="translate(.7 .7)"/>'
          + '<path d="' + d + '" fill="none" stroke="#1e160a" stroke-width="1.6"/></g>';
      }
    }
    return '<svg viewBox="0 0 ' + r1(w) + ' ' + r1(h) + '" width="100%" height="100%" preserveAspectRatio="none"' + (flip ? ' style="transform:scaleX(-1)"' : '') + '><defs>'
      + linear(stone, [[0, '#6a5532'], [0.6, '#4a3a22'], [1, '#2e2414']], 0, 0, 1, 0) + '</defs>'
      + '<rect width="' + r1(w) + '" height="' + r1(h) + '" fill="url(#' + stone + ')"/>' + blocks
      + '<rect x="18" y="18" width="' + r1(w - 36) + '" height="' + r1(h - 36) + '" fill="none" stroke="#1e160a" stroke-width="5"/>'
      + '<rect x="21" y="21" width="' + r1(w - 36) + '" height="' + r1(h - 36) + '" fill="none" stroke="rgba(255,220,150,.18)" stroke-width="2"/>'
      + carvings + '<circle cx="' + r1(w - 40) + '" cy="' + r1(h / 2) + '" r="14" fill="#8a6a2a" stroke="#1e160a" stroke-width="3"/></svg>';
  },

  /**
   * Primordial: the molten young world, lit from the upper left by a newborn star. A glowing ball
   * with a day side and a night side, darker at its rim, a thin bright atmosphere on the lit edge,
   * dark crust drifting on its surface, and lava glowing through the cracks (brightest at night,
   * because it makes its own light). The surface is one tile drawn twice side by side, so it can
   * roll round forever like a turning globe.
   */
  world() {
    const clip = uid('clip'), base = uid('base'), night = uid('night'), limb = uid('limb'), air = uid('air');
    let crust = '', lava = '';
    for (let i = 0; i < 16; i++) {
      const x = between(0, 100), y = between(4, 96), s = between(5, 15);
      let d = '';
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 2 * Math.PI, r = s * between(0.6, 1);
        d += (k ? ' L' : 'M') + r1(x + Math.cos(a) * r) + ' ' + r1(y + Math.sin(a) * r);
      }
      crust += '<path d="' + d + ' Z"/>';
    }
    for (let i = 0; i < 10; i++) lava += '<path d="' + jagged(between(0, 100), between(0, 100), between(0, 100), between(0, 100), 6, 8).d + '"/>';
    // Three copies, so a plate hanging over one edge of the tile also shows at the other.
    const tile = inner => [-100, 0, 100].map(x => '<g transform="translate(' + x + ' 0)">' + inner + '</g>').join('');
    return '<svg viewBox="0 0 100 100"><defs><clipPath id="' + clip + '"><circle cx="50" cy="50" r="50"/></clipPath>'
      + radial(base, [[0, '#ffe2a0'], [0.3, '#ff9a3a'], [0.62, '#b8400e'], [1, '#5a1404']], 0.33, 0.28, 0.85)
      + radial(night, [[0, 'rgba(0,0,0,0)'], [0.36, 'rgba(0,0,0,0)'], [0.56, 'rgba(10,2,0,.62)'], [0.76, 'rgba(10,2,0,.93)'], [1, 'rgba(10,2,0,.97)']], 0.28, 0.22, 0.95)
      + radial(limb, [[0, 'rgba(0,0,0,0)'], [0.78, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']])
      + linear(air, [[0, 'rgba(255,236,190,.95)'], [0.45, 'rgba(255,170,90,.35)'], [0.75, 'rgba(255,120,40,0)']], 0, 0, 1, 1)
      + '</defs><g clip-path="url(#' + clip + ')">'
      + '<circle cx="50" cy="50" r="50" fill="url(#' + base + ')"/>'
      + '<g class="roll" fill="rgba(40,10,2,.72)">' + tile(crust) + '</g>'
      + '<circle cx="50" cy="50" r="50" fill="url(#' + night + ')"/>'
      + '<circle cx="50" cy="50" r="50" fill="url(#' + limb + ')"/>'
      // The lava glows by a soft wide stroke under a thin bright one (a blur filter over the three
      // copies would cover a huge area, which browsers draw badly).
      + '<g class="roll lava" fill="none" stroke-linecap="round" stroke-linejoin="round">'
      + '<g stroke="#ff6a1a" stroke-width=".9" opacity=".55">' + tile(lava) + '</g>'
      + '<g stroke="#ffe08a" stroke-width=".32">' + tile(lava) + '</g></g></g>'
      + '<circle cx="50" cy="50" r="49.4" fill="none" stroke="url(#' + air + ')" stroke-width="1.6"/></svg>';
  },

  /**
   * Infinite: the Earth from space, lit from the left. Blue oceans, green and tan continents, ice
   * at the poles, clouds drifting a little faster than the land, a night side on the right where
   * city lights glow, and a thin blue atmosphere. Land, clouds and lights each roll round as one
   * tile drawn three times, like Primordial's world.
   */
  globe() {
    const clip = uid('clip'), sea = uid('sea'), night = uid('night'), limb = uid('limb'), air = uid('air'), dark = uid('dark'), land = uid('land');
    const shapes = [
      'M8 18 C14 11 27 11 31 18 C33 24 27 28 25 33 C23 38 19 40 16 44 C13 39 9 33 7 27 Z',
      'M20 48 C26 45 31 51 29 60 C27 70 23 79 20 85 C17 76 15 64 17 54 Z',
      'M45 19 C51 14 58 16 61 23 C57 26 53 26 50 30 C47 28 45 24 45 19 Z',
      'M47 35 C56 32 65 37 65 46 C63 56 59 66 54 73 C50 64 47 54 45 45 Z',
      'M60 15 C72 9 89 11 95 20 C93 28 85 32 77 34 C70 36 64 30 60 23 Z',
      'M79 61 C86 58 93 61 93 68 C89 73 82 73 79 68 Z'];
    let lights = '';
    [[16, 25, 9], [22, 60, 5], [52, 24, 9], [55, 50, 6], [74, 24, 11], [86, 66, 3]].forEach(([x, y, n]) => {
      for (let i = 0; i < n; i++) lights += '<circle cx="' + r1(x + between(-6, 6)) + '" cy="' + r1(y + between(-5, 5)) + '" r="' + r1(between(0.35, 0.8)) + '"/>';
    });
    let clouds = '';
    for (let i = 0; i < 11; i++) {   // each cloud band is a few soft wisps, thick in the middle
      const x = between(0, 100), y = between(10, 90);
      for (let k = 0; k < 4; k++) {
        const w = between(5, 12), wx = x + between(-5, 5), wy = y + between(-3, 3);
        clouds += '<path d="M' + r1(wx) + ' ' + r1(wy) + ' q' + r1(w / 2) + ' ' + r1(between(-2.5, 2.5)) + ' ' + r1(w) + ' ' + r1(between(-1.5, 1.5)) + '" stroke-width="' + r1(between(0.5, 1.6)) + '" opacity="' + between(0.35, 0.8).toFixed(2) + '"/>';
      }
    }
    const tile = inner => [-100, 0, 100].map(x => '<g transform="translate(' + x + ' 0)">' + inner + '</g>').join('');
    return '<svg viewBox="0 0 100 100" overflow="visible"><defs><clipPath id="' + clip + '"><circle cx="50" cy="50" r="50"/></clipPath>'
      + radial(sea, [[0, '#9fdcff'], [0.3, '#3d8fe0'], [0.7, '#174d9e'], [1, '#0a2456']], 0.3, 0.32, 0.8)
      + linear(land, [[0, '#7cbf5a'], [0.5, '#4f9a3e'], [1, '#c9b27a']], 0, 0, 1, 1)
      + radial(night, [[0, 'rgba(0,0,0,0)'], [0.42, 'rgba(0,0,0,0)'], [0.6, 'rgba(2,6,20,.7)'], [0.8, 'rgba(2,6,20,.93)'], [1, 'rgba(2,6,20,.97)']], 0.26, 0.38, 0.95)
      + radial(dark, [[0, '#000'], [0.45, '#000'], [0.62, '#fff'], [1, '#fff']], 0.26, 0.38, 0.95)
      + '<mask id="' + dark + 'm"><circle cx="50" cy="50" r="50" fill="url(#' + dark + ')"/></mask>'
      + radial(limb, [[0, 'rgba(0,0,0,0)'], [0.8, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,20,.5)']])
      + linear(air, [[0, 'rgba(200,235,255,.95)'], [0.5, 'rgba(110,180,255,.35)'], [0.8, 'rgba(80,140,255,0)']], 0, 0, 1, 1)
      + '</defs><circle cx="50" cy="50" r="53" fill="rgba(90,160,255,.18)"/><g clip-path="url(#' + clip + ')">'
      + '<circle cx="50" cy="50" r="50" fill="url(#' + sea + ')"/>'
      + '<g class="roll" fill="url(#' + land + ')">' + tile(shapes.map(d => '<path d="' + d + '"/>').join('')) + '</g>'
      + '<ellipse cx="50" cy="2" rx="40" ry="7" fill="#f4faff"/><ellipse cx="50" cy="98" rx="44" ry="8" fill="#f4faff"/>'
      + '<g class="roll clouds" fill="none" stroke="#fff" stroke-linecap="round">' + tile(clouds) + '</g>'
      + '<circle cx="50" cy="50" r="50" fill="url(#' + night + ')"/>'
      + '<g mask="url(#' + dark + 'm)"><g class="roll" fill="#ffd27a">' + tile(lights) + '</g></g>'
      + '<circle cx="50" cy="50" r="50" fill="url(#' + limb + ')"/></g>'
      + '<circle cx="50" cy="50" r="49.5" fill="none" stroke="url(#' + air + ')" stroke-width="1.6"/></svg>';
  },

  /** Majestic: a long herald's trumpet pointing right, with a purple banner hanging from it
      that carries a gold fleur-de-lis and a gold fringe. */
  trumpet() {
    const brassG = uid('brass'), bellG = uid('bell'), cloth = uid('cloth');
    const fleur = ART.fleur().replace('<svg ', '<svg x="74" y="40" width="40" height="37" ');
    let fringe = '';
    for (let x = 64; x <= 124; x += 5) fringe += '<line x1="' + x + '" y1="96" x2="' + x + '" y2="103" stroke="#ffd23f" stroke-width="1.6"/>';
    return '<svg viewBox="0 0 220 110"><defs>'
      + linear(brassG, [[0, '#fff3b0'], [0.35, '#ffd23f'], [0.7, '#c98a12'], [1, '#7a4a08']])
      + radial(bellG, [[0, '#7a4a08'], [0.55, '#e0a020'], [1, '#fff3b0']], 0.5, 0.5, 0.5)
      + linear(cloth, [[0, '#6a1aa8'], [1, '#2e0a52']], 0, 0, 1, 0) + '</defs>'
      // The banner hangs from two cords on the tube.
      + '<path d="M64 26 L64 34 M124 26 L124 34" stroke="#ffd23f" stroke-width="1.5"/>'
      + '<path d="M62 32 L126 32 L126 92 Q110 98 94 92 Q78 98 62 92 Z" fill="url(#' + cloth + ')" stroke="#e0a92e" stroke-width="2.4"/>'
      + fringe + fleur
      // Mouthpiece, tube with a loop and valves, and the flared bell.
      + '<path d="M4 20 L12 22 L12 30 L4 32 Z" fill="url(#' + brassG + ')" stroke="#7a4a08"/>'
      + '<rect x="12" y="22" width="150" height="8" rx="3" fill="url(#' + brassG + ')" stroke="#7a4a08"/>'
      + '<path d="M40 30 Q40 44 56 44 L92 44 Q104 44 104 30" fill="none" stroke="#c98a12" stroke-width="5"/>'
      + [60, 72, 84].map(x => '<rect x="' + x + '" y="12" width="7" height="14" rx="2" fill="url(#' + brassG + ')" stroke="#7a4a08"/><circle cx="' + (x + 3.5) + '" cy="11" r="4" fill="#fff3b0" stroke="#7a4a08"/>').join('')
      + '<path d="M160 22 C180 20 196 6 214 2 L214 50 C196 46 180 32 160 30 Z" fill="url(#' + brassG + ')" stroke="#7a4a08" stroke-width="1.5"/>'
      + '<ellipse cx="214" cy="26" rx="5" ry="24" fill="url(#' + bellG + ')" stroke="#7a4a08"/>'
      + '<path d="M20 24 L156 24" stroke="rgba(255,255,255,.65)" stroke-width="1.5" stroke-linecap="round"/></svg>';
  },

  /**
   * Immortal: the phoenix, side on, facing right, wings raised. Two wings (.pw-far behind the
   * body, .pw-near in front) of three rows of flame-shaped feathers (long primaries, secondaries,
   * bright coverts) that CSS flaps from the shoulder at 150, 92; seven long tail plumes, each its
   * own .plume so they wave out of step, ending in gold eye-spots and flickering flame tufts; a
   * body licked by flickering flames; a crest of flame feathers, a hooked beak and a white-hot eye.
   */
  phoenix() {
    const fire = uid('fire'), wingA = uid('wa'), wingB = uid('wb'), cov = uid('cov'), plume = uid('pl'), eye = uid('eye');
    // A flame-shaped feather from the origin to (len, 0), wide w, with a flicked tip.
    const feather = (len, w, a, fill, cls = '') => '<path' + (cls ? ' class="' + cls + '"' : '') + ' transform="rotate(' + a + ')" fill="url(#' + fill + ')" d="M0 0 C'
      + r1(len * 0.25) + ' ' + r1(-w) + ' ' + r1(len * 0.65) + ' ' + r1(-w * 0.9) + ' ' + len + ' ' + r1(-w * 0.25) + ' C' + r1(len * 0.92) + ' ' + r1(w * 0.1) + ' '
      + r1(len * 1.02) + ' ' + r1(w * 0.5) + ' ' + r1(len * 0.86) + ' ' + r1(w * 0.45) + ' C' + r1(len * 0.55) + ' ' + r1(w * 0.8) + ' ' + r1(len * 0.2) + ' ' + r1(w * 0.6) + ' 0 0 Z"/>';
    const wing = (cls, tilt, shade) => {
      let f = '';
      for (let i = 0; i < 9; i++) f += feather(150 - Math.abs(i - 3) * 9, 13, -168 + i * 12 + tilt, wingA);
      for (let i = 0; i < 8; i++) f += feather(98 - Math.abs(i - 3) * 5, 12, -160 + i * 12 + tilt, wingB);
      for (let i = 0; i < 7; i++) f += feather(54, 11, -150 + i * 13 + tilt, cov);
      return '<g class="' + cls + '" transform="translate(150 92)" opacity="' + shade + '">' + f + '</g>';
    };
    let tail = '';
    [[-14, 1], [-4, 0.95], [8, 0.9], [20, 0.85], [-26, 0.8], [32, 0.7], [44, 0.6]].forEach(([bend, op], i) => {
      const ex = -64 + i * 3, ey = 150 + bend * 2.2;
      tail += '<g class="plume" style="animation-delay:-' + (i * 0.23).toFixed(2) + 's" opacity="' + op + '">'
        + '<path d="M104 108 C70 ' + (118 + bend) + ' 20 ' + (140 + bend * 1.6) + ' ' + ex + ' ' + ey + '" stroke="url(#' + plume + ')" stroke-width="' + (9 - i * 0.8).toFixed(1) + '" fill="none" stroke-linecap="round"/>'
        + '<path class="flick tuft" d="M' + (ex + 8) + ' ' + (ey - 6) + ' q-14 -10 -22 4 q10 -2 14 8 q-12 2 -18 12 q14 -2 26 -10 Z" fill="#ff7a1a" opacity=".9"/>'
        + '<ellipse cx="' + ex + '" cy="' + ey + '" rx="8" ry="5.5" fill="#ffd23f" stroke="#c22a00" stroke-width="2"/><circle cx="' + ex + '" cy="' + ey + '" r="2.4" fill="#3a0a00"/></g>';
    });
    let licks = '';
    [[112, 92, 16], [126, 84, 20], [140, 80, 18], [100, 100, 14], [156, 78, 14]].forEach(([x, y, h], i) => {
      licks += '<path class="flick lick" style="animation-delay:-' + (i * 0.07).toFixed(2) + 's" d="M' + (x - 6) + ' ' + y + ' C' + (x - 6) + ' ' + (y - h * 0.6) + ' ' + (x + 2) + ' ' + (y - h * 0.7) + ' ' + x + ' ' + (y - h)
        + ' C' + (x + 6) + ' ' + (y - h * 0.6) + ' ' + (x + 8) + ' ' + (y - h * 0.3) + ' ' + (x + 6) + ' ' + y + ' Z" fill="#ffd23f" opacity=".85"/>';
    });
    let crest = '';
    for (let i = 0; i < 5; i++) crest += feather(34 - i * 3, 5, -120 + i * 16, wingB);
    return '<svg viewBox="-80 -70 360 260" overflow="visible"><defs>'
      + linear(fire, [[0, '#fff6c0'], [0.3, '#ffd23f'], [0.65, '#ff7a1a'], [1, '#b81e00']], 0, 0, 1, 1)
      + linear(wingA, [[0, '#a81400'], [0.45, '#ff4a12'], [0.8, '#ffb02e'], [1, '#fff3a0']], 0, 0, 1, 0)
      + linear(wingB, [[0, '#d22a00'], [0.6, '#ff8a1a'], [1, '#ffe27a']], 0, 0, 1, 0)
      + linear(cov, [[0, '#ff9a2a'], [1, '#fff6c0']], 0, 0, 1, 0)
      + linear(plume, [[0, '#ffd23f'], [0.4, '#ff7a1a'], [1, '#d22a00']], 1, 0, 0, 0)
      + radial(eye, [[0, '#fff'], [0.4, '#fff6c0'], [1, 'rgba(255,200,60,0)']]) + '</defs>'
      + tail + wing('pw-far', 10, 0.7)
      + '<path d="M96 108 C104 84 136 74 166 76 C178 66 190 56 204 56 C216 56 222 66 218 76 C212 90 194 98 178 100 C152 114 118 118 96 108 Z" fill="url(#' + fire + ')"/>'
      + licks
      + '<g transform="translate(200 56)">' + crest + '</g>'
      // A ruff of flame feathers at the neck, a hooked beak, a slanted white-hot eye under a fierce brow.
      + [0, 1, 2, 3, 4].map(i => '<g transform="translate(' + (180 + i * 4) + ' ' + (88 - i * 5) + ')">' + feather(26 - i * 2, 6, 150 + i * 6, cov) + '</g>').join('')
      + '<path d="M214 62 C226 60 240 62 248 68 C250 74 246 82 240 86 C242 80 240 76 236 75 C230 76 224 78 216 79 Z" fill="#ffe9a0" stroke="#8a4200" stroke-width="1.6"/>'
      + '<path d="M216 72 L236 74" stroke="#8a4200" stroke-width="1.2"/>'
      + '<circle cx="204" cy="67" r="12" fill="url(#' + eye + ')"/>'
      + '<path d="M194 68 C198 62 206 61 212 64 C208 70 200 72 194 68 Z" fill="#fff"/><circle cx="205" cy="66.4" r="2.4" fill="#ff2a00"/>'
      + '<path d="M190 62 C198 56 208 56 216 62" fill="none" stroke="#7a1400" stroke-width="3.4" stroke-linecap="round"/>'
      + wing('pw-near', -6, 1) + '</svg>';
  },

  /**
   * Zenith: the mountain, painted like a picture book, as one tall strip w by h pixels (the climb
   * scrolls it down past the card), with the summit at the top: the peak's tip at peakY, under the
   * card. From the bottom: clumps of storybook pines, storm-grey boulders, blue ice with inked
   * cracks, snowfields and a cream snow cap (the paper colour). Ink outlines, watercolour washes,
   * hatching on the shadowed left face and a pale moonlit wash on the right. Near the top, a sea of
   * scalloped storybook clouds (with a dawn-lit copy in .dawnlit to fade in). ih is the window
   * height, which sets each zone.
   */
  mountain(w, h, ih, peakY) {   // returns { lower, upper() }: the lower half's drawing, and a function that draws the upper half
    const body = uid('mtn'), mid = w / 2, n = smoothNoise();
    const half = y => Math.min(w * 0.38, (y - peakY) * 0.95);
    const edge = (y, side) => mid + side * (half(y) + (y > peakY + 40 ? n(y / 90 + (side > 0 ? 50 : 0)) * 22 : 0));
    const left = [], right = [];
    for (let y = h + 20; y >= peakY + 24; y -= 64) { left.push([edge(y, -1), y]); right.unshift([edge(y, 1), y]); }
    const outline = [...left, [mid, peakY], ...right];
    const ridge = [];
    for (let y = peakY; y <= h; y += 70) ridge.push([mid + Math.sin(y / 170) * 26 + 6, y]);
    const stop = (y, c) => '<stop offset="' + Math.min(1, Math.max(0, y / h)).toFixed(4) + '" stop-color="' + c + '"/>';
    const onSlope = (y, k) => mid + between(-k, k) * half(y);
    const bits = [], put = (y, svgText) => bits.push([y, svgText]);   // small pieces, by height, to split between the halves
    let art = wash(outline, 'url(#' + body + ')', 5, 2, 0.4);
    art += wash([...left, [mid, peakY], ...ridge.slice(1)].concat([[ridge[ridge.length - 1][0], h + 20]]), 'rgba(30,28,70,.28)', 6, 1, 0.5);   // the shadowed left face
    art += wash([[mid, peakY], ...right.slice(0, -1), ...ridge.slice(1).reverse()], 'rgba(220,230,255,.12)', 6, 1, 0.6);   // moonlight on the right
    // The snow cap: cream paper colour, a ragged lower edge.
    const capY = peakY + 0.3 * ih, cap = [[mid, peakY]];
    for (let k = 12; k >= 0; k--) cap.push([mid + half(capY) * (k / 6 - 1) * 0.98, capY + (k % 2 ? 28 : -12) + between(-8, 8)]);
    art += wash(cap, '#f3ecda', 4, 1, 0.5) + ink(brush(cap.slice(1), 3, false), 1.6, 0.55);
    for (let i = 0; i < 45; i++) {   // hatching on the shadowed face
      const y = between(peakY + 60, h - 40);
      put(y, hatch(mid - half(y) * between(0.25, 0.85), y, 3 + Math.round(Math.random() * 2), between(12, 22), INK, 0.3));
    }
    for (let i = 0; i < 26; i++) {   // soft snow strokes on the upper slopes
      const y = between(capY, 2.4 * ih), x = onSlope(y, 0.75), l = between(40, 100);
      put(y, '<path d="' + brush([[x - l / 2, y], [x, y + between(4, 10)], [x + l / 2, y - 2]], 3, false) + '" fill="none" stroke="#fbf7ec" stroke-width="' + r1(between(5, 9)) + '" stroke-linecap="round" opacity=".6"/>');
    }
    for (let i = 0; i < 30; i++) {   // cracks in the ice: blue wash, inked
      const y = between(2.3 * ih, 3.9 * ih), x = onSlope(y, 0.8), l = between(40, 110), pts = [];
      for (let k = 0; k <= 5; k++) pts.push([x + (k / 5) * l, y + between(-7, 7)]);
      const d = brush(pts, 3, false);
      put(y, '<path d="' + d + '" fill="none" stroke="#7fa6d6" stroke-width="7" stroke-linecap="round" opacity=".45"/>' + ink(d, 1.6, 0.7));
    }
    for (let i = 0; i < 34; i++) {   // boulders in the storm zone
      const y = between(3.9 * ih, 5.5 * ih), x = onSlope(y, 0.85), r = between(18, 44), pts = blob(x, y, r, 8, 0.65);
      put(y, wash(pts, i % 2 ? '#5a6178' : '#4c5268', 3, 1, 0.4) + ink(brush(pts, 2), 2, 0.8) + hatch(x - r * 0.75, y - r * 0.2, 3, r * 0.5));
    }
    // Pines in clumps, painted from the top of the forest down so lower trees overlap higher ones.
    const pines = [];
    for (let g = 0; g < 18; g++) {
      const cy = between(5.6 * ih, h - 60), cx = onSlope(cy, 0.8), count = 3 + Math.floor(Math.random() * 6);
      for (let i = 0; i < count; i++) pines.push([cx + between(-70, 70), cy + between(-30, 30), between(55, 115)]);
    }
    pines.sort((a, b) => a[1] - b[1]).forEach(([x, y, t]) => put(y, pineAt('PINES', x, y, t)));
    // The trail: a dotted ink path winding up the middle.
    const trail = [];
    for (let y = h; y > peakY + 30; y -= 40) trail.push([mid + Math.sin(y / 120) * 46, y]);
    const over = '<path d="' + brush(trail, 3, false) + '" fill="none" stroke="#3b2a20" stroke-width="4" stroke-dasharray="1 11" stroke-linecap="round" opacity=".55"/>'
               + ink(brush(outline, 3), 2.6, 0.85);   // the mountain's ink outline, over everything
    // The sea of clouds: scalloped storybook clouds, back to front. Each is drawn as ink circles,
    // then the same circles filled on top, so only the cloud's outer outline stays inked.
    const makeClouds = () => {
    let clouds = '', dawn = '';
    const sea = Array.from({ length: 30 }, () => [between(-120, w + 120), 0.8 * ih + Math.sqrt(Math.random()) * 0.6 * ih, between(170, 380)]).sort((a, b) => a[1] - b[1]);
    for (const [x, y, cw] of sea) {
      const k = 5 + Math.floor(cw / 70), puffs = [];
      for (let i = 0; i < k; i++) { const u = i / (k - 1) - 0.5; puffs.push([x + u * cw, y - Math.cos(u * Math.PI) * cw * 0.12 + between(-6, 6), cw * between(0.13, 0.2) * (1 - Math.abs(u) * 0.6)]); }
      const circles = (attrs, shrink = 0) => puffs.map(([px, py, r]) => '<circle cx="' + r1(px) + '" cy="' + r1(py) + '" r="' + r1(r - shrink) + '" ' + attrs + '/>').join('');
      clouds += '<g>' + circles('fill="none" stroke="' + INK + '" stroke-width="5" opacity=".75"') + circles('fill="#cdd0e6"')
              + puffs.map(([px, py, r]) => '<ellipse cx="' + r1(px - r * 0.15) + '" cy="' + r1(py - r * 0.3) + '" rx="' + r1(r * 0.55) + '" ry="' + r1(r * 0.35) + '" fill="#eceef8" opacity=".7"/>').join('') + '</g>';
      dawn += circles('fill="#ffcf9e"', 3);
    }
    return clouds + '<g class="dawnlit">' + dawn + '</g>';
    };
    // Two drawings, split at the line between the storm and the ice, so the page can build the
    // lower one (in view first) and the upper one a moment later instead of all at once. A piece
    // near the line goes in both, so nothing is cut off at the seam.
    const split = Math.round(3.9 * ih), grad = id => '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="' + h + '" gradientUnits="userSpaceOnUse">'
      + stop(peakY, '#ece6d8') + stop(2.2 * ih, '#c7d2e4') + stop(3.8 * ih, '#93a7c4') + stop(4.0 * ih, '#6a7088') + stop(5.4 * ih, '#585d70') + stop(5.6 * ih, '#3f5a4e') + stop(h, '#2e463c')
      + '</linearGradient>' + pineSet('PINES', ['#2f5a48', '#3b6a52', '#2f5a48'], '#1d3a30') + '</defs>';
    const half2 = (y0, y1, extra) => { const id = uid('mtn'), pk = uid('pine');
      return ('<svg width="' + w + '" height="' + (y1 - y0) + '" viewBox="0 ' + y0 + ' ' + w + ' ' + (y1 - y0) + '" style="position:absolute;left:0;top:' + y0 + 'px">' + grad(id)
        + art.split(body).join(id) + bits.filter(([y]) => y > y0 - 160 && y < y1 + 160).map(b => b[1]).join('') + over + extra + '</svg>').split('PINES').join(pk); };
    return { lower: half2(split, h, ''), upper: () => half2(0, split, makeClouds()) };   // the upper half is drawn when asked for
  },

  /**
   * Zenith: the far mountain ranges, w by h, which slide down more slowly than the mountain.
   * Painted as pale watercolour with no ink, the way a picture book fades distant hills: three
   * ridges, palest and highest at the back with snowy tips, a little darker in front.
   */
  ranges(w, h, ih) {
    const ridge = (base, rise, color, snowy, inked) => {
      const pts = [[-40, h + 20]], n = smoothNoise();
      for (let x = -40; x <= w + 60; x += 50) pts.push([x, base - Math.abs(Math.sin(x / 210 + base)) * rise - (n(x / 140) + 1) * rise * 0.12]);
      pts.push([w + 60, h + 20]);
      let out = wash(pts, color, 6, 2, 0.35);
      if (snowy) pts.forEach(([x, y], i) => {   // snow on the real peaks only (higher than both neighbours), each cap its own size
        const prev = pts[i - 1], next = pts[i + 1];
        if (!prev || !next || y > prev[1] || y > next[1] || y > base - rise * 0.45) return;
        const sw = between(18, 34), sh = sw * between(0.9, 1.4);
        out += wash([[x - sw, y + sh], [x - sw * 0.3, y + 3], [x + sw * 0.2, y + 1], [x + sw * 1.1, y + sh * 1.1], [x + sw * 0.4, y + sh * 0.7], [x - sw * 0.2, y + sh * 1.05]], '#e9e6ef', 2, 1, 0.4);
      });
      if (inked) out += ink(brush(pts.slice(1, -1), 3, false), 1.4, 0.35);
      return out;
    };
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">'
      + ridge(0.95 * ih, 0.28 * ih, '#56628f', true, false) + ridge(1.5 * ih, 0.3 * ih, '#44507c', true, false) + ridge(2.1 * ih, 0.32 * ih, '#343f66', false, true) + '</svg>';
  },

  /**
   * Zenith: the near foreground, w by h, big inked shapes at the window's edges that rush past
   * faster than the mountain: tall storybook pines low down, boulders in the storm, icy crags
   * higher up. Each zone is given as [top, bottom] on this strip.
   */
  foreground(w, h, forest, storm, iceZone) {
    let shapes = '';
    const edge = () => Math.random() < 0.5 ? between(-60, w * 0.1) : between(w * 0.9, w + 60);
    const trees = Array.from({ length: 22 }, () => [edge(), between(forest[0], forest[1]), between(200, 340)]).sort((a, b) => a[1] - b[1]);
    const key = uid('fpine');
    trees.forEach(([x, y, t]) => { shapes += pineAt(key, x, y, t); });
    const crag = (zone, count, fill, hatchColor) => {
      for (let i = 0; i < count; i++) {
        const y = between(zone[0], zone[1]), x = edge(), r = between(70, 150), pts = blob(x, y, r, 10, 1.1, 0.3);
        shapes += wash(pts, fill, 5, 1, 0.4) + ink(brush(pts, 3), 3, 0.85) + hatch(x - r * 0.6, y - r * 0.3, 5, r * 0.45, hatchColor, 0.5);
      }
    };
    crag(storm, 14, '#33384c', INK);
    crag(iceZone, 12, '#9db8d8', '#2c4466');
    return '<svg width="' + w + '" height="' + r1(h) + '" viewBox="0 0 ' + w + ' ' + r1(h) + '"><defs>' + pineSet(key, ['#1f3a30', '#244236'], '#122620') + '</defs>' + shapes + '</svg>';
  },

  /**
   * Storybook clouds for any scene, w by h: each cloud in the list is [x, y, width], drawn as a row
   * of puffs, inked round its outside only (ink circles first, then the same circles filled on
   * top), with a lighter highlight on each puff. Clouds lower down are drawn last, in front.
   */
  storyClouds(w, h, list, fill, hi, inkOp = 0.75) {
    let out = '';
    for (const [x, y, cw] of [...list].sort((a, b) => a[1] - b[1])) {
      const k = 5 + Math.floor(cw / 70), puffs = [];
      for (let i = 0; i < k; i++) { const u = i / (k - 1) - 0.5; puffs.push([x + u * cw, y - Math.cos(u * Math.PI) * cw * 0.12 + between(-6, 6), cw * between(0.13, 0.2) * (1 - Math.abs(u) * 0.6)]); }
      const circles = attrs => puffs.map(([px, py, r]) => '<circle cx="' + r1(px) + '" cy="' + r1(py) + '" r="' + r1(r) + '" ' + attrs + '/>').join('');
      out += circles('fill="none" stroke="' + INK + '" stroke-width="5" opacity="' + inkOp + '"') + circles('fill="' + fill + '"')
           + puffs.map(([px, py, r]) => '<ellipse cx="' + r1(px - r * 0.15) + '" cy="' + r1(py - r * 0.3) + '" rx="' + r1(r * 0.55) + '" ry="' + r1(r * 0.35) + '" fill="' + hi + '" opacity=".7"/>').join('');
    }
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="overflow:visible">' + out + '</svg>';
  },

  /** Zenith: a storybook sun, s across: a cream-gold disc ringed by wavy inked flames. */
  storySun(s) {
    const c = s / 2, R = s * 0.23;
    let flames = '';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 2 * Math.PI, long = i % 2 ? 0.37 : 0.48, a0 = a - 0.19, a1 = a + 0.19;
      const at = (ang, r) => [c + Math.cos(ang) * r, c + Math.sin(ang) * r];
      // a flame that curls: wide at the disc, bending to one side towards its tip
      const pts = [at(a0, R * 0.95), at(a - 0.1, s * long * 0.62), at(a + 0.05, s * long * 0.86), at(a + 0.12, s * long), at(a + 0.1, s * long * 0.7), at(a1, R * 0.95)];
      const d = brush(pts, s * 0.006);
      flames += '<path d="' + d + '" fill="' + (i % 2 ? '#ffb85c' : '#ffd36e') + '"/>' + ink(d, s * 0.006, 0.6);
    }
    const disc = blob(c, c, R, 14, 1, 0.04);
    return '<svg viewBox="0 0 ' + s + ' ' + s + '" width="' + s + '" height="' + s + '">' + flames + wash(disc, '#ffe7a6', 3, 2, 0.45)
      + '<ellipse cx="' + r1(c - R * 0.3) + '" cy="' + r1(c - R * 0.35) + '" rx="' + r1(R * 0.4) + '" ry="' + r1(R * 0.25) + '" fill="#fff8e0" opacity=".7"/>'
      + ink(brush(disc, s * 0.005), s * 0.008, 0.7) + '</svg>';
  },


  // ---------- Storybook redraws ----------
  // The top tiers' pictures, painted again by hand in Zenith's style: watercolour washes, ink
  // lines that thicken and thin, hatching for shadow. Each keeps the joints and class names of
  // the picture it replaces, so the same animations move it.

  /** Legendary: the dragon, as a storybook painting (same parts and joints as dragon()). */
  storyDragon() {
    const top = [[[82, 58], [100, 64], [112, 84], [146, 92]], [[146, 92], [186, 82], [232, 86], [266, 104]],
                 [[266, 104], [304, 124], [344, 146], [384, 136]], [[384, 136], [414, 128], [434, 108], [456, 100]]];
    const outline = 'M16 72 C20 62 34 56 50 54 C62 50 74 52 82 58 '
      + top.map(([, a, b, c]) => 'C' + a + ' ' + b + ' ' + c).join(' ')
      + ' L452 110 C432 120 414 150 382 156 C340 164 300 150 266 146 C232 166 180 166 148 146 C122 132 104 106 84 92'
      + ' C74 96 62 98 56 94 L22 80 Z';
    const out = pathPoints(outline, 7), clip = uid('dclip'), headClip = uid('hclip'), midClip = uid('mclip'), tailClip = uid('tclip'), glow = uid('glow');
    const mouth = uid('mouth'), under = uid('under'), wingLit = uid('wlit'), bodyId = uid('dbody');
    const bez = ([p0, p1, p2, p3], t) => [0, 1].map(k => (1 - t) ** 3 * p0[k] + 3 * (1 - t) ** 2 * t * p1[k] + 3 * (1 - t) * t * t * p2[k] + t ** 3 * p3[k]);
    const back = [];
    top.forEach(seg => { for (let t = 0; t < 1; t += 0.1) back.push(bez(seg, t)); });
    let spines = '', n = 0;
    top.forEach(seg => {
      for (let t = 0.1; t < 1; t += 0.2) {
        const [x, y] = bez(seg, t), [x2, y2] = bez(seg, t + 0.02);
        const len = Math.hypot(x2 - x, y2 - y), ux = (x2 - x) / len, uy = (y2 - y) / len, nx = uy, ny = -ux;
        const h = Math.max(5, 16 - n * 0.6), w = Math.max(3, 7 - n * 0.2);
        const pts = [[x - ux * w, y - uy * w], [x + nx * h * 0.6 - ux * 1, y + ny * h * 0.6 - uy * 1], [x + nx * h + ux * 4, y + ny * h + uy * 4], [x + ux * w, y + uy * w]];
        spines += wash(pts, '#7a2618', 0.8, 1, 0.4) + ink(brush(pts, 0.6), 1.3, 0.85);
        n++;
      }
    });
    const plates = pathPoints('M92 104 C108 120 124 140 150 152 C190 170 232 164 266 154 C304 162 344 170 386 162 C416 154 436 126 456 108', 8);
    let plateLines = '';
    for (let k = 2; k < plates.length - 2; k += 1) { const [x, y] = plates[k]; plateLines += '<path d="' + brush([[x - 1, y - 8], [x + 1, y + 9]], 0.6, false) + '" stroke="#8a4a24" stroke-width="1.1" fill="none" opacity=".55"/>'; }
    let scales = '';
    for (let k = 0; k < 70; k++) {
      const x = between(60, 450), y = between(60, 150);
      scales += '<path d="M' + r1(x) + ' ' + r1(y) + ' q2.8 -3.4 5.6 0" fill="none" stroke="#5a170e" stroke-width=".9" opacity=".45"/>';
    }
    let shadowHatch = '';
    for (let k = 0; k < 14; k++) { const [x, y] = plates[Math.floor(between(2, plates.length - 2))]; shadowHatch += hatch(x - 6, y + 8, 3, 7, '#3a0c06', 0.4); }
    // The body: brick-red wash, a darker back, a cream belly with plates, scales and hatching,
    // the glow of the fire on its underside, and an ink line round it all.
    const bodyArt = spines + wash(out, '#b9452b', 2, 2, 0.35)
      + '<g clip-path="url(#' + clip + ')">'
      + wash(band(back, 4, 18), '#6e2419', 3, 1, 0.5)
      + wash(band(plates, 10, 10), '#efc07a', 2, 1, 0.4) + plateLines + scales + shadowHatch
      + '<path class="dlit" d="' + outline + '" fill="url(#' + under + ')"/></g>'
      + ink(brush(out, 1.2), 2.3, 0.9);
    // A wing: a dark red membrane, lighter near the arm, inked bones and edge, and a few veins.
    const wingArt = (fill, light, cls, dx, dy, k) => {
      const P = ([x, y]) => [168 + (x - 168) * k + dx, 106 + (y - 106) * k + dy - 16];
      const S = p => r1(P(p)[0]) + ' ' + r1(P(p)[1]);
      const wrist = [250, 10], tips = [[322, -8], [372, 30], [374, 78]];
      const d = 'M' + S([166, 108]) + ' C' + S([182, 70]) + ' ' + S([190, 50]) + ' ' + S([204, 38]) + ' C' + S([220, 26]) + ' ' + S([236, 16]) + ' ' + S(wrist)
        + ' L' + S(tips[0]) + ' Q' + S([322, 22]) + ' ' + S(tips[1]) + ' Q' + S([340, 52]) + ' ' + S(tips[2]) + ' Q' + S([304, 86]) + ' ' + S([262, 124]) + ' Z';
      const mem = pathPoints(d, 8);
      const inner = [P([170, 104]), P([200, 44]), P(wrist), P([300, 20]), P([290, 60]), P([240, 100])];
      let veins = '';
      tips.forEach((t, i) => { const a = P(wrist), b = P(t), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        veins += '<path d="' + brush([m, [m[0] + 10 + i * 4, m[1] + 18 + i * 6]], 1, false) + '" stroke="#3a0c06" stroke-width=".9" fill="none" opacity=".5"/>'; });
      const bones = [[P([166, 108]), P([186, 56]), P(wrist)], ...tips.map(t => [P(wrist), P(t)])];
      return '<g class="' + cls + '">' + wash(mem, fill, 2, 2, 0.35) + wash(inner, light, 4, 1, 0.45)
        + '<path class="dlit" d="' + d + '" fill="url(#' + wingLit + ')"/>' + veins
        + ink(brush(mem, 1), 1.8, 0.85)
        + bones.map(b => ink(brush(b, 0.8, false), 3.2 * k, 0.9)).join('')
        + wash([P(wrist), [P(wrist)[0] - 6 * k, P(wrist)[1] - 12 * k], [P(wrist)[0] + 6 * k, P(wrist)[1] - 4 * k]], '#efe0c8', 0.5, 0) + '</g>';
    };
    const leg = (x, y, s2) => {
      const pts = pathPoints('M-18 -10 C-4 -18 16 -12 22 2 C26 12 30 18 40 22 C44 24 46 28 44 32 C30 34 14 30 4 20 C-6 12 -16 6 -18 -10 Z', 5);
      return '<g class="dleg" style="transform-origin:' + x + 'px ' + y + 'px;animation-delay:' + (x > 200 ? '-.35s' : '0s') + '"><g transform="translate(' + x + ' ' + y + ') scale(' + s2 + ')">' + wash(pts, '#a83c26', 1.2, 1, 0.4) + hatch(-6, 6, 3, 8, '#3a0c06', 0.4)
        + ink(brush(pts, 0.6), 1.6, 0.9)
        + [[42, 22, 54, 18], [45, 27, 56, 30], [42, 32, 49, 40]].map(([a, b, c, e]) => '<path d="M' + a + ' ' + b + ' Q' + (c - 2) + ' ' + (b - 1) + ' ' + c + ' ' + e + '" stroke="#f4e8d0" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
          + '<path d="M' + a + ' ' + b + ' Q' + (c - 2) + ' ' + (b - 1) + ' ' + c + ' ' + e + '" stroke="' + INK + '" stroke-width=".7" fill="none" opacity=".6" transform="translate(.6 .8)"/>').join('') + '</g></g>';
    };
    const part = (id, x1, x2) => '<clipPath id="' + id + '"><rect x="' + x1 + '" y="-80" width="' + (x2 - x1) + '" height="300"/></clipPath>';
    const horn = d => { const pts = pathPoints(d, 4); return wash(pts, '#efe3c8', 0.8, 1, 0.4) + ink(brush(pts, 0.5), 1.3, 0.9); };
    const jaw = pathPoints('M22 80 L56 88 C60 94 68 98 76 96 L72 104 C58 108 38 102 20 90 Z', 4);
    const brow = [[80, 74], [100, 70], [88, 80], [104, 84], [86, 88]];
    let teethTop = '', teethBottom = '';
    for (let i = 0; i < 7; i++) { const x = 25 + i * 4.6, y = 81 + i * 1.05; teethTop += '<path d="M' + r1(x) + ' ' + r1(y) + ' l1.7 4.4 l1.7 -4.4 Z" fill="#f6ecd6" stroke="' + INK + '" stroke-width=".5"/>'; }
    for (let i = 0; i < 5; i++) { const x = 28 + i * 5, y = 93 + i * 0.9; teethBottom += '<path d="M' + r1(x) + ' ' + r1(y) + ' l1.6 -4 l1.6 4 Z" fill="#f6ecd6" stroke="' + INK + '" stroke-width=".5"/>'; }
    return '<svg viewBox="0 -64 490 260"><defs>'
      + '<g id="' + bodyId + '">' + bodyArt + '</g>'   // the body, drawn once and shown three times (below)
      + linear(under, [[0, 'rgba(255,170,60,0)'], [0.55, 'rgba(255,150,50,0)'], [1, 'rgba(255,200,100,.75)']])
      + linear(wingLit, [[0, 'rgba(255,150,50,0)'], [0.6, 'rgba(255,150,50,.04)'], [1, 'rgba(255,190,90,.6)']])
      + radial(mouth, [[0, '#ffffff'], [0.35, '#ffe08a'], [0.7, '#ff7a1a'], [1, '#c22a00']], 0.2, 0.45, 0.9)
      + '<clipPath id="' + clip + '"><path d="' + outline + '"/></clipPath>'
      + part(headClip, -20, 96) + part(midClip, 74, 392) + part(tailClip, 378, 500) + glowFilter(glow, 2.5) + '</defs>'
      + wingArt('#4e1610', '#7a2a1c', 'dwing far', -30, 2, 1.2)
      + leg(270, 146, 1.1)
      + '<g clip-path="url(#' + midClip + ')"><use href="#' + bodyId + '"/></g>'
      + '<g class="dtail">' + wash([[454, 104], [478, 88], [472, 106], [486, 118], [456, 112]], '#7a2618', 0.6, 1) + ink(brush([[454, 104], [478, 88], [472, 106], [486, 118], [456, 112]], 0.5), 1.4)
      + '<g clip-path="url(#' + tailClip + ')"><use href="#' + bodyId + '"/></g></g>'
      + leg(156, 148, 1.3)
      + '<g class="dhead"><g clip-path="url(#' + headClip + ')"><use href="#' + bodyId + '"/></g>'
      + horn('M62 56 C78 40 98 30 122 28 C102 38 88 48 80 62 Z') + horn('M52 56 C62 42 76 34 94 34 C80 42 70 50 66 62 Z')
      + hatch(84, 40, 4, 6, '#7a6a50', 0.6)
      + wash(brow, '#6e2419', 0.6, 1) + ink(brush(brow, 0.5), 1.2)
      + '<path class="dmouth" d="M24 78 L68 90 L18 108 Z" fill="url(#' + mouth + ')" filter="url(#' + glow + ')"/>'
      + '<g class="djaw">' + wash(jaw, '#4a1410', 0.8, 1) + ink(brush(jaw, 0.5), 1.4) + teethBottom + '</g>'
      + teethTop
      + ink(brush([[38, 60], [46, 56.5], [58, 56.5], [66, 60]], 0.4, false), 2.4)
      + '<ellipse cx="56" cy="65" rx="5.2" ry="3" fill="#ffd23f" stroke="' + INK + '" stroke-width="1"/><ellipse cx="56" cy="65" rx="1.1" ry="2.5" fill="' + INK + '"/>'
      + '<circle cx="54.6" cy="63.8" r=".8" fill="#fff"/>'
      + ink('M23 67 q3 -2 6 0'.replace('q3 -2 6 0', 'Q26 65 29 67'), 1.6) + '</g>'
      + wingArt('#8e2a1c', '#c4553a', 'dwing', 0, 0, 1.35) + '</svg>';
  },

  /** Legendary: the crown, painted: gold wash, inked, with hatching on its shaded side and jewels. */
  storyCrown() {
    const points = polyPts([[8, 76], [12, 30], [30, 56], [37, 18], [52, 54], [60, 6], [68, 54], [83, 18], [90, 56], [108, 30], [112, 76]], 7);
    const cap = pathPoints('M22 64 C24 32 96 32 98 64 Z', 5), bandPts = boxPts(6, 64, 114, 80, 8);
    let pearls = '';
    for (let x = 12; x <= 108; x += 8) pearls += '<circle cx="' + x + '" cy="' + r1(63 + between(-0.4, 0.4)) + '" r="2" fill="#fbf3e2" stroke="' + INK + '" stroke-width=".5"/>';
    const gem = (pts, color, hi) => wash(pts, color, 0.4, 1) + ink(brush(pts, 0.3), 0.9) + '<circle cx="' + r1(pts[0][0] + 1) + '" cy="' + r1(pts[0][1] + 1.5) + '" r="1" fill="' + hi + '"/>';
    return '<svg viewBox="0 -4 120 90">'
      + wash(cap, '#a3243c', 1, 1) + hatch(70, 44, 4, 8, '#4a0414', 0.5) + ink(brush(cap, 0.6), 1.2, 0.8)
      + wash(points, '#f2c14e', 1, 2, 0.4)
      + [[12, 30], [37, 18], [60, 6], [83, 18], [108, 30]].map(([x, y]) => wash([[x, y + 3], [x - 4, y + 34], [x + 1, y + 34]], '#ffe596', 0.6, 0, 0)).join('')   // light on the left of each point
      + hatch(92, 50, 4, 9, '#8a5a14', 0.55) + hatch(66, 34, 3, 8, '#8a5a14', 0.45)
      + ink(brush(points, 0.6), 1.6, 0.9)
      + [[12, 28], [37, 16], [83, 16], [108, 28]].map(([x, y]) => { const b = blob(x, y, 4.5, 8, 1, 0.08); return wash(b, '#f6cf5c', 0.3, 0) + ink(brush(b, 0.3), 1) + '<circle cx="' + (x - 1.4) + '" cy="' + (y - 1.4) + '" r="1.2" fill="#fff"/>'; }).join('')
      + ink(brush([[60, -2], [60, 12]], 0.3, false), 4, 0.9, '#7a4a08') + ink(brush([[54, 4], [66, 4]], 0.3, false), 4, 0.9, '#7a4a08')
      + '<path d="M60 -2 L60 12 M54 4 L66 4" stroke="#ffd23f" stroke-width="2.2" stroke-linecap="round"/>'
      + wash(bandPts, '#e9b23e', 1, 1) + hatch(80, 66, 6, 10, '#8a5a14', 0.4) + ink(brush(bandPts, 0.6), 1.6) + pearls
      + gem(blob(60, 72, 6.5, 9, 0.75, 0.05), '#d8264e', '#ffd0dc')
      + gem([[31.5, 67], [36.5, 72], [31.5, 77], [26.5, 72]], '#3a6aff', '#dfe8ff') + gem([[88.5, 67], [93.5, 72], [88.5, 77], [83.5, 72]], '#2fc46a', '#dfffe8')
      + '</svg>';
  },

  /**
   * A storybook flame, three frames of hand-drawn tongues (red, orange and yellow, inked round
   * the outside) that the page flips between, like a hand-drawn cartoon, instead of a smooth
   * flicker. 40 by 90 units, its foot at the bottom middle. The frames go in an SVG's defs once
   * and every flame on screen shows one of them with <use>, so a whole fire costs little.
   */
  storyFlame(id) {   // returns the three frames as <g id="id-0">, <g id="id-1">, <g id="id-2">, for an SVG's defs
    let frames = '';
    for (let f = 0; f < 3; f++) {
      const tip = [20 + between(-6, 6), between(2, 10)], lean = between(-3, 3);
      const outer = [[5, 90], [2, 74], [6, 58], [between(2, 6), between(40, 46)], [11, 48], [13 + lean, 30], tip, [27 + lean, 26], [30, 40], [between(34, 38), between(30, 36)], [34, 52], [38, 72], [35, 90]];
      const shrink = (pts, k) => pts.map(([x, y]) => [20 + (x - 20) * k, 90 - (90 - y) * k * 0.95]);
      frames += '<g id="' + id + '-' + f + '">' + wash(outer, '#e2492a', 1.2, 1, 0.45) + wash(shrink(outer, 0.72), '#f6953a', 1.2, 0)
        + wash(shrink(outer, 0.42), '#ffe08a', 1, 0) + ink(brush(outer, 0.8), 1.6, 0.85) + '</g>';
    }
    return frames;
  },

  /**
   * Storybook hills across the bottom of a window w by h: layers from the back, each
   * { y, rise, color, inkOp }, wobbly ridges with a watercolour wash and an ink line along the
   * top, and grass tufts on the nearest. castle puts a little castle on the back hill at that x.
   */
  storyHills(w, h, layers, castle = null) {
    let out = '';
    layers.forEach((L, li) => {
      const n = smoothNoise(), pts = [[-30, h + 20]];
      for (let x = -30; x <= w + 30; x += 40) pts.push([x, L.y - (n(x / 260) + 1) * 0.5 * L.rise - Math.sin(x / 520 + li) * L.rise * 0.3]);
      pts.push([w + 30, h + 20]);
      out += wash(pts, L.color, 4, 1, 0.45) + ink(brush(pts.slice(1, -1), 2, false), 2.2, L.inkOp ?? 0.8);
      if (li === 0 && castle !== null) {   // a castle on the far hill, standing on a rocky knoll
        const k = h / 1500, near = pts.filter(p => Math.abs(p[0] - castle) < 150 * k);
        const top = Math.min(...near.map(p => p[1])), low = Math.max(...near.map(p => p[1]));
        out += '<g transform="translate(' + r1(castle) + ' ' + r1(top + 4 * k) + ') scale(' + r1(k * 100) / 100 + ')">' + ART.storyCastle((low - top) / k + 30) + '</g>';
      }
      if (li === layers.length - 1) for (let x = 10; x < w; x += between(30, 70)) {   // grass tufts
        const y = pts[Math.min(pts.length - 2, Math.max(1, Math.round((x + 30) / 40) + 1))][1];
        out += '<path d="M' + r1(x) + ' ' + r1(y + 3) + ' l-3 -9 M' + r1(x + 3) + ' ' + r1(y + 3) + ' l1 -11 M' + r1(x + 6) + ' ' + r1(y + 3) + ' l4 -8" stroke="' + INK + '" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>';
      }
    });
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + out + '</svg>';
  },

  /**
   * Legendary: a storybook castle, about 300 by 230 units, its foot at (0, 0): a rocky knoll
   * that reaches drop units down (so it sits on any hill), a battlemented wall with a gate,
   * round towers with pointed roofs and lit windows, and a flag that waves on the keep.
   */
  storyCastle(drop = 40) {
    const stone = '#8c6a5c', shade = '#5e4038', roof = '#4b2440', lit = '#ffcf6a';
    let art = '';
    const knoll = [[-200, drop], [-180, drop * 0.6], [-150, 14], [-118, 2], [-60, -4], [0, -6], [70, -3], [126, 4], [156, 18], [186, drop * 0.6], [206, drop]];
    art += wash(knoll, '#4a1a16', 3, 1, 0) + hatch(-120, 14, 5, 14, INK, 0.35) + hatch(70, 18, 5, 14, INK, 0.35)
         + ink(brush(knoll.slice(2, -2), 1.2, false), 2, 0.85);
    const window = (x, y, s2) => '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(s2 * 2.4) + '" fill="' + lit + '" opacity=".25"/>'
      + '<path d="M' + r1(x - s2) + ' ' + r1(y + s2 * 1.4) + ' L' + r1(x - s2) + ' ' + r1(y - s2 * 0.4) + ' Q' + r1(x) + ' ' + r1(y - s2 * 1.8) + ' ' + r1(x + s2) + ' ' + r1(y - s2 * 0.4)
      + ' L' + r1(x + s2) + ' ' + r1(y + s2 * 1.4) + ' Z" fill="' + lit + '" stroke="' + INK + '" stroke-width=".8"/>';
    const bricks = (x0, y0, x1, y1, n) => { let b = ''; for (let i = 0; i < n; i++) { const x = between(x0 + 4, x1 - 10), y = between(y0 + 6, y1 - 4);
      b += '<path d="M' + r1(x) + ' ' + r1(y) + ' h' + r1(between(5, 9)) + '" stroke="' + INK + '" stroke-width=".8" opacity=".45"/>'; } return b; };
    // A round tower: a body shaded on its right, a band of stone under an overhanging cone roof.
    const tower = (x, w, th, windows) => {
      const body = boxPts(x - w / 2, -th, x + w / 2, 2, 12);
      let t = wash(body, stone, 1, 1, 0.4) + wash(boxPts(x + w * 0.15, -th, x + w / 2, 2, 12), shade, 1, 0).replace('<path', '<path opacity=".6"')
        + bricks(x - w / 2, -th, x + w / 2, 0, Math.round(th / 14)) + ink(brush(body, 0.6), 1.6, 0.9);
      windows.forEach(f => { t += window(x, -th * f, w * 0.09); });
      const cone = [[x - w / 2 - 6, -th + 2], [x - w * 0.2, -th - w * 0.6], [x, -th - w * 1.35], [x + w * 0.22, -th - w * 0.6], [x + w / 2 + 6, -th + 2]];
      t += wash(cone, roof, 0.8, 1, 0.4) + wash([[x + 2, -th - w * 1.2], [x + w * 0.22, -th - w * 0.6], [x + w / 2 + 6, -th + 2], [x + w * 0.1, -th + 2]], '#2a1028', 0.6, 0).replace('<path', '<path opacity=".55"')
        + ink(brush(cone, 0.5), 1.8, 0.9);
      for (let i = 1; i < 4; i++) t += '<path d="M' + r1(x - w / 2 - 4 + i * 2) + ' ' + r1(-th - i * w * 0.16) + ' L' + r1(x + w / 2 + 4 - i * 2) + ' ' + r1(-th - i * w * 0.16) + '" stroke="' + INK + '" stroke-width=".7" opacity=".35"/>';
      return t;
    };
    // Behind the wall: the tall keep with the flag, and a thin turret.
    art += tower(-22, 54, 168, [0.75, 0.5]) + tower(34, 26, 140, [0.7]);
    // The flagpole stands right on the keep's roof tip (it starts a little inside the roof so no gap shows).
    const pole = [-22, -168 - 54 * 1.35];
    art += ink('M' + pole[0] + ' ' + r1(pole[1] + 6) + ' L' + pole[0] + ' ' + r1(pole[1] - 30), 3.4)
         + '<path d="M' + (pole[0] - 0.6) + ' ' + r1(pole[1] + 2) + ' L' + (pole[0] - 0.6) + ' ' + r1(pole[1] - 28) + '" stroke="#e8d8b0" stroke-width="1" opacity=".7"/>'
         + '<circle cx="' + pole[0] + '" cy="' + r1(pole[1] - 31) + '" r="2.6" fill="#ffcf6a" stroke="' + INK + '" stroke-width="1"/>'
         + (() => { const [px2, py] = pole, flag = polyPts([[px2 + 1, py - 29], [px2 + 40, py - 25], [px2 + 28, py - 19.5], [px2 + 42, py - 12], [px2 + 1, py - 10]], 5);
             return '<g class="castleflag">' + wash(flag, '#c8301e', 0.3, 0) + ink(brush(flag, 0.2), 1.3) + '</g>'; })();
    // The wall: battlements along the top, a gate with a portcullis in the middle.
    const wall = [[-108, 2], [-108, -58]];
    for (let x = -108; x < 108; x += 18) wall.push([x, -66], [x + 9, -66], [x + 9, -58], [x + 18, -58]);
    wall.push([108, -58], [108, 2]);
    art += wash(polyPts(wall, 10), stone, 1, 1, 0.4) + wash(boxPts(-108, -58, 108, -50, 12), shade, 0.6, 0).replace('<path', '<path opacity=".5"')
         + bricks(-108, -56, 108, 0, 18) + ink(brush(polyPts(wall, 6), 0.4), 1.7, 0.9);
    const gate = [[-16, 2], [-16, -26], [-8, -38], [0, -41], [8, -38], [16, -26], [16, 2]];
    art += wash(gate, '#1e0c10', 0.4, 0) + ink(brush(gate, 0.3), 1.8);
    for (let x = -11; x <= 11; x += 5.5) art += '<path d="M' + x + ' -36 L' + x + ' 2" stroke="#6a4a3a" stroke-width="1.2"/>';
    art += '<path d="M-16 -20 H16 M-16 -9 H16" stroke="#6a4a3a" stroke-width="1.2"/>' + '<circle cx="0" cy="-16" r="14" fill="' + lit + '" opacity=".12"/>';
    // The wall's two corner towers, in front.
    art += tower(-112, 40, 112, [0.68, 0.38]) + tower(112, 36, 98, [0.6]);
    return art;
  },

  /**
   * Primordial: the young world, painted: a molten orange ball lit from the top left, dark crust
   * plates inked round their edges, glowing lava cracks between them (the glow is magic, so it
   * stays bright), cross-hatching on the night side and an ink rim. 400 by 400 units. The plates
   * and lava roll round as one tile shown three times (with <use>), like the old world().
   */
  storyWorld() {
    const clip = uid('clip'), plates = uid('plates'), lava = uid('lava'), night = uid('night');
    let p = '';
    for (let i = 0; i < 16; i++) {
      const x = between(0, 400), y = between(20, 380), r = between(22, 58), b = blob(x, y, r, 9, between(0.6, 1), 0.3);
      p += wash(b, i % 3 ? '#3a1408' : '#4e1c0c', 2, 1, 0.4) + ink(brush(b, 1.2), 1.8, 0.8)
        + hatch(x - r * 0.4, y + r * 0.1, 3, r * 0.5, '#1a0602', 0.5);
    }
    let l = '';
    for (let i = 0; i < 10; i++) l += '<path d="' + jagged(between(0, 400), between(0, 400), between(0, 400), between(0, 400), 6, 30).d + '"/>';
    const use = id => [-400, 0, 400].map(x => '<use href="#' + id + '" x="' + x + '"/>').join('');
    const ball = blob(200, 200, 199, 40, 1, 0.01);
    let shade = '';
    for (let i = 0; i < 26; i++) {   // cross-hatching on the night side (lower right)
      const a = between(-0.3, 1.6), d = between(120, 190), x = 200 + Math.cos(a) * d, y = 200 + Math.sin(a) * d;
      shade += hatch(x, y, 4, 22, '#1a0602', 0.5);
    }
    return '<svg viewBox="0 0 400 400"><defs><clipPath id="' + clip + '"><circle cx="200" cy="200" r="200"/></clipPath>'
      + '<g id="' + plates + '">' + p + '</g>'
      + '<g id="' + lava + '">' + l + '</g>'
      + radial(night, [[0, 'rgba(0,0,0,0)'], [0.42, 'rgba(0,0,0,0)'], [0.7, 'rgba(30,6,2,.55)'], [1, 'rgba(20,4,2,.85)']], 0.3, 0.25, 0.95) + '</defs>'
      + '<g clip-path="url(#' + clip + ')">'
      + wash(ball, '#c8461a', 4, 2, 0.4) + wash(blob(150, 135, 140, 14, 0.9, 0.2), '#f08a34', 6, 1, 0.5) + wash(blob(125, 110, 62, 10, 0.9, 0.3), '#ffd88a', 4, 1, 0.5)
      + '<g class="roll">' + use(plates) + '</g>'
      + '<g class="roll lava" fill="none" stroke-linecap="round" stroke-linejoin="round">'
      + '<g stroke="' + INK + '" stroke-width="7" opacity=".55">' + use(lava) + '</g>'
      + '<g stroke="#ff6a1a" stroke-width="4">' + use(lava) + '</g>'
      + '<g stroke="#ffe08a" stroke-width="1.4">' + use(lava) + '</g></g>'
      + '<circle cx="200" cy="200" r="200" fill="url(#' + night + ')"/>' + shade + '</g>'
      + ink(brush(ball, 1.5), 3.4, 0.9)
      + '<path d="M60 120 Q90 60 160 40" fill="none" stroke="#fff3c8" stroke-width="5" stroke-linecap="round" opacity=".5"/></svg>';
  },

  /**
   * Primordial: a meteor len by h pixels, flying left: an inked rock at the left end, its front
   * glowing hot, and a painted tail of fire (yellow, orange, red washes with wavy edges) behind it.
   */
  storyMeteor(len, h) {
    const r = h * 0.34, hx = h * 0.5, hy = h / 2, tail = [];
    for (let k = 0; k <= 8; k++) { const x = hx + (len - hx) * k / 8, half = r * 1.05 * (1 - k / 8.6) + Math.sin(k * 1.7) * r * 0.15; tail.push([x, hy - half]); }
    for (let k = 8; k >= 0; k--) { const x = hx + (len - hx) * k / 8, half = r * 1.05 * (1 - k / 8.6) + Math.cos(k * 1.3) * r * 0.15; tail.push([x, hy + half]); }
    const shrink = (f, g) => tail.map(([x, y]) => [hx + (x - hx) * f, hy + (y - hy) * g]);
    const rock = blob(hx, hy, r, 8, 0.85, 0.25);
    return '<svg width="' + r1(len) + '" height="' + r1(h) + '" viewBox="0 0 ' + r1(len) + ' ' + r1(h) + '" style="overflow:visible">'
      + wash(tail, '#d8401a', 1, 1, 0.45) + wash(shrink(0.7, 0.7), '#ff9a3a', 1, 0) + wash(shrink(0.4, 0.45), '#ffe08a', 1, 0)
      + ink(brush(tail, 0.6), Math.max(1, h * 0.06), 0.6)
      + wash(rock, '#5a4438', 0.4, 0) + wash(blob(hx - r * 0.3, hy - r * 0.1, r * 0.55, 6, 0.8, 0.2), '#ffcf7a', 0.3, 0)
      + ink(brush(rock, 0.4), Math.max(1, h * 0.08), 0.9) + '</svg>';
  },

  /**
   * Primordial: the first shore, w by h, across the bottom of the window: dark rocks inked along
   * their tops, pools of glowing green ooze, domed mats of the first life (stacked, inked layers),
   * and curling fern fronds.
   */
  storyShore(w, h) {
    let out = '';
    const ridge = (y0, rise, fill, op) => { const n = smoothNoise(), pts = [[-30, h + 20]];
      for (let x = -30; x <= w + 30; x += 40) pts.push([x, y0 - (n(x / 200) + 1) * 0.5 * rise]);
      pts.push([w + 30, h + 20]);
      return [pts, wash(pts, fill, 3, 1, 0.45) + ink(brush(pts.slice(1, -1), 2, false), 2.2, op)]; };
    const [back] = ridge(h * 0.8, h * 0.08, '#2c2434', 0.6);
    out += ridge(h * 0.8, h * 0.08, '#2c2434', 0.6)[1];
    for (let i = 0; i < 7; i++) {   // pools of glowing ooze
      const x = between(0.05, 0.95) * w, y = h * between(0.86, 0.95), rx = between(50, 120);
      const pool = blob(x, y, rx, 12, 0.22, 0.1);
      out += '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="' + r1(rx * 1.3) + '" ry="' + r1(rx * 0.45) + '" fill="#9bd14a" opacity=".18"/>'
        + wash(pool, '#7cc23a', 2, 1, 0.5) + wash(blob(x - rx * 0.2, y - rx * 0.04, rx * 0.5, 8, 0.2, 0.1), '#d8ff8a', 1, 0)
        + ink(brush(pool, 0.8), 1.8, 0.8);
      for (let k = 0; k < 3; k++) out += '<circle cx="' + r1(x + between(-rx * 0.6, rx * 0.6)) + '" cy="' + r1(y + between(-4, 2)) + '" r="' + r1(between(2.5, 5)) + '" fill="none" stroke="' + INK + '" stroke-width="1" opacity=".7"/>';
    }
    for (let i = 0; i < 6; i++) {   // stromatolites: domes of stacked layers
      const x = between(0.03, 0.97) * w, y = h * between(0.84, 0.9), r = between(22, 42);
      for (let k = 3; k >= 0; k--) { const d = [[x - r * (1 - k * 0.18), y - k * r * 0.22], [x - r * 0.6 * (1 - k * 0.15), y - r * 0.5 - k * r * 0.22], [x, y - r * 0.62 - k * r * 0.22], [x + r * 0.6 * (1 - k * 0.15), y - r * 0.5 - k * r * 0.22], [x + r * (1 - k * 0.18), y - k * r * 0.22]];
        out += wash(d, k % 2 ? '#6a5a48' : '#7c6a52', 1, 0) + ink(brush(d, 0.6, false), 1.4, 0.8); }
    }
    for (let i = 0; i < 9; i++) {   // ferns: a curling stem with leaflets, and a fiddlehead
      const x = between(0.02, 0.98) * w, y = h * between(0.9, 0.99), t = between(60, 120), lean = between(-0.5, 0.5), stem = [];
      for (let k = 0; k <= 6; k++) stem.push([x + lean * t * (k / 6) ** 2 + Math.sin(k) * 3, y - t * k / 6]);
      let fr = '';
      stem.slice(1, -1).forEach(([sx, sy], k) => { const l = t * 0.32 * (1 - k / 6); [-1, 1].forEach(side => {
        const leaf = [[sx, sy], [sx + side * l * 0.6, sy - l * 0.45], [sx + side * l, sy - l * 0.25], [sx + side * l * 0.5, sy + 2]];
        fr += wash(leaf, '#3f7a3a', 0.6, 0) + ink(brush(leaf, 0.4), 1, 0.7); }); });
      const [tx, ty] = stem[stem.length - 1], curl = [];
      for (let a = 0; a < 4.5; a += 0.5) curl.push([tx + Math.cos(a) * (9 - a * 1.7) * (lean > 0 ? 1 : -1), ty - 6 + Math.sin(a) * (9 - a * 1.7)]);
      out += fr + ink(brush(stem, 0.6, false), 2, 0.9) + ink(brush(curl, 0.4, false), 1.8, 0.9);
    }
    out += ridge(h * 0.99, h * 0.03, '#1c1622', 0.8)[1];
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + out + '</svg>';
  },

  /**
   * Immortal: the phoenix, painted (same viewBox, classes and joints as phoenix(), so the same
   * flapping, flicking and perching work): flame-shaped feathers washed red to gold and inked,
   * with a quill line down each, a gold body with a pale breast, plumes trailing from the tail
   * with inked eye-spots, a cream hooked beak and a white-hot eye (that glow is magic).
   */
  storyPhoenix() {
    const rot = (x, y, a) => { const c = Math.cos(a * Math.PI / 180), s2 = Math.sin(a * Math.PI / 180); return [x * c - y * s2, x * s2 + y * c]; };
    // A feather from the origin out to len at angle a: wide w, with a flicked tip; tip paints its outer third.
    const feather = (len, w, a, fill, tip, cls = '') => {
      const pts = [[0, 0], [len * 0.25, -w], [len * 0.65, -w * 0.9], [len, -w * 0.25], [len * 1.02, w * 0.45], [len * 0.86, w * 0.45], [len * 0.55, w * 0.8], [len * 0.2, w * 0.6]].map(([x, y]) => rot(x, y, a));
      const outer = [[len * 0.62, -w * 0.9], [len, -w * 0.25], [len * 1.02, w * 0.45], [len * 0.86, w * 0.45], [len * 0.6, w * 0.78]].map(([x, y]) => rot(x, y, a));
      const q = [rot(len * 0.05, 0, a), rot(len * 0.5, w * 0.05, a), rot(len * 0.88, w * 0.1, a)];
      return '<g' + (cls ? ' class="' + cls + '"' : '') + '>' + wash(pts, fill, 0.6, 1, 0.4) + (tip ? wash(outer, tip, 0.6, 0) : '')
        + ink(brush(pts, 0.5), 1.3, 0.85) + '<path d="' + brush(q, 0.3, false) + '" fill="none" stroke="#7a1400" stroke-width="1" opacity=".6"/></g>';
    };
    // A tongue of flame from (bx, by) streaming out at angle ang (degrees), len long and wid wide
    // at its foot, curling as it goes: red outside, orange, then a yellow core, with a soft ink
    // line round it. phase changes how it curls, so each frame of a flame is a little different.
    const tongue = (bx, by, ang, len, wid, phase) => {
      const a = ang * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      const shape = (k, w2) => { const l = [], r = [];
        for (let j = 0; j <= 6; j++) { const t = j / 6, curl = Math.sin(t * Math.PI * 1.3 + phase) * wid * 0.9 * t, half = w2 * (1 - t) ** 0.85;
          const cx = bx + ux * len * k * t + nx * curl, cy = by + uy * len * k * t + ny * curl;
          l.push([cx + nx * half, cy + ny * half]); r.unshift([cx - nx * half, cy - ny * half]); }
        return l.concat(r.slice(1)); };
      const outer = shape(1, wid), mid = shape(0.72, wid * 0.62), core = shape(0.42, wid * 0.32);
      return wash(outer, '#e0401a', 0.4, 0) + wash(mid, '#ff8a2a', 0.3, 0) + wash(core, '#ffe08a', 0.2, 0) + ink(brush(outer, 0.3), 1, 0.45);
    };
    // A flame mane: tongues at the given feet, drawn three times a little differently; the page
    // flips between the three frames (class "mane"), like Legendary's hand-drawn fire.
    const mane = feet => '<g class="mane">' + [0, 1, 2].map(f => '<g class="f' + f + '">'
      + feet.map(([x, y, ang, len, wid]) => tongue(x, y, ang + between(-8, 8), len * between(0.85, 1.15), wid, between(0, 6))).join('') + '</g>').join('') + '</g>';
    const wing = (cls, tilt, shade) => {
      let f = '';
      // Flames streaming off the tips of the long feathers.
      const tips = [];
      for (let i = 1; i < 9; i += 3) { const a = -168 + i * 12 + tilt, len = 150 - Math.abs(i - 3) * 9; tips.push([...rot(len * 0.92, 0, a), a, 32, 7]); }
      for (let i = 0; i < 9; i++) f += feather(150 - Math.abs(i - 3) * 9, 13, -168 + i * 12 + tilt, '#c42a12', '#ffb02e');
      for (let i = 0; i < 8; i++) f += feather(98 - Math.abs(i - 3) * 5, 12, -160 + i * 12 + tilt, '#f0601a', '#ffd04a');
      for (let i = 0; i < 7; i++) f += feather(54, 11, -150 + i * 13 + tilt, '#ffb43a', '#fff0b0');
      return '<g class="' + cls + '" transform="translate(150 92)" opacity="' + shade + '">' + mane(tips) + f + '</g>';
    };
    let tail = '';
    [[-14, 1], [-4, 0.95], [8, 0.9], [20, 0.85], [-26, 0.8], [32, 0.7], [44, 0.6]].forEach(([bend, op], i) => {
      const ex = -64 + i * 3, ey = 150 + bend * 2.2, wd = (9 - i * 0.8).toFixed(1);
      const d = 'M104 108 C70 ' + (118 + bend) + ' 20 ' + (140 + bend * 1.6) + ' ' + ex + ' ' + ey;

      tail += '<g class="plume" style="animation-delay:-' + (i * 0.23).toFixed(2) + 's" opacity="' + op + '">'
        + '<path d="' + d + '" stroke="' + INK + '" stroke-width="' + (+wd + 2.6) + '" fill="none" stroke-linecap="round" opacity=".85"/>'
        + '<path d="' + d + '" stroke="#ff7a1a" stroke-width="' + wd + '" fill="none" stroke-linecap="round"/>'
        + '<path d="' + d + '" stroke="#ffd23f" stroke-width="' + (wd * 0.35).toFixed(1) + '" fill="none" stroke-linecap="round" opacity=".8"/>'
        + '<g class="flick tuft">' + tongue(ex - 4, ey, 160 + bend * 0.8, 26, 6, i) + '</g>'
        + '<ellipse cx="' + ex + '" cy="' + ey + '" rx="8" ry="5.5" fill="#ffd23f" stroke="' + INK + '" stroke-width="1.6"/><ellipse cx="' + ex + '" cy="' + ey + '" rx="4.6" ry="3.2" fill="none" stroke="#c22a00" stroke-width="1.6"/><circle cx="' + ex + '" cy="' + ey + '" r="2.2" fill="' + INK + '"/></g>';
    });
    // The mane of fire along the neck and back, streaming back from the head.
    // The back's flames rise behind the wings; the neck's stream back over the shoulder, in front.
    const licks = mane([[112, 90, -150, 62, 10], [128, 80, -144, 74, 11], [144, 76, -138, 80, 11], [160, 75, -132, 72, 10]]);
    const neckFire = mane([[178, 66, -150, 58, 9], [190, 60, -144, 52, 8.5], [200, 56, -138, 44, 7.5]]);
    let crest = '';
    for (let i = 0; i < 5; i++) crest += feather(34 - i * 3, 5, -120 + i * 16, '#f0601a', '#ffd04a');
    const body = pathPoints('M96 108 C104 84 136 74 166 76 C178 66 190 56 204 56 C216 56 222 66 218 76 C212 90 194 98 178 100 C152 114 118 118 96 108 Z', 5);
    const breast = pathPoints('M120 106 C140 96 166 90 186 92 C176 100 152 110 120 106 Z', 4);
    const beak = pathPoints('M214 62 C226 60 240 62 248 68 C250 74 246 82 240 86 C242 80 240 76 236 75 C230 76 224 78 216 79 Z', 3);
    let ruff = '';
    for (let i = 0; i < 5; i++) ruff += '<g transform="translate(' + (180 + i * 4) + ' ' + (88 - i * 5) + ')">' + feather(26 - i * 2, 6, 150 + i * 6, '#ffb43a', '#fff0b0') + '</g>';
    return '<svg viewBox="-80 -70 360 260" overflow="visible">'
      + tail + wing('pw-far', 10, 0.75)
      + wash(body, '#ff8a2a', 1.2, 2, 0.4) + wash(breast, '#ffe08a', 0.8, 1) + hatch(130, 106, 4, 8, '#7a1400', 0.45) + hatch(160, 98, 3, 7, '#7a1400', 0.4)
      + ink(brush(body, 0.8), 1.8, 0.9)
      + licks
      + '<g transform="translate(200 56)">' + crest + '</g>'
      + ruff
      + wash(beak, '#ffe9a0', 0.5, 0) + wash([[236, 75], [248, 68], [246, 80], [240, 86]], '#d9a050', 0.3, 0) + ink(brush(beak, 0.4), 1.6, 0.9)
      + '<path d="M216 72 Q226 72 236 74" stroke="' + INK + '" stroke-width="1.1" fill="none"/>'
      + '<circle cx="204" cy="67" r="12" fill="#fff6c0" opacity=".55"/>'
      + '<path d="M194 68 C198 62 206 61 212 64 C208 70 200 72 194 68 Z" fill="#fff" stroke="' + INK + '" stroke-width="1"/><circle cx="205" cy="66.4" r="2.4" fill="#ff2a00"/><circle cx="205" cy="66.4" r="1" fill="' + INK + '"/>'
      + '<path d="' + brush([[190, 62], [198, 56.5], [208, 56.5], [216, 62]], 0.4, false) + '" fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round"/>'
      + wing('pw-near', -6, 1) + neckFire + '</svg>';
  },

  /**
   * Mythic: the temple of the gods, painted, w units wide (viewBox 300 by 230): three marble steps,
   * six fluted columns, a gold-trimmed beam and a pediment with a sun in it, washed in cream,
   * hatched in its shadows and inked.
   */
  storyTemple() {
    const marble = '#f3e6c8', shade = '#c9b48e', gold = '#e8b84a';
    let art = '';
    const block = (x0, y0, x1, y1, fill) => { const b = boxPts(x0, y0, x1, y1, 14); return wash(b, fill, 0.8, 1, 0.4) + ink(brush(b, 0.5), 1.6, 0.9); };
    art += block(10, 206, 290, 222, shade) + block(22, 192, 278, 206, marble) + block(34, 178, 266, 192, marble);   // steps
    art += hatch(40, 196, 6, 8, INK, 0.3) + hatch(200, 210, 6, 8, INK, 0.3);
    for (let i = 0; i < 6; i++) {   // columns
      const x = 52 + i * 39.2, col = boxPts(x - 11, 84, x + 11, 178, 12);
      art += wash(col, marble, 0.8, 1, 0.4) + wash(boxPts(x + 3, 84, x + 11, 178, 12), shade, 0.6, 0).replace('<path', '<path opacity=".7"');
      for (const fx2 of [-5, 0, 5]) art += '<path d="' + brush([[x + fx2, 88], [x + fx2 + between(-0.6, 0.6), 130], [x + fx2, 174]], 0.4, false) + '" stroke="' + INK + '" stroke-width=".8" fill="none" opacity=".45"/>';
      art += ink(brush(col, 0.4), 1.6, 0.9) + block(x - 15, 78, x + 15, 86, marble) + block(x - 14, 172, x + 14, 179, marble);
    }
    art += block(24, 62, 276, 78, marble) + wash(boxPts(24, 70, 276, 74, 20), gold, 0.4, 0);   // the beam, with a gold band
    for (let x = 34; x < 270; x += 16) art += '<path d="M' + x + ' 64 v12 M' + (x + 4) + ' 64 v12" stroke="' + INK + '" stroke-width=".8" opacity=".5"/>';
    const ped = polyPts([[16, 62], [150, 8], [284, 62]], 14);
    art += wash(ped, marble, 1, 1, 0.4) + wash(polyPts([[150, 8], [284, 62], [150, 62]], 14), shade, 0.8, 0).replace('<path', '<path opacity=".5"')
         + ink(brush(ped, 0.6), 2, 0.9) + ink(brush(polyPts([[40, 56], [150, 18], [260, 56]], 14).slice(0, -6), 0.5, false), 1.2, 0.6);
    const sun = blob(150, 42, 11, 10, 1, 0.04);
    for (let k = 0; k < 10; k++) { const a = k / 10 * 2 * Math.PI; art += '<path d="M' + r1(150 + Math.cos(a) * 13) + ' ' + r1(42 + Math.sin(a) * 13) + ' L' + r1(150 + Math.cos(a) * 18) + ' ' + r1(42 + Math.sin(a) * 18) + '" stroke="' + gold + '" stroke-width="2.4" stroke-linecap="round"/>'; }
    art += wash(sun, gold, 0.4, 1) + ink(brush(sun, 0.3), 1.2, 0.8);
    for (const [x, y] of [[16, 62], [150, 8], [284, 62]]) { const a = blob(x, y - 6, 6, 7, 1, 0.1); art += wash(a, gold, 0.3, 0) + ink(brush(a, 0.3), 1.1, 0.8); }
    return '<svg viewBox="0 0 300 230" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Mythic: a storybook lightning bolt along a line of points (from jagged()): a ribbon that
   * narrows from w at the top to a point, pale gold with an ink outline. Returns path markup.
   */
  storyBolt(points, w) {
    const n = points.length - 1, left = [], right = [];
    points.forEach(([x, y], i) => {
      const [ax, ay] = points[Math.max(0, i - 1)], [bx, by] = points[Math.min(n, i + 1)], len = Math.hypot(bx - ax, by - ay) || 1;
      const nx = -(by - ay) / len, ny = (bx - ax) / len, half = w * (1 - i / (n + 1)) / 2;
      left.push([x + nx * half, y + ny * half]); right.unshift([x - nx * half, y - ny * half]);
    });
    const d = 'M' + left.concat(right).map(p => r1(p[0]) + ' ' + r1(p[1])).join(' L') + ' Z';
    return '<path class="sb" d="' + d + '"/>';
  },

  /**
   * Transcendent: a floating island, painted, 200 units wide (viewBox 0 -70 200 330). A grassy
   * top with tufts, a rocky underside narrowing to a point with inked layers of stone, roots and
   * vines hanging off it, glowing crystals growing out of the rock, and a soft violet glow under
   * it. o.on picks what stands on top ('temple', 'arch' or 'trees'); o.fall adds a waterfall
   * pouring off the edge into mist, its streaks moving down (class "fall").
   */
  storyIsle(o = {}) {
    const glowId = uid('iglow'), on = o.on ?? 'trees';
    const top = [];
    for (let k = 0; k <= 12; k++) top.push([8 + k * 15.3, 52 + Math.sin(k * 1.1) * 3 + between(-2, 2)]);
    const tip = [100 + between(-14, 14), 168 + between(-8, 10)];
    const under = [[192, 54], [184, 76], [168, 96], [150, 116], [128, 140], tip, [80, 136], [58, 112], [36, 92], [18, 74], [8, 54]];
    const rock = top.concat(under.slice(1, -1));
    let art = radial(glowId, [[0, 'rgba(190,160,255,.55)'], [1, 'rgba(190,160,255,0)']]).replace('<radialGradient', '<defs><radialGradient').replace('</radialGradient>', '</radialGradient></defs>')
      + '<ellipse cx="100" cy="120" rx="110" ry="80" fill="url(#' + glowId + ')"/>';
    // The rock: a wash, darker on the right, layers of stone inked across it, hatching.
    art += wash(rock, '#7a6478', 2, 1, 0.4) + wash([[100, 56], [192, 54], [184, 76], [150, 116], tip, [104, 110]], '#4e3c52', 2, 0).replace('<path', '<path opacity=".55"');
    for (let k = 0; k < 5; k++) {
      const y = 70 + k * 16, half = 92 - k * 17;
      art += '<path d="' + brush([[100 - half, y], [100 - half * 0.4, y + between(2, 6)], [100 + half * 0.3, y - between(0, 4)], [100 + half, y + 2]], 1.4, false) + '" stroke="' + INK + '" stroke-width="1.1" fill="none" opacity=".45"/>';
    }
    art += hatch(132, 84, 5, 14, INK, 0.35) + hatch(120, 112, 4, 12, INK, 0.35) + hatch(40, 74, 3, 10, INK, 0.25);
    // Roots and vines hanging down, the vines with little leaves.
    for (let k = 0; k < 7; k++) {
      const x = between(30, 170), y0 = 72 + Math.abs(x - 100) * -0.25 + 40 - Math.abs(x - 100) * 0.3, len = between(30, 80), vine = k % 2 === 0, pts = [];
      for (let j = 0; j <= 4; j++) pts.push([x + Math.sin(j * 1.4 + k) * 5, y0 + len * j / 4]);
      art += '<path d="' + brush(pts, 0.8, false) + '" stroke="' + (vine ? '#3f6a3a' : '#3a2a30') + '" stroke-width="' + (vine ? 1.6 : 1.3) + '" fill="none" opacity=".85"/>';
      if (vine) pts.slice(1).forEach(([lx, ly], j) => { const side = j % 2 ? 1 : -1, leaf = [[lx, ly], [lx + side * 7, ly - 4], [lx + side * 9, ly + 1], [lx + side * 3, ly + 3]];
        art += wash(leaf, '#5f9a52', 0.3, 0) + ink(brush(leaf, 0.2), 0.8, 0.7); });
    }
    // Crystals growing out of the underside, glowing.
    for (let k = 0; k < 4; k++) {
      const bx = between(56, 146), by = 92 + (1 - Math.abs(bx - 100) / 60) * 34, a = (bx - 100) / 60 * 0.6 + Math.PI / 2, len = between(14, 26), wd = len * 0.32;
      const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      const shard = [[bx + nx * wd, by + ny * wd], [bx + ux * len * 0.75 + nx * wd, by + uy * len * 0.75 + ny * wd], [bx + ux * len, by + uy * len], [bx + ux * len * 0.75 - nx * wd, by + uy * len * 0.75 - ny * wd], [bx - nx * wd, by - ny * wd]];
      art += '<circle cx="' + r1(bx + ux * len * 0.6) + '" cy="' + r1(by + uy * len * 0.6) + '" r="' + r1(len * 0.9) + '" fill="#d9c9ff" opacity=".25"/>'
        + wash(shard, '#a88cff', 0.2, 0) + wash([shard[0], shard[1], shard[2], [bx + ux * len * 0.5, by + uy * len * 0.5]], '#e4d9ff', 0.2, 0)
        + ink('M' + shard.map(p2 => r1(p2[0]) + ' ' + r1(p2[1])).join(' L') + ' Z', 1, 0.85);
    }
    art += ink(brush(rock, 1.2), 2, 0.9);
    // The waterfall: from a notch in the top edge, down past the rock, into mist.
    if (o.fall) {
      const wx = o.fall === 'left' ? 30 : 166, dir = wx < 100 ? -1 : 1;
      const water = [[wx - 6, 50], [wx + 6, 50], [wx + 10 + dir * 4, 120], [wx + 16 + dir * 8, 240], [wx - 16 + dir * 8, 240], [wx - 10 + dir * 4, 120]];
      art += wash(water, '#9fd0ff', 1, 1, 0.5).replace('<path', '<path opacity=".85"') + ink(brush(water.slice(0, 3), 0.6, false), 1.1, 0.6) + ink(brush(water.slice(3).reverse().concat([[wx - 6, 50]]).reverse(), 0.6, false), 1.1, 0.6);
      for (let k = -1; k <= 1; k++) art += '<path class="fall" d="M' + (wx + k * 4) + ' 54 Q' + (wx + k * 6 + dir * 3) + ' 140 ' + (wx + k * 9 + dir * 8) + ' 236" stroke="#f4fbff" stroke-width="1.8" fill="none" stroke-dasharray="10 14" stroke-linecap="round" opacity=".9"/>';
      for (let k = 0; k < 5; k++) art += '<ellipse cx="' + r1(wx + dir * 8 + between(-22, 22)) + '" cy="' + r1(240 + between(-6, 10)) + '" rx="' + r1(between(12, 22)) + '" ry="' + r1(between(6, 10)) + '" fill="#f4f8ff" opacity=".45"/>';
    }
    // The grass on top.
    const grass = top.map(([x, y]) => [x, y - 5]).concat([[192, 60], [8, 60]]);
    art += wash(grass, '#6aa85a', 1, 1, 0.4) + wash(top.slice(2, 8).map(([x, y]) => [x, y - 6]).concat([[110, 56], [40, 56]]), '#9ad07a', 0.8, 0).replace('<path', '<path opacity=".6"')
         + ink(brush(top.map(([x, y]) => [x, y - 5]), 0.6, false), 1.6, 0.85);
    for (let x = 14; x < 188; x += between(9, 18)) art += '<path d="M' + r1(x) + ' 48 l-2 -7 M' + r1(x + 2) + ' 48 l1 -8 M' + r1(x + 4) + ' 48 l3 -6" stroke="' + INK + '" stroke-width="1" stroke-linecap="round" opacity=".7"/>';
    // What stands on top.
    const tree = (tx, ty, s2) => { const crown = blob(tx, ty - 20 * s2, 13 * s2, 9, 0.9, 0.2);
      return ink('M' + r1(tx) + ' ' + r1(ty) + ' L' + r1(tx) + ' ' + r1(ty - 14 * s2), 2.6 * s2, 0.9) + wash(crown, '#4f8a4a', 0.8, 1, 0.4)
        + wash(blob(tx - 4 * s2, ty - 24 * s2, 6 * s2, 6, 0.8, 0.2), '#8cc46e', 0.4, 0) + ink(brush(crown, 0.6), 1.4, 0.85); };
    if (on === 'temple') {   // a little round temple: a base, four columns, a dome with a finial
      const block = (x0, y0, x1, y1, fill) => { const b = boxPts(x0, y0, x1, y1, 10); return wash(b, fill, 0.5, 1, 0.4) + ink(brush(b, 0.3), 1.3, 0.9); };
      art += block(64, 40, 136, 48, '#efe3cc');
      for (let i = 0; i < 4; i++) { const x = 72 + i * 18.6; art += block(x - 3.5, 12, x + 3.5, 40, i > 1 ? '#cdbfa6' : '#f3e9d6'); }
      art += block(62, 4, 138, 12, '#efe3cc');
      const dome = pathPoints('M66 4 C68 -26 132 -26 134 4 Z', 5);
      art += wash(dome, '#c9b6ff', 0.6, 1, 0.4) + hatch(112, -12, 4, 10, INK, 0.35) + ink(brush(dome, 0.4), 1.5, 0.9)
        + ink('M100 -18 L100 -30', 1.6, 0.9) + '<circle cx="100" cy="-32" r="3.4" fill="#fff3c0" stroke="' + INK + '" stroke-width="1"/><circle cx="100" cy="-32" r="9" fill="#fff3c0" opacity=".3"/>'
        + tree(40, 46, 0.9) + tree(160, 46, 0.75);
    } else if (on === 'arch') {   // a ruined arch: two broken pillars, half an arch, a fallen block
      const pil = (x, h2) => { const b = polyPts([[x - 7, 46], [x - 7, 46 - h2], [x - 2, 46 - h2 - 4], [x + 3, 46 - h2 + 2], [x + 7, 46 - h2], [x + 7, 46]], 6); return wash(b, '#e3d6bc', 0.5, 1, 0.4) + hatch(x + 2, 46 - h2 * 0.6, 3, 8, INK, 0.35) + ink(brush(b, 0.3), 1.4, 0.9); };
      art += pil(70, 58) + pil(130, 36);
      const arc = []; for (let a = Math.PI; a > Math.PI * 0.45; a -= 0.12) arc.push([100 + Math.cos(a) * 34, -12 + Math.sin(a) * -22]);
      const arcBand = arc.concat(arc.slice().reverse().map(([x, y]) => [100 + (x - 100) * 0.72, -12 + (y + 12) * 0.62]));
      art += wash(arcBand, '#e3d6bc', 0.4, 0) + ink(brush(arcBand, 0.3), 1.4, 0.9);
      const fallen = polyPts([[140, 46], [142, 36], [160, 38], [158, 46]], 6);
      art += wash(fallen, '#d6c8ab', 0.4, 0) + ink(brush(fallen, 0.3), 1.3, 0.9) + tree(36, 46, 1);
      for (let k = 0; k < 3; k++) art += '<path d="' + brush([[66 + k * 3, -8 + k * 12], [72 + k * 2, 4 + k * 12], [68, 16 + k * 10]], 0.5, false) + '" stroke="#3f6a3a" stroke-width="1.4" fill="none"/>';   // ivy
    } else {
      art += tree(56, 46, 1.2) + tree(84, 47, 0.9) + tree(132, 46, 1.1);
      const pine = [[160, 46], [168, 14], [176, 46]]; art += wash(pine, '#2f5a48', 0.4, 0) + ink(brush(pine, 0.3), 1.3, 0.9);
    }
    return '<svg viewBox="0 -70 200 330" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Infinite: the Earth, painted, 400 by 400 units: a blue watercolour ocean lit from the top
   * left, green and tan continents inked round their coasts, cream ice caps, white cloud washes
   * that roll faster than the land, hatching and shade on the night side where city lights glow
   * (the lights are magic, so they stay bright), and an ink rim. Land, clouds and lights each roll
   * round as one tile shown three times with <use>, like the old globe().
   */
  storyGlobe() {
    const clip = uid('clip'), landId = uid('land'), cloudId = uid('cloud'), lightId = uid('lights'), night = uid('night'), dark = uid('dark');
    const shapes = [
      'M8 18 C14 11 27 11 31 18 C33 24 27 28 25 33 C23 38 19 40 16 44 C13 39 9 33 7 27 Z',
      'M20 48 C26 45 31 51 29 60 C27 70 23 79 20 85 C17 76 15 64 17 54 Z',
      'M45 19 C51 14 58 16 61 23 C57 26 53 26 50 30 C47 28 45 24 45 19 Z',
      'M47 35 C56 32 65 37 65 46 C63 56 59 66 54 73 C50 64 47 54 45 45 Z',
      'M60 15 C72 9 89 11 95 20 C93 28 85 32 77 34 C70 36 64 30 60 23 Z',
      'M79 61 C86 58 93 61 93 68 C89 73 82 73 79 68 Z'];
    const x4 = d => d.replace(/-?\d*\.?\d+/g, n => String(+n * 4));
    let land = '';
    shapes.forEach((d, i) => {
      const pts = pathPoints(x4(d), 8), cx = pts.reduce((a, p2) => a + p2[0], 0) / pts.length, cy = pts.reduce((a, p2) => a + p2[1], 0) / pts.length;
      land += wash(pts, '#5f9e48', 2, 1, 0.4) + wash(pts.map(([x, y]) => [cx + (x - cx) * 0.5 + 8, cy + (y - cy) * 0.5 + 6]), i % 2 ? '#c9b27a' : '#8cbf5e', 2, 0).replace('<path', '<path opacity=".7"')
        + hatch(cx - 8, cy, 3, 10, '#2f4a24', 0.35) + ink(brush(pts, 1.2), 2, 0.85);
    });
    let clouds = '';
    for (let i = 0; i < 12; i++) {
      const x = between(0, 400), y = between(40, 360), w = between(40, 90), pts = [];
      for (let k = 0; k <= 6; k++) pts.push([x + w * k / 6, y + Math.sin(k * 1.3 + i) * 4 - (k === 0 || k === 6 ? 0 : between(4, 9))]);
      for (let k = 6; k >= 0; k--) pts.push([x + w * k / 6, y + between(2, 5)]);
      clouds += wash(pts, '#f6f9ff', 2, 0).replace('<path', '<path opacity=".85"') + '<path d="' + brush(pts.slice(0, 7), 0.8, false) + '" stroke="#9fb6d8" stroke-width="1.2" fill="none" opacity=".7"/>';
    }
    let lights = '';
    [[16, 25, 9], [22, 60, 5], [52, 24, 9], [55, 50, 6], [74, 24, 11], [86, 66, 3]].forEach(([x, y, n]) => {
      for (let i = 0; i < n; i++) lights += '<circle cx="' + r1((x + between(-6, 6)) * 4) + '" cy="' + r1((y + between(-5, 5)) * 4) + '" r="' + r1(between(1.4, 3)) + '"/>';
    });
    const use = id => [-400, 0, 400].map(x => '<use href="#' + id + '" x="' + x + '"/>').join('');
    const ball = blob(200, 200, 199, 40, 1, 0.01);
    let shade = '';
    for (let i = 0; i < 24; i++) { const a = between(-0.2, 1.4), d = between(130, 190); shade += hatch(200 + Math.cos(a) * d, 200 + Math.sin(a) * d, 4, 20, '#0a1430', 0.5); }
    const ice = (y, ry) => { const e = blob(200, y, 96, 14, ry / 96, 0.12); return wash(e, '#f4efe2', 2, 0) + ink(brush(e, 1), 1.6, 0.6); };
    return '<svg viewBox="0 0 400 400" overflow="visible"><defs><clipPath id="' + clip + '"><circle cx="200" cy="200" r="200"/></clipPath>'
      + '<g id="' + landId + '">' + land + '</g><g id="' + cloudId + '">' + clouds + '</g><g id="' + lightId + '" fill="#ffd27a">' + lights + '</g>'
      + radial(night, [[0, 'rgba(0,0,0,0)'], [0.44, 'rgba(0,0,0,0)'], [0.66, 'rgba(6,12,40,.6)'], [1, 'rgba(4,8,28,.88)']], 0.28, 0.36, 0.95)
      + radial(dark, [[0, '#000'], [0.48, '#000'], [0.64, '#fff'], [1, '#fff']], 0.28, 0.36, 0.95)
      + '<mask id="' + dark + 'm"><circle cx="200" cy="200" r="200" fill="url(#' + dark + ')"/></mask></defs>'
      + '<g clip-path="url(#' + clip + ')">'
      + wash(ball, '#2f6fc4', 4, 2, 0.4) + wash(blob(150, 140, 130, 14, 0.9, 0.2), '#5aa0e8', 6, 1, 0.5) + wash(blob(125, 115, 50, 10, 0.9, 0.3), '#a8d8ff', 4, 1, 0.5)
      + '<g class="roll">' + use(landId) + '</g>' + ice(6, 18) + ice(396, 22)
      + '<g class="roll clouds">' + use(cloudId) + '</g>'
      + '<circle cx="200" cy="200" r="200" fill="url(#' + night + ')"/>' + shade
      + '<g mask="url(#' + dark + 'm)"><g class="roll">' + use(lightId) + '</g></g></g>'
      + ink(brush(ball, 1.5), 3.4, 0.9)
      + '<path d="M54 130 Q84 62 156 40" fill="none" stroke="#e8f6ff" stroke-width="5" stroke-linecap="round" opacity=".55"/></svg>';
  },

  /** Infinite: the Moon, painted: a cream wash, inked craters with a shaded side, hatching, an ink rim. */
  storyMoon() {
    const disc = blob(50, 50, 46, 18, 1, 0.03);
    let art = wash(disc, '#ece4cc', 1.5, 2, 0.4) + wash(blob(64, 60, 30, 10, 0.9, 0.2), '#c9bfa2', 2, 0).replace('<path', '<path opacity=".6"');
    art += wash([[24, 40], [34, 28], [48, 36], [52, 48], [40, 50], [28, 52]], '#bdb294', 1, 0).replace('<path', '<path opacity=".6"');
    for (const [x, y, r] of [[38, 34, 8], [62, 52, 6], [44, 66, 7], [66, 30, 4], [30, 56, 4], [72, 66, 3.5]]) {
      const cr = blob(x, y, r, 8, 0.85, 0.08);
      art += wash(cr, '#b3a88a', 0.4, 0) + '<path d="' + brush(cr.slice(1, 5), 0.3, false) + '" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".7"/>';
    }
    art += hatch(70, 60, 4, 9, INK, 0.35) + hatch(60, 78, 3, 8, INK, 0.3) + ink(brush(disc, 0.6), 1.8, 0.9);
    return '<svg viewBox="0 0 100 100" style="overflow:visible">' + art + '</svg>';
  },

  /** Infinite: a hand-drawn curly arrow, 60 by 50 units, pointing down-left to its tip at (4, 46). */
  storyArrow(color = '#ffe9b0') {
    const d = brush([[56, 6], [40, 4], [30, 14], [36, 24], [26, 30], [12, 38], [5, 45]], 0.5, false);
    return '<svg viewBox="0 0 60 50" style="overflow:visible"><path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>'
      + '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linecap="round"/>'
      + '<path d="M3 46 L6 33 M3 46 L16 44" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/><path d="M3 46 L6 33 M3 46 L16 44" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linecap="round"/></svg>';
  },

  /**
   * Exalted and Mythic: an angel's wing, painted (same viewBox and root as wing(), so wings()
   * lines it up the same way): three rows of feathers washed cream to the tip colour, each inked
   * with a quill line, shading hatched near the arm, and an inked arm bone along the top.
   */
  storyWing(tip = '#e9d3a4') {
    const at = t => [(1 - t) ** 2 * 330 + 2 * (1 - t) * t * 240 + t * t * 150, (1 - t) ** 2 * 70 + t * t * 20];
    const rot = (x, y, a) => { const c = Math.cos(a * Math.PI / 180), s2 = Math.sin(a * Math.PI / 180); return [x * c - y * s2, x * s2 + y * c]; };
    const feather = (t, len, w, ang, fill, tipFill) => {
      const [x0, y0] = at(t), P = (x, y) => { const [rx, ry] = rot(x, y, ang); return [x0 + rx, y0 + ry]; };
      const pts = [P(0, 0), P(len * 0.3, -w), P(len * 0.75, -w * 0.6), P(len, 0), P(len * 0.75, w * 0.6), P(len * 0.3, w)];
      const end = [P(len * 0.62, -w * 0.72), P(len, 0), P(len * 0.62, w * 0.72)];
      return wash(pts, fill, 0.6, 0) + (tipFill ? wash(end, tipFill, 0.5, 0) : '') + ink(brush(pts, 0.4), 1.1, 0.75)
        + '<path d="M' + P(2, 0).map(r1).join(' ') + ' L' + P(len * 0.9, 0).map(r1).join(' ') + '" stroke="#8a6a40" stroke-width=".8" opacity=".55"/>';
    };
    let out = '';
    for (let i = 15; i >= 0; i--) { const t = i / 15; out += feather(t, 95 + 55 * t, 11, 90 + 55 * t, '#fbf4e4', tip); }
    for (let i = 12; i >= 0; i--) { const t = (i / 12) * 0.97; out += feather(t, 55 + 22 * t, 10, 92 + 50 * t, '#fffaf0', null); }
    for (let i = 10; i >= 0; i--) { const t = (i / 10) * 0.95; out += feather(t, 26, 9, 95 + 45 * t, '#fffdf8', null); }
    out += hatch(280, 70, 4, 12, '#8a6a40', 0.4) + hatch(230, 50, 3, 10, '#8a6a40', 0.35);
    const arm = [[330, 70], [290, 38], [240, 24], [190, 18], [150, 20]];
    out += ink(brush(arm, 0.6, false), 8.5, 0.9) + '<path d="' + brush(arm, 0.6, false) + '" fill="none" stroke="#fffaf0" stroke-width="5" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 345 180" style="overflow:visible">' + out + '</svg>';
  },

  /** Exalted: one drifting feather, painted and inked, 30 by 90 units, its quill at the bottom. */
  storyFeather() {
    const vane = [[15, 88], [8, 70], [4, 46], [7, 22], [15, 3], [22, 20], [26, 44], [23, 68]];
    let barbs = '';
    for (let y = 20; y < 76; y += 8) barbs += '<path d="M15 ' + y + ' Q' + r1(8 + between(-1, 1)) + ' ' + (y - 3) + ' 6 ' + (y - 8) + ' M15 ' + y + ' Q' + r1(22 + between(-1, 1)) + ' ' + (y - 3) + ' 24 ' + (y - 8) + '" stroke="#b89a6a" stroke-width=".7" fill="none" opacity=".6"/>';
    return '<svg viewBox="0 0 30 90" style="overflow:visible">' + wash(vane, '#fffaf0', 0.5, 1, 0.4) + wash([[15, 60], [24, 40], [22, 18], [15, 5]], '#f1e2c4', 0.4, 0) + barbs
      + ink(brush(vane, 0.4), 1.2, 0.8) + ink('M15 92 Q15 50 15 6', 1.4, 0.85) + '</svg>';
  },

  /**
   * Exalted: a cathedral's rose window, painted, 200 by 200 units: a carved stone ring, twelve
   * petals of coloured glass in a ring round a gold centre, leading inked between the pieces.
   */
  storyRoseWindow() {
    const C = 100, glass = ['#f2c14e', '#d8526a', '#4a7ad8', '#8a5ad0'];
    const ring = blob(C, C, 96, 30, 1, 0.01), inner = blob(C, C, 80, 30, 1, 0.01);
    let art = wash(ring, '#cbbd9e', 2, 1, 0.4) + hatch(150, 150, 5, 14, INK, 0.35) + hatch(40, 160, 4, 12, INK, 0.3);
    for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * Math.PI; art += '<path d="M' + r1(C + Math.cos(a) * 81) + ' ' + r1(C + Math.sin(a) * 81) + ' L' + r1(C + Math.cos(a) * 95) + ' ' + r1(C + Math.sin(a) * 95) + '" stroke="' + INK + '" stroke-width="1" opacity=".45"/>'; }
    art += wash(inner, '#2a2448', 1, 0);
    for (let k = 0; k < 12; k++) {   // petals: a pointed arch shape from the centre ring to the rim
      const a = k / 12 * 2 * Math.PI, P = (r, da) => [C + Math.cos(a + da) * r, C + Math.sin(a + da) * r];
      const petal = [P(26, -0.2), P(56, -0.24), P(74, -0.12), P(78, 0), P(74, 0.12), P(56, 0.24), P(26, 0.2)];
      art += wash(petal, glass[k % 4], 0.8, 1, 0.3) + wash([P(32, -0.08), P(58, -0.12), P(66, 0), P(58, 0.06)], '#fff6d8', 0.5, 0).replace('<path', '<path opacity=".45"')
        + ink(brush(petal, 0.4), 2.2, 0.9) + '<path d="M' + P(30, 0).map(r1).join(' ') + ' L' + P(70, 0).map(r1).join(' ') + '" stroke="' + INK + '" stroke-width="1.2" opacity=".7"/>';
      const dot = blob(...P(84, 0.26), 5, 7, 1, 0.1); art += wash(dot, glass[(k + 2) % 4], 0.3, 0) + ink(brush(dot, 0.2), 1.2, 0.85);
    }
    const mid = blob(C, C, 22, 14, 1, 0.04);
    art += wash(mid, '#f6d36a', 0.6, 1) + wash(blob(C - 6, C - 6, 8, 8, 1, 0.1), '#fff3c0', 0.3, 0) + ink(brush(mid, 0.4), 2.2, 0.9)
         + ink(brush(inner, 0.6), 2.4, 0.9) + ink(brush(ring, 0.8), 3, 0.9);
    return '<svg viewBox="0 0 200 200" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Relic: one of the tomb's stone doors, painted, w by h pixels: sandstone blocks washed and
   * inked, cracks, a carved frame, columns of hieroglyphs cut in ink with traces of gold, hatching
   * near the edge where they meet, and a gold ring handle. flip mirrors it for the right door.
   */
  storyDoor(w, h, flip) {
    const glyphs = [
      'M10 2 C6 2 6 8 10 9 C14 8 14 2 10 2 Z M4 10 L16 10 M10 9 L10 19',
      'M2 9 Q10 3 18 9 Q10 13 2 9 Z M8 12 L7 18 M12 12 Q16 16 18 14',
      'M6 8 Q6 4 10 4 Q14 4 14 8 Q14 12 10 12 Q6 12 6 8 Z M3 15 Q10 11 17 15',
      'M2 8 L5 5 L8 8 L11 5 L14 8 L17 5 M2 14 L5 11 L8 14 L11 11 L14 14 L17 11',
      'M3 14 Q8 6 13 9 L18 7 L15 11 Q12 16 6 16 Z M8 16 L8 19 M11 16 L11 19',
      'M10 4 Q15 4 15 10 Q15 16 10 16 Q5 16 5 10 Q5 4 10 4 Z M4 8 L1 6 M16 8 L19 6 M10 4 L10 16'];
    let art = wash(boxPts(0, 0, w, h, 60), '#9a7c4c', 4, 2, 0.4);
    for (let i = 0; i < 10; i++) art += wash(blob(between(0, w), between(0, h), between(40, 120), 9, 0.7, 0.3), i % 2 ? '#b0905a' : '#7e643c', 6, 0).replace('<path', '<path opacity=".4"');
    for (let y = 64, row = 0; y < h; y += 64, row++) {   // courses of stone, joints staggered
      art += '<path d="' + brush([[0, y], [w * 0.5, y + between(-2, 2)], [w, y]], 1.5, false) + '" stroke="' + INK + '" stroke-width="2.4" fill="none" opacity=".75"/>';
      for (let x = (row % 2) * 70 + 40; x < w; x += 140) art += '<path d="' + brush([[x, y - 64], [x + between(-2, 2), y]], 1, false) + '" stroke="' + INK + '" stroke-width="2" fill="none" opacity=".6"/>';
    }
    for (let i = 0; i < 4; i++) { const x = between(30, w - 30), y = between(30, h - 30), pts = [[x, y]]; for (let k = 1; k < 5; k++) pts.push([x + between(-18, 18) * k * 0.6, y + k * between(10, 22)]);
      art += ink('M' + pts.map(p2 => r1(p2[0]) + ' ' + r1(p2[1])).join(' L'), 1.6, 0.7); }
    const frame = boxPts(18, 18, w - 18, h - 18, 50);
    art += ink(brush(frame, 1.2), 4.5, 0.85) + '<path d="' + brush(boxPts(22, 22, w - 14, h - 14, 50), 1.2) + '" fill="none" stroke="rgba(255,236,190,.35)" stroke-width="2"/>';
    // Each glyph is drawn once (plain and gold-traced) and shown with <use>, so the doors stay small.
    const gid = uid('glyph');
    let defs = '<defs>';
    glyphs.forEach((d, k) => {
      const cut = '<path d="' + d + '" fill="none" stroke="rgba(255,236,190,.35)" stroke-width="1.6" transform="translate(.7 .7)"/><path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="1.6"/>';
      defs += '<g id="' + gid + k + '" transform="scale(1.4)">' + cut + '</g><g id="' + gid + 'g' + k + '" transform="scale(1.4)"><path d="' + d + '" fill="none" stroke="#f2c14e" stroke-width="3" opacity=".75"/>' + cut + '</g>';
    });
    art += defs + '</defs>';
    const cols = Math.max(2, Math.floor((w - 80) / 46));
    for (let c = 0; c < cols; c++) {
      const x = 44 + c * ((w - 88) / Math.max(1, cols - 1)) - 14;
      for (let y = 50, i = 0; y < h - 60; y += 40, i++) {
        const k = (c * 3 + i) % glyphs.length, gold = (c + i) % 5 === 0;
        art += '<use href="#' + gid + (gold ? 'g' : '') + k + '" x="' + r1(x) + '" y="' + y + '"/>';
      }
    }
    for (let y = 40; y < h - 40; y += 60) art += hatch(w - 40, y, 4, 22, INK, 0.35);   // shadow where the doors meet
    const knob = blob(w - 40, h / 2, 14, 10, 1, 0.05);
    art += wash(knob, '#d8a642', 0.5, 1) + ink(brush(knob, 0.4), 2.4, 0.9) + '<circle cx="' + r1(w - 44) + '" cy="' + r1(h / 2 - 4) + '" r="3" fill="#fff0b8"/>';
    return '<svg viewBox="0 0 ' + r1(w) + ' ' + r1(h) + '" width="100%" height="100%" preserveAspectRatio="none"' + (flip ? ' style="transform:scaleX(-1)"' : '') + '>' + art + '</svg>';
  },

  /** Relic: a far pyramid, painted, 100 by 70 units: lit left face, hatched right face, ink. */
  storyPyramid() {
    const left = [[0, 70], [50, 2], [56, 70]], right = [[50, 2], [100, 70], [56, 70]];
    let art = wash(polyPts(left, 8), '#d9b777', 0.5, 1) + wash(polyPts(right, 8), '#9a7a48', 0.5, 1);   // extra points keep the faces sharp
    for (let k = 1; k < 6; k++) art += '<path d="M' + r1(50 - k * 8.6) + ' ' + r1(2 + k * 11.6) + ' L' + r1(50 + k * 8.6) + ' ' + r1(2 + k * 11.6) + '" stroke="' + INK + '" stroke-width=".7" opacity=".35"/>';
    art += hatch(66, 34, 5, 14, INK, 0.4) + ink(brush(polyPts([[0, 70], [50, 2], [100, 70]], 6), 0.3), 1.6, 0.85) + ink('M50 2 L56 70', 1, 0.6);
    return '<svg viewBox="0 0 100 70" style="overflow:visible">' + art + '</svg>';
  },

  /** Celestial: a hand-drawn star, 100 by 100 units, with n points: a pale gold wash, a brighter middle, ink. */
  storyStar(n = 5, fill = '#ffe27a', inkOp = 0.85) {
    const pts = [];
    for (let k = 0; k < n * 2; k++) { const a = -Math.PI / 2 + k * Math.PI / n, r = k % 2 ? 22 : 46; pts.push([50 + Math.cos(a) * r, 50 + Math.sin(a) * r]); }
    const star = polyPts(pts, 6);
    return '<svg viewBox="0 0 100 100" style="overflow:visible">' + wash(star, fill, 1, 1, 0.4) + wash(blob(46, 46, 12, 8, 1, 0.2), '#fff8d8', 0.6, 0)
      + ink(brush(star, 0.8), 3, inkOp) + '</svg>';
  },

  /**
   * Celestial: a shooting star len by h pixels, flying left: a little inked star at the left end
   * and a painted tail of pale light (white, then blue) streaming behind it.
   */
  storyShootingStar(len, h) {
    const hx = h * 0.5, hy = h / 2, r = h * 0.4, tail = [];
    for (let k = 0; k <= 8; k++) { const x = hx + (len - hx) * k / 8, half = r * 0.75 * (1 - k / 8.6) + Math.sin(k * 1.7) * r * 0.08; tail.push([x, hy - half]); }
    for (let k = 8; k >= 0; k--) { const x = hx + (len - hx) * k / 8, half = r * 0.75 * (1 - k / 8.6) + Math.cos(k * 1.3) * r * 0.08; tail.push([x, hy + half]); }
    const shrink = (f, g) => tail.map(([x, y]) => [hx + (x - hx) * f, hy + (y - hy) * g]);
    const pts = [];
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; pts.push([hx + Math.cos(a) * rr, hy + Math.sin(a) * rr]); }
    return '<svg width="' + r1(len) + '" height="' + r1(h) + '" viewBox="0 0 ' + r1(len) + ' ' + r1(h) + '" style="overflow:visible">'
      + wash(tail, '#9fd0ff', 0.6, 0).replace('<path', '<path opacity=".55"') + wash(shrink(0.6, 0.55), '#f2f8ff', 0.5, 0).replace('<path', '<path opacity=".8"')
      + wash(pts, '#ffe27a', 0.3, 0) + ink('M' + pts.map(p2 => r1(p2[0]) + ' ' + r1(p2[1])).join(' L') + ' Z', Math.max(1, h * 0.07), 0.85) + '</svg>';
  },

  /**
   * Celestial: a little observatory on a hilltop, 160 by 120 units: a stone drum with a lit
   * window and door, a domed roof with its slit open and a brass telescope poking out at the sky.
   */
  storyObservatory() {
    const drum = boxPts(40, 62, 120, 112, 10), dome = pathPoints('M34 64 C36 18 124 18 126 64 Z', 5);
    let art = '';
    const scope = polyPts([[86, 34], [138, 4], [143, 13], [91, 42]], 8);
    art += wash(scope, '#c99a42', 0.5, 0) + hatch(110, 18, 3, 8, INK, 0.35) + ink(brush(scope, 0.4), 1.6, 0.9);
    art += wash(drum, '#8f87a6', 1, 1, 0.4) + hatch(100, 74, 5, 12, INK, 0.4);
    for (let y = 74; y < 112; y += 12) art += '<path d="' + brush([[40, y], [80, y + between(-1, 1)], [120, y]], 0.6, false) + '" stroke="' + INK + '" stroke-width=".9" fill="none" opacity=".45"/>';
    art += ink(brush(drum, 0.5), 2, 0.9);
    art += wash(dome, '#c6c2d8', 1, 1, 0.4) + wash(polyPts([[84, 22], [96, 26], [94, 64], [82, 64]], 8), '#2a2442', 0.4, 0) + hatch(104, 40, 4, 12, INK, 0.35) + ink(brush(dome, 0.5), 2, 0.9);
    const win = boxPts(54, 76, 68, 92, 5), door = polyPts([[84, 112], [84, 90], [90, 84], [96, 90], [96, 112]], 5);
    art += '<circle cx="61" cy="84" r="14" fill="#ffd27a" opacity=".3"/>' + wash(win, '#ffd27a', 0.3, 0) + ink(brush(win, 0.3), 1.4, 0.9)
         + wash(door, '#4a3a2a', 0.3, 0) + ink(brush(door, 0.3), 1.4, 0.9);
    return '<svg viewBox="0 0 160 120" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Ethereal: a band of painted mist, 400 by 140 units: overlapping pale lavender washes, very
   * faint, with a few curling ink swirls like wind in a picture book.
   */
  storyMist(c1 = '#e6defa', c2 = '#f2ecff') {
    let art = '';
    for (let i = 0; i < 6; i++) art += wash(blob(between(60, 340), between(50, 90), between(60, 120), 12, 0.35, 0.3), i % 2 ? c1 : c2, 6, 0).replace('<path', '<path opacity=".16"');
    for (let i = 0; i < 3; i++) {
      const x = between(60, 300), y = between(50, 90), pts = [];
      for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push([x + t * between(80, 110), y + Math.sin(t * Math.PI * 1.5) * 10]); }
      const cx = pts[10][0], cy = pts[10][1];
      for (let a = 0; a < 5; a += 0.6) pts.push([cx + Math.sin(a) * (10 - a * 1.8), cy - 10 + Math.cos(a) * (10 - a * 1.8)]);
      art += '<path d="' + brush(pts, 0.6, false) + '" fill="none" stroke="#f4efff" stroke-width="2" stroke-linecap="round" opacity=".45"/>';
    }
    return '<svg viewBox="0 0 400 140" preserveAspectRatio="none" style="overflow:visible">' + art + '</svg>';
  },

  /** Ethereal: a paper sky lantern, 60 by 80 units, glowing from inside: warm washes, ribs, ink. */
  storyLantern() {
    const body = pathPoints('M14 10 C10 30 8 52 16 70 L44 70 C52 52 50 30 46 10 Q30 4 14 10 Z', 4);
    let art = '<circle cx="30" cy="44" r="40" fill="#ffcf7a" opacity=".18"/>' + wash(body, '#f8b25a', 1, 1, 0.4) + wash(blob(30, 46, 13, 10, 1.2, 0.2), '#fff0b8', 1, 1, 0.5);
    for (const x of [22, 30, 38]) art += '<path d="' + brush([[x - (x - 30) * 0.4, 8], [x + (x - 30) * 0.3, 40], [x, 70]], 0.4, false) + '" stroke="#a8582a" stroke-width=".9" fill="none" opacity=".55"/>';
    art += ink(brush(body, 0.4), 1.6, 0.85) + '<path d="M18 70 L42 70" stroke="' + INK + '" stroke-width="2.4"/><circle cx="30" cy="74" r="3" fill="#fff3c0"/>';
    return '<svg viewBox="0 0 60 80" style="overflow:visible">' + art + '</svg>';
  },

  /** Ethereal: a weeping willow, 200 by 220 units: an inked trunk and long drooping strands of leaves. */
  storyWillow() {
    const trunk = polyPts([[90, 220], [94, 150], [86, 104], [92, 80], [100, 66], [108, 80], [112, 110], [106, 150], [112, 220]], 12);
    let art = '', strands = '', lines = '';
    // Arching branches from the top of the trunk; long strands of leaves hang from each.
    const arches = [[100, 70, 20, 30, 0.9], [100, 70, 180, 24, 1], [98, 78, 46, 14, 0.8], [102, 78, 158, 12, 0.8], [100, 66, 100, 2, 0.6]];
    for (const [x0, y0, x1, top, op] of arches) {
      const arc = [];
      for (let k = 0; k <= 8; k++) { const t = k / 8; arc.push([x0 + (x1 - x0) * t, y0 - Math.sin(t * Math.PI * 0.8) * (y0 - top) + t * t * 30]); }
      lines += '<path d="' + brush(arc, 0.6, false) + '" stroke="#3a3350" stroke-width="' + (3.4 * op).toFixed(1) + '" fill="none" stroke-linecap="round"/>'
             + '<path d="' + brush(arc, 0.6, false) + '" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".7"/>';
      for (let k = 1; k <= 8; k++) {
        const [sx, sy] = arc[k], len = between(60, 130) * (1 - Math.abs(sx - 100) / 260), sway = between(-6, 6), pts = [];
        for (let j = 0; j <= 6; j++) { const t = j / 6; pts.push([sx + sway * t * t, sy + len * t]); }
        const d = brush(pts, 0.6, false), col = ['#9fb8ae', '#b4cabe', '#8aa69a'][k % 3];
        strands += '<path d="' + d + '" stroke="' + col + '" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-dasharray="6 2" opacity=".85"/>'
                 + '<path d="' + d + '" stroke="' + INK + '" stroke-width=".8" fill="none" opacity=".4"/>';
      }
    }
    art += wash(trunk, '#4a3f5a', 1, 1) + hatch(100, 160, 4, 14, INK, 0.4) + ink(brush(trunk, 0.6), 2, 0.9);
    return '<svg viewBox="0 0 200 220" style="overflow:visible">' + art + lines + strands + '</svg>';
  },


  /**
   * Ethereal: a ribbon of pale light, 1000 by 160 units: a long wavy band washed in two pale
   * colours, a brighter thread down its middle and a cream line along its edges.
   */
  storyRibbon(c1, c2) {
    const line = [], ph = between(0, 6);
    for (let x = -20; x <= 1020; x += 40) line.push([x, 80 + Math.sin(x / 150 + ph) * 34 + Math.sin(x / 61) * 6]);
    const thick = line.map(([x, y], i) => [x, y, 14 + Math.sin(i * 0.5 + ph) * 8]);
    const outer = thick.map(([x, y, t]) => [x, y - t]).concat(thick.slice().reverse().map(([x, y, t]) => [x, y + t * 0.7]));
    return '<svg viewBox="0 0 1000 160" preserveAspectRatio="none" style="overflow:visible">'
      + wash(outer, c1, 3, 0).replace('<path', '<path opacity=".55"') + wash(band(line, 5, 4), c2, 2, 0).replace('<path', '<path opacity=".7"')
      + '<path d="' + brush(thick.map(([x, y, t]) => [x, y - t]), 1, false) + '" stroke="#fbf7ff" stroke-width="1.6" fill="none" opacity=".6"/>'
      + '<path d="' + brush(thick.map(([x, y, t]) => [x, y + t * 0.7]), 1, false) + '" stroke="#fbf7ff" stroke-width="1.2" fill="none" opacity=".4"/></svg>';
  },

  // ---------- Storybook Stage 2/3/4/5 drawings ----------

  /**
   * Arcane: a painted rune circle in viewBox -100..100: two brushed rings, runes lettered in a
   * cream hand with a gold wash behind each, and an inner star of brush lines. Cream ink, so it
   * reads on a dark sky.
   */
  storyRuneCircle(glyphs, tint) {
    const ring = (r, wob, w, op) => '<path d="' + brush(Array.from({ length: 36 }, (_, i) => [Math.cos(i / 36 * 2 * Math.PI) * r, Math.sin(i / 36 * 2 * Math.PI) * r]), wob, true) + '" stroke="#fbf2dc" stroke-width="' + w + '" fill="none" opacity="' + op + '"/>';
    let turn = wash(band(Array.from({ length: 37 }, (_, i) => [Math.cos(i / 36 * 2 * Math.PI) * 88, Math.sin(i / 36 * 2 * Math.PI) * 88]), 0, 0).slice(0, 37)
      .concat(Array.from({ length: 37 }, (_, i) => [Math.cos((36 - i) / 36 * 2 * Math.PI) * 79, Math.sin((36 - i) / 36 * 2 * Math.PI) * 79])), tint, 0.6, 0).replace('<path', '<path opacity=".18"')
      + ring(96, 0.8, 1.6, 0.9) + ring(80, 0.6, 1, 0.75);
    [...glyphs].forEach((g, i, all) => { turn += '<text transform="rotate(' + (i * 360 / all.length) + ') translate(0 -84.5)" class="srune">' + g + '︎</text>'; });
    const star = []; for (let k = 0; k <= 6; k++) { const a = -Math.PI / 2 + k * (4 * Math.PI / 6) * 1.25; star.push([Math.cos(a) * 60, Math.sin(a) * 60]); }
    const tri = r => polyPts([0, 120, 240].map(a => [Math.cos((a - 90) * Math.PI / 180) * r, Math.sin((a - 90) * Math.PI / 180) * r]), 10);
    const back = ring(62, 0.6, 1, 0.7) + '<path d="' + brush(tri(60), 0.6) + '" stroke="#fbf2dc" stroke-width="1" fill="none" opacity=".7"/>'
      + '<path d="' + brush(tri(60).map(([x, y]) => [-x, -y]), 0.6) + '" stroke="#fbf2dc" stroke-width="1" fill="none" opacity=".7"/>'
      + wash(blob(0, 0, 30, 14, 1, 0.06), tint, 0.6, 0).replace('<path', '<path opacity=".3"') + ring(30, 0.5, 1, 0.7);
    return '<svg viewBox="-100 -100 200 200" style="overflow:visible"><g class="turn">' + turn + '</g><g class="back">' + back + '</g></svg>';
  },

  /** Arcane: a floating spellbook, 120 by 80 units: open pages with inked lines, leather cover, a glowing sigil. */
  storySpellbook() {
    const cover = polyPts([[4, 24], [60, 34], [116, 24], [116, 70], [60, 80], [4, 70]], 10);
    const left = pathPoints('M8 20 Q34 12 58 28 L58 74 Q34 60 8 66 Z', 5), right = pathPoints('M62 28 Q86 12 112 20 L112 66 Q86 60 62 74 Z', 5);
    let art = wash(cover, '#5a2a4a', 0.5, 1) + ink(brush(cover, 0.4), 1.8, 0.9) + wash(left, '#f3e6c8', 0.6, 1, 0.4) + wash(right, '#efe0c0', 0.6, 1, 0.4);
    for (let k = 0; k < 5; k++) art += '<path d="' + brush([[14, 30 + k * 7], [34, 26 + k * 7], [52, 34 + k * 7]], 0.5, false) + '" stroke="' + INK + '" stroke-width=".8" fill="none" opacity=".5"/>';
    art += '<circle cx="87" cy="44" r="12" fill="#ff9fe0" opacity=".35"/>' + '<path d="' + brush(polyPts([[87, 33], [96, 50], [78, 50]], 4), 0.4) + '" stroke="#b0207a" stroke-width="1.4" fill="none"/>'
      + ink(brush(left, 0.4), 1.4, 0.85) + ink(brush(right, 0.4), 1.4, 0.85);
    return '<svg viewBox="0 0 120 80" style="overflow:visible">' + art + '</svg>';
  },

  /** Enchanted: a painted storybook tree, 220 by 440 units: a twisting inked trunk and round leafy clumps lit pink-violet. */
  storyTree() {
    const trunk = polyPts([[96, 440], [100, 330], [88, 250], [70, 200], [92, 210], [104, 160], [118, 214], [146, 186], [128, 250], [122, 330], [128, 440]], 14);
    let art = wash(trunk, '#3a2440', 1.5, 1) + hatch(118, 320, 6, 20, INK, 0.4) + ink(brush(trunk, 1), 2.4, 0.9);
    for (const [x, y, r, c] of [[110, 120, 78, '#5a2a6a'], [56, 180, 52, '#6a2a70'], [168, 170, 56, '#6a2a70'], [110, 60, 54, '#7a3a80'], [70, 100, 42, '#8a4290'], [154, 96, 44, '#8a4290']]) {
      const b = blob(x, y, r, 14, 0.9, 0.18);
      art += wash(b, c, 2, 1, 0.45) + ink(brush(b, 1), 2, 0.85) + wash(blob(x - r * 0.25, y - r * 0.3, r * 0.35, 8, 1, 0.2), '#e88ad8', 1, 0).replace('<path', '<path opacity=".45"');
    }
    for (let i = 0; i < 10; i++) art += '<circle cx="' + r1(between(40, 180)) + '" cy="' + r1(between(40, 220)) + '" r="3" fill="#ffd6f2" opacity=".8"/>';
    return '<svg viewBox="0 0 220 440" style="overflow:visible">' + art + '</svg>';
  },

  /** Enchanted: a glowing toadstool, 40 by 40 units. */
  storyMushroom(cap = '#e0507a') {
    const stem = polyPts([[16, 40], [17, 22], [23, 22], [24, 40]], 4), top = pathPoints('M4 24 C4 6 36 6 36 24 Q20 28 4 24 Z', 3);
    let art = '<circle cx="20" cy="24" r="20" fill="' + cap + '" opacity=".18"/>' + wash(stem, '#f3e6c8', 0.3, 0) + ink(brush(stem, 0.2), 1.2, 0.85) + wash(top, cap, 0.5, 1, 0.4);
    for (const [x, y] of [[13, 15], [22, 11], [28, 18]]) art += '<circle cx="' + x + '" cy="' + y + '" r="2.2" fill="#fff4e0"/>';
    return '<svg viewBox="0 0 40 40" style="overflow:visible">' + art + ink(brush(top, 0.3), 1.4, 0.9) + '</svg>';
  },

  /** Storied: a painted open book, w by h: leather boards, two cream pages with inked lines and a ribbon. */
  storyBook(w, h) {
    const board = polyPts([[w * 0.02, h * 0.12], [w * 0.5, h * 0.2], [w * 0.98, h * 0.12], [w * 0.98, h * 0.94], [w * 0.5, h], [w * 0.02, h * 0.94]], 20);
    const L = pathPoints('M' + w * 0.05 + ' ' + h * 0.08 + ' Q' + w * 0.28 + ' ' + h * 0.01 + ' ' + w * 0.495 + ' ' + h * 0.14 + ' L' + w * 0.495 + ' ' + h * 0.95 + ' Q' + w * 0.28 + ' ' + h * 0.84 + ' ' + w * 0.05 + ' ' + h * 0.89 + ' Z', 14);
    const R = L.map(([x, y]) => [w - x, y]);
    let art = wash(board, '#5a2e1a', 2, 1, 0.4) + ink(brush(board, 1), 2.4, 0.9) + wash(L, '#f6ead0', 2, 2, 0.4) + wash(R, '#f1e2c4', 2, 2, 0.4);
    for (let k = 0; k < 9; k++) for (const side of [0, 1]) {
      const y = h * (0.24 + k * 0.075), x0 = side ? w * 0.56 : w * 0.1, x1 = side ? w * 0.9 : w * 0.44;
      art += '<path d="' + brush([[x0, y], [(x0 + x1) / 2, y - h * 0.015 * (side ? -1 : 1)], [x1, y + h * 0.01]], 0.8, false) + '" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".35"/>';
    }
    art += hatch(w * 0.47, h * 0.5, 6, h * 0.12, INK, 0.25) + ink(brush(L, 0.8), 1.6, 0.8) + ink(brush(R, 0.8), 1.6, 0.8)
      + wash(polyPts([[w * 0.49, h * 0.14], [w * 0.52, h * 0.14], [w * 0.53, h * 1.08], [w * 0.505, h * 1.03], [w * 0.48, h * 1.08]], 10), '#b0203a', 0.6, 0);
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="overflow:visible">' + art + '</svg>';
  },

  /** Storied: an inked feather quill, 40 by 40 units, nib at the bottom left. */
  storyQuill() {
    const vane = pathPoints('M3 37 C10 26 22 10 38 2 C34 14 22 28 6 36 Z', 2);
    return '<svg viewBox="0 0 40 40" style="overflow:visible">' + wash(vane, '#f6ecd8', 0.4, 1, 0.4) + ink(brush(vane, 0.3), 1.2, 0.9)
      + '<path d="' + brush([[3, 37], [20, 20], [37, 3]], 0.2, false) + '" stroke="' + INK + '" stroke-width="1" fill="none"/>' + hatch(20, 18, 3, 6, INK, 0.4) + '</svg>';
  },

  /** Fabled: a painted fairy, -20..20 units: a glowing body, inked dress and two fluttering wings. */
  storyFairy() {
    const wingL = blob(-7, -4, 8, 8, 0.6, 0.15), wingR = wingL.map(([x, y]) => [-x, y]);
    const dress = polyPts([[0, -4], [5, 8], [-5, 8]], 3);
    return '<svg viewBox="-20 -20 40 40" style="overflow:visible"><circle r="12" fill="#ffe9a8" opacity=".35"/><g class="fwings">' + wash(wingL, '#d8f0ff', 0.3, 0).replace('<path', '<path opacity=".75"')
      + wash(wingR, '#d8f0ff', 0.3, 0).replace('<path', '<path opacity=".75"') + ink(brush(wingL, 0.2), 0.8, 0.7) + ink(brush(wingR, 0.2), 0.8, 0.7) + '</g>'
      + wash(dress, '#ff9fe0', 0.2, 0) + ink(brush(dress, 0.2), 0.9, 0.9) + '<circle cy="-7" r="3.2" fill="#ffe0c8" stroke="' + INK + '" stroke-width=".9"/></svg>';
  },

  /**
   * Fabled: a fairy-tale hilltop, 600 by 340 units: a tall round tower with a pointed roof and lit
   * windows on a hill, a cottage beside it, a winding path and inked hills behind.
   */
  storyTower() {
    let art = '';
    const far = [[-20, 340], [-20, 200]]; for (let x = 0; x <= 620; x += 40) far.push([x, 190 + Math.sin(x / 90) * 26 + Math.sin(x / 37) * 6]); far.push([620, 340]);
    art += wash(far, '#3a2a5a', 3, 1, 0.4) + ink(brush(far.slice(1, -1), 1.5, false), 1.8, 0.6);
    const hill = [[-20, 340], [-20, 300]]; for (let x = 0; x <= 620; x += 30) hill.push([x, 300 - Math.exp(-(((x - 540) / 150) ** 2)) * 110 + Math.sin(x / 50) * 4]); hill.push([620, 340]);
    art += wash(hill, '#2a3a4a', 3, 1, 0.45) + ink(brush(hill.slice(1, -1), 1.5, false), 2, 0.85);
    const path = []; for (let k = 0; k <= 10; k++) { const t = k / 10; path.push([540 + Math.sin(t * 5) * 40 * t, 196 + t * 150]); }
    art += '<path d="' + brush(path, 1, false) + '" stroke="#c9b890" stroke-width="7" fill="none" stroke-linecap="round" opacity=".6"/>';
    const tw = art.length;   // the tower and cottage stand on the hill, right of centre (clear of the card)
    const tower = boxPts(312, 70, 352, 196, 10), roof = polyPts([[304, 74], [332, 6], [360, 74]], 8);
    art += wash(tower, '#8a7a9a', 1, 1, 0.45) + hatch(344, 150, 5, 18, INK, 0.35);
    for (let y = 92; y < 196; y += 16) art += '<path d="' + brush([[312, y], [332, y + 1], [352, y]], 0.4, false) + '" stroke="' + INK + '" stroke-width=".8" fill="none" opacity=".4"/>';
    art += ink(brush(tower, 0.5), 2, 0.9) + wash(roof, '#5a2a6a', 1, 1, 0.4) + ink(brush(roof, 0.5), 2, 0.9) + '<path d="M332 6 L332 -14 L346 -9 L332 -4" stroke="' + INK + '" stroke-width="1.4" fill="#ff9fe0" class="flag"/>';
    for (const [x, y] of [[326, 96], [332, 132], [324, 166]]) art += '<g class="lit"><circle cx="' + (x + 4) + '" cy="' + (y + 6) + '" r="10" fill="#ffd27a" opacity=".3"/>' + wash(boxPts(x, y, x + 8, y + 13, 4), '#ffd27a', 0.2, 0) + '</g>' + ink(brush(boxPts(x, y, x + 8, y + 13, 4), 0.2), 1, 0.85);
    const cot = boxPts(380, 174, 430, 206, 8), croof = polyPts([[372, 178], [405, 150], [438, 178]], 8);
    art += wash(cot, '#c8a87a', 0.8, 1, 0.4) + ink(brush(cot, 0.4), 1.6, 0.9) + wash(croof, '#7a3a2a', 0.8, 1, 0.4) + hatch(420, 166, 4, 10, INK, 0.4) + ink(brush(croof, 0.4), 1.6, 0.9)
      + '<g class="lit">' + wash(boxPts(392, 184, 402, 194, 4), '#ffd27a', 0.2, 0) + '</g>';
    art = art.slice(0, tw) + '<g transform="translate(210 0)">' + art.slice(tw) + '</g>';
    return '<svg viewBox="0 0 600 340" preserveAspectRatio="xMidYMax meet" style="overflow:visible">' + art + '</svg>';
  },

  /** A painted candle, 14 by 40 units: a wax stick with drips, ink, and a flame with a glow (class "flame"). */
  storyCandle() {
    const wax = pathPoints('M2 14 L12 14 L12 40 L2 40 Z', 3);
    return '<svg viewBox="0 0 14 40" style="overflow:visible"><g class="cflame"><circle cx="7" cy="8" r="9" fill="#ffcf6a" opacity=".3"/>'
      + '<path d="M7 1 C10 5 10 9 7 12 C4 9 4 5 7 1 Z" fill="#ffb03b" stroke="' + INK + '" stroke-width=".8"/><path d="M7 5 C8.4 7 8.4 9 7 10.5 C5.6 9 5.6 7 7 5 Z" fill="#fff3b0"/></g>'
      + wash(wax, '#f3e6c8', 0.3, 0) + '<path d="M2 14 Q4 20 5 16 Q7 22 9 15 Q11 19 12 14" fill="#fbf3dc" stroke="none"/>' + ink(brush(wax, 0.2), 1.1, 0.9) + '</svg>';
  },

  /** Heroic: a comic starburst, 300 by 300 units: a jagged painted star with an ink edge and a pale middle. */
  storyBurst(color) {
    const pts = []; for (let k = 0; k < 28; k++) { const a = k / 28 * 2 * Math.PI, r = k % 2 ? between(70, 95) : between(130, 148); pts.push([150 + Math.cos(a) * r, 150 + Math.sin(a) * r]); }
    const inner = pts.map(([x, y]) => [150 + (x - 150) * 0.62, 150 + (y - 150) * 0.62]);
    return '<svg viewBox="0 0 300 300" style="overflow:visible">' + wash(polyPts(pts, 14), color, 1.2, 1, 0.4) + wash(polyPts(inner, 12), '#fff8d8', 1, 0).replace('<path', '<path opacity=".7"')
      + ink(brush(polyPts(pts, 14), 0.8), 4, 0.95) + '</svg>';
  },

  /** Heroic: a hero's cape, 200 by 240 units, hung from the top corners and billowing (class "billow"). */
  storyCape(color = '#c4203a') {
    const cape = pathPoints('M40 6 L160 6 C176 80 196 150 200 236 C170 220 150 240 124 226 C100 242 80 222 60 236 C34 222 14 238 0 230 C10 150 26 80 40 6 Z', 8);
    let art = wash(cape, color, 2, 1, 0.45);
    for (const x of [70, 100, 130]) art += '<path d="' + brush([[x, 14], [x - (100 - x) * 0.3, 120], [x - (100 - x) * 0.6, 226]], 1, false) + '" stroke="' + INK + '" stroke-width="1.2" fill="none" opacity=".45"/>';
    art += hatch(170, 150, 6, 30, INK, 0.35) + ink(brush(cape, 0.8), 2.4, 0.9) + '<path d="M34 8 L166 8" stroke="#ffd23f" stroke-width="7" stroke-linecap="round"/><path d="M34 8 L166 8" stroke="' + INK + '" stroke-width="1.5" fill="none"/>';
    return '<svg viewBox="0 0 200 240" style="overflow:visible"><g class="billow">' + art + '</g></svg>';
  },

  /** Majestic: one velvet stage curtain, 100 by 200 units (stretched to fit): painted folds, ink, a gold fringe. */
  storyCurtain() {
    let art = wash(boxPts(0, 0, 100, 200, 20), '#7a1030', 2, 1, 0.4);
    for (let x = 8; x < 100; x += 13) art += wash(boxPts(x, 0, x + 6, 196, 20), '#4a0618', 1.5, 0).replace('<path', '<path opacity=".55"') + wash(boxPts(x + 7, 0, x + 10, 196, 20), '#c43a5a', 1, 0).replace('<path', '<path opacity=".35"');
    for (let x = 8; x < 100; x += 13) art += '<path d="' + brush([[x, 0], [x + 1, 100], [x, 196]], 0.6, false) + '" stroke="' + INK + '" stroke-width=".7" fill="none" opacity=".5"/>';
    art += '<path d="' + brush(Array.from({ length: 21 }, (_, i) => [i * 5, 194 + (i % 2) * 5]), 0.3, false) + '" stroke="#e0a92e" stroke-width="5" fill="none"/>';
    return '<svg viewBox="0 0 100 200" preserveAspectRatio="none" style="overflow:visible">' + art + '</svg>';
  },

  /** Majestic: a herald's brass trumpet, 220 by 110 units, with a fleur-de-lis banner hung from it. */
  storyTrumpet() {
    const tube = pathPoints('M10 34 L150 30 C170 30 190 10 214 4 L214 66 C190 60 170 42 150 42 L10 42 Z', 6);
    const flag = polyPts([[40, 42], [130, 40], [130, 96], [85, 108], [40, 96]], 10);
    let art = wash(flag, '#5a2a9a', 1, 1, 0.4) + ink(brush(flag, 0.6), 2, 0.9) + '<path d="' + brush([[60, 46], [110, 45]], 0.3, false) + '" stroke="#ffd23f" stroke-width="3" fill="none"/>';
    art += '<g transform="translate(85 74) scale(.3)">' + ART.fleur().replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/fill="[^"]*"/g, 'fill="#ffd23f"') + '</g>';
    art += wash(tube, '#e0a92e', 0.6, 1, 0.45) + '<path d="M20 35 L150 33" stroke="#fff3b0" stroke-width="2.4" opacity=".8"/>' + hatch(196, 50, 4, 12, INK, 0.4) + ink(brush(tube, 0.5), 2, 0.9)
      + '<ellipse cx="214" cy="35" rx="6" ry="31" fill="#a8640a" stroke="' + INK + '" stroke-width="2"/>';
    return '<svg viewBox="0 0 220 110" style="overflow:visible">' + art + '</svg>';
  },

  /** Exceptional: a big painted beetle, 60 by 60 units, seen from above, legs scuttling (class "legs"). */
  storyBeetle() {
    const body = blob(30, 34, 15, 12, 1.35, 0.05), head = blob(30, 15, 8, 8, 0.8, 0.05);
    let legs = '';
    for (const k of [-1, 1]) for (const y of [26, 34, 42]) legs += '<path d="M' + (30 + k * 12) + ' ' + y + ' l' + k * 12 + ' ' + (y - 34) * 0.6 + ' l' + k * 4 + ' 6" stroke="' + INK + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 60 60" style="overflow:visible"><g class="legs">' + legs + '</g>' + wash(body, '#3a8a5a', 0.4, 1, 0.4) + '<path d="M30 20 L30 54" stroke="' + INK + '" stroke-width="1.4"/>'
      + '<ellipse cx="24" cy="30" rx="3" ry="6" fill="#bff2d0" opacity=".6"/>' + ink(brush(body, 0.3), 1.8, 0.95) + wash(head, '#2a3a2a', 0.3, 0) + ink(brush(head, 0.2), 1.4, 0.95)
      + '<path d="M26 9 Q22 2 18 3 M34 9 Q38 2 42 3" stroke="' + INK + '" stroke-width="1.4" fill="none"/><circle cx="26.5" cy="14" r="1.6" fill="#ffd23f"/><circle cx="33.5" cy="14" r="1.6" fill="#ffd23f"/></svg>';
  },

  /** Rare: a painted brilliant-cut sapphire, 60 by 54 units: blue washes per facet, ink edges, a glint. */
  storyGem() {
    const F = [[[12, 2], [48, 2], [38, 16], [22, 16], '#cfe0ff'], [[12, 2], [22, 16], [0, 18], '#8fb0ff'], [[48, 2], [60, 18], [38, 16], '#4f78e8'],
      [[0, 18], [22, 16], [30, 52], '#3a64e0'], [[22, 16], [38, 16], [30, 52], '#7a9cff'], [[38, 16], [60, 18], [30, 52], '#2448b0']];
    let art = '';
    for (const f of F) { const col = f.pop(); art += wash(polyPts(f, 4), col, 0.3, 0) + ink(brush(polyPts(f, 4), 0.2), 1, 0.8); }
    art += ink(brush(polyPts([[12, 2], [48, 2], [60, 18], [30, 52], [0, 18]], 5), 0.3), 2, 0.95) + '<path d="M16 6 L24 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="44" cy="8" r="1.6" fill="#fff"/>';
    return '<svg viewBox="0 0 60 54" style="overflow:visible">' + art + '</svg>';
  },

  /** Prized: a painted prize rosette, 60 by 96 units: frilled ring, gold middle with a 1, two ribbon tails. */
  storyRosette() {
    let art = '';
    for (const [x, c] of [[18, '#2a5ac4'], [42, '#2a5ac4']]) { const tail = polyPts([[x - 9, 40], [x + 9, 40], [x + 11, 94], [x, 86], [x - 11, 94]], 6); art += wash(tail, c, 0.5, 1, 0.4) + ink(brush(tail, 0.3), 1.4, 0.9); }
    const frill = []; for (let k = 0; k < 32; k++) { const a = k / 32 * 2 * Math.PI, r = k % 2 ? 24 : 29; frill.push([30 + Math.cos(a) * r, 30 + Math.sin(a) * r]); }
    art += wash(frill, '#3a6ad4', 0.4, 1, 0.4) + ink(brush(frill, 0.3), 1.4, 0.9) + wash(blob(30, 30, 17, 12, 1, 0.03), '#ffd23f', 0.4, 1, 0.4) + ink(brush(blob(30, 30, 17, 12, 1, 0.03), 0.2), 1.4, 0.9)
      + '<text x="30" y="37" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="20" fill="#8a5a0a" stroke="' + INK + '" stroke-width=".6">1</text>';
    return '<svg viewBox="0 0 60 96" style="overflow:visible">' + art + '</svg>';
  },

  /** Prized: a painted gold trophy cup, 100 by 120 units, with handles, a stem and a wooden base. */
  storyTrophy() {
    const cup = pathPoints('M22 10 L78 10 C78 50 66 64 50 66 C34 64 22 50 22 10 Z', 5), base = boxPts(28, 100, 72, 116, 6), stem = polyPts([[44, 66], [56, 66], [60, 100], [40, 100]], 5);
    let art = '';
    for (const k of [-1, 1]) art += '<path d="M' + (50 + k * 27) + ' 18 C' + (50 + k * 48) + ' 16 ' + (50 + k * 46) + ' 46 ' + (50 + k * 18) + ' 50" stroke="' + INK + '" stroke-width="7" fill="none"/><path d="M' + (50 + k * 27) + ' 18 C' + (50 + k * 48) + ' 16 ' + (50 + k * 46) + ' 46 ' + (50 + k * 18) + ' 50" stroke="#e0a92e" stroke-width="4" fill="none"/>';
    art += wash(stem, '#c99a42', 0.4, 0) + ink(brush(stem, 0.3), 1.6, 0.9) + wash(base, '#6a3a1a', 0.5, 0) + ink(brush(base, 0.3), 1.8, 0.9)
      + wash(cup, '#e0a92e', 0.6, 1, 0.45) + wash(polyPts([[30, 14], [38, 14], [40, 50], [34, 46]], 5), '#fff3b0', 0.4, 0).replace('<path', '<path opacity=".7"') + hatch(66, 30, 4, 14, INK, 0.4) + ink(brush(cup, 0.4), 2, 0.95)
      + '<path d="' + brush(polyPts([[50, 22], [54, 32], [64, 32], [56, 38], [59, 48], [50, 42], [41, 48], [44, 38], [36, 32], [46, 32]], 4), 0.2) + '" fill="#fff3b0" stroke="' + INK + '" stroke-width="1.2"/>';
    return '<svg viewBox="0 0 100 120" style="overflow:visible">' + art + '</svg>';
  },

  /** Dazzling: a painted disco ball, 100 by 100 units: rows of mirror tiles washed in light colours, inked. */
  storyDisco() {
    let art = wash(blob(50, 50, 46, 24, 1, 0.01), '#9aa0c0', 0.6, 0);
    for (let row = -4; row <= 4; row++) {
      const y = 50 + row * 10, half = Math.sqrt(Math.max(0, 46 * 46 - (row * 10) ** 2)), n = Math.max(2, Math.round(half / 6));
      for (let k = 0; k < n; k++) { const x0 = 50 - half + k * 2 * half / n, x1 = x0 + 2 * half / n - 1.2;
        const col = ['#e6e8ff', '#c8ccf0', '#ffd6f4', '#cfefff', '#fff3c8', '#b0b6d8'][(k + row * 3 + 12) % 6];
        art += '<rect x="' + r1(x0) + '" y="' + r1(y - 4.4) + '" width="' + r1(Math.max(1, x1 - x0)) + '" height="8.8" fill="' + col + '" stroke="' + INK + '" stroke-width=".6" opacity=".95"/>'; }
    }
    art += ink(brush(blob(50, 50, 46, 24, 1, 0.01), 0.4), 2.4, 0.95) + '<circle cx="34" cy="30" r="5" fill="#fff"/><path d="M30 30 L38 30 M34 26 L34 34" stroke="#fff" stroke-width="1.6"/>';
    return '<svg viewBox="0 0 100 100" style="overflow:visible"><defs><clipPath id="dclip"><circle cx="50" cy="50" r="46"/></clipPath></defs><g clip-path="url(#dclip)">' + art + '</g>' + ink(brush(blob(50, 50, 46, 24, 1, 0.01), 0.4), 2.4, 0.95) + '</svg>';
  },

  /** Scarce: a painted ghoul lunging at the screen, 140 by 180 units: hollow eyes, gaping mouth, clawed hands. */
  storyGhoul() {
    const head = pathPoints('M70 6 C112 6 128 50 122 96 C118 130 100 150 70 154 C40 150 22 130 18 96 C12 50 28 6 70 6 Z', 6);
    let art = wash(head, '#b8c8b0', 2, 1, 0.45) + hatch(104, 110, 6, 22, INK, 0.4) + hatch(36, 110, 6, 22, INK, 0.4) + ink(brush(head, 0.8), 2.4, 0.95);
    for (const x of [46, 94]) { const e = blob(x, 64, 14, 10, 1.2, 0.15); art += wash(e, '#1a1020', 0.4, 0) + ink(brush(e, 0.3), 1.6, 0.9) + '<circle cx="' + x + '" cy="66" r="3.4" fill="#ff5c5c"/>'; }
    const mouth = blob(70, 118, 22, 12, 1.25, 0.2);
    art += wash(mouth, '#2a0a12', 0.4, 0) + ink(brush(mouth, 0.4), 1.8, 0.95);
    for (let k = 0; k < 6; k++) art += '<path d="M' + (54 + k * 6.5) + ' ' + (98 + Math.abs(k - 2.5) * 2) + ' l3 9 l3 -9" fill="#f6efd8" stroke="' + INK + '" stroke-width=".9"/>';
    for (const k of [-1, 1]) { const hand = polyPts([[70 + k * 40, 180], [70 + k * 52, 140], [70 + k * 70, 126], [70 + k * 62, 146], [70 + k * 72, 140], [70 + k * 62, 156], [70 + k * 58, 180]], 6);
      art += wash(hand, '#a8b8a0', 0.5, 1, 0.4) + ink(brush(hand, 0.4), 1.8, 0.95); }
    return '<svg viewBox="0 0 140 180" style="overflow:visible">' + art + '</svg>';
  },

  /** Curious: a painted magnifying glass, 100 by 100 units: a brass rim, pale glass with a shine, a wooden handle. */
  storyLens() {
    const rim = blob(40, 40, 36, 26, 1, 0.01), glass = blob(40, 40, 29, 22, 1, 0.01), handle = polyPts([[64, 60], [72, 54], [98, 86], [88, 94]], 6);
    return '<svg viewBox="0 0 100 100" style="overflow:visible">' + wash(handle, '#7a4a22', 0.4, 1, 0.4) + hatch(86, 80, 3, 10, INK, 0.4) + ink(brush(handle, 0.3), 1.8, 0.95)
      + wash(rim, '#d9a93a', 0.4, 0) + ink(brush(rim, 0.3), 2, 0.95) + wash(glass, '#dff6ff', 0.4, 0).replace('<path', '<path opacity=".35"') + ink(brush(glass, 0.3), 1.4, 0.8)
      + '<path d="M22 30 Q26 20 36 17" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/></svg>';
  },

  /** Noted: a painted sticky note, 52 by 52 units, a little curled at one corner. */
  storyNote() {
    const note = polyPts([[2, 3], [50, 1], [51, 40], [40, 51], [3, 50]], 6), curl = polyPts([[51, 40], [40, 51], [42, 41]], 3);
    return '<svg viewBox="0 0 52 52" style="overflow:visible">' + wash(note, '#ffe86b', 0.6, 1, 0.4) + ink(brush(note, 0.4), 1.6, 0.9) + wash(curl, '#d8b83a', 0.2, 0) + ink(brush(curl, 0.2), 1.2, 0.85) + '</svg>';
  },

  /** Bland: a painted receipt printer, 120 by 60 units, with a blinking light (class "led"). */
  storyPrinter() {
    const body = boxPts(4, 14, 116, 56, 10), slot = boxPts(20, 8, 100, 18, 10);
    return '<svg viewBox="0 0 120 60" style="overflow:visible">' + wash(slot, '#4a4a52', 0.4, 0) + ink(brush(slot, 0.3), 1.4, 0.9) + wash(body, '#c8c4b8', 0.6, 1, 0.4) + hatch(104, 44, 4, 10, INK, 0.35)
      + ink(brush(body, 0.4), 2, 0.95) + '<path d="M22 13 L98 13" stroke="' + INK + '" stroke-width="2.4"/><circle class="led" cx="104" cy="26" r="3.4" fill="#5cff9d" stroke="' + INK + '" stroke-width="1"/>'
      + '<rect x="14" y="34" width="40" height="10" rx="2" fill="#8a8678" stroke="' + INK + '" stroke-width="1"/></svg>';
  },

  /** Flat: a painted party balloon, 60 by 110 units, on a curly inked string. */
  storyBalloon(color) {
    const b = pathPoints('M30 4 C52 4 58 26 54 44 C50 60 38 70 30 72 C22 70 10 60 6 44 C2 26 8 4 30 4 Z', 4);
    return '<svg viewBox="0 0 60 110" style="overflow:visible"><path d="M30 76 C24 84 36 90 30 98 C24 104 34 108 30 110" stroke="' + INK + '" stroke-width="1.3" fill="none"/>'
      + wash(b, color, 0.6, 1, 0.4) + '<path d="M18 20 Q20 12 28 10" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".7"/>' + ink(brush(b, 0.4), 2, 0.95)
      + '<path d="M26 72 L34 72 L30 78 Z" fill="' + color + '" stroke="' + INK + '" stroke-width="1.2"/></svg>';
  },

  /** Dismal: a painted storm cloud, 230 by 100 units: grey lumps, darker underside, ink. */
  storyStormCloud() {
    let art = '';
    for (const [x, y, r, c] of [[60, 60, 34, '#6a7080'], [110, 44, 44, '#7a8090'], [160, 56, 38, '#6a7080'], [196, 70, 26, '#5a6070'], [30, 74, 24, '#5a6070'], [120, 76, 30, '#4a5060']]) {
      const b = blob(x, y, r, 12, 1, 0.12); art += wash(b, c, 1, 1, 0.4) + ink(brush(b, 0.5), 1.8, 0.85);
    }
    art += wash(band([[20, 86], [70, 90], [130, 92], [210, 86]], 4, 6), '#3a3e4a', 1, 0);
    return '<svg viewBox="0 0 230 100" style="overflow:visible">' + art + '</svg>';
  },

  /** Grim: the Reaper, 200 by 320 units: a tattered painted cloak, a hood with darkness inside, two cold eyes. */
  storyReaper() {
    const cloak = pathPoints('M100 10 C140 10 160 50 160 90 C176 150 196 230 192 300 L170 286 L156 312 L138 290 L120 314 L104 292 L86 316 L70 290 L52 312 L40 286 L8 300 C4 230 24 150 40 90 C40 50 60 10 100 10 Z', 8);
    const hood = pathPoints('M100 40 C126 40 136 64 134 94 C126 110 74 110 66 94 C64 64 74 40 100 40 Z', 5);
    let art = wash(cloak, '#26222e', 2, 1, 0.45) + hatch(150, 200, 8, 40, '#000', 0.35) + hatch(50, 200, 8, 40, '#000', 0.3);
    for (const x of [70, 100, 130]) art += '<path d="' + brush([[x, 120], [x + (x - 100) * 0.4, 220], [x + (x - 100) * 0.7, 300]], 1, false) + '" stroke="#55506a" stroke-width="1.4" fill="none" opacity=".6"/>';
    art += ink(brush(cloak, 1), 2.4, 0.9) + wash(hood, '#07060a', 1, 0) + ink(brush(hood, 0.5), 1.6, 0.8)
      + '<circle cx="88" cy="78" r="4" fill="#cfe3ff"/><circle cx="112" cy="78" r="4" fill="#cfe3ff"/><circle cx="88" cy="78" r="10" fill="#cfe3ff" opacity=".2"/><circle cx="112" cy="78" r="10" fill="#cfe3ff" opacity=".2"/>';
    return '<svg viewBox="0 0 200 320" style="overflow:visible">' + art + '</svg>';
  },

  /** Grim: a painted scythe, in viewBox 0 -10 200 310: a crooked wooden snath and a curved inked blade. */
  storyScythe() {
    const snath = polyPts([[96, 300], [104, 300], [112, 30], [104, 28]], 12), blade = pathPoints('M108 30 C70 -12 10 0 -6 40 C30 14 76 16 106 46 Z', 5);
    return '<svg viewBox="0 -10 200 310" style="overflow:visible">' + wash(snath, '#6a4a2a', 0.6, 0) + hatch(100, 200, 4, 30, INK, 0.4) + ink(brush(snath, 0.4), 2, 0.95)
      + wash(blade, '#b8c0cc', 0.6, 1, 0.4) + '<path d="M100 36 C70 10 30 10 4 34" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/>' + ink(brush(blade, 0.3), 2.2, 0.95) + '</svg>';
  },

  /** Grim: a painted hourglass, 60 by 90 units, its sand running (classes sand-top, sand-bottom, sand-fall). */
  storyHourglass() {
    const glass = pathPoints('M12 8 L48 8 C48 30 34 38 32 45 C34 52 48 60 48 82 L12 82 C12 60 26 52 28 45 C26 38 12 30 12 8 Z', 3);
    return '<svg viewBox="0 0 60 90" style="overflow:visible">' + wash(glass, '#dff0ff', 0.4, 0).replace('<path', '<path opacity=".35"')
      + '<path class="sand-top" d="M16 14 L44 14 C42 30 33 38 30 43 C27 38 18 30 16 14 Z" fill="#e0b85a" stroke="' + INK + '" stroke-width=".8"/>'
      + '<path class="sand-bottom" d="M14 80 L46 80 C44 70 36 64 30 62 C24 64 16 70 14 80 Z" fill="#e0b85a" stroke="' + INK + '" stroke-width=".8"/>'
      + '<path class="sand-fall" d="M30 44 L30 80" stroke="#e0b85a" stroke-width="1.6" stroke-dasharray="3 3"/>' + ink(brush(glass, 0.3), 1.6, 0.95)
      + wash(boxPts(6, 2, 54, 9, 6), '#6a4a2a', 0.3, 0) + ink(brush(boxPts(6, 2, 54, 9, 6), 0.2), 1.4, 0.95) + wash(boxPts(6, 81, 54, 88, 6), '#6a4a2a', 0.3, 0) + ink(brush(boxPts(6, 81, 54, 88, 6), 0.2), 1.4, 0.95) + '</svg>';
  },

  /** Grim: a bony hand reaching in from the right, 260 by 120 units; each finger bends at its joints (class "joint"). */
  storyBonehand() {
    const bone = (x0, y0, x1, y1, w) => { const pts = band([[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]], w, w); return wash(pts, '#e8e0c8', 0.3, 0) + ink(brush(pts, 0.3), 1.4, 0.95)
      + '<circle cx="' + r1(x1) + '" cy="' + r1(y1) + '" r="' + r1(w * 1.2) + '" fill="#e8e0c8" stroke="' + INK + '" stroke-width="1.2"/>'; };
    let art = bone(260, 60, 200, 60, 9) + bone(260, 84, 200, 72, 8);
    [[196, 38, 0], [190, 54, 0.08], [192, 70, 0.16], [198, 86, 0.24]].forEach(([kx, ky, delay], i) => {
      const len = [30, 34, 32, 24][i], j = (x, y, inner) => '<g class="joint" style="transform-origin:' + x + 'px ' + y + 'px;animation-delay:' + delay + 's">' + inner + '</g>';
      art += bone(214, 62, kx, ky, 4.5) + j(kx, ky, bone(kx, ky, kx - len, ky - 4, 4) + j(kx - len, ky - 4, bone(kx - len, ky - 4, kx - len * 1.7, ky + 2, 3.6) + j(kx - len * 1.7, ky + 2, bone(kx - len * 1.7, ky + 2, kx - len * 2.1, ky + 14, 3))));
    });
    art += bone(220, 96, 196, 110, 5);
    return '<svg viewBox="0 0 260 120" style="overflow:visible">' + art + '</svg>';
  },

  /** Bleak / Forsaken / Blighted: a bare winter tree, 200 by 240 units: an inked trunk and forking twigs. */
  storyBareTree(color = '#3a3440') {
    let art = '';
    const branch = (x, y, ang, len, w, depth) => {
      const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len, mid = [(x + x1) / 2 + between(-4, 4), (y + y1) / 2 + between(-4, 4)];
      const pts = [[x, y], mid, [x1, y1]];
      art += '<path d="' + brush(pts, 0.6, false) + '" stroke="' + INK + '" stroke-width="' + r1(w + 1.6) + '" fill="none" stroke-linecap="round"/>'
           + '<path d="' + brush(pts, 0.6, false) + '" stroke="' + color + '" stroke-width="' + r1(w) + '" fill="none" stroke-linecap="round"/>';
      if (depth > 0) for (const d of [-0.45, 0.4]) branch(x1, y1, ang + d + between(-0.15, 0.15), len * between(0.62, 0.78), w * 0.62, depth - 1);
    };
    branch(100, 240, -Math.PI / 2 + 0.05, 80, 14, 5);
    return '<svg viewBox="0 0 200 240" style="overflow:visible">' + art + '</svg>';
  },

  /** Doomed / Damned: a painted funeral bell, 100 by 110 units, hung from a beam, its clapper inside. */
  storyBell(color = '#6a5a3a') {
    const bell = pathPoints('M50 14 C70 14 74 34 76 56 C78 76 88 86 94 92 L6 92 C12 86 22 76 24 56 C26 34 30 14 50 14 Z', 5);
    return '<svg viewBox="0 0 100 110" style="overflow:visible"><path d="M50 2 L50 14" stroke="' + INK + '" stroke-width="4"/>' + wash(bell, color, 0.6, 1, 0.45)
      + '<path d="M34 24 Q30 50 28 80" stroke="#e8d8a8" stroke-width="3" fill="none" opacity=".6"/>' + hatch(70, 60, 5, 16, INK, 0.45) + ink(brush(bell, 0.4), 2.2, 0.95)
      + '<path d="M10 92 Q50 100 90 92" stroke="' + INK + '" stroke-width="2" fill="none"/><circle cx="50" cy="100" r="7" fill="#3a3020" stroke="' + INK + '" stroke-width="1.6"/></svg>';
  },

  /** Haunted: a painted ghost, in viewBox -14 0 148 162: a pale sheet with a ragged hem, hollow eyes and arms (class "wing"). */
  storyGhost() {
    const sheet = pathPoints('M60 6 C92 6 108 34 108 70 L110 140 C102 150 96 136 88 148 C80 158 72 140 62 152 C52 160 44 142 34 150 C24 156 18 140 10 146 L12 70 C12 34 28 6 60 6 Z', 6);
    let art = '<g class="wing">' + wash(polyPts([[14, 80], [-12, 66], [-6, 92], [16, 100]], 6), '#e8f0ff', 0.4, 0) + ink(brush(polyPts([[14, 80], [-12, 66], [-6, 92], [16, 100]], 6), 0.3), 1.6, 0.85)
      + wash(polyPts([[106, 80], [132, 66], [126, 92], [104, 100]], 6), '#e8f0ff', 0.4, 0) + ink(brush(polyPts([[106, 80], [132, 66], [126, 92], [104, 100]], 6), 0.3), 1.6, 0.85) + '</g>';
    art += wash(sheet, '#eef4ff', 1, 1, 0.45) + hatch(90, 110, 5, 24, '#8aa0c8', 0.5) + ink(brush(sheet, 0.6), 2, 0.9);
    for (const x of [44, 76]) { const e = blob(x, 58, 9, 8, 1.4, 0.15); art += wash(e, '#1a1a2a', 0.3, 0); }
    art += wash(blob(60, 88, 8, 8, 1.3, 0.2), '#1a1a2a', 0.3, 0);
    return '<svg viewBox="-14 0 148 162" style="overflow:visible">' + art + '</svg>';
  },

  /** Haunted: a crooked haunted house on a hill, 300 by 220 units: sagging roofs, a tower, one lit window, a dead tree. */
  storyHauntedHouse() {
    let art = '';
    const hill = [[-20, 220], [-20, 196]]; for (let x = 0; x <= 320; x += 20) hill.push([x, 196 - Math.exp(-(((x - 150) / 110) ** 2)) * 40]); hill.push([320, 220]);
    art += wash(hill, '#1a2034', 2, 1, 0.4) + ink(brush(hill.slice(1, -1), 1, false), 2, 0.8);
    const body = polyPts([[86, 170], [90, 96], [210, 92], [214, 168]], 10), roof = polyPts([[78, 100], [150, 44], [222, 96]], 10), tower = polyPts([[184, 100], [186, 40], [214, 42], [216, 96]], 8), troof = polyPts([[178, 44], [202, 0], [222, 46]], 6);
    for (const [pts, c] of [[tower, '#2a2638'], [body, '#2e2a3c'], [roof, '#1e1a2a'], [troof, '#1e1a2a']]) art += wash(pts, c, 0.8, 1, 0.4) + ink(brush(pts, 0.6), 2, 0.95);
    for (const [x, y, lit] of [[106, 112, 0], [140, 116, 1], [176, 112, 0], [194, 58, 0], [120, 140, 0], [168, 140, 0]]) {
      const w = boxPts(x, y, x + 16, y + 18, 6);
      art += (lit ? '<g class="lit"><circle cx="' + (x + 8) + '" cy="' + (y + 9) + '" r="16" fill="#e8ff9a" opacity=".3"/>' + wash(w, '#e8ff9a', 0.3, 0) + '</g>' : wash(w, '#0c0a14', 0.3, 0)) + ink(brush(w, 0.3), 1.3, 0.9);
    }
    art += hatch(200, 130, 6, 20, '#000', 0.4) + wash(polyPts([[144, 170], [144, 148], [156, 142], [168, 148], [168, 170]], 6), '#0c0a14', 0.3, 0);
    art += '<g transform="translate(220 92) scale(.5)">' + ART.storyBareTree('#2a2638').replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</g>';
    return '<svg viewBox="0 0 300 220" style="overflow:visible">' + art + '</svg>';
  },

  /** Abyssal: the giant eye, 300 by 150 units: a painted almond with veins, a gold iris (class "iris") and a slit pupil (class "pupil"). */
  storyEye() {
    const lid = pathPoints('M10 75 Q150 -25 290 75 Q150 175 10 75 Z', 8);
    let art = wash(lid, '#e8dcc0', 1, 1, 0.4);
    for (let i = 0; i < 9; i++) { const y = between(40, 110), x0 = i % 2 ? 16 : 284, pts = [[x0, 75 + (y - 75) * 0.3]]; for (let k = 1; k <= 4; k++) pts.push([x0 + (i % 2 ? 1 : -1) * k * 18, 75 + (y - 75) * (0.3 + k * 0.15) + between(-4, 4)]);
      art += '<path d="' + brush(pts, 0.4, false) + '" stroke="#b02020" stroke-width="1" fill="none" opacity=".6"/>'; }
    let iris = wash(blob(150, 75, 44, 20, 1, 0.02), '#e0a020', 0.6, 1, 0.4);
    for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * Math.PI; iris += '<path d="M' + r1(150 + Math.cos(a) * 14) + ' ' + r1(75 + Math.sin(a) * 14) + ' L' + r1(150 + Math.cos(a) * 40) + ' ' + r1(75 + Math.sin(a) * 40) + '" stroke="#8a4a00" stroke-width="1.2" opacity=".6"/>'; }
    iris += ink(brush(blob(150, 75, 44, 20, 1, 0.02), 0.3), 2, 0.9) + '<ellipse class="pupil" cx="150" cy="75" rx="7" ry="38" fill="#0a0604"/><circle cx="134" cy="58" r="6" fill="#fff" opacity=".85"/>';
    const clip = uid('eyeclip');
    return '<svg viewBox="0 0 300 150" style="overflow:visible"><defs><clipPath id="' + clip + '"><path d="M10 75 Q150 -25 290 75 Q150 175 10 75 Z"/></clipPath></defs>'
      + '<g clip-path="url(#' + clip + ')">' + art + '<g class="iris">' + iris + '</g></g>' + ink(brush(lid, 0.5), 3, 0.95) + '</svg>';
  },

  /** Abyssal: a strand of painted kelp, 60 by 300 units (class "kelp" sways). */
  storyKelp(color = '#2a5a4a') {
    const pts = []; for (let k = 0; k <= 10; k++) pts.push([30 + Math.sin(k * 0.9) * 10, 300 - k * 29]);
    let art = '<path d="' + brush(pts, 1, false) + '" stroke="' + INK + '" stroke-width="6" fill="none"/><path d="' + brush(pts, 1, false) + '" stroke="' + color + '" stroke-width="4" fill="none"/>';
    for (let k = 1; k < 10; k++) { const [x, y] = pts[k], d = k % 2 ? 1 : -1, leaf = blob(x + d * 12, y - 6, 12, 8, 0.45, 0.2);
      art += wash(leaf, color, 0.4, 0) + ink(brush(leaf, 0.3), 1.2, 0.85); }
    return '<svg viewBox="0 0 60 300" style="overflow:visible"><g class="kelp">' + art + '</g></svg>';
  },

  /** Forsaken: a painted iron street lamp, 60 by 260 units, its glass lit (class "lamp-light"). */
  storyLamppost() {
    const post = polyPts([[27, 258], [27, 60], [33, 60], [33, 258]], 20), base = polyPts([[18, 258], [22, 236], [38, 236], [42, 258]], 6), head = polyPts([[16, 36], [44, 36], [38, 62], [22, 62]], 6);
    return '<svg viewBox="0 0 60 260" style="overflow:visible">' + wash(post, '#2a2a34', 0.4, 0) + ink(brush(post, 0.3), 1.6, 0.95) + wash(base, '#2a2a34', 0.4, 0) + ink(brush(base, 0.3), 1.6, 0.95)
      + '<g class="lamp-light"><circle cx="30" cy="50" r="22" fill="#ffd98a" opacity=".35"/>' + wash(head, '#ffe6a0', 0.3, 0) + '</g>' + ink(brush(head, 0.3), 1.8, 0.95)
      + '<path d="M12 36 L48 36 L30 22 Z" fill="#2a2a34" stroke="' + INK + '" stroke-width="1.6"/><path d="M30 36 L30 62" stroke="' + INK + '" stroke-width="1"/></svg>';
  },

  /** Forsaken: a painted crow, 80 by 50 units, facing right, its wing raised (class "wing", origin 40 28). */
  storyCrow() {
    const body = pathPoints('M8 30 C18 22 40 20 56 24 C62 18 70 18 74 22 L80 24 L74 28 C70 34 58 38 44 36 L20 40 L4 44 Z', 3), wing = polyPts([[40, 28], [26, 4], [52, 14], [56, 26]], 4);
    return '<svg viewBox="0 0 80 50" style="overflow:visible">' + wash(body, '#1c1a26', 0.3, 0) + ink(brush(body, 0.2), 1.4, 0.95)
      + '<g class="wing">' + wash(wing, '#2a2838', 0.3, 0) + ink(brush(wing, 0.2), 1.3, 0.95) + '</g><circle cx="68" cy="23" r="1.6" fill="#e8e0c0"/><path d="M40 36 L38 46 M48 36 L48 46" stroke="' + INK + '" stroke-width="1.2"/></svg>';
  },

  /** Wretched: painted cattails and reeds, 130 by 200 units (each in a class "reed" group that sways). */
  storyCattails() {
    let art = '';
    for (let k = 0; k < 9; k++) {
      const x = 8 + k * 14 + between(-4, 4), top = between(10, 70), lean = between(-14, 14), pts = [[x, 200], [x + lean * 0.4, (200 + top) / 2], [x + lean, top]];
      let g = '<path d="' + brush(pts, 0.5, false) + '" stroke="' + INK + '" stroke-width="4.4" fill="none"/><path d="' + brush(pts, 0.5, false) + '" stroke="#5a7a2a" stroke-width="2.6" fill="none"/>';
      if (k % 2 === 0) { const head = band([[x + lean * 0.92, top + 6], [x + lean * 0.86, top + 30]], 5, 5); g += wash(head, '#6a4a22', 0.3, 0) + ink(brush(head, 0.3), 1.4, 0.95); }
      else { const leaf = polyPts([[x, 200], [x + lean * 2 + 10, top + 30], [x + 6, 200]], 10); g += wash(leaf, '#4a6a22', 0.4, 0) + ink(brush(leaf, 0.4), 1.2, 0.8); }
      art += '<g class="reed" style="animation-delay:-' + (k * 0.37).toFixed(2) + 's;transform-origin:' + r1(x) + 'px 200px">' + g + '</g>';
    }
    return '<svg viewBox="0 0 130 200" style="overflow:visible">' + art + '</svg>';
  },

  /** Wretched: an alligator's head breaking the water, 120 by 40 units: knobbly eyes, a long snout, ink. */
  storyGator() {
    const snout = pathPoints('M30 26 C40 16 90 16 116 22 C120 26 116 32 108 32 L30 34 Z', 4);
    let art = wash(snout, '#4a5a22', 0.4, 1, 0.4) + hatch(70, 26, 5, 6, INK, 0.4) + ink(brush(snout, 0.3), 1.6, 0.95);
    for (const x of [18, 44]) { const e = blob(x, 20, 12, 10, 0.85, 0.12); art += wash(e, '#5a6a2a', 0.3, 0) + ink(brush(e, 0.3), 1.6, 0.95) + '<ellipse cx="' + x + '" cy="18" rx="5" ry="4" fill="#e8d84a" stroke="' + INK + '" stroke-width="1"/><ellipse cx="' + x + '" cy="18" rx="1.4" ry="3.6" fill="' + INK + '"/>'; }
    art += '<circle cx="110" cy="21" r="1.6" fill="' + INK + '"/><path d="M0 34 Q60 30 120 34" stroke="#c8e08a" stroke-width="2" fill="none" opacity=".6"/>';
    return '<svg viewBox="0 0 120 40" style="overflow:visible">' + art + '</svg>';
  },

  /** Plagued: a plague doctor, 200 by 300 units: a wide-brimmed hat, a long beaked mask with glass eyes, a black coat and cane. */
  storyPlagueDoctor() {
    const coat = pathPoints('M100 90 C134 90 146 120 150 160 C156 210 170 260 176 300 L24 300 C30 260 44 210 50 160 C54 120 66 90 100 90 Z', 8);
    const brim = blob(100, 40, 70, 18, 0.22, 0.05), crown = boxPts(72, 4, 128, 40, 8);
    const mask = pathPoints('M78 50 C78 40 122 40 122 54 C122 66 112 72 104 74 C128 92 164 118 176 132 C150 124 118 108 96 90 C84 84 78 70 78 50 Z', 5);
    let art = wash(coat, '#1c1a22', 2, 1, 0.45) + hatch(140, 220, 8, 40, '#000', 0.4) + ink(brush(coat, 0.8), 2.2, 0.9);
    for (const x of [86, 114]) art += '<path d="' + brush([[x, 100], [x + (x - 100) * 0.6, 200], [x + (x - 100), 296]], 0.8, false) + '" stroke="#3a3648" stroke-width="1.6" fill="none"/>';
    art += '<path d="M168 150 L186 300" stroke="' + INK + '" stroke-width="6"/><path d="M168 150 L186 300" stroke="#5a3a1a" stroke-width="3.6"/>';
    art += wash(mask, '#d8ccaa', 0.6, 1, 0.4) + hatch(130, 100, 4, 12, INK, 0.4) + ink(brush(mask, 0.4), 2, 0.95);
    for (const x of [90, 112]) art += '<circle cx="' + x + '" cy="56" r="7" fill="#c8302a" stroke="' + INK + '" stroke-width="2"/><circle cx="' + (x - 2) + '" cy="54" r="2" fill="#fff" opacity=".7"/>';
    art += wash(crown, '#14121a', 0.6, 0) + ink(brush(crown, 0.4), 1.8, 0.95) + wash(brim, '#14121a', 0.8, 0) + ink(brush(brim, 0.6), 2, 0.95) + '<path d="M72 34 L128 34" stroke="#5a4a2a" stroke-width="3"/>';
    return '<svg viewBox="0 0 200 300" style="overflow:visible">' + art + '</svg>';
  },

  /** Oblivion: a painted vortex, 400 by 400 units: spiral arms washed in dark violets with inked edges, a black eye at the middle. */
  storyVortex() {
    let art = '';
    for (let k = 0; k < 5; k++) {
      const arm = [];
      for (let t = 0; t <= 1; t += 0.05) { const a = k * 2 * Math.PI / 5 + t * 3.6, r = 20 + t * 180, w = 6 + t * 26; arm.push([200 + Math.cos(a) * r, 200 + Math.sin(a) * r, a, w]); }
      const edgeA = arm.map(([x, y, a, w]) => [x + Math.cos(a + Math.PI / 2) * w, y + Math.sin(a + Math.PI / 2) * w]);
      const edgeB = arm.map(([x, y, a, w]) => [x - Math.cos(a + Math.PI / 2) * w * 0.3, y - Math.sin(a + Math.PI / 2) * w * 0.3]).reverse();
      art += wash(edgeA.concat(edgeB), ['#3a2a5a', '#2a1a44', '#4a3070', '#22163a', '#3a2460'][k], 1.5, 1, 0.45).replace('<path', '<path opacity=".85"')
        + '<path d="' + brush(edgeA, 0.8, false) + '" stroke="#c8c4d8" stroke-width="1.4" fill="none" opacity=".55"/>';
    }
    art += wash(blob(200, 200, 40, 16, 1, 0.1), '#000', 1, 0) + '<circle cx="200" cy="200" r="46" fill="none" stroke="#c8c4d8" stroke-width="1.2" opacity=".5"/>';
    return '<svg viewBox="0 0 400 400" style="overflow:visible">' + art + '</svg>';
  },

  // ---------- Closing acts for the top tiers ----------

  /** Ethereal: an aurora curtain, 1000 by 300 units: tall painted folds of green and violet light with cream edges. */
  storyAurora() {
    let art = '';
    for (let k = 0; k < 3; k++) {
      const top = [], ph = between(0, 6);
      for (let x = -20; x <= 1020; x += 40) top.push([x, 60 + k * 40 + Math.sin(x / 130 + ph) * 40]);
      const shape = top.concat(top.slice().reverse().map(([x, y]) => [x + 10, y + 170 + Math.sin(x / 70) * 20]));
      art += wash(shape, ['#7affc8', '#b48aff', '#8af0ff'][k], 3, 0).replace('<path', '<path opacity=".4"');
      for (let x = 0; x < 1000; x += 34) { const y = 60 + k * 40 + Math.sin(x / 130 + ph) * 40; art += '<path d="M' + x + ' ' + r1(y) + ' L' + (x + 6) + ' ' + r1(y + 150) + '" stroke="#f4fff8" stroke-width="2" opacity=".25"/>'; }
      art += '<path d="' + brush(top, 1, false) + '" stroke="#f4fff8" stroke-width="1.6" fill="none" opacity=".7"/>';
    }
    return '<svg viewBox="0 0 1000 300" preserveAspectRatio="none" style="overflow:visible">' + art + '</svg>';
  },

  /** Relic: a golden pharaoh's mask, 120 by 150 units: striped headdress, painted face, inked. */
  storyMask() {
    const head = pathPoints('M60 6 C96 6 110 30 112 60 L118 130 L94 146 L26 146 L2 130 L8 60 C10 30 24 6 60 6 Z', 6), face = pathPoints('M60 30 C80 30 86 46 86 66 C86 92 76 110 60 114 C44 110 34 92 34 66 C34 46 40 30 60 30 Z', 4);
    let art = wash(head, '#e0a92e', 1, 1, 0.45);
    for (let k = 0; k < 7; k++) { const y = 40 + k * 14; art += '<path d="' + brush([[6, y], [30, y + 4], [30, y + 10]], 0.4, false) + '" stroke="#2a4ab0" stroke-width="5" fill="none"/><path d="' + brush([[114, y], [90, y + 4], [90, y + 10]], 0.4, false) + '" stroke="#2a4ab0" stroke-width="5" fill="none"/>'; }
    art += ink(brush(head, 0.6), 2.2, 0.95) + wash(face, '#f0c050', 0.6, 1, 0.4) + ink(brush(face, 0.4), 1.8, 0.95);
    for (const x of [50, 70]) art += '<path d="M' + (x - 8) + ' 62 Q' + x + ' 56 ' + (x + 8) + ' 62 Q' + x + ' 66 ' + (x - 8) + ' 62 Z" fill="#fff" stroke="' + INK + '" stroke-width="1.6"/><circle cx="' + x + '" cy="62" r="2.6" fill="' + INK + '"/>';
    art += '<path d="M56 90 Q60 94 64 90" stroke="' + INK + '" stroke-width="1.6" fill="none"/><path d="M54 114 L66 114 L62 140 L58 140 Z" fill="#2a4ab0" stroke="' + INK + '" stroke-width="1.4"/>'
      + '<path d="M52 18 C56 8 64 8 68 18 L64 26 L56 26 Z" fill="#c43a2a" stroke="' + INK + '" stroke-width="1.4"/>';
    return '<svg viewBox="0 0 120 150" style="overflow:visible">' + art + '</svg>';
  },

  /** Exalted: the gates of heaven, 300 by 240 units: two tall wrought-gold gates in a cloud arch (each half class "gate l/r"). */
  storyGates() {
    const half = side => {
      let g = wash(boxPts(0, 40, 140, 240, 20), '#fff3c8', 1, 0).replace('<path', '<path opacity=".25"');
      for (let x = 10; x < 140; x += 18) g += '<path d="' + brush([[x, 240], [x, 60]], 0.4, false) + '" stroke="' + INK + '" stroke-width="5" fill="none"/><path d="' + brush([[x, 240], [x, 60]], 0.4, false) + '" stroke="#e0a92e" stroke-width="3" fill="none"/><path d="M' + (x - 5) + ' 64 L' + x + ' 48 L' + (x + 5) + ' 64 Z" fill="#ffd23f" stroke="' + INK + '" stroke-width="1.2"/>';
      for (const y of [110, 200]) g += '<path d="' + brush([[2, y], [138, y]], 0.4, false) + '" stroke="' + INK + '" stroke-width="5" fill="none"/><path d="' + brush([[2, y], [138, y]], 0.4, false) + '" stroke="#e0a92e" stroke-width="3" fill="none"/>';
      g += '<circle cx="70" cy="155" r="22" fill="none" stroke="' + INK + '" stroke-width="5"/><circle cx="70" cy="155" r="22" fill="none" stroke="#ffd23f" stroke-width="3"/>';
      return '<g class="gate ' + side + '"' + (side === 'r' ? ' transform="translate(300 0) scale(-1 1)"' : '') + '><g class="swing">' + g + '</g></g>';
    };
    const arch = []; for (let k = 0; k <= 20; k++) { const a = Math.PI + k / 20 * Math.PI; arch.push([150 + Math.cos(a) * 150, 60 + Math.sin(a) * 56]); }
    let art = '<path d="' + brush(arch, 1, false) + '" stroke="' + INK + '" stroke-width="10" fill="none"/><path d="' + brush(arch, 1, false) + '" stroke="#e0a92e" stroke-width="7" fill="none"/>';
    return '<svg viewBox="0 0 300 240" style="overflow:visible">' + half('l') + half('r') + art + '</svg>';
  },

  /** Legendary: a sword in the stone, 120 by 300 units: a mossy painted rock and a gleaming blade with a gold hilt. */
  storySword() {
    const blade = polyPts([[54, 40], [66, 40], [66, 200], [60, 214], [54, 200]], 10), guard = boxPts(30, 30, 90, 42, 8), grip = boxPts(55, 4, 65, 30, 6);
    const rock = pathPoints('M4 300 C2 250 20 214 44 206 C60 196 80 200 96 210 C116 224 120 270 116 300 Z', 8);
    let art = wash(blade, '#d8e0ec', 0.6, 1, 0.4) + '<path d="M60 44 L60 196" stroke="#fff" stroke-width="2"/>' + ink(brush(blade, 0.3), 1.8, 0.95)
      + wash(guard, '#e0a92e', 0.4, 0) + ink(brush(guard, 0.3), 1.8, 0.95) + wash(grip, '#6a3a1a', 0.3, 0) + ink(brush(grip, 0.2), 1.6, 0.95) + '<circle cx="60" cy="4" r="6" fill="#c43a2a" stroke="' + INK + '" stroke-width="1.6"/>';
    art += wash(rock, '#7a7468', 1.5, 1, 0.45) + hatch(96, 260, 6, 22, INK, 0.4) + wash(blob(30, 222, 18, 10, 0.5, 0.3), '#5a7a3a', 1, 0) + ink(brush(rock, 0.8), 2.2, 0.95);
    return '<svg viewBox="0 0 120 300" style="overflow:visible">' + art + '</svg>';
  },

  /** Titanic: a stone titan's head and shoulders rising, 400 by 260 units: carved painted rock, glowing eyes, ink cracks. */
  storyTitan() {
    const body = pathPoints('M0 260 C10 200 60 170 120 160 C130 120 140 40 200 30 C260 40 270 120 280 160 C340 170 390 200 400 260 Z', 10);
    let art = wash(body, '#6a6a7a', 2, 1, 0.45) + hatch(320, 220, 10, 40, INK, 0.35) + hatch(240, 110, 6, 30, INK, 0.35);
    for (let k = 0; k < 6; k++) { const x = between(40, 360), y = between(150, 250); art += '<path d="' + brush([[x, y], [x + between(-20, 20), y + 14], [x + between(-20, 20), y + 30]], 1, false) + '" stroke="' + INK + '" stroke-width="1.2" fill="none" opacity=".6"/>'; }
    art += ink(brush(body, 1), 2.6, 0.95) + '<path d="M170 80 L190 74 M230 74 L210 80" stroke="' + INK + '" stroke-width="3"/>';
    for (const x of [180, 220]) art += '<circle cx="' + x + '" cy="92" r="16" fill="#7affd8" opacity=".3"/><ellipse cx="' + x + '" cy="92" rx="9" ry="6" fill="#bfffee" stroke="' + INK + '" stroke-width="1.6"/>';
    art += '<path d="M184 128 Q200 134 216 128" stroke="' + INK + '" stroke-width="2.4" fill="none"/>';
    return '<svg viewBox="0 0 400 260" style="overflow:visible">' + art + '</svg>';
  },

  /** Primordial: a curling fern frond, 80 by 160 units: an inked stem and pairs of painted leaflets. */
  storyFern() {
    const stem = []; for (let k = 0; k <= 12; k++) { const t = k / 12; stem.push([40 + Math.sin(t * 2.4) * 18 * t, 160 - t * 150]); }
    let art = '<path d="' + brush(stem, 0.6, false) + '" stroke="' + INK + '" stroke-width="3.4" fill="none"/><path d="' + brush(stem, 0.6, false) + '" stroke="#4a8a3a" stroke-width="2" fill="none"/>';
    for (let k = 1; k < 12; k++) { const [x, y] = stem[k], len = 26 * (1 - k / 14);
      for (const d of [-1, 1]) { const leaf = blob(x + d * len * 0.6, y - 4, len * 0.55, 8, 0.4, 0.2); art += wash(leaf, k % 2 ? '#5aa04a' : '#4a903a', 0.3, 0) + ink(brush(leaf, 0.3), 1, 0.8); } }
    return '<svg viewBox="0 0 80 160" style="overflow:visible">' + art + '</svg>';
  },

  /** Immortal: a phoenix egg, 80 by 100 units, glowing and cracked (class "crack"), in a nest of embers. */
  storyEgg() {
    const egg = pathPoints('M40 4 C62 4 74 40 74 62 C74 84 60 96 40 96 C20 96 6 84 6 62 C6 40 18 4 40 4 Z', 4);
    let art = '<circle cx="40" cy="56" r="46" fill="#ffb03b" opacity=".3"/>' + wash(egg, '#ffd27a', 0.6, 1, 0.45) + wash(blob(28, 36, 12, 8, 1.3, 0.2), '#fff3c8', 0.4, 0)
      + hatch(60, 70, 4, 14, '#c25a10', 0.5) + ink(brush(egg, 0.4), 2, 0.95);
    for (const [x, y] of [[20, 50], [50, 70], [36, 28]]) art += '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#ff7a1a" opacity=".7"/>';
    art += '<path class="crack" d="M16 46 L28 54 L24 62 L38 58 L44 68 L52 56 L64 60" stroke="' + INK + '" stroke-width="2" fill="none" stroke-linejoin="round" pathLength="1"/>';
    const nest = band([[0, 92], [20, 98], [40, 100], [60, 98], [80, 92]], 6, 6);
    art += wash(nest, '#5a2a10', 0.6, 0) + ink(brush(nest, 0.6), 1.6, 0.9);
    for (let k = 0; k < 8; k++) art += '<circle cx="' + r1(between(4, 76)) + '" cy="' + r1(between(92, 104)) + '" r="2.4" fill="#ffb03b"/>';
    return '<svg viewBox="0 0 80 100" style="overflow:visible">' + art + '</svg>';
  },

  /** Mythic: a great hand reaching down out of the clouds, 300 by 200 units, one finger pointing (painted, inked). */
  storyGodHand() {
    const arm = pathPoints('M0 20 C60 10 120 30 170 60 L200 70 C220 74 236 82 240 92 L292 108 C300 112 296 120 288 118 L236 108 C232 122 214 128 196 122 C170 114 150 100 130 92 C80 80 40 80 0 90 Z', 6);
    let art = wash(arm, '#f0d8b8', 1, 1, 0.45) + hatch(160, 100, 6, 20, INK, 0.3);
    for (const [x0, y0, x1, y1] of [[214, 110, 244, 128], [204, 116, 228, 138], [194, 120, 210, 142]]) art += '<path d="M' + x0 + ' ' + y0 + ' Q' + ((x0 + x1) / 2 + 6) + ' ' + y0 + ' ' + x1 + ' ' + y1 + '" stroke="' + INK + '" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M' + x0 + ' ' + y0 + ' Q' + ((x0 + x1) / 2 + 6) + ' ' + y0 + ' ' + x1 + ' ' + y1 + '" stroke="#f0d8b8" stroke-width="5.4" fill="none" stroke-linecap="round"/>';
    art += ink(brush(arm, 0.6), 2.2, 0.95) + '<path d="M0 0 C40 -4 70 30 30 50 C70 60 40 100 0 96 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width="2" opacity=".95"/>';
    return '<svg viewBox="0 0 300 200" style="overflow:visible">' + art + '</svg>';
  },

  /** Transcendent: a portal of light, 300 by 400 units: a carved stone arch with runes and a swirling painted glow inside (class "swirl"). */
  storyPortal() {
    const outer = pathPoints('M20 400 L20 150 C20 60 80 10 150 10 C220 10 280 60 280 150 L280 400 Z', 10), inner = pathPoints('M50 400 L50 160 C50 90 96 44 150 44 C204 44 250 90 250 160 L250 400 Z', 10);
    let swirl = '';
    for (let k = 0; k < 4; k++) { const pts = []; for (let t = 0; t <= 1; t += 0.05) { const a = k * Math.PI / 2 + t * 5, r = 10 + t * 110; pts.push([150 + Math.cos(a) * r, 230 + Math.sin(a) * r * 1.3]); }
      swirl += '<path d="' + brush(pts, 0.6, false) + '" stroke="' + ['#fff3c8', '#c8b4ff', '#9af0ff', '#ffd6f2'][k] + '" stroke-width="' + (10 - k * 2) + '" fill="none" stroke-linecap="round" opacity=".7"/>'; }
    let art = wash(outer, '#8a8098', 2, 1, 0.45) + hatch(260, 300, 8, 30, INK, 0.35) + ink(brush(outer, 0.8), 2.6, 0.95)
      + wash(inner, '#fff8e0', 1, 0) + '<g class="swirl" style="transform-origin:150px 230px">' + swirl + '</g>' + ink(brush(inner, 0.6), 2.2, 0.95);
    const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ';
    [...runes].forEach((g, i) => { const a = Math.PI + (i + 0.5) / runes.length * Math.PI, x = 150 + Math.cos(a) * 116, y = 150 + Math.sin(a) * 120;
      art += '<text x="' + r1(x) + '" y="' + r1(Math.min(y, 150) + 5) + '" text-anchor="middle" font-size="14" fill="#ffe9a8" stroke="' + INK + '" stroke-width=".6">' + g + '</text>'; });
    return '<svg viewBox="0 0 300 400" style="overflow:visible">' + art + '</svg>';
  },

  /** Infinite: a painted spiral galaxy, 400 by 400 units: a gold heart, blue and pink arms of brushed light, dotted stars. */
  storyGalaxy() {
    let art = '<circle cx="200" cy="200" r="190" fill="#8a7aff" opacity=".08"/>';
    for (let k = 0; k < 4; k++) {
      const arm = []; for (let t = 0; t <= 1; t += 0.04) { const a = k * Math.PI / 2 + t * 4.2, r = 16 + t * 176; arm.push([200 + Math.cos(a) * r, 200 + Math.sin(a) * r * 0.62]); }
      art += '<path d="' + brush(arm, 1.5, false) + '" stroke="' + ['#9ac8ff', '#ffb8e0', '#c8b4ff', '#8af0ff'][k] + '" stroke-width="26" fill="none" stroke-linecap="round" opacity=".35"/>'
        + '<path d="' + brush(arm, 1.5, false) + '" stroke="#f4f8ff" stroke-width="3" fill="none" opacity=".6"/>';
      for (let j = 0; j < 14; j++) { const [x, y] = arm[Math.floor(between(2, arm.length))]; art += '<circle cx="' + r1(x + between(-10, 10)) + '" cy="' + r1(y + between(-8, 8)) + '" r="' + r1(between(1, 2.6)) + '" fill="#fff"/>'; }
    }
    art += wash(blob(200, 200, 30, 12, 1.5, 0.15), '#ffe8a0', 1, 0) + '<circle cx="200" cy="200" r="12" fill="#fffaf0"/>';
    return '<svg viewBox="0 0 400 400" style="overflow:visible">' + art + '</svg>';
  },

  /** Zenith: a painted rainbow arc, 1000 by 500 units: seven brushed bands with an ink edge. */
  storyRainbow() {
    let art = '';
    ['#e8485a', '#ff9f40', '#ffe27a', '#5ac46a', '#4a9aff', '#5a5ad4', '#a05ad4'].forEach((c, k) => {
      const r = 480 - k * 22, pts = []; for (let j = 0; j <= 30; j++) { const a = Math.PI + j / 30 * Math.PI; pts.push([500 + Math.cos(a) * r, 500 + Math.sin(a) * r]); }
      art += '<path d="' + brush(pts, 2, false) + '" stroke="' + c + '" stroke-width="24" fill="none" opacity=".75"/>';
    });
    const edge = r => { const pts = []; for (let j = 0; j <= 30; j++) { const a = Math.PI + j / 30 * Math.PI; pts.push([500 + Math.cos(a) * r, 500 + Math.sin(a) * r]); } return '<path d="' + brush(pts, 2, false) + '" stroke="' + INK + '" stroke-width="2" fill="none" opacity=".6"/>'; };
    return '<svg viewBox="0 0 1000 500" style="overflow:visible">' + art + edge(492) + edge(336) + '</svg>';
  },

  /** Zenith: a painted bird in flight, 60 by 30 units, its wings flapping (class "bwing"). */
  storyBird(color = '#fbf3dc') {
    const body = blob(30, 18, 9, 8, 0.45, 0.1);
    return '<svg viewBox="0 0 60 30" style="overflow:visible"><g class="bwing"><path d="M30 16 Q18 0 2 6 Q16 8 26 18 Z" fill="' + color + '" stroke="' + INK + '" stroke-width="1.4"/><path d="M30 16 Q42 0 58 6 Q44 8 34 18 Z" fill="' + color + '" stroke="' + INK + '" stroke-width="1.4"/></g>'
      + wash(body, color, 0.2, 0) + ink(brush(body, 0.2), 1.3, 0.95) + '<path d="M38 17 L44 18 L38 20 Z" fill="#ffb03b" stroke="' + INK + '" stroke-width=".8"/></svg>';
  },

  // ---------- Middle acts of the top tiers (a new scene in each) ----------

  /**
   * Ethereal: a ghostly stag, 220 by 190 units facing right (antlers reach well above 0):
   * layered pale washes with lavender shading, cream ink, a star-dusted coat, a white chest and
   * tail, big branching antlers that glow. Its four legs are separate groups (class "sleg a"/
   * "sleg b", diagonal pairs) hinged at the hip, and the neck, head and antlers are one group
   * (class "shead") hinged at the shoulder, so the page can make it walk and nod.
   */
  storyStag() {
    const pale = '#eee8ff', shade = '#b9a6ee', line = '#fbf8ff', deep = '#8f78d8';
    const leg = (x, top, hind, far) => {
      const pts = hind ? [[x - 9, top], [x + 10, top], [x + 9, top + 22], [x + 4, top + 40], [x + 6, top + 70], [x + 3, top + 76], [x - 2, top + 76], [x - 1, top + 42], [x - 7, top + 22]]
                       : [[x - 7, top], [x + 7, top], [x + 6, top + 30], [x + 4, top + 66], [x + 2, top + 76], [x - 3, top + 76], [x - 2, top + 32]];
      const hoof = [[x - 3, top + 72], [x + 4, top + 72], [x + 5, top + 79], [x - 4, top + 79]];
      return '<g class="sleg ' + (far ^ hind ? 'a' : 'b') + '" style="transform-origin:' + x + 'px ' + top + 'px"' + (far ? ' opacity=".55"' : '') + '>'
        + wash(pts, far ? shade : pale, 0.5, 0).replace('<path', '<path opacity=".85"') + wash(band([[x - 2, top + 8], [x - 1, top + 70]], 0, 3), shade, 0.3, 0).replace('<path', '<path opacity=".5"')
        + ink(brush(pts, 0.4), 1.3, 0.85, line) + wash(hoof, deep, 0.2, 0) + '</g>';
    };
    // A glow round the whole animal.
    let art = '<ellipse cx="110" cy="96" rx="110" ry="72" fill="#e8dcff" opacity=".14"/><ellipse cx="110" cy="96" rx="70" ry="44" fill="#fff6e8" opacity=".1"/>';
    art += leg(150, 100, false, true) + leg(66, 96, true, true);   // the far legs, paler, behind the body
    // The body: a deep chest, a straight back, a round rump; shaded under, lit along the back.
    const body = pathPoints('M40 86 C40 70 58 62 84 62 C112 60 134 58 152 62 C166 66 172 80 170 94 C168 106 158 112 146 112 C120 114 86 114 64 110 C48 106 38 98 40 86 Z', 5);
    art += wash(body, pale, 1.2, 1, 0.35).replace('<path', '<path opacity=".88"')
         + wash(pathPoints('M50 100 C70 112 120 114 160 104 C150 114 120 116 80 114 C62 112 52 106 50 100 Z', 5), shade, 1, 0).replace('<path', '<path opacity=".6"')
         + wash(pathPoints('M60 68 C90 62 130 60 150 64 C130 66 96 68 64 72 Z', 5), '#ffffff', 0.6, 0).replace('<path', '<path opacity=".6"')
         + wash(pathPoints('M150 70 C162 76 166 90 160 104 C156 92 152 82 146 74 Z', 4), '#ffffff', 0.5, 0).replace('<path', '<path opacity=".7"')   // white chest
         + hatch(56, 92, 5, 12, deep, 0.35) + hatch(118, 104, 4, 10, deep, 0.3)
         + ink(brush(body, 0.7), 1.8, 0.9, line);
    // Star dust in its coat.
    for (const [x, y, r] of [[70, 80, 1.6], [92, 74, 1.2], [110, 86, 1.8], [128, 76, 1.3], [84, 96, 1.1], [140, 92, 1.4], [100, 100, 1], [60, 90, 1.2]])
      art += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff6d8" opacity=".9"/>';
    art += '<path d="M42 78 q-12 -2 -12 -12 q8 2 14 8" fill="#ffffff" stroke="' + line + '" stroke-width="1.2"/>';   // tail
    art += leg(160, 100, false, false) + leg(56, 96, true, false);   // the near legs
    // The neck, head and antlers, nodding as one.
    let h = '';
    const neck = pathPoints('M140 72 C146 54 158 40 170 30 L188 40 C180 52 172 66 168 86 C160 84 148 80 140 72 Z', 4);
    h += wash(neck, pale, 0.8, 0).replace('<path', '<path opacity=".9"') + wash(pathPoints('M150 70 C156 58 164 48 172 40 L176 46 C168 56 162 68 160 80 Z', 4), '#ffffff', 0.4, 0).replace('<path', '<path opacity=".5"');
    for (let k = 0; k < 6; k++) h += '<path d="M' + (152 + k * 3) + ' ' + (70 - k * 5) + ' l' + (-7 + k * 0.5) + ' 5" stroke="' + line + '" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>';   // the ruff
    h += ink(brush(neck, 0.5), 1.6, 0.9, line);
    const head = pathPoints('M166 30 C170 20 182 18 190 22 C198 26 206 32 210 38 C210 44 202 46 194 44 C186 44 178 42 172 40 Z', 3);
    h += wash(head, pale, 0.6, 0).replace('<path', '<path opacity=".95"') + wash(pathPoints('M180 40 C190 42 200 44 208 40 C204 46 194 47 186 45 Z', 3), shade, 0.3, 0).replace('<path', '<path opacity=".6"')
       + ink(brush(head, 0.4), 1.5, 0.9, line) + '<ellipse cx="208" cy="39" rx="2.6" ry="2" fill="' + deep + '"/>'
       + '<path d="M184 27 q4 -3 8 0 q-4 4 -8 0 z" fill="#5a3fb8"/><circle cx="189" cy="27" r=".9" fill="#fff"/>'   // the eye
       + '<path d="M182 29 q5 2 9 0" stroke="' + line + '" stroke-width=".8" fill="none" opacity=".8"/>';
    const ear = (x, y, flip) => { const e = pathPoints('M' + x + ' ' + y + ' C' + (x - 10 * flip) + ' ' + (y - 10) + ' ' + (x - 18 * flip) + ' ' + (y - 12) + ' ' + (x - 22 * flip) + ' ' + (y - 10) + ' C' + (x - 16 * flip) + ' ' + (y - 2) + ' ' + (x - 8 * flip) + ' ' + (y + 4) + ' ' + x + ' ' + (y + 4) + ' Z', 3);
      return wash(e, pale, 0.3, 0) + wash(pathPoints('M' + (x - 4 * flip) + ' ' + y + ' C' + (x - 10 * flip) + ' ' + (y - 6) + ' ' + (x - 15 * flip) + ' ' + (y - 8) + ' ' + (x - 18 * flip) + ' ' + (y - 8) + ' Z', 2), '#f4c8e0', 0.2, 0) + ink(brush(e, 0.3), 1.1, 0.85, line); };
    h += ear(174, 26, 1);
    // Antlers: two beams branching into many tines, each a soft glow under a cream stroke.
    let glowA = '', lineA = '';
    const tine = (x, y, ang, len, depth, wid) => {
      const a = ang * Math.PI / 180, mx = x + Math.cos(a) * len * 0.5 + Math.cos(a + 1.2) * len * 0.08, my = y + Math.sin(a) * len * 0.5 + Math.sin(a + 1.2) * len * 0.08;
      const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len, d = 'M' + r1(x) + ' ' + r1(y) + ' Q' + r1(mx) + ' ' + r1(my) + ' ' + r1(ex) + ' ' + r1(ey);
      glowA += '<path d="' + d + '" stroke="#fff6d8" stroke-width="' + r1(wid * 3.2) + '" fill="none" stroke-linecap="round" opacity=".18"/>';
      lineA += '<path d="' + d + '" stroke="' + INK + '" stroke-width="' + r1(wid + 1.4) + '" fill="none" stroke-linecap="round" opacity=".35"/><path d="' + d + '" stroke="' + line + '" stroke-width="' + r1(wid) + '" fill="none" stroke-linecap="round"/>';
      if (depth > 0) { tine(ex, ey, ang - between(18, 30), len * 0.72, depth - 1, wid * 0.75); tine(x + (ex - x) * 0.55, y + (ey - y) * 0.55, ang + between(30, 50), len * 0.55, depth - 1, wid * 0.7); }
    };
    tine(174, 22, -118, 34, 3, 3.4);
    tine(182, 20, -66, 34, 3, 3.4);
    h += glowA + lineA;
    for (const [x, y] of [[150, -30], [204, -34], [176, -44]]) h += '<circle cx="' + x + '" cy="' + y + '" r="2" fill="#fff6d8" opacity=".9"/>';
    art += '<g class="shead" style="transform-origin:146px 78px">' + h + '</g>';
    return '<svg viewBox="0 0 220 190" style="overflow:visible">' + art + '</svg>';
  },

  /** Ethereal: a clump of lakeside reeds and bulrushes, 120 by 100 units, in pale moonlit ink. */
  storyLakeReeds() {
    let art = '';
    for (let k = 0; k < 14; k++) {
      const x = 8 + k * 8 + between(-3, 3), top = between(10, 50), bend = between(-12, 12), pts = [[x, 100], [x + bend * 0.3, 60], [x + bend, top]];
      art += '<path d="' + brush(pts, 0.5, false) + '" stroke="#6e6a98" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="' + brush(pts, 0.5, false) + '" stroke="' + INK + '" stroke-width=".8" fill="none" opacity=".6"/>';
      if (k % 3 === 0) art += '<ellipse cx="' + r1(x + bend) + '" cy="' + r1(top + 8) + '" rx="3" ry="8" fill="#5a4060" stroke="' + INK + '" stroke-width=".9"/>';
    }
    return '<svg viewBox="0 0 120 100" style="overflow:visible">' + art + '</svg>';
  },


  /**
   * Celestial: a brass orrery, 300 by 300 units centred on (0, 0): a painted sun on a stand and
   * three brass rings, each a group (class "oring r1".."r3") that turns, with a planet riding it.
   */
  storyOrrery() {
    const brass = '#c99a42', hi = '#f0d290';
    const ellipse = (rx, ry, rot) => { const pts = [], a0 = rot * Math.PI / 180; for (let k = 0; k < 36; k++) { const t = k / 36 * 2 * Math.PI, x = Math.cos(t) * rx, y = Math.sin(t) * ry;
      pts.push([x * Math.cos(a0) - y * Math.sin(a0), x * Math.sin(a0) + y * Math.cos(a0)]); } return pts; };
    let art = '';
    // The stand: a brass column on a round foot.
    const stand = polyPts([[-8, 30], [8, 30], [12, 120], [40, 128], [40, 140], [-40, 140], [-40, 128], [-12, 120]], 8);
    // Turning gears in the foot (each class "ogear", turning its own way), behind the stand.
    const gear = (cx, cy, r, teeth, cls) => { const pts = []; for (let k = 0; k < teeth * 2; k++) { const a = k * Math.PI / teeth, rr = k % 2 ? r : r * 0.8; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
      let g = wash(pts, brass, 0.3, 0) + ink(brush(pts, 0.2), 1.4, 0.9) + '<circle r="' + r1(r * 0.5) + '" fill="none" stroke="' + INK + '" stroke-width="1" opacity=".6"/><circle r="' + r1(r * 0.18) + '" fill="' + hi + '" stroke="' + INK + '" stroke-width="1"/>';
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g += '<line x1="0" y1="0" x2="' + r1(Math.cos(a) * r * 0.5) + '" y2="' + r1(Math.sin(a) * r * 0.5) + '" stroke="' + INK + '" stroke-width="1.4" opacity=".7"/>'; }
      return '<g transform="translate(' + cx + ' ' + cy + ')"><g class="ogear ' + cls + '">' + g + '</g></g>'; };
    art += gear(-30, 108, 22, 10, 'g1') + gear(4, 96, 15, 8, 'g2') + gear(30, 114, 18, 9, 'g3');
    art += wash(stand, brass, 0.6, 1, 0.4) + hatch(4, 70, 3, 14, INK, 0.4) + ink(brush(stand, 0.4), 1.8, 0.9);
    for (const x of [-34, 34]) art += wash(blob(x, 142, 7, 8, 0.8, 0.1), '#a8782a', 0.3, 0) + ink(brush(blob(x, 142, 7, 8, 0.8, 0.1), 0.2), 1.2);   // claw feet
    // An outer armillary ring, engraved with the twelve houses of the sky.
    const outer = ellipse(146, 146, 0);
    art += '<path d="' + brush(outer, 0.5) + '" stroke="' + INK + '" stroke-width="7" fill="none" opacity=".8"/><path d="' + brush(outer, 0.5) + '" stroke="' + brass + '" stroke-width="4" fill="none"/>';
    for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * Math.PI, r0 = k % 4 ? 142 : 138; art += '<line x1="' + r1(Math.cos(a) * r0) + '" y1="' + r1(Math.sin(a) * r0) + '" x2="' + r1(Math.cos(a) * 150) + '" y2="' + r1(Math.sin(a) * 150) + '" stroke="' + INK + '" stroke-width="' + (k % 4 ? 0.7 : 1.4) + '"/>'; }
    for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * 2 * Math.PI; art += '<text x="' + r1(Math.cos(a) * 158) + '" y="' + r1(Math.sin(a) * 158 + 3) + '" font-size="9" text-anchor="middle" fill="' + hi + '" font-family="serif">' + '\u2648\u2649\u264a\u264b\u264c\u264d\u264e\u264f\u2650\u2651\u2652\u2653'[k] + '\ufe0e</text>'; }
    const rings = [[132, 44, -18, '#7fb8ff', 10, 'r1'], [118, 60, 60, '#e8c87a', 12, 'r4'], [104, 70, 30, '#ff8a5a', 13, 'r2'], [76, 30, 70, '#9be07a', 8, 'r3']];
    rings.forEach(([rx, ry, rot, pc, ps, cls]) => {
      const e = ellipse(rx, ry, rot), d = brush(e, 0.6);
      let g = '<path d="' + d + '" stroke="' + INK + '" stroke-width="8" fill="none" opacity=".85"/><path d="' + d + '" stroke="' + brass + '" stroke-width="5" fill="none"/>'
        + '<path d="' + d + '" stroke="' + hi + '" stroke-width="1.4" fill="none" opacity=".8"/>';
      for (let k = 0; k < 12; k++) { const [x, y] = e[k * 3]; g += '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="1.6" fill="' + INK + '"/>'; }
      const [qx, qy] = e[4];
      g += '<line x1="0" y1="0" x2="' + r1(qx) + '" y2="' + r1(qy) + '" stroke="' + brass + '" stroke-width="1.6" opacity=".7"/>'
        + wash(blob(qx, qy, ps, 10, 1, 0.08), pc, 0.3, 0) + '<circle cx="' + r1(qx - ps * 0.3) + '" cy="' + r1(qy - ps * 0.3) + '" r="' + r1(ps * 0.3) + '" fill="#fff" opacity=".6"/>'
        + ink(brush(blob(qx, qy, ps, 10, 1, 0.08), 0.3), 1.6, 0.9);
      if (cls === 'r4') g += '<ellipse cx="' + r1(qx) + '" cy="' + r1(qy) + '" rx="' + (ps * 2) + '" ry="' + (ps * 0.55) + '" fill="none" stroke="' + INK + '" stroke-width="3.2" transform="rotate(-20 ' + r1(qx) + ' ' + r1(qy) + ')"/>'
        + '<ellipse cx="' + r1(qx) + '" cy="' + r1(qy) + '" rx="' + (ps * 2) + '" ry="' + (ps * 0.55) + '" fill="none" stroke="#f0d290" stroke-width="1.6" transform="rotate(-20 ' + r1(qx) + ' ' + r1(qy) + ')"/>';   // a ringed planet
      if (cls === 'r2') { const [mx, my] = e[22]; g += '<circle cx="' + r1(mx) + '" cy="' + r1(my) + '" r="5" fill="#d8d0e8" stroke="' + INK + '" stroke-width="1.2"/>'; }   // a little moon
      art += '<g class="oring ' + cls + '">' + g + '</g>';
    });
    // The sun in the middle.
    const sun = blob(0, 0, 26, 14, 1, 0.06);
    art += '<circle r="46" fill="#ffe27a" opacity=".18"/>' + wash(sun, '#ffd24a', 0.5, 1, 0.5) + wash(blob(-6, -6, 12, 10, 1, 0.1), '#fff6c8', 0.4, 0) + ink(brush(sun, 0.4), 2, 0.9);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * Math.PI; art += '<path d="M' + r1(Math.cos(a) * 31) + ' ' + r1(Math.sin(a) * 31) + ' L' + r1(Math.cos(a) * 40) + ' ' + r1(Math.sin(a) * 40) + '" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>'; }
    return '<svg viewBox="-150 -150 300 300" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Relic: a torch-lit tomb hall in perspective, 1000 by 700 units: painted sandstone walls
   * with bands of glyphs, rows of pillars going back to a glowing doorway, a tiled floor.
   * Returns { svg, torches }: torches are the [x, y, size] of the brackets on the pillars, far
   * ones first, in the same units.
   */
  storyTombHall() {
    const vx = 500, vy = 330, far = [[400, 200], [600, 200], [600, 460], [400, 460]];
    let art = '';
    art += wash(polyPts([[0, 0], [1000, 0], [600, 200], [400, 200]], 40), '#3a2614', 3, 1, 0.4);   // ceiling
    art += wash(polyPts([[0, 700], [400, 460], [600, 460], [1000, 700]], 40), '#8a6a3e', 3, 1, 0.4);  // floor
    for (let k = -6; k <= 6; k++) art += '<path d="M' + (500 + k * 120) + ' 700 L' + r1(500 + k * 16) + ' 460" stroke="' + INK + '" stroke-width="1.2" opacity=".35"/>';
    for (const y of [480, 510, 550, 610, 690]) { const t = (y - 460) / 240; art += '<path d="M' + r1(400 - 400 * t) + ' ' + y + ' L' + r1(600 + 400 * t) + ' ' + y + '" stroke="' + INK + '" stroke-width="1.1" opacity=".3"/>'; }
    for (const side of [-1, 1]) {   // the walls, with two bands of glyphs running back
      const wall = side < 0 ? [[0, 0], [400, 200], [400, 460], [0, 700]] : [[1000, 0], [600, 200], [600, 460], [1000, 700]];
      art += wash(polyPts(wall, 40), '#b08a52', 3, 1, 0.4) + hatch(side < 0 ? 330 : 640, 380, 5, 20, INK, 0.3);
      for (const [y0, y1] of [[120, 260], [300, 380]]) {   // y at the near edge, y at the far edge for each band
        const yy = (x, y) => y + (vy - y) * (side < 0 ? x / 400 : (1000 - x) / 400);
        const xs = side < 0 ? [10, 390] : [990, 610];
        art += '<path d="M' + xs[0] + ' ' + r1(yy(xs[0], y0 - 40)) + ' L' + xs[1] + ' ' + r1(yy(xs[1], y0 - 40)) + ' L' + xs[1] + ' ' + r1(yy(xs[1], y0)) + ' L' + xs[0] + ' ' + r1(yy(xs[0], y0)) + ' Z" fill="#9a2a1a" opacity=".22"/>';
        for (let k = 0; k < 14; k++) {
          const x = xs[0] + (xs[1] - xs[0]) * (k + 0.5) / 14, s = 1 - (side < 0 ? x / 400 : (1000 - x) / 400) * 0.85, y = yy(x, y0 - 20);
          art += '<text x="' + r1(x) + '" y="' + r1(y + 7 * s) + '" text-anchor="middle" font-size="' + r1(22 * s) + '" fill="#3a2614" opacity=".7">' + '☥𓂀𓃭𓆣𓋹𓁹'.match(/./gu)[k % 6] + '</text>';
        }
      }
      art += ink('M' + (side < 0 ? '0 0 L400 200 L400 460 L0 700' : '1000 0 L600 200 L600 460 L1000 700'), 2.4, 0.8);
    }
    art += wash(polyPts(far, 20), '#6a4a26', 2, 1, 0.4);   // the back wall and its glowing door
    const door = pathPoints('M455 460 L455 330 C455 300 545 300 545 330 L545 460 Z', 6);
    art += '<ellipse cx="500" cy="400" rx="110" ry="90" fill="#ffd88a" opacity=".3"/>' + wash(door, '#ffe7a8', 1, 1, 0.5) + ink(brush(door, 0.5), 2.2, 0.9);
    // Pillars: four a side, going back.
    const torches = [];
    for (let i = 3; i >= 0; i--) {
      const t = [0, 0.42, 0.68, 0.86][i];
      for (const side of [-1, 1]) {
        const xn = side < 0 ? 110 : 890, xf = side < 0 ? 425 : 575, x = xn + (xf - xn) * t, w = 84 + (16 - 84) * t, top = 0 + (205 - 0) * t, bot = 700 + (455 - 700) * t;
        const p = boxPts(x - w / 2, top, x + w / 2, bot, 24);
        art += wash(p, i % 2 ? '#c49a5a' : '#b88e50', 1.5, 1, 0.4) + wash(boxPts(x + w * 0.1, top, x + w / 2, bot, 24), '#6a4a26', 1, 0).replace('<path', '<path opacity=".45"');
        art += wash(boxPts(x - w / 2 - w * 0.08, top + (bot - top) * 0.06, x + w / 2 + w * 0.08, top + (bot - top) * 0.1, 10), '#2a6a8a', 1, 0).replace('<path', '<path opacity=".8"');
        art += wash(boxPts(x - w / 2 - w * 0.08, top + (bot - top) * 0.1, x + w / 2 + w * 0.08, top + (bot - top) * 0.13, 10), '#c8962e', 1, 0);
        art += ink(brush(p, 1), 2.2 - t, 0.85) + hatch(x + w * 0.2, top + (bot - top) * 0.5, 3, w * 0.3, INK, 0.35);
        const ty = top + (bot - top) * 0.4, tx = x - side * w * 0.55;
        art += '<path d="M' + r1(x - side * w / 2) + ' ' + r1(ty + 8 * (1 - t)) + ' L' + r1(tx) + ' ' + r1(ty) + '" stroke="' + INK + '" stroke-width="' + r1(4 * (1 - t * 0.7)) + '"/>'
          + wash(polyPts([[tx - 8 * (1 - t * 0.7), ty], [tx + 8 * (1 - t * 0.7), ty], [tx + 4 * (1 - t * 0.7), ty + 14 * (1 - t * 0.7)], [tx - 4 * (1 - t * 0.7), ty + 14 * (1 - t * 0.7)]], 4), '#5a3a1a', 0.3, 0);
        torches.push([tx, ty, 1 - t * 0.75]);
      }
    }
    return { svg: '<svg viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" style="overflow:hidden">' + art + '</svg>', torches };
  },

  /** Relic: a painted scarab beetle, 40 by 48 units, facing up: a turquoise shell with gold, ink legs. */
  storyScarab() {
    let art = '';
    for (const [y, dx] of [[20, 14], [28, 16], [36, 14]]) for (const s of [-1, 1]) art += '<path d="M' + (20 + s * 8) + ' ' + y + ' l' + (s * dx) + ' ' + (y < 26 ? -4 : 4) + ' l' + (s * 3) + ' 5" stroke="' + INK + '" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    const shell = blob(20, 30, 12, 12, 1.3, 0.05), head = blob(20, 13, 7, 9, 0.8, 0.05);
    art += wash(shell, '#2a9a9a', 0.4, 1, 0.4) + wash(head, '#1a6a6a', 0.3, 0) + '<path d="M20 18 L20 45" stroke="' + INK + '" stroke-width="1.4"/>'
      + '<path d="M12 24 q8 -4 16 0" stroke="#e0a92e" stroke-width="2" fill="none"/>' + ink(brush(shell, 0.3), 1.6) + ink(brush(head, 0.3), 1.4)
      + '<path d="M16 8 l-3 -6 M24 8 l3 -6" stroke="' + INK + '" stroke-width="1.6" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 40 48" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Exalted: a herald angel blowing a long trumpet, 160 by 200 units, facing right: a robe in
   * layered cream with folds, a gold-trimmed hem and a blue sash, curly golden hair and a halo,
   * a great feathered wing (class "hwing", hinged at the shoulder, so it can beat), and a long
   * gold trumpet with a fleur-de-lis banner (class "horn").
   */
  storyHerald() {
    const cream = '#fbf3e4', fold = '#d8c8a8', gold = '#e0a92e';
    const feather = (bx, by, ang, len, wid, fill) => {
      const a = ang * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      const pts = [[bx + nx * wid * 0.4, by + ny * wid * 0.4], [bx + ux * len * 0.55 + nx * wid, by + uy * len * 0.55 + ny * wid], [bx + ux * len, by + uy * len], [bx + ux * len * 0.5 - nx * wid * 0.8, by + uy * len * 0.5 - ny * wid * 0.8], [bx - nx * wid * 0.4, by - ny * wid * 0.4]];
      return wash(pts, fill, 0.3, 0) + ink(brush(pts, 0.2), 0.9, 0.8) + '<path d="M' + r1(bx) + ' ' + r1(by) + ' L' + r1(bx + ux * len * 0.85) + ' ' + r1(by + uy * len * 0.85) + '" stroke="#b8a888" stroke-width=".6"/>';
    };
    let wing = '';
    for (let k = 0; k < 8; k++) wing += feather(30 - k * 2, 40 + k * 7, 200 + k * 7, 46 - k * 2, 7, k < 3 ? '#efe2c4' : '#f8f0dc');   // primaries
    for (let k = 0; k < 6; k++) { const t = k / 5; wing += feather(36 + t * 34, 44 + t * 26, 160 + t * 30, 36, 7, '#f8f0dc'); }   // secondaries
    for (let k = 0; k < 7; k++) { const t = k / 6; wing += feather(40 + t * 32, 48 + t * 22, 200 - t * 20, 18, 6, '#fffaf0'); }   // coverts
    wing += '<path d="' + brush([[74, 70], [52, 52], [30, 40]], 0.3, false) + '" stroke="' + INK + '" stroke-width="1.8" fill="none" opacity=".6"/>';
    let art = '<g class="hwing" style="transform-origin:74px 70px">' + wing + '</g>';
    const robe = pathPoints('M66 62 C80 58 92 58 98 64 C104 90 108 130 122 194 C100 198 60 198 38 194 C50 150 56 100 66 62 Z', 6);
    art += wash(robe, cream, 1, 1, 0.4) + wash(pathPoints('M86 64 C96 62 100 70 104 100 C108 140 114 170 122 194 C110 196 100 196 92 196 C92 150 90 100 86 64 Z', 6), fold, 1, 0).replace('<path', '<path opacity=".55"');
    for (const [x0, x1] of [[60, 50], [72, 66], [84, 88], [96, 106]]) art += '<path d="M' + x0 + ' 110 C' + (x0 - 2) + ' 140 ' + x1 + ' 160 ' + x1 + ' 192" stroke="#b8a888" stroke-width="1.2" fill="none"/>';
    art += ink(brush(robe, 0.6), 1.8, 0.9);
    art += '<path d="M40 188 Q80 196 120 188" stroke="' + gold + '" stroke-width="4" fill="none"/><path d="M42 192 Q80 200 118 192" stroke="' + INK + '" stroke-width=".8" fill="none" opacity=".5"/>';
    for (let x = 46; x < 118; x += 9) art += '<circle cx="' + x + '" cy="' + r1(189 + Math.sin((x - 40) / 80 * Math.PI) * 4) + '" r="1.4" fill="#fff2b0"/>';
    art += wash(polyPts([[66, 70], [98, 66], [100, 76], [70, 98], [62, 92]], 6), '#5a7ad8', 0.3, 0) + ink(brush(polyPts([[66, 70], [98, 66], [100, 76], [70, 98], [62, 92]], 6), 0.3), 1.2, 0.8);   // the sash
    const head = blob(82, 46, 13, 12, 1, 0.04);
    art += wash(head, '#f4d8b8', 0.4, 0) + ink(brush(head, 0.3), 1.6);
    for (const [x, y, r] of [[70, 40, 6], [72, 30, 6], [80, 26, 6], [90, 27, 6], [96, 34, 5], [68, 50, 5], [66, 58, 4.4]]) { const b = blob(x, y, r, 8, 1, 0.1); art += wash(b, '#e8b84a', 0.3, 0) + '<path d="M' + r1(x - r * 0.4) + ' ' + r1(y) + ' q' + r1(r * 0.4) + ' ' + r1(-r * 0.6) + ' ' + r1(r * 0.8) + ' 0" stroke="#a87a1a" stroke-width=".9" fill="none"/>' + ink(brush(b, 0.2), 0.9, 0.7); }
    art += '<path d="M87 44 q3 -2 6 0" stroke="' + INK + '" stroke-width="1.2" fill="none"/><circle cx="93" cy="52" r="3.4" fill="#f08a7a" opacity=".5"/><path d="M78 42 q3 -2 6 0" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".7"/>';
    art += '<ellipse cx="80" cy="18" rx="17" ry="5" fill="none" stroke="#ffe27a" stroke-width="5" opacity=".4"/><ellipse cx="80" cy="18" rx="16" ry="5" fill="none" stroke="#ffd24a" stroke-width="3.4"/><ellipse cx="80" cy="18" rx="16" ry="5" fill="none" stroke="' + INK + '" stroke-width="1" opacity=".6"/>';
    // The trumpet, held up to the lips, with a banner hanging from it.
    const horn = polyPts([[94, 52], [150, 30], [156, 16], [164, 46], [152, 41], [96, 58]], 7);
    const banner = polyPts([[110, 49], [140, 37], [142, 76], [132, 68], [122, 82], [114, 58]], 6);
    art += '<g class="horn">' + wash(banner, '#c8301e', 0.5, 0) + wash(polyPts([[112, 52], [140, 41], [141, 46], [113, 57]], 4), gold, 0.2, 0)
      + '<path d="M126 56 q-4 -6 0 -10 q4 4 0 10 M121 58 q4 -2 5 -6 M131 54 q-4 -2 -5 -6 M126 56 l0 6" stroke="#ffd24a" stroke-width="1.6" fill="none"/>' + ink(brush(banner, 0.4), 1.3, 0.85)
      + '<path d="M126 74 l0 8 M132 70 l1 8" stroke="#ffd24a" stroke-width="1.4"/>'
      + wash(horn, '#ffd24a', 0.5, 1, 0.5) + '<path d="M100 54 L152 33" stroke="#fff6c8" stroke-width="1.6" opacity=".8"/><path d="M128 42 l3 9 M112 49 l2 6" stroke="#a87a1a" stroke-width="1.4"/>'
      + '<ellipse cx="160" cy="31" rx="4" ry="15" fill="#c8901e" stroke="' + INK + '" stroke-width="1.2" transform="rotate(-20 160 31)"/>' + ink(brush(horn, 0.3), 1.6, 0.9) + '</g>';
    const arm = polyPts([[86, 70], [100, 62], [112, 50], [118, 56], [104, 74], [92, 82]], 6);
    art += wash(arm, cream, 0.4, 0) + wash(polyPts([[96, 72], [104, 74], [118, 56], [114, 54]], 4), fold, 0.2, 0).replace('<path', '<path opacity=".6"') + ink(brush(arm, 0.3), 1.4, 0.85) + wash(blob(114, 52, 5, 8, 1, 0.1), '#f4d8b8', 0.3, 0) + '<path d="M86 76 l12 -10" stroke="' + gold + '" stroke-width="2"/>';
    return '<svg viewBox="0 0 160 200" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Exalted: one step of a stairway made of cloud, 200 by 76 units: a flat tread seen a little
   * from above (lit gold along its front edge), a soft front face, and billowing cloud under it
   * and round its ends, all painted cream and inked.
   */
  storyCloudStep() {
    let art = '';
    const puffs = [[16, 52, 16], [46, 58, 18], [80, 62, 19], [120, 62, 19], [154, 58, 18], [184, 52, 16], [100, 66, 14]];
    for (const [x, y, r] of puffs) art += wash(blob(x, y, r, 10, 0.7, 0.15), '#efdcb8', 1, 1, 0.4);
    for (const [x, y, r] of puffs) art += ink(brush(blob(x, y, r, 10, 0.7, 0.15).slice(3, 9), 0.4, false), 1.2, 0.55);
    const face = polyPts([[8, 26], [192, 26], [194, 44], [6, 44]], 12), top = polyPts([[24, 8], [176, 8], [192, 26], [8, 26]], 12);
    art += wash(face, '#f2e2c2', 1, 1, 0.4) + wash(top, '#fffaf0', 1, 1, 0.5) + '<path d="M10 26 L190 26" stroke="#ffd27a" stroke-width="3.4" stroke-linecap="round"/><path d="M12 27 L188 27" stroke="#fff6c8" stroke-width="1.2"/>';
    for (const [x, y, r] of [[8, 36, 11], [192, 36, 11], [2, 22, 8], [198, 22, 8]]) art += wash(blob(x, y, r, 10, 0.9, 0.15), '#fbf2de', 0.6, 0) + ink(brush(blob(x, y, r, 10, 0.9, 0.15), 0.3), 1.2, 0.6);
    art += ink(brush(top, 0.4), 1.4, 0.7) + ink(brush(face, 0.4), 1.4, 0.65) + hatch(150, 36, 3, 8, '#b89a6a', 0.45) + hatch(60, 36, 3, 8, '#b89a6a', 0.3);
    return '<svg viewBox="0 0 200 76" style="overflow:visible">' + art + '</svg>';
  },


  /**
   * Legendary: a knight standing on guard, 140 by 220 units, facing right: plate armour, a red
   * plume, a heater shield with a gold lion on the left arm and a sword raised high (class "blade").
   */
  storyKnight() {
    const steel = '#a8b2c6', dark = '#5e687c', hi = '#eef2fa', gold = '#e0a92e';
    const plate = (pts, shadeSide) => wash(pts, steel, 0.5, 1, 0.4) + (shadeSide ? wash(shadeSide, dark, 0.3, 0).replace('<path', '<path opacity=".55"') : '') + ink(brush(pts, 0.3), 1.5);
    let art = '';
    // The cape, behind everything, blowing back in the wind (class "kcape").
    const cape = pathPoints('M42 58 L82 58 C86 100 70 150 54 206 C40 200 24 210 10 202 C14 160 26 110 42 58 Z', 6);
    art += '<g class="kcape" style="transform-origin:62px 58px">' + wash(cape, '#2a3a7a', 1, 1, 0.4) + wash(pathPoints('M62 60 L82 58 C86 100 70 150 54 206 C50 150 58 100 62 60 Z', 6), '#1a2450', 1, 0).replace('<path', '<path opacity=".6"')
      + '<path d="M30 120 C34 150 30 180 24 204 M48 110 C50 150 44 180 40 204" stroke="#4a5aa0" stroke-width="1.4" fill="none"/>' + ink(brush(cape, 0.5), 1.6, 0.9) + '</g>';
    // Legs: cuisses, round knee plates, greaves and pointed sabatons.
    for (const [x0, x1, far] of [[50, 40, true], [70, 82, false]]) {
      const g = '<g' + (far ? ' opacity=".85"' : '') + '>';
      const thigh = polyPts([[x0 - 9, 126], [x0 + 9, 126], [(x0 + x1) / 2 + 8, 166], [(x0 + x1) / 2 - 8, 166]], 6);
      const shin = polyPts([[(x0 + x1) / 2 - 7, 170], [(x0 + x1) / 2 + 7, 170], [x1 + 7, 206], [x1 - 6, 206]], 6);
      const foot = polyPts([[x1 - 7, 204], [x1 + 8, 204], [x1 + 22, 216], [x1 - 8, 216]], 5);
      const knee = blob((x0 + x1) / 2, 168, 9, 10, 0.8, 0.05);
      art += g + plate(thigh, polyPts([[x0 + 2, 126], [x0 + 9, 126], [(x0 + x1) / 2 + 8, 166], [(x0 + x1) / 2 + 1, 166]], 6)) + plate(shin, polyPts([[(x0 + x1) / 2 + 1, 170], [(x0 + x1) / 2 + 7, 170], [x1 + 7, 206], [x1 + 1, 206]], 6))
        + plate(foot) + plate(knee) + '<circle cx="' + ((x0 + x1) / 2) + '" cy="168" r="2" fill="' + gold + '"/><path d="M' + ((x0 + x1) / 2 - 4) + ' 174 L' + (x1 - 3) + ' 200" stroke="' + hi + '" stroke-width="1.4" opacity=".8"/></g>';
    }
    // Mail at the waist and arms, then the surcoat: red with a gold border, belted, a gold lion.
    art += wash(polyPts([[34, 112], [86, 112], [88, 132], [32, 132]], 8), '#8a92a6', 0.4, 0);
    for (let y = 114; y < 132; y += 4) for (let x = 34; x < 88; x += 5) art += '<path d="M' + x + ' ' + y + ' q2.5 3 5 0" stroke="' + INK + '" stroke-width=".6" fill="none" opacity=".5"/>';
    const coat = polyPts([[38, 64], [82, 64], [90, 136], [76, 132], [60, 138], [44, 132], [30, 136]], 8);
    art += wash(coat, '#c8301e', 1, 1, 0.4) + wash(polyPts([[62, 66], [82, 64], [90, 136], [76, 132], [64, 136]], 8), '#8a1a10', 1, 0).replace('<path', '<path opacity=".5"')
      + '<path d="M34 134 L44 130 L60 136 L76 130 L88 134" stroke="' + gold + '" stroke-width="2.6" fill="none"/>'
      + '<path d="M52 82 q8 -10 16 0 q-2 10 -8 12 q-6 -2 -8 -12 z M56 94 l-4 14 M64 94 l4 14 M60 72 l0 -4" stroke="' + gold + '" stroke-width="2" fill="#e8b830"/>'
      + '<path d="M36 104 L86 104" stroke="#5a3a1a" stroke-width="5"/><rect x="56" y="100" width="9" height="8" fill="' + gold + '" stroke="' + INK + '" stroke-width="1"/>' + ink(brush(coat, 0.5), 1.8);
    for (const x of [46, 72]) art += '<path d="M' + x + ' 108 q' + (x > 60 ? 4 : -4) + ' 14 ' + (x > 60 ? 6 : -4) + ' 26" stroke="#7a1a10" stroke-width="1.2" fill="none"/>';
    // The breastplate's top at the neck, and layered shoulder plates.
    art += plate(polyPts([[44, 52], [76, 52], [80, 66], [40, 66]], 6)) + '<path d="M60 54 L60 64" stroke="' + hi + '" stroke-width="1.6"/>';
    for (const [x, s2] of [[38, -1], [82, 1]]) for (let k = 0; k < 3; k++) { const p2 = pathPoints('M' + (x - 12 * s2 * -1 * 0) + ' ' + (52 + k * 6) + ' C' + (x - 14) + ' ' + (50 + k * 6) + ' ' + (x - 14) + ' ' + (64 + k * 6) + ' ' + (x - 10) + ' ' + (66 + k * 6) + ' L' + (x + 10) + ' ' + (66 + k * 6) + ' C' + (x + 14) + ' ' + (64 + k * 6) + ' ' + (x + 14) + ' ' + (50 + k * 6) + ' ' + x + ' ' + (52 + k * 6) + ' Z', 4);
      art += plate(p2) + '<path d="M' + (x - 8) + ' ' + (58 + k * 6) + ' q8 -4 16 0" stroke="' + hi + '" stroke-width="1" fill="none" opacity=".8"/>'; }
    // The great helm, with an eye slit, breathing holes, a gold cross and a flowing plume.
    for (let k = 0; k < 6; k++) { const d = 'M60 12 C' + (64 - k * 4) + ' ' + (-6 - k) + ' ' + (82 - k * 2) + ' ' + (-12 + k * 2) + ' ' + (96 - k * 2) + ' ' + (-2 + k * 5);
      art += '<path d="' + d + '" stroke="' + INK + '" stroke-width="5.4" fill="none" stroke-linecap="round" opacity=".8"/><path d="' + d + '" stroke="' + (k % 2 ? '#c8301e' : '#f6efe0') + '" stroke-width="3.6" fill="none" stroke-linecap="round"/>'; }
    const helm = pathPoints('M42 52 L42 26 C42 10 78 10 78 26 L78 52 C70 56 50 56 42 52 Z', 4);
    art += plate(helm, pathPoints('M62 14 C72 14 78 18 78 26 L78 52 C72 55 66 56 62 56 Z', 4)) + '<path d="M60 14 L60 54 M44 30 L76 30" stroke="' + gold + '" stroke-width="2.4"/>'
      + '<path d="M46 34 L58 34 M62 34 L76 34" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/>';
    for (let k = 0; k < 6; k++) art += '<circle cx="' + (66 + (k % 3) * 4) + '" cy="' + (42 + Math.floor(k / 3) * 4) + '" r="1" fill="' + INK + '"/>';
    art += '<path d="M46 20 q6 -6 12 -6" stroke="' + hi + '" stroke-width="2" fill="none" opacity=".9"/>';
    // The sword arm and the sword (class "blade"), raised high.
    let sw = '';
    const arm = polyPts([[78, 56], [92, 50], [106, 22], [116, 24], [102, 58], [86, 70]], 6);
    sw += plate(arm, polyPts([[96, 52], [110, 24], [116, 24], [102, 58]], 4)) + plate(blob(94, 50, 6, 8, 1, 0.05)) + plate(boxPts(103, 14, 119, 30, 5));
    const blade = polyPts([[108, 12], [115, 12], [118, -70], [111.5, -86], [105, -70]], 8);
    sw += wash(blade, '#e8eef8', 0.3, 0) + '<path d="M111.5 10 L111.5 -78" stroke="#8a94a8" stroke-width="1.2"/><path d="M109.5 8 L108.5 -70" stroke="#ffffff" stroke-width="1.4" opacity=".9"/>' + ink(brush(blade, 0.3), 1.4)
      + wash(polyPts([[96, 12], [127, 12], [125, 18], [98, 18]], 5), gold, 0.3, 0) + ink(brush(polyPts([[96, 12], [127, 12], [125, 18], [98, 18]], 5), 0.2), 1.2)
      + '<circle cx="96" cy="15" r="3" fill="' + gold + '" stroke="' + INK + '" stroke-width="1"/><circle cx="127" cy="15" r="3" fill="' + gold + '" stroke="' + INK + '" stroke-width="1"/>'
      + '<path d="M111.5 18 L111.5 30" stroke="#5a3a1a" stroke-width="5"/><circle cx="111.5" cy="33" r="4" fill="' + gold + '" stroke="' + INK + '" stroke-width="1.2"/>';
    art += '<g class="blade">' + sw + '</g>';
    // The shield on the left arm (class "kshield"): a blue heater, gold border with studs, a gold lion, dents.
    const shield = pathPoints('M14 70 L62 70 L62 104 C62 128 40 140 38 144 C36 140 14 128 14 104 Z', 5);
    let sh = wash(shield, '#2a4a8a', 0.8, 1, 0.4) + wash(pathPoints('M38 70 L62 70 L62 104 C62 128 40 140 38 144 Z', 5), '#1a3268', 0.6, 0).replace('<path', '<path opacity=".6"')
      + '<path d="M19 75 L57 75 L57 104 C57 124 40 134 38 138 C36 134 19 124 19 104 Z" fill="none" stroke="' + gold + '" stroke-width="2.6"/>';
    for (const [x, y] of [[19, 75], [38, 75], [57, 75], [19, 104], [57, 104], [38, 138], [26, 124], [50, 124]]) sh += '<circle cx="' + x + '" cy="' + y + '" r="1.8" fill="#fff2b0" stroke="' + INK + '" stroke-width=".6"/>';
    sh += '<text x="38" y="116" text-anchor="middle" font-size="30" fill="#ffd24a" stroke="' + INK + '" stroke-width=".8">♌︎</text>'
      + '<path d="M24 90 l6 3 M48 120 l5 -2" stroke="#8aa0d0" stroke-width="1.2" opacity=".8"/><path d="M18 74 q10 -2 18 -1" stroke="#6a8ad0" stroke-width="2" opacity=".7" fill="none"/>' + ink(brush(shield, 0.4), 2.2, 0.95);
    art += '<g class="kshield">' + sh + '</g>';
    return '<svg viewBox="0 0 140 220" style="overflow:visible">' + art + '</svg>';
  },


  /**
   * Titanic: the tablet's names in gold, laid over storySlab(w, h) exactly. Each name is its own
   * group (class "tname", in order) so they can light up one by one.
   */
  storySlabNames(w, h) {
    const names = ['ΚΡΟΝΟΣ', 'ΑΤΛΑΣ', 'ΥΠΕΡΙΩΝ', 'ΩΚΕΑΝΟΣ', 'ΘΕΙΑ', 'ΡΕΑ', 'ΜΝΗΜΟΣΥΝΗ'], b = 16, fs = Math.min(30, w / 24), len = w - 2 * b - 90;
    const line = names.join(' · '), total = line.length, x0 = w / 2 - len / 2;
    let pos = 0, out = '';
    const id = uid('tn');
    names.forEach((n, i) => {
      const a = pos / total, z = (pos + n.length) / total;
      pos += n.length + 3;
      out += '<clipPath id="' + id + i + '"><rect x="' + r1(x0 + a * len - 3) + '" y="0" width="' + r1((z - a) * len + 6) + '" height="' + h + '"/></clipPath>';
    });
    const text = (y, fill, extra = '') => '<text x="' + (w / 2) + '" y="' + r1(y) + '" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="' + r1(fs)
      + '" textLength="' + r1(len) + '" lengthAdjust="spacingAndGlyphs" fill="' + fill + '"' + extra + '>' + line + '</text>';
    let groups = '';
    names.forEach((n, i) => {
      groups += '<g class="tname" clip-path="url(#' + id + i + ')">';
      for (const y of [b + 58, h - b - 40]) groups += text(y, 'none', ' stroke="#ffcf5a" stroke-width="7" stroke-opacity=".35"') + text(y, '#ffd86b');
      groups += '</g>';
    });
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" style="position:absolute;left:0;top:0;overflow:visible"><defs>' + out + '</defs>' + groups + '</svg>';
  },

  /** Titanic: a painted boulder, 100 by 90 units: grey-brown washes, cracks, moss and ink. */
  storyBoulder() {
    const rock = blob(50, 45, 44, 11, 0.85, 0.22);
    let art = wash(rock, '#8a7d66', 2, 1, 0.4) + wash(blob(62, 56, 26, 9, 0.7, 0.3), '#5e5444', 2, 0).replace('<path', '<path opacity=".55"')
      + wash(blob(36, 32, 14, 8, 0.7, 0.3), '#b4a88c', 1, 0).replace('<path', '<path opacity=".6"') + hatch(60, 60, 4, 14, INK, 0.4);
    art += ink('M30 30 L44 44 L40 58 M60 20 L66 36', 1.6, 0.7) + wash(blob(48, 14, 12, 8, 0.5, 0.4), '#5f7a3a', 1, 0) + ink(brush(rock, 1), 2.4, 0.9);
    return '<svg viewBox="0 0 100 90" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Primordial: one band of sea, w by h, its waterline at y with waves amp high: a painted wash,
   * a darker trough under each crest, foam crests and flecks in cream, glints, and ink.
   */
  storyWaves(w, h, y, amp, color, foam = '#e8f4f0') {
    const top = [], n = smoothNoise(), ph = between(0, 6);
    for (let x = -40; x <= w + 40; x += 30) top.push([x, y + Math.sin(x / 70 + ph) * amp + n(x / 200) * amp * 0.6]);
    const pts = [[-40, h + 20], ...top, [w + 40, h + 20]];
    let art = wash(pts, color, 3, 1, 0.4) + wash(band(top, -amp * 0.4, amp * 1.6), '#0e2a3a', 2, 0).replace('<path', '<path opacity=".28"') + ink(brush(top, 1.2, false), 2, 0.75);
    for (let i = 1; i < top.length - 1; i += 2) { const [x, yy] = top[i];
      art += '<path d="M' + r1(x - 14) + ' ' + r1(yy + 2) + ' q8 -9 18 -3 q-6 1 -6 6" stroke="' + foam + '" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".9"/>'
        + '<path d="M' + r1(x - 20) + ' ' + r1(yy + amp * 0.9) + ' q14 -4 28 0" stroke="' + foam + '" stroke-width="1.2" fill="none" opacity=".35"/>';
      if (i % 4 === 1) art += '<circle cx="' + r1(x + 8) + '" cy="' + r1(yy - 6) + '" r="1.6" fill="' + foam + '"/><circle cx="' + r1(x + 14) + '" cy="' + r1(yy - 10) + '" r="1.1" fill="' + foam + '"/>'; }
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Primordial: a volcano island, 300 by 200 units: a craggy cone in layered rock with a notched
   * crater glowing from inside, broad lava flows (orange with a yellow core and dark crust) down
   * its flanks, boulders at its foot, and a smoke plume (class "vsmoke") that rolls upward.
   */
  storyVolcano() {
    const cone = polyPts([[0, 200], [40, 150], [70, 112], [96, 70], [116, 44], [132, 50], [142, 40], [158, 48], [170, 38], [186, 46], [206, 76], [232, 118], [262, 156], [300, 200]], 10);
    let art = '<g class="vsmoke">';
    for (const [x, y, r, o] of [[150, 20, 22, .55], [138, -6, 28, .45], [162, -30, 34, .38], [146, -62, 40, .3], [170, -96, 44, .22]])
      art += wash(blob(x, y, r, 10, 0.8, 0.2), '#5a5260', 2, 1, 0.4).replace('<path', '<path opacity="' + o + '"') + ink(brush(blob(x, y, r, 10, 0.8, 0.2).slice(0, 6), 0.4, false), 1, o * 0.8);
    art += '</g>';
    art += wash(cone, '#3e2e2c', 2, 1, 0.4) + wash(polyPts([[170, 40], [206, 76], [262, 156], [300, 200], [170, 200], [168, 120]], 12), '#1e1414', 2, 0).replace('<path', '<path opacity=".55"')
         + wash(polyPts([[40, 150], [96, 70], [116, 44], [110, 90], [70, 150]], 10), '#5a4440', 1, 0).replace('<path', '<path opacity=".6"');   // the lit flank
    for (const y of [90, 120, 150, 176]) art += '<path d="' + brush([[150 - (y - 40) * 0.8, y], [150, y + between(-4, 4)], [150 + (y - 40) * 0.8, y]], 3, false) + '" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".35"/>';   // rock strata
    art += hatch(220, 130, 6, 22, INK, 0.45) + hatch(80, 150, 4, 16, INK, 0.3);
    // Lava: broad tapered flows that spread as they go down, a yellow core and dark crust lumps.
    for (const flow of [[[140, 48], [128, 80], [118, 112], [100, 150], [88, 186]], [[166, 46], [178, 82], [190, 120], [210, 160]]]) {
      const wide = flow.map(([x, y], k) => [x, y, 3 + k * 3.2]);
      const outline = wide.map(([x, y, t]) => [x - t, y]).concat(wide.slice().reverse().map(([x, y, t]) => [x + t, y]));
      art += wash(outline, '#e8501a', 1, 0) + '<path d="' + brush(flow, 1, false) + '" stroke="#ffd27a" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      for (let k = 1; k < flow.length; k++) art += wash(blob(flow[k][0] + between(-4, 4), flow[k][1] + 4, 3 + k, 6, 0.6, 0.2), '#3a1a10', 0.3, 0);
      art += ink(brush(outline, 0.6), 1.2, 0.7);
    }
    // The crater: a dark notch with lava glowing up out of it.
    art += '<ellipse cx="152" cy="44" rx="30" ry="14" fill="#ff7a1a" opacity=".35"/>' + wash([[124, 46], [134, 40], [152, 46], [170, 40], [182, 46], [160, 52], [144, 52]], '#ffb03b', 0.3, 0)
         + '<path d="M130 46 q22 -8 48 0" stroke="#fff0a8" stroke-width="2" fill="none"/>';
    for (const [x, r] of [[40, 14], [70, 10], [236, 16], [268, 12], [120, 8]]) art += wash(blob(x, 196, r, 8, 0.7, 0.2), '#2a1e1e', 0.4, 0) + ink(brush(blob(x, 196, r, 8, 0.7, 0.2), 0.3), 1.2, 0.8);
    art += ink(brush(cone, 1), 2.4, 0.9);
    return '<svg viewBox="0 0 300 200" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Primordial: sea creatures for the ancient sea, each about 60 units: 'ammonite' (a ribbed,
   * shaded spiral shell, an eye and waving tentacles), 'trilobite' (a segmented shell with a
   * head shield, eyes, spines and rows of legs) or 'jelly' (a see-through spotted bell with a
   * frilled rim, frilly arms and long tentacles, class "tent").
   */
  storyCreature(kind) {
    let art = '';
    if (kind === 'ammonite') {
      const shell = blob(32, 30, 27, 16, 1, 0.03);
      art += '<g class="tent">';
      for (let k = 0; k < 7; k++) art += '<path d="M8 ' + (34 + k * 2) + ' q' + (-8 - k) + ' ' + (4 + k) + ' ' + (-14 - k * 0.6) + ' ' + (10 + k * 2.4) + '" stroke="#d86a5a" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M8 ' + (34 + k * 2) + ' q' + (-8 - k) + ' ' + (4 + k) + ' ' + (-14 - k * 0.6) + ' ' + (10 + k * 2.4) + '" stroke="' + INK + '" stroke-width=".6" fill="none" opacity=".6"/>';
      art += '</g>' + wash(shell, '#e8b878', 0.6, 1, 0.4) + wash(blob(38, 36, 18, 10, 0.9, 0.1), '#c8905a', 0.5, 0).replace('<path', '<path opacity=".6"');
      for (let t = 0.6; t < 4.4 * Math.PI; t += 0.42) { const r = 3 + t * 1.95, r2 = 3 + (t + 2 * Math.PI) * 1.95; if (r2 > 27) continue;
        art += '<path d="M' + r1(32 + Math.cos(t) * r) + ' ' + r1(30 + Math.sin(t) * r) + ' L' + r1(32 + Math.cos(t) * r2) + ' ' + r1(30 + Math.sin(t) * r2) + '" stroke="#8a5a2a" stroke-width="1.2" opacity=".8"/>'; }
      const sp = []; for (let t = 0; t < 4.3 * Math.PI; t += 0.25) { const r = 3 + t * 1.95; sp.push([32 + Math.cos(t) * r, 30 + Math.sin(t) * r]); }
      art += '<path d="' + brush(sp, 0.3, false) + '" stroke="' + INK + '" stroke-width="1.6" fill="none"/>' + '<path d="M16 16 q8 -8 18 -8" stroke="#fff4d8" stroke-width="2.4" fill="none" opacity=".7" stroke-linecap="round"/>'
        + ink(brush(shell, 0.3), 2) + '<circle cx="10" cy="30" r="3.4" fill="#fff8e8" stroke="' + INK + '" stroke-width="1"/><circle cx="9.4" cy="30" r="1.6" fill="' + INK + '"/>';
    } else if (kind === 'trilobite') {
      const body = pathPoints('M6 22 C6 8 18 2 30 3 C46 4 58 12 60 22 C58 32 46 40 30 41 C18 42 6 36 6 22 Z', 3);
      for (let k = 0; k < 9; k++) { const x = 16 + k * 4.6; art += '<path d="M' + x + ' 8 l-3 -7 M' + x + ' 36 l-3 7" stroke="#5a4a6a" stroke-width="1.4" stroke-linecap="round" class="tent"/>'; }   // legs
      art += wash(body, '#8a7a9a', 0.5, 1, 0.4) + wash(pathPoints('M30 6 C44 6 56 14 58 22 C56 30 44 38 30 38 Z', 3), '#6a5a7a', 0.4, 0).replace('<path', '<path opacity=".5"');
      for (let k = 0; k < 8; k++) { const x = 22 + k * 4.6; art += '<path d="M' + x + ' 6 q3 16 0 32" stroke="' + INK + '" stroke-width="1.1" fill="none" opacity=".6"/>'; }
      art += '<path d="M22 22 L60 22" stroke="' + INK + '" stroke-width="1" opacity=".45"/><path d="M24 14 q20 -2 34 6 M24 30 q20 2 34 -6" stroke="#b8a8c8" stroke-width="1.4" fill="none" opacity=".7"/>'
        + wash(pathPoints('M6 22 C6 10 14 6 22 6 L22 38 C14 38 6 34 6 22 Z', 3), '#9a8aaa', 0.3, 0) + ink(brush(body, 0.3), 1.8)
        + '<path d="M8 10 l-8 -6 M8 34 l-8 6 M58 20 l8 -2 M58 24 l8 2" stroke="' + INK + '" stroke-width="1.6" stroke-linecap="round"/>'
        + '<path d="M11 15 q4 -3 6 1 q-3 3 -6 -1 z M11 29 q4 3 6 -1 q-3 -3 -6 1 z" fill="#2a2240" stroke="' + INK + '" stroke-width=".6"/>';
    } else {
      const bell = pathPoints('M4 30 C4 4 56 4 56 30 C50 27 46 33 40 30 C34 33 26 33 20 30 C14 33 10 27 4 30 Z', 3);
      art = '<circle cx="30" cy="22" r="32" fill="#ff9ad8" opacity=".16"/>';
      for (let k = 0; k < 7; k++) art += '<path class="tent" d="M' + (7 + k * 7.6) + ' 31 q' + (k % 2 ? 6 : -6) + ' 16 0 30 q' + (k % 2 ? -6 : 6) + ' 14 0 26 q' + (k % 2 ? 4 : -4) + ' 8 0 14" stroke="#ffc8ec" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".75"/>';
      for (const x of [22, 30, 38]) art += '<path class="tent" d="M' + x + ' 30 q-6 8 0 14 q6 6 -1 12 q-5 5 1 10" stroke="#ff8ac8" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>';   // the frilly arms
      art += wash(bell, '#ffb8e8', 0.6, 1, 0.4).replace('<path', '<path opacity=".8"') + wash(blob(30, 17, 11, 8, 0.7, 0.2), '#fff0fa', 0.4, 0)
        + wash(pathPoints('M14 24 C20 14 40 14 46 24 C40 20 20 20 14 24 Z', 3), '#e870b8', 0.3, 0).replace('<path', '<path opacity=".55"');
      for (const [x, y] of [[16, 18], [24, 12], [38, 12], [44, 20], [30, 22]]) art += '<circle cx="' + x + '" cy="' + y + '" r="1.6" fill="#fff8fc" opacity=".9"/>';
      art += ink(brush(bell, 0.3), 1.6, 0.85);
    }
    return '<svg viewBox="0 0 60 60" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Primordial: the floor of the ancient sea, w by h units: a dark sandy bed with rocks, sea
   * lilies (crinoids, class "lily" so they can sway) on long stalks, and branching corals.
   */
  storySeaFloor(w, h) {
    const bed = [[-10, h + 10], [-10, h * 0.72]]; for (let x = 0; x <= w + 10; x += 40) bed.push([x, h * 0.72 - Math.sin(x / 140) * h * 0.08 - Math.sin(x / 47) * h * 0.03]); bed.push([w + 10, h + 10]);
    let art = wash(bed, '#1a3a3e', 3, 1, 0.4) + ink(brush(bed.slice(1, -1), 1, false), 1.6, 0.6);
    for (let x = 30; x < w; x += between(90, 170)) {
      const base = h * 0.74 - Math.sin(x / 140) * h * 0.08, ht = between(h * 0.35, h * 0.62), lean = between(-20, 20);
      let lily = '<path d="' + brush([[x, base], [x + lean * 0.4, base - ht * 0.5], [x + lean, base - ht]], 0.6, false) + '" stroke="#8a6a7a" stroke-width="3" fill="none"/><path d="' + brush([[x, base], [x + lean * 0.4, base - ht * 0.5], [x + lean, base - ht]], 0.6, false) + '" stroke="' + INK + '" stroke-width=".8" fill="none" opacity=".6"/>';
      for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + (k - 3.5) * 0.32, len = between(16, 26); lily += '<path d="M' + r1(x + lean) + ' ' + r1(base - ht) + ' q' + r1(Math.cos(a) * len * 0.5 - 4) + ' ' + r1(Math.sin(a) * len * 0.6) + ' ' + r1(Math.cos(a) * len) + ' ' + r1(Math.sin(a) * len) + '" stroke="#e890b8" stroke-width="2" fill="none" stroke-linecap="round"/>'; }
      lily += wash(blob(x + lean, base - ht + 2, 5, 8, 1, 0.1), '#c86a98', 0.2, 0);
      art += '<g class="lily" style="transform-origin:' + r1(x) + 'px ' + r1(base) + 'px">' + lily + '</g>';
      const cx2 = x + between(30, 60);   // a branching coral beside it
      art += '<path d="' + brush([[cx2, base], [cx2 - 6, base - 20], [cx2 - 14, base - 34]], 0.4, false) + ' M' + cx2 + ' ' + r1(base - 10) + ' q8 -10 6 -24 M' + (cx2 - 6) + ' ' + r1(base - 20) + ' q-8 -4 -10 -14" stroke="#e8784a" stroke-width="3" fill="none" stroke-linecap="round"/>';
    }
    for (let x = 10; x < w; x += between(60, 140)) { const b = blob(x, h * 0.76 - Math.sin(x / 140) * h * 0.08, between(8, 18), 8, 0.6, 0.2); art += wash(b, '#2a4a4e', 0.4, 0) + ink(brush(b, 0.3), 1.2, 0.7); }
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Immortal: an hourglass, 160 by 260 units: turned wooden posts with beads and rings, carved
   * caps with brass bands and scrolls, two glass bulbs with highlights and a rim of reflected
   * light, and sand (class "sandtop" draining, "sandbot" a heap filling, "sandfall" the stream).
   */
  storyTimeGlass() {
    const wood = '#7a4a2a', woodHi = '#a8703e', brass = '#e0a92e';
    let art = '';
    for (const x of [20, 140]) {   // the turned posts
      art += wash(boxPts(x - 5, 22, x + 5, 238, 20), wood, 0.5, 0) + wash(boxPts(x - 2, 24, x, 236, 30), woodHi, 0.3, 0).replace('<path', '<path opacity=".7"');
      for (const y of [48, 90, 130, 170, 212]) art += wash(blob(x, y, 9, 10, 0.55, 0.05), wood, 0.3, 0) + '<ellipse cx="' + (x - 2) + '" cy="' + (y - 1) + '" rx="3" ry="2" fill="' + woodHi + '" opacity=".8"/>' + ink(brush(blob(x, y, 9, 10, 0.55, 0.05), 0.2), 1.2, 0.9);
      for (const y of [30, 70, 110, 150, 190, 230]) art += '<path d="M' + (x - 6) + ' ' + y + ' L' + (x + 6) + ' ' + y + '" stroke="' + INK + '" stroke-width="1.2" opacity=".7"/>';
      art += ink(brush(boxPts(x - 5, 22, x + 5, 238, 20), 0.3), 1.4, 0.85);
    }
    const top = pathPoints('M34 26 C34 90 78 112 80 130 C82 112 126 90 126 26 Z', 5), bot = pathPoints('M34 234 C34 170 78 148 80 130 C82 148 126 170 126 234 Z', 5);
    art += wash(top, '#dfe8f0', 0.6, 0).replace('<path', '<path opacity=".3"') + wash(bot, '#dfe8f0', 0.6, 0).replace('<path', '<path opacity=".3"');
    art += '<g class="sandtop"><path d="M42 52 C46 92 78 112 80 128 C82 112 114 92 118 52 Z" fill="#e8b860"/><path d="M42 52 C60 46 100 46 118 52 C100 56 60 56 42 52 Z" fill="#f4d08a"/>'
      + '<path d="M50 70 q30 10 60 0" stroke="#c8903a" stroke-width="1" fill="none" opacity=".6"/></g>'
      + '<g class="sandbot"><path d="M38 234 C44 214 66 196 80 186 C94 196 116 214 122 234 Z" fill="#e8b860"/><path d="M60 224 C68 210 76 200 80 194 C84 204 90 214 96 224 Z" fill="#f4d08a" opacity=".8"/>'
      + '<path d="M50 228 q15 -6 30 -4 q15 2 30 4" stroke="#c8903a" stroke-width="1" fill="none" opacity=".6"/></g>'
      + '<path class="sandfall" d="M80 128 L80 230" stroke="#e8b860" stroke-width="2.4"/>';
    art += ink(brush(top, 0.4), 1.8, 0.85) + ink(brush(bot, 0.4), 1.8, 0.85)
      + '<path d="M44 34 q4 40 22 60" stroke="#fff" stroke-width="3.4" fill="none" opacity=".6" stroke-linecap="round"/><path d="M52 34 q2 14 6 22" stroke="#fff" stroke-width="1.6" fill="none" opacity=".6" stroke-linecap="round"/>'
      + '<path d="M44 226 q4 -36 22 -60" stroke="#fff" stroke-width="3" fill="none" opacity=".45" stroke-linecap="round"/><path d="M118 40 q-2 30 -14 50" stroke="#fff" stroke-width="1.4" fill="none" opacity=".35"/>';
    for (const y of [6, 236]) {   // the carved caps
      const cap = boxPts(4, y, 156, y + 20, 12);
      art += wash(cap, wood, 0.6, 1, 0.4) + wash(boxPts(6, y + 2, 154, y + 6, 20), woodHi, 0.3, 0).replace('<path', '<path opacity=".6"') + '<path d="M10 ' + (y + 10) + ' L150 ' + (y + 10) + '" stroke="' + brass + '" stroke-width="2.4"/>';
      for (const x of [40, 80, 120]) art += '<path d="M' + (x - 10) + ' ' + (y + 15) + ' q5 -6 10 0 q5 6 10 0" stroke="' + brass + '" stroke-width="1.3" fill="none"/>';
      art += ink(brush(cap, 0.4), 2) + '<circle cx="12" cy="' + (y + 10) + '" r="2.6" fill="' + brass + '" stroke="' + INK + '" stroke-width=".8"/><circle cx="148" cy="' + (y + 10) + '" r="2.6" fill="' + brass + '" stroke="' + INK + '" stroke-width=".8"/>';
    }
    return '<svg viewBox="0 0 160 260" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Immortal: a tree in one season, 200 by 240 units: the same branches every season (they are
   * grown from a fixed seed), with 'spring' (pink blossom, white five-petal flowers, a bluebird),
   * 'summer' (deep green leaf clusters and red fruit), 'autumn' (thinning orange and gold leaves)
   * or 'winter' (bare branches with snow along their tops, a snowdrift and a robin).
   */
  storySeasonTree(season) {
    let seed = 7; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
    const bark = '#5a3a24', barkHi = '#7a5234';
    const branches = [], tips = [];
    const grow = (x, y, ang, len, w, depth) => {
      const a = ang * Math.PI / 180, ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len, mx = x + Math.cos(a + rnd(-0.3, 0.3)) * len * 0.5, my = y + Math.sin(a + rnd(-0.3, 0.3)) * len * 0.5;
      branches.push({ d: 'M' + r1(x) + ' ' + r1(y) + ' Q' + r1(mx) + ' ' + r1(my) + ' ' + r1(ex) + ' ' + r1(ey), w, pts: [[x, y], [mx, my], [ex, ey]] });
      if (depth === 0) { tips.push([ex, ey]); return; }
      grow(ex, ey, ang - rnd(18, 34), len * rnd(0.66, 0.8), w * 0.68, depth - 1);
      grow(ex, ey, ang + rnd(18, 34), len * rnd(0.66, 0.8), w * 0.68, depth - 1);
      if (depth > 2) tips.push([ex, ey]);
    };
    grow(100, 170, -92, 48, 13, 4);
    const trunk = pathPoints('M84 240 C90 226 92 200 92 170 L108 170 C108 200 110 226 118 240 Z', 4);
    let art = '<ellipse cx="100" cy="238" rx="56" ry="6" fill="' + INK + '" opacity=".25"/>' + wash(trunk, bark, 0.6, 1, 0.4) + '<path d="M96 236 C98 210 98 190 98 172" stroke="' + barkHi + '" stroke-width="2.4" fill="none" opacity=".8"/>' + ink(brush(trunk, 0.4), 2);
    for (const b of branches) art += '<path d="' + b.d + '" stroke="' + INK + '" stroke-width="' + r1(b.w + 2) + '" fill="none" stroke-linecap="round" opacity=".85"/><path d="' + b.d + '" stroke="' + bark + '" stroke-width="' + r1(b.w) + '" fill="none" stroke-linecap="round"/>';
    for (const b of branches.slice(0, 7)) art += '<path d="' + b.d + '" stroke="' + barkHi + '" stroke-width="' + r1(b.w * 0.25) + '" fill="none" stroke-linecap="round" opacity=".8" transform="translate(-' + r1(b.w * 0.2) + ' 0)"/>';
    art += hatch(104, 210, 4, 14, INK, 0.4);
    const bird = (x, y, body, breast, flip) => { const f = flip ? -1 : 1, b = blob(x, y, 7, 10, 0.75, 0.05);
      return wash(b, body, 0.3, 0) + wash(blob(x + 2 * f, y + 2, 4, 8, 0.8, 0.05), breast, 0.2, 0) + wash([[x - 6 * f, y - 1], [x - 14 * f, y - 4], [x - 12 * f, y + 2]], body, 0.2, 0) + ink(brush(b, 0.2), 1.1)
        + '<circle cx="' + (x + 4 * f) + '" cy="' + (y - 2) + '" r="1.1" fill="' + INK + '"/><path d="M' + (x + 7 * f) + ' ' + (y - 1) + ' l' + (4 * f) + ' 1 l' + (-4 * f) + ' 1 z" fill="#e8a020"/><path d="M' + x + ' ' + (y + 5) + ' l0 4 M' + (x + 3 * f) + ' ' + (y + 5) + ' l0 4" stroke="' + INK + '" stroke-width=".8"/>'; };
    const clusters = (cols, n, rmin, rmax, op) => { let o = ''; tips.forEach(([x, y], i) => { for (let k = 0; k < n; k++) { const b = blob(x + rnd(-12, 12), y + rnd(-10, 8), rnd(rmin, rmax), 10, 0.8, 0.22);
      o += wash(b, cols[(i + k) % cols.length], 2, 1, 0.4).replace('<path', '<path opacity="' + op + '"'); } }); return o; };
    if (season === 'spring') {
      art += clusters(['#f4b8d0', '#fbe0ea', '#e890b0'], 2, 12, 20, 0.92);
      tips.forEach(([x, y]) => { for (let k = 0; k < 3; k++) { const fx2 = x + rnd(-16, 16), fy = y + rnd(-14, 10); let fl = ''; for (let p2 = 0; p2 < 5; p2++) { const a = p2 / 5 * 2 * Math.PI; fl += '<circle cx="' + r1(fx2 + Math.cos(a) * 2.6) + '" cy="' + r1(fy + Math.sin(a) * 2.6) + '" r="2.2" fill="#fffafc" stroke="' + INK + '" stroke-width=".4"/>'; }
        art += fl + '<circle cx="' + r1(fx2) + '" cy="' + r1(fy) + '" r="1.2" fill="#f0c040"/>'; } });
      art += bird(tips[3][0], tips[3][1] + 8, '#5a8ad8', '#f0a070', false);
    } else if (season === 'summer') {
      art += clusters(['#5a9a3a', '#7ab84a', '#3a7a2a', '#8ac85a'], 3, 13, 22, 0.95);
      for (let k = 0; k < 22; k++) art += '<path d="M' + r1(rnd(40, 160)) + ' ' + r1(rnd(30, 130)) + ' q3 -4 6 0" stroke="#2a5a1a" stroke-width="1" fill="none" opacity=".6"/>';
      tips.forEach(([x, y], i) => { if (i % 2) return; const ax = x + rnd(-10, 10), ay = y + rnd(0, 12); art += '<circle cx="' + r1(ax) + '" cy="' + r1(ay) + '" r="4.4" fill="#d8301e" stroke="' + INK + '" stroke-width="1"/><circle cx="' + r1(ax - 1.4) + '" cy="' + r1(ay - 1.4) + '" r="1.2" fill="#ffb0a0"/>'; });
    } else if (season === 'autumn') {
      art += clusters(['#e07a2a', '#f0b040', '#b84a1a', '#d8a030'], 1, 10, 18, 0.9);
      for (let k = 0; k < 18; k++) { const x = rnd(50, 170), y = rnd(200, 240); art += '<path d="M' + r1(x) + ' ' + r1(y) + ' q4 -4 8 0 q-4 4 -8 0" fill="' + ['#e07a2a', '#f0b040', '#b84a1a'][k % 3] + '" stroke="' + INK + '" stroke-width=".5"/>'; }   // fallen leaves
    } else {
      for (const b of branches) if (b.pts[2][1] < b.pts[0][1] + 10) art += '<path d="' + brush(b.pts.map(([x, y]) => [x, y - b.w * 0.45]), 0.3, false) + '" stroke="#fbfbff" stroke-width="' + r1(Math.max(1.6, b.w * 0.5)) + '" fill="none" stroke-linecap="round" opacity=".95"/>';
      for (const [x, y] of tips.slice(0, 8)) art += '<path d="M' + r1(x) + ' ' + r1(y) + ' l-1 6 l2 0 z" fill="#e8f4ff" stroke="' + INK + '" stroke-width=".4" opacity=".8"/>';   // icicles
      art += wash(blob(100, 236, 80, 10, 0.12, 0.2), '#f4f8ff', 1, 1, 0.3) + ink(brush(blob(100, 236, 80, 10, 0.12, 0.2).slice(0, 6), 0.3, false), 1, 0.4);
      art += bird(tips[5][0], tips[5][1] + 8, '#7a5a40', '#e05a2a', true);
    }
    return '<svg viewBox="0 0 200 240" style="overflow:visible">' + art + '</svg>';
  },

  /** Immortal: an old garden, w by h units: a broken stone arch and column stubs among long grass and wildflowers. */
  storyGardenRuin(w, h, arch = {}) {
    const stone = '#8a8278', stoneHi = '#aaa296';
    let art = '';
    const stub = (x, ht, wd) => { const b = polyPts([[x, h], [x, h - ht], [x + wd * 0.3, h - ht - 8], [x + wd * 0.6, h - ht + 4], [x + wd, h - ht - 4], [x + wd, h]], 8);
      return wash(b, stone, 0.6, 1, 0.4) + wash(boxPts(x + 3, h - ht + 6, x + wd * 0.3, h - 4, 10), stoneHi, 0.3, 0).replace('<path', '<path opacity=".6"') + hatch(x + wd * 0.7, h - ht * 0.5, 3, 10, INK, 0.35) + ink(brush(b, 0.4), 1.6, 0.85); };
    art += (arch.stub === false ? '' : stub(w * 0.18, h * 0.5, w * 0.05)) + stub(w * 0.74, h * 0.36, w * 0.045) + stub(w * 0.86, h * 0.62, w * 0.05);
    // A broken arch: two pillars, the left one still carrying half of the arch. arch.x, arch.w and
    // arch.top place it (top may be above the box: the drawing is allowed to overflow upwards).
    const ax = arch.x ?? w * 0.27, aw = arch.w ?? Math.min(w * 0.12, 170), pw2 = aw * 0.18, top = arch.top ?? h * 0.3;
    const pillar = (x, ht) => { const b = boxPts(x, h - ht, x + pw2, h, 10); return wash(b, stone, 0.5, 1, 0.4) + wash(boxPts(x + 2, h - ht + 4, x + pw2 * 0.35, h - 2, 10), stoneHi, 0.3, 0).replace('<path', '<path opacity=".6"') + ink(brush(b, 0.3), 1.6, 0.85)
      + Array.from({ length: Math.floor(ht / 18) }, (_, k) => '<path d="M' + r1(x) + ' ' + r1(h - 18 * (k + 1)) + ' l' + r1(pw2) + ' 0" stroke="' + INK + '" stroke-width=".9" opacity=".45"/>').join(''); };
    art += pillar(ax, h - top) + pillar(ax + aw - pw2, (h - top) * 0.62);
    const half = pathPoints('M' + r1(ax) + ' ' + r1(top) + ' C' + r1(ax) + ' ' + r1(top - aw * 0.5) + ' ' + r1(ax + aw * 0.3) + ' ' + r1(top - aw * 0.62) + ' ' + r1(ax + aw * 0.5) + ' ' + r1(top - aw * 0.6)
      + ' L' + r1(ax + aw * 0.46) + ' ' + r1(top - aw * 0.42) + ' L' + r1(ax + aw * 0.52) + ' ' + r1(top - aw * 0.38) + ' C' + r1(ax + aw * 0.3) + ' ' + r1(top - aw * 0.42) + ' ' + r1(ax + pw2) + ' ' + r1(top - aw * 0.26) + ' ' + r1(ax + pw2) + ' ' + r1(top + 6) + ' Z', 5);
    art += wash(half, stone, 0.5, 1, 0.4) + ink(brush(half, 0.3), 1.6, 0.85);
    art += '<path d="' + brush([[ax + 2, h * 0.7], [ax + 4, top + 10], [ax + aw * 0.2, top - aw * 0.4]], 0.5, false) + '" stroke="#4a7a3a" stroke-width="2.6" fill="none" stroke-linecap="round"/>';   // ivy
    for (let k = 0; k < 10; k++) { const t = k / 9; art += '<ellipse cx="' + r1(ax + 3 + t * aw * 0.18 + (k % 2) * 5) + '" cy="' + r1(h * 0.7 - t * (h * 0.7 - top + aw * 0.4)) + '" rx="3.4" ry="2.2" fill="#5a9a3a" stroke="' + INK + '" stroke-width=".5"/>'; }
    const ground = [[-10, h + 10], [-10, h * 0.86]]; for (let x = 0; x <= w + 10; x += 30) ground.push([x, h * 0.86 - Math.sin(x / 90) * h * 0.04]); ground.push([w + 10, h + 10]);
    art += wash(ground, '#3a4a2a', 3, 1, 0.4) + ink(brush(ground.slice(1, -1), 1, false), 1.8, 0.8);
    for (let x = 4; x < w; x += between(10, 22)) {
      const y = h * 0.86 - Math.sin(x / 90) * h * 0.04 + 2, t = between(10, 26);
      art += '<path d="M' + r1(x) + ' ' + r1(y) + ' q' + r1(between(-4, 4)) + ' ' + r1(-t * 0.6) + ' ' + r1(between(-6, 6)) + ' ' + r1(-t) + '" stroke="#5a7a3a" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
      if (Math.random() < 0.18) art += '<circle cx="' + r1(x) + '" cy="' + r1(y - t) + '" r="3" fill="' + pickA(['#f0d060', '#e8e8f8', '#d87aa8']) + '" stroke="' + INK + '" stroke-width=".6"/>';
    }
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" style="overflow:visible">' + art + '</svg>';
  },


  /**
   * Mythic: Pegasus, 300 by 200 units, flying left: a white horse painted in layers (a shaded
   * barrel, an arched neck, a fine head with a pink muzzle), a flowing golden mane and tail in
   * strands, gold hooves, and two great feathered wings (class "pwing", hinged at the shoulder)
   * made of rows of coverts, secondaries and long primaries. Its legs are groups (class "pleg
   * f"/"pleg h") hinged at the shoulder and hip, so the page can make them gallop.
   */
  storyPegasus() {
    const white = '#fbf6ec', shade = '#d9cdb6', deep = '#a8977a', gold = '#e8b84a', goldDeep = '#b8841e';
    const feather = (bx, by, ang, len, wid, fill, op = 1) => {
      const a = ang * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      const pts = [[bx + nx * wid * 0.4, by + ny * wid * 0.4], [bx + ux * len * 0.5 + nx * wid, by + uy * len * 0.5 + ny * wid], [bx + ux * len * 0.92 + nx * wid * 0.6, by + uy * len * 0.92 + ny * wid * 0.6],
        [bx + ux * len, by + uy * len], [bx + ux * len * 0.85 - nx * wid * 0.55, by + uy * len * 0.85 - ny * wid * 0.55], [bx + ux * len * 0.4 - nx * wid * 0.8, by + uy * len * 0.4 - ny * wid * 0.8], [bx - nx * wid * 0.4, by - ny * wid * 0.4]];
      return '<g opacity="' + op + '">' + wash(pts, fill, 0.4, 0) + ink(brush(pts, 0.3), 1.1, 0.8)
        + '<path d="M' + r1(bx) + ' ' + r1(by) + ' L' + r1(bx + ux * len * 0.88) + ' ' + r1(by + uy * len * 0.88) + '" stroke="' + deep + '" stroke-width=".8" opacity=".7"/></g>';
    };
    // A wing: primaries fanned from the wrist, secondaries along the forearm, then two rows of coverts.
    const wingArt = (fill, tip, op) => {
      let w = '';
      // Feathers trail back from the arm (towards the tail, on the right), longest at the wrist.
      for (let k = 0; k < 8; k++) w += feather(226 - k, 8 + k * 2, -58 + k * 11, 74 - k * 3, 10, k < 3 ? tip : fill, op);   // primaries, fanned from the wrist
      for (let k = 0; k < 7; k++) { const t = k / 6; w += feather(158 + t * 62, 76 - t * 62, 22 - t * 26, 46 + t * 14, 10, fill, op); }   // secondaries
      for (let k = 0; k < 8; k++) { const t = k / 7; w += feather(154 + t * 70, 78 - t * 70, 8 - t * 22, 30, 9, fill, op); }   // greater coverts
      for (let k = 0; k < 8; k++) { const t = k / 7; w += feather(151 + t * 72, 81 - t * 73, -6 - t * 18, 17, 7, '#fffdf6', op); }   // lesser coverts
      const arm = [[150, 84], [178, 52], [206, 24], [228, 6]];
      return w + '<path d="' + brush(arm, 0.4, false) + '" stroke="' + INK + '" stroke-width="2" fill="none" opacity=".6"/>';
    };
    let art = '<g class="pwing far" opacity=".8">' + wingArt(shade, '#c9b48a', 1) + '</g>';
    // Legs: the forelegs tucked under in flight, the hind legs stretched back.
    const leg = (cls, ox, oy, pts, hoof) => '<g class="pleg ' + cls + '" style="transform-origin:' + ox + 'px ' + oy + 'px">' + wash(pts, white, 0.4, 0)
      + wash(band(pts.slice(0, Math.ceil(pts.length / 2)), 0, 2), shade, 0.3, 0).replace('<path', '<path opacity=".6"') + ink(brush(pts, 0.3), 1.4, 0.9)
      + wash(hoof, gold, 0.2, 0) + ink(brush(hoof, 0.2), 1, 0.9) + '</g>';
    const fore = (x, y, far) => leg('f' + (far ? ' far' : ''), x, y, [[x - 8, y], [x + 8, y], [x + 2, y + 24], [x - 4, y + 30], [x + 10, y + 44], [x + 6, y + 48], [x - 10, y + 32], [x - 10, y + 22]],
      [[x + 4, y + 44], [x + 13, y + 42], [x + 14, y + 49], [x + 6, y + 51]]);
    const hind = (x, y, far) => leg('h' + (far ? ' far' : ''), x, y, [[x - 10, y], [x + 10, y - 2], [x + 22, y + 22], [x + 40, y + 36], [x + 38, y + 41], [x + 16, y + 30], [x - 2, y + 14]],
      [[x + 37, y + 34], [x + 46, y + 36], [x + 44, y + 44], [x + 36, y + 42]]);
    art += '<g opacity=".7">' + fore(128, 122, true) + hind(226, 120, true) + '</g>';
    // The tail: long golden strands streaming back.
    for (let k = 0; k < 9; k++) {
      const d = 'M244 ' + (100 + k * 2) + ' C262 ' + (96 + k * 4) + ' 278 ' + (108 + k * 6) + ' ' + (296 + k * 2) + ' ' + (124 + k * 7);
      art += '<path d="' + d + '" stroke="' + goldDeep + '" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="' + d + '" stroke="' + (k % 2 ? gold : '#ffd876') + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>';
    }
    // The body, neck and head.
    const body = pathPoints('M96 100 C100 80 130 72 170 74 C206 76 236 84 246 104 C252 120 240 136 216 138 C190 140 150 140 124 136 C104 132 92 118 96 100 Z', 5);
    const neck = pathPoints('M128 84 C114 64 98 46 78 32 C66 28 54 38 58 50 C68 66 78 88 86 114 C98 122 116 112 128 84 Z', 4);
    const head = pathPoints('M76 36 C68 24 54 22 42 28 C32 34 24 42 18 50 C15 56 20 62 30 60 C40 58 52 58 62 60 C70 58 78 50 76 36 Z', 3);
    art += wash(body, white, 1.2, 1, 0.35) + wash(pathPoints('M104 120 C130 136 190 140 238 126 C230 136 200 140 160 140 C130 140 110 134 104 120 Z', 5), shade, 1, 0).replace('<path', '<path opacity=".8"')
         + wash(pathPoints('M120 80 C150 74 200 76 236 90 C200 82 160 80 124 86 Z', 5), '#ffffff', 0.6, 0)
         + hatch(214, 118, 5, 12, deep, 0.45) + hatch(116, 118, 4, 10, deep, 0.4)
         + '<path d="M206 92 C214 104 216 118 210 130" stroke="' + deep + '" stroke-width="1" fill="none" opacity=".5"/><path d="M124 96 C118 106 118 118 124 128" stroke="' + deep + '" stroke-width="1" fill="none" opacity=".5"/>'
         + ink(brush(body, 0.6), 1.8, 0.95);
    art += fore(118, 122, false) + hind(216, 122, false);
    art += wash(neck, white, 0.8, 1, 0.35) + wash(pathPoints('M98 104 C92 88 84 72 72 56 L66 50 C76 66 84 86 90 110 Z', 3), shade, 0.5, 0).replace('<path', '<path opacity=".7"') + ink(brush(neck, 0.5), 1.7, 0.95);
    art += '<g transform="translate(66 44) scale(1.3) translate(-66 -44)">' + wash(head, white, 0.6, 1, 0.3) + wash(blob(24, 54, 8, 8, 0.8, 0.1), '#f2c8c0', 0.3, 0).replace('<path', '<path opacity=".8"') + ink(brush(head, 0.4), 1.6, 0.95)
         + '<ellipse cx="21" cy="52" rx="2" ry="1.4" fill="' + INK + '"/><path d="M20 58 q6 2 12 0" stroke="' + INK + '" stroke-width="1" fill="none"/>'
         + '<path d="M44 34 q5 -4 10 0 q-5 5 -10 0 z" fill="' + INK + '"/><circle cx="50" cy="33" r="1" fill="#fff"/><path d="M42 30 q6 -4 13 -1" stroke="' + INK + '" stroke-width="1" fill="none"/>'
         + '<path d="M36 44 C44 42 54 44 60 50" stroke="' + deep + '" stroke-width=".9" fill="none" opacity=".6"/>';
    for (const [x, o] of [[64, 0.7], [70, 1]]) art += '<g opacity="' + o + '">' + wash([[x - 4, 30], [x + 2, 12], [x + 6, 30]], white, 0.2, 0) + wash([[x - 1, 28], [x + 2, 18], [x + 4, 28]], '#f2c8c0', 0.1, 0) + ink(brush([[x - 4, 30], [x + 2, 12], [x + 6, 30]], 0.2), 1.2, 0.9) + '</g>';
    art += '</g>';
    // The mane: golden strands along the crest of the neck, and a forelock.
    for (let k = 0; k < 12; k++) {
      const t = k / 11, x = 66 + t * 54, y = 30 + t * 52, len = 18 + Math.sin(t * 3) * 8;
      const d = 'M' + r1(x) + ' ' + r1(y) + ' q' + r1(len * 0.6) + ' ' + r1(-len * 0.5) + ' ' + r1(len * 1.1) + ' ' + r1(-len * 0.1);
      art += '<path d="' + d + '" stroke="' + goldDeep + '" stroke-width="7" fill="none" stroke-linecap="round"/><path d="' + d + '" stroke="' + (k % 2 ? gold : '#ffd876') + '" stroke-width="4.5" fill="none" stroke-linecap="round"/>';
    }
    art += '<path d="M62 30 q-10 -2 -14 6" stroke="' + goldDeep + '" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M62 30 q-10 -2 -14 6" stroke="#ffd876" stroke-width="3.5" fill="none" stroke-linecap="round"/>';
    art += '<g class="pwing">' + wingArt(white, '#f6e2b0', 1) + '</g>';
    return '<svg viewBox="0 0 300 200" style="overflow:visible">' + art + '</svg>';
  },


  /** Mythic: a golden laurel wreath, 200 by 120 units: two curving branches of inked gold leaves and a ribbon. */
  storyLaurel() {
    let art = '';
    for (const s of [-1, 1]) {
      const stem = []; for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.55 + k * 0.042); stem.push([100 + s * Math.cos(a) * -90, 110 - Math.sin(a) * 90]); }
      art += '<path d="' + brush(stem, 0.5, false) + '" stroke="#a87a1a" stroke-width="3" fill="none"/>';
      stem.forEach(([x, y], k) => { if (k === 0) return; for (const side of [-1, 1]) {
        const a = Math.atan2(y - stem[k - 1][1], x - stem[k - 1][0]) + side * 0.9, lx = x + Math.cos(a) * 18, ly = y + Math.sin(a) * 18;
        const leaf = [[x, y], [(x + lx) / 2 + Math.cos(a + 1.57) * 5, (y + ly) / 2 + Math.sin(a + 1.57) * 5], [lx, ly], [(x + lx) / 2 - Math.cos(a + 1.57) * 5, (y + ly) / 2 - Math.sin(a + 1.57) * 5]];
        art += wash(leaf, k % 2 ? '#ffd24a' : '#e8b030', 0.3, 0) + ink(brush(leaf, 0.2), 1, 0.8); } });
    }
    art += wash(polyPts([[90, 104], [110, 104], [118, 124], [100, 114], [82, 124]], 4), '#c8301e', 0.3, 0) + ink(brush(polyPts([[90, 104], [110, 104], [118, 124], [100, 114], [82, 124]], 4), 0.2), 1.2);
    return '<svg viewBox="0 0 200 130" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Transcendent: the world tree, 600 by 700 units, its foot at (300, 700): a trunk and boughs
   * that draw themselves in (paths with pathLength 1 and a --d delay), with roots of light.
   * Returns { svg, tips }: the bough tips [x, y, delay] where lights can hang.
   */
  storyWorldTree() {
    const parts = [], tips = [];
    const grow = (x, y, a, len, w, depth, delay) => {
      const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len, bend = between(-0.25, 0.25);
      const mx = x + Math.cos(a + bend) * len * 0.5, my = y + Math.sin(a + bend) * len * 0.5;
      parts.push([x, y, mx, my, ex, ey, w, delay, depth]);
      if (depth === 0) { tips.push([ex, ey, delay + 400]); return; }
      const n = depth > 2 ? 2 : 3;
      for (let k = 0; k < n; k++) grow(ex, ey, a + (k - (n - 1) / 2) * between(0.45, 0.65), len * between(0.62, 0.74), w * 0.62, depth - 1, delay + 420);
    };
    grow(300, 700, -Math.PI / 2, 230, 34, 4, 0);
    let art = '';
    for (const [ang, len] of [[0.25, 260], [0.6, 200], [2.55, 200], [2.9, 260], [1.4, 120], [1.75, 120]]) {   // roots of light
      const pts = [[300, 690]]; for (let k = 1; k <= 6; k++) pts.push([300 + Math.cos(ang) * len * k / 6 + between(-10, 10), 690 + Math.sin(ang) * len * k / 6 * 0.25 + between(-6, 6)]);
      art += '<path class="grow" pathLength="1" style="--d:0ms" d="' + brush(pts, 1, false) + '" stroke="#bfe8ff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>';
    }
    // Great roots gripping the ground at its foot, in ink and bark.
    for (const [ex2, ey2, w2] of [[160, 712], [220, 716], [380, 716], [450, 712], [300, 718]].map(([x, y]) => [x, y, 16])) {
      const dd = 'M300 676 Q' + r1((300 + ex2) / 2) + ' ' + r1(Math.min(ey2, 690)) + ' ' + ex2 + ' ' + ey2;
      art += '<path class="grow" pathLength="1" style="--d:0ms" d="' + dd + '" stroke="' + INK + '" stroke-width="' + (w2 + 4) + '" fill="none" stroke-linecap="round"/>'
        + '<path class="grow" pathLength="1" style="--d:0ms" d="' + dd + '" stroke="#8a7aa8" stroke-width="' + w2 + '" fill="none" stroke-linecap="round"/>';
    }
    // Each bough is drawn twice: an ink line under, and the bark over it.
    for (const pass of [0, 1]) for (const [x, y, mx, my, ex, ey, w, d] of parts) {
      const dd = 'M' + r1(x) + ' ' + r1(y) + ' Q' + r1(mx) + ' ' + r1(my) + ' ' + r1(ex) + ' ' + r1(ey);
      art += '<path class="grow" pathLength="1" style="--d:' + d + 'ms" d="' + dd + '" stroke="' + (pass ? '#8a7aa8' : INK) + '" stroke-width="' + r1(pass ? w : w + 4) + '" fill="none" stroke-linecap="round"/>';
      if (pass && w > 8) art += '<path class="grow" pathLength="1" style="--d:' + d + 'ms" d="' + dd + '" stroke="#c8bce0" stroke-width="' + r1(w * 0.25) + '" fill="none" stroke-linecap="round" opacity=".6" transform="translate(' + r1(-w * 0.2) + ' 0)"/>';
    }
    // Bark: furrows and knots along the thick boughs, drawn in as they grow.
    for (const [x, y, mx, my, ex, ey, w, d] of parts) {
      if (w < 12) continue;
      const len = Math.hypot(ex - x, ey - y), nx = -(ey - y) / len, ny = (ex - x) / len;
      for (const off of [-0.3, 0.05, 0.32]) {
        const o = off * w, a0 = between(0.05, 0.3), a1 = between(0.55, 0.95);
        const P = t => [(1 - t) * (1 - t) * x + 2 * (1 - t) * t * mx + t * t * ex + nx * o, (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my + t * t * ey + ny * o];
        art += '<path class="grow" pathLength="1" style="--d:' + (d + 200) + 'ms" d="' + brush([P(a0), P((a0 + a1) / 2), P(a1)], 1.2, false) + '" stroke="#4a3e66" stroke-width="' + r1(Math.max(1, w * 0.06)) + '" fill="none" stroke-linecap="round" opacity=".7"/>';
      }
      if (w > 18) { const [kx, ky] = [mx + nx * w * 0.15, my + ny * w * 0.15]; art += '<ellipse class="wleaf" style="--d:' + (d + 400) + 'ms" cx="' + r1(kx) + '" cy="' + r1(ky) + '" rx="' + r1(w * 0.14) + '" ry="' + r1(w * 0.22) + '" fill="#5a4e78" stroke="' + INK + '" stroke-width="1.2"/>'; }
    }
    // Foliage: soft clusters of leaves along the outer boughs and round every tip, in sea-glass
    // greens, blues and lilacs, each fading in once its bough has grown.
    const leafCols = ['#8fd4c4', '#a8c4f0', '#c8b4ec', '#b4e4d4'];
    for (const [x, y, mx, my, ex, ey, w, d, depth] of parts) {
      if (depth > 1) continue;
      for (const t of depth === 0 ? [0.5, 1] : [0.75]) {
        const cx = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * mx + t * t * ex, cy = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my + t * t * ey;
        for (let k = 0; k < 3; k++) {
          const b = blob(cx + between(-18, 18), cy + between(-14, 10), between(8, 14), 9, 0.85, 0.25);
          art += '<g class="wleaf" style="--d:' + (d + 500 + k * 120) + 'ms">' + wash(b, pickA(leafCols), 0.6, 0).replace('<path', '<path opacity=".85"') + ink(brush(b, 0.4), 1.2, 0.6)
            + '<path d="M' + r1(cx - 4) + ' ' + r1(cy - 2) + ' q4 -5 8 0" stroke="#fff" stroke-width="1.4" fill="none" opacity=".55"/></g>';
        }
      }
    }
    return { svg: '<svg viewBox="0 0 600 700" style="overflow:visible">' + art + '</svg>', tips };
  },

  /**
   * Infinite: the book of everything, open, 640 by 400 units: a tooled leather cover (gold
   * double border, filigree corner pieces, a clasp, stars stamped in gold), stacked page edges,
   * two aged cream pages with a gold frame, corner flourishes and foxing, a shadowed gutter, and
   * a long silk ribbon bookmark. The turning pages and the words are separate (see effects.js).
   */
  storyCosmicBook() {
    const leather = '#2a2050', gold = '#d8a83a', goldHi = '#ffe6a0';
    const cover = boxPts(0, 0, 640, 400, 30);
    let art = wash(cover, leather, 1.5, 1, 0.4) + wash(boxPts(0, 0, 640, 20, 30), '#3c2e6a', 1, 0).replace('<path', '<path opacity=".6"') + ink(brush(cover, 0.8), 2.6);
    art += '<rect x="7" y="5" width="626" height="390" rx="8" fill="none" stroke="' + gold + '" stroke-width="2"/><rect x="11" y="9" width="618" height="382" rx="6" fill="none" stroke="' + gold + '" stroke-width=".8" opacity=".8"/>';
    for (let k = 0; k < 26; k++) { const x = between(20, 620), y = k % 2 ? between(2, 10) : between(390, 398); art += '<path d="M' + r1(x) + ' ' + r1(y - 2.6) + ' l.8 1.8 1.8 .8 -1.8 .8 -.8 1.8 -.8 -1.8 -1.8 -.8 1.8 -.8 z" fill="' + goldHi + '"/>'; }
    // Filigree corner pieces.
    const corner = (x, y, sx, sy) => { const g = (px2, py2) => [x + px2 * sx, y + py2 * sy];
      const tri = [g(0, 0), g(40, 0), g(30, 6), g(6, 30), g(0, 40)];
      return wash(tri, gold, 0.4, 0) + ink(brush(tri, 0.3), 1.2, 0.9) + '<path d="M' + g(8, 8).join(' ') + ' Q' + g(24, 4).join(' ') + ' ' + g(22, 14).join(' ') + ' Q' + g(14, 16).join(' ') + ' ' + g(16, 24).join(' ') + ' Q' + g(4, 24).join(' ') + ' ' + g(8, 8).join(' ') + '" fill="none" stroke="#7a5212" stroke-width="1.2"/>'
        + '<circle cx="' + g(12, 12)[0] + '" cy="' + g(12, 12)[1] + '" r="2.4" fill="#c8301e" stroke="' + INK + '" stroke-width=".8"/>'; };
    art += corner(2, 2, 1, 1) + corner(638, 2, -1, 1) + corner(2, 398, 1, -1) + corner(638, 398, -1, -1);
    // The clasp on the right edge.
    const clasp = boxPts(626, 176, 648, 224, 8);
    art += wash(clasp, gold, 0.4, 0) + ink(brush(clasp, 0.3), 1.4) + '<circle cx="640" cy="200" r="5" fill="' + goldHi + '" stroke="' + INK + '" stroke-width="1.2"/>';
    // Stacked page edges under each page, then the pages.
    for (const [x0, x1, side] of [[20, 318, -1], [322, 620, 1]]) {
      for (let k = 4; k >= 1; k--) { const e = boxPts(x0 + (side < 0 ? -k * 1.5 : 0), 18 + k * 1.6, x1 + (side > 0 ? k * 1.5 : 0), 382 + k * 1.6, 24);
        art += wash(e, k % 2 ? '#e8dcbc' : '#f2e8cc', 0.4, 0) + ink(brush(e, 0.3), 0.8, 0.5); }
      const page = boxPts(x0, 18, x1, 382, 24);
      art += wash(page, '#fbf3dc', 1, 1, 0.35);
      for (let k = 0; k < 7; k++) art += '<circle cx="' + r1(between(x0 + 20, x1 - 20)) + '" cy="' + r1(between(30, 370)) + '" r="' + r1(between(2, 6)) + '" fill="#d8b878" opacity=".22"/>';   // foxing
      art += '<rect x="' + (x0 + 14) + '" y="32" width="' + (x1 - x0 - 28) + '" height="336" fill="none" stroke="' + gold + '" stroke-width="2"/><rect x="' + (x0 + 18) + '" y="36" width="' + (x1 - x0 - 36) + '" height="328" fill="none" stroke="#a8842a" stroke-width=".7" opacity=".7"/>';
      for (const [cx, cy, fx2, fy] of [[x0 + 14, 32, 1, 1], [x1 - 14, 32, -1, 1], [x0 + 14, 368, 1, -1], [x1 - 14, 368, -1, -1]])   // corner flourishes
        art += '<path d="M' + (cx + 4 * fx2) + ' ' + (cy + 18 * fy) + ' q0 ' + (-14 * fy) + ' ' + (14 * fx2) + ' ' + (-14 * fy) + ' q-6 ' + (8 * fy) + ' ' + (2 * fx2) + ' ' + (12 * fy) + ' q-8 ' + (2 * fy) + ' ' + (-16 * fx2) + ' ' + (2 * fy) + '" fill="none" stroke="#a8742a" stroke-width="1.3"/><circle cx="' + (cx + 10 * fx2) + '" cy="' + (cy + 10 * fy) + '" r="1.6" fill="#c8301e"/>';
      art += ink(brush(page, 0.5), 1.6, 0.8);
    }
    // The gutter: a soft shadow into the spine.
    art += '<rect x="300" y="18" width="40" height="364" fill="url(#cbgut)"/><path d="M320 14 L320 386" stroke="' + INK + '" stroke-width="2.6"/>';
    // The ribbon bookmark, hanging out below with a forked end.
    const rib = [[314, 20], [326, 20], [330, 420], [324, 412], [318, 424], [312, 420]];
    art += wash(rib, '#c8301e', 0.4, 0) + wash([[320, 20], [324, 20], [326, 410], [321, 406]], '#e8584a', 0.2, 0).replace('<path', '<path opacity=".7"') + ink(brush(rib, 0.3), 1.2, 0.9);
    return '<svg viewBox="0 0 640 400" style="overflow:visible"><defs><linearGradient id="cbgut" x1="0" x2="1"><stop offset="0" stop-color="#8a6a3a" stop-opacity="0"/>'
      + '<stop offset=".5" stop-color="#6a4a2a" stop-opacity=".45"/><stop offset="1" stop-color="#8a6a3a" stop-opacity="0"/></linearGradient></defs>' + art + '</svg>';
  },


  /**
   * Zenith: a little sky island, 240 by 200 units, with a town on it: 'mill' (a windmill whose
   * sails turn, class "sails"), 'houses' or 'lighthouse' (its lamp has class "lamp").
   */
  storySkyTown(kind) {
    const rock = [[10, 70], [60, 60], [120, 64], [190, 58], [234, 70], [210, 110], [170, 150], [130, 196], [100, 160], [60, 120], [24, 100]];
    let art = wash(rock, '#9a8a7a', 2, 1, 0.4) + wash([[24, 100], [60, 120], [100, 160], [130, 196], [120, 130], [80, 96]], '#6a5a4a', 1, 0).replace('<path', '<path opacity=".5"') + hatch(150, 120, 5, 18, INK, 0.35);
    art += wash([[8, 72], [60, 56], [120, 60], [190, 54], [236, 72], [190, 80], [120, 76], [60, 78]], '#7ab84a', 1, 1, 0.4) + ink(brush(rock, 1), 2.2, 0.9);
    const house = (x, w, h, roof) => { const b = boxPts(x, 66 - h, x + w, 68, 8), r = polyPts([[x - 4, 66 - h], [x + w / 2, 66 - h - w * 0.6], [x + w + 4, 66 - h]], 6);
      return wash(b, '#f2e4c8', 0.4, 0) + wash(boxPts(x + w * 0.3, 66 - h * 0.6, x + w * 0.6, 66 - h * 0.3, 4), '#ffd27a', 0.2, 0) + ink(brush(b, 0.3), 1.4) + wash(r, roof, 0.4, 0) + ink(brush(r, 0.3), 1.4); };
    if (kind === 'houses') art += house(40, 30, 26, '#c8501e') + house(80, 40, 34, '#5a6ab8') + house(130, 26, 22, '#c8301e') + house(166, 34, 30, '#3a8a5a');
    else if (kind === 'mill') {
      const tower = polyPts([[100, 68], [106, 10], [134, 10], [140, 68]], 8);
      art += house(40, 30, 24, '#c8501e') + house(170, 30, 26, '#5a6ab8') + wash(tower, '#f2e4c8', 0.5, 1, 0.4) + ink(brush(tower, 0.4), 1.6);
      let sails = ''; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; sails += '<g transform="rotate(' + (k * 90) + ' 120 14)"><path d="M120 14 L120 -36" stroke="' + INK + '" stroke-width="2"/>'
        + wash(boxPts(121, -34, 133, -6, 6), '#fbf6ec', 0.3, 0) + ink(brush(boxPts(121, -34, 133, -6, 6), 0.2), 1) + '</g>'; }
      art += '<g class="sails" style="transform-origin:120px 14px">' + sails + '</g><circle cx="120" cy="14" r="3" fill="' + INK + '"/>';
    } else {
      const tower = polyPts([[104, 68], [110, -40], [130, -40], [136, 68]], 10);
      art += house(50, 30, 22, '#c8301e') + wash(tower, '#fbf6ec', 0.5, 1, 0.4);
      for (const y of [40, 10, -20]) art += wash(polyPts([[105 + (68 - y) * 0.005, y], [135 - (68 - y) * 0.005, y], [135, y + 12], [105, y + 12]], 6), '#c8301e', 0.3, 0);
      art += ink(brush(tower, 0.4), 1.8) + wash(boxPts(106, -62, 134, -40, 6), '#ffe27a', 0.3, 0) + '<circle class="tlamp" cx="120" cy="-51" r="7" fill="#fff6c8"/>'
        + ink(brush(boxPts(106, -62, 134, -40, 6), 0.3), 1.4) + wash(polyPts([[102, -62], [120, -80], [138, -62]], 6), '#3a3a5a', 0.3, 0) + ink(brush(polyPts([[102, -62], [120, -80], [138, -62]], 6), 0.3), 1.4);
    }
    return '<svg viewBox="0 0 240 200" style="overflow:visible">' + art + '</svg>';
  },

  /** Zenith: a hot-air balloon, 80 by 120 units: a striped painted envelope, ropes and a wicker basket. */
  storyHotAirBalloon(c1 = '#e8485a', c2 = '#ffe27a') {
    const env = pathPoints('M40 2 C10 2 0 30 6 50 C12 66 28 74 32 84 L48 84 C52 74 68 66 74 50 C80 30 70 2 40 2 Z', 4);
    let art = wash(env, c1, 1, 1, 0.4);
    for (const [a, b] of [[22, 30], [50, 58]]) art += '<path d="M40 2 C' + (a - 14) + ' 20 ' + (a - 10) + ' 60 ' + a + ' 84 L' + b + ' 84 C' + (b + 10) + ' 60 ' + (b + 14) + ' 20 40 2 Z" fill="' + c2 + '" opacity=".9"/>';
    art += ink(brush(env, 0.5), 1.8) + '<path d="M32 84 L34 100 M48 84 L46 100" stroke="' + INK + '" stroke-width="1.2"/>';
    const basket = boxPts(30, 100, 50, 116, 6);
    art += wash(basket, '#a8763a', 0.3, 0) + '<path d="M30 106 L50 106 M30 111 L50 111" stroke="' + INK + '" stroke-width=".8" opacity=".6"/>' + ink(brush(basket, 0.3), 1.4);
    return '<svg viewBox="0 0 80 120" style="overflow:visible">' + art + '</svg>';
  },

  /** Titanic: the stone tablet, painted: washes of stone, hatching, chiselled lines, moss, cracks. */
  storySlab(w, h) {
    const rim = [], b = 16, step = 40;
    for (let x = 14; x <= w - 14; x += step) rim.push([x, between(0, 3)]);
    for (let y = 14; y <= h - 14; y += step) rim.push([w - between(0, 3), y]);
    for (let x = w - 14; x >= 14; x -= step) rim.push([x, h - between(0, 3)]);
    for (let y = h - 14; y >= 14; y -= step) rim.push([between(0, 3), y]);
    const inset = (k, jit) => rim.map(([x, y]) => [w / 2 + (x - w / 2) * k + between(-jit, jit), h / 2 + (y - h / 2) * (1 - (1 - k) * w / h) + between(-jit, jit)]);
    let art = wash(rim, '#b3a78c', 3, 2, 0.35);
    for (let i = 0; i < 16; i++) art += wash(blob(between(0.1, 0.9) * w, between(0.1, 0.9) * h, between(40, 120), 9, 0.7, 0.3), i % 2 ? '#c9bea2' : '#9a8f76', 6, 0, 0).replace('<path', '<path opacity=".35"');
    art += wash(polyPts([[0, 0], [w, 0], [w - b, b], [b, b]], 30), 'rgba(255,248,228,.25)', 2, 0) + wash(polyPts([[w, 0], [w, h], [w - b, h - b], [w - b, b]], 30), 'rgba(40,30,20,.28)', 2, 0)
         + wash(polyPts([[0, h], [b, h - b], [w - b, h - b], [w, h]], 30), 'rgba(40,30,20,.35)', 2, 0);
    for (let y = 30; y < h - 30; y += between(26, 46)) art += hatch(w - b - 6, y, 3, 14, INK, 0.35);
    for (let x = 30; x < w - 40; x += between(40, 70)) art += hatch(x, h - b - 4, 3, 10, INK, 0.3);
    const frame = inset((w - 2 * b - 24) / w, 1.5);
    art += ink(brush(frame, 1.5), 3, 0.75) + '<path d="' + brush(frame, 1.5) + '" fill="none" stroke="rgba(255,246,225,.35)" stroke-width="1.6" transform="translate(1.6 1.8)"/>';
    const line = 'ΚΡΟΝΟΣ · ΑΤΛΑΣ · ΥΠΕΡΙΩΝ · ΩΚΕΑΝΟΣ · ΘΕΙΑ · ΡΕΑ · ΜΝΗΜΟΣΥΝΗ', fs = Math.min(30, w / 24);
    const text = (y, fill) => '<text x="' + (w / 2) + '" y="' + r1(y) + '" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="' + r1(fs)
      + '" textLength="' + r1(w - 2 * b - 90) + '" lengthAdjust="spacingAndGlyphs" fill="' + fill + '">' + line + '</text>';
    const inscribe = y => wash(boxPts(b + 30, y - fs * 1.15, w - b - 30, y + fs * 0.6, 24), '#988c72', 2, 0).replace('<path', '<path opacity=".55"')
      + text(y + 1.8, 'rgba(255,248,230,.6)') + text(y, '#231b12');
    art += inscribe(b + 58) + inscribe(h - b - 40);
    for (let i = 0; i < 5; i++) {   // cracks
      const x = between(w * 0.1, w * 0.9), y0 = i % 2 ? 0 : h, pts = [[x, y0]];
      for (let k = 1; k <= 7; k++) pts.push([x + between(-14, 14) + k * between(-6, 6), y0 + (y0 ? -1 : 1) * k * h * between(0.03, 0.05)]);
      art += ink('M' + pts.map(p => r1(p[0]) + ' ' + r1(p[1])).join(' L'), 2.2, 0.85);
    }
    for (const [mx, my] of [[b + 10, h - b - 6], [w - b - 30, h - b - 10], [w * 0.55, b + 6]]) {   // moss
      art += wash(blob(mx, my, between(16, 28), 8, 0.6, 0.4), '#5f7a3a', 2, 1, 0.4);
      for (let k = 0; k < 8; k++) art += '<circle cx="' + r1(mx + between(-16, 16)) + '" cy="' + r1(my + between(-8, 8)) + '" r="1.2" fill="#2f4a1e" opacity=".7"/>';
    }
    art += ink(brush(rim, 2), 3.2, 0.9);
    return '<svg viewBox="-4 -4 ' + r1(w + 8) + ' ' + r1(h + 8) + '" width="100%" height="100%" style="overflow:visible">' + art + '</svg>';
  },

  /** Titanic: a column w by h pixels, painted: a capital with inked scrolls, a fluted shaft, a base. */
  storyColumn(w, h) {
    const capH = 56, footH = 38, sx0 = w * 0.12, sx1 = w * 0.88;
    let art = '';
    const shaft = polyPts([[sx0, capH], [sx1, capH], [sx1 + 2, h - footH], [sx0 - 2, h - footH]], 30);
    art += wash(shaft, '#c9bc9e', 3, 1, 0.4) + wash(polyPts([[sx0, capH], [sx0 + (sx1 - sx0) * 0.3, capH], [sx0 + (sx1 - sx0) * 0.3, h - footH], [sx0 - 2, h - footH]], 30), '#8c8068', 3, 0).replace('<path', '<path opacity=".5"');
    for (let k = 1; k < 6; k++) {   // fluting
      const x = sx0 + (sx1 - sx0) * k / 6, pts = [];
      for (let y = capH; y <= h - footH; y += 50) pts.push([x + between(-1, 1), y]);
      art += ink(brush(pts, 1.2, false), 1.4, 0.55) + '<path d="' + brush(pts.map(([x2, y]) => [x2 + 4, y]), 1, false) + '" stroke="rgba(255,248,228,.35)" stroke-width="2" fill="none"/>';
    }
    for (let y = capH + 30; y < h - footH - 20; y += between(40, 80)) art += hatch(sx0 + 4, y, 3, 12, INK, 0.3);
    art += ink(brush(shaft, 1.2), 2.4, 0.9);
    const capital = polyPts([[0, 2], [w, 2], [w, 16], [w * 0.86, 16], [w * 0.72, capH - 8], [w * 0.28, capH - 8], [w * 0.14, 16], [0, 16]], 10);
    art += wash(capital, '#d6caad', 2, 1, 0.4) + ink(brush(capital, 0.8), 2.2, 0.9);
    const spiral = (cx, cy, dir) => { const pts = []; for (let t = 0; t < 4 * Math.PI; t += 0.35) pts.push([cx + dir * Math.cos(t) * (12 - t * 0.85), cy + Math.sin(t) * (12 - t * 0.85)]); return ink(brush(pts, 0.4, false), 1.6, 0.85); };
    art += wash(blob(w * 0.12, 28, 13, 10, 1, 0.05), '#cfc2a4', 0.5, 0) + wash(blob(w * 0.88, 28, 13, 10, 1, 0.05), '#cfc2a4', 0.5, 0) + spiral(w * 0.12, 28, 1) + spiral(w * 0.88, 28, -1);
    const neck = boxPts(w * 0.2, capH - 8, w * 0.8, capH, 8);
    art += wash(neck, '#bdb091', 1, 0) + ink(brush(neck, 0.5), 1.6);
    const foot = polyPts([[w * 0.06, h - footH], [w * 0.94, h - footH], [w * 0.98, h - footH + 14], [w, h], [0, h], [w * 0.02, h - footH + 14]], 12);
    art += wash(foot, '#bfb394', 2, 1, 0.4) + hatch(w * 0.1, h - footH + 6, 4, 12, INK, 0.35) + ink(brush(foot, 0.8), 2.2, 0.9);
    for (let k = 0; k < 3; k++) { const y = between(capH + 40, h - footH - 40), x = between(sx0 + 6, sx1 - 10); art += wash(blob(x, y, between(6, 12), 8, 0.6, 0.4), '#5f7a3a', 1.5, 0).replace('<path', '<path opacity=".6"'); }
    return '<svg viewBox="-3 0 ' + (w + 6) + ' ' + h + '" width="' + (w + 6) + '" height="' + h + '" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Titanic: a stone giant's bare foot from the side, 240 by 275 units (the leg rises off the
   * top): a heel, a flat sole, the top of the foot sloping down to three big toes with nails, an
   * ankle bone, cracks in the stone and hatching in the shadow.
   */
  giantFoot() {
    const foot = pathPoints('M34 155 C12 150 6 118 26 98 C34 90 40 80 42 66 L46 -120 L138 -120 L140 40 C150 58 176 72 206 90'
      + ' C222 92 236 102 234 116 C242 122 242 136 232 140 C238 146 234 155 222 155 Z', 7);
    let art = wash(foot, '#8e8473', 3, 2, 0.35)
      + wash(polyPts([[46, -120], [74, -120], [70, 96], [30, 110]], 30), '#5e5648', 3, 0).replace('<path', '<path opacity=".5"')
      + hatch(52, -90, 4, 18, INK, 0.4) + hatch(54, 0, 4, 16, INK, 0.4) + hatch(40, 112, 3, 12, INK, 0.35)
      + wash(blob(150, 60, 13, 9, 0.8, 0.1), '#a59b88', 2, 0)                      // the ankle bone
      + wash(polyPts([[110, 96], [196, 98], [214, 112], [120, 116]], 20), '#bdb39e', 3, 0).replace('<path', '<path opacity=".5"');   // light on the top of the foot
    for (let i = 0; i < 6; i++) { const x = between(60, 130), y = between(-110, 70);
      art += ink('M' + r1(x) + ' ' + r1(y) + ' l' + r1(between(-12, 12)) + ' ' + r1(between(14, 30)) + ' l' + r1(between(-10, 10)) + ' ' + r1(between(10, 22)), 1.4, 0.55); }
    art += ink(brush(foot, 1.5), 3.2, 0.9)
      + ink(brush([[206, 116], [214, 122], [224, 124]], 0.8, false), 1.6, 0.7) + ink(brush([[206, 134], [216, 140], [228, 141]], 0.8, false), 1.6, 0.7)   // between the toes
      + ink(brush([[150, 47], [158, 52], [162, 62]], 0.6, false), 1.4, 0.6);
    [[226, 104, 7], [232, 126, 6], [226, 146, 5.5]].forEach(([x, y, r]) => { const nail = blob(x, y, r, 7, 0.7, 0.1);
      art += wash(nail, '#e2d9c4', 0.4, 0) + ink(brush(nail, 0.3), 1.2, 0.8); });
    return '<svg viewBox="0 -120 248 278" style="overflow:visible">' + art + '</svg>';
  },

  // ---------- Bad tiers ----------

  /** Dud: a little firework rocket: striped tube, cone and stick. */
  rocket() {
    return '<svg viewBox="0 0 12 44"><line x1="6" y1="22" x2="6" y2="44" stroke="#8a6a3a" stroke-width="1.5"/>'
      + '<rect x="2" y="8" width="8" height="16" rx="1" fill="#d84a3a"/><rect x="2" y="12" width="8" height="2" fill="#fff"/><rect x="2" y="18" width="8" height="2" fill="#fff"/>'
      + '<path d="M2 8 L6 0 L10 8 Z" fill="#ffd23f"/></svg>';
  },

  /** Dismal: a heavy storm cloud: puffs lit from above, dark underneath. */
  cloud() {
    const g = uid('cloud'), under = uid('under');
    const puffs = [[60, 62, 32], [104, 46, 40], [152, 50, 36], [192, 66, 26], [36, 74, 22], [130, 70, 30], [84, 74, 28]];
    return '<svg viewBox="0 0 230 100"><defs>' + linear(g, [[0, '#8a93a2'], [0.6, '#4a525e'], [1, '#2a3038']]) + linear(under, [[0, 'rgba(20,24,30,0)'], [1, 'rgba(20,24,30,.8)']]) + '</defs>'
      + '<g fill="url(#' + g + ')">' + puffs.map(([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>').join('') + '</g>'
      + '<rect x="10" y="66" width="210" height="34" rx="17" fill="url(#' + under + ')"/>'
      + '<path d="M80 22 Q104 6 128 16" stroke="rgba(255,255,255,.25)" stroke-width="3" fill="none" stroke-linecap="round"/></svg>';
  },

  /** Grim: a scythe: a curved wooden handle with two grips and a steel blade with a bright edge. */
  scythe() {
    const wood = uid('wood'), steel = uid('steel');
    return '<svg viewBox="0 -10 200 310"><defs>' + linear(wood, [[0, '#7a5a34'], [0.5, '#4a3218'], [1, '#2a1a0a']], 0, 0, 1, 0)
      + linear(steel, [[0, '#f0f4f8'], [0.35, '#9aa4b0'], [1, '#2a3038']], 0, 0, 0, 1) + '</defs>'
      + '<path d="M106 300 C108 220 104 120 112 24" stroke="url(#' + wood + ')" stroke-width="9" fill="none" stroke-linecap="round"/>'
      + '<path d="M106 200 L82 194 M108 116 L86 108" stroke="url(#' + wood + ')" stroke-width="7" stroke-linecap="round"/>'
      + '<path d="M112 20 C76 -6 24 10 0 70 C30 40 74 34 116 48 Z" fill="url(#' + steel + ')" stroke="#1a1e24" stroke-width="1"/>'
      + '<path d="M3 66 C30 34 74 30 114 44" stroke="rgba(255,255,255,.85)" stroke-width="1.4" fill="none"/>'
      + '<rect x="104" y="16" width="16" height="12" rx="2" fill="#5a606a" stroke="#1a1e24"/></svg>';
  },

  /** Grim: the reaper, a hooded figure in a tattered robe with pale eyes in the dark of its hood. */
  reaper() {
    const robe = uid('robe'), glow = uid('glow'), clip = uid('clip'), side = uid('side');
    const outline = 'M100 20 C70 20 52 48 50 84 C48 110 40 150 30 200 C22 240 14 280 8 320 L30 306 L48 320 L66 304 L86 320 L104 306 L122 320 L140 304 L160 320 L176 306 L192 320 C186 280 178 240 170 200 C160 150 152 110 150 84 C148 48 130 20 100 20 Z';
    // Folds hang from the shoulders: each a shadowed crease with a faint lit ridge beside it.
    let folds = '';
    for (const [x0, x1, bend] of [[66, 40, -8], [82, 70, 6], [100, 100, -4], [118, 132, 6], [134, 164, 8]]) {
      const d = 'M' + x0 + ' 96 C' + (x0 + bend) + ' 170 ' + (x1 - bend) + ' 240 ' + x1 + ' 318';
      folds += '<path d="' + d + '" stroke="rgba(0,0,0,.6)" stroke-width="7" fill="none"/>'
        + '<path d="' + d + '" stroke="rgba(150,156,178,.16)" stroke-width="2" fill="none" transform="translate(5 0)"/>';
    }
    return '<svg viewBox="0 0 200 320" overflow="visible"><defs>' + linear(robe, [[0, '#2a2a34'], [0.6, '#0e0e13'], [1, 'rgba(5,5,7,0)']])
      + linear(side, [[0, 'rgba(255,255,255,.05)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.5)']], 0, 0, 1, 0)
      + '<clipPath id="' + clip + '"><path d="' + outline + '"/></clipPath>' + glowFilter(glow, 2.5) + '</defs>'
      + '<path d="M100 20 C70 20 52 48 50 84 C48 110 40 150 30 200 C22 240 14 280 8 320 L30 306 L48 320 L66 304 L86 320 L104 306 L122 320 L140 304 L160 320 L176 306 L192 320 C186 280 178 240 170 200 C160 150 152 110 150 84 C148 48 130 20 100 20 Z" fill="url(#' + robe + ')"/>'
      + '<g clip-path="url(#' + clip + ')">' + folds + '<path d="' + outline + '" fill="url(#' + side + ')"/></g>'
      + '<path d="M70 60 C80 40 120 40 130 60" stroke="rgba(160,170,190,.3)" stroke-width="2" fill="none"/>'
      + '<path d="M100 44 C80 44 70 64 72 88 C76 104 88 112 100 112 C112 112 124 104 128 88 C130 64 120 44 100 44 Z" fill="#000"/>'
      + '<g filter="url(#' + glow + ')" fill="#cfe8ff"><ellipse cx="90" cy="82" rx="3.5" ry="2.2"/><ellipse cx="110" cy="82" rx="3.5" ry="2.2"/></g>'
      + '<path d="M140 110 C160 128 172 150 176 168 L160 176 C152 158 140 142 128 132 Z" fill="#14141a"/></svg>';
  },

  /** Grim: a skeletal hand coming out of a ragged black sleeve, fingers pointing left. Each finger
      bends at three joints (the nested .joint groups), so it can curl over the edge of the card. */
  bonehand() {
    const bone = (x1, y1, x2, y2, w = 5.5) => '<path d="M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 + '" stroke="#3a352c" stroke-width="' + (w + 2.6) + '" stroke-linecap="round"/>'
      + '<path d="M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 + '" stroke="#e4dece" stroke-width="' + w + '" stroke-linecap="round"/>'
      + '<path d="M' + x1 + ' ' + (y1 - w * 0.25) + ' L' + x2 + ' ' + (y2 - w * 0.25) + '" stroke="rgba(255,255,255,.55)" stroke-width="1.2" stroke-linecap="round"/>';
    const knuckle = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="3.6" fill="#d6cfbc" stroke="#3a352c" stroke-width="1.2"/>';
    // A finger from its knuckle (kx, ky): three bones, each shorter, each in its own joint.
    const finger = (kx, ky, len, delay) => {
      const l1 = len * 0.45, l2 = len * 0.32, l3 = len * 0.23;
      const j = (x, y, inner) => '<g class="joint" style="transform-origin:' + x + 'px ' + y + 'px;animation-delay:' + delay + 's">' + inner + '</g>';
      return j(kx, ky, bone(kx, ky, kx - l1, ky) + knuckle(kx, ky)
        + j(kx - l1, ky, bone(kx - l1, ky, kx - l1 - l2, ky, 5) + knuckle(kx - l1, ky)
          + j(kx - l1 - l2, ky, bone(kx - l1 - l2, ky, kx - l1 - l2 - l3, ky, 4.4) + knuckle(kx - l1 - l2, ky))));
    };
    const palm = [[96, 34], [92, 50], [94, 66], [100, 80]];
    return '<svg viewBox="0 0 260 120" overflow="visible">'
      // The sleeve: black cloth, ragged at the cuff, with a fold.
      + '<path d="M150 18 L260 6 L260 116 L150 104 L142 92 L152 80 L140 66 L150 52 L141 38 L152 28 Z" fill="#101015"/>'
      + '<path d="M170 30 C190 52 196 76 186 104" stroke="rgba(0,0,0,.7)" stroke-width="6" fill="none"/>'
      + '<path d="M176 30 C196 52 202 76 192 104" stroke="rgba(150,156,178,.14)" stroke-width="2" fill="none"/>'
      // Wrist and palm bones, then the fingers and the thumb.
      + bone(150, 52, 118, 56, 7) + bone(150, 70, 118, 64, 7) + knuckle(116, 60)
      + palm.map(([x, y]) => bone(114, 60, x, y, 5)).join('')
      + palm.map(([x, y], i) => finger(x, y, [66, 76, 72, 56][i], (i * 0.08).toFixed(2))).join('')
      + bone(112, 66, 96, 92, 5) + knuckle(96, 92) + '<g class="joint" style="transform-origin:96px 92px">' + bone(96, 92, 78, 104, 4.6) + '</g>'
      + '</svg>';
  },

  /** Grim: an hourglass with a turned wooden frame. Its sand classes (sand-top, sand-fall,
      sand-bottom) are animated by effects.css. */
  hourglass() {
    const wood = uid('wood'), glass = uid('glass');
    return '<svg viewBox="0 0 60 90"><defs>' + linear(wood, [[0, '#8a6a3a'], [1, '#3a2a14']]) + linear(glass, [[0, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']], 0, 0, 1, 0) + '</defs>'
      + '<path d="M10 8 L50 8 L32 45 L50 82 L10 82 L28 45 Z" fill="rgba(200,220,255,.1)"/>'
      + '<polygon class="sand-top" points="14,12 46,12 30,43" fill="#e0c88e"/>'
      + '<line class="sand-fall" x1="30" y1="44" x2="30" y2="80" stroke="#e0c88e" stroke-width="1.6" stroke-dasharray="2 3"/>'
      + '<polygon class="sand-bottom" points="12,80 48,80 30,62" fill="#e0c88e"/>'
      + '<path d="M10 8 L50 8 L32 45 L50 82 L10 82 L28 45 Z" fill="none" stroke="#d8e2ee" stroke-width="1.4"/>'
      + '<path d="M14 12 L27 40 M14 78 L26 54" stroke="url(#' + glass + ')" stroke-width="2"/>'
      + '<rect x="2" y="1" width="56" height="7" rx="2" fill="url(#' + wood + ')"/><rect x="2" y="82" width="56" height="7" rx="2" fill="url(#' + wood + ')"/>'
      + [5, 52].map(x => '<path d="M' + x + ' 8 q3 10 0 18 q-3 10 0 19 q3 10 0 19 q-3 9 0 18" stroke="url(#' + wood + ')" stroke-width="3" fill="none"/>').join('') + '</svg>';
  },

  /** Haunted: a see-through ghost with wispy tails, little arms and hollow, glowing eyes. */
  ghost() {
    const g = uid('ghost'), inner = uid('inner'), glow = uid('glow');
    return '<svg viewBox="-14 0 148 162"><defs>' + linear(g, [[0, 'rgba(246,250,255,.97)'], [0.6, 'rgba(214,228,255,.8)'], [1, 'rgba(190,210,255,0)']])
      + radial(inner, [[0, 'rgba(160,190,255,0)'], [1, 'rgba(120,150,220,.35)']]) + glowFilter(glow, 2) + '</defs>'
      + '<path d="M16 70 C2 76 -10 92 -6 102 C4 94 12 88 22 86 Z M104 70 C118 76 130 92 126 102 C116 94 108 88 98 86 Z" fill="url(#' + g + ')"/>'
      + '<path d="M60 8 C28 8 14 34 14 64 L14 120 C14 132 8 142 2 150 C14 150 24 144 30 136 C34 146 42 156 50 158 C54 150 58 142 60 136 C64 146 72 156 82 156 C84 146 88 138 92 132 C100 140 110 146 118 146 C110 136 106 126 106 114 L106 64 C106 34 92 8 60 8 Z" fill="url(#' + g + ')"/>'
      + '<path d="M60 8 C28 8 14 34 14 64 L14 120 L106 120 L106 64 C106 34 92 8 60 8 Z" fill="url(#' + inner + ')"/>'
      + '<path d="M30 30 Q40 16 56 14" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>'
      + '<ellipse cx="44" cy="58" rx="9" ry="13" fill="#0a0d16"/><ellipse cx="76" cy="58" rx="9" ry="13" fill="#0a0d16"/>'
      + '<g filter="url(#' + glow + ')" fill="#8fc4ff"><circle cx="45" cy="61" r="2.6"/><circle cx="77" cy="61" r="2.6"/></g>'
      + '<ellipse cx="60" cy="90" rx="8" ry="11" fill="#0a0d16"/></svg>';
  },

  /** Forsaken: a crow, side on, facing right. Its wing is a separate group (.wing) so CSS can
      flap it; perched, the wing stays folded. */
  crow() {
    const body = uid('crow');
    return '<svg viewBox="0 0 80 50"><defs>' + linear(body, [[0, '#2a2a34'], [1, '#08080c']]) + '</defs>'
      + '<path d="M8 30 L0 26 L2 34 L0 40 L12 36 Z" fill="#0c0c12"/>'
      + '<path d="M10 32 C18 22 38 20 50 22 C56 16 64 14 68 18 L78 20 L68 24 C66 30 60 36 48 38 C34 42 20 40 10 32 Z" fill="url(#' + body + ')"/>'
      + '<circle cx="64" cy="19" r="1.6" fill="#d8d8e0"/>'
      + '<path d="M40 38 L38 47 M46 38 L46 47 M36 47 L41 47 M44 47 L49 47" stroke="#1a1a20" stroke-width="1.4"/>'
      + '<g class="wing"><path d="M26 28 C30 12 44 2 56 4 C50 12 46 22 44 28 Z" fill="#14141c" stroke="#3a3a46" stroke-width=".6"/>'
      + '<path d="M30 24 L36 12 M36 25 L42 10 M42 26 L48 8" stroke="#3a3a46" stroke-width=".6"/></g></svg>';
  },

  /** Forsaken: an old iron street lamp; its glass and glow (.lamp-light) flicker by CSS. */
  lamppost() {
    const iron = uid('iron'), glass = uid('glass');
    return '<svg viewBox="0 0 60 260"><defs>' + linear(iron, [[0, '#3a3a44'], [0.5, '#1c1c22'], [1, '#0a0a0e']], 0, 0, 1, 0)
      + radial(glass, [[0, '#fff6d8'], [0.6, '#ffd98a'], [1, '#c98a2a']]) + '</defs>'
      + '<rect x="26" y="40" width="8" height="210" fill="url(#' + iron + ')"/>'
      + '<path d="M18 250 L42 250 L46 260 L14 260 Z M22 120 L38 120 L36 128 L24 128 Z" fill="url(#' + iron + ')"/>'
      + '<g class="lamp-light"><path d="M18 14 L42 14 L38 40 L22 40 Z" fill="url(#' + glass + ')"/></g>'
      + '<path d="M18 14 L42 14 L38 40 L22 40 Z M30 14 L30 40" fill="none" stroke="#111" stroke-width="2"/>'
      + '<path d="M14 14 L46 14 L30 2 Z" fill="url(#' + iron + ')" stroke="#111"/>'
      + '<rect x="20" y="40" width="20" height="4" fill="#111"/></svg>';
  },

  /** Scarce: the thing in the dark. A pale, long face with hollow eyes that glow white, a sharp
      grin full of teeth and cracked skin: the jump-scare face. */
  ghoul() {
    const skin = uid('skin'), hollow = uid('hollow'), glow = uid('glow');
    let teeth = '';
    for (let i = 0; i < 9; i++) {
      const x = 34 + i * 8;
      teeth += '<path d="M' + x + ' 118 L' + (x + 4) + ' ' + (i % 2 ? 130 : 134) + ' L' + (x + 8) + ' 118 Z" fill="#f2eedc"/>'
             + '<path d="M' + x + ' 146 L' + (x + 4) + ' ' + (i % 2 ? 136 : 132) + ' L' + (x + 8) + ' 146 Z" fill="#e2dcc4"/>';
    }
    return '<svg viewBox="0 0 140 180"><defs>' + radial(skin, [[0, '#d8dcd0'], [0.6, '#9aa294'], [1, '#3a4038']], 0.5, 0.4, 0.6)
      + radial(hollow, [[0, '#000'], [0.7, '#0a0a08'], [1, '#2a2e26']]) + glowFilter(glow, 3) + '</defs>'
      + '<path d="M70 4 C26 4 12 44 14 80 C16 120 36 170 70 176 C104 170 124 120 126 80 C128 44 114 4 70 4 Z" fill="url(#' + skin + ')"/>'
      + '<path d="M30 40 L40 54 L36 66 M108 36 L100 52 M60 10 L64 24 L58 32" stroke="#4a5244" stroke-width="1.3" fill="none"/>'
      + '<ellipse cx="46" cy="76" rx="18" ry="22" fill="url(#' + hollow + ')" transform="rotate(-12 46 76)"/>'
      + '<ellipse cx="94" cy="76" rx="18" ry="22" fill="url(#' + hollow + ')" transform="rotate(12 94 76)"/>'
      + '<g filter="url(#' + glow + ')" fill="#f4fff0"><circle cx="48" cy="80" r="5"/><circle cx="92" cy="80" r="5"/></g>'
      + '<path d="M66 96 L70 108 L74 96" fill="#2a2e26"/>'
      + '<path d="M28 116 Q70 124 112 116 Q104 152 70 156 Q36 152 28 116 Z" fill="#0a0806"/>' + teeth + '</svg>';
  },

  /** Bland: a little grey receipt printer with a paper slot and a green light. */
  printer() {
    const shell = uid('shell');
    return '<svg viewBox="0 0 120 60"><defs>' + linear(shell, [[0, '#d4d4d0'], [0.5, '#a8a8a4'], [1, '#6a6a66']]) + '</defs>'
      + '<rect x="2" y="6" width="116" height="50" rx="8" fill="url(#' + shell + ')" stroke="#4a4a46" stroke-width="1.5"/>'
      + '<rect x="14" y="46" width="92" height="6" rx="2" fill="#1a1a18"/>'
      + '<rect x="10" y="12" width="60" height="10" rx="2" fill="#2a3a2a"/><text x="14" y="20" font-size="7" font-family="monospace" fill="#8aff8a">PRINTING</text>'
      + '<circle cx="104" cy="17" r="3.5" fill="#5cff6a" class="led"/><circle cx="92" cy="17" r="3.5" fill="#6a6a66"/></svg>';
  },

  /** Flat: a party balloon with a shine, a tied knot and a curly string. */
  balloon(color = '#e8485a') {
    const skin = uid('skin');
    return '<svg viewBox="0 0 60 110"><defs>' + radial(skin, [[0, '#fff'], [0.18, color], [1, '#5a1018']], 0.35, 0.3, 0.75) + '</defs>'
      + '<path d="M30 76 C34 82 26 88 31 94 C36 100 27 104 30 110" stroke="#ddd" stroke-width="1" fill="none"/>'
      + '<path d="M30 2 C12 2 2 18 2 34 C2 54 18 70 30 74 C42 70 58 54 58 34 C58 18 48 2 30 2 Z" fill="url(#' + skin + ')"/>'
      + '<path d="M26 74 L34 74 L32 79 L28 79 Z" fill="' + color + '" stroke="#5a1018" stroke-width=".8"/>'
      + '<ellipse cx="19" cy="20" rx="5" ry="9" fill="#fff" opacity=".55" transform="rotate(-25 19 20)"/></svg>';
  },

  /** Wretched: a clump of reeds and cattails, a little different every time; each stem sways
      on its own (CSS) from its foot. */
  cattails() {
    const stem = uid('stem'), head = uid('head');
    let out = '';
    for (let i = 0; i < 9; i++) {
      const x = 10 + i * 13 + between(-4, 4), h = between(90, 190), lean = between(-18, 18), cat = i % 3 !== 1;
      const tipX = x + lean, tipY = 200 - h;
      out += '<g class="reed" style="transform-origin:' + r1(x) + 'px 200px;animation-delay:-' + between(0, 3).toFixed(1) + 's">'
        + '<path d="M' + r1(x) + ' 200 Q' + r1(x + lean * 0.3) + ' ' + r1(200 - h * 0.5) + ' ' + r1(tipX) + ' ' + r1(tipY) + '" stroke="url(#' + stem + ')" stroke-width="' + (cat ? 3 : 2.2) + '" fill="none"/>'
        + (cat ? '<rect x="' + r1(tipX - 4.5) + '" y="' + r1(tipY + 6) + '" width="9" height="30" rx="4.5" fill="url(#' + head + ')" transform="rotate(' + r1(lean * 0.35) + ' ' + r1(tipX) + ' ' + r1(tipY + 20) + ')"/>'
               : '<path d="M' + r1(x) + ' 200 Q' + r1(x - lean) + ' ' + r1(200 - h * 0.6) + ' ' + r1(x - lean * 1.8) + ' ' + r1(200 - h * 0.8) + '" stroke="#4a6a28" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>')
        + '</g>';
    }
    return '<svg viewBox="0 0 130 200" preserveAspectRatio="xMidYMax meet"><defs>' + linear(stem, [[0, '#7a9a3a'], [1, '#2e4214']])
      + linear(head, [[0, '#8a5a2a'], [0.5, '#5a3414'], [1, '#3a200a']], 0, 0, 1, 0) + '</defs>' + out + '</svg>';
  },

  /** Cursed: a wax candle with drips (its green flame is drawn by CSS). */
  candle() {
    const wax = uid('wax');
    return '<svg viewBox="0 0 14 40"><defs>' + linear(wax, [[0, '#b8b09a'], [0.4, '#f6f0dc'], [1, '#a8a088']], 0, 0, 1, 0) + '</defs>'
      + '<path d="M2 6 Q2 4 4 4 L10 4 Q12 4 12 6 L12 40 L2 40 Z" fill="url(#' + wax + ')"/>'
      + '<path d="M3 5 Q2.6 12 4 15 Q5.4 12 5 6 Z M9 5 Q9 17 10.6 19 Q12 16 11.2 6 Z" fill="#f6f0dc"/>'
      + '<ellipse cx="7" cy="5" rx="5" ry="1.6" fill="#e8e0c8"/><line x1="7" y1="5" x2="7" y2="1" stroke="#222" stroke-width="1"/></svg>';
  },

  /** Abyssal: the giant eye: a wet dark eyeball with veins, a striped amber iris with a slit
      pupil and highlights (the iris group looks around), and heavy lids. */
  eye() {
    const sclera = uid('sclera'), iris = uid('iris'), clip = uid('clip'), glow = uid('glow');
    const shape = 'M10 75 Q150 -25 290 75 Q150 175 10 75 Z';
    let stripes = '', veins = '';
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * 2 * Math.PI;
      stripes += '<line x1="' + r1(150 + Math.cos(a) * 12) + '" y1="' + r1(75 + Math.sin(a) * 12) + '" x2="' + r1(150 + Math.cos(a) * 42) + '" y2="' + r1(75 + Math.sin(a) * 42)
        + '" stroke="' + (i % 2 ? 'rgba(90,30,0,.45)' : 'rgba(255,240,170,.3)') + '" stroke-width="' + (i % 3 ? 1 : 1.8) + '"/>';
    }
    for (let i = 0; i < 12; i++) {
      const left = i % 2 === 0, x = left ? 14 : 286, y = between(55, 95);
      veins += '<path d="' + jagged(x, y, left ? between(70, 100) : between(200, 230), y + between(-25, 25), 6, 6).d + '" stroke="rgba(255,70,30,.4)" stroke-width="' + r1(between(0.6, 1.6)) + '" fill="none"/>';
    }
    return '<svg viewBox="0 0 300 150"><defs>' + radial(sclera, [[0, '#4a2410'], [0.7, '#1e0a04'], [1, '#080200']])
      + radial(iris, [[0, '#fff6b0'], [0.3, '#ffcc33'], [0.7, '#e07a00'], [1, '#5a2000']]) + '<clipPath id="' + clip + '"><path d="' + shape + '"/></clipPath>' + glowFilter(glow, 3) + '</defs>'
      + '<path d="' + shape + '" fill="url(#' + sclera + ')"/>'
      + '<g clip-path="url(#' + clip + ')">' + veins
      + '<g class="iris"><circle cx="150" cy="75" r="46" fill="#ffb000" opacity=".35" filter="url(#' + glow + ')"/>'
      + '<circle cx="150" cy="75" r="44" fill="url(#' + iris + ')"/>' + stripes
      + '<circle cx="150" cy="75" r="44" fill="none" stroke="#2a0a00" stroke-width="4"/>'
      + '<ellipse class="pupil" cx="150" cy="75" rx="7" ry="38" fill="#000"/>'
      + '<ellipse cx="132" cy="55" rx="10" ry="6" fill="rgba(255,255,255,.75)" transform="rotate(-25 132 55)"/><circle cx="168" cy="94" r="3" fill="rgba(255,255,255,.4)"/></g></g>'
      + '<path d="M4 72 Q150 -42 296 72" stroke="#2a1206" stroke-width="6" fill="none"/><path d="M18 58 Q150 -50 282 58" stroke="rgba(90,50,20,.6)" stroke-width="2" fill="none"/>'
      + '<path d="M8 78 Q150 184 292 78" stroke="#2a1206" stroke-width="5" fill="none"/><path d="M26 92 Q150 186 274 92" stroke="rgba(90,50,20,.5)" stroke-width="2" fill="none"/></svg>';
  },
};

// Little shapes for particles (fill and stroke take the particle's colour).
const SHAPES = {
  // Storybook versions: a pale wash with an ink line (use with cls 'inked', which drops the glow filter).
  spetal: '<svg viewBox="0 0 20 20"><path d="M10 1 C16 6 16 14 10 19 C4 14 4 6 10 1 Z" fill="currentColor" stroke="#221a2e" stroke-width="1.2"/><path d="M10 5 L10 15" stroke="#221a2e" stroke-width=".7" opacity=".5"/></svg>',
  sflower: '<svg viewBox="-10 -10 20 20">' + [0, 72, 144, 216, 288].map(a => '<ellipse cx="0" cy="-5" rx="3.4" ry="5" fill="currentColor" stroke="#221a2e" stroke-width=".9" transform="rotate(' + a + ')"/>').join('')
        + '<circle r="2.6" fill="#ffe27a" stroke="#221a2e" stroke-width=".8"/></svg>',
  sleaf: '<svg viewBox="0 0 20 20"><path d="M2 18 C2 8 8 2 18 2 C18 12 12 18 2 18 Z" fill="currentColor" stroke="#221a2e" stroke-width="1.2"/><path d="M3 17 L15 5" stroke="#221a2e" stroke-width=".8" opacity=".6"/></svg>',
  sstar: '<svg viewBox="-10 -10 20 20"><path d="M0 -9 L2.6 -2.8 L9 -2.6 L4 1.6 L5.6 8 L0 4.4 L-5.6 8 L-4 1.6 L-9 -2.6 L-2.6 -2.8 Z" fill="currentColor" stroke="#221a2e" stroke-width="1.1" stroke-linejoin="round"/></svg>',
  sconfetti: '<svg viewBox="0 0 20 12"><path d="M1 3 Q10 -1 19 3 L19 9 Q10 13 1 9 Z" fill="currentColor" stroke="#221a2e" stroke-width="1"/></svg>',
  ssnow: '<svg viewBox="-10 -10 20 20"><g stroke="#221a2e" stroke-width="2.6" stroke-linecap="round" fill="none">' + [0, 60, 120].map(a => '<path transform="rotate(' + a + ')" d="M0 -8 L0 8"/>').join('') + '</g><g stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none">' + [0, 60, 120].map(a => '<path transform="rotate(' + a + ')" d="M0 -8 L0 8 M-2 -6 L0 -4 L2 -6 M-2 6 L0 4 L2 6"/>').join('') + '</g></svg>',
  sdrop: '<svg viewBox="0 0 12 18"><path d="M6 1 C9 7 11 10 11 12.5 A5 5 0 0 1 1 12.5 C1 10 3 7 6 1 Z" fill="currentColor" stroke="#221a2e" stroke-width="1.1"/></svg>',
  sshard: '<svg viewBox="0 0 20 20"><path d="M2 2 L18 6 L8 18 Z" fill="currentColor" fill-opacity=".55" stroke="#221a2e" stroke-width="1.2"/><path d="M5 5 L12 7" stroke="#fff" stroke-width="1" opacity=".7"/></svg>',
  scoin: '<svg viewBox="-10 -10 20 20"><circle r="8.6" fill="#e0a92e" stroke="#221a2e" stroke-width="1.3"/><circle r="5.6" fill="none" stroke="#8a5a0a" stroke-width="1"/><path d="M-3 -4 Q-5 -7 -1 -7" stroke="#fff3b0" stroke-width="1.4" fill="none"/></svg>',
  sbug: '<svg viewBox="0 0 20 12"><ellipse cx="9" cy="6" rx="7" ry="3.4" fill="#4a3e1e" stroke="#221a2e" stroke-width="1"/><path d="M5 3 Q8 -3 14 1 M5 9 Q8 15 14 11" stroke="#221a2e" stroke-width=".8" fill="#d8d0a8" fill-opacity=".6"/><circle cx="16" cy="6" r="2" fill="#221a2e"/></svg>',
  petal: '<svg viewBox="0 0 20 20"><path d="M10 1 C16 6 16 14 10 19 C4 14 4 6 10 1 Z" fill="currentColor"/><path d="M10 4 L10 16" stroke="rgba(255,255,255,.5)" stroke-width=".8"/></svg>',
  flower: '<svg viewBox="-10 -10 20 20">' + [0, 72, 144, 216, 288].map(a => '<ellipse cx="0" cy="-5" rx="3.4" ry="5" fill="currentColor" transform="rotate(' + a + ')"/>').join('')
        + '<circle r="2.6" fill="#ffe27a"/><circle r="1" cx="-.6" cy="-.6" fill="#fff"/></svg>',
  snowflake: '<svg viewBox="-10 -10 20 20"><g stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none">'
        + [0, 60, 120, 180, 240, 300].map(a => '<g transform="rotate(' + a + ')"><path d="M0 0 L0 -9 M0 -5 L-2.5 -7.5 M0 -5 L2.5 -7.5"/></g>').join('') + '</g></svg>',
  feather: '<svg viewBox="0 0 40 14"><path d="M1 7 C10 0 30 1 39 7 C30 13 10 14 1 7 Z" fill="currentColor"/><path d="M1 7 L37 7" stroke="rgba(150,120,80,.6)" stroke-width=".8"/>'
        + '<path d="M10 7 l3 -4 M16 7 l3 -4 M22 7 l3 -4 M10 7 l3 4 M16 7 l3 4 M22 7 l3 4" stroke="rgba(150,120,80,.3)" stroke-width=".5"/></svg>',
};

/** Fine grain for stone, as an SVG filter. */
function filterNoise(id) {
  return '<filter id="' + id + '"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" result="n"/>'
       + '<feColorMatrix in="n" type="matrix" values="0 0 0 0 .2  0 0 0 0 .18  0 0 0 0 .14  0 0 0 -.9 1.1"/></filter>';
}
