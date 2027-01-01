'use strict';
// draw.js: draws the cast as stick people and lays out a strip from its text.
// Every figure is drawn facing right at the origin (feet at y=0), then flipped and moved into place.
(function () {

const INK = '#1c1b19', PAPER = '#fbfaf5', QUIET = '#6b6860', MARK = '#ffef3d';

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const n1 = (n) => (Math.round(n * 10) / 10).toString();
const P = (p) => n1(p[0]) + ' ' + n1(p[1]);

// Smooth curve through points (Catmull-Rom as cubic Beziers).
function spline(pts, closed) {
  const n = pts.length;
  const get = (i) => closed ? pts[(i % n + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = 'M' + P(pts[0]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ' C' + P(c1) + ' ' + P(c2) + ' ' + P(p2);
  }
  return d + (closed ? ' Z' : '');
}
// A hand-drawn line through joints: each stretch bows a little to one side.
function limb(joints, rand, amp) {
  const pts = [joints[0]];
  for (let i = 1; i < joints.length; i++) {
    const a = joints[i - 1], b = joints[i];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const o = (rand() - 0.5) * 2 * amp;
    pts.push([(a[0] + b[0]) / 2 - dy / L * o, (a[1] + b[1]) / 2 + dx / L * o]);
    pts.push(b);
  }
  return spline(pts, false);
}
// A row of bumps round a centre, from angle a0 to a1 (degrees, anticlockwise from the right).
function scallop(cx, cy, R, a0, a1, n, bump, rand) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
    const rr = R * (1 + (rand() - 0.5) * 0.10);
    const x = cx + rr * Math.cos(a), y = cy - rr * Math.sin(a);
    if (i === 0) { d += 'M' + n1(x) + ' ' + n1(y); continue; }
    const am = (a0 + (a1 - a0) * (i - 0.5) / n) * Math.PI / 180;
    const rb = R + bump * (0.75 + rand() * 0.6);
    d += ' Q' + n1(cx + rb * Math.cos(am)) + ' ' + n1(cy - rb * Math.sin(am)) + ' ' + n1(x) + ' ' + n1(y);
  }
  return d;
}

// ---- hair: one function per character, all facing right, head centre (0, cy), head radius r ----
const HAIR = {
  // Frizz: two rows of loose bumps and some flyaways, with a knot on the crown.
  bun(cy, r, sw, rand) {
    const thin = n1(sw * 0.5);
    let s = '<g stroke-width="' + thin + '">';
    s += '<path d="' + scallop(0, cy, r * 1.26, 218, 34, 9, r * 0.62, rand) + '"/>';
    s += '<path d="' + scallop(0, cy, r * 1.04, 200, 62, 5, r * 0.34, rand) + '"/>';
    for (const a of [232, 186, 146, 74]) {
      const t = a * Math.PI / 180, R1 = r * 1.52, R2 = r * 1.80, tw = (rand() < 0.5 ? -1 : 1) * 0.22;
      s += '<path d="M' + n1(R1 * Math.cos(t)) + ' ' + n1(cy - R1 * Math.sin(t)) + ' Q' + n1(r * 1.74 * Math.cos(t - tw)) + ' ' + n1(cy - r * 1.74 * Math.sin(t - tw)) + ' ' + n1(R2 * Math.cos(t + tw)) + ' ' + n1(cy - R2 * Math.sin(t + tw)) + '"/>';
    }
    const bx = -r * 0.22, by = cy - r * 2.02, br = r * 0.56;
    s += '<path d="' + scallop(bx, by, br, 0, 360, 6, r * 0.34, rand) + ' Z" fill="' + PAPER + '"/>';
    s += '<path d="M' + n1(bx - br * 0.45) + ' ' + n1(by + br * 0.15) + ' q' + n1(br * 0.3) + ' ' + n1(-br * 0.8) + ' ' + n1(br * 0.8) + ' ' + n1(-br * 0.35) + ' q' + n1(br * 0.4) + ' ' + n1(br * 0.5) + ' ' + n1(-br * 0.25) + ' ' + n1(br * 0.65) + '"/>';
    return s + '</g>';
  },
  // A brush head: black, flat-topped, wider at the top than at the scalp, with a glint.
  brush(cy, r, sw, rand) {
    const top = cy - r * 2.12, half = r * 1.24, base = r * 0.985, teeth = 15;
    let d = 'M' + n1(-base) + ' ' + n1(cy - r * 0.08) + ' L' + n1(-half) + ' ' + n1(top + r * 0.1);
    for (let i = 1; i <= teeth; i++) {
      const x = -half + (2 * half) * i / teeth, up = i % 2 === 1;
      d += ' L' + n1(x) + ' ' + n1(top + (up ? -r * (0.10 + rand() * 0.12) : r * (0.08 + rand() * 0.06)));
    }
    d += ' L' + n1(base) + ' ' + n1(cy - r * 0.08);
    d += ' A' + n1(r * 0.96) + ' ' + n1(r * 0.96) + ' 0 0 0 ' + n1(-base) + ' ' + n1(cy - r * 0.08) + ' Z';
    let s = '<path d="' + d + '" fill="' + INK + '" stroke-width="' + n1(sw * 0.6) + '"/>';
    s += '<path d="M' + n1(r * 0.52) + ' ' + n1(top + r * 0.42) + ' Q' + n1(r * 0.70) + ' ' + n1(top + r * 0.95) + ' ' + n1(r * 0.60) + ' ' + n1(cy - r * 1.02) + '" stroke="' + PAPER + '" stroke-width="' + n1(sw * 1.05) + '"/>';
    s += '<path d="M' + n1(r * 0.18) + ' ' + n1(top + r * 0.38) + ' l' + n1(r * 0.04) + ' ' + n1(r * 0.34) + '" stroke="' + PAPER + '" stroke-width="' + n1(sw * 0.75) + '"/>';
    return s;
  },
  // Combed back into a ponytail: a smooth cap, comb lines, a band and a tail.
  pony(cy, r, sw, rand) {
    const thin = n1(sw * 0.5), mid = n1(sw * 0.68);
    const j = () => (rand() - 0.5) * r * 0.05;
    const tail = [[-1.10, -0.42], [-1.55, -1.02], [-2.20, -0.98], [-2.62, -0.25], [-2.55, 0.75], [-2.15, 1.55], [-1.92, 1.02], [-1.80, 0.30], [-1.42, -0.10]]
      .map((p) => [p[0] * r + j(), cy + p[1] * r + j()]);
    let s = '<path d="' + spline(tail, true) + '" fill="' + PAPER + '" stroke-width="' + mid + '"/>';
    s += '<path d="' + spline([[-1.55 * r, cy - 0.55 * r], [-2.15 * r, cy - 0.20 * r], [-2.22 * r, cy + 0.85 * r]], false) + '" stroke-width="' + thin + '"/>';
    const cap = [];
    for (const a of [12, 45, 90, 135, 172, 200]) cap.push([r * 1.10 * Math.cos(a * Math.PI / 180) + j(), cy - r * 1.10 * Math.sin(a * Math.PI / 180) + j()]);
    for (const p of [[-0.62, -0.10], [-0.10, -0.52], [0.52, -0.50]]) cap.push([p[0] * r, cy + p[1] * r]);
    s += '<path d="' + spline(cap, true) + '" fill="' + PAPER + '" stroke-width="' + mid + '"/>';
    for (const R of [0.90, 0.74]) {
      const pts = []; for (const a of [38, 70, 105, 140, 166]) pts.push([r * R * Math.cos(a * Math.PI / 180), cy - r * (R + 0.02) * Math.sin(a * Math.PI / 180)]);
      s += '<path d="' + spline(pts, false) + '" stroke-width="' + thin + '"/>';
    }
    s += '<path d="M' + n1(-r * 1.02) + ' ' + n1(cy - r * 0.62) + ' L' + n1(-r * 1.30) + ' ' + n1(cy - r * 0.12) + '" stroke-width="' + n1(sw * 1.35) + '"/>';
    return s;
  },
};

const CAST = {
  bun: { name: 'Bun', tall: 1.00 },
  brush: { name: 'Spike', tall: 1.07 },   // he was Brush at first; the code still calls him that
  pony: { name: 'Pony', tall: 0.97 },
  babybun: { name: 'Baby Bun', tall: 0.6 },   // Bun's small daughter: drawn as a little Bun
  dog: { name: 'Dog', dog: true },   // a big Labrador, on four legs: drawn by dogParts, not as a person
  babybun2: { name: 'Baby Bun 2', tall: 0.64, head: 0.8, arm: 0.66, pen: 0.88 },   // Bun's small son. head, arm, pen: a child's smaller head, shorter limbs and lighter line
};
HAIR.babybun = HAIR.bun;
// Straight hair, seen from the front: a smooth mop over the crown that hangs to the ears, with a short fringe cut straight across the brow.
HAIR.babybun2 = function (cy, r, sw, rand) {
  const line = n1(sw * 0.56), thin = n1(sw * 0.42), j = () => (rand() - 0.5) * r * 0.05;
  const dome = [[-1.16, 0.10], [-1.20, -0.50], [-0.80, -1.12], [0, -1.36], [0.80, -1.12], [1.20, -0.50], [1.16, 0.10]].map((p) => [p[0] * r + j(), cy + p[1] * r + j()]);
  const under = [[0.90, 0.06], [0.82, -0.44], [0.48, -0.52], [0.30, -0.40], [0.02, -0.54], [-0.26, -0.42], [-0.52, -0.54], [-0.82, -0.44], [-0.90, 0.06]].map((p) => [p[0] * r, cy + p[1] * r]);
  let s = '<path d="' + spline(dome, false) + under.map((p) => ' L' + P(p)).join('') + ' Z" fill="' + PAPER + '" stroke-width="' + line + '"/>';
  for (const [x, y0, y1] of [[-0.56, -1.06, -0.60], [-0.14, -1.20, -0.62], [0.34, -1.14, -0.48]])
    s += '<path d="M' + n1(x * r + j()) + ' ' + n1(cy + y0 * r) + ' L' + n1(x * r + j()) + ' ' + n1(cy + y1 * r) + '" stroke-width="' + thin + '"/>';
  return s;
};

// Arms only: [elbow, hand] for the front arm and the back arm, in head radii from the shoulder (x forward, y down).
const POSES = {
  stand: { f: [[0.55, 1.75], [0.80, 3.45]], b: [[-0.55, 1.75], [-0.80, 3.45]] },
  push: { f: [[0.95, 1.05], [2.05, 1.30]], b: [[0.70, 1.30], [1.85, 1.55]] },   // both hands out in front, on a handle
  tell: { f: [[1.25, 1.35], [2.55, -0.25]], b: [[-0.55, 1.75], [-0.75, 3.45]] },
  point: { f: [[1.75, 0.35], [3.45, -0.45]], b: [[-0.55, 1.75], [-0.80, 3.45]] },
  hips: { f: [[1.75, 1.45], [0.45, 2.55]], b: [[-1.75, 1.45], [-0.45, 2.55]] },
  shrug: { f: [[1.30, 1.45], [2.70, 0.55]], b: [[-1.30, 1.45], [-2.70, 0.55]] },
  up: { f: [[1.75, -0.35], [2.55, -2.35]], b: [[-1.75, -0.35], [-2.55, -2.35]] },
  think: { f: [[1.50, 1.15], [0.85, -0.42]], b: [[-1.70, 1.45], [-0.42, 2.55]] },
  hold: { f: [[1.20, 1.50], [2.20, 0.35]], b: [[-0.55, 1.75], [-0.75, 3.45]] },
  eat: { f: [[1.45, 1.30], [1.35, -0.50]], b: [[-0.55, 1.75], [-0.75, 3.45]] },
  tray: { f: [[0.95, 1.70], [2.25, 1.35]], b: [[0.45, 1.85], [1.75, 1.55]] },
  ready: { f: [[1.30, 1.60], [1.92, 0.45]], b: [[-0.35, 1.60], [1.02, 1.89]] },
  cuddle: { f: [[0.70, 1.75], [2.25, 1.85]], b: [[0.15, 1.65], [1.95, 2.40]] },
  cross: { f: [[1.70, 1.05], [3.05, 0.55]], b: [[-0.55, 1.75], [-0.80, 3.45]] },
  call: { f: [[1.30, 0.20], [1.12, -1.22]], b: [[1.50, 0.95], [2.85, 0.90]] },
};
// What a stage direction does to the pose, when the direction is one the code can draw.
const ACT_POSE = { offshot: 'stand', corner: 'stand', vacuum: 'push', loom: 'hips', monocle: 'hips', martini: 'hold', eat: 'eat', mouthfull: 'eat', tray: 'tray', up: 'up', tv: 'point', grin: 'hips', insignia: 'shrug', drool: 'stand', tongue: 'tell', hearts: 'tell', bladecup: 'shrug', trapblade: 'shrug', table: 'think', hat: 'hips', dishwasher: 'point', rifle: 'ready', kitten: 'cuddle', list: 'cross', calling: 'call', bedsit: 'stand', peek: 'stand' };
const DRAWN = Object.keys(ACT_POSE);

const STYLES = {
  pen: { sw: 0.105, eyes: false, wob: 0.09 },
  marker: { sw: 0.165, eyes: true, wob: 0.07 },
  heads: { sw: 0.12, eyes: true, wob: 0.05 },
};

// ---- small props, all in the figure's own space (facing right), so they flip with it ----
const path = (d, extra) => '<path d="' + d + '"' + (extra ? ' ' + extra : '') + '/>';
function glass(x, y, s) { // y is the foot of the glass
  return path('M' + n1(x - 0.6 * s) + ' ' + n1(y) + ' L' + n1(x + 0.6 * s) + ' ' + n1(y) + ' M' + n1(x) + ' ' + n1(y) + ' L' + n1(x) + ' ' + n1(y - 1.15 * s)
    + ' M' + n1(x - 0.95 * s) + ' ' + n1(y - 2.2 * s) + ' L' + n1(x + 0.95 * s) + ' ' + n1(y - 2.2 * s) + ' L' + n1(x) + ' ' + n1(y - 1.15 * s) + ' Z', 'fill="' + PAPER + '"')
    + '<circle cx="' + n1(x + 0.18 * s) + '" cy="' + n1(y - 1.82 * s) + '" r="' + n1(0.17 * s) + '"/>'
    + path('M' + n1(x + 0.18 * s) + ' ' + n1(y - 1.82 * s) + ' L' + n1(x + 0.75 * s) + ' ' + n1(y - 2.75 * s));
}
function heart(x, y, s) {
  return path('M' + n1(x) + ' ' + n1(y + 0.9 * s) + ' C' + n1(x - 1.5 * s) + ' ' + n1(y - 0.1 * s) + ' ' + n1(x - 0.65 * s) + ' ' + n1(y - 1.05 * s) + ' ' + n1(x) + ' ' + n1(y - 0.3 * s)
    + ' C' + n1(x + 0.65 * s) + ' ' + n1(y - 1.05 * s) + ' ' + n1(x + 1.5 * s) + ' ' + n1(y - 0.1 * s) + ' ' + n1(x) + ' ' + n1(y + 0.9 * s) + ' Z', 'fill="' + PAPER + '"');
}
function star(x, y, s, fill) {
  let d = '';
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, R = i % 2 ? s * 0.42 : s; d += (i ? ' L' : 'M') + n1(x + R * Math.cos(a)) + ' ' + n1(y + R * Math.sin(a)); }
  return path(d + ' Z', 'fill="' + (fill || PAPER) + '"');
}
// A large pointed hat with a floppy brim, a band and a few stars, pulled down over the top of the hair at (x, y). Its point flops forward.
function wizardHat(x, y, r, sw) {
  const q = (u, v) => n1(x + u * r) + ' ' + n1(y + v * r);
  let g = '<ellipse cx="' + n1(x) + '" cy="' + n1(y) + '" rx="' + n1(2.1 * r) + '" ry="' + n1(0.4 * r) + '" fill="' + PAPER + '"/>';
  g += path('M' + q(-1.2, -0.08) + ' C' + q(-0.92, -1.4) + ' ' + q(-0.6, -2.5) + ' ' + q(-0.1, -3.3) + ' C' + q(0.12, -3.68) + ' ' + q(0.6, -4.0) + ' ' + q(1.35, -3.7)
    + ' C' + q(0.82, -3.56) + ' ' + q(0.62, -3.3) + ' ' + q(0.62, -2.9) + ' C' + q(0.76, -1.9) + ' ' + q(1.0, -1.0) + ' ' + q(1.2, -0.08) + ' Q' + q(0, 0.34) + ' ' + q(-1.2, -0.08) + ' Z', 'fill="' + PAPER + '"');
  g += path('M' + q(-1.09, -0.56) + ' Q' + q(0, -0.16) + ' ' + q(1.09, -0.56), 'stroke-width="' + n1(sw * 0.6) + '"');
  g += '<g stroke-width="' + n1(sw * 0.3) + '">' + star(x - 0.32 * r, y - 1.3 * r, 0.3 * r, INK) + star(x + 0.42 * r, y - 1.95 * r, 0.2 * r, INK) + star(x + 0.05 * r, y - 2.75 * r, 0.16 * r, INK) + '</g>';
  return g;
}
// A big rifle with a curved magazine, held in both hands across the body. (x, y) is the top of the grip; deg tilts the barrel (-45 = muzzle up and forward).
function rifle(x, y, s, deg, sw) {
  const q = (u, v) => n1(u * s) + ' ' + n1(v * s), ink = 'fill="' + INK + '"';
  const box = (u0, v0, u1, v1, extra) => path('M' + q(u0, v0) + ' L' + q(u1, v0) + ' L' + q(u1, v1) + ' L' + q(u0, v1) + ' Z', extra);
  let g = '<g transform="translate(' + n1(x) + ' ' + n1(y) + ') rotate(' + deg + ')" stroke-width="' + n1(sw * 0.5) + '">';
  g += path('M' + q(2.0, -0.22) + ' L' + q(3.1, -0.22), 'stroke-width="' + n1(sw * 1.0) + '"') + path('M' + q(1.05, -0.5) + ' L' + q(2.42, -0.5));
  g += path('M' + q(2.88, -0.22) + ' L' + q(2.88, -0.66), 'stroke-width="' + n1(sw * 0.7) + '"') + path('M' + q(0.85, -0.46) + ' L' + q(0.85, -0.6), 'stroke-width="' + n1(sw * 0.7) + '"');
  g += box(2.32, -0.54, 2.5, -0.16, ink) + box(3.02, -0.34, 3.15, -0.1, ink);
  g += path('M' + q(-0.85, -0.44) + ' L' + q(-1.6, -0.5) + ' L' + q(-1.6, 0.28) + ' L' + q(-0.85, 0.02) + ' Z', ink);
  g += box(-0.85, -0.46, 1.05, 0.02, ink);
  g += path('M' + q(-0.32, 0.02) + ' L' + q(0.06, 0.02) + ' L' + q(-0.1, 0.66) + ' L' + q(-0.48, 0.6) + ' Z', ink);
  g += path('M' + q(0.36, 0.02) + ' L' + q(0.9, 0.02) + ' Q' + q(1.05, 0.7) + ' ' + q(1.5, 1.12) + ' L' + q(1.02, 1.32) + ' Q' + q(0.5, 0.8) + ' ' + q(0.36, 0.02) + ' Z', ink);
  g += path('M' + q(0.06, 0.04) + ' Q' + q(0.2, 0.32) + ' ' + q(0.36, 0.04));
  g += box(1.05, -0.4, 2.0, -0.02, 'fill="' + PAPER + '"');
  return g + '</g>';
}
// A small kitten with very big ears, seen from the front and held against the chest. (x, y) is the middle of its face; the body and a thin curled tail hang below.
// It is drawn before the arms, so the arms close over it.
function kitten(x, y, s, sw) {
  const q = (u, v) => n1(x + u * s) + ' ' + n1(y + v * s), paper = 'fill="' + PAPER + '"', fine = 'stroke-width="' + n1(sw * 0.4) + '"';
  let g = '<g stroke-width="' + n1(sw * 0.6) + '">';
  g += path('M' + q(0.32, 1.02) + ' C' + q(0.98, 1.2) + ' ' + q(0.5, 1.78) + ' ' + q(0.86, 2.06) + ' Q' + q(1.1, 2.22) + ' ' + q(1.24, 1.94), 'stroke-width="' + n1(sw * 0.8) + '"');
  g += path('M' + q(-0.4, 0.32) + ' C' + q(-0.74, 0.7) + ' ' + q(-0.66, 1.05) + ' ' + q(-0.2, 1.12) + ' L' + q(0.24, 1.12) + ' C' + q(0.7, 1.05) + ' ' + q(0.74, 0.7) + ' ' + q(0.4, 0.32) + ' Z', paper);
  for (const d of [-1, 1]) {
    g += path('M' + q(d * 0.6, -0.08) + ' Q' + q(d * 1.22, -0.7) + ' ' + q(d * 0.96, -1.2) + ' Q' + q(d * 0.38, -1.04) + ' ' + q(d * 0.08, -0.46) + ' Z', paper);
    g += path('M' + q(d * 0.66, -0.46) + ' Q' + q(d * 0.86, -0.72) + ' ' + q(d * 0.84, -0.98), fine);
  }
  g += '<ellipse cx="' + n1(x) + '" cy="' + n1(y) + '" rx="' + n1(0.64 * s) + '" ry="' + n1(0.52 * s) + '" ' + paper + '/>';
  g += dots([[x - 0.27 * s, y - 0.05 * s], [x + 0.27 * s, y - 0.05 * s]], 0.115 * s);
  g += path('M' + q(-0.07, 0.17) + ' L' + q(0.07, 0.17) + ' L' + q(0, 0.27) + ' Z', 'fill="' + INK + '" ' + fine);
  g += path('M' + q(-0.36, 0.2) + ' L' + q(-0.7, 0.14) + ' M' + q(-0.36, 0.29) + ' L' + q(-0.66, 0.38) + ' M' + q(0.36, 0.2) + ' L' + q(0.7, 0.14) + ' M' + q(0.36, 0.29) + ' L' + q(0.66, 0.38), fine);
  return g + '</g>';
}
// A drop, point up.
function drop(x, y, s) {
  return path('M' + n1(x) + ' ' + n1(y - 1.7 * s) + ' C' + n1(x + 1.2 * s) + ' ' + n1(y - 0.2 * s) + ' ' + n1(x + 0.95 * s) + ' ' + n1(y + s) + ' ' + n1(x) + ' ' + n1(y + s)
    + ' C' + n1(x - 0.95 * s) + ' ' + n1(y + s) + ' ' + n1(x - 1.2 * s) + ' ' + n1(y - 0.2 * s) + ' ' + n1(x) + ' ' + n1(y - 1.7 * s) + ' Z', 'fill="' + INK + '" stroke="none"');
}
// A nasty blade held in the fist at (x, y), point down and tilted by deg: barbed back, dark wet tip, drops falling to a small pool at the feet (y = 0).
function blade(x, y, s, deg, sw) {
  const q = (u, v) => n1(u * s) + ' ' + n1(v * s);
  let g = '<g transform="translate(' + n1(x) + ' ' + n1(y) + ') rotate(' + deg + ')">';
  g += path('M' + q(-0.28, 0.44) + ' L' + q(-0.3, 0.86) + ' L' + q(-0.66, 1.04) + ' L' + q(-0.28, 1.16) + ' L' + q(-0.3, 1.56) + ' L' + q(-0.66, 1.74) + ' L' + q(-0.26, 1.86)
    + ' Q' + q(-0.22, 2.6) + ' ' + q(0.18, 3.3) + ' Q' + q(0.86, 2.2) + ' ' + q(0.38, 0.44) + ' Z', 'fill="' + PAPER + '"');
  g += path('M' + q(-0.26, 1.86) + ' Q' + q(-0.12, 1.62) + ' ' + q(0, 1.84) + ' Q' + q(0.12, 2.06) + ' ' + q(0.26, 1.76) + ' Q' + q(0.4, 1.5) + ' ' + q(0.577, 1.89)
    + ' Q' + q(0.554, 2.695) + ' ' + q(0.18, 3.3) + ' Q' + q(-0.22, 2.6) + ' ' + q(-0.26, 1.86) + ' Z', 'fill="' + INK + '"');
  g += path('M' + q(0.07, 0.7) + ' L' + q(0.12, 1.4), 'stroke-width="' + n1(sw * 0.36) + '"');
  g += path('M' + q(-0.8, 0.2) + ' Q' + q(-0.74, 0.4) + ' ' + q(-0.45, 0.4) + ' L' + q(0.45, 0.4) + ' Q' + q(0.74, 0.4) + ' ' + q(0.8, 0.2), 'stroke-width="' + n1(sw * 1.2) + '"');
  g += path('M' + q(0, -0.6) + ' L' + q(0, 0.32), 'stroke-width="' + n1(sw * 1.8) + '"');
  g += '<circle cx="0" cy="' + n1(-0.78 * s) + '" r="' + n1(0.19 * s) + '" fill="' + INK + '"/></g>';
  const t = deg * Math.PI / 180, tx = x + (0.18 * Math.cos(t) - 3.3 * Math.sin(t)) * s, ty = y + (0.18 * Math.sin(t) + 3.3 * Math.cos(t)) * s;
  g += drop(tx, ty + 0.45 * s, 0.17 * s) + drop(tx - 0.03 * s, ty + 1.15 * s, 0.13 * s);
  g += '<ellipse cx="' + n1(tx) + '" cy="' + n1(-0.03 * s) + '" rx="' + n1(0.52 * s) + '" ry="' + n1(0.1 * s) + '" fill="' + INK + '" stroke="none"/>' + dots([[tx + 0.78 * s, -0.06 * s], [tx - 0.72 * s, -0.02 * s]], 0.065 * s);
  return g;
}
// An ordinary sprung trap lying open on the palm: a steel ring of two jaws with their teeth standing up (the near row dark, the far row pale),
// a pan in the middle and a spring bar at each end. Centred at (x, y). A chain hangs to the floor (y = 0) from the forward spring, or the back one if side is -1.
function beartrap(x, y, s, sw, side) {
  const rx = 1.55 * s, ry = 0.5 * s, n = 6;
  const row = (sign, lift, fill) => {   // sign -1: far jaw (upper arc); +1: near jaw (lower arc)
    let d = '';
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI - Math.PI * (i + 0.06) / n, a1 = Math.PI - Math.PI * (i + 0.94) / n, am = Math.PI - Math.PI * (i + 0.5) / n;
      d += 'M' + n1(x + rx * Math.cos(a0)) + ' ' + n1(y + sign * ry * Math.sin(a0)) + ' L' + n1(x + rx * 0.97 * Math.cos(am)) + ' ' + n1(y + sign * ry * Math.sin(am) - lift) + ' L' + n1(x + rx * Math.cos(a1)) + ' ' + n1(y + sign * ry * Math.sin(a1)) + ' Z ';
    }
    return path(d.trim(), 'fill="' + fill + '"');
  };
  let g = path('M' + n1(x - rx - 0.62 * s) + ' ' + n1(y + 0.1 * s) + ' L' + n1(x - rx) + ' ' + n1(y) + ' M' + n1(x + rx) + ' ' + n1(y) + ' L' + n1(x + rx + 0.62 * s) + ' ' + n1(y + 0.1 * s), 'stroke-width="' + n1(sw * 1.5) + '"');
  g += '<ellipse cx="' + n1(x) + '" cy="' + n1(y) + '" rx="' + n1(rx) + '" ry="' + n1(ry) + '" fill="' + PAPER + '" stroke-width="' + n1(sw * 1.1) + '"/>';
  g += row(-1, 0.6 * s, PAPER);
  g += '<ellipse cx="' + n1(x) + '" cy="' + n1(y + 0.04 * s) + '" rx="' + n1(0.5 * s) + '" ry="' + n1(0.17 * s) + '" fill="' + PAPER + '"/>';
  g += row(1, 0.78 * s, INK);
  const d = side < 0 ? -1 : 1, cx = x + d * (rx + 0.62 * s), cy = y + 0.1 * s;
  g += path('M' + n1(cx) + ' ' + n1(cy) + ' C' + n1(cx + d * 0.55 * s) + ' ' + n1(cy * 0.72) + ' ' + n1(cx - d * 0.4 * s) + ' ' + n1(cy * 0.36) + ' ' + n1(cx + d * 0.15 * s) + ' ' + n1(-0.5 * s), 'stroke-dasharray="' + n1(s * 0.2) + ' ' + n1(s * 0.17) + '" stroke-width="' + n1(sw * 0.95) + '"');
  g += '<circle cx="' + n1(cx + d * 0.15 * s) + '" cy="' + n1(-0.27 * s) + '" r="' + n1(0.21 * s) + '"/>';
  return g;
}
// A patterned tea cup on its saucer, saucer centred at (x, y); side = which way the handle points (1 forward, -1 back). A wisp of steam.
function teacup(x, y, s, side, sw) {
  const X = (u) => n1(x + u * s * side), Y = (v) => n1(y + v * s), fine = 'stroke-width="' + n1(sw * 0.36) + '"';
  let g = '<ellipse cx="' + n1(x) + '" cy="' + n1(y) + '" rx="' + n1(1.02 * s) + '" ry="' + n1(0.17 * s) + '" fill="' + PAPER + '"/>';
  g += path('M' + X(0.62) + ' ' + Y(-0.94) + ' C' + X(1.32) + ' ' + Y(-1.02) + ' ' + X(1.26) + ' ' + Y(-0.24) + ' ' + X(0.5) + ' ' + Y(-0.36));
  g += path('M' + X(-0.72) + ' ' + Y(-1.1) + ' C' + X(-0.7) + ' ' + Y(-0.4) + ' ' + X(-0.5) + ' ' + Y(-0.1) + ' ' + X(-0.3) + ' ' + Y(-0.08) + ' L' + X(0.3) + ' ' + Y(-0.08)
    + ' C' + X(0.5) + ' ' + Y(-0.1) + ' ' + X(0.7) + ' ' + Y(-0.4) + ' ' + X(0.72) + ' ' + Y(-1.1) + ' Z', 'fill="' + PAPER + '"');
  g += '<ellipse cx="' + n1(x) + '" cy="' + Y(-1.1) + '" rx="' + n1(0.72 * s) + '" ry="' + n1(0.13 * s) + '" fill="' + PAPER + '"/>';
  let zig = 'M' + X(-0.66) + ' ' + Y(-0.6);
  for (let i = 1; i <= 8; i++) zig += ' L' + X(-0.66 + 1.32 * i / 8) + ' ' + Y(i % 2 ? -0.86 : -0.6);
  g += path(zig, fine) + path('M' + X(-0.6) + ' ' + Y(-0.5) + ' Q' + X(0) + ' ' + Y(-0.42) + ' ' + X(0.6) + ' ' + Y(-0.5), fine);
  g += dots([[x - 0.3 * s, y - 0.29 * s], [x, y - 0.26 * s], [x + 0.3 * s, y - 0.29 * s]], 0.07 * s);
  g += path('M' + X(-0.05) + ' ' + Y(-1.45) + ' q' + n1(0.3 * s) + ' ' + n1(-0.3 * s) + ' 0 ' + n1(-0.58 * s) + ' q' + n1(-0.3 * s) + ' ' + n1(-0.3 * s) + ' ' + n1(0.04 * s) + ' ' + n1(-0.6 * s), fine);
  return g;
}
function dots(pts, rr) { let s = ''; for (const p of pts) s += '<circle cx="' + n1(p[0]) + '" cy="' + n1(p[1]) + '" r="' + n1(rr) + '" fill="' + INK + '" stroke="none"/>'; return s; }

function propsFor(act, a) {
  const r = a.r, fh = a.fh, thin = 'stroke-width="' + n1(a.sw * 0.6) + '"';
  let s = '';
  if (act === 'martini') {
    s += '<g ' + thin + '>' + glass(fh[0] + r * 0.15, fh[1] - r * 0.05, r * 0.95) + glass(a.crownX, a.crownY, r * 0.95) + '</g>';
  } else if (act === 'eat') {
    const cx = fh[0] + r * 0.45, cy = fh[1] - r * 0.15, cr = r * 0.74;
    s += '<g ' + thin + '><circle cx="' + n1(cx) + '" cy="' + n1(cy) + '" r="' + n1(cr) + '" fill="' + PAPER + '"/>'
      + dots([[cx - cr * 0.35, cy - cr * 0.2], [cx + cr * 0.3, cy - cr * 0.35], [cx + cr * 0.1, cy + cr * 0.35], [cx - cr * 0.3, cy + cr * 0.4]], r * 0.09)
      + dots([[cx - r * 0.5, cy + r * 1.3], [cx + r * 0.2, cy + r * 1.9], [cx - r * 0.2, cy + r * 2.7]], r * 0.075) + '</g>';
  } else if (act === 'mouthfull') {
    const x = fh[0] + r * 0.75, y = fh[1] + r * 0.25, w = r * 1.05;
    s += '<g ' + thin + '>' + path('M' + n1(x - w) + ' ' + n1(y) + ' Q' + n1(x) + ' ' + n1(y - w * 1.35) + ' ' + n1(x + w) + ' ' + n1(y) + ' Z', 'fill="' + PAPER + '"')
      + path('M' + n1(x - w * 1.15) + ' ' + n1(y) + ' L' + n1(x + w * 1.15) + ' ' + n1(y) + ' M' + n1(x - w * 0.15) + ' ' + n1(y - w * 0.62) + ' l' + n1(w * 0.3) + ' 0')
      + dots([[x - r * 0.9, y + r * 0.9], [x - r * 0.3, y + r * 1.6]], r * 0.06) + '</g>';
  } else if (act === 'tray') {
    const y = fh[1] - r * 0.05, x0 = r * 1.0, x1 = r * 4.3;
    s += path('M' + n1(x0) + ' ' + n1(y - r * 0.18) + ' L' + n1(x0) + ' ' + n1(y) + ' L' + n1(x1) + ' ' + n1(y) + ' L' + n1(x1) + ' ' + n1(y - r * 0.18));
    s += '<g ' + thin + '>'
      + path('M' + n1(x0 + r * 0.35) + ' ' + n1(y - r * 0.12) + ' l0 ' + n1(-r * 1.1) + ' l' + n1(r * 0.7) + ' 0 l0 ' + n1(r * 1.1), 'fill="' + PAPER + '"')
      + path('M' + n1(x0 + r * 1.3) + ' ' + n1(y - r * 0.62) + ' q' + n1(r * 0.7) + ' ' + n1(r * 0.95) + ' ' + n1(r * 1.4) + ' 0 Z', 'fill="' + PAPER + '"')
      + '<circle cx="' + n1(x1 - r * 0.6) + '" cy="' + n1(y - r * 0.55) + '" r="' + n1(r * 0.42) + '" fill="' + PAPER + '"/>'
      + path('M' + n1(x1 - r * 0.6) + ' ' + n1(y - r * 0.97) + ' l' + n1(r * 0.12) + ' ' + n1(-r * 0.26)) + '</g>';
  } else if (act === 'bladecup') {
    s += '<g ' + thin + '>' + blade(fh[0], fh[1], r * 1.08, -24, a.sw) + teacup(a.bh[0] - r * 0.12, a.bh[1] - r * 0.14, r * 1.12, -1, a.sw) + '</g>';
  } else if (act === 'trapblade') {
    s += '<g ' + thin + '>' + blade(fh[0], fh[1], r * 1.08, -24, a.sw) + beartrap(a.bh[0] - r * 0.5, a.bh[1] - r * 0.6, r * 0.95, a.sw, -1) + '</g>';
  } else if (act === 'rifle') {
    s += rifle(r * 0.9, a.shY + r * 1.45, r * 1.15, -45, a.sw);   // both hands on it, across the body, muzzle up and well over anyone's head
  } else if (act === 'list') {
    s += path('M' + n1(fh[0] - r * 0.12) + ' ' + n1(fh[1] + r * 0.32) + ' L' + n1(fh[0] + r * 0.3) + ' ' + n1(fh[1] - r * 0.8), 'stroke-width="' + n1(a.sw * 0.8) + '"');   // the pen, its point up at the paper
  } else if (act === 'hat') {
    s += wizardHat(a.crownX, a.crownY + r * 0.22, r, a.sw);
  } else if (act === 'hearts') {
    s += '<g ' + thin + '>' + heart(r * 1.9, a.cy - r * 2.0, r * 0.5) + heart(r * 2.9, a.cy - r * 0.7, r * 0.38) + heart(-r * 2.0, a.cy - r * 2.4, r * 0.42) + heart(r * 0.6, a.cy - r * 3.5, r * 0.34) + '</g>';
  }
  return s;
}
// A chain of office, worn over the shoulders.
function insignia(r, shY, sw) {
  const thin = 'stroke-width="' + n1(sw * 0.75) + '"', py = shY + r * 1.95;
  return '<g ' + thin + '>'
    + path('M' + n1(-r * 0.95) + ' ' + n1(shY - r * 0.1) + ' Q' + n1(-r * 0.7) + ' ' + n1(py - r * 0.2) + ' 0 ' + n1(py - r * 0.35) + ' Q' + n1(r * 0.7) + ' ' + n1(py - r * 0.2) + ' ' + n1(r * 0.95) + ' ' + n1(shY - r * 0.1), 'stroke-dasharray="' + n1(r * 0.16) + ' ' + n1(r * 0.13) + '" stroke-width="' + n1(sw * 1.9) + '"')
    + '<circle cx="0" cy="' + n1(py + r * 0.3) + '" r="' + n1(r * 0.78) + '" fill="' + PAPER + '"/>' + star(0, py + r * 0.3, r * 0.52)
    + path('M' + n1(-r * 1.25) + ' ' + n1(shY - r * 0.05) + ' l' + n1(r * 0.6) + ' ' + n1(-r * 0.12) + ' M' + n1(-r * 1.2) + ' ' + n1(shY + r * 0.02) + ' l' + n1(-r * 0.1) + ' ' + n1(r * 0.4) + ' M' + n1(-r * 0.98) + ' ' + n1(shY + r * 0.0) + ' l' + n1(-r * 0.06) + ' ' + n1(r * 0.42)
      + ' M' + n1(r * 1.25) + ' ' + n1(shY - r * 0.05) + ' l' + n1(-r * 0.6) + ' ' + n1(-r * 0.12) + ' M' + n1(r * 1.2) + ' ' + n1(shY + r * 0.02) + ' l' + n1(r * 0.1) + ' ' + n1(r * 0.4) + ' M' + n1(r * 0.98) + ' ' + n1(shY + r * 0.0) + ' l' + n1(r * 0.06) + ' ' + n1(r * 0.42))
    + '</g>';
}

// A whole figure, facing right, feet at (0,0). r = head radius. act = a drawn stage direction, or ''.
function figureParts(who, pose, r, styleName, look, act) {
  const st = STYLES[styleName], c = CAST[who], sw = r * st.sw * 2 * (c.pen || 1);
  const rh = r * (c.head || 1), ak = c.arm || 1;   // a child has a smaller head and shorter arms and stride; for a grown-up both factors are 1
  const rand = mulberry32(hash(who + '/' + pose + '/' + styleName));
  const leg = r * 3.5 * c.tall, torso = r * 2.9 * c.tall;
  const hipY = -leg, neckY = hipY - torso, cy = neckY - rh, shY = neckY + r * 0.55 * ak;
  const amp = r * st.wob;
  let s = '';
  s += '<path d="' + limb([[0, neckY], [0, hipY]], rand, amp) + '"/>';
  s += '<path d="' + limb([[0, hipY], [-r * 0.95 * ak, 0]], rand, amp) + ' l' + n1(r * 0.75 * ak) + ' ' + n1(r * 0.05) + '"/>';
  s += '<path d="' + limb([[0, hipY], [r * 0.85 * ak, 0]], rand, amp) + ' l' + n1(r * 0.75 * ak) + ' ' + n1(r * 0.05) + '"/>';
  const p = POSES[pose] || POSES.stand;
  if (act === 'kitten') s += kitten(r * 1.55, shY + r * 0.95, r * 1.2, sw);   // behind the arms, so she is holding it
  for (const arm of [p.b, p.f]) s += '<path d="' + limb([[0, shY], [arm[0][0] * r * ak, shY + arm[0][1] * r * ak], [arm[1][0] * r * ak, shY + arm[1][1] * r * ak]], rand, amp) + '"/>';
  if (act === 'kitten') for (const u of [1.32, 1.8]) s += '<ellipse cx="' + n1(u * r) + '" cy="' + n1(shY + r * (1.75 + (u - 0.70) * 0.0645) - r * 0.05) + '" rx="' + n1(r * 0.17) + '" ry="' + n1(r * 0.13) + '" fill="' + PAPER + '" stroke-width="' + n1(sw * 0.6) + '"/>';   // its front paws, hooked over her arm
  if (act === 'insignia') s += insignia(r, shY, sw);
  const head = headParts(who, cy, rh, sw, st, rand, look, act);
  s += act === 'list' ? '<g transform="rotate(17 0 ' + n1(neckY) + ')">' + head + '</g>' : head;   // head bowed over the list
  const crownY = cy - rh * (who === 'bun' ? 2.62 : who === 'brush' ? 2.2 : 1.12), crownX = who === 'bun' ? -r * 0.22 : 0;
  s += propsFor(act, { r, cy, shY, sw, fh: [p.f[1][0] * r, shY + p.f[1][1] * r], bh: [p.b[1][0] * r, shY + p.b[1][1] * r], crownX, crownY });
  let top = c.head ? cy - rh * 1.75 : cy - r * 2.5;
  if (act === 'martini') top = crownY - r * 3.0;
  if (act === 'hearts') top = cy - r * 4.2;
  if (act === 'hat') top = crownY - r * 3.95;
  if (pose === 'up') top = Math.min(top, shY - r * 2.6 * ak);
  const tailTop = who === 'bun' ? Math.min(top, cy - r * 3.2) : top;   // her knot stands above the rest of her hair: the speech line stops short of it
  return { svg: s, top, sw, tailTop, pen: [p.f[1][0] * r + r * 0.3, shY + p.f[1][1] * r - r * 0.8], hand: [p.f[1][0] * r * ak, shY + p.f[1][1] * r * ak] };   // pen: where a pen in the front hand touches the paper
}
function headParts(who, cy, r, sw, st, rand, look, act) {
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.3, rr = r * (1 + (rand() - 0.5) * 0.05); pts.push([rr * Math.cos(a), cy + rr * Math.sin(a)]); }
  let s = '';
  if (act === 'mouthfull') s += '<circle cx="' + n1(r * 0.78) + '" cy="' + n1(cy + r * 0.40) + '" r="' + n1(r * 0.58) + '" fill="' + PAPER + '"/>';
  s += '<path d="' + spline(pts, true) + '" fill="' + PAPER + '"/>';
  s += HAIR[who](cy, r, sw, rand);
  if (st.eyes) {
    const out = look === 'out';
    const ex = out ? -r * 0.24 : r * 0.22, gap = r * 0.48, ey = cy + (who === 'brush' ? r * 0.10 : r * 0.02) + (out ? r * 0.06 : 0);
    s += '<circle cx="' + n1(ex) + '" cy="' + n1(ey) + '" r="' + n1(r * 0.105) + '" fill="' + INK + '" stroke="none"/>';
    s += '<circle cx="' + n1(ex + gap) + '" cy="' + n1(ey) + '" r="' + n1(r * 0.105) + '" fill="' + INK + '" stroke="none"/>';
  }
  // mouths: only when a direction calls for one
  const mx = r * 0.36, my = cy + r * 0.40, thin = 'stroke-width="' + n1(sw * 0.62) + '"';
  if (act === 'grin') {
    s += '<g ' + thin + '>' + path('M' + n1(mx - r * 0.70) + ' ' + n1(my - r * 0.20) + ' Q' + n1(mx + r * 0.0) + ' ' + n1(my + r * 0.85) + ' ' + n1(mx + r * 0.58) + ' ' + n1(my - r * 0.30) + ' Z', 'fill="' + PAPER + '"')
      + path('M' + n1(mx - r * 0.5) + ' ' + n1(my + r * 0.1) + ' L' + n1(mx + r * 0.42) + ' ' + n1(my + r * 0.03)) + '</g>';
  } else if (act === 'tongue') {
    s += '<g ' + thin + '>' + path('M' + n1(mx - r * 0.45) + ' ' + n1(my - r * 0.02) + ' L' + n1(mx + r * 0.5) + ' ' + n1(my - r * 0.08))
      + path('M' + n1(mx - r * 0.12) + ' ' + n1(my - r * 0.03) + ' q' + n1(-r * 0.06) + ' ' + n1(r * 0.85) + ' ' + n1(r * 0.26) + ' ' + n1(r * 0.85) + ' q' + n1(r * 0.3) + ' 0 ' + n1(r * 0.24) + ' ' + n1(-r * 0.88), 'fill="' + PAPER + '"')
      + path('M' + n1(mx + r * 0.14) + ' ' + n1(my + r * 0.08) + ' l0 ' + n1(r * 0.45)) + '</g>';
  } else if (act === 'drool') {
    const dx = mx + r * 0.3, dy = my + r * 0.14;
    s += '<g ' + thin + '>' + path('M' + n1(mx - r * 0.3) + ' ' + n1(my) + ' q' + n1(r * 0.3) + ' ' + n1(r * 0.26) + ' ' + n1(r * 0.62) + ' 0')
      + path('M' + n1(dx) + ' ' + n1(dy) + ' l0 ' + n1(r * 0.8) + ' m0 ' + n1(r * 0.3) + ' q' + n1(-r * 0.36) + ' ' + n1(r * 0.62) + ' 0 ' + n1(r * 0.78) + ' q' + n1(r * 0.36) + ' ' + n1(-r * 0.16) + ' 0 ' + n1(-r * 0.78), 'fill="' + PAPER + '"') + '</g>';
  } else if (act === 'mouthfull') {
    s += dots([[r * 1.25, cy + r * 0.95], [r * 1.0, cy + r * 1.35]], r * 0.06);
  } else if (act === 'monocle') {
    const lx = r * 0.42, ly = cy - r * 0.10, lr = r * 0.46;
    s += '<circle cx="' + n1(lx) + '" cy="' + n1(ly) + '" r="' + n1(lr) + '" fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"/>'
      + '<g ' + thin + '>' + path('M' + n1(lx - lr * 0.45) + ' ' + n1(ly + lr * 0.05) + ' q' + n1(lr * 0.1) + ' ' + n1(-lr * 0.5) + ' ' + n1(lr * 0.55) + ' ' + n1(-lr * 0.5))
      + path('M' + n1(lx + lr * 0.35) + ' ' + n1(ly + lr * 0.94) + ' C' + n1(lx + r * 0.75) + ' ' + n1(cy + r * 1.5) + ' ' + n1(r * 0.85) + ' ' + n1(cy + r * 2.45) + ' ' + n1(r * 0.04) + ' ' + n1(cy + r * 2.85)) + '</g>';
  }
  return s;
}
// Head and shoulders only.
function bustParts(who, r, look, act) {
  const st = STYLES.heads, sw = r * st.sw * 2, rand = mulberry32(hash(who + '/bust'));
  const cy = -r * 1.95;
  let s = '<path d="' + spline([[-r * 1.55, 0], [-r * 1.05, -r * 0.55], [0, -r * 0.78], [r * 1.05, -r * 0.55], [r * 1.55, 0]], false) + '"/>';
  s += '<path d="M0 ' + n1(-r * 0.95) + ' L0 ' + n1(-r * 0.78) + '"/>';
  const mouthAct = ['grin', 'tongue', 'drool', 'mouthfull'].includes(act) ? act : '';
  s += headParts(who, cy, r, sw, st, rand, look, mouthAct);
  if (!mouthAct) s += '<path d="M' + n1(r * 0.28) + ' ' + n1(cy + r * 0.50) + ' q' + n1(r * 0.2) + ' ' + n1(r * 0.07) + ' ' + n1(r * 0.4) + ' 0" stroke-width="' + n1(sw * 0.6) + '"/>';
  return { svg: s, sw };
}
const G = (inner, x, y, face, sw, k) => '<g transform="translate(' + n1(x) + ' ' + n1(y) + ') scale(' + (k && k !== 1 ? (face < 0 ? -k : k) + ' ' + k : (face < 0 ? -1 : 1) + ' 1') + ')" stroke-width="' + n1(sw) + '">' + inner + '</g>';   // k: drawn larger than life
const SVG_ATTRS = 'fill="none" stroke="' + INK + '" stroke-linecap="round" stroke-linejoin="round"';

// ---- things that stand in the panel rather than on a person ----
// A sheet of paper pinned up, in handwriting: a heading, a rule, and the entries, one of them being struck out.
// (tipX, y) is the point of the pen, which sits at the end of the struck entry; side is the way the writer faces (-1: the sheet lies to the left of the pen).
// Entries come from the strip's "List:" line. Without one, the other entries are scribbles: no names are invented.
function listSvg(tipX, y, side, list, sw, seed, W) {
  const fs = 10, lh = fs * 1.2, pad = fs * 0.8, rand = mulberry32(hash('list' + seed)), struck = list.struck || '';   // fs: the lettering, in the same units as the page's pixels on a phone
  let rows = (list.items || []).slice();
  let ks = rows.findIndex((t) => t.toLowerCase() === struck.toLowerCase());
  if (!rows.length) { rows = [null, struck, null, null]; ks = 1; } else if (ks < 0) { rows.unshift(struck); ks = 0; }
  const w = (t) => t.length * fs * 0.46, est = w(struck);
  const wide = Math.max(fs * 7, fs + Math.max.apply(null, rows.map((t) => t ? w(t) : 0)));   // room for the words, whatever serif the reader's device has
  const longest = Math.max.apply(null, rows.map((t) => t ? w(t) : 0));
  const left = side < 0 ? tipX - fs * 0.6 - longest : tipX + 4;   // the pen stands clear of the longest entry, so her hand never sits on a name
  const x0 = Math.max(4, side < 0 ? left - pad : tipX - fs * 1.6), x1 = Math.min(W - 4, Math.max(left + wide + pad, tipX + fs * 1.6));
  const lines = []; let cur = '';
  for (const word of (list.title || '').split(/\s+/).filter(Boolean)) { if (cur && (cur + ' ' + word).length * fs * 0.5 > wide) { lines.push(cur); cur = word; } else cur = cur ? cur + ' ' + word : word; }
  if (cur) lines.push(cur);
  const yb = y + fs * 0.22, rowY = (k) => yb + (k - ks) * lh, rule = rowY(0) - lh - fs * 0.08, t0 = rule - fs * 0.55 - (lines.length - 1) * lh, top = t0 - fs * 1.55, bottom = rowY(rows.length - 1) + fs * 0.95;
  const text = (yy, t) => '<text x="' + n1(left) + '" y="' + n1(yy) + '" font-size="' + fs + '" font-style="italic" fill="' + INK + '" stroke="none">' + esc(t) + '</text>';
  const scribble = (yy, len) => { let d = 'M' + n1(left) + ' ' + n1(yy); for (let u = 0; u < len; u += 7) d += ' q' + n1(1.8 + rand() * 1.4) + ' ' + n1(-2.6 - rand() * 2.2) + ' 3.5 0 t3.5 0'; return path(d, 'stroke="' + QUIET + '" stroke-width="' + n1(sw * 0.42) + '"'); };
  let g = '<g transform="rotate(' + (side < 0 ? -1.2 : 1.2) + ' ' + n1(tipX) + ' ' + n1(y) + ')">';
  g += '<rect x="' + n1(x0) + '" y="' + n1(top) + '" width="' + n1(x1 - x0) + '" height="' + n1(bottom - top) + '" rx="2" fill="' + PAPER + '" stroke-width="' + n1(sw * 0.6) + '"/>';
  g += '<circle cx="' + n1((x0 + x1) / 2) + '" cy="' + n1(top + fs * 0.4) + '" r="' + n1(fs * 0.15) + '" fill="' + INK + '" stroke="none"/>';
  lines.forEach((t, i) => { g += text(t0 + i * lh, t); });
  g += path('M' + n1(left) + ' ' + n1(rule) + ' L' + n1(left + wide) + ' ' + n1(rule + 0.5), 'stroke-width="' + n1(sw * 0.4) + '"');
  rows.forEach((t, k) => { g += t ? text(rowY(k), t) : scribble(rowY(k) - 3, wide * [0.62, 0.8, 0.5, 0.7][k % 4]); });
  g += '</g>';
  const from = side < 0 ? left - 4 : left + est + 6;   // the stroke through the name: from its far end to the pen
  g += path('M' + n1(from) + ' ' + n1(y + 0.9) + ' Q' + n1((from + tipX) / 2) + ' ' + n1(y - 0.5) + ' ' + n1(tipX) + ' ' + n1(y), 'stroke-width="' + n1(sw * 0.45) + '"');
  return g;
}
// Someone has just left the frame at speed: a few streaks and a puff of dust at the edge they went off. x is that edge; side is the way they went (-1 = off to the left).
function goneSvg(x, side, ground, sw) {
  const q = (u, v) => n1(x - side * u) + ' ' + n1(ground - v), thin = 'stroke-width="' + n1(sw * 0.5) + '"';
  let g = '';
  for (const [u0, u1, v] of [[6, 44, 96], [0, 58, 78], [10, 40, 60], [2, 30, 42]]) g += path('M' + q(u0, v) + ' L' + q(u1, v), thin);
  g += path('M' + q(10, 4) + ' q' + n1(-side * 4) + ' -9 ' + n1(-side * 11) + ' -3 q' + n1(-side * 6) + ' -10 ' + n1(-side * 13) + ' -1 q' + n1(-side * 7) + ' -5 ' + n1(-side * 10) + ' 4', thin);
  return g;
}
function clockSvg(x, y, R, sw) {
  let s = '<g stroke-width="' + n1(sw * 0.7) + '"><circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(R) + '" fill="' + PAPER + '"/>';
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s += path('M' + n1(x + R * 0.82 * Math.sin(a)) + ' ' + n1(y - R * 0.82 * Math.cos(a)) + ' L' + n1(x + R * 0.95 * Math.sin(a)) + ' ' + n1(y - R * 0.95 * Math.cos(a))); }
  const h = (11 + 35 / 60) * Math.PI / 6, m = 35 * Math.PI / 30;
  return s + path('M' + n1(x) + ' ' + n1(y) + ' L' + n1(x + R * 0.48 * Math.sin(h)) + ' ' + n1(y - R * 0.48 * Math.cos(h)) + ' M' + n1(x) + ' ' + n1(y) + ' L' + n1(x + R * 0.72 * Math.sin(m)) + ' ' + n1(y - R * 0.72 * Math.cos(m))) + '</g>';
}
function tvSvg(x, ground, sw) {
  const w = 40, h = 29, y = ground - 30 - h;
  let s = '<g stroke-width="' + n1(sw * 0.85) + '">';
  s += path('M' + n1(x - 13) + ' ' + n1(ground) + ' L' + n1(x - 8) + ' ' + n1(ground - 30) + ' M' + n1(x + 13) + ' ' + n1(ground) + ' L' + n1(x + 8) + ' ' + n1(ground - 30) + ' M' + n1(x - 15) + ' ' + n1(ground - 30) + ' L' + n1(x + 15) + ' ' + n1(ground - 30));
  s += '<rect x="' + n1(x - w / 2) + '" y="' + n1(y) + '" width="' + w + '" height="' + h + '" rx="5" fill="' + PAPER + '"/>';
  s += '<rect x="' + n1(x - w / 2 + 4) + '" y="' + n1(y + 4) + '" width="' + (w - 15) + '" height="' + (h - 8) + '" rx="3" stroke-width="' + n1(sw * 0.6) + '"/>';
  s += dots([[x + w / 2 - 6, y + 9], [x + w / 2 - 6, y + 17]], 1.5);
  s += path('M' + n1(x - 3) + ' ' + n1(y) + ' L' + n1(x - 12) + ' ' + n1(y - 13) + ' M' + n1(x + 3) + ' ' + n1(y) + ' L' + n1(x + 11) + ' ' + n1(y - 12));
  // a small, dim sun on the screen
  const sx = x - w / 2 + 4 + (w - 15) / 2, sy = y + h / 2;
  s += '<g stroke-width="' + n1(sw * 0.45) + '" stroke="' + QUIET + '"><circle cx="' + n1(sx) + '" cy="' + n1(sy) + '" r="3.4"/>';
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; s += path('M' + n1(sx + 5 * Math.cos(a)) + ' ' + n1(sy + 5 * Math.sin(a)) + ' L' + n1(sx + 7 * Math.cos(a)) + ' ' + n1(sy + 7 * Math.sin(a))); }
  return s + '</g></g>';
}

// A corner of the periodic table pinned to the wall: gold and mercury side by side, gold in the highlighter yellow. (x, y) is the chart's top left.
function tableSvg(x, y, sw) {
  const w = 84, h = 54, tw = 27, th = 32, tx = x + 15, ty = y + 11, faint = '#a3a096';
  let s = '<g stroke-width="' + n1(sw * 0.6) + '"><rect x="' + n1(x) + '" y="' + n1(y) + '" width="' + w + '" height="' + h + '" rx="2" fill="' + PAPER + '"/>';
  s += '<g stroke="' + faint + '" stroke-width="' + n1(sw * 0.36) + '">' + path('M' + n1(x) + ' ' + n1(ty) + ' L' + n1(x + w) + ' ' + n1(ty) + ' M' + n1(x) + ' ' + n1(ty + th) + ' L' + n1(x + w) + ' ' + n1(ty + th)
    + ' M' + n1(tx) + ' ' + n1(y) + ' L' + n1(tx) + ' ' + n1(y + h) + ' M' + n1(tx + tw) + ' ' + n1(y) + ' L' + n1(tx + tw) + ' ' + n1(y + h) + ' M' + n1(tx + 2 * tw) + ' ' + n1(y) + ' L' + n1(tx + 2 * tw) + ' ' + n1(y + h)) + '</g>';
  s += '<rect x="' + n1(tx) + '" y="' + n1(ty) + '" width="' + tw + '" height="' + th + '" fill="' + MARK + '"/><rect x="' + n1(tx + tw) + '" y="' + n1(ty) + '" width="' + tw + '" height="' + th + '" fill="' + PAPER + '"/></g>';
  const t = (cx, top, big, small) => '<text x="' + n1(cx) + '" y="' + n1(top + 9.5) + '" font-size="7" text-anchor="middle" fill="' + INK + '" stroke="none">' + small + '</text>'
    + '<text x="' + n1(cx) + '" y="' + n1(top + 25) + '" font-size="15" text-anchor="middle" fill="' + INK + '" stroke="none">' + big + '</text>';
  return s + t(tx + tw / 2, ty, 'Au', '79') + t(tx + tw * 1.5, ty, 'Hg', '80');
}

// A plain dishwasher on the floor, centred at x: no arms, no legs. It just sits there being told what it may have.
// A big Labrador, side on and facing right: a long deep body on sturdy legs, a broad head with a blunt square muzzle, a drop ear, a thick tail that wags, a tongue out.
// mode: 'stand'; 'go' (turned to leave, a front paw lifted); 'bounce' (up on the hind legs with excitement); 'run' (flat out, off the ground).
// r here is the dog's own unit (the caller passes a scaled one). headX: where the head is, for the speech line.
function dogParts(mode, r, styleName, talking) {
  const st = STYLES[styleName], sw = 14.5 * st.sw * 2, rand = mulberry32(hash('dog/' + mode + '/' + styleName)), amp = r * st.wob * 0.4;
  const run = mode === 'run', bounce = mode === 'bounce', up = run ? 0.3 : 0, p = (x, y) => [x * r, -(y + up) * r];
  const thin = 'stroke-width="' + n1(sw * 0.55) + '"', mid = 'stroke-width="' + n1(sw * 0.75) + '"';
  const shape = (pts, extra) => '<path d="' + spline(pts.map((q) => p(q[0], q[1])), true) + '" fill="' + PAPER + '"' + (extra ? ' ' + extra : '') + '/>';
  const leg = (pts) => path(limb(pts.map((q) => p(q[0], q[1])), rand, amp)), paw = (x) => path('M' + P([x * r, 0]) + ' l' + n1(r * 0.30) + ' 0');
  let s = '';
  if (run) s += leg([[-1.30, 1.55], [-2.05, 1.05], [-2.65, 0.85]]) + leg([[-1.02, 1.48], [-1.75, 0.80], [-2.25, 0.45]]) + leg([[1.05, 1.45], [1.90, 1.05], [2.50, 1.15]]) + leg([[1.32, 1.48], [2.05, 0.75], [2.70, 0.70]]);
  else {
    s += leg([[-1.30, 1.50], [-1.58, 0.80], [-1.42, 0]]) + paw(-1.42) + leg([[-1.02, 1.45], [-1.22, 0.80], [-1.04, 0]]) + paw(-1.04);   // hind legs, bent at the hock
    if (bounce) s += leg([[1.05, 1.40], [1.48, 0.92], [1.38, 0.50]]) + leg([[1.32, 1.45], [1.80, 1.08], [1.80, 0.64]]);   // front paws in the air
    else if (mode === 'go') s += leg([[1.05, 1.40], [1.02, 0]]) + paw(1.02) + leg([[1.32, 1.45], [1.78, 1.00], [1.66, 0.52]]);   // one paw lifted, about to be off
    else s += leg([[1.05, 1.40], [1.02, 0]]) + paw(1.02) + leg([[1.32, 1.45], [1.38, 0]]) + paw(1.38);
  }
  // the thick tail, carried high (streaming out behind at a run), and its wag
  s += shape(run ? [[-1.55, 2.12], [-2.20, 2.32], [-2.85, 2.26], [-2.20, 2.06], [-1.62, 1.80]] : [[-1.55, 2.12], [-2.10, 2.55], [-2.62, 2.80], [-2.22, 2.30], [-1.62, 1.78]]);
  if (!run) for (const [a, c, e] of [[[-2.22, 3.12], [-2.62, 3.20], [-2.90, 3.00]], [[-2.98, 2.62], [-2.86, 2.34], [-2.56, 2.22]]])
    s += '<path d="M' + P(p(a[0], a[1])) + ' Q' + P(p(c[0], c[1])) + ' ' + P(p(e[0], e[1])) + '" ' + thin + '/>';
  // body and neck in one piece: level back, deep chest, the neck rising to the head
  s += shape([[-1.62, 2.05], [-1.20, 2.42], [0, 2.40], [0.95, 2.55], [1.55, 3.05], [1.95, 2.55], [1.60, 1.80], [1.35, 1.30], [0.50, 1.25], [-0.40, 1.36], [-1.10, 1.42], [-1.60, 1.62]]);
  // the head: tongue, jaw, muzzle, skull, nose, eye, ear
  s += '<path d="M' + P(p(2.60, 2.60)) + ' Q' + P(p(2.56, 2.14)) + ' ' + P(p(2.76, 2.12)) + ' Q' + P(p(2.92, 2.16)) + ' ' + P(p(2.86, 2.62)) + '" fill="' + PAPER + '" ' + thin + '/>';
  if (talking) s += '<path d="M' + P(p(2.40, 2.52)) + ' L' + P(p(2.98, 2.34)) + '" ' + mid + '/>';   // the jaw dropped: mouth open
  s += shape([[2.36, 3.16], [2.98, 3.04], [3.10, 2.68], [2.44, 2.56]]);
  const h = p(1.98, 2.92), nose = p(3.06, 2.96), eye = p(2.14, 3.06);
  s += '<circle cx="' + n1(h[0]) + '" cy="' + n1(h[1]) + '" r="' + n1(r * 0.52) + '" fill="' + PAPER + '"/>';
  s += '<circle cx="' + n1(nose[0]) + '" cy="' + n1(nose[1]) + '" r="' + n1(r * 0.11) + '" fill="' + INK + '" stroke="none"/><circle cx="' + n1(eye[0]) + '" cy="' + n1(eye[1]) + '" r="' + n1(r * 0.065) + '" fill="' + INK + '" stroke="none"/>';
  s += shape([[1.56, 3.34], [1.98, 3.44], [1.98, 3.00], [1.72, 2.40], [1.48, 2.80]], mid);   // the ear, hanging
  if (bounce) s = '<g transform="rotate(-17 ' + n1(-1.25 * r) + ' 0)">' + s + '</g>' + path('M' + n1(r * 0.95) + ' -1.5 q' + n1(r * 0.3) + ' -3.2 ' + n1(r * 0.6) + ' 0', thin) + path('M' + n1(r * 1.80) + ' -1.5 q' + n1(r * 0.25) + ' -2.8 ' + n1(r * 0.5) + ' 0', thin);   // and the little hops under the paws
  const top = -(bounce ? 4.55 : run ? 2.80 : 3.60) * r;
  return { svg: s, top, sw, tailTop: top, pen: [0, 0], hand: [0, 0], headX: (bounce ? 0.98 : 1.98) * r };
}
// The streaks and dust behind something low that has just shot off. (x, ground): where it now is; side: the way it went.
function dashSvg(x, side, ground, sw) {
  const q = (u, v) => n1(x - side * u) + ' ' + n1(ground - v), thin = 'stroke-width="' + n1(sw * 0.5) + '"';
  let g = '';
  for (const [u0, u1, v] of [[62, 92, 42], [58, 110, 28], [64, 90, 14]]) g += path('M' + q(u0, v) + ' L' + q(u1, v), thin);
  return g + path('M' + q(60, 3) + ' q' + n1(-side * 4) + ' -8 ' + n1(-side * 10) + ' -3 q' + n1(-side * 5) + ' -9 ' + n1(-side * 12) + ' -1 q' + n1(-side * 6) + ' -5 ' + n1(-side * 9) + ' 3', thin);
}

// A plain upright vacuum cleaner: a head on the floor, a stick with a bag on it, a loop to hold, and a flex trailing away.
// (x, ground) is the middle of the head. grip: where the hands hold the top of the stick while it is in use; without it, it stands upright.
// side: the way the flex trails off (-1 left, 1 right).
function vacuumSvg(x, ground, sw, side, grip) {
  const foot = [x, ground - 6], top = grip || [x, ground - 50];
  const dx = top[0] - foot[0], dy = top[1] - foot[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, px = -uy, py = ux;
  const at = (t, o) => [foot[0] + ux * L * t + px * o, foot[1] + uy * L * t + py * o];
  let s = '<g stroke-width="' + n1(sw * 0.75) + '">';
  const flex = [at(0.16, -side * 5.5), [x + side * 16, ground - 9], [x + side * 23, ground - 2], [x + side * 31, ground - 6], [x + side * 44, ground - 2.5]];
  s += '<path d="' + spline(flex, false) + '" stroke-width="' + n1(sw * 0.5) + '"/>';
  s += path('M' + P(foot) + ' L' + P(top));
  s += '<path d="' + spline([at(0.12, 5.5), at(0.12, -5.5), at(0.56, -6.5), at(0.62, 0), at(0.56, 6.5)], true) + '" fill="' + PAPER + '"/>';
  s += path('M' + P(at(0.24, -5.6)) + ' L' + P(at(0.24, 5.6)), 'stroke-width="' + n1(sw * 0.45) + '"');
  if (!grip) s += '<ellipse cx="' + n1(top[0]) + '" cy="' + n1(top[1] - 3) + '" rx="2.8" ry="3.6" fill="' + PAPER + '"/>';
  s += '<rect x="' + n1(x - 13) + '" y="' + n1(ground - 7.5) + '" width="26" height="7.5" rx="3" fill="' + PAPER + '"/>';
  return s + '</g>';
}

function dishwasherSvg(x, ground, sw) {
  const w = 46, h = 56, L = x - w / 2, T = ground - h;
  const line = (pts, extra) => path('M' + pts.map((p) => n1(p[0]) + ' ' + n1(p[1])).join(' L'), extra);
  let s = '<g stroke-width="' + n1(sw * 0.8) + '">';
  s += '<rect x="' + n1(L) + '" y="' + n1(T) + '" width="' + w + '" height="' + h + '" rx="3" fill="' + PAPER + '"/>';
  s += line([[L, T + 10], [L + w, T + 10]], 'stroke-width="' + n1(sw * 0.5) + '"') + line([[L, ground - 6], [L + w, ground - 6]], 'stroke-width="' + n1(sw * 0.5) + '"');
  s += '<rect x="' + n1(L + 5) + '" y="' + n1(T + 3.2) + '" width="13" height="4" rx="1" stroke-width="' + n1(sw * 0.45) + '"/>' + dots([[L + w - 7, T + 5.2], [L + w - 13, T + 5.2]], 1.3);
  s += line([[L + 9, T + 17], [L + w - 9, T + 17]], 'stroke-width="' + n1(sw * 1.15) + '"');
  return s + '</g>';
}

// A fireplace against the back wall with the fire lit: a low surround in quiet grey so it sits behind the people.
// The flames are the one thing besides the mark that uses the highlighter yellow.
function fireSvg(x, ground, sw) {
  const w = 96, jamb = 13, open = 38, lintel = 12, L = x - w / 2, R = x + w / 2, top = ground - open - lintel;
  const oL = L + jamb, oR = R - jamb, oT = ground - open, fx = oR - 22, fy = ground - 3, k = 0.82;
  const c = (dx, dy) => n1(fx + dx * k) + ' ' + n1(fy + dy * k);
  let s = '<g stroke="#a3a096" stroke-width="' + n1(sw * 0.5) + '">';
  s += path('M' + n1(L) + ' ' + n1(ground) + ' L' + n1(L) + ' ' + n1(top) + ' L' + n1(R) + ' ' + n1(top) + ' L' + n1(R) + ' ' + n1(ground), 'fill="' + PAPER + '"');
  s += '<rect x="' + n1(L - 6) + '" y="' + n1(top - 6) + '" width="' + (w + 12) + '" height="6" rx="1.5" fill="' + PAPER + '"/>';
  s += path('M' + n1(oL) + ' ' + n1(ground) + ' L' + n1(oL) + ' ' + n1(oT + 9) + ' Q' + n1(oL) + ' ' + n1(oT) + ' ' + n1(oL + 9) + ' ' + n1(oT) + ' L' + n1(oR - 9) + ' ' + n1(oT) + ' Q' + n1(oR) + ' ' + n1(oT) + ' ' + n1(oR) + ' ' + n1(oT + 9) + ' L' + n1(oR) + ' ' + n1(ground));
  s += path('M' + n1(L - 8) + ' ' + n1(ground) + ' L' + n1(R + 8) + ' ' + n1(ground)) + '</g>';
  s += '<g stroke-width="' + n1(sw * 0.5) + '">';
  s += path('M' + c(-15, 0) + ' C' + c(-20, -12) + ' ' + c(-11, -16) + ' ' + c(-12, -27) + ' C' + c(-6, -22) + ' ' + c(-5, -18) + ' ' + c(-3, -14) + ' C' + c(-4, -24) + ' ' + c(2, -30) + ' ' + c(1, -38)
    + ' C' + c(8, -30) + ' ' + c(9, -22) + ' ' + c(7, -15) + ' C' + c(10, -19) + ' ' + c(13, -22) + ' ' + c(12, -28) + ' C' + c(19, -18) + ' ' + c(19, -8) + ' ' + c(15, 0) + ' Z', 'fill="' + MARK + '"');
  s += path('M' + c(-5, -3) + ' C' + c(-7, -9) + ' ' + c(-1, -12) + ' ' + c(1, -19) + ' C' + c(5, -13) + ' ' + c(7, -9) + ' ' + c(5, -3), 'stroke-width="' + n1(sw * 0.36) + '"');
  s += path('M' + c(-18, -1) + ' L' + c(16, -6), 'stroke-width="' + n1(sw * 1.3) + '"') + path('M' + c(-15, -6) + ' L' + c(19, -1), 'stroke-width="' + n1(sw * 1.3) + '"');
  return s + '</g>';
}

// A conker on its string: dark nut with its pale patch, a knot underneath, the string trailing up behind it as it falls.
function conkerSvg(x, y, R, sw, rand) {
  const len = R * (3.6 + rand() * 2.2), sway = (rand() - 0.35) * R * 1.6;
  let s = path('M' + n1(x) + ' ' + n1(y - R * 0.7) + ' c' + n1(sway) + ' ' + n1(-len * 0.35) + ' ' + n1(-sway * 0.8) + ' ' + n1(-len * 0.7) + ' ' + n1(sway * 0.5) + ' ' + n1(-len), 'stroke-width="' + n1(sw * 0.45) + '"');
  s += '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(R) + '" fill="' + INK + '" stroke-width="' + n1(sw * 0.4) + '"/>';
  s += '<ellipse cx="' + n1(x - R * 0.22) + '" cy="' + n1(y - R * 0.42) + '" rx="' + n1(R * 0.5) + '" ry="' + n1(R * 0.3) + '" fill="' + PAPER + '" stroke="none" transform="rotate(-18 ' + n1(x) + ' ' + n1(y) + ')"/>';
  s += path('M' + n1(x) + ' ' + n1(y + R) + ' l' + n1(R * 0.18) + ' ' + n1(R * 0.62), 'stroke-width="' + n1(sw * 0.45) + '"') + dots([[x + R * 0.05, y + R * 1.12]], R * 0.2);
  return s;
}
// A fall of them across the whole panel, kept clear of the people (keep = boxes [x0, y0, x1, y1]).
function conkerRain(W, H, ground, keep, sw, seed) {
  const rand = mulberry32(hash('conkers/' + seed)), placed = [];
  let s = '';
  for (let tries = 0; tries < 400 && placed.length < 17; tries++) {
    const x = 12 + rand() * (W - 24), y = 10 + rand() * (ground - 22);
    if (keep.some((k) => x > k[0] && x < k[2] && y > k[1] && y < k[3])) continue;
    if (placed.some((q) => Math.abs(q[0] - x) < 26 && Math.abs(q[1] - y) < 30)) continue;
    placed.push([x, y]);
    s += conkerSvg(x, y, 4.4 + rand() * 1.3, sw, rand);
  }
  return s;
}

// A sun in the sky: lit with rays, or turned down.
function sunSvg(x, y, R, sw, lit) {
  let s = '<g stroke-width="' + n1(sw * 0.7) + '"><circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(R) + '" fill="' + (lit ? PAPER : '#b3b0a6') + '"/>';
  if (lit) for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + 0.2; s += path('M' + n1(x + R * 1.35 * Math.cos(a)) + ' ' + n1(y + R * 1.35 * Math.sin(a)) + ' L' + n1(x + R * 1.9 * Math.cos(a)) + ' ' + n1(y + R * 1.9 * Math.sin(a))); }
  return s + '</g>';
}

// ---- strips ----
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Marks in a line: ~~struck~~, *said with a raised eyebrow* (italics) and **said loudly** (bold).
const say = (t) => esc(t).replace(/~~(.+?)~~/g, '<s>$1</s>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
// A beat whose words are held back from the proof: shown as a bracketed note, not as speech.
const words = (b, style) => b.held ? '<p class="say held"' + (style ? ' style="' + style + '"' : '') + '>[' + esc(b.held) + ']</p>' : '<p class="say"' + (style ? ' style="' + style + '"' : '') + '>' + say(b.text.replace(/ (?=[^\x20-\x7E”’…]+$)/, '\u00a0')) + '</p>';   // a closing sign or emoji stays with the last word

function poseFor(beat, speaking) {
  if (beat.act && ACT_POSE[beat.act]) return ACT_POSE[beat.act];
  if (!speaking) return 'stand';
  const t = beat.text.trim().replace(/[^\x20-\x7E”’…]+$/, '').trim();   // a sign or emoji after the last word does not change what kind of sentence it is
  if (/\?[”’"')\s]*$/.test(t)) return 'shrug';
  if (/![”’"')\s]*$/.test(t)) return 'point';
  return 'tell';
}
// strip: { cast: [who…], beats: [{who, text, act, dir}], scene: {clock, tv} }
const LOOM = 1.3, DOG = 1.3;   // DOG: the dog's unit against a person's head: a big dog
function stripFull(strip, styleName) {
  if (strip.scene && strip.scene.bedroom) return bedroomStrip(strip, styleName);
  if (strip.scene && strip.scene.kitchen && strip.beats.every((b) => b.who === 'babybun' || b.who === 'bun')) return kitchenStrip(strip, styleName);
  const cast = strip.cast, n = cast.length, r = 14.5, W = 330;
  const xs = n === 3 ? [52, 165, 278] : [86, 244];
  // A vacuum cleaner stays where it was used: on the outer side of whoever used it.
  const vb = strip.scene && strip.scene.vacuum ? strip.beats.find((b) => b.act === 'vacuum') : null, vk = vb ? cast.indexOf(vb.who) : -1, vside = vk === n - 1 ? 1 : -1, vx = vk >= 0 ? xs[vk] + vside * 46 : 0;
  // Someone who comes round a corner is not in the room before that. The corner is at their end of the frame, and is drawn up to the frame they appear in.
  const ci = strip.beats.findIndex((b) => b.act === 'corner'), ck = ci >= 0 ? cast.indexOf(strip.beats[ci].who) : -1, cside = ck === 0 ? -1 : 1, wallX = cside > 0 ? 274 : 56;
  // A dog that races out of shot: in that frame only its back end is left at the edge; in the frame before, if someone else is talking, it has already turned to go.
  const oi = strip.beats.findIndex((b) => b.act === 'offshot' && CAST[b.who].dog), ok = oi >= 0 ? cast.indexOf(strip.beats[oi].who) : -1, oside = ok === 0 ? -1 : 1, ox = oside > 0 ? W - 12 : 12;   // far enough in that the rump, back legs and tail still show
  let out = '';
  strip.beats.forEach((b, i) => {
    const off = i === oi, turning = ok >= 0 && i === oi - 1 && cast.indexOf(b.who) !== ok;
    const si = cast.indexOf(b.who), loom = b.act === 'loom', using = b.act === 'vacuum', wall = ci >= 0 && i <= ci, peek = i === ci, away = (k) => wall && k === ck;   // loom: the speaker towers, hands on hips, and the others throw up their arms
    const figs = cast.map((who, k) => {
      const speaking = k === si;
      if (CAST[who].dog) return dogParts(speaking ? (off ? 'run' : 'bounce') : turning && k === ok ? 'go' : 'stand', r * DOG, styleName, speaking && !!b.text);
      const act = speaking && DRAWN.includes(b.act) ? b.act : '';
      return figureParts(who, speaking ? poseFor(b, true) : loom ? 'up' : 'stand', r, styleName, 'at', act);
    });
    const big = (k) => loom && k === si ? LOOM : 1;   // whoever looms is drawn larger than life
    const face = cast.map((who, k) => k === 0 ? 1 : k === n - 1 ? -1 : (si < k ? -1 : 1));
    if (using) face[si] = vside;   // turned to the job, back to the others
    if (off || turning) face[ok] = oside;   // heading out of the frame
    const need = Math.max(...figs.map((f, k) => -f.top * big(k))) + 6 + 20 + (loom ? 10 : 0);   // a little more headroom, so the speech line is not a stub
    const H = Math.max(b.fx === 'conkers' ? 214 : 184, Math.ceil(need)), ground = H - 6;
    const at = (k) => off && k === ok ? ox : CAST[cast[k]].dog ? xs[k] + (k === 0 ? 22 : k === n - 1 ? -22 : 0) : xs[k];   // where each one stands
    const sp = figs[si], sx = xs[si], topY = ground + sp.top * big(si);
    const lean = si === 0 ? -1 : si === n - 1 ? 1 : 0;
    const rand = mulberry32(hash('tail' + i + b.who));
    const hx = peek ? wallX - cside * 12 : off && si === ok ? ox - oside * 22 : sp.headX ? at(si) + face[si] * sp.headX - lean * 4 : sx;   // round a corner, the head is where the speech line goes
    const tl = peek ? -cside : lean;   // round a corner the line leans into the room, clear of the wall
    const tail = limb([[hx + tl * 14, 2], [hx + tl * 4, Math.max(8, ground + sp.tailTop * big(si) - 5 + (peek ? 9 : 0))]], rand, 2.2);
    const silent = !b.text && !b.held, closeUp = b.act === 'list' && !!b.list, gone = b.act === 'calling', alone = closeUp || gone;   // a frame with nothing said; a close-up on whoever is at the list; the other one has just left
    let svg = '<svg role="img" aria-label="' + cast.map((w) => CAST[w].name).join(', ') + '; ' + CAST[b.who].name + (silent ? '' : ' speaking') + (b.dir ? ' (' + esc(b.dir) + ')' : '') + (b.fx === 'conkers' ? '; conkers on strings raining down around them' : '') + (b.fx === 'dim' ? '; the light has gone dim' : '') + (strip.scene && strip.scene.fire ? '; a fire burning in the hearth' : '') + (strip.scene && strip.scene.table ? '; on the wall, a piece of the periodic table with gold and mercury side by side' : '') + (b.act === 'dishwasher' ? '; between them, a plain dishwasher' : '') + (b.act === 'rifle' ? '; a big rifle held in both hands across the body, pointing up and over the other’s head' : '') + (b.act === 'kitten' ? '; a small kitten with very big ears, held against the chest in both arms' : '') + (closeUp ? '; alone in the frame, head bowed, striking a name off a list pinned up beside her' : '') + (gone ? '; alone in the frame, a hand to the mouth, calling after the other, who has just gone' : '') + (vk >= 0 ? (using ? '; ' + CAST[b.who].name + ' pushing an upright vacuum cleaner, back turned' : '; an upright vacuum cleaner standing where it was left') : '') + (wall ? (peek ? '; ' + CAST[b.who].name + ' looking round the corner of a wall, fingers on its edge' : '; ' + CAST[cast[ck]].name + ' is not in the room yet; the corner of a wall at the side') : '') + (b.quiet ? '; said under the breath' : '') + (cast.some((w) => CAST[w].dog) ? '; the dog, a big Labrador, ' + (off ? 'racing out of the frame, only its back end still in shot, streaks and dust behind it' : CAST[b.who].dog ? 'up on its hind legs with excitement, tail wagging' : turning ? 'already turned to go, one paw lifted' : 'standing, tail wagging') : '') + (loom ? '; ' + CAST[b.who].name + ' drawn larger than life, hands on hips, and ' + cast.filter((w) => w !== b.who).map((w) => CAST[w].name).join(' and ') + ' with arms thrown up' : '') + '" viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block" ' + SVG_ATTRS + '>';
    if (strip.scene && strip.scene.clock) svg += clockSvg(165, 40, 17, sp.sw);
    if (strip.scene && strip.scene.sun) svg += sunSvg(165, 34, 11, sp.sw, b.fx !== 'dim');
    if (strip.scene && strip.scene.table) svg += tableSvg(123, ground - 170, sp.sw);
    if (b.fx === 'conkers') {
      const keep = figs.map((f, k) => [xs[k] - 44, ground + f.top - 6, xs[k] + 44, H]);
      keep.push([sx + lean * 9 - 16, 0, sx + lean * 9 + 16, Math.max(8, topY)]);   // the speech tail
      svg += conkerRain(W, H, ground, keep, sp.sw, strip.no + '/' + i);
    }
    if (!silent) svg += '<path d="' + tail + '" stroke-width="' + n1(sp.sw * 0.55) + '"' + (b.quiet ? ' stroke-dasharray="3.5 4.5"' : '') + '/>';
    if (strip.scene && strip.scene.tv) svg += tvSvg(165, ground, sp.sw);
    if (b.act === 'dishwasher') svg += dishwasherSvg(165, ground, sp.sw);   // only in the frame whose direction names it
    if (vk >= 0) svg += vacuumSvg(vx, ground, sp.sw / (CAST[b.who].pen || 1), vside, using ? [xs[si] + face[si] * sp.hand[0], ground + sp.hand[1]] : null);   // behind the people, so hands lie over its handle
    if (strip.scene && strip.scene.fire) svg += fireSvg(n === 3 ? 165 : 272, ground, sp.sw);
    if (closeUp) svg += listSvg(sx + face[si] * sp.pen[0], ground + sp.pen[1], face[si], b.list, sp.sw, strip.no + '/' + i, W);   // behind her, so her arm and pen lie over it
    if (gone) svg += goneSvg(face[si] < 0 ? 12 : W - 12, face[si], ground, sp.sw);   // he went off the way she is facing
    if (off) svg += dashSvg(ox, oside, ground, sp.sw);
    figs.forEach((f, k) => { if ((alone && k !== si) || away(k)) return; svg += G(f.svg, at(k), ground, face[k], f.sw, big(k)); });
    if (wall) {   // the wall they come round: its edge and the floor line along it; whoever looks round it is drawn first, so the wall hides the rest of them
      const edge = cside > 0 ? W : 0, thin = 'stroke-width="' + n1(sp.sw * 0.6) + '"', who = strip.beats[ci].who, fsw = figs[ck].sw;
      if (peek) svg += G(headParts(who, 0, r * (CAST[who].head || 1), fsw, STYLES[styleName], mulberry32(hash(who + '/corner')), 'at', ''), wallX - cside * 12, ground - 98, -cside, fsw) + path('M' + n1(wallX - cside * 8) + ' ' + n1(ground - 84.5) + ' L' + n1(wallX) + ' ' + n1(ground - 74), 'stroke-width="' + n1(fsw) + '"');
      svg += '<rect x="' + n1(Math.min(wallX, edge)) + '" y="0" width="' + n1(Math.abs(edge - wallX)) + '" height="' + H + '" fill="' + PAPER + '" stroke="none"/>';
      svg += path(limb([[wallX, 6], [wallX, ground]], mulberry32(hash('corner/' + strip.no)), 1.2), 'stroke-width="' + n1(sp.sw * 0.8) + '"') + path('M' + n1(wallX) + ' ' + n1(ground) + ' L' + n1(edge - cside * 4) + ' ' + n1(ground), thin);
      if (peek) for (const v of [62, 56.5, 51]) svg += path('M' + n1(wallX + cside) + ' ' + n1(ground - v) + ' q' + n1(-cside * 5.5) + ' 0.3 ' + n1(-cside * 5.5) + ' 2.6 q0 2.3 ' + n1(cside * 5.5) + ' 2.4', 'fill="' + PAPER + '" ' + thin);   // fingers round the edge
    }
    if (b.fx === 'dim') svg += '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="7" fill="' + INK + '" stroke="none" opacity="0.2"/>';   // the light turned down over the whole frame
    svg += '</svg>';
    const align = si === 0 ? 'flex-start' : si === n - 1 ? 'flex-end' : 'center';
    out += '<div class="beat"' + (i > 0 && strip.scene && strip.scene.fire ? ' style="margin-top:16px"' : '') + '>' + (silent ? '' : words(b, 'align-self:' + align + (align === 'center' ? ';text-align:center' : '') + (b.quiet ? ';font-size:15px;color:' + QUIET : ''))) + svg;
    if (b.dir && !DRAWN.includes(b.act) && !b.fx) out += '<p class="dir">(' + esc(b.dir) + ')</p>';   // a direction the drawing does not know yet is printed, so nothing is lost silently
    out += '</div>';
  });
  return out;
}
// A child's bedroom at bedtime: Baby Bun tucked up in a bed along the left, a door at the right, a window with the moon.
// Bun sits on the end of the bed, or has gone, or looks round the door (and stays there once she has). If Bun has no lines at all, she sits on the end of the bed throughout, listening.
// From the frame where Baby Bun is "reading <title>", she sits up against the pillow and holds the book up, its cover towards us with the title on it.
function bedroomStrip(strip, styleName) {
  const st = STYLES[styleName], W = 330, H = 184, g = H - 6, r = 14.5, rk = 10, sw = r * st.sw * 2, swk = rk * st.sw * 2, amp = r * st.wob;
  const bedL = 34, bedR = 214, mt = g - 42, kx = bedL + 37, ky = mt - 21, seatX = 196, doorX = 291, thin = 'stroke-width="' + n1(sw * 0.6) + '"';
  const ri = strip.beats.findIndex((b) => b.act === 'read' && b.who === 'babybun'), title = ri >= 0 ? strip.beats[ri].book || '' : '';
  const listening = !strip.beats.some((b) => b.who === 'bun'), hx = bedL + 33, hy = mt - 56;   // hx, hy: her head when she is sitting up
  let out = '', bunAt = 'away';
  strip.beats.forEach((b, i) => {
    bunAt = listening ? 'bed' : b.act === 'bedsit' ? 'bed' : b.act === 'peek' ? 'door' : bunAt === 'door' ? 'door' : 'away';
    const up = ri >= 0 && i >= ri, grin = b.who === 'babybun' && b.act === 'grin';
    const silent = !b.text && !b.held, kid = b.who === 'babybun', rand = mulberry32(hash('bedroom/' + styleName)), rt = mulberry32(hash('tail' + i + b.who));
    let svg = '<svg role="img" aria-label="Bun, Baby Bun; a bedroom at night, Baby Bun ' + (up ? 'sitting up in bed holding up a book' + (title ? ', “' + esc(title) + '”' : '') + (grin ? ', grinning' : '') : 'tucked up in bed') + (bunAt === 'bed' ? ', Bun sitting on the end of the bed' : bunAt === 'door' ? ', Bun looking round the door' : ', Bun gone') + (silent ? '' : '; ' + CAST[b.who].name + ' speaking') + (b.dir ? ' (' + esc(b.dir) + ')' : '') + '" viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block" ' + SVG_ATTRS + ' stroke-width="' + n1(sw) + '">';
    // the window and the moon
    svg += '<g ' + thin + '><rect x="124" y="20" width="46" height="40" rx="2"/>' + path('M147 20 L147 60 M124 40 L170 40') + path('M139 26 a7.5 7.5 0 1 0 6 12 a6 6 0 0 1 -6 -12 Z', 'fill="' + PAPER + '"') + star(160, 30, 2.2, PAPER) + star(157, 51, 1.7, PAPER) + '</g>';
    // who is speaking
    const sx = kid ? (up ? hx : kx) : bunAt === 'door' ? doorX - 12 : seatX, lean = kid ? -1 : 1, tipY = kid ? (up ? hy : ky) - rk * 3.2 : g - (bunAt === 'door' ? 98 : 46 + r * 2.9 + r) - r * 3.2;
    if (!silent) svg += '<path d="' + limb([[sx + lean * 14, 2], [sx + lean * 4, Math.max(8, tipY - 5)]], rt, 2.2) + '" stroke-width="' + n1(sw * 0.55) + '"/>';
    // the bed: headboard, mattress, legs, pillow
    svg += path(limb([[bedL, g], [bedL, g - 88]], rand, amp)) + '<circle cx="' + bedL + '" cy="' + n1(g - 92) + '" r="3.4" fill="' + PAPER + '" ' + thin + '/>';
    svg += '<rect x="' + bedL + '" y="' + n1(mt) + '" width="' + (bedR - bedL) + '" height="15" rx="3" fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"/>' + path(limb([[bedR - 30, mt + 15], [bedR - 30, g]], rand, amp));
    if (up) {
      // sitting up: the pillow stood against the headboard, her back to it, knees up under the covers, the book held out in front of her
      const rk2 = mulberry32(hash('babybun/reading')), drop = grin ? 7 : 0, bw = 34, bh = 44, bx = hx + 25, by = mt - 74 + drop, tilt = grin ? 7 : -3;
      svg += '<rect x="' + (bedL + 4) + '" y="' + n1(mt - 49) + '" width="15" height="48" rx="6.5" fill="' + PAPER + '" ' + thin + ' transform="rotate(5 ' + (bedL + 11) + ' ' + n1(mt - 2) + ')"/>';
      svg += path(limb([[hx - 1, hy + rk], [hx - 6, mt - 6]], rk2, amp * 0.5), 'stroke-width="' + n1(swk) + '"');
      svg += path(limb([[hx - 2, hy + rk + 5], [hx + 12, hy + rk + 15 + drop * 0.5], [bx + 2, by + 24]], rk2, amp * 0.5), 'stroke-width="' + n1(swk) + '"') + path(limb([[hx - 2, hy + rk + 5], [hx + 9, hy + rk + 23 + drop * 0.4], [bx + 3, by + bh - 6]], rk2, amp * 0.5), 'stroke-width="' + n1(swk) + '"');
      svg += path('M' + n1(hx - 10) + ' ' + n1(mt - 9) + ' C' + n1(hx + 6) + ' ' + n1(mt - 13) + ' ' + n1(hx + 20) + ' ' + n1(mt - 35) + ' ' + n1(hx + 36) + ' ' + n1(mt - 33) + ' S' + n1(hx + 66) + ' ' + n1(mt - 7) + ' ' + n1(hx + 84) + ' ' + n1(mt - 4) + ' L' + n1(bedR - 3) + ' ' + n1(mt - 3) + ' L' + n1(bedR - 2) + ' ' + n1(mt + 7) + ' L' + n1(hx - 11) + ' ' + n1(mt + 7) + ' Z', 'fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"');
      svg += G(headParts('bun', 0, rk, swk, st, mulberry32(hash('babybun/head')), 'at', grin ? 'grin' : ''), hx, hy, 1, swk);
      // the book: its cover towards us, a spine down the left, the title in two lines
      const ws = title.split(/\s+/).filter(Boolean), half = Math.ceil(ws.length / 2), lines = ws.length > 1 ? [ws.slice(0, half).join(' '), ws.slice(half).join(' ')] : ws;
      const fs = Math.min(8.5, (bw - 9) / (0.5 * Math.max(1, ...lines.map((l) => l.length))));
      let bk = '<rect x="' + n1(bx) + '" y="' + n1(by) + '" width="' + bw + '" height="' + bh + '" rx="1.5" fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"/>' + path('M' + n1(bx + 4) + ' ' + n1(by) + ' L' + n1(bx + 4) + ' ' + n1(by + bh), thin);
      lines.forEach((l, k) => { bk += '<text x="' + n1(bx + 4 + (bw - 4) / 2) + '" y="' + n1(by + bh / 2 - (lines.length - 1) * 5 + k * 10.5 + 2) + '" font-size="' + n1(fs) + '" font-style="italic" text-anchor="middle" fill="' + INK + '" stroke="none">' + esc(l) + '</text>'; });
      svg += '<g transform="rotate(' + tilt + ' ' + n1(bx + bw / 2) + ' ' + n1(by + bh) + ')">' + bk + '</g>';
    } else {
      svg += '<rect x="' + (bedL + 7) + '" y="' + n1(mt - 13) + '" width="54" height="14" rx="6.5" fill="' + PAPER + '" ' + thin + ' transform="rotate(-5 ' + (bedL + 34) + ' ' + n1(mt - 6) + ')"/>';
      // Baby Bun: a small head on the pillow, the covers up to her chin
      svg += G(headParts('bun', 0, rk, swk, st, mulberry32(hash('babybun/head')), 'at', ''), kx, ky, 1, swk);
      svg += path('M' + n1(kx + 9) + ' ' + n1(mt - 9) + ' C' + n1(kx + 26) + ' ' + n1(mt - 27) + ' ' + n1(kx + 58) + ' ' + n1(mt - 17) + ' ' + n1(kx + 74) + ' ' + n1(mt - 21) + ' S' + n1(kx + 92) + ' ' + n1(mt - 5) + ' ' + n1(kx + 104) + ' ' + n1(mt - 4) + ' L' + n1(bedR - 3) + ' ' + n1(mt - 3) + ' L' + n1(bedR - 2) + ' ' + n1(mt + 7) + ' L' + n1(kx + 8) + ' ' + n1(mt + 7) + ' Z', 'fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"');
      svg += path('M' + n1(kx + 12) + ' ' + n1(mt - 5) + ' q9 7 24 4', thin);
    }
    // Bun, if she is in the room
    if (bunAt === 'bed') {
      const rb = mulberry32(hash('bun/seated')), hipY = -46, neckY = hipY - r * 2.9, cy = neckY - r, shY = neckY + r * 0.55;
      let s = path(limb([[0, neckY], [0, hipY]], rb, amp));
      s += path(limb([[0, hipY], [-r * 1.6, hipY + r * 0.2], [-r * 1.75, 0]], rb, amp) + ' l' + n1(-r * 0.75) + ' ' + n1(r * 0.05));   // her legs hang off the end of the bed as she turns to the child
      s += path(limb([[0, hipY], [-r * 1.3, hipY + r * 0.3], [-r * 1.35, 0]], rb, amp) + ' l' + n1(-r * 0.75) + ' ' + n1(r * 0.05));
      s += path(limb([[0, shY], [-r * 0.35, shY + r * 1.45], [r * 0.55, shY + r * 2.25]], rb, amp));   // one hand in her lap
      s += path(limb([[0, shY], [r * 1.15, shY + r * 1.3], [r * 2.3, shY + r * 2.1]], rb, amp));    // the other on the covers
      s += headParts('bun', cy, r, sw, st, rb, 'at', '');
      svg += G(s, seatX, g, -1, sw);
    }
    if (bunAt === 'door') svg += G(headParts('bun', 0, r, sw, st, mulberry32(hash('bun/peek')), 'at', ''), doorX - 12, g - 98, -1, sw) + path('M' + n1(doorX - 8) + ' ' + n1(g - 84.5) + ' L' + n1(doorX) + ' ' + n1(g - 74));
    // the door, at the right-hand edge: drawn over her, so she is behind it
    svg += '<rect x="' + doorX + '" y="14" width="60" height="' + n1(g - 14) + '" fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"/><circle cx="' + (doorX + 12) + '" cy="' + n1(g - 66) + '" r="2.8" ' + thin + '/>';
    if (bunAt === 'door') for (const v of [62, 56.5, 51]) svg += path('M' + (doorX + 1) + ' ' + n1(g - v) + ' q-5.5 0.3 -5.5 2.6 q0 2.3 5.5 2.4', 'fill="' + PAPER + '" ' + thin);   // her fingers round the edge
    svg += '</svg>';
    out += '<div class="beat">' + (silent ? '' : words(b, 'align-self:' + (kid ? 'flex-start' : 'flex-end'))) + svg;
    if (b.dir && !DRAWN.includes(b.act) && !b.fx && !(up && b.act === 'read')) out += '<p class="dir">(' + esc(b.dir) + ')</p>';
    out += '</div>';
  });
  return out;
}
// The kitchen: Baby Bun on a chair at the left, a worktop along the right with a pan on the hob and utensils on a rail above it, Bun at the hob.
// Bun has her back turned in the first frame unless she is the one talking; after that she has turned round to the child.
// From the frame where Baby Bun is "reading <title>", she holds the book up, its cover towards us with the title on it.
function kitchenStrip(strip, styleName) {
  const st = STYLES[styleName], W = 330, H = 184, g = H - 6, r = 14.5, rk = 10.5, sw = r * st.sw * 2, swk = sw * 0.8, amp = r * st.wob;
  const cx = 62, hx = cx - 3, hy = g - 72.5, bunX = 212, thin = 'stroke-width="' + n1(sw * 0.6) + '"', kidPen = 'stroke-width="' + n1(swk) + '"';
  const ri = strip.beats.findIndex((b) => b.act === 'read' && b.who === 'babybun'), title = ri >= 0 ? strip.beats[ri].book || '' : '';
  let out = '';
  strip.beats.forEach((b, i) => {
    const kid = b.who === 'babybun', silent = !b.text && !b.held, reading = ri >= 0 && i >= ri, grin = kid && b.act === 'grin', turned = i > 0 || !kid;
    const rand = mulberry32(hash('kitchen/' + styleName)), rt = mulberry32(hash('tail' + i + b.who)), rk2 = mulberry32(hash('babybun/chair'));
    const bun = figureParts('bun', kid ? (turned ? 'stand' : 'push') : poseFor(b, true), r, styleName, 'at', '');
    let svg = '<svg role="img" aria-label="Bun, Baby Bun; a kitchen, Baby Bun on a chair' + (reading ? ' holding up a book' + (title ? ', “' + esc(title) + '”' : '') : '') + (grin ? ', grinning' : '') + ', Bun ' + (turned ? 'turned towards her from the hob' : 'at the hob with a pan, her back turned') + (silent ? '' : '; ' + CAST[b.who].name + ' speaking') + (b.dir ? ' (' + esc(b.dir) + ')' : '') + '" viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block" ' + SVG_ATTRS + ' stroke-width="' + n1(sw) + '">';
    // who is speaking
    const sx = kid ? hx : bunX, lean = kid ? -1 : 1, tipY = kid ? hy - rk * 3.2 : g + bun.tailTop;
    if (!silent) svg += '<path d="' + limb([[sx + lean * 14, 2], [sx + lean * 4, Math.max(8, tipY - 5)]], rt, 2.2) + '" stroke-width="' + n1(sw * 0.55) + '"/>';
    // a rail of utensils on the wall: a ladle, a fish slice, a whisk
    svg += '<g ' + thin + '>' + path('M280 ' + n1(g - 116) + ' L326 ' + n1(g - 116)) + path('M288 ' + n1(g - 116) + ' L288 ' + n1(g - 98)) + '<path d="M283 ' + n1(g - 98) + ' a5 5 0 0 0 10 0 Z" fill="' + PAPER + '"/>'
      + path('M303 ' + n1(g - 116) + ' L303 ' + n1(g - 101)) + '<rect x="299" y="' + n1(g - 101) + '" width="8" height="10" rx="1.5" fill="' + PAPER + '"/>'
      + path('M318 ' + n1(g - 116) + ' L318 ' + n1(g - 104)) + '<ellipse cx="318" cy="' + n1(g - 98) + '" rx="4" ry="6.5" fill="' + PAPER + '"/>' + path('M318 ' + n1(g - 104) + ' L318 ' + n1(g - 92)) + '</g>';
    // the worktop and its cupboards, running off the right-hand edge
    svg += '<rect x="238" y="' + n1(g - 58) + '" width="100" height="58" fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"/>' + path('M286 ' + n1(g - 58) + ' L286 ' + n1(g), thin) + '<circle cx="279" cy="' + n1(g - 38) + '" r="2" ' + thin + '/><circle cx="293" cy="' + n1(g - 38) + '" r="2" ' + thin + '/>';
    svg += '<rect x="233" y="' + n1(g - 63) + '" width="105" height="5.5" rx="1.5" fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"/>';
    // a pan on the hob, its handle towards her, and the steam off it
    svg += path('M250 ' + n1(g - 76) + ' L250 ' + n1(g - 66) + ' q0 3 3 3 L271 ' + n1(g - 63) + ' q3 0 3 -3 L274 ' + n1(g - 76) + ' Z', 'fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"') + path('M250 ' + n1(g - 72) + ' L239 ' + n1(g - 68), 'stroke-width="' + n1(sw * 0.9) + '"');
    for (const [x, y] of [[256, 82], [263, 86], [269, 81]]) svg += path('M' + x + ' ' + n1(g - y) + ' q-3.5 -4 0 -8 q3.5 -4 0 -8', thin);
    // Bun
    svg += G(bun.svg, bunX, g, turned ? -1 : 1, bun.sw);
    // the chair: a back leg that runs up into the back rest, the seat, a front leg, a rail
    svg += path(limb([[cx - 15, g], [cx - 17, g - 63]], rand, amp * 0.6)) + path(limb([[cx + 15, g - 33], [cx + 16, g]], rand, amp * 0.6)) + path('M' + n1(cx - 15) + ' ' + n1(g - 15) + ' L' + n1(cx + 15.5) + ' ' + n1(g - 15), thin);
    svg += '<rect x="' + n1(cx - 18) + '" y="' + n1(g - 36) + '" width="36" height="4.5" rx="1.5" fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"/>';
    // Baby Bun, sitting: her legs over the front of the seat, feet off the floor
    const hip = [cx - 5, g - 38], sh = [cx - 4, g - 58];
    svg += path(limb([[cx - 4, hy + rk], hip], rk2, amp * 0.5), kidPen);
    svg += path(limb([hip, [cx + 25, g - 39], [cx + 28, g - 15]], rk2, amp * 0.5) + ' l5 0.5', kidPen) + path(limb([hip, [cx + 21, g - 37.5], [cx + 22, g - 13]], rk2, amp * 0.5) + ' l5 0.5', kidPen);
    if (reading) {
      const drop = grin ? 8 : 0, bw = 34, bh = 44, bx = cx + 15, by = g - 96 + drop, tilt = grin ? 7 : -3;
      svg += path(limb([sh, [cx + 8, g - 50 + drop * 0.5], [bx + 2, by + 24]], rk2, amp * 0.5), kidPen) + path(limb([sh, [cx + 6, g - 44 + drop * 0.4], [bx + 3, by + bh - 6]], rk2, amp * 0.5), kidPen);
      svg += G(headParts('bun', 0, rk, swk, st, mulberry32(hash('babybun/head')), 'at', grin ? 'grin' : ''), hx, hy, 1, swk);
      const ws = title.split(/\s+/).filter(Boolean), half = Math.ceil(ws.length / 2), lines = ws.length > 1 ? [ws.slice(0, half).join(' '), ws.slice(half).join(' ')] : ws;
      const fs = Math.min(8.5, (bw - 9) / (0.5 * Math.max(1, ...lines.map((l) => l.length))));
      let bk = '<rect x="' + n1(bx) + '" y="' + n1(by) + '" width="' + bw + '" height="' + bh + '" rx="1.5" fill="' + PAPER + '" stroke-width="' + n1(sw * 0.8) + '"/>' + path('M' + n1(bx + 4) + ' ' + n1(by) + ' L' + n1(bx + 4) + ' ' + n1(by + bh), thin);
      lines.forEach((l, k) => { bk += '<text x="' + n1(bx + 4 + (bw - 4) / 2) + '" y="' + n1(by + bh / 2 - (lines.length - 1) * 5 + k * 10.5 + 2) + '" font-size="' + n1(fs) + '" font-style="italic" text-anchor="middle" fill="' + INK + '" stroke="none">' + esc(l) + '</text>'; });
      svg += '<g transform="rotate(' + tilt + ' ' + n1(bx + bw / 2) + ' ' + n1(by + bh) + ')">' + bk + '</g>';
    } else {
      svg += path(limb([sh, [cx + 3, g - 46], [cx + 9, g - 40]], rk2, amp * 0.5), kidPen);   // hands in her lap
      svg += G(headParts('bun', 0, rk, swk, st, mulberry32(hash('babybun/head')), 'at', grin ? 'grin' : ''), hx, hy, 1, swk);
    }
    svg += '</svg>';
    out += '<div class="beat">' + (silent ? '' : words(b, 'align-self:' + (kid ? 'flex-start' : 'flex-end'))) + svg;
    if (b.dir && !DRAWN.includes(b.act) && !b.fx && !(reading && b.act === 'read')) out += '<p class="dir">(' + esc(b.dir) + ')</p>';
    out += '</div>';
  });
  return out;
}
function stripHeads(strip) {
  let out = '';
  strip.beats.forEach((b) => {
    const left = strip.cast.indexOf(b.who) === 0, bust = bustParts(b.who, 15, 'at', b.act);
    const av = '<svg role="img" aria-label="' + CAST[b.who].name + '" viewBox="0 0 78 82" style="width:78px;height:82px;flex:none" ' + SVG_ATTRS + '>' + G(bust.svg, left ? 42 : 36, 78, left ? 1 : -1, bust.sw) + '</svg>';
    const p = '<div style="flex:1 1 0;min-width:0;padding-top:14px">' + words(b, 'max-width:none') + (b.dir ? '<p class="dir" style="text-align:left">(' + esc(b.dir) + ')</p>' : '') + '</div>';
    out += '<div class="beat row" style="' + (left ? 'padding-right:26px' : 'padding-left:26px') + '">' + (left ? av + p : p + av) + '</div>';
  });
  return out;
}
function strip(data, styleName) { return styleName === 'heads' ? stripHeads(data) : stripFull(data, styleName); }
// The site's mark: a wonky stroke of yellow highlighter.
function mark(w, h) {
  return '<svg aria-hidden="true" viewBox="0 0 60 16" style="width:' + w + 'px;height:' + h + 'px;flex:none"><path d="M3 9.5 C12 6.5 22 11 31 8 C40 5.5 49 10 57 7" fill="none" stroke="' + MARK + '" stroke-width="9" stroke-linecap="round"/></svg>';
}
const Draw = { strip, mark, CAST, STYLES, INK, PAPER, QUIET, MARK };
if (typeof module !== 'undefined' && module.exports) module.exports = Draw;
if (typeof window !== 'undefined') window.Draw = Draw;
})();
