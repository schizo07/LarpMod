// Missile Mania's courses: the shape of the land, as pure numbers that the host, every page and the bots share.
// sim.js turns these into X.ground and X.clear, view.js draws them, bots.js flies the lanes.
//
// The open ground is one height per point. Canyons are cut into it, sea stacks and breakwaters are raised out of it,
// and tunnels are tubes of air through it, so there is a way over, round and through most things. Nothing stands on
// air: everything solid is either the land itself or a landmark whose foot is sunk into it.
//
// A course: { title, sky, pads: [[x, z]] (eight), base(x, z), cuts, walls, stacks, tunnels, bridge, marks, lanes, far }
//   cuts     { p: [[x, z, floor, half width], ...], wall }   a canyon: everything above its floor goes, over `wall` metres each side
//   walls    { p: [[x, z, top, half width], ...], wall }     a ridge or breakwater raised the same way
//   stacks   [x, z, radius, top]                             a column of rock
//   tunnels  { p: [[x, y, z], ...], r, ends: [a, b], lid, kind }   y is the middle of the tube; ends: how far the way in
//            is dug out at each end; lid: rock over it at least; kind: what it looks like ('mine', 'ice', 'dock', 'cave', 'arch')
//   bridge   { at: [x, z], yaw, over }   a deck `over` metres above the canyon floor, as long as it needs to meet both sides
//   marks    [kind, x, z, yaw]           'light' (a lighthouse), 'crane', 'mast', 'wreck'; can be blown up
//   lanes    { name, p: [[x, z] or [x, z, y], ...] }   ways a missile can fly; y: keep to this height (a tunnel)
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {}, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, hill = (x, z, cx, cz, a, b) => Math.exp(-((x - cx) ** 2 / a + (z - cz) ** 2 / (b || a)));
  const L = LM.MissileLand = { LIMIT: 480, FLOOR: .55 };   // FLOOR: a tunnel's floor is this share of its radius below the middle
  // the nearest point of a line of points: [distance, x-index..., share]
  function near(p, x, z) {
    let bd = 1e18, bi = 0, bt = 0;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1], ax = a[0], az = a[1], dx = b[0] - ax, dz = b[1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), ex = x - ax - dx * t, ez = z - az - dz * t, d = ex * ex + ez * ez;
      if (d < bd) { bd = d; bi = i; bt = t; }
    }
    return [Math.sqrt(bd), bi, bt];
  }
  L.near = near;
  // round off the corners of a line (numbers of any kind), so canyons and tunnels bend instead of kinking
  const round = (p, times = 2) => { for (let n = 0; n < times && p.length > 2; n++) { const out = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], m = k => a.map((v, j) => v + (b[j] - v) * k); if (i) out.push(m(.25)); if (i < p.length - 2) out.push(m(.75)); } out.push(p[p.length - 1]); p = out; } return p; };
  const pads = (k, lift) => [[-278, -268], [0, -314], [278, -268], [318, -28], [259, 166], [0, 174], [-259, 166], [-318, -28]].map(([x, z]) => [x * k, z * k + (lift || 0)]);
  const rim = (x, z, from, south) => { const e = ((x * x) ** 2 + (south ? Math.min(0, z) : z) ** 4) ** .25 - from + 9 * Math.sin(x * .021) * Math.cos(z * .019); return e > 0 ? Math.min(e, Math.max(0, 110 - e)) * (1.25 + .45 * Math.sin(x * .023 + z * .017) + .3 * Math.sin(x * .061 - z * .047 + 1) * Math.cos(z * .035)) : 0; };
  // a natural arch: a short tunnel in a wall of rock. on(cut, share, ...): across a canyon, that far along it
  const arch = (x, z, yaw, y, r, lid, half = 7) => ({ p: [[x - Math.sin(yaw) * half, y, z - Math.cos(yaw) * half], [x + Math.sin(yaw) * half, y, z + Math.cos(yaw) * half]], r, ends: [0, 0], lid, kind: 'arch' });

  const on = (cut, share, y, r, lid, half = 7) => ({ on: [cut, share], y, r, lid, half });

  const C = L.courses = {};

  // ---------- Gannet Bay ----------
  // A massif with a winding canyon through it and an old railway tunnel across it that comes out in the canyon's
  // walls, a mine under the north hill, a narrow slot in the east, a river to the sea and a sea cave in the headland.
  C.mmbay = {
    title: 'Gannet Bay', sky: [0x5d93c8, 0xcfe4f0, 0x9cc6e4], far: [0xb6d2e6, 340, 1150], water: 0x2f78a6, sea: 180,
    pads: pads(1),
    base(x, z) {
      let h = 8 + 4 * Math.sin(x * .016 + 1.3) * Math.cos(z * .013 - .4) + 2.2 * Math.sin(x * .04 + z * .03 + 2) + 1.3 * Math.cos(x * .07 - z * .06);
      const m = hill(x, z, 15, -28, 14500, 12000);
      h += 104 * m + 9 * m * Math.sin(x * .05 + Math.sin(z * .03) * 2) * Math.cos(z * .045) + 52 * hill(x, z, -130, -212, 5200, 3000) + 50 * hill(x, z, 214, -132, 5200) + 30 * hill(x, z, 150, 72, 2600) + 34 * hill(x, z, -208, -70, 2400, 3400);
      h += rim(x, z, 366, true) * smooth((215 - z) / 90);
      h += (-8 - h) * smooth(1 - (hyp(x + 212, z - 48) - 34) / 20);   // the lake
      if (z > 180) h = Math.min(h, 11 - (z - 180) * .3);
      if (z > 150) h = Math.max(h, 4 + 40 * hill(x, z, 128, 226, 1500, 3800) - Math.max(0, z - 180) * .25);   // the headland
      return h;
    },
    cuts: [
      { p: round([[-205, -172, 5, 15], [-118, -112, 4, 11], [-62, -84, 4, 11], [-16, -56, 4, 11], [36, 16, 4, 11], [92, 52, 4, 11], [178, 150, 4, 15]]), wall: 15, name: 'canyon' },
      { p: round([[66, -268, 6, 11], [130, -222, 6, 8], [196, -164, 6, 8], [236, -112, 6, 8], [288, -78, 6, 12]]), wall: 9 },   // the slot
      { p: round([[-196, 84, -3, 10], [-150, 118, -3, 10], [-162, 170, -3, 11], [-150, 226, -5, 16]]), wall: 16 },           // the river
    ],
    stacks: [[-112, 262, 11, 30], [-44, 284, 9, 38], [44, 262, 13, 26], [-236, 262, 10, 34], [214, 292, 11, 32], [-226, 32, 7, 20], [-196, 58, 5, 15], [12, 318, 12, 42], [-318, 312, 14, 36]],
    tunnels: [
      { p: round([[-142, 11, 30], [-96, 11, 32], [-48, 12, 18], [-3, 13, -10]]), r: 10, ends: [46, 10], lid: 7, kind: 'mine' },
      { p: round([[23, 13, -30], [66, 13, -58], [112, 12, -76], [164, 11, -70]]), r: 10, ends: [10, 50], lid: 7, kind: 'mine' },
      { p: round([[-208, 14, -232], [-154, 14, -214], [-102, 14, -222], [-58, 13, -248]]), r: 9.5, ends: [36, 40], lid: 7, kind: 'mine' },
      { p: [[92, 5.5, 226], [128, 5.5, 231], [166, 5.5, 226]], r: 10, ends: [44, 44], lid: 7, kind: 'cave' },
      on(0, .27, 10.6, 12, 8), on(0, .8, 10.6, 12, 8),
    ],
    bridge: { at: [64, 35], yaw: .9, over: 30 },
    marks: [['light', 130, 246, 0], ['mast', -128, -208, .4], ['mast', 216, -96, 1], ['wreck', -30, 246, .5]],
    lanes: [
      { name: 'canyon', p: [[-205, -172], [-118, -112], [-62, -84], [-16, -56], [36, 16], [92, 52], [178, 150]] },
      { name: 'slot', p: [[66, -268], [130, -222], [196, -164], [236, -112], [288, -78]] },
      { name: 'coast', p: [[-200, 232], [-80, 226], [0, 232], [92, 226, 7], [128, 231, 7], [166, 226, 7], [240, 232]] },
      { name: 'river', p: [[-212, 48], [-178, 98], [-154, 136], [-152, 226]] },
      { open: 1, name: 'west', p: [[-262, -110], [-250, -20], [-212, 48]] },
      { open: 1, name: 'north', p: [[-60, -292], [60, -282]] }, { open: 1, name: 'east', p: [[250, -40], [236, 60], [226, 120]] }, { open: 1, name: 'south', p: [[-110, 120], [0, 126], [110, 140]] },
    ],
  };

  // ---------- Glacier Narrows ----------
  // A glacier forty metres thick. Crevasses join the bunkers' hollows to a frozen lake in the middle and to each
  // other, and ice caves run straight through: fly high and every radar sees you, or stay down in the cracks.
  const ice = pads(1);
  C.mmice = {
    title: 'Glacier Narrows', sky: [0x61798a, 0xb7edff, 0xf4fbff], far: [0xcfe6f2, 300, 1050], water: 0x4c9eb9, hemi: [0xe2f0fa, 0x7ba3bf, .56], sun: .78, sea: 1e9,
    pads: ice,
    base(x, z) {
      const n = Math.sin(x * .026 + Math.sin(z * .018) * 1.7) * Math.cos(z * .023 + Math.cos(x * .015)), h = 47 + 9 * Math.sin(x * .013 + 1) * Math.cos(z * .012) + 15 * Math.abs(n) ** 1.5 + 2.2 * Math.sin(x * .09 - z * .07) + 46 * hill(x, z, 118, -196, 2600) + 42 * hill(x, z, -150, 82, 2400);
      let k = smooth(1 - (hyp(x, z + 30) - 58) / 30); let out = h + (-5 - h) * k;     // the lake under the ice in the middle
      for (const [px, pz] of ice) { k = smooth(1 - (hyp(x - px, z - pz) - 40) / 34); out += (11 - out) * k; }
      return out + rim(x, z, 372);
    },
    cuts: [
      { p: round([[-262, -250, 9, 13], [-196, -226, 7, 11], [-148, -150, 6, 11], [-88, -132, 5, 11], [-34, -66, 1, 14]]), wall: 9, name: 'canyon' },
      { p: round([[262, -250, 9, 13], [214, -182, 7, 11], [136, -128, 6, 11], [92, -62, 5, 11], [34, -42, 1, 14]]), wall: 9 },
      { p: round([[246, 158, 9, 13], [188, 92, 7, 11], [112, 74, 6, 11], [72, 18, 5, 11], [24, -14, 1, 14]]), wall: 9 },
      { p: round([[-246, 158, 9, 13], [-206, 76, 7, 11], [-122, 44, 6, 11], [-76, -12, 5, 11], [-24, -24, 1, 14]]), wall: 9 },
      // the long way round, from hollow to hollow
      { p: round([[-20, -306, 10, 14], [-92, -262, 8, 11], [-170, -276, 8, 11], [-262, -268, 10, 14]]), wall: 9 },
      { p: round([[20, -306, 10, 14], [88, -270, 8, 11], [176, -286, 8, 11], [262, -268, 10, 14]]), wall: 9 },
      { p: round([[306, -44, 10, 14], [276, -98, 8, 11], [286, -182, 8, 11], [278, -250, 10, 14]]), wall: 9 },
      { p: round([[-306, -44, 10, 14], [-276, -98, 8, 11], [-286, -182, 8, 11], [-278, -250, 10, 14]]), wall: 9 },
      { p: round([[20, 170, 10, 14], [84, 142, 8, 11], [162, 176, 8, 11], [242, 166, 10, 14]]), wall: 9 },
      { p: round([[-20, 170, 10, 14], [-84, 142, 8, 11], [-162, 176, 8, 11], [-242, 166, 10, 14]]), wall: 9 },
      { p: round([[312, -8, 10, 14], [280, 46, 8, 11], [284, 108, 8, 11], [262, 150, 10, 14]]), wall: 9 },
      { p: round([[-312, -8, 10, 14], [-280, 46, 8, 11], [-284, 108, 8, 11], [-262, 150, 10, 14]]), wall: 9 },
    ],
    stacks: [[-22, -46, 5, 34], [26, -10, 6, 40], [6, 12, 4, 26]],
    tunnels: [
      { p: round([[0, 17, -256], [-16, 15, -208], [14, 12, -158], [0, 8, -112]]), r: 10.5, ends: [26, 24], lid: 8, kind: 'ice' },
      { p: round([[0, 17, 116], [16, 14, 92], [-4, 10, 64], [0, 8, 46]]), r: 10.5, ends: [26, 24], lid: 8, kind: 'ice' },
      { p: round([[250, 16, -26], [196, 15, -14], [140, 12, -40], [84, 8, -30]]), r: 10.5, ends: [36, 24], lid: 8, kind: 'ice' },
      { p: round([[-250, 16, -26], [-196, 15, -46], [-140, 12, -24], [-84, 8, -32]]), r: 10.5, ends: [36, 24], lid: 8, kind: 'ice' },
      on(0, .62, 12, 12, 9), on(2, .5, 12, 12, 9),
    ],
    bridge: { at: [-164, 60], yaw: 1.26, over: 30 },
    marks: [['mast', -60, -210, 0], ['mast', 196, 20, .7], ['mast', -60, 110, 1.2]],
    lanes: [],   // its crevasses, from hollow to hollow, and the caves (below)
  };

  // ---------- Breakwater ----------
  // Islands in a warm sea. The fortress in the middle has two submarine docks that cross inside it, breakwaters with
  // gates close off the harbour, and cranes and lighthouses stand where they can be knocked down.
  C.mmport = {
    title: 'Breakwater | Crew vs bots', sky: [0x64557a, 0xffb374, 0x99759a], far: [0xe2ab8c, 320, 1150], water: 0x156d70, sea: 1e9,
    pads: pads(1),
    base(x, z) {
      let h = -10 + 2 * Math.sin(x * .03) * Math.cos(z * .027);
      const isle = (cx, cz, a, b, top, cliff) => { const ang = Math.atan2((z - cz) / b, (x - cx) / a), d = hyp((x - cx) / a, (z - cz) / b) + .09 * Math.sin(ang * 3 + cx) + .06 * Math.sin(ang * 5 + cz), k = smooth((1 - d) * Math.min(a, b) / cliff + .5); if (k > 0) h = Math.max(h, -10 + (top + 10 + 2.5 * Math.sin(x * .07 + cz) * Math.cos(z * .06)) * k); };
      for (const [px, pz] of C.mmport.pads) isle(px, pz, 50, 46, 9, 20);
      isle(0, -50, 104, 84, 50, 16);          // the fortress
      isle(0, -50, 44, 34, 72, 20);
      isle(-176, -138, 56, 40, 36, 14); isle(172, -158, 46, 54, 40, 14); isle(150, 74, 54, 36, 34, 14); isle(-158, 64, 44, 52, 38, 14);
      isle(-90, -236, 34, 26, 26, 12); isle(104, -262, 26, 30, 30, 12); isle(232, -98, 24, 24, 24, 11); isle(-236, -112, 22, 26, 26, 11); isle(68, 246, 42, 26, 24, 12); isle(-118, 232, 30, 30, 32, 12); isle(236, 262, 40, 30, 28, 12); isle(-268, 276, 42, 34, 34, 12);
      return h;
    },
    walls: [
      { p: [[-150, 128, 13, 5], [-86, 140, 13, 5], [-46, 118, 13, 5]], wall: 6 }, { p: [[46, 118, 13, 5], [86, 140, 13, 5], [150, 120, 13, 5]], wall: 6 },
      { p: [[-262, -60, 14, 5], [-206, -30, 14, 5], [-172, 30, 14, 5]], wall: 6 }, { p: [[262, -60, 14, 5], [214, -20, 14, 5], [176, 50, 14, 5]], wall: 6 },
    ],
    cuts: [],
    stacks: [[-62, 66, 8, 30], [58, 60, 7, 34], [-112, -160, 8, 34], [98, -174, 9, 38], [0, -196, 11, 44], [-32, -232, 6, 26], [-310, 90, 9, 32], [316, 80, 10, 36], [0, 300, 12, 40], [140, 320, 9, 30], [-180, 330, 11, 34]],
    tunnels: [
      { p: [[-108, 6, -50], [0, 6, -50], [108, 6, -50]], r: 11, ends: [26, 26], lid: 8, kind: 'dock' },
      { p: [[0, 6, -138], [0, 6, -50], [0, 6, 38]], r: 11, ends: [26, 26], lid: 8, kind: 'dock' },
      { p: round([[-232, 6, -132], [-176, 6, -142], [-118, 6, -128]]), r: 10, ends: [20, 20], lid: 7, kind: 'cave' },
      { p: round([[176, 6, -216], [166, 6, -158], [176, 6, -100]]), r: 10, ends: [20, 20], lid: 7, kind: 'cave' },
      { p: round([[208, 6, 76], [150, 6, 70], [94, 6, 78]]), r: 10, ends: [20, 20], lid: 7, kind: 'cave' },
      { p: round([[-160, 6, 8], [-154, 6, 64], [-164, 6, 118]]), r: 10, ends: [20, 20], lid: 7, kind: 'cave' },
      arch(68, 246, Math.PI / 2, 5, 9, 7, 16), arch(-90, -236, Math.PI / 2, 5, 9, 7, 14),
    ],
    bridge: null,
    marks: [['light', -46, 118, 0], ['light', 46, 118, 0], ['crane', -60, -20, .3], ['crane', 64, -76, 2.2], ['light', 232, -98, 0], ['light', -236, -112, 0], ['crane', -158, 86, 1], ['crane', 176, -186, 2], ['light', 236, 262, 0], ['wreck', 20, 92, .7], ['wreck', -214, -62, 2], ['mast', -176, -156, 0], ['mast', 134, 84, 0]],
    lanes: [
      { name: 'dock', p: [[-136, -50, 9], [-60, -50, 9], [0, -50, 9], [60, -50, 9], [136, -50, 9]] },
      { name: 'dock2', p: [[0, -166, 9], [0, -110, 9], [0, -50, 9], [0, 10, 9], [0, 66, 9]] },
      { name: 'nw', p: [[-256, -130, 9], [-232, -132, 9], [-176, -142, 9], [-118, -128, 9], [-94, -124, 9]] }, { name: 'ne', p: [[178, -240, 9], [176, -216, 9], [166, -158, 9], [176, -100, 9], [178, -76, 9]] },
      { name: 'se', p: [[232, 78, 9], [208, 76, 9], [150, 70, 9], [94, 78, 9], [70, 80, 9]] }, { name: 'sw', p: [[-162, -16, 9], [-160, 8, 9], [-154, 64, 9], [-164, 118, 9], [-166, 142, 9]] },
      { open: 1, name: 'gate', p: [[0, 140], [0, 90]] }, { open: 1, name: 'north', p: [[-60, -190], [60, -200]] }, { open: 1, name: 'sea', p: [[-180, 262], [0, 240], [160, 240]] }, { open: 1, name: 'east', p: [[240, -40], [250, 40]] }, { open: 1, name: 'west', p: [[-250, -20], [-240, 60]] },
    ],
  };
  // The long tunnels of the other two courses are lanes too: down the middle, lined up before the mouth
  for (const k in C) {
    const c = C[k]; c.key = k;
    c.tunnels = c.tunnels.map(t => { if (!t.on) return t; const p = c.cuts[t.on[0]].p, f = t.on[1] * (p.length - 1), i = Math.min(p.length - 2, f | 0), a = p[i], b = p[i + 1], s = f - i; return arch(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, Math.atan2(b[0] - a[0], b[1] - a[1]), t.y, t.r, t.lid, t.half); });
    if (k === 'mmice') c.cuts.forEach((q, i) => c.lanes.push({ name: q.name || 'crevasse ' + i, cut: 1, p: q.p.map(a => [a[0], a[1], a[2] + 8]) }));
    if (k !== 'mmport') for (const t of c.tunnels) if (t.kind !== 'arch' && t.kind !== 'cave') {
      const p = t.p, n = p.length, out = (a, b, d) => { const l = hyp(a[0] - b[0], a[2] - b[2]) || 1; return [a[0] + (a[0] - b[0]) / l * d, a[2] + (a[2] - b[2]) / l * d, a[1]]; };
      c.lanes.push({ name: 'tunnel', p: [out(p[0], p[1], Math.max(10, t.ends[0] * .7)), ...p.map(q => [q[0], q[2], q[1]]), out(p[n - 1], p[n - 2], Math.max(10, t.ends[1] * .7))] });
    }
    // down the canyon: its own line, at a height over its floor (not over an arch that stands across it)
    for (const q of c.lanes) { const w = !q.cut && !q.open && c.cuts.find(w => w.name && w.name === q.name); if (w) { q.cut = 1; q.p = w.p.map(a => [a[0], a[1], a[2] + 7]); } }
    for (const q of c.lanes) if (q.p.length > 2 && !q.open && !q.cut) q.p = round(q.p.map(a => a.length > 2 ? a : a.slice()).every(a => a.length === 3) || q.p.every(a => a.length === 2) ? q.p : q.p.map(a => a.length > 2 ? a : [a[0], a[1], 9]), 1);
  }

  // ---------- the height of the land ----------
  function raw(c, x, z) {
    let h = c.base(x, z);
    for (const s of c.stacks || []) { const d = hyp(x - s[0], z - s[1]); if (d < s[2] + 6) { const k = smooth(1 - (d - s[2] + 2) / 6); h = Math.max(h, h + (s[3] - h) * k); } }
    for (const w of c.walls || []) { const [d, i, t] = near(w.p, x, z), a = w.p[i], b = w.p[i + 1], half = a[3] + (b[3] - a[3]) * t; if (d < half + w.wall) { const top = a[2] + (b[2] - a[2]) * t; if (top > h) h += (top - h) * smooth(1 - (d - half) / w.wall); } }
    for (const w of c.cuts) {
      const q = w.box || (w.box = box(w.p, 40)); if (x < q[0] || x > q[1] || z < q[2] || z > q[3]) continue;
      const [d, i, t] = near(w.p, x, z), a = w.p[i], b = w.p[i + 1], half = a[3] + (b[3] - a[3]) * t; if (d > half + w.wall) continue;
      const f = a[2] + (b[2] - a[2]) * t; if (h > f) h += (f - h) * smooth(1 - (d - half) / w.wall);
    }
    for (const t of c.tunnels) {
      const P = t.flat || (t.flat = t.p.map(q => [q[0], q[2], q[1]])), q = t.box || (t.box = box(P, 70)); if (x < q[0] || x > q[1] || z < q[2] || z > q[3]) continue;
      const [d, i, s] = near(P, x, z), a = P[i], b = P[i + 1], y = a[2] + (b[2] - a[2]) * s, n = P.length;
      // past an end: the way in, dug down to the tunnel's floor
      const first = i === 0 && s === 0, last = i === n - 2 && s === 1;
      let out = 0, side = d;
      if (first || last) { const e = first ? a : b, o = first ? b : a, l = hyp(e[0] - o[0], e[1] - o[1]) || 1, ux = (e[0] - o[0]) / l, uz = (e[1] - o[1]) / l; out = (x - e[0]) * ux + (z - e[1]) * uz; side = Math.abs((x - e[0]) * uz - (z - e[1]) * ux); }
      const f = Math.max(-9, y - L.FLOOR * t.r - .15);
      if (out > 0) { const dig = t.ends[first ? 0 : 1], k = smooth(1 - (side - t.r - 1) / 9) * smooth((dig - out) / 10 + .2); if (dig && h > f) h += (f - h) * k; }
      else if (side < t.r + 16) { const top = y + t.r + t.lid, k = smooth(1 - (side - t.r - 5) / 11); if (h < top) h += (top - h) * k; }
    }
    return Math.max(-12, h);
  }
  function box(p, pad) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); } return [a - pad, b + pad, c - pad, d + pad]; }

  // One course, worked out once: a grid of heights CELL metres apart that everybody reads the same way the ground is
  // drawn (two triangles a cell), the tunnels, the pads and the landmarks.
  const CELL = L.CELL = 3, HALF = L.HALF = 486, N = HALF * 2 / CELL + 1, made = {};
  L.course = function (key) {
    if (made[key]) return made[key];
    const c = C[key] || C.mmbay, S = made[key] = { key, c, pads: c.pads.map(p => p.slice()), padY: [], tubes: c.tunnels }, H = new Float32Array(N * N);
    S.padY = S.pads.map(([x, z]) => Math.max(4, raw(c, x, z)));
    const at = (x, z) => {
      let h = raw(c, x, z);
      const e = Math.max(Math.abs(x), key === 'mmbay' ? -z : Math.abs(z)) - L.LIMIT;
      if (e > 0 && h > 0) return h / (1 + (e / 86) ** 2);
      S.pads.forEach(([px, pz], i) => { const d = hyp(x - px, z - pz); if (d < 30) h += (S.padY[i] - h) * smooth(1 - (d - 15) / 14); });
      return h;
    };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = at(i * CELL - HALF, j * CELL - HALF);
    S.ground = (x, z) => {
      const u = (x + HALF) / CELL, v = (z + HALF) / CELL; if (!(u >= 0 && v >= 0 && u < N - 1 && v < N - 1)) return at(x, z);
      const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i, h10 = H[k + 1], h01 = H[k + N];
      return a + b < 1 ? H[k] + (h10 - H[k]) * a + (h01 - H[k]) * b : H[k + N + 1] + (h01 - H[k + N + 1]) * (1 - a) + (h10 - H[k + N + 1]) * (1 - b);
    };
    for (const t of c.tunnels) { // a little longer than the rock, so the mouths are open right through the face
      const p = t.p, n = p.length, far = (a, b) => { const l = hyp(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1; return a.map((v, i) => v + (v - b[i]) / l * 6); };
      t.tube = [far(p[0], p[1]), ...p.slice(1, -1), far(p[n - 1], p[n - 2])];
      let q = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (const a of t.tube) for (let i = 0; i < 3; i++) { q[i * 2] = Math.min(q[i * 2], a[i] - t.r); q[i * 2 + 1] = Math.max(q[i * 2 + 1], a[i] + t.r); } t.hull = q;
    }
    // Inside a tunnel (at least pad from its walls)? Its middle's height there and the distance from it, or null.
    S.tube = (x, y, z, pad) => {
      for (const t of c.tunnels) {
        const q = t.hull; if (x < q[0] || x > q[1] || y < q[2] || y > q[3] || z < q[4] || z > q[5]) continue;
        for (let i = 0; i < t.tube.length - 1; i++) {
          const a = t.tube[i], b = t.tube[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], s = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
          if (s === 0 && i === 0 && (x - a[0]) * dx + (z - a[2]) * dz < 0 || s === 1 && i === t.tube.length - 2 && (x - b[0]) * dx + (z - b[2]) * dz > 0) continue;
          const my = a[1] + dy * s, d = hyp(x - a[0] - dx * s, y - my, z - a[2] - dz * s);
          if (d < t.r - pad && y > my - L.FLOOR * t.r + pad) return { t, i, s, y: my, d, floor: Math.max(0, my - L.FLOOR * t.r) };
        }
      }
      return null;
    };
    // The bridge: its deck runs until the ground on each side is higher than it is
    if (c.bridge) {
      const B = c.bridge, [x, z] = B.at, ux = Math.cos(B.yaw), uz = -Math.sin(B.yaw); let y = S.ground(x, z) + B.over, a = 0, b = 0;
      for (let k = 0; k < 20; k++) { a = b = 0; while (a < 70 && S.ground(x + ux * a, z + uz * a) < y + 1) a++; while (b < 70 && S.ground(x - ux * b, z - uz * b) < y + 1) b++; if (a < 70 && b < 70) break; y -= 1.5; }
      a += 2; b += 2; S.bridge = [x + ux * (a - b) / 2, y, z + uz * (a - b) / 2, (a + b) / 2, 1.1, 3.4, B.yaw, 0x9b6b43];
    } else S.bridge = null;
    // Landmarks, each a box sunk into the ground under it: [x, y, z, half width, half height, half depth, yaw, colour]
    const SIZE = L.SIZE = { light: [2.6, 11, 2.6], crane: [3.2, 12, 3.2], mast: [1, 13, 1], wreck: [4.2, 3.6, 15] };
    S.marks = c.marks.map(([kind, x, z, yaw]) => { const e = SIZE[kind]; let g = 1e9; for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) g = Math.min(g, S.ground(x + sx * e[0], z + sz * e[2])); if (kind === 'wreck') g = Math.max(g, -2.5); return Object.assign([x, g - .4 + e[1], z, ...e, yaw, 0xcd5636], { kind }); });
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
