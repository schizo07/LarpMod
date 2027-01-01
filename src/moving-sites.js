// Moving Day's buildings: Skyline Penthouse, Midnight Museum, Westgate Mansion and the Rolling Freight yard. Each
// has its own plan, several floors and a soft landing under an opening upstairs, so things can go out of the window
// instead of down the stairs. src/moving.js adds the street, the vans and the shop, and runs the rules.
// A site is { name, colors, ground, look, plan(B), dress(k) }: plan makes the boxes everybody walks on (numbers only,
// so the host's server can build it), dress the scenery drawn over them.
(function () {
  'use strict';
  const LM = window.LM, r2 = v => Math.round(v * 100) / 100;
  const UP = 3.4, CEIL = 3.18, TOP = 6.6;   // the upper floor, the ceiling under it, the top of the upper walls

  // ---------- the builder ----------
  function kit() {
    const B = { boxes: [], goods: [], gold: [], soft: [], lifts: [], ramps: [] };
    const box = B.box = (x1, x2, y1, y2, z1, z2, c, kind = 'plaster', flag = 0) => { if (x1 > x2) [x1, x2] = [x2, x1]; B.boxes.push([r2((x1 + x2) / 2), r2(y1), r2((z1 + z2) / 2), r2(x2 - x1), r2(y2 - y1), r2(z2 - z1), c, flag, kind]); };
    // A wall along an axis ('x' or 'z') at `at`, from a to b, from y up h, t thick. gaps: [from, to, kind]:
    // d doorway, o open to the top, w window (open, with a sill), g glass from the floor up (solid, drawn by dress),
    // r a railing one metre high
    B.wall = (axis, at, a, b, y, h, gaps, c, kind = 'plaster', t = .24) => {
      const put = (p, q, y1, y2, col = c, k = kind, w = t, flag = 0) => { if (q - p > .01 && y2 - y1 > .01) axis === 'x' ? box(p, q, y1, y2, at - w / 2, at + w / 2, col, k, flag) : box(at - w / 2, at + w / 2, y1, y2, p, q, col, k, flag); };
      let from = a;
      for (const [p, q, g] of gaps.slice().sort((m, n) => m[0] - n[0])) {
        put(from, p, y, y + h); from = q;
        if (g === 'd') put(p, q, y + 2.45, y + h);
        if (g === 'w') { put(p, q, y, y + .9); put(p, q, y + 2.35, y + h); put(p - .05, q + .05, y + .9, y + .97, B.trim, 'wood', t + .14); }
        if (g === 'g') { put(p, q, y, y + .18, B.trim, 'metal'); put(p, q, y + h - .22, y + h, B.trim, 'metal'); put(p, q, y + .18, y + h - .22, 0, 'metal', .1, 2); (B.glass ||= []).push([axis, at, p, q, y + .18, y + h - .22]); }
        if (g === 'r') B.rail(axis, at, p, q, y);
      }
      put(from, b, y, y + h);
    };
    // a railing: a solid metre for bodies, drawn as posts and a handrail
    B.rail = (axis, at, a, b, y) => {
      const put = (p, q, y1, y2, w, c, k, f = 0) => axis === 'x' ? box(p, q, y1, y2, at - w / 2, at + w / 2, c, k, f) : box(at - w / 2, at + w / 2, y1, y2, p, q, c, k, f);
      put(a, b, y, y + 1, .1, 0, 'metal', 2); put(a, b, y + .96, y + 1.05, .13, B.trim, B.railing || 'wood', 1); put(a, b, y + .08, y + .14, .07, B.trim, B.railing || 'wood', 1);
      for (let n = Math.max(1, Math.round((b - a) / .38)), i = 0; i <= n; i++) { const p = a + (b - a) * i / n; put(p - .025, p + .025, y, y + .97, .05, B.trim, B.railing || 'wood', 1); }
    };
    // a floor from y - .22 to y with rectangular holes [x1, x2, z1, z2]
    B.slab = (x1, x2, z1, z2, y, c, kind, holes = [], under) => {
      const xs = [...new Set([x1, x2, ...holes.flatMap(h => [h[0], h[1]])])].filter(v => v >= x1 && v <= x2).sort((a, b) => a - b);
      for (let i = 0; i < xs.length - 1; i++) {
        const a = xs[i], b = xs[i + 1], cut = holes.filter(h => h[0] < b - .001 && h[1] > a + .001).sort((p, q) => p[2] - q[2]); let z = z1;
        const put = (p, q) => { if (q - p > .01) { box(a, b, y - .05, y, p, q, c, kind); box(a, b, y - .22, y - .05, p, q, under === undefined ? B.ceiling : under); } };
        for (const h of cut) { put(z, h[2]); z = Math.max(z, h[3]); } put(z, z2);
      }
    };
    // stairs from [x, z] going dir ('n' -z, 's' +z, 'e' +x, 'w' -x), w wide, from y0 to y1: 20 cm steps, solid below
    B.stairs = (x, z, dir, w, y0, y1, c, kind = 'wood', tread = .3) => {
      const n = Math.round((y1 - y0) / .2), dx = dir === 'e' ? 1 : dir === 'w' ? -1 : 0, dz = dir === 's' ? 1 : dir === 'n' ? -1 : 0;
      for (let i = 0; i < n; i++) {
        const a = i * tread, b = (i + 1) * tread, y = y0 + (y1 - y0) * (i + 1) / n, lo = Math.max(y0, y - 1.1);
        if (dx) box(x + dx * a, x + dx * b, lo, y, z - w / 2, z + w / 2, c, kind); else { const p = z + dz * a, q = z + dz * b; box(x - w / 2, x + w / 2, lo, y, Math.min(p, q), Math.max(p, q), c, kind); }
      }
      B.ramps.push([x, z, dir, w, y0, y1, n * tread]);   // furniture slides up and down a flight instead of catching on every step
      return n * tread;
    };
    B.put = (y, ...list) => { for (const [type, x, z, q = 0, up = 0] of list) B.goods.push([type, x, z, q, y + up]); };
    return B;
  }

  // ---------- Skyline Penthouse: two glass floors round an atrium, lifts at the back, balconies over mattresses ----------
  const penthouse = {
    name: 'Skyline Penthouse', colors: [0x16364a, 0xffbf60], ground: [0x6f7f86, 'concrete'],
    look: { sky: [0x3f7ec9, 0xffdcc0, 0xdfeaf2] },
    plan(B) {
      const W = 0xe9e6df, TEAL = 0x2f6672, OAK = 0xb98a5c, STONE = 0xc9ccca; B.trim = 0x2a3137; B.railing = 'metal'; B.ceiling = 0xf1efe9;
      B.box(-18.3, 18.3, 0, .04, -22.3, -3.7, STONE, 'tile');
      // the front is glass, with three doors; the back wall is solid with a few windows
      for (const y of [.04, UP]) { const h = y < 1 ? CEIL - .04 : TOP - UP;
        B.wall('x', -4, -18, 18, y, h, y < 1 ? [[-17.5, -11, 'g'], [-10, -7, 'd'], [-6, -2.4, 'g'], [-1.7, 1.7, 'd'], [2.4, 6, 'g'], [7, 10, 'd'], [11, 17.5, 'g']] : [[-17.5, -14.2, 'g'], [-13.4, -10.6, 'd'], [-9.8, -5.5, 'g'], [-4.6, 4.6, 'g'], [5.5, 9.8, 'g'], [10.6, 13.4, 'd'], [14.2, 17.5, 'g']], W);
        B.wall('x', -22, -18, 18, y, h, y < 1 ? [[-1.6, 1.6, 'd'], [-12, -9, 'w'], [9, 12, 'w']] : [[-13, -9.5, 'w'], [-3, 3, 'g'], [9.5, 13, 'w']], W);
        for (const s of [-1, 1]) B.wall('z', s * 18, -22, -4, y, h, y < 1 ? [[-12.8, -9.6, 'd'], [-8.4, -5, 'g']] : [[-18, -14, 'g'], [-11, -6, 'g']], W); }
      // ground: living room and kitchen on the left, studio and laundry on the right, a hall between them
      for (const s of [-1, 1]) {
        B.wall('z', s * 6, -22, -4, .04, CEIL - .04, [[-7.9, -5.2, 'd'], [-19.6, -16.8, 'd']], s < 0 ? TEAL : W);
        B.wall('x', -13.4, Math.min(s * 6, s * 18), Math.max(s * 6, s * 18), .04, CEIL - .04, [s < 0 ? [-10.6, -7.6, 'd'] : [7.6, 10.6, 'd']], W);
        // upstairs the rooms look onto the atrium over a landing each side
        B.wall('z', s * 7.8, -22, -4, UP, TOP - UP, [[-9.6, -7, 'd'], [-20.4, -17.8, 'd']], s < 0 ? W : 0xa9543f);
        B.wall('x', -13.4, Math.min(s * 7.8, s * 18), Math.max(s * 7.8, s * 18), UP, TOP - UP, [s < 0 ? [-15.8, -13, 'd'] : [13, 15.8, 'd']], W);
      }
      // the atrium: a hole from the front glass back to the landing, with a stair up each side of it
      const hole = [-4.2, 4.2, -15.4, -4.12];
      B.slab(-18, 18, -22, -4, UP, OAK, 'wood', [hole]);
      for (const s of [-1, 1]) { B.stairs(s * 3.1, -10.3, 'n', 2, .04, UP, OAK); B.rail('z', s * 4.25, -15.4, -4.15, UP); B.rail('z', s * 2.05, -15.4, -11.8, UP - .9); }
      B.rail('x', -15.45, -2, 2, UP);
      // balconies, with a gap in the rail over a heap of mattresses
      for (const s of [-1, 1]) { const a = s * 8, b = s * 16;
        B.slab(Math.min(a, b), Math.max(a, b), -3.9, -1.5, UP, STONE, 'tile', [], W);
        for (const x of [s * 8.3, s * 15.7]) B.box(x - .15, x + .15, 0, UP - .22, -1.95, -1.65, B.trim, 'metal');
        B.rail('x', -1.55, Math.min(a, s * 10.4), Math.max(a, s * 10.4), UP); B.rail('x', -1.55, Math.min(b, s * 13.6), Math.max(b, s * 13.6), UP);
        for (const x of [a, b]) B.rail('z', x, -3.88, -1.5, UP);
        for (let i = 0; i < 3; i++) B.box(s * 12 - 1.75 + i * .12, s * 12 + 1.75 - i * .1, i * .17, (i + 1) * .17, -1.4, .5 - i * .05, [0xe7e2d4, 0x9fc0cf, 0xf0d9c4][i], 'carpet');
        B.soft.push([s * 12 - 1.9, s * 12 + 1.9, -1.5, .7]); B.lifts.push([s * 16.6, -20.4, .04, UP]); }
      // the roof, with a helipad, and a kitchen island and worktops that stay put
      B.box(-18.2, 18.2, TOP, TOP + .1, -22.2, -3.8, B.ceiling); B.box(-18.3, 18.3, TOP + .1, TOP + .3, -22.3, -3.7, 0x59656b, 'concrete');
      B.box(-16.9, -13.2, .04, .94, -15, -14.1, 0x38444a, 'stone'); B.box(-14.6, -9.4, .04, .94, -21.8, -21.1, 0xdedbd2, 'stone'); B.box(8.6, 13, .04, .94, -21.8, -21.1, 0xdedbd2, 'stone');
      B.put(.04, ['sofa', -12, -11.9, 0], ['ctable', -12, -9.6], ['tv', -12, -5, 2], ['armchair', -15.6, -8.6, 1], ['lamp', -17, -12.6], ['plant', -7, -12.4], ['bookshelf', -14.5, -12.9, 0], ['piano', -8.6, -10.6, 1], ['sunprint', -16.9, -5],
        ['fridge', -17.2, -17.4, 1], ['table', -9.9, -17.4], ['chair', -10.8, -16.4, 2], ['chair', -9, -16.4, 2], ['chair', -10.8, -18.4], ['chair', -9, -18.4], ['microwave', -13.8, -21.5, 0, .9], ['kettle', -12, -21.5, 0, .9], ['mug', -15, -14.5, 0, .9],
        ['desk', 12, -12.4, 0], ['computer', 14.4, -12.4], ['officechair', 12, -11, 2], ['globe', 16.8, -12.6], ['radio', 16.8, -5], ['plant', 7, -12.4], ['armchair', 9.6, -6.2, 2], ['washer', 7.2, -21], ['washer', 14.4, -21], ['toolbox', 10.4, -21.5, 0, .9], ['bin', 7, -14.4], ['smallbox', 9.5, -16.8],
        ['plant', -1.6, -20.6], ['plant', 1.6, -20.6], ['bench', 0, -14.4]);
      B.put(UP, ['bed', -14, -8.2, 0], ['wardrobe', -17.3, -12.3, 1], ['drawers', -9, -12.7, 0], ['crystalLamp', -10.6, -6], ['lamp', -17.2, -5.2], ['bathtub', -11, -20.6, 1], ['toilet', -8.9, -15], ['plant', -12.6, -14.4],
        ['bed', 14, -8.2, 0], ['tv', 9, -5.2, 2], ['teddy', 16.8, -11.8], ['computer', 9.2, -12.6], ['grandclock', 12.4, -14.1], ['bookshelf', 9, -21.3], ['candelabra', 13.6, -18.4], ['sunprint', 11.4, -15], ['sofa', 0, -20.4, 2], ['ctable', 0, -18.4]);
      B.gold.push([-12, -17, .04], [13, -7, .04], [-12, -16.5, UP], [12, -17, UP], [0, -17, UP]);
    },
    dress(k, B) {
      const ink = 0x22292e, gold = 0xffc673, warm = 0xffe2b0;
      for (const s of [-1, 1]) {
        k.box(s * 16.6, 1.35, -21.86, 1.9, 2.6, .06, ink, 'metal'); k.box(s * 16.6, .066, -20.4, 2.5, .05, 2.5, 0xffbf60, 'metal'); for (const d of [-1.2, 1.2]) k.box(s * 16.6 + d, .1, -20.4, .07, .03, 2.4, 0x81fff2, 'lit'); k.sign(s * 16.6, 2.86, -21.8, 2, .36, 'LIFT  ▲', ink, gold, 0);
        k.box(s * 16.6, UP + 1.35, -21.86, 1.9, 2.6, .06, ink, 'metal'); k.box(s * 16.6, UP + .03, -20.4, 2.5, .05, 2.5, 0xffbf60, 'metal'); for (const d of [-1.2, 1.2]) k.box(s * 16.6 + d, UP + .065, -20.4, .07, .03, 2.4, 0x81fff2, 'lit'); k.sign(s * 16.6, UP + 2.86, -21.8, 2, .36, 'LIFT  ▼', ink, gold, 0);
        k.sign(s * 12, UP + .5, -1.46, 2.6, .34, 'DROP  ZONE', 0xd8432f, 0xfff1d0, 0);
        for (const [x, z] of [[12, -8.6], [12, -17.6]]) { k.box(s * x, CEIL - .03, z, 4.6, .05, .12, warm, 'lit'); k.box(s * x, TOP - .04, z, 4.6, .05, .12, warm, 'lit'); }
        for (let i = 0; i < 7; i++) k.box(s * (6.2 + (i % 2) * .02) * 1, 1.6, -9.6 - i * .5, .05, 2.2, .16, i % 2 ? 0xb98a5c : 0x8d6541, 'wood');
      }
      // rugs, a chandelier of rods over the atrium, and the roof
      for (const [x, z, w, d, y, c] of [[-12, -9.3, 6.5, 4.6, .04, 0x27505c], [12, -7.6, 6, 4.4, .04, 0xb4553d], [-14, -8.4, 4.6, 4.4, UP, 0xd9c9a8], [14, -8.4, 4.6, 4.4, UP, 0x35667a], [0, -19.2, 5.4, 3.6, UP, 0x7b3f35]]) k.box(x, y + .012, z, w, .018, d, c, 'carpet');
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .35 + i * .1, x = Math.cos(a) * r, z = -7.6 + Math.sin(a) * r, l = 1.2 + i % 3 * .5; k.box(x, TOP - l / 2, z, .02, l, .02, ink, 'metal'); k.box(x, TOP - l - .25, z, .09, .5, .09, warm, 'lit'); }
      k.cyl(0, TOP + .33, -13, 4.6, .05, 0x3b474c, 'concrete', 40); k.floorRing ? 0 : 0; for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; k.box(Math.cos(a) * 4.2, TOP + .37, -13 + Math.sin(a) * 4.2, .5, .03, .2, 0xf4d35e, 'paint', 0, -a + Math.PI / 2); }
      for (const s of [-1, 1]) k.box(s * 1.05, TOP + .37, -13, .42, .03, 3.2, 0xf4f1e6, 'paint'); k.box(0, TOP + .37, -13, 1.8, .03, .42, 0xf4f1e6, 'paint');
      for (const [x, z] of [[-13, -17], [-10.4, -17], [13, -17]]) { k.box(x, TOP + .8, z, 1.9, 1, 1.4, 0xb9c0c0, 'metal'); k.cyl(x, TOP + 1.33, z, .5, .06, ink, 'metal', 16); } k.box(13, TOP + 1.1, -8, 4, 1.6, 3, 0xdad6cc, 'plaster'); k.box(13, TOP + 1.94, -8, 4.3, .12, 3.3, ink, 'metal');
      for (const [x1, x2, z, w] of [[-18.3, 18.3, -3.66, .1], [-18.3, 18.3, -22.34, .1]]) k.box(0, TOP + .5, z, 36.7, .5, w, 0xe9e6df, 'plaster'); for (const s of [-1, 1]) k.box(s * 18.34, TOP + .5, -13, .1, .5, 18.7, 0xe9e6df, 'plaster');
      k.box(0, UP - .12, -3.84, 15.6, .42, .1, ink, 'metal'); k.sign(0, UP + 2.9, -3.8, 8.4, .62, 'SKYLINE  PENTHOUSE', 0x16364a, 0xffbf60, 0);
      // the towers all round
      [[-31, -20, 9, 26], [-33, -4, 8, 19], [31, -18, 9, 30], [33, -1, 8, 17], [-17, -36, 10, 24], [0, -38, 11, 34], [18, -36, 10, 21], [-16, 31, 11, 20], [3, 33, 10, 27], [20, 31, 10, 18]].forEach(([x, z, w, h], i) => tower(k, x, z, w, h, [0x49697a, 0x8b7767, 0x596a80, 0x7c8a86][i % 4], i));
    },
  };
  function tower(k, x, z, w, h, c, n) {
    k.box(x, h / 2, z, w, h, w, c, 'concrete'); k.box(x, h + .3, z, w * .6, .8, w * .6, 0x4a5258, 'metal');
    const rows = Math.floor(h / 2.6);
    for (let i = 0; i < rows; i++) for (const [dx, dz, along] of [[0, 1, 1], [0, -1, 1], [1, 0, 0], [-1, 0, 0]]) {
      if ((x > 0 && dx > 0) || (x < 0 && dx < 0) && Math.abs(x) > 25 || (z > 20 && dz > 0) || (z < -30 && dz < 0)) continue;   // the sides nobody sees
      k.box(x + dx * (w / 2 + .02), 1.9 + i * 2.6, z + dz * (w / 2 + .02), along ? w * .86 : .06, 1.25, along ? .06 : w * .86, (i * 7 + n * 3) % 5 === 0 ? 0xffe0a3 : 0x9cc4d6, 'paint');
      for (const e of [-.25, 0, .25]) k.box(x + dx * (w / 2 + .05) + (along ? w * e : 0), 1.9 + i * 2.6, z + dz * (w / 2 + .05) + (along ? 0 : w * e), along ? .14 : .06, 1.3, along ? .06 : .14, c, 'paint');
    }
  }

  // ---------- Midnight Museum: a rotunda two floors high with the long-necked dinosaur, galleries round it ----------
  const museum = {
    name: 'Midnight Museum', colors: [0x5e1831, 0xf4be6f], ground: [0x5f6f55, 'grass'],
    look: { sky: [0x1d1838, 0xd9825b, 0x2d2a35] },
    plan(B) {
      const RED = 0x7a2740, GREEN = 0x2f5a4c, BLUE = 0x2c4468, MARBLE = 0xd9d2c4, OUT = 0xcfc3aa; B.trim = 0xb98b45; B.railing = 'metal'; B.ceiling = 0xe6dfd0;
      B.box(-18.3, 18.3, 0, .04, -22.3, -3.7, MARBLE, 'tile');
      B.wall('x', -4, -18, 18, .04, TOP - .04, [[-10, -7, 'd'], [-1.7, 1.7, 'd'], [7, 10, 'd']], OUT, 'plaster', .4);
      B.wall('x', -22, -18, 18, .04, CEIL - .04, [[-2, 2, 'd']], OUT, 'plaster', .4); B.wall('x', -22, -18, 18, UP, TOP - UP, [[-3, -1, 'w'], [1, 3, 'w']], OUT, 'plaster', .4);
      for (const s of [-1, 1]) {
        B.wall('z', s * 18, -22, -4, .04, CEIL - .04, [[-7.9, -5.2, 'd']], OUT, 'plaster', .4); B.wall('z', s * 18, -22, -4, UP, TOP - UP, [[-11.6, -8.6, 'o']], OUT, 'plaster', .4);
        // ground: two galleries each side; the doors are before the laser line (z -9) and behind it
        B.wall('z', s * 6.6, -22, -4, .04, CEIL - .04, [[-8, -5.2, 'd'], [-13, -10.4, 'd'], [-20.2, -17.4, 'd']], s < 0 ? RED : BLUE);
        B.wall('x', -14.6, Math.min(s * 6.6, s * 15.2), Math.max(s * 6.6, s * 15.2), .04, CEIL - .04, [s < 0 ? [-12.4, -9.4, 'd'] : [9.4, 12.4, 'd']], s < 0 ? RED : BLUE);
        // upstairs: one long gallery split by a wall, open to the rotunda over a balustrade
        B.wall('x', -12.6, Math.min(s * 8.8, s * 18), Math.max(s * 8.8, s * 18), UP, TOP - UP, [s < 0 ? [-14.6, -11.4, 'd'] : [11.4, 14.6, 'd']], s < 0 ? GREEN : RED);
        B.stairs(s * 16.6, -15.6, 'n', 2.3, .04, UP, MARBLE, 'stone');
        B.rail('z', s * 15.4, -20.7, -15.5, UP); B.rail('x', -15.5, Math.min(s * 15.4, s * 17.8), Math.max(s * 15.4, s * 17.8), UP);
        B.rail('z', s * 6.6, -16.6, -4.2, UP);
        // pillars round the rotunda, and the porch in front
        for (const z of [-6.5, -14.6]) B.box(s * 6 - .38, s * 6 + .38, .04, UP - .22, z - .38, z + .38, MARBLE, 'stone');
        for (const x of [4.6, 11.4, 15.6]) { B.box(s * x - .42, s * x + .42, 0, .3, -2.62, -1.78, MARBLE, 'stone'); B.box(s * x - .3, s * x + .3, .3, 5.9, -2.5, -1.9, MARBLE, 'stone'); B.box(s * x - .42, s * x + .42, 5.9, 6.2, -2.62, -1.78, MARBLE, 'stone'); }
        B.box(s * 13.6 - 2.1, s * 13.6 + 2.1, 0, .9, -.9, .1, 0, 'grass', 2);   // the hedge
        // straw for the crates, under the big side openings
        B.box(s * 19.05 - .7, s * 19.05 + .7, 0, .55, -11.7, -8.5, 0xd9b45a, 'grass'); B.soft.push([s * 19 - .95, s * 19 + .95, -12, -8.2]);
        // plinths that stay put
        for (const [x, z] of [[11, -7], [11, -18]]) { B.box(s * x - .6, s * x + .6, .04, .8, z - .6, z + .6, MARBLE, 'stone'); }
        B.box(s * 11.6 - 1.4, s * 11.6 + 1.4, UP, UP + .8, -8.6, -7.6, MARBLE, 'stone');
      }
      B.slab(-18, 18, -22, -4, UP, 0x9c6b43, 'wood', [[-6.5, 6.5, -16.6, -4.2], [-17.8, -15.4, -20.7, -15.6], [15.4, 17.8, -20.7, -15.6]]);
      B.rail('x', -16.65, -6.5, 6.5, UP);
      B.box(-16.6, 16.6, 6.2, TOP, -2.8, -3.8, MARBLE, 'stone'); B.box(-18.2, 18.2, TOP, TOP + .1, -22.2, -2.7, B.ceiling); B.box(-18.3, 18.3, TOP + .1, TOP + .35, -22.3, -2.6, 0x54605c, 'concrete');
      B.box(-3.4, 3.4, .04, .42, -14.4, -10.6, 0x6b4a33, 'wood');   // the dinosaur's stand
      B.put(.04, ['globe', -9, -6], ['bench', -14, -6.4], ['candelabra', -16.6, -5.4], ['sunprint', -12.4, -12.6], ['piano', -9.2, -11.6, 1], ['armchair', -15.4, -12.4, 1], ['grandclock', -16.8, -14.2, 1], ['sofa', -11.4, -20.6, 2], ['lamp', -8, -16], ['ctable', -11, -16.4], ['bookshelf', -8.2, -21.2, 0], ['radio', -14.2, -16],
        ['globe', 9, -6], ['bench', 14, -6.4], ['toolbox', 16.6, -5.4], ['sunprint', 12.4, -12.6], ['desk', 9.4, -12, 1], ['computer', 8.4, -13.9], ['officechair', 10.6, -11.2, 3], ['grandclock', 16.8, -14.2, 3], ['bathtub', 11.4, -20.6, 0], ['lamp', 8, -16], ['bin', 14.2, -16], ['fridge', 8, -21.1, 0],
        ['plant', -4.8, -20.8], ['plant', 4.8, -20.8], ['table', 0, -18.6], ['chair', -1, -17.6, 2], ['chair', 1, -17.6, 2], ['smallbox', -4.6, -17], ['smallbox', 4.6, -17]);
      B.put(UP, ['crystalLamp', -12, -5.4], ['sunprint', -9, -11.9], ['teddy', -15.4, -10.8], ['tv', -11.6, -8.1, 0, .8], ['bed', -11.4, -17.4], ['wardrobe', -9, -21.3], ['drawers', -12.4, -21.3], ['candelabra', -14.4, -14],
        ['crystalLamp', 12, -5.4], ['sunprint', 9, -11.9], ['microwave', 15.4, -10.8], ['computer', 11.6, -8.1, 0, .8], ['armchair', 11.4, -17.4], ['piano', 11.4, -20.6, 0], ['globe', 14.4, -14], ['bookshelf', 8.6, -21.3], ['sofa', 0, -20.9, 2], ['ctable', 0, -18.8]);
      B.gold.push([0, -19.8, .04], [-14, -20.6, .04], [13, -12, .04], [-14, -6.6, UP], [14, -19, UP]);
    },
    dress(k) {
      const brass = 0xd2a04c, ink = 0x2a2226, bone = 0xe9dfc6, night = 0x2a2c46, warm = 0xffd99a;
      // the laser line that starts a lockdown
      for (const s of [-1, 1]) { k.box(s * 4.05, .42, -9, 5.1, .035, .035, 0xff2634, 'lit'); k.box(s * 11.35, .42, -9, 9.2, .035, .035, 0xff2634, 'lit'); for (const x of [1.5, 6.38, 6.82, 15.95]) k.box(s * x, .27, -9, .16, .5, .2, ink, 'metal'); k.sign(s * 8.5, 2.9, -3.78, 2.6, .36, s < 0 ? 'ANTIQUITIES' : 'INVENTIONS', 0x5e1831, 0xf4be6f, 0); k.sign(s * 8.5, 2.85, -4.24, 2.8, .36, 'VANS  /  EXIT', 0x12694c, 0xfff1d0, Math.PI); }
      dinosaur(k, bone, ink);
      // pictures in gilt frames along every gallery wall
      const art = [[0x317780, 0xf2b35c], [0xbc6237, 0xf3e0bc], [0x6a5a94, 0xe7a0a0], [0x55744a, 0xf0e2a8], [0xaa9958, 0x31424f]];
      const frame = (x, y, z, ry, w, h, i) => k.at(x, y, z, ry, () => { const [a, b] = art[i % 5]; k.box(0, 0, .03, w + .24, h + .24, .06, brass, 'metal'); k.box(0, 0, .065, w, h, .03, a, 'paint'); k.box(0, -h * .28, .085, w * .96, h * .36, .015, b, 'paint'); k.cyl(w * .22 * (i % 2 ? 1 : -1), h * .14, .085, h * .13, .015, b, 'paint', 18); if (i % 3 === 0) for (let j = 0; j < 4; j++) k.box(-w * .3 + j * w * .2, -h * .08, .095, w * .09, h * (.14 + j % 2 * .1), .012, a, 'paint'); k.box(0, h / 2 + .3, .14, w * .6, .05, .09, warm, 'lit'); });
      let n = 0;
      for (const s of [-1, 1]) {
        for (const [x, y, w] of [[9.2, 1.75, 1.6], [13.6, 1.75, 2], [9.4, UP + 1.65, 1.6], [13, UP + 1.65, 2.2]]) frame(s * x, y, -21.79, 0, w, 1.25, n++);
        for (const z of [-6.2, -11.6]) { frame(s * 17.79, y0(1.75), z + (z < -9 ? 2.9 : 0), -s * Math.PI / 2, 1.5, 1.15, n++); }
        for (const z of [-7, -18]) frame(s * 17.79, UP + 1.65, z, -s * Math.PI / 2, 1.9, 1.2, n++);
        for (const [x, w] of [[7.7, 1.1], [13.9, 1.3]]) frame(s * x, 1.75, -14.47, 0, w, 1.1, n++);
        // rope stands beside the doors, runners, glass cases on the plinths
        for (const z of [-7, -18]) { k.box(s * 11, 1.28, z, 1, .95, 1, 0xbfe0e6, 'paint'); k.box(s * 11, 1.78, z, 1.08, .06, 1.08, brass, 'metal'); k.box(s * 11, .84, z, 1.08, .06, 1.08, brass, 'metal'); for (const a of [-.5, .5]) for (const b of [-.5, .5]) k.box(s * 11 + a, 1.3, z + b, .05, .96, .05, brass, 'metal'); vase(k, s * 11 + .505 * 0, .87, z + .53 * 0, n++); }
        k.box(s * 12, CEIL - .03, -11, .3, .05, 5, warm, 'lit'); k.box(s * 11, CEIL - .03, -18.4, .3, .05, 4, warm, 'lit'); k.box(s * 12, TOP - .03, -8.4, .3, .05, 6, warm, 'lit'); k.box(s * 12, TOP - .03, -17.4, .3, .05, 6, warm, 'lit');
        k.box(s * 11.6, UP + .012, -8.6, 5, .018, 7, 0x6c2336, 'carpet'); k.box(s * 11, UP + .012, -17.4, 5, .018, 6.6, 0x2c4468, 'carpet');
        for (const x of [4.6, 11.4, 15.6]) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; k.box(s * x + Math.cos(a) * .3, 3.1, -2.2 + Math.sin(a) * .3, .09, 5.5, .09, 0xeae3d2, 'stone', 0, -a); }
        k.box(s * 13.6, 3.6, -2.35, 1.5, 4.6, .05, 0x6c1f38, 'carpet'); k.sign(s * 13.6, 4.4, -2.3, 1.3, .5, s < 0 ? 'GIANTS' : 'GOLD', 0x6c1f38, 0xf4be6f, 0);
      }
      function y0(v) { return v; }
      k.box(0, .052, -6.4, 3.2, .02, 4.6, 0x7a1f33, 'carpet'); k.box(0, .052, -18.6, 3.2, .02, 6.4, 0x7a1f33, 'carpet');
      // pediment, name and roof lights
      for (const s of [-1, 1]) k.beam([s * 16.9, TOP + .35, -2.7], [0, TOP + 2.9, -2.7], .34, 0xd9d2c4, 'stone', .5);
      for (let i = 0; i < 10; i++) k.box(0, TOP + .47 + i * .245, -2.85, 32.4 * (1 - (i + .5) / 10.4), .25, .2, 0xcfc3aa, 'stone');
      k.sign(0, 6.42, -2.72, 12, .44, 'MIDNIGHT  MUSEUM', 0xd9d2c4, 0x5e1831, 0, false); k.cyl(0, TOP + 1.3, -2.7, .62, .12, brass, 'metal', 24); k.mesh ? 0 : 0;
      for (const x of [-4, 0, 4]) { k.box(x, TOP - .02, -10.4, 2.9, .05, 9.4, brass, 'metal'); k.box(x, TOP - .05, -10.4, 2.6, .03, 9.1, 0xbcd6ea, 'lit'); for (let i = -2; i <= 2; i++) k.box(x, TOP - .07, -10.4 + i * 1.85, 2.6, .04, .09, brass, 'metal'); k.box(x, TOP + .42, -10.4, 3, .16, 9.6, brass, 'metal'); k.box(x, TOP + .52, -10.4, 2.7, .1, 9.3, 0x6d8fb0, 'paint'); for (let i = -2; i <= 2; i++) k.box(x, TOP + .58, -10.4 + i * 1.85, 2.7, .05, .09, brass, 'metal'); }
      for (const s of [-1, 1]) { k.lampPost(s * 5.6, 0, 3.2, 3.5); k.lampPost(s * 17.4, 0, 3.2, 3.5); hedge(k, s * 13.6, -.4, 4.2, 1); }
    },
  };
  function vase(k, x, y, z, i) { const c = [0xb5532f, 0x2f7f7a, 0xd4a13f, 0x7a4f8c][i % 4]; for (const s of [-1, 1]) for (const a of [0, 1]) k.at(x, y, z, a * Math.PI / 2, () => { k.box(0, .4, s * .507, .18, .62, .012, c, 'paint'); k.box(0, .36, s * .512, .36, .3, .012, c, 'paint'); k.box(0, .74, s * .512, .26, .06, .012, c, 'paint'); k.box(0, .36, s * .517, .36, .05, .012, 0xf3e6c8, 'paint'); }); }
  function hedge(k, x, z, w, d) { k.box(x, .45, z, w, .9, d, 0x3e6a3a, 'grass'); k.box(x, .93, z, w * .97, .1, d * .86, 0x548349, 'grass'); }
  // A long-necked skeleton on the stand in the rotunda: spine, ribs, legs, and a neck reaching up past the gallery
  function dinosaur(k, bone, ink) {
    const P = []; for (let i = 0; i <= 34; i++) { const t = i / 34, x = -6.1 + t * 11.6; P.push([x, t < .34 ? 1.1 + Math.sin(t / .34 * Math.PI / 2) * 1.5 : t < .62 ? 2.6 + Math.sin((t - .34) / .28 * Math.PI) * .22 : 2.6 + ((t - .62) / .38) ** 1.35 * 2.9, -12.5 + Math.sin(t * 5) * .35]); }
    for (let i = 0; i < 34; i++) { const t = i / 34, r = t < .34 ? .05 + t * .35 : t < .62 ? .19 : .18 - (t - .62) * .25; k.pipe(P[i], P[i + 1], r * .6, bone, 'stone', 7); k.box(P[i][0], P[i][1] + r * .7, P[i][2], .09, r * 2.2, .07, bone, 'stone'); k.box(P[i][0], P[i][1], P[i][2], .1, r * 1.3, r * 2.1, bone, 'stone'); }
    for (let i = 12; i < 21; i++) { const [x, y, z] = P[i], h = 1.15 - Math.abs(i - 16) * .1; for (const s of [-1, 1]) { k.pipe([x, y, z], [x + .05, y - h * .45, z + s * .72], .045, bone, 'stone', 6); k.pipe([x + .05, y - h * .45, z + s * .72], [x + .12, y - h, z + s * .32], .04, bone, 'stone', 6); } }
    for (const [i, out] of [[12, .62], [20, .55]]) { const [x, y, z] = P[i]; k.box(x, y - .1, z, .5, .3, 1, bone, 'stone'); for (const s of [-1, 1]) { k.pipe([x, y - .15, z + s * out], [x + .22, 1.35, z + s * (out + .1)], .11, bone, 'stone', 8); k.pipe([x + .22, 1.35, z + s * (out + .1)], [x - .02, .52, z + s * (out + .08)], .085, bone, 'stone', 8); k.box(x + .1, .48, z + s * (out + .08), .5, .12, .34, bone, 'stone'); } }
    const [x, y, z] = P[34]; k.box(x + .28, y + .02, z, .62, .26, .32, bone, 'stone', 0, 0, -.25); k.box(x + .34, y - .2, z, .5, .08, .26, bone, 'stone', 0, 0, -.42); for (const s of [-1, 1]) k.box(x + .22, y + .09, z + s * .165, .1, .1, .02, ink, 'paint');
    for (const i of [7, 16, 26]) k.box(P[i][0], (P[i][1] + .42) / 2, P[i][2], .05, P[i][1] - .42, .05, ink, 'metal'); k.sign(0, .25, -10.57, 2.6, .26, 'DIPLODOCUS', 0x2a2226, 0xf4be6f, 0);
  }

  // ---------- Westgate Mansion: a hall with a grand staircase, six rooms down and four bedrooms up ----------
  const mansion = {
    name: 'Westgate Mansion', colors: [0x385843, 0xf7ebcb], ground: [0x6f9a55, 'grass'],
    look: { sky: [0x4f8fd6, 0xcfe8ff, 0x8aa36a] },
    plan(B) {
      const BRICK = 0xa4523d, CREAM = 0xf0e4cb, SAGE = 0x8fa684, ROSE = 0xc98f86, BLUE = 0x7f9db5, OAK = 0x8a5a38; B.trim = 0xf4ead4; B.railing = 'wood'; B.ceiling = 0xf3ecdc;
      B.box(-18.3, 18.3, 0, .04, -22.3, -3.7, OAK, 'wood');
      const win = (a, w = 1.9) => [a - w / 2, a + w / 2, 'w'];
      B.wall('x', -4, -18, 18, .04, CEIL - .04, [win(-15.6), win(-12.4), [-10, -7, 'd'], [-1.7, 1.7, 'd'], [7, 10, 'd'], win(12.4), win(15.6)], BRICK, 'brick', .34);
      B.wall('x', -4, -18, 18, UP, TOP - UP, [win(-16), [-13.4, -10.6, 'd'], win(-7.6), [-1.4, 1.4, 'd'], win(7.6), [10.6, 13.4, 'd'], win(16)], BRICK, 'brick', .34);
      B.wall('x', -22, -18, 18, .04, CEIL - .04, [win(-14), win(-9), [-4.6, -2.6, 'd'], [2.6, 4.6, 'd'], win(9), win(14)], BRICK, 'brick', .34); B.wall('x', -22, -18, 18, UP, TOP - UP, [win(-14), win(-9), win(0, 3), win(9), win(14)], BRICK, 'brick', .34);
      for (const s of [-1, 1]) {
        const a = Math.min(s * 5.4, s * 18), b = Math.max(s * 5.4, s * 18), low = s < 0 ? SAGE : ROSE, up = s < 0 ? BLUE : CREAM;
        B.wall('z', s * 18, -22, -4, .04, CEIL - .04, [win(-19), [-12.9, -10.1, 'd'], win(-6.8)], BRICK, 'brick', .34); B.wall('z', s * 18, -22, -4, UP, TOP - UP, [win(-18), win(-8)], BRICK, 'brick', .34);
        B.wall('z', s * 5.4, -22, -4, .04, CEIL - .04, [[-8.2, -5.4, 'd'], [-20, -17.2, 'd']], low);
        B.wall('x', -14, a, b, .04, CEIL - .04, [s < 0 ? [-16.4, -13.6, 'd'] : [13.6, 16.4, 'd']], low); B.wall('z', s * 11.4, -22, -14, .04, CEIL - .04, [[-16.9, -14.4, 'd']], low);
        // the landing runs all round the hall; four bedrooms open off it
        B.wall('z', s * 7, -22, -4, UP, TOP - UP, [[-9.8, -7.2, 'd'], [-19.6, -17, 'd']], up); B.wall('x', -13.4, Math.min(s * 7, s * 18), Math.max(s * 7, s * 18), UP, TOP - UP, [s < 0 ? [-16.6, -14, 'd'] : [14, 16.6, 'd']], up);
        B.box(s * 5.9 - 1.4, s * 5.9 + 1.4, 0, .9, -1.55, -.65, 0, 'grass', 2);   // the hedge
        // side balconies over the pool (left) and the hay cart (right)
        const p = s * 9.4, q = s * 14.6; B.slab(Math.min(p, q), Math.max(p, q), -3.83, -1.7, UP, 0xd8c7a6, 'stone', [], CREAM); for (const x of [s * 9.7, s * 14.3]) B.box(x - .17, x + .17, 0, UP - .22, -2.2, -1.86, CREAM, 'stone');
        for (const x of [p, q]) B.rail('z', x, -3.8, -1.7, UP); B.rail('x', -1.75, Math.min(p, s * 10.7), Math.max(p, s * 10.7), UP); B.rail('x', -1.75, Math.min(q, s * 13.3), Math.max(q, s * 13.3), UP);
      }
      // the grand staircase: one wide flight up the middle to the back landing
      B.slab(-18, 18, -22, -4, UP, OAK, 'wood', [[-4.6, 4.6, -16.1, -4.17]]);
      B.stairs(0, -11, 'n', 3.6, .04, UP, 0xe9dcc2, 'stone');
      for (const s of [-1, 1]) { B.rail('z', s * 4.65, -16.1, -4.2, UP); B.rail('x', -16.15, Math.min(s * 1.85, s * 4.65), Math.max(s * 1.85, s * 4.65), UP); for (let i = 0; i < 5; i++) B.rail('z', s * 1.75, -11.9 - i * .9, -11 - i * .9, .1 + i * .62); }
      // the porch: four columns and a balcony over the front door
      B.slab(-3.6, 3.6, -3.83, -1.1, UP, 0xd8c7a6, 'stone', [], CREAM); for (const x of [-3.2, 3.2]) { B.box(x - .24, x + .24, 0, UP - .22, -1.6, -1.12, CREAM, 'stone'); B.rail('z', x * 1.11, -3.8, -1.1, UP); } B.rail('x', -1.15, -3.6, 3.6, UP);
      // attic floor (the roofs stand on it), chimney breasts and the kitchen's worktop
      B.box(-18.3, 18.3, TOP, TOP + .25, -22.3, -3.7, CREAM, 'plaster');
      for (const s of [-1, 1]) B.box(s * 17.1, s * 17.85, .04, CEIL, -9.6, -8, 0x8b4634, 'brick');
      B.box(12, 17, .04, .94, -21.8, -21.15, 0xe2d8c2, 'wood'); B.box(13.6, 15.6, .04, .94, -18.2, -17.2, 0xe2d8c2, 'wood');
      // the pool: shallow water to drop things in
      B.box(-16.2, -9.2, 0, .1, -1.3, 3, 0x2fb7cc, 'tile'); for (const [x1, x2, z1, z2] of [[-16.5, -8.9, -1.6, -1.3], [-16.5, -8.9, 3, 3.3], [-16.5, -16.2, -1.3, 3], [-9.2, -8.9, -1.3, 3]]) B.box(x1, x2, 0, .2, z1, z2, CREAM, 'stone'); B.soft.push([-16.3, -9.1, -1.7, 3.1]);
      B.box(10.3, 13.7, .35, .75, -1.5, .9, 0xd9b45a, 'grass'); B.box(10.2, 13.8, .22, .36, -1.6, 1, 0x7a5236, 'wood'); for (const x of [10.9, 13.1]) for (const z of [-1.62, 1.02]) B.box(x - .36, x + .36, 0, .7, z - .06, z + .06, 0x5b3b27, 'wood'); B.soft.push([10, 14, -1.7, 1.2]);
      B.put(.04, ['bookshelf', -17.4, -5.6, 1], ['bookshelf', -12.9, -13.4, 0], ['bookshelf', -9.2, -13.4, 0], ['armchair', -14.6, -9.4, 1], ['globe', -6.6, -12.8], ['desk', -9.6, -9.6, 0], ['lamp', -16.8, -13], ['candelabra', -6.4, -9.8],
        ['table', -14.6, -18.4], ['chair', -15.5, -17.4, 2], ['chair', -13.7, -17.4, 2], ['chair', -15.5, -19.4], ['chair', -13.7, -19.4], ['crystalLamp', -17, -21], ['toolbox', -6.6, -15], ['wheelbarrow', -8.4, -20.6], ['bin', -10.6, -21.2],
        ['piano', 12.6, -12.4, 0], ['sofa', 9.4, -9.6, 1], ['ctable', 12, -8.6], ['tv', 16.6, -5.2, 3], ['radio', 6.6, -12.8], ['plant', 16.8, -13.2], ['sunprint', 6.4, -9.6], ['fridge', 17.2, -15, 3], ['microwave', 13, -21.5, 0, .9], ['kettle', 15.4, -21.5, 0, .9], ['mug', 14.4, -17.7, 0, .9], ['washer', 6.4, -21.2], ['washer', 7.8, -21.2], ['smallbox', 10.4, -15],
        ['grandclock', -4.4, -12.6, 1], ['plant', 4.5, -5], ['plant', -4.5, -5], ['bench', 0, -21]);
      B.put(UP, ['bed', -12.4, -11.4, 0], ['wardrobe', -8, -12.7, 0], ['teddy', -16.8, -5.2], ['lamp', -9.2, -5.2], ['bed', -12, -19.4, 0], ['drawers', -17.3, -15.6, 1], ['computer', -8.2, -21],
        ['bed', 12.4, -11.4, 0], ['drawers', 8, -12.8, 0], ['tv', 16.8, -5.4, 3], ['candelabra', 9.2, -5.2], ['bathtub', 12, -19.6, 1], ['toilet', 8, -21.2], ['wardrobe', 17.2, -16, 3], ['grandclock', -3, -21.4], ['armchair', 3, -20.8, 2], ['sunprint', 0, -18.4]);
      B.gold.push([-14, -11.6, .04], [9, -18, .04], [-15, -8, UP], [14.5, -18.5, UP], [0, -19.8, UP]);
    },
    dress(k) {
      const cream = 0xf4ead4, slate = 0x4d5663, oak = 0x5d3f2b, warm = 0xffdda0, green = 0x385843;
      // one long roof with a gable over each wing, chimneys and dormers
      k.at(0, TOP + .25, -13, Math.PI / 2, () => k.roof(0, 0, 0, 19.4, 37.4, 4.2, slate, 'tile', 0, cream));
      for (const s of [-1, 1]) { k.roof(s * 12, TOP + .25, -7.4, 8.6, 8, 2.9, slate, 'tile', 0, cream); k.window(s * 12, TOP + 1.25, -3.24, 1.3, 1.2, 0, 'lit', cream); k.box(s * 15.6, TOP + 3.3, -15.6, 1.3, 4.6, 1.3, 0x9a4b38, 'brick'); k.box(s * 15.6, TOP + 5.65, -15.6, 1.6, .2, 1.6, cream, 'stone'); for (const d of [-.3, .3]) k.cyl(s * 15.6 + d, TOP + 5.95, -15.6, .17, .5, 0xb5654a, 'stone', 10); }
      k.roof(0, TOP + .25, -6.3, 7.6, 5.8, 2.5, slate, 'tile', 0, cream); k.sign(0, TOP + 1, -3.22, 3.2, .5, 'WESTGATE', green, 0xf7ebcb, 0); k.box(0, TOP + .1, -3.7, 36.9, .36, .2, cream, 'stone'); k.box(0, UP - .1, -3.76, 36.5, .3, .14, cream, 'stone');
      // shutters, sills, ivy, lanterns
      for (const [x, y] of [[15.6, .04], [12.4, .04], [16, UP], [7.6, UP]]) for (const s of [-1, 1]) for (const e of [-1, 1]) { const sx = s * x + e * 1.22; if (Math.abs(sx) > 17.9) continue; k.box(sx, y + 1.65, -3.78, .42, 1.6, .08, green, 'wood'); for (let j = 0; j < 7; j++) k.box(sx, y + 1.02 + j * .21, -3.73, .36, .1, .05, 0x4f7a5c, 'wood', -.24); }
      for (const s of [-1, 1]) { for (let i = 0; i < 46; i++) { const a = i * 2.4, h = k.r() * 5.8; k.box(s * (17.7 - k.r() * (1.1 - h * .12)), .2 + h, -3.76, .32 + k.r() * .2, .26, .1, [0x3f6b38, 0x557f45, 0x2f5a33][i % 3], 'grass', 0, 0, a); }
        k.box(s * 2.15, 2.1, -3.72, .24, .42, .24, oak, 'metal'); k.box(s * 2.15, 2.1, -3.58, .15, .27, .05, 0xffcd79, 'lit'); k.sign(s * 12, UP + .5, -1.66, 2.3, .3, 'DROP  ZONE', 0xd8432f, 0xfff1d0, 0);
        k.lampPost(s * 6.2, 0, 3.6, 3.4); hedge(k, s * 5.9, -1.1, 2.8, .9); for (const z of [-7, -13.4, -19.8]) { k.cyl(s * 19, .35, z, .36, .7, 0xb5654a, 'stone', 12, .44); k.mesh ? k.cyl(s * 19, 1.15, z, .5, .95, 0x45713c, 'grass', 10, .2) : 0; }
        // fireplaces, rugs and lights
        k.box(s * 16.96, 1.45, -8.8, .3, .16, 2.1, cream, 'stone'); k.box(s * 17.06, .55, -8.8, .08, .9, 1, 0x241a18, 'works'); k.box(s * 17.02, .28, -8.8, .06, .26, .6, 0xff8a3c, 'lit'); k.picture ? 0 : 0;
        k.box(s * 11, .052, -8.6, 7, .02, 5.4, s < 0 ? 0x2f4f45 : 0x7c3540, 'carpet'); k.box(s * 14.6, .052, -18.4, 4.6, .02, 4, s < 0 ? 0x6b3a2c : 0xd8cdb4, s < 0 ? 'carpet' : 'tile'); k.box(s * 12.4, UP + .012, -9.6, 5.6, .018, 5.4, s < 0 ? 0xb9c7d2 : 0xc98f86, 'carpet'); k.box(s * 12, UP + .012, -18.4, 5.6, .018, 4.4, s < 0 ? 0x8fa684 : 0xe0d2b4, 'carpet');
        for (const [x, z, y] of [[11, -9, CEIL], [14.6, -18, CEIL], [8.4, -18, CEIL], [12, -9, TOP], [12, -18, TOP]]) { k.cyl(s * x, y - .2, z, .3, .16, cream, 'paint', 14, .16); k.cyl(s * x, y - .31, z, .24, .07, warm, 'lit', 14); } }
      // the hall: a red runner up the stairs, a chandelier, a portrait on the landing
      for (let i = 0; i < 17; i++) { k.box(0, .04 + (i + 1) * .1976 + .008, -11.15 - i * .3, 1.9, .016, .29, 0x8c2533, 'carpet'); k.box(0, .04 + (i + .5) * .1976, -10.99 - i * .3, 1.9, .2, .014, 0x8c2533, 'carpet'); }
      k.box(0, .052, -7.5, 2.2, .02, 6.6, 0x8c2533, 'carpet'); k.box(0, UP + .012, -18.8, 2.2, .018, 5, 0x8c2533, 'carpet');
      k.box(0, TOP - .7, -9, .05, 1.4, .05, 0xc9973f, 'metal'); for (const [r, y, n] of [[1.15, TOP - 1.5, 10], [.65, TOP - 1.15, 6]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * r, z = -9 + Math.sin(a) * r; k.pipe([0, TOP - 1.3, -9], [x, y, z], .025, 0xc9973f, 'metal', 5); k.cyl(x, y + .12, z, .035, .2, 0xfff3d6, 'paint', 8); k.cyl(x, y + .27, z, .035, .1, warm, 'lit', 8, .01); }
      // ripples, steps and a diving board at the pool
      for (let i = 0; i < 16; i++) k.box(-15.6 + k.r() * 5.8, .108, -.9 + k.r() * 3.5, .5 + k.r() * .8, .008, .06, 0xa9eef2, 'paint', 0, k.r() * .6); k.box(-12.7, .5, 3.1, .6, .08, 1.9, cream, 'paint'); k.box(-12.7, .3, 3.7, .5, .4, .3, 0x8b9298, 'metal');
      for (let i = 0; i < 40; i++) k.box(10.5 + k.r() * 3, .77 + k.r() * .1, -1.4 + k.r() * 2.2, .5, .05, .06, [0xe8c96d, 0xc99f45][i % 2], 'paint', 0, k.r() * 3);
    },
  };

  // ---------- Rolling Freight: two lines of boxcars either side of a raised platform, a signal box and a goods shed ----------
  const freight = {
    name: 'Rolling Freight', colors: [0x17334b, 0xe15a31], ground: [0x8c8577, 'dirt'],
    look: { sky: [0x5877b8, 0xf6d3c6, 0xc9d6e8] },
    plan(B) {
      const DECK = 1, PLANK = 0x8d6a4a, STONE = 0xa9a294, CARS = [0xa63d2b, 0x2c5a72, 0xc98a2e, 0x4d6b43, 0x6d3f52]; B.trim = 0xe15a31; B.railing = 'metal'; B.ceiling = 0x6b5a48;
      B.cars = [];
      // one boxcar: floor at platform height, a wide doorway each side (the side doors stand open), a roof
      const car = (x1, x2, z, c, front = true, back = true) => {
        const a = z - 1.65, b = z + 1.65, m = (x1 + x2) / 2, top = DECK + 2.7; B.cars.push([x1, x2, z, c]);
        B.box(x1, x2, .78, DECK, a, b, PLANK, 'wood'); B.box(x1 + .3, x2 - .3, .5, .78, a + .3, b - .3, 0x33383c, 'metal');
        for (const x of [x1, x2 - .14]) B.box(x, x + .14, DECK, top, a, b, c, 'metal');
        for (const [zz, open] of [[a, back], [b - .14, front]]) { if (open) { B.box(x1 + .14, m - 1.6, DECK, top, zz, zz + .14, c, 'metal'); B.box(m + 1.6, x2 - .14, DECK, top, zz, zz + .14, c, 'metal'); B.box(m - 1.6, m + 1.6, top - .3, top, zz, zz + .14, c, 'metal'); } else B.box(x1 + .14, x2 - .14, DECK, top, zz, zz + .14, c, 'metal'); }
        B.box(x1 - .05, x2 + .05, top, top + .14, a - .08, b + .08, 0x6a7074, 'metal');
      };
      // the platform between the lines, with steps down at the crossing and at both ends
      B.box(-17.6, 17.6, 0, DECK, -14.6, -11.1, STONE, 'concrete'); B.box(-17.6, 17.6, DECK, DECK + .02, -11.3, -11.1, 0xf4d35e, 'concrete', 1); B.box(-17.6, 17.6, DECK, DECK + .02, -14.6, -14.4, 0xf4d35e, 'concrete', 1);
      B.stairs(0, -9.35, 'n', 5.6, 0, DECK, STONE, 'concrete', .35);
      // the near line, either side of the crossing: in from the front by steps, or from the platform
      for (const [x1, x2, i] of [[-17.3, -10.9, 0], [-10.3, -3.9, 1], [3.9, 10.3, 2], [10.9, 17.3, 3]]) { car(x1, x2, -9.4, CARS[i]); const m = (x1 + x2) / 2; B.stairs(m, -6, 'n', 3, 0, DECK, PLANK, 'wood', .34); }
      // the far line: four boxcars, then an open wagon at each end to walk through to the back
      for (const [x1, x2, i] of [[-13.9, -7.4, 4], [-6.8, -.3, 2], [.3, 6.8, 0], [7.4, 13.9, 1]]) car(x1, x2, -16.3, CARS[i], true, i === 4 || i === 1);
      for (const s of [-1, 1]) { const a = Math.min(s * 14.5, s * 17.5), b = Math.max(s * 14.5, s * 17.5); B.box(a, b, .78, DECK, -17.95, -14.65, PLANK, 'wood'); B.box(a + .2, b - .2, .5, .78, -17.7, -14.9, 0x33383c, 'metal'); B.rail('z', s * 17.45, -17.9, -14.65, DECK); B.stairs(s * 16, -19.69, 's', 2.2, 0, DECK, PLANK, 'wood', .34); }
      for (const m of [-10.65, 10.65]) B.stairs(m, -19.66, 's', 3, 0, DECK, PLANK, 'wood', .34);
      // the signal box, up a stair at the back right, and its office underneath; the goods shed at the back left
      B.wall('x', -19.6, 1, 8.4, 0, CEIL, [[1.9, 4.7, 'd'], [5.6, 7.6, 'w']], 0x9a4b38, 'brick'); B.wall('x', -23.4, 1, 8.4, 0, CEIL, [[3.4, 5.6, 'w']], 0x9a4b38, 'brick'); B.wall('z', 1, -23.4, -19.6, 0, CEIL, [], 0x9a4b38, 'brick'); B.wall('z', 8.4, -23.4, -19.6, 0, CEIL, [], 0x9a4b38, 'brick');
      B.slab(.8, 8.6, -23.6, -19.4, UP, PLANK, 'wood'); B.stairs(13.7, -22.5, 'w', 1.9, 0, UP, PLANK, 'wood');
      B.wall('z', 8.4, -23.4, -19.5, UP, 2.7, [[-23.3, -21.5, 'd'], [-21.1, -19.9, 'w']], 0x2f5a4c, 'wood', .16); B.wall('z', 1, -23.4, -19.5, UP, 2.7, [[-22.6, -20.3, 'w']], 0x2f5a4c, 'wood', .16); B.wall('x', -23.4, 1, 8.4, UP, 2.7, [[2, 4.4, 'w'], [5, 7.4, 'w']], 0x2f5a4c, 'wood', .16); B.wall('x', -19.5, 1, 8.4, UP, 2.7, [[1.3, 3.1, 'w'], [3.4, 6, 'o'], [6.3, 8.1, 'w']], 0x2f5a4c, 'wood', .16);
      B.box(.5, 8.9, UP + 2.7, UP + 2.9, -23.9, -19.1, 0x39424a, 'metal'); B.soft.push([3, 6.4, -19.5, -18]); B.box(3.3, 6.1, 0, .6, -19.45, -18.15, 0xcdb27c, 'carpet');
      B.wall('x', -19.6, -9.6, -1.4, 0, 3, [[-7, -4, 'd']], 0x5b6f7a, 'metal'); B.wall('x', -23.4, -9.6, -1.4, 0, 3, [], 0x5b6f7a, 'metal'); B.wall('z', -9.6, -23.4, -19.6, 0, 3, [[-22.8, -20.2, 'd']], 0x5b6f7a, 'metal'); B.wall('z', -1.4, -23.4, -19.6, 0, 3, [], 0x5b6f7a, 'metal'); B.box(-9.9, -1.1, 3, 3.16, -23.7, -19.3, 0x8b4634, 'metal');
      // the platform's canopy, on posts
      for (const x of [-15.4, -8.6, 8.6, 15.4]) B.box(x - .12, x + .12, DECK, 4.5, -12.97, -12.73, 0x2c3c48, 'metal');
      for (const s of [-1, 1]) B.box(s * 6.6, s * 17.4, 4.5, 4.66, -14.9, -10.8, 0x8b4634, 'metal');
      // stacked containers in the corners of the yard
      for (const [x, y, z, c] of [[-16.6, 0, -21.6, 0x2c5a72], [-12.8, 0, -21.6, 0xc98a2e]]) { B.box(x - 1.7, x + 1.7, y, y + 2.5, z - 1.2, z + 1.2, c, 'metal'); } B.box(-16.4, -13, 2.5, 5, -22.8, -20.4, 0xa63d2b, 'metal'); B.box(15, 18.4, 0, 2.5, -23.6, -21.2, 0x4d6b43, 'metal');
      B.put(DECK, ['sofa', -15.8, -9.4, 1], ['lamp', -12, -10.3], ['armchair', -12, -8.8, 3], ['tv', -16.6, -8.2, 1], ['fridge', -9.4, -9.4, 1], ['microwave', -4.8, -10.4], ['kettle', -4.7, -8.5], ['washer', -4.9, -9.4, 3],
        ['bed', 5.4, -9.4, 0], ['drawers', 9.5, -9.4, 3], ['teddy', 9.4, -8.2], ['desk', 15.9, -9.5, 1], ['computer', 11.8, -8.5], ['officechair', 11.9, -10, 1], ['globe', 16.6, -8.2],
        ['piano', -12.7, -16.4, 1], ['candelabra', -8.4, -17.4], ['grandclock', -8.3, -15.9, 3], ['table', -5.6, -16.4, 1], ['chair', -1.3, -15.6], ['chair', -1.3, -17.2], ['crystalLamp', -3.4, -17.3], ['bathtub', 1.7, -16.3, 1], ['toilet', 6, -17.3], ['sunprint', 3.6, -17.3], ['bookshelf', 8.1, -16.3, 1], ['wardrobe', 13.1, -16.3, 3], ['radio', 12.8, -17.5],
        ['bench', -14, -12.9], ['smallbox', -10.6, -13.6], ['smallbox', -10.2, -12.6], ['bin', 6.2, -13.8], ['plant', -5.4, -13.9], ['bench', 12, -12.9], ['toolbox', 16.8, -13.6], ['wheelbarrow', -3.6, -12.9, 1], ['plant', 15.2, -16], ['chair', -16, -16.3]);
      B.put(0, ['desk', 6.6, -22.4], ['computer', 2.2, -22.6], ['bookshelf', 7.8, -21, 3], ['bin', 5.2, -22.8], ['sofa', -5.4, -22.6], ['tv', -2.4, -20.6, 3], ['fridge', -2.2, -22.6, 3], ['mug', -8.6, -22.8]);
      B.put(UP, ['armchair', 2.3, -20.6, 1], ['radio', 2, -22.7], ['ctable', 5, -22.4], ['globe', 7.5, -20.4], ['sunprint', 3.6, -22.8]);
      B.gold.push([-3, -16.3, DECK], [3.4, -16.3, DECK], [-7, -21.6, 0], [4.6, -21, UP], [14, -12.9, DECK]);
    },
    dress(k, B) {
      const ink = 0x242c33, steel = 0x8a9096, oak = 0x5b432f, orange = 0xe15a31, warm = 0xffdb9a;
      // rails, sleepers and ballast under both lines
      for (const z of [-9.4, -16.3]) { k.box(0, .05, z, 47, .1, 3.2, 0x7b756a, 'dirt'); for (let x = -23; x <= 23; x += .9) k.box(x, .12, z, .3, .1, 2.6, oak, 'wood'); for (const s of [-.75, .75]) { k.box(0, .24, z + s, 47, .14, .08, steel, 'metal'); k.box(0, .18, z + s, 47, .04, .18, steel, 'metal'); } for (const s of [-1, 1]) { k.box(s * 23.2, .7, z, .3, .3, 2.6, orange, 'wood'); for (const d of [-.8, .8]) k.beam([s * 23.2, .7, z + d], [s * 22.4, .15, z + d], .16, ink, 'metal'); } }
      // wheels, ribs, sliding doors, number plates and couplings
      B.cars.forEach(([x1, x2, z, c], n) => {
        const m = (x1 + x2) / 2; for (const x of [x1 + 1, x1 + 1.9, x2 - 1.9, x2 - 1]) for (const s of [-1, 1]) { k.pipe([x, .42, z + s * .68], [x, .42, z + s * .84], .36, ink, 'metal', 16); k.pipe([x, .42, z + s * .84], [x, .42, z + s * .88], .22, steel, 'metal', 12); }
        for (const s of [-1, 1]) { const zz = z + s * 1.68; for (let x = x1 + .1; x <= x2; x += .78) if (Math.abs(x - m) > 1.65) k.box(x, 2.35, zz, .09, 2.66, .08, c, 'metal'); k.box(m, 3.66, zz + s * .06, x2 - x1 - .3, .07, .06, ink, 'metal'); k.box(m + (n % 2 ? 1 : -1) * 2.35, 2.3, zz + s * .07, 1.5, 2.5, .07, c, 'metal'); k.sign(m + (n % 2 ? -1 : 1) * 2.35, 2.75, zz + s * .05, 1.2, .34, 'RF ' + (4107 + n * 318), c, 0xf3ead6, s > 0 ? 0 : Math.PI, false); k.box(m, .84, zz + s * .04, 3.2, .1, .06, 0xf4d35e, 'metal'); }
        for (let x = x1 + .5; x < x2; x += .9) k.box(x, 3.87, z, .1, .05, 3.3, 0x565c60, 'metal'); k.box(m, 3.92, z, x2 - x1, .05, .5, oak, 'wood'); k.box(m, 3.6, z, 1.1, .05, .12, warm, 'lit');
      });
      k.box(0, .06, -6.9, 7.2, .09, 4, 0x8d6a4a, 'wood'); k.box(0, .2, -9.3, 7.4, .08, .1, steel, 'metal');
      // canopy trusses and valance, lamps, benches' sign
      for (const s of [-1, 1]) { for (const x of [8.6, 15.4]) for (const d of [-1, 1]) k.beam([s * x, 3.5, -12.85], [s * x, 4.45, -12.85 + d * 1.6], .1, 0x2c3c48, 'metal'); for (let i = 0; i < 27; i++) for (const z of [-10.78, -14.92]) k.box(s * (6.8 + i * .4), 4.38, z, .3, .34 - i % 2 * .08, .05, i % 2 ? 0xf3ead6 : 0x8b4634, 'wood'); k.sign(s * 12, 4.05, -12.85, 3.2, .5, 'ROLLING  FREIGHT', 0x17334b, 0xf3ead6, 0); k.sign(s * 12, 4.05, -12.87, 3.2, .5, 'ROLLING  FREIGHT', 0x17334b, 0xf3ead6, Math.PI); k.box(s * 12, 4.47, -12.1, 6, .05, .14, warm, 'lit');
        k.lampPost(s * 20.5, 0, -7, 4.4); k.at(s * 21.3, 0, -19.5, 0, () => { k.box(0, 2.6, 0, .16, 5.2, .16, ink, 'metal'); k.box(.55, 4.6, .1, 1.3, .3, .06, 0xd8432f, 'paint', 0, 0, .3); k.cyl(0, 4.4, .12, .14, .1, 0xff4030, 'lit', 12); k.cyl(0, 4, .12, .14, .1, 0x3a8f5a, 'lit', 12); }); }
      // the clock over the crossing on its own gantry
      for (const s of [-1, 1]) k.box(s * 3.35, 2.7, -4.6, .22, 5.4, .22, 0x2c3c48, 'metal'); k.truss(0, 5.25, -4.6, 6.9, .5, .24, 0x2c3c48, 9); k.sign(0, 4.55, -4.45, 6.2, .72, 'ROLLING  FREIGHT', 0x17334b, 0xe15a31, 0); k.sign(0, 4.55, -4.75, 6.2, .72, 'VANS  /  EXIT', 0x12694c, 0xfff1d0, Math.PI);
      // the signal box: levers, a name board, and the sacks under its loading door
      for (let i = 0; i < 9; i++) { k.box(2.4 + i * .3, UP + .55, -19.95, .05, 1.1, .05, [0xd8432f, 0x3a6fb5, 0xf4d35e][i % 3], 'metal', .2); } k.sign(4.7, UP + 2.45, -19.38, 2.4, .32, 'SIGNAL BOX', 0x2f5a4c, 0xf3ead6, 0); k.sign(4.7, UP + .12, -19.38, 2.5, .24, 'DROP  ZONE', 0xd8432f, 0xfff1d0, 0);
      for (let i = 0; i < 12; i++) k.box(3.7 + i % 4 * .67, .62 + Math.floor(i / 8) * .12, -19.05 + (i >> 2) % 2 * .55, .6, .22, .46, [0xd8c08c, 0xc2a669][i % 2], 'carpet', 0, i); k.sign(-5.5, 2.72, -19.45, 2.8, .4, 'GOODS SHED', 0x5b6f7a, 0xf3ead6, 0);
      for (const [x, z, y, c] of [[-16.6, -21.6, 0, 0x2c5a72], [-12.8, -21.6, 0, 0xc98a2e], [-14.7, -21.6, 2.5, 0xa63d2b], [16.7, -22.4, 0, 0x4d6b43]]) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box(x - 1.5 + i * .375, y + 1.25, z + s * 1.22, .14, 2.3, .06, c, 'metal');
      k.box(4.7, UP + 2.66, -21.5, 3, .05, .14, warm, 'lit'); k.box(4.7, CEIL - .03, -21.5, 3, .05, .14, warm, 'lit'); k.box(-5.5, 2.97, -21.5, 4, .05, .14, warm, 'lit');
      // a travelling crane standing over the far end, its feet on the ground
      for (const z of [-20.2, -12.9]) for (const s of [-1, 1]) void s; for (const x of [18.9, 22.3]) for (const z of [-19.4, -6.4]) { k.box(x, 3.6, z, .4, 7.2, .4, orange, 'metal'); k.box(x, .3, z, .8, .6, .9, ink, 'metal'); } for (const z of [-19.4, -6.4]) k.box(20.6, 7.2, z, 4.2, .5, .5, orange, 'metal'); for (const x of [19.4, 21.8]) k.box(x, 7.6, -12.9, .34, .5, 15, orange, 'metal'); k.box(20.6, 8.1, -14, 2.8, .7, 1.8, ink, 'metal'); k.cable([20.6, 7.8, -14], [20.6, 3.4, -14], 0, .03, ink); k.box(20.6, 3.1, -14, .5, .6, .3, 0xf4d35e, 'metal');
    },
  };

  const S = LM.MovingSites = { penthouse, gallery: museum, manorhaul: mansion, freight };
  // Everything src/moving.js needs to put one in its street
  for (const key in S) { const s = S[key]; s.key = key; s.make = () => { const B = kit(); s.plan(B); return B; }; }
  // glass: a pane you can see through with slim bars, wherever the plan has a 'g' gap
  LM.MovingSites.glaze = (k, B) => {
    for (const [axis, at, a, b, y1, y2] of B.glass || []) k.at(axis === 'x' ? (a + b) / 2 : at, (y1 + y2) / 2, axis === 'x' ? at : (a + b) / 2, axis === 'x' ? 0 : Math.PI / 2, () => {
      const w = b - a, h = y2 - y1, n = Math.max(1, Math.round(w / 1.5)); k.glazing(0, 0, 0, w, h);
      for (let i = 0; i <= n; i++) k.box(-w / 2 + w * i / n, 0, 0, .07, h, .1, B.trim, 'metal'); k.box(0, -h * .18, 0, w, .05, .08, B.trim, 'metal');
    });
  };
  Object.defineProperty(S, 'glaze', { enumerable: false });
})();
