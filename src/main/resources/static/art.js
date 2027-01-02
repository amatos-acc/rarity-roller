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

/**
 * Builds Transcendent's world tree once (the same tree every time, from a fixed seed) and keeps it:
 * { svg, tips }, where tips are its bough ends in its own 600 by 700 units, lowest first.
 */
let worldTreeCache = null;
function worldTree() {
  if (worldTreeCache) return worldTreeCache;
  let seed = 20270101;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const f = n => n.toFixed(1), id = 'wt' + Math.floor(Math.random() * 1e6), tips = [];
  let wood = '', core = '', leaves = '';
  const branch = (x1, y1, ang, len, w, d) => {
    const bend = (rnd() - 0.5) * 0.5, x2 = x1 + Math.cos(ang) * len, y2 = y1 + Math.sin(ang) * len;
    const mx = (x1 + x2) / 2 + Math.cos(ang + Math.PI / 2) * len * bend * 0.3, my = (y1 + y2) / 2 + Math.sin(ang + Math.PI / 2) * len * bend * 0.3;
    const w2 = w * 0.68, nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
    // A tapering bough: its outline both sides, then a bright line of light down its middle.
    wood += '<path d="M' + f(x1 + nx * w / 2) + ' ' + f(y1 + ny * w / 2) + ' Q' + f(mx + nx * (w + w2) / 4) + ' ' + f(my + ny * (w + w2) / 4) + ' ' + f(x2 + nx * w2 / 2) + ' ' + f(y2 + ny * w2 / 2)
      + ' L' + f(x2 - nx * w2 / 2) + ' ' + f(y2 - ny * w2 / 2) + ' Q' + f(mx - nx * (w + w2) / 4) + ' ' + f(my - ny * (w + w2) / 4) + ' ' + f(x1 - nx * w / 2) + ' ' + f(y1 - ny * w / 2) + ' Z"/>';
    core += '<path d="M' + f(x1) + ' ' + f(y1) + ' Q' + f(mx) + ' ' + f(my) + ' ' + f(x2) + ' ' + f(y2) + '" stroke-width="' + f(Math.max(0.8, w * 0.28)) + '"/>';
    if (d === 6) {
      tips.push([x2, y2]);
      // A cluster of glowing leaves round the tip.
      let g = '<circle cx="' + f(x2) + '" cy="' + f(y2) + '" r="11" fill="rgba(190, 240, 255, .22)"/>';
      for (let k = 0; k < 5; k++) { const a = rnd() * Math.PI * 2, r = 3 + rnd() * 6, lx = x2 + Math.cos(a) * r, ly = y2 + Math.sin(a) * r;
        g += '<ellipse cx="' + f(lx) + '" cy="' + f(ly) + '" rx="3.6" ry="1.8" transform="rotate(' + f(a * 57.3) + ' ' + f(lx) + ' ' + f(ly) + ')" fill="' + (k % 2 ? '#d8f8ff' : '#a8e8ff') + '"/>'; }
      leaves += '<g class="wtleaf" style="--i:' + (tips.length % 7) + '">' + g + '</g>';
      return;
    }
    const n = rnd() < 0.3 && d > 1 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const a = ang + (n === 2 ? (k ? 1 : -1) : k - 1) * 0.5 * (0.6 + rnd() * 0.6) + (rnd() - 0.5) * 0.24;
      branch(x2, y2, a, len * (0.7 + rnd() * 0.12), w2, d + 1);
    }
  };
  // The trunk, twisting a little, then the crown from its top.
  branch(300, 700, -Math.PI / 2 + 0.03, 190, 44, 1);
  // Roots, spreading over the ground from the foot.
  let roots = '';
  for (const [a, l] of [[-0.25, 150], [-0.12, 110], [0.05, 90], [Math.PI + 0.25, 150], [Math.PI + 0.12, 110], [Math.PI - 0.05, 90]]) {
    const x2 = 300 + Math.cos(a) * l, y2 = 700 + Math.sin(a) * l * 0.2;
    roots += '<path d="M300 690 Q' + f(300 + Math.cos(a) * l * 0.4) + ' ' + f(700 - 4) + ' ' + f(x2) + ' ' + f(y2) + '" stroke-width="' + f(l / 14) + '"/>';
  }
  // The grain twisting up the trunk.
  let grain = '';
  for (let k = 0; k < 5; k++) grain += '<path d="M' + (288 + k * 6) + ' 700 C' + (280 + k * 8) + ' 640 ' + (300 + k * 3) + ' 580 ' + (292 + k * 4) + ' 520" fill="none" stroke="#e8faff" stroke-width=".9" opacity=".55"/>';
  tips.sort((a, b) => b[1] - a[1]);
  const svg = '<svg viewBox="0 0 600 700" style="overflow:visible"><defs><linearGradient id="' + id + '" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#5a9ad8"/><stop offset=".5" stop-color="#8ad0f0"/><stop offset="1" stop-color="#c8f0ff"/></linearGradient></defs>'
    + '<g fill="none" stroke="#8ad0f0" stroke-linecap="round" opacity=".9">' + roots + '</g>'
    + '<g fill="url(#' + id + ')" stroke="#e8faff" stroke-width="1" stroke-opacity=".8">' + wood + '</g>' + grain
    + '<g fill="none" stroke="#ffffff" stroke-linecap="round" opacity=".55">' + core + '</g>' + leaves + '</svg>';
  worldTreeCache = { svg, tips };
  return worldTreeCache;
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

  // ---------- More storybook pictures (the effects upgrade) ----------
  // Each is painted with the same brushes as the rest: washes of colour, wobbly ink outlines,
  // a little hatching for shade. Sizes are in the viewBox units given in each comment.

  /** Unusual: a cartoon dizzy swirl, 60 by 60 units: an inked spiral with three little stars round it. */
  storySwirl() {
    const pts = [];
    for (let k = 0; k <= 40; k++) { const a = k / 40 * 5 * Math.PI, r = 3 + k * 0.62; pts.push([30 + Math.cos(a) * r, 30 + Math.sin(a) * r * 0.8]); }
    let art = '<path d="' + brush(pts, 0.6, false) + '" fill="none" stroke="#4fc3a1" stroke-width="4" stroke-linecap="round" opacity=".55"/>' + ink(brush(pts, 0.6, false), 1.8, 0.9);
    for (const [x, y, s] of [[6, 10, 5], [54, 14, 4], [50, 52, 4.5]]) {
      const star = polyPts([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const a = i / 10 * 2 * Math.PI - Math.PI / 2, r = i % 2 ? s * 0.45 : s; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), 2);
      art += wash(star, '#ffe27a', 0.2, 0) + ink(brush(star, 0.15), 0.9, 0.9);
    }
    return '<svg viewBox="0 0 60 60" style="overflow:visible">' + art + '</svg>';
  },

  /** Curious: a painted thought bubble, 120 by 90 units, with two little puffs trailing down to the left. */
  storyThought() {
    const cloud = [];
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * 2 * Math.PI;
      for (let j = 0; j < 4; j++) { const b = a + (j / 4) * (2 * Math.PI / 9), bump = Math.sin(j / 4 * Math.PI) * 7; cloud.push([66 + Math.cos(b) * (48 + bump), 36 + Math.sin(b) * (28 + bump * 0.6)]); }
    }
    let art = wash(cloud, '#fbf6ea', 1, 1, 0.4) + hatch(86, 52, 4, 9, INK, 0.25) + ink(brush(cloud, 0.6), 1.8, 0.9);
    for (const [x, y, r] of [[20, 74, 7], [8, 86, 4]]) { const b = blob(x, y, r, 9, 0.85, 0.08); art += wash(b, '#fbf6ea', 0.3, 0) + ink(brush(b, 0.3), 1.3, 0.9); }
    return '<svg viewBox="0 0 120 90" style="overflow:visible">' + art + '</svg>';
  },

  /** Rare: a jeweller's case, 100 by 80 units, open: a velvet cushion in a dark leather box, the lid (class "lid") hinged at the back. */
  storyJewelBox() {
    const box = polyPts([[6, 46], [94, 46], [90, 78], [10, 78]], 8), rim = polyPts([[6, 46], [94, 46], [88, 54], [12, 54]], 8);
    const cushion = pathPoints('M16 50 C30 38 70 38 84 50 C70 58 30 58 16 50 Z', 5);
    const lid = polyPts([[8, 46], [92, 46], [86, 8], [14, 8]], 8), lining = polyPts([[16, 42], [84, 42], [80, 14], [20, 14]], 8);
    let art = '<g class="lid" style="transform-origin:50px 46px">' + wash(lid, '#3a1a4a', 0.5, 1, 0.4) + wash(lining, '#7a3a8a', 0.4, 0)
      + '<path d="M24 18 Q50 26 76 18" stroke="#c89ad8" stroke-width="1.2" fill="none" opacity=".6"/>' + ink(brush(lining, 0.3), 1, 0.6) + ink(brush(lid, 0.4), 1.8, 0.95) + '</g>';
    art += wash(box, '#3a1a4a', 0.5, 1, 0.4) + hatch(70, 60, 5, 12, INK, 0.4) + ink(brush(box, 0.4), 1.8, 0.95)
      + wash(rim, '#5a2a6a', 0.3, 0) + ink(brush(rim, 0.3), 1.2, 0.85)
      + wash(cushion, '#a8448a', 0.4, 1, 0.4) + '<path d="M30 47 Q50 43 70 47" stroke="#e8a0d0" stroke-width="1.4" fill="none" opacity=".8"/>' + ink(brush(cushion, 0.3), 1.3, 0.9)
      + '<path d="M44 66 L56 66 L56 72 L44 72 Z" fill="#e0a92e" stroke="' + INK + '" stroke-width="1"/><circle cx="50" cy="69" r="1.2" fill="' + INK + '"/>';
    return '<svg viewBox="0 0 100 80" style="overflow:visible">' + art + '</svg>';
  },

  /** Prized: a party blower, 140 by 40 units, rolled out to the right from its mouthpiece; striped paper with a feather tip. */
  storyPartyHorn(color = '#ff5c8a') {
    const tube = band(Array.from({ length: 14 }, (_, k) => [20 + k * 8.4, 20 + Math.sin(k * 0.9) * 2]), 6, 6);
    let art = wash(polyPts([[2, 14], [22, 12], [22, 28], [2, 26]], 4), '#ffd23f', 0.3, 0) + ink(brush(polyPts([[2, 14], [22, 12], [22, 28], [2, 26]], 4), 0.2), 1.4, 0.9)
      + wash(tube, color, 0.5, 1, 0.4);
    for (let k = 1; k < 14; k += 2) art += '<path d="M' + r1(20 + k * 8.4) + ' ' + r1(14 + Math.sin(k * 0.9) * 2) + ' l3 12" stroke="#fff3b0" stroke-width="3" opacity=".85"/>';
    art += ink(brush(tube, 0.4), 1.6, 0.9) + '<path d="M131 18 q8 -10 6 -16 M133 22 q10 0 6 10" stroke="#5cc8ff" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 140 40" style="overflow:visible">' + art + '</svg>';
  },

  /** Prized: a curly paper streamer, 30 by 140 units, hanging in loose loops. */
  storyStreamer(color = '#5c8dff') {
    const mid = Array.from({ length: 24 }, (_, k) => [15 + Math.sin(k * 0.9) * 10, k * 6]);
    const strip = mid.map(([x, y]) => [x - 2.6, y]).concat(mid.slice().reverse().map(([x, y]) => [x + 2.6, y]));
    return '<svg viewBox="0 0 30 140" style="overflow:visible">' + wash(strip, color, 0.3, 0) + ink(brush(mid, 0.4, false), 1.1, 0.8) + '</svg>';
  },

  /** Remarkable: a newspaper's front page, 200 by 150 units: masthead, a headline (the text given), columns of print and a little picture box. */
  storyNewspaper(headline = 'REMARKABLE ROLL!') {
    const sheet = polyPts([[4, 6], [196, 2], [198, 146], [2, 148]], 12);
    let art = wash(sheet, '#f4ecd8', 1, 1, 0.4) + '<path d="M10 30 L190 28" stroke="' + INK + '" stroke-width="1.6" opacity=".8"/><path d="M10 34 L190 32" stroke="' + INK + '" stroke-width=".7" opacity=".6"/>'
      + '<text x="100" y="24" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-weight="700" font-size="16" fill="' + INK + '">The Daily Roll</text>'
      + '<text x="100" y="56" text-anchor="middle" font-family="Georgia, serif" font-weight="900" font-size="19" fill="' + INK + '">' + headline + '</text>';
    const pic = boxPts(112, 66, 188, 116, 8);
    art += wash(pic, '#c8c0b0', 0.3, 0) + '<circle cx="150" cy="86" r="10" fill="#fbf3dc" stroke="' + INK + '" stroke-width="1"/><path d="M118 112 Q150 90 184 112" stroke="' + INK + '" stroke-width="1" fill="#8a8478"/>' + ink(brush(pic, 0.3), 1.2, 0.85);
    for (let col = 0; col < 2; col++) {
      for (let row = 0; row < 11; row++) {
        const x0 = 12 + col * 48, y = 70 + row * 6.4, len = row === 10 ? 20 : 40 - between(0, 6);
        art += '<path d="M' + x0 + ' ' + r1(y) + ' L' + r1(x0 + len) + ' ' + r1(y + between(-0.4, 0.4)) + '" stroke="' + INK + '" stroke-width="1.6" opacity=".45"/>';
      }
    }
    for (let row = 0; row < 4; row++) art += '<path d="M112 ' + (124 + row * 6) + ' L' + r1(188 - between(0, 8)) + ' ' + (124 + row * 6) + '" stroke="' + INK + '" stroke-width="1.6" opacity=".45"/>';
    art += hatch(170, 132, 4, 10, INK, 0.25) + ink(brush(sheet, 0.6), 1.8, 0.9);
    return '<svg viewBox="0 0 200 150" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Dazzling: a disco dance floor seen from the front, w by h units: three rows of tiles getting
   * bigger towards us, each tile (class "tile" with a --k delay) washed in a party colour and inked.
   */
  storyDanceFloor(w, h) {
    const cols = ['#ff6bd6', '#5cc8ff', '#ffd23f', '#9dff7a', '#c58bff', '#ff9f40'];
    let art = '';
    const rows = [[0, 0.28, 10], [0.28, 0.6, 8], [0.6, 1, 6]];
    rows.forEach(([y0, y1, n], r) => {
      for (let k = 0; k < n; k++) {
        const x0 = k / n * w, x1 = (k + 1) / n * w, pts = boxPts(x0 + 3, y0 * h + 3, x1 - 3, y1 * h - 3, 16);
        art += '<g class="tile" style="--k:' + ((k * 3 + r * 5) % 6) + '">' + wash(pts, cols[(k + r * 2) % 6], 1, 0) + '</g>' + ink(brush(pts, 0.8), 1.6, 0.6);
      }
    });
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" style="overflow:visible">' + art + '</svg>';
  },

  /** Exceptional: a painted glass jar with a cork, 60 by 80 units: pale glass, a shine, a label. */
  storyJar() {
    const jar = pathPoints('M14 16 L46 16 C54 22 56 34 56 50 C56 70 50 78 30 78 C10 78 4 70 4 50 C4 34 6 22 14 16 Z', 5), cork = boxPts(16, 4, 44, 16, 6);
    return '<svg viewBox="0 0 60 80" style="overflow:visible">' + wash(jar, '#dff2ff', 0.6, 1, 0.3).replace(/<path/g, '<path opacity=".55"') + ink(brush(jar, 0.4), 1.8, 0.9)
      + '<path d="M12 30 Q10 50 14 66" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>'
      + wash(cork, '#b07a4a', 0.3, 0) + hatch(20, 6, 6, 6, INK, 0.35) + ink(brush(cork, 0.3), 1.4, 0.9)
      + wash(boxPts(18, 44, 42, 58, 6), '#fbf3dc', 0.3, 0) + '<text x="30" y="54" text-anchor="middle" font-family="Georgia, serif" font-size="7" fill="' + INK + '">BUG</text></svg>';
  },

  /** Epic: a film clapperboard, 120 by 100 units: a slate with chalk writing, and the striped clapper (class "clap") hinged at the left. */
  storyClapper(take = 1) {
    const slate = boxPts(6, 34, 114, 96, 10), arm = boxPts(6, 18, 114, 32, 10);
    const stripes = k => '<path d="M' + (14 + k * 20) + ' 34 L' + (24 + k * 20) + ' 34 L' + (18 + k * 20) + ' 18 L' + (8 + k * 20) + ' 18 Z" fill="#f4ecd8"/>';
    let art = wash(slate, '#2a2830', 0.5, 1, 0.4) + ink(brush(slate, 0.4), 2, 0.95)
      + '<path d="M10 52 L110 52 M10 74 L110 74 M60 52 L60 96" stroke="#e8e4d8" stroke-width="1.2" opacity=".7"/>'
      + '<text x="34" y="68" text-anchor="middle" font-family="Georgia, serif" font-size="9" fill="#f4ecd8">SCENE 1</text>'
      + '<text x="86" y="68" text-anchor="middle" font-family="Georgia, serif" font-size="9" fill="#f4ecd8">TAKE ' + take + '</text>'
      + '<text x="60" y="88" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="9" fill="#f4ecd8">EPIC · dir. Luck</text>';
    art += '<g class="clap" style="transform-origin:8px 32px">' + wash(arm, '#2a2830', 0.3, 0) + [0, 1, 2, 3, 4].map(stripes).join('') + ink(brush(arm, 0.3), 1.6, 0.95) + '</g>'
      + '<circle cx="9" cy="32" r="2.6" fill="#8a8678" stroke="' + INK + '" stroke-width="1"/>';
    return '<svg viewBox="0 0 120 100" style="overflow:visible">' + art + '</svg>';
  },

  /** Scarce: a bare light bulb on a twisted flex, 40 by 120 units (the glass, class "glass", lights up). */
  storyBulb() {
    const glass = pathPoints('M20 72 C6 72 4 92 10 100 C14 106 16 108 16 112 L24 112 C24 108 26 106 30 100 C36 92 34 72 20 72 Z', 3);
    let art = '<path d="' + brush([[20, 0], [19, 20], [21, 40], [20, 62]], 0.8, false) + '" stroke="' + INK + '" stroke-width="2.2" fill="none"/>'
      + wash(boxPts(14, 60, 26, 74, 4), '#8a8678', 0.3, 0) + hatch(15, 63, 4, 5, INK, 0.5) + ink(brush(boxPts(14, 60, 26, 74, 4), 0.2), 1.3, 0.9)
      + '<g class="glass">' + wash(glass, '#fff3c8', 0.4, 1, 0.4) + '</g>'
      + '<path d="M17 104 Q14 92 18 86 Q20 92 22 86 Q26 92 23 104" stroke="#a87a1a" stroke-width="1.1" fill="none"/>'
      + '<path d="M12 84 Q12 78 16 76" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>' + ink(brush(glass, 0.3), 1.6, 0.95)
      + wash(boxPts(16, 112, 24, 118, 3), '#6a6458', 0.2, 0) + ink(brush(boxPts(16, 112, 24, 118, 3), 0.2), 1.1, 0.9);
    return '<svg viewBox="0 0 40 120" style="overflow:visible">' + art + '</svg>';
  },

  /** Remarkable: a television news camera on a tripod, 120 by 160 units, its red tally light (class "tally") on top. */
  storyNewsCamera() {
    const body = boxPts(20, 30, 92, 74, 8), lens = polyPts([[92, 38], [116, 30], [116, 76], [92, 68]], 6), hood = boxPts(30, 18, 70, 30, 6);
    let art = '';
    for (const [x2, y2] of [[22, 158], [60, 160], [98, 158]]) art += '<path d="M58 80 L' + x2 + ' ' + y2 + '" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/><path d="M58 80 L' + x2 + ' ' + y2 + '" stroke="#8a8678" stroke-width="2.6" stroke-linecap="round"/>';
    art += wash(boxPts(46, 74, 70, 86, 5), '#4a4652', 0.2, 0) + ink(brush(boxPts(46, 74, 70, 86, 5), 0.2), 1.2, 0.9)
      + wash(hood, '#3a3640', 0.3, 0) + ink(brush(hood, 0.3), 1.3, 0.9)
      + wash(body, '#5a5662', 0.5, 1, 0.4) + hatch(70, 56, 5, 12, INK, 0.35) + ink(brush(body, 0.4), 1.8, 0.95)
      + wash(lens, '#2a2830', 0.4, 0) + ink(brush(lens, 0.3), 1.6, 0.95)
      + '<ellipse cx="116" cy="53" rx="5" ry="22" fill="#1a2440" stroke="' + INK + '" stroke-width="1.4"/><path d="M114 38 Q118 46 116 52" stroke="#9ab8ff" stroke-width="1.6" fill="none" opacity=".8"/>'
      + '<text x="44" y="58" font-family="Georgia, serif" font-weight="700" font-size="11" fill="#e8e4d8">NEWS</text>'
      + '<circle class="tally" cx="36" cy="14" r="5" fill="#ff3a3a" stroke="' + INK + '" stroke-width="1.2"/>';
    return '<svg viewBox="0 0 120 160" style="overflow:visible">' + art + '</svg>';
  },

  /** Dazzling: a neon sign, 300 by 110 units: "Dazzling" written in a glowing tube (class "tube") on a dark painted board. */
  storyNeon() {
    const board = boxPts(4, 4, 296, 106, 14);
    let art = wash(board, '#2a1a3a', 0.8, 1, 0.4) + ink(brush(board, 0.5), 2.2, 0.95);
    for (const [x, y] of [[14, 14], [286, 14], [14, 96], [286, 96]]) art += '<circle cx="' + x + '" cy="' + y + '" r="3" fill="#8a8678" stroke="' + INK + '" stroke-width="1"/>';
    const word = '<text x="150" y="74" text-anchor="middle" font-family="\'Brush Script MT\', \'Segoe Script\', cursive" font-style="italic" font-size="62" fill="none"';
    art += word + ' stroke="#ff6bd6" stroke-width="9" opacity=".35">Dazzling</text>'
      + '<g class="tube">' + word + ' stroke="#ffd6f4" stroke-width="3.6">Dazzling</text>' + word + ' stroke="#ff6bd6" stroke-width="1.4">Dazzling</text></g>';
    for (const [x, c] of [[40, '#5cc8ff'], [260, '#ffd23f']]) art += '<path class="tube" d="' + brush(blob(x, 30, 7, 10, 1, 0.05), 0.2) + '" fill="none" stroke="' + c + '" stroke-width="2.4"/>';
    return '<svg viewBox="0 0 300 110" style="overflow:visible">' + art + '</svg>';
  },

  /** Dazzling: party bunting, w by 60 units: a sagging inked string with painted pennants in party colours. */
  storyBunting(w) {
    const n = Math.max(6, Math.round(w / 60)), sag = 26, y = x => 6 + sag * Math.sin(x / w * Math.PI);
    let art = '<path d="' + brush(Array.from({ length: 21 }, (_, k) => [k / 20 * w, y(k / 20 * w)]), 0.6, false) + '" stroke="' + INK + '" stroke-width="1.6" fill="none"/>';
    const cols = ['#ff6bd6', '#5cc8ff', '#ffd23f', '#9dff7a', '#c58bff', '#ff9f40'];
    for (let k = 0; k < n; k++) {
      const x0 = (k + 0.15) / n * w, x1 = (k + 0.85) / n * w, xm = (x0 + x1) / 2, flag = polyPts([[x0, y(x0)], [x1, y(x1)], [xm, y(xm) + 28]], 5);
      art += '<g class="flag" style="--k:' + k + ';transform-origin:' + r1(xm) + 'px ' + r1(y(xm)) + 'px">' + wash(flag, cols[k % 6], 0.4, 0) + ink(brush(flag, 0.3), 1.1, 0.85) + '</g>';
    }
    return '<svg viewBox="0 0 ' + w + ' 60" style="overflow:visible">' + art + '</svg>';
  },

  /** Rare: a small cut gem in any colour, 40 by 36 units: a crown of pale facets over a deeper pavilion, inked, with a glint. */
  storyCutGem(color = '#e8485a', light = '#ffd0d6', deep = '#8a1a2a') {
    const F = [[[8, 2], [32, 2], [26, 11], [14, 11], light], [[8, 2], [14, 11], [0, 12], color], [[32, 2], [40, 12], [26, 11], color],
      [[0, 12], [14, 11], [20, 35], deep], [[14, 11], [26, 11], [20, 35], color], [[26, 11], [40, 12], [20, 35], deep]];
    let art = '';
    for (const f of F) { const col = f.pop(); art += wash(polyPts(f, 3), col, 0.2, 0) + ink(brush(polyPts(f, 3), 0.15), 0.7, 0.7); }
    return '<svg viewBox="0 0 40 36" style="overflow:visible">' + art + ink(brush(polyPts([[8, 2], [32, 2], [40, 12], [20, 35], [0, 12]], 4), 0.2), 1.5, 0.95)
      + '<path d="M11 5 L16 5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';
  },

  /** Prized: a gold medal on a striped ribbon, 60 by 120 units, the ribbon looped from the top. */
  storyMedal() {
    let art = '';
    for (const [k, c] of [[-1, '#2a5ac4'], [1, '#c4203a']]) {
      const strap = polyPts([[30 + k * 22, 0], [30 + k * 8, 0], [30 + k * 2, 70], [30 + k * 14, 70]], 8);
      art += wash(strap, c, 0.4, 1, 0.4) + '<path d="M' + (30 + k * 15) + ' 2 L' + (30 + k * 8) + ' 68" stroke="#fbf3dc" stroke-width="3" opacity=".8"/>' + ink(brush(strap, 0.3), 1.3, 0.9);
    }
    const disc = blob(30, 90, 24, 18, 1, 0.02), inner = blob(30, 90, 16, 14, 1, 0.02);
    art += wash(boxPts(22, 66, 38, 74, 4), '#c99a42', 0.2, 0) + ink(brush(boxPts(22, 66, 38, 74, 4), 0.2), 1.2, 0.9)
      + wash(disc, '#e0a92e', 0.4, 1, 0.45) + hatch(40, 96, 4, 10, INK, 0.35) + ink(brush(disc, 0.3), 1.8, 0.95)
      + wash(inner, '#ffd86b', 0.3, 0) + ink(brush(inner, 0.2), 1, 0.7)
      + '<path d="' + brush(polyPts([[30, 79], [33, 87], [41, 87], [35, 92], [37, 100], [30, 95], [23, 100], [25, 92], [19, 87], [27, 87]], 3), 0.2) + '" fill="#fff3b0" stroke="' + INK + '" stroke-width="1"/>'
      + '<path d="M16 80 Q20 72 28 70" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/>';
    return '<svg viewBox="0 0 60 120" style="overflow:visible">' + art + '</svg>';
  },

  /** Remarkable: a reporter's hand holding out a microphone, 140 by 60 units, the mic head at the right. */
  storyMic() {
    const sleeve = polyPts([[0, 18], [40, 14], [42, 46], [0, 50]], 8), hand = blob(52, 32, 14, 10, 0.85, 0.12);
    const handle = polyPts([[56, 26], [104, 24], [106, 34], [56, 38]], 8), head = blob(118, 28, 16, 14, 1, 0.04);
    let art = wash(sleeve, '#3a4a6a', 0.6, 1, 0.4) + hatch(10, 30, 4, 12, INK, 0.35) + ink(brush(sleeve, 0.4), 1.6, 0.9)
      + wash(handle, '#2a2830', 0.3, 0) + ink(brush(handle, 0.3), 1.4, 0.95)
      + wash(boxPts(78, 20, 100, 40, 5), '#c8301e', 0.3, 0) + '<text x="89" y="34" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="9" fill="#fff8e8">TV</text>'
      + wash(hand, '#f0c8a0', 0.4, 1, 0.4) + ink(brush(hand, 0.3), 1.5, 0.9) + '<path d="M46 26 Q52 22 60 26 M46 32 Q53 29 60 32" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".6"/>'
      + wash(head, '#8a8678', 0.3, 0);
    for (let k = -2; k <= 2; k++) art += '<path d="M' + (108 + k * 2) + ' ' + (16 + Math.abs(k)) + ' Q' + (118 + k * 4) + ' 28 ' + (108 + k * 2) + ' ' + (40 - Math.abs(k)) + '" stroke="' + INK + '" stroke-width=".7" fill="none" opacity=".5"/>';
    return '<svg viewBox="0 0 140 60" style="overflow:visible">' + art + ink(brush(head, 0.3), 1.8, 0.95) + '<circle cx="112" cy="21" r="3" fill="#fff" opacity=".7"/></svg>';
  },

  /** Dazzling: a record player, 160 by 110 units: a wooden case, a black record (class "vinyl") with a red label, and the tone arm. */
  storyTurntable() {
    const box = boxPts(4, 40, 156, 104, 12), top = polyPts([[4, 40], [156, 40], [146, 20], [14, 20]], 10);
    let art = wash(box, '#8a5a32', 0.5, 1, 0.4) + hatch(120, 70, 6, 18, INK, 0.35) + ink(brush(box, 0.4), 2, 0.95)
      + wash(top, '#b07a4a', 0.4, 0) + ink(brush(top, 0.3), 1.6, 0.9);
    for (const x of [24, 136]) art += '<circle cx="' + x + '" cy="80" r="6" fill="#e0a92e" stroke="' + INK + '" stroke-width="1.2"/>';
    let rec = '<ellipse cx="70" cy="30" rx="50" ry="14" fill="#1a1820" stroke="' + INK + '" stroke-width="1.6"/>';
    for (const r of [42, 34, 26]) rec += '<ellipse cx="70" cy="30" rx="' + r + '" ry="' + r1(r * 0.28) + '" fill="none" stroke="#4a4652" stroke-width=".8"/>';
    rec += '<ellipse cx="70" cy="30" rx="14" ry="4" fill="#c8301e"/><path d="M40 24 Q60 20 76 22" stroke="#9a96b0" stroke-width="1.4" fill="none" opacity=".7"/>';
    art += '<g class="vinyl" style="transform-origin:70px 30px">' + rec + '</g>'
      + '<path d="M140 18 L134 26 L96 32" stroke="' + INK + '" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M140 18 L134 26 L96 32" stroke="#c8c4b8" stroke-width="2" fill="none" stroke-linecap="round"/>'
      + '<circle cx="140" cy="18" r="5" fill="#8a8678" stroke="' + INK + '" stroke-width="1.2"/>';
    return '<svg viewBox="0 0 160 110" style="overflow:visible">' + art + '</svg>';
  },

  /** Exceptional: a rubber duck, 70 by 60 units, the debugger's best friend: yellow, an orange beak, a shine. */
  storyDuck() {
    const body = pathPoints('M8 38 C8 26 22 24 34 28 C40 20 36 6 50 4 C62 2 68 14 62 24 C60 28 58 30 62 34 C68 44 60 56 38 56 C20 56 8 50 8 38 Z', 5);
    const wing = pathPoints('M22 36 C30 32 40 34 44 40 C36 46 28 46 22 36 Z', 4), beak = polyPts([[60, 14], [72, 16], [62, 22]], 3);
    return '<svg viewBox="0 0 70 60" style="overflow:visible">' + wash(body, '#ffd23f', 0.5, 1, 0.4) + hatch(40, 48, 4, 10, INK, 0.3) + ink(brush(body, 0.3), 1.8, 0.95)
      + wash(wing, '#f0b81a', 0.3, 0) + ink(brush(wing, 0.2), 1.2, 0.85) + wash(beak, '#ff8a2a', 0.2, 0) + ink(brush(beak, 0.2), 1.2, 0.9)
      + '<circle cx="54" cy="12" r="2.2" fill="' + INK + '"/><circle cx="54.6" cy="11.4" r=".7" fill="#fff"/><path d="M14 34 Q16 28 22 28" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/></svg>';
  },

  /** Majestic: a royal proclamation, 160 by 200 units: a parchment unrolled between two wooden rods, lettered, with a wax seal. */
  storyScroll(lines = ['Hear ye, hear ye!', 'By royal decree,', 'this roll is', 'MAJESTIC']) {
    const sheet = polyPts([[16, 14], [144, 14], [146, 186], [14, 186]], 14);
    let art = wash(sheet, '#f0e0b8', 1.2, 1, 0.4) + hatch(120, 160, 5, 16, '#8a6a3a', 0.3) + ink(brush(sheet, 0.6), 1.6, 0.85);
    lines.forEach((t, i) => { art += '<text x="80" y="' + (52 + i * 30) + '" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-weight="' + (i === lines.length - 1 ? 900 : 400)
      + '" font-size="' + (i === lines.length - 1 ? 22 : 14) + '" fill="' + (i === lines.length - 1 ? '#6a1030' : INK) + '">' + t + '</text>'; });
    const seal = blob(118, 166, 13, 12, 1, 0.12);
    art += wash(seal, '#a8182a', 0.4, 1, 0.4) + ink(brush(seal, 0.3), 1.4, 0.9) + '<text x="118" y="171" text-anchor="middle" font-family="Georgia, serif" font-size="13" fill="#ffd0c0">♛</text>';
    for (const y of [12, 188]) art += wash(boxPts(4, y - 6, 156, y + 6, 10), '#7a4a22', 0.3, 0) + ink(brush(boxPts(4, y - 6, 156, y + 6, 10), 0.3), 1.6, 0.95)
      + '<circle cx="4" cy="' + y + '" r="6" fill="#e0a92e" stroke="' + INK + '" stroke-width="1.2"/><circle cx="156" cy="' + y + '" r="6" fill="#e0a92e" stroke="' + INK + '" stroke-width="1.2"/>';
    return '<svg viewBox="0 0 160 200" style="overflow:visible">' + art + '</svg>';
  },

  /** Epic: an old film projector, 160 by 120 units, two reels on top (class "reel", turning) and a lens at the right. */
  storyProjector() {
    const body = boxPts(20, 56, 130, 106, 10), lens = polyPts([[130, 70], [154, 64], [154, 96], [130, 90]], 6);
    const reel = (x, y, r) => { let g = '<circle cx="0" cy="0" r="' + r + '" fill="#4a4652" stroke="' + INK + '" stroke-width="1.8"/><circle r="' + r1(r * 0.25) + '" fill="#c8c4b8" stroke="' + INK + '" stroke-width="1"/>';
      for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * Math.PI; g += '<circle cx="' + r1(Math.cos(a) * r * 0.6) + '" cy="' + r1(Math.sin(a) * r * 0.6) + '" r="' + r1(r * 0.2) + '" fill="#1a1820"/>'; }
      return '<g transform="translate(' + x + ' ' + y + ')"><g class="reel">' + g + '</g></g>'; };
    let art = '<path d="M60 56 L50 40 M100 56 L108 34" stroke="' + INK + '" stroke-width="3"/>' + reel(46, 30, 24) + reel(106, 26, 20)
      + '<path d="M30 36 L70 92 M122 30 L92 92" stroke="#2a2830" stroke-width="1.6" fill="none" opacity=".7"/>'
      + wash(body, '#5a5662', 0.5, 1, 0.4) + hatch(96, 84, 5, 14, INK, 0.35) + ink(brush(body, 0.4), 2, 0.95)
      + wash(lens, '#2a2830', 0.3, 0) + ink(brush(lens, 0.3), 1.6, 0.95) + '<ellipse cx="154" cy="80" rx="4" ry="16" fill="#fff3c8" stroke="' + INK + '" stroke-width="1.2"/>'
      + '<path d="M30 112 L40 106 M120 112 L110 106" stroke="' + INK + '" stroke-width="4" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 160 120" style="overflow:visible">' + art + '</svg>';
  },

  /** Exceptional: a sticking plaster, 90 by 34 units: a pale strip with a padded middle and air holes. */
  storyPlaster() {
    const strip = boxPts(2, 4, 88, 30, 12), pad = boxPts(30, 7, 60, 27, 6);
    let art = wash(strip, '#f0c8a0', 0.6, 1, 0.4) + ink(brush(strip, 0.4), 1.6, 0.9) + wash(pad, '#fbe8d8', 0.3, 0) + ink(brush(pad, 0.3), 1, 0.7);
    for (const x of [10, 18, 70, 78]) for (const y of [12, 22]) art += '<circle cx="' + x + '" cy="' + y + '" r="1.2" fill="#c8987a"/>';
    return '<svg viewBox="0 0 90 34" style="overflow:visible">' + art + '</svg>';
  },

  // ---------- Heroic: the comic-book city, the villain and the punch ----------

  /**
   * Heroic: a night city skyline, w by h units, sitting on the bottom edge: a back row of pale
   * towers and a front row of darker ones, each inked, with rooftop water tanks and aerials, and
   * windows in rows. About one window in three is lit; some of those (class "win", with a --k
   * delay) flicker on and off as the city watches.
   */
  storySkyline(w, h) {
    let back = '', front = '';
    const row = (y0, maxH, cols, lit, farRow) => {
      let out = '', x = between(-20, 0);
      while (x < w) {
        const bw = between(46, 96), bh = maxH * between(0.45, 1), top = h - bh, pts = boxPts(x, top, x + bw, h + 4, 14);
        out += wash(pts, pickA(cols), 0.8, 1, 0.3) + ink(brush(pts, 0.5), farRow ? 1.2 : 1.8, farRow ? 0.5 : 0.85);
        if (!farRow) out += hatch(x + bw * 0.62, top + 14, 3, 14, INK, 0.3);
        // Rooftops: a water tank on legs, an aerial, or a stepped crown.
        const roof = Math.random();
        if (roof < 0.25) {
          const cx = x + bw * between(0.3, 0.7), tank = boxPts(cx - 9, top - 26, cx + 9, top - 10, 6);
          out += '<path d="M' + r1(cx - 7) + ' ' + r1(top) + ' L' + r1(cx - 6) + ' ' + r1(top - 10) + ' M' + r1(cx + 7) + ' ' + r1(top) + ' L' + r1(cx + 6) + ' ' + r1(top - 10) + '" stroke="' + INK + '" stroke-width="1.6"/>'
            + wash(tank, '#6a5a7a', 0.3, 0) + '<path d="M' + r1(cx - 10) + ' ' + r1(top - 26) + ' L' + r1(cx) + ' ' + r1(top - 33) + ' L' + r1(cx + 10) + ' ' + r1(top - 26) + '" fill="#4a3a5a" stroke="' + INK + '" stroke-width="1.3"/>'
            + ink(brush(tank, 0.3), 1.3, 0.85);
        } else if (roof < 0.5) {
          const cx = x + bw * between(0.2, 0.8);
          out += '<path d="M' + r1(cx) + ' ' + r1(top) + ' L' + r1(cx) + ' ' + r1(top - between(20, 44)) + '" stroke="' + INK + '" stroke-width="1.8"/>'
            + '<circle class="win" style="--k:' + between(0, 2).toFixed(2) + '" cx="' + r1(cx) + '" cy="' + r1(top - 44) + '" r="2.6" fill="#ff5c5c"/>';
        } else if (roof < 0.7) {
          const step = boxPts(x + bw * 0.2, top - 14, x + bw * 0.8, top + 2, 8);
          out += wash(step, pickA(cols), 0.3, 0) + ink(brush(step, 0.3), 1.2, 0.7);
        }
        // Windows: rows and columns, a third of them lit.
        for (let wy = top + 12; wy < h - 14; wy += 18) {
          for (let wx = x + 8; wx < x + bw - 12; wx += 14) {
            if (Math.random() > lit) continue;
            const flick = Math.random() < 0.25;
            out += '<rect' + (flick ? ' class="win" style="--k:' + between(0, 3).toFixed(2) + '"' : '') + ' x="' + r1(wx) + '" y="' + r1(wy) + '" width="7" height="9" fill="' + pickA(['#ffe27a', '#fff3b0', '#ffd23f']) + '" opacity="' + (farRow ? 0.55 : 0.95) + '"/>';
          }
        }
        x += bw + between(-6, 8);
      }
      return out;
    };
    back = row(0, h * 0.95, ['#5a4a7a', '#6a5a8a', '#4e4270'], 0.22, true);
    front = row(0, h * 0.62, ['#2e2444', '#3a2e52', '#261e3a'], 0.32, false);
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMax slice" style="overflow:visible">' + back + front + '</svg>';
  },

  /** Heroic: a hero's gloved fist punching to the right, 170 by 100 units: a blue sleeve cuff, a red glove, knuckles, a thumb and speed lines behind. */
  storyFist(glove = '#d8303a', cuff = '#2a5ac4') {
    const sleeve = polyPts([[0, 30], [46, 26], [50, 74], [0, 72]], 8), band = polyPts([[40, 22], [62, 20], [66, 80], [42, 78]], 6);
    const fist = pathPoints('M60 24 C80 8 120 6 146 14 C164 20 168 40 164 58 C160 78 140 90 110 88 C90 88 70 84 62 76 Z', 5);
    const thumb = pathPoints('M84 70 C96 58 120 56 134 64 C138 70 132 78 118 80 C104 82 90 80 84 70 Z', 4);
    let art = '';
    for (const [y, len] of [[30, 60], [46, 80], [62, 70], [78, 50]]) art += '<path d="M' + (-len - 20) + ' ' + y + ' L-14 ' + y + '" stroke="' + INK + '" stroke-width="3" stroke-linecap="round" opacity=".55"/>';
    art += wash(sleeve, cuff, 0.6, 1, 0.4) + hatch(10, 58, 4, 12, INK, 0.35) + ink(brush(sleeve, 0.4), 2, 0.9)
      + wash(band, '#ffd23f', 0.4, 0) + ink(brush(band, 0.3), 1.6, 0.9)
      + wash(fist, glove, 0.6, 1, 0.4) + hatch(110, 70, 5, 14, INK, 0.3)
      + '<path d="M92 22 Q100 36 96 50 M118 16 Q126 32 122 48 M142 20 Q150 34 146 50" stroke="' + INK + '" stroke-width="1.6" fill="none" opacity=".7"/>'
      + '<path d="M80 22 Q112 10 150 20" stroke="#ffb0b4" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>'
      + ink(brush(fist, 0.5), 2.2, 0.95) + wash(thumb, glove, 0.3, 0) + ink(brush(thumb, 0.3), 1.6, 0.9);
    return '<svg viewBox="0 0 170 100" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Heroic: the villain, Doctor Odds, 120 by 160 units: a round little man in a purple cape and a
   * top hat with a dice on its band, a curled moustache, a monocle, and one fist (class "shake")
   * raised and shaking.
   */
  storyVillain() {
    const cape = pathPoints('M30 60 C10 90 8 130 14 156 L106 156 C112 130 110 90 90 60 Z', 6);
    const body = blob(60, 108, 32, 12, 1.05, 0.06), head = blob(60, 58, 22, 12, 1, 0.05);
    const hat = polyPts([[42, 40], [78, 40], [74, 8], [46, 8]], 6), brim = polyPts([[32, 40], [88, 40], [86, 46], [34, 46]], 6);
    const arm = pathPoints('M86 96 C100 88 106 72 104 58', 4), fist = blob(104, 52, 8, 9, 1, 0.1);
    let art = wash(cape, '#5a1a6a', 0.8, 1, 0.4) + '<path d="M40 70 Q36 120 30 152 M80 70 Q86 120 90 152" stroke="#8a3a9a" stroke-width="2" fill="none" opacity=".6"/>' + ink(brush(cape, 0.6), 2, 0.9)
      + '<path d="M48 136 L44 156 M72 136 L76 156" stroke="' + INK + '" stroke-width="6" stroke-linecap="round"/>'
      + wash(body, '#3a3a52', 0.6, 1, 0.4) + hatch(70, 112, 5, 14, INK, 0.35)
      + '<path d="M60 80 L60 136" stroke="#e8e4d8" stroke-width="1.4" opacity=".6"/>' + [92, 106, 120].map(y => '<circle cx="60" cy="' + y + '" r="2" fill="#ffd23f" stroke="' + INK + '" stroke-width=".8"/>').join('')
      + ink(brush(body, 0.5), 2, 0.95)
      + '<g class="shake" style="transform-origin:86px 96px">' + ink(arm, 7, 1) + '<path d="' + arm + '" stroke="#3a3a52" stroke-width="4.5" fill="none" stroke-linecap="round"/>' + wash(fist, '#e8c8a8', 0.3, 0) + ink(brush(fist, 0.3), 1.6, 0.95) + '</g>'
      + '<path d="M34 96 C22 104 20 116 26 124" stroke="' + INK + '" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M34 96 C22 104 20 116 26 124" stroke="#3a3a52" stroke-width="4.5" fill="none" stroke-linecap="round"/>'
      + wash(head, '#ecc8a6', 0.5, 1, 0.4) + ink(brush(head, 0.4), 1.8, 0.95)
      + '<path d="M44 50 L56 55 M76 50 L64 55" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>'
      + '<circle cx="52" cy="59" r="2.2" fill="' + INK + '"/><circle cx="68" cy="59" r="6" fill="#dff2ff" fill-opacity=".5" stroke="#c8a040" stroke-width="1.6"/><circle cx="68" cy="59" r="2.2" fill="' + INK + '"/>'
      + '<path d="M74 63 Q80 74 78 84" stroke="#c8a040" stroke-width=".8" fill="none"/>'
      + '<path d="M60 68 C52 64 42 66 40 72 C44 70 50 70 52 72 M60 68 C68 64 78 66 80 72 C76 70 70 70 68 72" fill="' + INK + '" stroke="' + INK + '" stroke-width="1.4"/>'
      + '<path d="M52 76 Q60 72 68 76" stroke="' + INK + '" stroke-width="1.6" fill="none"/>'
      + wash(hat, '#221a2e', 0.4, 0) + wash(polyPts([[44, 32], [76, 32], [76, 38], [44, 38]], 4), '#8a1a2a', 0.2, 0)
      + '<rect x="55" y="29" width="10" height="10" rx="2" fill="#fbf3dc" stroke="' + INK + '" stroke-width="1"/><circle cx="58" cy="32" r="1" fill="' + INK + '"/><circle cx="62" cy="36" r="1" fill="' + INK + '"/>'
      + ink(brush(hat, 0.3), 1.6, 0.95) + wash(brim, '#221a2e', 0.3, 0) + ink(brush(brim, 0.3), 1.4, 0.95);
    return '<svg viewBox="0 0 120 160" style="overflow:visible">' + art + '</svg>';
  },

  /** Heroic: the hero's emblem, 100 by 110 units: a shield in the given colour with a gold rim and a star. */
  storyEmblem(color = '#c4203a') {
    const shield = pathPoints('M50 4 C66 12 82 12 96 10 C98 50 86 86 50 106 C14 86 2 50 4 10 C18 12 34 12 50 4 Z', 5);
    const inner = pathPoints('M50 14 C64 20 76 20 86 19 C86 50 76 78 50 94 C24 78 14 50 14 19 C24 20 36 20 50 14 Z', 5);
    const star = polyPts([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const a = i / 10 * 2 * Math.PI - Math.PI / 2, r = i % 2 ? 11 : 26; return [50 + Math.cos(a) * r, 54 + Math.sin(a) * r]; }), 2);
    return '<svg viewBox="0 0 100 110" style="overflow:visible">' + wash(shield, '#e0a92e', 0.6, 1, 0.4) + ink(brush(shield, 0.5), 2.4, 0.95)
      + wash(inner, color, 0.5, 1, 0.4) + hatch(62, 70, 4, 14, INK, 0.35) + ink(brush(inner, 0.4), 1.4, 0.8)
      + wash(star, '#fff3b0', 0.3, 0) + ink(brush(star, 0.2), 1.6, 0.95)
      + '<path d="M22 24 Q24 50 34 70" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".45"/></svg>';
  },

  /** A comic speech bubble, 220 by 120 units: a white, inked balloon with its tail at the bottom left (or right, if flip). */
  storySpeech(flip = false) {
    const pts = [];
    for (let k = 0; k < 28; k++) { const a = k / 28 * 2 * Math.PI; pts.push([110 + Math.cos(a) * 104, 50 + Math.sin(a) * 44]); }
    const tail = flip ? polyPts([[150, 80], [176, 118], [130, 86]], 3) : polyPts([[70, 80], [44, 118], [90, 86]], 3);
    return '<svg viewBox="0 0 220 120" style="overflow:visible">' + wash(tail, '#fbf6ea', 0.2, 0) + ink(brush(tail, 0.2), 2.2, 0.95)
      + wash(pts, '#fbf6ea', 0.8, 1, 0.3) + ink(brush(pts, 0.8), 2.4, 0.95) + '</svg>';
  },

  // ---------- Storied: a pop-up book ----------

  /**
   * Storied: a pop-up castle cut from card, 160 by 130 units: a gatehouse and two towers with
   * pennants, its paper edges inked, a fold line along the bottom (it stands up from the page).
   */
  storyPopCastle() {
    const wall = polyPts([[20, 126], [20, 62], [34, 62], [34, 54], [46, 54], [46, 62], [60, 62], [60, 54], [72, 54], [72, 62], [88, 62], [88, 54], [100, 54], [100, 62], [114, 62], [114, 54], [126, 54], [126, 62], [140, 62], [140, 126]], 6);
    const tower = x => polyPts([[x - 14, 126], [x - 14, 40], [x + 14, 40], [x + 14, 126]], 6), roof = x => polyPts([[x - 19, 42], [x, 6], [x + 19, 42]], 5);
    const gate = pathPoints('M64 126 L64 96 C64 82 96 82 96 96 L96 126 Z', 4);
    let art = '<path d="M4 127 L156 127" stroke="' + INK + '" stroke-width="1.2" stroke-dasharray="4 3" opacity=".6"/>';
    for (const x of [26, 134]) {
      art += wash(tower(x), '#e8dcc0', 0.6, 1, 0.3) + hatch(x + 2, 70, 3, 14, INK, 0.3) + ink(brush(tower(x), 0.4), 1.6, 0.9)
        + wash(roof(x), '#a8344a', 0.5, 1, 0.3) + ink(brush(roof(x), 0.3), 1.5, 0.9)
        + '<path d="M' + x + ' 6 L' + x + ' -10" stroke="' + INK + '" stroke-width="1.2"/><path class="pennant" style="transform-origin:' + x + 'px -10px" d="M' + x + ' -10 L' + (x + 16) + ' -6 L' + x + ' -2 Z" fill="#ffd23f" stroke="' + INK + '" stroke-width="1"/>'
        + '<path d="M' + (x - 4) + ' 62 L' + (x - 4) + ' 74 L' + (x + 4) + ' 74 L' + (x + 4) + ' 62 Z" fill="#3a2e44" stroke="' + INK + '" stroke-width="1"/>';
    }
    art += wash(wall, '#f1e6cc', 0.6, 1, 0.3) + hatch(110, 90, 4, 16, INK, 0.25) + ink(brush(wall, 0.4), 1.8, 0.9)
      + wash(gate, '#5a3a24', 0.3, 0) + '<path d="M70 126 L70 92 M80 126 L80 86 M90 126 L90 92" stroke="#2a1a10" stroke-width="1.4"/>' + ink(brush(gate, 0.3), 1.6, 0.95)
      + '<path d="M40 80 L40 92 M120 80 L120 92" stroke="#3a2e44" stroke-width="5" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 160 130" style="overflow:visible">' + art + '</svg>';
  },

  /** Storied: a pop-up tree cut from card, 70 by 110 units: a round painted crown on a trunk, with a fold line at its foot. */
  storyPopTree(color = '#5a9a4a') {
    const crown = blob(35, 40, 30, 12, 1, 0.16), trunk = polyPts([[30, 108], [31, 62], [39, 62], [40, 108]], 4);
    return '<svg viewBox="0 0 70 110" style="overflow:visible"><path d="M2 109 L68 109" stroke="' + INK + '" stroke-width="1" stroke-dasharray="4 3" opacity=".6"/>'
      + wash(trunk, '#7a5434', 0.3, 0) + ink(brush(trunk, 0.3), 1.4, 0.9) + wash(crown, color, 1.2, 1, 0.35)
      + '<path d="M18 34 Q26 22 40 22" stroke="#c8f0a0" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5"/>' + hatch(40, 52, 4, 12, INK, 0.3)
      + ink(brush(crown, 0.8), 1.7, 0.9) + '</svg>';
  },

  /**
   * Storied: a paper knight on horseback, 130 by 110 units, flat like a cut-out: a white horse in
   * mid-gallop (its legs, class "gallop", rock), a knight in grey armour with a lance and a red
   * pennant bearing a star.
   */
  storyPaperKnight() {
    const horse = pathPoints('M22 56 C30 44 62 42 82 46 C90 36 96 26 104 24 C112 22 118 28 116 34 C112 36 108 38 104 44 C102 52 98 60 90 66 C70 72 40 72 26 66 C18 64 16 60 22 56 Z', 5);
    const tail = pathPoints('M24 56 C12 54 6 62 4 74 C12 68 18 66 24 62 Z', 4);
    const knight = polyPts([[52, 46], [50, 20], [56, 12], [64, 12], [68, 20], [66, 46]], 5), helm = blob(60, 10, 8, 10, 1.1, 0.05);
    const leg = (x, a) => '<path d="M' + x + ' 64 L' + r1(x + a) + ' 86 L' + r1(x + a * 1.4) + ' 100" stroke="' + INK + '" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M' + x + ' 64 L' + r1(x + a) + ' 86 L' + r1(x + a * 1.4) + ' 100" stroke="#fbf6ea" stroke-width="3.4" stroke-linecap="round" fill="none"/>';
    let art = '<g class="gallop" style="transform-origin:40px 64px">' + leg(34, -10) + leg(44, 8) + '</g><g class="gallop b" style="transform-origin:84px 64px">' + leg(80, 10) + leg(88, -8) + '</g>'
      + wash(tail, '#e8dcc0', 0.3, 0) + ink(brush(tail, 0.3), 1.3, 0.9)
      + wash(horse, '#fbf6ea', 0.6, 1, 0.3) + hatch(48, 60, 4, 10, INK, 0.25) + ink(brush(horse, 0.4), 1.8, 0.95)
      + '<circle cx="108" cy="30" r="1.6" fill="' + INK + '"/><path d="M96 28 Q100 20 104 24" stroke="' + INK + '" stroke-width="1.2" fill="none"/>'
      + '<path d="M50 50 Q60 58 72 50 L74 60 Q60 66 48 60 Z" fill="#a8344a" stroke="' + INK + '" stroke-width="1.2"/>'
      + wash(knight, '#a8a8b8', 0.3, 0) + ink(brush(knight, 0.3), 1.5, 0.9) + wash(helm, '#c8c8d4', 0.3, 0) + ink(brush(helm, 0.3), 1.3, 0.9)
      + '<path d="M56 9 L66 9" stroke="' + INK + '" stroke-width="1.6"/><path d="M60 2 Q54 -6 60 -10" stroke="#c4203a" stroke-width="3" fill="none" stroke-linecap="round"/>'
      + '<path d="M62 30 L128 4" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/><path d="M62 30 L128 4" stroke="#c8a060" stroke-width="1.8" stroke-linecap="round"/>'
      + '<path class="pennant" style="transform-origin:116px 9px" d="M116 9 L132 18 L118 22 Z" fill="#c4203a" stroke="' + INK + '" stroke-width="1"/>';
    return '<svg viewBox="0 0 130 110" style="overflow:visible">' + art + '</svg>';
  },

  /** Storied: an illuminated capital letter, 80 by 80 units: a gold letter on a painted blue square, with vines and little leaves curling round it. */
  storyDropCap(letter = 'O') {
    const sq = boxPts(4, 4, 76, 76, 10);
    let art = wash(sq, '#2a4a8a', 0.6, 1, 0.4) + ink(brush(sq, 0.5), 2, 0.95) + wash(boxPts(9, 9, 71, 71, 10), '#3a5aa0', 0.4, 0);
    const vine = [];
    for (let k = 0; k <= 30; k++) { const a = k / 30 * 2 * Math.PI; vine.push([40 + Math.cos(a) * (28 + Math.sin(a * 5) * 3), 40 + Math.sin(a) * (28 + Math.sin(a * 5) * 3)]); }
    art += '<path d="' + brush(vine, 0.4) + '" stroke="#6ab04a" stroke-width="2" fill="none"/>';
    for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * Math.PI, x = 40 + Math.cos(a) * 29, y = 40 + Math.sin(a) * 29;
      art += '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="4" ry="2" transform="rotate(' + r1(a * 180 / Math.PI + 45) + ' ' + r1(x) + ' ' + r1(y) + ')" fill="' + (k % 2 ? '#c4203a' : '#8ad06a') + '" stroke="' + INK + '" stroke-width=".7"/>'; }
    art += '<text x="40" y="56" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="46" fill="#e0a92e" stroke="' + INK + '" stroke-width="1.4">' + letter + '</text>'
      + '<text x="38" y="53" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="46" fill="#ffe9a0" opacity=".5">' + letter + '</text>'
      + [[8, 8], [72, 8], [8, 72], [72, 72]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="3.4" fill="#e0a92e" stroke="' + INK + '" stroke-width="1"/>').join('');
    return '<svg viewBox="0 0 80 80" style="overflow:visible">' + art + '</svg>';
  },

  /** Storied: a red wax seal, 70 by 70 units, pressed with a letter and a ribbon tail under it. */
  storyWaxSeal(letter = 'S') {
    const seal = blob(35, 33, 26, 16, 1, 0.1), ribbonL = polyPts([[26, 44], [16, 70], [24, 66], [30, 72], [34, 48]], 3), ribbonR = ribbonL.map(([x, y]) => [70 - x, y]);
    return '<svg viewBox="0 0 70 72" style="overflow:visible">' + wash(ribbonL, '#2a5ac4', 0.3, 0) + wash(ribbonR, '#2a5ac4', 0.3, 0) + ink(brush(ribbonL, 0.2), 1.2, 0.9) + ink(brush(ribbonR, 0.2), 1.2, 0.9)
      + wash(seal, '#a8182a', 0.8, 1, 0.4) + ink(brush(seal, 0.5), 1.8, 0.95) + '<circle cx="35" cy="33" r="17" fill="none" stroke="#6a0a18" stroke-width="1.6"/>'
      + '<path d="M24 22 Q30 16 38 17" stroke="#e86070" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>'
      + '<text x="35" y="41" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-weight="700" font-size="22" fill="#6a0a18">' + letter + '</text></svg>';
  },

  /** Storied: a folded paper bird, 60 by 40 units, its two wings (class "flapl" and "flapr") hinged on its body. */
  storyPaperBird() {
    const body = polyPts([[4, 22], [40, 18], [58, 12], [46, 24], [20, 28]], 3), wl = polyPts([[22, 22], [34, 20], [26, 2]], 3), wr = polyPts([[26, 22], [38, 20], [44, 4]], 3);
    return '<svg viewBox="0 0 60 40" style="overflow:visible"><g class="flapl" style="transform-origin:28px 21px">' + wash(wl, '#efe4c8', 0.2, 0) + ink(brush(wl, 0.2), 1.1, 0.9) + '</g>'
      + wash(body, '#fbf6ea', 0.3, 0) + '<path d="M20 24 L46 18" stroke="' + INK + '" stroke-width=".7" opacity=".5"/>' + ink(brush(body, 0.2), 1.2, 0.95)
      + '<g class="flapr" style="transform-origin:32px 20px">' + wash(wr, '#fbf6ea', 0.2, 0) + '<path d="M32 20 L42 6" stroke="' + INK + '" stroke-width=".6" opacity=".5"/>' + ink(brush(wr, 0.2), 1.1, 0.9) + '</g></svg>';
  },

  /**
   * Storied: a pop-up paper dragon, 150 by 120 units, rearing up: a green body and long neck, a
   * bat wing (class "wingup", flapping), a horned head breathing a curl of paper fire, and a fold
   * line at its feet.
   */
  storyPopDragon() {
    const body = pathPoints('M30 118 C26 96 34 78 52 72 C62 52 70 34 84 24 C92 18 104 18 110 24 C104 28 98 32 96 38 C92 50 84 64 80 80 C96 86 104 100 100 118 Z', 5);
    const head = pathPoints('M96 16 C104 6 120 6 130 12 C138 16 140 22 134 26 C126 28 114 28 106 30 C100 30 94 24 96 16 Z', 4);
    const wing = polyPts([[64, 70], [40, 30], [30, 44], [22, 30], [14, 48], [8, 40], [18, 74], [52, 82]], 4);
    const tail = pathPoints('M34 116 C18 118 6 110 4 96 C10 104 18 108 30 106 Z', 4);
    const fire = pathPoints('M136 18 C146 10 152 16 148 22 C156 20 160 28 152 32 C148 38 140 34 138 28 Z', 3);
    let art = '<path d="M4 119 L146 119" stroke="' + INK + '" stroke-width="1" stroke-dasharray="4 3" opacity=".6"/>'
      + '<g class="wingup" style="transform-origin:60px 76px">' + wash(wing, '#7ab05a', 0.4, 1, 0.3) + '<path d="M60 74 L40 32 M60 74 L22 32 M60 74 L10 42" stroke="' + INK + '" stroke-width="1" opacity=".6"/>' + ink(brush(wing, 0.3), 1.5, 0.9) + '</g>'
      + wash(tail, '#4a8a3a', 0.3, 0) + ink(brush(tail, 0.3), 1.3, 0.9)
      + wash(body, '#5a9a4a', 0.6, 1, 0.3) + hatch(64, 96, 4, 14, INK, 0.3)
      + '<path d="M60 74 Q70 90 74 116 M54 80 Q62 96 62 116" stroke="#d8e8a0" stroke-width="2" fill="none" opacity=".6"/>' + ink(brush(body, 0.4), 1.8, 0.9)
      + [[78, 30], [88, 22], [70, 42], [62, 56]].map(([x, y]) => '<path d="M' + x + ' ' + y + ' l-6 -6 l2 8 Z" fill="#c4203a" stroke="' + INK + '" stroke-width=".8"/>').join('')
      + wash(head, '#5a9a4a', 0.4, 0) + ink(brush(head, 0.3), 1.6, 0.95)
      + '<path d="M104 10 L98 0 L108 8 M112 8 L110 -2 L116 7" fill="#fbf3dc" stroke="' + INK + '" stroke-width="1"/><circle cx="116" cy="15" r="2" fill="#ffd23f" stroke="' + INK + '" stroke-width=".8"/>'
      + '<path d="M128 22 L134 24" stroke="' + INK + '" stroke-width="1"/>'
      + '<g class="paperfire">' + wash(fire, '#ff9f40', 0.3, 0) + '<path d="M140 22 C146 20 150 24 146 28" stroke="#ffe27a" stroke-width="2" fill="none"/>' + ink(brush(fire, 0.2), 1.1, 0.9) + '</g>';
    return '<svg viewBox="0 0 150 120" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Storied: a wise old owl perched on a book, 70 by 80 units: brown feathers, a pale face disc,
   * big round eyes whose lids (class "lid") blink, and little ear tufts.
   */
  storyOwl() {
    const body = pathPoints('M35 12 C54 12 62 30 60 50 C58 66 48 74 35 74 C22 74 12 66 10 50 C8 30 16 12 35 12 Z', 5);
    const face = pathPoints('M35 18 C46 18 54 24 54 34 C54 44 46 48 35 46 C24 48 16 44 16 34 C16 24 24 18 35 18 Z', 4);
    const book = boxPts(4, 72, 66, 80, 8);
    let art = wash(book, '#8a2a3a', 0.3, 0) + '<path d="M8 76 L62 76" stroke="#f1e2c4" stroke-width="1.6"/>' + ink(brush(book, 0.3), 1.4, 0.9)
      + '<path d="M18 14 L14 2 L24 12 M52 14 L56 2 L46 12" fill="#7a5434" stroke="' + INK + '" stroke-width="1.2"/>'
      + wash(body, '#8a6440', 0.6, 1, 0.35) + '<path d="M22 54 q4 4 8 0 M32 60 q4 4 8 0 M40 54 q4 4 8 0 M28 66 q4 3 8 0" stroke="#5a3e24" stroke-width="1.3" fill="none"/>' + ink(brush(body, 0.4), 1.8, 0.95)
      + wash(face, '#e8d4b0', 0.4, 0) + ink(brush(face, 0.3), 1.2, 0.8);
    for (const x of [27, 43]) art += '<circle cx="' + x + '" cy="32" r="7" fill="#ffd23f" stroke="' + INK + '" stroke-width="1.4"/><circle cx="' + x + '" cy="32" r="3.4" fill="' + INK + '"/><circle cx="' + (x - 1.4) + '" cy="30.6" r="1.1" fill="#fff"/>'
      + '<path class="lid" style="transform-origin:' + x + 'px 25px" d="M' + (x - 7.4) + ' 32 A7.4 7.4 0 0 1 ' + (x + 7.4) + ' 32 Z" fill="#8a6440" stroke="' + INK + '" stroke-width="1"/>';
    art += '<path d="M35 36 L32 42 L35 46 L38 42 Z" fill="#e0a92e" stroke="' + INK + '" stroke-width="1"/><path d="M24 72 l-3 4 M28 72 l0 5 M42 72 l0 5 M46 72 l3 4" stroke="#e0a92e" stroke-width="2" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 70 80" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Storied: one leaf of the great book, w by h units, its front painted with lines of writing and
   * a little vignette of a star over hills; it turns over the spine (see the "leaf" class).
   */
  storyLeaf(w, h) {
    const sheet = pathPoints('M2 ' + r1(h * 0.06) + ' Q' + r1(w * 0.5) + ' ' + r1(-h * 0.02) + ' ' + r1(w - 2) + ' ' + r1(h * 0.08) + ' L' + r1(w - 2) + ' ' + r1(h * 0.96) + ' Q' + r1(w * 0.5) + ' ' + r1(h * 0.9) + ' 2 ' + r1(h * 0.97) + ' Z', 8);
    let art = wash(sheet, '#f4e6c8', 1, 1, 0.35);
    for (let k = 0; k < 9; k++) { const y = h * (0.16 + k * 0.05); art += '<path d="M' + r1(w * 0.12) + ' ' + r1(y) + ' L' + r1(w * (0.82 - (k === 8 ? 0.3 : between(0, 0.08)))) + ' ' + r1(y + between(-1, 1)) + '" stroke="' + INK + '" stroke-width="2" opacity=".35"/>'; }
    const hills = [[w * 0.14, h * 0.86], [w * 0.3, h * 0.74], [w * 0.5, h * 0.8], [w * 0.7, h * 0.7], [w * 0.86, h * 0.84], [w * 0.86, h * 0.9], [w * 0.14, h * 0.9]];
    art += wash(hills, '#8ab06a', 1, 0) + ink(brush(hills, 1), 1.2, 0.6)
      + '<path d="M' + r1(w * 0.62) + ' ' + r1(h * 0.6) + ' l3 7 l7 1 l-5 5 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -5 l7 -1 Z" fill="#ffd23f" stroke="' + INK + '" stroke-width="1"/>'
      + ink(brush(sheet, 0.8), 1.6, 0.85);
    return '<svg viewBox="0 0 ' + r1(w) + ' ' + r1(h) + '" preserveAspectRatio="none" style="overflow:visible">' + art + '</svg>';
  },

  // ---------- Fabled: the fairy-tale meadow ----------

  /**
   * Fabled: a white unicorn grazing, 160 by 120 units, facing right: a long mane and tail in
   * pastel waves, a spiral gold horn (class "horn", which glows), and its head (class "graze")
   * dipping to the grass and up again.
   */
  storyUnicorn() {
    const body = pathPoints('M30 58 C34 44 58 40 84 42 C100 42 110 46 114 56 C118 68 110 78 96 80 C76 84 50 84 38 78 C28 74 26 66 30 58 Z', 5);
    const neck = pathPoints('M98 50 C104 38 112 26 122 20 C128 26 128 36 122 46 C118 54 112 60 106 62 Z', 4);
    const head = pathPoints('M118 14 C126 8 138 10 146 18 C152 24 152 32 146 34 C138 36 128 32 122 30 C116 26 114 20 118 14 Z', 4);
    const tail = pathPoints('M32 60 C16 58 8 70 10 88 C14 80 18 78 22 82 C20 74 26 68 32 68 Z', 4);
    const leg = (x, a) => '<path d="M' + x + ' 76 L' + r1(x + a) + ' 100 L' + r1(x + a) + ' 112" stroke="' + INK + '" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M' + x + ' 76 L' + r1(x + a) + ' 100 L' + r1(x + a) + ' 112" stroke="#fbf6ea" stroke-width="4.4" stroke-linecap="round" fill="none"/>'
      + '<path d="M' + r1(x + a - 3) + ' 113 L' + r1(x + a + 3) + ' 113" stroke="#c8a040" stroke-width="3" stroke-linecap="round"/>';
    let art = '<ellipse cx="74" cy="114" rx="56" ry="5" fill="#1a1230" opacity=".35"/>' + leg(40, -2) + leg(52, 3) + leg(92, 2) + leg(104, -3)
      + wash(tail, '#ffb8ea', 0.4, 1, 0.3) + '<path d="M28 64 C18 66 14 74 14 82" stroke="#b8a8ff" stroke-width="3" fill="none" stroke-linecap="round"/>' + ink(brush(tail, 0.3), 1.4, 0.9)
      + wash(body, '#fbf6ea', 0.6, 1, 0.3) + hatch(70, 74, 5, 10, INK, 0.22) + ink(brush(body, 0.4), 1.8, 0.95)
      + '<g class="graze" style="transform-origin:102px 56px">' + wash(neck, '#fbf6ea', 0.4, 0) + ink(brush(neck, 0.3), 1.6, 0.95)
      + '<path d="M100 46 C104 34 110 24 120 16 M104 50 C110 40 116 32 122 26" stroke="#c8a8ff" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M98 52 C100 42 106 32 114 24" stroke="#ffb8ea" stroke-width="3.4" fill="none" stroke-linecap="round"/>'
      + wash(head, '#fbf6ea', 0.4, 0) + ink(brush(head, 0.3), 1.6, 0.95)
      + '<circle cx="134" cy="20" r="1.8" fill="' + INK + '"/><path d="M131 17 q3 -2 6 0" stroke="' + INK + '" stroke-width=".8" fill="none"/><circle cx="146" cy="28" r=".9" fill="' + INK + '"/>'
      + '<path d="M124 12 L120 4 L128 10" fill="#fbf6ea" stroke="' + INK + '" stroke-width="1"/>'
      + '<g class="horn"><path d="M130 10 L144 -14 L136 12 Z" fill="#ffd86b" stroke="' + INK + '" stroke-width="1.2"/><path d="M132 6 L138 4 M134 0 L140 -2 M137 -6 L141 -7" stroke="#a87a1a" stroke-width="1"/></g></g>';
    return '<svg viewBox="0 0 160 120" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Fabled: a frog on a lily pad, 90 by 70 units: green, round-eyed, sitting up; a little gold
   * crown (class "fcrown", hidden until the spell) floats above its head.
   */
  storyFrog() {
    const pad = pathPoints('M45 52 C70 50 88 56 86 62 C84 68 64 70 45 69 C26 70 6 68 4 62 C2 56 20 50 45 52 Z', 5);
    const body = pathPoints('M45 22 C60 22 68 34 66 48 C64 58 54 62 45 62 C36 62 26 58 24 48 C22 34 30 22 45 22 Z', 4);
    const crown = polyPts([[34, 12], [36, 0], [41, 7], [45, -3], [49, 7], [54, 0], [56, 12]], 2);
    let art = wash(pad, '#3a7a4a', 0.5, 1, 0.3) + '<path d="M45 60 L60 54" stroke="#1a4a2a" stroke-width="1.4"/>' + ink(brush(pad, 0.4), 1.4, 0.8)
      + '<path d="M28 56 C20 58 18 62 24 64 M62 56 C70 58 72 62 66 64" stroke="' + INK + '" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M28 56 C20 58 18 62 24 64 M62 56 C70 58 72 62 66 64" stroke="#6ab04a" stroke-width="3" fill="none" stroke-linecap="round"/>'
      + wash(body, '#6ab04a', 0.5, 1, 0.3) + wash(blob(45, 48, 11, 9, 0.8, 0.05), '#d8f0a0', 0.3, 0) + ink(brush(body, 0.3), 1.6, 0.95);
    for (const x of [36, 54]) art += '<circle cx="' + x + '" cy="24" r="7" fill="#6ab04a" stroke="' + INK + '" stroke-width="1.4"/><circle cx="' + x + '" cy="24" r="4.4" fill="#fbf6ea"/><circle cx="' + (x + 1) + '" cy="24.5" r="2.4" fill="' + INK + '"/>';
    art += '<path d="M36 38 Q45 44 54 38" stroke="' + INK + '" stroke-width="1.6" fill="none"/><circle cx="34" cy="40" r="2" fill="#ff9fb0" opacity=".6"/><circle cx="56" cy="40" r="2" fill="#ff9fb0" opacity=".6"/>'
      + '<g class="fcrown">' + wash(crown, '#ffd23f', 0.2, 0) + ink(brush(crown, 0.15), 1.2, 0.95) + '<circle cx="45" cy="8" r="1.8" fill="#e8485a"/></g>';
    return '<svg viewBox="0 0 90 70" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Fabled: a pumpkin coach, 170 by 120 units, rolling right: a round orange pumpkin body with a
   * window and a curl of vine, gold trim, and four wheels (class "wheel") that turn.
   */
  storyCoach() {
    const body = pathPoints('M30 70 C24 40 46 18 84 16 C122 18 144 40 138 70 C134 90 110 98 84 98 C58 98 34 90 30 70 Z', 6);
    const win = pathPoints('M68 38 C68 30 100 30 100 38 L100 62 L68 62 Z', 4);
    const wheel = (x, y, r) => { let g = '<circle r="' + r + '" fill="none" stroke="' + INK + '" stroke-width="4"/><circle r="' + r + '" fill="none" stroke="#e0a92e" stroke-width="2"/>';
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI; g += '<path d="M' + r1(Math.cos(a) * r) + ' ' + r1(Math.sin(a) * r) + ' L' + r1(-Math.cos(a) * r) + ' ' + r1(-Math.sin(a) * r) + '" stroke="#c8902a" stroke-width="1.4"/>'; }
      return '<g transform="translate(' + x + ' ' + y + ')"><g class="wheel">' + g + '<circle r="3" fill="#e0a92e" stroke="' + INK + '"/></g></g>'; };
    let art = wheel(46, 98, 18) + wheel(124, 98, 18)
      + '<path d="M84 16 C84 8 90 2 98 4 C92 6 90 10 92 14" stroke="#3a7a2a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M96 6 C104 0 112 4 110 10" stroke="#3a7a2a" stroke-width="2" fill="none"/>'
      + wash(body, '#f08a2a', 0.6, 1, 0.35);
    for (const x of [52, 68, 100, 116]) art += '<path d="M' + x + ' 22 Q' + (x + (x < 84 ? -10 : 10)) + ' 58 ' + x + ' 94" stroke="#c8601a" stroke-width="1.6" fill="none" opacity=".8"/>';
    art += hatch(112, 70, 5, 14, INK, 0.3) + ink(brush(body, 0.5), 2, 0.95)
      + wash(win, '#ffe9a0', 0.3, 0) + '<path d="M84 32 L84 62 M68 48 L100 48" stroke="#c8902a" stroke-width="1.6"/>' + ink(brush(win, 0.3), 1.6, 0.95)
      + '<path d="M30 74 Q84 88 138 74" stroke="#e0a92e" stroke-width="3" fill="none"/>' + wheel(60, 104, 14) + wheel(110, 104, 14);
    return '<svg viewBox="0 0 170 124" style="overflow:visible">' + art + '</svg>';
  },

  /** Fabled: "The End" in a painted cartouche, 220 by 90 units: a scrolled frame with curling flourishes. */
  storyTheEnd() {
    const frame = pathPoints('M30 14 C70 6 150 6 190 14 C206 30 206 60 190 76 C150 84 70 84 30 76 C14 60 14 30 30 14 Z', 6);
    let art = wash(frame, '#f4e6c8', 1, 1, 0.35) + hatch(150, 60, 4, 12, '#8a6a3a', 0.25) + ink(brush(frame, 0.6), 2, 0.9);
    for (const k of [-1, 1]) {
      const cx = 110 + k * 100;
      art += '<path d="M' + cx + ' 45 C' + (cx + k * 16) + ' 30 ' + (cx + k * 4) + ' 14 ' + (cx - k * 6) + ' 24 C' + (cx - k * 12) + ' 32 ' + (cx + k * 2) + ' 38 ' + (cx + k * 4) + ' 30" stroke="' + INK + '" stroke-width="2" fill="none" stroke-linecap="round"/>'
        + '<path d="M' + cx + ' 45 C' + (cx + k * 16) + ' 60 ' + (cx + k * 4) + ' 76 ' + (cx - k * 6) + ' 66" stroke="' + INK + '" stroke-width="2" fill="none" stroke-linecap="round"/>';
    }
    art += '<text x="110" y="56" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-weight="700" font-size="30" fill="#6a1030">The End</text>'
      + '<path d="M60 66 Q110 74 160 66" stroke="#a8344a" stroke-width="1.4" fill="none"/>';
    return '<svg viewBox="0 0 220 90" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Fabled: a beanstalk, 120 by h units, growing from the bottom: a twisting double stem (class
   * "stem", drawn on with its path length) and big heart-shaped leaves (class "bleaf", each with a
   * --k delay so they open in turn up the stalk), with a golden egg in a little nest at the top.
   */
  storyBeanstalk(h) {
    const a = [], b = [];
    for (let k = 0; k <= 24; k++) { const y = h - k / 24 * (h - 30); a.push([60 + Math.sin(k * 0.7) * 22, y]); b.push([60 + Math.sin(k * 0.7 + 2.2) * 16, y]); }
    let art = '<path class="stem" pathLength="1" d="' + brush(a, 1, false) + '" stroke="' + INK + '" stroke-width="9" fill="none" stroke-linecap="round"/>'
      + '<path class="stem" pathLength="1" d="' + brush(a, 1, false) + '" stroke="#5aa040" stroke-width="6" fill="none" stroke-linecap="round"/>'
      + '<path class="stem" pathLength="1" d="' + brush(b, 1, false) + '" stroke="' + INK + '" stroke-width="6" fill="none" stroke-linecap="round"/>'
      + '<path class="stem" pathLength="1" d="' + brush(b, 1, false) + '" stroke="#7ac05a" stroke-width="3.6" fill="none" stroke-linecap="round"/>';
    for (let k = 2; k < 24; k += 2) {
      const [x, y] = a[k], side = k % 4 ? 1 : -1, s = 1 - k / 40;
      const leaf = pathPoints('M0 0 C' + r1(side * 10 * s) + ' ' + r1(-18 * s) + ' ' + r1(side * 34 * s) + ' ' + r1(-20 * s) + ' ' + r1(side * 40 * s) + ' ' + r1(-4 * s) + ' C' + r1(side * 38 * s) + ' ' + r1(10 * s) + ' ' + r1(side * 16 * s) + ' ' + r1(12 * s) + ' 0 0 Z', 3);
      art += '<g class="bleaf" style="--k:' + k + ';transform-origin:' + r1(x) + 'px ' + r1(y) + 'px"><g transform="translate(' + r1(x) + ' ' + r1(y) + ')">' + wash(leaf, k % 3 ? '#6ab04a' : '#5a9a3a', 0.4, 0)
        + '<path d="M0 0 L' + r1(side * 34 * s) + ' ' + r1(-6 * s) + '" stroke="#2a5a1a" stroke-width="1" opacity=".7"/>' + ink(brush(leaf, 0.3), 1.2, 0.9) + '</g></g>';
    }
    const nest = blob(a[24][0], 34, 16, 10, 0.45, 0.15);
    art += '<g class="bleaf" style="--k:26;transform-origin:' + r1(a[24][0]) + 'px 34px">' + wash(nest, '#8a6440', 0.5, 0) + hatch(a[24][0] - 12, 32, 6, 8, INK, 0.4) + ink(brush(nest, 0.4), 1.4, 0.9)
      + '<ellipse class="goldegg" cx="' + r1(a[24][0]) + '" cy="24" rx="8" ry="10.5" fill="#ffd23f" stroke="' + INK + '" stroke-width="1.4"/><path d="M' + r1(a[24][0] - 4) + ' 20 q1 -4 4 -5" stroke="#fff" stroke-width="1.6" fill="none"/></g>';
    return '<svg viewBox="0 0 120 ' + h + '" preserveAspectRatio="xMidYMax meet" style="overflow:visible">' + art + '</svg>';
  },

  /** Fabled: a dragon's dark silhouette in flight, 160 by 80 units, its wings (class "dwing") beating; it crosses the moon. */
  storyDragonShadow() {
    const body = pathPoints('M10 46 C30 40 50 44 70 42 C90 40 110 34 128 26 C136 22 144 22 150 26 C144 28 140 32 136 34 C120 42 100 52 74 54 C50 56 30 54 10 46 Z', 4);
    const wing = polyPts([[66, 44], [58, 6], [74, 20], [84, 2], [94, 22], [104, 10], [96, 42]], 3);
    return '<svg viewBox="0 0 160 80" style="overflow:visible"><g class="dwing" style="transform-origin:80px 44px">' + wash(wing, '#1a1230', 0.4, 0) + '</g>'
      + wash(body, '#1a1230', 0.4, 0) + '<path d="M10 46 C4 50 2 58 8 62" stroke="#1a1230" stroke-width="3" fill="none"/><path d="M140 22 L144 14 L146 22" fill="#1a1230"/></svg>';
  },

  /**
   * Fabled: a moon-faced clock striking midnight, 110 by 130 units: a round painted face with
   * roman hours, curled gold hands (classes "hhour" and "hmin", which sweep round to twelve), a
   * little bell on top (class "cbell") and a swinging pendulum below (class "pend").
   */
  storyClock() {
    const face = blob(55, 55, 46, 24, 1, 0.02), rim = blob(55, 55, 52, 24, 1, 0.02);
    let art = '<g class="pend" style="transform-origin:55px 96px"><path d="M55 96 L55 122" stroke="' + INK + '" stroke-width="2"/><circle cx="55" cy="124" r="6" fill="#e0a92e" stroke="' + INK + '" stroke-width="1.4"/></g>'
      + '<g class="cbell" style="transform-origin:55px 8px"><path d="M45 6 C45 -6 65 -6 65 6 Z" fill="#e0a92e" stroke="' + INK + '" stroke-width="1.4"/><circle cx="55" cy="-6" r="2" fill="' + INK + '"/></g>'
      + wash(rim, '#7a4a22', 0.6, 1, 0.35) + ink(brush(rim, 0.4), 2, 0.95) + wash(face, '#f8ecd0', 0.4, 1, 0.3) + ink(brush(face, 0.3), 1.2, 0.7);
    const romans = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    romans.forEach((n, k) => { const a = k / 12 * 2 * Math.PI - Math.PI / 2;
      art += '<text x="' + r1(55 + Math.cos(a) * 36) + '" y="' + r1(58 + Math.sin(a) * 36) + '" text-anchor="middle" font-family="Georgia, serif" font-size="8" fill="' + INK + '">' + n + '</text>'; });
    art += '<path d="M48 64 Q55 70 62 64" stroke="#c8a080" stroke-width="1.2" fill="none"/><circle cx="46" cy="50" r="1.6" fill="#c8a080"/><circle cx="64" cy="50" r="1.6" fill="#c8a080"/>'
      + '<g class="hhour" style="transform-origin:55px 55px"><path d="M55 55 L55 32 M51 36 Q55 26 59 36" stroke="' + INK + '" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M55 55 L55 33" stroke="#e0a92e" stroke-width="1.4"/></g>'
      + '<g class="hmin" style="transform-origin:55px 55px"><path d="M55 55 L55 18" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/><path d="M55 55 L55 20" stroke="#e0a92e" stroke-width="1"/><circle cx="55" cy="20" r="2.4" fill="#e0a92e" stroke="' + INK + '" stroke-width=".8"/></g>'
      + '<circle cx="55" cy="55" r="3.4" fill="#e0a92e" stroke="' + INK + '" stroke-width="1.2"/>';
    return '<svg viewBox="0 0 110 132" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Fabled: a thatched cottage, 140 by 120 units: whitewashed walls with timber beams, a shaggy
   * straw roof, a round door, two windows (class "cwin", which light up) and a crooked chimney.
   */
  storyCottage() {
    const wall = polyPts([[20, 116], [20, 62], [120, 62], [120, 116]], 8), roof = pathPoints('M8 66 C30 30 50 12 70 8 C90 12 110 30 132 66 C110 70 30 70 8 66 Z', 5);
    const chim = polyPts([[92, 34], [92, 6], [106, 4], [106, 40]], 4), door = pathPoints('M60 116 L60 92 C60 80 80 80 80 92 L80 116 Z', 4);
    let art = wash(chim, '#a8584a', 0.4, 0) + hatch(94, 14, 3, 10, INK, 0.4) + ink(brush(chim, 0.3), 1.4, 0.9)
      + wash(wall, '#f1e6cc', 0.6, 1, 0.3) + '<path d="M20 80 L120 80 M48 62 L48 116 M92 62 L92 116 M20 62 L48 80 M120 62 L92 80" stroke="#5a3a24" stroke-width="3"/>' + ink(brush(wall, 0.4), 1.8, 0.9)
      + wash(door, '#6a4024', 0.3, 0) + '<circle cx="75" cy="102" r="1.6" fill="#e0a92e"/>' + ink(brush(door, 0.3), 1.5, 0.95);
    for (const x of [26, 98]) art += '<rect class="cwin" x="' + x + '" y="88" width="16" height="16" fill="#ffd86b" stroke="' + INK + '" stroke-width="1.6"/><path d="M' + (x + 8) + ' 88 L' + (x + 8) + ' 104 M' + x + ' 96 L' + (x + 16) + ' 96" stroke="' + INK + '" stroke-width="1.2"/>';
    art += wash(roof, '#c8a050', 0.8, 1, 0.35);
    for (let k = 0; k < 14; k++) { const x = 16 + k * 8.4; art += '<path d="M' + r1(x) + ' ' + r1(64 - Math.sin(k / 13 * Math.PI) * 4) + ' L' + r1(x + 3) + ' ' + r1(46 - Math.sin(k / 13 * Math.PI) * 30) + '" stroke="#8a6a2a" stroke-width="1.2" opacity=".7"/>'; }
    art += ink(brush(roof, 0.6), 2, 0.9);
    return '<svg viewBox="0 0 140 120" style="overflow:visible">' + art + '</svg>';
  },

  /** Fabled: a white swan gliding, 90 by 70 units, facing right: curved neck, folded wings, an orange bill and its reflection rippling below. */
  storySwan() {
    const body = pathPoints('M8 50 C10 36 30 30 52 34 C62 36 68 42 66 50 C60 58 30 60 8 50 Z', 4);
    const neck = pathPoints('M56 40 C50 30 52 14 62 8 C70 4 78 8 76 14 C72 12 66 12 64 18 C62 26 66 34 64 42 Z', 3);
    const wing = pathPoints('M18 44 C24 32 40 30 54 38 C44 42 30 46 18 44 Z', 3);
    return '<svg viewBox="0 0 90 70" style="overflow:visible"><path d="M2 60 Q20 56 40 60 T78 60 M14 66 Q30 62 48 66" stroke="#c8d8ff" stroke-width="1.4" fill="none" opacity=".6"/>'
      + wash(body, '#fbf6ea', 0.4, 1, 0.3) + ink(brush(body, 0.3), 1.6, 0.95) + wash(wing, '#ece4d4', 0.3, 0) + ink(brush(wing, 0.2), 1, 0.7)
      + wash(neck, '#fbf6ea', 0.3, 0) + ink(brush(neck, 0.2), 1.5, 0.95) + '<path d="M76 12 L86 16 L76 17 Z" fill="#f08a2a" stroke="' + INK + '" stroke-width="1"/><circle cx="70" cy="11" r="1.3" fill="' + INK + '"/></svg>';
  },

  // ---------- Enchanted: the waking forest ----------

  /**
   * Enchanted: an old oak waking up, 160 by 300 units: a gnarled trunk with roots, a mossy crown,
   * and a face in the bark: eyes (class "tlid" lids that open and blink), knotted brows, and a
   * mouth (class "tmouth") that opens as it speaks.
   */
  storyTreeFace() {
    const trunk = pathPoints('M50 300 C40 280 52 250 56 220 C60 180 50 140 54 110 L106 110 C110 140 100 180 104 220 C108 250 120 280 110 300 Z', 6);
    const roots = [pathPoints('M54 290 C40 292 24 296 8 300 L50 300 Z', 4), pathPoints('M106 290 C120 292 136 296 152 300 L110 300 Z', 4)];
    const crown = [blob(80, 70, 66, 14, 0.7, 0.2), blob(40, 96, 36, 10, 0.8, 0.2), blob(124, 92, 38, 10, 0.8, 0.2)];
    let art = '';
    for (const r of roots) art += wash(r, '#4a3424', 0.4, 0) + ink(brush(r, 0.3), 1.4, 0.85);
    art += wash(trunk, '#5a4030', 0.8, 1, 0.35) + hatch(92, 240, 4, 18, INK, 0.35) + hatch(60, 150, 3, 16, INK, 0.3)
      + '<path d="M66 120 Q62 170 70 210 M94 130 Q98 180 90 230" stroke="#3a2a1e" stroke-width="2" fill="none" opacity=".7"/>' + ink(brush(trunk, 0.6), 2.2, 0.9);
    // The face.
    for (const x of [68, 94]) art += '<ellipse cx="' + x + '" cy="168" rx="9" ry="7" fill="#1a120c" stroke="' + INK + '" stroke-width="1.4"/><circle class="teye" cx="' + x + '" cy="168" r="3.4" fill="#d8ff7a"/>'
      + '<path class="tlid" style="transform-origin:' + x + 'px 161px" d="M' + (x - 10) + ' 168 Q' + x + ' 158 ' + (x + 10) + ' 168 Q' + x + ' 176 ' + (x - 10) + ' 168 Z" fill="#5a4030" stroke="' + INK + '" stroke-width="1.2"/>';
    art += '<path d="M56 154 Q66 146 78 156 M84 156 Q96 146 106 154" stroke="' + INK + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>'
      + '<path d="M80 172 Q78 184 84 188" stroke="#3a2a1e" stroke-width="2.4" fill="none"/>'
      + '<g class="tmouth" style="transform-origin:81px 200px"><ellipse cx="81" cy="200" rx="12" ry="5" fill="#1a120c" stroke="' + INK + '" stroke-width="1.6"/></g>';
    for (const cr of crown) art += wash(cr, '#3a6a3a', 1.5, 1, 0.35);
    art += '<path d="M30 70 Q60 40 100 44" stroke="#8ad06a" stroke-width="4" fill="none" stroke-linecap="round" opacity=".35"/>' + hatch(110, 100, 5, 14, INK, 0.3);
    for (const cr of crown) art += ink(brush(cr, 1), 1.8, 0.75);
    for (let k = 0; k < 6; k++) art += '<circle cx="' + r1(between(30, 130)) + '" cy="' + r1(between(40, 110)) + '" r="2.4" fill="#ffd6f2" stroke="' + INK + '" stroke-width=".6"/>';
    return '<svg viewBox="0 0 160 300" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Enchanted: an enchanted rose under a glass dome, 80 by 120 units: a red rose on a thorny stem,
   * a fallen petal, the glass bell (pale, with a shine) on a small wooden base. The rose (class
   * "rose") glows.
   */
  storyRoseDome() {
    const base = polyPts([[6, 108], [74, 108], [70, 118], [10, 118]], 5), dome = pathPoints('M12 108 L12 44 C12 10 68 10 68 44 L68 108 Z', 5);
    const petals = [blob(40, 46, 10, 9, 0.9, 0.15), blob(34, 50, 8, 8, 0.8, 0.2), blob(46, 50, 8, 8, 0.8, 0.2), blob(40, 40, 6, 8, 0.9, 0.2)];
    let art = wash(base, '#6a4024', 0.3, 0) + hatch(50, 110, 3, 6, INK, 0.4) + ink(brush(base, 0.3), 1.4, 0.95)
      + '<path d="M40 104 C38 90 42 76 40 56" stroke="' + INK + '" stroke-width="3.6" fill="none"/><path d="M40 104 C38 90 42 76 40 56" stroke="#3a7a3a" stroke-width="2" fill="none"/>'
      + '<path d="M40 84 C30 80 26 72 30 70 C34 74 38 78 40 84 Z M40 74 C50 70 54 62 50 60 C46 64 42 68 40 74 Z" fill="#5aa040" stroke="' + INK + '" stroke-width="1"/>'
      + '<path d="M39 94 l-4 -2 M41 88 l4 -2" stroke="' + INK + '" stroke-width="1"/><g class="rose">';
    for (const p of petals) art += wash(p, '#c4203a', 0.3, 0) + ink(brush(p, 0.2), 1, 0.85);
    art += '<path d="M36 44 Q40 38 44 44" stroke="#ff9fa8" stroke-width="1.4" fill="none"/></g>'
      + '<ellipse cx="54" cy="106" rx="4" ry="2" fill="#c4203a" stroke="' + INK + '" stroke-width=".8" transform="rotate(-20 54 106)"/>'
      + '<path d="' + brush(dome, 0.3) + '" fill="#dff2ff" opacity=".22"/>' + ink(brush(dome, 0.3), 1.6, 0.8)
      + '<path d="M20 50 Q20 24 34 18" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/><path d="M60 60 L60 96" stroke="#fff" stroke-width="2" opacity=".4"/>';
    return '<svg viewBox="0 0 80 120" style="overflow:visible">' + art + '</svg>';
  },

  /** Enchanted: a glowing butterfly, 40 by 32 units, seen from above: two pairs of wings (classes "bwl" and "bwr", flapping) in the given colour with ink veins and spots. */
  storyButterfly(color = '#ff9fe0') {
    const wing = k => { const up = polyPts([[20, 15], [20 + k * 6, 2], [20 + k * 18, 3], [20 + k * 19, 12]], 4), low = polyPts([[20, 17], [20 + k * 15, 18], [20 + k * 13, 29], [20 + k * 4, 26]], 4);
      return wash(up, color, 0.4, 0) + wash(low, color, 0.4, 0) + '<circle cx="' + (20 + k * 12) + '" cy="9" r="2.4" fill="#fff3b0" stroke="' + INK + '" stroke-width=".6"/>'
        + '<path d="M20 15 L' + (20 + k * 14) + ' 5 M20 17 L' + (20 + k * 11) + ' 25" stroke="' + INK + '" stroke-width=".6" opacity=".6"/>' + ink(brush(up, 0.3), 1, 0.9) + ink(brush(low, 0.3), 1, 0.9); };
    return '<svg viewBox="0 0 40 32" style="overflow:visible"><g class="bwl" style="transform-origin:20px 16px">' + wing(-1) + '</g><g class="bwr" style="transform-origin:20px 16px">' + wing(1) + '</g>'
      + '<path d="M20 8 L20 26" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/><path d="M20 8 Q16 2 14 1 M20 8 Q24 2 26 1" stroke="' + INK + '" stroke-width=".8" fill="none"/></svg>';
  },

  /**
   * Enchanted: a fairy gate of living roots, w by h units, arching over the card: two twisted root
   * pillars meeting in a pointed arch, hung with moss, glowing runes (class "grune", each with a
   * --k delay) carved down both sides, and little lanterns of light at its feet.
   */
  storyRootArch(w, h) {
    const side = k => { const a = [], b = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16, y = h - t * h * 0.92, x = k < 0 ? 16 + Math.sin(t * Math.PI) * w * 0.02 + t * t * w * 0.34 : w - 16 - Math.sin(t * Math.PI) * w * 0.02 - t * t * w * 0.34;
        a.push([x + Math.sin(i * 1.3) * 6, y]); b.push([x - Math.sin(i * 1.3) * 6 + k * 8, y]); }
      return [a, b]; };
    let art = '';
    for (const k of [-1, 1]) {
      const [a, b] = side(k);
      for (const line of [a, b]) art += '<path d="' + brush(line, 1.5, false) + '" stroke="' + INK + '" stroke-width="14" fill="none" stroke-linecap="round"/><path d="' + brush(line, 1.5, false) + '" stroke="#5a4030" stroke-width="10" fill="none" stroke-linecap="round"/>';
      art += '<path d="' + brush(a, 1, false) + '" stroke="#7a5a40" stroke-width="3" fill="none" opacity=".6"/>';
      for (let i = 2; i < 14; i += 2) { const [x, y] = a[i];
        art += '<path d="M' + r1(x) + ' ' + r1(y) + ' q' + (k * 6) + ' 10 ' + (k * 2) + ' ' + r1(between(14, 26)) + '" stroke="#5a9a4a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".85"/>'
          + '<path class="grune" style="--k:' + i + '" transform="translate(' + r1(x - k * 4) + ' ' + r1(y) + ')" d="M0 -6 L0 6 ' + pickA(['M0 -6 L5 -2 M0 -1 L5 3', 'M0 -6 L5 -3 L0 0', 'M-4 -3 L4 3 M-4 3 L4 -3', 'M0 -2 L-4 -6 M0 -2 L4 -6', 'M0 0 L5 -4 L5 6']) + '" stroke="#d8ff7a" stroke-width="1.6" fill="none" stroke-linecap="round"/>'; }
    }
    art += '<circle cx="' + r1(w / 2) + '" cy="' + r1(h * 0.1) + '" r="7" fill="#ffd6f2" stroke="' + INK + '" stroke-width="1.4"/><circle cx="' + r1(w / 2) + '" cy="' + r1(h * 0.1) + '" r="3" fill="#fff"/>';
    return '<svg viewBox="0 0 ' + r1(w) + ' ' + r1(h) + '" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Enchanted: one of the mushroom folk, 40 by 56 units: a little spotted toadstool cap for a hat
   * on a pale round body with a sleepy smiling face, stick arms (class "folkarm", waving) and feet.
   */
  storyMushroomFolk(cap = '#e0507a') {
    const hat = pathPoints('M2 22 C2 8 14 0 20 0 C26 0 38 8 38 22 C30 24 10 24 2 22 Z', 3), body = blob(20, 36, 12, 12, 1.1, 0.05);
    let art = '<path d="M14 48 L12 55 M26 48 L28 55" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>'
      + '<g class="folkarm" style="transform-origin:10px 34px"><path d="M10 34 L1 26" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/></g>'
      + '<g class="folkarm r" style="transform-origin:30px 34px"><path d="M30 34 L39 26" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/></g>'
      + wash(body, '#f4ecd8', 0.4, 0) + ink(brush(body, 0.3), 1.4, 0.95)
      + '<path d="M15 33 q1.5 -1.5 3 0 M22 33 q1.5 -1.5 3 0" stroke="' + INK + '" stroke-width="1" fill="none"/><path d="M17 38 Q20 41 23 38" stroke="' + INK + '" stroke-width="1" fill="none"/>'
      + '<circle cx="14" cy="37" r="1.6" fill="#ff9fb0" opacity=".7"/><circle cx="26" cy="37" r="1.6" fill="#ff9fb0" opacity=".7"/>'
      + wash(hat, cap, 0.4, 1, 0.3) + ink(brush(hat, 0.3), 1.5, 0.95);
    for (const [x, y, r] of [[12, 12, 2.6], [22, 7, 2.2], [30, 15, 2.4], [20, 17, 1.6]]) art += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fbf3dc" stroke="' + INK + '" stroke-width=".6"/>';
    return '<svg viewBox="0 0 40 56" style="overflow:visible">' + art + '</svg>';
  },

  /** Enchanted: an arching stem of bluebells, 120 by 90 units: five bells (class "bbell", each with a --k delay) hanging from a curved stalk, with two long leaves. */
  storyBluebells() {
    const stem = [[6, 88], [12, 50], [30, 18], [60, 6], [90, 10], [112, 26]];
    let art = '<path d="M4 88 C20 70 28 50 30 30 C26 52 18 72 8 88 Z" fill="#5a9a4a" stroke="' + INK + '" stroke-width="1"/><path d="M8 88 C30 80 46 66 52 50 C44 70 28 82 12 88 Z" fill="#4a8a3a" stroke="' + INK + '" stroke-width="1"/>'
      + '<path d="' + brush(stem, 0.6, false) + '" stroke="' + INK + '" stroke-width="3.4" fill="none"/><path d="' + brush(stem, 0.6, false) + '" stroke="#6ab04a" stroke-width="1.8" fill="none"/>';
    [[34, 16], [52, 8], [70, 7], [88, 11], [106, 22]].forEach(([x, y], k) => {
      const bell = pathPoints('M-6 6 C-6 0 6 0 6 6 L8 16 L4 14 L2 17 L0 14 L-2 17 L-4 14 L-8 16 Z', 2);
      art += '<g class="bbell" style="--k:' + k + ';transform-origin:' + x + 'px ' + y + 'px"><path d="M' + x + ' ' + y + ' L' + x + ' ' + (y + 6) + '" stroke="' + INK + '" stroke-width="1.2"/><g transform="translate(' + x + ' ' + (y + 6) + ')">'
        + wash(bell, '#7a8aff', 0.2, 0) + '<path d="M-3 4 L-4 12" stroke="#c8d0ff" stroke-width="1.4"/>' + ink(brush(bell, 0.15), 1.1, 0.95) + '</g></g>';
    });
    return '<svg viewBox="0 0 120 90" style="overflow:visible">' + art + '</svg>';
  },

  /** Enchanted: a red fox curled asleep, 100 by 60 units: its bushy white-tipped tail over its nose, ears up, and eyes (class "foxeye") that open. */
  storyFox() {
    const body = pathPoints('M12 50 C8 30 28 18 52 18 C76 18 92 30 90 46 C88 56 70 58 50 58 C30 58 14 58 12 50 Z', 5);
    const tail = pathPoints('M86 44 C96 50 92 60 72 58 C56 58 40 56 30 52 C44 50 60 50 70 46 Z', 4);
    const head = pathPoints('M14 40 C10 28 18 20 30 22 C40 24 44 34 40 44 C34 50 20 50 14 40 Z', 4);
    let art = wash(body, '#d8682a', 0.5, 1, 0.3) + hatch(60, 30, 5, 12, INK, 0.3) + ink(brush(body, 0.4), 1.7, 0.95)
      + wash(head, '#e0782e', 0.3, 0) + '<path d="M16 42 C22 48 32 48 38 44 C32 40 22 40 16 42 Z" fill="#fbf3dc"/>' + ink(brush(head, 0.3), 1.5, 0.95)
      + '<path d="M18 26 L16 12 L26 22 M32 22 L38 10 L40 26" fill="#d8682a" stroke="' + INK + '" stroke-width="1.3"/><path d="M19 22 L18 16 L23 21" fill="#3a2418"/>'
      + '<g class="foxeye"><path d="M20 33 q3 -2 6 0" stroke="' + INK + '" stroke-width="1.3" fill="none"/></g><g class="foxeye open"><circle cx="23" cy="32" r="2" fill="#ffd23f" stroke="' + INK + '" stroke-width=".8"/><circle cx="23" cy="32" r=".9" fill="' + INK + '"/></g>'
      + '<circle cx="12" cy="40" r="1.8" fill="' + INK + '"/>'
      + wash(tail, '#d8682a', 0.4, 0) + '<path d="M38 54 C34 52 30 52 28 52 C34 56 40 56 44 55 Z" fill="#fbf3dc" stroke="' + INK + '" stroke-width=".8"/>' + ink(brush(tail, 0.3), 1.5, 0.95);
    return '<svg viewBox="0 0 100 60" style="overflow:visible">' + art + '</svg>';
  },

  // ---------- Arcane: the wizard's study ----------

  /**
   * Arcane: a wizard's shelf, 160 by 240 units: three wooden shelves holding potion bottles of
   * every shape (round flasks, tall vials, a squat jar), each a glowing colour (class "potion",
   * with a --k delay for its pulse), old books leaning between them and a skull candle on top.
   */
  storyPotionShelf() {
    let art = '';
    const cols = ['#9dff7a', '#ff6bd6', '#5cc8ff', '#ffd23f', '#c58bff', '#ff8a5c'];
    for (const x of [6, 150]) art += wash(boxPts(x, 10, x + 6, 238, 4), '#5a3a24', 0.2, 0) + ink(brush(boxPts(x, 10, x + 6, 238, 4), 0.2), 1.3, 0.9);
    [80, 156, 232].forEach((y, row) => {
      const plank = boxPts(2, y, 158, y + 8, 10);
      art += wash(plank, '#7a4a22', 0.3, 0) + hatch(110, y + 2, 4, 6, INK, 0.3) + ink(brush(plank, 0.3), 1.6, 0.95);
      let x = 16;
      while (x < 140) {
        const kind = Math.random(), col = pickA(cols), k = r1(between(0, 2));
        if (kind < 0.3) {   // round flask
          const f = blob(x + 12, y - 14, 12, 12, 1, 0.04), liquid = blob(x + 12, y - 11, 9, 10, 0.75, 0.04);
          art += '<g class="potion" style="--k:' + k + '">' + wash(liquid, col, 0.2, 0) + '</g>' + '<path d="' + brush(f, 0.3) + '" fill="#dff2ff" opacity=".25"/>' + ink(brush(f, 0.3), 1.4, 0.9)
            + wash(boxPts(x + 9, y - 34, x + 15, y - 25, 3), '#dff2ff', 0.1, 0) + ink(brush(boxPts(x + 9, y - 34, x + 15, y - 25, 3), 0.1), 1.2, 0.9) + wash(boxPts(x + 8, y - 38, x + 16, y - 33, 3), '#a87a4a', 0.1, 0);
          x += 30;
        } else if (kind < 0.6) {   // tall vial
          const v = boxPts(x + 2, y - 42, x + 12, y, 6), liquid = boxPts(x + 3, y - 26, x + 11, y - 2, 4);
          art += '<g class="potion" style="--k:' + k + '">' + wash(liquid, col, 0.2, 0) + '</g><path d="' + brush(v, 0.2) + '" fill="#dff2ff" opacity=".22"/>' + ink(brush(v, 0.2), 1.3, 0.9)
            + '<circle cx="' + (x + 7) + '" cy="' + (y - 45) + '" r="4" fill="#a87a4a" stroke="' + INK + '" stroke-width="1"/>';
          x += 18;
        } else if (kind < 0.8) {   // books
          for (let b = 0; b < 3; b++) { const bk = boxPts(x + b * 9, y - between(26, 36), x + b * 9 + 8, y, 4);
            art += wash(bk, pickA(['#8a2a3a', '#2a4a8a', '#3a6a3a', '#6a3a8a']), 0.2, 0) + '<path d="M' + (x + b * 9 + 1) + ' ' + (y - 10) + ' l6 0" stroke="#e0a92e" stroke-width="1.2"/>' + ink(brush(bk, 0.2), 1.1, 0.9); }
          x += 32;
        } else {   // squat jar
          const j = boxPts(x, y - 20, x + 22, y, 6), liquid = boxPts(x + 2, y - 13, x + 20, y - 2, 4);
          art += '<g class="potion" style="--k:' + k + '">' + wash(liquid, col, 0.2, 0) + '</g><path d="' + brush(j, 0.2) + '" fill="#dff2ff" opacity=".22"/>' + ink(brush(j, 0.2), 1.3, 0.9)
            + wash(boxPts(x - 1, y - 24, x + 23, y - 19, 3), '#7a5a3a', 0.1, 0) + ink(brush(boxPts(x - 1, y - 24, x + 23, y - 19, 3), 0.1), 1, 0.9);
          x += 30;
        }
      }
    });
    const skull = blob(36, 66, 11, 10, 0.95, 0.06);
    art += wash(skull, '#efe6d0', 0.3, 0) + ink(brush(skull, 0.2), 1.3, 0.95) + '<circle cx="32" cy="66" r="2.6" fill="' + INK + '"/><circle cx="40" cy="66" r="2.6" fill="' + INK + '"/><path d="M33 74 L39 74" stroke="' + INK + '" stroke-width="1.2"/>'
      + '<path d="M36 56 L36 48" stroke="#f3e6c8" stroke-width="5"/><g class="cflame"><path d="M36 38 C39 42 39 46 36 48 C33 46 33 42 36 38 Z" fill="#ffb03b" stroke="' + INK + '" stroke-width=".8"/></g>';
    return '<svg viewBox="0 0 160 240" style="overflow:visible">' + art + '</svg>';
  },

  /** Arcane: a wizard's staff, 50 by 260 units: a twisted wooden shaft with silver bands, its head curled round a glowing crystal (class "crystal"). */
  storyStaff(color = '#c9a8ff') {
    const shaft = []; for (let k = 0; k <= 20; k++) shaft.push([25 + Math.sin(k * 0.9) * 3, 50 + k * 10.5]);
    const crystal = polyPts([[25, 10], [34, 24], [25, 44], [16, 24]], 3);
    let art = '<path d="' + brush(shaft, 0.6, false) + '" stroke="' + INK + '" stroke-width="10" fill="none" stroke-linecap="round"/><path d="' + brush(shaft, 0.6, false) + '" stroke="#7a5434" stroke-width="7" fill="none" stroke-linecap="round"/>'
      + '<path d="M22 60 Q30 120 22 180 Q28 220 24 256" stroke="#a87a50" stroke-width="1.6" fill="none" opacity=".7"/>';
    for (const y of [70, 140, 200]) art += '<path d="M19 ' + y + ' L31 ' + (y + 2) + '" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/><path d="M19 ' + y + ' L31 ' + (y + 2) + '" stroke="#d8d8e8" stroke-width="3" stroke-linecap="round"/>';
    art += '<path d="M25 56 C8 50 6 30 14 18 C18 12 24 14 22 20 M25 56 C42 50 44 30 36 18 C32 12 26 14 28 20" stroke="' + INK + '" stroke-width="6" fill="none" stroke-linecap="round"/>'
      + '<path d="M25 56 C8 50 6 30 14 18 C18 12 24 14 22 20 M25 56 C42 50 44 30 36 18 C32 12 26 14 28 20" stroke="#7a5434" stroke-width="3.6" fill="none" stroke-linecap="round"/>'
      + '<g class="crystal"><circle cx="25" cy="27" r="16" fill="' + color + '" opacity=".25"/>' + wash(crystal, color, 0.2, 0) + '<path d="M25 10 L25 44 M16 24 L34 24" stroke="#fff" stroke-width="1" opacity=".6"/>' + ink(brush(crystal, 0.15), 1.4, 0.95) + '</g>';
    return '<svg viewBox="0 0 50 260" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Arcane: a crystal ball on a clawed brass stand, 100 by 120 units: the glass (class "ballmist")
   * full of swirling coloured mist, a shine, and the stand's three claws gripping it.
   */
  storyCrystalBall() {
    const stand = pathPoints('M28 116 C30 102 40 96 50 96 C60 96 70 102 72 116 Z', 4), ball = blob(50, 52, 40, 24, 1, 0.01);
    let art = wash(stand, '#b8862e', 0.3, 0) + hatch(56, 104, 4, 8, INK, 0.35) + ink(brush(stand, 0.3), 1.6, 0.95)
      + '<path d="' + brush(ball, 0.2) + '" fill="#2a1a4a"/>'
      + '<g class="ballmist" style="transform-origin:50px 52px"><path d="M22 60 C30 30 60 30 70 48 C78 62 60 76 46 66 C36 58 50 46 58 54" stroke="#ff9fe0" stroke-width="6" fill="none" stroke-linecap="round" opacity=".55"/>'
      + '<path d="M30 40 C44 26 74 34 76 56 C70 44 52 40 40 50" stroke="#9adcff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".5"/>'
      + '<circle cx="50" cy="56" r="10" fill="#fff3c8" opacity=".35"/></g>'
      + '<path d="M24 36 Q30 20 46 16" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6"/>' + ink(brush(ball, 0.3), 2, 0.95);
    for (const x of [30, 50, 70]) art += '<path d="M' + x + ' 100 C' + (x + (50 - x) * 0.1) + ' 92 ' + (x + (x - 50) * 0.2) + ' 88 ' + (x + (x - 50) * 0.18) + ' 84" stroke="' + INK + '" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M' + x + ' 100 C' + (x + (50 - x) * 0.1) + ' 92 ' + (x + (x - 50) * 0.2) + ' 88 ' + (x + (x - 50) * 0.18) + ' 84" stroke="#d8a83e" stroke-width="3" fill="none" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 100 120" style="overflow:visible">' + art + '</svg>';
  },

  /** Arcane: the wizard's black cat, 80 by 70 units, sitting: green glowing eyes (class "cateye"), a curled tail (class "cattail", flicking) and a little star on its collar. */
  storyCat() {
    const body = pathPoints('M22 68 C14 50 18 34 30 28 C26 20 28 8 34 4 L40 14 L48 14 L54 4 C60 8 62 20 58 28 C68 36 70 52 62 68 Z', 4);
    const tail = pathPoints('M60 64 C76 64 82 50 74 40 C70 36 66 40 70 44 C74 50 70 58 58 58 Z', 3);
    return '<svg viewBox="0 0 80 70" style="overflow:visible"><g class="cattail" style="transform-origin:60px 62px">' + wash(tail, '#1e1828', 0.2, 0) + ink(brush(tail, 0.2), 1.2, 0.9) + '</g>'
      + wash(body, '#1e1828', 0.4, 1, 0.3) + '<path d="M30 46 Q34 56 32 66 M54 46 Q50 56 52 66" stroke="#3a3048" stroke-width="1.6" fill="none"/>' + ink(brush(body, 0.3), 1.6, 0.95)
      + '<g class="cateye"><ellipse cx="37" cy="20" rx="3.6" ry="3" fill="#9dff7a"/><ellipse cx="51" cy="20" rx="3.6" ry="3" fill="#9dff7a"/><path d="M37 17.6 L37 22.4 M51 17.6 L51 22.4" stroke="' + INK + '" stroke-width="1.4"/></g>'
      + '<path d="M44 25 l-1.6 1.6 l3.2 0 Z" fill="#ff9fb0"/><path d="M36 26 L26 24 M36 27 L26 29 M52 26 L62 24 M52 27 L62 29" stroke="#8a8098" stroke-width=".7"/>'
      + '<path d="M32 32 Q44 38 56 32" stroke="#c4203a" stroke-width="2.4" fill="none"/><path d="M44 35 l1.2 2.6 l2.8 .3 l-2.1 1.9 l.6 2.8 l-2.5 -1.4 l-2.5 1.4 l.6 -2.8 l-2.1 -1.9 l2.8 -.3 Z" fill="#ffd23f" stroke="' + INK + '" stroke-width=".5"/></svg>';
  },

  /**
   * Arcane: the seal the spell leaves, 140 by 140 units: an inked double ring of painted runes
   * round a seven-pointed star, washed in the spell's colour.
   */
  storyArcaneSeal(color = '#f05ca8') {
    let art = '<circle cx="70" cy="70" r="66" fill="' + color + '" opacity=".14"/>';
    for (const r of [64, 54]) { const ringPts = blob(70, 70, r, 40, 1, 0.005); art += ink(brush(ringPts, 0.5), r > 60 ? 2.2 : 1.4, 0.9); }
    for (let k = 0; k < 14; k++) { const a = k / 14 * 2 * Math.PI, x = 70 + Math.cos(a) * 59, y = 70 + Math.sin(a) * 59;
      art += '<path transform="translate(' + r1(x) + ' ' + r1(y) + ') rotate(' + r1(a * 180 / Math.PI + 90) + ')" d="M0 -4 L0 4 ' + pickA(['M0 -4 L3 -1', 'M-3 -2 L3 2', 'M0 0 L3 -3 M0 0 L-3 -3', 'M0 -4 L3 -2 L0 0']) + '" stroke="' + INK + '" stroke-width="1.3" fill="none" stroke-linecap="round"/>'; }
    const star = []; for (let k = 0; k < 7; k++) { const a = (k * 3 / 7) * 2 * Math.PI - Math.PI / 2; star.push([70 + Math.cos(a) * 46, 70 + Math.sin(a) * 46]); }
    art += '<path d="M' + star.map(p => r1(p[0]) + ' ' + r1(p[1])).join(' L') + ' Z" fill="' + color + '" fill-opacity=".25" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/>'
      + '<circle cx="70" cy="70" r="12" fill="#fff3c8" stroke="' + INK + '" stroke-width="1.4"/><circle cx="70" cy="70" r="5" fill="' + color + '"/>';
    return '<svg viewBox="0 0 140 140" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Arcane: an iron cauldron on three legs over a small fire, 140 by 120 units: a round black
   * pot, a thick rim, a bubbling green brew (class "brew") with bubbles (class "bub", each with a
   * --k delay), and painted flames (class "cflame") under it.
   */
  storyCauldron(brew = '#7aff6a') {
    const pot = pathPoints('M20 44 C14 80 34 104 70 104 C106 104 126 80 120 44 Z', 5), rim = boxPts(12, 36, 128, 50, 12), top = blob(70, 42, 54, 20, 0.16, 0.02);
    let art = '';
    for (const [x, w] of [[52, 14], [70, 18], [88, 14]]) art += '<g class="cflame" style="transform-origin:' + x + 'px 118px"><path d="M' + (x - w / 2) + ' 118 C' + (x - w / 2) + ' 104 ' + x + ' 96 ' + x + ' 88 C' + (x + 4) + ' 98 ' + (x + w / 2) + ' 104 ' + (x + w / 2) + ' 118 Z" fill="#ff9f40" stroke="' + INK + '" stroke-width="1"/><path d="M' + (x - 3) + ' 118 C' + (x - 3) + ' 110 ' + x + ' 106 ' + x + ' 102 C' + (x + 2) + ' 108 ' + (x + 3) + ' 112 ' + (x + 3) + ' 118 Z" fill="#fff3b0"/></g>';
    art += '<path d="M30 96 L22 118 M110 96 L118 118 M70 104 L70 118" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>'
      + wash(pot, '#2a2632', 0.6, 1, 0.35) + hatch(92, 70, 6, 16, '#4a4656', 0.6) + '<path d="M32 60 Q36 86 56 96" stroke="#6a6676" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>' + ink(brush(pot, 0.5), 2, 0.95)
      + wash(rim, '#3a3644', 0.4, 0) + ink(brush(rim, 0.3), 1.8, 0.95)
      + '<g class="brew">' + wash(top, brew, 0.3, 0) + '</g>';
    for (let k = 0; k < 6; k++) art += '<circle class="bub" style="--k:' + k + '" cx="' + r1(30 + k * 16) + '" cy="40" r="' + r1(between(3, 6)) + '" fill="' + brew + '" stroke="' + INK + '" stroke-width=".8"/>';
    return '<svg viewBox="0 0 140 122" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Arcane: a magic mirror, 100 by 150 units: an ornate gilt oval frame, and in the glass another
   * sky (class "mirrorsky") of stars and a turning nebula, with a ripple across it (class "ripple").
   */
  storyMagicMirror() {
    const frame = blob(50, 70, 46, 28, 1.4, 0.02), glass = blob(50, 70, 36, 28, 1.42, 0.01);
    let art = wash(frame, '#c8962e', 0.6, 1, 0.35) + ink(brush(frame, 0.5), 2.2, 0.95)
      + [[50, 4], [50, 136], [6, 70], [94, 70]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#e8485a" stroke="' + INK + '" stroke-width="1.2"/>').join('')
      + '<path d="M30 6 C38 -4 62 -4 70 6 M30 134 C40 146 60 146 70 134" stroke="' + INK + '" stroke-width="2" fill="#c8962e"/>'
      + '<path d="' + brush(glass, 0.2) + '" fill="#1a1a44"/><g class="mirrorsky" style="transform-origin:50px 70px">'
      + '<path d="M30 70 C34 50 60 46 66 62 C70 76 54 86 44 78" stroke="#c58bff" stroke-width="8" fill="none" opacity=".45" stroke-linecap="round"/>'
      + '<path d="M40 54 C52 44 70 56 64 74" stroke="#5cc8ff" stroke-width="5" fill="none" opacity=".4" stroke-linecap="round"/>';
    for (let k = 0; k < 14; k++) art += '<circle cx="' + r1(between(22, 78)) + '" cy="' + r1(between(28, 112)) + '" r="' + r1(between(0.6, 1.6)) + '" fill="#fff6d8"/>';
    art += '</g><path class="ripple" d="M18 70 Q34 62 50 70 T82 70" stroke="#fff" stroke-width="1.6" fill="none" opacity=".5"/>'
      + '<path d="M26 40 Q30 28 40 22" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5"/>' + ink(brush(glass, 0.2), 1.4, 0.8);
    return '<svg viewBox="0 0 100 150" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Arcane: an elemental orb, 60 by 60 units: a glass sphere holding fire, water, earth or air
   * (element 0-3), each painted inside it, with a ring of light.
   */
  storyElementOrb(element = 0) {
    const cols = [['#ff7a3a', '#ffd23f'], ['#3a8aff', '#9adcff'], ['#5a9a3a', '#c8a060'], ['#d8f0ff', '#ffffff']][element];
    const ball = blob(30, 30, 24, 20, 1, 0.01);
    let inside = '';
    if (element === 0) inside = '<path d="M20 44 C14 30 26 26 24 14 C32 22 30 28 36 26 C34 18 40 16 42 22 C46 32 42 44 30 46 Z" fill="#ff7a3a" stroke="' + INK + '" stroke-width="1"/><path d="M26 44 C24 36 30 34 30 28 C34 34 38 38 34 44 Z" fill="#ffe27a"/>';
    else if (element === 1) inside = '<path d="M10 34 Q20 26 30 34 T50 34 L50 52 L10 52 Z" fill="#3a8aff" opacity=".8"/><path d="M12 38 Q20 32 28 38 T46 38" stroke="#fff" stroke-width="1.4" fill="none"/><path d="M30 12 C36 20 38 24 30 28 C22 24 24 20 30 12 Z" fill="#9adcff" stroke="' + INK + '" stroke-width=".8"/>';
    else if (element === 2) inside = '<path d="M10 44 L22 24 L30 34 L38 20 L50 44 Z" fill="#7a6a4a" stroke="' + INK + '" stroke-width="1"/><path d="M34 26 L38 20 L42 28" fill="#fbf3dc"/><path d="M14 44 C20 40 26 42 30 46" stroke="#5a9a3a" stroke-width="3" fill="none"/>';
    else inside = '<path d="M14 24 C22 16 34 18 38 24 C32 22 26 24 24 30 C30 32 40 28 44 34 M12 38 C24 34 34 40 46 36" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 60 60" style="overflow:visible"><circle cx="30" cy="30" r="29" fill="' + cols[1] + '" opacity=".25"/><path d="' + brush(ball, 0.2) + '" fill="' + cols[0] + '" opacity=".35"/>'
      + inside + '<path d="M14 18 Q18 10 28 8" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".7"/>' + ink(brush(ball, 0.3), 1.6, 0.95) + '</svg>';
  },

  /**
   * Arcane: an armillary sphere on a stand, 120 by 150 units: brass rings (classes "ringa",
   * "ringb", "ringc", each turning on its own axis) round a small glowing globe, on a turned
   * wooden foot.
   */
  storyArmillary() {
    const foot = pathPoints('M40 146 C42 134 52 128 60 128 C68 128 78 134 80 146 Z', 4);
    const ringE = (rx, ry, rot) => '<ellipse cx="60" cy="60" rx="' + rx + '" ry="' + ry + '" transform="rotate(' + rot + ' 60 60)" fill="none" stroke="' + INK + '" stroke-width="5"/><ellipse cx="60" cy="60" rx="' + rx + '" ry="' + ry + '" transform="rotate(' + rot + ' 60 60)" fill="none" stroke="#d8a83e" stroke-width="3"/>';
    let art = '<path d="M60 108 L60 130" stroke="' + INK + '" stroke-width="6"/><path d="M60 108 L60 130" stroke="#7a5434" stroke-width="3.6"/>' + wash(foot, '#7a5434', 0.3, 0) + ink(brush(foot, 0.3), 1.6, 0.95)
      + ringE(50, 50, 0)
      + '<g class="ringa" style="transform-origin:60px 60px">' + ringE(50, 16, 20) + '</g>'
      + '<g class="ringb" style="transform-origin:60px 60px">' + ringE(16, 50, 0) + '</g>'
      + '<g class="ringc" style="transform-origin:60px 60px">' + ringE(44, 30, -35) + '</g>'
      + '<circle cx="60" cy="60" r="12" fill="#5cc8ff" stroke="' + INK + '" stroke-width="1.6"/><path d="M52 56 Q58 50 66 54 Q62 62 54 64 Z" fill="#6ab04a"/><circle cx="60" cy="60" r="18" fill="#9adcff" opacity=".25"/>'
      + '<path d="M60 4 L60 116" stroke="' + INK + '" stroke-width="2"/>';
    return '<svg viewBox="0 0 120 150" style="overflow:visible">' + art + '</svg>';
  },

  /**
   * Arcane: a floating spell scroll, 180 by 110 units: a parchment sheet between two wooden rods
   * with lines of rune-writing (class "rline", each with a --k delay so they are written in turn)
   * and a small circle diagram.
   */
  storySpellScroll() {
    const sheet = polyPts([[14, 12], [166, 10], [168, 98], [12, 100]], 10);
    let art = wash(sheet, '#f1e2c4', 0.8, 1, 0.35) + hatch(140, 80, 4, 12, '#8a6a3a', 0.25) + ink(brush(sheet, 0.5), 1.4, 0.8);
    for (let k = 0; k < 6; k++) {
      let d = '', x = 26;
      const y = 26 + k * 12;
      while (x < (k === 5 ? 90 : 120)) { const w = between(4, 7); d += 'M' + r1(x) + ' ' + r1(y + 3) + ' L' + r1(x) + ' ' + r1(y - 3) + pickA([' l' + r1(w) + ' 2', ' l' + r1(w * 0.6) + ' 3 l' + r1(w * 0.4) + ' -3', ' m0 3 l' + r1(w) + ' -3']); x += w + 3; }
      art += '<path class="rline" style="--k:' + k + '" pathLength="1" d="' + d + '" stroke="#6a1a5a" stroke-width="1.5" fill="none" stroke-linecap="round"/>';
    }
    art += '<circle cx="145" cy="50" r="15" fill="none" stroke="#6a1a5a" stroke-width="1.2"/><path d="M145 35 L158 58 L132 58 Z" fill="none" stroke="#6a1a5a" stroke-width="1.2"/>';
    for (const x of [8, 172]) art += wash(boxPts(x - 5, 4, x + 5, 106, 6), '#7a4a22', 0.3, 0) + ink(brush(boxPts(x - 5, 4, x + 5, 106, 6), 0.3), 1.5, 0.95)
      + '<circle cx="' + x + '" cy="4" r="5" fill="#e0a92e" stroke="' + INK + '" stroke-width="1"/><circle cx="' + x + '" cy="106" r="5" fill="#e0a92e" stroke="' + INK + '" stroke-width="1"/>';
    return '<svg viewBox="0 0 180 110" style="overflow:visible">' + art + '</svg>';
  },

  /** Arcane: a wizard's pointed hat, 120 by 110 units: deep violet felt with a bent tip, a wide brim, a gold band and painted stars and moons. */
  storyWizardHat() {
    const cone = pathPoints('M28 88 C40 60 50 30 62 14 C70 4 84 2 92 8 C82 10 76 16 74 24 C78 46 86 70 94 88 Z', 5);
    const brim = pathPoints('M4 92 C20 80 100 80 116 92 C104 104 16 104 4 92 Z', 5), band = polyPts([[28, 80], [94, 80], [96, 90], [26, 90]], 4);
    let art = wash(brim, '#3a1a5a', 0.6, 1, 0.35) + ink(brush(brim, 0.4), 1.8, 0.95) + wash(cone, '#4a2470', 0.6, 1, 0.35) + hatch(76, 50, 4, 16, INK, 0.35)
      + '<path d="M44 70 Q54 40 66 20" stroke="#7a4aa0" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>' + ink(brush(cone, 0.4), 1.8, 0.95)
      + wash(band, '#e0a92e', 0.3, 0) + ink(brush(band, 0.2), 1.2, 0.9) + '<path d="M58 80 L64 80 L64 90 L58 90 Z" fill="none" stroke="' + INK + '" stroke-width="1.6"/>';
    for (const [x, y, s] of [[50, 56, 5], [68, 40, 4], [74, 66, 4.5]]) art += '<path d="M' + x + ' ' + (y - s) + ' L' + (x + s * 0.3) + ' ' + (y - s * 0.3) + ' L' + (x + s) + ' ' + y + ' L' + (x + s * 0.3) + ' ' + (y + s * 0.3) + ' L' + x + ' ' + (y + s) + ' L' + (x - s * 0.3) + ' ' + (y + s * 0.3) + ' L' + (x - s) + ' ' + y + ' L' + (x - s * 0.3) + ' ' + (y - s * 0.3) + ' Z" fill="#ffd23f" stroke="' + INK + '" stroke-width=".7"/>';
    art += '<path d="M56 30 A6 6 0 1 0 62 38 A4.5 4.5 0 1 1 56 30 Z" fill="#fff3b0" stroke="' + INK + '" stroke-width=".7"/>';
    return '<svg viewBox="0 0 120 106" style="overflow:visible">' + art + '</svg>';
  },

  /** Arcane: an enchanted broom flying by itself, 160 by 50 units, bristles to the left (class "bristle", swishing). */
  storyBroom() {
    const bristles = pathPoints('M40 20 C26 10 10 8 2 6 C8 16 6 26 2 34 C10 34 26 36 40 32 Z', 3);
    return '<svg viewBox="0 0 160 50" style="overflow:visible"><path d="M38 26 L158 20" stroke="' + INK + '" stroke-width="6" stroke-linecap="round"/><path d="M38 26 L158 20" stroke="#8a5a34" stroke-width="3.6" stroke-linecap="round"/>'
      + '<g class="bristle" style="transform-origin:40px 26px">' + wash(bristles, '#d8b060', 0.4, 0) + '<path d="M38 22 L6 12 M38 26 L4 22 M38 29 L6 30" stroke="#8a6a2a" stroke-width="1" opacity=".8"/>' + ink(brush(bristles, 0.3), 1.4, 0.95) + '</g>'
      + '<path d="M36 18 L42 34" stroke="#c4203a" stroke-width="4" stroke-linecap="round"/></svg>';
  },

  /** Arcane: the wizard's raven in flight, 90 by 60 units, facing right: glossy black body, a heavy beak, a bright eye, and wings (class "rwing") that beat. */
  storyRaven() {
    const body = pathPoints('M10 36 C20 30 40 28 56 30 C64 26 72 24 78 28 C82 30 84 34 80 36 C74 38 68 38 62 40 C50 46 30 46 10 40 L2 44 L4 36 Z', 4);
    const wing = polyPts([[30, 34], [24, 8], [34, 14], [40, 2], [46, 14], [54, 6], [56, 32]], 3);
    return '<svg viewBox="0 0 90 60" style="overflow:visible"><g class="rwing" style="transform-origin:42px 34px">' + wash(wing, '#221a2e', 0.3, 0) + '<path d="M34 30 L28 12 M42 30 L40 6 M50 30 L52 10" stroke="#4a4458" stroke-width="1" opacity=".8"/>' + ink(brush(wing, 0.2), 1.1, 0.9) + '</g>'
      + wash(body, '#221a2e', 0.4, 0) + '<path d="M20 38 Q40 42 58 36" stroke="#4a4458" stroke-width="1.4" fill="none"/>' + ink(brush(body, 0.2), 1.3, 0.95)
      + '<path d="M80 30 L90 33 L80 36 Z" fill="#3a3444" stroke="' + INK + '" stroke-width="1"/><circle cx="74" cy="30" r="1.8" fill="#ffd23f"/></svg>';
  },

  // ---------- Ethereal: things not of this world ----------

  /** Ethereal: a little paper boat carrying a lit lantern, 100 by 80 units, with rings of ripple under it. */
  storyLanternBoat() {
    const hull = polyPts([[6, 52], [94, 52], [76, 70], [24, 70]], 6), sail = polyPts([[50, 52], [50, 14], [74, 50]], 4), sailB = polyPts([[48, 52], [48, 20], [28, 50]], 4);
    return '<svg viewBox="0 0 100 80" style="overflow:visible"><ellipse class="bripple" cx="50" cy="72" rx="44" ry="5" fill="none" stroke="#dcd6ff" stroke-width="1.4" opacity=".6"/>'
      + wash(sailB, '#e8e0f8', 0.3, 0) + ink(brush(sailB, 0.2), 1.2, 0.85) + wash(sail, '#fbf6ea', 0.3, 0) + '<path d="M50 52 L66 40" stroke="' + INK + '" stroke-width=".7" opacity=".5"/>' + ink(brush(sail, 0.2), 1.3, 0.9)
      + wash(hull, '#f4ecd8', 0.4, 0) + '<path d="M20 58 L80 58" stroke="' + INK + '" stroke-width=".8" opacity=".5"/>' + ink(brush(hull, 0.3), 1.5, 0.95)
      + '<g class="blamp"><circle cx="30" cy="40" r="14" fill="#ffe9a8" opacity=".3"/><path d="M26 36 L34 36 L35 48 L25 48 Z" fill="#ffd86b" stroke="' + INK + '" stroke-width="1"/><path d="M30 30 L30 36" stroke="' + INK + '" stroke-width="1"/></g></svg>';
  },

  /** Ethereal: a spirit fish, 80 by 40 units: a pale, glowing koi with long trailing fins, see-through, facing right. */
  storySpiritFish() {
    const body = pathPoints('M18 20 C26 8 50 6 64 14 C72 18 74 22 64 26 C50 34 26 32 18 20 Z', 3);
    const tail = pathPoints('M20 20 C10 8 4 6 0 4 C6 14 6 26 0 36 C4 34 10 32 20 20 Z', 3);
    return '<svg viewBox="0 0 80 40" style="overflow:visible"><g opacity=".85">' + wash(tail, '#cfe8ff', 0.3, 0) + '<path d="M18 20 L2 8 M18 20 L2 32" stroke="#8ab0ff" stroke-width=".7"/>' + ink(brush(tail, 0.2), 1, 0.6, '#5a6aa0')
      + wash(body, '#eef6ff', 0.3, 0) + '<path d="M36 12 C40 16 40 24 36 28 M46 11 C50 16 50 24 46 29" stroke="#ff9f7a" stroke-width="3" fill="none" opacity=".6"/>'
      + '<path d="M40 28 C42 36 34 40 30 38 M44 12 C46 4 54 2 56 6" stroke="#cfe8ff" stroke-width="2" fill="none"/>' + ink(brush(body, 0.2), 1.2, 0.7, '#5a6aa0')
      + '<circle cx="62" cy="18" r="1.6" fill="#3a3a6a"/><path d="M70 22 Q76 24 78 30 M70 20 Q78 18 80 12" stroke="#cfe8ff" stroke-width=".8" fill="none"/></g></svg>';
  },

  /**
   * Ethereal: a sky jellyfish, 60 by 110 units, drifting in the air like a jellyfish in water: a
   * pale, glowing bell (class "jbell", which pulses) and long trailing tendrils (class "jtail").
   */
  storySkyJelly(color = '#c9b8ff') {
    const bell = pathPoints('M4 34 C4 12 18 2 30 2 C42 2 56 12 56 34 C50 30 44 36 38 32 C34 36 26 36 22 32 C16 36 10 30 4 34 Z', 3);
    let tails = '';
    for (let k = 0; k < 6; k++) { const x = 10 + k * 8; tails += '<path d="M' + x + ' 34 C' + (x - 6) + ' 54 ' + (x + 6) + ' 72 ' + (x - 2) + ' ' + r1(between(88, 108)) + '" stroke="' + color + '" stroke-width="' + (k % 2 ? 1.2 : 2) + '" fill="none" opacity=".75" stroke-linecap="round"/>'; }
    return '<svg viewBox="0 0 60 110" style="overflow:visible"><g class="jtail" style="transform-origin:30px 34px">' + tails + '</g><g class="jbell" style="transform-origin:30px 34px">'
      + '<path d="' + brush(bell, 0.3) + '" fill="' + color + '" opacity=".45"/><path d="M12 26 C14 14 22 8 30 8" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>'
      + '<path d="M18 30 C20 20 40 20 42 30" stroke="#fff6d8" stroke-width="1.4" fill="none" opacity=".6"/>' + ink(brush(bell, 0.3), 1.3, 0.6, '#4a3a7a') + '</g></svg>';
  },

  /**
   * Ethereal: a floating island far off in the sky, 160 by 140 units: a grassy top with a little
   * tree, a hanging root of rock beneath, and a thread of waterfall (class "wfall", running)
   * pouring off its edge into nothing.
   */
  storyFloatIsle() {
    const rock = pathPoints('M8 40 C30 34 130 34 152 40 C140 60 120 76 96 96 C86 110 80 124 76 136 C70 118 60 104 46 92 C28 76 16 58 8 40 Z', 5);
    const grass = pathPoints('M6 40 C30 26 130 26 154 40 C130 46 30 46 6 40 Z', 5), crown = blob(54, 18, 14, 10, 1, 0.18);
    return '<svg viewBox="0 0 160 140" style="overflow:visible">' + wash(rock, '#6a5a8a', 0.6, 1, 0.3) + hatch(100, 60, 5, 14, INK, 0.3) + hatch(60, 80, 4, 12, INK, 0.25) + ink(brush(rock, 0.5), 1.6, 0.7)
      + wash(grass, '#7aa88a', 0.5, 0) + ink(brush(grass, 0.4), 1.4, 0.7)
      + '<path d="M54 34 L54 22" stroke="' + INK + '" stroke-width="2.4"/>' + wash(crown, '#8ac0a0', 0.6, 0) + ink(brush(crown, 0.4), 1.2, 0.7)
      + '<path class="wfall" d="M132 42 C136 70 134 100 136 140" stroke="#e8f4ff" stroke-width="4" fill="none" stroke-dasharray="10 6" opacity=".8"/>'
      + '<path class="wfall" d="M136 42 C141 72 139 100 142 140" stroke="#bcd8ff" stroke-width="2" fill="none" stroke-dasharray="6 8" opacity=".7"/></svg>';
  },

  /**
   * Ethereal: the stag as a constellation, 200 by 160 units: stars joined by faint lines (class
   * "cline", drawn in one by one) in the shape of a stag with tall antlers, facing right.
   */
  storyStarStag() {
    const P = { tail: [30, 70], rump: [46, 66], back: [100, 62], wither: [130, 56], neck: [146, 40], head: [160, 30], nose: [178, 36], ear: [150, 22],
      a1: [150, 4], a2: [138, -14], a3: [162, -10], a4: [170, 0], b1: [158, -24], hipF: [50, 96], hindF: [44, 140], chest: [130, 92], foreF: [136, 140], belly: [96, 90] };
    const lines = [['tail', 'rump'], ['rump', 'back'], ['back', 'wither'], ['wither', 'neck'], ['neck', 'head'], ['head', 'nose'], ['head', 'ear'], ['ear', 'a1'], ['a1', 'a2'], ['a1', 'a3'], ['a3', 'b1'], ['a3', 'a4'],
      ['rump', 'hipF'], ['hipF', 'hindF'], ['wither', 'chest'], ['chest', 'foreF'], ['chest', 'belly'], ['belly', 'hipF']];
    let out = '<svg viewBox="0 -30 200 180" style="overflow:visible">';
    lines.forEach(([a, b], i) => { out += '<path class="cline" style="--i:' + i + '" d="M' + P[a] + ' L' + P[b] + '" stroke="#dcd6ff" stroke-width="1.1" stroke-dasharray="80" stroke-dashoffset="80" opacity=".7"/>'; });
    Object.values(P).forEach(([x, y], i) => { const r = i % 4 ? 2 : 3.2; out += '<g class="cstar" style="--i:' + i + '"><circle cx="' + x + '" cy="' + y + '" r="' + (r * 3) + '" fill="#cfc4ff" opacity=".25"/><path d="M' + (x - r * 2) + ' ' + y + ' L' + (x + r * 2) + ' ' + y + ' M' + x + ' ' + (y - r * 2) + ' L' + x + ' ' + (y + r * 2) + '" stroke="#fff" stroke-width=".6" opacity=".7"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fffbe8"/></g>'; });
    return out + '</svg>';
  },

  // ---------- Celestial: the heavens ----------

  /** Celestial: a comet, 300 by 60 units, head at the right: a bright icy head and a long, forked tail of light. */
  storyComet() {
    const tail = pathPoints('M290 30 C220 12 120 8 0 2 C110 18 200 24 250 30 C200 36 110 44 10 58 C130 52 220 48 290 30 Z', 6);
    const head = blob(286, 30, 11, 10, 1, 0.15);
    return '<svg viewBox="0 0 300 60" style="overflow:visible">' + wash(tail, '#bfe4ff', 2, 2, 0.25) + '<path d="M286 30 C200 26 120 22 30 14 M286 30 C200 34 130 40 40 48" stroke="#fff" stroke-width="1.4" fill="none" opacity=".6" stroke-dasharray="14 8"/>'
      + ink(brush(tail, 1.5), 1.1, 0.4, '#1a2a5a') + '<circle cx="286" cy="30" r="24" fill="#dff2ff" opacity=".25"/>' + wash(head, '#f4fbff', 1, 1, 0.5) + ink(brush(head, 1), 1.4, 0.7, '#1a2a5a')
      + '<path d="M281 26 Q284 22 289 24" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
  },

  /**
   * Celestial: a ringed planet, 140 by 80 units: a banded ball with the back half of its ring
   * behind it and the front half crossing in front, a little moon beside it.
   */
  storyRingedPlanet(color = '#e8b87a', band = '#c88a52') {
    const ball = blob(70, 40, 30, 14, 1, 0.04), ring = (from, to) => { let d = ''; for (let k = 0; k <= 20; k++) { const a = from + (to - from) * k / 20; d += (k ? ' L' : 'M') + r1(70 + Math.cos(a) * 64) + ' ' + r1(40 + Math.sin(a) * 14); } return d; };
    return '<svg viewBox="0 0 140 80" style="overflow:visible">' + '<path d="' + ring(Math.PI, 2 * Math.PI) + '" stroke="#f4dcae" stroke-width="7" fill="none" opacity=".75"/>' + ink(ring(Math.PI, 2 * Math.PI), 1, 0.5, '#2a1a3a')
      + wash(ball, color, 1.5, 1, 0.4) + '<path d="M44 30 Q70 26 96 30 M42 44 Q70 40 98 44 M46 54 Q70 50 94 54" stroke="' + band + '" stroke-width="4" fill="none" opacity=".7"/>'
      + '<path d="M54 22 Q62 14 74 14" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".6"/>' + ink(brush(ball, 1), 1.6, 0.8, '#2a1a3a')
      + '<path d="' + ring(0, Math.PI) + '" stroke="#f4dcae" stroke-width="7" fill="none" opacity=".9"/>' + ink(ring(0, Math.PI), 1.2, 0.6, '#2a1a3a')
      + '<circle cx="128" cy="12" r="6" fill="#d8d8f0"/>' + ink(brush(blob(128, 12, 6, 8, 1, 0.05), 0.5), 1, 0.7, '#2a1a3a') + '</svg>';
  },

  /**
   * Celestial: the old astronomer, 70 by 100 units: a bearded figure in a long starry robe and a
   * pointed hat, one arm raised (class "aarm", which points up at the sky when the parent gets
   * "point") and a rolled star chart under the other.
   */
  storyAstronomer() {
    const robe = polyPts([[26, 40], [44, 40], [56, 98], [14, 98]], 8), hat = polyPts([[20, 26], [50, 26], [40, 18], [30, -2]], 6);
    let stars = '';
    for (const [x, y] of [[24, 60], [40, 70], [30, 84], [46, 90], [34, 52]]) stars += '<path d="M' + x + ' ' + (y - 3) + ' L' + (x + 1) + ' ' + (y - 1) + ' L' + (x + 3) + ' ' + y + ' L' + (x + 1) + ' ' + (y + 1) + ' L' + x + ' ' + (y + 3) + ' L' + (x - 1) + ' ' + (y + 1) + ' L' + (x - 3) + ' ' + y + ' L' + (x - 1) + ' ' + (y - 1) + ' Z" fill="#ffe9a8"/>';
    return '<svg viewBox="0 0 70 100" style="overflow:visible">' + wash(robe, '#3a3a8a', 2, 1, 0.4) + stars + ink(brush(robe, 1), 1.6, 0.9)
      + '<path d="M14 64 L4 70 L6 76 L18 72 Z" fill="#f4e6c0" stroke="' + INK + '" stroke-width="1.2"/>'   // the rolled chart
      + '<circle cx="35" cy="32" r="8" fill="#f2d2b0" stroke="' + INK + '" stroke-width="1.3"/><path d="M28 34 Q35 54 42 34 Z" fill="#eeeef8" stroke="' + INK + '" stroke-width="1.1"/>'
      + '<circle cx="32" cy="31" r="1" fill="' + INK + '"/><circle cx="38" cy="31" r="1" fill="' + INK + '"/>'
      + wash(hat, '#2e2e78', 1.5, 1, 0.4) + '<path d="M34 10 L35 12 L37 12 L35.6 13.4 L36 15.6 L34 14.4 L32 15.6 L32.4 13.4 L31 12 L33 12 Z" fill="#ffe9a8"/>' + ink(brush(hat, 1), 1.5, 0.9)
      + '<g class="aarm" style="transform-origin:44px 44px"><path d="M44 44 L58 52 L60 46" stroke="#3a3a8a" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M44 44 L58 52 L60 46" stroke="' + INK + '" stroke-width="1.2" fill="none" opacity=".7"/><circle cx="60" cy="44" r="2.6" fill="#f2d2b0" stroke="' + INK + '" stroke-width="1"/></g></svg>';
  },

  /**
   * Celestial: the moon as a sleeping face, 100 by 100 units: a crescent with a closed eye and a
   * nightcap (class "meyes" for the sleeping eye, "mawake" for the open one shown on "awake").
   */
  storyMoonFace() {
    const cres = pathPoints('M60 6 C30 8 10 30 10 54 C10 80 32 98 60 96 C40 86 30 70 30 52 C30 32 40 16 60 6 Z', 4);
    const cap = polyPts([[34, 18], [58, 6], [80, -10], [92, 4]], 6);
    return '<svg viewBox="0 0 100 100" style="overflow:visible"><circle cx="40" cy="52" r="56" fill="#fff6c8" opacity=".12"/>' + wash(cres, '#fff1b8', 2, 2, 0.35)
      + '<circle cx="22" cy="64" r="4" fill="#ffb8a8" opacity=".6"/>' + ink(brush(cres, 1.2), 1.8, 0.85)
      + '<path class="meyes" d="M18 46 Q23 50 28 46" stroke="' + INK + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
      + '<g class="mawake"><ellipse cx="23" cy="46" rx="3" ry="4" fill="#fff"/><circle cx="24" cy="46" r="2" fill="' + INK + '"/></g>'
      + '<path d="M16 72 Q22 76 27 72" stroke="' + INK + '" stroke-width="1.4" fill="none" stroke-linecap="round"/>'
      + wash(cap, '#6a5ab8', 1.5, 1, 0.4) + ink(brush(cap, 1), 1.4, 0.85) + '<circle cx="94" cy="6" r="6" fill="#fff6e8" stroke="' + INK + '" stroke-width="1.2"/></svg>';
  },

  /**
   * Celestial: a sky ship, 200 by 150 units: a little galleon whose sails are spangled with stars,
   * a lantern at its stern and a crescent pennant flying from the mast (class "pennant", which waves).
   */
  storySkyShip() {
    const hull = pathPoints('M10 104 C40 118 160 118 192 98 L178 124 C140 140 60 140 26 126 Z', 6);
    const sail = (x0, top, w) => polyPts([[x0, top], [x0 + w, top + 6], [x0 + w - 4, 92], [x0 + 4, 94]], 8);
    let out = '<svg viewBox="0 0 200 150" style="overflow:visible"><path d="M100 98 L100 6 M60 100 L60 30 M140 98 L140 36" stroke="' + INK + '" stroke-width="3"/>';
    [[40, 34, 40], [78, 12, 44], [122, 40, 36]].forEach(([x0, top, w]) => {
      const s = sail(x0, top, w);
      out += wash(s, '#f6ecd4', 2, 1, 0.4) + ink(brush(s, 1), 1.3, 0.8);
      for (let k = 0; k < 3; k++) out += '<circle cx="' + r1(x0 + w * (0.3 + 0.2 * k)) + '" cy="' + r1(top + 20 + k * 18) + '" r="2.2" fill="#e8b84a"/>';
    });
    out += wash(hull, '#5a3a8a', 2, 1, 0.4) + '<path d="M22 116 C70 126 140 126 184 110" stroke="#e8b84a" stroke-width="2.4" fill="none"/>' + ink(brush(hull, 1.2), 1.8, 0.9);
    for (let k = 0; k < 5; k++) out += '<circle cx="' + (50 + k * 26) + '" cy="124" r="3.2" fill="#ffe9a8" stroke="' + INK + '" stroke-width="1"/>';
    return out + '<path class="pennant" d="M100 6 L126 12 L100 18 Z" fill="#ffe07a" stroke="' + INK + '" stroke-width="1.1" style="transform-origin:100px 12px"/>'
      + '<g class="slamp"><circle cx="188" cy="88" r="12" fill="#ffe9a8" opacity=".35"/><rect x="184" y="82" width="8" height="12" rx="2" fill="#ffd86b" stroke="' + INK + '" stroke-width="1"/></g></svg>';
  },

  /**
   * Celestial: the star whale painted in, 360 by 150 units, facing left: a deep-blue body full of
   * stars, pale belly grooves, a fin, and a tail that beats (class "wtail").
   */
  storyStarWhale() {
    const body = pathPoints('M20 80 C30 40 100 22 180 30 C240 36 280 56 300 70 C280 92 230 116 160 118 C90 120 30 110 20 80 Z', 8);
    const tail = pathPoints('M296 70 C316 56 330 34 352 22 C346 46 344 60 356 76 C338 80 320 82 296 74 Z', 5), fin = pathPoints('M140 108 C150 128 170 140 186 142 C178 126 172 116 168 110 Z', 4);
    let stars = '';
    for (let k = 0; k < 26; k++) { const x = between(40, 280), y = between(44, 104); stars += '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(between(0.8, 2.2)) + '" fill="#fff6d8" opacity="' + r1(between(0.5, 1)) + '"/>'; }
    return '<svg viewBox="0 0 360 150" style="overflow:visible"><g class="wtail" style="transform-origin:296px 72px">' + wash(tail, '#2a3a8a', 2, 1, 0.4) + ink(brush(tail, 1), 1.6, 0.8, '#0c1030') + '</g>'
      + wash(body, '#2a3a8a', 3, 2, 0.3) + '<path d="M30 92 C80 112 160 114 230 104" stroke="#9ab4ff" stroke-width="1.4" fill="none" opacity=".6"/><path d="M40 100 C90 116 160 118 220 110" stroke="#9ab4ff" stroke-width="1.2" fill="none" opacity=".5"/>'
      + stars + ink(brush(body, 2), 2, 0.8, '#0c1030') + wash(fin, '#24307a', 1.5, 1, 0.4) + ink(brush(fin, 1), 1.4, 0.8, '#0c1030')
      + '<circle cx="56" cy="70" r="3.4" fill="#fff6d8"/><circle cx="57" cy="69" r="1.2" fill="#0c1030"/><path d="M22 84 Q40 90 64 86" stroke="#0c1030" stroke-width="1.6" fill="none"/></svg>';
  },

  /**
   * Celestial: the astronomer's star chart, 160 by 110 units: parchment with a ruled grid, old
   * constellations, and a new star (class "newmark") ringed in red ink when it is found.
   */
  storyStarChart() {
    const sheet = boxPts(6, 8, 154, 102, 20);
    let grid = '';
    for (let k = 1; k < 5; k++) grid += '<path d="M' + (6 + k * 30) + ' 10 L' + (6 + k * 30) + ' 100 M8 ' + (8 + k * 19) + ' L152 ' + (8 + k * 19) + '" stroke="#b89a6a" stroke-width=".6" opacity=".6"/>';
    const con = [[20, 30], [38, 22], [52, 34], [44, 52], [70, 70], [90, 60], [112, 78], [130, 66]];
    grid += '<path d="M' + con.map(p => p.join(' ')).join(' L') + '" stroke="#5a4630" stroke-width=".9" fill="none" stroke-dasharray="3 2"/>' + con.map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="2" fill="#3a2a18"/>').join('');
    return '<svg viewBox="0 0 160 110" style="overflow:visible">' + wash(sheet, '#f2e4c0', 2, 1, 0.5) + grid + ink(brush(sheet, 1.5), 1.6, 0.75)
      + '<path d="M2 6 C2 2 10 2 10 6 L10 106 C10 110 2 110 2 106 Z" fill="#d8c294" stroke="' + INK + '" stroke-width="1.2"/>'
      + '<g class="newmark"><circle cx="110" cy="30" r="3" fill="#3a2a18"/><path d="M98 30 C98 18 124 18 123 30 C122 42 98 42 99 28" stroke="#c0302a" stroke-width="1.8" fill="none" stroke-dasharray="80" stroke-dashoffset="80"/>'
      + '<path d="M124 22 L140 14" stroke="#c0302a" stroke-width="1.2"/><path d="M140 10 L150 10" stroke="#c0302a" stroke-width="1.2"/></g></svg>';
  },

  /**
   * Celestial: a small planet, 60 by 60 units, in one of three kinds: 'rock' (cratered), 'gas'
   * (banded, with a storm spot) or 'ice' (pale, with frost caps), lit from the top left.
   */
  storyPlanet(kind = 'rock', color = '#c87a5a') {
    const ball = blob(30, 30, 24, 14, 1, 0.04);
    let marks = '';
    if (kind === 'rock') for (const [x, y, r] of [[22, 22, 4], [36, 34, 5], [24, 40, 3], [40, 20, 2.5]]) marks += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + INK + '" opacity=".22"/><path d="M' + (x - r) + ' ' + y + ' A' + r + ' ' + r + ' 0 0 1 ' + (x + r) + ' ' + y + '" stroke="#fff" stroke-width=".8" fill="none" opacity=".4"/>';
    if (kind === 'gas') marks = '<path d="M8 22 Q30 18 52 22 M6 32 Q30 28 54 32 M8 42 Q30 38 52 42" stroke="' + INK + '" stroke-width="3" fill="none" opacity=".18"/><ellipse cx="38" cy="38" rx="6" ry="3.4" fill="#c0302a" opacity=".6"/>';
    if (kind === 'ice') marks = '<path d="M14 14 Q30 4 46 14 Q30 18 14 14 Z M14 46 Q30 56 46 46 Q30 42 14 46 Z" fill="#fff" opacity=".8"/>';
    return '<svg viewBox="0 0 60 60" style="overflow:visible">' + wash(ball, color, 1.2, 1, 0.4) + marks
      + '<path d="M44 46 A24 24 0 0 1 10 40 A22 22 0 0 0 44 46 Z" fill="' + INK + '" opacity=".25"/><path d="M14 22 Q18 12 28 9" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"/>'
      + ink(brush(ball, 0.8), 1.5, 0.85) + '</svg>';
  },

  /** Celestial: a glass jar, 40 by 52 units, with a caught star glowing inside it (class "jstar", which pulses) and a cork. */
  storyStarJar() {
    const jar = pathPoints('M10 12 L30 12 C36 18 38 28 36 44 C34 50 6 50 4 44 C2 28 4 18 10 12 Z', 4);
    return '<svg viewBox="0 0 40 52" style="overflow:visible"><g class="jstar"><circle cx="20" cy="32" r="16" fill="#fff1b8" opacity=".35"/>'
      + '<path d="M20 22 L23 29 L30 30 L25 35 L26 42 L20 38 L14 42 L15 35 L10 30 L17 29 Z" fill="#ffe07a" stroke="' + INK + '" stroke-width="1"/></g>'
      + '<path d="' + brush(jar, 0.6) + '" fill="#cfe8ff" fill-opacity=".25"/>' + ink(brush(jar, 0.6), 1.4, 0.8) + '<path d="M8 20 Q6 32 8 42" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>'
      + '<rect x="11" y="4" width="18" height="9" rx="2" fill="#b0824a" stroke="' + INK + '" stroke-width="1.2"/></svg>';
  },

  /**
   * Celestial: the view through the astronomer's telescope, 200 by 200 units: a brass eyepiece
   * ring with screws and a crosshair, and inside it a close-up of a ringed planet and its moons.
   */
  storyEyepiece() {
    const rim = blob(100, 100, 92, 24, 1, 0.01), inner = blob(100, 100, 80, 24, 1, 0.01);
    let screws = '', ticks = '';
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; screws += '<circle cx="' + r1(100 + Math.cos(a) * 86) + '" cy="' + r1(100 + Math.sin(a) * 86) + '" r="3.4" fill="#8a6a2a" stroke="' + INK + '" stroke-width="1"/>'; }
    for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12; ticks += '<path d="M' + r1(100 + Math.cos(a) * 74) + ' ' + r1(100 + Math.sin(a) * 74) + ' L' + r1(100 + Math.cos(a) * (k % 6 ? 78 : 80)) + ' ' + r1(100 + Math.sin(a) * (k % 6 ? 78 : 80)) + '" stroke="#bfe0ff" stroke-width="1" opacity=".6"/>'; }
    const planet = ART.storyRingedPlanet('#e8b87a', '#c88a52').replace('<svg viewBox="0 0 140 80" style="overflow:visible">', '<svg x="40" y="62" width="120" height="70" viewBox="0 0 140 80" overflow="visible">');
    return '<svg viewBox="0 0 200 200" style="overflow:visible">' + wash(inner, '#0e1438', 1, 0) + '<circle cx="70" cy="60" r="1.4" fill="#fff"/><circle cx="140" cy="150" r="1" fill="#fff"/><circle cx="150" cy="56" r="1.6" fill="#fff"/><circle cx="56" cy="140" r="1.2" fill="#fff"/>'
      + '<g class="eplanet">' + planet + '</g>' + ticks + '<path d="M100 24 L100 176 M24 100 L176 100" stroke="#bfe0ff" stroke-width=".8" opacity=".35"/>'
      + '<path d="' + brush(rim, 1) + ' ' + brush(inner, 1) + '" fill="#c8a04a" fill-rule="evenodd"/><path d="M30 70 A76 76 0 0 1 70 28" stroke="#ffe9a8" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/>'
      + ink(brush(rim, 1), 2, 0.85) + ink(brush(inner, 1), 1.4, 0.7) + screws + '</svg>';
  },

  /**
   * Celestial: the lamplighter of the stars, 50 by 80 units: a small figure in a coat and cap
   * holding up a long pole with a flame at its tip (class "lflame", which flickers).
   */
  storyLamplighter() {
    const coat = polyPts([[18, 34], [32, 34], [38, 76], [12, 76]], 8);
    return '<svg viewBox="0 0 50 80" style="overflow:visible"><path d="M30 42 L48 -4" stroke="#8a5a2a" stroke-width="2.4" stroke-linecap="round"/>' + ink('M30 42 L48 -4', 0.8, 0.6)
      + '<g class="lflame"><circle cx="48" cy="-8" r="8" fill="#ffe07a" opacity=".35"/><path d="M48 -14 C52 -9 51 -5 48 -4 C45 -5 44 -9 48 -14 Z" fill="#ffb84a" stroke="' + INK + '" stroke-width=".8"/></g>'
      + wash(coat, '#3a6a6a', 1.5, 1, 0.4) + ink(brush(coat, 1), 1.4, 0.9) + '<path d="M20 76 L18 80 M30 76 L32 80" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>'
      + '<circle cx="25" cy="27" r="7" fill="#f2d2b0" stroke="' + INK + '" stroke-width="1.2"/><path d="M17 24 Q25 14 33 24 Z" fill="#2a3a5a" stroke="' + INK + '" stroke-width="1"/>'
      + '<path d="M28 40 L32 44" stroke="#3a6a6a" stroke-width="5" stroke-linecap="round"/></svg>';
  },

  // ---------- Relic: the desert, the tomb and the treasure ----------

  /** Relic: a camel train in silhouette, 260 by 70 units: three camels nose to tail, a rider on the first, a rope between them. */
  storyCamelTrain() {
    const camel = (x, rider) => {
      const body = pathPoints('M' + (x + 8) + ' 40 C' + (x + 10) + ' 26 ' + (x + 18) + ' 18 ' + (x + 26) + ' 28 C' + (x + 32) + ' 16 ' + (x + 42) + ' 18 ' + (x + 46) + ' 32 L' + (x + 56) + ' 20 L' + (x + 64) + ' 20 L' + (x + 62) + ' 26 L' + (x + 52) + ' 40 C' + (x + 40) + ' 46 ' + (x + 20) + ' 46 ' + (x + 8) + ' 40 Z', 4);
      let out = '<g class="camel">' + '<path d="' + brush(body, 0.6) + '" fill="#3a2410"/>';
      out += '<g class="clegs"><path d="M' + (x + 14) + ' 42 L' + (x + 12) + ' 66 M' + (x + 20) + ' 42 L' + (x + 22) + ' 66" stroke="#3a2410" stroke-width="3" stroke-linecap="round"/></g>';
      out += '<g class="clegs b"><path d="M' + (x + 40) + ' 42 L' + (x + 42) + ' 66 M' + (x + 46) + ' 40 L' + (x + 44) + ' 66" stroke="#3a2410" stroke-width="3" stroke-linecap="round"/></g>';
      if (rider) out += '<path d="M' + (x + 30) + ' 22 L' + (x + 28) + ' 6 C' + (x + 28) + ' 0 ' + (x + 36) + ' 0 ' + (x + 36) + ' 6 L' + (x + 36) + ' 22 Z" fill="#3a2410"/><path d="M' + (x + 26) + ' 6 L' + (x + 38) + ' 4" stroke="#3a2410" stroke-width="3"/>';
      return out + '</g>';
    };
    return '<svg viewBox="0 0 260 70" style="overflow:visible"><path d="M70 26 Q80 34 92 30 M150 26 Q160 34 172 30" stroke="#3a2410" stroke-width="1" fill="none"/>' + camel(176, true) + camel(96, false) + camel(16, false) + '</svg>';
  },

  /**
   * Relic: a great sphinx half sunk in the sand, 200 by 130 units, facing left: a striped
   * headdress, a weathered face and paws, and eyes (class "seyes") that can blaze with light.
   */
  storySphinx() {
    const body = pathPoints('M20 120 L30 96 C50 86 110 84 150 84 C170 84 190 96 196 120 Z', 8), head = pathPoints('M40 96 L36 50 C36 24 52 10 70 10 C88 10 104 24 104 50 L100 96 Z', 6);
    const paws = pathPoints('M0 120 L4 108 C10 102 34 102 40 106 L40 120 Z', 4), face = pathPoints('M54 34 C54 26 86 26 86 34 L84 66 C80 76 60 76 56 66 Z', 4);
    let stripes = '';
    for (let k = 0; k < 6; k++) stripes += '<path d="M' + (40 + k * 2) + ' ' + (48 + k * 8) + ' L' + (52 - k) + ' ' + (48 + k * 8) + ' M' + (100 - k * 2) + ' ' + (48 + k * 8) + ' L' + (88 + k) + ' ' + (48 + k * 8) + '" stroke="#3a5a8a" stroke-width="4"/>';
    return '<svg viewBox="0 0 200 130" style="overflow:visible">' + wash(body, '#c8a060', 3, 1, 0.4) + hatch(120, 96, 6, 14, INK, 0.3) + ink(brush(body, 1.5), 1.8, 0.8)
      + wash(paws, '#c8a060', 1.5, 1, 0.4) + ink(brush(paws, 0.8), 1.4, 0.8) + wash(head, '#d8b070', 2, 1, 0.4) + stripes + ink(brush(head, 1), 1.8, 0.85)
      + wash(face, '#c89a58', 1, 1, 0.4) + ink(brush(face, 0.6), 1.3, 0.8) + '<path d="M66 54 L70 62 L74 54" stroke="' + INK + '" stroke-width="1.2" fill="none"/><path d="M62 68 Q70 71 78 68" stroke="' + INK + '" stroke-width="1.4" fill="none"/>'
      + '<path d="M86 20 L92 30 M60 80 L54 92" stroke="' + INK + '" stroke-width="1" opacity=".5"/>'   // cracks
      + '<g class="seyes"><ellipse cx="62" cy="44" rx="5" ry="2.6" fill="#3a2614"/><ellipse cx="78" cy="44" rx="5" ry="2.6" fill="#3a2614"/></g>'
      + '<g class="sglow"><circle cx="62" cy="44" r="9" fill="#ffd86b" opacity=".5"/><circle cx="78" cy="44" r="9" fill="#ffd86b" opacity=".5"/><ellipse cx="62" cy="44" rx="4" ry="2" fill="#fff6c8"/><ellipse cx="78" cy="44" rx="4" ry="2" fill="#fff6c8"/></g></svg>';
  },

  /**
   * Relic: the explorer, 60 by 90 units, facing right: a wide-brimmed hat, a khaki coat, a
   * satchel, a lantern held out (class "elamp") and a spade over the other shoulder (class
   * "espade", which digs when the parent gets "dig").
   */
  storyExplorer() {
    const coat = polyPts([[20, 36], [38, 36], [44, 78], [14, 78]], 8), hat = pathPoints('M8 22 C14 18 44 18 52 22 C46 24 14 24 8 22 Z', 4), crown = pathPoints('M18 21 C18 8 42 8 42 21 Z', 4);
    return '<svg viewBox="0 0 60 90" style="overflow:visible"><g class="espade" style="transform-origin:22px 44px"><path d="M22 44 L4 84" stroke="#7a5a32" stroke-width="2.6" stroke-linecap="round"/><path d="M0 80 L8 90 L12 84 L6 76 Z" fill="#9aa0a8" stroke="' + INK + '" stroke-width="1"/></g>'
      + '<path d="M20 78 L18 88 M36 78 L40 88" stroke="#4a3a2a" stroke-width="4" stroke-linecap="round"/>' + wash(coat, '#b8a070', 1.5, 1, 0.4) + '<path d="M22 38 L40 66" stroke="#6a4a2a" stroke-width="2"/><rect x="36" y="62" width="10" height="9" rx="2" fill="#8a5a2a" stroke="' + INK + '" stroke-width="1"/>' + ink(brush(coat, 1), 1.5, 0.9)
      + '<circle cx="30" cy="28" r="8" fill="#f0c8a0" stroke="' + INK + '" stroke-width="1.2"/><circle cx="33" cy="27" r="1" fill="' + INK + '"/><path d="M30 33 Q34 34 36 32" stroke="' + INK + '" stroke-width="1" fill="none"/>'
      + wash(crown, '#8a6a3a', 1, 1, 0.4) + '<path d="M18 19 L42 19" stroke="#4a2a1a" stroke-width="2.4"/>' + ink(brush(crown, 0.5), 1.2, 0.9) + wash(hat, '#9a7a4a', 1, 0) + ink(brush(hat, 0.5), 1.2, 0.9)
      + '<path d="M36 42 L50 48" stroke="#b8a070" stroke-width="5" stroke-linecap="round"/><g class="elamp"><path d="M50 46 L50 50" stroke="' + INK + '" stroke-width="1"/><circle cx="51" cy="56" r="9" fill="#ffd86b" opacity=".35"/><rect x="47" y="50" width="8" height="10" rx="2" fill="#ffe07a" stroke="' + INK + '" stroke-width="1.1"/></g></svg>';
  },

  /**
   * Relic: a standing sarcophagus, 60 by 140 units: a painted gold-and-blue case (class "lid",
   * which slides aside) with a mummy inside (class "mummy"; its arm, class "marm", waves).
   */
  storySarcophagus() {
    const box = pathPoints('M10 136 L8 40 C8 10 52 10 52 40 L50 136 Z', 6), lid = pathPoints('M12 134 L10 40 C10 14 50 14 50 40 L48 134 Z', 6);
    let wraps = '';
    for (let y = 30; y < 130; y += 7) wraps += '<path d="M16 ' + y + ' Q30 ' + (y + 4) + ' 44 ' + (y - 2) + '" stroke="#b8a888" stroke-width="1.2" fill="none"/>';
    const lidArt = wash(lid, '#e0b040', 1.5, 1, 0.4) + '<path d="M18 30 C18 20 42 20 42 30 L40 60 L20 60 Z" fill="#3a5aa8" stroke="' + INK + '" stroke-width="1.2"/><path d="M22 34 C22 28 38 28 38 34 L37 52 C34 58 26 58 23 52 Z" fill="#f0c060" stroke="' + INK + '" stroke-width="1"/>'
      + '<path d="M26 40 L29 40 M31 40 L34 40" stroke="' + INK + '" stroke-width="1.6"/><path d="M18 70 L42 70 M18 82 L42 82 M18 94 L42 94" stroke="#3a5aa8" stroke-width="4"/><path d="M24 104 L36 104 L30 118 Z" fill="#c0302a"/>' + ink(brush(lid, 0.8), 1.6, 0.9);
    return '<svg viewBox="0 0 60 140" style="overflow:visible">' + wash(box, '#2a1a10', 1.5, 0) + ink(brush(box, 0.8), 1.8, 0.9)
      + '<g class="mummy"><path d="M16 136 L16 36 C16 18 44 18 44 36 L44 136 Z" fill="#e8dcc0" stroke="' + INK + '" stroke-width="1.2"/>' + wraps
      + '<circle cx="25" cy="36" r="2.4" fill="#ffd86b"/><circle cx="35" cy="36" r="2.4" fill="#ffd86b"/>'
      + '<g class="marm" style="transform-origin:44px 60px"><path d="M44 60 L58 46 L60 34" stroke="#e8dcc0" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M44 60 L58 46 L60 34" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".6"/><path d="M52 50 L56 54 M56 42 L60 44" stroke="#b8a888" stroke-width="1"/></g></g>'
      + '<g class="lid">' + lidArt + '</g></svg>';
  },

  /** Relic: a golden cartouche of glyphs, 50 by 150 units, glyphs drawn as ink shapes (an ankh, an eye, a bird, a scarab, waves). */
  storyCartouche() {
    const frame = pathPoints('M8 20 C8 6 42 6 42 20 L42 134 C42 144 8 144 8 134 Z', 6);
    const glyphs = '<path d="M25 18 C19 18 19 28 25 30 C31 28 31 18 25 18 Z M25 30 L25 46 M17 34 L33 34" stroke="#5a3a10" stroke-width="2.4" fill="none"/>'
      + '<path d="M13 58 Q25 48 37 58 Q25 64 13 58 Z" stroke="#5a3a10" stroke-width="2" fill="none"/><circle cx="25" cy="57" r="3" fill="#5a3a10"/><path d="M22 62 L19 70 M30 62 Q34 70 30 72" stroke="#5a3a10" stroke-width="1.6" fill="none"/>'
      + '<path d="M14 92 C16 82 26 80 30 84 L36 80 L32 88 C32 94 26 98 18 96 Z M22 96 L20 102 M26 96 L28 102" stroke="#5a3a10" stroke-width="1.8" fill="none"/>'
      + '<ellipse cx="25" cy="114" rx="7" ry="5" fill="#5a3a10"/><path d="M18 110 L12 106 M18 118 L12 122 M32 110 L38 106 M32 118 L38 122" stroke="#5a3a10" stroke-width="1.6"/>'
      + '<path d="M12 132 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3" stroke="#3a5aa8" stroke-width="1.8" fill="none"/>';
    return '<svg viewBox="0 0 50 150" style="overflow:visible">' + wash(frame, '#e8c060', 1.5, 1, 0.4) + glyphs + ink(brush(frame, 0.8), 2, 0.85) + '<path d="M6 146 L44 146" stroke="' + INK + '" stroke-width="3"/></svg>';
  },

  /** Relic: the Eye of Horus in gold, 120 by 80 units, its lid (class "elid") able to close and open. */
  storyEyeHorus() {
    const eye = pathPoints('M8 34 C30 12 80 10 110 30 C80 48 34 50 8 34 Z', 4);
    return '<svg viewBox="0 0 120 80" style="overflow:visible"><circle cx="58" cy="32" r="44" fill="#ffd86b" opacity=".18"/><path d="M10 18 C40 4 84 4 112 18" stroke="#e0a92e" stroke-width="5" fill="none" stroke-linecap="round"/>'
      + wash(eye, '#fff6d8', 1, 0) + '<circle cx="58" cy="30" r="12" fill="#2a5aa8" stroke="' + INK + '" stroke-width="1.4"/><circle cx="58" cy="30" r="5" fill="' + INK + '"/><circle cx="54" cy="26" r="2" fill="#fff"/>'
      + ink(brush(eye, 0.6), 3.4, 0.95, '#a8741a') + '<path d="M50 46 L48 74 M48 74 Q40 78 36 70 M70 44 C80 56 96 60 100 74 C102 80 92 80 94 72" stroke="#a8741a" stroke-width="4" fill="none" stroke-linecap="round"/>'
      + '<path class="elid" d="M8 34 C30 12 80 10 110 30 C80 32 34 34 8 34 Z" fill="#e0a92e" stroke="#a8741a" stroke-width="2"/></svg>';
  },

  /** Relic: a treasure chest, 100 by 80 units: banded wood, a lid (class "clid") that swings open, gold heaped inside. */
  storyChest() {
    const box = boxPts(8, 38, 92, 78, 16), lid = pathPoints('M8 38 C8 14 92 14 92 38 Z', 6);
    let gold = '';
    for (let k = 0; k < 12; k++) gold += '<ellipse cx="' + r1(between(16, 84)) + '" cy="' + r1(between(30, 40)) + '" rx="6" ry="3" fill="#ffd86b" stroke="#a8741a" stroke-width=".8"/>';
    return '<svg viewBox="0 0 100 80" style="overflow:visible"><ellipse cx="50" cy="32" rx="44" ry="16" fill="#ffe7a8" opacity=".45"/>' + gold + '<path d="M30 30 L36 18 L42 30 Z" fill="#c0302a" stroke="' + INK + '" stroke-width=".8"/><circle cx="66" cy="28" r="4" fill="#4ac0a0" stroke="' + INK + '" stroke-width=".8"/>'
      + wash(box, '#8a5a2a', 1.5, 1, 0.4) + '<path d="M20 38 L20 78 M80 38 L80 78" stroke="#c8a040" stroke-width="5"/><rect x="44" y="40" width="12" height="14" rx="2" fill="#e0b040" stroke="' + INK + '" stroke-width="1.2"/>' + ink(brush(box, 0.8), 1.8, 0.9)
      + '<g class="clid" style="transform-origin:50px 38px">' + wash(lid, '#9a6a32', 1.5, 1, 0.4) + '<path d="M20 36 C20 22 20 20 22 18 M80 36 C80 22 80 20 78 18" stroke="#c8a040" stroke-width="5" fill="none"/>' + ink(brush(lid, 0.8), 1.8, 0.9) + '</g></svg>';
  },

  /** Relic: a heap of treasure, 200 by 100 units: coins, a goblet, a crown, jewels and a vase piled up, glinting. */
  storyTreasurePile() {
    const heap = pathPoints('M0 100 C20 70 60 40 100 36 C140 40 180 70 200 100 Z', 8);
    let coins = '';
    for (let k = 0; k < 34; k++) { const x = between(14, 186), top = 100 - (64 - Math.abs(x - 100) * 0.6), y = between(top + 4, 98); coins += '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="5" ry="2.6" fill="' + pickA(['#ffd86b', '#f0c040', '#e0a92e']) + '" stroke="#a8741a" stroke-width=".7"/>'; }
    return '<svg viewBox="0 0 200 100" style="overflow:visible">' + wash(heap, '#e0a92e', 3, 1, 0.4) + coins + ink(brush(heap, 1.5), 1.6, 0.6, '#6a4410')
      + '<path d="M60 40 L62 20 C54 18 54 8 62 4 L78 4 C86 8 86 18 78 20 L80 40 Z" fill="#f0c040" stroke="' + INK + '" stroke-width="1.3"/><circle cx="70" cy="14" r="3" fill="#c0302a"/>'
      + '<path d="M118 34 L114 18 L122 24 L128 12 L134 24 L142 18 L138 34 Z" fill="#ffd86b" stroke="' + INK + '" stroke-width="1.3"/><circle cx="128" cy="26" r="2.6" fill="#4a7ad8"/>'
      + '<path d="M150 66 L156 56 L164 66 L156 74 Z" fill="#4ac0a0" stroke="' + INK + '" stroke-width="1"/><path d="M36 74 L42 66 L48 74 L42 80 Z" fill="#c0302a" stroke="' + INK + '" stroke-width="1"/>'
      + '<path d="M92 34 C86 30 86 14 92 10 L100 10 C106 14 106 30 100 34 Z" fill="#3a5aa8" stroke="' + INK + '" stroke-width="1.2"/><path d="M88 20 L104 20" stroke="#ffd86b" stroke-width="2"/>'
      + '<g class="glint"><path d="M70 4 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 Z M156 52 l1.6 -5 l1.6 5 l5 1.6 l-5 1.6 l-1.6 5 l-1.6 -5 l-5 -1.6 Z" fill="#fff"/></g></svg>';
  },

  /** Relic: the explorer's wide-brimmed hat on its own, 50 by 24 units (for flinging in the air). */
  storyHat() {
    const hat = pathPoints('M2 18 C10 13 40 13 48 18 C40 21 10 21 2 18 Z', 4), crown = pathPoints('M13 17 C13 2 37 2 37 17 Z', 4);
    return '<svg viewBox="0 0 50 24" style="overflow:visible">' + wash(crown, '#8a6a3a', 1, 1, 0.4) + '<path d="M13 14 L37 14" stroke="#4a2a1a" stroke-width="2.4"/>' + ink(brush(crown, 0.5), 1.2, 0.9) + wash(hat, '#9a7a4a', 1, 0) + ink(brush(hat, 0.5), 1.2, 0.9) + '</svg>';
  },

  /**
   * Relic: a black-and-gold Anubis statue seated on a plinth, 80 by 160 units, facing right, its
   * eye (class "aeye") able to glow.
   */
  storyAnubis() {
    const body = pathPoints('M22 126 L20 92 C20 76 30 66 44 66 C56 66 62 78 60 92 L64 126 Z', 5), head = pathPoints('M34 66 L30 44 L26 14 L34 30 L40 24 L44 40 C52 40 66 44 72 50 L70 56 C60 58 52 58 48 62 L46 70 Z', 4);
    const plinth = boxPts(10, 126, 74, 156, 16), collar = pathPoints('M28 70 C34 80 52 80 58 70 L60 76 C52 88 34 88 26 76 Z', 3);
    return '<svg viewBox="0 0 80 160" style="overflow:visible">' + wash(plinth, '#b08a52', 1.5, 1, 0.4) + '<path d="M16 136 L68 136 M16 146 L68 146" stroke="#6a4a26" stroke-width="1.4"/>' + ink(brush(plinth, 0.8), 1.6, 0.85)
      + wash(body, '#1e1a24', 1.5, 1, 0.4) + '<path d="M30 100 L54 100 L56 124 L30 124 Z" fill="#e0b040" opacity=".85"/><path d="M34 106 L52 106 M34 114 L52 114" stroke="#3a5aa8" stroke-width="2.4"/>' + ink(brush(body, 0.8), 1.6, 0.9, '#000')
      + wash(head, '#1e1a24', 1, 1, 0.4) + ink(brush(head, 0.6), 1.5, 0.9, '#000') + '<path d="M30 20 L33 34 M40 30 L42 40" stroke="#e0b040" stroke-width="1.4"/>'
      + wash(collar, '#e0b040', 0.8, 0) + '<path d="M30 76 Q43 84 56 76" stroke="#3a5aa8" stroke-width="2"/>' + ink(brush(collar, 0.5), 1, 0.8)
      + '<g class="aeye"><circle cx="52" cy="47" r="7" fill="#ffd86b" opacity=".45"/><path d="M48 47 L56 46" stroke="#fff6c8" stroke-width="2.4" stroke-linecap="round"/></g>'
      + '<path d="M48 47 L56 46" stroke="#e0b040" stroke-width="1.6" stroke-linecap="round"/></svg>';
  },

  /** Relic: a golden scarab with its wings spread in flight, 100 by 70 units; the wings (class "swing") beat. */
  storyWingedScarab() {
    const shell = pathPoints('M50 18 C64 18 70 32 68 46 C66 58 58 64 50 64 C42 64 34 58 32 46 C30 32 36 18 50 18 Z', 4), head = blob(50, 14, 7, 8, 0.8, 0.1);
    const wingL = pathPoints('M38 30 C24 16 8 14 0 20 C8 26 10 34 4 42 C16 44 28 42 36 38 Z', 4), wingR = wingL.map(([x, y]) => [100 - x, y]);
    return '<svg viewBox="0 0 100 70" style="overflow:visible"><g class="swing l" style="transform-origin:38px 32px">' + wash(wingL, '#4ac0a0', 1, 1, 0.4) + '<path d="M36 32 L8 22 M34 36 L8 34" stroke="#2a6a5a" stroke-width="1"/>' + ink(brush(wingL, 0.6), 1.2, 0.8) + '</g>'
      + '<g class="swing r" style="transform-origin:62px 32px">' + wash(wingR, '#4ac0a0', 1, 1, 0.4) + '<path d="M64 32 L92 22 M66 36 L92 34" stroke="#2a6a5a" stroke-width="1"/>' + ink(brush(wingR, 0.6), 1.2, 0.8) + '</g>'
      + wash(shell, '#e0a92e', 1.2, 1, 0.4) + '<path d="M50 22 L50 62" stroke="#8a5a10" stroke-width="1.4"/><circle cx="50" cy="40" r="6" fill="#c0302a" stroke="' + INK + '" stroke-width="1"/>' + ink(brush(shell, 0.6), 1.6, 0.9)
      + wash(head, '#c8901e', 0.5, 0) + ink(brush(head, 0.4), 1.2, 0.9) + '<path d="M44 8 L40 2 M56 8 L60 2" stroke="' + INK + '" stroke-width="1.2"/></svg>';
  },

  /**
   * Relic: the sun's golden boat, 220 by 110 units: a crescent barque with curled ends, a canopy,
   * the red sun disc riding in it (class "sundisc", which glows) and an oar at the stern.
   */
  storySunBarque() {
    const hull = pathPoints('M10 60 C4 44 8 30 18 24 C20 38 30 64 60 70 L160 70 C190 64 200 38 202 24 C212 30 216 44 210 60 C190 92 30 92 10 60 Z', 6);
    let bands = '';
    for (let x = 40; x < 190; x += 18) bands += '<path d="M' + x + ' 72 L' + (x + 4) + ' 84" stroke="#3a5aa8" stroke-width="2.4"/>';
    return '<svg viewBox="0 0 220 110" style="overflow:visible"><g class="sundisc"><circle cx="110" cy="34" r="40" fill="#ffb84a" opacity=".25"/><circle cx="110" cy="34" r="24" fill="#e8502a" stroke="' + INK + '" stroke-width="1.6"/><path d="M98 24 Q104 18 112 18" stroke="#ffd0a0" stroke-width="3" fill="none" stroke-linecap="round"/></g>'
      + '<path d="M70 70 L70 44 L150 44 L150 70" stroke="#8a5a10" stroke-width="2.4" fill="none"/><path d="M64 44 L156 44" stroke="#e0a92e" stroke-width="5" stroke-linecap="round"/>'
      + '<path d="M180 66 L206 100" stroke="#8a5a10" stroke-width="2.6"/><path d="M200 92 L212 106 L206 108 Z" fill="#e0a92e" stroke="' + INK + '" stroke-width="1"/>'
      + wash(hull, '#e0a92e', 2, 1, 0.4) + bands + '<path d="M24 66 C60 82 160 82 196 66" stroke="#fff2b0" stroke-width="2" fill="none" opacity=".7"/>' + ink(brush(hull, 1), 1.8, 0.9)
      + '<circle cx="14" cy="22" r="4" fill="#3a5aa8" stroke="' + INK + '" stroke-width="1"/><circle cx="206" cy="22" r="4" fill="#3a5aa8" stroke="' + INK + '" stroke-width="1"/></svg>';
  },

  /** Relic: a golden cobra rearing up, 60 by 120 units, facing right: a spread hood with blue and red markings and a flicking tongue (class "tongue"). */
  storyCobra() {
    const body = pathPoints('M30 120 C10 116 6 104 20 98 C40 92 48 82 36 70 C28 62 26 52 28 40 Z', 4), hood = pathPoints('M28 50 C14 40 14 14 30 6 C46 14 48 40 34 50 Z', 4);
    return '<svg viewBox="0 0 60 120" style="overflow:visible"><path d="' + brush(body, 0.8, false) + '" stroke="#e0a92e" stroke-width="12" fill="none" stroke-linecap="round"/>' + ink(brush(body, 0.8, false), 1.4, 0.6)
      + '<path d="M18 100 L30 104 M30 90 L40 82" stroke="#a8741a" stroke-width="1.6"/>' + wash(hood, '#e0a92e', 1, 1, 0.4)
      + '<path d="M30 16 L30 44 M24 22 L22 40 M36 22 L38 40" stroke="#3a5aa8" stroke-width="2.4"/><path d="M27 30 L33 30" stroke="#c0302a" stroke-width="3"/>' + ink(brush(hood, 0.6), 1.5, 0.9)
      + '<path d="M30 8 C38 6 44 8 46 12 C42 14 36 14 30 12 Z" fill="#e0a92e" stroke="' + INK + '" stroke-width="1.2"/><circle cx="38" cy="9" r="1.2" fill="#c0302a"/>'
      + '<path class="tongue" d="M46 12 L52 12 L55 10 M52 12 L55 14" stroke="#c0302a" stroke-width="1.2" fill="none" style="transform-origin:46px 12px"/></svg>';
  },

  /**
   * Relic: an unrolled papyrus, 240 by 90 units: fibrous reed paper between two rolled ends, a
   * row of glyphs, and an empty cartouche in the middle (the effect writes the roll's number in it).
   */
  storyPapyrus() {
    const sheet = boxPts(18, 8, 222, 82, 24);
    let fibres = '';
    for (let y = 14; y < 80; y += 6) fibres += '<path d="M20 ' + y + ' L220 ' + r1(y + between(-1, 1)) + '" stroke="#c8a870" stroke-width=".6" opacity=".6"/>';
    const glyphs = '<path d="M34 30 C30 30 30 38 34 40 C38 38 38 30 34 30 Z M34 40 L34 54 M28 44 L40 44" stroke="#5a3a10" stroke-width="2" fill="none"/>'
      + '<path d="M196 34 Q206 26 216 34 Q206 40 196 34 Z" stroke="#5a3a10" stroke-width="1.6" fill="none"/><circle cx="206" cy="34" r="2.4" fill="#5a3a10"/><path d="M200 40 L198 50 M210 40 Q214 48 210 50" stroke="#5a3a10" stroke-width="1.4" fill="none"/>'
      + '<path d="M196 62 l4 -3 l4 3 l4 -3 l4 3 M32 66 l4 -3 l4 3 l4 -3 l4 3" stroke="#3a5aa8" stroke-width="1.6" fill="none"/>';
    const roll = x => '<rect x="' + (x - 7) + '" y="2" width="14" height="86" rx="7" fill="#d8b878" stroke="' + INK + '" stroke-width="1.4"/><path d="M' + (x - 3) + ' 6 L' + (x - 3) + ' 84" stroke="#f0d8a0" stroke-width="2"/>';
    return '<svg viewBox="0 0 240 90" style="overflow:visible">' + wash(sheet, '#ecd8a8', 2, 1, 0.4) + fibres + glyphs
      + '<rect x="62" y="22" width="116" height="46" rx="23" fill="#f6e6bc" stroke="#a8741a" stroke-width="3"/><path d="M62 74 L178 74" stroke="#a8741a" stroke-width="3"/>'
      + ink(brush(sheet, 1), 1.4, 0.7) + roll(14) + roll(226) + '</svg>';
  },

  /** Relic: a bat, 60 by 30 units, wings out (class "bwing", which flaps). */
  storyBat() {
    const wing = 'M30 14 C24 4 12 2 2 6 C8 10 8 14 4 18 C10 16 14 18 16 22 C20 18 26 18 30 18 Z';
    return '<svg viewBox="0 0 60 30" style="overflow:visible"><g class="bwing" style="transform-origin:30px 15px"><path d="' + wing + '" fill="#2a1a24" stroke="' + INK + '" stroke-width="1"/>'
      + '<path d="' + wing + '" fill="#2a1a24" stroke="' + INK + '" stroke-width="1" transform="matrix(-1 0 0 1 60 0)"/></g>'
      + '<ellipse cx="30" cy="16" rx="5" ry="7" fill="#3a2a34" stroke="' + INK + '" stroke-width="1"/><path d="M26 10 L27 5 L29 9 M34 10 L33 5 L31 9" fill="#3a2a34" stroke="' + INK + '" stroke-width="1"/>'
      + '<circle cx="28" cy="13" r="1" fill="#ffd86b"/><circle cx="32" cy="13" r="1" fill="#ffd86b"/></svg>';
  },

  /** Relic: the explorer's treasure map, 70 by 50 units: creased paper, a dotted trail across dunes, and a red X. */
  storyTreasureMap() {
    const sheet = polyPts([[4, 6], [66, 2], [68, 46], [2, 48]], 12);
    return '<svg viewBox="0 0 70 50" style="overflow:visible">' + wash(sheet, '#f0dcae', 1, 1, 0.4) + '<path d="M24 4 L22 48 M46 3 L46 47" stroke="#c8a870" stroke-width=".8"/>'
      + '<path d="M8 36 Q16 28 24 34 Q32 40 40 30" stroke="#a8741a" stroke-width="1" fill="none"/><path d="M38 16 L44 8 L50 16 Z" fill="none" stroke="#7a5a32" stroke-width="1"/>'
      + '<path d="M10 40 C20 30 30 22 40 26 S54 20 56 14" stroke="#7a2a14" stroke-width="1.2" fill="none" stroke-dasharray="2 2"/><path d="M52 10 L60 18 M60 10 L52 18" stroke="#c0302a" stroke-width="2.2"/>'
      + ink(brush(sheet, 0.6), 1.2, 0.8) + '</svg>';
  },

  // ---------- Exalted: raised on high ----------

  /** Exalted: a white dove in flight, 60 by 40 units, facing right, its wings (class "dwing") beating. */
  storyDove() {
    const body = pathPoints('M6 24 C14 18 30 16 44 18 C50 14 56 14 58 18 C56 22 52 24 46 26 C34 32 16 32 6 24 Z', 3), wing = pathPoints('M24 20 C20 8 22 0 30 -6 C36 4 38 12 36 20 Z', 3);
    return '<svg viewBox="0 0 60 40" style="overflow:visible"><g class="dwing b" style="transform-origin:30px 20px">' + wash(wing.map(([x, y]) => [x - 4, y + 2]), '#e8e4dc', 0.6, 0) + ink(brush(wing.map(([x, y]) => [x - 4, y + 2]), 0.4), 1, 0.6) + '</g>'
      + wash(body, '#ffffff', 0.8, 1, 0.4) + '<path d="M6 24 L0 20 L2 28 Z" fill="#f4f0e8" stroke="' + INK + '" stroke-width=".8"/>' + ink(brush(body, 0.5), 1.2, 0.8)
      + '<circle cx="50" cy="18" r="1.2" fill="' + INK + '"/><path d="M58 18 L62 19 L58 20" fill="#e8a040"/>'
      + '<g class="dwing" style="transform-origin:30px 20px">' + wash(wing, '#ffffff', 0.6, 1, 0.4) + '<path d="M28 18 L30 2 M32 18 L33 6" stroke="#c8c0b0" stroke-width=".7"/>' + ink(brush(wing, 0.4), 1.1, 0.8) + '</g></svg>';
  },

  /**
   * Exalted: a cherub on a cloud, 80 by 80 units, facing right: a round child with curls and
   * little wings (class "cwing", fluttering), a small golden lyre, and a hand (class "chand")
   * that strums it, its mouth open in song.
   */
  storyCherub() {
    const cloud = blob(40, 66, 30, 10, 0.4, 0.3), body = pathPoints('M30 64 C24 56 26 44 36 42 C46 42 52 50 50 62 Z', 3), lyre = pathPoints('M52 40 C46 30 50 20 54 26 L60 34 L66 26 C70 20 74 30 68 40 Z', 3);
    let curls = '';
    for (let k = 0; k < 6; k++) curls += '<circle cx="' + (31 + k * 3.2) + '" cy="' + (21 + (k % 2) * 2) + '" r="3" fill="#f0c860" stroke="' + INK + '" stroke-width=".7"/>';
    return '<svg viewBox="0 0 80 80" style="overflow:visible"><g class="cwing" style="transform-origin:32px 44px"><path d="M32 44 C18 30 10 34 8 40 C14 42 14 48 10 52 C20 54 28 50 32 46 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width="1"/></g>'
      + wash(body, '#f8d8c0', 1, 1, 0.4) + ink(brush(body, 0.6), 1.3, 0.85) + '<circle cx="39" cy="32" r="11" fill="#f8d8c0" stroke="' + INK + '" stroke-width="1.3"/>' + curls
      + '<circle cx="38" cy="31" r="1.1" fill="' + INK + '"/><circle cx="45" cy="31" r="1.1" fill="' + INK + '"/><ellipse cx="43" cy="37" rx="2" ry="2.4" fill="#a84a4a"/><circle cx="35" cy="35" r="2" fill="#ffaaa0" opacity=".6"/>'
      + wash(lyre, '#f0c040', 0.6, 0) + '<path d="M56 30 L58 40 M60 30 L60 40 M64 30 L62 40" stroke="#fff6d8" stroke-width=".7"/>' + ink(brush(lyre, 0.4), 1.2, 0.9)
      + '<g class="chand" style="transform-origin:48px 50px"><path d="M46 52 L58 40" stroke="#f8d8c0" stroke-width="4.4" stroke-linecap="round"/><path d="M46 52 L58 40" stroke="' + INK + '" stroke-width=".8" opacity=".5"/></g>'
      + wash(cloud, '#ffffff', 2, 2, 0.35) + ink(brush(cloud, 1.5), 1.2, 0.5) + '</svg>';
  },

  /**
   * Exalted: a great harp of light, 140 by 220 units: a golden frame with a carved swan's neck,
   * and strings of light (class "hstring", each with --i) that shimmer when plucked.
   */
  storyLightHarp() {
    const frame = pathPoints('M20 214 L14 40 C14 14 40 4 60 20 C80 36 100 30 120 14 C132 6 140 14 134 26 L30 214 Z', 6), inner = pathPoints('M30 196 L26 46 C28 30 44 24 58 34 C80 50 104 46 120 30 L40 196 Z', 6);
    let strings = '';
    for (let k = 0; k < 9; k++) { const x = 34 + k * 9.4, top = 40 + Math.sin(k / 8 * Math.PI) * -8 + k * 1.2, bot = 200 - k * 17; strings += '<path class="hstring" style="--i:' + k + '" d="M' + r1(x) + ' ' + r1(top) + ' L' + r1(x + 1) + ' ' + r1(bot) + '" stroke="#fff6d8" stroke-width="1.6" opacity=".85"/>'; }
    return '<svg viewBox="0 0 140 220" style="overflow:visible"><path d="' + brush(frame, 1) + ' ' + brush(inner, 1) + '" fill="#e0a92e" fill-rule="evenodd"/>' + ink(brush(frame, 1), 2, 0.85) + ink(brush(inner, 1), 1.2, 0.6)
      + strings + '<circle cx="124" cy="18" r="6" fill="#fff6d8" stroke="' + INK + '" stroke-width="1.2"/><path d="M16 80 C10 86 10 96 16 100 M18 140 C12 146 12 156 18 160" stroke="#a8741a" stroke-width="2" fill="none"/></svg>';
  },

  /**
   * Exalted: a golden throne, 200 by 220 units, seen from the front: a tall carved back with a
   * sunburst at its crown, arms ending in golden balls, a red cushion, and steps below.
   */
  storyThrone() {
    const back2 = pathPoints('M40 150 L36 50 C36 20 70 4 100 4 C130 4 164 20 164 50 L160 150 Z', 8), seat = boxPts(30, 140, 170, 168, 20);
    const arm = x => pathPoints('M' + x + ' 170 L' + x + ' 110 C' + x + ' 96 ' + (x + 26) + ' 96 ' + (x + 26) + ' 110 L' + (x + 26) + ' 170 Z', 4);
    let rays = '';
    for (let k = 0; k < 13; k++) { const a = Math.PI + k / 12 * Math.PI; rays += '<path d="M100 40 L' + r1(100 + Math.cos(a) * 44) + ' ' + r1(40 + Math.sin(a) * 44) + '" stroke="#fff2b0" stroke-width="3" stroke-linecap="round"/>'; }
    let steps = '';
    for (let k = 0; k < 3; k++) { const st = boxPts(10 - k * 10, 168 + k * 17, 190 + k * 10, 185 + k * 17, 30); steps += wash(st, k % 2 ? '#d8c8a8' : '#ece0c4', 1, 0) + ink(brush(st, 0.6), 1.3, 0.7); }
    return '<svg viewBox="0 0 200 220" style="overflow:visible">' + steps + wash(back2, '#e0a92e', 2, 1, 0.4) + '<path d="M56 140 L54 60 C56 40 80 28 100 28 C120 28 144 40 146 60 L144 140 Z" fill="#a8301e" stroke="' + INK + '" stroke-width="1.4"/>'
      + rays + '<circle cx="100" cy="40" r="14" fill="#fff2b0" stroke="' + INK + '" stroke-width="1.4"/>' + ink(brush(back2, 1), 2, 0.85)
      + wash(seat, '#c0402a', 1, 1, 0.4) + ink(brush(seat, 0.6), 1.6, 0.85) + [10, 164].map(x => wash(arm(x), '#e0a92e', 1, 0) + ink(brush(arm(x), 0.5), 1.5, 0.85)
        + '<circle cx="' + (x + 13) + '" cy="100" r="7" fill="#f0c040" stroke="' + INK + '" stroke-width="1.3"/><path d="M' + (x + 10) + ' 97 Q' + (x + 12) + ' 95 ' + (x + 14) + ' 96" stroke="#fff2b0" stroke-width="1.6" fill="none"/>').join('')
      + '</svg>';
  },

  /** Exalted: a city of gold seen far off through the gates, 400 by 160 units: domes, spires and towers glowing on a bank of cloud. */
  storyGoldCity() {
    let out = '<svg viewBox="0 0 400 160" style="overflow:visible">';
    const towers = [[30, 70, 20], [70, 40, 26], [110, 90, 18], [150, 20, 30], [200, 0, 40], [250, 24, 30], [290, 86, 18], [330, 44, 26], [370, 74, 20]];
    towers.forEach(([x, top, w], i) => {
      const t = polyPts([[x - w / 2, 150], [x - w / 2, top + w * 0.6], [x, top], [x + w / 2, top + w * 0.6], [x + w / 2, 150]], 14);
      out += wash(t, i % 2 ? '#f0c860' : '#ffe9a8', 1.2, 1, 0.4) + ink(brush(t, 0.6), 1.2, 0.5, '#8a5a10');
      for (let y = top + w; y < 140; y += 16) out += '<rect x="' + r1(x - 2.5) + '" y="' + r1(y) + '" width="5" height="8" rx="2.5" fill="#fff6d8"/>';
      if (i % 2 === 0) out += '<path d="M' + x + ' ' + top + ' L' + x + ' ' + (top - 14) + '" stroke="#a8741a" stroke-width="1.4"/><circle cx="' + x + '" cy="' + (top - 15) + '" r="2.4" fill="#fff6d8"/>';
    });
    const bank = pathPoints('M0 150 C40 132 80 140 110 132 C150 124 180 138 210 130 C250 122 290 140 320 132 C350 126 380 136 400 150 L400 160 L0 160 Z', 8);
    return out + wash(bank, '#ffffff', 3, 2, 0.35) + ink(brush(bank, 2, false), 1, 0.3) + '</svg>';
  },

  /**
   * Exalted: a row of choir angels on a cloud bank, 300 by 120 units: five robed singers with
   * haloes and folded wings, mouths open (their heads, class "csing" with --i, sway in time).
   */
  storyChoirRow() {
    let out = '<svg viewBox="0 0 300 120" style="overflow:visible">';
    for (let k = 0; k < 5; k++) {
      const x = 34 + k * 58, y = k % 2 ? 26 : 34, robe = polyPts([[x - 12, y + 24], [x + 12, y + 24], [x + 20, y + 80], [x - 20, y + 80]], 10);
      out += '<path d="M' + (x - 10) + ' ' + (y + 30) + ' C' + (x - 34) + ' ' + (y + 20) + ' ' + (x - 30) + ' ' + (y + 60) + ' ' + (x - 18) + ' ' + (y + 66) + ' Z M' + (x + 10) + ' ' + (y + 30) + ' C' + (x + 34) + ' ' + (y + 20) + ' ' + (x + 30) + ' ' + (y + 60) + ' ' + (x + 18) + ' ' + (y + 66) + ' Z" fill="#fffaf0" stroke="' + INK + '" stroke-width="1"/>';
      out += wash(robe, k % 2 ? '#dce8ff' : '#fff2d6', 1, 1, 0.4) + ink(brush(robe, 0.6), 1.2, 0.8) + '<rect x="' + (x - 9) + '" y="' + (y + 38) + '" width="18" height="12" rx="2" fill="#a8301e" stroke="' + INK + '" stroke-width="1"/>';
      out += '<g class="csing" style="--i:' + k + ';transform-origin:' + x + 'px ' + (y + 24) + 'px"><ellipse cx="' + x + '" cy="' + (y - 4) + '" rx="12" ry="3.4" fill="none" stroke="#ffd86b" stroke-width="2.4"/>'
        + '<circle cx="' + x + '" cy="' + (y + 12) + '" r="10" fill="#f8d8c0" stroke="' + INK + '" stroke-width="1.2"/><path d="M' + (x - 10) + ' ' + (y + 10) + ' C' + (x - 10) + ' ' + y + ' ' + (x + 10) + ' ' + y + ' ' + (x + 10) + ' ' + (y + 10) + '" fill="' + pickA(['#6a4a2a', '#f0c860', '#2a1a10']) + '"/>'
        + '<path d="M' + (x - 5) + ' ' + (y + 11) + ' Q' + (x - 3) + ' ' + (y + 9) + ' ' + (x - 1) + ' ' + (y + 11) + ' M' + (x + 1) + ' ' + (y + 11) + ' Q' + (x + 3) + ' ' + (y + 9) + ' ' + (x + 5) + ' ' + (y + 11) + '" stroke="' + INK + '" stroke-width="1" fill="none"/><ellipse cx="' + x + '" cy="' + (y + 17) + '" rx="2.2" ry="3" fill="#8a3a3a"/></g>';
    }
    const bank = pathPoints('M0 120 C20 100 50 104 70 98 C100 90 130 104 160 98 C190 92 220 104 250 98 C270 94 290 102 300 120 Z', 8);
    return out + wash(bank, '#ffffff', 3, 2, 0.35) + ink(brush(bank, 2, false), 1, 0.35) + '</svg>';
  },

  /** Exalted: a herald's banner hanging from a trumpet, 70 by 80 units: a swallow-tailed pennant in blue and gold with a sun emblem, a gold fringe. */
  storyBanner() {
    const flag = polyPts([[4, 4], [66, 4], [66, 76], [35, 60], [4, 76]], 10);
    let fringe = '';
    for (let x = 6; x < 66; x += 5) fringe += '<path d="M' + x + ' 4 L' + x + ' 0" stroke="#e0a92e" stroke-width="1.4"/>';
    let rays = '';
    for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * Math.PI; rays += '<path d="M' + r1(35 + Math.cos(a) * 9) + ' ' + r1(32 + Math.sin(a) * 9) + ' L' + r1(35 + Math.cos(a) * 15) + ' ' + r1(32 + Math.sin(a) * 15) + '" stroke="#ffd86b" stroke-width="2" stroke-linecap="round"/>'; }
    return '<svg viewBox="0 0 70 80" style="overflow:visible">' + fringe + wash(flag, '#3a5ab8', 1.5, 1, 0.4) + '<path d="M4 12 L66 12 M4 66 L35 52 L66 66" stroke="#e0a92e" stroke-width="2.4" fill="none"/>' + rays
      + '<circle cx="35" cy="32" r="8" fill="#ffd86b" stroke="' + INK + '" stroke-width="1.2"/>' + ink(brush(flag, 0.8), 1.6, 0.85) + '</svg>';
  },

  /**
   * Exalted: a belfry in the clouds, 120 by 150 units: a little white tower with an arched
   * opening and three golden bells (class "sbell", each with --i) that swing when rung.
   */
  storyBelfry() {
    const tower = polyPts([[20, 146], [22, 40], [60, 8], [98, 40], [100, 146]], 12), open = pathPoints('M34 110 L34 56 C34 40 86 40 86 56 L86 110 Z', 6), cloud = blob(60, 140, 56, 12, 0.32, 0.3);
    let bells = '';
    [[60, 62, 1.1], [44, 84, 0.8], [76, 84, 0.8]].forEach(([x, y, k], i) => {
      bells += '<g class="sbell" style="--i:' + i + ';transform-origin:' + x + 'px ' + (y - 14 * k) + 'px"><path d="M' + x + ' ' + (y - 14 * k) + ' L' + x + ' ' + (y - 10 * k) + '" stroke="' + INK + '" stroke-width="1.4"/>'
        + '<path d="M' + r1(x - 9 * k) + ' ' + r1(y + 8 * k) + ' C' + r1(x - 8 * k) + ' ' + r1(y - 4 * k) + ' ' + r1(x - 7 * k) + ' ' + r1(y - 10 * k) + ' ' + x + ' ' + r1(y - 10 * k) + ' C' + r1(x + 7 * k) + ' ' + r1(y - 10 * k) + ' ' + r1(x + 8 * k) + ' ' + r1(y - 4 * k) + ' ' + r1(x + 9 * k) + ' ' + r1(y + 8 * k) + ' Z" fill="#f0c040" stroke="' + INK + '" stroke-width="1.3"/>'
        + '<circle cx="' + x + '" cy="' + r1(y + 9 * k) + '" r="' + r1(2.4 * k) + '" fill="#a8741a"/></g>';
    });
    return '<svg viewBox="0 0 120 150" style="overflow:visible">' + wash(tower, '#f6f0e4', 2, 1, 0.4) + '<path d="M40 30 L60 14 L80 30" stroke="#e0a92e" stroke-width="3" fill="none"/>' + ink(brush(tower, 1), 1.6, 0.8)
      + '<path d="' + brush(open, 0.5) + '" fill="#3a4a7a"/>' + bells + ink(brush(open, 0.5), 1.3, 0.8) + '<path d="M60 8 L60 -6 M54 -1 L66 -1" stroke="#e0a92e" stroke-width="2.4"/>'
      + wash(cloud, '#ffffff', 3, 2, 0.35) + ink(brush(cloud, 2), 1, 0.35) + '</svg>';
  },

  /**
   * Exalted: an angel climbing the cloud stair, 50 by 90 units, facing right: a long robe, wings
   * folded, a halo, a lantern held up, and feet (class "afeet") that step.
   */
  storyAngelWalker() {
    const robe = polyPts([[18, 34], [32, 34], [40, 82], [10, 82]], 8), wing = pathPoints('M18 38 C4 30 0 50 4 70 C10 66 14 58 20 50 Z', 4);
    return '<svg viewBox="0 0 50 90" style="overflow:visible">' + wash(wing, '#fffaf0', 0.8, 0) + '<path d="M14 44 L6 60 M18 46 L10 64" stroke="#c8c0b0" stroke-width=".7"/>' + ink(brush(wing, 0.5), 1.1, 0.8)
      + '<g class="afeet"><path d="M18 82 L16 88 M30 82 L34 88" stroke="#f8d8c0" stroke-width="3" stroke-linecap="round"/></g>' + wash(robe, '#f4eefc', 1.2, 1, 0.4) + '<path d="M25 36 L25 80" stroke="#d8d0e8" stroke-width="1"/>' + ink(brush(robe, 0.6), 1.3, 0.85)
      + '<ellipse cx="25" cy="14" rx="9" ry="2.6" fill="none" stroke="#ffd86b" stroke-width="2.2"/><circle cx="25" cy="26" r="8" fill="#f8d8c0" stroke="' + INK + '" stroke-width="1.2"/><path d="M17 24 C17 16 33 16 33 24" fill="#f0c860"/>'
      + '<circle cx="28" cy="26" r="1" fill="' + INK + '"/><path d="M30 40 L42 30" stroke="#f4eefc" stroke-width="4.4" stroke-linecap="round"/><path d="M42 26 L42 30" stroke="' + INK + '" stroke-width="1"/>'
      + '<circle cx="43" cy="34" r="8" fill="#ffe9a8" opacity=".45"/><rect x="39" y="29" width="8" height="10" rx="2" fill="#ffe07a" stroke="' + INK + '" stroke-width="1"/></svg>';
  },

  /**
   * Exalted: a baroque glory, 400 by 400 units: a ring of billowing clouds round a golden
   * sunburst of long and short rays (class "gloryrays", which turns slowly).
   */
  storyGlory() {
    let rays = '';
    for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * Math.PI, r0 = 70, r1v = k % 2 ? 150 : 196;
      rays += '<path d="M' + r1(200 + Math.cos(a - 0.02) * r0) + ' ' + r1(200 + Math.sin(a - 0.02) * r0) + ' L' + r1(200 + Math.cos(a) * r1v) + ' ' + r1(200 + Math.sin(a) * r1v) + ' L' + r1(200 + Math.cos(a + 0.02) * r0) + ' ' + r1(200 + Math.sin(a + 0.02) * r0) + ' Z" fill="' + (k % 2 ? '#fff2b0' : '#f0c040') + '" stroke="#a8741a" stroke-width=".6" opacity=".9"/>'; }
    let clouds = '';
    for (let k = 0; k < 14; k++) { const a = k / 14 * 2 * Math.PI, pts = blob(200 + Math.cos(a) * 178, 200 + Math.sin(a) * 178, 34, 9, 0.8, 0.25); clouds += wash(pts, '#ffffff', 3, 1, 0.4) + ink(brush(pts, 2), 1, 0.3); }
    return '<svg viewBox="0 0 400 400" style="overflow:visible"><g class="gloryrays" style="transform-origin:200px 200px">' + rays + '</g>' + clouds + '</svg>';
  },

  /** Exalted: a great bank of cloud, 400 by 260 units, piled high and lit gold along its top edge, for parting like curtains. */
  storyCloudBank() {
    let out = '<svg viewBox="0 0 400 260" style="overflow:visible">';
    [[200, 200, 160], [120, 150, 100], [280, 140, 110], [200, 90, 90], [60, 210, 80], [340, 210, 80], [150, 60, 60], [260, 50, 66]].forEach(([x, y, r], i) => {
      const pts = blob(x, y, r, 12, 0.7, 0.2);
      out += wash(pts, i % 2 ? '#f4eef0' : '#ffffff', 4, 2, 0.35) + '<path d="' + brush(pts.slice(7, 12), 2, false) + '" stroke="#ffd86b" stroke-width="3" fill="none" opacity=".7"/>' + ink(brush(pts, 3), 1.2, 0.3);
    });
    return out + '</svg>';
  },

  /** Exalted: a golden road in perspective, 400 by 200 units, running up from the bottom to the gates, edged in light. */
  storyGoldRoad() {
    const road = polyPts([[40, 200], [360, 200], [216, 0], [184, 0]], 24);
    let bricks = '';
    for (let k = 1; k < 9; k++) { const t = k / 9, y = 200 * (1 - t) ** 1.6, half = 160 - 144 * (1 - y / 200); bricks += '<path d="M' + r1(200 - half) + ' ' + r1(y) + ' L' + r1(200 + half) + ' ' + r1(y) + '" stroke="#a8741a" stroke-width="' + r1(0.6 + 1.4 * y / 200) + '" opacity=".6"/>'; }
    return '<svg viewBox="0 0 400 200" style="overflow:visible">' + wash(road, '#f0c040', 2, 1, 0.4) + bricks + '<path d="M200 200 L200 0" stroke="#fff2b0" stroke-width="3" opacity=".5"/>'
      + ink('M40 200 L184 0 M360 200 L216 0', 2.4, 0.6, '#a8741a') + '<path d="M40 200 L184 0 M360 200 L216 0" stroke="#fff6d8" stroke-width="6" opacity=".3"/></svg>';
  },

  // ---------- Wilted ----------

  /** Wilted: a little tin watering can, 70 by 50 units, spout to the right, dented, for tipping (it has only one drop left). */
  storyWateringCan() {
    const can = pathPoints('M14 18 L46 18 L48 46 L12 46 Z', 4), spout = polyPts([[46, 34], [66, 14], [70, 18], [48, 42]], 8);
    return '<svg viewBox="0 0 70 50" style="overflow:visible">' + wash(spout, '#8aa0a8', 0.6, 0) + ink(brush(spout, 0.4), 1.2, 0.85) + '<ellipse cx="68" cy="15" rx="4" ry="2.4" fill="#6a8088" stroke="' + INK + '" stroke-width="1"/>'
      + wash(can, '#9ab4bc', 1, 1, 0.4) + '<path d="M22 28 Q26 32 24 36" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".6"/>' + ink(brush(can, 0.6), 1.5, 0.9)
      + '<path d="M18 18 C18 4 42 4 42 18" stroke="#6a8088" stroke-width="3.4" fill="none"/>' + ink('M18 18 C18 4 42 4 42 18', 1, 0.7) + '</svg>';
  },

  /** Wilted: a bee, 40 by 30 units, facing right, wings (class "bwings") buzzing. */
  storyBee() {
    const body = blob(20, 18, 11, 10, 0.7, 0.05);
    return '<svg viewBox="0 0 40 30" style="overflow:visible"><g class="bwings"><ellipse cx="16" cy="6" rx="6" ry="9" fill="#eef8ff" fill-opacity=".8" stroke="' + INK + '" stroke-width=".8" transform="rotate(-20 16 6)"/>'
      + '<ellipse cx="24" cy="6" rx="5" ry="8" fill="#eef8ff" fill-opacity=".8" stroke="' + INK + '" stroke-width=".8" transform="rotate(20 24 6)"/></g>'
      + wash(body, '#f0c030', 0.6, 0) + '<path d="M16 11 L15 25 M22 10 L22 26" stroke="' + INK + '" stroke-width="3"/>' + ink(brush(body, 0.4), 1.2, 0.9)
      + '<circle cx="31" cy="16" r="4" fill="' + INK + '"/><path d="M33 13 L37 8 M31 12 L33 7" stroke="' + INK + '" stroke-width=".8"/><path d="M9 18 L4 18" stroke="' + INK + '" stroke-width="1.4"/></svg>';
  },

  // ---------- Flat ----------

  /** Flat: a lopsided party cake, 70 by 60 units: two tiers, drippy icing, sprinkles and one candle with a flame (class "cflame") that can be blown out. */
  storyCake() {
    const low = boxPts(6, 34, 64, 58, 14), top = boxPts(16, 18, 54, 36, 12), icing = pathPoints('M16 20 L54 18 L54 24 C50 28 48 22 44 26 C40 30 38 22 32 27 C28 30 24 22 20 26 L16 24 Z', 3);
    let sprinkles = '';
    for (let k = 0; k < 10; k++) sprinkles += '<path d="M' + r1(between(10, 60)) + ' ' + r1(between(40, 54)) + ' l3 1" stroke="' + pickA(['#ff5c8a', '#5c8dff', '#ffd23f', '#5cff9d']) + '" stroke-width="1.8" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 70 60" style="overflow:visible">' + wash(low, '#e8c89a', 1, 1, 0.4) + sprinkles + ink(brush(low, 0.6), 1.4, 0.85) + wash(top, '#f0d4aa', 1, 0) + ink(brush(top, 0.5), 1.3, 0.85)
      + wash(icing, '#ffd0e0', 0.6, 0) + ink(brush(icing, 0.4), 1, 0.7) + '<rect x="33" y="4" width="4" height="14" fill="#9ad0ff" stroke="' + INK + '" stroke-width=".9"/>'
      + '<g class="cflame"><circle cx="35" cy="0" r="6" fill="#ffd86b" opacity=".35"/><path d="M35 -5 C38 -1 37 2 35 3 C33 2 32 -1 35 -5 Z" fill="#ffb84a" stroke="' + INK + '" stroke-width=".7"/></g>'
      + '<g class="csmoke" opacity="0"><path d="M35 2 C31 -4 39 -8 35 -14 C31 -20 37 -24 35 -28" stroke="#9a9a94" stroke-width="1.6" fill="none" stroke-linecap="round"/></g></svg>';
  },

  /** Flat: a paper party hat, 40 by 50 units, striped, with a pompom on top. */
  storyPartyHat() {
    const cone = polyPts([[4, 48], [36, 48], [20, 6]], 8);
    return '<svg viewBox="0 0 40 50" style="overflow:visible">' + wash(cone, '#5c8dff', 0.8, 0) + '<path d="M10 34 L30 26 M8 42 L33 34 M14 22 L26 18" stroke="#ffd23f" stroke-width="3"/>' + ink(brush(cone, 0.4), 1.3, 0.9)
      + '<circle cx="20" cy="5" r="4.4" fill="#ff5c8a" stroke="' + INK + '" stroke-width="1"/></svg>';
  },

  // ---------- Dud, Dismal, Grim, Doomed ----------

  /**
   * Dud: a row of little spectators seen from behind, 300 by 70 units: round heads and shoulders
   * in coats and hats, some holding tiny flags; each one (class "fan", with --i) can slump.
   */
  storyCrowd() {
    let out = '<svg viewBox="0 0 300 70" style="overflow:visible">';
    for (let k = 0; k < 9; k++) {
      const x = 18 + k * 33 + between(-4, 4), y = 34 + (k % 2) * 6, coat = pickA(['#5a6a8a', '#8a5a4a', '#4a7a5a', '#7a6a9a', '#9a8a5a']);
      out += '<g class="fan" style="--i:' + k + ';transform-origin:' + x + 'px 70px"><path d="M' + (x - 15) + ' 70 C' + (x - 15) + ' ' + (y + 14) + ' ' + (x + 15) + ' ' + (y + 14) + ' ' + (x + 15) + ' 70 Z" fill="' + coat + '" stroke="' + INK + '" stroke-width="1.2"/>'
        + '<circle cx="' + x + '" cy="' + y + '" r="10" fill="' + pickA(['#3a2a1a', '#8a5a2a', '#d8b878', '#2a2a2a']) + '" stroke="' + INK + '" stroke-width="1.2"/>';
      if (k % 3 === 1) out += '<path d="M' + (x + 12) + ' ' + (y + 20) + ' L' + (x + 16) + ' ' + (y - 14) + '" stroke="' + INK + '" stroke-width="1.2"/><path d="M' + (x + 16) + ' ' + (y - 14) + ' L' + (x + 28) + ' ' + (y - 10) + ' L' + (x + 16) + ' ' + (y - 6) + ' Z" fill="#ff5c8a" stroke="' + INK + '" stroke-width=".8"/>';
      if (k % 4 === 2) out += '<path d="M' + (x - 12) + ' ' + (y - 4) + ' L' + (x + 12) + ' ' + (y - 4) + ' M' + (x - 7) + ' ' + (y - 4) + ' L' + (x - 6) + ' ' + (y - 14) + ' L' + (x + 6) + ' ' + (y - 14) + ' L' + (x + 7) + ' ' + (y - 4) + '" fill="#2a2a3a" stroke="' + INK + '" stroke-width="1.4"/>';
      out += '</g>';
    }
    return out + '</svg>';
  },

  /** Dud: a judge's scorecard on a stick, 40 by 70 units, reading a big "0". */
  storyScoreCard() {
    const card = boxPts(2, 2, 38, 40, 10);
    return '<svg viewBox="0 0 40 70" style="overflow:visible"><path d="M20 40 L20 70" stroke="#8a5a2a" stroke-width="3"/>' + wash(card, '#fffaf0', 0.8, 0) + ink(brush(card, 0.5), 1.4, 0.9)
      + '<ellipse cx="20" cy="21" rx="8" ry="12" fill="none" stroke="#c0302a" stroke-width="4"/></svg>';
  },

  /** Dismal: an umbrella blown inside out, 70 by 80 units: its canopy flipped up into a cup, ribs showing, the handle hooked. */
  storyUmbrellaOut() {
    const canopy = pathPoints('M6 8 C18 30 52 30 64 8 C54 20 46 18 35 26 C24 18 16 20 6 8 Z', 4);
    return '<svg viewBox="0 0 70 80" style="overflow:visible">' + wash(canopy, '#c0302a', 1, 1, 0.4) + '<path d="M35 26 L6 8 M35 26 L20 12 M35 26 L50 12 M35 26 L64 8" stroke="' + INK + '" stroke-width="1" opacity=".7"/>' + ink(brush(canopy, 0.6), 1.4, 0.9)
      + '<path d="M35 26 L35 70 C35 78 26 78 26 72" stroke="' + INK + '" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
  },

  /** Dismal: a soggy sparrow, 40 by 34 units, hunched and dripping, feathers in wet points. */
  storySoggyBird() {
    const body = pathPoints('M6 26 C4 14 14 6 24 8 C32 10 36 18 34 26 C30 32 12 32 6 26 Z', 3);
    return '<svg viewBox="0 0 40 34" style="overflow:visible">' + wash(body, '#8a7a6a', 0.6, 1, 0.4) + '<path d="M10 26 L8 32 M16 28 L15 33 M24 28 L25 33 M30 26 L32 31" stroke="#6a5a4a" stroke-width="1.6" stroke-linecap="round"/>' + ink(brush(body, 0.4), 1.2, 0.9)
      + '<circle cx="28" cy="14" r="1.4" fill="' + INK + '"/><path d="M25 12 L31 13" stroke="' + INK + '" stroke-width=".8"/><path d="M34 15 L39 17 L34 18 Z" fill="#e8a040" stroke="' + INK + '" stroke-width=".6"/>'
      + '<path d="M18 4 L20 0 M24 4 L26 1" stroke="#6a5a4a" stroke-width="1.4" stroke-linecap="round"/></svg>';
  },

  /** Dismal: a paper boat, 50 by 30 units, for sinking in a puddle. */
  storyPaperBoat() {
    const hull = polyPts([[2, 16], [48, 16], [38, 28], [12, 28]], 8), sail = polyPts([[14, 16], [25, 0], [36, 16]], 6);
    return '<svg viewBox="0 0 50 30" style="overflow:visible">' + wash(sail, '#f4f0e4', 0.4, 0) + ink(brush(sail, 0.3), 1.1, 0.85) + wash(hull, '#e8e2d0', 0.4, 0) + ink(brush(hull, 0.3), 1.2, 0.9)
      + '<path d="M8 20 L42 20" stroke="#8a8478" stroke-width=".6"/></svg>';
  },

  /** Grim: a crooked tombstone, 60 by 80 units, with "R.I.P." carved in it and moss at the foot (the effect may write a line under it). */
  storyTombstone() {
    const stone = pathPoints('M6 78 L6 26 C6 8 54 8 54 26 L54 78 Z', 5);
    return '<svg viewBox="0 0 60 80" style="overflow:visible">' + wash(stone, '#8a8a94', 1.5, 1, 0.4) + hatch(38, 40, 3, 12, INK, 0.3) + '<path d="M40 14 L36 24 L42 30" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".6"/>' + ink(brush(stone, 0.8), 1.6, 0.9)
      + '<text x="30" y="38" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="11" fill="#3a3a44">R.I.P.</text>'
      + '<path d="M2 78 C10 70 20 74 30 72 C40 74 50 70 58 78 Z" fill="#4a6a3a" stroke="' + INK + '" stroke-width="1"/></svg>';
  },

  /** Doomed: a skull moon, 100 by 100 units: a sickly pale moon whose craters make a grinning skull face. */
  storySkullMoon() {
    const moon = blob(50, 50, 44, 16, 1, 0.03);
    return '<svg viewBox="0 0 100 100" style="overflow:visible"><circle cx="50" cy="50" r="56" fill="#ff6a4a" opacity=".12"/>' + wash(moon, '#e8d8c0', 2, 1, 0.4)
      + '<ellipse cx="34" cy="44" rx="10" ry="12" fill="#3a1a14" opacity=".75"/><ellipse cx="66" cy="44" rx="10" ry="12" fill="#3a1a14" opacity=".75"/><path d="M50 54 L44 66 L56 66 Z" fill="#3a1a14" opacity=".7"/>'
      + '<path d="M30 76 L70 76 M36 72 L36 80 M44 72 L44 81 M52 72 L52 81 M60 72 L60 80" stroke="#3a1a14" stroke-width="2" opacity=".7"/>' + ink(brush(moon, 1), 1.6, 0.6, '#3a1a14') + '</svg>';
  },

  /** Doomed: hooded pallbearers carrying a coffin, 220 by 90 units, walking to the right; their legs (class "plegs") step. */
  storyPallbearers() {
    let out = '<svg viewBox="0 0 220 90" style="overflow:visible">';
    const coffin = polyPts([[30, 30], [60, 22], [190, 22], [200, 30], [190, 38], [60, 38]], 14);
    for (let k = 0; k < 4; k++) {
      const x = 44 + k * 46, robe = polyPts([[x - 10, 34], [x + 10, 34], [x + 16, 82], [x - 16, 82]], 8);
      out += '<g class="plegs' + (k % 2 ? ' b' : '') + '"><path d="M' + (x - 6) + ' 80 L' + (x - 8) + ' 90 M' + (x + 6) + ' 80 L' + (x + 8) + ' 90" stroke="#1a1018" stroke-width="3" stroke-linecap="round"/></g>'
        + wash(robe, '#2a1a24', 1, 0) + ink(brush(robe, 0.6), 1.2, 0.8, '#000') + '<path d="M' + (x - 9) + ' 36 C' + (x - 10) + ' 20 ' + (x + 10) + ' 20 ' + (x + 9) + ' 36 Z" fill="#1a1018" stroke="#000" stroke-width="1"/>';
    }
    return out + wash(coffin, '#4a2a1a', 1.5, 1, 0.4) + '<path d="M110 26 L110 34 M106 30 L114 30" stroke="#c8a040" stroke-width="1.6"/>' + ink(brush(coffin, 0.8), 1.6, 0.9) + '</svg>';
  },

  // ---------- Bleak, Haunted, Cursed, Abyssal ----------

  /** Bleak: a fringe of icicles, 200 by 50 units, hanging from a frosted edge (each, class "icicle" with --i, grows down). */
  storyIcicles() {
    let out = '<svg viewBox="0 0 200 50" style="overflow:visible"><path d="M0 0 C40 6 80 2 120 6 C150 8 180 2 200 4 L200 0 Z" fill="#f4f9ff" stroke="' + INK + '" stroke-width="1"/>';
    for (let k = 0; k < 14; k++) { const x = 6 + k * 14 + between(-3, 3), len = between(14, 46), w = between(3, 6);
      out += '<path class="icicle" style="--i:' + k + ';transform-origin:' + r1(x) + 'px 2px" d="M' + r1(x - w) + ' 3 L' + r1(x) + ' ' + r1(len) + ' L' + r1(x + w) + ' 3 Z" fill="#dcecff" stroke="' + INK + '" stroke-width=".8" stroke-opacity=".6"/><path d="M' + r1(x - 1) + ' 5 L' + r1(x) + ' ' + r1(len * 0.7) + '" stroke="#fff" stroke-width="1" opacity=".8"/>'; }
    return out + '</svg>';
  },

  /** Bleak: a lopsided snowman, 70 by 100 units: coal eyes, a stick arm, a scarf and a carrot nose (class "carrot", which can fall). */
  storySnowman() {
    const low = blob(35, 76, 26, 12, 0.95, 0.06), mid = blob(35, 44, 18, 10, 0.95, 0.06), head = blob(36, 18, 13, 10, 1, 0.05);
    return '<svg viewBox="0 0 70 100" style="overflow:visible">' + [low, mid, head].map(b => wash(b, '#f8fbff', 1, 1, 0.4) + ink(brush(b, 0.8), 1.4, 0.7)).join('')
      + '<path d="M52 42 L68 30 M62 34 L66 26" stroke="#6a4a2a" stroke-width="2" stroke-linecap="round"/><path d="M22 30 C30 34 42 34 50 30 L52 36 C42 40 30 40 22 36 Z M44 34 L48 50 L42 50 Z" fill="#c0302a" stroke="' + INK + '" stroke-width="1"/>'
      + '<circle cx="31" cy="15" r="1.8" fill="' + INK + '"/><circle cx="40" cy="15" r="1.8" fill="' + INK + '"/><path d="M30 24 Q35 21 40 24" stroke="' + INK + '" stroke-width="1.2" fill="none"/>'
      + '<circle cx="35" cy="46" r="1.6" fill="' + INK + '"/><circle cx="35" cy="54" r="1.6" fill="' + INK + '"/>'
      + '<path class="carrot" d="M36 18 L48 20 L36 22 Z" fill="#f08a2a" stroke="' + INK + '" stroke-width=".8"/></svg>';
  },

  /** Haunted: an old portrait in a gilt frame, 70 by 90 units: a stern gentleman whose eyes (class "peyes") slide to follow you. */
  storyPortrait() {
    const frame = boxPts(2, 2, 68, 88, 14), inner = boxPts(10, 10, 60, 80, 12);
    return '<svg viewBox="0 0 70 90" style="overflow:visible">' + wash(frame, '#a8741a', 1, 1, 0.4) + ink(brush(frame, 0.6), 1.6, 0.9) + wash(inner, '#2a3a2a', 0.8, 0)
      + '<path d="M16 80 C16 62 54 62 54 80 Z" fill="#1a1a22"/><path d="M30 64 L35 72 L40 64" fill="#e8e0d0"/><ellipse cx="35" cy="42" rx="12" ry="15" fill="#c8b098" stroke="' + INK + '" stroke-width="1"/>'
      + '<path d="M23 36 C24 24 46 24 47 36 C42 30 28 30 23 36 Z" fill="#4a3a2a"/><path d="M28 50 C32 53 38 53 42 50" stroke="' + INK + '" stroke-width="1.2" fill="none"/><path d="M27 38 L33 38 M37 38 L43 38" stroke="' + INK + '" stroke-width="1.2"/>'
      + '<ellipse cx="30" cy="41" rx="3" ry="2" fill="#fff"/><ellipse cx="40" cy="41" rx="3" ry="2" fill="#fff"/><g class="peyes"><circle cx="30" cy="41" r="1.3" fill="' + INK + '"/><circle cx="40" cy="41" r="1.3" fill="' + INK + '"/></g>'
      + ink(brush(inner, 0.4), 1, 0.7) + '</svg>';
  },

  /** Haunted: an empty rocking chair, 70 by 90 units, side on, rocking by itself (its pivot is the middle of the rockers). */
  storyRockingChair() {
    return '<svg viewBox="0 0 70 90" style="overflow:visible"><path d="M4 84 C20 90 50 90 66 82" stroke="#5a3a24" stroke-width="4" fill="none" stroke-linecap="round"/>'
      + '<path d="M14 86 L18 52 L56 52 L54 86 M18 52 L12 6 M22 52 L18 8 M12 6 L22 4 M15 20 L21 19 M16 34 L22 33" stroke="#6a4a2a" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M18 50 L58 50 L56 56 L18 56 Z" fill="#7a2a2a" stroke="' + INK + '" stroke-width="1"/>' + ink('M4 84 C20 90 50 90 66 82', 1, 0.6) + '</svg>';
  },

  /** Cursed: a stitched voodoo doll, 50 by 70 units, with button eyes, a crooked stitched mouth and pins (class "vpin", --i) stuck in. */
  storyVoodooDoll() {
    const body = pathPoints('M25 4 C36 4 40 14 36 22 L48 30 L44 36 L34 32 L36 52 L44 66 L36 68 L25 54 L14 68 L6 66 L14 52 L16 32 L6 36 L2 30 L14 22 C10 14 14 4 25 4 Z', 3);
    let pins = '';
    [[26, 40, -30, '#c0302a'], [20, 46, 20, '#3a8aff'], [30, 28, -60, '#ffd23f']].forEach(([x, y, a, col], i) => { const r = a * Math.PI / 180;
      pins += '<g class="vpin" style="--i:' + i + '"><path d="M' + x + ' ' + y + ' L' + r1(x + Math.cos(r) * 16) + ' ' + r1(y + Math.sin(r) * 16) + '" stroke="#9aa0a8" stroke-width="1.2"/><circle cx="' + r1(x + Math.cos(r) * 16) + '" cy="' + r1(y + Math.sin(r) * 16) + '" r="2.6" fill="' + col + '" stroke="' + INK + '" stroke-width=".7"/></g>'; });
    return '<svg viewBox="0 0 50 70" style="overflow:visible">' + wash(body, '#c8a878', 1, 1, 0.4) + '<path d="M16 32 L34 32 M18 38 L32 38" stroke="#8a6a3a" stroke-width="1" stroke-dasharray="2 2"/>' + ink(brush(body, 0.5), 1.4, 0.9)
      + '<circle cx="21" cy="13" r="3" fill="' + INK + '"/><circle cx="29" cy="13" r="3" fill="' + INK + '"/><path d="M18 19 L32 19 M20 17 L20 21 M24 17 L24 21 M28 17 L28 21" stroke="' + INK + '" stroke-width="1"/>' + pins + '</svg>';
  },

  /** Cursed: a cursed amulet on a chain, 50 by 90 units: a dark gem in a clawed setting that glows sickly green (class "agem"). */
  storyAmulet() {
    const set = blob(25, 70, 14, 10, 1.15, 0.12);
    return '<svg viewBox="0 0 50 90" style="overflow:visible"><path d="M25 0 L25 56" stroke="#8a8a94" stroke-width="2" stroke-dasharray="4 2"/>' + wash(set, '#4a4a3a', 0.8, 0) + ink(brush(set, 0.5), 1.4, 0.9)
      + '<path d="M12 62 L8 56 M38 62 L42 56 M12 80 L8 86 M38 80 L42 86" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>'
      + '<g class="agem"><circle cx="25" cy="70" r="14" fill="#7aff4a" opacity=".25"/><ellipse cx="25" cy="70" rx="7" ry="9" fill="#3aa82a" stroke="' + INK + '" stroke-width="1"/><ellipse cx="25" cy="70" rx="2" ry="6" fill="#0a1a0a"/></g></svg>';
  },

  /** Abyssal: a sunken shipwreck, 260 by 120 units: a broken hull on its side on the sea floor, a snapped mast, weed and a skull-and-bones flag in rags. */
  storyShipwreck() {
    const hull = pathPoints('M10 110 C20 80 60 60 120 58 L200 64 L230 40 L240 50 L220 90 C200 108 120 118 10 110 Z', 8);
    return '<svg viewBox="0 0 260 120" style="overflow:visible">' + wash(hull, '#2a3a3a', 2, 1, 0.4) + '<path d="M40 96 L200 84 M50 86 L196 74" stroke="#1a2424" stroke-width="2"/>' + hatch(90, 90, 6, 14, '#0a1414', 0.4) + ink(brush(hull, 1), 1.8, 0.7, '#0a1414')
      + '<path d="M120 60 L150 4 M140 22 L170 30" stroke="#2a2a24" stroke-width="5" stroke-linecap="round"/><path d="M150 4 L176 10 L168 18 L178 24 L150 22 Z" fill="#1a1a1a" stroke="#0a1414" stroke-width="1"/><circle cx="162" cy="14" r="2.2" fill="#c8c8b8"/>'
      + '<path d="M70 110 C66 90 76 80 70 62 M180 106 C186 90 176 80 182 70 M30 110 C26 96 34 90 30 80" stroke="#2a5a3a" stroke-width="3" fill="none" stroke-linecap="round"/>'
      + '<circle cx="100" cy="80" r="4" fill="#0a1414"/><circle cx="130" cy="78" r="4" fill="#0a1414"/><circle cx="160" cy="76" r="4" fill="#0a1414"/></svg>';
  },

  /** Abyssal: a great tentacle rising, 60 by 220 units: tapering, curling at the tip, suckers along its inner side. */
  storyTentacle() {
    const t = pathPoints('M10 220 C6 160 20 110 14 70 C10 40 24 14 44 10 C56 8 58 22 48 26 C36 30 34 44 38 70 C44 110 40 170 44 220 Z', 6);
    let suckers = '';
    for (let k = 0; k < 9; k++) { const y = 200 - k * 20, x = 40 - k * 0.6 - (k > 6 ? (k - 6) * 3 : 0); suckers += '<ellipse cx="' + r1(x) + '" cy="' + y + '" rx="' + r1(4 - k * 0.3) + '" ry="' + r1(3 - k * 0.2) + '" fill="#d89a9a" stroke="#3a1a2a" stroke-width=".8"/>'; }
    return '<svg viewBox="0 0 60 220" style="overflow:visible">' + wash(t, '#6a2a4a', 1.5, 1, 0.4) + suckers + ink(brush(t, 1), 1.6, 0.7, '#1a0a14') + '</svg>';
  },

  // ---------- Dismal, Doomed, Cursed, Abyssal, Forsaken (more) ----------

  /** Dismal: a dented tin bucket, 50 by 46 units, with water rippling inside (class "bwater", which rises). */
  storyBucket() {
    const b = polyPts([[4, 8], [46, 8], [40, 44], [10, 44]], 10);
    return '<svg viewBox="0 0 50 46" style="overflow:visible">' + wash(b, '#9aa4ac', 1, 1, 0.4) + '<path d="M6 18 L44 18 M8 32 L42 32" stroke="#6a747c" stroke-width="1.4"/>'
      + '<ellipse class="bwater" cx="25" cy="12" rx="19" ry="3.4" fill="#7aa0c8" stroke="#4a6a8a" stroke-width=".8"/>' + ink(brush(b, 0.6), 1.5, 0.9) + '<ellipse cx="25" cy="8" rx="21" ry="4" fill="none" stroke="' + INK + '" stroke-width="1.4"/>'
      + '<path d="M4 8 C4 -6 46 -6 46 8" stroke="' + INK + '" stroke-width="1.4" fill="none"/></svg>';
  },

  /** Dismal: a snail, 50 by 30 units, facing right, its eye stalks (class "stalks") waving. */
  storySnail() {
    const shell = blob(20, 16, 12, 12, 1, 0.05), foot = pathPoints('M2 28 C10 24 30 24 40 22 C46 20 48 26 44 28 Z', 3);
    let spiral = 'M20 16'; for (let k = 1; k < 24; k++) { const a = k * 0.5, r = k * 0.45; spiral += ' L' + r1(20 + Math.cos(a) * r) + ' ' + r1(16 + Math.sin(a) * r); }
    return '<svg viewBox="0 0 50 30" style="overflow:visible">' + wash(foot, '#a8a090', 0.6, 0) + ink(brush(foot, 0.4), 1.1, 0.85)
      + '<g class="stalks" style="transform-origin:42px 22px"><path d="M42 22 L44 10 M44 22 L48 12" stroke="#8a8270" stroke-width="1.6"/><circle cx="44" cy="9" r="1.6" fill="' + INK + '"/><circle cx="48" cy="11" r="1.6" fill="' + INK + '"/></g>'
      + wash(shell, '#b07a4a', 0.6, 1, 0.4) + '<path d="' + spiral + '" stroke="#6a4a2a" stroke-width="1.2" fill="none"/>' + ink(brush(shell, 0.5), 1.3, 0.9) + '</svg>';
  },

  /** Doomed: a great shadowy hand reaching down from above, 120 by 200 units, one bony finger pointing. */
  storyDoomFinger() {
    const hand = pathPoints('M30 0 L90 0 L92 90 C96 104 92 116 84 120 L80 196 C80 202 70 202 70 196 L66 124 C58 128 50 126 46 120 C36 124 30 118 30 108 Z', 5);
    return '<svg viewBox="0 0 120 200" style="overflow:visible"><path d="' + brush(hand, 1) + '" fill="#1a0606" opacity=".9"/>' + ink(brush(hand, 1), 1.6, 0.7, '#4a0a0a')
      + '<path d="M44 112 C42 102 48 98 52 104 M58 116 C56 104 64 100 66 108 M75 150 L77 152 M74 170 L76 172" stroke="#4a0a0a" stroke-width="1.4" fill="none"/><path d="M68 196 C70 200 80 200 82 196" stroke="#ff3a2a" stroke-width="1.4" fill="none" opacity=".8"/></svg>';
  },

  /** Cursed: pairs of eyes glowing in the dark, 60 by 20 units (class "geyes", which blinks). */
  storyGlowEyes(color = '#9aff4a') {
    return '<svg viewBox="0 0 60 20" style="overflow:visible"><g class="geyes" style="transform-origin:30px 10px"><ellipse cx="16" cy="10" rx="9" ry="5" fill="' + color + '" opacity=".25"/><ellipse cx="44" cy="10" rx="9" ry="5" fill="' + color + '" opacity=".25"/>'
      + '<path d="M9 10 Q16 4 23 10 Q16 14 9 10 Z M37 10 Q44 4 51 10 Q44 14 37 10 Z" fill="' + color + '"/><ellipse cx="16" cy="10" rx="1.2" ry="3" fill="#0a1a0a"/><ellipse cx="44" cy="10" rx="1.2" ry="3" fill="#0a1a0a"/></g></svg>';
  },

  /** Abyssal: an old brass diving helmet, 70 by 70 units, lying on the sea floor, its round window dark, weed growing on it. */
  storyDiverHelmet() {
    const dome = blob(35, 32, 26, 14, 1, 0.04);
    return '<svg viewBox="0 0 70 70" style="overflow:visible">' + wash(dome, '#8a6a3a', 1.5, 1, 0.4) + '<rect x="12" y="54" width="46" height="10" rx="3" fill="#6a4a2a" stroke="' + INK + '" stroke-width="1.2"/>'
      + '<circle cx="35" cy="32" r="12" fill="#0a1818" stroke="#c8a040" stroke-width="3"/><path d="M27 32 L43 32 M35 24 L35 40" stroke="#c8a040" stroke-width="1.6"/><circle cx="14" cy="28" r="5" fill="#0a1818" stroke="#c8a040" stroke-width="2"/>'
      + ink(brush(dome, 0.8), 1.5, 0.8) + '<path d="M50 54 C54 40 48 30 56 18 M58 56 C62 46 58 40 62 32" stroke="#2a5a3a" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
  },

  /** Abyssal: a skeleton fish, 60 by 30 units, facing right: a skull, a spine with ribs, a ragged tail. */
  storyBoneFish() {
    let ribs = '';
    for (let k = 0; k < 6; k++) { const x = 14 + k * 5; ribs += '<path d="M' + x + ' 15 Q' + (x + 2) + ' ' + (4 + k) + ' ' + (x + 3) + ' 6 M' + x + ' 15 Q' + (x + 2) + ' ' + (26 - k) + ' ' + (x + 3) + ' 24" stroke="#e8e4d8" stroke-width="1.2" fill="none"/>'; }
    return '<svg viewBox="0 0 60 30" style="overflow:visible"><path d="M2 6 L12 15 L2 24" stroke="#e8e4d8" stroke-width="1.4" fill="none"/><path d="M10 15 L44 15" stroke="#e8e4d8" stroke-width="1.6"/>' + ribs
      + '<path d="M42 6 C54 6 60 12 58 17 C56 22 50 24 42 24 Z" fill="none" stroke="#e8e4d8" stroke-width="1.6"/><circle cx="50" cy="12" r="2.6" fill="none" stroke="#e8e4d8" stroke-width="1.2"/><circle cx="50" cy="12" r="1" fill="#7ad8ff"/></svg>';
  },

  /** Forsaken: a tumbleweed, 60 by 60 units: a ball of dry tangled twigs. */
  storyTumbleweed() {
    let twigs = '';
    for (let k = 0; k < 22; k++) { const a = between(0, 6.3), b = a + between(1.4, 3), r = between(14, 28); twigs += '<path d="M' + r1(30 + Math.cos(a) * r) + ' ' + r1(30 + Math.sin(a) * r) + ' Q30 30 ' + r1(30 + Math.cos(b) * r) + ' ' + r1(30 + Math.sin(b) * r) + '" stroke="' + pickA(['#8a6a3a', '#a8865a', '#6a4a2a']) + '" stroke-width="1.3" fill="none"/>'; }
    return '<svg viewBox="0 0 60 60" style="overflow:visible">' + twigs + '</svg>';
  },

  /** Forsaken: a hanging sign on a post, 90 by 110 units, its board (class "sboard") reading CLOSED, swinging on one hook. */
  storySwingSign() {
    const board = boxPts(14, 30, 86, 62, 14);
    return '<svg viewBox="0 0 90 110" style="overflow:visible"><path d="M6 110 L6 14 L86 14" stroke="#4a3a2a" stroke-width="5" fill="none" stroke-linecap="round"/>' + ink('M6 110 L6 14 L86 14', 1.2, 0.7)
      + '<g class="sboard" style="transform-origin:30px 14px"><path d="M30 14 L28 30 M70 14 L72 22" stroke="#6a6a6a" stroke-width="1.2"/>' + wash(board, '#8a7a5a', 1, 1, 0.4) + ink(brush(board, 0.6), 1.4, 0.9)
      + '<text x="50" y="51" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="13" fill="#3a2a1a">CLOSED</text><path d="M60 34 L66 44" stroke="' + INK + '" stroke-width="1" opacity=".6"/></g></svg>';
  },

  // ---------- Shattered, Wretched, Plagued, Damned, Blighted, Oblivion ----------

  /** Shattered: a pocket watch, 70 by 90 units, its glass cracked, its hands (class "whands") stopped dead, a spring sprung out. */
  storyBrokenWatch() {
    const caseP = blob(35, 52, 30, 18, 1, 0.02);
    let ticks = '';
    for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * Math.PI; ticks += '<path d="M' + r1(35 + Math.cos(a) * 21) + ' ' + r1(52 + Math.sin(a) * 21) + ' L' + r1(35 + Math.cos(a) * 24) + ' ' + r1(52 + Math.sin(a) * 24) + '" stroke="' + INK + '" stroke-width="1.4"/>'; }
    return '<svg viewBox="0 0 70 90" style="overflow:visible"><circle cx="35" cy="14" r="7" fill="none" stroke="#c8a040" stroke-width="3"/><rect x="31" y="18" width="8" height="6" fill="#c8a040" stroke="' + INK + '" stroke-width="1"/>'
      + wash(caseP, '#c8a040', 1, 1, 0.4) + '<circle cx="35" cy="52" r="26" fill="#f8f2e0" stroke="' + INK + '" stroke-width="1.2"/>' + ticks
      + '<g class="whands" style="transform-origin:35px 52px"><path d="M35 52 L35 34 M35 52 L46 58" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/></g><circle cx="35" cy="52" r="2" fill="' + INK + '"/>'
      + '<path d="M20 34 L32 48 L28 60 L40 66 M32 48 L46 40 M40 66 L52 70" stroke="#5a6a7a" stroke-width="1" fill="none"/>' + ink(brush(caseP, 0.6), 1.6, 0.9)
      + '<path d="M60 70 C70 72 66 80 60 78 C54 76 58 70 64 84" stroke="#9aa0a8" stroke-width="1.4" fill="none"/></svg>';
  },

  /** Shattered: a teacup, 60 by 46 units, flowered, on a saucer (whole; the effect breaks it with shards). */
  storyTeacup() {
    const cup = pathPoints('M8 10 L48 10 C48 30 40 40 28 40 C16 40 8 30 8 10 Z', 4);
    return '<svg viewBox="0 0 60 46" style="overflow:visible"><ellipse cx="28" cy="42" rx="26" ry="4" fill="#f4f0e8" stroke="' + INK + '" stroke-width="1.2"/>' + wash(cup, '#ffffff', 0.6, 0)
      + '<circle cx="20" cy="22" r="3" fill="#ff8aa8"/><circle cx="34" cy="26" r="3" fill="#8ab8ff"/><path d="M8 14 L48 14" stroke="#c8a040" stroke-width="1.6"/>' + ink(brush(cup, 0.4), 1.4, 0.9)
      + '<path d="M48 16 C58 16 58 30 46 30" stroke="' + INK + '" stroke-width="2.4" fill="none"/><ellipse cx="28" cy="10" rx="20" ry="3" fill="#a86a3a" stroke="' + INK + '" stroke-width="1"/></svg>';
  },

  /** Shattered: a stained-glass pane, 120 by 160 units: an arched window of coloured glass in lead lines, for breaking. */
  storyStainedPane() {
    const frame = pathPoints('M6 156 L6 50 C6 16 114 16 114 50 L114 156 Z', 8);
    const cells = [[[6, 156], [6, 90], [60, 110], [60, 156]], [[60, 156], [60, 110], [114, 90], [114, 156]], [[6, 90], [6, 50], [40, 28], [60, 70], [60, 110]], [[60, 110], [60, 70], [80, 28], [114, 50], [114, 90]], [[40, 28], [60, 20], [80, 28], [60, 70]]];
    const cols = ['#3a5ab8', '#c0302a', '#e0a92e', '#3aa86a', '#9a4ac8'];
    return '<svg viewBox="0 0 120 160" style="overflow:visible">' + cells.map((c2, i) => '<path d="M' + c2.map(p => p.join(' ')).join(' L') + ' Z" fill="' + cols[i] + '" fill-opacity=".8" stroke="#2a2a2a" stroke-width="3"/>').join('')
      + '<circle cx="60" cy="96" r="12" fill="#ffd86b" stroke="#2a2a2a" stroke-width="3"/>' + ink(brush(frame, 0.8), 3, 0.9, '#2a2a2a') + '</svg>';
  },

  /** Wretched: a rotten rowboat, 120 by 50 units, half sunk, a broken oar and a hole in its side. */
  storyRowboat() {
    const hull = pathPoints('M4 18 C20 40 100 42 116 14 L104 12 C90 26 30 26 16 16 Z', 6);
    return '<svg viewBox="0 0 120 50" style="overflow:visible">' + wash(hull, '#5a4a2a', 1, 1, 0.4) + '<path d="M14 22 C40 32 80 32 106 22" stroke="#3a2a14" stroke-width="1.4" fill="none"/><ellipse cx="70" cy="28" rx="6" ry="3" fill="#1a1408"/>' + ink(brush(hull, 0.6), 1.6, 0.8, '#1a1408')
      + '<path d="M40 14 L90 -6" stroke="#6a5a3a" stroke-width="3" stroke-linecap="round"/><path d="M88 -8 L100 -14 L96 -2 Z" fill="#6a5a3a" stroke="#1a1408" stroke-width="1"/></svg>';
  },

  /** Wretched: a will-o'-the-wisp, 30 by 30 units: a pale green flame of light with a bright heart. */
  storyWisp() {
    return '<svg viewBox="0 0 30 30" style="overflow:visible"><circle cx="15" cy="16" r="14" fill="#c8ff8a" opacity=".2"/><path d="M15 2 C22 10 24 18 15 26 C6 18 8 10 15 2 Z" fill="#d8ffa8" opacity=".75"/><circle cx="15" cy="18" r="3.6" fill="#ffffff"/></svg>';
  },

  /** Plagued: a rat, 70 by 30 units, side on, running right: a long tail, pink ears and feet (class "rfeet", scurrying). */
  storyRat() {
    const body = pathPoints('M20 20 C20 8 40 4 52 10 C58 12 66 14 68 18 C64 22 56 24 48 24 C36 26 22 26 20 20 Z', 3);
    return '<svg viewBox="0 0 70 30" style="overflow:visible"><path d="M20 20 C10 20 4 14 0 22" stroke="#c89a9a" stroke-width="1.8" fill="none" stroke-linecap="round"/>'
      + '<g class="rfeet"><path d="M28 24 L26 30 M44 24 L46 30" stroke="#c89a9a" stroke-width="2" stroke-linecap="round"/></g>' + wash(body, '#6a625a', 0.6, 1, 0.4) + ink(brush(body, 0.4), 1.2, 0.9)
      + '<circle cx="50" cy="9" r="4" fill="#e8b0b0" stroke="' + INK + '" stroke-width=".8"/><circle cx="58" cy="14" r="1.4" fill="' + INK + '"/><circle cx="68" cy="18" r="1.4" fill="#e89a9a"/><path d="M66 18 L72 15 M66 19 L72 20" stroke="' + INK + '" stroke-width=".5"/></svg>';
  },

  /** Plagued: a boarded-up window, 90 by 100 units: dark glass behind crossed planks nailed over it, a red cross daubed on. */
  storyBoardedWindow() {
    const frame = boxPts(6, 6, 84, 94, 14);
    const plank = (x1, y1, x2, y2) => { const pts = polyPts([[x1, y1 - 5], [x2, y2 - 5], [x2, y2 + 5], [x1, y1 + 5]], 14); return wash(pts, '#8a6a3a', 0.6, 0) + ink(brush(pts, 0.4), 1.2, 0.9) + '<circle cx="' + (x1 + 6) + '" cy="' + y1 + '" r="1.4" fill="#3a3a3a"/><circle cx="' + (x2 - 6) + '" cy="' + y2 + '" r="1.4" fill="#3a3a3a"/>'; };
    return '<svg viewBox="0 0 90 100" style="overflow:visible">' + wash(frame, '#1a1a14', 1, 0) + '<path d="M45 6 L45 94 M6 50 L84 50" stroke="#4a4a3a" stroke-width="3"/>' + ink(brush(frame, 0.6), 2, 0.9)
      + plank(0, 24, 90, 30) + plank(0, 76, 90, 66) + plank(10, 10, 80, 90) + '<path d="M22 22 L68 78 M68 22 L22 78" stroke="#b01a1a" stroke-width="6" stroke-linecap="round" opacity=".85"/></svg>';
  },

  /** Damned: a demon's clawed hand bursting up from below, 100 by 160 units, red-black with long talons, fingers (class "claw") curling. */
  storyDemonClaw() {
    // A scaly forearm rising to a broad palm, four long bony fingers bent forward and a thumb, each tipped with a black talon.
    const arm = pathPoints('M32 160 C34 130 36 110 34 92 C26 86 22 74 26 64 L74 62 C80 72 78 86 70 92 C66 112 68 132 70 160 Z', 6);
    let fingers = '', scales = '';
    [[30, 64, -150, 30], [43, 60, -110, 40], [57, 60, -75, 40], [70, 64, -40, 32]].forEach(([x, y, a, len], k) => {
      const r = a * Math.PI / 180, r2 = (a + 40) * Math.PI / 180, mx = x + Math.cos(r) * len * 0.6, my = y + Math.sin(r) * len * 0.6 - 10, ex = mx + Math.cos(r2) * len * 0.5, ey = my + Math.sin(r2) * len * 0.5;
      fingers += '<g class="claw" style="transform-origin:' + x + 'px ' + y + 'px"><path d="M' + x + ' ' + y + ' Q' + r1(mx) + ' ' + r1(my) + ' ' + r1(ex) + ' ' + r1(ey) + '" stroke="#000" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M' + x + ' ' + y + ' Q' + r1(mx) + ' ' + r1(my) + ' ' + r1(ex) + ' ' + r1(ey) + '" stroke="#5a0e0e" stroke-width="7" stroke-linecap="round" fill="none"/>'
        + '<circle cx="' + r1(mx) + '" cy="' + r1(my + 4) + '" r="2" fill="#ff5a2a" opacity=".6"/>'
        + '<path d="M' + r1(ex - 3) + ' ' + r1(ey) + ' Q' + r1(ex + Math.cos(r2) * 10) + ' ' + r1(ey + Math.sin(r2) * 10) + ' ' + r1(ex + Math.cos(r2 + 0.6) * 16) + ' ' + r1(ey + Math.sin(r2 + 0.6) * 16) + ' Q' + r1(ex + Math.cos(r2) * 6 + 2) + ' ' + r1(ey + Math.sin(r2) * 6 + 2) + ' ' + r1(ex + 3) + ' ' + r1(ey + 2) + ' Z" fill="#120202" stroke="#ff3a1a" stroke-width=".8"/></g>';
    });
    for (let k = 0; k < 10; k++) scales += '<path d="M' + (38 + (k % 3) * 9) + ' ' + (100 + Math.floor(k / 3) * 14) + ' q4 5 8 0" stroke="#2a0404" stroke-width="1.2" fill="none"/>';
    return '<svg viewBox="0 0 100 160" style="overflow:visible">' + wash(arm, '#4a0a0a', 1.5, 1, 0.4) + scales + '<path d="M42 96 L46 124 L42 150 M60 94 L58 120 L62 148" stroke="#ff5a2a" stroke-width="1.4" opacity=".7"/>' + ink(brush(arm, 0.8), 1.8, 0.9, '#000') + fingers + '</svg>';
  },

  /** Damned: an infernal contract, 100 by 130 units: a scorched scroll of tiny red script ending in a signature line and a burning seal. */
  storyContract() {
    const sheet = pathPoints('M8 10 L92 6 L94 120 C70 126 30 126 6 122 Z', 8);
    let lines = '';
    for (let k = 0; k < 9; k++) lines += '<path d="M16 ' + (20 + k * 9) + ' L' + r1(between(70, 86)) + ' ' + (20 + k * 9) + '" stroke="#8a1a1a" stroke-width="1.4" stroke-dasharray="3 1.5" opacity=".8"/>';
    return '<svg viewBox="0 0 100 130" style="overflow:visible">' + wash(sheet, '#e8d0a0', 1.5, 1, 0.4) + lines + '<path d="M16 108 L70 108" stroke="' + INK + '" stroke-width="1"/>'
      + '<path class="csign" d="M18 104 C24 96 28 110 34 100 C40 92 42 110 50 102 C54 98 58 104 64 100" stroke="#b01a1a" stroke-width="1.8" fill="none" stroke-dasharray="80" stroke-dashoffset="80"/>'
      + '<circle cx="82" cy="108" r="9" fill="#8a0a0a" stroke="' + INK + '" stroke-width="1.2"/><path d="M78 104 L86 112 M86 104 L78 112" stroke="#ff8a4a" stroke-width="1.6"/>' + ink(brush(sheet, 0.8), 1.4, 0.8)
      + '<path d="M8 10 C14 4 20 14 26 8 M70 124 C76 118 84 128 94 120" stroke="#2a1408" stroke-width="3" fill="none" opacity=".7"/></svg>';
  },

  /** Blighted: a slumping scarecrow, 80 by 130 units: sackcloth head with stitched face, straw spilling from the sleeves, a crow on its arm. */
  storyScarecrow() {
    const coat = polyPts([[26, 44], [54, 44], [60, 96], [20, 96]], 10), head = blob(40, 30, 13, 10, 1.05, 0.08);
    let straw = '';
    for (let k = 0; k < 5; k++) straw += '<path d="M4 ' + (48 + k) + ' L' + (-4 - k) + ' ' + (52 + k * 3) + ' M76 ' + (48 + k) + ' L' + (84 + k) + ' ' + (52 + k * 3) + '" stroke="#c8a850" stroke-width="1"/>';
    return '<svg viewBox="0 0 80 130" style="overflow:visible"><path d="M40 130 L40 36 M4 50 L76 50" stroke="#5a3a1a" stroke-width="4" stroke-linecap="round"/>' + straw
      + wash(coat, '#5a5a3a', 1, 1, 0.4) + '<rect x="30" y="60" width="10" height="10" fill="#7a3a2a" stroke="' + INK + '" stroke-width=".8"/>' + ink(brush(coat, 0.6), 1.4, 0.9)
      + '<path d="M6 46 L26 46 L26 56 L6 56 Z M54 46 L74 46 L74 56 L54 56 Z" fill="#5a5a3a" stroke="' + INK + '" stroke-width="1"/>' + wash(head, '#c8b08a', 0.6, 0) + ink(brush(head, 0.4), 1.3, 0.9)
      + '<path d="M34 28 L38 32 M38 28 L34 32 M42 28 L46 32 M46 28 L42 32 M34 37 L46 37 M36 35 L36 39 M40 35 L40 39 M44 35 L44 39" stroke="' + INK + '" stroke-width="1.1"/>'
      + '<path d="M24 22 L56 22 L48 10 L32 10 Z" fill="#4a3a2a" stroke="' + INK + '" stroke-width="1.2"/>'
      + '<path d="M62 44 C64 36 72 36 74 42 L80 40 L74 46 C72 50 64 50 62 44 Z" fill="#1a1a1a"/><circle cx="70" cy="40" r="1" fill="#ffd86b"/></svg>';
  },

  /** Blighted: a rotten apple, 50 by 50 units, browned and bruised, a worm (class "worm") poking out and wiggling. */
  storyRotApple() {
    const apple = pathPoints('M25 10 C40 4 48 18 46 30 C44 44 32 48 25 44 C18 48 6 44 4 30 C2 18 10 4 25 10 Z', 4);
    return '<svg viewBox="0 0 50 50" style="overflow:visible">' + wash(apple, '#8a6a2a', 1, 1, 0.4) + '<circle cx="16" cy="26" r="7" fill="#4a3a14" opacity=".7"/><circle cx="34" cy="34" r="5" fill="#4a3a14" opacity=".6"/>' + ink(brush(apple, 0.6), 1.4, 0.9)
      + '<path d="M25 10 L27 2" stroke="#4a3a1a" stroke-width="2"/><g class="worm" style="transform-origin:16px 26px"><path d="M16 26 C10 20 14 14 8 10" stroke="#e8a0a0" stroke-width="3.4" fill="none" stroke-linecap="round"/><circle cx="8" cy="10" r=".9" fill="' + INK + '"/></g></svg>';
  },

  /** Oblivion: one of the ordinary things the void swallows, 40 by 40 units: kind is 'chair', 'clock', 'book', 'lamp' or 'house'. */
  storyVoidThing(kind = 'chair') {
    const art = {
      chair: '<path d="M10 38 L12 20 L30 20 L32 38 M12 20 L10 2 L28 2 L30 20 M12 26 L30 26" stroke="#8a7a6a" stroke-width="3" fill="none" stroke-linecap="round"/>',
      clock: '<circle cx="20" cy="20" r="16" fill="#e8e0d0" stroke="' + INK + '" stroke-width="2"/><path d="M20 20 L20 8 M20 20 L28 24" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
      book: '<path d="M4 8 L20 12 L36 8 L36 34 L20 38 L4 34 Z" fill="#7a3a3a" stroke="' + INK + '" stroke-width="1.6"/><path d="M20 12 L20 38" stroke="' + INK + '" stroke-width="1.4"/>',
      lamp: '<path d="M12 4 L28 4 L34 18 L6 18 Z" fill="#e8c870" stroke="' + INK + '" stroke-width="1.4"/><path d="M20 18 L20 34 M12 36 L28 36" stroke="#6a5a4a" stroke-width="3"/>',
      house: '<path d="M6 38 L6 18 L20 4 L34 18 L34 38 Z" fill="#c8a878" stroke="' + INK + '" stroke-width="1.6"/><rect x="16" y="26" width="8" height="12" fill="#5a3a2a"/><rect x="9" y="20" width="6" height="6" fill="#ffd86b"/>',
    }[kind];
    return '<svg viewBox="0 0 40 40" style="overflow:visible">' + art + '</svg>';
  },

  /** Oblivion: a great pencil eraser, 160 by 60 units, worn at its rubbing end, in a metal ferrule, for rubbing out the world. */
  storyEraser() {
    const rub = pathPoints('M4 12 C2 30 2 30 4 48 L60 48 L60 12 Z', 6);
    return '<svg viewBox="0 0 160 60" style="overflow:visible">' + wash(rub, '#f0a0a8', 1, 1, 0.4) + ink(brush(rub, 0.6), 1.6, 0.9) + '<rect x="60" y="8" width="26" height="44" fill="#b8b8c0" stroke="' + INK + '" stroke-width="1.4"/>'
      + '<path d="M66 8 L66 52 M74 8 L74 52 M80 8 L80 52" stroke="#8a8a94" stroke-width="1.4"/><path d="M86 10 L160 10 L160 50 L86 50 Z" fill="#f0c040" stroke="' + INK + '" stroke-width="1.4"/><path d="M86 24 L160 24 M86 36 L160 36" stroke="#c89a20" stroke-width="1"/></svg>';
  },

  // ---------- Titanic, Primordial, Mythic, Transcendent, Zenith (more) ----------

  /**
   * Mythic: a golden chariot drawn by two winged horses, 300 by 140 units, galloping right across
   * the sky on a cloud; the horses' legs (class "hlegs") and wings (class "hwing") move.
   */
  storyChariot() {
    const horse = (x, y) => {
      const body = pathPoints('M' + x + ' ' + y + ' C' + (x + 10) + ' ' + (y - 14) + ' ' + (x + 50) + ' ' + (y - 16) + ' ' + (x + 60) + ' ' + (y - 6) + ' L' + (x + 76) + ' ' + (y - 30) + ' C' + (x + 82) + ' ' + (y - 36) + ' ' + (x + 92) + ' ' + (y - 32) + ' ' + (x + 90) + ' ' + (y - 24) + ' L' + (x + 70) + ' ' + y + ' C' + (x + 50) + ' ' + (y + 12) + ' ' + (x + 14) + ' ' + (y + 12) + ' ' + x + ' ' + y + ' Z', 4);
      const wing = pathPoints('M' + (x + 30) + ' ' + (y - 10) + ' C' + (x + 10) + ' ' + (y - 50) + ' ' + (x + 40) + ' ' + (y - 70) + ' ' + (x + 60) + ' ' + (y - 64) + ' C' + (x + 52) + ' ' + (y - 44) + ' ' + (x + 50) + ' ' + (y - 24) + ' ' + (x + 44) + ' ' + (y - 10) + ' Z', 4);
      return '<g class="hlegs" style="transform-origin:' + (x + 34) + 'px ' + (y + 6) + 'px"><path d="M' + (x + 10) + ' ' + (y + 6) + ' L' + x + ' ' + (y + 30) + ' M' + (x + 56) + ' ' + (y + 4) + ' L' + (x + 70) + ' ' + (y + 26) + '" stroke="#f4f0e8" stroke-width="5" stroke-linecap="round"/></g>'
        + wash(body, '#ffffff', 1, 1, 0.4) + ink(brush(body, 0.6), 1.5, 0.9) + '<path d="M' + (x + 74) + ' ' + (y - 30) + ' C' + (x + 66) + ' ' + (y - 34) + ' ' + (x + 60) + ' ' + (y - 24) + ' ' + (x + 58) + ' ' + (y - 14) + '" stroke="#e0a92e" stroke-width="4" fill="none"/>'
        + '<g class="hwing" style="transform-origin:' + (x + 36) + 'px ' + (y - 10) + 'px">' + wash(wing, '#fffaf0', 1, 0) + ink(brush(wing, 0.6), 1.2, 0.8) + '</g><circle cx="' + (x + 84) + '" cy="' + (y - 28) + '" r="1.4" fill="' + INK + '"/>';
    };
    const car = pathPoints('M10 70 L60 70 L66 110 L14 112 Z', 4), cloud = blob(90, 122, 90, 12, 0.22, 0.3);
    return '<svg viewBox="0 0 300 140" style="overflow:visible">' + wash(cloud, '#ffffff', 3, 2, 0.35) + horse(150, 84) + horse(196, 96)
      + '<path d="M62 92 L160 86 M62 100 L206 98" stroke="#a8741a" stroke-width="2"/><circle cx="40" cy="112" r="18" fill="none" stroke="#e0a92e" stroke-width="5"/><path d="M40 94 L40 130 M22 112 L58 112" stroke="#e0a92e" stroke-width="2"/>'
      + wash(car, '#f0c040', 1, 1, 0.4) + '<path d="M18 84 L60 82" stroke="#fff2b0" stroke-width="3"/>' + ink(brush(car, 0.6), 1.6, 0.9) + '</svg>';
  },

  /** Zenith: an eagle soaring, 160 by 70 units, wings spread wide (class "ewings", which tilt). */
  /**
   * Zenith: a golden eagle soaring, painted in detail, 240 by 124 units, seen from below with its
   * wings spread and its head turned to the right in profile. Each wing (class "ewing ewl"/"ewr",
   * turning at the shoulder, so they can beat) has slotted fingertip feathers with pale patches
   * at their roots, a row of barred flight feathers, scalloped rows of covert feathers and a
   * sunlit leading edge. A fanned tail (class "etail"), white with a dark band at its tip; a
   * scaled breast, feathered legs and yellow feet with black talons; and a head (class "ehead")
   * with a golden nape, an amber eye with a glint under its brow, a yellow cere and a hooked beak.
   */
  storyGoldenEagle() {
    const f = n => n.toFixed(1), L = (pts, c, w = 0.5, op = 0.7) => '<path d="M' + pts.map(([x, y]) => f(x) + ' ' + f(y)).join(' L') + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" opacity="' + op + '"/>';
    const GOLD = '#ffd98a';
    // A feather from (x, y) pointing at angle a, len long: its outline points and a point at u along it.
    const feather = (x, y, a, len, wide, tip) => {
      const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, y + s * u + c * v], pts = [at(0, -wide / 2), at(len * 0.78, -tip / 2)];
      for (let k = 1; k < 6; k++) { const t = -Math.PI / 2 + k * Math.PI / 6; pts.push(at(len * 0.78 + Math.cos(t) * len * 0.22, Math.sin(t) * tip / 2)); }
      pts.push(at(len * 0.78, tip / 2), at(0, wide / 2));
      return { pts, at };
    };
    // Paint one feather: wash, bands across it, its shaft, then the ink outline.
    const paint = (fe, len, fill, opts = {}) => {
      let out = wash(fe.pts, fill, 0.4, 1, 0.3);
      if (opts.root) out += wash([fe.at(0, -opts.w * 0.45), fe.at(len * opts.root, -opts.w * 0.42), fe.at(len * opts.root, opts.w * 0.42), fe.at(0, opts.w * 0.45)], opts.rootFill, 0.3, 0);
      if (opts.tipBand) out += wash([fe.at(len * (1 - opts.tipBand), -opts.w * 0.42), fe.at(len * 0.98, -opts.w * 0.3), fe.at(len * 0.98, opts.w * 0.3), fe.at(len * (1 - opts.tipBand), opts.w * 0.42)], opts.tipFill, 0.3, 0);
      for (const u of opts.bars || []) out += L([fe.at(len * u, -opts.w * 0.42), fe.at(len * (u + 0.03), 0), fe.at(len * u, opts.w * 0.42)], opts.barColor || '#1e120a', 0.7, 0.45);
      out += L([fe.at(len * 0.04, 0), fe.at(len * 0.9, 0)], opts.shaft || '#c8a478', 0.35, 0.7);   // the shaft
      for (let k = 0; k < 3; k++) { const u = 0.3 + k * 0.2; out += L([fe.at(len * u, 0), fe.at(len * (u + 0.08), -opts.w * 0.35)], '#000', 0.25, 0.25) + L([fe.at(len * u, 0), fe.at(len * (u + 0.08), opts.w * 0.35)], '#000', 0.25, 0.25); }   // a hint of barbs
      return out + ink(brush(fe.pts, 0.15), 0.55, 0.85);
    };
    // The covert's trailing edge (shoulder to wrist), where the flight feathers are rooted.
    const edgeY = x => 56 - (x - 128) * 0.37 + Math.sin((x - 128) / 77 * Math.PI) * 2;
    const wing = () => {
      let out = '';
      // The primaries: seven slotted "fingers" at the wingtip, pale at the root (as young golden eagles are).
      for (let j = 6; j >= 0; j--) {
        const a = -0.46 + j * 0.135, len = 46 - Math.abs(j - 2) * 3.2, fe = feather(201, 27 + j * 2.4, a, len, 6.8, 4);
        out += paint(fe, len, '#3a2414', { w: 6.8, root: 0.36, rootFill: '#efe4cc', bars: [0.5, 0.64, 0.78], tipBand: 0.14, tipFill: '#1e120a' });
      }
      // The secondaries along the trailing edge, barred grey-brown, each a little further out.
      for (let k = 9; k >= 0; k--) {
        const x = 132 + k * 7.4, len = 25 - k * 0.6, fe = feather(x, edgeY(x) - 1, Math.PI / 2 - 0.1 - k * 0.045, len, 8, 7.4);
        out += paint(fe, len, k % 2 ? '#4a3020' : '#523624', { w: 8, root: 0.3, rootFill: '#e6d8bc', bars: [0.48, 0.64, 0.8], tipBand: 0.12, tipFill: '#24160c' });
      }
      // The coverts: the wing's inner half in one warm brown piece...
      const cov = [[126, 42], [140, 34], [158, 27], [180, 21], [200, 18], [208, 22], [208, 32]];
      for (let x = 204; x >= 128; x -= 6) cov.push([x, edgeY(x) + 2]);
      out += wash(cov, '#6e4626', 0.6, 2, 0.35);
      // ...with darker shading towards its trailing edge...
      const shade = [];
      for (let x = 130; x <= 204; x += 6) shade.push([x, edgeY(x) - 6]);
      for (let x = 204; x >= 130; x -= 6) shade.push([x, edgeY(x) + 2]);
      out += wash(shade, '#4e301a', 0.5, 1, 0.3);
      // ...and three rows of small scalloped feathers, the last row overlapping the flight feathers.
      for (let row = 0; row < 3; row++) for (let x = 132 + row * 3; x < 204 - row * 2; x += 5.2) {
        const y = edgeY(x) - 12 + row * 5.5 + (row === 2 ? 1 : 0), w = 5.4;
        if (row === 2) out += wash([[x - w / 2, y - 2], [x + w / 2, y - 2], [x + w / 2, y + 1.5], [x, y + 4], [x - w / 2, y + 1.5]], '#5e3c22', 0.2, 0);
        out += '<path d="M' + f(x - w / 2) + ' ' + f(y) + ' Q' + f(x) + ' ' + f(y + 4.5) + ' ' + f(x + w / 2) + ' ' + f(y) + '" fill="none" stroke="' + (row === 2 ? INK : '#2e1c10') + '" stroke-width=".5" opacity="' + (row === 2 ? 0.8 : 0.5) + '"/>';
        if (row < 2) out += L([[x, y - 2], [x, y + 2.5]], '#c89a64', 0.3, 0.45);
      }
      out += ink(brush(cov, 0.3), 0.7, 0.85);
      // The leading edge, lit gold by the sun.
      out += L([[128, 43], [140, 35.5], [158, 28.5], [180, 22.5], [200, 19.5], [207, 23]], GOLD, 1.1, 0.85) + L([[132, 41], [150, 32], [176, 25]], '#fff2c8', 0.5, 0.6);
      return out;
    };
    let svg = '<svg viewBox="0 0 240 124" style="overflow:visible">';
    svg += '<g class="ewing ewl" style="transform-origin:112px 46px"><g transform="translate(240 0) scale(-1 1)">' + wing() + '</g></g>';
    svg += '<g class="ewing ewr" style="transform-origin:128px 46px">' + wing() + '</g>';
    // The tail: twelve feathers fanning out, white with a broad dark band at the tip.
    let tail = '';
    for (let k = 11; k >= 0; k--) {
      const i = k % 2 ? 6 + (k >> 1) : 5 - (k >> 1), a = Math.PI / 2 - (i - 5.5) * 0.095, len = 34 - Math.abs(i - 5.5) * 0.9, fe = feather(120 + (i - 5.5) * 1.6, 74, a, len, 6.4, 7.6);
      tail += paint(fe, len, '#f2ead8', { w: 6.4, tipBand: 0.34, tipFill: '#2e1c10', bars: [], shaft: '#a88c6a' });
    }
    svg += '<g class="etail" style="transform-origin:120px 76px">' + tail + '</g>';
    // The feathered legs and yellow feet with black talons, tucked up under the tail.
    for (const side of [-1, 1]) {
      const lx = 120 + side * 6.5;
      const leg = [[lx - 4.5, 66], [lx + 4.5, 66], [lx + 5, 76], [lx + 2, 82], [lx - 2, 82], [lx - 5, 76]];
      svg += wash(leg, '#6a4628', 0.4, 1, 0.35);
      for (let k = 0; k < 4; k++) svg += '<path d="M' + f(lx - 3.5) + ' ' + f(69 + k * 3.2) + ' q3.5 2.6 7 0" fill="none" stroke="#2e1c10" stroke-width=".45" opacity=".55"/>';
      svg += ink(brush(leg, 0.2), 0.6, 0.85);
      for (let t = -1; t <= 1; t++) {   // three toes forward, each ending in a curved black talon
        const tx = lx + t * 1.9, toe = [[tx - 0.9, 81], [tx + 0.9, 81], [tx + 0.7, 86], [tx - 0.7, 86]];
        svg += wash(toe, '#f0c040', 0.1, 0) + ink(brush(toe, 0.1), 0.35, 0.8);
        svg += '<path d="M' + f(tx - 0.7) + ' 86 q0.8 2.6 2.2 2.2 q-0.6 -1 -0.8 -2.2 Z" fill="#1a1410"/>';
      }
    }
    // The body: a broad, dark breast scaled with small feathers, overlapping the wings' roots.
    const body = [[108, 44], [113, 37], [127, 37], [132, 44], [133.5, 57], [130, 69], [120, 76], [110, 69], [106.5, 57]];
    svg += wash(body, '#4a2c16', 0.6, 2, 0.35);
    svg += wash([[112, 46], [128, 46], [129, 60], [120, 70], [111, 60]], '#5a3820', 0.6, 1, 0.3);   // the lighter middle of the breast
    for (let row = 0; row < 7; row++) for (let k = -3; k <= 3; k++) {
      const x = 120 + k * 4 + (row % 2) * 2, y = 44 + row * 4, inside = Math.abs(x - 120) < 12 - Math.max(0, row - 3) * 2.2;
      if (inside) svg += '<path d="M' + f(x - 1.8) + ' ' + f(y) + ' q1.8 2.4 3.6 0" fill="none" stroke="#c8965a" stroke-width=".4" opacity=".55"/>';
    }
    svg += ink(brush(body, 0.3), 0.8, 0.85);
    // The head, turned to the right: a golden nape streaked with brown, a darker face, and a ruff at the neck.
    let head = '';
    const skull = [[114, 30], [116, 23], [122, 20], [128, 21.5], [132, 25], [133, 31], [131, 36], [126, 39], [118, 39.5], [113, 36]];
    head += wash(skull, '#5a3418', 0.4, 1, 0.35);
    head += wash([[114, 30], [116, 23], [122, 20], [126, 20.6], [124, 27], [120, 33], [116, 37], [113, 35]], '#d89a34', 0.4, 1, 0.35);   // the golden nape
    for (let k = 0; k < 7; k++) head += L([[116 + k * 1.3, 22 + k * 0.4], [114.5 + k * 1.1, 30 + k * 0.9]], '#8a5a1c', 0.45, 0.6);
    for (let k = 0; k < 6; k++) head += L([[113 + k * 3.3, 38.5], [114.5 + k * 3.3, 42]], '#2e1c10', 0.5, 0.6);   // the ruff
    head += L([[117, 21.6], [123, 19.8], [128.5, 21.2]], GOLD, 0.9, 0.85);   // sunlight on its crown
    // The eye under its jutting brow: amber iris, black pupil and a glint.
    head += '<path d="M123.6 25.2 Q127.5 23.6 131 25.6" fill="none" stroke="' + INK + '" stroke-width="1.1" opacity=".9"/>';
    head += '<circle cx="127.5" cy="27.6" r="2.1" fill="#c87a1a" stroke="' + INK + '" stroke-width=".5"/><circle cx="127.9" cy="27.6" r="1.1" fill="#120c08"/><circle cx="127.2" cy="27" r=".45" fill="#fff"/>';
    // The cere (yellow, over the beak's root), the gape line back under the eye, and the hooked beak.
    head += '<path d="M130.2 25.6 Q133.5 25 134.6 27.4 L133.6 30.6 Q131.6 31 130.4 30 Z" fill="#f0c040" stroke="' + INK + '" stroke-width=".45"/>';
    head += '<path d="M127 31.6 Q130 32.4 133.4 31.4" fill="none" stroke="#e8b030" stroke-width=".8"/>';
    head += '<path d="M134.4 26.8 Q139.5 26.2 142.6 29.2 Q144 31.6 142.8 35.4 Q141.6 33.2 139.8 32.4 Q137 31.6 133.8 31.2 Z" fill="#4a4248" stroke="' + INK + '" stroke-width=".55"/>';   // upper mandible and hook
    head += '<path d="M135 27.6 Q139 27.4 141.6 29.6" fill="none" stroke="#8a8088" stroke-width=".5" opacity=".8"/>';   // a sheen along its top
    head += '<path d="M133.8 31.4 Q137 32.2 139.6 32.8 Q137.6 34.2 134 33.6 Z" fill="#3a3438" stroke="' + INK + '" stroke-width=".45"/>';   // lower mandible
    head += '<circle cx="132.6" cy="27.6" r=".45" fill="#3a2a10"/>';   // the nostril
    head += ink(brush(skull, 0.2), 0.75, 0.85);
    svg += '<g class="ehead" style="transform-origin:122px 38px">' + head + '</g>';
    return svg + '</svg>';
  },

  /**
   * Relic: the great sphinx lying in the sand, painted in detail, 240 by 120 units, facing left.
   * Sandstone body with its courses of blocks, weathering cracks, shading and sunlit back; paws
   * stretched out with their toes, a haunch and a tail curled along the ground; a nemes headdress
   * painted in faded gold and lapis stripes with its lappet on the chest, a cobra on the brow, a
   * kohl-lined eye (class "sphx-eye", at SPHINX_EYE), a plaited beard; and sand drifted round its foot.
   */
  SPHINX_EYE: [60, 32.6],
  storySphinx() {
    const f = n => n.toFixed(1), id = 'sx' + Math.floor(Math.random() * 1e6);
    const STONE = '#dcb87c', SHADE = '#b48a52', DEEP = '#8e6638', LIGHT = '#f4dca4', GOLD = '#e2b450', LAPIS = '#3a5aa8';
    const line = (d, c = INK, w = 0.6, op = 0.6) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" opacity="' + op + '"/>';
    const body = [[70, 72], [66, 86], [60, 91], [16, 92], [9, 95], [7, 103], [12, 106], [232, 106], [234, 96], [229, 80], [221, 64], [207, 55], [190, 57], [150, 62], [114, 63], [104, 64], [92, 68], [80, 71]];
    let out = '<svg viewBox="0 0 240 120" style="overflow:visible"><defs><clipPath id="' + id + 'b"><path d="M' + body.map(p => p.map(f).join(' ')).join(' L') + ' Z"/></clipPath>';
    const nemes = [[62, 20], [70, 13.5], [84, 11.5], [96, 17], [103, 29], [106, 43], [108, 57], [104, 65], [92, 69], [78, 72], [70, 70], [67, 46], [66, 22]];
    out += '<clipPath id="' + id + 'n"><path d="M' + nemes.map(p => p.map(f).join(' ')).join(' L') + ' Z"/></clipPath></defs>';
    // The body in sandstone, shaded underneath and lit along the back.
    out += wash(body, STONE, 0.8, 2, 0.35);
    out += '<g clip-path="url(#' + id + 'b)">';
    out += wash([[60, 96], [232, 96], [232, 108], [60, 108]], SHADE, 1, 1, 0.35);   // the shadowed underside
    out += wash([[150, 62], [190, 57], [207, 55], [221, 64], [226, 74], [200, 68], [160, 70], [116, 70], [114, 64]], LIGHT, 1, 1, 0.35);   // the sunlit back
    out += wash([[180, 66], [206, 58], [222, 66], [230, 90], [224, 104], [196, 104], [188, 86]], '#c8a068', 1, 1, 0.3);   // the rounded haunch, a little darker
    for (const y of [70, 78, 86, 94, 102]) {   // courses of stone blocks with staggered joints
      out += line('M0 ' + y + ' L240 ' + (y - 1.5), DEEP, 0.4, 0.35);
      for (let x = (y % 16) + 20; x < 236; x += 22) out += line('M' + x + ' ' + (y - 8) + ' L' + (x + 0.6) + ' ' + y, DEEP, 0.35, 0.3);
    }
    out += '</g>';
    // Weathering: cracks and chips in the stone.
    out += line('M132 64 L135 70 L133 76 L137 84', DEEP, 0.6, 0.6) + line('M176 62 L173 68 L177 73', DEEP, 0.55, 0.55) + line('M96 70 L99 78 L96 84', DEEP, 0.55, 0.55) + line('M210 60 L214 66', DEEP, 0.5, 0.5);
    for (const [x, y, r] of [[150, 80, 1.6], [120, 88, 1.2], [196, 92, 1.4], [40, 96, 1]]) out += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + r * 0.7 + '" fill="' + DEEP + '" opacity=".45"/>';
    // The front leg, the paws and their toes; the hind leg and the tail along the ground.
    out += ink(brush([[62, 92], [80, 94], [100, 96]], 0.2, false), 0.8, 0.7);
    out += ink(brush([[18, 99], [54, 99], [90, 99]], 0.2, false), 0.6, 0.55);
    for (const [x, y] of [[9, 97.5], [11, 101], [9, 104.5]]) out += line('M' + (x + 4) + ' ' + y + ' Q' + x + ' ' + y + ' ' + (x + 0.5) + ' ' + (y + 2), INK, 0.6, 0.7);
    out += line('M13 92.5 L14 96.5 M13 99.5 L14 103', INK, 0.5, 0.55);
    out += ink(brush([[186, 104], [189, 94], [194, 84], [204, 74], [214, 68]], 0.3, false), 0.9, 0.75);
    out += line('M198 102 L206 100 L214 100', INK, 0.5, 0.5);   // the hind paw's toes
    out += wash([[140, 100], [170, 98.5], [196, 98], [198, 101.5], [170, 102.5], [140, 103.5]], SHADE, 0.3, 0);   // the tail
    out += ink(brush([[140, 100], [170, 98.5], [196, 98], [198, 101.5], [170, 102.5], [140, 103.5]], 0.2), 0.55, 0.7);
    out += ink(brush(body, 0.4), 1.1, 0.9);
    // The nemes headdress, in faded gold and lapis stripes, with a band across the brow.
    out += wash(nemes, GOLD, 0.6, 1, 0.3);
    out += '<g clip-path="url(#' + id + 'n)">';
    for (let k = 0; k < 14; k++) { const y = 12 + k * 4.6; out += '<path d="M60 ' + f(y) + ' L112 ' + f(y + 3) + ' L112 ' + f(y + 5.2) + ' L60 ' + f(y + 2.2) + ' Z" fill="' + LAPIS + '" opacity=".78"/>'; }
    out += wash([[96, 20], [106, 44], [108, 58], [100, 64], [96, 40]], DEEP, 0.4, 0, 0.25).replace('fill="' + DEEP + '"', 'fill="' + DEEP + '" opacity=".35"');   // shade on the back of the headdress
    out += '</g>';
    out += '<path d="M63 20 Q80 12 97 17.5 L98.6 21 Q80 15.6 64.6 23.6 Z" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".5"/>';   // the brow band
    out += ink(brush(nemes, 0.3), 0.9, 0.85);
    // The lappet falling in front of the shoulder, striped across.
    const lap = [[66, 38], [74, 37], [79, 72], [70, 75]];
    out += wash(lap, GOLD, 0.3, 0);
    for (let k = 0; k < 7; k++) { const y = 40 + k * 5; out += '<path d="M' + f(66.4 + k * 0.5) + ' ' + f(y) + ' L' + f(74.6 + k * 0.6) + ' ' + f(y - 0.6) + ' L' + f(75 + k * 0.6) + ' ' + f(y + 2.2) + ' L' + f(66.8 + k * 0.5) + ' ' + f(y + 2.8) + ' Z" fill="' + LAPIS + '" opacity=".8"/>'; }
    out += ink(brush(lap, 0.2), 0.6, 0.8);
    // The face: brow, nose, lips and chin in profile, shaded under the brow and cheek.
    const face = [[66, 22], [62, 20.5], [58, 27], [56, 32], [52.5, 36.5], [50, 40], [54, 44], [53, 48], [56, 51], [54, 55], [58, 59], [66, 62], [68, 60], [67, 38]];
    out += wash(face, STONE, 0.4, 1, 0.3);
    out += wash([[60, 36], [67, 38], [68, 58], [62, 56], [58, 48]], SHADE, 0.4, 0, 0.3).replace('fill="' + SHADE + '"', 'fill="' + SHADE + '" opacity=".55"');   // the shaded cheek
    out += line('M55.6 29.6 Q59 28 63 29.6', INK, 0.8, 0.85);   // the brow
    out += line('M53.2 44.4 Q55.4 45.4 56.2 44', INK, 0.5, 0.7) + line('M54.8 50.6 Q56.6 51.6 57.4 50.8', INK, 0.5, 0.7);   // the nostril and the line of the lips
    out += line('M61 52 Q63 56 66 57', DEEP, 0.5, 0.5);   // the jaw
    // The eye, lined in kohl with the line drawn out to the temple; it glows gold when it opens.
    out += '<path d="M57.4 32.6 Q60 30.8 63 32.4 Q60.4 34.4 57.4 32.6 Z" fill="#f4ead0" stroke="' + INK + '" stroke-width=".55"/>';
    out += '<g class="sphx-eye"><circle cx="60.2" cy="32.6" r="1.15" fill="#2a1a0a"/></g>';
    out += line('M63 32.4 L67.6 33', INK, 0.7, 0.85) + line('M57.4 33.4 Q60 35 62.8 34', '#2a1a0a', 0.4, 0.6);
    // The cobra (uraeus) rearing on the brow.
    out += '<path d="M62.6 20.6 Q60.4 17 61.6 13.6 Q63.4 11.8 64.4 14 Q64.8 17 63.8 20.4 Z" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".5"/><path d="M62.4 15.6 L63.6 15.6" stroke="' + LAPIS + '" stroke-width=".8"/>';
    // The plaited false beard, strapped to the chin.
    const beard = [[58.6, 61], [66, 62], [66.6, 76], [61, 77], [59.4, 70]];
    out += wash(beard, '#c89a5a', 0.3, 0);
    for (let k = 0; k < 5; k++) out += line('M' + f(59.2 + k * 0.2) + ' ' + f(63.6 + k * 2.6) + ' L' + f(66.2) + ' ' + f(63.8 + k * 2.6), DEEP, 0.5, 0.7);
    out += ink(brush(beard, 0.15), 0.6, 0.85) + line('M66 60 L68 48', DEEP, 0.5, 0.5);   // its strap
    // Sand drifted against its foot.
    const drift = [[-6, 110], [-4, 104], [14, 103.5], [30, 105], [60, 104], [90, 106], [120, 104.5], [160, 106], [200, 104], [226, 105.5], [246, 104], [248, 112], [-6, 113]];
    out += wash(drift, '#ecd39a', 1, 1, 0.4) + line('M8 106 Q40 103.6 70 106 M150 107 Q190 104 230 106.6', '#c8a468', 0.5, 0.6);
    return out + '</svg>';
  },

  /**
   * Relic: a cartouche painted on the tomb wall, 60 by 150 units: a gold oval rope ring tied off
   * with a bar at its foot, on a limestone plaque, holding a name written in hieroglyphs (a sun
   * disc, an owl, a reed leaf, water, an ankh and a loaf) in lapis, red and black.
   */
  storyCartouche() {
    const f = n => n.toFixed(1), GOLD = '#e8b84a', LAPIS = '#2e4a9a', RED = '#b8362a';
    const oval = (rx, ry) => Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 2 * Math.PI; return [30 + Math.cos(a) * rx, 66 + Math.sin(a) * ry]; });
    let out = '<svg viewBox="0 0 60 150" style="overflow:visible">';
    out += wash(oval(27, 62), GOLD, 0.6, 1, 0.35) + wash(oval(22, 57), '#f2e4c2', 0.5, 1, 0.3);
    for (let i = 0; i < 44; i++) { const a = i / 44 * 2 * Math.PI, x = 30 + Math.cos(a) * 24.5, y = 66 + Math.sin(a) * 59.5;   // the twist of the rope
      out += '<path d="M' + f(x - Math.cos(a) * 2.2) + ' ' + f(y - Math.sin(a) * 2.2) + ' L' + f(x + Math.cos(a) * 2.2 + Math.sin(a) * 1.4) + ' ' + f(y + Math.sin(a) * 2.2 - Math.cos(a) * 1.4) + '" stroke="#9a6a1c" stroke-width=".6" opacity=".7"/>'; }
    out += ink(brush(oval(27, 62), 0.3), 0.9, 0.9) + ink(brush(oval(22, 57), 0.3), 0.7, 0.8);
    out += wash(polyPts([[10, 128], [50, 128], [50, 135], [10, 135]], 8), GOLD, 0.3, 0) + ink(brush(polyPts([[10, 128], [50, 128], [50, 135], [10, 135]], 8), 0.2), 0.8, 0.9);   // the bar it is tied to
    // The signs, top to bottom.
    out += '<circle cx="30" cy="20" r="6" fill="' + RED + '" stroke="' + INK + '" stroke-width=".6"/><circle cx="28" cy="18" r="1.6" fill="#f0a080" opacity=".7"/>';   // the sun
    out += '<path d="M24 46 Q23 34 30 31 Q37 34 36 46 Q36 50 33 50 L33 52 L27 52 L27 50 Q24 50 24 46 Z" fill="' + INK + '"/><circle cx="27.6" cy="37" r="1.4" fill="#f2e4c2"/><circle cx="32.4" cy="37" r="1.4" fill="#f2e4c2"/><path d="M29.2 39.6 L30 41.4 L30.8 39.6 Z" fill="#d89a2a"/>';   // the owl
    out += '<path d="M24 74 Q26 60 32 56 Q30 64 30 74 Z" fill="' + LAPIS + '" stroke="' + INK + '" stroke-width=".5"/><path d="M29 74 Q34 64 38 60 Q35 68 33 74 Z" fill="#4a6ac0" stroke="' + INK + '" stroke-width=".5"/>';   // the reed leaf
    out += '<path d="M15 84 L18 81 L21 84 L24 81 L27 84 L30 81 L33 84 L36 81 L39 84 L42 81 L45 84" fill="none" stroke="' + LAPIS + '" stroke-width="1.6" stroke-linejoin="round"/>';   // water
    out += '<path d="M30 93 Q24 93 24 99 Q24 104 30 105 Q36 104 36 99 Q36 93 30 93 Z M30 96 Q27 96 27 99 Q27 102 30 102 Q33 102 33 99 Q33 96 30 96 Z" fill="' + RED + '" fill-rule="evenodd" stroke="' + INK + '" stroke-width=".5"/><path d="M22 105 L38 105 L38 108 L22 108 Z M28.6 108 L31.4 108 L31.4 120 L28.6 120 Z" fill="' + RED + '" stroke="' + INK + '" stroke-width=".5"/>';   // the ankh
    return out + '</svg>';
  },

  /**
   * Relic: a scarab of gold flying on spread wings, 120 by 90 units. Its shell is ridged and
   * polished, with a carnelian sun disc at its heart; its head and horned clypeus, six legs, and two
   * pairs of wings (class "swing l"/"swing r", which beat): the outer wing cases of gold, the
   * inner wings of veined turquoise and lapis feathers, as on the treasures of the tombs.
   */
  storyScarabOfGold() {
    const f = n => n.toFixed(1), GOLD = '#e8b030', DEEP = '#a8701a', LIGHT = '#fff0b0', TURQ = '#3ab0a0', LAPIS = '#2e4a9a';
    const wing = side => {
      const m = ([x, y]) => [side < 0 ? x : 120 - x, y];
      let out = '';
      // The inner wing: a fan of feathers in turquoise and lapis, gold between them.
      for (let k = 0; k < 7; k++) {
        const a = -0.5 + k * 0.16, len = 44 - Math.abs(k - 3) * 2.6, x0 = 46, y0 = 38, c = Math.cos(Math.PI + a), s = Math.sin(Math.PI + a);
        const pts = [[x0, y0 - 2.6], [x0 + c * len * 0.85 - s * 3.2, y0 + s * len * 0.85 + c * 3.2 - 0.2], [x0 + c * len, y0 + s * len], [x0 + c * len * 0.85 + s * 3.2, y0 + s * len * 0.85 - c * 3.2], [x0, y0 + 2.6]].map(m);
        out += wash(pts, k % 2 ? TURQ : LAPIS, 0.3, 0) + ink(brush(pts, 0.15), 0.5, 0.8);
        out += '<path d="M' + m([x0, y0]).map(f).join(' ') + ' L' + m([x0 + c * len * 0.9, y0 + s * len * 0.9]).map(f).join(' ') + '" stroke="' + GOLD + '" stroke-width=".7"/>';
      }
      // The gold wing case over it, polished, with a raised rim.
      const cas = [[44, 30], [30, 24], [18, 26], [14, 32], [24, 36], [40, 40]].map(m);
      out += wash(cas, GOLD, 0.4, 1, 0.35) + '<path d="M' + [[40, 32], [28, 28], [20, 29]].map(m).map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="' + LIGHT + '" stroke-width="1" opacity=".8"/>' + ink(brush(cas, 0.2), 0.7, 0.85);
      return out;
    };
    let out = '<svg viewBox="0 0 120 90" style="overflow:visible">';
    out += '<g class="swing l" style="transform-origin:46px 36px">' + wing(-1) + '</g><g class="swing r" style="transform-origin:74px 36px">' + wing(1) + '</g>';
    // Six legs, gold, jointed, with little hooked feet.
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
      const x0 = 60 + side * 9, y0 = 44 + k * 8, x1 = 60 + side * (18 + k * 2), y1 = y0 + 4 + k * 2, x2 = 60 + side * (22 + k * 3), y2 = y1 + 8;
      out += '<path d="M' + x0 + ' ' + y0 + ' L' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 + ' l' + side * 2 + ' 1" fill="none" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
      out += '<path d="M' + x0 + ' ' + y0 + ' L' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 + '" fill="none" stroke="' + DEEP + '" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    // The shell: two polished wing covers with ridges, the thorax, and the sun disc.
    const shell = pathPoints('M60 34 C74 34 80 46 78 58 C76 70 68 78 60 78 C52 78 44 70 42 58 C40 46 46 34 60 34 Z', 3);
    out += wash(shell, GOLD, 0.6, 1, 0.35);
    for (const side of [-1, 1]) for (let k = 1; k < 4; k++) out += '<path d="M' + (60 + side * k * 4.2) + ' 46 Q' + (60 + side * (k * 4.6 + 1)) + ' 62 ' + (60 + side * k * 3.6) + ' 75" fill="none" stroke="' + DEEP + '" stroke-width=".6" opacity=".7"/>';
    out += '<path d="M60 44 L60 78" stroke="' + DEEP + '" stroke-width="1"/><path d="M50 42 Q52 38 58 38" fill="none" stroke="' + LIGHT + '" stroke-width="1.6" stroke-linecap="round" opacity=".85"/>';
    out += ink(brush(shell, 0.2), 1, 0.9);
    const thorax = pathPoints('M48 38 C48 28 72 28 72 38 C70 44 50 44 48 38 Z', 3);
    out += wash(thorax, '#d89a22', 0.3, 0) + '<path d="M52 34 Q60 31 68 34" fill="none" stroke="' + LIGHT + '" stroke-width="1" opacity=".7"/>' + ink(brush(thorax, 0.2), 0.9, 0.9);
    out += '<circle cx="60" cy="58" r="7.5" fill="#c0302a" stroke="' + INK + '" stroke-width=".8"/><circle cx="57.6" cy="55.6" r="2.2" fill="#f08a70" opacity=".8"/><circle cx="60" cy="58" r="9.5" fill="none" stroke="' + LIGHT + '" stroke-width=".6" opacity=".7"/>';
    // The head with its toothed clypeus and little antennae.
    const head = pathPoints('M52 28 C52 20 68 20 68 28 L66 30 L54 30 Z', 2.5);
    out += wash(head, '#c8901e', 0.3, 0);
    out += '<path d="M53 23 L54.4 20 L56 22.6 L57.6 19.4 L60 22 L62.4 19.4 L64 22.6 L65.6 20 L67 23" fill="none" stroke="' + INK + '" stroke-width=".7" stroke-linejoin="round"/>' + ink(brush(head, 0.2), 0.8, 0.9);
    out += '<path d="M55 21 Q50 14 46 13 M65 21 Q70 14 74 13" fill="none" stroke="' + INK + '" stroke-width=".9" stroke-linecap="round"/><circle cx="55.6" cy="26" r="1" fill="' + INK + '"/><circle cx="64.4" cy="26" r="1" fill="' + INK + '"/>';
    return out + '</svg>';
  },

  /**
   * Relic: the golden death mask of a king, face on, painted in detail, 200 by 250 units. A nemes
   * headdress in gold and lapis stripes with its lappets on the shoulders, a vulture and a cobra on
   * the brow, lapis brows and kohl-lined eyes of white and obsidian, ears with pierced lobes, a
   * polished gold face lit from the left, a plaited lapis-and-gold beard and a broad collar of
   * lapis, carnelian, turquoise and gold beads with falcon-head clasps.
   */
  storyGoldMask() {
    const f = n => n.toFixed(1), id = 'gm' + Math.floor(Math.random() * 1e6);
    const GOLD = '#e8b030', DEEP = '#a8701a', LIGHT = '#fff2b8', LAPIS = '#24408e', LAPIS2 = '#3456b8', CARN = '#c0402a', TURQ = '#3ab0a0';
    const P = pts => 'M' + pts.map(p => p.map(f).join(' ')).join(' L') + ' Z';
    let out = '<svg viewBox="0 0 200 250" style="overflow:visible"><defs>';
    const nemes = [[100, 8], [136, 16], [156, 40], [162, 80], [166, 120], [176, 150], [178, 182], [150, 186], [140, 150], [136, 110], [64, 110], [60, 150], [50, 186], [22, 182], [24, 150], [34, 120], [38, 80], [44, 40], [64, 16]];
    out += '<clipPath id="' + id + 'n"><path d="' + P(nemes) + '"/></clipPath>';
    out += '<radialGradient id="' + id + 'f" cx="38%" cy="34%" r="70%"><stop offset="0" stop-color="#fff0a8"/><stop offset=".45" stop-color="#f0c040"/><stop offset="1" stop-color="#b87a18"/></radialGradient></defs>';
    // The neck, polished gold, shaded under the jaw.
    const neck = [[66, 108], [134, 108], [140, 176], [60, 176]];
    out += wash(neck, '#d89a22', 0.4, 1, 0.3) + '<path d="M70 118 Q100 134 130 118 L132 130 Q100 146 68 130 Z" fill="#8a5a10" opacity=".35"/>' + ink(brush(neck, 0.3), 0.8, 0.7);
    // The broad collar over the neck: rows of beads in lapis, carnelian, turquoise and gold.
    const rows = [[GOLD, 0], [LAPIS2, 1], [CARN, 1], [TURQ, 1], [GOLD, 0], [LAPIS2, 1], [GOLD, 2]];
    rows.forEach(([col, beads], r) => {
      const rIn = 48 + r * 8, rOut = rIn + 8, pts = [];
      for (let i = 0; i <= 24; i++) { const a = Math.PI * (0.08 + i / 24 * 0.84); pts.push([100 + Math.cos(a) * rOut * 1.35, 150 + Math.sin(a) * rOut * 0.55]); }
      for (let i = 24; i >= 0; i--) { const a = Math.PI * (0.08 + i / 24 * 0.84); pts.push([100 + Math.cos(a) * rIn * 1.35, 150 + Math.sin(a) * rIn * 0.55]); }
      out += wash(pts, col, 0.3, 0);
      if (beads === 1) for (let i = 0; i < 18 + r * 2; i++) { const a = Math.PI * (0.1 + (i + 0.5) / (18 + r * 2) * 0.8), rm = rIn + 4;   // the bead divisions
        out += '<path d="M' + f(100 + Math.cos(a) * rIn * 1.35) + ' ' + f(150 + Math.sin(a) * rIn * 0.55) + ' L' + f(100 + Math.cos(a) * rOut * 1.35) + ' ' + f(150 + Math.sin(a) * rOut * 0.55) + '" stroke="' + GOLD + '" stroke-width=".8"/>'; void rm; }
      if (beads === 2) for (let i = 0; i < 22; i++) { const a = Math.PI * (0.1 + (i + 0.5) / 22 * 0.8);   // drop-shaped pendants on the outer row
        out += '<ellipse cx="' + f(100 + Math.cos(a) * (rIn + 4) * 1.35) + '" cy="' + f(150 + Math.sin(a) * (rIn + 4) * 0.55) + '" rx="2" ry="3.2" fill="' + (i % 2 ? LAPIS2 : CARN) + '" stroke="' + INK + '" stroke-width=".4"/>'; }
      out += ink(brush(pts, 0.2), 0.6, 0.7);
    });
    for (const side of [-1, 1]) {   // the falcon-head clasps at the collar's ends
      const x = 100 + side * 96, y = 164;
      out += '<path d="M' + x + ' ' + (y - 8) + ' Q' + (x + side * 10) + ' ' + (y - 6) + ' ' + (x + side * 9) + ' ' + y + ' L' + (x + side * 14) + ' ' + (y + 3) + ' L' + (x + side * 6) + ' ' + (y + 5) + ' Q' + x + ' ' + (y + 6) + ' ' + x + ' ' + (y - 8) + ' Z" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".8"/><circle cx="' + (x + side * 5) + '" cy="' + (y - 2) + '" r="1.2" fill="' + INK + '"/>';
    }
    // The nemes: gold with lapis stripes, the lappets falling onto the shoulders.
    out += wash(nemes, GOLD, 0.8, 1, 0.35);
    out += '<g clip-path="url(#' + id + 'n)">';
    for (let k = 0; k < 20; k++) { const y = 14 + k * 9; out += '<path d="M0 ' + f(y + Math.abs(100 - 100) * 0) + ' Q100 ' + f(y - 10) + ' 200 ' + f(y) + ' L200 ' + f(y + 4.6) + ' Q100 ' + f(y - 5.4) + ' 0 ' + f(y + 4.6) + ' Z" fill="' + LAPIS + '"/>'; }
    out += '<path d="M40 60 Q44 30 70 16 L80 22 Q56 36 52 70 Z" fill="' + LIGHT + '" opacity=".25"/>';   // light on the headdress's left side
    out += '<path d="M150 50 Q160 90 166 150 L176 182 L150 186 L142 120 Z" fill="#000" opacity=".15"/>';   // shade on its right
    out += '</g>' + ink(brush(nemes, 0.4), 1.2, 0.9);
    // The brow band across the forehead.
    out += '<path d="M62 46 Q100 34 138 46 L136 54 Q100 43 64 54 Z" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".8"/>';
    // The ears, with pierced lobes.
    for (const side of [-1, 1]) {
      const x = 100 + side * 40, ear = [[x, 70], [x + side * 8, 72], [x + side * 10, 86], [x + side * 6, 100], [x, 98]];
      out += wash(ear, GOLD, 0.3, 0) + '<path d="M' + (x + side * 2) + ' 76 Q' + (x + side * 7) + ' 82 ' + (x + side * 3) + ' 92" fill="none" stroke="' + DEEP + '" stroke-width="1"/><circle cx="' + (x + side * 4) + '" cy="96" r="1.6" fill="' + INK + '" opacity=".7"/>' + ink(brush(ear, 0.2), 0.8, 0.85);
    }
    // The face, polished gold, lit from the upper left.
    const face = [[64, 50], [100, 44], [136, 50], [140, 76], [136, 104], [126, 124], [112, 136], [100, 138], [88, 136], [74, 124], [64, 104], [60, 76]];
    out += '<path d="' + brush(face, 0.4) + '" fill="url(#' + id + 'f)"/>';
    out += '<path d="M72 56 Q80 52 90 54 Q78 60 74 74 Z" fill="#fff8d0" opacity=".5"/>';   // a gleam on the brow
    // Lapis brows, and the eyes: white, with obsidian irises, lined in lapis kohl drawn out to the temples.
    for (const side of [-1, 1]) {
      const cx = 100 + side * 19;
      out += '<path d="M' + (cx - side * 14) + ' 66 Q' + cx + ' 58 ' + (cx + side * 16) + ' 66 L' + (cx + side * 16) + ' 69 Q' + cx + ' 62 ' + (cx - side * 14) + ' 69.6 Z" fill="' + LAPIS + '" stroke="' + INK + '" stroke-width=".5"/>';
      out += '<path d="M' + (cx - side * 11) + ' 77 Q' + cx + ' 70 ' + (cx + side * 11) + ' 77 Q' + cx + ' 82 ' + (cx - side * 11) + ' 77 Z" fill="#f6f2e8" stroke="' + LAPIS + '" stroke-width="1.8"/>';
      out += '<circle cx="' + cx + '" cy="76.6" r="3.6" fill="#1a1620"/><circle cx="' + (cx - 1.2) + '" cy="75.4" r="1" fill="#fff" opacity=".9"/>';
      out += '<path d="M' + (cx + side * 11) + ' 77 L' + (cx + side * 20) + ' 76 L' + (cx + side * 20) + ' 78.4 L' + (cx + side * 10) + ' 79 Z" fill="' + LAPIS + '"/>';   // the kohl line to the temple
      out += '<path d="M' + (cx - side * 4) + ' 81 Q' + (cx - side * 3) + ' 88 ' + (cx - side * 6) + ' 92" fill="none" stroke="' + LAPIS + '" stroke-width="1.2" opacity=".8"/>';   // the line below the eye
    }
    // The nose, its nostrils, and the full lips.
    out += '<path d="M97 80 Q96 96 92 102 Q96 106 100 105 Q104 106 108 102 Q104 96 103 80" fill="none" stroke="' + DEEP + '" stroke-width="1.1" stroke-linecap="round"/>';
    out += '<path d="M94 103 Q95 101 96.6 102.4 M103.4 102.4 Q105 101 106 103" fill="none" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<path d="M88 114 Q94 110 100 112 Q106 110 112 114 Q106 116 100 115.6 Q94 116 88 114 Z" fill="#d89020" stroke="' + DEEP + '" stroke-width=".8"/><path d="M89 114.4 Q100 122 111 114.4 Q100 119 89 114.4 Z" fill="#c88018" stroke="' + DEEP + '" stroke-width=".6"/>';
    out += '<path d="M82 122 Q100 134 118 122" fill="none" stroke="' + DEEP + '" stroke-width=".8" opacity=".6"/>';   // the chin
    out += ink(brush(face, 0.4), 1, 0.85);
    // The beard: plaited bands of lapis and gold, curling out at its tip.
    const beard = [[92, 136], [108, 136], [107, 168], [104, 174], [96, 174], [93, 168]];
    out += wash(beard, GOLD, 0.3, 0);
    for (let k = 0; k < 7; k++) out += '<path d="M' + f(92.4 + k * 0.1) + ' ' + f(139 + k * 4.6) + ' Q100 ' + f(142 + k * 4.6) + ' ' + f(107.6 - k * 0.1) + ' ' + f(139 + k * 4.6) + ' L' + f(107.6 - k * 0.1) + ' ' + f(141.6 + k * 4.6) + ' Q100 ' + f(144.6 + k * 4.6) + ' ' + f(92.4 + k * 0.1) + ' ' + f(141.6 + k * 4.6) + ' Z" fill="' + LAPIS2 + '"/>';
    out += ink(brush(beard, 0.2), 0.9, 0.9) + '<path d="M96 174 Q100 180 104 174" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".7"/>';
    // On the brow: the vulture's head and the rearing cobra, in gold with lapis and carnelian.
    out += '<path d="M92 46 Q92 36 96 32 Q99 30 100 34 L100 46 Z" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".7"/><path d="M96 32 L92 31 L95 34 Z" fill="' + INK + '"/><circle cx="97.2" cy="34" r=".9" fill="' + INK + '"/>';   // the vulture
    out += '<path d="M102 46 Q100 38 102 30 Q104 24 107 26 Q110 28 108 34 Q106 40 107 46 Z" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".7"/><path d="M103 34 L107 34 M103 38 L107 38" stroke="' + LAPIS + '" stroke-width="1.2"/><circle cx="105" cy="30" r="1" fill="' + CARN + '"/>';   // the cobra
    return out + '</svg>';
  },

  /**
   * Exalted: a golden harp, painted in detail, 120 by 160 units. A carved front pillar with rings
   * and a scrolled finial, a curving neck with tuning pins, a painted sound box with its sound
   * holes, and nine strings (each class "hstring" with --i; add "pluck" to the svg to make them
   * quiver), gold and silver, every third one red.
   */
  storyHarp() {
    const f = n => n.toFixed(1), GOLD = '#e8b030', DEEP = '#a8701a', LIGHT = '#fff2b8';
    const ny = x => 30 + 7 * Math.sin((x - 20) / 88 * Math.PI * 1.6) + (x - 20) * 0.12;   // the neck's lower edge
    const top = 30 + 7 * Math.sin(86 / 88 * Math.PI * 1.6) + 86 * 0.12 + 3, sy = x => top + (106 - x) * (148 - top) / 78;   // the sound box's upper edge, rising to meet the neck
    let out = '<svg viewBox="0 0 120 160" style="overflow:visible">';
    // The strings first, behind the frame.
    for (let k = 0; k < 9; k++) {
      const x = 30 + k * 8.4, col = k % 3 === 0 ? '#c8402a' : k % 2 ? '#e8e4f0' : '#ffd86b';
      out += '<line class="hstring" style="--i:' + k + '" x1="' + f(x) + '" y1="' + f(ny(x)) + '" x2="' + f(x) + '" y2="' + f(sy(x)) + '" stroke="' + col + '" stroke-width="' + (1.4 - k * 0.08).toFixed(2) + '" stroke-linecap="round"/>';
    }
    // The sound box: a long slanting body, painted with a vine, and its sound holes.
    const box = [];
    for (let x = 106; x >= 28; x -= 4) box.push([x, sy(x) - 1]);
    for (let x = 28; x <= 106; x += 4) box.push([x + 6, sy(x) + 9 + (104 - x) * 0.06]);
    out += wash(box, GOLD, 0.5, 1, 0.35);
    out += '<path d="M' + [...Array(19)].map((_, i) => { const x = 100 - i * 4; return f(x + 3) + ' ' + f(sy(x) + 4 + Math.sin(i) * 1.6); }).join(' L') + '" fill="none" stroke="#2e6a3a" stroke-width=".8"/>';   // the painted vine
    for (let i = 0; i < 9; i++) { const x = 96 - i * 8, y = sy(x) + 4 + Math.sin(i * 4 / 4 * 4) * 1.6; out += '<ellipse cx="' + f(x + 3) + '" cy="' + f(y - 2) + '" rx="1.6" ry=".9" fill="#3a8a4a" transform="rotate(-50 ' + f(x + 3) + ' ' + f(y - 2) + ')"/>'; }
    for (const x of [86, 62, 40]) out += '<ellipse cx="' + (x + 4) + '" cy="' + f(sy(x) + 5) + '" rx="2.2" ry="1.4" fill="#3a2410" stroke="' + INK + '" stroke-width=".4"/>';   // sound holes
    out += '<path d="M' + box.slice(0, 20).map(p => f(p[0]) + ' ' + f(p[1] + 1.2)).join(' L') + '" fill="none" stroke="' + LIGHT + '" stroke-width=".8" opacity=".8"/>';
    out += ink(brush(box, 0.3), 0.9, 0.9);
    // The neck: a carved curve with a tuning pin above each string.
    const neck = [];
    for (let x = 14; x <= 110; x += 4) neck.push([x, ny(x) - 9]);
    for (let x = 110; x >= 14; x -= 4) neck.push([x, ny(x) + 1]);
    out += wash(neck, GOLD, 0.4, 1, 0.35) + '<path d="M' + neck.slice(0, 25).map(p => f(p[0]) + ' ' + f(p[1] + 2)).join(' L') + '" fill="none" stroke="' + LIGHT + '" stroke-width="1" opacity=".8"/>';
    for (let k = 0; k < 9; k++) { const x = 30 + k * 8.4; out += '<circle cx="' + f(x) + '" cy="' + f(ny(x) - 4) + '" r="1.3" fill="#fff2d6" stroke="' + DEEP + '" stroke-width=".5"/>'; }
    out += ink(brush(neck, 0.3), 0.9, 0.9);
    out += '<path d="M104 ' + f(ny(104) - 6) + ' Q116 ' + f(ny(104) - 4) + ' 112 ' + f(ny(104) + 6) + ' Q108 ' + f(ny(104) + 10) + ' 106 ' + f(ny(104) + 4) + '" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".8"/>';   // a scroll where neck meets box
    // The front pillar: a column with carved rings, a base, and a scrolled finial at its head.
    const pillar = [[13, 24], [23, 24], [24, 146], [27, 150], [27, 156], [9, 156], [9, 150], [12, 146]];
    out += wash(pillar, GOLD, 0.4, 1, 0.35) + '<path d="M15 28 L15.6 146" stroke="' + LIGHT + '" stroke-width="1.6" opacity=".7"/><path d="M21 28 L21.6 146" stroke="' + DEEP + '" stroke-width="1.2" opacity=".5"/>';
    for (const y of [44, 76, 108, 140]) out += '<path d="M11.6 ' + y + ' Q18 ' + (y + 3) + ' 24.4 ' + y + ' L24.4 ' + (y + 3) + ' Q18 ' + (y + 6) + ' 11.6 ' + (y + 3) + ' Z" fill="' + DEEP + '" stroke="' + INK + '" stroke-width=".5"/>';
    out += ink(brush(pillar, 0.2), 0.9, 0.9);
    out += '<path d="M18 24 Q8 22 8 14 Q8 6 16 6 Q22 7 21 13 Q20 18 15 16 Q12 14 14 11" fill="none" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/><path d="M18 24 Q8 22 8 14 Q8 6 16 6 Q22 7 21 13 Q20 18 15 16 Q12 14 14 11" fill="none" stroke="' + GOLD + '" stroke-width="2.2" stroke-linecap="round"/>';
    return out + '</svg>';
  },

  /**
   * Exalted: great angel wings spread up and out, painted feather by feather, 400 by 220 units,
   * shoulders at (168, 170) and (232, 170). Long primaries, then secondaries, then coverts and
   * small scalloped feathers at the shoulder; white, shaded lavender-grey at the roots, with a
   * gold shaft and a gold edge on each feather. Each wing is a group ("awing awl"/"awr") that
   * turns at its shoulder, so they can unfold and beat.
   */
  storyAngelWings(rainbow = false) {
    const f = n => n.toFixed(1), sx = 168, sy = 170, deg = Math.PI / 180;
    const feather = (bx, by, len, wid, ang) => {
      const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, L = [], R = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, w = wid * Math.min(1, t * 4 + 0.3) * (t > 0.72 ? Math.sqrt(Math.max(0, 1 - ((t - 0.72) / 0.28) ** 2)) : 1) * 0.5 + 0.5;
        L.push([bx + dx * len * t + nx * w, by + dy * len * t + ny * w]); R.unshift([bx + dx * len * t - nx * w, by + dy * len * t - ny * w]);
      }
      return { pts: L.concat(R), at: (t, v = 0) => [bx + dx * len * t + nx * v, by + dy * len * t + ny * v], L };
    };
    const row = (count, a0, a1, r0, len0, len1, wid, fill0, shade) => {
      let out = '';
      for (let i = count - 1; i >= 0; i--) {   // the outermost first, so each overlaps the next one out
        const u = i / (count - 1), ang = (a0 + (a1 - a0) * u) * deg, len = len0 + (len1 - len0) * Math.sin(u * Math.PI * 0.9);
        const fill = rainbow ? 'hsl(' + Math.round(300 - u * 300 + r0) + ' 95% ' + (82 - r0 * 0.3) + '%)' : fill0;
        const fe = feather(sx + Math.cos(ang) * r0, sy + Math.sin(ang) * r0, len, wid, ang);
        out += wash(fe.pts, fill, 0.6, 1, 0.35);
        out += wash([fe.at(0, -wid * 0.45), fe.at(0.45, -wid * 0.4), fe.at(0.45, wid * 0.4), fe.at(0, wid * 0.45)], shade, 0.4, 0);   // shaded at the root
        out += '<path d="M' + fe.L.slice(2, 9).map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="#e8c070" stroke-width="1.1" opacity=".8"/>';   // the gold edge
        out += '<path d="M' + fe.at(0.04).map(f).join(' ') + ' L' + fe.at(0.9).map(f).join(' ') + '" stroke="#d8a848" stroke-width=".9" opacity=".85"/>';   // the shaft
        for (let k = 1; k < 4; k++) { const t = 0.3 + k * 0.15; out += '<path d="M' + fe.at(t).map(f).join(' ') + ' L' + fe.at(t + 0.08, wid * 0.32).map(f).join(' ') + '" stroke="#b8b0c8" stroke-width=".5" opacity=".6"/>'; }   // a hint of barbs
        out += ink(brush(fe.pts, 0.4), 0.9, 0.65, '#5a4a6a');
      }
      return out;
    };
    let wing = row(12, 184, 262, 40, 120, 150, 15, '#fffaf0', '#dcd4e8');
    wing += row(10, 188, 258, 22, 80, 92, 17, '#fffdf6', '#e4dcee');
    wing += row(9, 192, 254, 6, 44, 50, 18, '#ffffff', '#ece6f4');
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7 - r; i++) {   // small scalloped feathers over the shoulder
      const a = (196 + i * (54 / (6 - r)) ) * deg, d = 10 + r * 9, x = sx + Math.cos(a) * d, y = sy + Math.sin(a) * d;
      out = '<path d="M' + f(x - 5) + ' ' + f(y) + ' Q' + f(x) + ' ' + f(y + 8) + ' ' + f(x + 5) + ' ' + f(y) + '" fill="#ffffff" stroke="#8a7aa0" stroke-width=".6" opacity=".9"/>';
      wing += out;
    }
    var out;
    wing += '<path d="M' + [...Array(12)].map((_, i) => { const a = (184 + i * 7) * deg; return f(sx + Math.cos(a) * 40) + ' ' + f(sy + Math.sin(a) * 40); }).join(' L') + '" fill="none" stroke="#ffe9a8" stroke-width="2" opacity=".6"/>';   // light along the arm
    return '<svg viewBox="0 0 400 220" style="overflow:visible"><g class="awing awl" style="transform-origin:168px 170px">' + wing + '</g>'
      + '<g class="awing awr" style="transform-origin:232px 170px"><g transform="translate(400 0) scale(-1 1)">' + wing + '</g></g></svg>';
  },

  /**
   * Exalted: a laurel crown of gold, painted in detail, 200 by 124 units: two branches of leaves
   * curving up round a wreath, each leaf with its vein and a highlight, gold berries among them,
   * and a bow of ribbon at its foot with its tails fluttering.
   */
  storyLaurel() {
    const f = n => n.toFixed(1), GOLD = '#e8b030', DEEP = '#a8701a', LIGHT = '#fff2b8';
    let out = '<svg viewBox="0 0 200 124" style="overflow:visible">';
    // The ribbon tails first, behind the wreath.
    out += wash([[96, 108], [84, 112], [70, 122], [76, 124], [86, 118], [98, 112]], '#c0302a', 0.4, 0) + wash([[104, 108], [116, 112], [130, 122], [124, 124], [114, 118], [102, 112]], '#c0302a', 0.4, 0);
    out += ink(brush([[96, 108], [84, 112], [70, 122], [76, 124], [86, 118], [98, 112]], 0.2), 0.7, 0.8) + ink(brush([[104, 108], [116, 112], [130, 122], [124, 124], [114, 118], [102, 112]], 0.2), 0.7, 0.8);
    for (const side of [-1, 1]) {
      // The branch: an arc from the foot round to the top.
      const arc = u => { const a = Math.PI / 2 + side * u * Math.PI * 0.86; return [100 + Math.cos(a) * 88 * (side < 0 ? 1 : 1), 62 + Math.sin(a) * 50]; };
      out += '<path d="M' + [...Array(21)].map((_, i) => arc(i / 20).map(f).join(' ')).join(' L') + '" fill="none" stroke="' + DEEP + '" stroke-width="2.4" stroke-linecap="round"/>';
      for (let i = 0; i < 13; i++) {
        const u = 0.06 + i * 0.071, [x, y] = arc(u), [x2, y2] = arc(u + 0.01), ang = Math.atan2(y2 - y, x2 - x);
        for (const out2 of [-1, 1]) {   // a pair of leaves, one either side of the stem
          const la = ang + out2 * 0.6 - side * 0.15, len = 17 - Math.abs(i - 6) * 0.4, c = Math.cos(la), s2 = Math.sin(la);
          const at = (t, v) => [x + c * len * t - s2 * v, y + s2 * len * t + c * v];
          const leaf = [at(0, 0), at(0.3, -4.2), at(0.65, -3.6), at(1, 0), at(0.65, 3.6), at(0.3, 4.2)];
          out += wash(leaf, out2 > 0 ? GOLD : '#d89a22', 0.3, 0);
          out += '<path d="M' + at(0.06, 0).map(f).join(' ') + ' L' + at(0.9, 0).map(f).join(' ') + '" stroke="' + DEEP + '" stroke-width=".6"/>';
          out += '<path d="M' + at(0.25, -2.4).map(f).join(' ') + ' Q' + at(0.5, -3.2).map(f).join(' ') + ' ' + at(0.72, -1.8).map(f).join(' ') + '" fill="none" stroke="' + LIGHT + '" stroke-width=".8" opacity=".85"/>';
          out += ink(brush(leaf, 0.15), 0.6, 0.8);
        }
        if (i % 3 === 1) out += '<circle cx="' + f(x + side * 3) + '" cy="' + f(y - 4) + '" r="2.4" fill="#f0c040" stroke="' + INK + '" stroke-width=".5"/><circle cx="' + f(x + side * 3 - 0.8) + '" cy="' + f(y - 4.8) + '" r=".7" fill="#fff"/>';
      }
    }
    // The bow, tied where the branches meet.
    out += '<path d="M100 108 Q86 98 84 106 Q84 116 100 110 Z" fill="#d8402a" stroke="' + INK + '" stroke-width=".7"/><path d="M100 108 Q114 98 116 106 Q116 116 100 110 Z" fill="#d8402a" stroke="' + INK + '" stroke-width=".7"/>';
    out += '<path d="M88 104 Q92 102 96 106 M112 104 Q108 102 104 106" fill="none" stroke="#ff9a7a" stroke-width=".8"/><circle cx="100" cy="109" r="3.6" fill="#b82a1a" stroke="' + INK + '" stroke-width=".7"/>';
    return out + '</svg>';
  },

  /**
   * Legendary: a knight's heater shield, painted in detail, 100 by 120 units: a steel rim with
   * rivets, a deep blue field with a gold cross and fleurs-de-lis in its quarters, a boss, dents and
   * scratches from old battles, and a sheen of light across it.
   */
  storyShield() {
    const f = n => n.toFixed(1), id = 'sh' + Math.floor(Math.random() * 1e6), GOLD = '#e8b030', DEEP = '#a8701a';
    const outline = u => { // round the shield: the top edge, then the curved sides down to the point
      if (u < 0.2) return [8 + (u / 0.2) * 84, 8 + Math.sin(u / 0.2 * Math.PI) * -2];
      const v = (u - 0.2) / 0.8, a = v * Math.PI, side = v < 0.5 ? 1 : -1, t = v < 0.5 ? v * 2 : (1 - v) * 2;
      return [50 + side * 42 * Math.cos(t * Math.PI / 2) ** 0.7, 8 + t * 106]; void a;
    };
    const rim = [...Array(60)].map((_, i) => outline(i / 60));
    const inner = rim.map(([x, y]) => [50 + (x - 50) * 0.86, 12 + (y - 8) * 0.9]);
    let out = '<svg viewBox="0 0 100 120" style="overflow:visible"><defs><clipPath id="' + id + '"><path d="M' + inner.map(p => p.map(f).join(' ')).join(' L') + ' Z"/></clipPath>';
    out += '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a64c0"/><stop offset=".6" stop-color="#1e3a88"/><stop offset="1" stop-color="#142a64"/></linearGradient></defs>';
    out += wash(rim, '#a8b4c8', 0.4, 1, 0.35);   // the steel rim
    out += '<path d="' + brush(inner, 0.2) + '" fill="url(#' + id + 'g)"/>';
    out += '<g clip-path="url(#' + id + ')">';
    out += '<path d="M44 0 L56 0 L56 120 L44 120 Z M0 42 L100 42 L100 54 L0 54 Z" fill="' + GOLD + '" stroke="' + DEEP + '" stroke-width=".6"/>';   // the cross
    out += '<path d="M46 0 L47.4 0 L47.4 120 L46 120 Z M0 44 L100 44 L100 45.4 L0 45.4 Z" fill="#fff2b8" opacity=".7"/>';
    const fleur = (x, y, k) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="M0 -9 Q4 -4 0 2 Q-4 -4 0 -9 Z M0 2 Q6 -6 9 -1 Q8 4 2 3 Z M0 2 Q-6 -6 -9 -1 Q-8 4 -2 3 Z M-5 4 L5 4 L5 6 L-5 6 Z M-1.2 6 L1.2 6 L0 10 Z" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".5"/></g>';
    out += fleur(26, 28, 1) + fleur(74, 28, 1) + fleur(27, 74, 0.9) + fleur(73, 74, 0.9);
    out += '<path d="M14 10 L60 10 L20 100 Z" fill="#fff" opacity=".1"/>';   // a sheen across it
    out += '<path d="M66 22 L70 26 M62 86 L68 82 L70 86 M30 60 L34 62" stroke="#0e1a40" stroke-width=".7" opacity=".7"/>';   // scratches
    out += '</g>';
    out += '<circle cx="50" cy="48" r="8" fill="#c8d0dc" stroke="' + INK + '" stroke-width=".8"/><circle cx="48" cy="46" r="3" fill="#fff" opacity=".7"/><circle cx="50" cy="48" r="8" fill="none" stroke="' + DEEP + '" stroke-width="1.4" opacity=".5"/>';   // the boss
    for (let i = 2; i < 58; i += 5) { const [x, y] = rim[i], [cx, cy] = inner[i]; out += '<circle cx="' + f((x + cx) / 2) + '" cy="' + f((y + cy) / 2) + '" r="1" fill="#e8ecf4" stroke="#4a5468" stroke-width=".4"/>'; }   // rivets
    out += '<path d="M' + rim.slice(0, 14).map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="#fff" stroke-width="1" opacity=".7"/>';
    out += ink(brush(rim, 0.3), 1.1, 0.9) + ink(brush(inner, 0.2), 0.6, 0.6);
    return out + '</svg>';
  },

  /**
   * Legendary: a holy sword, painted in detail, 60 by 240 units, point down: a gold pommel set with
   * a ruby, a grip wrapped in leather and gold wire, a crossguard with curling quillons and a
   * sapphire, and a steel blade with its fuller, a bright edge and a gleam.
   */
  storySword() {
    const f = n => n.toFixed(1), GOLD = '#e8b030', DEEP = '#a8701a', LIGHT = '#fff2b8';
    let out = '<svg viewBox="0 0 60 240" style="overflow:visible">';
    // The blade: steel, tapering to the point, with its fuller down the middle.
    const blade = [[23, 68], [37, 68], [36.4, 200], [30, 236], [23.6, 200]];
    out += wash(blade, '#c8d0dc', 0.2, 1, 0.35);
    out += '<path d="M30 68 L30 236 L23.6 200 L23 68 Z" fill="#e8eef6" opacity=".8"/>';   // its lit half
    out += '<path d="M28.6 74 L31.4 74 L31 188 L30 194 L29 188 Z" fill="#8a96aa" opacity=".8"/>';   // the fuller
    out += '<path d="M24.4 72 L25 198 L29.6 232" fill="none" stroke="#fff" stroke-width=".8" opacity=".9"/>';   // the bright edge
    out += '<path d="M26 96 L33 104 M25.6 146 L30 150" stroke="#fff" stroke-width="1.4" opacity=".7" stroke-linecap="round"/>';   // gleams
    out += ink(brush(blade, 0.1), 0.8, 0.9);
    // The crossguard: a bar with curling quillons, and a sapphire in its heart.
    out += '<path d="M8 60 Q4 56 7 52 Q10 50 12 54 L48 54 Q50 50 53 52 Q56 56 52 60 Q48 66 44 64 L16 64 Q12 66 8 60 Z" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<path d="M14 56.4 L46 56.4" stroke="' + LIGHT + '" stroke-width="1" opacity=".8"/><path d="M16 62 L44 62" stroke="' + DEEP + '" stroke-width="1" opacity=".6"/>';
    out += '<path d="M24 64 L36 64 L34 72 L26 72 Z" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".7"/>';   // the ricasso collar
    out += '<path d="M30 54 L34 59 L30 64 L26 59 Z" fill="#2a4ad0" stroke="' + INK + '" stroke-width=".6"/><path d="M28.6 57 L30 55.6" stroke="#aac0ff" stroke-width=".8"/>';
    // The grip, wrapped in leather with gold wire.
    out += '<path d="M25.6 20 L34.4 20 L35 52 L25 52 Z" fill="#5a3418" stroke="' + INK + '" stroke-width=".7"/>';
    for (let y = 22; y < 52; y += 3.4) out += '<path d="M25.4 ' + f(y) + ' L34.6 ' + f(y + 2) + '" stroke="' + GOLD + '" stroke-width=".8"/>';
    // The pommel, round, with a ruby.
    out += '<circle cx="30" cy="12" r="9" fill="' + GOLD + '" stroke="' + INK + '" stroke-width=".8"/><circle cx="30" cy="12" r="6" fill="none" stroke="' + DEEP + '" stroke-width=".8"/>';
    out += '<circle cx="30" cy="12" r="3.6" fill="#c0202a" stroke="' + INK + '" stroke-width=".5"/><circle cx="28.8" cy="10.8" r="1.1" fill="#ffb0a0"/><path d="M24 7 Q27 4 31 4" fill="none" stroke="' + LIGHT + '" stroke-width="1" opacity=".8"/>';
    return out + '</svg>';
  },

  /**
   * Legendary: the stone the sword is drawn from, painted, 160 by 90 units: a mossy grey boulder
   * with cracks and lichen and a dark slot in its top (at 80, 14) for the blade.
   */
  storyStone() {
    const f = n => n.toFixed(1);
    const rock = [[6, 88], [4, 66], [14, 40], [34, 22], [60, 14], [92, 12], [120, 20], [142, 38], [154, 62], [156, 88]];
    let out = '<svg viewBox="0 0 160 90" style="overflow:visible">';
    out += wash(rock, '#8a8288', 1, 2, 0.35);
    out += wash([[10, 86], [12, 66], [24, 48], [40, 40], [30, 62], [28, 86]], '#a8a0a4', 0.6, 0, 0.3) + wash([[120, 28], [146, 50], [152, 86], [128, 86], [132, 58]], '#5e565c', 0.6, 0, 0.3);   // light and shade
    out += wash([[30, 26], [56, 16], [92, 14], [110, 20], [84, 26], [50, 30]], '#5a7a3a', 0.8, 1, 0.35);   // moss across the top
    for (let i = 0; i < 14; i++) out += '<circle cx="' + f(30 + i * 6 + Math.sin(i) * 3) + '" cy="' + f(22 + Math.cos(i * 2) * 3) + '" r="' + f(1.4 + (i % 3) * 0.5) + '" fill="#6a8a44" opacity=".8"/>';
    for (const [x, y] of [[40, 60], [112, 48], [70, 72], [130, 70]]) out += '<circle cx="' + x + '" cy="' + y + '" r="3" fill="#c8c070" opacity=".5"/><circle cx="' + (x + 3) + '" cy="' + (y + 2) + '" r="1.8" fill="#c8c070" opacity=".4"/>';   // lichen
    out += '<path d="M56 30 L62 44 L58 58 L64 74 M104 24 L100 38 L108 50 M24 52 L34 60" fill="none" stroke="#3a3438" stroke-width=".8" opacity=".7"/>';   // cracks
    out += '<path d="M74 14 L86 14 L84 20 L76 20 Z" fill="#1a1618"/>';   // the slot for the blade
    out += ink(brush(rock, 0.6), 1.2, 0.9);
    return out + '</svg>';
  },

  /**
   * Titanic: a far mountain range, painted in detail, 1000 by 200 units across the whole page:
   * seven peaks (each class "rpeak" with --i, at x 60, 200, 330, 500, 670, 800, 940, so each can
   * crumble by itself), each with a lit face and a shadow face, a jagged snow cap with snow in its
   * gullies, rock strata, scree at its foot and a fringe of dark pines.
   */
  storyFarRange() {
    const f = n => n.toFixed(1);
    let out = '<svg viewBox="0 0 1000 200" style="overflow:visible">';
    [[60, 95, 110], [200, 130, 120], [330, 160, 118], [500, 110, 130], [670, 140, 120], [800, 170, 124], [940, 100, 110]].forEach(([x, h, w], i) => {
      const top = 200 - h, Y = v => top + h * v;
      const shape = [[x - w, 200], [x - w * 0.62, Y(0.5)], [x - w * 0.45, Y(0.42)], [x - w * 0.24, Y(0.18)], [x, top], [x + w * 0.16, Y(0.12)], [x + w * 0.3, Y(0.3)], [x + w * 0.52, Y(0.38)], [x + w * 0.7, Y(0.6)], [x + w, 200]];
      let g = wash(polyPts(shape, 14), i % 2 ? '#4e4c62' : '#56546c', 1.2, 1, 0.35);   // the shadow side
      const lit = [[x - w, 200], [x - w * 0.62, Y(0.5)], [x - w * 0.45, Y(0.42)], [x - w * 0.24, Y(0.18)], [x, top], [x + w * 0.04, Y(0.3)], [x - w * 0.06, Y(0.5)], [x + w * 0.02, Y(0.72)], [x - w * 0.1, 200]];
      g += wash(polyPts(lit, 14), '#8a88a0', 1, 0, 0.35);                                  // the lit side
      for (let k = 1; k <= 3; k++) g += '<path d="M' + f(x + w * 0.08) + ' ' + f(Y(0.35 + k * 0.14)) + ' Q' + f(x + w * 0.35) + ' ' + f(Y(0.3 + k * 0.14)) + ' ' + f(x + w * (0.55 + k * 0.08)) + ' ' + f(Y(0.42 + k * 0.14)) + '" stroke="#3a384c" stroke-width="1" fill="none" opacity=".7"/>';   // strata
      for (let k = 0; k < 4; k++) g += '<path d="M' + f(x - w * (0.2 + k * 0.1)) + ' ' + f(Y(0.5 + k * 0.08)) + ' l' + f(-w * 0.06) + ' ' + f(h * 0.12) + '" stroke="#6a6880" stroke-width="1.2"/>';   // cracks in the lit face
      // The snow cap, its lower edge jagged where snow lies down the gullies.
      const snow = [[x - w * 0.24, Y(0.18)], [x, top], [x + w * 0.16, Y(0.12)], [x + w * 0.3, Y(0.3)]];
      for (let k = 0; k <= 8; k++) { const u = 1 - k / 8, sx = x - w * 0.3 + w * 0.6 * u; snow.push([sx, Y(0.3 + (k % 2 ? 0.12 : 0.02) + Math.sin(k * 1.7) * 0.03)]); }
      g += wash(snow, '#f0f2ff', 0.6, 0) + '<path d="M' + f(x - w * 0.2) + ' ' + f(Y(0.22)) + ' L' + f(x) + ' ' + f(top + 1) + '" stroke="#ffffff" stroke-width="1.4"/>';
      g += '<path d="M' + f(x + w * 0.04) + ' ' + f(Y(0.08)) + ' L' + f(x + w * 0.2) + ' ' + f(Y(0.26)) + '" stroke="#b8bcd8" stroke-width="2.4" opacity=".8"/>';   // snow in shadow
      g += ink(brush(polyPts(shape, 14), 0.8), 1.3, 0.7);
      for (let k = 0; k < 9; k++) { const px2 = x - w * 0.8 + k * w * 0.2 + Math.sin(k * 3) * 4, ph = 8 + (k * 7) % 6; g += '<path d="M' + f(px2 - 3.4) + ' 200 L' + f(px2) + ' ' + f(200 - ph) + ' L' + f(px2 + 3.4) + ' 200 Z" fill="#24202e"/>'; }   // pines at its foot
      out += '<g class="rpeak" style="--i:' + i + ';transform-origin:' + x + 'px 200px">' + g + '</g>';
    });
    return out + '</svg>';
  },

  /** Titanic: one link of a great iron chain, 44 by 26 units: an oval ring face on, or, with flat, edge on. */
  storyChainLink(flat) {
    if (flat) return '<svg viewBox="0 0 44 26" style="overflow:visible"><rect x="1" y="9.6" width="42" height="6.8" rx="3.4" fill="#6a6a78" stroke="' + INK + '" stroke-width="1"/><path d="M4 11.6 L40 11.6" stroke="#d8d8e4" stroke-width="1.2" stroke-linecap="round"/><path d="M5 14.8 L39 14.8" stroke="#3a3a46" stroke-width="1"/></svg>';
    return '<svg viewBox="0 0 44 26" style="overflow:visible"><ellipse cx="22" cy="13" rx="19" ry="10.6" fill="none" stroke="' + INK + '" stroke-width="7.4"/><ellipse cx="22" cy="13" rx="19" ry="10.6" fill="none" stroke="#7a7a88" stroke-width="5.4"/>'
      + '<path d="M6 11 Q10 4 22 3.6 Q32 3.8 37 8" fill="none" stroke="#e0e0ec" stroke-width="1.4" stroke-linecap="round"/><path d="M8 18 Q14 22.6 24 22.4 Q34 22 38 16" fill="none" stroke="#3a3a46" stroke-width="1.4"/>'
      + '<path d="M28 21 l2 -1.4 M12 5.6 l1.6 1.2" stroke="#8a5a3a" stroke-width="1.2" opacity=".8"/></svg>';   // spots of rust
  },

  /**
   * Primordial: the young Earth, molten, 200 by 200 units: a glowing sphere of lava under a cracked
   * black crust, plates drifting on it, the cracks glowing yellow-hot, shaded into night at one side.
   */
  storyYoungEarth() {
    const id = 'ye' + Math.floor(Math.random() * 1e6);
    let out = '<svg viewBox="0 0 200 200" style="overflow:visible"><defs><radialGradient id="' + id + 'g" cx=".36" cy=".34" r=".72"><stop offset="0" stop-color="#ffd27a"/><stop offset=".35" stop-color="#ff7a1a"/><stop offset=".75" stop-color="#a8280c"/><stop offset="1" stop-color="#3a0c06"/></radialGradient>'
      + '<radialGradient id="' + id + 's" cx=".3" cy=".3" r=".9"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient><clipPath id="' + id + 'c"><circle cx="100" cy="100" r="90"/></clipPath></defs>';
    out += '<circle cx="100" cy="100" r="100" fill="#ff7a1a" opacity=".25"/><circle cx="100" cy="100" r="90" fill="url(#' + id + 'g)"/>';
    out += '<g clip-path="url(#' + id + 'c)">';
    // Crust plates, black and crumpled, with the lava glowing in the cracks between them.
    const plates = [[52, 58, 26], [108, 40, 22], [150, 86, 24], [132, 140, 28], [74, 132, 24], [40, 100, 16], [96, 96, 18], [160, 40, 14], [30, 150, 16], [172, 136, 14]];
    for (const [x, y, r] of plates) {
      const b = blob(x, y, r, 9, 1, 0.3);
      out += '<path d="' + brush(b, 0.6) + '" fill="none" stroke="#ffd23a" stroke-width="3.4" opacity=".9"/>' + wash(b, '#2a1a16', 0.6, 0, 0.3);
      out += '<path d="M' + (x - r * 0.5) + ' ' + (y - r * 0.2) + ' l' + (r * 0.4) + ' ' + (r * 0.3) + ' l' + (r * 0.3) + ' ' + (-r * 0.2) + '" stroke="#4a2a20" stroke-width="1.2" fill="none"/>';
    }
    for (const [x, y] of [[66, 80], [120, 66], [110, 120]]) out += '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#ffe08a"/><circle cx="' + x + '" cy="' + y + '" r="9" fill="#ffb03b" opacity=".4"/>';   // lava lakes
    out += '<circle cx="100" cy="100" r="90" fill="url(#' + id + 's)"/></g>';
    out += '<path d="M30 76 Q44 36 86 22" fill="none" stroke="#fff2c8" stroke-width="3" stroke-linecap="round" opacity=".5"/>';
    return out + ink(brush(blob(100, 100, 90, 24, 1, 0.02), 0.6), 1.6, 0.85) + '</svg>';
  },

  /** Primordial: the wandering world that strikes the young Earth, 60 by 60 units: a lumpy rock glowing at its leading edge. */
  storyImpactor() {
    const b = blob(30, 30, 26, 11, 1, 0.22);
    return '<svg viewBox="0 0 60 60" style="overflow:visible"><circle cx="30" cy="30" r="30" fill="#ff9f43" opacity=".3"/>' + wash(b, '#4a2e24', 0.8, 1, 0.35)
      + '<path d="M36 10 Q54 22 50 42" stroke="#ffb03b" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M38 12 Q52 24 48 40" stroke="#ffe08a" stroke-width="1.6" fill="none"/>'
      + '<circle cx="22" cy="26" r="4" fill="#2e1c16"/><circle cx="30" cy="40" r="3" fill="#2e1c16"/>' + ink(brush(b, 0.5), 1.2, 0.9) + '</svg>';
  },

  /** Primordial: the newborn Moon, 100 by 100 units: a grey cratered ball, still warm with a few glowing seams, shaded at one side. */
  storyYoungMoon() {
    const id = 'ym' + Math.floor(Math.random() * 1e6);
    let out = '<svg viewBox="0 0 100 100" style="overflow:visible"><defs><radialGradient id="' + id + '" cx=".34" cy=".32" r=".8"><stop offset="0" stop-color="#f4f0e6"/><stop offset=".6" stop-color="#b8b2a6"/><stop offset="1" stop-color="#4a4640"/></radialGradient><clipPath id="' + id + 'c"><circle cx="50" cy="50" r="44"/></clipPath></defs>';
    out += '<circle cx="50" cy="50" r="44" fill="url(#' + id + ')"/><g clip-path="url(#' + id + 'c)">';
    out += wash(blob(58, 60, 16, 8, 1, 0.3), '#8a847a', 0.6, 0) + wash(blob(34, 38, 10, 7, 1, 0.3), '#9a948a', 0.5, 0);   // dark seas
    for (const [x, y, r] of [[30, 62, 6], [64, 32, 5], [48, 48, 3.4], [72, 60, 4], [40, 24, 3], [22, 44, 2.6], [58, 78, 3.6]]) out += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#a8a296" stroke="#6a6660" stroke-width=".8"/><path d="M' + (x - r) + ' ' + y + ' A' + r + ' ' + r + ' 0 0 1 ' + (x + r) + ' ' + y + '" fill="none" stroke="#5a5650" stroke-width="1.2"/>';
    out += '<path d="M60 70 l8 6 l6 -2 M26 30 l6 4" stroke="#ff9f43" stroke-width="1.2" fill="none" opacity=".8"/></g>';   // still-warm seams
    return out + ink(brush(blob(50, 50, 44, 18, 1, 0.02), 0.4), 1.2, 0.85) + '</svg>';
  },

  /**
   * Primordial: a glowing jellyfish, 100 by 160 units: a see-through bell in the given colour with
   * grooves and a frilled rim, four glowing loops inside, frilly oral arms, and long fine
   * tentacles (group class "jtent", which sway).
   */
  storyJellyfish(col = '#c8a8ff') {
    const f = n => n.toFixed(1), id = 'jf' + Math.floor(Math.random() * 1e6);
    let out = '<svg viewBox="0 0 100 160" style="overflow:visible"><defs><radialGradient id="' + id + '" cx=".5" cy=".25" r=".8"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".5" stop-color="' + col + '" stop-opacity=".6"/><stop offset="1" stop-color="' + col + '" stop-opacity=".25"/></radialGradient></defs>';
    // The long tentacles, behind everything.
    out += '<g class="jtent" style="transform-origin:50px 50px">';
    for (let k = 0; k < 11; k++) { const x0 = 14 + k * 7.2, len = 90 + (k * 37) % 24, pts = [];
      for (let t = 0; t <= 10; t++) pts.push([x0 + Math.sin(t * 0.8 + k) * (2 + t * 0.6), 50 + t / 10 * len]);
      out += '<path d="M' + pts.map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="' + col + '" stroke-width="' + (k % 3 ? 0.7 : 1.1) + '" opacity=".75"/>'; }
    out += '</g>';
    // The oral arms: four frilly ribbons hanging from the middle.
    for (let k = 0; k < 4; k++) { const x0 = 38 + k * 8, L = [], R = [];
      for (let t = 0; t <= 12; t++) { const y = 46 + t * 6, x = x0 + Math.sin(t * 0.7 + k * 1.3) * 5, w = 3.4 - t * 0.2; L.push([x - w - (t % 2) * 1.6, y]); R.unshift([x + w + (t % 2) * 1.6, y]); }
      out += '<path d="M' + L.concat(R).map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="' + col + '" fill-opacity=".55" stroke="#ffffff" stroke-width=".5" stroke-opacity=".7"/>'; }
    // The bell.
    const bell = [[8, 50]];
    for (let a = 0; a <= 20; a++) { const t = Math.PI + a / 20 * Math.PI; bell.push([50 + Math.cos(t) * 42, 48 + Math.sin(t) * 44]); }
    for (let k = 16; k >= 0; k--) bell.push([8 + k * 5.25, 50 + (k % 2 ? 3.2 : 0)]);   // the scalloped rim
    out += '<path d="M' + bell.map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="url(#' + id + ')" stroke="#ffffff" stroke-width=".9" stroke-opacity=".85"/>';
    for (let k = 1; k < 8; k++) { const a = Math.PI + k / 8 * Math.PI; out += '<path d="M50 ' + f(48 - 40) + ' Q' + f(50 + Math.cos(a) * 28) + ' ' + f(48 + Math.sin(a) * 30) + ' ' + f(50 + Math.cos(a) * 42) + ' ' + f(48 + Math.sin(a) * 4 + 2) + '" fill="none" stroke="#ffffff" stroke-width=".5" opacity=".55"/>'; }   // grooves
    for (let k = 0; k < 4; k++) { const x = 29 + k * 14; out += '<path d="M' + (x - 5) + ' 38 Q' + x + ' 24 ' + (x + 5) + ' 38" fill="none" stroke="#ffffff" stroke-width="2.4" opacity=".85"/><path d="M' + (x - 5) + ' 38 Q' + x + ' 24 ' + (x + 5) + ' 38" fill="none" stroke="' + col + '" stroke-width="1.2"/>'; }   // the glowing loops
    out += '<path d="M24 20 Q36 8 52 8" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>';
    return out + '</svg>';
  },

  /**
   * Primordial: an ammonite swimming right, 120 by 100 units: a coiled shell with ribs following its
   * whorls and brown stripes, and at its opening a hood, a big eye and a fringe of curling tentacles.
   */
  storyAmmonite() {
    const f = n => n.toFixed(1), cx = 48, cy = 52, R = 42, k = 0.18;
    const at = (th, r) => [cx + Math.cos(th) * r, cy + Math.sin(th) * r], r = th => R * Math.exp(k * th);   // th runs up to 0, the opening
    let out = '<svg viewBox="0 0 120 100" style="overflow:visible">';
    // Tentacles first, behind the hood.
    for (let i = 0; i < 9; i++) { const y0 = 40 + i * 3, len = 20 + (i % 3) * 5, a = -0.5 + i * 0.12;
      out += '<path d="M88 ' + y0 + ' q' + f(len * 0.6) + ' ' + f(a * 10) + ' ' + f(len) + ' ' + f(a * 20) + ' q4 3 0 6" fill="none" stroke="#b86a5a" stroke-width="2" stroke-linecap="round"/>'; }
    // The shell: the outer whorl filled, then the inner whorls drawn on it.
    const outer = []; for (let th = -2 * Math.PI; th <= 0.001; th += 0.1) outer.push(at(th, r(th)));
    const inner = []; for (let th = 0; th >= -2 * Math.PI; th -= 0.1) inner.push(at(th, r(th - 2 * Math.PI)));
    out += wash(outer.concat([at(0, r(-2 * Math.PI))]).concat(inner.slice(1)), '#e8d0a0', 0.4, 1, 0.35);
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + f(r(-2 * Math.PI)) + '" fill="#d8bc88" stroke="' + INK + '" stroke-width=".8"/>';
    // Ribs across every whorl, and a brown stripe every few.
    for (let th = -4 * Math.PI; th < 0; th += 0.16) {
      const a = at(th, r(th - 2 * Math.PI) + 0.6), b = at(th + 0.08, r(th) - 0.6), stripe = Math.round(th / 0.16) % 5 === 0;
      out += '<path d="M' + a.map(f).join(' ') + ' Q' + at(th + 0.12, (r(th) + r(th - 2 * Math.PI)) / 2).map(f).join(' ') + ' ' + b.map(f).join(' ') + '" fill="none" stroke="' + (stripe ? '#8a5a2a' : '#b8946a') + '" stroke-width="' + (stripe ? 1.6 : 0.8) + '"/>';
    }
    for (const turns of [0, 1, 2]) { const pts = []; for (let th = -2 * Math.PI; th <= 0.001; th += 0.1) pts.push(at(th, r(th - turns * 2 * Math.PI))); out += '<path d="M' + pts.map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="' + INK + '" stroke-width="' + (turns ? 0.9 : 1.3) + '"/>'; }
    out += '<path d="M' + at(-2.4, r(-2.4) - 3).map(f).join(' ') + ' A' + f(R - 6) + ' ' + f(R - 6) + ' 0 0 1 ' + at(-0.9, r(-0.9) - 3).map(f).join(' ') + '" fill="none" stroke="#fff4d8" stroke-width="1.6" opacity=".8"/>';   // a shine
    // The hood and eye at the opening.
    out += '<path d="M' + at(0, r(0)).map(f).join(' ') + ' Q98 40 96 52 Q94 66 ' + at(-0.6, r(-0.6 - 2 * Math.PI) + 4).map(f).join(' ') + ' Z" fill="#c87a5a" stroke="' + INK + '" stroke-width=".9"/>';
    out += '<circle cx="90" cy="46" r="3.6" fill="#fff8e0" stroke="' + INK + '" stroke-width=".6"/><circle cx="90.8" cy="46" r="2" fill="' + INK + '"/><circle cx="91.4" cy="45.2" r=".6" fill="#fff"/>';
    return out + '</svg>';
  },

  /**
   * Primordial: a tree fern, 160 by 260 units: a scaly trunk marked with old leaf scars, a crown of
   * arching fronds (each class "tfrond" with --i, turning at the crown, so they can unfurl) lined
   * with leaflets, and a young fiddlehead curled at the top.
   */
  storyTreeFern() {
    const f = n => n.toFixed(1), crown = [82, 130];
    let out = '<svg viewBox="0 0 160 260" style="overflow:visible">';
    // The fronds behind the crown, then the trunk, then the fronds in front.
    const frond = (i, ang, len, col) => {
      const pts = []; for (let t = 0; t <= 16; t++) { const u = t / 16, a = ang + u * u * (ang < -Math.PI / 2 ? -0.9 : 0.9) * 1.2; pts.push([crown[0] + Math.cos(ang) * len * u + (Math.cos(a) - Math.cos(ang)) * len * u * 0.5, crown[1] + Math.sin(ang) * len * u + u * u * len * 0.55]); }
      let g = '<path d="M' + pts.map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="#3a5a24" stroke-width="1.6"/>';
      for (let t = 2; t < 16; t++) { const [x, y] = pts[t], [x2, y2] = pts[t + 1], dx = x2 - x, dy = y2 - y, d = Math.hypot(dx, dy), nx = -dy / d, ny = dx / d, l = 15 * (1 - t / 18) + 3;
        for (const s2 of [-1, 1]) g += '<path d="M' + f(x) + ' ' + f(y) + ' Q' + f(x + nx * s2 * l * 0.6 + dx * 0.3) + ' ' + f(y + ny * s2 * l * 0.6 + dy * 0.3 - 1) + ' ' + f(x + nx * s2 * l + dx * 0.9) + ' ' + f(y + ny * s2 * l + dy * 0.9 + 2) + '" fill="none" stroke="' + col + '" stroke-width="' + f(2.6 - t * 0.1) + '" stroke-linecap="round"/>'; }
      return '<g class="tfrond" style="--i:' + i + ';transform-origin:' + crown[0] + 'px ' + crown[1] + 'px">' + g + '</g>';
    };
    const fronds = [[-2.9, 112, '#2e6a2a'], [-0.25, 114, '#2e6a2a'], [-2.5, 104, '#3a7a30'], [-0.6, 106, '#3a7a30'], [-2.1, 96, '#4a8a36'], [-1.0, 98, '#4a8a36'], [-1.75, 86, '#5a9a3e'], [-1.35, 88, '#5a9a3e']];
    out += fronds.slice(0, 2).map((q, i) => frond(i, ...q)).join('');
    const trunk = [[72, 260], [74, 220], [77, 170], [76, 130], [88, 130], [90, 170], [91, 220], [94, 260]];
    out += wash(trunk, '#5a4030', 0.5, 1, 0.35) + '<path d="M79 134 L79 256" stroke="#7a5a40" stroke-width="2.4" opacity=".8"/>';
    for (let y = 138; y < 256; y += 9) for (const x of [79.2, 85.2]) out += '<ellipse cx="' + f(x + ((y / 9) % 2 ? 1.5 : 0)) + '" cy="' + y + '" rx="2.2" ry="3" fill="#3a2a20" stroke="#8a6a4a" stroke-width=".4"/>';   // leaf scars
    out += ink(brush(trunk, 0.3), 1.1, 0.9);
    out += fronds.slice(2).map((q, i) => frond(i + 2, ...q)).join('');
    out += '<path d="M82 130 Q80 116 86 112 Q92 110 91 116 Q90 120 86 118" fill="none" stroke="#6aaa44" stroke-width="2.6" stroke-linecap="round"/>';   // the fiddlehead
    return out + '</svg>';
  },

  /**
   * Primordial: a long-necked dinosaur walking right at dawn, 260 by 150 units, dark against the
   * sky with warm light along its back: wrinkled hide, a small head with a glinting eye, a long
   * tail, and legs (class "slg", the far pair "slg b") that step in turn.
   */
  storySauropod() {
    const DARK = '#2a1a24', FAR = '#1c1018', RIM = '#ffb070';
    const leg = (x, cls, c) => { const pts = pathPoints('M' + (x - 11) + ' 84 C' + (x - 13) + ' 104 ' + (x - 8) + ' 112 ' + (x - 9) + ' 124 C' + (x - 10) + ' 132 ' + (x - 12) + ' 137 ' + (x - 11) + ' 140 L' + (x + 9) + ' 140 C' + (x + 7) + ' 132 ' + (x + 6) + ' 124 ' + (x + 7) + ' 112 C' + (x + 9) + ' 102 ' + (x + 10) + ' 94 ' + (x + 11) + ' 84 Z', 4);
      return '<g class="slg' + cls + '" style="transform-origin:' + x + 'px 90px">' + wash(pts, c, 0.4, 0) + ink(brush(pts, 0.3), 1.1, 0.8)
        + '<path d="M' + (x - 10) + ' 140 l-2 3 M' + (x - 3) + ' 140 l-1 3.4 M' + (x + 4) + ' 140 l0 3.4" stroke="#c8b8a8" stroke-width="1.4" stroke-linecap="round"/></g>'; };
    let out = '<svg viewBox="0 0 260 150" style="overflow:visible">' + leg(74, ' b', FAR) + leg(156, ' b', FAR) + leg(104, '', DARK) + leg(184, '', DARK);
    const body = pathPoints('M0 96 C30 92 60 80 84 64 C110 48 150 46 176 56 C192 40 208 18 228 10 C240 6 254 8 258 14 C258 20 250 22 242 20 C226 26 212 48 200 74 C192 96 164 104 130 104 C100 104 70 104 40 104 C24 104 10 102 0 96 Z', 5);
    out += wash(body, DARK, 0.8, 1, 0.35);
    out += '<path d="M2 95 C30 90 60 78 84 62 C110 46 150 44 176 54 C192 38 208 16 228 8 C240 4 252 6 257 12" fill="none" stroke="' + RIM + '" stroke-width="2" opacity=".85"/>';   // dawn light along the back
    for (const [x, y] of [[120, 66], [134, 64], [148, 66], [110, 76], [160, 80], [186, 52], [196, 40]]) out += '<path d="M' + x + ' ' + y + ' q4 6 0 12" fill="none" stroke="#4a3040" stroke-width="1.2"/>';   // folds in the hide
    out += '<path d="M60 96 C90 100 140 100 180 92" fill="none" stroke="#3a2634" stroke-width="2"/>';
    out += ink(brush(body, 0.5), 1.4, 0.85) + '<path d="M98 106 q6 8 2 18 M178 102 q6 8 2 18" fill="none" stroke="#4a3040" stroke-width="1.2"/>';
    out += '<circle cx="246" cy="12" r="1.6" fill="#ffd8a0"/><path d="M252 17 L257 16" stroke="' + INK + '" stroke-width=".8"/>';
    return out + '</svg>';
  },

  /**
   * Primordial: a pterosaur gliding, 160 by 70 units, seen from below and heading left: leathery
   * wings stretched on a long finger (each wing a group, "pwl" and "pwr", turning at its
   * shoulder), claws at the wrists, a furry body, and a long beaked head with a swept-back crest.
   */
  storyPterosaurDrawn() {
    const f = n => n.toFixed(1), SKIN = '#6a3e34', DARK = '#3a2024', RIM = '#ffb070';
    const wing = side => {
      const X = x => 80 + side * x;
      const mem = [[4, 30], [20, 26], [40, 22], [62, 30], [74, 34]];
      for (let k = 0; k <= 8; k++) { const u = k / 8; mem.push([74 - u * 72 + Math.sin(u * Math.PI) * 0, 40 + Math.sin(u * Math.PI) * 10 - u * 6]); }
      let g = wash(mem.map(([x, y]) => [X(x), y]), SKIN, 0.4, 1, 0.35);
      for (let k = 1; k < 6; k++) g += '<path d="M' + f(X(40 - k * 4)) + ' ' + f(22 + k * 0.4) + ' Q' + f(X(44 - k * 4)) + ' 36 ' + f(X(56 - k * 8)) + ' ' + f(44 + k * 0.6) + '" fill="none" stroke="#4a2a26" stroke-width=".5" opacity=".7"/>';   // fibres in the membrane
      g += '<path d="M' + f(X(74)) + ' 32 L' + f(X(40)) + ' 22 L' + f(X(4)) + ' 30" fill="none" stroke="' + DARK + '" stroke-width="2.4" stroke-linecap="round"/><path d="M' + f(X(70)) + ' 30.6 L' + f(X(40)) + ' 21 L' + f(X(6)) + ' 28.6" fill="none" stroke="' + RIM + '" stroke-width=".8" opacity=".8"/>';   // the arm and long finger
      g += '<path d="M' + f(X(40)) + ' 22 l' + f(side * -3) + ' -4 M' + f(X(41)) + ' 22 l' + f(side * -1) + ' -4.6 M' + f(X(42)) + ' 22 l' + f(side * 1) + ' -4.4" stroke="' + INK + '" stroke-width=".9" stroke-linecap="round"/>';   // claws at the wrist
      return '<g class="' + (side < 0 ? 'pwl' : 'pwr') + '" style="transform-origin:' + X(6) + 'px 32px">' + g + ink(brush(mem.map(([x, y]) => [X(x), y]), 0.2), 0.9, 0.85) + '</g>';
    };
    let out = '<svg viewBox="0 0 160 70" style="overflow:visible">' + wing(-1) + wing(1);
    const body = [[74, 28], [86, 28], [88, 40], [82, 52], [78, 52], [72, 40]];
    out += wash(body, '#8a5a44', 0.3, 1, 0.35);
    for (let k = 0; k < 6; k++) out += '<path d="M' + (75 + k * 2) + ' 34 l-.6 3" stroke="#5a3a2a" stroke-width=".6"/>';   // fur
    out += ink(brush(body, 0.2), 0.9, 0.9) + '<path d="M80 52 l0 8" stroke="' + DARK + '" stroke-width="1.4"/>';
    // The head, turned left: a long beak and a swept-back crest.
    out += '<path d="M78 28 Q72 20 66 18" fill="none" stroke="' + INK + '" stroke-width="5"/><path d="M78 28 Q72 20 66 18" fill="none" stroke="#8a5a44" stroke-width="3.6"/>';
    out += '<path d="M70 16 Q62 12 56 16 L30 20 L56 21 Q62 24 70 21 Z" fill="#c8a070" stroke="' + INK + '" stroke-width=".8"/><path d="M34 20 L56 19" stroke="' + INK + '" stroke-width=".5"/>';
    out += '<path d="M66 15 Q76 4 92 2 Q80 10 70 18 Z" fill="#c8402a" stroke="' + INK + '" stroke-width=".8"/><path d="M70 13 Q78 7 86 5" stroke="#ff8a5a" stroke-width=".8" fill="none"/>';
    out += '<circle cx="63" cy="16.4" r="1.4" fill="#ffe08a" stroke="' + INK + '" stroke-width=".4"/><circle cx="62.8" cy="16.4" r=".6" fill="' + INK + '"/>';
    return out + '</svg>';
  },

  /**
   * Immortal: an hourglass frame of brass and dark wood, 160 by 260 units, drawn round the glass the
   * sand falls through (the glass is x = 80 ± 72 at top and bottom, pinched to a neck at y 130):
   * carved end plates with a band of leaves, two turned posts with rings, and a faint glass with
   * its highlights. The sand itself is real, in effects.js.
   */
  storyHourglass() {
    const f = n => n.toFixed(1), BRASS = '#d8a040', DEEP = '#8a5a1a', WOOD = '#5a3418';
    const side = u => 3 + 69 * Math.abs(1 - 2 * u) ** 0.75;
    let out = '<svg viewBox="0 0 160 260" style="overflow:visible">';
    // The glass: a faint fill and bright edges with a curved highlight on each bulb.
    const L = [], R = [];
    for (let i = 0; i <= 40; i++) { const u = i / 40; L.push([80 - side(u), u * 260]); R.unshift([80 + side(u), u * 260]); }
    out += '<path d="M' + L.concat(R).map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="#dff4ff" fill-opacity=".1" stroke="#e8f6ff" stroke-width="1.4" stroke-opacity=".7"/>';
    out += '<path d="M' + f(80 - side(0.1) + 8) + ' 30 Q' + f(80 - side(0.25) + 4) + ' 62 ' + f(80 - side(0.4) + 6) + ' 96" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".5"/>';
    out += '<path d="M' + f(80 - side(0.6) + 6) + ' 166 Q' + f(80 - side(0.75) + 4) + ' 198 ' + f(80 - side(0.9) + 8) + ' 232" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".5"/>';
    // Turned posts at the two edges (none in the middle, where it would hide the falling sand).
    const post = (x, back) => { let g = '<rect x="' + (x - 3.6) + '" y="0" width="7.2" height="260" fill="' + (back ? '#3a2210' : WOOD) + '" stroke="' + INK + '" stroke-width=".8"/>';
      g += '<path d="M' + (x - 1.6) + ' 4 L' + (x - 1.6) + ' 256" stroke="' + (back ? '#5a3a20' : '#8a5a34') + '" stroke-width="1.4"/>';
      for (const y of [28, 64, 100, 130, 160, 196, 232]) g += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + (y === 130 ? 6.4 : 5.2) + '" ry="3" fill="' + (back ? '#8a6020' : BRASS) + '" stroke="' + INK + '" stroke-width=".6"/><path d="M' + (x - 3.6) + ' ' + (y - 1) + ' l3 -1" stroke="#fff2b8" stroke-width=".7"/>';
      return g; };
    out += post(4, false) + post(156, false);
    // The end plates: brass, with a carved band of leaves and studs at the corners.
    for (const [y, dir] of [[0, -1], [260, 1]]) {
      const y0 = dir < 0 ? -14 : 260, h = 14;
      out += '<rect x="-10" y="' + y0 + '" width="180" height="' + h + '" rx="3" fill="' + BRASS + '" stroke="' + INK + '" stroke-width="1"/>';
      out += '<rect x="-6" y="' + (y0 + 3.4) + '" width="172" height="' + (h - 6.8) + '" rx="2" fill="' + DEEP + '" opacity=".6"/>';
      for (let x = 0; x < 160; x += 10) out += '<path d="M' + x + ' ' + f(y0 + 7) + ' q5 -3.4 10 0 q-5 3.4 -10 0 Z" fill="#f0c060" stroke="' + DEEP + '" stroke-width=".4"/>';   // the band of leaves
      for (const x of [-4, 164]) out += '<circle cx="' + x + '" cy="' + f(y0 + 7) + '" r="3.4" fill="#ffe08a" stroke="' + INK + '" stroke-width=".6"/>';
      out += '<path d="M-8 ' + f(y0 + 1.6) + ' L168 ' + f(y0 + 1.6) + '" stroke="#fff2b8" stroke-width="1" opacity=".8"/>';
      // A knob at the centre of each plate.
      out += '<path d="M72 ' + f(dir < 0 ? y0 : y0 + h) + ' Q80 ' + f(dir < 0 ? y0 - 9 : y0 + h + 9) + ' 88 ' + f(dir < 0 ? y0 : y0 + h) + ' Z" fill="' + BRASS + '" stroke="' + INK + '" stroke-width=".8"/>';
    }
    return out + '</svg>';
  },

  /**
   * Immortal: a heart of fire, 120 by 120 units: a heart of glowing embers, dark red at its edge,
   * orange and then white-hot at its core, veined with gold cracks, with tongues of flame licking up
   * from its two lobes.
   */
  storyFireHeart() {
    const id = 'fh' + Math.floor(Math.random() * 1e6);
    const heart = 'M60 112 C20 82 2 58 10 36 C18 16 46 14 60 34 C74 14 102 16 110 36 C118 58 100 82 60 112 Z';
    let out = '<svg viewBox="0 0 120 120" style="overflow:visible"><defs><radialGradient id="' + id + '" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#fffbe0"/><stop offset=".3" stop-color="#ffd23a"/><stop offset=".65" stop-color="#ff7a1a"/><stop offset="1" stop-color="#a8200c"/></radialGradient></defs>';
    // Flames licking up from the lobes, behind the heart.
    const flame = (x, y, h, lean, col) => '<path d="M' + (x - 8) + ' ' + y + ' C' + (x - 10) + ' ' + (y - h * 0.5) + ' ' + (x + lean - 4) + ' ' + (y - h * 0.7) + ' ' + (x + lean) + ' ' + (y - h) + ' C' + (x + lean + 2) + ' ' + (y - h * 0.6) + ' ' + (x + 10) + ' ' + (y - h * 0.4) + ' ' + (x + 8) + ' ' + y + ' Z" fill="' + col + '"/>';
    out += '<g class="fhflame">' + flame(30, 30, 40, -8, '#ff7a1a') + flame(90, 30, 42, 8, '#ff7a1a') + flame(44, 26, 30, -2, '#ffb03b') + flame(76, 26, 32, 4, '#ffb03b') + flame(60, 38, 26, 0, '#ffd23a') + flame(22, 44, 24, -12, '#e8401a') + flame(98, 44, 26, 12, '#e8401a') + '</g>';
    out += '<path d="' + heart + '" fill="url(#' + id + ')" stroke="#5a0c06" stroke-width="2"/>';
    out += '<path d="M60 44 L54 58 L62 66 L56 84 M40 46 L46 60 L40 72 M80 46 L74 58 L82 70 L76 82 M60 66 L70 74" fill="none" stroke="#fff2a0" stroke-width="1.4" stroke-linecap="round" opacity=".85"/>';   // glowing cracks
    out += '<path d="M24 40 Q28 26 42 24" fill="none" stroke="#fff6d8" stroke-width="3" stroke-linecap="round" opacity=".6"/>';
    return out + '</svg>';
  },

  /**
   * Immortal: the phoenix, painted in detail, 300 by 240 units, flying right with its wings raised:
   * a far wing (group "phwf") and a near wing (group "phwn"), each turning at its shoulder, of
   * flame-tipped feathers in three rows, gold at the root and red at the tip; a breast of scalloped
   * gold feathers, a fierce head with a hooked beak and a crest of flame plumes, and five long tail
   * plumes (group "phtail") flowing behind, each ending in a gold eye.
   */
  storyPhoenixDrawn() {
    const f = n => n.toFixed(1), deg = Math.PI / 180;
    const feather = (bx, by, len, wid, ang, fill, tip) => {
      const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, L = [], R = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, w = wid * Math.min(1, t * 3 + 0.35) * (t > 0.7 ? Math.max(0, 1 - ((t - 0.7) / 0.3) ** 1.6) : 1) * 0.5 + 0.3;
        L.push([bx + dx * len * t + nx * w, by + dy * len * t + ny * w]); R.unshift([bx + dx * len * t - nx * w, by + dy * len * t - ny * w]); }
      const pts = L.concat(R), at = t => [bx + dx * len * t, by + dy * len * t];
      let g = wash(pts, fill, 0.5, 0);
      g += wash([at(0.62).map((v, k) => v + (k ? ny : nx) * wid * 0.45), at(1.08), at(0.62).map((v, k) => v - (k ? ny : nx) * wid * 0.45)], tip, 0.6, 0);   // the flame at its tip
      g += '<path d="M' + at(0.05).map(f).join(' ') + ' L' + at(0.85).map(f).join(' ') + '" stroke="#fff2b0" stroke-width=".8" opacity=".8"/>';
      return g + ink(brush(pts, 0.3), 0.8, 0.7, '#6a1a08');
    };
    const wing = (sx, sy, a0, a1, scale, dark) => {
      let g = '';
      const rows = [[11, 60, 100, 13, dark ? '#e06a1a' : '#ff9a2a', dark ? '#b8280e' : '#e8401a'], [9, 38, 56, 14, dark ? '#e88a2a' : '#ffb83a', dark ? '#d0501a' : '#ff6a1a'], [8, 20, 28, 14, dark ? '#f0a83a' : '#ffd24a', dark ? '#e0802a' : '#ffa02a']];
      rows.forEach(([n, l0, l1, w, fill, tip], r) => {
        for (let i = n - 1; i >= 0; i--) { const u = i / (n - 1), a = (a0 + (a1 - a0) * u) * deg, len = (l0 + (l1 - l0) * Math.sin(u * Math.PI * 0.85)) * scale, r0 = [26, 14, 4][r] * scale;
          g += feather(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0, len, w * scale, a, fill, tip); }
      });
      return g;
    };
    let out = '<svg viewBox="0 0 300 240" style="overflow:visible">';
    // The far wing, raised up and back, behind everything.
    out += '<g class="phwf" style="transform-origin:160px 104px">' + wing(158, 104, 168, 234, 0.92, true) + '</g>';
    // The tail: five long plumes flowing back and down, each ending in a gold eye.
    let tail = '';
    for (let k = 0; k < 5; k++) {
      const a = (150 + k * 9) * deg, len = 120 + k * 8, bx = 124, by = 140, pts = [];
      for (let t = 0; t <= 12; t++) { const u = t / 12; pts.push([bx + Math.cos(a) * len * u, by + Math.sin(a) * len * u + Math.sin(u * Math.PI * 1.4 + k) * 10 * u]); }
      tail += '<path d="M' + pts.map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="' + INK + '" stroke-width="' + (7 - k * 0.4) + '" stroke-linecap="round" opacity=".8"/>';
      tail += '<path d="M' + pts.map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="' + ['#e8401a', '#ff6a1a', '#ff8a2a', '#ff6a1a', '#e8401a'][k] + '" stroke-width="' + (5.6 - k * 0.4) + '" stroke-linecap="round"/>';
      tail += '<path d="M' + pts.slice(0, 11).map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="#ffd24a" stroke-width="1.2"/>';
      for (let t = 2; t < 11; t++) { const [x, y] = pts[t]; tail += '<path d="M' + f(x) + ' ' + f(y) + ' l-4 -5 M' + f(x) + ' ' + f(y) + ' l-4 5" stroke="#ffb03b" stroke-width="1" opacity=".8"/>'; }   // barbs
      const [ex, ey] = pts[12];
      tail += '<ellipse cx="' + f(ex) + '" cy="' + f(ey) + '" rx="9" ry="6.4" fill="#ff8a1a" stroke="' + INK + '" stroke-width=".8" transform="rotate(' + f(a / deg) + ' ' + f(ex) + ' ' + f(ey) + ')"/><ellipse cx="' + f(ex) + '" cy="' + f(ey) + '" rx="5.4" ry="3.8" fill="#ffe08a" transform="rotate(' + f(a / deg) + ' ' + f(ex) + ' ' + f(ey) + ')"/><circle cx="' + f(ex) + '" cy="' + f(ey) + '" r="2.2" fill="#c8200e"/>';
    }
    out += '<g class="phtail" style="transform-origin:124px 140px">' + tail + '</g>';
    // The neck and head.
    const neck = [[176, 112], [190, 92], [206, 74], [222, 64], [238, 68], [238, 82], [226, 88], [212, 102], [198, 124]];
    out += wash(neck, '#ffb83a', 0.4, 1, 0.35) + ink(brush(neck, 0.3), 1, 0.85);
    // The body: a gold breast of scalloped feathers, orange along the back.
    const body = [[116, 146], [122, 128], [140, 112], [166, 104], [190, 104], [200, 116], [196, 134], [178, 148], [150, 154], [128, 152]];
    out += wash(body, '#ff9a2a', 0.5, 1, 0.35) + wash([[150, 150], [176, 146], [194, 132], [198, 116], [188, 124], [170, 136], [148, 142]], '#ffd24a', 0.4, 0);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) { const x = 150 + i * 8 + r * 6, y = 118 + r * 8 + i * 1.6; out += '<path d="M' + (x - 4) + ' ' + f(y) + ' Q' + x + ' ' + f(y + 5) + ' ' + (x + 4) + ' ' + f(y) + '" fill="none" stroke="#c86a10" stroke-width=".8"/>'; }   // scalloped breast feathers
    out += ink(brush(body, 0.3), 1.1, 0.85);
    // Tucked talons.
    out += '<path d="M164 150 l-4 8 l-3 -2 M164 150 l0 9 M172 148 l-2 9 l3 -1" fill="none" stroke="#5a2a0a" stroke-width="1.4" stroke-linecap="round"/>';
    // The near wing, raised up and forward, in front of the body, behind the head.
    out += '<g class="phwn" style="transform-origin:170px 110px">' + wing(172, 110, 236, 304, 1.05, false) + '</g>';
    for (let k = 0; k < 5; k++) { const x = 200 + k * 7, y = 100 - k * 7; out += '<path d="M' + (x - 3) + ' ' + y + ' q3 4 6 0" fill="none" stroke="#d87a1a" stroke-width=".7"/>'; }
    // The crest: flame plumes sweeping back from the crown.
    for (let k = 0; k < 5; k++) { const a = (200 + k * 14) * deg, x0 = 220, y0 = 66, len = 30 + (k % 2) * 10, tx = x0 + Math.cos(a) * len, ty = y0 + Math.sin(a) * len;
      out += '<path d="M' + x0 + ' ' + y0 + ' Q' + f((x0 + tx) / 2 + 2) + ' ' + f((y0 + ty) / 2 - 6) + ' ' + f(tx) + ' ' + f(ty) + '" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/><path d="M' + x0 + ' ' + y0 + ' Q' + f((x0 + tx) / 2 + 2) + ' ' + f((y0 + ty) / 2 - 6) + ' ' + f(tx) + ' ' + f(ty) + '" fill="none" stroke="' + (k % 2 ? '#ff6a1a' : '#ffd24a') + '" stroke-width="1.6" stroke-linecap="round"/>';
      out += '<path d="M' + f(tx) + ' ' + f(ty + 3) + ' Q' + f(tx - 6) + ' ' + f(ty - 4) + ' ' + f(tx + 1) + ' ' + f(ty - 9) + ' Q' + f(tx + 4) + ' ' + f(ty - 2) + ' ' + f(tx) + ' ' + f(ty + 3) + ' Z" fill="#ffe08a" stroke="' + INK + '" stroke-width=".5"/>'; }
    // The beak, hooked and gold, and a fierce eye.
    out += '<path d="M234 70 Q246 68 250 74 Q250 80 244 82 Q246 77 240 76 L234 80 Z" fill="#ffe08a" stroke="' + INK + '" stroke-width=".8"/><path d="M236 78 L244 79" stroke="' + INK + '" stroke-width=".5"/>';
    out += '<path d="M222 72 Q227 68 232 72 Q227 75 222 72 Z" fill="#fff6c8" stroke="' + INK + '" stroke-width=".6"/><circle cx="228" cy="72" r="1.8" fill="#c8200e"/><circle cx="228" cy="72" r=".8" fill="' + INK + '"/>';
    out += '<path d="M220 69 Q227 64 234 69" fill="none" stroke="' + INK + '" stroke-width="1.2"/>';   // its brow
    return out + '</svg>';
  },

  /**
   * Immortal: the phoenix's egg, 80 by 110 units: an egg of living flame, white-gold at its heart,
   * swirled with fire, and cracks (group "ecrack", hidden until the svg gets "cracking") glowing
   * white through its shell.
   */
  storyFireEgg() {
    const id = 'fe' + Math.floor(Math.random() * 1e6);
    let out = '<svg viewBox="0 0 80 110" style="overflow:visible"><defs><radialGradient id="' + id + '" cx=".45" cy=".55" r=".6"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffd24a"/><stop offset=".8" stop-color="#ff8a1a"/><stop offset="1" stop-color="#c8400e"/></radialGradient></defs>';
    out += '<path d="M40 4 C64 4 76 44 76 70 C76 94 60 106 40 106 C20 106 4 94 4 70 C4 44 16 4 40 4 Z" fill="url(#' + id + ')" stroke="#8a2a08" stroke-width="1.6"/>';
    out += '<path d="M18 44 Q30 34 28 54 Q26 72 44 66 M52 30 Q64 44 56 56 M22 84 Q36 90 50 82 Q60 76 64 84" fill="none" stroke="#ff6a1a" stroke-width="2" stroke-linecap="round" opacity=".7"/>';   // swirls of fire
    out += '<path d="M24 20 Q30 10 40 9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>';
    out += '<g class="ecrack"><path d="M40 8 L36 24 L46 34 L38 48 L48 58 M46 34 L58 40 M38 48 L26 54 L30 66" fill="none" stroke="#fffbe8" stroke-width="2.2" stroke-linecap="round"/></g>';
    return out + '</svg>';
  },

  /** Immortal: the head of the serpent of fire, 70 by 44 units, facing right: horned, fanged and flaming, with a burning eye. */
  storyFireSerpentHead() {
    let out = '<svg viewBox="0 0 70 44" style="overflow:visible">';
    for (const [x, y, h, c] of [[10, 14, 18, '#e8401a'], [18, 10, 20, '#ff7a1a'], [26, 10, 14, '#ffb03b'], [6, 24, 14, '#ff7a1a']]) out += '<path d="M' + (x - 5) + ' ' + y + ' Q' + (x - 10) + ' ' + (y - h * 0.6) + ' ' + (x - 12) + ' ' + (y - h) + ' Q' + (x - 2) + ' ' + (y - h * 0.5) + ' ' + (x + 5) + ' ' + y + ' Z" fill="' + c + '"/>';   // a mane of flame
    out += '<path d="M4 22 C6 10 24 6 40 10 C52 12 62 16 68 22 L60 24 L44 24 L60 28 L66 32 C56 36 40 38 24 36 C12 34 4 30 4 22 Z" fill="#ff8a1a" stroke="#6a1a08" stroke-width="1.2"/>';
    out += '<path d="M44 24 L60 24 L60 28 Z" fill="#6a0c06"/>';   // the open mouth
    for (const x of [46, 51, 56]) out += '<path d="M' + x + ' 24 l1.4 3 l1.4 -3 M' + (x + 1) + ' 28 l1.2 -2.6 l1.2 2.6" fill="#fff8e0"/>';
    out += '<path d="M22 12 Q14 0 4 -2 Q16 6 18 14 Z" fill="#ffd24a" stroke="#6a1a08" stroke-width=".8"/>';   // the horn
    out += '<path d="M12 30 Q30 34 50 30" fill="none" stroke="#ffd24a" stroke-width="1.2" opacity=".8"/><path d="M14 16 Q30 10 46 14" fill="none" stroke="#fff2b0" stroke-width="1.4" opacity=".7"/>';
    out += '<circle cx="38" cy="17" r="5" fill="rgba(255, 240, 160, .4)"/><ellipse cx="38" cy="17" rx="3.4" ry="2.2" fill="#fffbe0" stroke="#6a1a08" stroke-width=".6"/><ellipse cx="38.6" cy="17" rx="1" ry="1.8" fill="#c8200e"/>';
    out += '<circle cx="64" cy="20" r=".9" fill="#6a1a08"/>';
    return out + '</svg>';
  },

  /**
   * Mythic: a hippocamp, the sea horse of the gods, painted in great detail, 340 by 220 units,
   * leaping right. The front is a horse: a fine head with a flared nostril, a bright eye and fins
   * for ears, a gold bridle set with shells and pearls, a muscled neck and chest, and forelegs
   * (groups "hcleg" with --i, turning at the shoulder) that end in webbed fins with fins at the
   * fetlocks. A mane of long translucent fins (group "hcmane") streams back from its crest. Behind
   * the chest it becomes a fish: a long tail (group "hctail") coiling down and up again, covered in
   * rows of shining scales with a pale plated belly, a rayed dorsal fin along its back, little
   * side fins, and a great forked fluke. Foam and droplets spray round it.
   */
  storyHippocampDrawn() {
    const f = n => n.toFixed(1), id = 'hc' + Math.floor(Math.random() * 1e6);
    const TEAL = '#2a8a96', DEEP = '#175a6a', PALE = '#c8f0e4', FIN = '#8ae0e8', GOLD = '#f0c040';
    let out = '<svg viewBox="0 0 340 220" style="overflow:visible"><defs>'
      + '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e6a80"/><stop offset=".55" stop-color="' + TEAL + '"/><stop offset="1" stop-color="#5ab8b0"/></linearGradient>'
      + '<linearGradient id="' + id + 'f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8ffff" stop-opacity=".9"/><stop offset="1" stop-color="' + FIN + '" stop-opacity=".55"/></linearGradient></defs>';
    // ---- The fish tail: a centre line coiling down and back up, with a width that tapers.
    const C = [[214, 112], [180, 128], [140, 148], [100, 170], [64, 176], [38, 160], [28, 132], [36, 106]];
    const cat = u => { const n = C.length - 1, i = Math.min(n - 1, Math.floor(u * n)), t = u * n - i, p0 = C[Math.max(0, i - 1)], p1 = C[i], p2 = C[i + 1], p3 = C[Math.min(n, i + 2)];
      return [0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t)); };
    const width = u => 46 * (1 - u) ** 0.9 + 7;
    const frame = u => { const a = cat(Math.max(0, u - 0.01)), b = cat(Math.min(1, u + 0.01)), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return { p: cat(u), t: [dx / d, dy / d], n: [dy / d, -dx / d] }; };
    const edge = (u, v) => { const { p, n } = frame(u), w = width(u) / 2; return [p[0] + n[0] * w * v, p[1] + n[1] * w * v]; };   // v = -1 is the back (outside of the coil), 1 the belly
    const N = 40, top = [], bot = [];
    for (let i = 0; i <= N; i++) { top.push(edge(i / N, -1)); bot.unshift(edge(i / N, 1)); }
    let tail = '';
    // The great forked fluke at the tail's end, fanned and rayed.
    const end = frame(1), ex = end.p[0], ey = end.p[1], ta = Math.atan2(end.t[1], end.t[0]);
    for (const side of [-1, 1]) {
      const a = ta + side * 0.75, L = 54, tipx = ex + Math.cos(a) * L, tipy = ey + Math.sin(a) * L, mid = ta + side * 0.25;
      const lobe = [[ex, ey], [ex + Math.cos(mid) * L * 0.5 - Math.sin(mid) * side * 4, ey + Math.sin(mid) * L * 0.5 + Math.cos(mid) * side * 4], [tipx, tipy], [ex + Math.cos(a + side * 0.5) * L * 0.55, ey + Math.sin(a + side * 0.5) * L * 0.55]];
      tail += '<path d="M' + f(ex) + ' ' + f(ey) + ' Q' + f(lobe[1][0]) + ' ' + f(lobe[1][1]) + ' ' + f(tipx) + ' ' + f(tipy) + ' Q' + f(lobe[3][0]) + ' ' + f(lobe[3][1]) + ' ' + f(ex) + ' ' + f(ey) + ' Z" fill="url(#' + id + 'f)" stroke="' + DEEP + '" stroke-width="1"/>';
      for (let k = 1; k <= 6; k++) { const aa = ta + side * (0.2 + k * 0.1), ll = L * (0.6 + 0.4 * Math.sin(k / 6 * Math.PI * 0.9)); tail += '<path d="M' + f(ex) + ' ' + f(ey) + ' L' + f(ex + Math.cos(aa) * ll) + ' ' + f(ey + Math.sin(aa) * ll) + '" stroke="#4ab0c0" stroke-width=".7"/>'; }
    }
    // The dorsal fin along the back of the coil, rayed, with a scalloped edge.
    const dor = []; for (let i = 0; i <= 16; i++) { const u = 0.08 + i / 16 * 0.5, [x, y] = edge(u, -1), { n } = frame(u), h = 14 * Math.sin(i / 16 * Math.PI) + 2 + (i % 2) * 3; dor.push([[x, y], [x - n[0] * h, y - n[1] * h]]); }
    tail += '<path d="M' + dor.map(q => q[0].map(f).join(' ')).join(' L') + ' L' + dor.slice().reverse().map(q => q[1].map(f).join(' ')).join(' L') + ' Z" fill="url(#' + id + 'f)" stroke="' + DEEP + '" stroke-width=".8"/>';
    for (const q of dor) tail += '<path d="M' + q[0].map(f).join(' ') + ' L' + q[1].map(f).join(' ') + '" stroke="#4ab0c0" stroke-width=".6"/>';
    // The tail itself, then its pale plated belly, then the scales.
    tail += '<path d="M' + top.concat(bot).map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="url(#' + id + 'b)"/>';
    const belly = []; for (let i = 0; i <= N; i++) belly.push(edge(i / N, 1)); for (let i = N; i >= 0; i--) belly.push(edge(i / N, 0.45));
    tail += '<path d="M' + belly.map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="' + PALE + '" opacity=".9"/>';
    for (let i = 1; i < 30; i++) { const u = i / 30; tail += '<path d="M' + edge(u, 0.5).map(f).join(' ') + ' L' + edge(u, 0.98).map(f).join(' ') + '" stroke="#8ac8b8" stroke-width=".7"/>'; }   // belly plates
    for (let r = 0; r < 5; r++) for (let i = 0; i < 34; i++) {   // scales, row by row, each a little arc opening towards the head, with a glint
      const u = 0.02 + i / 34 * 0.94 + (r % 2) * 0.014, v = -0.85 + r * 0.3;
      if (v > 0.35) continue;
      const { p, t, n } = frame(u), w = width(u) / 2, cx = p[0] + n[0] * w * v, cy = p[1] + n[1] * w * v, sz = Math.max(1.6, width(u) * 0.1);
      const a1 = [cx + n[0] * sz, cy + n[1] * sz], a2 = [cx - n[0] * sz, cy - n[1] * sz], bulge = [cx - t[0] * sz * 1.5, cy - t[1] * sz * 1.5];
      tail += '<path d="M' + a1.map(f).join(' ') + ' Q' + bulge.map(f).join(' ') + ' ' + a2.map(f).join(' ') + '" fill="none" stroke="' + (r === 0 ? '#0e4a58' : DEEP) + '" stroke-width=".8"/>';
      if ((i + r) % 3 === 0) tail += '<circle cx="' + f(cx - t[0] * sz * 0.6) + '" cy="' + f(cy - t[1] * sz * 0.6) + '" r="' + f(sz * 0.35) + '" fill="' + ((i + r) % 6 === 0 ? GOLD : '#c8ffff') + '" opacity=".75"/>';
    }
    tail += '<path d="M' + top.slice(2, 26).map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="#a8f0f0" stroke-width="1.4" opacity=".6" transform="translate(1.6 2.4)"/>';   // a pearly shine along the back
    tail += ink(brush(top.concat(bot), 0.3), 1.2, 0.85);
    // Little side fins along the tail.
    for (const u of [0.22, 0.46]) { const [x, y] = edge(u, 0.6), { t } = frame(u); tail += '<path d="M' + f(x) + ' ' + f(y) + ' q' + f(-t[0] * 16 + 4) + ' ' + f(-t[1] * 16 + 12) + ' ' + f(-t[0] * 22) + ' ' + f(-t[1] * 22 + 4) + ' q' + f(t[0] * 8) + ' ' + f(t[1] * 8 - 6) + ' ' + f(t[0] * 22) + ' ' + f(t[1] * 22 - 4) + ' Z" fill="url(#' + id + 'f)" stroke="' + DEEP + '" stroke-width=".7"/>'; }
    out += '<g class="hctail" style="transform-origin:214px 112px">' + tail + '</g>';
    // ---- The far foreleg, behind the chest.
    const leg = (i, sx, sy, kx, ky, fx2, fy2, far) => {
      const c = far ? '#1e6a78' : TEAL;
      let g = '<path d="M' + sx + ' ' + sy + ' Q' + f((sx + kx) / 2 + 6) + ' ' + f((sy + ky) / 2 - 4) + ' ' + kx + ' ' + ky + ' L' + fx2 + ' ' + fy2 + '" fill="none" stroke="' + INK + '" stroke-width="' + (far ? 11 : 13) + '" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<path d="M' + sx + ' ' + sy + ' Q' + f((sx + kx) / 2 + 6) + ' ' + f((sy + ky) / 2 - 4) + ' ' + kx + ' ' + ky + ' L' + fx2 + ' ' + fy2 + '" fill="none" stroke="' + c + '" stroke-width="' + (far ? 9 : 11) + '" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<path d="M' + (sx + 2) + ' ' + (sy - 3) + ' Q' + f((sx + kx) / 2 + 8) + ' ' + f((sy + ky) / 2 - 8) + ' ' + kx + ' ' + (ky - 4) + '" fill="none" stroke="#6ad0d0" stroke-width="1.6" opacity=".7"/>';
      // Fins at the fetlock, and the webbed fin for a hoof.
      const a = Math.atan2(fy2 - ky, fx2 - kx);
      g += '<path d="M' + kx + ' ' + ky + ' q' + f(-Math.sin(a) * 14 - 8) + ' ' + f(Math.cos(a) * 14 + 4) + ' ' + f(-Math.sin(a) * 10 - 16) + ' ' + f(Math.cos(a) * 10 + 14) + ' q6 -8 ' + f(14 + Math.cos(a) * 6) + ' ' + f(-6 + Math.sin(a) * 6) + ' Z" fill="url(#' + id + 'f)" stroke="' + DEEP + '" stroke-width=".7"/>';
      for (let k = -2; k <= 2; k++) { const aa = a + k * 0.32, L = 20 - Math.abs(k) * 2; g += '<path d="M' + fx2 + ' ' + fy2 + ' L' + f(fx2 + Math.cos(aa) * L) + ' ' + f(fy2 + Math.sin(aa) * L) + '" stroke="' + DEEP + '" stroke-width="1.1"/>'; }
      const web = [[fx2, fy2]]; for (let k = -2; k <= 2; k++) { const aa = a + k * 0.32, L = 20 - Math.abs(k) * 2; web.push([fx2 + Math.cos(aa) * L, fy2 + Math.sin(aa) * L]); if (k < 2) { const am = aa + 0.16; web.push([fx2 + Math.cos(am) * L * 0.78, fy2 + Math.sin(am) * L * 0.78]); } }
      g = g.replace('<path d="M' + fx2 + ' ' + fy2 + ' L', '<path d="M' + web.map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="url(#' + id + 'f)" stroke="' + DEEP + '" stroke-width=".8"/><path d="M' + fx2 + ' ' + fy2 + ' L');
      return '<g class="hcleg" style="--i:' + i + ';transform-origin:' + sx + 'px ' + sy + 'px">' + g + '</g>';
    };
    out += leg(1, 226, 128, 246, 160, 262, 178, true);
    // ---- The chest, shoulder and neck.
    const chest = pathPoints('M196 108 C206 92 226 84 244 86 C256 76 262 60 268 48 L286 58 C280 76 274 96 266 112 C262 128 250 140 232 142 C214 144 200 134 196 120 Z', 4);
    out += wash(chest, TEAL, 0.5, 1, 0.35);
    out += '<path d="M' + chest.map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="url(#' + id + 'b)" opacity=".8"/>';
    out += '<path d="M236 104 Q246 116 240 132 M252 98 Q262 110 258 126 M260 70 Q266 82 264 94" fill="none" stroke="' + DEEP + '" stroke-width="1.1" opacity=".8"/>';   // muscles
    out += '<path d="M204 104 Q220 90 244 88 Q256 78 266 52" fill="none" stroke="#8ae8e0" stroke-width="1.8" opacity=".7"/>';   // light along the crest
    out += '<path d="M214 140 Q236 146 256 130" fill="none" stroke="' + PALE + '" stroke-width="3" opacity=".7"/>';
    out += ink(brush(chest, 0.3), 1.2, 0.85);
    // ---- The mane: long translucent fins streaming back from the crest, foam at their tips.
    let mane = '';
    for (let k = 0; k < 8; k++) {
      const x0 = 262 - k * 5, y0 = 50 + k * 7, len = 58 - k * 3, pts = [];
      for (let t = 0; t <= 10; t++) { const u = t / 10; pts.push([x0 - len * u, y0 - 10 * u + Math.sin(u * Math.PI * 1.6 + k) * 7 * u]); }
      const L = pts.map(([x, y], t) => [x, y - (5 - t * 0.45)]), R = pts.map(([x, y], t) => [x, y + (5 - t * 0.45)]).reverse();
      mane += '<path d="M' + L.concat(R).map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="url(#' + id + 'f)" stroke="' + DEEP + '" stroke-width=".7" stroke-opacity=".8"/>';
      mane += '<path d="M' + pts.map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="#4ab0c0" stroke-width=".7"/>';
      for (let t = 2; t < 10; t += 2) { const [x, y] = pts[t]; mane += '<path d="M' + f(x) + ' ' + f(y) + ' l-3 -4 M' + f(x) + ' ' + f(y) + ' l-3 4" stroke="#4ab0c0" stroke-width=".5"/>'; }
      const [tx, ty] = pts[10]; mane += '<circle cx="' + f(tx) + '" cy="' + f(ty) + '" r="2.6" fill="#ffffff" opacity=".9"/><circle cx="' + f(tx - 4) + '" cy="' + f(ty + 2) + '" r="1.5" fill="#ffffff" opacity=".8"/>';
    }
    out += '<g class="hcmane" style="transform-origin:262px 56px">' + mane + '</g>';
    // ---- The head.
    const head = pathPoints('M262 46 C268 30 284 24 298 28 C310 32 320 44 330 58 C336 66 334 76 326 80 C318 84 308 80 302 78 C296 82 288 84 280 80 C270 76 264 68 262 58 Z', 3);
    out += wash(head, TEAL, 0.4, 1, 0.35) + '<path d="M' + head.map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="url(#' + id + 'b)" opacity=".7"/>';
    out += '<path d="M326 78 Q316 76 304 77" fill="none" stroke="' + INK + '" stroke-width=".9"/><path d="M272 52 Q270 66 282 76 Q294 74 296 62 Q292 50 280 48" fill="none" stroke="' + DEEP + '" stroke-width="1.1" opacity=".8"/>';   // the mouth and the round of the cheek
    out += '<path d="M278 32 Q296 26 314 40 Q324 50 330 60" fill="none" stroke="#8ae8e0" stroke-width="1.6" opacity=".75"/>';   // light down the face
    out += '<path d="M270 34 Q276 40 272 48 Q280 40 276 32" fill="#5ab8c0" stroke="' + DEEP + '" stroke-width=".6"/>';   // a forelock of fin
    out += ink(brush(head, 0.2), 1.2, 0.9);
    out += '<path d="M325 64 Q331 62 332 67 Q328 70 325 68 Z" fill="' + INK + '"/><path d="M323 61 Q328 58 333 62" fill="none" stroke="#8ae8e0" stroke-width=".8"/>';   // the flared nostril
    out += '<ellipse cx="288" cy="42" rx="4.6" ry="3.6" fill="#ffffff" stroke="' + INK + '" stroke-width=".8"/><circle cx="289" cy="42" r="2.6" fill="#1a2a4a"/><circle cx="289.4" cy="42" r="1.4" fill="' + INK + '"/><circle cx="290.2" cy="41" r=".9" fill="#ffffff"/>';
    out += '<path d="M283 39 l-2 -2 M285 38 l-1 -2.6 M287.6 37.6 l0 -2.6" stroke="' + INK + '" stroke-width=".6"/>';   // lashes
    // Fins for ears, swept back.
    for (const [x, y, c] of [[276, 30, '#5ab8c0'], [282, 28, FIN]]) out += '<path d="M' + x + ' ' + y + ' Q' + (x - 10) + ' ' + (y - 16) + ' ' + (x - 22) + ' ' + (y - 18) + ' Q' + (x - 12) + ' ' + (y - 8) + ' ' + (x - 6) + ' ' + (y + 4) + ' Z" fill="' + c + '" stroke="' + DEEP + '" stroke-width=".8"/><path d="M' + x + ' ' + y + ' L' + (x - 16) + ' ' + (y - 14) + ' M' + x + ' ' + y + ' L' + (x - 12) + ' ' + (y - 8) + '" stroke="#2a8a96" stroke-width=".5"/>';
    // The gold bridle: a noseband and cheek strap with a shell at the joint and pearls along it.
    out += '<path d="M314 42 Q314 62 318 81" fill="none" stroke="' + INK + '" stroke-width="4.2"/><path d="M314 42 Q314 62 318 81" fill="none" stroke="' + GOLD + '" stroke-width="2.8"/>';
    out += '<path d="M278 32 Q294 50 314 62" fill="none" stroke="' + INK + '" stroke-width="4.2"/><path d="M278 32 Q294 50 314 62" fill="none" stroke="' + GOLD + '" stroke-width="2.8"/>';
    for (const [x, y] of [[283, 38.4], [290, 46.6], [297, 52.6], [304, 57], [314, 50], [315, 71], [317, 77]]) out += '<circle cx="' + x + '" cy="' + y + '" r="1.3" fill="#fff8f0" stroke="#a89878" stroke-width=".3"/>';
    out += '<path d="M314 63 m-6 0 a6 6 0 0 1 12 0 Z" fill="#ffd8c8" stroke="' + INK + '" stroke-width=".7"/>';   // a scallop shell at the joint
    for (let k = -2; k <= 2; k++) out += '<path d="M314 63 L' + f(314 + Math.sin(k * 0.55) * 5.6) + ' ' + f(63 - Math.cos(k * 0.55) * 5.6) + '" stroke="#c8907a" stroke-width=".5"/>';
    // ---- The near foreleg, reaching forward.
    out += leg(0, 236, 124, 270, 138, 298, 134, false);
    // ---- Foam and droplets round it.
    for (const [x, y, r] of [[30, 190, 4], [18, 176, 2.6], [46, 196, 2], [300, 150, 3], [312, 142, 2], [290, 166, 1.8], [10, 110, 2.4], [60, 86, 1.6], [250, 190, 2.4], [214, 160, 1.8]]) out += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#ffffff" opacity=".85"/><circle cx="' + (x - r * 0.3) + '" cy="' + (y - r * 0.3) + '" r="' + (r * 0.35) + '" fill="#e8ffff"/>';
    out += '<path d="M14 200 Q30 190 44 202 Q58 192 70 204" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>';
    return out + '</svg>';
  },

  /**
   * Mythic: the lion of the zodiac, 240 by 160 units, striding right: a lion painted in the deep blue
   * of the night sky and dusted with stars, gold constellation lines joining its brightest stars, a
   * blazing mane of gold flame locks, a glowing eye, and legs (groups "sleg" with --i) that step.
   */
  storyStarLion() {
    const f = n => n.toFixed(1), id = 'sl' + Math.floor(Math.random() * 1e6), NIGHT = '#1a2a6a', GOLD = '#ffc83a';
    let out = '<svg viewBox="0 0 240 160" style="overflow:visible"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3a8a"/><stop offset="1" stop-color="#101a4a"/></linearGradient></defs>';
    const leg = (i, x, far) => { const pts = pathPoints('M' + (x - 9) + ' 92 C' + (x - 11) + ' 110 ' + (x - 6) + ' 122 ' + (x - 8) + ' 138 L' + (x - 10) + ' 146 L' + (x + 8) + ' 146 L' + (x + 6) + ' 138 C' + (x + 6) + ' 122 ' + (x + 10) + ' 108 ' + (x + 9) + ' 92 Z', 4);
      return '<g class="sleg" style="--i:' + i + ';transform-origin:' + x + 'px 94px">' + wash(pts, far ? '#101a40' : NIGHT, 0.3, 0) + '<path d="M' + pts.map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="url(#' + id + ')" opacity="' + (far ? 0.5 : 0.8) + '"/>' + ink(brush(pts, 0.2), 1, 0.8, '#8aa0ff')
        + '<path d="M' + (x - 10) + ' 146 l1 -3 M' + (x - 4) + ' 146 l.6 -3 M' + (x + 2) + ' 146 l0 -3" stroke="' + GOLD + '" stroke-width="1"/></g>'; };
    out += leg(1, 70, true) + leg(3, 170, true);
    // The tail, with a tuft of gold flame.
    out += '<path d="M40 76 Q14 70 12 96 Q10 118 24 122" fill="none" stroke="#8aa0ff" stroke-width="5.4" stroke-linecap="round"/><path d="M40 76 Q14 70 12 96 Q10 118 24 122" fill="none" stroke="' + NIGHT + '" stroke-width="3.8" stroke-linecap="round"/>';
    out += '<path d="M24 122 Q16 130 20 138 Q26 132 28 136 Q30 128 36 130 Q30 122 24 122 Z" fill="' + GOLD + '" stroke="#8a5a10" stroke-width=".6"/>';
    // The body, deep blue, dusted with stars.
    const body = pathPoints('M40 80 C44 64 70 58 100 60 C130 62 150 58 170 60 C186 62 192 74 190 90 C188 104 176 108 160 106 C130 104 100 106 72 104 C52 102 38 96 40 80 Z', 5);
    out += wash(body, NIGHT, 0.5, 1, 0.35) + '<path d="M' + body.map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="url(#' + id + ')" opacity=".85"/>';
    for (let k = 0; k < 40; k++) { const x = 48 + (k * 37) % 138, y = 64 + (k * 53) % 40; out += '<circle cx="' + x + '" cy="' + y + '" r="' + (k % 5 ? 0.6 : 1) + '" fill="#ffffff" opacity="' + (0.4 + (k % 4) * 0.15) + '"/>'; }
    out += '<path d="M48 76 Q100 62 170 64" fill="none" stroke="#6a80e0" stroke-width="1.4" opacity=".7"/>';   // starlight along the back
    out += ink(brush(body, 0.3), 1.2, 0.85, '#8aa0ff') + leg(0, 86, false) + leg(2, 182, false);
    // The mane and head, drawn a size larger about (200, 60).
    out += '<g transform="translate(200 60) scale(1.35) translate(-200 -60)">';
    // The mane: gold flame locks round the head.
    for (let k = 0; k < 16; k++) { const a = -2.6 + k / 15 * 3.6, r = 30 + (k % 2) * 6, x0 = 196, y0 = 56, tx = x0 + Math.cos(a) * r, ty = y0 + Math.sin(a) * r * 0.95;
      out += '<path d="M' + f(x0 + Math.cos(a - 0.2) * 14) + ' ' + f(y0 + Math.sin(a - 0.2) * 14) + ' Q' + f(x0 + Math.cos(a - 0.1) * r * 0.8) + ' ' + f(y0 + Math.sin(a - 0.1) * r * 0.8) + ' ' + f(tx) + ' ' + f(ty) + ' Q' + f(x0 + Math.cos(a + 0.2) * r * 0.7) + ' ' + f(y0 + Math.sin(a + 0.2) * r * 0.7) + ' ' + f(x0 + Math.cos(a + 0.2) * 14) + ' ' + f(y0 + Math.sin(a + 0.2) * 14) + ' Z" fill="' + (k % 3 ? GOLD : '#ff9a18') + '" stroke="#8a5a10" stroke-width=".6"/>'; }
    // The head.
    const head = pathPoints('M184 44 C190 34 206 32 216 38 C224 42 230 50 232 58 C232 66 226 72 216 74 C206 76 194 72 188 64 C182 58 180 50 184 44 Z', 3);
    out += wash(head, NIGHT, 0.3, 1, 0.35) + '<path d="M' + head.map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="url(#' + id + ')" opacity=".85"/>' + ink(brush(head, 0.2), 1.1, 0.9, '#8aa0ff');
    out += '<path d="M222 60 Q228 64 232 60 M226 66 Q222 70 216 68" fill="none" stroke="#8aa0ff" stroke-width=".9"/><path d="M228 56 L232 58 L230 60 Z" fill="#8aa0ff"/>';   // the muzzle and nose
    out += '<circle cx="212" cy="50" r="5" fill="rgba(255, 220, 120, .35)"/><ellipse cx="212" cy="50" rx="3" ry="2" fill="#fff6c8"/><circle cx="212.6" cy="50" r="1" fill="#1a1a3a"/>';
    out += '<path d="M192 38 Q194 30 200 32 Q198 38 194 40 Z" fill="' + NIGHT + '" stroke="#8aa0ff" stroke-width=".8"/>';   // the ear, through the mane
    out += '</g>';
    // The constellation: gold lines joining its brightest stars.
    const S = [[216.2, 46.5], [194.6, 68.1], [170, 64], [130, 62], [92, 66], [58, 74], [40, 80], [86, 100], [176, 102], [24, 122]];
    out += '<path d="M' + [0, 1, 2, 3, 4, 5, 6].map(i => S[i].join(' ')).join(' L') + ' M92 66 L86 100 M170 64 L176 102 M40 80 L24 122" fill="none" stroke="' + GOLD + '" stroke-width=".9" stroke-dasharray="2.4 1.6" opacity=".9"/>';
    for (const [x, y] of S) out += '<circle cx="' + x + '" cy="' + y + '" r="4" fill="rgba(255, 230, 150, .35)"/><path d="M' + x + ' ' + (y - 3.4) + ' L' + (x + 0.8) + ' ' + (y - 0.8) + ' L' + (x + 3.4) + ' ' + y + ' L' + (x + 0.8) + ' ' + (y + 0.8) + ' L' + x + ' ' + (y + 3.4) + ' L' + (x - 0.8) + ' ' + (y + 0.8) + ' L' + (x - 3.4) + ' ' + y + ' L' + (x - 0.8) + ' ' + (y - 0.8) + ' Z" fill="#fffbe8"/>';
    return out + '</svg>';
  },

  /**
   * Mythic: Pegasus, painted, 320 by 220 units, galloping left through the sky: a white horse shaded
   * in moonlight blue, two great feathered wings raised (groups "pgwf", behind, and "pgwn"), legs
   * (groups "pgleg" with --i) reaching and pushing, and a mane and tail of flowing starlight.
   */
  storyPegasusDrawn() {
    const f = n => n.toFixed(1), deg = Math.PI / 180, WHITE = '#fbfbff', SHADE = '#c8d0ec';
    const feather = (bx, by, len, wid, ang, fill) => {
      const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, L = [], R = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, w = wid * Math.min(1, t * 3 + 0.35) * (t > 0.72 ? Math.sqrt(Math.max(0, 1 - ((t - 0.72) / 0.28) ** 2)) : 1) * 0.5 + 0.4;
        L.push([bx + dx * len * t + nx * w, by + dy * len * t + ny * w]); R.unshift([bx + dx * len * t - nx * w, by + dy * len * t - ny * w]); }
      return wash(L.concat(R), fill, 0.5, 0) + '<path d="M' + L.slice(3, 9).map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="#f0c870" stroke-width=".9" opacity=".85"/>'
        + '<path d="M' + f(bx) + ' ' + f(by) + ' L' + f(bx + dx * len * 0.9) + ' ' + f(by + dy * len * 0.9) + '" stroke="#b8c0e0" stroke-width=".7"/>' + ink(brush(L.concat(R), 0.3), 0.8, 0.6, '#5a5a8a');
    };
    const wing = (sx, sy, a0, a1, k, fill) => { let g = '';
      for (const [n, r0, l0, l1, w] of [[11, 24, 70, 96, 12], [9, 12, 46, 56, 13], [8, 3, 24, 30, 13]]) for (let i = n - 1; i >= 0; i--) {
        const u = i / (n - 1), a = (a0 + (a1 - a0) * u) * deg, len = (l0 + (l1 - l0) * Math.sin(u * Math.PI * 0.85)) * k;
        g += feather(sx + Math.cos(a) * r0 * k, sy + Math.sin(a) * r0 * k, len, w * k, a, fill); }
      return g; };
    let out = '<svg viewBox="0 0 320 220" style="overflow:visible">';
    out += '<g class="pgwf" style="transform-origin:170px 100px">' + wing(170, 100, 262, 330, 0.9, '#dde2f4') + '</g>';
    // The starlight tail, streaming back.
    let tail = '';
    for (let k = 0; k < 7; k++) { const pts = []; for (let t = 0; t <= 10; t++) { const u = t / 10; pts.push([232 + u * 76, 108 + u * (26 + k * 6) + Math.sin(u * Math.PI * 1.5 + k) * 6]); }
      tail += '<path d="M' + pts.map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="' + (k % 2 ? '#e8ecff' : '#fff2c8') + '" stroke-width="' + (4 - k * 0.35) + '" stroke-linecap="round" opacity=".9"/>'; }
    for (let k = 0; k < 8; k++) tail += '<circle cx="' + (270 + k * 6) + '" cy="' + (126 + (k * 13) % 30) + '" r="1.2" fill="#ffe08a"/>';
    out += tail;
    // The legs: far pair first.
    const leg = (i, hx, hy, kx, ky, fx2, fy2, far) => '<g class="pgleg" style="--i:' + i + ';transform-origin:' + hx + 'px ' + hy + 'px"><path d="M' + hx + ' ' + hy + ' L' + kx + ' ' + ky + ' L' + fx2 + ' ' + fy2 + '" fill="none" stroke="#5a5a8a" stroke-width="' + (far ? 9 : 10.4) + '" stroke-linecap="round" stroke-linejoin="round"/><path d="M' + hx + ' ' + hy + ' L' + kx + ' ' + ky + ' L' + fx2 + ' ' + fy2 + '" fill="none" stroke="' + (far ? SHADE : WHITE) + '" stroke-width="' + (far ? 7.4 : 8.6) + '" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M' + f(fx2 - 4) + ' ' + f(fy2 - 1) + ' L' + f(fx2 + 4) + ' ' + f(fy2 + 1) + ' L' + f(fx2 + 3) + ' ' + f(fy2 + 5) + ' L' + f(fx2 - 5) + ' ' + f(fy2 + 4) + ' Z" fill="#c8a040" stroke="' + INK + '" stroke-width=".6"/></g>';   // a gold hoof
    out += leg(1, 124, 120, 92, 140, 70, 150, true) + leg(3, 222, 118, 250, 146, 276, 158, true);
    // The body.
    const body = pathPoints('M112 104 C118 86 150 80 190 82 C216 84 236 90 240 106 C244 124 228 134 200 134 C170 136 140 136 122 130 C110 124 108 114 112 104 Z', 5);
    out += wash(body, WHITE, 0.4, 1, 0.35) + wash([[120, 124], [160, 132], [210, 132], [236, 118], [230, 128], [200, 136], [150, 136], [122, 130]], SHADE, 0.4, 0);
    out += '<path d="M130 100 Q150 110 146 126 M206 96 Q220 108 214 126" fill="none" stroke="' + SHADE + '" stroke-width="1.2"/>' + ink(brush(body, 0.3), 1.2, 0.8, '#5a5a8a');
    // The neck and head, thrown forward.
    const neck = pathPoints('M150 88 C138 70 118 52 100 44 L94 40 C84 40 72 48 62 58 C56 64 54 72 58 76 C64 80 72 78 80 74 C86 72 92 74 98 80 C106 92 114 106 122 118 Z', 4);
    out += wash(neck, WHITE, 0.4, 1, 0.35) + '<path d="M120 114 C110 100 104 90 98 82" fill="none" stroke="' + SHADE + '" stroke-width="3" opacity=".8"/><path d="M74 66 Q80 58 88 62" fill="none" stroke="' + SHADE + '" stroke-width="1.4"/>' + ink(brush(neck, 0.3), 1.1, 0.85, '#5a5a8a');
    out += '<path d="M60 66 Q57 70 61 72" fill="none" stroke="#5a5a8a" stroke-width="1"/><path d="M58 75 Q64 76 70 74" fill="none" stroke="#5a5a8a" stroke-width=".8"/>';   // the nostril and mouth
    out += '<ellipse cx="80" cy="52" rx="2.8" ry="2.1" fill="#2a2a5a"/><circle cx="80.6" cy="51.4" r=".8" fill="#fff"/><path d="M77 49.6 Q80 47.6 83 49.6" fill="none" stroke="#5a5a8a" stroke-width=".7"/>';
    out += '<path d="M90 42 L96 28 L100 44 Z" fill="' + WHITE + '" stroke="#5a5a8a" stroke-width=".9"/>';   // the ear
    // The starlight mane, streaming back along the neck.
    for (let k = 0; k < 8; k++) { const x0 = 100 + k * 6, y0 = 44 + k * 6, pts = []; for (let t = 0; t <= 8; t++) { const u = t / 8; pts.push([x0 + u * 46, y0 - 10 * u + Math.sin(u * Math.PI * 1.4 + k) * 5]); }
      out += '<path d="M' + pts.map(p => p.map(f).join(' ')).join(' L') + '" fill="none" stroke="' + (k % 2 ? '#e8ecff' : '#fff2c8') + '" stroke-width="' + (4 - k * 0.3) + '" stroke-linecap="round"/>'; }
    for (const [x, y] of [[140, 38], [150, 54], [136, 66], [158, 44]]) out += '<path d="M' + x + ' ' + (y - 3) + ' L' + (x + 0.7) + ' ' + (y - 0.7) + ' L' + (x + 3) + ' ' + y + ' L' + (x + 0.7) + ' ' + (y + 0.7) + ' L' + x + ' ' + (y + 3) + ' L' + (x - 0.7) + ' ' + (y + 0.7) + ' L' + (x - 3) + ' ' + y + ' L' + (x - 0.7) + ' ' + (y - 0.7) + ' Z" fill="#ffe08a"/>';
    // The near legs: a foreleg reaching forward, a hind leg pushing back.
    out += leg(0, 130, 124, 100, 132, 82, 118, false) + leg(2, 230, 120, 258, 136, 290, 136, false);
    out += '<g class="pgwn" style="transform-origin:160px 98px">' + wing(160, 98, 250, 320, 1.05, WHITE) + '</g>';
    return out + '</svg>';
  },

  /** Mythic: a halo of gold, 200 by 50 units, seen a little from above: a ring with an engraved band, set with little gems, shining. */
  storyHalo() {
    const id = 'ha' + Math.floor(Math.random() * 1e6);
    let out = '<svg viewBox="0 0 200 50" style="overflow:visible"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8801a"/><stop offset=".3" stop-color="#ffe08a"/><stop offset=".5" stop-color="#fffbe0"/><stop offset=".7" stop-color="#ffd24a"/><stop offset="1" stop-color="#a8701a"/></linearGradient></defs>';
    out += '<ellipse cx="100" cy="25" rx="94" ry="19" fill="none" stroke="#fff6c8" stroke-width="16" opacity=".25"/>';
    out += '<ellipse cx="100" cy="25" rx="92" ry="18" fill="none" stroke="' + INK + '" stroke-width="9.4"/><ellipse cx="100" cy="25" rx="92" ry="18" fill="none" stroke="url(#' + id + ')" stroke-width="7.6"/>';
    out += '<ellipse cx="100" cy="25" rx="92" ry="18" fill="none" stroke="#a8701a" stroke-width="1" stroke-dasharray="1.4 3"/>';   // the engraved band
    for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * Math.PI, x = 100 + Math.cos(a) * 92, y = 25 + Math.sin(a) * 18; out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.8" fill="' + ['#4a8aff', '#ff4a6a', '#4aff9a'][k % 3] + '" stroke="' + INK + '" stroke-width=".4"/>'; }
    out += '<path d="M30 14 Q100 2 170 14" fill="none" stroke="#fff" stroke-width="1.4" opacity=".7"/>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a humpback whale of starlight, 420 by 180 units, swimming left: a body shaded from
   * deep indigo on the back to a pale glowing belly, throat pleats, knobbly tubercles on the head,
   * long scalloped flippers (the near one, group "lwfin", rows), a small dorsal hump, a glowing eye,
   * a dusting of stars with faint constellation lines, and tail flukes (group "lwtail") that beat.
   */
  storyLightWhaleDrawn() {
    const f = n => n.toFixed(1), id = 'lw' + Math.floor(Math.random() * 1e6), LINE = '#d8e0ff';
    const P = pts => 'M' + pts.map(p => p.map(f).join(' ')).join(' L') + ' Z';
    let out = '<svg viewBox="0 0 420 180" style="overflow:visible"><defs>'
      + '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2a78"/><stop offset=".45" stop-color="#5a62c0"/><stop offset=".75" stop-color="#a8b4f0"/><stop offset="1" stop-color="#e8eeff"/></linearGradient>'
      + '<linearGradient id="' + id + 'f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef2ff"/><stop offset="1" stop-color="#8a96e0"/></linearGradient>'
      + '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="rgba(190, 200, 255, .45)"/><stop offset="1" stop-color="rgba(190, 200, 255, 0)"/></radialGradient></defs>';
    out += '<ellipse cx="190" cy="92" rx="230" ry="90" fill="url(#' + id + 'g)"/>';   // its glow
    // The far flipper, behind the body.
    const farFin = pathPoints('M104 120 C120 134 146 150 178 162 C186 164 188 158 182 154 C160 140 138 126 122 114 Z', 3);
    out += '<path d="' + P(farFin) + '" fill="#4a52a8" opacity=".9"/>' + ink(brush(farFin, 0.2), 0.9, 0.7, LINE);
    // The tail flukes, beating about the narrow of the tail.
    const fluke = pathPoints('M336 88 C350 82 362 68 374 52 C382 42 398 40 410 44 C400 52 392 64 388 76 C386 84 382 88 374 91 C382 95 388 102 392 114 C396 124 404 132 412 136 C398 140 382 136 374 126 C362 112 350 100 336 95 Z', 3);
    out += '<g class="lwtail" style="transform-origin:334px 91px"><path d="' + P(fluke) + '" fill="url(#' + id + 'b)"/>'
      + '<path d="M344 90 Q370 80 396 50 M344 92 Q372 104 400 132" fill="none" stroke="#c8d0ff" stroke-width="1" opacity=".6"/>' + ink(brush(fluke, 0.2), 1.1, 0.85, LINE) + '</g>';
    // The body.
    const body = pathPoints('M28 98 C32 72 68 54 120 50 C180 46 250 58 300 76 C318 82 330 86 340 89 L340 95 C330 98 318 102 300 108 C250 122 180 134 120 133 C80 132 46 124 34 114 C27 108 26 102 28 98 Z', 4);
    out += '<path d="' + P(body) + '" fill="url(#' + id + 'b)"/>';
    // Throat pleats, running back from the chin along the pale belly.
    for (let k = 0; k < 7; k++) { const y0 = 110 + k * 3.2; out += '<path d="M' + (44 + k * 4) + ' ' + f(y0) + ' C100 ' + f(y0 + 6 + k) + ' 150 ' + f(y0 + 6 + k * 0.6) + ' ' + (190 - k * 6) + ' ' + f(y0 + 2) + '" fill="none" stroke="#7a86d0" stroke-width=".8" opacity=".65"/>'; }
    // The mouth line, the eye and the knobbly tubercles on the head.
    out += '<path d="M28 100 C50 104 80 110 110 110" fill="none" stroke="#1c1a50" stroke-width="1.4"/>';
    out += '<circle cx="96" cy="100" r="7" fill="rgba(255, 246, 200, .35)"/><ellipse cx="96" cy="100" rx="3.2" ry="2.4" fill="#fff6d0"/><circle cx="95.4" cy="100" r="1.1" fill="#1c1a50"/>';
    for (let k = 0; k < 9; k++) { const x = 36 + k * 8, y = 88 - Math.sin(k / 8 * 2.2) * 16 + (k % 2) * 3; out += '<circle cx="' + x + '" cy="' + f(y) + '" r="1.6" fill="#8a94e0" stroke="' + LINE + '" stroke-width=".5"/>'; }
    // The dorsal hump and the starlight along the back.
    out += '<path d="M262 61 Q270 50 280 58 Q284 64 288 66" fill="#3a3a90" stroke="' + LINE + '" stroke-width="1"/>';
    out += '<path d="M44 80 C90 58 180 50 300 80" fill="none" stroke="#9aa8ff" stroke-width="1.6" opacity=".55"/>';
    // Stars, some of them joined by faint constellation lines.
    for (let k = 0; k < 60; k++) { const x = 50 + (k * 47) % 280, y = 62 + (k * 29) % 56; if (y > 58 + (x < 120 ? 18 - (x - 50) * 0.2 : 0)) out += '<circle cx="' + x + '" cy="' + y + '" r="' + (k % 6 ? 0.6 : 1.1) + '" fill="#fff" opacity="' + (0.45 + (k % 4) * 0.14) + '"/>'; }
    const S = [[130, 64], [170, 70], [212, 66], [250, 76], [290, 84]];
    out += '<path d="M' + S.map(p => p.join(' ')).join(' L') + '" fill="none" stroke="#fff3c8" stroke-width=".7" stroke-dasharray="2 2" opacity=".7"/>';
    for (const [x, y] of S) out += '<circle cx="' + x + '" cy="' + y + '" r="3.4" fill="rgba(255, 240, 190, .3)"/><circle cx="' + x + '" cy="' + y + '" r="1.3" fill="#fffbe8"/>';
    out += ink(brush(body, 0.25), 1.3, 0.9, LINE);
    // The near flipper: long and pale, its leading edge scalloped with knobs.
    let fin = '<path d="M112 116 C130 132 164 152 206 170 C216 174 222 166 212 160 C186 142 156 124 134 110 Z" fill="url(#' + id + 'f)"/>';
    for (let k = 0; k < 6; k++) { const u = k / 6, x = 118 + u * 88, y = 122 + u * 44 + 2; fin += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="2.4" fill="#eef2ff" stroke="' + LINE + '" stroke-width=".5"/>'; }
    fin += '<path d="M130 120 C160 138 184 152 208 164" fill="none" stroke="#8a96e0" stroke-width=".8"/>' + ink('M112 116 C130 132 164 152 206 170 C216 174 222 166 212 160 C186 142 156 124 134 110', 1, 0.85, LINE);
    out += '<g class="lwfin" style="transform-origin:122px 114px">' + fin + '</g>';
    return out + '</svg>';
  },

  /**
   * Transcendent: the world tree of light, 600 by 700 units, its foot at (300, 700): roots spreading
   * over the ground, a trunk of pale glowing wood with a bright core and twisting grain, boughs that
   * fork six times, and clusters of luminous leaves (groups "wtleaf" with --i) at the tips. The same
   * tree every time (a fixed seed), so ART.WORLD_TREE_TIPS can give where its bough tips are, lowest
   * first, in its own units.
   */
  storyWorldTree() {
    return worldTree().svg;
  },
  get WORLD_TREE_TIPS() { return worldTree().tips; },

  /**
   * Transcendent: the head of a dragon of light, 90 by 60 units, facing right, to lead a chain of light:
   * a long snout with an open jaw and fangs, a glowing pearl eye, branching antlers, a flowing mane
   * and long whiskers, in gold and pale blue light.
   */
  storyLightDragonHead() {
    const f = n => n.toFixed(1), id = 'ld' + Math.floor(Math.random() * 1e6), LINE = '#fff3c8';
    let out = '<svg viewBox="0 0 90 60" style="overflow:visible"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b0"/><stop offset=".6" stop-color="#ffd27a"/><stop offset="1" stop-color="#bfefff"/></linearGradient></defs>';
    // The mane, streaming back.
    for (let k = 0; k < 6; k++) { const y0 = 16 + k * 4.4, tx = 4 - k * 3, ty = y0 - 10 + k * 4, wv = k % 2 ? 5 : -5;
      out += '<path d="M32 ' + f(y0) + ' C' + 22 + ' ' + f(y0 - 4 + wv) + ' ' + f(tx + 14) + ' ' + f(ty - wv) + ' ' + f(tx) + ' ' + f(ty) + ' C' + f(tx + 12) + ' ' + f(ty + 4 - wv) + ' ' + 20 + ' ' + f(y0 + 4 + wv * 0.4) + ' 30 ' + f(y0 + 4) + ' Z" fill="' + (k % 2 ? '#9ad8ff' : '#d8f4ff') + '" opacity=".8" stroke="#ffffff" stroke-width=".4"/>'; }
    // The antlers.
    out += '<path d="M34 16 Q30 6 22 2 M28 8 Q24 10 20 10 M38 15 Q38 4 32 -2 M36 6 Q40 2 42 -2" fill="none" stroke="#ffe08a" stroke-width="2.2" stroke-linecap="round"/>';
    // The lower jaw, open.
    out += '<path d="M40 36 C52 40 66 42 80 40 C82 42 80 46 76 46 C62 48 48 46 38 42 Z" fill="#f0c860" stroke="' + LINE + '" stroke-width=".8"/>';
    out += '<path d="M48 40 l2 -4 l2 4 M60 42 l2 -4 l2 4 M72 41 l1.6 -3.4 l1.6 3.4" fill="#fff" stroke="#fff" stroke-width=".6"/>';   // fangs
    // The head and snout.
    out += '<path d="M28 20 C34 12 46 12 56 18 C66 22 78 24 86 28 C90 30 88 36 82 36 C70 36 58 34 48 36 C40 38 32 36 28 30 Z" fill="url(#' + id + ')" stroke="' + LINE + '" stroke-width="1"/>';
    out += '<path d="M40 18 Q46 14 54 20 Q48 20 42 22 Z" fill="#ffb03b"/>';   // the brow
    out += '<circle cx="48" cy="22" r="4.6" fill="rgba(255, 255, 255, .45)"/><circle cx="48" cy="22" r="2.4" fill="#fff"/><circle cx="48.6" cy="22" r="1" fill="#1a2a5a"/>';
    out += '<path d="M82 30 q2 -1 3 1" fill="none" stroke="#8a5a10" stroke-width=".8"/>';   // the nostril
    out += '<path d="M60 26 Q70 28 80 28 M58 30 Q68 32 78 32" fill="none" stroke="#ffffff" stroke-width=".6" opacity=".8"/>';
    // Long whiskers trailing from the snout.
    out += '<path d="M84 34 Q70 50 52 52 Q40 53 30 60 M80 28 Q74 14 62 8 Q54 4 48 6" fill="none" stroke="#fff6d8" stroke-width="1.3" stroke-linecap="round"/>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a lotus of light, 300 by 160 units, its base at (150, 124): pink petals glowing
   * white at their tips in three rings (groups "lpet" with --i, which open from the middle out), a
   * gold seed pod with glowing seeds and stamens, resting on two round leaves and a ripple of light.
   */
  storyLotus() {
    const f = n => n.toFixed(1), id = 'lo' + Math.floor(Math.random() * 1e6);
    let out = '<svg viewBox="0 0 300 160" style="overflow:visible"><defs>'
      + '<linearGradient id="' + id + 'p" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#c8489a"/><stop offset=".6" stop-color="#ff8ac8"/><stop offset="1" stop-color="#ffe0f2"/></linearGradient>'
      + '<linearGradient id="' + id + 'q" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#9a3a88"/><stop offset="1" stop-color="#f0a8d8"/></linearGradient>'
      + '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="rgba(255, 220, 245, .6)"/><stop offset="1" stop-color="rgba(255, 220, 245, 0)"/></radialGradient></defs>';
    out += '<ellipse cx="150" cy="110" rx="160" ry="70" fill="url(#' + id + 'g)"/>';
    // The ripple of light and the two round leaves.
    out += '<ellipse cx="150" cy="134" rx="146" ry="16" fill="none" stroke="#e8d8ff" stroke-width="1.2" opacity=".6"/><ellipse cx="150" cy="134" rx="118" ry="11" fill="none" stroke="#ffffff" stroke-width=".8" opacity=".5"/>';
    // Each leaf a round pad seen from the side, with a notch cut to its middle and veins.
    for (const [cx, s] of [[52, 1], [248, -1]]) out += '<path d="M' + cx + ' 136 L' + (cx + s * 36) + ' 131 A38 10 0 1 ' + (s > 0 ? 0 : 1) + ' ' + (cx + s * 36) + ' 139 Z" fill="#3a9a80" fill-opacity=".85" stroke="#bff0e0" stroke-width="1"/><path d="M' + cx + ' 136 L' + (cx - s * 30) + ' 133 M' + cx + ' 136 L' + (cx - s * 24) + ' 143 M' + cx + ' 136 L' + cx + ' 145" stroke="#bff0e0" stroke-width=".7" opacity=".7"/>';
    // A petal: pointed, from the base at angle a (0 = straight up), L long.
    const petal = (a, L, wid, fill, i, tilt = 0.62) => {
      const s = Math.sin(a), co = Math.cos(a), pts = [];
      for (let k = 0; k <= 12; k++) { const u = k / 12, w = wid * Math.sin(Math.PI * Math.pow(u, 0.8)) * (1 - 0.15 * u); pts.push([u * L, w]); }
      const side = pts.concat(pts.slice().reverse().map(([u, w]) => [u, -w]));
      const map = ([u, w]) => [150 + u * s + w * co, 124 + (-u * co + w * s) * tilt];
      const P = side.map(map), mid = [map([0, 0]), map([L * 0.85, 0])];
      return '<g class="lpet" style="--i:' + i + ';transform-origin:150px 124px"><path d="M' + P.map(p => p.map(f).join(' ')).join(' L') + ' Z" fill="url(#' + fill + ')" stroke="#fff0fa" stroke-width=".9"/>'
        + '<path d="M' + mid.map(p => p.map(f).join(' ')).join(' L') + '" stroke="#ffffff" stroke-width=".7" opacity=".7"/></g>'; };
    // Back ring (seen behind the pod), then the pod, then the side and front rings.
    let i = 0;
    for (const a of [-0.62, -0.21, 0.21, 0.62]) out += petal(a, 96, 22, id + 'q', i++);
    out += '<path d="M128 90 Q150 80 172 90 L168 102 Q150 108 132 102 Z" fill="#f0c040" stroke="#fff3c8" stroke-width="1"/>';
    for (let k = 0; k < 7; k++) out += '<circle cx="' + (136 + k * 4.6) + '" cy="' + f(92 - Math.sin(k / 6 * Math.PI) * 4) + '" r="1.6" fill="#fff8d0"/>';   // the seeds
    for (let k = 0; k < 14; k++) { const x = 128 + k * 3.3; out += '<path d="M' + f(x) + ' 102 Q' + f(x + (k - 7) * 0.6) + ' 94 ' + f(x + (k - 7) * 1.1) + ' 88" stroke="#ffe08a" stroke-width=".8" fill="none"/><circle cx="' + f(x + (k - 7) * 1.1) + '" cy="88" r=".9" fill="#fff3a0"/>'; }
    for (const a of [-1.3, -0.98, 0.98, 1.3]) out += petal(a, 80, 22, id + 'p', i++);
    for (const a of [-0.66, -0.34, 0, 0.34, 0.66]) out += petal(a, 74, 24, id + 'p', i++, 0.55);
    return out + '</svg>';
  },

  /**
   * Transcendent: a mandala of light, 400 by 400 units about (200, 200), in three rings that turn
   * (groups "mdl1", "mdl2", "mdl3"): 24 lavender outer petals and a ring of gold beads; twelve pointed
   * pink-and-cyan petals; a twelve-pointed star with an eight-petalled flower and a jewel at its heart.
   */
  storyMandala() {
    const f = n => n.toFixed(1), C = 200, T = Math.PI * 2;
    const petalRing = (n, r0, r1, wid, fill, line, off = 0) => { let g = '';
      for (let k = 0; k < n; k++) { const a = off + k / n * T, ca = Math.cos(a), sa = Math.sin(a), b = wid / r1;
        const p = (r, d) => f(C + Math.cos(a + d) * r) + ' ' + f(C + Math.sin(a + d) * r);
        g += '<path d="M' + p(r0, 0) + ' Q' + p((r0 + r1) / 2, b * 2) + ' ' + p(r1, 0) + ' Q' + p((r0 + r1) / 2, -b * 2) + ' ' + p(r0, 0) + ' Z" fill="' + fill + '" stroke="' + line + '" stroke-width=".9"/>'
          + '<path d="M' + p(r0 + 4, 0) + ' L' + p(r1 - 6, 0) + '" stroke="' + line + '" stroke-width=".5" opacity=".7"/>'; }
      return g; };
    let out = '<svg viewBox="0 0 400 400" style="overflow:visible">';
    // Ring 1: the outer petals and the gold beads.
    let g1 = '<circle cx="200" cy="200" r="196" fill="none" stroke="#e8dcff" stroke-width="1" opacity=".6"/>' + petalRing(24, 140, 194, 16, 'rgba(200, 180, 255, .35)', '#efe6ff');
    for (let k = 0; k < 48; k++) { const a = k / 48 * T; g1 += '<circle cx="' + f(C + Math.cos(a) * 134) + '" cy="' + f(C + Math.sin(a) * 134) + '" r="' + (k % 2 ? 1.6 : 2.8) + '" fill="#ffe08a"/>'; }
    g1 += '<circle cx="200" cy="200" r="128" fill="none" stroke="#ffe08a" stroke-width="1.2" opacity=".8"/>';
    out += '<g class="mdl1" style="transform-origin:200px 200px">' + g1 + '</g>';
    // Ring 2: twelve pointed petals, pink over cyan.
    let g2 = petalRing(12, 60, 126, 20, 'rgba(150, 230, 255, .32)', '#d8f8ff', T / 24) + petalRing(12, 56, 118, 16, 'rgba(255, 180, 230, .4)', '#ffe6f6');
    g2 += '<circle cx="200" cy="200" r="60" fill="none" stroke="#fff3c8" stroke-width="1.2"/>';
    out += '<g class="mdl2" style="transform-origin:200px 200px">' + g2 + '</g>';
    // Ring 3: the star, the flower and the jewel.
    let star = '';
    for (let k = 0; k < 12; k++) { const a0 = k / 12 * T, a1 = (k + 5) / 12 * T; star += (k ? ' L' : 'M') + f(C + Math.cos(a0) * 56) + ' ' + f(C + Math.sin(a0) * 56) + ' L' + f(C + Math.cos(a1) * 56) + ' ' + f(C + Math.sin(a1) * 56); }
    let g3 = '<path d="' + star + '" fill="none" stroke="#bfefff" stroke-width="1.3"/>' + petalRing(8, 8, 38, 10, 'rgba(255, 243, 200, .55)', '#fff8e0');
    g3 += '<circle cx="200" cy="200" r="11" fill="rgba(255, 255, 255, .35)"/><path d="M200 191 L208 200 L200 209 L192 200 Z" fill="#c8b4ff" stroke="#fff" stroke-width="1"/><circle cx="200" cy="200" r="2.6" fill="#fff"/>';
    out += '<g class="mdl3" style="transform-origin:200px 200px">' + g3 + '</g>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a ring of light, 300 by 300 units about (150, 150): a band of gold light edged in
   * white, set with jewels in the colours of the tiers and carved with runes, a rim of short rays
   * (group "lrrays") and an inner ring of lavender light (group "lrspin") that turns.
   */
  storyLightRing(colours) {
    const f = n => n.toFixed(1), C = 150, T = Math.PI * 2, cols = colours && colours.length ? colours : ['#ff8aa8', '#ffe08a', '#8af0c8', '#8ad0ff', '#c8a0ff'];
    let out = '<svg viewBox="0 0 300 300" style="overflow:visible">';
    let rays = '';
    for (let k = 0; k < 48; k++) { const a = k / 48 * T, r0 = 134, r1 = 134 + (k % 2 ? 8 : 16); rays += '<path d="M' + f(C + Math.cos(a) * r0) + ' ' + f(C + Math.sin(a) * r0) + ' L' + f(C + Math.cos(a) * r1) + ' ' + f(C + Math.sin(a) * r1) + '" stroke="#fff3c8" stroke-width="' + (k % 2 ? 1 : 1.8) + '" stroke-linecap="round" opacity=".8"/>'; }
    out += '<g class="lrrays" style="transform-origin:150px 150px">' + rays + '</g>';
    // The gold band.
    out += '<circle cx="150" cy="150" r="120" fill="none" stroke="rgba(255, 210, 110, .55)" stroke-width="22"/><circle cx="150" cy="150" r="131" fill="none" stroke="#fff8e0" stroke-width="1.4"/><circle cx="150" cy="150" r="109" fill="none" stroke="#fff8e0" stroke-width="1.4"/>';
    // Runes round the band, between the jewels.
    const R = ['M-3 -4 L3 4 M3 -4 L-3 4', 'M0 -5 L0 5 M0 -1 L4 -4', 'M-3 5 L0 -5 L3 5', 'M-3 -4 L3 -4 L-3 4 L3 4', 'M0 -5 L0 5 M-3 0 L3 0', 'M-3 -5 L-3 5 L3 0 Z'];
    for (let k = 0; k < 24; k++) { const a = (k + 0.5) / 24 * T; if (k % 3 === 0) continue;
      out += '<path d="' + R[k % R.length] + '" transform="translate(' + f(C + Math.cos(a) * 120) + ' ' + f(C + Math.sin(a) * 120) + ') rotate(' + f(a * 180 / Math.PI + 90) + ')" fill="none" stroke="#fffbe8" stroke-width="1.2"/>'; }
    for (let k = 0; k < 8; k++) { const a = k / 8 * T + T / 48, x = C + Math.cos(a) * 120, y = C + Math.sin(a) * 120, col = cols[k % cols.length];
      out += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="10" fill="' + col + '" fill-opacity=".35"/><path d="M' + f(x) + ' ' + f(y - 6.5) + ' L' + f(x + 5.5) + ' ' + f(y) + ' L' + f(x) + ' ' + f(y + 6.5) + ' L' + f(x - 5.5) + ' ' + f(y) + ' Z" fill="' + col + '" stroke="#fff" stroke-width="1"/><circle cx="' + f(x - 1.4) + '" cy="' + f(y - 2) + '" r="1.2" fill="#fff"/>'; }
    // The inner ring of lavender light, turning.
    let inner = '<circle cx="150" cy="150" r="98" fill="none" stroke="#c8b4ff" stroke-width="1.6" stroke-dasharray="10 5 2 5"/>';
    for (let k = 0; k < 12; k++) { const a = k / 12 * T; inner += '<circle cx="' + f(C + Math.cos(a) * 98) + '" cy="' + f(C + Math.sin(a) * 98) + '" r="2" fill="#efe6ff"/>'; }
    out += '<g class="lrspin" style="transform-origin:150px 150px">' + inner + '</g>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a spirit stag of light, 220 by 240 units, standing facing right: a slender body of
   * pale glowing blue with a bright core and spots of light, a raised head with a glowing eye, great
   * branching antlers hung with lights (in the colours given, or gold) that twinkle (class "dlight"),
   * and legs (groups "sdleg" with --i) that step while it walks.
   */
  storySpiritDeerDrawn(colours) {
    const f = n => n.toFixed(1), id = 'sd' + Math.floor(Math.random() * 1e6), LINE = '#e8f8ff', cols = colours && colours.length ? colours : ['#ffe08a', '#fff3c8'];
    const P = pts => 'M' + pts.map(p => p.map(f).join(' ')).join(' L') + ' Z';
    let out = '<svg viewBox="0 0 220 240" style="overflow:visible"><defs>'
      + '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfeeff"/><stop offset=".6" stop-color="#8ac8f0"/><stop offset="1" stop-color="#e8f8ff"/></linearGradient>'
      + '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="rgba(200, 240, 255, .55)"/><stop offset="1" stop-color="rgba(200, 240, 255, 0)"/></radialGradient></defs>';
    out += '<ellipse cx="110" cy="130" rx="120" ry="110" fill="url(#' + id + 'g)"/>';
    // A leg: hip, knee, hock and hoof.
    // A leg: a thigh that tapers from 20 units to a slim shank, drawn round the joints.
    const leg = (i, hx, hy, pts, far) => { const J = [[hx, hy - 8], ...pts], W = [22, 9, 5.4, 4.4].slice(0, J.length), L = [], R = [];
      J.forEach(([x, y], k) => { const [ax, ay] = J[Math.max(0, k - 1)], [bx, by] = J[Math.min(J.length - 1, k + 1)], d = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / d, ny = (bx - ax) / d, w = (W[k] ?? 4.4) / 2;
        L.push([x + nx * w, y + ny * w]); R.unshift([x - nx * w, y - ny * w]); });
      const d = P(L.concat(R));
      return '<g class="sdleg" style="--i:' + i + ';transform-origin:' + hx + 'px ' + hy + 'px"><path d="' + d + '" fill="' + (far ? '#6aa8d8' : 'url(#' + id + ')') + '" stroke="' + LINE + '" stroke-width="1" stroke-linejoin="round" opacity="' + (far ? 0.8 : 1) + '"/>'
        + (() => { const [x, y] = pts[pts.length - 1]; return '<path d="M' + (x - 3) + ' ' + (y - 2) + ' L' + (x + 4) + ' ' + (y - 2) + ' L' + (x + 5) + ' ' + (y + 3) + ' L' + (x - 3) + ' ' + (y + 3) + ' Z" fill="#fff8d8"/>'; })() + '</g>'; };
    out += leg(1, 70, 150, [[62, 184], [70, 206], [66, 232]], true) + leg(3, 148, 150, [[152, 186], [150, 232]], true);
    // The tail.
    out += '<path d="M44 128 Q34 126 32 138 Q40 136 46 136 Z" fill="#e8f8ff" stroke="' + LINE + '" stroke-width=".8"/>';
    // The body.
    const body = pathPoints('M46 130 C46 114 66 108 96 110 C124 112 146 106 160 112 C172 118 172 136 164 150 C156 160 140 160 120 158 C96 158 72 160 58 154 C48 148 46 140 46 130 Z', 4);
    out += '<path d="' + P(body) + '" fill="url(#' + id + ')" opacity=".92"/><path d="M60 136 Q100 128 150 132" fill="none" stroke="#ffffff" stroke-width="5" opacity=".35" stroke-linecap="round"/>';
    for (const [x, y, r] of [[70, 122, 2], [84, 118, 1.6], [98, 120, 2.2], [112, 117, 1.6], [126, 119, 2], [140, 116, 1.6], [78, 130, 1.4], [106, 128, 1.6], [132, 127, 1.4]]) out += '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 2) + '" fill="rgba(255,255,255,.3)"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#ffffff"/>';
    out += ink(brush(body, 0.25), 1.2, 0.9, LINE);
    out += leg(0, 80, 150, [[78, 186], [84, 208], [80, 232]], false) + leg(2, 156, 148, [[160, 188], [158, 232]], false);
    // The neck, raised, and the head.
    const neck = pathPoints('M148 118 C152 96 158 78 164 64 L182 66 C180 82 174 104 166 126 Z', 3);
    out += '<path d="' + P(neck) + '" fill="url(#' + id + ')"/><path d="M160 112 Q166 90 172 72" fill="none" stroke="#ffffff" stroke-width="3" opacity=".4"/>' + ink(brush(neck, 0.2), 1.1, 0.9, LINE);
    const head = pathPoints('M160 62 C162 52 172 48 182 50 C190 52 198 58 206 66 C210 70 208 76 202 76 C194 76 186 74 178 74 C168 74 160 70 160 62 Z', 3);
    out += '<path d="' + P(head) + '" fill="url(#' + id + ')"/>' + ink(brush(head, 0.2), 1.1, 0.9, LINE);
    out += '<circle cx="206" cy="70" r="2" fill="#4a6a9a"/><path d="M200 75 Q196 76 192 74" fill="none" stroke="#4a6a9a" stroke-width=".8"/>';   // the nose and mouth
    out += '<circle cx="180" cy="60" r="5" fill="rgba(255, 250, 220, .45)"/><ellipse cx="180" cy="60" rx="2.6" ry="2" fill="#fffbe8"/><circle cx="180.6" cy="60" r=".9" fill="#2a4a7a"/>';
    out += '<path d="M166 56 Q154 46 150 50 Q154 58 166 60 Z" fill="#cfeeff" stroke="' + LINE + '" stroke-width=".9"/><path d="M164 57 Q157 52 154 52" stroke="#ffd0e0" stroke-width="1" fill="none"/>';   // the ear
    // The antlers: two great branching crowns, hung with lights.
    const lights = [];
    const antler = (x0, y0, ang, len, d, w, far) => {
      let s = '';
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      s += '<path d="M' + f(x0) + ' ' + f(y0) + ' Q' + f((x0 + x1) / 2 + Math.cos(ang + 1.5) * len * 0.12) + ' ' + f((y0 + y1) / 2 + Math.sin(ang + 1.5) * len * 0.12) + ' ' + f(x1) + ' ' + f(y1) + '" fill="none" stroke="' + (far ? '#9ad0f0' : '#f0faff') + '" stroke-width="' + w + '" stroke-linecap="round"/>';
      if (d === 0) { lights.push([x1, y1]); return s; }
      return s + antler(x1, y1, ang - 0.42, len * 0.72, d - 1, w * 0.72, far) + antler(x1, y1, ang + 0.38, len * 0.66, d - 1, w * 0.72, far);
    };
    out += antler(170, 52, -1.95, 26, 3, 3.6, true) + antler(176, 50, -1.2, 28, 3, 4, false);
    lights.forEach(([x, y], k) => { const col = cols[k % cols.length];
      out += '<g class="dlight" style="--i:' + k + '"><circle cx="' + f(x) + '" cy="' + f(y) + '" r="5" fill="' + col + '" opacity=".35"/><circle cx="' + f(x) + '" cy="' + f(y) + '" r="2.4" fill="' + col + '"/><circle cx="' + f(x) + '" cy="' + f(y) + '" r="1" fill="#fff"/></g>'; });
    return out + '</svg>';
  },

  // ---------- Silhouettes for particle figures (traced, never shown as pictures) ----------
  // Each part is its own shape with a thin gap round it, so the traced points show the lines
  // between the parts. Drawn solid black; only the shape matters.

  storyEagle() {
    const wings = pathPoints('M80 30 C60 10 30 4 0 14 C14 18 20 24 26 30 C36 28 50 32 66 38 Z M80 30 C100 10 130 4 160 14 C146 18 140 24 134 30 C124 28 110 32 94 38 Z', 5);
    let tips = '';
    for (let k = 0; k < 4; k++) tips += '<path d="M' + (4 + k * 6) + ' ' + (14 + k * 2) + ' L' + (-4 + k * 6) + ' ' + (20 + k * 3) + ' M' + (156 - k * 6) + ' ' + (14 + k * 2) + ' L' + (164 - k * 6) + ' ' + (20 + k * 3) + '" stroke="' + INK + '" stroke-width="1.2"/>';
    return '<svg viewBox="0 0 160 70" style="overflow:visible"><g class="ewings" style="transform-origin:80px 32px">' + wash(wings, '#5a3a24', 1.5, 1, 0.4) + tips + ink(brush(wings, 0.8), 1.4, 0.9) + '</g>'
      + '<path d="M70 30 C74 24 86 24 90 30 L88 50 L80 62 L72 50 Z" fill="#6a4a2a" stroke="' + INK + '" stroke-width="1.2"/><circle cx="80" cy="26" r="7" fill="#f4f0e8" stroke="' + INK + '" stroke-width="1.2"/><path d="M80 30 L84 36 L78 34 Z" fill="#e0a92e"/></svg>';
  },

  /**
   * Exalted: a great pipe organ of the heavens, 300 by 240 units: a carved golden case with
   * three towers of silver pipes (each pipe class "opipe" with --i, which glows when it sounds),
   * a rose medallion at the crown and a keyboard at its foot.
   */
  storyOrgan() {
    let out = '<svg viewBox="0 0 300 240" style="overflow:visible">';
    // The case: a wide base, three arched towers and a crown.
    const caseShape = polyPts([[10, 236], [10, 120], [40, 96], [70, 96], [100, 60], [150, 20], [200, 60], [230, 96], [260, 96], [290, 120], [290, 236]], 16);
    out += wash(caseShape, '#c8902a', 2, 1, 0.4);
    out += ink(brush(caseShape, 1), 2, 0.85);
    // Carved panels on the base.
    for (let k = 0; k < 5; k++) {
      const panel = boxPts(22 + k * 54, 198, 62 + k * 54, 228, 10);
      out += wash(panel, '#a8701a', 0.8, 0);
      out += ink(brush(panel, 0.5), 1, 0.6);
    }
    // The keyboard: a shelf of ivory keys with black keys between.
    const shelf = boxPts(60, 176, 240, 194, 14);
    out += wash(shelf, '#f6efe0', 0.8, 0);
    for (let x = 64; x < 238; x += 7) {
      out += '<path d="M' + x + ' 177 L' + x + ' 193" stroke="' + INK + '" stroke-width=".6" opacity=".6"/>';
      if ((x / 7) % 7 !== 3) out += '<rect x="' + (x + 4.5) + '" y="177" width="3.4" height="9" fill="' + INK + '"/>';
    }
    out += ink(brush(shelf, 0.4), 1.2, 0.8);
    // Three towers of pipes: tall in the middle, shorter either side, mouths and caps drawn in.
    let i = 0;
    const tower = (cx, top, n, w) => {
      for (let k = 0; k < n; k++) {
        const off = k - (n - 1) / 2, x = cx + off * (w + 3), t = top + Math.abs(off) * 10, b = 170;
        const pipe = boxPts(x - w / 2, t, x + w / 2, b, 12);
        out += '<g class="opipe" style="--i:' + (i++) + '">';
        out += wash(pipe, '#e8ecf4', 0.6, 0);
        out += '<path d="M' + r1(x - w / 2 + 2) + ' ' + (t + 4) + ' L' + r1(x - w / 2 + 2) + ' ' + (b - 4) + '" stroke="#ffffff" stroke-width="1.6" opacity=".8"/>';
        out += '<path d="M' + r1(x - w / 2) + ' ' + (b - 24) + ' L' + x + ' ' + (b - 30) + ' L' + r1(x + w / 2) + ' ' + (b - 24) + '" fill="#3a3a52" stroke="' + INK + '" stroke-width=".8"/>';
        out += '<path class="oglow" d="' + brush(pipe, 0.4) + '" fill="#fff6c8"/>';
        out += ink(brush(pipe, 0.4), 1, 0.75);
        out += '</g>';
      }
    };
    tower(150, 34, 7, 11);
    tower(58, 104, 5, 9);
    tower(242, 104, 5, 9);
    // Gold mouldings over the pipe feet and a rose medallion at the crown.
    out += ink('M20 170 L280 170', 4, 0.9, '#8a5a10');
    out += '<path d="M20 170 L280 170" stroke="#ffd86b" stroke-width="2"/>';
    let petals = '';
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 2 * Math.PI;
      petals += '<ellipse cx="' + r1(150 + Math.cos(a) * 7) + '" cy="' + r1(30 + Math.sin(a) * 7) + '" rx="5" ry="3" transform="rotate(' + r1(a * 180 / Math.PI) + ' ' + r1(150 + Math.cos(a) * 7) + ' ' + r1(30 + Math.sin(a) * 7) + ')" fill="#ff9fb8" stroke="' + INK + '" stroke-width=".6"/>';
    }
    out += petals + '<circle cx="150" cy="30" r="4" fill="#ffd86b" stroke="' + INK + '" stroke-width=".8"/>';
    // Little gilded angels on the outer towers' shoulders.
    for (const [x, flip] of [[30, 1], [270, -1]]) {
      out += '<g transform="translate(' + x + ' 96) scale(' + flip + ' 1)">'
        + '<path d="M0 0 C-14 -14 -20 -4 -18 4 C-10 4 -6 2 0 0 Z" fill="#fff2b0" stroke="' + INK + '" stroke-width=".8"/>'
        + '<circle cx="4" cy="-8" r="5" fill="#f0c860" stroke="' + INK + '" stroke-width=".8"/>'
        + '<path d="M0 -2 L10 -2 L8 10 L2 10 Z" fill="#f0c860" stroke="' + INK + '" stroke-width=".8"/>'
        + '<path d="M8 -4 L18 -12" stroke="#a8741a" stroke-width="2" stroke-linecap="round"/></g>';
    }
    return out + '</svg>';
  },

  /**
   * Exalted: an archangel, 320 by 280 units, seen from the front: six great wings (class
   * "aawing", each with --i, which beat slowly), a white and gold robe, a blazing halo, and
   * both arms raised holding a golden laurel crown (class "alaurel") above its head.
   */
  storyArchangel() {
    let out = '<svg viewBox="0 0 320 280" style="overflow:visible">';
    // Wings: three pairs, the top pair raised high, the lowest folded down.
    const wing = (side, lift, len, i) => {
      // Leading edge: from the shoulder up and out to the tip. Trailing edge: a row of long
      // feather tips (scallops) coming back to the shoulder.
      const s = side, x0 = 160 + s * 18, y0 = 120 + i * 18, tipX = x0 + s * len, tipY = y0 - lift;
      const pts = [[x0, y0 - 8], [x0 + s * len * 0.3, y0 - lift * 0.7 - 26], [x0 + s * len * 0.7, tipY - 22], [tipX, tipY]];
      let feathers = '';
      const n = 7;
      for (let k = 0; k < n; k++) {
        const u = 1 - k / n, v = 1 - (k + 0.5) / n;
        const ex = x0 + s * len * u, ey = tipY + (y0 - tipY) * (1 - u) + 30 * Math.sin(u * Math.PI) + 8;
        const mx = x0 + s * len * v, my = tipY + (y0 - tipY) * (1 - v) + 30 * Math.sin(v * Math.PI) + 26;
        pts.push([ex, ey], [mx, my]);
        feathers += '<path d="M' + r1(mx) + ' ' + r1(my - 4) + ' L' + r1(x0 + s * len * v * 0.55) + ' ' + r1(y0 - lift * v * 0.5 - 6) + '" stroke="#c8b890" stroke-width="1" opacity=".8"/>';
      }
      pts.push([x0, y0 + 14]);
      const coverts = pts.slice(0, 4).concat([[x0 + s * len * 0.55, y0 - lift * 0.4 + 4], [x0 + s * len * 0.2, y0 + 4]]);
      return '<g class="aawing" style="--i:' + i + ';--s:' + s + ';transform-origin:' + x0 + 'px ' + y0 + 'px">'
        + wash(pts, i === 1 ? '#fff6e4' : '#fffaf0', 1.5, 1, 0.4) + feathers + ink(brush(pts, 0.8), 1.6, 0.8)
        + wash(coverts, '#f4ead4', 1, 0) + ink(brush(coverts, 0.8), 1, 0.6) + '</g>';
    };
    for (const side of [-1, 1]) {
      out += wing(side, -40, 120, 2);
      out += wing(side, 10, 150, 1);
      out += wing(side, 70, 140, 0);
    }
    // The halo: a ring of light with rays.
    let rays = '';
    for (let k = 0; k < 24; k++) {
      const a = k / 24 * 2 * Math.PI, r0 = 30, r2 = k % 2 ? 44 : 54;
      rays += '<path d="M' + r1(160 + Math.cos(a) * r0) + ' ' + r1(66 + Math.sin(a) * r0) + ' L' + r1(160 + Math.cos(a) * r2) + ' ' + r1(66 + Math.sin(a) * r2) + '" stroke="#ffe9a8" stroke-width="2.4" stroke-linecap="round"/>';
    }
    out += '<g class="aahalo" style="transform-origin:160px 66px">' + rays + '</g>';
    out += '<circle cx="160" cy="66" r="27" fill="none" stroke="#ffd86b" stroke-width="5"/>';
    // The robe: long and flowing, gathered by a gold sash, its hem lifting in the wind.
    const robe = pathPoints('M140 104 C130 140 120 200 104 268 C130 262 150 274 166 266 C186 276 206 262 218 270 C204 200 192 140 180 104 Z', 6);
    out += wash(robe, '#f8f4ec', 2, 1, 0.4);
    out += '<path d="M150 120 C146 170 140 220 134 262 M170 120 C174 170 180 220 188 264" stroke="#d8d0c0" stroke-width="1.4" fill="none"/>';
    out += '<path d="M138 150 C152 158 168 158 182 150" stroke="#e0a92e" stroke-width="5" fill="none"/>';
    out += '<path d="M160 156 L154 196 M162 156 L170 194" stroke="#e0a92e" stroke-width="3" fill="none"/>';
    out += ink(brush(robe, 1), 1.8, 0.85);
    // Raised arms, sleeves falling back.
    for (const s of [-1, 1]) {
      const arm = pathPoints('M' + (160 + s * 16) + ' 110 C' + (160 + s * 34) + ' 92 ' + (160 + s * 38) + ' 60 ' + (160 + s * 30) + ' 30 L' + (160 + s * 22) + ' 32 C' + (160 + s * 26) + ' 60 ' + (160 + s * 20) + ' 88 ' + (160 + s * 6) + ' 106 Z', 4);
      out += wash(arm, '#f8f4ec', 1, 0) + ink(brush(arm, 0.6), 1.3, 0.8);
      out += '<circle cx="' + (160 + s * 26) + '" cy="28" r="5" fill="#f8d8c0" stroke="' + INK + '" stroke-width="1"/>';
    }
    // Head: calm face, golden curls.
    out += '<circle cx="160" cy="82" r="15" fill="#f8d8c0" stroke="' + INK + '" stroke-width="1.4"/>';
    let curls = '';
    for (let k = 0; k < 9; k++) {
      const a = Math.PI + k / 8 * Math.PI;
      curls += '<circle cx="' + r1(160 + Math.cos(a) * 15) + '" cy="' + r1(80 + Math.sin(a) * 13) + '" r="4.4" fill="#f0c860" stroke="' + INK + '" stroke-width=".7"/>';
    }
    out += curls;
    out += '<path d="M153 83 Q155 81 157 83 M163 83 Q165 81 167 83" stroke="' + INK + '" stroke-width="1.1" fill="none"/>';
    out += '<path d="M156 90 Q160 93 164 90" stroke="#a84a4a" stroke-width="1.2" fill="none"/>';
    // The laurel crown held aloft between the hands.
    out += '<g class="alaurel" transform="translate(130 20)">' + ART.storyCrownLaurel(true) + '</g>';
    return out + '</svg>';
  },

  /**
   * Exalted: a clump of white lilies, 80 by 120 units: tall stems with long leaves and three
   * trumpet flowers (class "lilyhead", each with --i) that open from closed buds.
   */
  storyLily() {
    let out = '<svg viewBox="0 0 80 120" style="overflow:visible">';
    const leaf = (x, lean) => pathPoints('M' + x + ' 120 C' + (x + lean * 0.4) + ' 90 ' + (x + lean) + ' 70 ' + (x + lean * 1.3) + ' 50 C' + (x + lean * 0.6) + ' 76 ' + (x + 6) + ' 96 ' + (x + 6) + ' 120 Z', 4);
    for (const [x, lean] of [[20, -16], [44, 14], [34, -8], [54, 22]]) {
      const l = leaf(x, lean);
      out += wash(l, '#4a8a3a', 0.8, 0) + ink(brush(l, 0.5), 1, 0.7);
    }
    [[24, 30, -0.3], [42, 16, 0.1], [58, 36, 0.4]].forEach(([x, y, tilt], i) => {
      out += '<path d="M' + (40 + (x - 40) * 0.3) + ' 120 Q' + r1(x - 2) + ' ' + r1(y + 40) + ' ' + x + ' ' + (y + 12) + '" stroke="#3a7a2a" stroke-width="2.4" fill="none"/>';
      const petals = [];
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + tilt + (k - 2) * 0.42;
        petals.push('<path d="M' + x + ' ' + (y + 12) + ' Q' + r1(x + Math.cos(a - 0.3) * 14) + ' ' + r1(y + 12 + Math.sin(a - 0.3) * 14) + ' ' + r1(x + Math.cos(a) * 20) + ' ' + r1(y + 12 + Math.sin(a) * 20)
          + ' Q' + r1(x + Math.cos(a + 0.3) * 14) + ' ' + r1(y + 12 + Math.sin(a + 0.3) * 14) + ' ' + x + ' ' + (y + 12) + ' Z" fill="#fffaf2" stroke="' + INK + '" stroke-width=".9"/>');
      }
      out += '<g class="lilyhead" style="--i:' + i + ';transform-origin:' + x + 'px ' + (y + 12) + 'px">' + petals.join('')
        + '<path d="M' + x + ' ' + (y + 12) + ' l-2 -10 M' + x + ' ' + (y + 12) + ' l3 -9" stroke="#e0a92e" stroke-width="1.2"/>'
        + '<circle cx="' + (x - 2) + '" cy="' + (y + 2) + '" r="1.6" fill="#e07a2a"/><circle cx="' + (x + 3) + '" cy="' + (y + 3) + '" r="1.6" fill="#e07a2a"/></g>';
    });
    return out + '</svg>';
  },

  /**
   * Exalted: a golden laurel crown, 60 by 30 units: two sprays of leaves curving round to meet,
   * tied with a ribbon. With bare true it gives only the shapes, to sit inside another drawing.
   */
  storyCrownLaurel(bare = false) {
    let leaves = '';
    for (const s of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        const a = Math.PI / 2 + s * (0.35 + k * 0.3), x = 30 + Math.cos(a) * 26, y = 6 + Math.sin(a) * 12;
        const turn = r1(a * 180 / Math.PI + (s > 0 ? -60 : 60));
        leaves += '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="5.5" ry="2.6" transform="rotate(' + turn + ' ' + r1(x) + ' ' + r1(y) + ')" fill="' + (k % 2 ? '#e0a92e' : '#f0c860') + '" stroke="' + INK + '" stroke-width=".7"/>';
      }
    }
    const shapes = '<path d="M6 12 Q30 30 54 12" stroke="#a8741a" stroke-width="1.6" fill="none"/>' + leaves
      + '<path d="M26 18 L22 28 M34 18 L38 28" stroke="#c0302a" stroke-width="2.2" stroke-linecap="round"/><circle cx="30" cy="18" r="3" fill="#c0302a" stroke="' + INK + '" stroke-width=".7"/>';
    return bare ? shapes : '<svg viewBox="0 0 60 30" style="overflow:visible">' + shapes + '</svg>';
  },

  /**
   * Legendary: a bard by a campfire, 200 by 160 units: an old storyteller sitting on a log in a
   * patched cloak and feathered cap, strumming a lute (his hand, class "bstrum", strums), with a
   * crackling fire of logs beside him (its flames, class "bflame" with --i, flicker).
   */
  storyBard() {
    let out = '<svg viewBox="0 0 200 160" style="overflow:visible">';
    // The log he sits on.
    const log = pathPoints('M20 150 C20 138 30 134 40 134 L120 134 C132 134 136 142 136 150 C136 158 128 160 120 160 L40 160 C28 160 20 158 20 150 Z', 6);
    out += wash(log, '#6a4a2a', 1, 1, 0.4);
    out += '<ellipse cx="124" cy="147" rx="7" ry="10" fill="#a8845a" stroke="' + INK + '" stroke-width="1"/>';
    out += '<path d="M124 141 C120 144 120 150 124 153 C128 150 128 144 124 141" stroke="#6a4a2a" stroke-width=".8" fill="none"/>';
    out += hatch(40, 140, 8, 12, INK, 0.3);
    out += ink(brush(log, 0.6), 1.4, 0.8);
    // His cloak: a big triangle of patched green cloth.
    const cloak = pathPoints('M58 70 C46 96 40 120 38 140 L104 140 C100 118 94 94 82 70 Z', 5);
    out += wash(cloak, '#3a6a3a', 1.2, 1, 0.4);
    out += '<rect x="50" y="112" width="12" height="10" fill="#8a5a2a" stroke="' + INK + '" stroke-width=".8" transform="rotate(-8 56 117)"/>';
    out += '<rect x="84" y="100" width="10" height="9" fill="#a8301e" stroke="' + INK + '" stroke-width=".8" transform="rotate(10 89 104)"/>';
    out += '<path d="M52 114 l8 6 M86 102 l6 5" stroke="' + INK + '" stroke-width=".6" stroke-dasharray="1.5 1.5"/>';
    out += ink(brush(cloak, 0.6), 1.5, 0.85);
    // Boots.
    out += '<path d="M54 140 l-8 10 l16 0 Z M86 140 l-2 10 l16 0 Z" fill="#3a2a1a" stroke="' + INK + '" stroke-width="1"/>';
    // Head: a long white beard, a big nose, eyes half shut as he sings.
    out += '<circle cx="70" cy="58" r="13" fill="#f0c8a8" stroke="' + INK + '" stroke-width="1.3"/>';
    const beard = pathPoints('M58 60 C56 76 62 90 70 96 C78 90 84 76 82 60 C78 66 62 66 58 60 Z', 3);
    out += wash(beard, '#f4f0ea', 0.8, 0) + ink(brush(beard, 0.4), 1.1, 0.8);
    out += '<path d="M64 56 Q66 54 68 56 M73 56 Q75 54 77 56" stroke="' + INK + '" stroke-width="1" fill="none"/>';
    out += '<ellipse cx="71" cy="61" rx="3" ry="2.4" fill="#e8a088" stroke="' + INK + '" stroke-width=".7"/>';
    out += '<ellipse cx="71" cy="68" rx="2.6" ry="2" fill="#6a2a2a"/>';
    // The feathered cap.
    const cap = pathPoints('M56 52 C58 38 82 36 86 50 C76 46 66 46 56 52 Z', 3);
    out += wash(cap, '#a8301e', 0.6, 0) + ink(brush(cap, 0.3), 1.2, 0.85);
    out += '<path d="M80 44 C92 30 104 26 112 22 C104 32 96 40 84 48" fill="#f0c040" stroke="' + INK + '" stroke-width=".9"/>';
    out += '<path d="M82 46 L108 25" stroke="#a8741a" stroke-width=".6"/>';
    // The lute, held across his body.
    const body = blob(88, 104, 16, 12, 0.85, 0.05);
    out += '<path d="M96 96 L126 70" stroke="#6a4a2a" stroke-width="5" stroke-linecap="round"/>';
    out += '<path d="M124 72 L132 62 L136 66 L128 74 Z" fill="#6a4a2a" stroke="' + INK + '" stroke-width=".8"/>';
    out += wash(body, '#c8843a', 0.6, 0) + ink(brush(body, 0.3), 1.3, 0.85);
    out += '<circle cx="88" cy="102" r="4.5" fill="#3a2410"/>';
    out += '<path d="M80 110 L125 72 M82 112 L127 74 M84 114 L129 76" stroke="#fff6d8" stroke-width=".4" opacity=".8"/>';
    out += '<g class="bstrum" style="transform-origin:76px 92px"><path d="M66 90 L84 104" stroke="#3a6a3a" stroke-width="7" stroke-linecap="round"/>'
      + '<circle cx="86" cy="105" r="4" fill="#f0c8a8" stroke="' + INK + '" stroke-width=".9"/></g>';
    // The campfire: a ring of stones, crossed logs and three flames.
    for (let k = 0; k < 7; k++) {
      const a = Math.PI + k / 6 * Math.PI;
      out += wash(blob(168 + Math.cos(a) * 22, 152 + Math.sin(a) * -4 + 2, 5, 7, 0.7, 0.2), '#8a8478', 0.5, 0) + ink(brush(blob(168 + Math.cos(a) * 22, 154, 5, 7, 0.7, 0.2), 0.3), 0.8, 0.6);
    }
    out += '<path d="M150 154 L186 140 M150 140 L186 154" stroke="#5a3a1a" stroke-width="6" stroke-linecap="round"/>';
    out += '<path d="M150 154 L186 140 M150 140 L186 154" stroke="' + INK + '" stroke-width="1" opacity=".6"/>';
    [[168, 40, 22, '#ff7a1a'], [160, 28, 14, '#ffb03b'], [176, 30, 14, '#ffb03b'], [168, 20, 9, '#fff2b0']].forEach(([x, h, w, col], i) => {
      out += '<path class="bflame" style="--i:' + i + ';transform-origin:' + x + 'px 146px" d="M' + (x - w / 2) + ' 146 C' + (x - w / 2) + ' ' + (146 - h * 0.5) + ' ' + (x - 2) + ' ' + (146 - h * 0.7) + ' ' + x + ' ' + (146 - h)
        + ' C' + (x + 2) + ' ' + (146 - h * 0.7) + ' ' + (x + w / 2) + ' ' + (146 - h * 0.5) + ' ' + (x + w / 2) + ' 146 Z" fill="' + col + '" stroke="' + (i ? 'none' : INK) + '" stroke-width="1"/>';
    });
    return out + '</svg>';
  },

  /**
   * Legendary: a cheering crowd of villagers, 360 by 120 units, seen from behind as they face
   * the card: hooded, capped and bonnet-wearing figures, arms raised (each, class "vcheer" with
   * --i, jumps), holding up a tankard, a pitchfork, a torch, a hat and a little pennant.
   */
  storyVillagers() {
    let out = '<svg viewBox="0 0 360 120" style="overflow:visible">';
    const cloth = ['#7a3a2a', '#3a5a7a', '#5a6a2a', '#8a6a3a', '#6a3a6a', '#3a6a5a', '#9a4a2a', '#4a4a6a'];
    const held = [
      x => '<path d="M' + (x + 14) + ' 30 L' + (x + 14) + ' 10" stroke="#6a4a2a" stroke-width="2"/><path d="M' + (x + 8) + ' 10 L' + (x + 8) + ' 2 M' + (x + 14) + ' 10 L' + (x + 14) + ' 0 M' + (x + 20) + ' 10 L' + (x + 20) + ' 2 M' + (x + 8) + ' 10 L' + (x + 20) + ' 10" stroke="#8a8a8a" stroke-width="1.6"/>',
      x => '<rect x="' + (x + 9) + '" y="14" width="10" height="13" rx="2" fill="#a8845a" stroke="' + INK + '" stroke-width="1"/><path d="M' + (x + 9) + ' 14 C' + (x + 9) + ' 8 ' + (x + 19) + ' 8 ' + (x + 19) + ' 14" fill="#fffaf0"/>',
      x => '<path d="M' + (x + 14) + ' 32 L' + (x + 14) + ' 12" stroke="#6a4a2a" stroke-width="2.4"/><path d="M' + (x + 10) + ' 12 C' + (x + 8) + ' 4 ' + (x + 14) + ' 0 ' + (x + 14) + ' -4 C' + (x + 16) + ' 2 ' + (x + 20) + ' 6 ' + (x + 18) + ' 12 Z" fill="#ffb03b" stroke="' + INK + '" stroke-width=".8"/>',
      x => '<path d="M' + (x + 6) + ' 16 L' + (x + 22) + ' 16 L' + (x + 18) + ' 8 L' + (x + 10) + ' 8 Z" fill="#3a2a1a" stroke="' + INK + '" stroke-width=".8"/>',
      x => '<path d="M' + (x + 14) + ' 32 L' + (x + 14) + ' 6" stroke="#6a4a2a" stroke-width="1.6"/><path d="M' + (x + 14) + ' 6 L' + (x + 30) + ' 11 L' + (x + 14) + ' 16 Z" fill="#e0a92e" stroke="' + INK + '" stroke-width=".8"/>',
    ];
    for (let k = 0; k < 11; k++) {
      const x = 6 + k * 32 + (k % 2) * 4, y = 46 + (k % 3) * 6, col = cloth[k % cloth.length];
      let g = '<g class="vcheer" style="--i:' + k + '">';
      // Body and shoulders, from behind.
      const body = pathPoints('M' + (x + 2) + ' 120 C' + x + ' ' + (y + 40) + ' ' + (x + 4) + ' ' + (y + 22) + ' ' + (x + 16) + ' ' + (y + 20) + ' C' + (x + 28) + ' ' + (y + 22) + ' ' + (x + 32) + ' ' + (y + 40) + ' ' + (x + 30) + ' 120 Z', 6);
      g += wash(body, col, 1, 1, 0.35) + ink(brush(body, 0.5), 1.2, 0.8);
      // Arms up.
      g += '<path d="M' + (x + 6) + ' ' + (y + 28) + ' L' + (x + 2) + ' ' + (y - 2) + ' M' + (x + 26) + ' ' + (y + 28) + ' L' + (x + 28) + ' ' + (y - 4) + '" stroke="' + col + '" stroke-width="6" stroke-linecap="round"/>';
      g += '<path d="M' + (x + 6) + ' ' + (y + 28) + ' L' + (x + 2) + ' ' + (y - 2) + ' M' + (x + 26) + ' ' + (y + 28) + ' L' + (x + 28) + ' ' + (y - 4) + '" stroke="' + INK + '" stroke-width="1" opacity=".5"/>';
      // Head from behind: hair, a hood, a cap or a bonnet.
      const hair = ['#3a2a1a', '#8a5a2a', '#c8a060', '#2a2a2a'][k % 4];
      g += '<circle cx="' + (x + 16) + '" cy="' + (y + 10) + '" r="10" fill="' + hair + '" stroke="' + INK + '" stroke-width="1.2"/>';
      if (k % 4 === 1) g += '<path d="M' + (x + 5) + ' ' + (y + 12) + ' C' + (x + 4) + ' ' + (y - 6) + ' ' + (x + 28) + ' ' + (y - 6) + ' ' + (x + 27) + ' ' + (y + 12) + ' Z" fill="' + col + '" stroke="' + INK + '" stroke-width="1"/>';
      if (k % 4 === 2) g += '<path d="M' + (x + 6) + ' ' + (y + 4) + ' L' + (x + 26) + ' ' + (y + 4) + ' L' + (x + 22) + ' ' + (y - 6) + ' L' + (x + 10) + ' ' + (y - 6) + ' Z" fill="#5a3a2a" stroke="' + INK + '" stroke-width="1"/>';
      if (k % 4 === 3) g += '<path d="M' + (x + 4) + ' ' + (y + 10) + ' C' + (x + 6) + ' ' + (y - 4) + ' ' + (x + 26) + ' ' + (y - 4) + ' ' + (x + 28) + ' ' + (y + 10) + '" fill="#fffaf0" stroke="' + INK + '" stroke-width="1"/>';
      g += held[k % held.length](x + (k % 2 ? 14 : -12));
      g += '<circle cx="' + (x + 2) + '" cy="' + (y - 3) + '" r="3.6" fill="#f0c8a8" stroke="' + INK + '" stroke-width=".8"/><circle cx="' + (x + 28) + '" cy="' + (y - 5) + '" r="3.6" fill="#f0c8a8" stroke="' + INK + '" stroke-width=".8"/>';
      out += g + '</g>';
    }
    return out + '</svg>';
  },

  /**
   * Legendary: a knight on horseback, 160 by 140 units, riding right: a caparisoned horse in
   * red and gold (its legs, class "rleg" with --i, gallop), the knight in a plumed helm with a
   * shield and a lance flying a long pennant (class "rpennant", which streams).
   */
  storyRider(colour = '#a8301e') {
    let out = '<svg viewBox="0 0 160 140" style="overflow:visible">';
    // Legs first, behind the cloth.
    [[48, 0], [60, 1], [104, 2], [116, 3]].forEach(([x, i]) => {
      out += '<g class="rleg" style="--i:' + i + ';transform-origin:' + x + 'px 96px"><path d="M' + x + ' 92 L' + (x - 2) + ' 126" stroke="#e8dcc8" stroke-width="6" stroke-linecap="round"/>'
        + '<path d="M' + (x - 6) + ' 128 L' + (x + 3) + ' 128" stroke="' + INK + '" stroke-width="4" stroke-linecap="round"/>'
        + '<path d="M' + x + ' 92 L' + (x - 2) + ' 126" stroke="' + INK + '" stroke-width="1" opacity=".5"/></g>';
    });
    // The horse's body, neck and head.
    const horse = pathPoints('M40 76 C38 62 52 54 70 56 L110 56 C118 50 122 38 128 28 C132 22 142 22 146 30 L152 44 C150 50 144 50 140 46 L134 56 C134 70 128 84 116 92 L50 94 C42 92 40 86 40 76 Z', 5);
    out += wash(horse, '#f4ecdc', 1.2, 1, 0.4) + ink(brush(horse, 0.6), 1.5, 0.85);
    out += '<circle cx="138" cy="34" r="1.6" fill="' + INK + '"/><path d="M126 26 L122 16 L130 22 Z" fill="#f4ecdc" stroke="' + INK + '" stroke-width="1"/>';
    out += '<path d="M120 34 C112 40 110 48 112 56" stroke="#c8b898" stroke-width="5" fill="none"/>';
    out += '<path d="M42 70 C30 72 24 84 22 96 C30 90 36 84 42 82" fill="#c8b898" stroke="' + INK + '" stroke-width="1"/>';
    // The caparison: a long cloth over the horse, in the knight's colour with gold edging and stars.
    const cloth = pathPoints('M44 62 L120 58 L126 70 L120 104 L46 106 L40 80 Z', 6);
    out += wash(cloth, colour, 1, 1, 0.4);
    out += '<path d="M46 104 Q66 98 84 104 Q102 110 120 102" stroke="#e0a92e" stroke-width="3" fill="none"/>';
    for (const [x, y] of [[62, 80], [86, 78], [108, 80]]) out += '<path d="M' + x + ' ' + (y - 5) + ' L' + (x + 1.5) + ' ' + (y - 1) + ' L' + (x + 5) + ' ' + y + ' L' + (x + 1.5) + ' ' + (y + 1) + ' L' + x + ' ' + (y + 5) + ' L' + (x - 1.5) + ' ' + (y + 1) + ' L' + (x - 5) + ' ' + y + ' L' + (x - 1.5) + ' ' + (y - 1) + ' Z" fill="#ffd86b"/>';
    out += ink(brush(cloth, 0.5), 1.4, 0.85);
    // The knight: armour, plumed helm, shield on his arm.
    const torso = pathPoints('M74 58 C72 40 76 30 86 28 C96 30 100 40 98 58 Z', 4);
    out += wash(torso, '#b8c0cc', 0.8, 0) + ink(brush(torso, 0.4), 1.3, 0.85);
    out += '<path d="M78 24 C78 12 96 12 96 24 L96 32 L78 32 Z" fill="#c8d0dc" stroke="' + INK + '" stroke-width="1.3"/>';
    out += '<path d="M82 24 L94 24" stroke="' + INK + '" stroke-width="1.6"/>';
    out += '<path d="M86 12 C80 2 70 0 62 4 C70 6 76 10 80 14" fill="' + colour + '" stroke="' + INK + '" stroke-width=".9"/>';
    const shield = pathPoints('M68 40 L84 40 L84 54 C84 62 76 66 76 66 C76 66 68 62 68 54 Z', 3);
    out += wash(shield, '#e0a92e', 0.5, 0) + '<path d="M76 42 L76 64 M70 50 L82 50" stroke="' + colour + '" stroke-width="2.4"/>' + ink(brush(shield, 0.3), 1.3, 0.9);
    // The lance, raised, with its streaming pennant.
    out += '<path d="M96 46 L150 -20" stroke="#8a6a3a" stroke-width="3" stroke-linecap="round"/><path d="M96 46 L150 -20" stroke="' + INK + '" stroke-width=".8" opacity=".5"/>';
    out += '<g class="rpennant" style="transform-origin:146px -14px"><path d="M146 -14 C130 -14 116 -8 102 -12 L110 -6 L100 -2 C116 0 130 -6 142 -6 Z" fill="' + colour + '" stroke="' + INK + '" stroke-width=".9"/></g>';
    return out + '</svg>';
  },

  /**
   * Legendary: the Round Table seen from above, 400 by 400 units: a great oak ring of a table
   * with a Tudor rose at its heart, twelve high-backed chairs round it, and each knight's shield
   * (class "rtshield" with --i, which lights up in turn) hung on his chair.
   */
  storyRoundTable() {
    let out = '<svg viewBox="0 0 400 400" style="overflow:visible">';
    const colours = ['#a8301e', '#3a5ab8', '#2a7a4a', '#e0a92e', '#6a3a8a', '#c8602a', '#2a6a8a', '#8a2a4a', '#4a7a2a', '#b8901a', '#3a3a8a', '#9a3a1a'];
    // Chairs: tall carved backs round the outside, drawn first.
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * 2 * Math.PI, cx = 200 + Math.cos(a) * 178, cy = 200 + Math.sin(a) * 178;
      const deg = r1(a * 180 / Math.PI + 90);
      const chair = boxPts(-20, -14, 20, 14, 8);
      out += '<g transform="translate(' + r1(cx) + ' ' + r1(cy) + ') rotate(' + deg + ')">'
        + wash(chair, '#5a3a1a', 0.8, 0) + ink(brush(chair, 0.5), 1.3, 0.8)
        + '<path d="M-16 -10 L16 -10" stroke="#8a6a3a" stroke-width="2"/></g>';
    }
    // The table top: an oak ring with planks and a darker rim.
    const rim = blob(200, 200, 156, 40, 1, 0.01), inner = blob(200, 200, 70, 24, 1, 0.01);
    out += '<path d="' + brush(rim, 1) + ' ' + brush(inner, 1) + '" fill="#a8743a" fill-rule="evenodd"/>';
    for (let k = 0; k < 24; k++) {
      const a = k / 24 * 2 * Math.PI;
      out += '<path d="M' + r1(200 + Math.cos(a) * 72) + ' ' + r1(200 + Math.sin(a) * 72) + ' L' + r1(200 + Math.cos(a) * 154) + ' ' + r1(200 + Math.sin(a) * 154) + '" stroke="#7a4a1a" stroke-width="1" opacity=".55"/>';
    }
    for (const r of [96, 128]) out += '<circle cx="200" cy="200" r="' + r + '" fill="none" stroke="#7a4a1a" stroke-width=".8" opacity=".5" stroke-dasharray="6 4"/>';
    out += ink(brush(rim, 1), 2.4, 0.85) + ink(brush(inner, 1), 1.6, 0.7);
    // The rose in the middle: red and white petals in two rings.
    for (const [r, n, col] of [[54, 10, '#c0302a'], [34, 8, '#fffaf0'], [16, 6, '#c0302a']]) {
      for (let k = 0; k < n; k++) {
        const a = (k + (r === 34 ? 0.5 : 0)) / n * 2 * Math.PI, px0 = 200 + Math.cos(a) * r * 0.6, py0 = 200 + Math.sin(a) * r * 0.6;
        const petal = blob(px0, py0, r * 0.42, 9, 0.8, 0.1);
        out += wash(petal, col, 0.6, 0) + ink(brush(petal, 0.4), 1, 0.7);
      }
    }
    out += '<circle cx="200" cy="200" r="8" fill="#e0a92e" stroke="' + INK + '" stroke-width="1.2"/>';
    // A shield on each chair, facing in, in that knight's colours.
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * 2 * Math.PI, cx = 200 + Math.cos(a) * 140, cy = 200 + Math.sin(a) * 140;
      const shield = pathPoints('M-11 -12 L11 -12 L11 2 C11 10 0 15 0 15 C0 15 -11 10 -11 2 Z', 3);
      const mark = k % 3 === 0 ? '<path d="M0 -10 L0 12 M-9 -2 L9 -2" stroke="#fffaf0" stroke-width="3"/>'
        : k % 3 === 1 ? '<path d="M-10 -12 L10 8" stroke="#fffaf0" stroke-width="4"/>'
        : '<circle cx="0" cy="0" r="4.5" fill="#ffd86b" stroke="' + INK + '" stroke-width=".7"/>';
      out += '<g class="rtshield" style="--i:' + k + '" transform="translate(' + r1(cx) + ' ' + r1(cy) + ') rotate(' + r1(a * 180 / Math.PI - 90) + ')">'
        + wash(shield, colours[k], 0.5, 0) + mark + ink(brush(shield, 0.3), 1.3, 0.9) + '</g>';
    }
    return out + '</svg>';
  },

  /**
   * Titanic: a little village, 400 by 120 units, tiny beside the giant: cottages with red and
   * brown roofs, a church with a spire, a windmill (its sails, class "vsails", turn), round trees
   * and a fence. Each building (class "vhouse" with --i) jumps when the ground shakes.
   */
  storyVillage() {
    let out = '<svg viewBox="0 0 400 120" style="overflow:visible">';
    // The green it stands on.
    const green = pathPoints('M0 120 L0 100 C60 92 120 96 200 94 C280 92 340 96 400 100 L400 120 Z', 10);
    out += wash(green, '#6a8a4a', 2, 1, 0.35) + ink(brush(green.slice(0, -2), 1.5, false), 1.2, 0.5);
    // Round trees behind the houses.
    for (const [x, r] of [[30, 14], [150, 12], [228, 16], [360, 13]]) {
      out += '<path d="M' + x + ' 100 L' + x + ' ' + (100 - r) + '" stroke="#5a3a1a" stroke-width="3"/>';
      const crown = blob(x, 100 - r * 1.8, r, 10, 1, 0.2);
      out += wash(crown, '#4a7a3a', 1, 1, 0.4) + ink(brush(crown, 0.6), 1, 0.7);
    }
    let i = 0;
    const house = (x, w, h, roof) => {
      const wall = boxPts(x, 100 - h, x + w, 100, 8);
      const top = polyPts([[x - 4, 100 - h], [x + w / 2, 100 - h - w * 0.55], [x + w + 4, 100 - h]], 8);
      out += '<g class="vhouse" style="--i:' + (i++) + ';transform-origin:' + r1(x + w / 2) + 'px 100px">'
        + wash(wall, '#f0e4c8', 0.6, 0) + ink(brush(wall, 0.4), 1.1, 0.8)
        + wash(top, roof, 0.6, 0) + ink(brush(top, 0.4), 1.1, 0.85)
        + '<rect x="' + r1(x + w * 0.2) + '" y="' + r1(100 - h * 0.7) + '" width="' + r1(w * 0.22) + '" height="' + r1(h * 0.28) + '" fill="#ffd86b" stroke="' + INK + '" stroke-width=".7"/>'
        + '<rect x="' + r1(x + w * 0.58) + '" y="' + r1(100 - h * 0.5) + '" width="' + r1(w * 0.22) + '" height="' + r1(h * 0.5) + '" fill="#6a4a2a" stroke="' + INK + '" stroke-width=".7"/>'
        + '<path d="M' + r1(x + w * 0.7) + ' ' + r1(100 - h - w * 0.3) + ' l0 -8 l5 0 l0 10" fill="#8a5a3a" stroke="' + INK + '" stroke-width=".7"/></g>';
    };
    house(46, 30, 22, '#c0402a');
    house(82, 24, 18, '#8a5a3a');
    house(250, 28, 20, '#c0402a');
    house(286, 32, 24, '#a8601a');
    house(326, 22, 16, '#8a5a3a');
    // The church: a nave and a tall spire with a bell.
    const nave = boxPts(170, 72, 214, 100, 8), tower = boxPts(160, 50, 176, 100, 8), spire = polyPts([[158, 50], [168, 18], [178, 50]], 8);
    out += '<g class="vhouse" style="--i:' + (i++) + ';transform-origin:180px 100px">'
      + wash(nave, '#e8e0d0', 0.6, 0) + ink(brush(nave, 0.4), 1.1, 0.8)
      + '<path d="M168 72 L192 58 L216 72 Z" fill="#6a6a7a" stroke="' + INK + '" stroke-width="1"/>'
      + wash(tower, '#e8e0d0', 0.6, 0) + ink(brush(tower, 0.4), 1.1, 0.8)
      + wash(spire, '#5a5a6a', 0.5, 0) + ink(brush(spire, 0.3), 1.1, 0.85)
      + '<path d="M168 18 L168 8 M164 12 L172 12" stroke="#e0a92e" stroke-width="1.4"/>'
      + '<path d="M164 64 C164 56 172 56 172 64 Z" fill="#3a3a52"/>'
      + '<path d="M186 100 L186 86 C186 80 198 80 198 86 L198 100 Z" fill="#6a4a2a" stroke="' + INK + '" stroke-width=".8"/></g>';
    // The windmill on its little hill, sails turning.
    const mill = polyPts([[112, 100], [116, 60], [132, 60], [136, 100]], 8);
    out += '<g class="vhouse" style="--i:' + (i++) + ';transform-origin:124px 100px">' + wash(mill, '#f4ecd8', 0.6, 0) + ink(brush(mill, 0.4), 1.1, 0.8)
      + '<path d="M114 62 L124 50 L134 62 Z" fill="#8a5a3a" stroke="' + INK + '" stroke-width="1"/>'
      + '<g class="vsails" style="transform-origin:124px 58px">';
    for (let k = 0; k < 4; k++) {
      out += '<g transform="rotate(' + (k * 90) + ' 124 58)"><path d="M124 58 L124 30" stroke="#6a4a2a" stroke-width="1.6"/><rect x="125" y="32" width="6" height="22" fill="#fffaf0" stroke="' + INK + '" stroke-width=".7"/></g>';
    }
    out += '</g></g>';
    // A fence along the front.
    for (let x = 4; x < 400; x += 9) out += '<path d="M' + x + ' 112 L' + x + ' 102" stroke="#8a6a3a" stroke-width="1.6"/>';
    out += '<path d="M0 105 L400 105 M0 109 L400 109" stroke="#8a6a3a" stroke-width="1.2"/>';
    return out + '</svg>';
  },

  /** Titanic: a tiny villager running for his life, 20 by 30 units: arms flung up, hat flying (legs class "tleg" pump). */
  storyTinyFolk(colour = '#3a5a8a') {
    return '<svg viewBox="0 0 20 30" style="overflow:visible">'
      + '<g class="tleg" style="transform-origin:10px 20px"><path d="M10 20 L6 29 M10 20 L14 29" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round"/></g>'
      + '<path d="M6 12 L14 12 L13 21 L7 21 Z" fill="' + colour + '" stroke="' + INK + '" stroke-width="1"/>'
      + '<path d="M7 13 L2 5 M13 13 L18 5" stroke="' + INK + '" stroke-width="1.4" stroke-linecap="round"/>'
      + '<circle cx="10" cy="8" r="3.6" fill="#f0c8a8" stroke="' + INK + '" stroke-width="1"/>'
      + '<ellipse cx="10" cy="7.2" rx="1.4" ry="1.8" fill="' + INK + '"/>'
      + '<path d="M12 1 L18 0 L17 3 Z" fill="#c0402a" stroke="' + INK + '" stroke-width=".6"/></svg>';
  },

  /**
   * Titanic: Atlas, the titan who holds up the sky, 300 by 360 units: a colossal stone-grey
   * figure kneeling on one knee, head bowed, both arms raised under a great celestial globe
   * banded with gold and set with constellations (class "atglobe", which turns).
   */
  storyAtlas() {
    let out = '<svg viewBox="0 0 300 360" style="overflow:visible">';
    const skin = '#8a8478', shade = '#6a6458';
    // The globe of the heavens: deep blue, gold bands, star figures.
    const globe = blob(150, 92, 90, 36, 1, 0.01);
    out += '<g class="atglobe" style="transform-origin:150px 92px">' + wash(globe, '#2a3a7a', 1.5, 1, 0.4);
    out += '<ellipse cx="150" cy="92" rx="90" ry="26" fill="none" stroke="#e0a92e" stroke-width="4"/>';
    out += '<ellipse cx="150" cy="92" rx="30" ry="90" fill="none" stroke="#e0a92e" stroke-width="3" transform="rotate(24 150 92)"/>';
    out += '<path d="M60 92 L240 92" stroke="#ffd86b" stroke-width="1.4" stroke-dasharray="4 3"/>';
    const figures = [[[100, 50], [118, 40], [132, 56], [120, 72]], [[170, 40], [190, 52], [206, 46], [214, 66]], [[96, 120], [116, 128], [130, 116]], [[176, 116], [196, 132], [214, 120], [200, 106]]];
    for (const fig of figures) {
      out += '<path d="M' + fig.map(p => p.join(' ')).join(' L') + '" stroke="#fff6d8" stroke-width=".9" fill="none" opacity=".8"/>';
      for (const [x, y] of fig) out += '<circle cx="' + x + '" cy="' + y + '" r="2.4" fill="#fff6d8"/>';
    }
    out += ink(brush(globe, 1), 2.4, 0.85) + '</g>';
    // Arms raised under the globe.
    for (const s of [-1, 1]) {
      const arm = pathPoints('M' + (150 + s * 40) + ' 200 C' + (150 + s * 70) + ' 190 ' + (150 + s * 86) + ' 160 ' + (150 + s * 80) + ' 150 L' + (150 + s * 60) + ' 150 C' + (150 + s * 62) + ' 166 ' + (150 + s * 50) + ' 180 ' + (150 + s * 26) + ' 190 Z', 5);
      out += wash(arm, skin, 1, 1, 0.4) + ink(brush(arm, 0.6), 1.6, 0.85);
      out += wash(blob(150 + s * 70, 148, 14, 9, 0.7, 0.15), skin, 0.6, 0) + ink(brush(blob(150 + s * 70, 148, 14, 9, 0.7, 0.15), 0.4), 1.3, 0.85);
    }
    // Torso, bowed head, beard.
    const torso = pathPoints('M108 196 C110 180 130 176 150 176 C170 176 190 180 192 196 L186 262 C170 270 130 270 114 262 Z', 6);
    out += wash(torso, skin, 1.2, 1, 0.4);
    out += '<path d="M150 190 L150 258 M124 214 C136 222 164 222 176 214 M126 236 C138 242 162 242 174 236" stroke="' + shade + '" stroke-width="2" fill="none"/>';
    out += ink(brush(torso, 0.8), 1.8, 0.85);
    const head = blob(150, 196, 20, 12, 1.05, 0.05);
    out += wash(head, skin, 0.6, 0) + ink(brush(head, 0.4), 1.5, 0.85);
    const beard = pathPoints('M134 200 C136 220 144 230 150 232 C156 230 164 220 166 200 C160 208 140 208 134 200 Z', 3);
    out += wash(beard, shade, 0.5, 0) + ink(brush(beard, 0.3), 1.2, 0.8);
    out += '<path d="M140 194 Q144 197 148 194 M152 194 Q156 197 160 194" stroke="' + INK + '" stroke-width="1.4" fill="none"/>';
    // The kneeling legs and a loincloth.
    const legs = pathPoints('M116 260 C100 290 80 310 70 352 L110 352 C118 326 130 300 146 280 L156 280 C176 296 196 300 214 316 L226 352 L262 352 C250 318 230 286 186 262 Z', 6);
    out += wash(legs, skin, 1.2, 1, 0.4) + ink(brush(legs, 0.8), 1.8, 0.85);
    const cloth = pathPoints('M112 256 L188 256 L178 290 L150 282 L122 290 Z', 5);
    out += wash(cloth, '#a8843a', 0.6, 0) + ink(brush(cloth, 0.4), 1.3, 0.85);
    // Cracks of age in the stone.
    out += '<path d="M124 220 l8 10 l-4 8 M176 280 l-6 14 l6 10 M96 320 l10 6" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".5"/>';
    return out + '</svg>';
  },

  /**
   * Titanic: a giant stone hand bursting up out of the earth, 160 by 220 units: a rough rock
   * forearm with the fingers (class "shfingers") open wide, which close into a fist.
   */
  storyStoneHand() {
    let out = '<svg viewBox="0 0 160 220" style="overflow:visible">';
    const stone = '#8a8070', dark = '#5a5448';
    const arm = pathPoints('M40 220 C44 180 46 150 44 120 L116 120 C114 150 116 180 120 220 Z', 6);
    out += wash(arm, stone, 2, 1, 0.4);
    out += '<path d="M60 130 l6 30 l-6 26 M100 140 l-4 20 l8 30" stroke="' + dark + '" stroke-width="2" fill="none"/>';
    out += hatch(48, 196, 6, 14, INK, 0.3) + ink(brush(arm, 1), 1.8, 0.85);
    const palm = blob(80, 104, 42, 14, 0.8, 0.08);
    out += wash(palm, stone, 1.5, 1, 0.4) + ink(brush(palm, 0.8), 1.8, 0.85);
    // Fingers: four spread above the palm, the thumb to the side; they curl to make a fist.
    let fingers = '';
    [[50, -18], [70, -6], [92, 4], [112, 16]].forEach(([x, lean], k) => {
      const len = [52, 60, 56, 44][k];
      const f = pathPoints('M' + (x - 8) + ' 84 C' + (x - 8 + lean * 0.3) + ' ' + (84 - len * 0.6) + ' ' + (x - 6 + lean) + ' ' + (84 - len) + ' ' + (x + lean) + ' ' + (84 - len) + ' C' + (x + 6 + lean) + ' ' + (84 - len) + ' ' + (x + 8 + lean * 0.3) + ' ' + (84 - len * 0.6) + ' ' + (x + 8) + ' 84 Z', 4);
      fingers += wash(f, stone, 0.8, 0) + '<path d="M' + (x - 5 + lean * 0.5) + ' ' + (84 - len * 0.5) + ' l10 1" stroke="' + dark + '" stroke-width="1.4"/>' + ink(brush(f, 0.5), 1.5, 0.85);
    });
    const thumb = pathPoints('M40 110 C24 104 14 90 12 78 C20 76 30 84 44 92 Z', 4);
    fingers += wash(thumb, stone, 0.8, 0) + ink(brush(thumb, 0.5), 1.5, 0.85);
    out += '<g class="shfingers" style="transform-origin:80px 96px">' + fingers + '</g>';
    // Earth and rocks breaking away round its wrist.
    for (let k = 0; k < 7; k++) {
      const rock = blob(36 + k * 15, 214 + (k % 2) * 4, 9, 7, 0.7, 0.25);
      out += wash(rock, '#6e604a', 0.6, 0) + ink(brush(rock, 0.4), 1, 0.7);
    }
    return out + '</svg>';
  },

  /**
   * Titanic: a giant's mallet and chisel, 120 by 100 units: an iron chisel held point-down
   * (class "tchisel") and a great wooden mallet (class "tmallet") that swings down onto it.
   */
  storyMalletChisel() {
    let out = '<svg viewBox="0 0 120 100" style="overflow:visible">';
    const chisel = polyPts([[52, 96], [48, 60], [46, 20], [58, 20], [56, 60]], 6);
    out += '<g class="tchisel">' + wash(chisel, '#9aa0a8', 0.6, 0);
    out += '<path d="M50 60 L54 92" stroke="#e8ecf0" stroke-width="1.6"/>';
    out += '<rect x="43" y="10" width="18" height="14" rx="3" fill="#6a4a2a" stroke="' + INK + '" stroke-width="1.2"/>';
    out += ink(brush(chisel, 0.4), 1.4, 0.9) + '</g>';
    const handle = boxPts(70, 4, 112, 12, 6), head = boxPts(56, -16, 76, 30, 8);
    out += '<g class="tmallet" style="transform-origin:110px 8px">';
    out += wash(handle, '#8a6a3a', 0.5, 0) + ink(brush(handle, 0.3), 1.2, 0.85);
    out += wash(head, '#a8743a', 0.8, 1, 0.4) + '<path d="M60 -10 L72 -10 M60 24 L72 24" stroke="#5a3a1a" stroke-width="2"/>' + ink(brush(head, 0.5), 1.5, 0.9);
    out += '</g>';
    return out + '</svg>';
  },

  /**
   * Titanic: one great iron chain, 400 by 40 units, hanging in a slack curve across the sky:
   * painted links (class "glink" with --i) that strain, then burst apart.
   */
  storyGreatChain() {
    let out = '<svg viewBox="0 0 400 40" style="overflow:visible">';
    const n = 18;
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, x = u * 400, y = 8 + Math.sin(u * Math.PI) * 22, flat = k % 2 === 0;
      const ang = r1(Math.cos(u * Math.PI) * 14);
      const link = flat ? blob(0, 0, 12, 16, 0.55, 0.02) : blob(0, 0, 12, 16, 0.22, 0.02);
      const hole = flat ? blob(0, 0, 7, 12, 0.35, 0.02) : null;
      out += '<g class="glink" style="--i:' + k + ';--d:' + (k - n / 2) + '" transform="translate(' + r1(x) + ' ' + r1(y) + ') rotate(' + (-ang) + ')">';
      out += '<path d="' + brush(link, 0.5) + (hole ? ' ' + brush(hole, 0.3) : '') + '" fill="#5a5a66" fill-rule="evenodd"/>';
      out += '<path d="M-8 -3 Q0 -6 8 -3" stroke="#a8acb8" stroke-width="1.6" fill="none"/>';
      out += ink(brush(link, 0.5), 1.4, 0.85) + '</g>';
    }
    return out + '</svg>';
  },

  /**
   * Titanic: a collar of storm cloud, 400 by 120 units, that wraps round the titan's shoulders
   * as it rises into the sky: piled grey puffs, darker underneath, lit along the top, with a few
   * little birds (class "cbird" with --i) wheeling round it.
   */
  storyCloudCollar() {
    let out = '<svg viewBox="0 0 400 120" style="overflow:visible">';
    const puffs = [[40, 80, 40], [100, 70, 50], [170, 76, 46], [230, 72, 52], [300, 74, 48], [360, 82, 40], [130, 92, 40], [270, 94, 42], [200, 96, 44]];
    puffs.forEach(([x, y, r], k) => {
      const p = blob(x, y, r, 11, 0.62, 0.2);
      out += wash(p, k % 2 ? '#8a8a98' : '#a0a0ac', 3, 2, 0.35);
      out += '<path d="' + brush(p.slice(6, 11), 2, false) + '" stroke="#e8e4dc" stroke-width="3" fill="none" opacity=".7"/>';
      out += '<path d="' + brush(p.slice(0, 5), 2, false) + '" stroke="#5a5a68" stroke-width="4" fill="none" opacity=".5"/>';
      out += ink(brush(p, 2), 1, 0.35);
    });
    for (let k = 0; k < 6; k++) {
      const x = 40 + k * 64, y = 20 + (k % 3) * 10;
      out += '<g class="cbird" style="--i:' + k + ';transform-origin:' + x + 'px ' + y + 'px"><path d="M' + (x - 8) + ' ' + y + ' Q' + (x - 4) + ' ' + (y - 5) + ' ' + x + ' ' + y + ' Q' + (x + 4) + ' ' + (y - 5) + ' ' + (x + 8) + ' ' + y + '" stroke="' + INK + '" stroke-width="1.6" fill="none"/></g>';
    }
    return out + '</svg>';
  },

  /**
   * Primordial: the young Earth, still molten, 200 by 200 units: a dark crust cracked all over
   * with glowing lava seams, bright magma oceans, and a red-hot rim (class "mcrust" pulses).
   */
  storyMoltenEarth() {
    let out = '<svg viewBox="0 0 200 200" style="overflow:visible">';
    const ball = blob(100, 100, 86, 30, 1, 0.02);
    out += wash(ball, '#3a1a14', 2, 1, 0.4);
    // Magma oceans: bright blotches.
    for (const [x, y, r] of [[70, 76, 26], [130, 118, 30], [96, 150, 16], [140, 60, 14]]) {
      const sea = blob(x, y, r, 11, 0.8, 0.3);
      out += wash(sea, '#ff7a1a', 1.5, 1, 0.45);
      out += wash(blob(x, y, r * 0.5, 9, 0.8, 0.3), '#ffd27a', 1, 0);
    }
    // Lava seams running between the plates of crust.
    let seams = '';
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * 2 * Math.PI + 0.3, pts = [];
      for (let j = 0; j <= 5; j++) {
        const r = 20 + j * 13, w = Math.sin(j * 1.7 + k) * 0.25;
        pts.push([100 + Math.cos(a + w) * r, 100 + Math.sin(a + w) * r]);
      }
      seams += '<path d="' + brush(pts, 2, false) + '" stroke="#ffb03b" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    }
    out += '<g class="mcrust">' + seams + '</g>';
    // Night side shading, and a hot glowing rim.
    out += '<path d="' + brush(ball, 1) + '" fill="#000" opacity=".25" transform="translate(16 12) scale(.92)" style="transform-origin:100px 100px"/>';
    out += '<path d="' + brush(ball, 1) + '" fill="none" stroke="#ff5e1a" stroke-width="6" opacity=".55"/>';
    out += ink(brush(ball, 1), 2.4, 0.85);
    return out + '</svg>';
  },

  /**
   * Primordial: a ring of dust and rocks round a newborn star, 400 by 140 units, seen at a
   * slant: bands of reddish dust and a scatter of inked pebbles (class "dring" turns them).
   */
  storyDustDisk() {
    let out = '<svg viewBox="0 0 400 140" style="overflow:visible">';
    for (const [rx, ry, col, op] of [[196, 64, '#8a5a3a', 0.35], [160, 52, '#b8784a', 0.45], [120, 40, '#d89a5a', 0.5], [80, 26, '#ffc87a', 0.5]]) {
      out += '<ellipse cx="200" cy="70" rx="' + rx + '" ry="' + ry + '" fill="none" stroke="' + col + '" stroke-width="' + r1(ry * 0.45) + '" opacity="' + op + '"/>';
    }
    let pebbles = '';
    for (let k = 0; k < 34; k++) {
      const a = between(0, 2 * Math.PI), r = between(70, 190), x = 200 + Math.cos(a) * r, y = 70 + Math.sin(a) * r * 0.33, s = between(2, 5);
      const p = blob(x, y, s, 6, 0.8, 0.3);
      pebbles += '<path d="' + brush(p, 0.4) + '" fill="#6a4a3a" stroke="' + INK + '" stroke-width=".7"/>';
    }
    out += '<g class="dring">' + pebbles + '</g>';
    return out + '</svg>';
  },

  /**
   * Primordial: a plesiosaur swimming right, painted in detail, 300 by 140 units: a broad teardrop
   * body, dark above and pale beneath, dappled with spots and rippled light, four long paddle
   * flippers with their finger bones showing (each class "pflip" with --i, which row), a short
   * tail with a fin, and a long neck creased with folds up to a narrow head with a big eye and a
   * jaw full of interlocking needle teeth.
   */
  storyPlesiosaur() {
    const f = n => n.toFixed(1), SKIN = '#3a6a6a', BACK = '#2a4e52', BELLY = '#c8dcc0', FAR = '#24464a';
    let out = '<svg viewBox="0 0 300 140" style="overflow:visible">';
    const flipper = (x, y, i, far, len, dip = 0.5) => {
      // A long hydrofoil paddle from its root at (x, y) to a point: broad near the root, with a
      // curved leading edge and a fuller trailing edge.
      const tip = [x - len * (1.36 - dip), y + len * dip], dx = tip[0] - x, dy = tip[1] - y, L = Math.hypot(dx, dy);
      const nx = dy / L, ny = -dx / L;   // towards the leading (upper) edge
      const P = (u, v) => f(x + dx * u + nx * v) + ' ' + f(y + dy * u + ny * v);
      const d = 'M' + P(0, 5) + ' C' + P(0.35, L * 0.11) + ' ' + P(0.75, L * 0.06) + ' ' + P(1, 0) + ' C' + P(0.62, -L * 0.15) + ' ' + P(0.25, -L * 0.2) + ' ' + P(0, -6) + ' Z';
      const pts = pathPoints(d, 3);
      let g = wash(pts, far ? FAR : SKIN, 0.4, 0) + '<path d="M' + P(0.04, 4) + ' C' + P(0.35, L * 0.09) + ' ' + P(0.75, L * 0.045) + ' ' + P(0.97, 0) + '" fill="none" stroke="' + (far ? '#3a6066' : '#6a9a94') + '" stroke-width="1.4"/>';
      for (let k = 1; k <= 4; k++) { const v = L * (0.06 - k * 0.045); g += '<path d="M' + P(0.05, v * 0.6) + ' Q' + P(0.45, v) + ' ' + P(0.85 - k * 0.04, v * 0.4) + '" fill="none" stroke="' + (far ? '#1a3a3e' : '#2a5454') + '" stroke-width=".6" opacity=".8"/>'; }   // finger bones under the skin
      g += ink(brush(pts, 0.2), 1, 0.85);
      return '<g class="pflip" style="--i:' + i + ';transform-origin:' + x + 'px ' + y + 'px">' + g + '</g>';
    };
    out += flipper(156, 94, 0, true, 62, 0.72) + flipper(88, 96, 1, true, 54, 0.72);   // the far pair, in a downstroke
    // The tail, with a little diamond fin.
    out += '<path d="M1 80 L10 69 L20 79 L10 91 Z" fill="' + BACK + '" stroke="' + INK + '" stroke-width=".9"/>';
    // The neck, long and creased, curving up and forward to the head.
    const neck = pathPoints('M160 68 C190 58 212 40 236 28 C250 22 262 20 272 22 L276 33 C264 32 252 35 240 41 C216 54 198 76 178 90 Z', 4);
    out += wash(neck, SKIN, 0.6, 1, 0.35);
    out += '<path d="M176 88 C196 74 214 56 240 43 C252 37 264 34 276 34" fill="none" stroke="' + BELLY + '" stroke-width="2.6" opacity=".8"/>';   // pale throat
    for (let k = 0; k < 8; k++) { const x = 190 + k * 10, y = x < 236 ? 78 - (x - 170) * 0.66 : 34.4 - (x - 236) * 0.22, hw = 8 - k * 0.5; out += '<path d="M' + f(x) + ' ' + f(y - hw * 0.8) + ' q2.4 ' + f(hw * 0.8) + ' 0 ' + f(hw * 1.6) + '" fill="none" stroke="' + BACK + '" stroke-width=".9" opacity=".8"/>'; }   // creases
    out += '<path d="M162 66 C190 56 212 38 236 26 C250 20 262 18 270 20" fill="none" stroke="#6a9a94" stroke-width="1.2" opacity=".8"/>';
    out += ink(brush(neck, 0.4), 1.3, 0.85);
    const body = pathPoints('M4 80 C22 72 48 58 86 56 C124 52 154 56 174 66 C186 74 186 90 174 98 C146 112 102 114 70 108 C44 104 26 94 14 78 Z', 5);
    out += wash(body, SKIN, 1, 1, 0.35);
    out += wash(pathPoints('M22 76 C40 64 70 58 100 57 C130 56 156 60 172 68 C150 66 120 66 96 68 C70 70 44 76 22 76 Z', 5), BACK, 0.5, 0);   // the dark back
    out += wash(pathPoints('M36 94 C70 108 124 110 170 96 C154 108 104 114 70 108 C54 106 44 100 36 94 Z', 5), BELLY, 0.5, 0);   // the pale belly
    for (const [x, y, r] of [[60, 74, 2.6], [76, 70, 2], [92, 76, 2.8], [108, 70, 2.2], [124, 76, 2.6], [140, 71, 2], [154, 78, 2.4], [84, 84, 1.8], [116, 86, 2], [48, 82, 1.8]]) out += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + BACK + '" opacity=".75"/>';   // dapples
    out += '<path d="M40 70 q8 -3 16 0 M78 62 q10 -3 20 0 M118 60 q10 -2 18 1" fill="none" stroke="#a8e0d8" stroke-width="1.2" opacity=".7"/>';   // rippled light from the surface
    out += ink(brush(body, 0.6), 1.5, 0.85);
    // The head: a narrow skull and long jaws full of teeth.
    const head = pathPoints('M266 18 C276 12 290 14 298 22 L299 25 C290 27 282 29 272 32 C266 29 263 24 266 18 Z', 2);
    out += wash(head, SKIN, 0.3, 0) + '<path d="M270 30 L298 25 L296 28 L272 34 Z" fill="' + BELLY + '" stroke="' + INK + '" stroke-width=".6"/>';
    for (let k = 0; k < 7; k++) { const x = 276 + k * 3.2; out += '<path d="M' + f(x) + ' ' + f(27.8 - k * 0.4) + ' l.9 2.6 l.9 -2.6 M' + f(x + 1.6) + ' ' + f(30.4 - k * 0.45) + ' l.8 -2.2 l.8 2.2" fill="#fffaf0" stroke="' + INK + '" stroke-width=".25"/>'; }   // interlocking teeth
    out += ink(brush(head, 0.2), 1.2, 0.9);
    out += '<circle cx="280" cy="20.6" r="2.8" fill="#fff6d8" stroke="' + INK + '" stroke-width=".7"/><circle cx="280.6" cy="20.6" r="1.6" fill="' + INK + '"/><circle cx="281.2" cy="20" r=".5" fill="#fff"/>';
    out += '<circle cx="292" cy="19" r=".8" fill="' + INK + '"/><path d="M277 16.6 Q280 15.4 283 16.6" stroke="' + INK + '" stroke-width=".6" fill="none"/>';   // a nostril and a brow
    // The near flippers, on top.
    out += flipper(134, 92, 2, false, 74) + flipper(66, 94, 3, false, 64);
    return out + '</svg>';
  },

  /**
   * Primordial: a giant dragonfly, 120 by 80 units, seen from above: a long segmented body in
   * metallic green, big eyes, and four veined, see-through wings (class "dfwing", which buzz).
   */
  storyDragonfly() {
    let out = '<svg viewBox="0 0 120 80" style="overflow:visible">';
    let wings = '';
    for (const [y, len, dir] of [[30, 54, -1], [34, 50, -1], [30, 54, 1], [34, 50, 1]]) {
      const w = pathPoints('M54 ' + y + ' C' + (54 + 10) + ' ' + (y + dir * 30) + ' ' + (54 + len * 0.7) + ' ' + (y + dir * 34) + ' ' + (54 + len * 0.6) + ' ' + (y + dir * 18) + ' C' + (54 + len * 0.4) + ' ' + (y + dir * 8) + ' ' + 60 + ' ' + (y + dir * 4) + ' 54 ' + y + ' Z', 4);
      wings += wash(w, '#d8f0ff', 0.4, 0).replace(/fill="#d8f0ff"/g, 'fill="#d8f0ff" fill-opacity=".55"') + ink(brush(w, 0.3), 0.9, 0.6);
      wings += '<path d="M56 ' + y + ' Q' + (54 + len * 0.3) + ' ' + (y + dir * 16) + ' ' + (54 + len * 0.6) + ' ' + (y + dir * 18) + '" stroke="#7a9ab0" stroke-width=".6" fill="none"/>';
    }
    out += '<g class="dfwing" style="transform-origin:56px 32px">' + wings + '</g>';
    // Body: thorax and a long tail of segments.
    for (let k = 0; k < 9; k++) {
      out += '<ellipse cx="' + (44 - k * 5) + '" cy="32" rx="3.6" ry="2.6" fill="' + (k % 2 ? '#2a8a6a' : '#3aa880') + '" stroke="' + INK + '" stroke-width=".7"/>';
    }
    out += '<ellipse cx="56" cy="32" rx="9" ry="6" fill="#2a8a6a" stroke="' + INK + '" stroke-width="1"/>';
    out += '<circle cx="68" cy="28" r="5" fill="#4ac0e0" stroke="' + INK + '" stroke-width="1"/><circle cx="68" cy="36" r="5" fill="#4ac0e0" stroke="' + INK + '" stroke-width="1"/>';
    out += '<circle cx="69.5" cy="27" r="1.4" fill="#fff"/><circle cx="69.5" cy="35" r="1.4" fill="#fff"/>';
    return out + '</svg>';
  },

  /**
   * Primordial: a stegosaurus, 220 by 140 units, walking right: a hunched body with two rows of
   * tall back plates, a spiked tail, a small low head, and legs (class "slegs" with --i) that plod.
   */
  storyStego() {
    let out = '<svg viewBox="0 0 220 140" style="overflow:visible">';
    const skin = '#6a8a4a', plate = '#c8602a';
    [[60, 0], [80, 1], [140, 2], [160, 3]].forEach(([x, i]) => {
      out += '<g class="slegs" style="--i:' + i + ';transform-origin:' + x + 'px 96px"><path d="M' + (x - 8) + ' 94 L' + (x - 9) + ' 134 L' + (x + 8) + ' 134 L' + (x + 7) + ' 94 Z" fill="' + (i % 2 ? '#5a7a3a' : skin) + '" stroke="' + INK + '" stroke-width="1.2"/>'
        + '<path d="M' + (x - 10) + ' 134 l4 -3 l4 3 l4 -3 l4 3" stroke="' + INK + '" stroke-width="1" fill="none"/></g>';
    });
    // Back plates, two staggered rows, tallest over the hips.
    for (let k = 0; k < 9; k++) {
      const u = k / 8, x = 40 + u * 130, base = 70 - Math.sin(u * Math.PI) * 30, h = 14 + Math.sin(u * Math.PI) * 26;
      const p = polyPts([[x - 9, base + 6], [x, base - h], [x + 9, base + 6]], 6);
      out += wash(p, k % 2 ? '#a84a1a' : plate, 0.6, 0) + '<path d="M' + x + ' ' + r1(base - h + 6) + ' L' + x + ' ' + (base + 2) + '" stroke="#ffd27a" stroke-width="1"/>' + ink(brush(p, 0.4), 1.2, 0.85);
    }
    // The body: high in the middle, low at the shoulders, with the tail behind.
    const body = pathPoints('M4 80 C20 70 40 60 70 46 C100 34 130 34 160 48 C180 58 196 70 206 82 C200 90 186 96 170 98 L50 100 C30 98 14 92 4 80 Z', 6);
    out += wash(body, skin, 1.5, 1, 0.4);
    out += '<path d="M40 92 C80 100 140 100 180 92" stroke="#a8b86a" stroke-width="6" fill="none" opacity=".6"/>';
    out += ink(brush(body, 0.8), 1.8, 0.85);
    // Tail spikes and the little head.
    out += '<path d="M10 76 L0 62 M18 72 L10 58 M8 84 L-4 82" stroke="#f4ecd8" stroke-width="3" stroke-linecap="round"/>';
    out += '<path d="M10 76 L0 62 M18 72 L10 58 M8 84 L-4 82" stroke="' + INK + '" stroke-width="1" opacity=".7"/>';
    const head = pathPoints('M196 78 C206 74 216 78 220 86 C214 90 206 92 198 90 Z', 3);
    out += wash(head, skin, 0.4, 0) + ink(brush(head, 0.3), 1.3, 0.9);
    out += '<circle cx="208" cy="81" r="1.5" fill="' + INK + '"/><path d="M212 88 Q216 88 219 86" stroke="' + INK + '" stroke-width=".9" fill="none"/>';
    return out + '</svg>';
  },

  /**
   * Primordial: a tyrannosaur roaring on a crag, 240 by 200 units, in dark silhouette against
   * the dawn with a rim of light: huge head thrown back (jaw class "rjaw" opens), tiny arms,
   * a heavy tail, standing on a rocky outcrop.
   */
  storyRex() {
    let out = '<svg viewBox="0 0 240 200" style="overflow:visible">';
    const crag = pathPoints('M20 200 L40 164 L70 156 L110 160 L150 150 L190 162 L220 200 Z', 8);
    out += wash(crag, '#3a2a2a', 1.5, 1, 0.4) + ink(brush(crag, 1), 1.6, 0.8);
    const dark = '#2a1e22', rim = '#ffb070';
    const body = pathPoints('M20 112 C40 104 70 92 100 88 C120 86 138 90 150 100 C160 110 162 126 154 138 L140 140 L134 158 L122 158 L124 138 L100 136 L94 160 L80 160 L84 132 C60 126 40 120 20 112 Z', 6);
    out += wash(body, dark, 1.2, 1, 0.4);
    out += '<path d="' + brush(body.slice(0, Math.floor(body.length / 2)), 1, false) + '" stroke="' + rim + '" stroke-width="2.6" fill="none" opacity=".8"/>';
    out += ink(brush(body, 0.8), 1.6, 0.9);
    out += '<path d="M150 112 l8 6 l-2 6 M146 118 l7 5" stroke="' + dark + '" stroke-width="3" stroke-linecap="round" fill="none"/>';
    // Neck and head thrown back, roaring.
    const head = pathPoints('M140 96 C146 76 156 60 172 50 C186 42 206 40 214 48 C216 56 208 60 196 62 C188 64 182 72 178 84 C170 96 156 102 140 96 Z', 4);
    out += wash(head, dark, 0.8, 0) + '<path d="M150 70 C160 54 180 44 206 42" stroke="' + rim + '" stroke-width="2.4" fill="none" opacity=".8"/>' + ink(brush(head, 0.5), 1.6, 0.9);
    out += '<circle cx="190" cy="52" r="2.2" fill="#ffd27a"/>';
    out += '<path d="M200 46 l2 4 l2 -4 l2 4 l2 -4" stroke="#fffaf0" stroke-width="1.1" fill="none"/>';
    const jaw = pathPoints('M180 72 C190 70 204 66 212 62 C210 70 200 76 186 80 Z', 3);
    out += '<g class="rjaw" style="transform-origin:180px 74px">' + wash(jaw, dark, 0.4, 0) + '<path d="M188 72 l2 -3 l2 3 l2 -3 l2 3 l2 -3" stroke="#fffaf0" stroke-width="1" fill="none"/>' + ink(brush(jaw, 0.3), 1.3, 0.9) + '</g>';
    return out + '</svg>';
  },

  /**
   * Primordial: the first fish to crawl onto land, 120 by 60 units, facing right: a lobe-finned
   * fish with stubby leg-like fins (class "tfins" with --i, which paddle), wet scales and a
   * wide-eyed, determined look.
   */
  storyFirstFish() {
    let out = '<svg viewBox="0 0 120 60" style="overflow:visible">';
    const skin = '#7a8a5a', spot = '#5a6a3a';
    [[44, 0], [76, 1]].forEach(([x, i]) => {
      out += '<g class="tfins" style="--i:' + i + ';transform-origin:' + x + 'px 40px"><path d="M' + x + ' 40 C' + (x + 2) + ' 50 ' + (x + 10) + ' 56 ' + (x + 16) + ' 56 C' + (x + 12) + ' 50 ' + (x + 10) + ' 46 ' + (x + 8) + ' 40 Z" fill="#6a7a4a" stroke="' + INK + '" stroke-width="1"/>'
        + '<path d="M' + (x + 10) + ' 56 l-2 2 M' + (x + 14) + ' 56 l0 3 M' + (x + 17) + ' 55 l2 2" stroke="' + INK + '" stroke-width=".8"/></g>';
    });
    const body = pathPoints('M4 30 C10 22 20 20 30 24 C50 16 80 16 100 22 C110 25 118 30 118 34 C114 40 104 44 92 44 C70 48 46 46 30 40 C20 42 10 40 4 30 Z', 5);
    out += wash(body, skin, 1, 1, 0.4);
    out += '<path d="M30 40 C60 46 90 44 112 36" stroke="#c8c890" stroke-width="5" fill="none" opacity=".6"/>';
    for (let k = 0; k < 10; k++) out += '<path d="M' + (36 + k * 7) + ' ' + (24 + (k % 2)) + ' q3 4 0 8" stroke="' + spot + '" stroke-width="1" fill="none"/>';
    out += '<path d="M4 30 L0 18 L12 26 M4 30 L0 42 L12 36" fill="#6a7a4a" stroke="' + INK + '" stroke-width="1"/>';
    out += '<path d="M54 18 C58 10 66 10 70 18" fill="#6a7a4a" stroke="' + INK + '" stroke-width="1"/>';
    out += ink(brush(body, 0.5), 1.4, 0.85);
    out += '<circle cx="104" cy="28" r="4.4" fill="#fffaf0" stroke="' + INK + '" stroke-width="1"/><circle cx="105.5" cy="28" r="2" fill="' + INK + '"/>';
    out += '<path d="M108 37 Q113 38 116 35" stroke="' + INK + '" stroke-width="1" fill="none"/>';
    out += '<path d="M60 22 l3 -6 M82 22 l2 -6" stroke="#dff6ff" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>';
    return out + '</svg>';
  },

  /**
   * Primordial: a dinosaur nest in the ferns, 160 by 100 units: a ring of twigs and leaves with
   * five speckled eggs; each egg (class "pegg2" with --i) cracks open to show a baby's head.
   */
  storyNest() {
    let out = '<svg viewBox="0 0 160 100" style="overflow:visible">';
    const nest = pathPoints('M8 70 C10 54 40 46 80 46 C120 46 150 54 152 70 C150 88 120 98 80 98 C40 98 10 88 8 70 Z', 6);
    out += wash(nest, '#8a6a3a', 1.5, 1, 0.4);
    for (let k = 0; k < 26; k++) {
      const a = k / 26 * 2 * Math.PI, x = 80 + Math.cos(a) * 66, y = 72 + Math.sin(a) * 22;
      out += '<path d="M' + r1(x - 10) + ' ' + r1(y + between(-3, 3)) + ' L' + r1(x + 10) + ' ' + r1(y + between(-3, 3)) + '" stroke="' + (k % 3 ? '#6a4a2a' : '#a8844a') + '" stroke-width="2" stroke-linecap="round"/>';
    }
    out += ink(brush(nest, 0.8), 1.4, 0.7);
    [[46, 62], [66, 58], [88, 58], [110, 62], [78, 70]].forEach(([x, y], i) => {
      const egg = blob(x, y, 11, 14, 1.3, 0.02);
      let spots = '';
      for (let k = 0; k < 5; k++) spots += '<circle cx="' + r1(x + between(-6, 6)) + '" cy="' + r1(y + between(-9, 9)) + '" r="1.4" fill="#8a6a4a" opacity=".7"/>';
      out += '<g class="pegg2" style="--i:' + i + '">'
        + '<g class="baby"><circle cx="' + x + '" cy="' + (y - 12) + '" r="7" fill="#8ab86a" stroke="' + INK + '" stroke-width="1"/>'
        + '<circle cx="' + (x + 2.5) + '" cy="' + (y - 14) + '" r="1.4" fill="' + INK + '"/><path d="M' + (x + 2) + ' ' + (y - 9) + ' q3 1 5 -1" stroke="' + INK + '" stroke-width=".8" fill="none"/></g>'
        + '<g class="shell">' + wash(egg, '#f4ecd8', 0.3, 0) + spots + ink(brush(egg, 0.2), 1.1, 0.85) + '</g>'
        + '<path class="crackline" d="M' + (x - 9) + ' ' + (y - 2) + ' l4 -3 l3 4 l4 -4 l3 3 l4 -2" stroke="' + INK + '" stroke-width="1" fill="none"/></g>';
    });
    // Fern fronds round the nest.
    for (const [x, s] of [[4, -1], [156, 1]]) {
      let frond = '<path d="M' + x + ' 96 Q' + (x + s * 10) + ' 60 ' + (x + s * 4) + ' 30" stroke="#3a6a2a" stroke-width="2" fill="none"/>';
      for (let k = 0; k < 6; k++) frond += '<path d="M' + r1(x + s * (8 - k * 0.6)) + ' ' + (88 - k * 10) + ' l' + (s * 12) + ' -6" stroke="#4a8a3a" stroke-width="3" stroke-linecap="round"/>';
      out += frond;
    }
    return out + '</svg>';
  },

  /**
   * Primordial: a huge sauropod's neck and head leaning in from the edge of the page, 260 by 200
   * units: a long, wrinkled green neck curving in from the right, a gentle head chewing a fern
   * frond (class "sjaw" chews), and a big kind eye (class "seye" blinks).
   */
  storySauropodHead() {
    let out = '<svg viewBox="0 0 260 200" style="overflow:visible">';
    const skin = '#6a9a6a', shade = '#4a7a50';
    const neck = pathPoints('M260 200 C250 150 230 110 190 80 C160 58 120 46 90 48 L84 70 C114 70 146 80 172 100 C204 126 224 160 230 200 Z', 7);
    out += wash(neck, skin, 2, 1, 0.4);
    out += '<path d="M240 196 C230 150 210 116 176 92 C150 74 120 64 92 62" stroke="#b8d0a0" stroke-width="8" fill="none" opacity=".55"/>';
    for (let k = 0; k < 9; k++) {
      const u = k / 9, x = 100 + u * 140, y = 52 + u * u * 140 + 4;
      out += '<path d="M' + r1(x) + ' ' + r1(y) + ' q8 4 6 14" stroke="' + shade + '" stroke-width="1.2" fill="none"/>';
    }
    out += ink(brush(neck, 1), 1.8, 0.85);
    // The head, with a fern hanging from its mouth.
    const head = pathPoints('M92 44 C80 30 60 24 40 28 C24 32 14 42 16 54 C20 64 34 70 52 72 C66 74 80 72 90 68 Z', 5);
    out += wash(head, skin, 1, 1, 0.4) + ink(brush(head, 0.6), 1.7, 0.9);
    out += '<ellipse cx="28" cy="40" rx="3" ry="2" fill="' + shade + '"/>';
    out += '<g class="seye" style="transform-origin:58px 42px"><ellipse cx="58" cy="42" rx="7" ry="6" fill="#fffaf0" stroke="' + INK + '" stroke-width="1.2"/><circle cx="56" cy="42" r="3.4" fill="#3a2a1a"/><circle cx="55" cy="40.6" r="1.2" fill="#fff"/></g>';
    out += '<path d="M50 34 Q58 30 66 35" stroke="' + INK + '" stroke-width="1.2" fill="none"/>';
    const jaw = pathPoints('M18 56 C30 64 50 70 72 70 C64 76 44 78 28 72 C22 68 18 62 18 56 Z', 3);
    let fern = '<path d="M30 66 Q20 86 6 104" stroke="#3a6a2a" stroke-width="2" fill="none"/>';
    for (let k = 0; k < 6; k++) fern += '<path d="M' + (27 - k * 4) + ' ' + (72 + k * 6) + ' l-10 -2 M' + (27 - k * 4) + ' ' + (72 + k * 6) + ' l6 6" stroke="#4a8a3a" stroke-width="2.6" stroke-linecap="round"/>';
    out += '<g class="sjaw" style="transform-origin:72px 66px">' + fern + wash(jaw, skin, 0.5, 0) + ink(brush(jaw, 0.3), 1.4, 0.9) + '</g>';
    out += '<path d="M40 60 Q50 64 64 62" stroke="' + INK + '" stroke-width="1" fill="none"/>';
    return out + '</svg>';
  },

  /**
   * Primordial: the first flower, a magnolia, 60 by 80 units: a woody stem with two glossy
   * leaves and a cup of pink-white petals (class "mpetal" with --i) that open one by one.
   */
  storyMagnolia() {
    let out = '<svg viewBox="0 0 60 80" style="overflow:visible">';
    out += '<path d="M30 80 Q28 60 30 40" stroke="#5a3a1a" stroke-width="3" fill="none"/>';
    for (const s of [-1, 1]) {
      const leaf = pathPoints('M30 62 C' + (30 + s * 10) + ' 54 ' + (30 + s * 24) + ' 56 ' + (30 + s * 28) + ' 62 C' + (30 + s * 20) + ' 68 ' + (30 + s * 8) + ' 68 30 62 Z', 3);
      out += wash(leaf, '#3a7a3a', 0.4, 0) + '<path d="M30 62 L' + (30 + s * 24) + ' 61" stroke="#8ab86a" stroke-width=".8"/>' + ink(brush(leaf, 0.3), 1, 0.8);
    }
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * 0.4, tipX = 30 + Math.cos(a) * 26, tipY = 40 + Math.sin(a) * 26;
      const petal = pathPoints('M30 40 C' + r1(30 + Math.cos(a - 0.4) * 16) + ' ' + r1(40 + Math.sin(a - 0.4) * 16) + ' ' + r1(tipX - 3) + ' ' + r1(tipY) + ' ' + r1(tipX) + ' ' + r1(tipY)
        + ' C' + r1(tipX + 3) + ' ' + r1(tipY) + ' ' + r1(30 + Math.cos(a + 0.4) * 16) + ' ' + r1(40 + Math.sin(a + 0.4) * 16) + ' 30 40 Z', 3);
      out += '<g class="mpetal" style="--i:' + k + ';transform-origin:30px 40px">' + wash(petal, k % 2 ? '#fbe0ea' : '#fff4f6', 0.3, 0)
        + '<path d="M30 40 L' + r1(30 + Math.cos(a) * 14) + ' ' + r1(40 + Math.sin(a) * 14) + '" stroke="#e8a0b8" stroke-width="2" opacity=".6"/>' + ink(brush(petal, 0.2), 1, 0.85) + '</g>';
    }
    out += '<circle cx="30" cy="36" r="3" fill="#e0c04a" stroke="' + INK + '" stroke-width=".8"/>';
    return out + '</svg>';
  },

  /**
   * Immortal: the ouroboros, 400 by 400 units: a great serpent of fire curled in a ring, biting
   * its own tail, its scales in gold and flame (each scale group class "oscale" with --i, which
   * glows in a wave running round the ring), with a fiery crest and a burning eye.
   */
  storyOuroboros() {
    let out = '<svg viewBox="0 0 400 400" style="overflow:visible">';
    const n = 36, R = 160;
    // The body: overlapping scale segments round the ring, thick at the head, thin at the tail.
    for (let k = 0; k < n; k++) {
      const u = k / n, a = -Math.PI / 2 + 0.32 + u * (2 * Math.PI - 0.5), w = 34 - u * 22;
      const x = 200 + Math.cos(a) * R, y = 200 + Math.sin(a) * R;
      const seg = blob(x, y, w * 0.62, 10, 1, 0.06);
      out += '<g class="oscale" style="--i:' + k + '">' + wash(seg, k % 2 ? '#e0601a' : '#f0a030', 0.8, 0)
        + '<path d="M' + r1(x + Math.cos(a) * w * 0.3) + ' ' + r1(y + Math.sin(a) * w * 0.3) + ' L' + r1(x - Math.cos(a) * w * 0.3) + ' ' + r1(y - Math.sin(a) * w * 0.3) + '" stroke="#ffe08a" stroke-width="' + r1(w * 0.18) + '" stroke-linecap="round" opacity=".8"/>'
        + ink(brush(seg, 0.5), 1.2, 0.7) + '</g>';
      // Little flames licking up off the back.
      if (k % 3 === 0) {
        const fx0 = 200 + Math.cos(a) * (R + w * 0.55), fy0 = 200 + Math.sin(a) * (R + w * 0.55), ox = Math.cos(a), oy = Math.sin(a);
        out += '<path class="oflame" style="--i:' + k + '" d="M' + r1(fx0 - oy * 6) + ' ' + r1(fy0 + ox * 6) + ' Q' + r1(fx0 + ox * 22) + ' ' + r1(fy0 + oy * 22) + ' ' + r1(fx0 + ox * 26 + oy * 4) + ' ' + r1(fy0 + oy * 26 - ox * 4)
          + ' Q' + r1(fx0 + ox * 12) + ' ' + r1(fy0 + oy * 12) + ' ' + r1(fx0 + oy * 6) + ' ' + r1(fy0 - ox * 6) + ' Z" fill="#ffb03b" stroke="' + INK + '" stroke-width=".7"/>';
      }
    }
    // The head at the top of the ring, jaws closed on the tip of the tail.
    const head = pathPoints('M196 22 C214 14 240 16 256 28 C266 36 266 50 254 56 C238 62 214 60 198 52 C186 44 186 30 196 22 Z', 4);
    out += wash(head, '#e0601a', 1, 1, 0.4) + ink(brush(head, 0.5), 1.8, 0.85);
    out += '<path d="M200 22 C204 6 220 0 232 4 C226 10 222 14 220 20 M214 18 C222 2 240 0 250 8 C242 12 238 16 236 22" fill="#ffb03b" stroke="' + INK + '" stroke-width="1"/>';
    out += '<ellipse cx="236" cy="34" rx="5" ry="4" fill="#fff2b0" stroke="' + INK + '" stroke-width="1"/><ellipse cx="237" cy="34" rx="1.5" ry="3.4" fill="' + INK + '"/>';
    out += '<path d="M254 50 L262 46 L258 54 Z M246 54 L250 60 L242 58 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width=".6"/>';
    out += '<path d="M198 46 C214 50 236 52 256 48" stroke="' + INK + '" stroke-width="1.2" fill="none"/>';
    return out + '</svg>';
  },

  /**
   * Immortal: a heart of embers, 100 by 90 units: a heart-shaped lump of coal cracked with
   * glowing seams (class "hglow", which flares with every beat) and little flames on top.
   */
  storyEmberHeart() {
    let out = '<svg viewBox="0 0 100 90" style="overflow:visible">';
    const heart = pathPoints('M50 86 C30 70 6 54 6 30 C6 14 18 4 31 4 C40 4 46 9 50 17 C54 9 60 4 69 4 C82 4 94 14 94 30 C94 54 70 70 50 86 Z', 4);
    out += wash(heart, '#3a1a14', 1, 1, 0.45);
    let seams = '';
    for (const pts of [[[22, 22], [34, 34], [30, 48], [44, 58]], [[50, 20], [52, 36], [62, 46], [56, 64]], [[78, 24], [68, 34], [74, 46]], [[40, 40], [50, 50], [48, 70]]]) {
      seams += '<path d="' + brush(pts, 1.2, false) + '" stroke="#ffb03b" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    }
    out += '<g class="hglow">' + wash(blob(50, 40, 22, 9, 0.9, 0.2), '#ff5e1a', 1, 0).replace('<path', '<path opacity=".55"') + seams + '</g>';
    out += ink(brush(heart, 0.5), 1.8, 0.9);
    for (const [x, h] of [[30, 14], [50, 18], [70, 12]]) {
      out += '<path d="M' + (x - 5) + ' ' + (x === 50 ? 16 : 8) + ' Q' + x + ' ' + (-h + 10) + ' ' + (x + 5) + ' ' + (x === 50 ? 16 : 8) + ' Z" fill="#ff7a1a" stroke="' + INK + '" stroke-width=".7"/>';
    }
    return out + '</svg>';
  },

  /**
   * Immortal: a phoenix chick, 80 by 80 units: a round fluffy baby bird of flame with stubby
   * wings (class "cwing2", which flap), big eyes, a tiny beak and a curl of fire on its head.
   */
  storyPhoenixChick() {
    let out = '<svg viewBox="0 0 80 80" style="overflow:visible">';
    for (const s of [-1, 1]) {
      const w = pathPoints('M' + (40 + s * 18) + ' 44 C' + (40 + s * 34) + ' 34 ' + (40 + s * 38) + ' 46 ' + (40 + s * 34) + ' 56 C' + (40 + s * 28) + ' 56 ' + (40 + s * 24) + ' 54 ' + (40 + s * 18) + ' 52 Z', 3);
      out += '<g class="cwing2" style="--s:' + s + ';transform-origin:' + (40 + s * 18) + 'px 48px">' + wash(w, '#ff7a1a', 0.4, 0) + ink(brush(w, 0.3), 1.1, 0.85) + '</g>';
    }
    const body = blob(40, 48, 22, 16, 1, 0.12);
    out += wash(body, '#ffb03b', 1, 1, 0.4);
    out += wash(blob(40, 54, 12, 10, 0.8, 0.1), '#ffe08a', 0.5, 0);
    out += ink(brush(body, 0.8), 1.5, 0.85);
    out += '<path d="M40 28 C36 18 42 10 48 12 C44 16 46 20 44 26" fill="#ff5e1a" stroke="' + INK + '" stroke-width=".9"/>';
    out += '<circle cx="33" cy="42" r="4.4" fill="#fffaf0" stroke="' + INK + '" stroke-width="1"/><circle cx="34" cy="42" r="2.4" fill="' + INK + '"/><circle cx="35" cy="41" r=".8" fill="#fff"/>';
    out += '<circle cx="47" cy="42" r="4.4" fill="#fffaf0" stroke="' + INK + '" stroke-width="1"/><circle cx="48" cy="42" r="2.4" fill="' + INK + '"/><circle cx="49" cy="41" r=".8" fill="#fff"/>';
    out += '<path d="M37 48 L43 48 L40 53 Z" fill="#e0a92e" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<path d="M34 68 l-2 6 M46 68 l2 6" stroke="#e0a92e" stroke-width="2" stroke-linecap="round"/>';
    return out + '</svg>';
  },

  /**
   * Immortal: a bronze brazier of an ancient fire temple, 60 by 110 units: a tall fluted
   * stand, a wide bowl with a key pattern, and a fire (class "bzfire") that lights.
   */
  storyBrazier() {
    let out = '<svg viewBox="0 0 60 110" style="overflow:visible">';
    const stand = polyPts([[24, 106], [26, 52], [34, 52], [36, 106]], 8);
    out += wash(stand, '#8a5a2a', 0.5, 0) + '<path d="M28 56 L28 102 M32 56 L32 102" stroke="#c8904a" stroke-width="1"/>' + ink(brush(stand, 0.3), 1.2, 0.85);
    out += '<path d="M14 108 L30 98 L46 108 Z" fill="#6a4020" stroke="' + INK + '" stroke-width="1.2"/>';
    const bowl = pathPoints('M4 34 L56 34 C54 46 44 54 30 54 C16 54 6 46 4 34 Z', 4);
    out += wash(bowl, '#a8743a', 0.6, 0);
    out += '<path d="M8 40 l4 0 l0 4 l4 0 l0 -4 l4 0 l0 4 l4 0 l0 -4 l4 0 l0 4 l4 0 l0 -4 l4 0 l0 4 l4 0 l0 -4 l4 0" stroke="#ffd27a" stroke-width="1" fill="none"/>';
    out += ink(brush(bowl, 0.4), 1.4, 0.9);
    out += '<g class="bzfire" style="transform-origin:30px 34px">';
    [[30, 34, 26, '#ff5e1a'], [22, 30, 14, '#ff9a2a'], [38, 30, 16, '#ff9a2a'], [30, 22, 10, '#fff2b0']].forEach(([x, w, h, col], i) => {
      out += '<path class="bflame" style="--i:' + i + ';transform-origin:' + x + 'px 34px" d="M' + (x - w / 2.4) + ' 34 C' + (x - w / 2.4) + ' ' + (34 - h * 0.6) + ' ' + (x - 2) + ' ' + (34 - h * 0.8) + ' ' + x + ' ' + (34 - h - 6)
        + ' C' + (x + 2) + ' ' + (34 - h * 0.8) + ' ' + (x + w / 2.4) + ' ' + (34 - h * 0.6) + ' ' + (x + w / 2.4) + ' 34 Z" fill="' + col + '" stroke="' + (i ? 'none' : INK) + '" stroke-width=".9"/>';
    });
    return out + '</g></svg>';
  },

  /**
   * Immortal: the statue of an old king, 100 by 220 units, on a plinth: crowned and robed, a
   * sceptre in hand. Its pieces (class "kpiece" with --i: crown, head, arms, body, plinth)
   * crack and fall away one by one as the years pass, while the card stays.
   */
  storyKingStatue() {
    let out = '<svg viewBox="0 0 100 220" style="overflow:visible">';
    const stone = '#b8b0a0', shade = '#8a8474';
    const piece = (i, inner) => '<g class="kpiece" style="--i:' + i + ';--dx:' + ((i % 2 ? 1 : -1) * (10 + i * 6)) + 'px">' + inner + '</g>';
    // The plinth.
    const plinth = boxPts(10, 186, 90, 220, 10);
    out += piece(4, wash(plinth, shade, 0.8, 0) + '<path d="M14 196 L86 196" stroke="' + stone + '" stroke-width="2"/>' + ink(brush(plinth, 0.5), 1.4, 0.85)
      + '<path d="M30 204 L70 204 M34 210 L66 210" stroke="' + INK + '" stroke-width=".8" opacity=".5"/>');
    // The robe.
    const robe = pathPoints('M30 80 C26 120 22 160 18 186 L82 186 C78 160 74 120 70 80 Z', 6);
    out += piece(3, wash(robe, stone, 1, 1, 0.4) + '<path d="M50 84 L48 184 M38 100 C42 140 36 170 32 184 M62 100 C60 140 66 170 70 184" stroke="' + shade + '" stroke-width="1.4" fill="none"/>' + ink(brush(robe, 0.6), 1.5, 0.85));
    // Arms and the sceptre.
    const arms = pathPoints('M30 84 C20 96 18 112 26 122 L34 118 C30 108 32 98 38 90 Z M70 84 C80 96 84 108 80 120 L72 118 C74 108 70 98 62 90 Z', 4);
    out += piece(2, wash(arms, stone, 0.6, 0) + ink(brush(arms, 0.4), 1.3, 0.85)
      + '<path d="M78 120 L84 50" stroke="' + shade + '" stroke-width="4" stroke-linecap="round"/><circle cx="84" cy="46" r="6" fill="' + stone + '" stroke="' + INK + '" stroke-width="1.2"/>');
    // The head with a long beard.
    const head = blob(50, 62, 14, 12, 1.1, 0.05), beard = pathPoints('M38 66 C40 82 46 90 50 92 C54 90 60 82 62 66 C56 72 44 72 38 66 Z', 3);
    out += piece(1, wash(head, stone, 0.5, 0) + ink(brush(head, 0.3), 1.4, 0.85) + wash(beard, shade, 0.4, 0) + ink(brush(beard, 0.3), 1.1, 0.8)
      + '<path d="M43 60 Q46 62 49 60 M51 60 Q54 62 57 60" stroke="' + INK + '" stroke-width="1" fill="none"/>');
    // The crown.
    const crown = polyPts([[36, 50], [36, 36], [42, 44], [50, 32], [58, 44], [64, 36], [64, 50]], 5);
    out += piece(0, wash(crown, '#c8b890', 0.5, 0) + ink(brush(crown, 0.3), 1.3, 0.9));
    // Cracks that show as it ages (class "kcrack").
    out += '<path class="kcrack" d="M40 90 l6 14 l-4 12 l8 16 M64 140 l-6 10 l4 12 M48 52 l4 8 l-2 6" stroke="' + INK + '" stroke-width="1.2" fill="none"/>';
    return out + '</svg>';
  },

  /** Immortal: star trails, 400 by 400 units: faint arcs of stars wheeling round the pole, as in a long night's exposure. */
  storyStarTrails() {
    let out = '<svg viewBox="0 0 400 400" style="overflow:visible">';
    for (let k = 0; k < 26; k++) {
      const r = 20 + k * 7 + between(-2, 2), a0 = between(0, 2 * Math.PI), sweep = between(0.5, 1.2);
      const x0 = 200 + Math.cos(a0) * r, y0 = 200 + Math.sin(a0) * r, x1 = 200 + Math.cos(a0 + sweep) * r, y1 = 200 + Math.sin(a0 + sweep) * r;
      const col = pickA(['#fff6d8', '#dfe8ff', '#ffd8b0']);
      out += '<path d="M' + r1(x0) + ' ' + r1(y0) + ' A' + r1(r) + ' ' + r1(r) + ' 0 0 1 ' + r1(x1) + ' ' + r1(y1) + '" stroke="' + col + '" stroke-width="' + r1(between(0.8, 2)) + '" fill="none" stroke-linecap="round" opacity="' + r1(between(0.4, 0.9)) + '"/>';
      out += '<circle cx="' + r1(x1) + '" cy="' + r1(y1) + '" r="1.6" fill="#fff"/>';
    }
    return out + '<circle cx="200" cy="200" r="3" fill="#fff6d8"/></svg>';
  },

  /**
   * Immortal: a flower of fire, 50 by 90 units: a dark stem with curling leaves and a bloom of
   * five flame petals (class "fpetal" with --i) round a glowing ember heart.
   */
  storyFireFlower() {
    let out = '<svg viewBox="0 0 50 90" style="overflow:visible">';
    out += '<path d="M25 90 C22 74 28 60 25 40" stroke="#4a2a1a" stroke-width="2.6" fill="none"/>';
    for (const [y, s] of [[72, -1], [60, 1]]) {
      const leaf = pathPoints('M25 ' + y + ' C' + (25 + s * 8) + ' ' + (y - 8) + ' ' + (25 + s * 16) + ' ' + (y - 6) + ' ' + (25 + s * 18) + ' ' + (y - 12) + ' C' + (25 + s * 14) + ' ' + (y + 2) + ' ' + (25 + s * 6) + ' ' + (y + 2) + ' 25 ' + y + ' Z', 3);
      out += wash(leaf, '#6a3a1a', 0.3, 0) + ink(brush(leaf, 0.2), 0.9, 0.8);
    }
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k - 2) * 0.55, tx = 25 + Math.cos(a) * 20, ty = 36 + Math.sin(a) * 20;
      out += '<path class="fpetal" style="--i:' + k + ';transform-origin:25px 36px" d="M25 36 Q' + r1(25 + Math.cos(a - 0.5) * 14) + ' ' + r1(36 + Math.sin(a - 0.5) * 14) + ' ' + r1(tx) + ' ' + r1(ty)
        + ' Q' + r1(25 + Math.cos(a + 0.5) * 14) + ' ' + r1(36 + Math.sin(a + 0.5) * 14) + ' 25 36 Z" fill="' + (k % 2 ? '#ff7a1a' : '#ffb03b') + '" stroke="' + INK + '" stroke-width=".9"/>';
    }
    out += '<circle cx="25" cy="36" r="4.4" fill="#fff2b0" stroke="' + INK + '" stroke-width=".9"/>';
    return out + '</svg>';
  },

  /**
   * Mythic: the storm god's face in the clouds, 400 by 260 units: a scowling bearded face made
   * of heaped storm cloud, brows like thunderheads, eyes that flash (class "sfeyes") and a
   * mouth that blows a gale (class "sfmouth"), with a thunderbolt raised in a cloud fist.
   */
  storyStormFace() {
    let out = '<svg viewBox="0 0 400 260" style="overflow:visible">';
    const cloud = (x, y, r, col) => { const p = blob(x, y, r, 11, 0.75, 0.22); return wash(p, col, 3, 2, 0.35) + ink(brush(p, 2), 1, 0.35); };
    // The head: a great mass of cloud.
    for (const [x, y, r] of [[200, 120, 120], [110, 110, 70], [290, 110, 70], [200, 40, 80], [140, 50, 56], [260, 50, 56]]) out += cloud(x, y, r, '#4a5070');
    // The beard: curling cloud rolling downward.
    for (const [x, y, r] of [[150, 190, 46], [200, 210, 54], [250, 190, 46], [176, 236, 34], [224, 236, 34], [200, 252, 26]]) out += cloud(x, y, r, '#5a6080');
    // Brows: dark thunderheads.
    for (const s of [-1, 1]) {
      const brow = pathPoints('M' + (200 + s * 12) + ' 96 C' + (200 + s * 40) + ' 70 ' + (200 + s * 80) + ' 70 ' + (200 + s * 100) + ' 86 C' + (200 + s * 80) + ' 84 ' + (200 + s * 44) + ' 90 ' + (200 + s * 18) + ' 108 Z', 5);
      out += wash(brow, '#2a3048', 1.2, 1, 0.4) + ink(brush(brow, 0.8), 1.4, 0.7);
    }
    // Eyes that flash with lightning.
    out += '<g class="sfeyes">';
    for (const s of [-1, 1]) {
      const eye = blob(200 + s * 52, 110, 16, 10, 0.55, 0.05);
      out += wash(eye, '#e8f0ff', 0.5, 0) + '<circle cx="' + (200 + s * 50) + '" cy="111" r="5" fill="#9fd8ff"/>' + ink(brush(eye, 0.3), 1.4, 0.8);
    }
    out += '</g>';
    // The nose and the blowing mouth.
    out += '<path d="M200 112 C192 132 190 146 200 152 C210 146 208 132 200 112" fill="#3a4060" stroke="' + INK + '" stroke-width="1" opacity=".8"/>';
    out += '<g class="sfmouth" style="transform-origin:200px 172px"><ellipse cx="200" cy="172" rx="16" ry="11" fill="#1a1e30" stroke="' + INK + '" stroke-width="1.3"/></g>';
    // A cloud fist with a raised thunderbolt.
    out += cloud(350, 60, 30, '#4a5070');
    out += '<path d="M354 50 L376 -6 L366 -4 L384 -50 L356 2 L368 0 L344 44 Z" fill="#ffe86a" stroke="' + INK + '" stroke-width="1.4"/>';
    out += '<path d="M360 30 L372 0" stroke="#fffbe0" stroke-width="2"/>';
    return out + '</svg>';
  },

  /**
   * Mythic: one of the Olympians enthroned on a cloud, 120 by 150 units. kind picks the god and
   * what they hold: 'zeus' (thunderbolt), 'poseidon' (trident), 'athena' (spear, shield, owl),
   * 'apollo' (lyre, sun crown), 'artemis' (bow, crescent), 'hermes' (winged cap, staff).
   * The figure (class "ogod") lifts its attribute when hailed.
   */
  storyOlympian(kind) {
    const robes = { zeus: '#f4f0f8', poseidon: '#bfe0f0', athena: '#e8dcc0', apollo: '#fff0c0', artemis: '#d8ecd0', hermes: '#e8e0f4' };
    const hair = { zeus: '#e8e8f0', poseidon: '#5a7a8a', athena: '#6a4a2a', apollo: '#f0c040', artemis: '#3a2a1a', hermes: '#8a5a2a' };
    let out = '<svg viewBox="0 0 120 150" style="overflow:visible">';
    // The throne: a marble seat with a high back.
    const back2 = polyPts([[30, 112], [30, 36], [60, 24], [90, 36], [90, 112]], 10);
    out += wash(back2, '#f0ece4', 1, 0) + ink(brush(back2, 0.6), 1.3, 0.75);
    out += '<path d="M36 40 L36 108 M84 40 L84 108" stroke="#d8d0c0" stroke-width="3"/>';
    // The figure.
    const robe = pathPoints('M46 62 C40 84 36 104 34 124 L86 124 C84 104 80 84 74 62 Z', 5);
    out += '<g class="ogod" style="transform-origin:60px 124px">' + wash(robe, robes[kind], 1, 1, 0.4)
      + '<path d="M48 70 C56 90 52 110 50 124 M72 70 C66 92 70 110 72 124" stroke="#c8c0b0" stroke-width="1.2" fill="none"/>' + ink(brush(robe, 0.5), 1.4, 0.85);
    out += '<circle cx="60" cy="50" r="11" fill="#f0d0b0" stroke="' + INK + '" stroke-width="1.3"/>';
    out += '<path d="M49 48 C49 36 71 36 71 48 C68 42 52 42 49 48 Z" fill="' + hair[kind] + '" stroke="' + INK + '" stroke-width=".8"/>';
    if (kind === 'zeus' || kind === 'poseidon') out += '<path d="M51 54 C52 70 58 76 60 77 C62 76 68 70 69 54 C64 58 56 58 51 54 Z" fill="' + hair[kind] + '" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<path d="M55 50 Q57 48 59 50 M61 50 Q63 48 65 50" stroke="' + INK + '" stroke-width=".9" fill="none"/>';
    // What each holds, in the raised right hand.
    out += '<path d="M72 70 L86 52" stroke="' + robes[kind] + '" stroke-width="6" stroke-linecap="round"/><circle cx="87" cy="50" r="3.6" fill="#f0d0b0" stroke="' + INK + '" stroke-width=".8"/>';
    const held = {
      zeus: '<path d="M88 50 L96 30 L91 31 L100 8 L86 34 L92 33 L84 52 Z" fill="#ffe86a" stroke="' + INK + '" stroke-width="1"/>',
      poseidon: '<path d="M87 64 L87 10 M79 20 L79 12 M95 20 L95 12 M79 20 L95 20 M87 10 L87 4" stroke="#3a7aa0" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
      athena: '<path d="M87 70 L87 4 M84 10 L87 2 L90 10 Z" stroke="#8a6a3a" stroke-width="2" fill="#c8c8d0"/><circle cx="40" cy="96" r="14" fill="#c8a040" stroke="' + INK + '" stroke-width="1.3"/><circle cx="40" cy="96" r="5" fill="#8a6a2a"/>'
        + '<g transform="translate(92 26)"><ellipse cx="0" cy="0" rx="6" ry="7" fill="#8a6a4a" stroke="' + INK + '" stroke-width=".8"/><circle cx="-2" cy="-2" r="2" fill="#ffe08a"/><circle cx="2" cy="-2" r="2" fill="#ffe08a"/></g>',
      apollo: '<path d="M80 52 C76 40 80 30 84 36 L90 44 L96 36 C100 30 104 40 100 52 Z" fill="#f0c040" stroke="' + INK + '" stroke-width="1"/><path d="M85 40 L88 52 M90 40 L90 52 M95 40 L92 52" stroke="#fff6d8" stroke-width=".7"/>'
        + [0, 1, 2, 3, 4, 5, 6].map(k => { const a = Math.PI + k / 6 * Math.PI; return '<path d="M' + r1(60 + Math.cos(a) * 13) + ' ' + r1(46 + Math.sin(a) * 13) + ' L' + r1(60 + Math.cos(a) * 20) + ' ' + r1(46 + Math.sin(a) * 20) + '" stroke="#ffd86b" stroke-width="2"/>'; }).join(''),
      artemis: '<path d="M84 20 C100 34 100 66 84 80" stroke="#8a5a2a" stroke-width="2.4" fill="none"/><path d="M84 20 L84 80" stroke="#e8e0d0" stroke-width=".8"/><path d="M52 34 C56 28 64 28 68 34 C64 31 56 31 52 34" fill="#e8ecff" stroke="' + INK + '" stroke-width=".8"/>',
      hermes: '<path d="M87 70 L87 14" stroke="#c8a040" stroke-width="2.2"/><path d="M87 20 C80 26 94 30 87 36 C80 42 94 46 87 52" stroke="#5a8a5a" stroke-width="1.6" fill="none"/><path d="M80 16 C84 10 90 10 94 16" stroke="#fffaf0" stroke-width="3" fill="none"/>'
        + '<path d="M48 42 C40 34 36 36 34 40 C40 40 44 42 48 46 M72 42 C80 34 84 36 86 40 C80 40 76 42 72 46" fill="#fffaf0" stroke="' + INK + '" stroke-width=".8"/>',
    };
    out += held[kind] + '</g>';
    // The cloud the throne sits on.
    const cloudPts = blob(60, 130, 56, 12, 0.36, 0.3);
    out += wash(cloudPts, '#fff8ec', 3, 2, 0.35) + ink(brush(cloudPts, 2), 1, 0.35);
    return out + '</svg>';
  },

  /**
   * Mythic: a beast of the zodiac drawn in stars, 160 by 120 units: kind 'lion', 'ram', 'fish', 'bull' or 'scorpion',
   * its outline in pale gold ink with bright star knots at the joints (class "sbstar" twinkles).
   */
  storyStarBeast(kind) {
    const shapes = {
      lion: [[10, 80], [30, 60], [50, 56], [56, 36], [70, 26], [86, 30], [92, 44], [84, 56], [100, 60], [130, 58], [146, 70], [150, 96], [136, 100], [130, 80], [110, 84], [90, 100], [70, 98], [60, 80], [40, 90], [30, 108]],
      ram: [[20, 90], [30, 60], [60, 54], [96, 54], [112, 40], [126, 30], [140, 34], [146, 48], [136, 58], [126, 54], [124, 66], [112, 70], [110, 96], [96, 98], [94, 76], [56, 78], [54, 100], [40, 100], [38, 76]],
      fish: [[10, 60], [30, 40], [60, 30], [96, 36], [120, 52], [150, 30], [144, 60], [150, 90], [120, 68], [96, 84], [60, 90], [30, 80]],
      bull: [[14, 96], [20, 64], [50, 52], [96, 50], [116, 40], [120, 20], [128, 36], [142, 34], [150, 20], [152, 44], [144, 60], [130, 64], [124, 96], [110, 96], [106, 76], [56, 78], [50, 100], [36, 100], [34, 78]],
      scorpion: [[10, 80], [30, 70], [60, 72], [80, 66], [100, 60], [116, 46], [128, 24], [140, 14], [150, 24], [140, 30], [130, 50], [116, 70], [90, 82], [60, 88], [30, 92], [16, 100], [6, 92]],
    };
    const pts = shapes[kind];
    let out = '<svg viewBox="0 0 160 120" style="overflow:visible">';
    out += '<path d="' + brush(pts, 1.2, true) + '" fill="#fff3c8" fill-opacity=".12" stroke="#fff3c8" stroke-width="1.6" stroke-dasharray="4 3"/>';
    if (kind === 'lion') out += '<path d="' + brush(blob(76, 38, 20, 12, 1, 0.3), 1.5) + '" fill="none" stroke="#ffe08a" stroke-width="1.2" stroke-dasharray="3 3"/>';
    if (kind === 'ram') out += '<path d="M120 36 C110 20 130 10 140 20 C148 28 140 40 132 36" stroke="#ffe08a" stroke-width="1.4" fill="none"/>';
    if (kind === 'fish') out += '<circle cx="104" cy="50" r="3" fill="none" stroke="#ffe08a" stroke-width="1.2"/>';
    if (kind === 'bull') out += '<circle cx="136" cy="46" r="2.4" fill="#ffb03b"/>';   // Aldebaran, the bull's red eye
    if (kind === 'scorpion') out += '<path d="M10 80 L0 70 M10 80 L-2 84 M30 92 L22 104" stroke="#ffe08a" stroke-width="1.2"/><circle cx="60" cy="80" r="2.6" fill="#ff7a4a"/>';   // its claws and red heart
    pts.forEach(([x, y], k) => {
      if (k % 2) return;
      out += '<g class="sbstar" style="--i:' + k + '"><path d="M' + x + ' ' + (y - 6) + ' L' + (x + 1.6) + ' ' + (y - 1.6) + ' L' + (x + 6) + ' ' + y + ' L' + (x + 1.6) + ' ' + (y + 1.6) + ' L' + x + ' ' + (y + 6) + ' L' + (x - 1.6) + ' ' + (y + 1.6) + ' L' + (x - 6) + ' ' + y + ' L' + (x - 1.6) + ' ' + (y - 1.6) + ' Z" fill="#fffbe6"/></g>';
    });
    return out + '</svg>';
  },

  /**
   * Mythic: Mount Olympus, 500 by 300 units: a tall snowy peak rising out of golden cloud, with
   * marble temples and colonnades on its slopes and a gleam of gold at the summit.
   */
  storyOlympus() {
    let out = '<svg viewBox="0 0 500 300" style="overflow:visible">';
    const mtn = polyPts([[20, 300], [120, 170], [170, 190], [250, 30], [330, 180], [380, 160], [480, 300]], 20);
    out += wash(mtn, '#9a8a9a', 3, 1, 0.4);
    const snow = polyPts([[214, 100], [250, 30], [292, 106], [276, 98], [262, 112], [246, 96], [230, 108]], 8);
    out += wash(snow, '#fffaf4', 1.2, 0) + ink(brush(snow, 0.8), 1.2, 0.6);
    out += hatch(150, 220, 8, 20, INK, 0.25) + hatch(320, 230, 7, 20, INK, 0.25);
    out += ink(brush(mtn, 2), 2, 0.75);
    // Temples on the slopes.
    const temple = (x, y, w) => {
      let t = '<path d="M' + (x - w / 2 - 3) + ' ' + y + ' L' + (x + w / 2 + 3) + ' ' + y + ' L' + x + ' ' + (y - w * 0.32) + ' Z" fill="#f4f0e8" stroke="' + INK + '" stroke-width="1"/>';
      for (let k = 0; k <= 4; k++) t += '<rect x="' + r1(x - w / 2 + k * w / 4 - 1.6) + '" y="' + r1(y) + '" width="3.2" height="' + r1(w * 0.4) + '" fill="#f4f0e8" stroke="' + INK + '" stroke-width=".6"/>';
      return t + '<rect x="' + r1(x - w / 2 - 3) + '" y="' + r1(y + w * 0.4) + '" width="' + r1(w + 6) + '" height="3" fill="#e8e0d0" stroke="' + INK + '" stroke-width=".6"/>';
    };
    out += temple(250, 52, 28) + temple(190, 170, 40) + temple(316, 176, 36) + temple(130, 220, 30) + temple(380, 214, 30);
    out += '<circle cx="250" cy="30" r="6" fill="#ffd86b" stroke="' + INK + '" stroke-width="1"/>';
    // Golden cloud round its foot.
    for (const [x, y, r] of [[60, 280, 70], [170, 290, 80], [290, 286, 84], [420, 282, 76], [240, 300, 70]]) {
      const p = blob(x, y, r, 12, 0.4, 0.25);
      out += wash(p, '#f8e0a8', 3, 2, 0.35) + ink(brush(p, 2), 1, 0.3);
    }
    return out + '</svg>';
  },

  /**
   * Mythic: a griffin, 240 by 160 units: an eagle's head, wings and forelegs on a lion's body
   * with a tufted tail. Its wings (class "gwing", hinged at the shoulder) beat; its tail
   * (class "gtail") swishes.
   */
  storyGriffin() {
    let out = '<svg viewBox="0 0 240 160" style="overflow:visible">';
    const gold = '#d8a84a', fur = '#c8904a', white = '#fffaf0';
    const wing = (cls) => {
      let w = '<g class="gwing ' + cls + '" style="transform-origin:110px 70px">';
      const base = pathPoints('M110 70 C96 40 80 16 60 4 C74 26 82 44 86 66 Z', 4);
      w += wash(base, cls === 'far' ? '#b8884a' : gold, 1, 0);
      for (let k = 0; k < 7; k++) {
        const x = 62 + k * 7, y = 6 + k * 8, f = pathPoints('M' + x + ' ' + y + ' C' + (x - 22) + ' ' + (y - 4) + ' ' + (x - 40) + ' ' + (y + 6) + ' ' + (x - 46) + ' ' + (y + 14) + ' C' + (x - 30) + ' ' + (y + 14) + ' ' + (x - 14) + ' ' + (y + 12) + ' ' + (x + 4) + ' ' + (y + 10) + ' Z', 3);
        w += wash(f, k % 2 ? white : '#f0dcae', 0.4, 0) + ink(brush(f, 0.3), 0.9, 0.75);
      }
      return w + ink(brush(base, 0.5), 1.2, 0.8) + '</g>';
    };
    out += wing('far');
    // The lion body, hind legs and tail.
    const body = pathPoints('M96 76 C110 64 150 62 180 70 C200 76 206 96 200 112 C196 122 186 124 176 120 L170 150 L160 150 L160 120 C140 124 122 122 110 118 L106 150 L96 150 L96 112 C90 100 90 86 96 76 Z', 6);
    out += wash(body, fur, 1.5, 1, 0.4) + ink(brush(body, 0.8), 1.6, 0.85);
    out += '<g class="gtail" style="transform-origin:200px 90px"><path d="M200 90 C220 80 228 60 222 46" stroke="' + fur + '" stroke-width="5" fill="none" stroke-linecap="round"/><path d="' + brush(blob(222, 42, 8, 8, 1.2, 0.3), 0.6) + '" fill="#8a5a2a" stroke="' + INK + '" stroke-width="1"/></g>';
    // Eagle chest, forelegs with talons, and head.
    const chest = pathPoints('M84 54 C76 70 78 96 96 108 C106 96 112 80 108 62 Z', 4);
    out += wash(chest, white, 1, 0) + ink(brush(chest, 0.5), 1.3, 0.8);
    for (const [x, d] of [[90, 0], [104, 6]]) out += '<path d="M' + x + ' 104 L' + (x - 8 + d) + ' 146 M' + (x - 14 + d) + ' 150 l6 -4 l4 4 l4 -4 l4 4" stroke="#e0a92e" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
    const head = pathPoints('M84 58 C74 46 72 30 84 22 C96 16 108 24 108 38 C108 48 100 56 92 60 Z', 4);
    out += wash(head, white, 1, 0) + ink(brush(head, 0.5), 1.4, 0.85);
    out += '<path d="M80 30 C70 30 62 36 62 44 C68 40 74 40 80 42 Z" fill="#e0a92e" stroke="' + INK + '" stroke-width="1.1"/>';
    out += '<circle cx="88" cy="32" r="2.6" fill="' + INK + '"/><path d="M84 28 L94 26" stroke="' + INK + '" stroke-width="1.2"/>';
    out += '<path d="M96 20 C100 10 108 8 112 12 C106 14 104 18 102 22" fill="' + white + '" stroke="' + INK + '" stroke-width=".9"/>';
    return out + wing('near') + '</svg>';
  },

  /**
   * Mythic: the three Fates, 240 by 160 units: Clotho spinning the thread at her wheel, Lachesis
   * measuring it with a rod, and Atropos holding her shears (class "fshears", which snip).
   * The thread (class "fthread") is drawn on between them and glows gold.
   */
  storyFates() {
    let out = '<svg viewBox="0 0 240 160" style="overflow:visible">';
    const fate = (x, robe, hood) => {
      const r = pathPoints('M' + (x - 14) + ' 70 C' + (x - 20) + ' 100 ' + (x - 24) + ' 130 ' + (x - 26) + ' 158 L' + (x + 26) + ' 158 C' + (x + 24) + ' 130 ' + (x + 20) + ' 100 ' + (x + 14) + ' 70 Z', 5);
      let f = wash(r, robe, 1, 1, 0.4) + '<path d="M' + x + ' 76 L' + (x - 2) + ' 156" stroke="' + INK + '" stroke-width=".8" opacity=".4"/>' + ink(brush(r, 0.5), 1.4, 0.85);
      f += '<path d="M' + (x - 15) + ' 72 C' + (x - 18) + ' 46 ' + (x + 18) + ' 46 ' + (x + 15) + ' 72 C' + (x + 8) + ' 66 ' + (x - 8) + ' 66 ' + (x - 15) + ' 72 Z" fill="' + hood + '" stroke="' + INK + '" stroke-width="1"/>';
      f += '<circle cx="' + x + '" cy="62" r="8" fill="#f0d8c0" stroke="' + INK + '" stroke-width="1.1"/>';
      return f + '<path d="M' + (x - 4) + ' 61 q2 1.5 3 0 M' + (x + 2) + ' 61 q2 1.5 3 0" stroke="' + INK + '" stroke-width=".8" fill="none"/>';
    };
    // Clotho's spinning wheel.
    out += '<circle cx="30" cy="120" r="24" fill="none" stroke="#8a5a2a" stroke-width="3"/>';
    out += '<g class="fwheel" style="transform-origin:30px 120px">';
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; out += '<path d="M30 120 L' + r1(30 + Math.cos(a) * 24) + ' ' + r1(120 + Math.sin(a) * 24) + '" stroke="#8a5a2a" stroke-width="1.6"/>'; }
    out += '</g><path d="M20 146 L30 120 L40 146" stroke="#6a4020" stroke-width="2.4" fill="none"/>';
    out += fate(64, '#e8dcc8', '#c8b8a0') + fate(120, '#d8d0e8', '#a8a0c0') + fate(178, '#3a3448', '#2a2434');
    // The thread, running from the wheel through Lachesis' hands to Atropos.
    out += '<path class="fthread" d="M30 96 C50 90 70 96 90 100 C110 104 130 100 150 98 C164 96 176 98 190 100" stroke="#ffd86b" stroke-width="2" fill="none"/>';
    out += '<path d="M104 102 L136 96" stroke="#8a6a3a" stroke-width="2.4" stroke-linecap="round"/>';
    // Atropos' shears.
    out += '<g class="fshears" style="transform-origin:196px 104px"><path d="M196 104 L214 86" stroke="#c8c8d0" stroke-width="3" stroke-linecap="round"/><circle cx="192" cy="110" r="5" fill="none" stroke="' + INK + '" stroke-width="1.6"/></g>';
    out += '<path d="M196 104 L216 98" stroke="#c8c8d0" stroke-width="3" stroke-linecap="round"/><circle cx="190" cy="104" r="5" fill="none" stroke="' + INK + '" stroke-width="1.6"/>';
    return out + '</svg>';
  },

  /**
   * Mythic: a muse on a little cloud, 90 by 130 units, singing and playing. kind is 'lyre',
   * 'flute' or 'scroll'. Her arm and instrument (class "mplay") sway as she plays; music notes
   * are added by the page.
   */
  storyMuse(kind) {
    const robe = { lyre: '#f6dce8', flute: '#dceef6', scroll: '#f2ecd0' }[kind];
    let out = '<svg viewBox="0 0 90 130" style="overflow:visible">';
    const r = pathPoints('M34 50 C28 74 24 96 20 116 L70 116 C66 96 62 74 56 50 Z', 5);
    out += wash(r, robe, 1, 1, 0.4) + '<path d="M38 60 C44 80 40 100 36 114 M54 60 C50 82 54 100 58 114" stroke="#c8b8c0" stroke-width="1" fill="none"/>' + ink(brush(r, 0.5), 1.3, 0.85);
    out += '<circle cx="45" cy="38" r="10" fill="#f0d0b0" stroke="' + INK + '" stroke-width="1.2"/>';
    out += '<path d="M35 38 C33 22 57 22 55 38 C56 50 60 56 58 60 C52 52 50 42 50 32 C44 30 38 32 35 38 Z" fill="#6a3a2a" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<path d="M36 30 C40 26 50 26 54 30" stroke="#6aa04a" stroke-width="2.4" fill="none"/><circle cx="40" cy="27" r="1.6" fill="#f6a0c0"/><circle cx="50" cy="27" r="1.6" fill="#f6a0c0"/>';
    out += '<path d="M40 38 q2 -2 4 0 M47 38 q2 -2 4 0" stroke="' + INK + '" stroke-width=".9" fill="none"/><ellipse cx="45" cy="44" rx="2" ry="2.6" fill="#a04a4a"/>';
    const held = {
      lyre: '<path d="M60 52 C54 40 58 30 64 36 L68 42 L72 36 C78 30 82 40 76 52 Z" fill="#e0b040" stroke="' + INK + '" stroke-width="1"/><path d="M64 42 L66 52 M68 42 L68 52 M72 42 L70 52" stroke="#fff6d8" stroke-width=".7"/><path d="M54 62 L64 50" stroke="#f0d0b0" stroke-width="4" stroke-linecap="round"/>',
      flute: '<path d="M50 46 L84 62" stroke="#c8a060" stroke-width="3" stroke-linecap="round"/><circle cx="64" cy="52.5" r=".9" fill="' + INK + '"/><circle cx="70" cy="55.3" r=".9" fill="' + INK + '"/><circle cx="76" cy="58" r=".9" fill="' + INK + '"/><path d="M52 62 L66 54 M58 64 L76 58" stroke="#f0d0b0" stroke-width="3.4" stroke-linecap="round"/>',
      scroll: '<path d="M54 54 L82 60 L80 76 L52 70 Z" fill="#fff6dc" stroke="' + INK + '" stroke-width="1"/><path d="M58 60 L76 64 M57 65 L75 69" stroke="' + INK + '" stroke-width=".6" opacity=".6"/><circle cx="54" cy="62" r="4" fill="#e8d8b0" stroke="' + INK + '" stroke-width=".8"/>',
    };
    out += '<g class="mplay" style="transform-origin:50px 60px">' + held[kind] + '</g>';
    const cl = blob(45, 118, 40, 12, 0.32, 0.3);
    out += wash(cl, '#fff8ec', 3, 2, 0.35) + ink(brush(cl, 2), 1, 0.35);
    return out + '</svg>';
  },

  /**
   * Mythic: Athena's little owl, 70 by 80 units: round and feathery, with big amber eyes that
   * blink (class "oweyes"), ear tufts, a speckled chest and wings (class "owwing") that flap.
   */
  storyLittleOwl() {
    let out = '<svg viewBox="0 0 70 80" style="overflow:visible">';
    for (const s of [-1, 1]) {
      const w = pathPoints('M' + (35 + s * 16) + ' 30 C' + (35 + s * 34) + ' 26 ' + (35 + s * 36) + ' 50 ' + (35 + s * 22) + ' 62 C' + (35 + s * 18) + ' 50 ' + (35 + s * 16) + ' 40 ' + (35 + s * 16) + ' 30 Z', 3);
      out += '<g class="owwing" style="--s:' + s + ';transform-origin:' + (35 + s * 16) + 'px 32px">' + wash(w, '#8a6a4a', 0.5, 0)
        + '<path d="M' + (35 + s * 22) + ' 40 l' + (s * 6) + ' 4 M' + (35 + s * 21) + ' 48 l' + (s * 5) + ' 4" stroke="#fff4dc" stroke-width="1"/>' + ink(brush(w, 0.3), 1.1, 0.85) + '</g>';
    }
    const body = blob(35, 44, 20, 14, 1.25, 0.08);
    out += wash(body, '#a8845a', 1, 1, 0.4);
    out += wash(blob(35, 54, 11, 10, 1.1, 0.1), '#f4e4c4', 0.5, 0);
    for (const [x, y] of [[31, 50], [38, 52], [34, 57], [30, 60], [40, 60]]) out += '<path d="M' + (x - 2) + ' ' + y + ' q2 2 4 0" stroke="#8a6a4a" stroke-width="1" fill="none"/>';
    out += ink(brush(body, 0.6), 1.5, 0.85);
    out += '<path d="M20 22 L18 8 L28 18 M50 22 L52 8 L42 18" fill="#8a6a4a" stroke="' + INK + '" stroke-width="1"/>';
    out += '<g class="oweyes" style="transform-origin:35px 32px">';
    for (const x of [27, 43]) out += '<circle cx="' + x + '" cy="32" r="7" fill="#ffd060" stroke="' + INK + '" stroke-width="1.2"/><circle cx="' + x + '" cy="32" r="3.4" fill="' + INK + '"/><circle cx="' + (x + 1.4) + '" cy="30.6" r="1.1" fill="#fff"/>';
    out += '</g><path d="M33 38 L37 38 L35 43 Z" fill="#e0a92e" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<path d="M28 72 l-2 5 M31 72 l0 5 M39 72 l0 5 M42 72 l2 5" stroke="#e0a92e" stroke-width="1.8" stroke-linecap="round"/>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a koi of light, 120 by 60 units: a slender fish of pale gold and white with
   * long flowing fins and tail (class "lktail", which ripples) and a few scale marks.
   */
  storyLightKoi(col) {
    let out = '<svg viewBox="0 0 120 60" style="overflow:visible">';
    out += '<g class="lktail" style="transform-origin:86px 30px">';
    const tail = pathPoints('M84 30 C96 18 108 10 120 12 C112 22 110 28 112 30 C110 32 112 38 120 48 C108 50 96 42 84 30 Z', 4);
    out += wash(tail, 'rgba(255, 250, 235, .8)', 0.6, 0) + ink(brush(tail, 0.3), 0.9, 0.45) + '</g>';
    const body = pathPoints('M8 30 C14 18 40 14 64 18 C76 20 86 26 88 30 C86 34 76 40 64 42 C40 46 14 42 8 30 Z', 5);
    out += wash(body, '#fffaf0', 1, 1, 0.4);
    out += wash(blob(44, 26, 14, 9, 0.6, 0.2), col, 0.6, 0) + wash(blob(66, 32, 9, 8, 0.6, 0.2), col, 0.5, 0);
    for (let k = 0; k < 5; k++) out += '<path d="M' + (30 + k * 9) + ' 24 q4 6 0 12" stroke="#d8c8a8" stroke-width=".7" fill="none"/>';
    out += ink(brush(body, 0.5), 1.2, 0.6);
    for (const s of [-1, 1]) out += '<path d="M34 ' + (30 + s * 10) + ' C40 ' + (30 + s * 22) + ' 52 ' + (30 + s * 24) + ' 56 ' + (30 + s * 14) + '" fill="rgba(255, 250, 235, .7)" stroke="' + INK + '" stroke-width=".7" stroke-opacity=".45"/>';
    out += '<circle cx="18" cy="27" r="2" fill="' + INK + '"/><path d="M10 32 C6 36 4 40 2 44 M12 33 C10 38 10 42 8 46" stroke="' + INK + '" stroke-width=".7" fill="none" opacity=".6"/>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a long eastern dragon of light, 400 by 120 units, drawn as a ribbon of
   * segments along a wave so the page can wind it: a whiskered head with antlers, a flowing
   * mane, scales picked out in gold, and little clawed legs. Each body segment is a group with
   * class "ldseg" and --i so it can ripple in sequence.
   */
  storyLightDragon() {
    let out = '<svg viewBox="0 0 400 120" style="overflow:visible">';
    const n = 22;
    for (let k = n - 1; k >= 0; k--) {
      const u = k / (n - 1), x = 60 + u * 330, y = 60 + Math.sin(u * Math.PI * 2.2) * 30, r = 18 - u * 13;
      const seg = blob(x, y, r, 9, 1, 0.05);
      let g = wash(seg, k % 2 ? '#f6f0ff' : '#ece4ff', 0.5, 0) + '<path d="M' + r1(x - r * 0.5) + ' ' + r1(y - r * 0.2) + ' q' + r1(r * 0.5) + ' ' + r1(r * 0.6) + ' ' + r1(r) + ' 0" stroke="#e0c070" stroke-width="1" fill="none"/>' + ink(brush(seg, 0.3), 0.9, 0.45);
      if (k % 2 === 0) g += '<path d="M' + r1(x) + ' ' + r1(y - r) + ' l' + r1(r * 0.3) + ' ' + r1(-r * 0.7) + ' l' + r1(r * 0.3) + ' ' + r1(r * 0.6) + '" fill="#fff6d8" stroke="' + INK + '" stroke-width=".6" stroke-opacity=".5"/>';
      if (k === 5 || k === 12) for (const s of [-1, 1]) g += '<path d="M' + r1(x) + ' ' + r1(y + r * 0.6) + ' l' + (s * 6) + ' 14 l-3 4 M' + r1(x + s * 6) + ' ' + r1(y + r * 0.6 + 14) + ' l4 3 M' + r1(x + s * 6) + ' ' + r1(y + r * 0.6 + 14) + ' l0 5" stroke="#e0c070" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
      if (k === n - 1) g += '<path d="M' + r1(x) + ' ' + r1(y) + ' C' + r1(x + 14) + ' ' + r1(y - 14) + ' ' + r1(x + 24) + ' ' + r1(y - 6) + ' ' + r1(x + 30) + ' ' + r1(y - 16) + ' M' + r1(x) + ' ' + r1(y) + ' C' + r1(x + 14) + ' ' + r1(y + 10) + ' ' + r1(x + 22) + ' ' + r1(y + 4) + ' ' + r1(x + 30) + ' ' + r1(y + 12) + '" stroke="#fff6d8" stroke-width="2" fill="none"/>';
      out += '<g class="ldseg" style="--i:' + k + '">' + g + '</g>';
    }
    // The head.
    const head = pathPoints('M64 46 C50 38 30 38 14 46 C4 52 4 64 14 70 C30 78 50 76 66 70 Z', 4);
    out += wash(head, '#f6f0ff', 1, 1, 0.4) + ink(brush(head, 0.5), 1.4, 0.6);
    out += '<path d="M48 44 C46 28 52 16 60 10 M52 34 C58 30 62 28 66 22 M40 44 C36 30 38 20 44 12 M42 32 C36 28 34 24 32 18" stroke="#e0c070" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    out += '<path d="M14 62 C0 70 -10 88 -20 94 M16 66 C6 80 0 96 -6 108" stroke="#fff6d8" stroke-width="1.6" fill="none"/>';
    out += '<path d="M62 48 C72 40 80 46 78 54 C86 50 92 58 84 64 C92 66 88 76 78 72" fill="#f4e8ff" stroke="' + INK + '" stroke-width=".8" stroke-opacity=".5"/>';
    out += '<circle cx="34" cy="52" r="3.4" fill="#fff6a0" stroke="' + INK + '" stroke-width="1"/><circle cx="33" cy="52" r="1.4" fill="' + INK + '"/>';
    out += '<path d="M10 58 L26 60 M12 66 L24 64" stroke="' + INK + '" stroke-width="1" opacity=".6"/>';
    // A pearl held before its mouth.
    out += '<circle class="ldpearl" cx="-6" cy="58" r="8" fill="#fffaf0" stroke="#e0c070" stroke-width="1.4"/>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a folded paper crane, 70 by 50 units, cream paper with crisp creases; its
   * wings (class "pcwing") are separate so they can flap.
   */
  storyPaperCrane() {
    let out = '<svg viewBox="0 0 70 50" style="overflow:visible">';
    out += '<g class="pcwing far" style="transform-origin:34px 30px"><path d="M30 30 L44 2 L40 30 Z" fill="#e8e0d0" stroke="' + INK + '" stroke-width=".8" stroke-opacity=".6"/></g>';
    out += '<path d="M4 18 L14 22 L28 34 L52 34 L66 10 L56 30 L44 40 L24 40 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width="1" stroke-opacity=".7"/>';
    out += '<path d="M28 34 L44 40 M52 34 L44 40 M14 22 L24 40" stroke="' + INK + '" stroke-width=".6" opacity=".5"/>';
    out += '<path d="M4 18 L2 22 L8 20 Z" fill="#e05a4a"/>';
    out += '<g class="pcwing" style="transform-origin:34px 32px"><path d="M30 32 L24 0 L46 32 Z" fill="#fff6e8" stroke="' + INK + '" stroke-width=".9" stroke-opacity=".7"/><path d="M30 32 L32 10" stroke="' + INK + '" stroke-width=".5" opacity=".4"/></g>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a monk meditating on a little cloud, 100 by 110 units: saffron robes, hands
   * in the lap, eyes closed and a soft smile, with a halo (class "mhalo", which breathes).
   */
  storyMonk() {
    let out = '<svg viewBox="0 0 100 110" style="overflow:visible">';
    out += '<circle class="mhalo" cx="50" cy="30" r="22" fill="rgba(255, 240, 190, .35)" stroke="#ffe08a" stroke-width="1.4"/>';
    const robe = pathPoints('M36 44 C26 56 24 70 26 78 C14 80 6 86 8 92 C30 98 70 98 92 92 C94 86 86 80 74 78 C76 70 74 56 64 44 Z', 6);
    out += wash(robe, '#f0a040', 1, 1, 0.4);
    out += '<path d="M36 46 C46 60 60 70 72 78 M30 80 C46 86 60 86 70 80" stroke="#c87020" stroke-width="1.4" fill="none"/>';
    out += ink(brush(robe, 0.6), 1.4, 0.8);
    out += '<ellipse cx="50" cy="80" rx="12" ry="5" fill="#e8c8a0" stroke="' + INK + '" stroke-width="1"/>';
    out += '<circle cx="50" cy="32" r="12" fill="#e8c8a0" stroke="' + INK + '" stroke-width="1.3"/>';
    out += '<path d="M43 32 q3 2 6 0 M51 32 q3 2 6 0 M46 38 q4 3 8 0" stroke="' + INK + '" stroke-width="1" fill="none"/>';
    out += '<circle cx="38" cy="33" r="2.4" fill="#e8c8a0" stroke="' + INK + '" stroke-width=".8"/><circle cx="62" cy="33" r="2.4" fill="#e8c8a0" stroke="' + INK + '" stroke-width=".8"/>';
    const cl = blob(50, 100, 46, 12, 0.26, 0.3);
    out += wash(cl, '#f4f0ff', 3, 2, 0.35) + ink(brush(cl, 2), 1, 0.35);
    return out + '</svg>';
  },

  /** Transcendent: a paper sky lantern, 40 by 56 units: a glowing amber paper shade with ribs and a small flame (class "sklflame"). */
  storySkyLantern() {
    let out = '<svg viewBox="0 0 40 56" style="overflow:visible">';
    const shade = pathPoints('M8 4 C2 20 4 40 10 50 L30 50 C36 40 38 20 32 4 C26 0 14 0 8 4 Z', 4);
    out += wash(shade, '#ffcf7a', 1, 1, 0.45);
    out += wash(blob(20, 34, 9, 8, 1.3, 0.1), '#fff2c0', 0.6, 0);
    out += '<path d="M14 2 C11 20 12 38 15 50 M26 2 C29 20 28 38 25 50" stroke="#c88a3a" stroke-width=".8" fill="none"/>';
    out += ink(brush(shade, 0.4), 1.1, 0.75);
    out += '<path d="M10 50 L30 50 M12 50 L18 54 L22 54 L28 50" stroke="' + INK + '" stroke-width=".8" fill="none" opacity=".7"/>';
    out += '<path class="sklflame" style="transform-origin:20px 54px" d="M17 54 Q20 44 23 54 Z" fill="#ff8a2a"/>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a stair of light, 200 by 400 units: shining steps climbing away into the sky,
   * each smaller and fainter than the last, with a rail of light on either side and a gate of
   * light at the top (class "lsgate").
   */
  storyLightStair() {
    let out = '<svg viewBox="0 0 200 400" style="overflow:visible">';
    const n = 14;
    for (let k = 0; k < n; k++) {
      const u = k / n, w = 180 * (1 - u * 0.8), y = 400 - u * 340 - 14, x = 100 - w / 2, h = 18 * (1 - u * 0.7);
      out += '<g class="lstep" style="--i:' + k + '"><path d="M' + r1(x) + ' ' + r1(y) + ' L' + r1(x + w) + ' ' + r1(y) + ' L' + r1(x + w - 4 * (1 - u)) + ' ' + r1(y + h) + ' L' + r1(x + 4 * (1 - u)) + ' ' + r1(y + h) + ' Z" fill="rgba(245, 240, 255, ' + (0.9 - u * 0.5).toFixed(2) + ')" stroke="#c8b8f0" stroke-width="1"/>'
        + '<path d="M' + r1(x + 6) + ' ' + r1(y + 3) + ' L' + r1(x + w * 0.5) + ' ' + r1(y + 3) + '" stroke="#fff" stroke-width="1.4" opacity=".8"/></g>';
    }
    for (const s of [-1, 1]) out += '<path d="M' + (100 + s * 92) + ' 380 Q' + (100 + s * 50) + ' 200 ' + (100 + s * 20) + ' 60" stroke="#fff6d8" stroke-width="2" fill="none" stroke-dasharray="1 6" stroke-linecap="round"/>';
    out += '<g class="lsgate"><path d="M80 60 L80 24 Q100 2 120 24 L120 60" stroke="#ffe8a0" stroke-width="3" fill="rgba(255, 248, 220, .5)"/><circle cx="100" cy="16" r="4" fill="#fff6c0"/></g>';
    return out + '</svg>';
  },

  /** Transcendent: a moth of light, 50 by 40 units: soft feathery antennae, four pale wings (class "lmwing") with eye spots, and a fuzzy body. */
  storyLightMoth() {
    let out = '<svg viewBox="0 0 50 40" style="overflow:visible">';
    for (const s of [-1, 1]) {
      const fore = pathPoints('M25 16 C' + (25 + s * 10) + ' 4 ' + (25 + s * 22) + ' 2 ' + (25 + s * 24) + ' 10 C' + (25 + s * 22) + ' 18 ' + (25 + s * 12) + ' 20 25 20 Z', 3);
      const hind = pathPoints('M25 20 C' + (25 + s * 14) + ' 20 ' + (25 + s * 18) + ' 30 ' + (25 + s * 12) + ' 34 C' + (25 + s * 6) + ' 34 ' + (25 + s * 2) + ' 28 25 22 Z', 3);
      out += '<g class="lmwing" style="--s:' + s + ';transform-origin:25px 20px">' + wash(fore, '#f4eeff', 0.4, 0) + wash(hind, '#fff6e0', 0.3, 0)
        + '<circle cx="' + (25 + s * 15) + '" cy="11" r="3" fill="none" stroke="#c8b0f0" stroke-width="1"/><circle cx="' + (25 + s * 15) + '" cy="11" r="1" fill="#a890e0"/>'
        + ink(brush(fore, 0.2), 0.8, 0.45) + ink(brush(hind, 0.2), 0.8, 0.45) + '</g>';
    }
    out += '<ellipse cx="25" cy="22" rx="2.6" ry="8" fill="#e8dcc8" stroke="' + INK + '" stroke-width=".7" stroke-opacity=".6"/>';
    for (const s of [-1, 1]) {
      out += '<path d="M25 14 Q' + (25 + s * 4) + ' 6 ' + (25 + s * 9) + ' 3" stroke="#e8dcc8" stroke-width=".8" fill="none"/>';
      for (let k = 1; k < 4; k++) out += '<path d="M' + (25 + s * (2 + k * 2)) + ' ' + (11 - k * 2.2) + ' l' + (s * 2) + ' -1" stroke="#e8dcc8" stroke-width=".5"/>';
    }
    return out + '</svg>';
  },

  /**
   * Transcendent: a wind chime hanging from a branch, 60 by 120 units: a little wooden roof, five
   * glass tubes of different lengths (class "wctube" with --i, which swing) and a paper wish strip.
   */
  storyWindChime() {
    let out = '<svg viewBox="0 0 60 120" style="overflow:visible">';
    out += '<path d="M30 0 L30 14" stroke="' + INK + '" stroke-width=".8" opacity=".6"/>';
    out += '<path d="M10 22 Q30 6 50 22 L46 24 Q30 14 14 24 Z" fill="#8a5a3a" stroke="' + INK + '" stroke-width="1"/>';
    [[14, 44], [22, 58], [30, 70], [38, 54], [46, 40]].forEach(([x, len], i) => {
      out += '<g class="wctube" style="--i:' + i + ';transform-origin:' + x + 'px 24px"><path d="M' + x + ' 24 L' + x + ' 30" stroke="' + INK + '" stroke-width=".5" opacity=".6"/>'
        + '<rect x="' + (x - 2.4) + '" y="30" width="4.8" height="' + len + '" rx="2" fill="rgba(210, 230, 255, .75)" stroke="' + INK + '" stroke-width=".7" stroke-opacity=".6"/>'
        + '<path d="M' + (x - 1) + ' 33 L' + (x - 1) + ' ' + (26 + len) + '" stroke="#fff" stroke-width=".8" opacity=".8"/></g>';
    });
    out += '<g class="wctube" style="--i:5;transform-origin:30px 24px"><path d="M30 24 L30 100" stroke="' + INK + '" stroke-width=".5" opacity=".6"/><circle cx="30" cy="80" r="4" fill="#c8a040" stroke="' + INK + '" stroke-width=".6"/>'
      + '<path d="M26 100 L34 100 L33 120 L27 120 Z" fill="#fff6e0" stroke="' + INK + '" stroke-width=".7"/><path d="M28 104 L32 104 M28 108 L31 108 M28 112 L32 112" stroke="#c84a3a" stroke-width=".7"/></g>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a great temple bell, 160 by 180 units, hanging in a wooden frame: a bronze
   * bell with bands of studs and a lotus boss, and a swinging log striker (class "tbstriker").
   */
  storyTempleBell() {
    let out = '<svg viewBox="0 0 160 180" style="overflow:visible">';
    out += '<path d="M14 180 L22 20 M146 180 L138 20" stroke="#6a3a20" stroke-width="8" stroke-linecap="round"/>';
    out += '<path d="M4 22 Q80 0 156 22 L156 30 Q80 10 4 30 Z" fill="#8a4a2a" stroke="' + INK + '" stroke-width="1.2"/>';
    out += '<path d="M80 18 L80 34" stroke="' + INK + '" stroke-width="3"/>';
    out += '<g class="tbbell" style="transform-origin:80px 34px">';
    const bell = pathPoints('M56 40 C50 40 46 46 46 56 L44 130 C44 138 40 142 36 146 L124 146 C120 142 116 138 116 130 L114 56 C114 46 110 40 104 40 Z', 6);
    out += wash(bell, '#a8743a', 1.2, 1, 0.45);
    for (const y of [64, 108, 136]) out += '<path d="M' + (46 - (y - 64) * 0.02) + ' ' + y + ' L' + (114 + (y - 64) * 0.02) + ' ' + y + '" stroke="#6a4020" stroke-width="2"/>';
    for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) out += '<circle cx="' + (56 + k * 5) + '" cy="' + (72 + r * 8) + '" r="1.8" fill="#d8a050" stroke="' + INK + '" stroke-width=".4"/>';
    for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) out += '<circle cx="' + (84 + k * 5) + '" cy="' + (72 + r * 8) + '" r="1.8" fill="#d8a050" stroke="' + INK + '" stroke-width=".4"/>';
    out += '<circle cx="80" cy="122" r="8" fill="#c8904a" stroke="' + INK + '" stroke-width="1"/>';
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; out += '<ellipse cx="' + r1(80 + Math.cos(a) * 8) + '" cy="' + r1(122 + Math.sin(a) * 8) + '" rx="3" ry="1.6" transform="rotate(' + r1(a * 180 / Math.PI) + ' ' + r1(80 + Math.cos(a) * 8) + ' ' + r1(122 + Math.sin(a) * 8) + ')" fill="#e0b060"/>'; }
    out += '<path d="M56 50 L56 128" stroke="#e8c080" stroke-width="3" opacity=".5"/>';
    out += ink(brush(bell, 0.8), 1.6, 0.85) + '</g>';
    out += '<g class="tbstriker" style="transform-origin:150px 10px"><path d="M150 10 L150 96 M156 10 L156 96" stroke="' + INK + '" stroke-width=".8" opacity=".6"/><rect x="128" y="90" width="44" height="14" rx="6" fill="#a87a4a" stroke="' + INK + '" stroke-width="1.2"/><path d="M134 94 L166 94" stroke="#6a4020" stroke-width=".8"/></g>';
    return out + '</svg>';
  },

  /** Transcendent: a swan of light, 120 by 90 units: a long curving neck, raised arching wings (class "lswing") and a gold beak. */
  storyLightSwan() {
    let out = '<svg viewBox="0 0 120 90" style="overflow:visible">';
    const wingPts = 'M60 50 C64 26 80 8 104 4 C98 14 96 22 98 30 C92 30 86 36 84 44 C78 44 72 48 70 54 Z';
    out += '<g class="lswing far" style="transform-origin:62px 52px">' + wash(pathPoints(wingPts, 4), '#e8e0f8', 0.6, 0) + '</g>';
    const body = pathPoints('M30 60 C40 50 70 46 94 54 C104 58 110 66 104 72 C90 82 52 82 36 74 C30 70 28 64 30 60 Z', 5);
    out += wash(body, '#fbf8ff', 1, 1, 0.4) + ink(brush(body, 0.4), 1.2, 0.5);
    out += '<path d="M36 64 C30 40 24 22 16 16 C10 12 4 14 4 20" stroke="#fbf8ff" stroke-width="7" fill="none" stroke-linecap="round"/>';
    out += '<path d="M36 64 C30 40 24 22 16 16 C10 12 4 14 4 20" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".4"/>';
    out += '<path d="M4 18 L-6 24 L4 23 Z" fill="#e0a92e" stroke="' + INK + '" stroke-width=".6"/><circle cx="8" cy="17" r="1.3" fill="' + INK + '"/>';
    const w = pathPoints(wingPts, 4);
    out += '<g class="lswing" style="transform-origin:62px 52px">' + wash(w, '#fffaff', 0.6, 0);
    for (let k = 0; k < 5; k++) out += '<path d="M' + (70 + k * 6) + ' ' + (46 - k * 6) + ' L' + (80 + k * 5) + ' ' + (40 - k * 7) + '" stroke="#d8d0f0" stroke-width="1"/>';
    return out + ink(brush(w, 0.3), 1.1, 0.5) + '</g></svg>';
  },

  /**
   * Transcendent: a tiny world in a bubble, 80 by 80 units: a soap-bubble sphere with a rainbow
   * sheen and a glint, holding a little round island with a tree and a cottage. kind picks the
   * island: 0 meadow, 1 snowy, 2 sea with a lighthouse.
   */
  storyBubbleWorld(kind) {
    let out = '<svg viewBox="0 0 80 80" style="overflow:visible">';
    out += '<circle cx="40" cy="40" r="36" fill="rgba(220, 235, 255, .18)"/>';
    const ground = ['#7ab86a', '#f4f8ff', '#5aa8c8'][kind];
    const isle = blob(40, 52, 22, 10, 0.5, 0.1);
    out += wash(isle, ground, 0.6, 0) + ink(brush(isle, 0.4), 0.9, 0.6);
    out += '<path d="M24 56 L40 70 L56 56" fill="#8a6a4a" stroke="' + INK + '" stroke-width=".7" opacity=".85"/>';
    if (kind === 2) {
      out += '<path d="M38 48 L36 24 L44 24 L42 48 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width=".8"/><path d="M37 32 L43 32 M36.6 40 L43.4 40" stroke="#d84a3a" stroke-width="3"/><path d="M35 24 L40 18 L45 24 Z" fill="#d84a3a" stroke="' + INK + '" stroke-width=".7"/><circle cx="40" cy="22" r="1.6" fill="#ffe08a"/>';
    } else {
      out += '<path d="M28 50 L28 38 L36 32 L44 38 L44 50 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width=".8"/><path d="M26 39 L36 30 L46 39" fill="none" stroke="#b84a3a" stroke-width="2.4"/><rect x="34" y="43" width="4" height="7" fill="#8a5a3a"/>';
      out += '<path d="M52 50 L52 40" stroke="#6a4020" stroke-width="2"/>' + wash(blob(52, 36, 7, 8, 1, 0.3), kind ? '#e8f0f8' : '#4a8a3a', 0.4, 0);
    }
    out += '<circle cx="40" cy="40" r="36" fill="none" stroke="#c8e0ff" stroke-width="1.4" opacity=".9"/>';
    out += '<path d="M14 30 A28 28 0 0 1 30 12" stroke="#ffd0f0" stroke-width="2.4" fill="none" opacity=".6"/><path d="M62 60 A28 28 0 0 1 48 70" stroke="#c8f0e0" stroke-width="2" fill="none" opacity=".6"/>';
    return out + '<ellipse cx="26" cy="22" rx="6" ry="3" transform="rotate(-35 26 22)" fill="#fff" opacity=".85"/></svg>';
  },

  /**
   * Transcendent: the third eye, 200 by 120 units: a great almond eye of light with lashes of
   * rays, an iris of violet and gold rings and a star pupil. Its lids (class "telid") open.
   */
  storyThirdEye() {
    let out = '<svg viewBox="0 0 200 120" style="overflow:visible">';
    for (let k = 0; k < 15; k++) { const a = Math.PI + (k + 0.5) / 15 * Math.PI; out += '<path d="M' + r1(100 + Math.cos(a) * 62) + ' ' + r1(60 + Math.sin(a) * 40) + ' L' + r1(100 + Math.cos(a) * 92) + ' ' + r1(60 + Math.sin(a) * 58) + '" stroke="#fff3c8" stroke-width="2" stroke-linecap="round" opacity=".8"/>'; }
    const eye = pathPoints('M10 60 C40 20 160 20 190 60 C160 100 40 100 10 60 Z', 6);
    out += wash(eye, '#fbf8ff', 1, 0);
    out += '<circle cx="100" cy="60" r="30" fill="#8a6ad8" stroke="' + INK + '" stroke-width="1.2" stroke-opacity=".6"/>';
    for (const [r, col] of [[24, '#a888f0'], [17, '#ffd86b'], [11, '#6a4ab8']]) out += '<circle cx="100" cy="60" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="3"/>';
    out += '<path d="M100 50 L103 57 L110 60 L103 63 L100 70 L97 63 L90 60 L97 57 Z" fill="#fffbe6"/>';
    out += '<circle cx="90" cy="50" r="4" fill="#fff" opacity=".85"/>';
    out += ink(brush(eye, 0.6), 2, 0.6);
    // The lids, clipped to the eye so they only show inside it, slide apart as it opens.
    const id = uid('eye');
    out += '<clipPath id="' + id + '"><path d="M10 60 C40 20 160 20 190 60 C160 100 40 100 10 60 Z"/></clipPath><g clip-path="url(#' + id + ')">'
      + '<path class="telid top" d="M6 60 C40 50 160 50 194 60 L194 0 L6 0 Z" fill="#3a2c6a"/><path class="telid bottom" d="M6 60 C40 70 160 70 194 60 L194 120 L6 120 Z" fill="#3a2c6a"/></g>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a string of prayer flags, 300 by 70 units, sagging between two points: nine
   * little square flags in blue, white, red, green and yellow (class "pflag" with --i, which
   * flutter), each printed with a tiny wind horse.
   */
  storyPrayerFlags() {
    let out = '<svg viewBox="0 0 300 70" style="overflow:visible">';
    const cols = ['#4a7ad8', '#fffaf0', '#d84a3a', '#4aa86a', '#f0c040'];
    out += '<path d="M0 4 Q150 40 300 4" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".7"/>';
    for (let k = 0; k < 9; k++) {
      const u = (k + 0.5) / 9, x = u * 300, y = 4 + 4 * 36 * u * (1 - u) - 1;
      const f = boxPts(x - 12, y, x + 12, y + 26, 3);
      out += '<g class="pflag" style="--i:' + k + ';transform-origin:' + r1(x) + 'px ' + r1(y) + 'px">' + wash(f, cols[k % 5], 0.5, 0)
        + '<path d="M' + r1(x - 6) + ' ' + r1(y + 16) + ' l3 -6 l6 0 l3 -3 l1 4 l-2 2 l0 5 M' + r1(x - 4) + ' ' + r1(y + 16) + ' l0 4 M' + r1(x + 4) + ' ' + r1(y + 16) + ' l0 4" stroke="' + (k % 5 === 1 ? '#8a8aa0' : 'rgba(255,255,255,.75)') + '" stroke-width="1" fill="none"/>'
        + ink(brush(f, 0.3), 0.8, 0.6) + '</g>';
    }
    return out + '</svg>';
  },

  /**
   * Transcendent: a cairn of balanced stones, 70 by 120 units: six smooth river stones, each
   * smaller, stacked on a flat rock. Each stone is a group (class "cstone" with --i) so they can
   * settle one by one from the bottom up.
   */
  storyCairn() {
    let out = '<svg viewBox="0 0 70 120" style="overflow:visible">';
    const stones = [[35, 108, 32, 9, '#8a8a9a'], [35, 92, 24, 8, '#a8a0b0'], [36, 77, 19, 7, '#9a9aa8'], [34, 64, 15, 6, '#b0a8b8'], [35, 53, 11, 5, '#9aa0aa'], [35, 44, 7, 4, '#b8b0c0']];
    stones.forEach(([x, y, rx, ry, col], i) => {
      const p = blob(x, y, rx, 12, ry / rx, 0.05);
      out += '<g class="cstone" style="--i:' + i + '">' + wash(p, col, 0.8, 0) + '<path d="M' + (x - rx * 0.5) + ' ' + (y - ry * 0.4) + ' q' + (rx * 0.4) + ' ' + (-ry * 0.4) + ' ' + (rx * 0.8) + ' 0" stroke="#e8e4f0" stroke-width="1.4" fill="none" opacity=".7"/>' + ink(brush(p, 0.4), 1.2, 0.75) + '</g>';
    });
    return out + '</svg>';
  },

  /** Transcendent: a hummingbird, 70 by 50 units: emerald back, a ruby throat, a long beak, and blurred wings (class "hbwing"). */
  storyHummingbird() {
    let out = '<svg viewBox="0 0 70 50" style="overflow:visible">';
    out += '<g class="hbwing" style="transform-origin:38px 22px"><path d="M38 22 C40 6 52 -4 64 0 C58 8 50 16 42 24 Z" fill="rgba(200, 240, 230, .7)" stroke="' + INK + '" stroke-width=".7" stroke-opacity=".5"/></g>';
    const body = pathPoints('M20 24 C24 16 40 14 50 20 C56 24 60 34 66 44 C56 40 48 36 40 34 C30 34 22 30 20 24 Z', 4);
    out += wash(body, '#3aa87a', 1, 1, 0.4);
    out += wash(pathPoints('M22 26 C26 32 32 34 38 33 C32 30 26 28 22 26 Z', 3), '#d83a5a', 0.4, 0);
    out += ink(brush(body, 0.4), 1.1, 0.8);
    out += '<path d="M21 22 L0 18" stroke="' + INK + '" stroke-width="1.4" stroke-linecap="round"/>';
    out += '<circle cx="26" cy="20" r="1.6" fill="' + INK + '"/><circle cx="26.4" cy="19.6" r=".5" fill="#fff"/>';
    out += '<g class="hbwing far" style="transform-origin:36px 22px"><path d="M36 22 C30 6 34 -6 44 -8 C44 2 42 14 40 24 Z" fill="rgba(200, 240, 230, .55)" stroke="' + INK + '" stroke-width=".6" stroke-opacity=".4"/></g>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a bronze incense burner, 70 by 110 units: a round three-legged pot with lion
   * handles and a pierced lid, three incense sticks, and curling smoke (class "ismoke" with
   * --i) that drifts up and fades.
   */
  storyIncenseBurner() {
    let out = '<svg viewBox="0 0 70 110" style="overflow:visible">';
    for (let k = 0; k < 3; k++) out += '<path class="ismoke" style="--i:' + k + '" d="M' + (28 + k * 7) + ' 52 C' + (20 + k * 7) + ' 40 ' + (40 + k * 6) + ' 30 ' + (30 + k * 6) + ' 18 C' + (22 + k * 6) + ' 8 ' + (36 + k * 6) + ' 2 ' + (32 + k * 5) + ' -10" stroke="#e8e0f8" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>';
    for (let k = 0; k < 3; k++) out += '<path d="M' + (28 + k * 7) + ' 72 L' + (28 + k * 7) + ' 52" stroke="#a84a2a" stroke-width="1.6"/><circle cx="' + (28 + k * 7) + '" cy="52" r="1.4" fill="#ff8a2a"/>';
    const pot = pathPoints('M8 72 C8 96 22 104 35 104 C48 104 62 96 62 72 Z', 5);
    out += wash(pot, '#8a6a3a', 1, 1, 0.45);
    out += '<path d="M12 82 Q35 90 58 82" stroke="#c8a060" stroke-width="1.4" fill="none"/>';
    for (let k = 0; k < 5; k++) out += '<circle cx="' + (19 + k * 8) + '" cy="92" r="1.6" fill="#5a3a1a"/>';
    out += ink(brush(pot, 0.5), 1.4, 0.85);
    out += '<path d="M4 70 L66 70 L62 76 L8 76 Z" fill="#a8844a" stroke="' + INK + '" stroke-width="1"/>';
    for (const s of [-1, 1]) out += '<path d="M' + (35 + s * 27) + ' 80 c' + (s * 6) + ' -2 ' + (s * 8) + ' 6 ' + (s * 2) + ' 8" stroke="#c8a060" stroke-width="2.4" fill="none"/><circle cx="' + (35 + s * 30) + '" cy="80" r="2.2" fill="#c8a060" stroke="' + INK + '" stroke-width=".6"/>';
    for (const x of [16, 35, 54]) out += '<path d="M' + x + ' 100 L' + (x + (x - 35) * 0.2) + ' 110" stroke="#6a4a2a" stroke-width="3" stroke-linecap="round"/>';
    return out + '</svg>';
  },

  /**
   * Transcendent: a pagoda floating on a cloud, 120 by 180 units: five tiers of curling red-gold
   * roofs, each hung with a little bell (class "pgbell", which swings), a spire, and lit windows.
   */
  storyPagoda() {
    let out = '<svg viewBox="0 0 120 180" style="overflow:visible">';
    out += '<path d="M60 0 L60 26" stroke="#c8a040" stroke-width="2.4"/><circle cx="60" cy="8" r="3" fill="#ffd86b" stroke="' + INK + '" stroke-width=".7"/><circle cx="60" cy="16" r="2.4" fill="#ffd86b" stroke="' + INK + '" stroke-width=".7"/>';
    for (let k = 0; k < 5; k++) {
      const y = 28 + k * 26, w = 34 + k * 8, ww = w * 0.62;
      out += '<rect x="' + r1(60 - ww / 2) + '" y="' + (y + 6) + '" width="' + r1(ww) + '" height="20" fill="#f4e8d8" stroke="' + INK + '" stroke-width=".8"/>';
      out += '<rect x="' + r1(60 - 4) + '" y="' + (y + 10) + '" width="8" height="12" fill="#ffd86b" stroke="' + INK + '" stroke-width=".6"/>';
      out += '<path d="M' + r1(60 - w) + ' ' + (y + 4) + ' Q' + r1(60 - w * 0.6) + ' ' + (y + 6) + ' 60 ' + (y - 4) + ' Q' + r1(60 + w * 0.6) + ' ' + (y + 6) + ' ' + r1(60 + w) + ' ' + (y + 4) + ' L' + r1(60 + w * 0.8) + ' ' + (y + 9) + ' L' + r1(60 - w * 0.8) + ' ' + (y + 9) + ' Z" fill="#c84a3a" stroke="' + INK + '" stroke-width="1"/>';
      out += '<path d="M' + r1(60 - w * 0.8) + ' ' + (y + 8) + ' L' + r1(60 + w * 0.8) + ' ' + (y + 8) + '" stroke="#e8b040" stroke-width="1.4"/>';
      for (const s of [-1, 1]) out += '<g class="pgbell" style="--i:' + k + ';transform-origin:' + r1(60 + s * w) + 'px ' + (y + 4) + 'px"><path d="M' + r1(60 + s * w) + ' ' + (y + 4) + ' l0 5" stroke="' + INK + '" stroke-width=".5"/><path d="M' + r1(60 + s * w - 2.4) + ' ' + (y + 13) + ' q2.4 -6 4.8 0 Z" fill="#e8b040" stroke="' + INK + '" stroke-width=".5"/></g>';
    }
    const cl = blob(60, 168, 58, 12, 0.24, 0.3);
    out += wash(cl, '#f4f0ff', 3, 2, 0.35) + ink(brush(cl, 2), 1, 0.35);
    return out + '</svg>';
  },

  /**
   * Infinite: an astronaut floating in space, 120 by 150 units: a puffy white suit with a gold
   * visor reflecting a tiny Earth, a backpack, a chest panel with lights (class "aslight"), a
   * waving arm (class "aswave"), and a coiled tether trailing away.
   */
  storyAstronaut() {
    let out = '<svg viewBox="0 0 120 150" style="overflow:visible">';
    out += '<path d="M66 90 C90 110 70 130 96 140 C120 150 130 130 150 150" stroke="#e8e0d0" stroke-width="2" fill="none" stroke-dasharray="1 0"/>';
    const pack = boxPts(30, 40, 82, 96, 8);
    out += wash(pack, '#c8c8d0', 0.8, 0) + ink(brush(pack, 0.4), 1.3, 0.85);
    // Legs and the still arm.
    for (const [d, x] of [['M44 94 C40 112 36 124 34 136 L48 138 C50 124 54 112 56 98 Z', 0], ['M60 96 C66 112 70 122 76 132 L88 126 C82 114 76 104 70 94 Z', 1]]) {
      const p = pathPoints(d, 3); out += wash(p, '#f4f4f8', 0.8, 0) + '<path d="' + (x ? 'M74 118 L84 112' : 'M38 124 L50 126') + '" stroke="#c8c8d8" stroke-width="2"/>' + ink(brush(p, 0.4), 1.3, 0.85);
    }
    out += '<path d="M32 138 L50 140 L50 146 L30 144 Z M76 132 L90 124 L94 130 L80 138 Z" fill="#8a8a9a" stroke="' + INK + '" stroke-width="1"/>';
    const arm = pathPoints('M76 62 C88 70 92 82 92 94 L82 96 C80 86 76 78 70 72 Z', 3);
    out += wash(arm, '#f4f4f8', 0.6, 0) + ink(brush(arm, 0.3), 1.2, 0.85) + '<circle cx="87" cy="98" r="6" fill="#e8e8f0" stroke="' + INK + '" stroke-width="1"/>';
    // The body.
    const body = pathPoints('M36 54 C34 70 36 90 44 98 C54 102 66 102 74 96 C80 86 80 68 76 54 C64 46 48 46 36 54 Z', 5);
    out += wash(body, '#fafafc', 1, 1, 0.4) + ink(brush(body, 0.5), 1.5, 0.85);
    out += '<rect x="46" y="66" width="22" height="14" rx="2" fill="#d8d8e0" stroke="' + INK + '" stroke-width="1"/>';
    [['#ff5a4a', 51], ['#5ad87a', 57], ['#5aa8ff', 63]].forEach(([col, x], i) => out += '<circle class="aslight" style="--i:' + i + '" cx="' + x + '" cy="73" r="2" fill="' + col + '"/>');
    out += '<path d="M40 54 L30 60" stroke="#d84a3a" stroke-width="3"/>';
    // The waving arm.
    const wave = pathPoints('M38 60 C26 56 18 44 16 30 L26 28 C28 40 34 48 42 52 Z', 3);
    out += '<g class="aswave" style="transform-origin:40px 58px">' + wash(wave, '#f4f4f8', 0.6, 0) + ink(brush(wave, 0.3), 1.2, 0.85)
      + '<circle cx="20" cy="24" r="6" fill="#e8e8f0" stroke="' + INK + '" stroke-width="1"/><path d="M16 20 l-2 -5 M20 18 l0 -5 M24 19 l2 -5" stroke="' + INK + '" stroke-width="1.6" stroke-linecap="round"/></g>';
    // The helmet and visor.
    out += '<circle cx="56" cy="34" r="22" fill="#fafafc" stroke="' + INK + '" stroke-width="1.6"/>';
    const visor = pathPoints('M38 34 C38 22 46 18 56 18 C66 18 74 22 74 34 C74 44 66 48 56 48 C46 48 38 44 38 34 Z', 4);
    out += wash(visor, '#e8a83a', 0.4, 0) + ink(brush(visor, 0.3), 1.2, 0.85);
    out += '<circle cx="62" cy="30" r="5" fill="#5aa8d8"/><path d="M59 28 q3 -2 5 1 q-2 3 -4 2 Z" fill="#6ab86a"/>';
    out += '<path d="M44 26 Q48 20 54 20" stroke="#fff6d8" stroke-width="2.4" fill="none" opacity=".8"/>';
    return out + '</svg>';
  },

  /**
   * Infinite: a deep-space probe, 200 by 120 units: a big white dish antenna, a boxy bus with
   * gold foil, a long boom with instruments, a power unit on its own boom, and the golden record
   * (class "prrecord", which glints) on its side.
   */
  storyProbe() {
    let out = '<svg viewBox="0 0 200 120" style="overflow:visible">';
    out += '<path d="M100 60 L180 30 M100 66 L20 104 M100 60 L150 110" stroke="#8a8a9a" stroke-width="2.4"/>';
    out += '<rect x="170" y="22" width="20" height="14" fill="#5a5a6a" stroke="' + INK + '" stroke-width="1"/><circle cx="196" cy="26" r="3" fill="#8a8a9a"/>';
    out += '<path d="M12 98 L28 96 L32 112 L16 114 Z" fill="#6a5a4a" stroke="' + INK + '" stroke-width="1"/>';
    for (let k = 0; k < 4; k++) out += '<path d="M' + (14 + k * 4) + ' 98 L' + (18 + k * 4) + ' 113" stroke="#8a7a6a" stroke-width="1"/>';
    out += '<circle cx="150" cy="110" r="5" fill="#c8c8d0" stroke="' + INK + '" stroke-width=".8"/>';
    const bus = polyPts([[82, 56], [118, 56], [124, 70], [118, 84], [82, 84], [76, 70]], 8);
    out += wash(bus, '#d8a840', 1, 1, 0.4);
    out += '<path d="M84 62 L116 62 M80 70 L120 70 M84 78 L116 78" stroke="#a87820" stroke-width="1"/>';
    out += ink(brush(bus, 0.5), 1.4, 0.85);
    out += '<g class="prrecord"><circle cx="100" cy="72" r="9" fill="#e8c050" stroke="' + INK + '" stroke-width="1"/><circle cx="100" cy="72" r="5" fill="none" stroke="#a88020" stroke-width=".8"/><circle cx="100" cy="72" r="1.4" fill="#a88020"/></g>';
    // The dish.
    out += '<path d="M100 56 L100 40" stroke="#8a8a9a" stroke-width="2"/>';
    const dish = pathPoints('M50 36 C60 52 140 52 150 36 C140 26 60 26 50 36 Z', 6);
    out += wash(dish, '#fafafc', 1, 1, 0.4);
    out += '<path d="M60 36 C80 46 120 46 140 36 M72 34 C88 40 112 40 128 34" stroke="#d8d8e0" stroke-width="1" fill="none"/>';
    out += ink(brush(dish, 0.5), 1.5, 0.85);
    out += '<path d="M100 32 L100 14 M92 34 L100 14 L108 34" stroke="#8a8a9a" stroke-width="1.4" fill="none"/><circle cx="100" cy="12" r="2.6" fill="#c8c8d0" stroke="' + INK + '" stroke-width=".8"/>';
    return out + '</svg>';
  },

  /**
   * Infinite: the Pillars of Creation, 300 by 300 units: three towering columns of dark dust
   * in a glowing nebula of teal and rose and gold, their tips lit and new stars (class
   * "npstar" with --i) twinkling at the top of each.
   */
  storyNebulaPillars() {
    let out = '<svg viewBox="0 0 300 300" style="overflow:visible">';
    // The nebula: soft glows of gas that fade out at their edges.
    for (const [x, y, r, col] of [[150, 140, 150, '70, 180, 190'], [90, 90, 90, '230, 120, 140'], [220, 120, 100, '240, 200, 110'], [160, 230, 110, '120, 90, 200']]) {
      const id = uid('neb');
      out += '<radialGradient id="' + id + '"><stop offset="0" stop-color="rgba(' + col + ', .45)"/><stop offset=".6" stop-color="rgba(' + col + ', .18)"/><stop offset="1" stop-color="rgba(' + col + ', 0)"/></radialGradient>'
        + '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#' + id + ')"/>';
    }
    const wob = smoothNoise(), pillars = [[70, 300, 40, 120, 0.04], [150, 300, 36, 70, -0.05], [230, 300, 30, 160, 0.06]];
    pillars.forEach(([x, base, w, top, lean], i) => {
      const pts = [];
      for (let k = 0; k <= 10; k++) { const u = k / 10, y = base - u * (base - top), ww = w * (1 - u * 0.55) * (1 + wob(k + i * 7) * 0.15); pts.push([x + (base - y) * lean - ww, y]); }
      for (let k = 10; k >= 0; k--) { const u = k / 10, y = base - u * (base - top), ww = w * (1 - u * 0.55) * (1 + wob(k + i * 7 + 3) * 0.15); pts.push([x + (base - y) * lean + ww, y]); }
      out += wash(pts, '#3a2a30', 2, 1, 0.5);
      out += '<path d="' + brush(pts.slice(0, 11), 1, false) + '" stroke="#f0a070" stroke-width="2" fill="none" opacity=".6"/>';
      out += ink(brush(pts, 1), 1.4, 0.6);
      const tx = x + (base - top) * lean, ty = top;
      out += wash(blob(tx, ty, w * 0.6, 10, 0.7, 0.3), 'rgba(255, 210, 150, .5)', 2, 1, 0.3);
      for (let k = 0; k < 3; k++) out += '<circle class="npstar" style="--i:' + (i * 3 + k) + '" cx="' + r1(tx + (k - 1) * w * 0.4) + '" cy="' + r1(ty - 6 - (k % 2) * 8) + '" r="' + (k === 1 ? 3 : 2) + '" fill="#fffbe6"/>';
    });
    return out + '</svg>';
  },

  /**
   * Infinite: a black hole, 300 by 200 units: a perfectly black centre with a thin bright photon
   * ring, a tilted accretion disc of orange and gold swirling round it (class "bhdisc"), the
   * far side of the disc bent up over the top, and a faint jet.
   */
  storyBlackHole() {
    let out = '<svg viewBox="0 0 300 200" style="overflow:visible">';
    out += '<path d="M150 100 L150 0 M150 100 L150 200" stroke="rgba(170, 200, 255, .35)" stroke-width="6" stroke-linecap="round"/>';
    // The far side of the disc, lensed up over the hole.
    out += '<path d="M90 100 C90 50 210 50 210 100" stroke="#ffb050" stroke-width="10" fill="none" opacity=".7"/>';
    out += '<path d="M100 100 C100 60 200 60 200 100" stroke="#fff0b0" stroke-width="3" fill="none" opacity=".8"/>';
    out += '<g class="bhdisc" style="transform-origin:150px 100px">';
    for (let k = 0; k < 6; k++) {
      const rx = 140 - k * 14, ry = 30 - k * 3, col = ['#7a2a1a', '#c8501a', '#f08a2a', '#ffb050', '#ffd890', '#fff4d0'][k];
      out += '<ellipse cx="150" cy="100" rx="' + rx + '" ry="' + ry + '" fill="none" stroke="' + col + '" stroke-width="' + (8 - k * 0.6) + '" stroke-dasharray="' + (30 + k * 10) + ' ' + (8 + k * 3) + '" opacity=".9"/>';
    }
    out += '</g>';
    out += '<circle cx="150" cy="100" r="34" fill="#000"/>';
    out += '<circle cx="150" cy="100" r="36" fill="none" stroke="#fff6d8" stroke-width="2.4"/>';
    // The near side of the disc passes in front.
    out += '<path d="M60 104 C80 132 220 132 240 104" stroke="#ffb050" stroke-width="8" fill="none" opacity=".85"/><path d="M80 104 C100 122 200 122 220 104" stroke="#fff0b0" stroke-width="3" fill="none"/>';
    out += ink('M116 100 C116 80 130 66 150 66 C170 66 184 80 184 100', 1, 0.4, '#fff');
    return out + '</svg>';
  },

  /**
   * Infinite: a supernova, 200 by 200 units: a blinding white core, a jagged star of light,
   * and two shells of glowing gas (class "snshell" with --i) in rose and teal, flung outward,
   * their edges torn into filaments.
   */
  storySupernova() {
    let out = '<svg viewBox="0 0 200 200" style="overflow:visible">';
    [['#ff8aa8', 90], ['#7ae0e0', 70]].forEach(([col, r], i) => {
      const p = blob(100, 100, r, 18, 1, 0.22);
      out += '<g class="snshell" style="--i:' + i + ';transform-origin:100px 100px">' + wash(p, col + '33', 3, 2, 0.3)
        + '<path d="' + brush(p, 2) + '" stroke="' + col + '" stroke-width="2.4" fill="none" opacity=".8"/>';
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + i; out += '<path d="M' + r1(100 + Math.cos(a) * r * 0.8) + ' ' + r1(100 + Math.sin(a) * r * 0.8) + ' L' + r1(100 + Math.cos(a + 0.05) * r * 1.12) + ' ' + r1(100 + Math.sin(a + 0.05) * r * 1.12) + '" stroke="' + col + '" stroke-width="1.2" opacity=".7"/>'; }
      out += '</g>';
    });
    const star = [];
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, r = k % 2 ? 14 : 46; star.push([100 + Math.cos(a) * r, 100 + Math.sin(a) * r]); }
    out += wash(star, '#fff6d8', 1, 0) + '<circle cx="100" cy="100" r="12" fill="#fff"/>';
    return out + '</svg>';
  },

  /**
   * Infinite: a flying saucer, 160 by 110 units: a silver disc with a ring of coloured lights
   * (class "uflight" with --i, which chase round), a glass dome with a small green alien waving,
   * and a beam of light (class "ufbeam") that can be switched on.
   */
  storySaucer() {
    let out = '<svg viewBox="0 0 160 110" style="overflow:visible">';
    out += '<path class="ufbeam" d="M62 50 L40 110 L120 110 L98 50 Z" fill="rgba(200, 255, 200, .35)"/>';
    out += '<path d="M48 34 C48 10 112 10 112 34 Z" fill="rgba(200, 230, 255, .5)" stroke="' + INK + '" stroke-width="1.3"/>';
    // The alien.
    out += '<ellipse cx="80" cy="28" rx="10" ry="12" fill="#7ad87a" stroke="' + INK + '" stroke-width="1"/>';
    out += '<ellipse cx="76" cy="25" rx="3" ry="4.4" fill="' + INK + '"/><ellipse cx="85" cy="25" rx="3" ry="4.4" fill="' + INK + '"/><path d="M76 33 q4 3 8 0" stroke="' + INK + '" stroke-width="1" fill="none"/>';
    out += '<path d="M74 16 L70 6 M86 16 L90 6" stroke="' + INK + '" stroke-width="1"/><circle cx="70" cy="5" r="2" fill="#ff8ad8"/><circle cx="90" cy="5" r="2" fill="#ff8ad8"/>';
    out += '<g class="ufwave" style="transform-origin:92px 32px"><path d="M90 32 L100 20" stroke="#7ad87a" stroke-width="3" stroke-linecap="round"/><circle cx="101" cy="18" r="2.4" fill="#7ad87a"/></g>';
    out += '<path d="M56 18 Q60 14 66 14" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/>';
    const disc = pathPoints('M4 44 C20 30 140 30 156 44 C140 58 20 58 4 44 Z', 6);
    out += wash(disc, '#c8ccd8', 1, 1, 0.4);
    out += '<path d="M10 44 C40 38 120 38 150 44" stroke="#fff" stroke-width="1.6" fill="none" opacity=".7"/>';
    out += ink(brush(disc, 0.5), 1.5, 0.85);
    for (let k = 0; k < 8; k++) out += '<circle class="uflight" style="--i:' + k + '" cx="' + (22 + k * 16.5) + '" cy="' + r1(46 + Math.sin(k / 7 * Math.PI) * 4) + '" r="3" fill="' + ['#ff5a5a', '#ffd84a', '#5ad8ff', '#7aff7a'][k % 4] + '" stroke="' + INK + '" stroke-width=".6"/>';
    out += '<path d="M60 54 C70 60 90 60 100 54" fill="#8a8e9a" stroke="' + INK + '" stroke-width="1"/>';
    return out + '</svg>';
  },

  /**
   * Infinite: a child stargazing from a hilltop, 220 by 140 units: a grassy hill, a child in a
   * red scarf at a brass telescope on a tripod, a sleeping dog beside them, and a lantern
   * glowing on the grass (class "sglamp").
   */
  storyStargazer() {
    let out = '<svg viewBox="0 0 220 140" style="overflow:visible">';
    const hill = pathPoints('M0 140 C20 100 70 80 120 84 C170 88 200 110 220 140 Z', 8);
    out += wash(hill, '#2a3a4a', 2, 1, 0.45) + ink(brush(hill, 1), 1.4, 0.7);
    for (let k = 0; k < 14; k++) out += '<path d="M' + (30 + k * 12) + ' ' + r1(100 - Math.sin(k / 13 * Math.PI) * 14) + ' l2 -6 l2 6" stroke="#4a6a5a" stroke-width="1" fill="none"/>';
    // The telescope.
    out += '<path d="M120 84 L112 62 M120 84 L130 62 M120 84 L121 60" stroke="#6a4a2a" stroke-width="2"/>';
    out += '<path d="M106 64 L156 34 L160 40 L110 70 Z" fill="#c8a050" stroke="' + INK + '" stroke-width="1.2"/><path d="M154 32 L164 42" stroke="' + INK + '" stroke-width="3"/><path d="M108 66 L104 70" stroke="' + INK + '" stroke-width="3"/>';
    // The child, peering in.
    const coat = pathPoints('M86 88 C84 76 88 66 96 64 C104 66 106 76 104 88 Z', 3);
    out += wash(coat, '#4a6ab8', 0.6, 0) + ink(brush(coat, 0.3), 1.2, 0.85);
    out += '<path d="M90 88 L90 96 M100 88 L100 96" stroke="#3a3a4a" stroke-width="3"/>';
    out += '<circle cx="98" cy="58" r="7" fill="#f0d0b0" stroke="' + INK + '" stroke-width="1"/><path d="M91 56 C91 48 105 48 105 56 C100 53 96 53 91 56 Z" fill="#5a3a2a"/>';
    out += '<path d="M90 64 Q98 68 104 64 L108 72" stroke="#d83a3a" stroke-width="3" fill="none" stroke-linecap="round"/>';
    out += '<path d="M102 70 L108 66" stroke="#4a6ab8" stroke-width="3" stroke-linecap="round"/>';
    // The sleeping dog.
    const dog = blob(62, 92, 14, 10, 0.5, 0.1);
    out += wash(dog, '#c89a6a', 0.6, 0) + ink(brush(dog, 0.4), 1.1, 0.85);
    out += '<circle cx="50" cy="90" r="6" fill="#c89a6a" stroke="' + INK + '" stroke-width="1"/><path d="M46 86 l-3 6 l4 0 Z" fill="#8a5a3a"/><path d="M47 90 q2 1 3 0" stroke="' + INK + '" stroke-width=".8" fill="none"/>';
    out += '<text x="44" y="78" font-size="8" fill="#e8e0f0" font-family="serif">z</text><text x="40" y="70" font-size="6" fill="#e8e0f0" font-family="serif">z</text>';
    // The lantern.
    out += '<circle class="sglamp" cx="130" cy="88" r="14" fill="rgba(255, 210, 120, .3)"/><rect x="126" y="82" width="8" height="10" rx="1" fill="#ffd86b" stroke="' + INK + '" stroke-width=".9"/><path d="M127 82 Q130 76 133 82" stroke="' + INK + '" stroke-width=".8" fill="none"/>';
    return out + '</svg>';
  },

  /**
   * Infinite: a storybook rocket, 80 by 170 units: a cream-and-red finned rocket with a round
   * porthole (a tiny face peering out), rivets, and a flickering flame (class "rkflame").
   */
  storyRocket() {
    let out = '<svg viewBox="0 0 80 170" style="overflow:visible">';
    out += '<g class="rkflame" style="transform-origin:40px 132px"><path d="M26 132 C28 150 36 162 40 170 C44 162 52 150 54 132 Z" fill="#ff8a2a"/><path d="M32 132 C34 144 38 152 40 158 C42 152 46 144 48 132 Z" fill="#ffe08a"/></g>';
    for (const s of [-1, 1]) out += '<path d="M' + (40 + s * 16) + ' 100 C' + (40 + s * 30) + ' 110 ' + (40 + s * 34) + ' 126 ' + (40 + s * 32) + ' 140 L' + (40 + s * 16) + ' 128 Z" fill="#d84a3a" stroke="' + INK + '" stroke-width="1.2"/>';
    const body = pathPoints('M40 0 C58 20 62 60 58 100 L56 132 L24 132 L22 100 C18 60 22 20 40 0 Z', 6);
    out += wash(body, '#f8f0e0', 1, 1, 0.4);
    out += '<path d="M40 0 C50 10 54 22 56 32 L24 32 C26 22 30 10 40 0 Z" fill="#d84a3a" stroke="' + INK + '" stroke-width="1"/>';
    out += '<path d="M24 32 L56 32 M23 100 L57 100" stroke="' + INK + '" stroke-width="1" opacity=".7"/>';
    for (let k = 0; k < 6; k++) out += '<circle cx="' + (27 + k * 5.2) + '" cy="35" r=".9" fill="' + INK + '" opacity=".6"/><circle cx="' + (27 + k * 5.2) + '" cy="97" r=".9" fill="' + INK + '" opacity=".6"/>';
    out += '<circle cx="40" cy="58" r="11" fill="#8ac8e8" stroke="#c8a050" stroke-width="3"/>';
    out += '<circle cx="40" cy="60" r="5" fill="#f0d0b0" stroke="' + INK + '" stroke-width=".7"/><circle cx="38.4" cy="59" r=".8" fill="' + INK + '"/><circle cx="41.6" cy="59" r=".8" fill="' + INK + '"/><path d="M38.5 62 q1.5 1 3 0" stroke="' + INK + '" stroke-width=".6" fill="none"/>';
    out += '<path d="M34 52 Q37 49 41 50" stroke="#fff" stroke-width="1.4" fill="none" opacity=".8"/>';
    out += ink(brush(body, 0.5), 1.6, 0.85);
    out += '<path d="M36 100 L36 132 M44 100 L44 132" stroke="#d84a3a" stroke-width="2"/>';
    return out + '</svg>';
  },

  /**
   * Infinite: a great space telescope, 200 by 170 units: a honeycomb mirror of gold hexagons
   * (class "jwhex" with --i, which catch the light in turn), a secondary mirror on struts, and a
   * five-layer violet sunshield below.
   */
  storySpaceTelescope() {
    let out = '<svg viewBox="0 0 200 170" style="overflow:visible">';
    for (let k = 0; k < 5; k++) out += '<path d="M' + (10 + k * 3) + ' ' + (130 + k * 6) + ' L' + (190 - k * 3) + ' ' + (130 + k * 6) + ' L' + (170 - k * 2) + ' ' + (150 + k * 4) + ' L' + (30 + k * 2) + ' ' + (150 + k * 4) + ' Z" fill="' + ['#c8a8e8', '#b898d8', '#a888c8', '#9878b8', '#8868a8'][k] + '" stroke="' + INK + '" stroke-width=".7" stroke-opacity=".6"/>';
    out += '<path d="M100 130 L100 112" stroke="#8a8a9a" stroke-width="4"/>';
    // Eighteen hexagons in a honeycomb.
    const hex = (cx, cy, r) => Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 6 + k * Math.PI / 3; return r1(cx + Math.cos(a) * r) + ',' + r1(cy + Math.sin(a) * r); }).join(' ');
    const r = 13, dx = r * Math.sqrt(3), dy = r * 1.5;
    let i = 0;
    for (let row = -2; row <= 2; row++) {
      const count = 5 - Math.abs(row);
      for (let k = 0; k < count; k++) {
        if (row === 0 && k === 2) continue;   // the hole in the middle
        const x = 100 + (k - (count - 1) / 2) * dx, y = 62 + row * dy;
        out += '<polygon class="jwhex" style="--i:' + (i++) + '" points="' + hex(x, y, r - 0.8) + '" fill="#e8b840" stroke="#8a6a20" stroke-width="1"/>';
        out += '<path d="M' + r1(x - 5) + ' ' + r1(y - 5) + ' l6 -2" stroke="#fff6c0" stroke-width="1.4" opacity=".8"/>';
      }
    }
    out += '<path d="M60 30 L100 -10 L140 30 M100 62 L100 -10" stroke="#8a8a9a" stroke-width="1.6" fill="none"/>';
    out += '<polygon points="' + hex(100, -12, 6) + '" fill="#e8b840" stroke="' + INK + '" stroke-width=".8"/>';
    return out + '</svg>';
  },

  /**
   * Infinite: the hunter Orion drawn in stars, 160 by 240 units: his figure in pale dashed ink,
   * club raised and shield held out, with Betelgeuse red at the shoulder, Rigel blue at the
   * knee, and the three stars of his belt (class "orstar" with --i twinkle).
   */
  storyOrion() {
    let out = '<svg viewBox="0 0 160 240" style="overflow:visible">';
    const fig = 'M70 40 C64 36 64 26 72 24 C80 24 82 34 76 40 M60 52 L40 30 L30 10 M60 52 L76 44 L96 52 L120 70 M120 70 L130 40 L128 100 M60 52 L64 110 L58 160 L48 220 M96 52 L92 110 L100 160 L114 220 M64 110 L92 110';
    out += '<path d="' + fig + '" stroke="#e8e0ff" stroke-width="1.4" fill="none" stroke-dasharray="4 4" opacity=".75"/>';
    out += '<path d="M30 10 C20 4 22 -6 32 -4" stroke="#e8e0ff" stroke-width="1.4" fill="none" stroke-dasharray="3 3" opacity=".7"/>';
    const stars = [[60, 52, 5, '#ffa07a'], [96, 52, 3.6, '#fffbe6'], [70, 112, 3, '#fffbe6'], [78, 108, 3, '#fffbe6'], [86, 104, 3, '#fffbe6'], [58, 160, 3, '#fffbe6'], [114, 220, 5, '#a8d0ff'], [48, 220, 3.6, '#fffbe6'], [72, 30, 2.6, '#fffbe6'], [30, 10, 2.4, '#fffbe6'], [130, 40, 2.4, '#fffbe6'], [128, 100, 2.4, '#fffbe6'], [120, 70, 2.4, '#fffbe6']];
    stars.forEach(([x, y, r, col], i) => {
      out += '<g class="orstar" style="--i:' + i + '"><path d="M' + x + ' ' + (y - r * 1.6) + ' L' + (x + r * 0.4) + ' ' + (y - r * 0.4) + ' L' + (x + r * 1.6) + ' ' + y + ' L' + (x + r * 0.4) + ' ' + (y + r * 0.4) + ' L' + x + ' ' + (y + r * 1.6) + ' L' + (x - r * 0.4) + ' ' + (y + r * 0.4) + ' L' + (x - r * 1.6) + ' ' + y + ' L' + (x - r * 0.4) + ' ' + (y - r * 0.4) + ' Z" fill="' + col + '"/></g>';
    });
    out += wash(blob(78, 130, 8, 8, 1.4, 0.3), 'rgba(255, 150, 200, .35)', 2, 1, 0.3);   // the Orion Nebula below the belt
    return out + '</svg>';
  },

  /**
   * Infinite: a space dog, 90 by 80 units: a scruffy little terrier in a round glass helmet and a
   * tiny red suit, ears flopping, tail wagging (class "sdtail"), paddling its paws in zero gravity.
   */
  storySpaceDog() {
    let out = '<svg viewBox="0 0 90 80" style="overflow:visible">';
    out += '<g class="sdtail" style="transform-origin:74px 46px"><path d="M74 46 C82 40 86 32 84 26" stroke="#e8d8c0" stroke-width="5" fill="none" stroke-linecap="round"/></g>';
    for (const [x, d] of [[34, 0], [44, 1], [60, 0], [70, 1]]) out += '<path class="sdpaw' + (d ? ' b' : '') + '" style="transform-origin:' + x + 'px 56px" d="M' + x + ' 54 L' + (x - 2) + ' 70" stroke="#e8d8c0" stroke-width="5" stroke-linecap="round"/>';
    const body = pathPoints('M28 44 C30 34 50 32 70 34 C80 36 80 54 70 58 C54 62 36 62 28 56 Z', 5);
    out += wash(body, '#d84a3a', 1, 1, 0.4) + '<path d="M50 34 L50 60" stroke="#fff6d8" stroke-width="2"/>' + ink(brush(body, 0.5), 1.4, 0.85);
    // The head inside the helmet.
    const head = blob(24, 34, 13, 10, 0.95, 0.15);
    out += wash(head, '#e8d8c0', 0.8, 0) + ink(brush(head, 0.5), 1.2, 0.85);
    out += '<path d="M14 26 C6 30 6 40 12 42 C14 36 16 32 18 28 Z M32 24 C38 26 40 34 36 38 C34 32 32 30 30 26 Z" fill="#a87a4a" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<circle cx="20" cy="32" r="1.8" fill="' + INK + '"/><circle cx="28" cy="32" r="1.8" fill="' + INK + '"/><ellipse cx="24" cy="38" rx="2.6" ry="1.8" fill="' + INK + '"/>';
    out += '<path d="M22 41 q2 4 4 0" fill="#e86a7a" stroke="' + INK + '" stroke-width=".6"/>';
    out += '<circle cx="24" cy="34" r="20" fill="rgba(200, 230, 255, .25)" stroke="#c8e0ff" stroke-width="1.8"/>';
    out += '<path d="M10 24 Q14 16 22 15" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/>';
    return out + '</svg>';
  },

  /** Infinite: the first satellite, 120 by 60 units: a polished silver ball with four long whip aerials swept back, and a red light (class "stblink") that beeps. */
  storySatellite() {
    let out = '<svg viewBox="0 0 120 60" style="overflow:visible">';
    for (const [y0, y1] of [[22, 6], [26, 20], [34, 40], [38, 56]]) out += '<path d="M30 ' + y0 + ' L120 ' + y1 + '" stroke="#c8ccd8" stroke-width="1.4"/>';
    out += '<circle cx="24" cy="30" r="18" fill="#d8dce8" stroke="' + INK + '" stroke-width="1.4"/>';
    out += '<path d="M10 24 C14 14 26 12 32 16" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/>';
    out += '<path d="M8 34 C14 44 30 46 38 38" stroke="#9aa0b0" stroke-width="2" fill="none"/>';
    out += '<path d="M6 30 L42 30" stroke="' + INK + '" stroke-width=".8" opacity=".5"/>';
    out += '<circle class="stblink" cx="24" cy="12" r="2.4" fill="#ff4a4a"/>';
    return out + '</svg>';
  },

  /**
   * Infinite: a lunar lander on a strip of grey Moon, 200 by 120 units: a gold-foil descent stage
   * on four splayed legs, a faceted silver ascent stage with a triangular window, a flag on a pole
   * (class "llflag", which ripples), and a trail of bootprints.
   */
  storyLunarLander() {
    let out = '<svg viewBox="0 0 200 120" style="overflow:visible">';
    const ground = pathPoints('M0 100 C40 92 80 96 120 94 C160 92 190 98 200 100 L200 120 L0 120 Z', 8);
    out += wash(ground, '#b8b8c0', 1.5, 1, 0.4) + ink(brush(ground, 0.8), 1.2, 0.6);
    for (const [x, y, r] of [[30, 108, 6], [170, 110, 9], [120, 112, 4]]) out += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + (r * 0.35) + '" fill="#9a9aa4" stroke="' + INK + '" stroke-width=".7" stroke-opacity=".6"/>';
    for (let k = 0; k < 8; k++) out += '<ellipse cx="' + (110 + k * 9) + '" cy="' + (102 + (k % 2) * 3) + '" rx="2.4" ry="1.2" fill="#8a8a94"/>';
    for (const [x0, x1] of [[56, 40], [64, 60], [96, 100], [104, 120]]) out += '<path d="M' + x0 + ' 70 L' + x1 + ' 98" stroke="#a8a8b0" stroke-width="2.4"/><ellipse cx="' + x1 + '" cy="98" rx="6" ry="2" fill="#c8c8d0" stroke="' + INK + '" stroke-width=".7"/>';
    const descent = polyPts([[54, 56], [106, 56], [110, 76], [50, 76]], 6);
    out += wash(descent, '#d8a840', 1, 1, 0.4) + '<path d="M58 62 L102 62 M56 70 L104 70" stroke="#a87820" stroke-width="1"/>' + ink(brush(descent, 0.4), 1.3, 0.85);
    const ascent = polyPts([[60, 56], [62, 36], [72, 28], [92, 28], [100, 38], [100, 56]], 6);
    out += wash(ascent, '#d8dce4', 1, 1, 0.4) + ink(brush(ascent, 0.4), 1.3, 0.85);
    out += '<path d="M70 36 L80 36 L74 46 Z" fill="#2a2a3a"/><path d="M90 28 L92 18 M88 18 L96 18" stroke="#8a8a9a" stroke-width="1.6"/>';
    // The flag.
    out += '<path d="M150 98 L150 52" stroke="#c8c8d0" stroke-width="1.6"/>';
    out += '<g class="llflag" style="transform-origin:150px 54px"><path d="M150 54 L176 54 Q178 62 176 70 L150 70 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width=".9"/><path d="M150 58 L176 58 M150 62 L176 62 M150 66 L176 66" stroke="#d84a3a" stroke-width="1.4"/><rect x="150" y="54" width="11" height="8" fill="#3a5ab8"/></g>';
    return out + '</svg>';
  },

  /** Infinite: a pulsar, 120 by 200 units: a tiny fierce blue-white star with two long lighthouse beams (class "pubeams", which turn) and magnetic loops. */
  storyPulsar() {
    let out = '<svg viewBox="0 0 120 200" style="overflow:visible">';
    out += '<g class="pubeams" style="transform-origin:60px 100px"><path d="M60 100 L44 0 L76 0 Z M60 100 L44 200 L76 200 Z" fill="rgba(180, 220, 255, .4)"/><path d="M60 100 L58 0 L62 0 Z M60 100 L58 200 L62 200 Z" fill="rgba(255, 255, 255, .7)"/></g>';
    for (const s of [-1, 1]) out += '<path d="M60 92 C' + (60 + s * 40) + ' 70 ' + (60 + s * 40) + ' 130 60 108" stroke="#8ab8ff" stroke-width="1.2" fill="none" opacity=".7"/><path d="M60 94 C' + (60 + s * 24) + ' 80 ' + (60 + s * 24) + ' 120 60 106" stroke="#8ab8ff" stroke-width="1" fill="none" opacity=".6"/>';
    out += '<circle cx="60" cy="100" r="9" fill="#e8f4ff" stroke="#8ab8ff" stroke-width="2"/><circle cx="60" cy="100" r="4" fill="#fff"/>';
    return out + '</svg>';
  },

  /**
   * Infinite: a strange living world far away, 160 by 160 units: a teal planet with pink seas,
   * curly purple forests and tiny domed towns, a thin ring of ice, and two little moons (class
   * "exmoon" with --i) that circle it.
   */
  storyExoplanet() {
    let out = '<svg viewBox="0 0 160 160" style="overflow:visible">';
    out += '<ellipse cx="80" cy="80" rx="76" ry="16" fill="none" stroke="#c8f0ff" stroke-width="3" opacity=".6" transform="rotate(-18 80 80)"/>';
    const globe = blob(80, 80, 46, 16, 1, 0.03);
    out += wash(globe, '#4ab8a8', 1.5, 1, 0.45);
    for (const [x, y, r] of [[62, 66, 14], [96, 92, 18], [92, 54, 8]]) out += wash(blob(x, y, r, 10, 0.7, 0.3), '#f08ab8', 0.8, 0);
    for (let k = 0; k < 9; k++) { const x = 50 + (k * 37) % 60, y = 74 + (k * 23) % 34; out += '<path d="M' + x + ' ' + y + ' q3 -6 6 0 q-3 -2 -6 0" fill="#7a4ab8" stroke="' + INK + '" stroke-width=".5"/>'; }
    for (const [x, y] of [[76, 100], [104, 68], [58, 92]]) out += '<path d="M' + (x - 4) + ' ' + y + ' a4 4 0 0 1 8 0 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width=".6"/><circle cx="' + x + '" cy="' + (y - 2) + '" r=".9" fill="#ffd86b"/>';
    out += '<path d="M48 64 C56 46 74 38 92 40" stroke="#fff" stroke-width="3" fill="none" opacity=".45"/>';
    out += ink(brush(globe, 0.6), 1.6, 0.8);
    out += '<path d="M8 96 C40 108 120 100 152 64" stroke="#c8f0ff" stroke-width="3" fill="none" opacity=".75"/>';
    [['#e8d8c8', 7, 0], ['#c8b8f0', 5, 1]].forEach(([col, r, i]) => {
      out += '<g class="exmoon" style="--i:' + i + ';transform-origin:80px 80px"><circle cx="' + (i ? 20 : 146) + '" cy="' + (i ? 40 : 110) + '" r="' + r + '" fill="' + col + '" stroke="' + INK + '" stroke-width=".9"/></g>';
    });
    return out + '</svg>';
  },

  /**
   * Zenith: base camp at the foot of the mountain, 300 by 130 units, at night: two canvas tents
   * (one lit from inside), a crackling campfire (class "bcfire") with a kettle on a tripod, a
   * pile of packs and ropes, a lantern on a pole, and a little climber in a woolly hat warming
   * their hands (class "bchands").
   */
  storyBaseCamp() {
    let out = '<svg viewBox="0 0 300 130" style="overflow:visible">';
    const ground = pathPoints('M0 110 C60 100 140 104 200 100 C250 98 280 104 300 108 L300 130 L0 130 Z', 8);
    out += wash(ground, '#2a3a2a', 1.5, 1, 0.45) + ink(brush(ground, 0.8), 1.2, 0.6);
    // The tents.
    for (const [x, w, col, lit] of [[40, 70, '#c8784a', true], [118, 54, '#5a7ab8', false]]) {
      const tent = polyPts([[x, 106], [x + w / 2, 50], [x + w, 106]], 8);
      out += wash(tent, col, 1, 1, 0.4);
      if (lit) out += wash(blob(x + w / 2, 90, w * 0.24, 8, 1.2, 0.2), 'rgba(255, 220, 140, .75)', 0.6, 0);
      out += '<path d="M' + (x + w / 2) + ' 50 L' + (x + w / 2) + ' 106 M' + (x + w / 2) + ' 106 L' + (x + w * 0.38) + ' 80" stroke="' + INK + '" stroke-width="1" opacity=".7"/>';
      out += '<path d="M' + (x + w / 2) + ' 50 L' + (x + w / 2) + ' 42 M' + x + ' 106 L' + (x - 8) + ' 110 M' + (x + w) + ' 106 L' + (x + w + 8) + ' 110" stroke="' + INK + '" stroke-width="1"/>';
      out += ink(brush(tent, 0.5), 1.4, 0.85);
    }
    // The lantern on a pole.
    out += '<path d="M190 106 L190 60 L198 60" stroke="#6a4a2a" stroke-width="2" fill="none"/><circle cx="198" cy="70" r="12" fill="rgba(255, 210, 120, .3)"/><rect x="194" y="64" width="8" height="11" rx="1" fill="#ffd86b" stroke="' + INK + '" stroke-width=".9"/>';
    // Packs and a coil of rope.
    out += '<path d="M214 106 C212 92 218 86 226 86 C234 86 238 92 236 106 Z" fill="#b84a3a" stroke="' + INK + '" stroke-width="1.1"/><path d="M218 94 L232 94" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<ellipse cx="252" cy="104" rx="11" ry="4" fill="none" stroke="#e8c87a" stroke-width="2.4"/><ellipse cx="252" cy="101" rx="9" ry="3" fill="none" stroke="#e8c87a" stroke-width="2.4"/>';
    // The campfire with a kettle on a tripod.
    out += '<path d="M150 110 L170 74 L190 110 M170 74 L170 86" stroke="#4a3a2a" stroke-width="1.6" fill="none"/>';
    out += '<path d="M162 86 C162 80 178 80 178 86 L176 94 L164 94 Z" fill="#5a5a6a" stroke="' + INK + '" stroke-width="1"/><path d="M178 86 l6 -3" stroke="' + INK + '" stroke-width="1.4"/>';
    out += '<path d="M156 110 L184 104 M158 104 L182 110" stroke="#6a4020" stroke-width="4" stroke-linecap="round"/>';
    out += '<g class="bcfire" style="transform-origin:170px 106px">';
    [[170, 14, 22, '#ff5e1a'], [164, 8, 14, '#ff9a2a'], [176, 8, 15, '#ff9a2a'], [170, 6, 9, '#fff2b0']].forEach(([x, w, h, col]) => {
      out += '<path d="M' + (x - w / 2) + ' 106 Q' + (x - w / 2) + ' ' + (106 - h * 0.6) + ' ' + x + ' ' + (106 - h) + ' Q' + (x + w / 2) + ' ' + (106 - h * 0.6) + ' ' + (x + w / 2) + ' 106 Z" fill="' + col + '"/>';
    });
    out += '</g>';
    // The climber, sitting on a log, warming their hands.
    out += '<path d="M120 112 L146 112" stroke="#6a4020" stroke-width="6" stroke-linecap="round"/>';
    const coat = pathPoints('M126 110 C124 96 128 86 136 84 C144 86 146 96 144 110 Z', 3);
    out += wash(coat, '#d84a3a', 0.6, 0) + ink(brush(coat, 0.3), 1.2, 0.85);
    out += '<circle cx="136" cy="78" r="7" fill="#f0d0b0" stroke="' + INK + '" stroke-width="1"/><path d="M129 76 C129 66 143 66 143 76 Z" fill="#4a8ad8" stroke="' + INK + '" stroke-width=".8"/><circle cx="136" cy="66" r="2.6" fill="#fffaf0" stroke="' + INK + '" stroke-width=".6"/>';
    out += '<circle cx="139" cy="78" r=".9" fill="' + INK + '"/>';
    out += '<g class="bchands" style="transform-origin:142px 94px"><path d="M142 94 L156 96" stroke="#d84a3a" stroke-width="4" stroke-linecap="round"/><circle cx="157" cy="96" r="2.4" fill="#f0d0b0" stroke="' + INK + '" stroke-width=".6"/></g>';
    return out + '</svg>';
  },

  /** Zenith: a brown bear peeking round a pine and waving, 110 by 140 units: the pine, the bear's round head and ears, and a waving paw (class "bwave"). */
  storyBear() {
    let out = '<svg viewBox="0 0 110 140" style="overflow:visible">';
    const bear = '#8a5a3a';
    out += '<g class="bwave" style="transform-origin:30px 70px"><path d="M30 70 C22 60 18 48 20 40" stroke="' + bear + '" stroke-width="11" fill="none" stroke-linecap="round"/><circle cx="20" cy="38" r="7" fill="' + bear + '" stroke="' + INK + '" stroke-width="1"/><path d="M15 33 l-1 -3 M19 31 l0 -3 M23 32 l1 -3" stroke="' + INK + '" stroke-width="1"/></g>';
    const head = blob(36, 62, 18, 12, 0.95, 0.08);
    out += '<circle cx="22" cy="46" r="7" fill="' + bear + '" stroke="' + INK + '" stroke-width="1"/><circle cx="48" cy="46" r="7" fill="' + bear + '" stroke="' + INK + '" stroke-width="1"/><circle cx="22" cy="46" r="3" fill="#d8a878"/><circle cx="48" cy="46" r="3" fill="#d8a878"/>';
    out += wash(head, bear, 0.8, 1, 0.4) + ink(brush(head, 0.5), 1.4, 0.85);
    out += '<ellipse cx="36" cy="70" rx="8" ry="6" fill="#d8a878" stroke="' + INK + '" stroke-width=".8"/><ellipse cx="36" cy="67" rx="3" ry="2" fill="' + INK + '"/><path d="M33 72 q3 3 6 0" stroke="' + INK + '" stroke-width=".9" fill="none"/>';
    out += '<circle cx="29" cy="59" r="2" fill="' + INK + '"/><circle cx="43" cy="59" r="2" fill="' + INK + '"/><circle cx="29.6" cy="58.4" r=".6" fill="#fff"/><circle cx="43.6" cy="58.4" r=".6" fill="#fff"/>';
    // The pine it peeks round, in front.
    out += '<path d="M76 140 L76 110" stroke="#5a3a1a" stroke-width="8"/>';
    for (let k = 0; k < 5; k++) {
      const y = 20 + k * 20, w = 14 + k * 8, tier = polyPts([[76, y - 12], [76 + w, y + 18], [76 - w, y + 18]], 6);
      out += wash(tier, k % 2 ? '#2a6a3a' : '#357a45', 0.8, 0) + ink(brush(tier, 0.5), 1.1, 0.75);
    }
    out += '<path d="M60 82 C56 76 60 72 64 74" stroke="' + bear + '" stroke-width="6" fill="none" stroke-linecap="round"/>';
    return out + '</svg>';
  },

  /** Zenith: a mountain goat leaping, 120 by 110 units: shaggy white coat, little black horns, a beard, and legs (class "mgleg") tucked for the jump. */
  storyMountainGoat() {
    let out = '<svg viewBox="0 0 120 110" style="overflow:visible">';
    for (const [x, y, dx, cls] of [[38, 66, -16, 'b'], [46, 68, -10, ''], [84, 64, 14, 'b'], [92, 66, 20, '']]) out += '<path class="mgleg ' + cls + '" style="transform-origin:' + x + 'px ' + y + 'px" d="M' + x + ' ' + y + ' L' + (x + dx * 0.5) + ' ' + (y + 18) + ' L' + (x + dx) + ' ' + (y + 30) + '" stroke="#e8e4dc" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M' + (x + dx - 3) + ' ' + (y + 30) + ' l6 0" stroke="' + INK + '" stroke-width="3"/>';
    const body = pathPoints('M30 50 C34 36 70 34 96 40 C106 44 106 62 96 68 C76 74 46 74 34 68 C28 64 28 56 30 50 Z', 6);
    out += wash(body, '#f8f6f0', 1.4, 1, 0.4);
    for (let k = 0; k < 8; k++) out += '<path d="M' + (38 + k * 8) + ' 66 l-2 6" stroke="#c8c4b8" stroke-width="1.2"/>';
    out += ink(brush(body, 0.6), 1.4, 0.8);
    const head = pathPoints('M30 50 C24 40 18 32 10 30 C4 30 2 36 6 42 C10 46 16 48 22 56 Z', 4);
    out += wash(head, '#f8f6f0', 0.8, 0) + ink(brush(head, 0.4), 1.3, 0.85);
    out += '<path d="M18 32 C20 22 26 18 30 20 M22 34 C26 26 32 24 34 28" stroke="' + INK + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    out += '<path d="M8 42 C8 50 10 56 12 58 C14 54 14 48 14 44" fill="#f0ece4" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<circle cx="14" cy="34" r="1.6" fill="' + INK + '"/><path d="M104 46 C110 42 112 46 108 50" fill="#f8f6f0" stroke="' + INK + '" stroke-width=".8"/>';
    return out + '</svg>';
  },

  /** Zenith: a friendly yeti in the snow, 120 by 160 units: a shaggy white giant with a blue face, a big toothy grin, and a waving arm (class "ywave"). */
  storyYeti() {
    let out = '<svg viewBox="0 0 120 160" style="overflow:visible">';
    const fur = '#f4f8ff';
    out += '<path d="M42 140 L38 160 L54 160 L54 140 M70 140 L70 160 L86 160 L80 140" fill="' + fur + '" stroke="' + INK + '" stroke-width="1.2"/>';
    const body = pathPoints('M30 60 C22 90 24 128 40 144 C56 150 72 150 86 144 C100 126 100 90 90 60 C76 46 44 46 30 60 Z', 8);
    out += wash(body, fur, 1.6, 1, 0.4);
    for (let k = 0; k < 14; k++) { const x = 34 + (k * 19) % 54, y = 70 + (k * 31) % 70; out += '<path d="M' + x + ' ' + y + ' q3 4 0 8" stroke="#c8d4e8" stroke-width="1.2" fill="none"/>'; }
    out += ink(brush(body, 0.8), 1.6, 0.8);
    out += '<path d="M30 66 C18 80 14 100 18 112" stroke="' + fur + '" stroke-width="14" fill="none" stroke-linecap="round"/><path d="M30 66 C18 80 14 100 18 112" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".5"/>';
    out += '<g class="ywave" style="transform-origin:90px 66px"><path d="M90 66 C104 56 110 40 106 24" stroke="' + fur + '" stroke-width="14" fill="none" stroke-linecap="round"/><path d="M90 66 C104 56 110 40 106 24" stroke="' + INK + '" stroke-width="1" fill="none" opacity=".5"/><path d="M100 16 l2 -6 M106 14 l1 -6 M112 16 l2 -5" stroke="' + INK + '" stroke-width="1.6" stroke-linecap="round"/></g>';
    // The head and face.
    const head = blob(60, 46, 28, 14, 0.9, 0.12);
    out += wash(head, fur, 1, 1, 0.4) + ink(brush(head, 0.8), 1.5, 0.8);
    const face = blob(60, 50, 16, 10, 0.85, 0.05);
    out += wash(face, '#8ab0d8', 0.6, 0) + ink(brush(face, 0.4), 1.1, 0.8);
    out += '<circle cx="54" cy="46" r="2.6" fill="' + INK + '"/><circle cx="66" cy="46" r="2.6" fill="' + INK + '"/><circle cx="54.8" cy="45.2" r=".8" fill="#fff"/><circle cx="66.8" cy="45.2" r=".8" fill="#fff"/>';
    out += '<path d="M50 54 C54 62 66 62 70 54 Z" fill="#3a2a4a" stroke="' + INK + '" stroke-width="1"/><path d="M53 55 l2 3 l2 -3 M63 55 l2 3 l2 -3" fill="#fffaf0" stroke="' + INK + '" stroke-width=".5"/>';
    return out + '</svg>';
  },

  /** Zenith: a paraglider, 120 by 120 units: a curved striped canopy, lines fanning down to a pilot in a harness with a scarf (class "pgscarf") streaming behind. */
  storyParaglider() {
    let out = '<svg viewBox="0 0 120 120" style="overflow:visible">';
    const canopy = pathPoints('M6 34 C20 6 100 6 114 34 C100 28 20 28 6 34 Z', 6);
    out += wash(canopy, '#ffb02e', 1, 0);
    for (let k = 1; k < 6; k++) out += '<path d="M' + (6 + k * 18) + ' ' + r1(30 - Math.sin(k / 6 * Math.PI) * 16) + ' L' + (8 + k * 18) + ' ' + r1(30 - Math.sin(k / 6 * Math.PI) * 2) + '" stroke="' + (k % 2 ? '#e8485a' : '#fff6d8') + '" stroke-width="7" opacity=".8"/>';
    out += ink(brush(canopy, 0.5), 1.4, 0.85);
    for (let k = 0; k <= 6; k++) out += '<path d="M' + (8 + k * 17) + ' 32 L60 88" stroke="' + INK + '" stroke-width=".5" opacity=".6"/>';
    out += '<g class="pgscarf" style="transform-origin:58px 92px"><path d="M58 92 C70 90 80 96 92 92 C84 98 72 98 62 96 Z" fill="#3a8aff" stroke="' + INK + '" stroke-width=".7"/></g>';
    out += '<path d="M52 92 C50 104 56 110 62 108 L68 96 Z" fill="#5a5a6a" stroke="' + INK + '" stroke-width="1"/>';
    out += '<circle cx="60" cy="88" r="5" fill="#f0d0b0" stroke="' + INK + '" stroke-width=".9"/><path d="M55 86 C55 80 65 80 65 86 Z" fill="#e8485a" stroke="' + INK + '" stroke-width=".7"/>';
    out += '<path d="M60 110 L56 118 M64 108 L66 118" stroke="#3a3a4a" stroke-width="2.4" stroke-linecap="round"/>';
    return out + '</svg>';
  },

  /** Zenith: the summit flag, 70 by 120 units: a tall pole with a gold ball, a long swallow-tailed pennant (class "sfcloth", which ripples) in the card's colour, and a ring of stones at its foot. */
  storySummitFlag(color) {
    let out = '<svg viewBox="0 0 70 120" style="overflow:visible">';
    out += '<path d="M10 120 L10 6" stroke="#8a6a3a" stroke-width="3"/><circle cx="10" cy="5" r="4" fill="#ffd86b" stroke="' + INK + '" stroke-width=".9"/>';
    out += '<g class="sfcloth" style="transform-origin:10px 26px"><path d="M10 10 C30 6 50 14 70 10 L60 26 L70 42 C50 46 30 38 10 42 Z" fill="' + color + '" stroke="' + INK + '" stroke-width="1.2"/>';
    out += '<path d="M14 24 L22 18 L26 26 L34 20" stroke="rgba(255,255,255,.85)" stroke-width="1.6" fill="none"/></g>';
    for (const [x, y, r] of [[2, 116, 5], [10, 118, 6], [19, 116, 5], [6, 111, 4], [15, 111, 4]]) out += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + (r * 0.7) + '" fill="#a8a0a0" stroke="' + INK + '" stroke-width=".8"/>';
    return out + '</svg>';
  },

  /**
   * Zenith: a storybook airship, 260 by 140 units: a striped cigar balloon with fins, a wooden
   * gondola with portholes and passengers, a turning propeller (class "aprop") and bunting
   * strung from nose to tail (class "abunt" with --i, which flutters).
   */
  storyAirship() {
    let out = '<svg viewBox="0 0 260 140" style="overflow:visible">';
    for (const [d, col] of [['M210 30 L250 6 L246 40 Z', '#e8485a'], ['M210 70 L250 94 L246 60 Z', '#e8485a']]) out += '<path d="' + d + '" fill="' + col + '" stroke="' + INK + '" stroke-width="1.2"/>';
    const env = pathPoints('M20 50 C20 20 80 10 140 10 C190 10 230 24 236 50 C230 76 190 90 140 90 C80 90 20 80 20 50 Z', 8);
    out += wash(env, '#fff6e0', 1.4, 1, 0.4);
    for (let k = 1; k < 7; k++) out += '<path d="M' + (20 + k * 31) + ' ' + r1(50 - 38 * Math.sin(Math.min(1, k / 6.5) * Math.PI * 0.9 + 0.2)) + ' Q' + (24 + k * 31) + ' 50 ' + (20 + k * 31) + ' ' + r1(50 + 38 * Math.sin(Math.min(1, k / 6.5) * Math.PI * 0.9 + 0.2)) + '" stroke="' + (k % 2 ? '#e8485a' : '#3a8aff') + '" stroke-width="7" fill="none" opacity=".75"/>';
    out += '<path d="M40 30 C80 18 160 16 200 26" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>';
    out += ink(brush(env, 0.8), 1.6, 0.85);
    // Bunting along the top.
    for (let k = 0; k < 10; k++) { const x = 30 + k * 20, y = r1(22 - Math.sin(k / 9 * Math.PI) * 10); out += '<path class="abunt" style="--i:' + k + ';transform-origin:' + x + 'px ' + y + 'px" d="M' + x + ' ' + y + ' L' + (x + 12) + ' ' + y + ' L' + (x + 6) + ' ' + (+y + 12) + ' Z" fill="' + ['#ffd84a', '#e8485a', '#3ac46a', '#3a8aff'][k % 4] + '" stroke="' + INK + '" stroke-width=".6"/>'; }
    out += '<path d="M30 ' + 22 + ' Q125 0 220 22" stroke="' + INK + '" stroke-width=".7" fill="none" opacity=".7"/>';
    // The gondola.
    out += '<path d="M90 90 L100 104 M170 90 L160 104" stroke="' + INK + '" stroke-width="1"/>';
    const gond = pathPoints('M92 104 L168 104 L162 126 L98 126 Z', 5);
    out += wash(gond, '#a8743a', 0.8, 0) + ink(brush(gond, 0.4), 1.3, 0.85);
    for (let k = 0; k < 4; k++) out += '<circle cx="' + (108 + k * 15) + '" cy="114" r="4.4" fill="#ffe8a0" stroke="' + INK + '" stroke-width=".9"/>';
    out += '<circle cx="108" cy="113" r="2.4" fill="#f0d0b0"/><circle cx="138" cy="113" r="2.4" fill="#f0d0b0"/>';
    out += '<path d="M98 102 L92 96 M94 98 L90 94" stroke="#f0d0b0" stroke-width="2" stroke-linecap="round"/>';
    out += '<g class="aprop" style="transform-origin:174px 114px"><path d="M174 102 L174 126" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></g><circle cx="174" cy="114" r="2" fill="' + INK + '"/>';
    return out + '</svg>';
  },

  /** Zenith: a diamond kite, 60 by 140 units: four coloured panels, cross spars, and a long tail of bows (class "kttail", which snakes). */
  storyKite(c1, c2) {
    let out = '<svg viewBox="0 0 60 140" style="overflow:visible">';
    out += '<g class="kttail" style="transform-origin:30px 74px"><path d="M30 74 C20 90 40 104 28 120 C20 130 34 136 30 140" stroke="' + INK + '" stroke-width=".8" fill="none"/>';
    for (const [x, y] of [[26, 90], [34, 104], [26, 120]]) out += '<path d="M' + (x - 6) + ' ' + (y - 4) + ' L' + (x + 6) + ' ' + (y + 4) + ' L' + (x + 6) + ' ' + (y - 4) + ' L' + (x - 6) + ' ' + (y + 4) + ' Z" fill="' + c2 + '" stroke="' + INK + '" stroke-width=".6"/>';
    out += '</g>';
    out += '<path d="M30 0 L56 30 L30 30 Z" fill="' + c1 + '"/><path d="M30 0 L4 30 L30 30 Z" fill="' + c2 + '"/><path d="M4 30 L30 74 L30 30 Z" fill="' + c1 + '"/><path d="M56 30 L30 74 L30 30 Z" fill="' + c2 + '"/>';
    out += '<path d="M30 0 L56 30 L30 74 L4 30 Z" fill="none" stroke="' + INK + '" stroke-width="1.3"/><path d="M30 0 L30 74 M4 30 L56 30" stroke="' + INK + '" stroke-width=".9" opacity=".7"/>';
    return out + '</svg>';
  },

  /**
   * Zenith: a rope team of three climbers, 220 by 90 units, crossing a ledge in the storm: hooded
   * jackets in red, blue and yellow, ice axes, packs, and the rope sagging between them. Each
   * climber is a group (class "rtman" with --i) that trudges.
   */
  storyRopeTeam() {
    let out = '<svg viewBox="0 0 220 90" style="overflow:visible">';
    const ledge = pathPoints('M0 78 C50 72 120 76 220 70 L220 90 L0 90 Z', 6);
    out += wash(ledge, '#5a5a6a', 1, 1, 0.45) + ink(brush(ledge, 0.6), 1.3, 0.7);
    out += '<path d="M44 46 Q76 64 110 46 Q142 64 176 46" stroke="#e8c87a" stroke-width="2" fill="none"/>';
    [[40, '#d84a3a'], [106, '#3a6ad8'], [172, '#e8b02e']].forEach(([x, col], i) => {
      let m = '<path d="M' + (x - 4) + ' 62 L' + (x - 8) + ' 76 M' + (x + 4) + ' 62 L' + (x + 6) + ' 76" stroke="#3a3a4a" stroke-width="4" stroke-linecap="round"/>';
      m += '<path d="M' + (x - 12) + ' 36 L' + (x - 16) + ' 58 L' + (x - 6) + ' 60 Z" fill="#6a5a4a" stroke="' + INK + '" stroke-width=".8"/>';
      const coat = pathPoints('M' + (x - 9) + ' 62 C' + (x - 11) + ' 48 ' + (x - 8) + ' 38 ' + x + ' 36 C' + (x + 8) + ' 38 ' + (x + 11) + ' 48 ' + (x + 9) + ' 62 Z', 3);
      m += wash(coat, col, 0.6, 0) + ink(brush(coat, 0.3), 1.2, 0.85);
      m += '<path d="M' + (x - 7) + ' 30 C' + (x - 8) + ' 20 ' + (x + 8) + ' 20 ' + (x + 7) + ' 30 C' + (x + 6) + ' 36 ' + (x - 6) + ' 36 ' + (x - 7) + ' 30 Z" fill="' + col + '" stroke="' + INK + '" stroke-width="1"/>';
      m += '<ellipse cx="' + (x + 1) + '" cy="30" rx="4" ry="4.4" fill="#f0d0b0"/><path d="M' + (x - 1) + ' 29 l1 0 M' + (x + 3) + ' 29 l1 0" stroke="' + INK + '" stroke-width="1.2"/>';
      m += '<path d="M' + (x + 8) + ' 46 L' + (x + 18) + ' 70" stroke="#8a6a3a" stroke-width="2"/><path d="M' + (x + 14) + ' 68 L' + (x + 24) + ' 72 L' + (x + 18) + ' 74" stroke="#a8a8b8" stroke-width="2" fill="none"/>';
      out += '<g class="rtman" style="--i:' + i + '">' + m + '</g>';
    });
    return out + '</svg>';
  },

  /** Zenith: a stone mountain hut, 120 by 100 units, sheltering in the storm: a steep snowy roof, a chimney with smoke (class "mhsmoke"), and a warm lit window and door. */
  storyMountainHut() {
    let out = '<svg viewBox="0 0 120 100" style="overflow:visible">';
    out += '<path class="mhsmoke" d="M88 18 C82 8 94 2 88 -8 C84 -16 92 -22 90 -30" stroke="#c8c8d0" stroke-width="5" fill="none" stroke-linecap="round" opacity=".6"/>';
    out += '<rect x="82" y="16" width="12" height="20" fill="#7a6a6a" stroke="' + INK + '" stroke-width="1"/>';
    const walls = boxPts(18, 50, 102, 98, 8);
    out += wash(walls, '#9a9090', 1, 1, 0.45);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) out += '<path d="M' + (20 + k * 14 + (r % 2) * 7) + ' ' + (54 + r * 11) + ' l10 0" stroke="#7a7070" stroke-width="1"/>';
    out += ink(brush(walls, 0.5), 1.4, 0.85);
    out += '<path d="M8 54 L60 14 L112 54 Z" fill="#6a4a3a" stroke="' + INK + '" stroke-width="1.4"/>';
    out += wash(polyPts([[12, 50], [60, 14], [108, 50], [96, 46], [84, 52], [70, 44], [56, 50], [40, 44], [26, 52]], 6), '#fafcff', 1, 0) ;
    out += '<rect x="30" y="64" width="20" height="16" fill="#ffd86b" stroke="' + INK + '" stroke-width="1.2"/><path d="M40 64 L40 80 M30 72 L50 72" stroke="' + INK + '" stroke-width="1"/>';
    out += '<path d="M66 98 L66 70 Q76 62 86 70 L86 98 Z" fill="#ffb84a" stroke="' + INK + '" stroke-width="1.2"/>';
    out += '<circle cx="40" cy="72" r="16" fill="rgba(255, 210, 120, .25)"/>';
    return out + '</svg>';
  },

  /** Zenith: a cable car, 120 by 140 units: a red gondola with windows full of waving passengers, hanging from its wheel carriage (class "ccwheel") on the cable. */
  storyCableCar() {
    let out = '<svg viewBox="0 0 120 140" style="overflow:visible">';
    out += '<g class="ccwheel" style="transform-origin:46px 10px"><circle cx="46" cy="10" r="7" fill="#8a8a9a" stroke="' + INK + '" stroke-width="1"/><path d="M39 10 L53 10 M46 3 L46 17" stroke="' + INK + '" stroke-width="1"/></g>';
    out += '<g class="ccwheel" style="transform-origin:74px 10px"><circle cx="74" cy="10" r="7" fill="#8a8a9a" stroke="' + INK + '" stroke-width="1"/><path d="M67 10 L81 10 M74 3 L74 17" stroke="' + INK + '" stroke-width="1"/></g>';
    out += '<rect x="40" y="14" width="40" height="10" rx="3" fill="#6a6a7a" stroke="' + INK + '" stroke-width="1"/><path d="M60 24 L60 46 M50 46 L70 46" stroke="#5a5a6a" stroke-width="3"/>';
    const car = pathPoints('M14 50 L106 50 L102 130 L18 130 Z', 6);
    out += wash(car, '#d83a3a', 1, 1, 0.4);
    out += '<path d="M16 60 L104 60" stroke="#fff" stroke-width="3" opacity=".8"/>';
    for (let k = 0; k < 3; k++) {
      const x = 22 + k * 27;
      out += '<rect x="' + x + '" y="68" width="22" height="30" rx="3" fill="#cfe8f8" stroke="' + INK + '" stroke-width="1"/>';
      out += '<circle cx="' + (x + 11) + '" cy="86" r="5" fill="#f0d0b0" stroke="' + INK + '" stroke-width=".7"/><path d="M' + (x + 6) + ' 84 C' + (x + 6) + ' 78 ' + (x + 16) + ' 78 ' + (x + 16) + ' 84 Z" fill="' + ['#5a3a2a', '#e8c040', '#3a2a1a'][k] + '"/>';
      out += '<path class="ccwave" style="--i:' + k + ';transform-origin:' + (x + 16) + 'px 92px" d="M' + (x + 16) + ' 92 L' + (x + 20) + ' 80" stroke="#f0d0b0" stroke-width="2.4" stroke-linecap="round"/>';
    }
    out += ink(brush(car, 0.5), 1.6, 0.85);
    out += '<path d="M18 112 L102 112" stroke="#a82a2a" stroke-width="2"/>';
    return out + '</svg>';
  },

  /** Zenith: a little brass band, 220 by 120 units: a tuba, a trumpet and a big drum, players in red caps and gold-buttoned coats; instruments (class "bbplay" with --i) bob as they play. */
  storyBrassBand() {
    let out = '<svg viewBox="0 0 220 120" style="overflow:visible">';
    [40, 110, 180].forEach((x, i) => {
      let p = '<path d="M' + (x - 6) + ' 92 L' + (x - 8) + ' 118 M' + (x + 6) + ' 92 L' + (x + 8) + ' 118" stroke="#2a2a4a" stroke-width="5" stroke-linecap="round"/>';
      const coat = pathPoints('M' + (x - 14) + ' 94 C' + (x - 16) + ' 70 ' + (x - 10) + ' 56 ' + x + ' 54 C' + (x + 10) + ' 56 ' + (x + 16) + ' 70 ' + (x + 14) + ' 94 Z', 4);
      p += wash(coat, '#d83a3a', 0.6, 0) + ink(brush(coat, 0.3), 1.2, 0.85);
      for (let k = 0; k < 3; k++) p += '<circle cx="' + x + '" cy="' + (64 + k * 9) + '" r="1.6" fill="#ffd86b"/>';
      p += '<circle cx="' + x + '" cy="44" r="10" fill="#f0d0b0" stroke="' + INK + '" stroke-width="1.1"/><circle cx="' + (x - 3) + '" cy="44" r="1.2" fill="' + INK + '"/><circle cx="' + (x + 3) + '" cy="44" r="1.2" fill="' + INK + '"/>';
      p += '<path d="M' + (x - 10) + ' 38 L' + (x - 10) + ' 26 L' + (x + 10) + ' 26 L' + (x + 10) + ' 38 Z" fill="#d83a3a" stroke="' + INK + '" stroke-width="1"/><path d="M' + (x - 12) + ' 38 L' + (x + 12) + ' 38" stroke="' + INK + '" stroke-width="2"/><circle cx="' + x + '" cy="24" r="2.4" fill="#ffd86b"/>';
      let inst;
      if (i === 0) inst = '<path d="M' + (x - 4) + ' 48 C' + (x - 20) + ' 50 ' + (x - 22) + ' 80 ' + (x - 6) + ' 84 C' + (x + 10) + ' 86 ' + (x + 14) + ' 70 ' + (x + 6) + ' 60 L' + (x + 14) + ' 30 C' + (x + 30) + ' 26 ' + (x + 32) + ' 14 ' + (x + 22) + ' 10" fill="none" stroke="#e8b040" stroke-width="6" stroke-linecap="round"/><ellipse cx="' + (x + 22) + '" cy="12" rx="10" ry="5" fill="#ffd86b" stroke="' + INK + '" stroke-width="1"/>';
      else if (i === 1) inst = '<path d="M' + (x + 2) + ' 48 L' + (x + 30) + ' 44" stroke="#e8b040" stroke-width="3"/><path d="M' + (x + 30) + ' 44 L' + (x + 40) + ' 38 L' + (x + 40) + ' 52 Z" fill="#ffd86b" stroke="' + INK + '" stroke-width="1"/><path d="M' + (x + 10) + ' 46 l0 6 M' + (x + 15) + ' 45 l0 6 M' + (x + 20) + ' 45 l0 6" stroke="' + INK + '" stroke-width="1"/>';
      else inst = '<ellipse cx="' + x + '" cy="80" rx="18" ry="16" fill="#fffaf0" stroke="' + INK + '" stroke-width="1.3"/><path d="M' + (x - 18) + ' 80 L' + (x - 10) + ' 66 L' + x + ' 94 L' + (x + 10) + ' 66 L' + (x + 18) + ' 80" stroke="#d83a3a" stroke-width="1.6" fill="none"/><path d="M' + (x + 16) + ' 60 L' + (x + 26) + ' 46" stroke="#8a6a3a" stroke-width="2"/><circle cx="' + (x + 27) + '" cy="45" r="3" fill="#fffaf0" stroke="' + INK + '" stroke-width=".8"/>';
      out += '<g class="bbplay" style="--i:' + i + '">' + p + inst + '</g>';
    });
    return out + '</svg>';
  },

  /** Zenith: a folded paper plane, 50 by 24 units, crisp white with a fold line and a red stripe. */
  storyPaperPlane() {
    let out = '<svg viewBox="0 0 50 24" style="overflow:visible">';
    out += '<path d="M0 12 L50 0 L18 16 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width="1"/><path d="M18 16 L50 0 L22 24 Z" fill="#e8e4dc" stroke="' + INK + '" stroke-width="1"/>';
    return out + '<path d="M8 11 L40 3" stroke="#e8485a" stroke-width="1.4"/></svg>';
  },

  /** Zenith: a wolf howling on a rock, 120 by 110 units: a grey wolf sitting with its muzzle raised (class "wfhead", which lifts) on a dark boulder. */
  storyWolf() {
    let out = '<svg viewBox="0 0 120 110" style="overflow:visible">';
    const rock = pathPoints('M10 110 C14 86 34 76 60 78 C86 76 108 88 112 110 Z', 6);
    out += wash(rock, '#3a3a4a', 1, 1, 0.45) + ink(brush(rock, 0.5), 1.3, 0.75);
    out += '<path d="M78 78 C96 76 104 66 100 58" stroke="#7a7a8a" stroke-width="7" fill="none" stroke-linecap="round"/>';
    const body = pathPoints('M44 80 C40 64 44 48 54 40 C64 38 72 46 74 58 C78 68 78 76 74 80 Z', 5);
    out += wash(body, '#8a8a9a', 1, 1, 0.4);
    out += '<path d="M50 60 C54 66 54 74 52 80" stroke="#c8c8d4" stroke-width="5" fill="none" opacity=".7"/>';
    out += ink(brush(body, 0.4), 1.3, 0.85);
    out += '<path d="M48 80 L46 70 M62 80 L62 70" stroke="#6a6a7a" stroke-width="5" stroke-linecap="round"/>';
    out += '<g class="wfhead" style="transform-origin:56px 42px">';
    const head = pathPoints('M50 42 C46 32 48 22 54 16 L56 6 L60 14 C64 12 66 14 66 18 L80 4 C82 10 78 18 72 22 C70 30 64 40 58 46 Z', 4);
    out += wash(head, '#8a8a9a', 0.8, 0) + ink(brush(head, 0.4), 1.3, 0.85);
    out += '<circle cx="62" cy="20" r="1.6" fill="' + INK + '"/><circle cx="80" cy="5" r="2" fill="' + INK + '"/>';
    out += '<path d="M84 0 q6 -4 12 -2 M86 6 q8 -2 14 2" stroke="#e8e8f4" stroke-width="1.2" fill="none" opacity=".7"/></g>';
    return out + '</svg>';
  },

  /** Zenith: a snowman by the trail, 80 by 110 units: three snowballs, coal eyes and buttons, a carrot nose, stick arms (one waving, class "snarm"), a striped scarf and a bucket hat. */
  storyTrailSnowman() {
    let out = '<svg viewBox="0 0 80 110" style="overflow:visible">';
    for (const [y, r] of [[88, 22], [56, 16], [30, 12]]) { const b = blob(40, y, r, 12, 1, 0.05); out += wash(b, '#fafcff', 0.8, 1, 0.4) + ink(brush(b, 0.5), 1.4, 0.75); }
    out += '<circle cx="36" cy="28" r="1.6" fill="' + INK + '"/><circle cx="44" cy="28" r="1.6" fill="' + INK + '"/><path d="M40 31 L52 34 L40 34 Z" fill="#f08a2a" stroke="' + INK + '" stroke-width=".6"/>';
    for (const y of [50, 58, 66]) out += '<circle cx="40" cy="' + y + '" r="1.6" fill="' + INK + '"/>';
    out += '<path d="M30 40 C36 44 44 44 50 40 L52 46 C46 48 34 48 28 46 Z" fill="#e8485a" stroke="' + INK + '" stroke-width=".8"/><path d="M46 44 L50 58 L54 56 L50 44" fill="#e8485a" stroke="' + INK + '" stroke-width=".8"/><path d="M36 42 l0 5 M42 43 l0 5" stroke="#fff" stroke-width="1.4"/>';
    out += '<path d="M32 20 L48 20 L46 6 L34 6 Z" fill="#5a6a8a" stroke="' + INK + '" stroke-width="1"/><path d="M29 20 L51 20" stroke="' + INK + '" stroke-width="2"/>';
    out += '<path d="M24 54 L8 46 M12 48 L8 42" stroke="#6a4a2a" stroke-width="2" stroke-linecap="round"/>';
    out += '<g class="snarm" style="transform-origin:56px 54px"><path d="M56 54 L72 40 M68 44 L74 46" stroke="#6a4a2a" stroke-width="2" stroke-linecap="round"/></g>';
    return out + '</svg>';
  },

  /** Zenith: a cloud sheep, 90 by 60 units: a woolly cloud with a black face and legs, grazing on the sea of clouds; its head (class "cshead") dips. */
  storyCloudSheep() {
    let out = '<svg viewBox="0 0 90 60" style="overflow:visible">';
    for (const x of [30, 40, 58, 66]) out += '<path d="M' + x + ' 44 L' + x + ' 58" stroke="#2a2a3a" stroke-width="3.4" stroke-linecap="round"/>';
    for (const [x, y, r] of [[34, 30, 14], [50, 24, 16], [66, 30, 14], [48, 38, 16], [60, 38, 12], [36, 40, 10]]) out += wash(blob(x, y, r, 9, 1, 0.2), '#ffffff', 0.6, 0);
    out += ink(brush(blob(50, 32, 30, 14, 0.55, 0.25), 1.2), 1.1, 0.5);
    out += '<g class="cshead" style="transform-origin:24px 30px"><ellipse cx="16" cy="34" rx="8" ry="10" fill="#2a2a3a"/><ellipse cx="10" cy="26" rx="4" ry="2" fill="#2a2a3a" transform="rotate(-30 10 26)"/><circle cx="13" cy="32" r="1.4" fill="#fff"/><circle cx="19" cy="32" r="1.4" fill="#fff"/></g>';
    return out + '</svg>';
  },

  /** Zenith: a summit picnic, 160 by 70 units: a checked blanket, a wicker basket with a loaf and a bottle, a teapot steaming (class "pcsteam"), cups and a plate of cakes. */
  storyPicnic() {
    let out = '<svg viewBox="0 0 160 70" style="overflow:visible">';
    out += '<path d="M10 50 L150 50 L136 68 L20 68 Z" fill="#fffaf0" stroke="' + INK + '" stroke-width="1.1"/>';
    for (let k = 0; k < 7; k++) out += '<path d="M' + (22 + k * 18) + ' 50 L' + (24 + k * 16) + ' 68" stroke="#e8485a" stroke-width="5" opacity=".6"/>';
    out += '<path d="M14 56 L146 56 M17 62 L141 62" stroke="#e8485a" stroke-width="3" opacity=".5"/>';
    const basket = boxPts(28, 30, 68, 52, 6);
    out += wash(basket, '#c8904a', 0.6, 0) + '<path d="M30 36 L66 36 M30 42 L66 42 M30 48 L66 48" stroke="#8a5a2a" stroke-width="1"/>' + ink(brush(basket, 0.3), 1.2, 0.85);
    out += '<path d="M30 30 Q48 8 66 30" stroke="#8a5a2a" stroke-width="2.4" fill="none"/>';
    out += '<ellipse cx="40" cy="28" rx="9" ry="5" fill="#d8a050" stroke="' + INK + '" stroke-width=".8"/><path d="M58 30 L58 14 L62 14 L62 30" fill="#3a8a5a" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<path d="M90 50 C86 40 90 34 100 34 C110 34 114 40 110 50 Z" fill="#8ac8e8" stroke="' + INK + '" stroke-width="1"/><path d="M110 40 C118 38 118 32 114 30" stroke="' + INK + '" stroke-width="1.2" fill="none"/><path d="M90 40 L82 34" stroke="' + INK + '" stroke-width="2"/><circle cx="100" cy="32" r="2" fill="' + INK + '"/>';
    out += '<path class="pcsteam" d="M82 32 C78 24 86 20 82 12" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>';
    for (const x of [122, 136]) out += '<path d="M' + (x - 5) + ' 46 L' + (x + 5) + ' 46 L' + (x + 4) + ' 52 L' + (x - 4) + ' 52 Z" fill="#fff" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<ellipse cx="128" cy="62" rx="12" ry="3" fill="#fff" stroke="' + INK + '" stroke-width=".8"/><circle cx="124" cy="59" r="3" fill="#f6a0c0" stroke="' + INK + '" stroke-width=".5"/><circle cx="132" cy="59" r="3" fill="#ffd86b" stroke="' + INK + '" stroke-width=".5"/>';
    return out + '</svg>';
  },

  /** Zenith: a marmot standing up on a rock to whistle, 60 by 80 units: plump and brown, paws held up, cheeks puffed (class "mkcheek"), on a mossy stone. */
  storyMarmot() {
    let out = '<svg viewBox="0 0 60 80" style="overflow:visible">';
    const rock = pathPoints('M4 80 C6 66 18 60 30 62 C44 60 56 68 56 80 Z', 5);
    out += wash(rock, '#7a7a84', 0.8, 0) + '<path d="M14 66 C22 62 34 62 42 66" stroke="#6a9a5a" stroke-width="3" fill="none"/>' + ink(brush(rock, 0.4), 1.2, 0.75);
    const body = pathPoints('M18 64 C14 50 16 34 24 26 C30 22 38 24 42 32 C46 42 44 56 40 64 Z', 4);
    out += wash(body, '#a8784a', 1, 1, 0.4);
    out += wash(pathPoints('M24 60 C22 50 24 40 30 38 C36 40 38 50 36 60 Z', 3), '#e0c098', 0.4, 0);
    out += ink(brush(body, 0.4), 1.3, 0.85);
    out += '<path d="M22 42 C26 40 28 42 28 44 M38 42 C34 40 32 42 32 44" stroke="#8a5a3a" stroke-width="3" fill="none" stroke-linecap="round"/>';
    out += '<circle cx="26" cy="24" r="2.4" fill="#8a5a3a" stroke="' + INK + '" stroke-width=".7"/><circle cx="38" cy="24" r="2.4" fill="#8a5a3a" stroke="' + INK + '" stroke-width=".7"/>';
    out += '<circle cx="28" cy="30" r="1.4" fill="' + INK + '"/><circle cx="36" cy="30" r="1.4" fill="' + INK + '"/><ellipse cx="32" cy="34" rx="1.6" ry="1.1" fill="' + INK + '"/>';
    out += '<g class="mkcheek" style="transform-origin:32px 37px"><ellipse cx="32" cy="37" rx="4" ry="2.4" fill="#e0c098" stroke="' + INK + '" stroke-width=".6"/></g>';
    return out + '</svg>';
  },

  /** Dismal: a soaked cat sheltering under a sheet of newspaper, 90 by 70 units: dripping fur, flattened ears, a sour face, and the paper (class "wcpaper") sagging. */
  storyWetCat() {
    let out = '<svg viewBox="0 0 90 70" style="overflow:visible">';
    out += '<path d="M60 56 C76 54 84 44 80 36" stroke="#8a8a96" stroke-width="5" fill="none" stroke-linecap="round"/>';
    const body = pathPoints('M22 66 C18 52 24 40 38 38 C52 36 64 44 64 56 C64 64 58 68 50 68 L28 68 Z', 5);
    out += wash(body, '#a8a8b4', 1, 1, 0.4);
    for (let k = 0; k < 6; k++) out += '<path d="M' + (26 + k * 6) + ' 60 l-1 6" stroke="#7a7a86" stroke-width="1.2"/>';
    out += ink(brush(body, 0.5), 1.3, 0.85);
    const head = blob(30, 40, 13, 10, 0.9, 0.1);
    out += '<path d="M18 36 L14 32 L22 32 Z M42 36 L46 32 L38 32 Z" fill="#a8a8b4" stroke="' + INK + '" stroke-width=".9"/>';
    out += wash(head, '#a8a8b4', 0.6, 0) + ink(brush(head, 0.4), 1.2, 0.85);
    out += '<path d="M24 38 l5 2 M36 38 l-5 2" stroke="' + INK + '" stroke-width="1.3"/><path d="M27 46 q3 -2 6 0" stroke="' + INK + '" stroke-width="1" fill="none"/>';
    out += '<path d="M18 44 l-8 -1 M18 46 l-8 2 M42 44 l8 -1 M42 46 l8 2" stroke="' + INK + '" stroke-width=".6"/>';
    out += '<g class="wcpaper" style="transform-origin:30px 20px"><path d="M2 26 C14 14 50 12 62 22 L60 30 C48 22 16 24 4 34 Z" fill="#e8e4d8" stroke="' + INK + '" stroke-width="1"/>';
    out += '<path d="M12 24 L26 20 M14 28 L34 22 M38 20 L54 22 M40 24 L52 26" stroke="#8a8a8a" stroke-width="1"/><path d="M30 18 C30 26 28 30 30 34" stroke="#c8c4b8" stroke-width="1.6" fill="none"/></g>';
    for (const x of [6, 58]) out += '<path class="wcdrip" d="M' + x + ' 32 q-2 5 0 7 q2 -2 0 -7" fill="#a9c6e8"/>';
    return out + '</svg>';
  },

  /** Grim: a lantern-bearing gravedigger's spade stuck in a fresh mound, 80 by 110 units: a heap of dark earth, a long spade, and a dead flower laid on top. */
  storyGraveMound() {
    let out = '<svg viewBox="0 0 80 110" style="overflow:visible">';
    out += '<path d="M54 82 L66 10" stroke="#5a3a1a" stroke-width="3.4"/><path d="M60 8 L72 10 M66 10 L66 4" stroke="#5a3a1a" stroke-width="3" stroke-linecap="round"/>';
    out += '<path d="M50 80 L58 80 L56 100 L48 98 Z" fill="#8a8a94" stroke="' + INK + '" stroke-width="1"/>';
    const mound = pathPoints('M0 110 C6 88 24 80 42 80 C60 80 76 92 80 110 Z', 6);
    out += wash(mound, '#3a2a22', 1.4, 1, 0.45);
    for (let k = 0; k < 8; k++) out += '<circle cx="' + (12 + k * 8) + '" cy="' + (100 - Math.sin(k / 7 * Math.PI) * 12) + '" r="1.6" fill="#5a4a3a"/>';
    out += ink(brush(mound, 0.6), 1.3, 0.8);
    out += '<path d="M18 86 C24 84 30 86 34 82" stroke="#4a5a3a" stroke-width="1.4" fill="none"/><path d="M34 82 c2 -4 6 -3 5 0 c3 0 2 4 -1 3 c0 3 -4 3 -4 0" fill="#6a4a5a" stroke="' + INK + '" stroke-width=".6"/>';
    return out + '</svg>';
  },

  /**
   * Doomed: a vulture gliding, seen from below, 120 by 60 units, painted in detail: broad dark
   * wings (group class "vwing", which tilt) with silvery flight feathers, splayed fingered tips and
   * a ragged trailing edge, rows of scalloped coverts, a fanned tail, a shaggy white ruff, and a
   * bald wrinkled red head with a hooked ivory beak, turned a little to the right.
   */
  storyVulture() {
    const f = n => n.toFixed(1), DARK = '#2e2228', BROWN = '#4a3838', SILVER = '#b8b0b4';
    let out = '<svg viewBox="0 0 120 60" style="overflow:visible">';
    // The tail: a short fan of feathers below the body.
    for (let i = -3; i <= 3; i++) { const a = Math.PI / 2 + i * 0.13, x = 60 + Math.cos(a) * 16, y = 34 + Math.sin(a) * 16;
      out += '<path d="M' + f(60 + i * 0.8) + ' 34 L' + f(x - 2) + ' ' + f(y) + ' Q' + f(x) + ' ' + f(y + 2) + ' ' + f(x + 2) + ' ' + f(y) + ' Z" fill="' + (i % 2 ? BROWN : DARK) + '" stroke="' + INK + '" stroke-width=".5"/>'; }
    let wing = '';
    for (const side of [-1, 1]) {
      const X = x => 60 + side * x;   // x measured outwards from the body
      // Fingered primaries: six long splayed feathers at the tip, silver beneath with dark ends.
      for (let k = 0; k < 6; k++) {
        const bx = 42 + k * 0.8, by = 21.6 + k * 1.5, a = -0.36 + k * 0.15, len = 20 - Math.abs(k - 1.5) * 1.3;
        const tx = bx + Math.cos(a) * len, ty = by + Math.sin(a) * len, nx = -Math.sin(a) * 1.5, ny = Math.cos(a) * 1.5;
        wing += '<path d="M' + f(X(bx - nx)) + ' ' + f(by - ny) + ' Q' + f(X((bx + tx) / 2 - nx * 1.3)) + ' ' + f((by + ty) / 2 - ny * 1.3) + ' ' + f(X(tx)) + ' ' + f(ty) + ' Q' + f(X((bx + tx) / 2 + nx * 1.3)) + ' ' + f((by + ty) / 2 + ny * 1.3) + ' ' + f(X(bx + nx)) + ' ' + f(by + ny) + ' Z" fill="' + SILVER + '" stroke="' + INK + '" stroke-width=".55"/>';
        wing += '<path d="M' + f(X(bx + (tx - bx) * 0.62)) + ' ' + f(by + (ty - by) * 0.62) + ' L' + f(X(tx - Math.cos(a) * 0.8)) + ' ' + f(ty - Math.sin(a) * 0.8) + '" stroke="' + DARK + '" stroke-width="1.5" stroke-linecap="round"/>';
      }
      // Secondaries: the broad inner wing, silver-grey, with a ragged trailing edge.
      const trail = x => 33 + Math.sin(Math.min(1, x / 46) * Math.PI) * 4 - x * 0.05;   // the trailing edge bulges in the middle
      const sec = [[6, 26], [20, 20], [34, 18], [44, 22], [46, 29]];
      for (let x = 46; x >= 6; x -= 3.4) { sec.push([x, trail(x) - 1.4]); sec.push([x - 1.7, trail(x - 1.7) + 1.2]); }   // each feather ends in a rounded point
      wing += wash(sec.map(([x, y]) => [X(x), y]), SILVER, 0.2, 0);
      for (let x = 44.3; x > 8; x -= 3.4) wing += '<path d="M' + f(X(x)) + ' 27 L' + f(X(x - 0.4)) + ' ' + f(trail(x) - 0.4) + '" stroke="#8a8088" stroke-width=".45"/>';
      wing += ink(brush(sec.map(([x, y]) => [X(x), y]), 0.05), 0.7, 0.8);
      // Dark underwing coverts in scalloped rows, over the front half of the wing.
      const cov = [[4, 27], [18, 19], [34, 16], [46, 21], [44, 26], [30, 27], [16, 29], [4, 30]];
      wing += wash(cov.map(([x, y]) => [X(x), y]), DARK, 0.3, 0);
      for (let r = 0; r < 2; r++) for (let x = 8 + r * 2; x < 42; x += 4) { const y = 22 + r * 3.4 - (x > 30 ? (x - 30) * 0.12 : 0) + (x < 16 ? 2.4 : 0);
        wing += '<path d="M' + f(X(x - 2)) + ' ' + f(y) + ' Q' + f(X(x)) + ' ' + f(y + 2.6) + ' ' + f(X(x + 2)) + ' ' + f(y) + '" fill="none" stroke="' + (r ? '#6a5858' : '#5a4848') + '" stroke-width=".7"/>'; }
      wing += '<path d="M' + f(X(6)) + ' 26 Q' + f(X(22)) + ' 17.6 ' + f(X(40)) + ' 18" fill="none" stroke="#7a6a6a" stroke-width=".9" opacity=".8"/>';   // light along the leading edge
      wing += ink(brush(cov.map(([x, y]) => [X(x), y]), 0.15), 0.8, 0.85);
    }
    out += '<g class="vwing" style="transform-origin:60px 30px">' + wing + '</g>';
    // The body, dark and stocky.
    const body = [[54, 22], [60, 20], [66, 22], [67, 30], [64, 37], [60, 38], [56, 37], [53, 30]];
    out += wash(body, BROWN, 0.3, 1, 0.35) + '<path d="M58 26 Q60 32 59 36 M62 25 Q63 31 62 36" stroke="' + DARK + '" stroke-width=".6" fill="none"/>' + ink(brush(body, 0.2), 0.9, 0.9);
    // The shaggy white ruff round the base of the neck.
    let ruff = '';
    for (let i = 0; i < 11; i++) { const a = Math.PI * (1.05 + i * 0.09), x = 61 + Math.cos(a) * 6.4, y = 21 + Math.sin(a) * 3.2;
      ruff += '<path d="M' + f(x - 1.6) + ' ' + f(y + 2) + ' Q' + f(x) + ' ' + f(y - 2.4) + ' ' + f(x + 1.6) + ' ' + f(y + 2) + ' Z" fill="#f2ece2" stroke="#8a8078" stroke-width=".4"/>'; }
    out += '<ellipse cx="61" cy="21.6" rx="7" ry="3.4" fill="#e8e0d4" stroke="' + INK + '" stroke-width=".6"/>' + ruff;
    // The bald neck and head, wrinkled red-pink, turned right, with a hooked ivory beak.
    out += '<path d="M59 20 Q60 14 63 11" fill="none" stroke="' + INK + '" stroke-width="4.6" stroke-linecap="round"/><path d="M59 20 Q60 14 63 11" fill="none" stroke="#d8827a" stroke-width="3.2" stroke-linecap="round"/>';
    out += '<path d="M60.6 17 l1.4 -.4 M60.4 15 l1.5 -.2" stroke="#a8524a" stroke-width=".5"/>';
    out += '<path d="M60 11 Q61 6 66 6.4 Q69.6 7 69.4 10.4 Q68 13.6 63.6 13.4 Q60.4 13 60 11 Z" fill="#d06a5e" stroke="' + INK + '" stroke-width=".7"/>';
    out += '<path d="M62 8.6 Q63.6 8 64.6 8.8 M61.6 11 Q63 11.8 64.4 11.2" stroke="#a04a40" stroke-width=".45" fill="none"/>';   // wrinkles
    out += '<path d="M61 8 Q62.6 6.4 65 6.8" stroke="#f0a898" stroke-width=".7" fill="none"/>';   // light on the crown
    out += '<path d="M68.6 8.4 Q72.6 8.2 74 10.6 Q74.4 12.6 72.6 13 Q72.8 11.4 71.2 11.2 L68.8 11.6 Z" fill="#e8dcc0" stroke="' + INK + '" stroke-width=".6"/><path d="M72.6 13 Q73.6 12 72.8 11" stroke="#8a7a5a" stroke-width=".5" fill="none"/>';   // the hooked beak
    out += '<ellipse cx="69.8" cy="9.4" rx=".7" ry=".4" fill="' + INK + '"/>';   // its nostril
    out += '<circle cx="66" cy="8.8" r="1.3" fill="#e8c060" stroke="' + INK + '" stroke-width=".4"/><circle cx="66.3" cy="8.8" r=".6" fill="' + INK + '"/><circle cx="66.5" cy="8.4" r=".25" fill="#fff"/>';   // a cold yellow eye
    out += '<path d="M64.4 7.4 Q66 6.6 67.6 7.4" stroke="' + INK + '" stroke-width=".6" fill="none"/>';   // a scowling brow
    return out + '</svg>';
  },

  /**
   * Doomed: the doom clock, 110 by 220 units: a crooked black clock tower with a cracked moon-
   * white face, its hands (class "dchand") striking midnight, a bat-winged weathervane, and a bell
   * (class "dcbell") swinging in the open belfry.
   */
  storyDoomClock() {
    let out = '<svg viewBox="0 0 110 220" style="overflow:visible">';
    const tower = polyPts([[22, 220], [26, 60], [16, 60], [55, 10], [94, 60], [84, 60], [88, 220]], 10);
    out += wash(tower, '#4a3a48', 1.5, 1, 0.5);
    for (let r = 0; r < 8; r++) out += '<path d="M' + (28 + (r % 2) * 8) + ' ' + (130 + r * 11) + ' l14 0 M' + (60 + (r % 2) * 6) + ' ' + (134 + r * 11) + ' l14 0" stroke="#6a5a68" stroke-width="1.2"/>';
    out += ink(brush(tower, 0.8), 1.6, 0.85);
    out += '<path d="M55 10 L55 -6 M46 -2 C50 -8 52 -4 55 -6 C58 -4 60 -8 64 -2" stroke="' + INK + '" stroke-width="1.6" fill="#1e1a22"/>';
    // The belfry and its bell.
    out += '<rect x="38" y="44" width="34" height="26" fill="#0a080c" stroke="' + INK + '" stroke-width="1"/>';
    out += '<g class="dcbell" style="transform-origin:55px 46px"><path d="M47 64 C47 54 50 48 55 48 C60 48 63 54 63 64 Z" fill="#8a7a5a" stroke="' + INK + '" stroke-width="1"/><circle cx="55" cy="66" r="2" fill="#8a7a5a"/></g>';
    // The face.
    out += '<circle cx="55" cy="100" r="24" fill="#e8e4d0" stroke="' + INK + '" stroke-width="2"/>';
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; out += '<path d="M' + r1(55 + Math.cos(a) * 19) + ' ' + r1(100 + Math.sin(a) * 19) + ' L' + r1(55 + Math.cos(a) * 22) + ' ' + r1(100 + Math.sin(a) * 22) + '" stroke="' + INK + '" stroke-width="' + (k % 3 ? 1 : 2.4) + '"/>'; }
    out += '<path d="M42 84 L50 96 L46 104 L56 112" stroke="' + INK + '" stroke-width="1" fill="none"/>';
    out += '<g class="dchand" style="transform-origin:55px 100px"><path d="M55 100 L55 82" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></g>';
    out += '<g class="dchand min" style="transform-origin:55px 100px"><path d="M55 100 L55 78" stroke="#8a1a1a" stroke-width="2" stroke-linecap="round"/></g>';
    out += '<circle cx="55" cy="100" r="2.4" fill="' + INK + '"/>';
    out += '<path d="M48 220 L48 190 Q55 180 62 190 L62 220 Z" fill="#0a080c" stroke="' + INK + '" stroke-width="1"/>';
    return out + '</svg>';
  },

  /** Cursed: a cursed crystal ball, 90 by 100 units, on a clawed stand: violet mist swirling inside (class "cbswirl") with a grinning skull that fades in (class "cbskull"). */
  storyCursedOrb() {
    let out = '<svg viewBox="0 0 90 100" style="overflow:visible">';
    out += '<path d="M22 92 L68 92 L62 78 L28 78 Z" fill="#3a2a1a" stroke="' + INK + '" stroke-width="1.2"/>';
    for (const x of [26, 45, 64]) out += '<path d="M' + x + ' 80 C' + (x - 4) + ' 86 ' + (x - 6) + ' 92 ' + (x - 2) + ' 96 M' + x + ' 80 C' + x + ' 88 ' + x + ' 92 ' + (x + 2) + ' 96" stroke="#c8a040" stroke-width="2" fill="none"/>';
    out += '<circle cx="45" cy="46" r="34" fill="#2a1a3a" stroke="' + INK + '" stroke-width="1.6"/>';
    out += '<g class="cbswirl" style="transform-origin:45px 46px"><path d="M20 46 C24 26 46 20 58 32 C66 42 56 56 44 52 C36 48 40 38 48 40" stroke="#b07ae8" stroke-width="5" fill="none" opacity=".7" stroke-linecap="round"/><path d="M70 50 C64 68 42 74 30 62" stroke="#7ae8b8" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/></g>';
    out += '<g class="cbskull"><path d="M33 44 C33 32 57 32 57 44 C57 50 54 52 54 56 L36 56 C36 52 33 50 33 44 Z" fill="#e8e0f0" stroke="' + INK + '" stroke-width="1"/><circle cx="40" cy="44" r="3.4" fill="#2a1a3a"/><circle cx="50" cy="44" r="3.4" fill="#2a1a3a"/><path d="M45 47 L43 51 L47 51 Z" fill="#2a1a3a"/><path d="M38 56 L38 60 M42 56 L42 60 M46 56 L46 60 M50 56 L50 60 M52 56 L52 59" stroke="' + INK + '" stroke-width="1"/></g>';
    out += '<path d="M24 32 C28 22 36 16 44 15" stroke="#fff" stroke-width="3" fill="none" opacity=".35"/>';
    return out + '</svg>';
  },

  /** Abyssal: an anglerfish, 160 by 110 units: a lumpy black body, a gaping jaw of needle teeth, a tiny mean eye, and a glowing lure (class "aflure") dangling on its rod. */
  storyAnglerfish() {
    let out = '<svg viewBox="0 0 160 110" style="overflow:visible">';
    out += '<path d="M60 26 C50 4 26 -6 10 8" stroke="#3a3a4a" stroke-width="2.4" fill="none"/>';
    out += '<g class="aflure"><circle cx="10" cy="12" r="14" fill="rgba(160, 255, 220, .2)"/><circle cx="10" cy="12" r="6" fill="#c8fff0" stroke="' + INK + '" stroke-width="1"/></g>';
    out += '<path d="M140 50 L160 30 L156 56 L160 84 L140 66 Z" fill="#1a1a24" stroke="' + INK + '" stroke-width="1.2"/>';
    const body = pathPoints('M30 50 C30 26 70 16 110 26 C140 34 146 66 128 84 C108 100 66 102 44 90 C34 84 30 70 30 50 Z', 7);
    out += wash(body, '#1a1a24', 1.5, 1, 0.5);
    for (let k = 0; k < 7; k++) out += '<circle cx="' + (70 + (k * 23) % 60) + '" cy="' + (40 + (k * 17) % 40) + '" r="' + (2 + k % 3) + '" fill="#2a2a38"/>';
    out += ink(brush(body, 0.8), 1.6, 0.8);
    // The jaw: a wide mouth with jagged needle teeth top and bottom.
    out += '<path d="M24 46 C40 52 56 54 70 50 L66 74 C52 80 36 78 24 70 Z" fill="#3a0a14" stroke="' + INK + '" stroke-width="1.2"/>';
    let teeth = '';
    for (let k = 0; k < 7; k++) { const x = 28 + k * 6; teeth += 'M' + x + ' ' + r1(47 + k * 0.6) + ' L' + (x + 2) + ' ' + r1(58 + (k % 2) * 3) + ' L' + (x + 4) + ' ' + r1(48 + k * 0.6) + ' Z M' + x + ' ' + r1(72 - k * 0.2) + ' L' + (x + 2) + ' ' + r1(62 - (k % 2) * 3) + ' L' + (x + 4) + ' ' + r1(72 - k * 0.2) + ' Z '; }
    out += '<path d="' + teeth + '" fill="#f4f0e0" stroke="' + INK + '" stroke-width=".6"/>';
    out += '<circle cx="76" cy="38" r="5" fill="#e8e4c8" stroke="' + INK + '" stroke-width="1"/><circle cx="77" cy="38" r="2" fill="' + INK + '"/><path d="M70 32 L82 34" stroke="' + INK + '" stroke-width="1.4"/>';
    out += '<path d="M96 70 C104 80 100 90 92 92" stroke="#2a2a38" stroke-width="5" fill="none" stroke-linecap="round"/>';
    return out + '</svg>';
  },

  /** Forsaken: a dead tree with an empty rope swing, 120 by 180 units: a gnarled leafless tree, and a plank swing (class "fsswing") creaking back and forth on its own. */
  storySwingTree() {
    let out = '<svg viewBox="0 0 120 180" style="overflow:visible">';
    const trunk = pathPoints('M50 180 C54 150 50 120 46 96 C40 70 30 50 14 36 L22 32 C36 44 48 60 54 80 C60 56 74 36 96 24 L100 30 C82 44 70 62 64 88 C66 120 70 150 76 180 Z', 6);
    out += wash(trunk, '#3a3028', 1.4, 1, 0.5);
    out += '<path d="M54 140 C56 120 54 110 52 100 M62 150 C62 130 62 116 60 104" stroke="#2a2018" stroke-width="1.4" fill="none"/>';
    out += ink(brush(trunk, 0.6), 1.6, 0.85);
    out += '<path d="M22 32 L10 20 M18 34 L4 32 M96 24 L110 10 M100 28 L116 26 M80 36 L84 20" stroke="#3a3028" stroke-width="3" stroke-linecap="round"/>';
    out += '<g class="fsswing" style="transform-origin:86px 34px"><path d="M78 36 L78 138 M94 34 L94 138" stroke="#8a7a5a" stroke-width="1.4"/><rect x="72" y="136" width="28" height="6" rx="1.5" fill="#6a4a2a" stroke="' + INK + '" stroke-width="1"/></g>';
    return out + '</svg>';
  },

  /** Wretched: a muddy hand reaching up out of the bog, 60 by 110 units: dripping slime, long crooked fingers (class "bhfing") that grasp, and ripples round the wrist. */
  storyBogHand() {
    let out = '<svg viewBox="0 0 60 110" style="overflow:visible">';
    const arm = pathPoints('M22 110 C22 90 20 70 18 54 L40 54 C40 70 38 90 38 110 Z', 4);
    out += wash(arm, '#4a5a3a', 1, 1, 0.45) + ink(brush(arm, 0.4), 1.3, 0.85);
    out += '<path d="M16 54 C12 46 14 38 20 36 L42 36 C48 40 48 48 44 54 Z" fill="#4a5a3a" stroke="' + INK + '" stroke-width="1.2"/>';
    out += '<g class="bhfing" style="transform-origin:30px 38px"><path d="M20 38 L12 14 L8 4 M27 36 L24 8 L22 -4 M34 36 L36 8 L38 -2 M41 38 L48 16 L54 8" stroke="#4a5a3a" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 4 l-2 -3 M22 -4 l0 -3 M38 -2 l1 -3 M54 8 l2 -2" stroke="' + INK + '" stroke-width="1.6"/></g>';
    out += '<path d="M44 48 L52 44 L54 50" stroke="#4a5a3a" stroke-width="5" fill="none" stroke-linecap="round"/>';
    for (const [x, y] of [[20, 60], [36, 72], [28, 88]]) out += '<path d="M' + x + ' ' + y + ' q-2 6 0 9 q2 -3 0 -9" fill="#6a7a3a"/>';
    out += '<ellipse cx="30" cy="104" rx="26" ry="5" fill="none" stroke="#6a7a5a" stroke-width="1.4"/><ellipse cx="30" cy="106" rx="18" ry="3" fill="none" stroke="#6a7a5a" stroke-width="1"/>';
    return out + '</svg>';
  },

  /**
   * Shattered: an ornate hanging mirror, 100 by 140 units: a gilded oval frame with scrolls, the
   * glass showing a pale reflection, and a web of cracks (class "bmcrack") that spreads when it
   * breaks; a wedge of glass (class "bmshard") drops out.
   */
  storyBrokenMirror() {
    let out = '<svg viewBox="0 0 100 140" style="overflow:visible">';
    out += '<path d="M50 0 L30 20 M50 0 L70 20" stroke="' + INK + '" stroke-width="1"/><circle cx="50" cy="2" r="2.4" fill="#c8a040"/>';
    out += '<ellipse cx="50" cy="76" rx="44" ry="58" fill="#c8a040" stroke="' + INK + '" stroke-width="1.6"/>';
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; out += '<circle cx="' + r1(50 + Math.cos(a) * 41) + '" cy="' + r1(76 + Math.sin(a) * 55) + '" r="3" fill="#e8c860" stroke="' + INK + '" stroke-width=".6"/>'; }
    out += '<path d="M38 18 C44 10 56 10 62 18 C56 16 44 16 38 18 Z M38 134 C44 142 56 142 62 134" fill="#e8c860" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<ellipse cx="50" cy="76" rx="36" ry="50" fill="#a8c0d0" stroke="' + INK + '" stroke-width="1.2"/>';
    out += '<path d="M30 50 C36 40 44 36 52 36" stroke="#fff" stroke-width="4" fill="none" opacity=".5"/>';
    out += '<path d="M40 70 C40 60 60 60 60 70 C60 82 54 88 50 88 C46 88 40 82 40 70 Z M34 110 C36 94 64 94 66 110" fill="#c8d8e4" stroke="#8aa0b0" stroke-width="1"/>';
    out += '<g class="bmshard" style="transform-origin:62px 92px"><path d="M52 76 L80 80 L72 112 Z" fill="#a8c0d0" stroke="' + INK + '" stroke-width="1"/><path d="M60 84 L72 88" stroke="#fff" stroke-width="1.4" opacity=".6"/></g>';
    out += '<path class="bmcrack" d="M52 76 L30 48 M52 76 L20 80 M52 76 L36 120 M52 76 L66 34 M52 76 L84 66 M52 76 L80 80 L72 112 L52 76 M40 62 L30 70 M60 52 L72 50 M44 98 L30 100" stroke="#fffaf0" stroke-width="1.4" fill="none"/>';
    return out + '</svg>';
  },

  /**
   * Shattered: a crystal chandelier, 160 by 120 units, on a chain: a gilt ring with six candle
   * arms, strands of crystal drops (class "chdrop" with --i, which swing) and flickering flames.
   */
  storyChandelier() {
    let out = '<svg viewBox="0 0 160 120" style="overflow:visible">';
    out += '<path d="M80 -40 L80 20" stroke="#8a7a5a" stroke-width="2.4" stroke-dasharray="4 2"/>';
    out += '<ellipse cx="80" cy="56" rx="62" ry="12" fill="none" stroke="#c8a040" stroke-width="4"/>';
    out += '<path d="M80 20 C74 34 76 46 80 56 C84 46 86 34 80 20 Z" fill="#c8a040" stroke="' + INK + '" stroke-width="1"/>';
    for (let k = 0; k < 6; k++) {
      const x = 22 + k * 23.2, y = 56 + Math.sin(k / 5 * Math.PI) * 10;
      out += '<path d="M80 52 Q' + r1((80 + x) / 2) + ' ' + r1(y + 16) + ' ' + r1(x) + ' ' + r1(y - 6) + '" stroke="#c8a040" stroke-width="2.4" fill="none"/>';
      out += '<rect x="' + r1(x - 3) + '" y="' + r1(y - 20) + '" width="6" height="14" fill="#fffaf0" stroke="' + INK + '" stroke-width=".8"/>';
      out += '<path class="chflame" d="M' + r1(x - 2.4) + ' ' + r1(y - 20) + ' Q' + r1(x) + ' ' + r1(y - 32) + ' ' + r1(x + 2.4) + ' ' + r1(y - 20) + ' Z" fill="#ffb03b"/>';
    }
    for (let k = 0; k < 9; k++) {
      const x = 26 + k * 13.5, len = 18 + (k % 3) * 10 + (k === 4 ? 14 : 0);
      out += '<g class="chdrop" style="--i:' + k + ';transform-origin:' + r1(x) + 'px 62px"><path d="M' + r1(x) + ' 62 L' + r1(x) + ' ' + (62 + len) + '" stroke="#d8e8f8" stroke-width="1" stroke-dasharray="3 2"/>'
        + '<path d="M' + r1(x) + ' ' + (60 + len) + ' l-4 6 l4 8 l4 -8 Z" fill="#e8f4ff" stroke="' + INK + '" stroke-width=".7"/></g>';
    }
    return out + '</svg>';
  },

  /** Shattered: a tottering stack of china plates, 70 by 100 units: blue-patterned plates piled high (each class "plplate" with --i so they can topple one by one). */
  storyPlateStack() {
    let out = '<svg viewBox="0 0 70 100" style="overflow:visible">';
    for (let k = 0; k < 7; k++) {
      const y = 94 - k * 11, dx = Math.sin(k * 1.3) * 3;
      out += '<g class="plplate" style="--i:' + k + ';transform-origin:' + r1(35 + dx) + 'px ' + y + 'px"><ellipse cx="' + r1(35 + dx) + '" cy="' + y + '" rx="32" ry="6" fill="#fafcff" stroke="' + INK + '" stroke-width="1.1"/>'
        + '<ellipse cx="' + r1(35 + dx) + '" cy="' + (y - 1) + '" rx="22" ry="3.6" fill="none" stroke="#3a6ab8" stroke-width="1.4" stroke-dasharray="3 2"/></g>';
    }
    return out + '</svg>';
  },

  /** Shattered: a tall porcelain vase, 50 by 90 units: a blue-and-white body with a painted flower spray, a flared neck and lip. */
  storyVase() {
    let out = '<svg viewBox="0 0 50 90" style="overflow:visible">';
    const body = pathPoints('M18 4 L32 4 L30 14 C44 26 48 50 40 74 C38 82 34 88 25 88 C16 88 12 82 10 74 C2 50 6 26 20 14 Z', 6);
    out += wash(body, '#fafcff', 1, 1, 0.4);
    out += '<path d="M16 4 L34 4" stroke="#3a6ab8" stroke-width="3"/><path d="M12 30 Q25 26 38 30 M9 70 Q25 74 41 70" stroke="#3a6ab8" stroke-width="2" fill="none"/>';
    out += '<path d="M25 64 C22 56 26 48 24 40 M24 48 C18 44 16 46 14 42 M25 54 C30 50 34 52 36 48" stroke="#3a6ab8" stroke-width="1.2" fill="none"/>';
    for (const [x, y] of [[24, 40], [14, 42], [36, 48]]) out += '<circle cx="' + x + '" cy="' + y + '" r="3" fill="none" stroke="#3a6ab8" stroke-width="1.2"/>';
    out += ink(brush(body, 0.5), 1.3, 0.85);
    return out + '</svg>';
  },

  /**
   * Plagued: the dead-cart, 260 by 130 units: a gaunt grey horse (legs class "pchleg") pulling a
   * rickety wooden cart heaped with sackcloth bundles, a hooded driver ringing a hand bell
   * (class "pcbell"), and a lantern swinging from a pole.
   */
  storyPlagueCart() {
    let out = '<svg viewBox="0 0 260 130" style="overflow:visible">';
    // The horse.
    for (const [x, b] of [[176, 0], [186, 1], [222, 0], [232, 1]]) out += '<path class="pchleg' + (b ? ' b' : '') + '" style="transform-origin:' + x + 'px 84px" d="M' + x + ' 84 L' + (x - 2) + ' 106 L' + x + ' 124" stroke="#7a7a80" stroke-width="5" fill="none" stroke-linecap="round"/>';
    const horse = pathPoints('M168 70 C170 58 196 54 224 58 C236 60 240 72 236 86 C220 92 190 92 172 88 C166 84 166 76 168 70 Z', 5);
    out += wash(horse, '#8a8a90', 1, 1, 0.4);
    for (let k = 0; k < 4; k++) out += '<path d="M' + (184 + k * 8) + ' 62 q2 10 0 20" stroke="#6a6a70" stroke-width="1" fill="none"/>';
    out += ink(brush(horse, 0.5), 1.4, 0.85);
    const neck = pathPoints('M228 62 C236 50 244 36 252 30 C258 30 260 38 256 44 C250 52 244 64 238 74 Z', 4);
    out += wash(neck, '#8a8a90', 0.6, 0) + ink(brush(neck, 0.4), 1.3, 0.85);
    out += '<path d="M232 56 C240 44 246 36 250 30" stroke="#3a3a40" stroke-width="3" fill="none"/><circle cx="254" cy="36" r="1.4" fill="' + INK + '"/>';
    out += '<path d="M168 72 C160 76 158 84 162 90" stroke="#5a5a60" stroke-width="3" fill="none"/>';
    // The shafts and the cart.
    out += '<path d="M120 80 L196 74 M120 86 L196 82" stroke="#5a3a1a" stroke-width="3"/>';
    const cart = boxPts(20, 56, 130, 92, 8);
    out += wash(cart, '#6a4a2a', 1, 1, 0.45);
    out += '<path d="M22 66 L128 66 M22 78 L128 78 M50 58 L50 90 M90 58 L90 90" stroke="#4a3018" stroke-width="1.4"/>';
    out += ink(brush(cart, 0.5), 1.5, 0.85);
    // Bundles heaped in the cart.
    for (const [x, y, rx, ry] of [[44, 50, 22, 10], [76, 46, 24, 11], [108, 50, 20, 9], [60, 36, 20, 9], [92, 34, 18, 8]]) { const b = blob(x, y, rx, 10, ry / rx, 0.12); out += wash(b, '#b8a88a', 0.6, 0) + '<path d="M' + (x - rx * 0.5) + ' ' + y + ' l' + rx + ' 0" stroke="#8a7a5a" stroke-width="1"/>' + ink(brush(b, 0.4), 1.1, 0.8); }
    // The wheel.
    out += '<circle cx="74" cy="100" r="22" fill="none" stroke="#4a3018" stroke-width="4"/>';
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; out += '<path d="M74 100 L' + r1(74 + Math.cos(a) * 20) + ' ' + r1(100 + Math.sin(a) * 20) + '" stroke="#4a3018" stroke-width="2"/>'; }
    // The driver with a hand bell, and the lantern on its pole.
    const cloak = pathPoints('M128 56 C124 40 128 26 138 22 C148 26 152 40 148 56 Z', 3);
    out += wash(cloak, '#2a2a30', 0.6, 0) + ink(brush(cloak, 0.3), 1.2, 0.85);
    out += '<path d="M130 28 C130 14 146 14 146 28 C144 32 132 32 130 28 Z" fill="#2a2a30" stroke="' + INK + '" stroke-width="1"/><ellipse cx="138" cy="28" rx="4" ry="3.4" fill="#1a1a1e"/>';
    out += '<g class="pcbell" style="transform-origin:150px 36px"><path d="M146 38 L156 30" stroke="#2a2a30" stroke-width="3" stroke-linecap="round"/><path d="M154 30 C154 22 162 22 162 30 L164 34 L152 34 Z" fill="#c8a040" stroke="' + INK + '" stroke-width=".8"/></g>';
    out += '<path d="M22 56 L22 14 L36 14" stroke="#4a3018" stroke-width="2" fill="none"/><path d="M36 14 L36 20" stroke="' + INK + '" stroke-width=".8"/><rect x="32" y="20" width="8" height="10" rx="1" fill="#d8c86a" stroke="' + INK + '" stroke-width=".9"/><circle cx="36" cy="25" r="9" fill="rgba(220, 220, 120, .25)"/>';
    return out + '</svg>';
  },

  /** Plagued: a cockroach, 40 by 24 units: a glossy brown shell, six spindly legs (class "rleg2", which scuttle) and long twitching feelers. */
  storyRoach() {
    let out = '<svg viewBox="0 0 40 24" style="overflow:visible">';
    for (const [x, d] of [[14, -1], [20, 1], [26, -1]]) out += '<path class="rleg2" style="transform-origin:' + x + 'px 12px" d="M' + x + ' 12 L' + (x + d * 3) + ' 2 M' + x + ' 12 L' + (x - d * 3) + ' 22" stroke="#3a2418" stroke-width="1.2"/>';
    out += '<ellipse cx="22" cy="12" rx="13" ry="6.4" fill="#6a3a1e" stroke="' + INK + '" stroke-width="1"/><path d="M14 12 L34 12" stroke="#3a2418" stroke-width=".8"/><path d="M14 9 Q22 6 30 9" stroke="#a8683a" stroke-width="1.2" fill="none"/>';
    out += '<ellipse cx="8" cy="12" rx="4" ry="3.6" fill="#3a2418"/><path d="M5 10 C0 4 -6 2 -10 4 M5 14 C0 20 -6 22 -10 20" stroke="#3a2418" stroke-width=".8" fill="none"/>';
    return out + '</svg>';
  },

  /** Plagued: a sickly moon, 90 by 90 units: a pallid green-yellow face, feverish and sweating, a thermometer poking from its mouth and a scarf round it. */
  storySickMoon() {
    let out = '<svg viewBox="0 0 90 90" style="overflow:visible">';
    const moon = blob(45, 45, 36, 14, 1, 0.03);
    out += wash(moon, '#d8e0a0', 1, 1, 0.4);
    for (const [x, y, r] of [[30, 30, 5], [58, 26, 4], [62, 60, 6]]) out += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#b8c080" stroke="' + INK + '" stroke-width=".6" stroke-opacity=".5"/>';
    out += ink(brush(moon, 0.6), 1.5, 0.8);
    out += '<path d="M28 40 Q33 44 38 40 M52 40 Q57 44 62 40" stroke="' + INK + '" stroke-width="1.4" fill="none"/>';
    out += '<path d="M24 44 q2 6 0 8 q-2 -2 0 -8" fill="#a8d8f0"/>';
    out += '<path d="M38 56 Q45 52 52 56" stroke="' + INK + '" stroke-width="1.3" fill="none"/><path d="M48 55 L70 64" stroke="#fafafa" stroke-width="3" stroke-linecap="round"/><circle cx="70" cy="64" r="2.6" fill="#e83a3a"/>';
    out += '<path d="M14 66 C30 80 60 80 76 66 L78 74 C60 88 30 88 12 74 Z" fill="#8a5aa8" stroke="' + INK + '" stroke-width="1"/><path d="M24 76 l0 8 M30 78 l0 8" stroke="#8a5aa8" stroke-width="4"/>';
    return out + '</svg>';
  },

  /** Plagued: a heavy cobweb, 120 by 120 units, spun across a corner, with a fat spider (class "cwspider") hanging on its thread. */
  storyCobweb() {
    let out = '<svg viewBox="0 0 120 120" style="overflow:visible">';
    const spokes = 7;
    for (let k = 0; k < spokes; k++) { const a = k / (spokes - 1) * Math.PI / 2; out += '<path d="M0 0 L' + r1(Math.cos(a) * 120) + ' ' + r1(Math.sin(a) * 120) + '" stroke="#d8d8d0" stroke-width=".9" opacity=".75"/>'; }
    for (let r = 20; r <= 110; r += 18) {
      let d = '';
      for (let k = 0; k < spokes; k++) { const a = k / (spokes - 1) * Math.PI / 2, x = Math.cos(a) * r, y = Math.sin(a) * r; d += (k ? ' Q' + r1(Math.cos(a - 0.13) * r * 0.9) + ' ' + r1(Math.sin(a - 0.13) * r * 0.9) + ' ' : 'M') + r1(x) + ' ' + r1(y); }
      out += '<path d="' + d + '" stroke="#d8d8d0" stroke-width=".8" fill="none" opacity=".7"/>';
    }
    out += '<g class="cwspider" style="transform-origin:70px 40px"><path d="M70 40 L70 80" stroke="#d8d8d0" stroke-width=".7"/>';
    out += '<ellipse cx="70" cy="86" rx="7" ry="8" fill="#1a1a1a"/><circle cx="70" cy="77" r="4" fill="#1a1a1a"/><circle cx="68.6" cy="76" r=".9" fill="#e83a3a"/><circle cx="71.4" cy="76" r=".9" fill="#e83a3a"/>';
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) out += '<path d="M' + (70 + s * 5) + ' ' + (82 + k * 3) + ' l' + (s * 8) + ' ' + (-4 + k * 3) + ' l' + (s * 3) + ' 6" stroke="#1a1a1a" stroke-width="1.2" fill="none"/>';
    return out + '</g></svg>';
  },

  /**
   * Plagued: a quack's apothecary shelf, 130 by 110 units: two warped planks of mismatched
   * bottles and jars with peeling labels, one bottle (class "apfume") venting green fumes, and a
   * jar of leeches.
   */
  storyApothecary() {
    let out = '<svg viewBox="0 0 130 110" style="overflow:visible">';
    out += '<path d="M2 52 L128 48 M2 104 L128 100" stroke="#5a3a1a" stroke-width="5" stroke-linecap="round"/>';
    out += '<path d="M10 54 L10 66 M118 50 L118 62" stroke="#5a3a1a" stroke-width="2"/>';
    const glass = ['#6a8a4a', '#8a5a8a', '#4a6a8a', '#8a7a3a', '#5a8a7a'];
    const shelves = [[48, [[10, 20, 30], [34, 14, 22], [52, 22, 34], [80, 16, 26], [102, 18, 30]]], [100, [[8, 24, 28], [38, 16, 36], [60, 20, 24], [88, 26, 32], [114, 12, 20]]]];
    let n = 0;
    for (const [base, row] of shelves) for (const [x, w, h] of row) {
      const y0 = base - 2 - (x / 128) * 4, col = glass[n++ % glass.length];
      out += '<path d="M' + x + ' ' + r1(y0) + ' L' + x + ' ' + r1(y0 - h * 0.7) + ' Q' + x + ' ' + r1(y0 - h * 0.8) + ' ' + r1(x + w * 0.3) + ' ' + r1(y0 - h * 0.85) + ' L' + r1(x + w * 0.3) + ' ' + r1(y0 - h) + ' L' + r1(x + w * 0.7) + ' ' + r1(y0 - h) + ' L' + r1(x + w * 0.7) + ' ' + r1(y0 - h * 0.85) + ' Q' + (x + w) + ' ' + r1(y0 - h * 0.8) + ' ' + (x + w) + ' ' + r1(y0 - h * 0.7) + ' L' + (x + w) + ' ' + r1(y0) + ' Z" fill="' + col + '" fill-opacity=".8" stroke="' + INK + '" stroke-width="1"/>';
      out += '<rect x="' + r1(x + w * 0.15) + '" y="' + r1(y0 - h * 0.5) + '" width="' + r1(w * 0.7) + '" height="' + r1(h * 0.24) + '" fill="#e8dcc0" stroke="' + INK + '" stroke-width=".5" transform="rotate(' + (n % 2 ? -4 : 3) + ' ' + r1(x + w / 2) + ' ' + r1(y0 - h * 0.4) + ')"/>';
      out += '<rect x="' + r1(x + w * 0.28) + '" y="' + r1(y0 - h - 3) + '" width="' + r1(w * 0.44) + '" height="3.4" fill="#8a6a4a"/>';
    }
    // Leeches curled inside the big jar.
    for (const [x, y] of [[44, 82], [50, 90], [46, 74]]) out += '<path d="M' + x + ' ' + y + ' q4 -4 8 0 q-4 3 -8 0" fill="#2a1a1a"/>';
    out += '<g class="apfume"><path d="M58 12 C54 4 62 0 58 -8 C54 -16 62 -20 60 -28" stroke="#9ad86a" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/></g>';
    return out + '</svg>';
  },

  /** Plagued: the black quarantine flag, 70 by 110 units: a tattered dark banner on a crooked pole, a crude yellow skull daubed on it (the cloth, class "qfcloth", ripples). */
  storyQuarantineFlag() {
    let out = '<svg viewBox="0 0 70 110" style="overflow:visible">';
    out += '<path d="M6 110 L8 0" stroke="#5a3a1a" stroke-width="3.4"/><circle cx="8" cy="0" r="2.6" fill="#8a7a5a"/>';
    out += '<g class="qfcloth" style="transform-origin:8px 20px"><path d="M8 4 C24 0 40 8 66 4 L62 14 L68 24 L60 30 L66 40 C44 44 26 36 8 42 Z" fill="#1a1a1e" stroke="' + INK + '" stroke-width="1"/>';
    out += '<path d="M28 18 C28 12 44 12 44 18 C44 22 42 24 42 26 L30 26 C30 24 28 22 28 18 Z" fill="none" stroke="#d8c84a" stroke-width="1.8"/><circle cx="33" cy="19" r="1.6" fill="#d8c84a"/><circle cx="39" cy="19" r="1.6" fill="#d8c84a"/><path d="M26 30 L46 34 M46 30 L26 34" stroke="#d8c84a" stroke-width="1.8"/></g>';
    return out + '</svg>';
  },

  /**
   * Damned: the gate of the underworld, 220 by 200 units: a huge arch of black rock carved with
   * screaming faces, horned at the top, and two iron doors (classes "hgl" and "hgr") that swing
   * open on a furnace glow (class "hgfire").
   */
  storyHellGate() {
    let out = '<svg viewBox="0 0 220 200" style="overflow:visible">';
    out += '<path class="hgfire" d="M50 200 L50 90 C50 50 170 50 170 90 L170 200 Z" fill="#ff6a1a"/>';
    out += '<path d="M60 200 L60 100 C70 70 150 70 160 100 L160 200 Z" fill="#ffc04a" opacity=".7"/>';
    // The doors, each a riveted iron leaf hinged at the arch's sides.
    for (const [cls, x0, x1] of [['hgl', 50, 110], ['hgr', 170, 110]]) {
      out += '<g class="' + cls + '" style="transform-origin:' + x0 + 'px 140px"><path d="M' + x0 + ' 200 L' + x0 + ' 90 C' + x0 + ' 70 ' + (x1 - (x1 - x0) * 0.3) + ' 58 ' + x1 + ' 58 L' + x1 + ' 200 Z" fill="#2a2228" stroke="' + INK + '" stroke-width="1.4"/>';
      for (let r = 0; r < 5; r++) out += '<path d="M' + x0 + ' ' + (100 + r * 22) + ' L' + x1 + ' ' + (100 + r * 22) + '" stroke="#4a3a40" stroke-width="2.4"/>';
      for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) out += '<circle cx="' + r1(x0 + (x1 - x0) * (0.2 + k * 0.3)) + '" cy="' + (100 + r * 22) + '" r="1.6" fill="#6a5a60"/>';
      out += '<circle cx="' + r1(x1 - (x1 - x0) * 0.15) + '" cy="140" r="5" fill="none" stroke="#8a7a5a" stroke-width="2"/></g>';
    }
    // The arch of rock.
    const arch = pathPoints('M10 200 L20 90 C24 30 70 4 110 4 C150 4 196 30 200 90 L210 200 L172 200 L170 90 C170 52 140 40 110 40 C80 40 50 52 50 90 L48 200 Z', 8);
    out += wash(arch, '#1a1418', 1.6, 1, 0.5);
    for (const [x, y] of [[30, 120], [190, 120], [36, 70], [184, 70], [110, 22]]) out += '<path d="M' + (x - 6) + ' ' + y + ' C' + (x - 6) + ' ' + (y - 10) + ' ' + (x + 6) + ' ' + (y - 10) + ' ' + (x + 6) + ' ' + y + ' C' + (x + 6) + ' ' + (y + 8) + ' ' + (x - 6) + ' ' + (y + 8) + ' ' + (x - 6) + ' ' + y + ' Z" fill="#2a2228" stroke="' + INK + '" stroke-width=".8"/><circle cx="' + (x - 2.4) + '" cy="' + (y - 2) + '" r="1.4" fill="#ff6a1a"/><circle cx="' + (x + 2.4) + '" cy="' + (y - 2) + '" r="1.4" fill="#ff6a1a"/><ellipse cx="' + x + '" cy="' + (y + 3) + '" rx="2" ry="2.6" fill="' + INK + '"/>';
    out += ink(brush(arch, 1), 1.8, 0.9);
    out += '<path d="M60 16 C50 0 40 -10 26 -14 C38 -2 44 10 48 22 Z M160 16 C170 0 180 -10 194 -14 C182 -2 176 10 172 22 Z" fill="#3a2a2a" stroke="' + INK + '" stroke-width="1.2"/>';
    return out + '</svg>';
  },

  /** Damned: a cackling imp, 50 by 60 units: a small red devil with bat wings (class "impw"), a forked tail, little horns and a pitchfork. */
  storyImp() {
    let out = '<svg viewBox="0 0 50 60" style="overflow:visible">';
    out += '<g class="impw" style="transform-origin:25px 26px"><path d="M20 26 C10 14 2 18 0 24 C4 24 6 28 10 26 C10 30 14 30 18 30 Z M30 26 C40 14 48 18 50 24 C46 24 44 28 40 26 C40 30 36 30 32 30 Z" fill="#5a1a1a" stroke="' + INK + '" stroke-width=".8"/></g>';
    out += '<path d="M28 44 C38 50 42 42 40 36 L44 34 L40 32" stroke="#c83a2a" stroke-width="2" fill="none"/>';
    out += '<path d="M18 30 C16 40 18 48 25 48 C32 48 34 40 32 30 Z" fill="#c83a2a" stroke="' + INK + '" stroke-width="1"/>';
    out += '<path d="M20 48 L18 58 M30 48 L32 58" stroke="#c83a2a" stroke-width="3" stroke-linecap="round"/>';
    out += '<circle cx="25" cy="22" r="9" fill="#c83a2a" stroke="' + INK + '" stroke-width="1"/>';
    out += '<path d="M18 16 L16 8 L21 14 M32 16 L34 8 L29 14" fill="#f4e8c8" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<path d="M20 20 L23 22 M30 20 L27 22" stroke="' + INK + '" stroke-width="1.2"/><circle cx="22" cy="23" r="1.2" fill="#ffe04a"/><circle cx="28" cy="23" r="1.2" fill="#ffe04a"/>';
    out += '<path d="M20 26 Q25 31 30 26 Z" fill="#3a0a0a" stroke="' + INK + '" stroke-width=".8"/><path d="M22 26 l1 2 l1 -2 M26 26 l1 2 l1 -2" fill="#fff"/>';
    out += '<path d="M12 56 L14 18" stroke="#3a3a3a" stroke-width="1.6"/><path d="M10 20 L10 12 M14 18 L14 10 M18 20 L18 12 M10 20 Q14 24 18 20" stroke="#3a3a3a" stroke-width="1.4" fill="none"/>';
    return out + '</svg>';
  },

  /**
   * Damned: Cerberus, 200 by 130 units, painted in detail: a hulking black hound standing side on,
   * facing left, lit red from below by the furnace. A deep chest, ribs and haunches under shaggy
   * fur, four legs with clawed paws, a serpent for a tail, and three heads on thick necks, each
   * (class "cbhead" with --i) with a pointed ear, a brow ridge, a glowing red eye, open jaws full
   * of fangs and a spiked collar.
   */
  storyCerberus() {
    const f = n => n.toFixed(1), FUR = '#1e171a', FAR = '#120d10', HI = '#3e3034', RIM = '#ff6a2a';
    const P = d => pathPoints(d, 4);
    let out = '<svg viewBox="0 0 200 130" style="overflow:visible">';
    // The serpent tail, curling up from the rump to a hissing head.
    out += '<path d="M168 60 C184 56 190 44 182 34 C176 26 184 14 194 16" fill="none" stroke="' + INK + '" stroke-width="7" stroke-linecap="round"/><path d="M168 60 C184 56 190 44 182 34 C176 26 184 14 194 16" fill="none" stroke="#2e4a22" stroke-width="5" stroke-linecap="round"/>';
    for (let k = 0; k < 7; k++) out += '<path d="M' + f(176 + Math.sin(k) * 4 + k * 1.4) + ' ' + f(56 - k * 5.4) + ' l3 1.4" stroke="#6a8a3a" stroke-width=".8"/>';   // its scales
    out += '<path d="M190 12 Q200 12 201 17 Q198 21 191 20 Z" fill="#2e4a22" stroke="' + INK + '" stroke-width=".8"/><circle cx="196" cy="15" r=".9" fill="#ffd23a"/><path d="M201 17 l5 -1 m-5 1 l5 2" stroke="#c8202a" stroke-width=".7"/>';
    // The far legs, in shadow.
    const leg = (d, c) => { const pts = P(d); return wash(pts, c, 0.4, 0) + ink(brush(pts, 0.3), 1, 0.85); };
    out += leg('M90 84 C96 96 98 108 96 118 L102 124 L90 125 L88 118 C88 106 86 96 82 88 Z', FAR);
    out += leg('M140 80 C150 90 154 100 150 110 C148 116 146 120 146 122 L152 125 L139 126 L140 118 C142 108 140 98 132 88 Z', FAR);
    // The body: a deep chest, the ribs, a tucked belly and heavy haunches.
    const body = P('M62 62 C70 48 92 44 112 50 C128 54 146 46 162 48 C176 50 180 64 174 78 C168 92 152 92 140 88 C128 92 112 92 100 96 C86 100 70 96 64 86 C60 78 60 70 62 62 Z');
    out += wash(body, FUR, 0.8, 1, 0.35);
    out += '<path d="M150 56 C166 56 172 70 164 82" fill="none" stroke="' + HI + '" stroke-width="3" opacity=".8"/>';   // the haunch
    for (let k = 0; k < 4; k++) out += '<path d="M' + (96 + k * 8) + ' 64 Q' + (100 + k * 8) + ' 76 ' + (98 + k * 8) + ' 88" fill="none" stroke="' + HI + '" stroke-width="1.2" opacity=".7"/>';   // the ribs
    for (let k = 0; k < 16; k++) { const x = 70 + k * 6.4, y = 50 + Math.abs(Math.sin(k * 0.7)) * 3 - (x > 110 && x < 140 ? -2 : 0); out += '<path d="M' + f(x) + ' ' + f(y) + ' l-2.6 -4.6 l4 3" fill="' + FUR + '" stroke="' + INK + '" stroke-width=".5"/>'; }   // bristling hackles along the back
    out += '<path d="M68 88 C84 98 100 96 118 90 C130 92 146 92 160 88" fill="none" stroke="' + RIM + '" stroke-width="1.6" opacity=".85"/>';   // furnace light along the belly
    out += ink(brush(body, 0.4), 1.3, 0.9);
    // The near legs: a thick foreleg and a bent hind leg, with clawed paws.
    out += leg('M70 80 C78 88 80 104 78 116 L84 124 L66 125 L66 118 C66 106 64 94 62 84 Z', FUR);
    out += leg('M150 70 C166 74 172 90 166 102 C164 108 170 116 172 122 L160 125 L156 118 C156 110 150 104 148 96 C144 88 142 80 150 70 Z', FUR);
    out += '<path d="M66 118 L68 124 M74 118 L76 124 M160 118 L162 124 M166 117 L169 124" stroke="' + RIM + '" stroke-width="1" opacity=".8"/>';
    for (const [x, y] of [[66, 125], [71, 125.6], [76, 125.6], [81, 125], [158, 125], [163, 125.6], [168, 125.6], [90, 125], [95, 125.4], [140, 126], [145, 126.2]]) out += '<path d="M' + x + ' ' + (y - 1) + ' l-1.6 2.6 l2.6 -1" fill="#d8d0c0" stroke="' + INK + '" stroke-width=".3"/>';   // claws
    // The three heads, each on its own neck from the shoulders; drawn back to front.
    const head = (i, nx, ny, hx, hy, rot, k) => {
      const ex = hx + 6 * k, ey = hy + 2 * k, qx = nx + 10, qy = (ny + ey) / 2;   // the neck arches back, then forward to the head
      const neck = 'M' + nx + ' ' + ny + ' Q' + f(qx) + ' ' + f(qy) + ' ' + f(ex) + ' ' + f(ey);
      let o = '<path d="' + neck + '" fill="none" stroke="' + INK + '" stroke-width="' + f(18 * k) + '" stroke-linecap="round"/>'
        + '<path d="' + neck + '" fill="none" stroke="' + (i === 1 ? FAR : FUR) + '" stroke-width="' + f(16 * k) + '" stroke-linecap="round"/>'
        + '<path d="M' + f(nx + 4) + ' ' + f(ny - 2) + ' Q' + f(qx + 6) + ' ' + f(qy) + ' ' + f(ex + 7 * k) + ' ' + f(ey + 3 * k) + '" fill="none" stroke="' + HI + '" stroke-width="1.4" opacity=".7"/>';
      // The spiked collar round the neck, just below the head, square to the neck.
      const u = 0.78, cx = (1 - u) ** 2 * nx + 2 * u * (1 - u) * qx + u * u * ex, cy = (1 - u) ** 2 * ny + 2 * u * (1 - u) * qy + u * u * ey;
      const ang = Math.atan2(ey - qy, ex - qx) * 180 / Math.PI + 90;
      o += '<g transform="translate(' + f(cx) + ' ' + f(cy) + ') rotate(' + f(ang) + ')"><rect x="' + f(-9.6 * k) + '" y="' + f(-2.6 * k) + '" width="' + f(19.2 * k) + '" height="' + f(5.2 * k) + '" rx="1" fill="#5a1a14" stroke="' + INK + '" stroke-width=".6"/>';
      for (let s2 = -2; s2 <= 2; s2++) o += '<path d="M' + f(s2 * 3.6 * k - 1.4 * k) + ' ' + f(-2.6 * k) + ' L' + f(s2 * 3.6 * k) + ' ' + f(-6.6 * k) + ' L' + f(s2 * 3.6 * k + 1.4 * k) + ' ' + f(-2.6 * k) + ' Z" fill="#c8c8d0" stroke="' + INK + '" stroke-width=".4"/>';
      o += '</g>';
      // The head itself, nose to the left, in local units around the back of the skull.
      const L = 'translate(' + f(hx) + ' ' + f(hy) + ') rotate(' + rot + ') scale(' + k + ')';
      o += '<g class="cbhead" style="--i:' + i + ';transform-origin:' + f(hx) + 'px ' + f(hy) + 'px"><g transform="' + L + '">';
      o += '<path d="M-14 4 L-36 10 L-35 15 L-14 12 Z" fill="' + FUR + '" stroke="' + INK + '" stroke-width=".8"/>';   // the lower jaw, hanging open
      o += '<path d="M-14 3 L-35 4 L-36 10 L-14 11 Z" fill="#6a0c10"/><path d="M-30 7 Q-24 9 -18 7" stroke="#c83a4a" stroke-width="1.6" fill="none"/>';   // the mouth and tongue
      for (let t = 0; t < 5; t++) { const x = -34 + t * 4; o += '<path d="M' + x + ' 10.6 l1.2 -' + (t === 0 ? 4 : 2.2) + ' l1.2 ' + (t === 0 ? 4 : 2.2) + '" fill="#f4ecd8" stroke="' + INK + '" stroke-width=".3"/>'; }   // lower fangs
      const skull = [[4, 2], [2, -8], [-6, -14], [-16, -14], [-24, -9], [-36, -5], [-40, -2], [-39, 2], [-35, 4], [-24, 3.6], [-14, 3], [-6, 8], [2, 8]];
      o += wash(skull, FUR, 0.3, 1, 0.35);
      for (let t = 0; t < 5; t++) { const x = -35 + t * 4; o += '<path d="M' + x + ' 3.8 l1.2 ' + (t === 0 ? 4.4 : 2.4) + ' l1.2 -' + (t === 0 ? 4.4 : 2.4) + '" fill="#f4ecd8" stroke="' + INK + '" stroke-width=".3"/>'; }   // upper fangs
      o += '<path d="M-24 -9 L-36 -5" stroke="' + HI + '" stroke-width="1.4"/><path d="M-6 -12 Q0 -6 0 4" stroke="' + HI + '" stroke-width="1.6" fill="none"/>';   // light on the muzzle and cheek
      o += '<path d="M-34 -3 Q-30 -1 -26 -3 M-32 0 Q-28 1.6 -25 0" stroke="' + INK + '" stroke-width=".5" fill="none"/>';   // a snarling wrinkled lip
      o += ink(brush(skull, 0.2), 1, 0.9);
      o += '<ellipse cx="-39" cy="-2.2" rx="2.4" ry="1.8" fill="#0a0608"/><circle cx="-39.6" cy="-2.8" r=".6" fill="#8a7a80"/>';   // the nose
      o += '<path d="M-10 -12 L-6 -28 L0 -10 Z" fill="' + FUR + '" stroke="' + INK + '" stroke-width=".8"/><path d="M-7 -13 L-5.6 -23 L-3 -12 Z" fill="#5a2a2a"/>';   // the ear
      o += '<circle cx="-19" cy="-8" r="5" fill="rgba(255, 60, 20, .35)"/><ellipse cx="-19" cy="-8" rx="2.6" ry="1.8" fill="#ff3a1a" stroke="' + INK + '" stroke-width=".5"/><circle cx="-19.6" cy="-8.4" r=".7" fill="#ffe08a"/>';   // the glowing eye
      o += '<path d="M-26 -11 Q-19 -15 -12 -11" stroke="' + INK + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>';   // the scowling brow
      o += '<path d="M-36 15 Q-30 16 -14 12.4" stroke="' + RIM + '" stroke-width="1" opacity=".8" fill="none"/><path d="M-34 15 q.6 4 -.6 6" stroke="#c8e0f0" stroke-width=".7" fill="none" opacity=".7"/>';   // furnace light under the jaw, and drool
      return o + '</g></g>';
    };
    out += head(1, 90, 58, 78, 24, 8, 0.88);   // the back head, raised high
    out += head(2, 76, 64, 46, 44, -4, 0.96);  // the middle head, lunging
    out += head(0, 72, 70, 56, 74, -14, 1);    // the front head, low and snarling
    return out + '</svg>';
  },

  /**
   * Damned: the ferryman, 180 by 140 units: a long black skiff gliding on lava, a gaunt hooded
   * figure standing in the stern with a pole (the figure, class "fmpole", leans as he punts), a
   * lantern swinging at the prow (class "fmlamp").
   */
  storyFerryman() {
    let out = '<svg viewBox="0 0 180 140" style="overflow:visible">';
    out += '<g class="fmpole" style="transform-origin:120px 110px"><path d="M138 -10 L104 138" stroke="#4a3a2a" stroke-width="2.6"/>';
    const cloak = pathPoints('M108 110 C104 84 104 60 112 44 C116 30 128 30 132 44 C138 60 138 84 134 110 Z', 4);
    out += wash(cloak, '#14101a', 1, 1, 0.5) + ink(brush(cloak, 0.4), 1.3, 0.85);
    out += '<path d="M110 50 C110 30 134 26 134 48 C128 44 116 44 110 50 Z" fill="#14101a" stroke="' + INK + '" stroke-width="1"/><ellipse cx="122" cy="46" rx="5" ry="6" fill="#0a0808"/><circle cx="120" cy="45" r="1" fill="#c8f0ff"/><circle cx="124" cy="45" r="1" fill="#c8f0ff"/>';
    out += '<path d="M130 66 L136 54 M114 66 L134 60" stroke="#e8e0d0" stroke-width="2" stroke-linecap="round"/></g>';
    const hull = pathPoints('M0 100 C20 106 150 106 178 96 L172 110 C150 122 30 122 8 112 Z', 5);
    out += wash(hull, '#1a1418', 1, 1, 0.5) + ink(brush(hull, 0.5), 1.5, 0.85);
    out += '<path d="M0 100 C-6 92 -4 84 4 80" stroke="#1a1418" stroke-width="4" fill="none"/>';
    out += '<g class="fmlamp" style="transform-origin:4px 80px"><path d="M4 80 L4 88" stroke="' + INK + '" stroke-width=".8"/><rect x="0" y="88" width="8" height="10" rx="1" fill="#9ae8c8" stroke="' + INK + '" stroke-width=".8"/><circle cx="4" cy="93" r="12" fill="rgba(150, 240, 200, .25)"/></g>';
    out += '<path d="M-10 118 C20 112 40 124 70 118 C100 112 130 124 190 116" stroke="#ff8a2a" stroke-width="3" fill="none" opacity=".8"/>';
    return out + '</svg>';
  },

  /** Damned: a lost soul, 40 by 60 units: a pale wailing wisp with hollow eyes, an open mouth and a trailing tail, its arms reaching back. */
  storyLostSoul() {
    let out = '<svg viewBox="0 0 40 60" style="overflow:visible">';
    const wisp = pathPoints('M8 20 C8 6 32 6 32 20 C32 32 30 40 26 48 C24 54 20 60 18 58 C22 50 14 46 12 38 C8 32 8 26 8 20 Z', 5);
    out += wash(wisp, '#d8e4f0', 0.8, 0, 0.3) + ink(brush(wisp, 0.4), 1, 0.6);
    out += '<ellipse cx="15" cy="18" rx="2.6" ry="3.6" fill="#2a2a3a"/><ellipse cx="25" cy="18" rx="2.6" ry="3.6" fill="#2a2a3a"/><ellipse cx="20" cy="28" rx="3" ry="4.6" fill="#2a2a3a"/>';
    out += '<path d="M8 24 C2 22 0 16 2 12 M32 24 C38 22 40 16 38 12" stroke="#d8e4f0" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>';
    return out + '</svg>';
  },

  /** Damned: a scorched stone tablet, 160 by 40 units, carved ABANDON HOPE, cracked through, its letters (class "hsglow") glowing like coals. */
  storyHopeSign() {
    let out = '<svg viewBox="0 0 160 40" style="overflow:visible">';
    const slab = polyPts([[4, 4], [156, 2], [158, 36], [2, 38]], 8);
    out += wash(slab, '#3a2a28', 1.2, 1, 0.5) + ink(brush(slab, 0.6), 1.5, 0.85);
    out += '<text class="hsglow" x="80" y="27" text-anchor="middle" font-family="Georgia, serif" font-size="18" font-weight="bold" letter-spacing="3" fill="#ff8a2a" stroke="#5a0a00" stroke-width=".6">ABANDON HOPE</text>';
    out += '<path d="M92 2 L88 14 L96 22 L90 38" stroke="' + INK + '" stroke-width="1.2" fill="none"/>';
    return out + '</svg>';
  },

  /**
   * Blighted: an abandoned farmhouse, 160 by 140 units: a sagging grey clapboard house with a
   * caved-in roof, boarded windows, one window (class "fhwin") lit by a sickly light, a broken
   * porch and a door (class "fhdoor") that creaks open and shut.
   */
  storyFarmhouse() {
    let out = '<svg viewBox="0 0 160 140" style="overflow:visible">';
    const walls = polyPts([[18, 140], [20, 60], [80, 22], [142, 62], [144, 140]], 10);
    out += wash(walls, '#6a6a5e', 1.4, 1, 0.5);
    for (let r = 0; r < 9; r++) out += '<path d="M22 ' + (70 + r * 8) + ' L142 ' + (72 + r * 8 + (r % 3) * 1.5) + '" stroke="#4a4a42" stroke-width="1"/>';
    out += ink(brush(walls, 0.7), 1.5, 0.85);
    out += '<path d="M8 66 L80 14 L152 66 L146 70 L106 40 L96 54 L84 36 L14 70 Z" fill="#3a2e28" stroke="' + INK + '" stroke-width="1.4"/>';
    out += '<path d="M96 54 L106 40 L112 60 Z" fill="#14100e"/>';
    out += '<path d="M108 22 L108 6 L120 6 L120 32" fill="#5a4a42" stroke="' + INK + '" stroke-width="1"/>';
    out += '<rect x="34" y="82" width="22" height="22" fill="#14100e" stroke="' + INK + '" stroke-width="1"/><path d="M30 86 L60 98 M30 98 L60 88" stroke="#7a6a52" stroke-width="4"/>';
    out += '<rect class="fhwin" x="104" y="82" width="22" height="22" fill="#c8d870" stroke="' + INK + '" stroke-width="1"/><path d="M115 82 L115 104 M104 93 L126 93" stroke="' + INK + '" stroke-width="1.4"/>';
    out += '<rect x="68" y="98" width="24" height="42" fill="#0a0806"/>';
    out += '<g class="fhdoor" style="transform-origin:68px 120px"><rect x="68" y="98" width="24" height="42" fill="#5a4636" stroke="' + INK + '" stroke-width="1.1"/><circle cx="88" cy="120" r="1.6" fill="#8a7a5a"/></g>';
    out += '<path d="M56 112 L104 112 M60 112 L58 140 M100 112 L104 140 M80 112 L76 104" stroke="#5a4636" stroke-width="2.6"/>';
    return out + '</svg>';
  },

  /** Blighted: a dead windmill, 90 by 160 units: a leaning wooden tower, and over it a second picture of four broken, holed sails (class "wmsails") that creak round. */
  storyDeadWindmill() {
    let out = '<svg viewBox="0 0 90 160" style="overflow:visible">';
    const tower = polyPts([[22, 160], [32, 44], [58, 44], [70, 160]], 8);
    out += wash(tower, '#5a4a3a', 1.2, 1, 0.5);
    for (let r = 0; r < 8; r++) out += '<path d="M' + (30 - r * 0.8) + ' ' + (58 + r * 13) + ' L' + (60 + r * 1.2) + ' ' + (58 + r * 13) + '" stroke="#3a2e24" stroke-width="1"/>';
    out += ink(brush(tower, 0.6), 1.4, 0.85);
    out += '<path d="M26 46 L45 28 L64 46 Z" fill="#3a2e28" stroke="' + INK + '" stroke-width="1.2"/><rect x="40" y="130" width="12" height="30" fill="#14100e"/>';
    // The sails are their own picture laid over the tower, so they can turn without redrawing it.
    out += '</svg><svg class="wmsails" viewBox="0 0 90 160" style="position:absolute;left:0;top:0;width:100%;overflow:visible">';
    for (let k = 0; k < 4; k++) {
      const broken = k === 2, len = broken ? 22 : 40;
      out += '<g transform="rotate(' + (k * 90 + 20) + ' 45 46)"><path d="M45 46 L45 ' + (46 - len) + '" stroke="#3a2e24" stroke-width="2.4"/>';
      out += '<path d="M46 ' + (44 - len * 0.1) + ' L56 ' + (44 - len * 0.2) + ' L56 ' + (46 - len) + ' L46 ' + (46 - len) + ' Z" fill="#8a7a62" fill-opacity=".7" stroke="' + INK + '" stroke-width=".8"/>';
      out += '<path d="M48 ' + (40 - len * 0.4) + ' l5 0 M48 ' + (40 - len * 0.7) + ' l5 0" stroke="' + INK + '" stroke-width=".5"/>' + (k === 1 ? '<circle cx="51" cy="' + (40 - len * 0.55) + '" r="3" fill="#14100e"/>' : '') + '</g>';
    }
    out += '<circle cx="45" cy="46" r="3" fill="#3a2e24" stroke="' + INK + '" stroke-width=".8"/>';
    return out + '</svg>';
  },

  /** Blighted: a rotten jack-o'-lantern, 60 by 50 units: a caved, mouldy pumpkin with a slumped grin, grey fuzz patches and a sickly glow inside (class "rpglow"). */
  storyRotPumpkin() {
    let out = '<svg viewBox="0 0 60 50" style="overflow:visible">';
    const pk = pathPoints('M6 34 C4 20 16 12 30 14 C44 12 56 20 54 34 C52 46 40 50 30 48 C18 50 8 46 6 34 Z', 6);
    out += wash(pk, '#8a6a2a', 1, 1, 0.45);
    out += '<path d="M20 16 C16 26 16 40 20 48 M40 16 C44 26 44 40 40 48 M30 14 L30 48" stroke="#6a4a1a" stroke-width="1.2" fill="none"/>';
    out += ink(brush(pk, 0.5), 1.3, 0.85);
    out += '<path d="M30 14 C30 8 34 4 38 4" stroke="#4a4a2a" stroke-width="3" fill="none" stroke-linecap="round"/>';
    out += '<g class="rpglow"><path d="M16 26 L22 22 L24 30 Z M44 28 L38 22 L36 30 Z M14 38 C20 34 24 42 30 38 C36 42 40 34 46 40 C40 44 34 40 30 44 C26 40 20 44 14 38 Z" fill="#c8d870"/></g>';
    for (const [x, y, r] of [[12, 22, 4], [48, 40, 5], [36, 18, 3]]) out += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#b8bca8" opacity=".75"/>';
    return out + '</svg>';
  },

  /** Blighted: a dead sunflower, 50 by 130 units: a bent stalk, and over it a second picture of its blackened head (class "dshead", which sags) shedding brown petals. */
  storyDeadSunflower() {
    let out = '<svg viewBox="0 0 50 130" style="overflow:visible">';
    out += '<path d="M24 130 C22 100 26 70 26 46 C26 34 30 26 36 22" stroke="#5a5a2a" stroke-width="3.4" fill="none"/>';
    out += '<path d="M24 90 C14 84 8 88 4 94 C12 96 18 94 24 90 Z M26 70 C36 64 42 68 46 74 C38 76 32 74 26 70 Z" fill="#6a5a2a" stroke="' + INK + '" stroke-width=".8"/>';
    // The head is its own picture laid over the stalk, so it can droop without redrawing the rest.
    out += '</svg><svg class="dshead" viewBox="0 0 50 130" style="position:absolute;left:0;top:0;width:100%;overflow:visible">';
    for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2; out += '<ellipse cx="' + r1(38 + Math.cos(a) * 11) + '" cy="' + r1(30 + Math.sin(a) * 11) + '" rx="5" ry="2.4" fill="' + (k % 3 ? '#8a6a2a' : '#6a4a1a') + '" stroke="' + INK + '" stroke-width=".5" transform="rotate(' + r1(a * 57.3) + ' ' + r1(38 + Math.cos(a) * 11) + ' ' + r1(30 + Math.sin(a) * 11) + ')"/>'; }
    out += '<circle cx="38" cy="30" r="8" fill="#2a1e14" stroke="' + INK + '" stroke-width="1"/>';
    for (let k = 0; k < 6; k++) out += '<circle cx="' + (35 + (k % 3) * 3) + '" cy="' + (28 + Math.floor(k / 3) * 4) + '" r=".9" fill="#5a4a2a"/>';
    return out + '</svg>';
  },

  /**
   * Blighted: the blight mother, 240 by 220 units: a vast dead tree whose bark forms a gaunt face,
   * its eyes (class "bmeyes") opening green, mouth gaping (class "bmmouth"), grey moss dripping from
   * its clawed branches.
   */
  storyBlightMother() {
    let out = '<svg viewBox="0 0 240 220" style="overflow:visible">';
    const trunk = pathPoints('M80 220 C90 180 86 150 84 120 C70 100 40 90 10 60 L20 54 C46 76 72 86 90 96 C88 70 76 40 60 10 L72 8 C88 36 100 66 108 90 C116 60 130 30 156 6 L166 12 C144 38 130 70 128 96 C150 82 180 70 228 50 L232 60 C190 80 160 96 146 118 C148 150 150 180 164 220 Z', 10);
    out += wash(trunk, '#3a3a2e', 1.6, 1, 0.55);
    out += '<path d="M100 200 C102 170 100 150 98 130 M130 200 C128 170 130 150 132 130 M114 210 C114 180 116 160 114 140" stroke="#26261e" stroke-width="1.6" fill="none"/>';
    out += ink(brush(trunk, 1), 1.8, 0.9);
    // Twigs like claws at each branch end.
    for (const [x, y, a] of [[10, 60, 200], [60, 10, 250], [156, 6, 300], [232, 54, 340]]) for (let k = -1; k <= 1; k++) { const r = (a + k * 22) / 57.3; out += '<path d="M' + x + ' ' + y + ' q' + r1(Math.cos(r) * 8) + ' ' + r1(Math.sin(r) * 8) + ' ' + r1(Math.cos(r) * 18) + ' ' + r1(Math.sin(r) * 18 + 4) + '" stroke="#3a3a2e" stroke-width="2.2" fill="none" stroke-linecap="round"/>'; }
    // The face.
    out += '<path d="M96 132 C100 124 110 124 112 132 M120 132 C122 124 132 124 136 132" stroke="#1a1a14" stroke-width="2.4" fill="none"/>';
    out += '<g class="bmeyes"><ellipse cx="104" cy="136" rx="6" ry="4" fill="#b8f04a"/><ellipse cx="128" cy="136" rx="6" ry="4" fill="#b8f04a"/><circle cx="104" cy="136" r="1.8" fill="#14140e"/><circle cx="128" cy="136" r="1.8" fill="#14140e"/></g>';
    out += '<path d="M114 140 L110 154 L118 154 Z" fill="#26261e"/>';
    out += '<path class="bmmouth" style="transform-origin:116px 168px" d="M98 164 C104 160 128 160 134 164 C132 180 100 180 98 164 Z" fill="#0e0e0a" stroke="' + INK + '" stroke-width="1"/>';
    // Hanging moss.
    for (const [x, y, l] of [[30, 66, 30], [50, 80, 22], [72, 30, 26], [176, 72, 34], [200, 62, 24], [150, 30, 20]]) out += '<path d="M' + x + ' ' + y + ' q-3 ' + (l / 2) + ' 0 ' + l + ' M' + (x + 4) + ' ' + y + ' q3 ' + (l / 2) + ' 0 ' + (l * 0.7) + '" stroke="#8a8c78" stroke-width="1.6" fill="none" opacity=".8"/>';
    return out + '</svg>';
  },

  /** Blighted: a row of dead corn, 200 by 100 units: brittle grey-brown stalks with ragged hanging leaves and a few shrivelled black cobs; the whole row sways. */
  storyDeadCorn() {
    let out = '<svg viewBox="0 0 200 100" style="overflow:visible">';
    for (let k = 0; k < 9; k++) {
      const x = 10 + k * 22 + (k % 2) * 4, h = 70 + (k * 37) % 26, top = 100 - h;
      out += '<g><path d="M' + x + ' 100 Q' + (x + 3) + ' ' + (top + h / 2) + ' ' + (x - 2) + ' ' + top + '" stroke="#7a6a4a" stroke-width="2.4" fill="none"/>';
      out += '<path d="M' + x + ' ' + (top + h * 0.4) + ' C' + (x + 12) + ' ' + (top + h * 0.3) + ' ' + (x + 18) + ' ' + (top + h * 0.5) + ' ' + (x + 16) + ' ' + (top + h * 0.7) + ' M' + x + ' ' + (top + h * 0.6) + ' C' + (x - 12) + ' ' + (top + h * 0.5) + ' ' + (x - 16) + ' ' + (top + h * 0.7) + ' ' + (x - 14) + ' ' + (top + h * 0.9) + '" stroke="#8a7a52" stroke-width="2" fill="none"/>';
      if (k % 3 === 1) out += '<ellipse cx="' + (x + 3) + '" cy="' + (top + h * 0.5) + '" rx="2.6" ry="7" fill="#2a2418" stroke="' + INK + '" stroke-width=".6"/>';
      out += '<path d="M' + (x - 2) + ' ' + top + ' l-4 -6 M' + (x - 2) + ' ' + top + ' l3 -7" stroke="#8a7a52" stroke-width="1.2"/></g>';
    }
    return out + '</svg>';
  },

  /** Blighted: a ring of grey toadstools, 120 by 60 units: pale bloated caps with dark gills and warts, which puff spores (each cap class "tscap" with --i). */
  storyToadstools() {
    let out = '<svg viewBox="0 0 120 60" style="overflow:visible">';
    for (const [i, x, h, r] of [[0, 14, 22, 12], [1, 40, 34, 18], [2, 70, 26, 14], [3, 96, 38, 20], [4, 112, 16, 8]]) {
      out += '<path d="M' + (x - r * 0.25) + ' 60 Q' + (x - r * 0.3) + ' ' + (60 - h / 2) + ' ' + (x - r * 0.15) + ' ' + (60 - h) + ' L' + (x + r * 0.15) + ' ' + (60 - h) + ' Q' + (x + r * 0.3) + ' ' + (60 - h / 2) + ' ' + (x + r * 0.25) + ' 60 Z" fill="#c8c4b0" stroke="' + INK + '" stroke-width=".8"/>';
      out += '<g class="tscap" style="--i:' + i + ';transform-origin:' + x + 'px ' + (60 - h) + 'px"><path d="M' + (x - r) + ' ' + (60 - h) + ' C' + (x - r) + ' ' + (60 - h - r) + ' ' + (x + r) + ' ' + (60 - h - r) + ' ' + (x + r) + ' ' + (60 - h) + ' Z" fill="#8a8a76" stroke="' + INK + '" stroke-width="1"/>';
      out += '<path d="M' + (x - r * 0.8) + ' ' + (60 - h + 1) + ' L' + (x + r * 0.8) + ' ' + (60 - h + 1) + '" stroke="#3a3a2e" stroke-width="1.6"/>';
      for (let k = 0; k < 3; k++) out += '<circle cx="' + r1(x - r * 0.5 + k * r * 0.5) + '" cy="' + r1(60 - h - r * (0.3 + (k % 2) * 0.25)) + '" r="' + r1(r * 0.12) + '" fill="#d8d4c0"/>';
      out += '</g>';
    }
    return out + '</svg>';
  },

  /** Blighted: a cow skull nailed to a fence post, 50 by 90 units: a bleached horned skull with dark sockets, on a split grey post. */
  storyCowSkull() {
    let out = '<svg viewBox="0 0 50 90" style="overflow:visible">';
    out += '<path d="M18 90 L20 20 L32 20 L34 90 Z" fill="#6a645a" stroke="' + INK + '" stroke-width="1"/><path d="M26 30 L25 60 L27 86" stroke="#4a4438" stroke-width="1" fill="none"/>';
    out += '<path d="M12 16 C4 14 0 6 2 0 C6 8 10 10 16 10 Z M38 16 C46 14 50 6 48 0 C44 8 40 10 34 10 Z" fill="#e8e0c8" stroke="' + INK + '" stroke-width=".8"/>';
    out += '<path d="M12 12 C12 4 38 4 38 12 C38 20 34 24 32 34 C30 42 20 42 18 34 C16 24 12 20 12 12 Z" fill="#f0e8d0" stroke="' + INK + '" stroke-width="1"/>';
    out += '<ellipse cx="19" cy="16" rx="3.4" ry="4.4" fill="#1a1612"/><ellipse cx="31" cy="16" rx="3.4" ry="4.4" fill="#1a1612"/>';
    out += '<path d="M22 34 l1 3 M28 34 l-1 3" stroke="#1a1612" stroke-width="1.6"/><path d="M25 22 L24 28 M26 24 L28 30" stroke="#8a8270" stroke-width=".6"/>';
    out += '<circle cx="25" cy="8" r="1.4" fill="#5a5a5a"/>';
    return out + '</svg>';
  },

  /** Blighted: a dried-up stone well, 80 by 100 units: a crumbling ring of stones, a broken roof, and a frayed rope with an empty rotten bucket (class "dwbucket") swinging. */
  storyDryWell() {
    let out = '<svg viewBox="0 0 80 100" style="overflow:visible">';
    out += '<path d="M14 54 L14 6 M66 54 L66 6" stroke="#5a4a3a" stroke-width="3"/><path d="M6 12 L40 -4 L60 6 M8 10 L40 -4" stroke="#3a2e24" stroke-width="3" fill="none"/>';
    out += '<path d="M14 18 L66 18" stroke="#5a4a3a" stroke-width="2.4"/>';
    out += '<g class="dwbucket" style="transform-origin:40px 18px"><path d="M40 18 L40 40" stroke="#8a7a5a" stroke-width="1" stroke-dasharray="3 1"/><path d="M33 40 L47 40 L45 52 L35 52 Z" fill="#5a4636" stroke="' + INK + '" stroke-width=".9"/><path d="M35 46 L45 46" stroke="#3a2e24"/></g>';
    const wall = boxPts(6, 54, 74, 100, 8);
    out += wash(wall, '#6a6458', 1.2, 1, 0.5);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) out += '<path d="M' + (8 + k * 17 + (r % 2) * 8) + ' ' + (60 + r * 13) + ' l14 0 l0 11 l-14 0 Z" fill="none" stroke="#4a4438" stroke-width="1"/>';
    out += ink(brush(wall, 0.6), 1.4, 0.85);
    out += '<ellipse cx="40" cy="54" rx="34" ry="5" fill="#0e0c0a" stroke="' + INK + '" stroke-width="1"/>';
    return out + '</svg>';
  },

  /**
   * Oblivion: a framed family photograph, 90 by 110 units: an ornate frame round a sepia picture
   * of three smiling figures and a house, which (class "fpimg") fades to blank paper, the glass
   * cracking (class "fpcrack").
   */
  storyFadingPhoto() {
    let out = '<svg viewBox="0 0 90 110" style="overflow:visible">';
    out += '<rect x="0" y="0" width="90" height="110" rx="4" fill="#5a3a1e" stroke="' + INK + '" stroke-width="1.4"/>';
    out += '<rect x="6" y="6" width="78" height="98" rx="2" fill="none" stroke="#c8a040" stroke-width="2"/>';
    out += '<rect x="12" y="12" width="66" height="86" fill="#f4ecd8"/>';
    out += '<g class="fpimg"><rect x="12" y="12" width="66" height="86" fill="#d8c09a"/>';
    out += '<path d="M48 54 L62 42 L76 54 L76 70 L48 70 Z" fill="#a8885a" stroke="#5a3a1e" stroke-width=".8"/><rect x="58" y="58" width="6" height="12" fill="#5a3a1e"/>';
    for (const [x, h, r] of [[22, 34, 5], [34, 40, 6], [44, 26, 4]]) out += '<circle cx="' + x + '" cy="' + (96 - h - r) + '" r="' + r + '" fill="#8a6a42"/><path d="M' + (x - r) + ' 96 L' + (x - r * 0.8) + ' ' + (96 - h + 2) + ' L' + (x + r * 0.8) + ' ' + (96 - h + 2) + ' L' + (x + r) + ' 96 Z" fill="#6a4a2a"/><path d="M' + (x - 2) + ' ' + (96 - h - r + 1) + ' q2 2 4 0" stroke="#3a2a1a" stroke-width=".7" fill="none"/>';
    out += '<path d="M14 96 L76 96" stroke="#8a6a42" stroke-width="2"/><circle cx="66" cy="24" r="5" fill="#f0dcb0"/></g>';
    out += '<path class="fpcrack" d="M30 12 L40 40 L28 60 L44 78 L38 98 M40 40 L62 46 M44 78 L70 86" stroke="#fff" stroke-width="1" fill="none"/>';
    return out + '</svg>';
  },

  /** Oblivion: a big clock coming apart, 120 by 120 units: a cream face whose numerals (each class "ucnum" with --i) drop away, and hands (class "uchand") that spin backwards. */
  storyUnwindClock() {
    let out = '<svg viewBox="0 0 120 120" style="overflow:visible">';
    out += '<circle cx="60" cy="60" r="56" fill="#3a3040" stroke="' + INK + '" stroke-width="2"/><circle cx="60" cy="60" r="48" fill="#ece4d0" stroke="' + INK + '" stroke-width="1.2"/>';
    const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    roman.forEach((n, k) => { const a = k / 12 * Math.PI * 2 - Math.PI / 2; out += '<text class="ucnum" style="--i:' + k + '" x="' + r1(60 + Math.cos(a) * 38) + '" y="' + r1(64 + Math.sin(a) * 38) + '" text-anchor="middle" font-family="Georgia, serif" font-size="10" fill="' + INK + '">' + n + '</text>'; });
    out += '<g class="uchand" style="transform-origin:60px 60px"><path d="M60 60 L60 30" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/><path d="M60 60 L80 70" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/></g>';
    out += '<circle cx="60" cy="60" r="3" fill="' + INK + '"/>';
    return out + '</svg>';
  },

  /** Oblivion: the world as a paper globe, 100 by 100 units: a hand-painted Earth of blue sea and green lands on paper, which crumples (class "pgcrease" lines appear) into a ball. */
  storyPaperGlobe() {
    let out = '<svg viewBox="0 0 100 100" style="overflow:visible">';
    const globe = blob(50, 50, 46, 16, 1, 0.02);
    out += wash(globe, '#6a9ad8', 1.2, 1, 0.4);
    for (const d of ['M24 30 C30 20 44 22 46 32 C48 42 36 46 30 54 C24 50 20 40 24 30 Z', 'M56 22 C66 18 78 26 76 36 C72 42 62 40 58 34 Z', 'M54 56 C64 50 76 58 72 70 C68 82 56 84 52 74 C50 66 50 60 54 56 Z']) out += wash(pathPoints(d, 4), '#7ab86a', 0.6, 0) + ink(brush(pathPoints(d, 4), 0.3), 0.9, 0.7);
    out += ink(brush(globe, 0.6), 1.6, 0.85);
    out += '<path class="pgcrease" d="M10 40 L40 50 L30 90 M40 50 L70 20 M40 50 L90 60 L60 92 M70 20 L90 60 M30 10 L40 50" stroke="#2a2a3a" stroke-width="1.2" fill="none" opacity=".6"/>';
    return out + '</svg>';
  },

  /** Oblivion: an open storybook, 140 by 90 units, whose printed lines (each class "eblines" with --i) lift off the pages and drift away, leaving them blank. */
  storyEmptyBook() {
    let out = '<svg viewBox="0 0 140 90" style="overflow:visible">';
    out += '<path d="M4 20 L70 14 L136 20 L136 86 L70 80 L4 86 Z" fill="#6a2a2a" stroke="' + INK + '" stroke-width="1.2"/>';
    out += '<path d="M8 16 C30 8 54 8 70 14 L70 78 C54 72 30 72 8 80 Z M132 16 C110 8 86 8 70 14 L70 78 C86 72 110 72 132 80 Z" fill="#f4ecd8" stroke="' + INK + '" stroke-width="1"/>';
    for (let k = 0; k < 8; k++) {
      const y = 22 + k * 6.6;
      out += '<path class="eblines" style="--i:' + k + '" d="M14 ' + r1(y - 0.8 + k * 0.1) + ' Q38 ' + r1(y - 3) + ' 64 ' + r1(y + 0.4) + ' M76 ' + r1(y + 0.4) + ' Q102 ' + r1(y - 3) + ' 126 ' + r1(y - 0.8 + k * 0.1) + '" stroke="#3a3a3a" stroke-width="1.6" stroke-dasharray="6 2 3 2" fill="none"/>';
    }
    out += '<path d="M70 14 L70 80" stroke="' + INK + '" stroke-width="1.2"/>';
    return out + '</svg>';
  },

  /**
   * Oblivion: the last door, 80 by 150 units: a warmly lit doorway standing alone in the dark, a
   * small figure's silhouette in the light, and a black door (class "lddoor") that swings shut on it.
   */
  storyLastDoor() {
    let out = '<svg viewBox="0 0 80 150" style="overflow:visible">';
    out += '<path d="M10 150 L70 150" stroke="#ffd88a" stroke-width="1" opacity=".5"/>';
    out += '<path d="M-30 150 L10 150 L10 20 L70 20 L70 150 L110 150 L70 140 L10 140 Z" fill="rgba(255, 216, 138, .08)"/>';
    out += '<rect x="10" y="20" width="60" height="130" fill="#ffd88a" stroke="' + INK + '" stroke-width="2"/>';
    out += '<rect x="16" y="26" width="48" height="118" fill="#ffe8b0"/>';
    out += '<circle cx="40" cy="96" r="6" fill="#1a1418"/><path d="M32 144 L34 106 C36 102 44 102 46 106 L48 144 Z M34 110 L26 124 M46 110 L54 98" stroke="#1a1418" stroke-width="3" fill="#1a1418" stroke-linecap="round"/>';
    out += '<g class="lddoor" style="transform-origin:10px 85px"><rect x="10" y="20" width="60" height="130" fill="#0a080c" stroke="' + INK + '" stroke-width="1.4"/><rect x="18" y="30" width="44" height="46" fill="none" stroke="#1e1a22" stroke-width="2"/><rect x="18" y="86" width="44" height="54" fill="none" stroke="#1e1a22" stroke-width="2"/><circle cx="62" cy="86" r="2.4" fill="#5a4a3a"/></g>';
    return out + '</svg>';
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
  // A painted music note (a quaver, or a pair joined by a beam with two=true): used instead of the ♪ character, whose fallback font stalls the page while it loads.
  snote: '<svg viewBox="0 0 20 20"><path d="M12.6 2.2 L12.6 14" stroke="#221a2e" stroke-width="1.7" stroke-linecap="round"/><path d="M12.6 2.2 C15.6 3.6 18 5.4 16.6 9.2 C16.4 6.8 14.8 6 12.6 5.6" fill="currentColor" stroke="#221a2e" stroke-width="1.1"/>'
       + '<ellipse cx="9" cy="14.6" rx="4" ry="3" transform="rotate(-22 9 14.6)" fill="currentColor" stroke="#221a2e" stroke-width="1.3"/><path d="M7.4 13.6 q1 -.9 2.4 -.8" stroke="#fff" stroke-width="1" fill="none" opacity=".7"/></svg>',
  snotes: '<svg viewBox="0 0 20 20"><path d="M7 4.6 L7 14.6 M16 2.6 L16 12.6" stroke="#221a2e" stroke-width="1.6" stroke-linecap="round"/><path d="M7 4.6 L16 2.6 L16 5.2 L7 7.2 Z" fill="#221a2e"/>'
       + '<ellipse cx="4.4" cy="15" rx="3.3" ry="2.5" transform="rotate(-22 4.4 15)" fill="currentColor" stroke="#221a2e" stroke-width="1.2"/><ellipse cx="13.4" cy="13" rx="3.3" ry="2.5" transform="rotate(-22 13.4 13)" fill="currentColor" stroke="#221a2e" stroke-width="1.2"/></svg>',
  sheart: '<svg viewBox="0 0 20 20"><path d="M10 17 C2 11 1 6 4 3.6 C6.6 1.6 9 3 10 5.4 C11 3 13.4 1.6 16 3.6 C19 6 18 11 10 17 Z" fill="currentColor" stroke="#221a2e" stroke-width="1.3"/><path d="M5 6 q1 -2 3 -1.6" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7"/></svg>',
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
