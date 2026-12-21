// LarpMod: more maps, bigger and with several floors. Everything is original: simple shapes and colours.
// Same formats as maps.js. Box: [x, yBottom, z, w, h, d, colour, flag(0 solid, 1 looks only, 2 invisible), textureKind]
// Prop: [type, x, z, quarterTurns, yBottom]. Registered into LM.MAPS / LM.MAP_MODES / LM.MAP_TITLES at the end.
(function () {
  'use strict';
  const LM = window.LM = window.LM || {};
  const r3 = (v) => Math.round(v * 1000) / 1000;

  // ---------- small building kit (works without maps.js helpers) ----------
  function kit(seed) {
    const B = [], P = [], L = [], T = [];
    const r = LM.rng(seed);
    const K = { B, P, L, T, r };
    // a box by its extents
    K.box = (x1, x2, y1, y2, z1, z2, c, f, t) => {
      if (x2 - x1 < .004 || y2 - y1 < .004 || z2 - z1 < .004) return;
      B.push([r3((x1 + x2) / 2), r3(y1), r3((z1 + z2) / 2), r3(x2 - x1), r3(y2 - y1), r3(z2 - z1), c, f || 0, t || 'none']);
    };
    // a wall along x at z1..z2 (thickness given by z1, z2), from x a to b, with openings [[centre, width, height]]
    K.wx = (z1, z2, a, b, y, h, c, t, doors, f) => {
      let cur = a;
      (doors || []).slice().sort((p, q) => p[0] - q[0]).forEach(([dc, w, dh]) => {
        const p = dc - w / 2, q = dc + w / 2;
        K.box(cur, p, y, y + h, z1, z2, c, f, t);
        if ((dh || 2.2) < h) K.box(p, q, y + (dh || 2.2), y + h, z1, z2, c, f, t);
        cur = q;
      });
      K.box(cur, b, y, y + h, z1, z2, c, f, t);
    };
    K.wz = (x1, x2, a, b, y, h, c, t, doors, f) => {
      let cur = a;
      (doors || []).slice().sort((p, q) => p[0] - q[0]).forEach(([dc, w, dh]) => {
        const p = dc - w / 2, q = dc + w / 2;
        K.box(x1, x2, y, y + h, cur, p, c, f, t);
        if ((dh || 2.2) < h) K.box(x1, x2, y + (dh || 2.2), y + h, p, q, c, f, t);
        cur = q;
      });
      K.box(x1, x2, y, y + h, cur, b, c, f, t);
    };
    // a floor slab over a rectangle with rectangular holes left out (stairwells, atriums)
    K.slab = (x1, x2, z1, z2, y1, y2, c, t, holes, f) => {
      holes = (holes || []).map(h => [Math.max(x1, h[0]), Math.min(x2, h[1]), Math.max(z1, h[2]), Math.min(z2, h[3])]).filter(h => h[1] > h[0] && h[3] > h[2]);
      const xs = [...new Set([x1, x2, ...holes.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b);
      const zs = [...new Set([z1, z2, ...holes.flatMap(h => [h[2], h[3]])])].sort((a, b) => a - b);
      const inHole = (x, z) => holes.some(h => x > h[0] && x < h[1] && z > h[2] && z < h[3]);
      // strips along x, then merge equal strips along z
      const rows = [];
      for (let j = 0; j < zs.length - 1; j++) {
        const zc = (zs[j] + zs[j + 1]) / 2, runs = [];
        let s = null;
        for (let i = 0; i < xs.length - 1; i++) {
          const on = !inHole((xs[i] + xs[i + 1]) / 2, zc);
          if (on && s === null) s = xs[i];
          if (!on && s !== null) { runs.push([s, xs[i]]); s = null; }
        }
        if (s !== null) runs.push([s, xs[xs.length - 1]]);
        rows.push({ z1: zs[j], z2: zs[j + 1], runs, key: runs.map(q => q.join(',')).join(';') });
      }
      for (let j = 0; j < rows.length;) {
        let e = j;
        while (e + 1 < rows.length && rows[e + 1].key === rows[j].key) e++;
        for (const [a, b] of rows[j].runs) K.box(a, b, y1, y2, rows[j].z1, rows[e].z2, c, f, t);
        j = e + 1;
      }
    };
    // straight solid stairs. (x, z): middle of the foot edge. dir '+x' '-x' '+z' '-z'. Climbs y0 -> y1 in steps of about .3.
    // Returns the footprint rect [x1, x2, z1, z2] and the end coordinate along the run.
    K.stair = (x, z, dir, w, y0, y1, c, t, run) => {
      run = run || .38;
      const n = Math.max(1, Math.round((y1 - y0) / .3)), rise = (y1 - y0) / n, ax = dir[1] === 'x', sg = dir[0] === '-' ? -1 : 1;
      for (let i = 0; i < n; i++) {
        const a = sg * i * run, b = sg * (i + 1) * run, top = y0 + rise * (i + 1);
        if (ax) K.box(Math.min(x + a, x + b), Math.max(x + a, x + b), y0, top, z - w / 2, z + w / 2, c, 0, t);
        else K.box(x - w / 2, x + w / 2, y0, top, Math.min(z + a, z + b), Math.max(z + a, z + b), c, 0, t);
      }
      const len = n * run, ex = ax ? x + sg * len : x, ez = ax ? z : z + sg * len;
      (B.climbs = B.climbs || []).push([r3(x - (ax ? sg : 0)), r3(z - (ax ? 0 : sg)), r3(ex + (ax ? sg * .8 : 0)), r3(ez + (ax ? 0 : sg * .8)), r3(y1)]);
      const rc = ax ? [Math.min(x, ex), Math.max(x, ex), z - w / 2, z + w / 2] : [x - w / 2, x + w / 2, Math.min(z, ez), Math.max(z, ez)];
      return { rc, end: ax ? ex : ez, hole: (m) => { m = m === undefined ? .05 : m; return ax ? [rc[0], rc[1], rc[2] - m, rc[3] + m] : [rc[0] - m, rc[1] + m, rc[2], rc[3]]; } };
    };
    // a solid railing, 1 m high, along x or z (one of the two ranges is a thin line)
    K.rail = (x1, x2, z1, z2, y, c, h) => K.box(x1, x2, y, y + (h || 1.0), z1, z2, c || 0x9aa4ad, 0, 'metal');
    K.p = (type, x, z, q, y) => { P.push(y ? [type, r3(x), r3(z), q || 0, r3(y)] : [type, r3(x), r3(z), q || 0]); };
    K.light = (x, y, z) => L.push([r3(x), r3(y), r3(z)]);
    // invisible walls around a rectangle
    K.border = (x1, x2, z1, z2, y, h) => {
      y = y || -1; h = h || 30;
      K.box(x1 - .4, x2 + .4, y, y + h, z1 - .4, z1, 0, 2); K.box(x1 - .4, x2 + .4, y, y + h, z2, z2 + .4, 0, 2);
      K.box(x1 - .4, x1, y, y + h, z1, z2, 0, 2); K.box(x2, x2 + .4, y, y + h, z1, z2, 0, 2);
    };
    // furnish a rectangle at height y. list: [type, how]; how: w against a wall, k corner, c middle, o on a surface, set table+chairs
    // keep: rects to leave empty (doorways, paths)
    K.fill = (x1, x2, z1, z2, y, list, keep, chair, surf) => {
      const placed = [], m = .12;
      keep = keep || [];
      const free = (a) => a[0] > x1 + m - .001 && a[1] < x2 - m + .001 && a[2] > z1 + m - .001 && a[3] < z2 - m + .001
        && !placed.some(p => a[0] < p[1] + .15 && a[1] > p[0] - .15 && a[2] < p[3] + .15 && a[3] > p[2] - .15)
        && !keep.some(p => a[0] < p[1] && a[1] > p[0] && a[2] < p[3] && a[3] > p[2]);
      const ext = (type, q) => { const i = LM.E.propInfo(type); const hx = Math.max(-i.minx, i.maxx), hz = Math.max(-i.minz, i.maxz); return q % 2 ? [hz, hx] : [hx, hz]; };
      const SURF = { table: 1, ctable: 1, desk: 1, counter: 1, drawers: 1, shelf: 1 };
      for (const [type, how] of list) {
        for (let t = 0; t < 40; t++) {
          if (how === 'o') {
            const s = placed.filter(p => SURF[p[4]]).map(p => [p[0], p[1], p[2], p[3], y + LM.E.propInfo(p[4]).maxy]).concat(surf || []);
            if (!s.length) break;
            const p = s[Math.floor(r() * s.length)];
            K.p(type, (p[0] + p[1]) / 2 + (r() - .5) * (p[1] - p[0]) * .5, (p[2] + p[3]) / 2 + (r() - .5) * (p[3] - p[2]) * .4, Math.floor(r() * 4), p[4]);
            break;
          }
          let q, x, z, hx, hz;
          if (how === 'w') {
            const side = Math.floor(r() * 4);
            q = side;
            [hx, hz] = ext(type, q);
            if (side === 0) { z = z1 + m + hz; x = x1 + m + hx + r() * (x2 - x1 - 2 * m - 2 * hx); }
            else if (side === 2) { z = z2 - m - hz; x = x1 + m + hx + r() * (x2 - x1 - 2 * m - 2 * hx); }
            else if (side === 1) { x = x1 + m + hx; z = z1 + m + hz + r() * (z2 - z1 - 2 * m - 2 * hz); }
            else { x = x2 - m - hx; z = z1 + m + hz + r() * (z2 - z1 - 2 * m - 2 * hz); }
          } else if (how === 'k') {
            q = Math.floor(r() * 4);
            [hx, hz] = ext(type, q);
            x = r() < .5 ? x1 + m + hx : x2 - m - hx;
            z = r() < .5 ? z1 + m + hz : z2 - m - hz;
          } else {
            q = how === 'set' ? 0 : Math.floor(r() * 4);
            [hx, hz] = ext(type, q);
            const pad = how === 'set' ? 1.2 : .7;
            x = x1 + pad + hx + r() * Math.max(0, x2 - x1 - 2 * pad - 2 * hx);
            z = z1 + pad + hz + r() * Math.max(0, z2 - z1 - 2 * pad - 2 * hz);
          }
          const a = how === 'set' ? [x - hx - .75, x + hx + .75, z - hz - .65, z + hz + .65] : [x - hx, x + hx, z - hz, z + hz];
          if (!free(a)) continue;
          if (how === 'set') {
            placed.push([x - hx, x + hx, z - hz, z + hz, type, 0], [a[0], a[1], a[2], a[3], '_', 0]);
            K.p(type, x, z, 0, y);
            const cc = chair || 'chair';
            if (type === 'umbrella') { K.p(cc, x, z - .72, 0, y); K.p(cc, x, z + .72, 2, y); }
            else { K.p(cc, x - .35, z - .72, 0, y); K.p(cc, x + .35, z - .72, 0, y); K.p(cc, x - .35, z + .72, 2, y); K.p(cc, x + .35, z + .72, 2, y); }
          } else { placed.push([...a, type, 0]); K.p(type, x, z, q, y); }
          break;
        }
      }
    };
    return K;
  }

  const SHOPS = {
    grocery: [['shelf', 'c'], ['shelf', 'c'], ['shelf', 'w'], ['fridge', 'w'], ['fridge', 'w'], ['fruitcrate', 'c'], ['fruitcrate', 'c'], ['melon', 'c'], ['counter', 'w'], ['can', 'o'], ['bin', 'k']],
    electronics: [['counter', 'w'], ['counter', 'w'], ['tv', 'w'], ['tv', 'w'], ['tv', 'c'], ['computer', 'o'], ['radio', 'o'], ['smallbox', 'c'], ['copier', 'w'], ['plant', 'k']],
    toys: [['shelf', 'w'], ['shelf', 'w'], ['teddy', 'c'], ['teddy', 'c'], ['ball', 'c'], ['ball', 'c'], ['smallbox', 'c'], ['crate', 'k'], ['counter', 'w'], ['teddy', 'o']],
    dept: [['wardrobe', 'w'], ['wardrobe', 'w'], ['coatrack', 'c'], ['coatrack', 'c'], ['coatrack', 'c'], ['armchair', 'w'], ['sofa', 'c'], ['drawers', 'w'], ['lamp', 'k'], ['plant', 'k'], ['counter', 'w'], ['mug', 'o']],
    clothes: [['coatrack', 'c'], ['coatrack', 'c'], ['coatrack', 'w'], ['wardrobe', 'w'], ['drawers', 'w'], ['armchair', 'w'], ['plant', 'k'], ['smallbox', 'o']],
    books: [['bookshelf', 'w'], ['bookshelf', 'w'], ['bookshelf', 'w'], ['bookshelf', 'c'], ['armchair', 'w'], ['ctable', 'c'], ['lamp', 'k'], ['globe', 'k'], ['mug', 'o']],
    pharmacy: [['shelf', 'w'], ['shelf', 'c'], ['shelf', 'w'], ['counter', 'w'], ['watercooler', 'k'], ['bin', 'k'], ['bucket', 'c'], ['smallbox', 'o']],
    cafe: [['counter', 'w'], ['counter', 'w'], ['umbrella', 'set'], ['fridge', 'w'], ['plant', 'k'], ['kettle', 'o'], ['mug', 'o'], ['microwave', 'o']],
    sports: [['shelf', 'w'], ['ball', 'c'], ['ball', 'c'], ['ball', 'c'], ['bench', 'w'], ['tire', 'c'], ['barrel', 'k'], ['bucket', 'k']],
    furniture: [['bed', 'w'], ['sofa', 'w'], ['armchair', 'c'], ['ctable', 'c'], ['lamp', 'k'], ['wardrobe', 'w'], ['drawers', 'w'], ['bookshelf', 'w'], ['grandclock', 'w']],
    music: [['piano', 'w'], ['radio', 'c'], ['armchair', 'w'], ['bookshelf', 'w'], ['lamp', 'k'], ['spool', 'c'], ['counter', 'w'], ['radio', 'o']],
    garden: [['plant', 'c'], ['plant', 'c'], ['plant', 'k'], ['plant', 'k'], ['wheelbarrow', 'c'], ['bucket', 'c'], ['pumpkin', 'c'], ['pumpkin', 'c'], ['haybale', 'w'], ['umbrella', 'c']],
    arcade: [['vending', 'w'], ['vending', 'w'], ['vending', 'w'], ['tv', 'w'], ['tv', 'w'], ['chair', 'c'], ['chair', 'c'], ['bin', 'k'], ['ball', 'c']],
    bank: [['counter', 'w'], ['counter', 'w'], ['filecab', 'w'], ['filecab', 'w'], ['plant', 'k'], ['watercooler', 'k'], ['bench', 'c'], ['computer', 'o']],
    storage: [['crate', 'k'], ['crate', 'k'], ['crate', 'c'], ['pallet', 'c'], ['barrel', 'k'], ['barrel', 'w'], ['smallbox', 'c'], ['smallbox', 'c'], ['spool', 'c'], ['shelf', 'w']],
  };

  // ---------- Prop Hunt / Murder / Guess Who: Cloverleaf Mall (three floors around an atrium) ----------
  function mall() {
    const K = kit(501), { box, P } = K;
    const FL = [0, 4.5, 9.0], ST = .3; // floor tops; slab thickness
    const X = 39.7, Z = 21.7;           // inner faces of the outer walls
    const WALL = 0xe9e2d3, OUT = 0xd8cdb8, TRIM = 0x5f6b75, RAIL = 0xaeb8c2, GLASS = 0x8fc3e0;
    // ground, car park, service yard
    box(-48, 48, -.2, 0, -36, 46, 0x7d8a6a, 0, 'grass');
    box(-44, 44, 0, .02, 22, 44, 0x6c6f73, 1, 'concrete');
    box(-44, 44, 0, .02, -34, -22, 0x7b7d80, 1, 'concrete');
    box(-42, 42, -.2, .02, -22, 22, 0xe6dfd1, 0, 'tile'); // mall floor (solid, sits over the grass)
    for (let i = -8; i <= 8; i++) { if (Math.abs(i) < 2) continue; box(i * 4.6 - .06, i * 4.6 + .06, .02, .035, 26, 31, 0xf2f2f2, 1); box(i * 4.6 - .06, i * 4.6 + .06, .02, .035, 35, 40, 0xf2f2f2, 1); }
    box(-6, 6, .02, .035, 22.5, 25.5, 0xf0d24a, 1); // crossing
    // outer walls, three storeys and a parapet
    const H = 13.5;
    K.wx(-22, -Z, -40, 40, 0, H + .8, OUT, 'panel');
    K.wx(Z, 22, -40, 40, 0, H + .8, OUT, 'panel', [[0, 10, 3.6]]);
    K.wz(-40, -X, -Z, Z, 0, H + .8, OUT, 'panel', [[0, 6, 3.4]]);
    K.wz(X, 40, -Z, Z, 0, H + .8, OUT, 'panel', [[0, 6, 3.4]]);
    // bands and window strips outside (looks only)
    for (const y of [4.25, 8.75]) { box(-40.1, 40.1, y, y + .4, -22.1, -22, TRIM, 1); box(-40.1, 40.1, y, y + .4, 22, 22.1, TRIM, 1); box(-40.1, -40, y, y + .4, -22, 22, TRIM, 1); box(40, 40.1, y, y + .4, -22, 22, TRIM, 1); }
    for (const y of [5.6, 10.1]) for (const s of [-1, 1]) {
      box(-36, -6, y, y + 1.8, s < 0 ? -22.08 : 22, s < 0 ? -22 : 22.08, GLASS, 1); box(6, 36, y, y + 1.8, s < 0 ? -22.08 : 22, s < 0 ? -22 : 22.08, GLASS, 1);
    }
    box(-7, 7, 4.8, 8.4, 22, 22.1, GLASS, 1); box(-6, 6, 13.6, 15.4, 22.05, 22.35, 0x2e8b57, 1); box(-5, 5, 14.1, 14.9, 22.35, 22.4, 0xf4f1e6, 1); // entrance glass and sign
    // floors: void in the middle, two holes for stairs at each end of each upper floor
    const E1 = K.stair(18, -4.1, '+x', 1.8, FL[0], FL[1], 0x8a949e, 'metal');
    const E2 = K.stair(18, 4.1, '+x', 1.8, FL[1], FL[2], 0x8a949e, 'metal');
    const W1 = K.stair(-18, 4.1, '-x', 1.8, FL[0], FL[1], 0x8a949e, 'metal');
    const W2 = K.stair(-18, -4.1, '-x', 1.8, FL[1], FL[2], 0x8a949e, 'metal');
    const voidL1 = [[-16, -1.5, -3, 3], [1.5, 16, -3, 3]], voidL2 = [[-16, 16, -3, 3]];
    K.slab(-X, X, -Z, Z, FL[1] - ST, FL[1], 0xd9d2c4, 'tile', [...voidL1, E1.hole(), W1.hole()]);
    K.slab(-X, X, -Z, Z, FL[2] - ST, FL[2], 0xd4cdbf, 'tile', [...voidL2, E2.hole(), W2.hole()]);
    K.slab(-X, X, -Z, Z, H - ST, H, 0xcfc8ba, 'panel', [[-16, 16, -3, 3]]);
    // skylight frame over the atrium
    for (let x = -16; x <= 16; x += 4) box(x - .1, x + .1, H, H + .25, -3, 3, TRIM, 1);
    box(-16, 16, H, H + .25, -3.2, -3, TRIM, 1); box(-16, 16, H, H + .25, 3, 3.2, TRIM, 1);
    // railings round the void and the stair holes
    for (const y of [FL[1], FL[2]]) {
      const gaps = y === FL[1] ? [[-16.1, -1.5], [1.5, 16.1]] : [[-16.1, 16.1]];
      for (const [a, b] of gaps) { box(a, b, y, y + 1, -3.1, -3, RAIL, 0, 'metal'); box(a, b, y, y + 1, 3, 3.1, RAIL, 0, 'metal'); }
      box(-16.1, -16, y, y + 1, -3, 3, RAIL, 0, 'metal'); box(16, 16.1, y, y + 1, -3, 3, RAIL, 0, 'metal');
    }
    // the bridge across the first-floor void gets side rails
    box(-1.6, -1.5, FL[1], FL[1] + 1, -3, 3, RAIL, 0, 'metal'); box(1.5, 1.6, FL[1], FL[1] + 1, -3, 3, RAIL, 0, 'metal');
    const holeRail = (h, y, openSide) => {
      const [x1, x2, z1, z2] = h;
      if (openSide !== 'x2') box(x2, x2 + .1, y, y + 1, z1, z2, RAIL, 0, 'metal');
      if (openSide !== 'x1') box(x1 - .1, x1, y, y + 1, z1, z2, RAIL, 0, 'metal');
      box(x1 - .1, x2 + .1, y, y + 1, z1 - .1, z1, RAIL, 0, 'metal'); box(x1 - .1, x2 + .1, y, y + 1, z2, z2 + .1, RAIL, 0, 'metal');
    };
    holeRail(E1.hole(), FL[1], 'x2'); holeRail(W1.hole(), FL[1], 'x1');
    holeRail(E2.hole(), FL[2], 'x2'); holeRail(W2.hole(), FL[2], 'x1');
    // shops: units along both sides of the concourse on every floor
    const U = [-X, -28, -18, -8, 8, 18, 28, X];
    const plan = [
      { n: ['grocery', 'electronics', 'toys', 'dept', 'clothes', 'books', 'pharmacy'], s: ['cafe', 'clothes', 'sports', 'entry', 'furniture', 'music', 'toys'] },
      { n: ['furniture', 'clothes', 'electronics', 'dept', 'books', 'toys', 'garden'], s: ['arcade', 'bank', 'music', 'dept', 'clothes', 'cafe', 'storage'] },
      { n: ['food', 'food', 'food', 'cinema', 'clothes', 'electronics', 'storage'], s: ['food', 'food', 'food', 'arcade', 'toys', 'furniture', 'garden'] },
    ];
    const FIX = [[0x8a6240, 'wood'], [0xe8e4dc, 'plaster'], [0x5d6670, 'metal'], [0xb98a4f, 'wood']];
    const SIGN = [0xd9483b, 0x2f6fb3, 0x3c8f4a, 0xd98a2b, 0x6b4f9e, 0x1f8a8a, 0xc94f7c];
    const DECAL = { grocery: [0xe9e4da, 'tile'], electronics: [0x7d8590, 'tile'], toys: [0xe8c27a, 'carpet'], dept: [0xb9a58a, 'wood'], clothes: [0xc9a0b8, 'carpet'], books: [0x8a6240, 'wood'],
      pharmacy: [0xdfe8ee, 'tile'], cafe: [0xa8794f, 'wood'], sports: [0x5e9a5a, 'carpet'], furniture: [0xb07d4c, 'wood'], music: [0x6b4a7a, 'carpet'], garden: [0x8aa36a, 'grass'], arcade: [0x3a3f6b, 'carpet'],
      bank: [0x8c94a6, 'carpet'], storage: [0x8d8d8d, 'concrete'], cinema: [0x7a2e2e, 'carpet'] };
    for (let f = 0; f < 3; f++) {
      const y = FL[f], h = (f < 2 ? FL[f + 1] : H) - ST - y;
      for (const side of ['n', 's']) {
        const s = side === 'n' ? -1 : 1, fz1 = s < 0 ? -6.2 : 6, fz2 = s < 0 ? -6 : 6.2, zIn = s < 0 ? -Z : 6.2, zOut = s < 0 ? -6.2 : Z;
        const types = plan[f][side];
        let cur = -X;
        const doors = [];
        for (let u = 0; u < 7; u++) {
          const t = types[u], x1 = U[u], x2 = U[u + 1], wid = x2 - x1;
          const food = t === 'food', open = food || t === 'entry';
          if (u < 6 && !(food && types[u + 1] === 'food')) box(x2 - .1, x2 + .1, y, y + h, zIn, zOut, WALL, 0, 'plaster');
          if (!open) doors.push([(x1 + x2) / 2, wid > 12 ? 8 : 4.4, 3.0]);
          else doors.push([(x1 + x2) / 2, wid + .2, h + 1]);
          if (open) continue;
          const [dc, dk] = DECAL[t] || [0xcfc8ba, 'tile'];
          box(x1 + (u ? .1 : 0), x2 - (u < 6 ? .1 : 0), y, y + .02, s < 0 ? -Z : 6.2, s < 0 ? -6.2 : Z, dc, 1, dk);
          // sign over the shop front
          const sc = SIGN[(u * 3 + f * 2 + (s > 0 ? 1 : 0)) % SIGN.length];
          box((x1 + x2) / 2 - 1.8, (x1 + x2) / 2 + 1.8, y + 3.15, y + 3.85, s < 0 ? -6.0 : 5.9, s < 0 ? -5.9 : 6.0, sc, 1);
          const zDoor = s < 0 ? [-8, -6] : [6, 8];
          if (t === 'cinema') {
            for (let row = 0; row < 4; row++) for (const cx of [-3.4, 3.4]) K.p('bench', (x1 + x2) / 2 + cx, s * (9.5 + row * 2.2), s < 0 ? 2 : 0, y);
            box(x1 + 1, x2 - 1, y + .6, y + 3.4, s < 0 ? -21.68 : 21.66, s < 0 ? -21.66 : 21.68, 0xf4f1e6, 1);
            K.p('vending', x1 + 1, s * 7.2, s < 0 ? 0 : 2, y); K.p('bin', x2 - 1, s * 7, 0, y);
          } else {
            // fixtures are plain boxes (cheap): wall shelving at the back, display islands, a till
            const cx = (x1 + x2) / 2, fc = FIX[(u + f + (s > 0 ? 2 : 0)) % FIX.length], fx = [];
            const bz = s < 0 ? [-Z, -Z + .6] : [Z - .6, Z];
            box(x1 + .7, x2 - .7, y, y + 2.0, bz[0], bz[1], fc[0], 0, fc[1]);
            box(x1 + .7, x2 - .7, y + 2.0, y + 2.04, bz[0], bz[1] + .05 * -s, 0x3b3f46, 1);
            const isl = wid > 12 ? [-6, -2.2, 2.2, 6] : [-2.3, 2.3];
            for (const ox of isl) { const r1 = [cx + ox - 1.2, cx + ox + 1.2, s * 15 - .5, s * 15 + .5, y + 1.0]; box(r1[0], r1[1], y, y + 1.0, r1[2], r1[3], fc[0], 0, fc[1]); box(r1[0] - .03, r1[1] + .03, y + 1.0, y + 1.04, r1[2] - .03, r1[3] + .03, 0xeeeae2, 0, 'none'); r1[4] = y + 1.04; fx.push(r1); }
            const till = [x2 - 3.2, x2 - 1.4, s * 9.2 - .4, s * 9.2 + .4]; box(till[0], till[1], y, y + 1.05, till[2], till[3], 0x3b3f46, 0, 'metal');
            const keep = [[cx - 2.6, cx + 2.6, zDoor[0] - .5, zDoor[1] + .5], ...fx.map(q => [q[0] - .6, q[1] + .6, q[2] - .6, q[3] + .6]), [till[0] - .5, till[1] + .5, till[2] - .6, till[3] + .6]];
            const lst = (SHOPS[t] || SHOPS.storage), big = lst.filter(q => q[1] !== 'o').slice(0, 4), small = lst.filter(q => q[1] === 'o');
            K.fill(x1 + .1, x2 - .1, s < 0 ? -Z + .6 : 6.2, s < 0 ? -6.2 : Z - .6, y, big.concat(small.length ? small : [['smallbox', 'o']], [['smallbox', 'o']]), keep, 0, fx);
          }
          if (f < 2) K.light((x1 + x2) / 2, y + h, s * 14);
        }
        K.wx(fz1, fz2, -X, X, y, h, WALL, 'plaster', doors);
      }
      // concourse lights beyond the atrium
      for (const x of [-34, -26, 26, 34]) K.light(x, y + h, 0);
    }
    // food court on the top floor: stalls along the outer walls, tables in the middle
    const fy = FL[2];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x1 = -38.5 + i * 10, x2 = x1 + 8.5, zb = s * Z, zf = s * 17.6;
      box(x1 + .2, x2 - 1.6, fy, fy + 1.0, Math.min(zf, zf + s * .5), Math.max(zf, zf + s * .5), [0xd9483b, 0x2f6fb3, 0xd98a2b][(i + (s > 0)) % 3], 0, 'wood');
      box(x1, x1 + .2, fy, fy + 3.2, Math.min(zb, zf), Math.max(zb, zf), WALL, 0, 'plaster'); box(x2 - .2, x2, fy, fy + 3.2, Math.min(zb, zf), Math.max(zb, zf), WALL, 0, 'plaster');
      box(x1, x2, fy + 3.2, fy + 3.9, Math.min(zf, zf + s * .5), Math.max(zf, zf + s * .5), [0xf2c14e, 0xf4f1e6, 0x9fd8a8][i], 1);
      K.p('counter', x1 + 1.5, zb - s * .45, s < 0 ? 0 : 2, fy); K.p('stove', x1 + 3, zb - s * .45, s < 0 ? 0 : 2, fy); K.p('fridge', x2 - 1.2, zb - s * .5, s < 0 ? 0 : 2, fy);
      K.p(['kettle', 'microwave', 'mug'][i], x1 + 1.5, zb - s * .45, 0, fy + .91);
    }
    K.fill(-38, -17, -16.5, -6.5, fy, [['table', 'set'], ['umbrella', 'set'], ['umbrella', 'set'], ['umbrella', 'set'], ['plant', 'c']], [[-24, -17, -6.5, -2.8]]);
    K.fill(-38, -17, 6.5, 16.5, fy, [['table', 'set'], ['umbrella', 'set'], ['umbrella', 'set'], ['umbrella', 'set'], ['plant', 'c']], [[-24, -17, 2.8, 6.5]]);
    K.fill(-16, -8, 6.5, 16.5, fy, [['umbrella', 'set'], ['plant', 'c'], ['vending', 'w']]);
    K.fill(-16, -8, -16.5, -6.5, fy, [['umbrella', 'set'], ['plant', 'c'], ['bin', 'c']]);
    for (const x of [-30, -20, -12]) K.light(x, H - ST, -12), K.light(x, H - ST, 12);
    // atrium floor: fountain, benches, kiosks and planters
    box(-4, 4, .02, .5, -2, 2, 0xa89e8e, 0, 'stone'); box(-3.7, 3.7, .5, .52, -1.7, 1.7, 0x4f8fb5, 1); box(-.4, .4, .5, 2.2, -.4, .4, 0xa89e8e, 0, 'stone'); box(-1, 1, 2.2, 2.45, -1, 1, 0xa89e8e, 0, 'stone');
    for (const [x, z] of [[-12, 0], [12, 0], [-28, 2], [28, -2], [-34, -3.5], [34, 3.5]]) { box(x - 1.2, x + 1.2, .02, .55, z - .5, z + .5, 0x6e5640, 0, 'wood'); box(x - 1.1, x + 1.1, .55, .6, z - .4, z + .4, 0x3f6b35, 1, 'grass'); }
    P.push(['bench', -7, -3.6, 0], ['bench', 7, 3.6, 2], ['bench', -7, 3.6, 2], ['bench', 7, -3.6, 0], ['plant', -12, -1.2, 0, .6], ['plant', 12, 1.2, 0, .6], ['plant', -28, 2, 0, .6], ['plant', 28, -2, 0, .6]);
    for (const [x, z, c] of [[-10, 4.4, 'fruitcrate'], [10, -4.4, 'radio']]) { K.p('counter', x, z, 0); K.p('counter', x + 1, z, 0); K.p('umbrella', x + .5, z + (z > 0 ? -1.3 : 1.3), 0); K.p(c, x, z, 0, .91); }
    P.push(['bin', -16.5, 5.5, 0], ['bin', 16.5, -5.5, 0], ['watercooler', 38.9, -5.5, 0], ['vending', 38.7, 5, 3], ['vending', -38.7, -5, 1], ['bin', 1.8, 5.6, 0, FL[1]], ['plant', -15.5, 5.5, 0, FL[1]], ['plant', 15.5, -5.5, 0, FL[1]],
      ['bench', 30, -5.6, 0, FL[1]], ['bench', -30, 5.6, 2, FL[1]], ['bench', 30, 5.6, 2, FL[2]], ['plant', 36, -5.4, 0, FL[2]], ['bin', 10, 5.6, 0, FL[2]], ['bench', 4, -5.6, 0, FL[2]]);
    K.light(0, FL[1] - ST, 0);
    // entrance hall (south, ground floor)
    P.push(['plant', -7.4, 21, 0], ['plant', 7.4, 21, 0], ['bench', -4, 14, 1], ['bench', 4, 14, 3], ['mailbox', 7.2, 7, 0]);
    // service yard: loading dock with steps, dumpsters, a van
    box(-18, 18, 0, 1.2, -26, -22, 0x8a8f96, 0, 'concrete');
    K.stair(-19.52, -24, '+x', 1.6, 0, 1.2, 0x8a8f96, 'concrete');
    K.stair(19.52, -24, '-x', 1.6, 0, 1.2, 0x8a8f96, 'concrete');
    box(-18.1, 18.1, 1.2, 2.2, -26.1, -26, 0xe0c341, 0, 'metal');
    P.push(['dumpster', -30, -26, 0], ['dumpster', -26, -26, 0], ['trashbag', -28, -24.6, 0], ['pallet', -10, -24, 0, 1.2], ['crate', -10, -24, 0, 1.34], ['crate', -4, -24.5, 1, 1.2], ['crate', 6, -24, 0, 1.2],
      ['barrel', 12, -24, 0, 1.2], ['barrel', 12.7, -24.4, 0, 1.2], ['spool', 30, -29, 0], ['cone', 0, -30, 0], ['cone', 3, -30, 0], ['pallet', 34, -26, 0], ['smallbox', 34, -26, 0, .14], ['tire', -36, -30, 0]);
    box(-4, -1, 0, 2.6, -32, -27.5, 0xf4f4f4, 0, 'metal'); box(-4, -1, 0, 1.8, -27.5, -26.5, 0x2f6fb3, 0, 'metal');
    // car park
    const cars = [[-32, 28.5, 0], [-23, 28.5, 0], [-13.8, 28.5, 0], [27.6, 28.5, 2], [-18.4, 37.5, 0], [18.4, 37.5, 2]];
    for (const [x, z, q] of cars) K.p('car', x, z, q);
    P.push(['barrier', -8, 33, 1], ['barrier', 8, 33, 1], ['cone', -2, 33, 0], ['cone', 2, 33, 0], ['hydrant', 41, 24, 0], ['bin', -12, 23, 0], ['bench', -16, 23, 0], ['bench', 16, 23, 0], ['mailbox', 12, 23, 0]);
    for (const [x, z] of [[-36, 33], [-9, 33], [9, 33], [36, 33]]) { box(x - .1, x + .1, 0, 5, z - .1, z + .1, 0x33383d, 0, 'metal'); box(x - .6, x + .6, 5, 5.2, z - .2, z + .2, 0xfff1c2, 1); }
    const trees = [[-44, -8, 1.1, 'round'], [-44, 8, 1, 'round'], [44, -8, 1.05, 'round'], [44, 8, 1.1, 'round'], [-44, 30, 1, 'round'], [44, 40, 1.1, 'round'], [-44, -30, 1, 'round'], [44, -30, 1, 'round'], [-26, 43, .9, 'round'], [26, 43, .9, 'round']];
    // edges: low hedge, invisible wall
    box(-47.5, 47.5, 0, .8, 45.2, 45.8, 0x3f6b35, 0, 'grass'); box(-47.5, 47.5, 0, .8, -35.8, -35.2, 0x3f6b35, 0, 'grass');
    box(-47.8, -47.2, 0, .8, -35.2, 45.2, 0x3f6b35, 0, 'grass'); box(47.2, 47.8, 0, .8, -35.2, 45.2, 0x3f6b35, 0, 'grass');
    K.border(-47.2, 47.2, -35.2, 45.2);
    const spawns = [[-10, -4.5], [10, 4.5], [-6, 5], [6, -5], [-14, 4.8], [14, -4.8], [-24, 0], [24, 0], [-30, -1], [30, 1], [-35, 2], [35, -2], [0, 10], [-4, 17], [4, 17], [0, 20], [-20, 0], [20, 0], [-2, -5], [2, 5]];
    return {
      title: 'Cloverleaf Mall', boxes: K.B, props: P, trees, bounds: [-47, 47, -35, 45], lights: K.L, climbs: K.B.climbs, spawns, floors: FL,
      theme: { bg: 0xa9d4f5, sky: [0x3f86d6, 0xdff0ff, 0xb9c4a8], clouds: 1, fog: [0xdff0ff, 60, 200], hemi: [0xffffff, 0x9a8f80, 1.0], sun: [0xfff2dd, .65, [14, 26, 10]], floor: 'tile', leaf: 0x4d8f3c },
    };
  }
  // ---------- Prop Hunt / Murder: Pinecrest School (two floors, a gym with a gallery, a courtyard) ----------
  function school() {
    const K = kit(733), { box, P } = K;
    const L1 = 4.2, ST = .3, RF = 8.4;
    const X1 = -38, X2 = 14, Z1 = -20, Z2 = 4;       // outer edges of the main block
    const ix1 = X1 + .2, ix2 = X2 - .2, iz1 = Z1 + .2, iz2 = Z2 - .2;
    const WALL = 0xf1ead8, OUT = 0xb5654a, TRIM = 0x4a5560, RAIL = 0x2f6f9f, GLASS = 0x9cc9e8, DESK = 0xd8c4a0, LOCK = [0x3c7fb3, 0x3c8f6a];
    // ground: grass, paths, asphalt loop, court
    box(-48, 54, -.2, 0, -38, 36, 0x6f9a52, 0, 'grass');
    box(-46, 52, 0, .02, -36, -22, 0x5f6266, 1, 'concrete');
    box(-6, -1, 0, .02, 4, 34, 0xcfc3ad, 1, 'stone'); box(-40, 16, 0, .02, 6, 9, 0xcfc3ad, 1, 'stone'); box(14, 20, 0, .02, -9, -7, 0xcfc3ad, 1, 'stone');
    box(18, 44, 0, .02, 11, 29, 0x5d7f9e, 1, 'concrete'); box(30.95, 31.05, .02, .03, 11, 29, 0xffffff, 1); box(18, 44, .02, .03, 19.95, 20.05, 0xffffff, 1);
    // main block floors
    box(ix1, ix2, -.2, .02, iz1, iz2, 0xe2ddd2, 0, 'tile');
    const SW = K.stair(-24, -9.25, '+x', 1.5, 0, L1, 0x8a8f96, 'concrete');
    const SE = K.stair(0, -6.75, '+x', 1.5, 0, L1, 0x8a8f96, 'concrete');
    const hW = [-24, SW.rc[1], -10, -8.45], hE = [0, SE.rc[1], -7.55, -6];
    K.slab(ix1, ix2, iz1, iz2, L1 - ST, L1, 0xd9d3c6, 'tile', [hW, hE]);
    K.slab(X1 - .3, X2 + .3, Z1 - .3, Z2 + .3, RF - ST, RF, 0x6b6b6b, 'concrete');
    box(ix1, ix2, RF - ST - .02, RF - ST, iz1, iz2, 0xeae5da, 1, 'tile');
    K.rail(-24.1, SW.rc[1], -8.45, -8.35, L1, RAIL); K.rail(-24.1, -24, -10, -8.45, L1, RAIL);
    K.rail(-.1, SE.rc[1], -7.65, -7.55, L1, RAIL); K.rail(-.1, 0, -7.55, -6, L1, RAIL);
    // outer walls (brick), windows, doors
    const H = RF + .6;
    K.wx(Z1, iz1, X1, X2, 0, H, OUT, 'brick');
    K.wx(iz2, Z2, X1, X2, 0, H, OUT, 'brick', [[-3.5, 3, 2.6], [-32, 2, 2.3]]);
    K.wz(X1, ix1, iz1, iz2, 0, H, OUT, 'brick', [[-8, 2, 2.3]]);
    K.wz(ix2, X2, iz1, iz2, 0, L1, OUT, 'brick', [[-8, 2, 2.4]]); K.wz(ix2, X2, iz1, iz2, L1, H - L1, OUT, 'brick', [[-8, 2, 2.2]]);
    for (const y of [1.0, L1 + 1.0]) for (let x = X1 + 3; x < X2 - 2; x += 4.5) {
      if (y < 2 && (Math.abs(x + 3.5) < 2.5 || Math.abs(x + 32) < 1.6)) continue;
      box(x - .9, x + .9, y, y + 1.5, Z1 - .06, Z1, GLASS, 1); box(x - .9, x + .9, y, y + 1.5, Z2, Z2 + .06, GLASS, 1);
    }
    box(X1 - .05, X2 + .05, RF, RF + .3, Z1 - .08, Z1 - .02, 0xe8e2d4, 1); box(X1 - .05, X2 + .05, RF, RF + .3, Z2 + .02, Z2 + .08, 0xe8e2d4, 1);
    box(-6, -1, 2.8, 3.0, Z2, Z2 + 1.6, TRIM, 1); // porch canopy
    // corridor walls and room walls on both floors
    const XB = [-26, -17, -8, 1, X2 - .2];
    const plan = [
      { n: ['class', 'class', 'toilets', 'office'], s: ['class', 'art', 'lobby', 'staff'], dn: [-25, -12.5, -3.5, 7.5], ds: [-21.5, -12.5, -3.5, 9] },
      { n: ['class', 'class', 'lab', 'music'], s: ['class', 'computer', 'class', 'staff'], dn: [-25, -12.5, -3.5, 7.5], ds: [-21.5, -12.5, -3.5, 9] },
    ];
    const DEC = { class: [0xc49a6c, 'wood'], art: [0xd9c27a, 'tile'], toilets: [0xdfe8ee, 'tile'], office: [0x8c94a6, 'carpet'], staff: [0x9a7a8a, 'carpet'], lab: [0xe9e4da, 'tile'], music: [0x6b4a7a, 'carpet'], computer: [0x7d8590, 'carpet'], lobby: [0xcfc6b8, 'stone'] };
    for (let f = 0; f < 2; f++) {
      const y = f ? L1 : 0, h = f ? RF - ST - L1 : L1 - ST;
      const pl = plan[f];
      K.wx(-10.1, -10, -26, ix2, y, h, WALL, 'plaster', pl.dn.map(x => [x, 1.4, 2.2]));
      K.wx(-6, -5.9, -26, ix2, y, h, WALL, 'plaster', pl.ds.map((x, i) => [x, pl.s[i] === 'lobby' ? 5 : 1.4, 2.2]));
      for (const x of XB.slice(0, 4)) { box(x - .1, x + .1, y, y + h, iz1, -10.1, WALL, 0, 'plaster'); box(x - .1, x + .1, y, y + h, -5.9, iz2, WALL, 0, 'plaster'); }
      // lockers between the doors on the north corridor wall
      let cur = -26;
      const stops = pl.dn.map(x => [x - 1, x + 1]).concat([[-24.3, SW.rc[1] + .2]]).sort((a, b) => a[0] - b[0]);
      for (const [a, b] of stops.concat([[ix2 - .3, ix2]])) { if (a - cur > 1.6) box(cur + .3, a, y, y + 1.9, -10, -9.6, LOCK[f], 0, 'metal'); cur = Math.max(cur, b); }
      for (let i = 0; i < 4; i++) {
        for (const side of ['n', 's']) {
          const t = pl[side][i], x1 = XB[i] + .1, x2 = XB[i + 1] - (i < 3 ? .1 : 0), z1 = side === 'n' ? iz1 : -5.9, z2 = side === 'n' ? -10.1 : iz2;
          const d = DEC[t]; box(x1, x2, y + .02, y + .04, z1, z2, d[0], 1, d[1]);
          K.light((x1 + x2) / 2, y + h, (z1 + z2) / 2);
          room(K, t, x1, x2, z1, z2, y, side === 'n' ? 2 : 0, f * 10 + i);
        }
      }
      K.light(-21, y + h, -8); K.light(-6, y + h, -8); K.light(9, y + h, -8);
    }
    // cafeteria (ground) and library (first floor) at the west end, open to the corridor
    for (let f = 0; f < 2; f++) {
      const y = f ? L1 : 0, h = f ? RF - ST - L1 : L1 - ST;
      box(-26.1, -25.9, y, y + h, iz1, -10.1, WALL, 0, 'plaster'); box(-26.1, -25.9, y, y + h, -5.9, iz2, WALL, 0, 'plaster');
      K.light(-32, y + h, -14); K.light(-32, y + h, -2);
    }
    box(ix1, -26.1, .02, .04, iz1, iz2, 0xd8cfa0, 1, 'tile');
    for (const z of [-15.5, -11.5, -4, 0]) for (const x of [-34, -29.5]) { box(x - 1.6, x + 1.6, 0, .76, z - .45, z + .45, DESK, 0, 'wood'); box(x - 1.6, x + 1.6, 0, .42, z - 1.05, z - .7, 0x3c7fb3, 0, 'metal'); box(x - 1.6, x + 1.6, 0, .42, z + .7, z + 1.05, 0x3c7fb3, 0, 'metal'); }
    box(-37.6, -36.8, 0, .95, -19.6, -8.5, 0xbfc6cc, 0, 'metal');
    P.push(['fridge', -37.2, -6.5, 1], ['fridge', -37.2, -5.6, 1], ['vending', -37.2, 1.5, 1], ['vending', -37.2, 2.6, 1], ['bin', -27, -19, 0], ['bin', -27, 3, 0], ['microwave', -37.2, -12, 1, .95], ['kettle', -37.2, -16, 0, .95],
      ['mug', -34, -15.5, 0, .76], ['can', -29.5, -11.5, 0, .76], ['smallbox', -34, 0, 0, .76], ['fruitcrate', -37.2, -18.5, 1, .95], ['stove', -36.2, -19.2, 0], ['sink', -36.2, -10, 2]);
    const LY = L1;
    box(ix1, -26.1, LY + .02, LY + .04, iz1, iz2, 0x7a2e2e, 1, 'carpet');
    for (const z of [-17, -13.5, -1.5, 2]) { box(-36.5, -29, LY, LY + 1.9, z - .3, z + .3, 0x7a5230, 0, 'wood'); for (const [c, yy] of [[0xc0392b, .5], [0x2e86c1, 1.05], [0x27ae60, 1.55]]) box(-36.4, -29.1, LY + yy, LY + yy + .3, z - .32, z + .32, c, 1); }
    P.push(['armchair', -28, -11, 3, LY], ['armchair', -28, -5, 3, LY], ['ctable', -29.5, -8, 1, LY], ['globe', -37.2, -8, 0, LY], ['desk', -34, -8, 1, LY], ['computer', -34.1, -8, 1, LY + .765], ['officechair', -33.2, -8, 3, LY],
      ['bookshelf', -37.4, -10.5, 1, LY], ['bookshelf', -37.4, -5.5, 1, LY], ['lamp', -27, -19, 0, LY], ['plant', -27, 3, 0, LY], ['mug', -29.5, -8, 0, LY + .45]);
    // the gym: tall hall with a gallery on two sides, bleachers, hoops
    const GX1 = 20, GX2 = 46, GZ1 = -22, GZ2 = 6, GH = 9.6, gx1 = GX1 + .25, gx2 = GX2 - .25, gz1 = GZ1 + .25, gz2 = GZ2 - .25;
    box(gx1, gx2, -.2, .02, gz1, gz2, 0xc8a46e, 0, 'wood');
    box(23, 43, .02, .03, -12.05, -11.95, 0xffffff, 1); box(32.95, 33.05, .02, .03, -18, -1, 0xffffff, 1); box(23, 43, .02, .03, -18.05, -17.95, 0xd9483b, 1); box(23, 43, .02, .03, -1.05, -.95, 0xd9483b, 1);
    K.wz(GX1, gx1, GZ1, GZ2, 0, L1, 0xc9c2b2, 'panel', [[-8, 2, 2.4]]); K.wz(GX1, gx1, GZ1, GZ2, L1, GH - L1, 0xc9c2b2, 'panel', [[-8, 2, 2.2]]);
    K.wz(gx2, GX2, GZ1, GZ2, 0, GH, 0xc9c2b2, 'panel');
    K.wx(GZ1, gz1, gx1, gx2, 0, GH, 0xc9c2b2, 'panel');
    K.wx(gz2, GZ2, gx1, gx2, 0, GH, 0xc9c2b2, 'panel', [[22.6, 2.4, 2.6]]);
    box(GX1 - .3, GX2 + .3, GH - .3, GH, GZ1 - .3, GZ2 + .3, 0x6b6b6b, 0, 'concrete');
    box(gx1, gx2, GH - .32, GH - .3, gz1, gz2, 0xdcd6c8, 1, 'panel');
    for (let x = 24; x < 44; x += 5) box(x - 1.2, x + 1.2, 6, 7.4, GZ1 - .06, GZ1, GLASS, 1), box(x - 1.2, x + 1.2, 6, 7.4, GZ2, GZ2 + .06, GLASS, 1);
    const GS = K.stair(40.95, -12.68, '-z', 1.5, 0, L1, 0x8a8f96, 'concrete');
    K.slab(gx1, 24, -18, -2, L1 - ST, L1, 0x8a8f96, 'concrete');
    K.slab(gx1, gx2, gz1, -18, L1 - ST, L1, 0x8a8f96, 'concrete');
    K.rail(23.9, 24, -18, -2.1, L1, RAIL); K.rail(gx1, 24, -2.1, -2, L1, RAIL);
    K.rail(24, 40.2, -18.1, -18, L1, RAIL); K.rail(41.7, gx2, -18.1, -18, L1, RAIL);
    for (let i = 1; i <= 5; i++) box(26, 42, 0, .38 * i, 1.25 + .9 * (i - 1), 1.25 + .9 * i, i % 2 ? 0x3c7fb3 : 0x2f6f9f, 0, 'wood');
    for (const [x, sx] of [[24.6, 1], [44.9, -1]]) { box(x - .15, x + .15, 0, 3.8, -8.15, -7.85, 0x555555, 0, 'metal'); box(x + sx * .2 - .05, x + sx * .2 + .05, 2.9, 3.8, -8.9, -7.1, 0xffffff, 0, 'none'); box(x + sx * .45 - .25, x + sx * .45 + .25, 3.0, 3.05, -8.25, -7.75, 0xff6a00, 1); }
    for (const [x, z] of [[28, -14], [38, -6], [33, -2]]) K.light(x, GH - .3, z);
    P.push(['ball', 30, -10, 0], ['ball', 36, -6, 0], ['ball', 25, -15, 0, L1], ['ball', 44.6, 4, 0], ['bench', 30, -20.9, 0], ['bench', 36, -20.9, 0], ['crate', 44.8, -20.6, 0], ['crate', 44.8, -19.6, 0], ['crate', 44.8, -20.1, 0, .8],
      ['barrel', 21.2, 4.6, 0], ['cone', 27, -12, 0], ['cone', 39, -12, 0], ['tire', 44.8, 2, 0], ['smallbox', 21.5, -20.5, 0, L1], ['bin', 44.5, -21, 0, L1], ['bench', 30, -20.9, 0, L1], ['spool', 22, -16, 0, L1], ['watercooler', 21, -3, 0, L1]);
    // covered bridge from the school's first floor into the gym gallery
    box(ix2, gx1, L1 - ST, L1, -9, -7, 0x8a8f96, 0, 'concrete');
    box(X2, GX1, L1, L1 + 1, -9.15, -9, WALL, 0, 'plaster'); box(X2, GX1, L1, L1 + 1, -7, -6.85, WALL, 0, 'plaster');
    box(X2, GX1, L1 + 1, L1 + 2.3, -9.12, -9.03, GLASS, 1); box(X2, GX1, L1 + 1, L1 + 2.3, -6.97, -6.88, GLASS, 1);
    box(X2, GX1, L1 + 2.3, L1 + 2.5, -9.25, -6.75, TRIM, 0, 'metal');
    // courtyard: amphitheatre with a stage, playground tower, picnic tables, trees
    box(-30, -22, 0, .6, 11.5, 15, 0x8a6240, 0, 'wood'); K.stair(-26, 15.76, '-z', 2, 0, .6, 0x8a6240, 'wood');
    box(-30.2, -21.8, .6, 3.2, 11.3, 11.5, 0x7a2e2e, 0, 'none');
    for (let i = 1; i <= 5; i++) box(-34, -18, 0, .38 * i, 17.5 + (i - 1), 17.5 + i, 0xb7ab97, 0, 'stone');
    box(-8, -4, 1.25, 1.5, 15, 19, 0xd9483b, 0, 'wood');
    for (const [x, z] of [[-8, 15], [-4, 15], [-8, 19], [-4, 19]]) box(x - (x < -6 ? 0 : .15), x + (x < -6 ? .15 : 0), 0, 1.25, z - (z < 17 ? 0 : .15), z + (z < 17 ? .15 : 0), 0xf2c14e, 0, 'metal');
    K.stair(-6, 20.9, '-z', 1.2, 0, 1.5, 0xf2c14e, 'metal');
    K.rail(-8, -4, 15, 15.1, 1.5, 0xf2c14e); K.rail(-8, -7.9, 15.1, 19, 1.5, 0xf2c14e); K.rail(-4.1, -4, 15.1, 19, 1.5, 0xf2c14e); K.rail(-8, -6.6, 18.9, 19, 1.5, 0xf2c14e); K.rail(-5.4, -4, 18.9, 19, 1.5, 0xf2c14e);
    box(-4, -1.6, .02, .6, 15.6, 16.4, 0x3c8f6a, 0, 'metal');
    for (const [x, sx] of [[19, 1], [43, -1]]) { box(x - .12, x + .12, 0, 3.6, 19.85, 20.15, 0x555555, 0, 'metal'); box(x + sx * .2 - .05, x + sx * .2 + .05, 2.9, 3.7, 19.1, 20.9, 0xffffff, 0, 'none'); }
    K.fill(2, 14, 11, 22, 0, [['umbrella', 'set'], ['umbrella', 'set'], ['umbrella', 'set'], ['bin', 'c']]);
    P.push(['bench', -12, 10, 0], ['bench', 4, 26, 2], ['bench', -14, 28, 1], ['bin', -7, 10, 0], ['ball', 25, 14, 0], ['ball', 37, 24, 0], ['ball', -5, 22, 0], ['bucket', -6, 13, 0], ['teddy', -5, 16, 0, 1.5],
      ['plant', -6.6, 3.6, 0], ['plant', -.4, 3.6, 0], ['mailbox', 15, 4.8, 0], ['hydrant', 16, -22, 0], ['cone', 17, 30, 0], ['wheelbarrow', -40, 28, 1], ['log', -42, 14, 0], ['stump', -43, 18, 0]);
    // north: bus loop with a bus, cars, bike shelter
    box(-20, -8, 0, .6, -30.2, -27.8, 0x222222, 0, 'metal'); box(-20, -8, .6, 3.2, -30.2, -27.8, 0xf2b21b, 0, 'metal');
    box(-19.5, -8.6, 1.9, 2.7, -30.22, -27.78, 0x2c4a66, 1); box(-20.2, -7.8, 3.2, 3.3, -30.2, -27.8, 0xe0a010, 1);
    K.p('car', 6, -30, 1); K.p('car', 12, -30, 1); K.p('car', 30, -30, 1);
    box(-36, -26, 2.4, 2.55, -27, -24.6, TRIM, 0, 'metal'); for (const x of [-36, -26]) box(x - (x < -30 ? 0 : .15), x + (x < -30 ? .15 : 0), 0, 2.4, -24.75, -24.6, TRIM, 0, 'metal');
    for (let x = -35; x < -26; x += 1.2) box(x - .03, x + .03, 0, .8, -26.6, -25.4, 0x8a8f96, 1);
    P.push(['bench', -2, -24, 0], ['bin', 0, -23.5, 0], ['barrier', 24, -26, 1], ['barrier', 24, -28, 1], ['dumpster', 44, -26, 1], ['trashbag', 42.5, -27, 0], ['pallet', 48, -30, 0], ['crate', 48, -30, 0, .14]);
    const trees = [[-44, -10, 1.1, 'round'], [-44, 4, 1, 'round'], [-42, 30, 1.2, 'round'], [-14, 32, 1, 'round'], [10, 32, 1.1, 'round'], [48, 20, 1, 'round'], [48, 30, 1.15, 'round'], [16, 14, .9, 'round'], [-12, 22, 1, 'round'], [-36, 8, .9, 'round'], [50, -12, 1, 'round'], [-30, -33, 1, 'round'], [36, -33, 1.1, 'round']];
    // edges
    box(-47.5, 53.5, 0, 1.2, 35.2, 35.5, 0x3a3f44, 0, 'metal'); box(-47.5, 53.5, 0, 1.2, -37.5, -37.2, 0x3a3f44, 0, 'metal');
    box(-47.8, -47.5, 0, 1.2, -37.5, 35.5, 0x3a3f44, 0, 'metal'); box(53.5, 53.8, 0, 1.2, -37.5, 35.5, 0x3a3f44, 0, 'metal');
    K.border(-47.5, 53.5, -37.2, 35.2);
    const spawns = [[-3.5, 7.5], [-8, 8], [1, 8], [-12, 12], [-16, 7.5], [6, 8], [10, 7.5], [-20, 8], [-1, 12], [-10, -8], [-15, -7.8], [-5, -8.5], [8, -8.8], [12, -8], [17, -8], [-3, 30], [20, 9], [26, 9], [-38, 10.5], [-28, 8]];
    return {
      title: 'Pinecrest School', boxes: K.B, props: P, trees, bounds: [-47.2, 53.2, -37, 35], lights: K.L, climbs: K.B.climbs, spawns, floors: [0, L1],
      theme: { bg: 0xbfe0ff, sky: [0x5aa0e6, 0xf6ead0, 0xa9b98a], clouds: 1, fog: [0xf3ead6, 60, 190], hemi: [0xfff6e8, 0x8a8070, .95], sun: [0xffe2b8, .75, [30, 16, 12]], floor: 'grass', leaf: 0x4d8f3c },
    };
  }
  // what goes in one school room (box furniture is cheap, props are for hiding)
  function room(K, t, x1, x2, z1, z2, y, back, seed) {
    const { box } = K, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, door = back === 2 ? z1 : z2;
    const keep = [[x1 - 1, x2 + 1, door - 1.4, door + 1.4]];
    if (t === 'class' || t === 'art') {
      K.p('whiteboard', x1 + .2, cz, 1, y); K.p('desk', x1 + 1.5, cz, 3, y); K.p('officechair', x1 + .8, cz, 1, y);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        const dx = x1 + 3.3 + i * 1.9, dz = cz + (j ? 1.6 : -1.6);
        box(dx - .3, dx + .3, y, y + .74, dz - .6, dz + .6, t === 'art' ? 0xe8e2d4 : 0xd8c4a0, 0, 'wood');
      }
      K.p('chair', x1 + 3.9, cz - 1.9, 3, y); K.p('chair', x1 + 5.8, cz + 1.3, 3, y);
      K.fill(x1, x2, z1, z2, y, t === 'art' ? [['bucket', 'k'], ['drawers', 'w'], ['smallbox', 'k'], ['plant', 'k']] : [['bookshelf', 'w'], ['bin', 'k'], ['globe', 'k']], keep.concat([[x1, x1 + 8.6, cz - 2.6, cz + 2.6]]));
    } else if (t === 'toilets') {
      for (let i = 0; i < 3; i++) { const sx = x1 + .3 + i * 1.6; box(sx + 1.45, sx + 1.55, y, y + 1.9, z1, z1 + 1.6, 0x9fb8c9, 0, 'panel'); K.p('toilet', sx + .7, z1 + .5, 0, y); }
      K.p('sink', x2 - .5, z1 + 1.2, 3, y); K.p('sink', x2 - .5, z1 + 2.4, 3, y); K.p('bin', x2 - .5, z2 - 1.6, 0, y); K.p('bucket', x1 + .5, z2 - .5, 0, y);
    } else if (t === 'office') {
      K.fill(x1, x2, z1, z2, y, [['desk', 'w'], ['desk', 'w'], ['filecab', 'w'], ['filecab', 'w'], ['copier', 'w'], ['watercooler', 'k'], ['plant', 'k'], ['computer', 'o'], ['officechair', 'c'], ['mug', 'o']], keep);
    } else if (t === 'staff') {
      K.fill(x1, x2, z1, z2, y, [['sofa', 'w'], ['counter', 'w'], ['fridge', 'w'], ['armchair', 'c'], ['ctable', 'c'], ['kettle', 'o'], ['microwave', 'o'], ['plant', 'k']], keep);
    } else if (t === 'lab') {
      for (const dz of [-1.8, 1.8]) box(cx - 2.8, cx + 2.8, y, y + .92, cz + dz - .45, cz + dz + .45, 0x2b2f3a, 0, 'metal');
      K.p('sink', cx - 3.6, cz - 1.8, 1, y); K.p('bucket', cx + 2.2, cz + 1.8, 0, y + .92); K.p('smallbox', cx, cz - 1.8, 0, y + .92); K.p('kettle', cx - 1, cz + 1.8, 0, y + .92);
      K.fill(x1, x2, z1, z2, y, [['shelf', 'w'], ['filecab', 'w'], ['whiteboard', 'w'], ['bin', 'k']], keep.concat([[cx - 3.6, cx + 3.6, cz - 2.8, cz + 2.8]]));
    } else if (t === 'music') {
      K.fill(x1, x2, z1, z2, y, [['piano', 'w'], ['bookshelf', 'w'], ['radio', 'c'], ['chair', 'c'], ['chair', 'c'], ['armchair', 'w'], ['spool', 'k']], keep);
    } else if (t === 'computer') {
      const wz = back === 2 ? z2 : z1, sgn = back === 2 ? -1 : 1;
      box(x1 + .3, x2 - .3, y, y + .74, Math.min(wz, wz + sgn * .8), Math.max(wz, wz + sgn * .8), 0xe8e2d4, 0, 'plaster');
      for (let i = 0; i < 4; i++) K.p('computer', x1 + 1.6 + i * 2.6, wz + sgn * .4, back === 2 ? 2 : 0, y + .74);
      K.p('officechair', x1 + 2.9, wz + sgn * 1.3, back === 2 ? 0 : 2, y); K.p('officechair', x1 + 7.3, wz + sgn * 1.3, back === 2 ? 0 : 2, y);
      K.fill(x1, x2, z1, z2, y, [['copier', 'w'], ['filecab', 'w'], ['plant', 'k']], keep.concat([[x1, x2, Math.min(wz, wz + sgn * 2.2), Math.max(wz, wz + sgn * 2.2)]]));
    } else if (t === 'lobby') {
      box(x1 + .2, x1 + .8, y, y + 2.0, cz - 1.6, cz + 1.6, 0x7a5230, 0, 'wood'); box(x1 + .25, x1 + .82, y + .9, y + 1.9, cz - 1.5, cz + 1.5, 0x9cc9e8, 1);
      K.p('bench', x2 - .5, cz, 3, y); K.p('plant', x2 - .5, z2 - .5, 0, y); K.p('watercooler', x1 + .4, z2 - .5, 0, y); K.p('ball', x1 + .5, cz - 2.2, 0, y);
    }
  }

  // ---------- Bomb Tag / Guess Who: Lantern Cross Station (platforms, a footbridge, parked carriages, a freight yard) ----------
  function carriage(K, x1, x2, zc, col, seatCol) {
    const { box } = K, z1 = zc - 1.5, z2 = zc + 1.5, F = 1.2, R = 3.5;
    box(x1 + .4, x2 - .4, 0, .75, z1 + .25, z2 - .25, 0x2b2b2b, 0, 'metal');
    box(x1, x2, .75, F, z1, z2, col, 0, 'metal');
    box(x1 + .1, x2 - .1, F, F + .02, z1 + .1, z2 - .1, 0x5d6670, 1, 'carpet');
    const dx = [x1 + 2.2, (x1 + x2) / 2, x2 - 2.2];
    K.wx(z1, z1 + .1, x1, x2, F, R - F, col, 'metal', dx.map(d => [d, 1.4, 2.2]));
    K.wx(z2 - .1, z2, x1, x2, F, R - F, col, 'metal', dx.map(d => [d, 1.4, 2.2]));
    K.wz(x1, x1 + .1, z1 + .1, z2 - .1, F, R - F, col, 'metal', [[zc, 1.0, 2.1]]);
    K.wz(x2 - .1, x2, z1 + .1, z2 - .1, F, R - F, col, 'metal', [[zc, 1.0, 2.1]]);
    box(x1, x2, R, R + .2, z1, z2, 0x5d6670, 0, 'metal');
    for (let i = 0; i < 2; i++) {
      const a = dx[i] + 1.3, b = dx[i + 1] - 1.3;
      box(a, b, F + 1.0, F + 1.9, z1 - .02, z1, 0x24384f, 1); box(a, b, F + 1.0, F + 1.9, z2, z2 + .02, 0x24384f, 1);
      box(a, b, F + .75, F + .85, z1 - .02, z1, 0xf2f2f2, 1); box(a, b, F + .75, F + .85, z2, z2 + .02, 0xf2f2f2, 1);
      for (let x = a + .4; x < b - .3; x += 1.6) for (const [za, zb] of [[z1 + .15, z1 + 1.05], [z2 - 1.05, z2 - .15]]) {
        box(x - .3, x + .3, F, F + .45, za, zb, seatCol, 0, 'carpet'); box(x + .25, x + .38, F + .45, F + 1.15, za, zb, seatCol, 0, 'carpet');
      }
    }
  }
  function gangway(K, x, zc) { // between two coupled carriages, x = end of the first
    const { box } = K, F = 1.2;
    box(x, x + .5, .75, F, zc - .6, zc + .6, 0x3b3f46, 0, 'metal');
    box(x, x + .5, F, F + 2.2, zc - .7, zc - .6, 0x2b2b2b, 0, 'none'); box(x, x + .5, F, F + 2.2, zc + .6, zc + .7, 0x2b2b2b, 0, 'none'); box(x, x + .5, F + 2.2, F + 2.3, zc - .7, zc + .7, 0x2b2b2b, 0, 'none');
  }
  function depot() {
    const K = kit(919), { box, P } = K;
    const PF = 1.2, DK = 6.0, PLAT = 0xb5ada0, BED = 0x5b5048, RAIL = 0x9aa0a6, YEL = 0xf0d24a, ROOF = 0x4a5560, BRICK = 0xa8553f;
    const X1 = -55.5, X2 = 55.5, Z1 = -42, Z2 = 45;
    box(X1 - 2, X2 + 2, -.2, 0, Z1 - 2, Z2 + 2, 0x7a7a70, 0, 'dirt');
    // tracks: ballast, rails, buffer stops
    const TR = [-15.8, -5.9, .5, 10.4];
    for (const zc of TR) {
      box(-70, 70, 0, .02, zc - 1.7, zc + 1.7, BED, 1, 'dirt');
      for (const o of [-.72, .72]) box(-70, 70, .02, .16, zc + o - .04, zc + o + .04, RAIL, 1, 'metal');
      box(-55, -54.4, 0, 1.1, zc - 1.2, zc + 1.2, 0xd9483b, 0, 'metal'); box(-55.02, -54.38, .6, .8, zc - 1.22, zc + 1.22, 0xf2f2f2, 1);
    }
    box(43, 46, .02, .2, -17.5, 12.1, 0x8a6240, 0, 'wood'); // level crossing planks over the tracks
    // platforms (solid, top at 1.2) with yellow edge lines, canopies and steps at the ends
    const PL = [[-24, -17.5], [-14.1, -7.6], [2.2, 8.7]];
    for (const [a, b] of PL) {
      box(-50, 40, 0, PF, a, b, PLAT, 0, 'concrete');
      if (a > -20) box(-50, 40, PF, PF + .02, a + .02, a + .5, YEL, 1);
      box(-50, 40, PF, PF + .02, b - .5, b - .02, YEL, 1);
      const c = (a + b) / 2;
      if (a > -20) { box(-36, 2, 4.6, 4.8, a + .8, b - .8, ROOF, 0, 'metal'); box(10, 30, 4.6, 4.8, a + .8, b - .8, ROOF, 0, 'metal'); } else box(-36, 30, 4.6, 4.8, a + .8, b - .8, ROOF, 0, 'metal');
      for (let x = -34; x <= 28; x += 8) if (x !== -2 && x !== 6) box(x - .12, x + .12, PF, 4.6, c - .12, c + .12, 0x33383d, 0, 'metal');
      K.stair(41.52, a > -20 ? c : -20.75, '-x', 2.2, 0, PF, PLAT, 'concrete');
      if (a > -20) K.stair(-51.52, c, '+x', 2.2, 0, PF, PLAT, 'concrete');
    }
    // carriages: two trains at the platforms, one alongside the island, freight on the yard track
    carriage(K, -44, -26, TR[0], 0x2f6fb3, 0x4a5f8a); gangway(K, -26, TR[0]); carriage(K, -25.5, -7.5, TR[0], 0x2f6fb3, 0x4a5f8a);
    box(-26, -25.5, 3.5, 3.7, TR[0] - 1.5, TR[0] + 1.5, 0x5d6670, 0, 'metal');
    carriage(K, -44, -26, TR[1], 0xd9483b, 0x7a3a3a); carriage(K, 5, 23, TR[1], 0xd9483b, 0x7a3a3a); gangway(K, 23, TR[1]); carriage(K, 23.5, 41.5, TR[1], 0xd9483b, 0x7a3a3a); box(23, 23.5, 3.5, 3.7, TR[1] - 1.5, TR[1] + 1.5, 0x5d6670, 0, 'metal');
    carriage(K, -30, -12, TR[2], 0x3c8f4a, 0x3a5f45);
    const CC = [0xb3392f, 0x2f6fb3, 0xd98a2b, 0x6b4f9e, 0x8a8f96, 0x3c8f4a];
    for (let i = 0; i < 3; i++) {
      const x1 = -2 + i * 13, x2 = x1 + 12.4, zc = TR[3];
      box(x1 + .4, x2 - .4, 0, .75, zc - 1.2, zc + 1.2, 0x2b2b2b, 0, 'metal'); box(x1, x2, .75, PF, zc - 1.4, zc + 1.4, 0x6b4f3a, 0, 'wood');
      if (i !== 2) box(x1 + .3, x1 + 6.3, PF, PF + 2.6, zc - 1.2, zc + 1.2, CC[i], 0, 'metal');
      if (i % 2 === 0) box(x2 - 6.3, x2 - .3, PF, PF + 2.6, zc - 1.2, zc + 1.2, CC[i + 2], 0, 'metal');
    }
    // the maintenance gantry at the west end reaches the carriage roofs
    K.stair(-45.2, -21.04, '+z', 1.4, PF, 3.7, 0x8a8f96, 'metal');
    box(-46.2, -44, 3.4, 3.7, -18, -4.2, 0x8a8f96, 0, 'metal');
    K.rail(-46.2, -46.1, -18, -4.2, 3.7, YEL); K.rail(-46.1, -44, -4.3, -4.2, 3.7, YEL);
    for (const z of [-17.5, -12, -8, -4.4]) box(-46.1, -45.9, z < -14 || z > -8 ? 0 : PF, 3.4, z, z + .2, 0x33383d, 0, 'metal');
    // footbridge: deck from the station's first floor over all tracks to the yard, stairs down to each island and the yard
    box(0, 3.2, DK - .3, DK, -24.2, 16, 0x8a8f96, 0, 'concrete');
    K.stair(9.28, -10.85, '-x', 1.8, PF, DK, 0x8a8f96, 'concrete');
    K.stair(9.28, 5.45, '-x', 1.8, PF, DK, 0x8a8f96, 'concrete');
    K.stair(10.8, 14.9, '-x', 1.8, 0, DK, 0x8a8f96, 'concrete');
    box(0, .15, DK, DK + 1.1, -24, 16, 0x2f6f9f, 0, 'metal');
    let cz = -24;
    for (const [a, b] of [[-11.75, -9.95], [4.55, 6.35], [14, 15.8]]) { box(3.05, 3.2, DK, DK + 1.1, cz, a, 0x2f6f9f, 0, 'metal'); cz = b; }
    box(.15, 3.2, DK, DK + 1.1, 15.85, 16, 0x2f6f9f, 0, 'metal');
    box(-.2, 3.4, 8.6, 8.8, -24, 16.2, ROOF, 0, 'metal');
    for (const z of [-20, -13, -6, 1, 8, 12]) { box(0, .15, DK + 1.1, 8.6, z, z + .15, 0x33383d, 0, 'metal'); box(3.05, 3.2, DK + 1.1, 8.6, z, z + .15, 0x33383d, 0, 'metal'); }
    for (const [z, y] of [[-20.6, PF], [-12.5, PF], [-3.3, 0], [4, PF], [13, 0]]) box(1, 2.2, y, DK - .3, z, z + 1.2, 0x8a8f96, 0, 'concrete');
    // station building: ticket hall below, waiting room and café above, opening onto the footbridge
    const SX = 18, SZ1 = -38, SZ2 = -24, sx = SX - .2, sz1 = SZ1 + .2, sz2 = SZ2 - .2, SH = 10.3;
    box(-sx, sx, -.2, .02, sz1, sz2, 0xcfc6b8, 0, 'tile');
    const SW = K.stair(-16, -36.6, '+x', 1.8, 0, DK, 0x8a8f96, 'concrete'), SE = K.stair(16, -36.6, '-x', 1.8, 0, DK, 0x8a8f96, 'concrete');
    K.slab(-sx, sx, sz1, sz2, DK - .3, DK, 0xb9a58a, 'wood', [[SW.rc[0], SW.rc[1], sz1, -35.65], [SE.rc[0], SE.rc[1], sz1, -35.65]]);
    K.rail(SW.rc[0] - .1, SW.rc[1], -35.65, -35.55, DK, 0x5b3a22); K.rail(SW.rc[0] - .1, SW.rc[0], sz1, -35.65, DK, 0x5b3a22);
    K.rail(SE.rc[0], SE.rc[1] + .1, -35.65, -35.55, DK, 0x5b3a22); K.rail(SE.rc[1], SE.rc[1] + .1, sz1, -35.65, DK, 0x5b3a22);
    box(-SX - .3, SX + .3, SH - .3, SH, SZ1 - .3, SZ2 + .3, 0x6e4a3a, 0, 'wood'); box(-sx, sx, SH - .32, SH - .3, sz1, sz2, 0xe8dcc6, 1, 'panel');
    K.wx(SZ1, sz1, -SX, SX, 0, SH + .5, BRICK, 'brick', [[0, 4, 3.2]]);
    K.wx(sz2, SZ2, -SX, SX, 0, DK, BRICK, 'brick', [[-8, 2.6, 3.6], [8, 2.6, 3.6]]); K.wx(sz2, SZ2, -SX, SX, DK, SH + .5 - DK, BRICK, 'brick', [[1.6, 3.2, 2.5]]);
    K.wz(-SX, -sx, sz1, sz2, 0, SH + .5, BRICK, 'brick'); K.wz(sx, SX, sz1, sz2, 0, SH + .5, BRICK, 'brick');
    box(-4, 4, SH + .5, SH + 4.5, -31.5, -30.5, BRICK, 0, 'brick'); box(-3.1, 3.1, SH + 1, SH + 4, -31.52, -31.5, 0xf4ead2, 1); box(-.06, .06, SH + 1.8, SH + 3.4, -31.54, -31.52, 0x222222, 1); box(-.06, 1.0, SH + 2.5, SH + 2.62, -31.54, -31.52, 0x222222, 1);
    for (const y of [1.2, DK + 1]) for (let x = -14; x <= 14; x += 4) { if (y < 2 && Math.abs(x) < 3) continue; box(x - 1, x + 1, y, y + 2.2, SZ1 - .06, SZ1, 0xffd28a, 1); }
    K.stair(-8, -25.72, '+z', 2.4, 0, PF, PLAT, 'concrete'); K.stair(8, -25.72, '+z', 2.4, 0, PF, PLAT, 'concrete');
    box(-6, 6, 0, 1.1, -27.5, -26.7, 0x7a5230, 0, 'wood'); box(-6, 6, 1.1, 1.14, -27.6, -26.6, 0xd8c4a0, 0, 'wood');
    box(-5, 5, 3.4, 4.4, -24.24, -24.2, 0x1a1a1a, 1); box(-4.6, 4.6, 3.6, 3.75, -24.26, -24.24, YEL, 1); box(-4.6, 4.6, 3.95, 4.1, -24.26, -24.24, YEL, 1);
    for (const x of [-12, -4, 4, 12]) K.light(x, DK - .3, -31), K.light(x, SH - .3, -31);
    P.push(['computer', -4, -27.1, 2, 1.14], ['radio', 4, -27.1, 0, 1.14], ['mug', 1, -27, 0, 1.14], ['officechair', -4, -25.8, 0], ['officechair', 3, -25.8, 0],
      ['bench', -10, -31, 0], ['bench', -10, -33, 2], ['bench', 10, -31, 0], ['bench', 10, -33, 2], ['vending', -16.9, -27, 1], ['vending', 16.9, -27, 3], ['bin', -14, -37.2, 0], ['bin', 14, -37.2, 0], ['plant', -3, -37.3, 0], ['plant', 3, -37.3, 0], ['mailbox', 6, -36.8, 0]);
    K.fill(-8, 8, -37.6, -27, DK, [['umbrella', 'set'], ['umbrella', 'set'], ['counter', 'w'], ['counter', 'w'], ['fridge', 'w'], ['kettle', 'o'], ['mug', 'o'], ['plant', 'k']], [[-1.2, 4.2, -27, -24.2]]);
    P.push(['bench', -12, -28, 0, DK], ['bench', 12, -28, 0, DK], ['bench', -12, -32, 2, DK], ['bench', 12, -32, 2, DK], ['bookshelf', 17.4, -29, 3, DK], ['plant', -17.3, -24.7, 0, DK], ['coatrack', -17.3, -33, 0, DK], ['smallbox', 15, -31, 0, DK]);
    // street side: taxis, shelter, bollards
    box(-24, 24, 0, .02, -42, -38, 0x4f5358, 1, 'concrete');
    K.p('car', -14, -40.2, 1); K.p('car', 14, -40.2, 1);
    box(-26, -20, 2.5, 2.65, -36.5, -35, ROOF, 0, 'metal'); box(-26, -25.85, 0, 2.5, -36.5, -36.35, ROOF, 0, 'metal'); box(-20.15, -20, 0, 2.5, -36.5, -36.35, ROOF, 0, 'metal'); box(-25.85, -20.15, 0, 2.5, -36.5, -36.44, 0x9cc9e8, 1);
    for (let x = -6; x <= 6; x += 3) box(x - .15, x + .15, 0, .9, -38.8, -38.5, 0x33383d, 0, 'metal');
    // platform furniture
    P.push(['bench', -30, -20.8, 0, PF], ['bench', 22, -20.8, 0, PF], ['bin', -20, -20, 0, PF], ['vending', 28, -23.3, 0, PF], ['wheelbarrow', -40, -21, 1, PF], ['smallbox', -39, -20, 0, PF], ['crate', 36, -22.8, 0, PF],
      ['bench', -20, -10.85, 1, PF], ['bench', 20, -10.85, 1, PF], ['bin', -10, -10.85, 0, PF], ['vending', 30, -10.85, 1, PF], ['mailbox', -30, -12.8, 0, PF], ['plant', 14, -9, 0, PF], ['cone', 38, -13, 0, PF],
      ['bench', -20, 5.45, 3, PF], ['bench', 22, 5.45, 3, PF], ['bin', -8, 5.45, 0, PF], ['crate', -42, 6, 0, PF], ['crate', -42, 7, 1, PF], ['barrel', -44, 4, 0, PF], ['smallbox', 30, 7.4, 0, PF],
      ['smallbox', -36, -16.5, 0, PF], ['teddy', -16, -15, 0, PF], ['radio', -38, -6.5, 0, PF], ['trashbag', 20, -5, 0, PF], ['smallbox', -20, 1, 0, PF], ['can', 38, -6, 0, PF]);
    // freight yard: loading platform, warehouse with a mezzanine, signal box, containers
    box(-40, -6, 0, PF, 12.1, 17, PLAT, 0, 'concrete'); box(-40, -6, PF, PF + .02, 12.14, 12.6, YEL, 1);
    K.stair(-4.48, 14.6, '-x', 1.6, 0, PF, PLAT, 'concrete'); K.stair(-41.52, 14.6, '+x', 1.6, 0, PF, PLAT, 'concrete');
    const WX1 = -44, WX2 = -16, WZ1 = 26, WZ2 = 42, WH = 7.2;
    box(WX1 + .2, WX2 - .2, 0, .02, WZ1 + .2, WZ2 - .2, 0x8d8d8d, 1, 'concrete');
    K.wx(WZ1, WZ1 + .2, WX1, WX2, 0, WH, 0x6f7d8c, 'metal', [[-30, 5, 4.5], [-20, 1.6, 2.3]]);
    K.wx(WZ2 - .2, WZ2, WX1, WX2, 0, WH, 0x6f7d8c, 'metal');
    K.wz(WX1, WX1 + .2, WZ1 + .2, WZ2 - .2, 0, WH, 0x6f7d8c, 'metal', [[30, 1.6, 2.3]]); K.wz(WX2 - .2, WX2, WZ1 + .2, WZ2 - .2, 0, WH, 0x6f7d8c, 'metal');
    box(WX1 - .3, WX2 + .3, WH, WH + .3, WZ1 - .3, WZ2 + .3, 0x8a3a2c, 0, 'metal'); box(WX1 + .2, WX2 - .2, WH - .02, WH, WZ1 + .2, WZ2 - .2, 0xcfc8ba, 1, 'panel');
    const MS = K.stair(-18, 31.44, '+z', 1.4, 0, 3.6, 0x8a8f96, 'metal');
    box(WX1 + .2, WX2 - .2, 3.3, 3.6, 36, WZ2 - .2, 0x8a8f96, 0, 'metal');
    K.rail(WX1 + .2, MS.rc[0], 35.9, 36, 3.6, YEL); K.rail(MS.rc[1], WX2 - .2, 35.9, 36, 3.6, YEL);
    K.light(-36, WH, 32); K.light(-24, WH, 32);
    P.push(['tractor', -36, 30, 1], ['pallet', -26, 30, 0], ['crate', -26, 30, 0, .14], ['crate', -25.4, 31, 1], ['crate', -26, 30, 0, .94], ['barrel', -40, 34, 0], ['barrel', -40.7, 34.5, 0], ['spool', -32, 34, 0], ['toolbox', -22, 35, 0],
      ['shelf', -40, 40.8, 0, 3.6], ['shelf', -36, 40.8, 0, 3.6], ['shelf', -32, 40.8, 0, 3.6], ['crate', -26, 40.5, 0, 3.6], ['smallbox', -24, 39, 0, 3.6], ['filecab', -21, 41.2, 2, 3.6], ['desk', -28, 38.5, 0, 3.6], ['officechair', -28, 39.3, 2, 3.6],
      ['pallet', -36, 15, 0, PF], ['crate', -36, 15, 0, PF + .14], ['crate', -30, 14.4, 1, PF], ['barrel', -22, 15.5, 0, PF], ['barrel', -21.3, 15.1, 0, PF], ['smallbox', -14, 14, 0, PF], ['wheelbarrow', -10, 15.5, 0, PF]);
    box(30, 36, -.2, .02, 22, 28, 0x8d8d8d, 0, 'concrete');
    K.wx(22, 22.2, 30, 36, 0, 4.2, BRICK, 'brick'); K.wx(22, 22.2, 30, 36, 4.2, 3.2, BRICK, 'brick', [[34.6, 1.2, 2.1]]); K.wx(27.8, 28, 30, 36, 0, 7.4, BRICK, 'brick');
    K.wz(30, 30.2, 22.2, 27.8, 0, 4.2, BRICK, 'brick', [[25, 1.4, 2.3]]); K.wz(30, 30.2, 22.2, 27.8, 4.2, 3.2, BRICK, 'brick');
    K.wz(35.8, 36, 22.2, 27.8, 0, 7.4, BRICK, 'brick');
    box(30.2, 35.8, 3.9, 4.2, 22.2, 27.8, 0x8a6240, 0, 'wood'); box(29.6, 36.4, 7.4, 7.6, 21.6, 28.4, 0x3b3f46, 0, 'metal');
    box(30.6, 33.6, 5.0, 6.6, 21.97, 22.23, 0xffd28a, 1); box(30.6, 35.4, 5.0, 6.6, 27.77, 28.03, 0xffd28a, 1);
    const SB = K.stair(26.68, 20.95, '+x', 1.3, 0, 4.2, 0x8a8f96, 'metal');
    box(32, 36, 3.9, 4.2, 20.3, 22, 0x8a8f96, 0, 'metal');
    K.rail(32, 36, 20.2, 20.3, 4.2, YEL); K.rail(35.9, 36, 20.3, 22, 4.2, YEL);
    P.push(['desk', 33, 27, 2, 4.2], ['radio', 33, 27.1, 0, 4.97], ['officechair', 33, 26.2, 0, 4.2], ['filecab', 35.3, 23, 3, 4.2], ['mug', 32.5, 27.2, 0, 4.97], ['toolbox', 31, 23, 0], ['gascan', 31, 24, 0], ['bucket', 35, 27, 0]);
    const cont = (x, z, rot, y, c) => { const w = rot ? 2.4 : 6, d = rot ? 6 : 2.4; box(x - w / 2, x + w / 2, y, y + 2.6, z - d / 2, z + d / 2, c, 0, 'metal'); };
    [[8, 24, 0, 0], [8, 26.6, 0, 2.6], [14.5, 24, 0, 0], [20, 34, 1, 0], [23, 34, 1, 0], [23, 34, 1, 2.6], [40, 18, 0, 0], [46.5, 18, 0, 0], [46.5, 18, 0, 2.6], [46, 36, 1, 0], [6, 40, 0, 0], [12.5, 40, 0, 0]].forEach(([x, z, r, y], i) => cont(x, z, r, y, CC[i % CC.length]));
    for (const [x, z] of [[48, 28], [52, 28], [48, 31], [52, 31]]) box(x - .2, x + .2, 0, 9, z - .2, z + .2, 0x6b4a33, 0, 'wood');
    box(47, 53, 9, 12, 27, 32, 0x7a5a3e, 1, 'wood'); box(46.8, 53.2, 12, 12.3, 26.8, 32.2, 0x4a3a2e, 1, 'wood');
    P.push(['spool', 2, 20, 0], ['pallet', 16, 30, 0], ['crate', 16, 30, 0, .14], ['barrel', 28, 40, 0], ['barrel', 28.7, 40.4, 0], ['tire', 34, 32, 0], ['cone', 0, 30, 0], ['cone', 2, 32, 0], ['dumpster', -8, 43, 0], ['trashbag', -6, 42.5, 0],
      ['crate', 38, 42, 0], ['crate', 38.9, 42, 0], ['hydrant', 26, 21, 0], ['barrier', 2, 26, 0], ['car', -2, 36, 1]);
    // edges: fence on the street side, walls elsewhere
    box(X1, X2, 0, 2.2, Z2 - .3, Z2, 0x6b6b6b, 0, 'concrete'); box(X1 - .3, X1, 0, 2.2, 12.1, Z2, 0x6b6b6b, 0, 'concrete'); box(X2, X2 + .3, 0, 2.2, 12.1, Z2, 0x6b6b6b, 0, 'concrete');
    box(X1 - .3, X1, 0, 2.2, Z1, -24, 0x6b6b6b, 0, 'concrete'); box(X2, X2 + .3, 0, 2.2, Z1, -24, 0x6b6b6b, 0, 'concrete');
    for (let x = X1; x < X2; x += 3) box(x, x + .08, 0, 1.2, Z1, Z1 + .08, 0x33383d, 0, 'metal');
    box(X1, X2, 1.1, 1.2, Z1, Z1 + .08, 0x33383d, 0, 'metal');
    K.border(X1, X2, Z1, Z2);
    const trees = [[-50, -32, 1, 'round'], [-44, -40, 1.1, 'round'], [44, -40, 1, 'round'], [50, -32, 1.1, 'round'], [-30, -40, .9, 'round'], [30, -40, .9, 'round'], [-52, 40, 1, 'round'], [52, 42, 1, 'round']];
    const spawns = [[-12, -29.5], [-6, -30], [0, -30], [6, -30], [12, -29.5], [-4, -34], [4, -34], [-10, -40], [10, -40], [0, -41], [-20, -2.7], [20, -2.7], [32, -2.7], [-2, 22], [8, 31], [18, 40], [0, 40], [-8, 21], [32, 33], [-30, 22]];
    return {
      title: 'Lantern Cross Station', boxes: K.B, props: P, trees, bounds: [X1 + .3, X2 - .3, Z1 + .3, Z2 - .4], lights: K.L, climbs: K.B.climbs, spawns, floors: [0, PF, DK],
      theme: { bg: 0xf3c98b, sky: [0x5a78b8, 0xffcf8f, 0x8a7a66], clouds: 1, cloudColor: 0xffe2c0, fog: [0xf0c890, 55, 200], hemi: [0xffe8cc, 0x6a6058, .85], sun: [0xffc27a, .8, [-30, 13, -16]], floor: 'dirt', leaf: 0x5a8a3c },
    };
  }

  // ---------- Bomb Tag / Murder / Guess Who: The Marigold (a cargo ship at the quay: holds, deck, three-level bridge tower) ----------
  function ship() {
    const K = kit(1201), { box, P } = K;
    const DK = 3.0, D2 = 6.0, D3 = 9.0, RF = 12.0, ST = .3;
    const HULL = 0x2b4a6b, RED = 0x9e2f2a, DECK = 0x8a6f55, WHITE = 0xf0eee8, STEEL = 0x7d858c, RAIL = 0xe0c341, QUAY = 0xa7a49c;
    const QX1 = -55, QX2 = 55, QZ1 = -40;
    // sea and quay
    box(-90, 90, -1.8, -1.6, -70, 60, 0x2c6a8f, 1, 'none');
    box(QX1, QX2, -1.6, 0, QZ1, -9, QUAY, 0, 'concrete');
    box(QX1, QX2, 0, .02, -9.6, -9.1, RAIL, 1);
    // hull: sides, stern, bow (boxes only), red below the waterline
    const HX1 = -40, HX2 = 34;
    K.wx(-9, -8.8, HX1 + .2, HX2, -1.6, DK + 1.6, HULL, 'metal', [[12, 4, 4.0]]);
    K.wx(8.8, 9, HX1 + .2, HX2, -1.6, DK + 1.6, HULL, 'metal');
    box(HX1, HX1 + .2, -1.6, DK + 1.6, -9, 9, HULL, 0, 'metal');
    K.wx(-9, -8.8, HX1 + .2, HX2, DK, 1.1, WHITE, 'metal', [[-8.2, 2, 2], [18.8, 2, 2]]); K.wx(8.8, 9, HX1 + .2, HX2, DK, 1.1, WHITE, 'metal');
    box(HX1 - .02, HX2, -1.6, -.4, -9.02, -9, RED, 1); box(HX1 - .02, HX2, -1.6, -.4, 9, 9.02, RED, 1);
    box(HX2, HX2 + .2, -1.6, 4.8 + 1.1, -8.8, -6.3, HULL, 0, 'metal'); box(HX2, HX2 + .2, -1.6, 4.8 + 1.1, 6.3, 8.8, HULL, 0, 'metal');
    box(HX2, 40, -1.6, 4.8 + 1.1, -6.5, -6.3, HULL, 0, 'metal'); box(HX2, 40, -1.6, 4.8 + 1.1, 6.3, 6.5, HULL, 0, 'metal');
    box(40, 40.2, -1.6, 4.8 + 1.1, -6.3, 6.3, HULL, 0, 'metal'); box(40.2, 42, -1.6, 4.8, -3, 3, HULL, 0, 'metal');
    box(30, 40, DK, 4.8, -6.3, 6.3, DECK, 0, 'wood');
    // under the deck: engine room, two holds, a store, divided by bulkheads with doors
    box(HX1 + .2, HX2, -.2, .02, -8.8, 8.8, 0x6b6f75, 0, 'metal');
    for (const x of [-23, 4, 30]) K.wz(x - .1, x + .1, -8.8, 8.8, 0, DK - ST, STEEL, 'metal', [[0, 1.6, 2.2]]);
    const SA = K.stair(-18, 6.9, '+x', 1.6, 0, DK, STEEL, 'metal'), SB = K.stair(26, -6.9, '-x', 1.6, 0, DK, STEEL, 'metal');
    const SC = K.stair(-20.2, -7.6, '-x', 1.4, DK, D2, WHITE, 'metal'), SD = K.stair(-30, 7.6, '-x', 1.4, D2, D3, WHITE, 'metal');
    K.slab(HX1 + .2, HX2, -8.8, 8.8, DK - ST, DK, DECK, 'wood', [SA.hole(), SB.hole()]);
    K.rail(SA.rc[0] - .1, SA.rc[1], 6.0, 6.1, DK, RAIL); K.rail(SA.rc[0] - .1, SA.rc[0], 6.1, 7.75, DK, RAIL); K.rail(SA.rc[0] - .1, SA.rc[1], 7.75, 7.85, DK, RAIL);
    K.rail(SB.rc[0], SB.rc[1] + .1, -6.1, -6.0, DK, RAIL); K.rail(SB.rc[1], SB.rc[1] + .1, -7.75, -6.1, DK, RAIL); K.rail(SB.rc[0], SB.rc[1] + .1, -7.85, -7.75, DK, RAIL);
    // bulwarks along the main deck, with gaps for the two gangways
    box(-24, HX2, DK, DK + .02, -8.6, -8.57, 0xffffff, 1);
    // hatch covers with containers, cranes, winches
    box(-12, -2, DK, DK + .6, -5, 5, 0x3c6f8f, 0, 'metal'); box(10, 20, DK, DK + .6, -5, 5, 0x3c6f8f, 0, 'metal');
    const CC = [0xb3392f, 0x2f6fb3, 0xd98a2b, 0x3c8f4a, 0x6b4f9e];
    const cont = (x1, x2, z1, z2, y, c) => box(x1, x2, y, y + 2.6, z1, z2, c, 0, 'metal');
    cont(-11.5, -5.5, -4.6, -2.2, DK + .6, CC[0]); cont(-11.5, -5.5, -4.6, -2.2, DK + 3.2, CC[1]); cont(-11.5, -5.5, 2.2, 4.6, DK + .6, CC[2]); cont(10.5, 16.5, -1.2, 1.2, DK + .6, CC[3]); cont(13.5, 19.5, 2.4, 4.8, DK + .6, CC[4]); cont(-11.5, -5.5, -1.2, 1.2, DK + .6, CC[3]);
    for (const [x, z] of [[4, 7.2], [24, 7.2]]) { box(x - .4, x + .4, DK, DK + 8, z - .4, z + .4, RAIL, 0, 'metal'); box(x - .3, x + .3, DK + 7.4, DK + 7.8, z - 10, z, RAIL, 1, 'metal'); box(x - .6, x + .6, DK + 1, DK + 2.4, z - .6, z + .6, 0x5d6670, 0, 'metal'); }
    // forecastle: steps up both sides, bow rails, winches
    K.stair(27.72, -4.4, '+x', 1.4, DK, 4.8, STEEL, 'metal'); K.stair(27.72, 4.4, '+x', 1.4, DK, 4.8, STEEL, 'metal');
    box(29.9, 30, 4.8, 5.9, -3.7, 3.7, RAIL, 0, 'metal');
    P.push(['spool', 34, -2, 0, 4.8], ['spool', 34, 2, 0, 4.8], ['barrel', 38.6, -4.8, 0, 4.8], ['crate', 38.5, 4.6, 0, 4.8], ['tire', 36, 0, 0, 4.8]);
    // superstructure: mess deck (3.0), cabins and promenade (6.0), bridge with wings (9.0), funnel
    const sx1 = -38, sx2 = -26;
    K.wx(-6, -5.8, sx1, sx2, DK, D2 - ST - DK, WHITE, 'plaster', [[-30, 1.4, 2.2]]); K.wx(5.8, 6, sx1, sx2, DK, D2 - ST - DK, WHITE, 'plaster', [[-30, 1.4, 2.2]]);
    K.wz(sx1, sx1 + .2, -5.8, 5.8, DK, D2 - ST - DK, WHITE, 'plaster'); K.wz(sx2 - .2, sx2, -5.8, 5.8, DK, D2 - ST - DK, WHITE, 'plaster', [[0, 1.6, 2.3]]);
    box(sx1 + .2, sx2 - .2, DK, DK + .02, -5.8, 5.8, 0xc9b79c, 1, 'tile');
    K.slab(HX1 + .2, -24, -8.8, 8.8, D2 - ST, D2, DECK, 'wood');
    K.light(-32, D2 - ST, -3); K.light(-32, D2 - ST, 3); K.light(-34.5, D3 - ST, 0); K.light(-29.5, D3 - ST, 0); K.light(-32, D3 + 2.68, 0);
    K.rail(HX1 + .2, -24, -8.8, -8.7, D2, RAIL); K.rail(HX1 + .2, -24, 8.7, 8.8, D2, RAIL); K.rail(-24.1, -24, -6.4, 8.7, D2, RAIL); K.rail(HX1 + .2, HX1 + .3, -8.7, 8.7, D2, RAIL);
    const cx1 = -37, cx2 = -27;
    K.wx(-5, -4.8, cx1, cx2, D2, D3 - ST - D2, WHITE, 'plaster'); K.wx(4.8, 5, cx1, cx2, D2, D3 - ST - D2, WHITE, 'plaster');
    K.wz(cx1, cx1 + .2, -4.8, 4.8, D2, D3 - ST - D2, WHITE, 'plaster'); K.wz(cx2 - .2, cx2, -4.8, 4.8, D2, D3 - ST - D2, WHITE, 'plaster', [[0, 1.4, 2.2]]);
    K.wx(-1.1, -.9, cx1 + .2, cx2 - .2, D2, D3 - ST - D2, 0xe8e2d4, 'plaster', [[-34.5, 1.2, 2.1], [-29.5, 1.2, 2.1]]); K.wx(.9, 1.1, cx1 + .2, cx2 - .2, D2, D3 - ST - D2, 0xe8e2d4, 'plaster', [[-34.5, 1.2, 2.1], [-29.5, 1.2, 2.1]]);
    box(-32.1, -31.9, D2, D3 - ST, -4.8, -1.1, 0xe8e2d4, 0, 'plaster'); box(-32.1, -31.9, D2, D3 - ST, 1.1, 4.8, 0xe8e2d4, 0, 'plaster');
    box(cx1 + .2, cx2 - .2, D2, D2 + .02, -4.8, 4.8, 0x8f9fc4, 1, 'carpet');
    for (const [x1, x2, z1, z2] of [[-36.8, -32.1, -4.8, -1.1], [-31.9, -27.2, -4.8, -1.1], [-36.8, -32.1, 1.1, 4.8], [-31.9, -27.2, 1.1, 4.8]]) K.fill(x1, x2, z1, z2, D2, [['bed', 'w'], ['drawers', 'w'], ['lamp', 'k'], ['teddy', 'c']], [[x1 - 1, x2 + 1, z1 > 0 ? z1 - 1 : z2 - 1, z1 > 0 ? z1 + 1 : z2 + 1]]);
    K.slab(-38, -26, -8.8, 8.8, D3 - ST, D3, DECK, 'wood', [[SD.rc[0], SD.rc[1], SD.rc[2] - .05, SD.rc[3] + .05]]);
    K.rail(SD.rc[0], SD.rc[1] + .1, SD.rc[2] - .15, SD.rc[2] - .05, D3, RAIL); K.rail(SD.rc[1], SD.rc[1] + .1, SD.rc[2] - .05, SD.rc[3] + .05, D3, RAIL);
    K.rail(-38, -26, -8.8, -8.7, D3, RAIL); K.rail(-38, -26, 8.7, 8.8, D3, RAIL); K.rail(-26.1, -26, -8.7, 8.7, D3, RAIL); K.rail(-38, -37.9, -8.7, 8.7, D3, RAIL);
    const bx1 = -36, bx2 = -28;
    for (const [a, b, along, fixed1, fixed2, door] of [[bx1, bx2, 'x', -5, -4.8, -32], [bx1, bx2, 'x', 4.8, 5, -32]]) {
      K.wx(fixed1, fixed2, a, b, D3, 1.0, WHITE, 'metal', [[door, 1.2, 3]]); K.wx(fixed1, fixed2, a, b, D3 + 2.3, .4, WHITE, 'metal');
      box(a, door - .6, D3 + 1.0, D3 + 2.3, fixed1 + .05, fixed2 - .05, 0x6fa8c9, 0, 'none'); box(door + .6, b, D3 + 1.0, D3 + 2.3, fixed1 + .05, fixed2 - .05, 0x6fa8c9, 0, 'none');
    }
    for (const x of [bx1, bx2 - .2]) { box(x, x + .2, D3, D3 + 1.0, -4.8, 4.8, WHITE, 0, 'metal'); box(x + .05, x + .15, D3 + 1.0, D3 + 2.3, -4.8, 4.8, 0x6fa8c9, 0, 'none'); box(x, x + .2, D3 + 2.3, D3 + 2.7, -4.8, 4.8, WHITE, 0, 'metal'); }
    box(bx1 - .2, bx2 + .2, D3 + 2.7, D3 + 3.0, -5.2, 5.2, WHITE, 0, 'metal'); box(bx1 + .2, bx2 - .2, D3 + 2.68, D3 + 2.7, -4.8, 4.8, 0xe8e2d4, 1);
    box(-28.9, -28.3, D3, D3 + 1.05, -3, 3, 0x2b2f3a, 0, 'metal');
    P.push(['spool', -29.2, 0, 1, D3], ['computer', -28.6, -1.8, 3, D3 + 1.05], ['computer', -28.6, 1.8, 3, D3 + 1.05], ['radio', -28.6, 0, 3, D3 + 1.05], ['officechair', -30, -1.5, 1, D3], ['officechair', -30, 1.5, 1, D3],
      ['desk', -34.5, -3.5, 0, D3], ['globe', -35.3, 3.8, 0, D3], ['filecab', -35.5, 0, 1, D3], ['mug', -34.5, -3.5, 0, D3 + .765], ['plant', -29, 4.2, 0, D3]);
    box(-33, -30, D3 + 3.0, D3 + 7, -1.8, 1.8, 0xe8e2d4, 0, 'metal'); box(-33.02, -29.98, D3 + 5.6, D3 + 6.4, -1.82, 1.82, RED, 1); box(-31.6, -31.4, D3 + 3, D3 + 9, 3.4, 3.6, 0x333333, 0, 'metal');
    // mess deck furniture
    K.fill(sx1 + .2, sx2 - .2, -5.8, 5.8, DK, [['table', 'set'], ['counter', 'w'], ['counter', 'w'], ['stove', 'w'], ['fridge', 'w'], ['sink', 'w'], ['kettle', 'o'], ['mug', 'o'], ['bin', 'k']], [[sx2 - 2, sx2, -1.4, 1.4], [-31.2, -28.8, -6, -4.4], [-31.2, -28.8, 4.4, 6]]);
    // lifeboats on the promenade, life rings
    for (const s of [-1, 1]) { box(-35, -29, D2 + .2, D2 + 1.3, s < 0 ? -11 : 9.6, s < 0 ? -9.6 : 11, 0xf27a1a, 1, 'metal'); for (const x of [-34.5, -29.5]) box(x - .1, x + .1, D2 + 1.3, D2 + 1.5, s < 0 ? -10.4 : 8.8, s < 0 ? -8.8 : 10.4, STEEL, 1, 'metal'); }
    for (const x of [-20, 0, 22]) box(x - .4, x + .4, DK + .2, DK + 1.0, -8.62, -8.58, 0xf27a1a, 1);
    // gangways from the quay up to the main deck
    for (const x0 of [-13, 14]) {
      const g = K.stair(x0, -9.8, '+x', 1.6, 0, DK, STEEL, 'metal'), xe = g.rc[1];
      box(xe, xe + 2, DK - .3, DK, -10.6, -9, STEEL, 0, 'metal');
      K.rail(xe, xe + 2, -10.7, -10.6, DK, RAIL); K.rail(xe + 2, xe + 2.1, -10.7, -9, DK, RAIL);
    }
    // under-deck contents
    for (const [x, z] of [[-34, 0], [-28, 4], [-14, 0], [-4, 4], [10, 0], [22, 0]]) K.light(x, DK - ST, z);
    box(-36, -30, 0, 1.8, -3, 3, 0x5d6670, 0, 'metal'); box(-35.5, -30.5, 1.8, 2.3, -2.2, 2.2, 0x3b3f46, 0, 'metal');
    P.push(['barrel', -38.8, -7.8, 0], ['barrel', -38.1, -7.8, 0], ['toolbox', -27, -7.6, 0], ['gascan', -26.4, -7.6, 0], ['bucket', -38.8, 7.8, 0], ['spool', -26, 7, 0], ['shelf', -38.9, -4.5, 1], ['smallbox', -38.9, -4.5, 1, 1.0],
      ['crate', -21, -7.8, 0], ['crate', -20.1, -7.8, 0], ['crate', -20.6, -7.8, 0, .8], ['pallet', -14, -6, 0], ['crate', -14, -6, 0, .14], ['barrel', -8, 7.8, 0], ['barrel', -7.3, 7.6, 0], ['barrel', -7.6, 7, 0], ['spool', -4, -4, 0],
      ['crate', 0, -7.6, 0], ['smallbox', 2, -7.8, 0], ['pallet', -9, 0, 0], ['fruitcrate', -9, 0, 0, .14], ['haybale', -18, 2, 0], ['haybale', -18, 2, 0, .6], ['tire', 2.5, 7.8, 0], ['trashbag', -1, 7.8, 0],
      ['car', 8, -3, 0], ['car', 8, 3.5, 2], ['car', 17, 3, 2], ['tractor', 24, 4, 3], ['cone', 14, -2, 0], ['barrier', 20, -4, 1], ['crate', 28.8, 7.8, 0], ['barrel', 29, -7.8, 0], ['crate', 32, 0, 0], ['crate', 32, -1, 1], ['smallbox', 33, 6, 0]);
    // deck props
    P.push(['barrel', -22, -6, 0, DK], ['barrel', -21.3, -6.4, 0, DK], ['crate', 0, -7.6, 0, DK], ['crate', 1, -7.6, 0, DK], ['spool', 6, -2, 0, DK], ['pallet', 24, 6, 0, DK], ['crate', 24, 6, 0, DK + .14], ['cone', 22, -3, 0, DK], ['toolbox', -2, 6.8, 0, DK],
      ['bucket', 28, -6, 0, DK], ['tire', -24.4, 7.8, 0, DK], ['trashbag', -25, -2, 0, DK], ['bench', -33, 7.9, 2, D2], ['bin', -25, -6.8, 0, D2], ['bucket', -25.4, 6.8, 0, D2]);
    // quay: shed with an office mezzanine, a crane on legs, containers, cars waiting
    const WX1 = -34, WX2 = -10, WZ1 = -37, WZ2 = -23, WH = 7;
    box(WX1 + .2, WX2 - .2, 0, .02, WZ1 + .2, WZ2 - .2, 0x8d8d8d, 1, 'concrete');
    K.wx(WZ2 - .2, WZ2, WX1, WX2, 0, WH, 0xb3392f, 'metal', [[-22, 5, 4.5]]); K.wx(WZ1, WZ1 + .2, WX1, WX2, 0, WH, 0xb3392f, 'metal', [[-14, 1.6, 2.3]]);
    K.wz(WX1, WX1 + .2, WZ1 + .2, WZ2 - .2, 0, WH, 0xb3392f, 'metal'); K.wz(WX2 - .2, WX2, WZ1 + .2, WZ2 - .2, 0, WH, 0xb3392f, 'metal', [[-30, 1.6, 2.3]]);
    box(WX1 - .3, WX2 + .3, WH, WH + .3, WZ1 - .3, WZ2 + .3, 0x5d6670, 0, 'metal'); box(WX1 + .2, WX2 - .2, WH - .02, WH, WZ1 + .2, WZ2 - .2, 0xd8d2c8, 1, 'panel');
    const MS = K.stair(-28.6, -26.4, '-z', 1.4, 0, 3.6, STEEL, 'metal');
    box(WX1 + .2, -27.9, 3.3, 3.6, WZ1 + .2, -31, STEEL, 0, 'metal'); box(-29.3, -27.9, 3.3, 3.6, -31, -30.96, STEEL, 0, 'metal');
    K.rail(-27.9, -27.8, WZ1 + .2, -31, 3.6, RAIL); K.rail(WX1 + .2, -29.3, -31, -30.9, 3.6, RAIL);
    K.wx(-34, -33.8, WX1 + .2, -27.9, 3.6, 2.5, 0xe8e2d4, 'plaster', [[-31, 1.2, 2.1]]); // (window partition seen from below)
    K.light(-28, WH, -30); K.light(-16, WH, -30);
    P.push(['desk', -32, -35.6, 0, 3.6], ['computer', -32.1, -35.6, 0, 4.365], ['officechair', -32, -34.8, 2, 3.6], ['filecab', -29.2, -36.4, 0, 3.6], ['watercooler', -33.3, -32, 0, 3.6],
      ['tractor', -18, -28, 0], ['pallet', -14, -34, 0], ['crate', -14, -34, 0, .14], ['crate', -13.4, -35.2, 1], ['barrel', -32, -25, 0], ['barrel', -31.3, -24.6, 0], ['shelf', -20, -36.4, 0], ['shelf', -17, -36.4, 0], ['spool', -24, -30, 0], ['smallbox', -12, -25, 0]);
    for (const [x, z] of [[2, -12], [12, -12], [2, -22], [12, -22]]) box(x - .4, x + .4, 0, 12, z - .4, z + .4, RAIL, 0, 'metal');
    box(1.6, 2.4, 12, 12.6, -24, -10, RAIL, 1, 'metal'); box(11.6, 12.4, 12, 12.6, -24, -10, RAIL, 1, 'metal'); box(1.6, 12.4, 12, 12.6, -11.6, -10.8, RAIL, 1, 'metal'); box(5, 9, 10.6, 12, -18, -15, 0x5d6670, 1, 'metal');
    cont(20, 26, -30, -27.6, 0, CC[0]); cont(20, 26, -30, -27.6, 2.6, CC[1]); cont(20, 26, -27.2, -24.8, 0, CC[2]); cont(30, 32.4, -34, -28, 0, CC[3]); cont(38, 44, -20, -17.6, 0, CC[4]); cont(38, 44, -20, -17.6, 2.6, CC[0]); cont(-46, -40, -20, -17.6, 0, CC[1]); cont(-50, -47.6, -32, -26, 0, CC[2]);
    for (let i = 0; i < 4; i++) K.p('car', 34 + i * 3.2, -30, 0);
    box(-6, -2, 0, 2.6, -38, -35, 0xe8e2d4, 0, 'plaster'); box(-6.3, -1.7, 2.6, 2.8, -38.3, -34.7, RED, 0, 'metal'); box(-5, -3, 1.0, 1.9, -35.02, -35, 0x6fa8c9, 1);
    for (let x = -50; x <= 50; x += 10) { if (Math.abs(x - 12) < 3 || Math.abs(x + 9) < 4 || Math.abs(x - 18) < 3) continue; box(x - .25, x + .25, 0, .6, -10.6, -10.1, 0x2b2b2b, 0, 'metal'); }
    P.push(['barrier', -8, -20, 1], ['barrier', -8, -18.2, 1], ['cone', 16, -16, 0], ['cone', 18, -16, 0], ['cone', 20, -16, 0], ['bench', -46, -38.8, 0], ['bin', -44, -38.8, 0], ['hydrant', 50, -38, 0], ['crate', 46, -12, 0], ['crate', 46.9, -12, 0], ['barrel', -52, -12, 0], ['spool', -36, -14, 0], ['pallet', 30, -14, 0], ['smallbox', 30, -14, 0, .14]);
    // Seal the water at the stepped bow, including the gap between quay and foredeck.
    for (const sign of [-1,1]) {
      box(34,42,-2,30,sign>0?6.5:-9,sign>0?9:-6.5,0,2);
      box(40.2,42,-2,30,sign>0?3:-6.5,sign>0?6.5:-3,0,2);
    }
    box(34,55,0,1.4,-9.6,-9.4,RAIL,0,'metal');
    box(-55,-40,0,1.4,-9.6,-9.4,RAIL,0,'metal');
    // edges: invisible walls round the ship's sea sides and the quay
    // Fill both water pockets so navigation cannot assign them as walkable ground.
    box(-55.4, -40, -2, 30, -9.4, 9.4, 0, 2); box(42, 55.4, -2, 30, -9.4, 9.4, 0, 2);
    box(-40.6, 42.2, -2, 30, 9, 9.4, 0, 2); box(-40.6, -40.2, -2, 30, -9, 9, 0, 2); box(42, 42.4, -2, 30, -9, 9, 0, 2);
    K.border(QX1, QX2, QZ1, 9.4);
    box(QX1, QX2, 0, 1.1, QZ1, QZ1 + .3, 0x6b6b6b, 0, 'concrete'); box(QX1, QX1 + .3, 0, 1.1, QZ1 + .3, -9.6, 0x6b6b6b, 0, 'concrete'); box(QX2 - .3, QX2, 0, 1.1, QZ1 + .3, -9.6, 0x6b6b6b, 0, 'concrete');
    const spawns = [[-45, -14], [-38, -14], [-30, -14], [-22, -14], [-14, -16], [-4, -14], [6, -16], [18, -19], [26, -14], [34, -14], [44, -24], [50, -16], [-48, -24], [-40, -30], [-6, -28], [6, -30], [14, -36], [26, -36], [-24, -39], [38, -36]];
    return {
      title: 'The Marigold', boxes: K.B, props: P, bounds: [QX1 + .3, QX2 - .3, QZ1 + .3, 9.1], lights: K.L, climbs: K.B.climbs, spawns, floors: [0, DK, D2, D3],
      theme: { bg: 0x9fd0f0, sky: [0x2f7ad0, 0xd6ecf8, 0x2c6a8f], clouds: 1, fog: [0xcfe6f2, 60, 210], hemi: [0xffffff, 0x5f7a8a, .9], sun: [0xfff6e6, .75, [-14, 26, -18]], floor: 'concrete' },
    };
  }

  // ---------- Prop Hunt / Bomb Tag / Guess Who: Duskmere Castle (a walled keep on a hill at dusk) ----------
  function castle() {
    const K = kit(1777), { box, P } = K;
    const CY = 2.4, WW = 7.2, TOP = 12.0, ST = .3;
    const STONE = 0x8f877c, DARK = 0x6f675e, WOOD = 0x6b4a33, ROOFC = 0x5a3a3a, SLIT = 0x1f1a1a;
    box(-52, 52, -.2, 0, -50, 50, 0x4f6b3a, 0, 'grass');
    // towers at the four corners (footprints left out of the hill and terrace)
    const TW = [[-21, -21], [21, -21], [-21, 21], [21, 21]], R = 4.5, T = .5;
    const foot = TW.map(([x, z]) => [x - R, x + R, z - R, z + R]);
    // the hill: a terrace at 1.2 and the inner ward at 2.4, with gaps for the gate stair and the postern stair
    K.slab(-26, 26, -26, 26, 0, 1.2, 0x7d7466, 'stone', [[-22, 22, -22, 22], ...foot, [-2, 2, 22, 26], [-14.8, -13.2, -26, -22]]);
    K.slab(-22, 22, -22, 22, 0, CY, 0x8a8070, 'stone', foot);
    box(-26, 26, 1.2, 1.22, -26, -22.02, 0x55703f, 1, 'grass'); // grass on the terrace (north strip)
    box(-19, 19, CY, CY + .02, -19, 19, 0x7a6a52, 1, 'dirt');
    for (const [x, z, d] of [[27.52, 0, '-x'], [-27.52, 0, '+x'], [0, -27.52, '+z']]) K.stair(x, z, d, 2.2, 0, 1.2, DARK, 'stone');
    K.stair(0, 25.04, '-z', 4, 0, CY, DARK, 'stone');
    K.stair(-14, -25.04, '+z', 1.6, 0, CY, DARK, 'stone');
    // curtain walls: solid, 3 m thick, walk on top at 7.2 behind merlons, inner parapet with gaps for stairs and the bridge
    const merl = (x1, x2, z1, z2, along) => {
      box(x1, x2, WW, WW + .6, z1, z2, STONE, 0, 'stone');
      const a = along === 'x' ? x1 : z1, b = along === 'x' ? x2 : z2;
      for (let c = a + .5; c + 1 <= b - .3; c += 2) along === 'x' ? box(c, c + 1, WW + .6, WW + 1.6, z1, z2, STONE, 0, 'stone') : box(x1, x2, WW + .6, WW + 1.6, c, c + 1, STONE, 0, 'stone');
    };
    // south (with the gate passage), north (with the postern), east, west
    box(-16.5, -2, CY, WW, 19, 22, STONE, 0, 'stone'); box(2, 16.5, CY, WW, 19, 22, STONE, 0, 'stone'); box(-2, 2, CY + 3.6, WW, 19, 22, STONE, 0, 'stone');
    box(-16.5, -14.8, CY, WW, -22, -19, STONE, 0, 'stone'); box(-14.8, -13.2, CY + 2.4, WW, -22, -19, STONE, 0, 'stone'); box(-13.2, 16.5, CY, WW, -22, -19, STONE, 0, 'stone');
    box(19, 22, CY, WW, -16.5, 16.5, STONE, 0, 'stone'); box(-22, -19, CY, WW, -16.5, 16.5, STONE, 0, 'stone');
    merl(-16.5, 16.5, 21.4, 22, 'x'); merl(-16.5, 16.5, -22, -21.4, 'x'); merl(21.4, 22, -16.5, 16.5, 'z'); merl(-22, -21.4, -16.5, 16.5, 'z');
    K.wx(19, 19.3, -16.5, 16.5, WW, 1.0, STONE, 'stone', [[-12, 1.8, 2]]);
    K.wx(-19.3, -19, -16.5, 16.5, WW, 1.0, STONE, 'stone', [[0, 2.2, 2], [14, 1.8, 2]]);
    box(18.7, 19, WW, WW + 1, -16.5, 16.5, STONE, 0, 'stone'); box(-19, -18.7, WW, WW + 1, -16.5, 16.5, STONE, 0, 'stone');
    K.stair(-12, 12.92, '+z', 1.6, CY, WW, DARK, 'stone'); K.stair(14, -12.92, '-z', 1.6, CY, WW, DARK, 'stone');
    // gate: flanking turrets, portcullis, braziers
    box(-5, -2, 0, 9.4, 22, 24.5, STONE, 0, 'stone'); box(2, 5, 0, 9.4, 22, 24.5, STONE, 0, 'stone');
    for (const x of [-4.6, -3, 2.4, 4]) box(x, x + .6, 9.4, 10.2, 22, 24.5, STONE, 0, 'stone');
    box(-2, 2, CY + 3.3, CY + 3.6, 21.6, 21.8, 0x2b2b2b, 1); for (let x = -1.8; x < 2; x += .45) box(x, x + .08, CY + 2.6, CY + 3.3, 21.66, 21.74, 0x2b2b2b, 1);
    box(-6.2, -5.4, 0, 1.0, 26, 26.8, DARK, 0, 'stone'); box(5.4, 6.2, 0, 1.0, 26, 26.8, DARK, 0, 'stone');
    for (const [x, z] of [[-5.8, 26.4], [5.8, 26.4]]) box(x - .3, x + .3, 1.0, 1.25, z - .3, z + .3, 0xff8a2a, 1);
    // the four towers: ground room (2.4), wall-walk room (7.2), roof (12) with stairs in a spiral round the outer walls
    for (const [cx, cz] of TW) {
      const sx = Math.sign(cx), sz = Math.sign(cz), ix1 = cx - R + T, ix2 = cx + R - T, iz1 = cz - R + T, iz2 = cz + R - T;
      const zIn = sz > 0 ? [cz - R, cz - R + T] : [cz + R - T, cz + R], zOut = sz > 0 ? [cz + R - T, cz + R] : [cz - R, cz - R + T];
      const xIn = sx > 0 ? [cx - R, cx - R + T] : [cx + R - T, cx + R], xOut = sx > 0 ? [cx + R - T, cx + R] : [cx - R, cx - R + T];
      K.wx(zIn[0], zIn[1], cx - R, cx + R, 0, CY, STONE, 'stone'); K.wx(zIn[0], zIn[1], cx - R, cx + R, CY, WW - CY, STONE, 'stone', [[cx - sx * 3.4, 1.4, 2.4]]); K.wx(zIn[0], zIn[1], cx - R, cx + R, WW, TOP + 1 - WW, STONE, 'stone', [[cx - sx * .5, 1.4, 2.2]]);
      K.wx(zOut[0], zOut[1], cx - R, cx + R, 0, TOP + 1, STONE, 'stone');
      K.wz(xIn[0], xIn[1], iz1, iz2, 0, WW, STONE, 'stone'); K.wz(xIn[0], xIn[1], iz1, iz2, WW, TOP + 1 - WW, STONE, 'stone', [[cz - sz * .5, 1.4, 2.2]]);
      K.wz(xOut[0], xOut[1], iz1, iz2, 0, TOP + 1, STONE, 'stone');
      box(ix1, ix2, 0, CY, iz1, iz2, DARK, 0, 'stone');
      const zA = cz + sz * 3.3, xB = cx + sx * 3.3, xs = cx - sx * 2.9, zs = cz + sz * 2.9;
      const A = K.stair(xs, zA, sx > 0 ? '+x' : '-x', 1.4, CY, WW, DARK, 'stone', .35);
      const Bs = K.stair(xB, zs, sz > 0 ? '-z' : '+z', 1.4, WW, TOP, DARK, 'stone', .35);
      K.slab(ix1, ix2, iz1, iz2, WW - ST, WW, 0x6b5a48, 'wood', [[A.rc[0], A.rc[1], zA - .75, zA + .75]]);
      K.slab(ix1, ix2, iz1, iz2, TOP - ST, TOP, DARK, 'stone', [[xB - .75, xB + .75, Bs.rc[2], Bs.rc[3]]]);
      const mm = (a, b) => [Math.min(a, b), Math.max(a, b)];
      // side rails stop 1.2 m short of each stair's top so you can step off sideways; end rails close the low end
      const xt = xs + sx * 16 * .35, ze = zA - sz * .75, zt = zs - sz * 16 * .35, xe = xB - sx * .75;
      K.rail(...mm(xs, xt - sx * 1.2), ...mm(ze, ze - sz * .1), WW, WOOD); K.rail(...mm(xs, xs + sx * .1), ...mm(ze, zA + sz * .75), WW, WOOD);
      K.rail(...mm(xe, xe - sx * .1), ...mm(zs, zt + sz * 1.2), TOP, DARK); K.rail(...mm(xe, xB + sx * .75), ...mm(zs, zs + sz * .1), TOP, DARK);
      for (let c = cx - R + .4; c + .9 <= cx + R; c += 2) { box(c, c + .9, TOP + 1, TOP + 1.8, zOut[0], zOut[1], STONE, 0, 'stone'); box(c, c + .9, TOP + 1, TOP + 1.8, zIn[0], zIn[1], STONE, 0, 'stone'); }
      for (let c = iz1 + .6; c + .9 <= iz2; c += 2) { box(xOut[0], xOut[1], TOP + 1, TOP + 1.8, c, c + .9, STONE, 0, 'stone'); box(xIn[0], xIn[1], TOP + 1, TOP + 1.8, c, c + .9, STONE, 0, 'stone'); }
      box(sx > 0 ? cx + R : cx - R - .02, sx > 0 ? cx + R + .02 : cx - R, 4, 5.4, cz - .2, cz + .2, SLIT, 1); box(cx - .2, cx + .2, 9, 10.4, sz > 0 ? cz + R : cz - R - .02, sz > 0 ? cz + R + .02 : cz - R, SLIT, 1);
      K.p('barrel', cx - sx * 2.6, cz - sz * 2.6, 0, CY); K.p('crate', cx + sx * .2, cz - sz * 3.2, 0, CY); K.p('candelabra', cx - sx * 3.4, cz - sz * 1.2, 0, WW);
      K.p(['bed', 'armchair', 'drawers', 'bookshelf'][(sx > 0) + 2 * (sz > 0)], cx - sx * 1.8, cz - sz * 2.6, sz > 0 ? 0 : 2, WW); K.p('crate', cx - sx * 2.8, cz - sz * 2.8, 0, TOP);
    }
    // the keep: great hall (2.4), upper hall (7.2) with a bridge to the north wall, roof (12)
    const kx1 = -10, kx2 = 10, kz1 = -16, kz2 = -4, kT = .6;
    K.wx(kz2 - kT, kz2, kx1, kx2, CY, WW - CY, STONE, 'stone', [[0, 2.4, 3.2]]); K.wx(kz2 - kT, kz2, kx1, kx2, WW, TOP + 1 - WW, STONE, 'stone');
    K.wx(kz1, kz1 + kT, kx1, kx2, CY, WW - CY, STONE, 'stone'); K.wx(kz1, kz1 + kT, kx1, kx2, WW, TOP + 1 - WW, STONE, 'stone', [[0, 1.6, 2.2]]);
    K.wz(kx1, kx1 + kT, kz1 + kT, kz2 - kT, CY, TOP + 1 - CY, STONE, 'stone'); K.wz(kx2 - kT, kx2, kz1 + kT, kz2 - kT, CY, TOP + 1 - CY, STONE, 'stone');
    const KA = K.stair(-8.7, -5.6, '-z', 1.4, CY, WW, DARK, 'stone'), KB = K.stair(-7.6, -14.7, '+x', 1.4, WW, TOP, DARK, 'stone');
    K.slab(kx1 + kT, kx2 - kT, kz1 + kT, kz2 - kT, WW - ST, WW, 0x6b5a48, 'wood', [[-9.45, -7.95, KA.rc[2], KA.rc[3]]]);
    K.slab(kx1 + kT, kx2 - kT, kz1 + kT, kz2 - kT, TOP - ST, TOP, DARK, 'stone', [[KB.rc[0], KB.rc[1], -15.45, -13.95]]);
    K.rail(-7.95, -7.85, KA.rc[2], -5.5, WW, WOOD); K.rail(-9.4, -7.95, -5.6, -5.5, WW, WOOD);
    K.rail(KB.rc[0] - .1, KB.rc[1], -13.95, -13.85, TOP, DARK); K.rail(KB.rc[0] - .1, KB.rc[0], -15.4, -13.95, TOP, DARK);
    box(kx1 + kT, kx2 - kT, CY + .02, CY + .04, kz1 + kT, kz2 - kT, 0x6b4428, 1, 'wood'); box(kx1 + kT, kx2 - kT, WW, WW + .02, kz1 + kT, kz2 - kT, 0x7a2e2e, 1, 'carpet');
    for (let c = kx1 + .4; c + .9 <= kx2; c += 2) { box(c, c + .9, TOP + 1, TOP + 1.8, kz1, kz1 + kT, STONE, 0, 'stone'); box(c, c + .9, TOP + 1, TOP + 1.8, kz2 - kT, kz2, STONE, 0, 'stone'); }
    for (let c = kz1 + 1.2; c + .9 <= kz2 - .6; c += 2) { box(kx1, kx1 + kT, TOP + 1, TOP + 1.8, c, c + .9, STONE, 0, 'stone'); box(kx2 - kT, kx2, TOP + 1, TOP + 1.8, c, c + .9, STONE, 0, 'stone'); }
    for (const x of [-6, 6]) { box(x - .15, x + .15, 4, 5.6, kz2, kz2 + .02, SLIT, 1); box(x - .15, x + .15, 9, 10.6, kz2, kz2 + .02, SLIT, 1); box(x - .15, x + .15, 9, 10.6, kz1 - .02, kz1, SLIT, 1); }
    box(-1, 1, WW - ST, WW, -19, kz1, 0x6b5a48, 0, 'wood'); K.rail(-1.1, -1, -18.7, kz1, WW, WOOD); K.rail(1, 1.1, -18.7, kz1, WW, WOOD);
    // great hall: long table, throne, benches; upper hall: bedchamber and library
    box(-3, 3, CY, CY + .8, -12.2, -11.2, 0x5b3a22, 0, 'wood'); box(-3, 3, CY, CY + .45, -13, -12.6, 0x5b3a22, 0, 'wood'); box(-3, 3, CY, CY + .45, -10.8, -10.4, 0x5b3a22, 0, 'wood');
    box(-1.2, 1.2, CY, CY + .3, -15.4, -14, 0x7a2e2e, 0, 'carpet');
    P.push(['armchair', 0, -14.7, 0, CY + .3], ['candelabra', -2, -11.7, 0, CY + .8], ['candelabra', 2, -11.7, 0, CY + .8], ['mug', 0, -11.5, 0, CY + .8], ['barrel', 8.6, -14.6, 0, CY], ['barrel', 8.6, -13.8, 0, CY], ['crate', 8.6, -5.4, 0, CY],
      ['grandclock', 9.1, -9, 3, CY], ['bookshelf', -6, -15, 0, CY], ['candelabra', -6.5, -5.4, 0, CY], ['bench', 5, -5.4, 2, CY], ['pumpkin', 7, -15, 0, CY], ['fruitcrate', 8.2, -11, 1, CY],
      ['bed', 7.8, -13.8, 3, WW], ['wardrobe', 8.9, -9.5, 3, WW], ['drawers', 8.9, -6.5, 3, WW], ['bookshelf', 3, -5.2, 2, WW], ['bookshelf', 5, -5.2, 2, WW], ['desk', 2, -9, 0, WW], ['globe', -4, -5.6, 0, WW], ['armchair', -2, -7, 1, WW], ['candelabra', 0, -9, 0, WW + .79], ['lamp', -6.5, -12, 0, WW],
      ['crate', 6, -14, 0, TOP], ['crate', 6.9, -14, 0, TOP], ['barrel', 8, -6, 0, TOP], ['haybale', -4, -6, 0, TOP], ['spool', 3, -6, 0, TOP]);
    // chapel
    const cx1 = 9, cx2 = 17, cz1 = 5, cz2 = 15;
    K.wx(cz1, cz1 + .3, cx1, cx2, CY, 5, STONE, 'stone'); K.wx(cz2 - .3, cz2, cx1, cx2, CY, 5, STONE, 'stone');
    K.wz(cx1, cx1 + .3, cz1 + .3, cz2 - .3, CY, 5, STONE, 'stone', [[10, 1.8, 3]]); K.wz(cx2 - .3, cx2, cz1 + .3, cz2 - .3, CY, 5, STONE, 'stone');
    for (let i = 0; i < 4; i++) box(cx1 - .3 + i, cx2 + .3 - i, CY + 5 + i * .45, CY + 5.45 + i * .45, cz1 - .3, cz2 + .3, ROOFC, 0, 'wood');
    box(cx1 + .3, cx2 - .3, CY + .02, CY + .04, cz1 + .3, cz2 - .3, 0x9a8f80, 1, 'tile');
    box(15.4, 16.4, CY, CY + 1.0, 8.6, 11.4, 0xe8e2d4, 0, 'stone');
    for (const z of [7.2, 12.8]) for (const x of [11, 13]) K.p('bench', x, z, 1, CY);
    P.push(['candelabra', 16.2, 7, 0, CY], ['candelabra', 16.2, 13, 0, CY], ['candelabra', 15.9, 10, 0, CY + 1], ['bookshelf', 10, 14.5, 2, CY], ['plant', 10, 5.6, 0, CY]);
    for (const z of [7.5, 12.5]) box(cx2, cx2 + .02, CY + 2, CY + 4, z - .3, z + .3, 0xb85a8a, 1);
    // courtyard: stables lean-to, well, stalls, training dummies, carts
    box(-19, -15, CY + 3.2, CY + 3.4, -14, 2, WOOD, 0, 'wood'); for (const z of [-13.8, -8, -2, 1.8]) box(-15.2, -15, CY, CY + 3.2, z - .1, z + .1, WOOD, 0, 'wood');
    for (let z = -12; z < 2; z += 4) box(-19, -17, CY, CY + 1.2, z - .05, z + .05, WOOD, 0, 'wood');
    box(-5, -3, CY, CY + .8, 5, 7, DARK, 0, 'stone'); box(-4.7, -3.3, CY + .8, CY + .81, 5.3, 6.7, 0x1f3a52, 1); box(-5, -4.85, CY + .8, CY + 2.4, 5.9, 6.1, WOOD, 0, 'wood'); box(-3.15, -3, CY + .8, CY + 2.4, 5.9, 6.1, WOOD, 0, 'wood'); box(-5, -3, CY + 2.4, CY + 2.55, 5.8, 6.2, WOOD, 0, 'wood');
    for (const [x, z, c] of [[-9, 14, 0x9e2f2a], [7, 16, 0x2f5a8a]]) { box(x - 1.6, x + 1.6, CY, CY + .9, z - .7, z + .7, WOOD, 0, 'wood'); for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(x + ax * 1.5 - .05, x + ax * 1.5 + .05, CY, CY + 2.4, z + az * .6 - .05, z + az * .6 + .05, WOOD, 0, 'wood'); box(x - 1.9, x + 1.9, CY + 2.4, CY + 2.5, z - 1, z + 1, c, 1); }
    P.push(['haybale', -18, -12.8, 1, CY], ['haybale', -18, -9, 1, CY], ['haybale', -18, -9, 1, CY + .6], ['bucket', -17, -5, 0, CY], ['wheelbarrow', -17.4, -1, 0, CY], ['barrel', -16, 4, 0, CY], ['barrel', -16.6, 4.6, 0, CY],
      ['fruitcrate', -9, 14, 0, CY + .9], ['melon', -8.2, 14.2, 0, CY + .9], ['pumpkin', 7, 16, 0, CY + .9], ['crate', -11.5, 13.2, 0, CY], ['pumpkin', 4.6, 15.6, 0, CY],
      ['coatrack', 12, -8, 0, CY], ['coatrack', 14, -8, 0, CY], ['coatrack', 16, -8, 0, CY], ['log', 13, -12, 0, CY], ['stump', 16, -3, 0, CY], ['crate', 17.6, -17.6, 0, CY], ['barrel', 17.5, 3, 0, CY], ['bucket', -2.6, 5.2, 0, CY],
      ['barrel', -15, 18, 0, WW], ['crate', 15, -20.6, 0, WW], ['bucket', 20.6, 6, 0, WW], ['crate', -20.6, -8, 0, WW]);
    // courtyard clutter: a woodpile and smithy corner, a feast table, supply stacks along the walls
    P.push(['log', -12, -1, 0, CY], ['log', -12, -.2, 0, CY], ['stump', -10.6, -1.2, 0, CY], ['toolbox', 15.6, 1.6, 0, CY], ['barrel', 16.8, 1.6, 0, CY], ['bucket', 14.6, 2.4, 0, CY], ['spool', 13.4, 1.8, 0, CY],
      ['table', 2, 9, 1, CY], ['chair', 1.2, 8.2, 0, CY], ['chair', 2.8, 9.8, 2, CY], ['chair', 1.2, 9.8, 2, CY], ['chair', 2.8, 8.2, 0, CY], ['mug', 2, 9, 0, CY + .78], ['melon', -1.2, 11, 0, CY],
      ['crate', -17.8, 17.6, 0, CY], ['crate', -16.9, 17.6, 0, CY], ['barrel', -17.6, 16.6, 0, CY], ['pallet', 17.4, 17.4, 0, CY], ['crate', 17.6, 16.2, 0, CY], ['smallbox', 16.6, 17.8, 0, CY],
      ['haybale', -7, -1, 1, CY], ['pumpkin', -6, -.4, 0, CY], ['bench', -6, 2, 0, CY], ['barrel', 6.5, 2, 0, CY], ['crate', 7.4, 2.2, 0, CY], ['wheelbarrow', 11, -2, 1, CY],
      ['barrel', -11, -17.6, 0, CY], ['crate', -9, -17.8, 0, CY], ['bucket', 11, -17.6, 0, CY], ['haybale', 9, -17.4, 1, CY], ['fruitcrate', 12.4, 18, 0, CY], ['pumpkin', -5, 18, 0, CY],
      ['barrel', -20.6, 6, 0, WW], ['crate', 20.6, -4, 0, WW], ['bucket', -8, 20.6, 0, WW], ['crate', 9, -20.6, 0, WW], ['barrel', 6, 20.6, 0, WW]);
    // outer bailey: cottages, a barn with a hayloft, a windmill, a pond, fields, a palisade
    const cottage = (x1, x2, z1, z2, door, col, list, seed) => {
      box(x1, x2, 0, .02, z1, z2, 0x6b4a33, 1, 'wood');
      const dc = door === 'n' || door === 's' ? (x1 + x2) / 2 : (z1 + z2) / 2;
      K.wx(z1, z1 + .25, x1, x2, 0, 2.8, col, 'plaster', door === 'n' ? [[dc, 1.4, 2.2]] : []); K.wx(z2 - .25, z2, x1, x2, 0, 2.8, col, 'plaster', door === 's' ? [[dc, 1.4, 2.2]] : []);
      K.wz(x1, x1 + .25, z1 + .25, z2 - .25, 0, 2.8, col, 'plaster', door === 'w' ? [[dc, 1.4, 2.2]] : []); K.wz(x2 - .25, x2, z1 + .25, z2 - .25, 0, 2.8, col, 'plaster', door === 'e' ? [[dc, 1.4, 2.2]] : []);
      for (let i = 0; i < 3; i++) box(x1 - .3 + i * .9, x2 + .3 - i * .9, 2.8 + i * .5, 3.3 + i * .5, z1 - .3, z2 + .3, ROOFC, 0, 'wood');
      K.fill(x1 + .25, x2 - .25, z1 + .25, z2 - .25, 0, list, [[x1 - 1, x2 + 1, door === 'n' ? z1 - 1 : door === 's' ? z2 - 1.3 : z1 - 1, door === 'n' ? z1 + 1.3 : door === 's' ? z2 + 1 : z1 - .9]]);
    };
    cottage(-40, -32, 30, 36, 'n', 0xd8cfb8, [['bed', 'w'], ['table', 'set'], ['drawers', 'w'], ['barrel', 'k'], ['candelabra', 'k'], ['mug', 'o']]);
    cottage(-40, -32, -38, -32, 's', 0xcfc2a6, [['bed', 'w'], ['bookshelf', 'w'], ['armchair', 'c'], ['crate', 'k'], ['bucket', 'k']]);
    cottage(-26, -19, 32, 38, 'n', 0xe0d6c0, [['stove', 'w'], ['counter', 'w'], ['table', 'set'], ['barrel', 'k'], ['kettle', 'o']]);
    // barn with a loft
    const bx1 = 30, bx2 = 42, bz1 = -40, bz2 = -30;
    box(bx1, bx2, 0, .02, bz1, bz2, 0x6e5640, 1, 'wood');
    K.wx(bz2 - .25, bz2, bx1, bx2, 0, 5.4, 0x8a2c24, 'wood', [[36, 3, 2.8]]); K.wx(bz1, bz1 + .25, bx1, bx2, 0, 5.4, 0x8a2c24, 'wood');
    K.wz(bx1, bx1 + .25, bz1 + .25, bz2 - .25, 0, 5.4, 0x8a2c24, 'wood'); K.wz(bx2 - .25, bx2, bz1 + .25, bz2 - .25, 0, 5.4, 0x8a2c24, 'wood', [[-35, 1.4, 2.2]]);
    for (let i = 0; i < 4; i++) box(bx1 - .3, bx2 + .3, 5.4 + i * .5, 5.9 + i * .5, bz1 - .3 + i * 1.2, bz2 + .3 - i * 1.2, 0x4a3226, 0, 'wood');
    box(bx1 + .25, bx2 - .25, 2.7, 3.0, bz1 + .25, -36, 0x8a6240, 0, 'wood');
    const LS = K.stair(39.2, -32.12, '-z', 1.3, 0, 3.0, 0x8a6240, 'wood');
    K.rail(bx1 + .25, 38.55, -36.1, -36, 3.0, WOOD); K.rail(39.85, bx2 - .25, -36.1, -36, 3.0, WOOD);
    P.push(['haybale', 32, -38.8, 0, 3.0], ['haybale', 33.4, -38.8, 0, 3.0], ['haybale', 32, -38.8, 0, 3.6], ['haybale', 36, -37, 1, 3.0], ['pumpkin', 38, -39, 0, 3.0], ['crate', 40.8, -38.8, 0, 3.0],
      ['haybale', 31.4, -33, 1, 0], ['haybale', 31.4, -33, 1, .6], ['wheelbarrow', 34, -34, 0], ['barrel', 41, -31, 0], ['bucket', 35, -31, 0], ['pumpkin', 33, -31, 0], ['crate', 31, -39, 0], ['log', 37, -38.5, 0]);
    // windmill
    box(34, 38, 0, 10, 28, 32, 0xd8cfb8, 0, 'plaster'); box(33.6, 38.4, 10, 11, 27.6, 32.4, ROOFC, 0, 'wood'); box(35.3, 36.7, 0, 2.2, 31.98, 32.02, 0x3b2a1e, 1);
    box(35.85, 36.15, 2, 14, 32.3, 32.4, 0xe8e2d4, 1); box(30, 42, 7.85, 8.15, 32.3, 32.4, 0xe8e2d4, 1);
    // pond, fields, carts, trees
    box(-40, -28, 0, .02, -8, 4, 0x2c5a7a, 1, 'none'); box(-41, -27, 0, .3, -9, -8, DARK, 0, 'stone'); box(-41, -27, 0, .3, 4, 5, DARK, 0, 'stone'); box(-41, -40, 0, .3, -8, 4, DARK, 0, 'stone'); box(-28, -27, 0, .3, -8, 4, DARK, 0, 'stone');
    for (let i = 0; i < 6; i++) box(28, 44, .02, .35, -22 + i * 2.2, -21.4 + i * 2.2, 0x8a8a3a, 1, 'grass');
    for (let i = 0; i < 5; i++) box(-44, -30, .02, .35, 12 + i * 2.2, 12.6 + i * 2.2, 0xb59a4a, 1, 'grass');
    P.push(['wheelbarrow', 8, 34, 1], ['haybale', -10, 40, 0], ['haybale', -8.6, 40, 0], ['barrel', 12, 30, 0], ['crate', 13, 30, 0], ['log', 20, 40, 1], ['stump', 24, 38, 0], ['rock', -16, -36, 0], ['rock', 18, -40, 0], ['pumpkin', 30, -20, 0], ['pumpkin', 31.4, -17.6, 0],
      ['bucket', -30, 6, 0], ['log', -26, -12, 0], ['stump', -44, -20, 0], ['rock', 44, 10, 0], ['crate', -20, 30, 0], ['barrel', 26, 30, 0], ['fruitcrate', -3.2, 30, 0], ['bench', 4, 30, 0]);
    box(-2.5, 2.5, 0, .02, 26, 45, 0x7a6a52, 1, 'dirt');
    const trees = [];
    const rr = LM.rng(4040);
    for (let n = 0; trees.length < 30 && n < 3000; n++) {
      const x = -46 + rr() * 92, z = -44 + rr() * 88;
      if (Math.abs(x) < 30 && Math.abs(z) < 30) continue;
      if ([[-42, -30, 28, 38], [-42, -30, -40, -30], [-28, -17, 30, 40], [28, 44, -42, -28], [32, 40, 26, 34], [-42, -26, -10, 6], [26, 46, -24, -9], [-46, -28, 10, 24], [-4, 4, 25, 46]].some(c => x > c[0] - 2 && x < c[1] + 2 && z > c[2] - 2 && z < c[3] + 2)) continue;
      if (trees.some(t => (t[0] - x) ** 2 + (t[1] - z) ** 2 < 12)) continue;
      trees.push([Math.round(x * 100) / 100, Math.round(z * 100) / 100, Math.round((.9 + rr() * .4) * 100) / 100, rr() < .4 ? 'round' : undefined]);
    }
    box(-48, 48, 0, 2.6, 46, 46.4, WOOD, 0, 'wood'); box(-48, 48, 0, 2.6, -46.4, -46, WOOD, 0, 'wood'); box(-48.4, -48, 0, 2.6, -46.4, 46.4, WOOD, 0, 'wood'); box(48, 48.4, 0, 2.6, -46.4, 46.4, WOOD, 0, 'wood');
    K.border(-48, 48, -46, 46);
    const spawns = [[-8, 30], [8, 30], [0, 33], [-14, 28], [14, 28], [0, 40], [-6, 37], [6, 37], [-12, 34], [12, 34], [20, 28], [-20, 27], [30, 8], [-30, 10], [30, -4], [-34, -14], [0, -32], [10, -34], [-10, -34], [20, -30]];
    return {
      title: 'Duskmere Castle', boxes: K.B, props: P, trees, bounds: [-47.6, 47.6, -45.6, 45.6], lights: K.L, climbs: K.B.climbs, spawns, floors: [0, 1.2, CY, WW, TOP],
      lamps: [[-5.8, 26.4, 1.6], [5.8, 26.4, 1.6], [0, -10, CY + 3], [13, 10, CY + 3], [-4, 6, CY + 2.6]],
      theme: { phong: 1, bg: 0x4a3552, sky: [0x231b44, 0xe08a5f, 0x3a2f3c], stars: 1, fog: [0x6b4a5a, 35, 160], hemi: [0xffd9b8, 0x3a3046, .8], sun: [0xff9a5c, .6, [-30, 12, 20]], floor: 'grass', leaf: 0x2f4a2c, leaf2: 0x355a33 },
    };
  }

  // ---------- registration ----------
  // The loading deck overlooks the entire bin. The lip is invisible to projectiles.
  function bin(title, night, width, depth) {
    const B = [], P = [], steel = night ? 0x343b57 : 0x35414a, trim = night ? 0x39d2cc : 0xffaa24;
    const box = (x,y,z,w,h,d,c,flag=1,k='metal') => B.push([x,y,z,w,h,d,c,flag,k]);
    box(0,-1,depth/2,2*width,1,depth,0x73767a,0,'concrete');
    box(0,0,-2.5,2*width,6,5,steel,0);
    // Allow the operator's eye to reach the lip while their feet stay on deck.
    box(0,6,.38,2*width,5,.1,0,2);
    box(0,0,depth+.3,2*width,9,.6,steel,0);
    for (const side of [-1,1]) {
      box(side*(width+.3),0,(depth-5)/2,.6,9,depth+5,steel,0);
      for (let z=1; z<depth; z+=4) {
        box(side*(width-.08),0,z,.16,9,.32,0x232a35);
        box(side*(width-.18),6,z,.07,1.7,.35,trim);
      }
      box(side*(width-.5),.01,depth/2,.15,.02,depth,trim,1,'none');
      box(side*(width-.5),9,depth/2,.25,3,.25,steel);
      box(side*(width-.5),12,depth/2,1,.3,3,0xffefc3);
      P.push(['dumpster',side*(width-1.4),-4,0,6]);
    }
    for (let x=-width+.5; x<width; x++) {
      box(x,5.5,.03,.98,.48,.06,Math.floor(x)%2 ? trim : 0x191f25);
      box(x,0,depth-.04,.98,.48,.08,Math.floor(x)%2 ? trim : 0x191f25);
    }
    for (let z=3; z<depth; z+=3) box(0,.005,z,2*width-2,.02,.08,0xbcc1bb,1,'none');
    for (let i=-2; i<=2; i++) {
      box(i*3,2,depth-.1,2.6,5,.2,0x202535);
      for (let j=0; j<6; j++) box(i*3,2.3+j*.8,depth-.23,2.4,.24,.08,night ? 0x54808c : 0x56606a);
    }
    const spawns = Array.from({length:16}, (_,i)=>[(i%4-1.5)*width*.46,4+Math.floor(i/4)*(depth-7)/3]);
    return { title, boxes:B, props:P, bounds:[-width,width,-5,depth], spawns, bin:[width,depth],
      theme:{bg:night?0x343253:0xffbc80, sky:night?[0x111532,0x715086,0x302e46]:[0x478dcc,0xffcf94,0x8d7467],
        stars:night, fog:[night?0x594b74:0xf2c493,32,110], hemi:[0xfff9ee,0x747584,1],
        sun:[night?0x99bbff:0xffdfad,.76,[-10,24,-6]],floor:'concrete'} };
  }
  function basin(sunset) {
    const boxes = [], random = LM.rng(sunset ? 37 : 92);
    const wall = sunset ? 0x853d35 : 0x425d70, trim = sunset ? 0xffc062 : 0xff8f35;
    const box = (x,y,z,w,h,d,c,k='metal') => boxes.push([x,y,z,w,h,d,c,1,k]);
    box(0,-4,0,54,1,54,0x466267,'concrete');
    for (const sign of [-1,1]) {
      box(sign*25,-3,0,2,6,50,wall,'concrete');
      box(0,-3,sign*25,48,6,2,wall,'concrete');
      for (let i=-21;i<=21;i+=6) {
        box(i,-3,sign*23.9,1,6.5,.3,trim);
        box(sign*23.9,-3,i,.3,6.5,1,trim);
        if (sunset) {
          // Terraced sandstone cliffs and the aqueduct spanning the gorge.
          for (let h=0;h<3;h++) box(i,h*5,sign*(31+h*2),6,5+random()*4,10, [0xb25a43,0xca744e,0xe79659][h],'stone');
          box(sign*30,0,i,4,12,2,0x98543d,'stone');
        } else {
          // Stacked containers and hoists along the quay.
          for (let h=0;h<1+Math.floor(random()*3);h++) {
            const c=[0xa34336,0x267f84,0xf3ac47,0x354967][Math.floor(random()*4)];
            box(sign*28,3+h*2.6,i,3,2.6,5.8,c);
            for (let j=-2;j<=2;j++) box(sign*26.45,3+h*2.6,i+j,.1,2.6,.12,wall);
          }
        }
      }
      if (sunset) {
        box(sign*30,12,0,5,1.5,48,0xad6548,'stone');
        box(sign*30,13.5,0,5,.4,48,trim);
      } else {
        const x=sign*14,z=sign*28;
        box(x,0,z,2,18,2,trim); box(x-sign*4,18,z,20,1,2,trim);
        box(x+sign*4,15,z,3,3,3,wall); box(x,19,z,2,3,2,trim);
        box(x-sign*12,10,z,.12,8,.12,wall); box(x-sign*12,9,z,1,1,1,trim);
      }
    }
    return { title:sunset?'Copper Gorge':'Tideway Docks', bounds:[-23,23,-23,23], boxes, props:[],
      spawns:[[0,0]], baseRadius:sunset?6:9, water:sunset?0x267c87:0x197cb0,
      theme:{bg:0xa4d4fc, sky:sunset?[0x484581,0xffb16a,0x914732]:[0x2379bd,0xc5e9ff,0x448dbc],
        clouds:1, fog:[sunset?0xffc281:0xc6e6fa,42,128], hemi:[0xfff6da,0x91a3bd,.95],
        sun:[sunset?0xffbd77:0xfff4df,.8,[-12,20,9]], floor:'concrete'} };
  }
  // Compact chase arenas. Ground lanes connect every spawn, the raised routes
  // trade cover for shortcuts. Steps are low enough for the shared bot navigation.
  function chase(style) {
    const boxes=[],spawns=[],size=15;
    const title=['Switchyard','Sunken Court','Skyline Gym'][style];
    const trim=[0xffaa27,0x4edbc6,0xff5779][style], wall=[0x304157,0x985040,0x42406b][style];
    const box=(x,y,z,w,h,d,c,flag=0)=>boxes.push([x,y,z,w,h,d,c,flag,'metal']);
    function pad(x,z,w,d,h,c=wall) {
      box(x,0,z,w,h,d,c);
      box(x,h-.055,z,w+.012,.055,d+.012,trim,1);
    }
    box(0,-.35,0,32,.35,32,0x717b81);
    for (const s of [-1,1]) {
      box(0,0,15.25*s,31,3,.5,wall); box(15.25*s,0,0,.5,3,30,wall);
      for (let i=-12;i<=12;i+=4) {
        box(i,0,14.98*s,.25,3.2,.09,trim,1); box(14.98*s,0,i,.09,3.2,.25,trim,1);
        box(i,-1,19*s,3.9,6+((i+16)*3+style)%9,5,wall,1);
      }
      for (const x of [-11,-5,5,11]) spawns.push([x,13*s],[13*s,x]);
      for (const t of [-1,1]) {
        for (let i=0;i<6;i++) pad((4+i*.56)*s,10*t,.56,2.1,(i+1)*.3);
        pad(9*s,10*t,3.8,2.1,1.8);
        pad(10*s,6.5*t,2.1,2.3,2.45);
        pad(10*s,3*t,2.1,2.2,1.8);
      }
    }
    if (style===0) {
      for (const s of [-1,1]) {
        for (let i=0;i<4;i++) pad(s*4,i*4-6,2.3,2.5,.8+i*.65);
        box(0,2.55,s*6,6,.2,1.6,trim);
        pad(0,s*2,2,1.4,.9);
      }
    } else if (style===1) {
      for (let i=0;i<12;i++) {
        const a=i*Math.PI/6;
        pad(6*Math.cos(a),6*Math.sin(a),1.9,1.9,.75+.65*(i%4));
      }
      pad(0,0,4,4,2.1); pad(0,3.2,2,1,.95); pad(0,-3.2,2,1,1.1);
    } else {
      for (const s of [-1,1]) {
        pad(5*s,0,1.4,8,2.6);
        for(let i=0;i<3;i++) pad((1+i*2.25)*s,6*s,1.6,1.8,.75+i*.75);
        box(0,2.4,2.8*s,9,.2,1.35,trim);
        pad(0,1*s,2,1,.8);
      }
    }
    return {title,boxes,props:[],spawns,bounds:[-size,size,-size,size],
      theme:{bg:0xb3d7ef,sky:style===2?[0x41397b,0xff907a,0x563974]:[0x286cb0,0xd3ecff,0x7ea6ad],
        fog:[0xc6dcf1,35,95],hemi:[0xffffff,0x919fb1,1],sun:[0xffe5be,.85,[12,18,7]],floor:'concrete'}};
  }
  // Pastry Park. The stripe is a movement barrier only, so pies cross freely.
  function bakery() {
    const boxes=[], spawns=[], cream=0xffefd2, dark=0x33293c;
    const box=(x,y,z,w,h,d,c,flag=1)=>boxes.push([x,y,z,w,h,d,c,flag,'wood']);
    box(0,-.25,0,16,.25,22,0xdfa861,0);
    box(0,0,0,16,9,.08,0,2);
    box(0,.018,0,16,.012,.19,cream);
    for (const sign of [-1,1]) {
      const color=sign>0?0xe44948:0x2075d4;
      box(0,.002,sign*5.55,16,.01,10.85,sign>0?0xc55b4c:0x3978aa);
      for (const z of [1.4,7.6,10.35]) box(0,.016,sign*z,15,.01,.09,cream);
      box(0,0,11.15*sign,16.6,1.1,.3,dark,0);
      box(0,1.1,11.15*sign,16.6,7,.3,dark,2);
      box(8.15*sign,0,0,.3,1.1,22,dark,0);
      box(8.15*sign,1.1,0,.3,7,22,dark,2);
      box(7.5*sign,.016,0,.09,.01,21,cream);
      for (let i=-7;i<=7;i++) {
        box(i,0,sign*12.5,.98,4,.5,i%2?cream:color);
        box(i,4,sign*12,.98,.28,2.4,i%2?cream:color);
        box(i,3.7,sign*10.9,.98,.3,.16,i%2?cream:color);
      }
      for(let i=0;i<4;i++) {
        box(sign*(9+i),0,0,1,1.2+i*.65,22,dark);
        for(let j=-9;j<=9;j++) box(sign*(9+i),1.2+i*.65,j,.8,.4,.84,(j+i)%3?color:cream);
      }
      for(let i=0;i<8;i++) spawns.push([(i-3.5)*1.8,sign*7]);
    }
    return {title:'Pastry Park',boxes,spawns,props:[],bounds:[-8,8,-11,11],
      theme:{bg:0xffdcab,sky:[0x419be8,0xffdeb0,0xff9175],fog:[0xffdfbb,35,85],
        hemi:[0xfff8ee,0x96829a,1],sun:[0xffe0b0,.85,[6,16,4]],floor:'wood'}};
  }
  const NEW = { bakery, switchyard:()=>chase(0),court:()=>chase(1),gym:()=>chase(2), mall, school, depot, ship, castle, tideway:()=>basin(false), gorge:()=>basin(true),
    scrapyard: () => bin('Scrapworks', false, 8, 18), crusher: () => bin('Midnight Transfer', true, 10, 14) };
  Object.assign(LM.MAPS = LM.MAPS || {}, NEW);
  LM.MAP_MODES = LM.MAP_MODES || {};
  const add = (mode, keys) => { LM.MAP_MODES[mode] = LM.MAP_MODES[mode] || []; for (const k of keys) if (!LM.MAP_MODES[mode].includes(k)) LM.MAP_MODES[mode].push(k); };
  add('ttt', ['office','house','manor','mall','school','ship','depot','castle']);
  add('dodge',['bakery']);
  add('trash', ['scrapyard','crusher']);
  add('flood',['tideway','gorge']);
  add('ph', ['school']); add('mur', ['mall', 'school']); add('gw', ['mall', 'depot', 'ship', 'castle']); add('bomb', ['switchyard','court','gym']); add('mur', ['ship']);
  LM.MAP_TITLES = Object.assign(LM.MAP_TITLES || {}, { bakery:'Pastry Park', switchyard:'Switchyard',court:'Sunken Court',gym:'Skyline Gym', tideway:'Tideway Docks', gorge:'Copper Gorge', scrapyard: 'Scrapworks', crusher: 'Midnight Transfer', mall: 'Cloverleaf Mall', school: 'Pinecrest School', depot: 'Lantern Cross Station', ship: 'The Marigold', castle: 'Duskmere Castle' });
})();
