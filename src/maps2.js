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
          LM.Art?.recordShop?.(K.B,t,x1,x2,s,y);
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
    const signs = [[-3.5,3.68,4.04,1,'PC','PINECREST SCHOOL',4.8]];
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
      for (const side of ['n','s']) pl['d'+side].forEach((x,i)=>{
        const room=pl[side][i], north=side==='n', z=north?-10:-6, hw=room==='lobby'?2.5:.7;
        const label=({class:'Classroom',computer:'Computing',lab:'Science',staff:'Faculty',toilets:'Restrooms'})[room] || room;
        signs.push([x,y+2.59,z+(north?.051:-.051),north?1:-1,String((f+1)*100+i*2+(north?1:2)),label.toUpperCase(),1.84]);
        for(const s of [-1,1]) {
          const post=x+s*(hw+.046);
          box(post-.045,post+.045,y,y+2.29,z-.045,z+.045,TRIM,1);
        }
        box(x-hw-.09,x+hw+.09,y+2.2,y+2.29,z-.043,z+.043,TRIM,1);
      });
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
    box(-37.6, -36.8, 0, .95, -19.6, -9.6, 0xbfc6cc, 0, 'metal');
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
      title: 'Pinecrest School', signs, boxes: K.B, props: P, trees, bounds: [-47.2, 53.2, -37, 35], lights: K.L, climbs: K.B.climbs, spawns, floors: [0, L1],
      theme: { bg: 0xbfe0ff, sky: [0x5aa0e6, 0xf6ead0, 0xa9b98a], clouds: 1, fog: [0xf3ead6, 60, 190], hemi: [0xfff6e8, 0x8a8070, .95], sun: [0xffe2b8, .75, [30, 16, 12]], floor: 'grass', leaf: 0x4d8f3c },
    };
  }
  // what goes in one school room (box furniture is cheap, props are for hiding)
  function room(K, t, x1, x2, z1, z2, y, back, seed) {
    const { box } = K, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, door = back === 2 ? z2 : z1; // back 2: a north room, its door is on the south side
    const keep = [[x1 - 1, x2 + 1, door - 1.4, door + 1.4]];
    if (t === 'class' || t === 'art') {
      K.p('whiteboard', x1 + .2, cz, 1, y); K.p('desk', x1 + 1.5, cz, 3, y); K.p('officechair', x1 + .8, cz, 1, y);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        const dx = x1 + 3.3 + i * 1.9, dz = cz + (j ? 1.6 : -1.6);
        box(dx - .3, dx + .3, y, y + .74, dz - .6, dz + .6, t === 'art' ? 0xe8e2d4 : 0xd8c4a0, 0, 'wood');
      }
      for (const [i, s] of [[0, -1], [0, 1], [1, -1], [1, 1], [2, -1]]) K.p('chair', x1 + 4 + i * 1.9, cz + s * 1.6, 3, y);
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
      const wz = back === 2 ? z1 : z2, sgn = back === 2 ? 1 : -1; // along the window wall
      box(x1 + .3, x2 - .3, y, y + .74, Math.min(wz, wz + sgn * .8), Math.max(wz, wz + sgn * .8), 0xe8e2d4, 0, 'plaster');
      for (let i = 0; i < 4; i++) K.p('computer', x1 + 1.4 + i * 2, wz + sgn * .4, back === 2 ? 0 : 2, y + .74);
      for (const i of [0, 1, 2]) K.p('officechair', x1 + 1.4 + i * 2, wz + sgn * 1.25, back === 2 ? 2 : 0, y);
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
  // Bomb Tag arenas. Each has three layers that keep reconnecting: a wide ground lane around the edge, an
  // open middle for throws, and a ring of roofs one hop apart. Stairs reach the big roofs, so bots can follow.
  // Every layout repeats under a half turn. `hops` lists the roof jumps ([x,z,y,x,z,y]) for the tests.
  function arena(style) {
    const boxes=[],spawns=[],hops=[],size=18;
    const title=['Switchyard','Sunken Court','Skyline Gym'][style];
    const trim=[0xffaa27,0x4edbc6,0xff5779][style], wall=[0x304157,0x985040,0x42406b][style];
    const box=(x,y,z,w,h,d,c,flag=0,k='metal')=>boxes.push([x,y,z,w,h,d,c,flag,k]);
    // A roof you can stand on, with a bright edge so the raised route reads at a glance.
    function roof(x,z,w,d,top,thick=top,c=wall,k='metal') {
      box(x,top-thick,z,w,thick,d,c,0,k);
      box(x,top-.075,z,w+.03,.06,d+.03,trim,1);
    }
    // Steps climbing along x (or z when turned) from `from` toward dir, then a landing. Rises stay under .32 m.
    function steps(from,dir,side,d,top,landing,c,turned) {
      const n=Math.ceil(top/.32);
      for (let i=0;i<n;i++) {
        const last=i===n-1, w=last?landing:.4;
        const at=from+dir*(i*.4+w/2), h=top*(i+1)/n;
        if (turned) roof(side,at,d,w,h,h,c); else roof(at,side,w,d,h,h,c);
      }
    }
    // Hops are mirrored with the half turn.
    const hop=(...h)=>hops.push(h,[-h[0],-h[1],h[2],-h[3],-h[4],h[5]]);
    box(0,-.35,0,38,.35,38,style===1?0x9a8568:0x717b81,0,'concrete');
    for (const s of [-1,1]) {
      box(0,0,18.25*s,37,3,.5,wall); box(18.25*s,0,0,.5,3,36,wall);
      for (let i=-16;i<=16;i+=4) {
        box(i,0,17.98*s,.25,3.2,.09,trim,1); box(17.98*s,0,i,.09,3.2,.25,trim,1);
        box(i,-1,22*s,3.9,6+((i+16)*3+style)%9,5,wall,1);
      }
    }
    if (style===0) {
      // Two freight cars with a crossing between their halves, flatcars on the short sides, tank cars at the corners.
      for (const s of [-1,1]) {
        for (const t of [-1,1]) {
          roof(4.1*t,10.5*s,6,2.6,2.4,2.4,s*t>0?0x8b3f2f:0x2f5f73);
          for (const e of [2.2,4.1,6]) box(e*t,.3,9.17*s,.12,1.9,.06,0x1f2933,1);
          roof(11.2*t,9*s,2.8,3.2,1.9,1.9,0x5b6470);
          hop(7*t,10.2*s,2.4,9.9*t,9.8*s,1.9);
          hop(11.7*t,7.5*s,1.9,11.7*t,4*s,1.1);
        }
        roof(0,10.5*s,2.2,1.5,2.4,.2,0x6d7680);
        steps(1.9*s,s,12.45*s,1.3,2.12,2.8,0x59636d);
        roof(12.3*s,0,2.6,8.4,1.1,1.1,0x7a5a34,'wood');
        for (let i=0;i<2;i++) box((10.8-i*.4)*s,0,0,.4,.74-i*.37,3,0x59636d);
        for (const z of [-1.6,1.6]) box(0,.004,(14.8*s)+z*.45,34,.012,.12,0x2c3238,1);
      }
      // rails and a turntable, painted flat so the middle stays open
      for (const z of [-.7,.7]) box(0,.004,z,20,.012,.12,0x2c3238,1);
      box(0,.002,0,5.4,.008,5.4,0x5f686e,1,'none');
      for (const s of [-1,1]) for (const v of [-10,-3.3,3.3,10]) spawns.push([v,16*s],[16*s,v]);
    } else if (style===1) {
      // A raised promenade around a sunken market. Eight awnings make the roof ring, with shade to run through.
      const H=.9, stone=0xb59a78;
      for (const s of [-1,1]) {
        box(0,0,15*s,36,H,6,stone,0,'stone'); box(15*s,0,0,6,H,24,stone,0,'stone');
        box(0,H-.06,11.99*s,24,.06,.06,trim,1); box(11.99*s,H-.06,0,.06,.06,24,trim,1);
        for (let i=0;i<2;i++) {
          box(0,0,(11.8-i*.4)*s,5,.6-i*.3,.4,stone,0,'stone');
          box((11.8-i*.4)*s,0,0,.4,.6-i*.3,5,stone,0,'stone');
        }
      }
      function awning(x,z,w,d,top,c) {
        roof(x,z,w,d,top,.15,c,'wood');
        const n=Math.round(w/.8);
        for (let i=0;i<n;i+=2) box(x-w/2+(i+.5)*w/n,top-.02,z,w/n,.032,d,0xf4ead2,1,'none');
        for (const a of [-1,1]) for (const b of [-1,1]) box(x+a*(w/2-.14),0,z+b*(d/2-.14),.16,top-.15,.16,0x6b4a2c,0,'wood');
      }
      for (const s of [-1,1]) {
        for (const t of [-1,1]) {
          awning(8*t,8*s,4.6,4.6,2.45,s*t>0?0xc8452f:0x2b7f86);
          roof(8*t,8*s,2.2,2.2,2.75,.3,0xf4ead2,'wood');
          hop(6.1*t,8*s,2.45,2*t,8*s,2.15); hop(8*t,6.1*s,2.45,8*t,2*s,2.15);
        }
        awning(0,8*s,5,3.2,2.15,0xd9a13a); awning(8*s,0,3.2,5,2.15,0xd9a13a);
        // stairs from the court floor onto each corner tent
        steps(3.6*s,s,11*s,1.4,2.15,3.5,stone); steps(-3.6*s,-s,11*s,1.4,2.15,3.5,stone,true);
      }
      box(0,.002,0,7,.01,7,0xc7ac84,1,'none'); box(0,.004,0,4.6,.014,4.6,0x7f6a4d,1,'none');
      for (const s of [-1,1]) for (const v of [-9,-3.6,3.6,9]) spawns.push([v,15*s,H],[15*s,v,H]);
    } else {
      // Four pavilions with a tunnel through each, vault blocks on the diagonals and low mats toward the middle.
      for (const s of [-1,1]) {
        for (const t of [-1,1]) {
          const c=s*t>0?0x7a4fa0:0x3f6fb0;
          roof(2.6*t,10*s,1.8,3.2,2.1,2.1,wall); roof(10*s,2.6*t,3.2,1.8,2.1,2.1,wall);
          roof(8.2*t,8.2*s,2.6,2.6,1.7,1.7,c);
          roof(4.9*t,4.9*s,1.8,1.8,.8,.8,0xe2b23c);
          hop(3*t,9.2*s,2.3,7.4*t,8.8*s,1.7); hop(9.2*s,3*t,2.3,8.8*s,7.4*t,1.7);
          hop(5.4*t,5.4*s,.8,7.4*t,7.4*s,1.7);
        }
        roof(0,10*s,7,3.2,2.3,.2,0x59538c); roof(10*s,0,3.2,7,2.3,.2,0x59538c);
        steps(6.1*s,-s,12.3*s,1.4,2,2,0x59538c); steps(-6.1*s,s,12.3*s,1.4,2,2,0x59538c,true);
      }
      // court markings
      for (const s of [-1,1]) { box(0,.004,3.2*s,6.4,.012,.12,0xf5e6c8,1,'none'); box(3.2*s,.004,0,.12,.012,6.52,0xf5e6c8,1,'none'); box(0,.004,15.6*s,32,.012,.12,trim,1,'none'); box(15.6*s,.004,0,.12,.012,32,trim,1,'none'); }
      for (const s of [-1,1]) for (const v of [-11,-4,4,11]) spawns.push([v,16*s],[16*s,v]);
    }
    return {title,boxes,props:[],spawns,hops,bounds:[-size,size,-size,size],
      theme:{bg:0xb3d7ef,sky:style===2?[0x41397b,0xff907a,0x563974]:[0x286cb0,0xd3ecff,0x7ea6ad],
        fog:[0xc6dcf1,40,110],hemi:[0xffffff,0x919fb1,1],sun:[0xffe5be,.85,[12,18,7]],floor:'concrete'}};
  }
  // Pastry Park. The stripe is a movement barrier only, so pies cross freely.
  function bakery() {
    const boxes=[], spawns=[], pieTables=[], cream=0xffefd2, dark=0x33293c;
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
      // Two stocked stalls against each back wall, clear of every spawn. core.js draws them from pieTables.
      // The solid part goes above head height so nobody stands among the pies. The mat marks where to stand.
      for (const x of [-3.7,3.7]) {
        pieTables.push([x,sign*10.15,3.4,.9,sign>0?'red':'blue']);
        box(x,0,sign*10.15,3.4,3,.9,dark,2);
        box(x,0,sign*9.75,3.8,.035,1.9,sign>0?0x8f2f35:0x1f4f8d);
        box(x,.035,sign*8.92,3.6,.01,.09,cream);
      }
    }
    return {title:'Pastry Park',boxes,spawns,pieTables,props:[],bounds:[-8,8,-11,11],
      theme:{bg:0xffdcab,sky:[0x419be8,0xffdeb0,0xff9175],fog:[0xffdfbb,35,85],
        hemi:[0xfff8ee,0x96829a,1],sun:[0xffe0b0,.85,[6,16,4]],floor:'wood'}};
  }
  // ---------- Guess Who towns. One street kit, four places ----------
  // Every map returns gw: {tasks, paths, hideout}. All task spots are on the ground level.
  // Tasks sit on a coloured floor plate. Sabotage, deposit, portal and colour stations are built from the task list.
  const GW_COLOR = { white: 0xffffff, red: 0xd92b2b, purple: 0x8b3fd1, green: 0x2fc36b, color: 0xff9a2e };
  const FONT = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: 'hrlhh', N: '9db99', O: '75557', P: '75744', Q: '75571', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: 'hhlrh', X: '55255', Y: '55222', Z: '71247', '&': '25253', ' ': '00000' };

  function town(seed) {
    const K = kit(seed), { box, B } = K, tasks = [], stations = [];
    // block letters on a wall. side: the way the sign faces; at: the wall plane; mid: the centre along the wall
    K.sign = (str, side, at, mid, y, px, board, ink) => {
      const ax = side === 'n' || side === 's', out = side === 's' || side === 'e' ? 1 : -1, right = side === 's' || side === 'w' ? 1 : -1;
      const put = (a, b, y1, y2, d1, d2, c, k) => {
        const p = [Math.min(at + out * d1, at + out * d2), Math.max(at + out * d1, at + out * d2)];
        if (ax) box(a, b, y1, y2, p[0], p[1], c, 1, k); else box(p[0], p[1], y1, y2, a, b, c, 1, k);
      };
      const wide = ch => ch === 'M' || ch === 'W' ? 5 : ch === 'N' ? 4 : 3, w = ([...str].reduce((m, ch) => m + wide(ch) + 1, 0) - 1) * px;
      let from = 0;
      put(mid - w / 2 - px * 2, mid + w / 2 + px * 2, y - px * 1.5, y + px * 6.5, 0, .1, board, 'wood');
      for (const ch of str) {
        const n = wide(ch), on = (row, i) => parseInt(row, 36) >> (n - 1 - i) & 1;
        [...FONT[ch]].forEach((row, j) => {
          for (let i = 0; i < n; i++) {
            if (!on(row, i)) continue;
            let e = i; while (e < n - 1 && on(row, e + 1)) e++;
            const a = mid + right * (-w / 2 + (from + i) * px), b = mid + right * (-w / 2 + (from + e + 1) * px);
            put(Math.min(a, b), Math.max(a, b), y + (4 - j) * px, y + (5 - j) * px, .1, .16, ink, 'none');
            i = e;
          }
        });
        from += n + 1;
      }
    };
    // a walk-in building. doors: [side, centre, width, height], wins: [side, centre, width]
    K.house = (x1, x2, z1, z2, h, o) => {
      const t = .3, c = o.c, k = o.k || 'plaster', trim = o.trim || 0xf4efe2, top = o.ceil || h;
      box(x1 + .05, x2 - .05, 0, .13, z1 + .05, z2 - .05, o.fc || 0xa9794a, 0, o.fk || 'wood');
      for (const s of 'nswe') {
        const ax = s === 'n' || s === 's', out = s === 's' || s === 'e' ? 1 : -1, face = s === 'n' ? z1 : s === 's' ? z2 : s === 'w' ? x1 : x2;
        const lo = Math.min(face, face - out * t), hi = Math.max(face, face - out * t);
        const doors = (o.doors || []).filter(d => d[0] === s), wins = (o.wins || []).filter(d => d[0] === s);
        (ax ? K.wx : K.wz)(lo, hi, ax ? x1 : z1 + t, ax ? x2 : z2 - t, 0, h, c, k, [...doors.map(d => [d[1], d[2], d[3] || 2.6]), ...wins.map(d => [d[1], d[2], 2.4])]);
        const on = (a, b, y1, y2, d1, d2, col, f, kind) => {
          const p = [Math.min(face + out * d1, face + out * d2), Math.max(face + out * d1, face + out * d2)];
          if (ax) box(a, b, y1, y2, p[0], p[1], col, f, kind); else box(p[0], p[1], y1, y2, a, b, col, f, kind);
        };
        for (const [, m, w, dh = 2.6] of doors) {
          for (const g of [-1, 1]) on(m + g * w / 2 - (g < 0 ? .14 : 0), m + g * w / 2 + (g > 0 ? .14 : 0), .13, dh, 0, .07, trim, 1, 'wood');
          on(m - w / 2 - .22, m + w / 2 + .22, dh, dh + .18, 0, .1, trim, 1, 'wood');
        }
        for (const [, m, w] of wins) {
          on(m - w / 2, m + w / 2, 0, 1, -t, 0, c, 0, k);
          on(m - w / 2 - .1, m + w / 2 + .1, .94, 1.04, 0, .16, trim, 1, 'wood');
          on(m - .04, m + .04, 1, 2.4, -.18, -.12, trim, 1, 'wood');
          on(m - w / 2, m + w / 2, 1.68, 1.74, -.18, -.12, trim, 1, 'wood');
          if (o.shut) for (const g of [-1, 1]) on(m + g * (w / 2 + .24) - .22, m + g * (w / 2 + .24) + .22, 1, 2.4, 0, .06, o.shut, 1, 'metal');
        }
        for (const [, m, w, dh = 2.4] of (o.shutDoors || []).filter(d => d[0] === s)) { // barred doors, looks only
          on(m - w / 2 - .14, m + w / 2 + .14, 0, dh + .14, 0, .07, trim, 1, 'wood'); on(m - w / 2, m + w / 2, .05, dh, .07, .11, 0x3f3a44, 1, 'wood');
          for (const y of [.6, 1.6]) on(m - w / 2 - .2, m + w / 2 + .2, y, y + .16, .11, .17, 0x8a8f96, 1, 'metal');
        }
        // glazed upper floors, looks only
        for (let y = top + .9; o.ceil && y + 1.5 < h; y += 3.1) for (let m = (ax ? x1 : z1) + 1.5; m < (ax ? x2 : z2) - 1; m += 2.6) {
          on(m - .62, m + .62, y - .1, y + 1.5, 0, .04, trim, 1, 'wood'); on(m - .5, m + .5, y, y + 1.4, .04, .07, o.glass || 0x8fc0d4, 1, 'none');
        }
      }
      if (o.ceil) box(x1 + t, x2 - t, top, top + .2, z1 + t, z2 - t, 0xe9dfcc, 0, 'wood');
      const rc = o.rc || 0x8b4a35, rk = o.rk || 'wood';
      if (o.roof === 'gable') {
        const n = 6, deep = o.along === 'z', half = ((deep ? x2 - x1 : z2 - z1) / 2 + .3) / n;
        for (let i = 0; i < n; i++) {
          const q = i * half;
          if (deep) box(x1 - .3 + q, x2 + .3 - q, h + i * .42, h + i * .42 + .42, z1 - .3, z2 + .3, rc, 0, rk);
          else box(x1 - .3, x2 + .3, h + i * .42, h + i * .42 + .42, z1 - .3 + q, z2 + .3 - q, rc, 0, rk);
        }
      } else {
        box(x1 - .15, x2 + .15, h, h + .25, z1 - .15, z2 + .15, rc, 0, rk);
        for (const [a, b, p, q] of [[x1, x2, z1, z1 + .25], [x1, x2, z2 - .25, z2], [x1, x1 + .25, z1 + .25, z2 - .25], [x2 - .25, x2, z1 + .25, z2 - .25]]) box(a, b, h + .25, h + .75, p, q, c, 0, k);
      }
      for (let x = x1 + 3; x < x2 - 1; x += 5) K.light(x, top, (z1 + z2) / 2);
    };
    // a striped awning hung on a wall that faces north or south
    K.awning = (x1, x2, z, out, c, y) => {
      y = y || 2.95;
      const n = Math.round((x2 - x1) / .7), w = (x2 - x1) / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
        const a = z + out * j * .5, b = z + out * (j + 1) * .5;
        box(x1 + i * w, x1 + (i + 1) * w, y - j * .13, y - j * .13 + .08, Math.min(a, b), Math.max(a, b), i % 2 ? 0xfdf6e6 : c, 1, 'none');
      }
    };
    // zebra stripes over a road. The walk runs along axis from a to b
    K.cross = (axis, at, a, b, w, y, c, k) => {
      for (let p = a + .3; p < b - .3; p += 1) {
        if (axis === 'z') box(at - w / 2, at + w / 2, y, y + .015, p, p + .55, c || 0xf6f3e8, 1, k);
        else box(p, p + .55, y, y + .015, at - w / 2, at + w / 2, c || 0xf6f3e8, 1, k);
      }
    };
    K.post = (x, z, c, glow) => { box(x - .22, x + .22, 0, .3, z - .22, z + .22, c, 0, 'metal'); box(x - .07, x + .07, .3, 3.7, z - .07, z + .07, c, 0, 'metal'); box(x - .28, x + .28, 3.7, 4.15, z - .28, z + .28, glow || 0xfff0b8, 1, 'none'); box(x - .36, x + .36, 4.15, 4.27, z - .36, z + .36, c, 1, 'metal'); };
    K.palm = (x, z, h, lean) => {
      h = h || 5; lean = lean === undefined ? .14 : lean;
      box(x - .55, x + .55, 0, .16, z - .55, z + .55, 0x8d7350, 0, 'dirt');
      for (let i = 0; i < 5; i++) box(x - .17 + i * lean, x + .17 + i * lean, i * h / 5, (i + 1) * h / 5, z - .17, z + .17, i % 2 ? 0x8f6b43 : 0x7d5b38, i ? 1 : 0, 'wood');
      const c = x + 4 * lean;
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 0; i < 3; i++) {
        const p = .15 + i * .75, q = p + .8, y = h + [.1, .2, -.15][i], w = [.3, .42, .24][i];
        box(ax ? Math.min(c + ax * p, c + ax * q) : c - w, ax ? Math.max(c + ax * p, c + ax * q) : c + w, y, y + .1, az ? Math.min(z + az * p, z + az * q) : z - w, az ? Math.max(z + az * p, z + az * q) : z + w, i % 2 ? 0x4f9b45 : 0x357d3c, 1, 'grass');
      }
      for (const [dx, dz] of [[.2, .2], [-.2, .15], [.05, -.25]]) box(c + dx - .13, c + dx + .13, h - .2, h + .06, z + dz - .13, z + dz + .13, 0x6a4527, 1, 'none');
    };
    // a picket or pipe fence along one axis
    K.fence = (x1, x2, z1, z2, h, c, step) => {
      const ax = x2 - x1 > z2 - z1, a = ax ? x1 : z1, b = ax ? x2 : z2, m = ax ? (z1 + z2) / 2 : (x1 + x2) / 2;
      const seg = (p, q, y1, y2, w, f) => ax ? box(p, q, y1, y2, m - w, m + w, c, f, 'wood') : box(m - w, m + w, y1, y2, p, q, c, f, 'wood');
      for (const y of [h * .4, h * .82]) seg(a, b, y, y + .1, .04, 0);
      const n = Math.max(1, Math.round((b - a) / (step || 1.6)));
      for (let i = 0; i <= n; i++) { const p = a + (b - a) * i / n; seg(p - .07, p + .07, 0, h, .07, 0); }
    };
    K.planter = (x1, x2, z1, z2, c, f) => {
      box(x1, x2, 0, .55, z1, z2, c, 0, 'stone'); box(x1 + .1, x2 - .1, .55, .8, z1 + .1, z2 - .1, 0x4d8a3e, 0, 'grass');
      for (let i = 0; i < 5; i++) { const x = x1 + .2 + K.r() * (x2 - x1 - .4), z = z1 + .2 + K.r() * (z2 - z1 - .4); box(x - .09, x + .09, .8, .96, z - .09, z + .09, f || [0xff6f91, 0xffd166, 0xffffff][i % 3], 1, 'none'); }
    };
    K.boat = (x, z, w, d, y, c) => {
      const ax = w > d, e = ax ? [.7, 0] : [0, .7];
      box(x - w / 2, x + w / 2, y, y + .7, z - d / 2, z + d / 2, c, 0, 'wood'); box(x - w / 2 - e[0], x + w / 2 + e[0], y + .25, y + .7, z - d / 2 - e[1], z + d / 2 + e[1], c, 0, 'wood');
      box(x - w / 2 + .15, x + w / 2 - .15, y + .7, y + .76, z - d / 2 + .15, z + d / 2 - .15, 0xd0a66b, 1, 'wood');
      box(x - .06, x + .06, y + .7, y + 4.6, z - .06, z + .06, 0x6b4a2f, 1, 'wood');
      for (let i = 0; i < 5; i++) { const l = (5 - i) * .3; if (ax) box(x + .1, x + .1 + l, y + 1.3 + i * .6, y + 1.9 + i * .6, z - .02, z + .02, 0xfffaf0, 1, 'none'); else box(x - .02, x + .02, y + 1.3 + i * .6, y + 1.9 + i * .6, z + .1, z + .1 + l, 0xfffaf0, 1, 'none'); }
    };
    // stand at x, z. face: which side the station object is on
    K.task = (kind, name, zone, x, z, face, effect, to) => {
      const t = { x, z, name, zone, kind };
      if (effect) t.effect = effect;
      if (to) t.to = { x: to[0], z: to[1] };
      tasks.push(t); if (face) stations.push([t, face]);
    };
    // The hideout has no walk-in doors: only the green doors lead in and out, so hunters and the crowd stay outside.
    // ways: [name, zone, x, z, face, exit spot]. The stations stand too deep inside to be reached through the walls.
    K.hideout = (h, ways, look) => {
      const dx = h.w / 2 - 2.7, dz = h.d / 2 - 2.6, room = [[h.x - dx, h.z, 'w', h.x - .9, h.z + .5], [h.x, h.z - dz, 'n', h.x, h.z + .8], [h.x + dx, h.z, 'e', h.x + .9, h.z + .5]];
      ways.forEach(([name, zone, x, z, face, out], i) => {
        const [ix, iz, side, tx, tz] = room[i];
        K.task('green', name, zone, x, z, face, 0, [r3(tx), r3(tz)]); K.task('green', 'Exit to ' + zone, 'Hideout', r3(ix), r3(iz), side, 0, out);
      });
      K.task('color', look, 'Hideout', h.x, r3(h.z + dz), 's');
      return h;
    };
    K.finish = (def) => {
      const top = (x, z) => B.reduce((m, b) => b[7] !== 2 && b[1] + b[4] <= .45 && b[4] > .012 && Math.abs(x - b[0]) < b[3] / 2 && Math.abs(z - b[2]) < b[5] / 2 ? Math.max(m, b[1] + b[4]) : m, 0);
      const plates = tasks.map(t => [t, top(t.x, t.z)]);
      for (const [t, face] of stations) {
        const [dx, dz] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[face], y = top(t.x, t.z), c = GW_COLOR[t.kind];
        // u: along the station front, d: distance away from the player
        const part = (u1, u2, y1, y2, d1, d2, col, f, k) => {
          const x = [t.x + dx * d1, t.x + dx * d2], z = [t.z + dz * d1, t.z + dz * d2];
          if (dx) box(Math.min(...x), Math.max(...x), y + y1, y + y2, t.z + u1, t.z + u2, col, f, k); else box(t.x + u1, t.x + u2, y + y1, y + y2, Math.min(...z), Math.max(...z), col, f, k);
        };
        if (t.kind === 'red') {
          part(-.4, .4, 0, 1.55, .85, 1.2, 0x5b2020, 0, 'metal'); part(-.34, .34, .5, 1.45, .8, .85, c, 1, 'none');
          for (let i = 0; i < 4; i++) part(-.34 + i * .17, -.25 + i * .17, .55, .7, .77, .8, i % 2 ? 0x222222 : 0xffd23f, 1, 'none');
          part(-.05, .05, .85, 1.3, .7, .8, 0x20242a, 1, 'metal'); part(-.1, .1, 1.24, 1.42, .66, .8, 0xffd23f, 1, 'none');
        } else if (t.kind === 'purple') {
          part(-.55, .55, 0, 1.1, .85, 1.45, 0x47216b, 0, 'metal'); part(-.47, .47, .1, 1, .82, .85, c, 1, 'metal');
          part(-.28, .28, .72, .82, .79, .82, 0x140c1c, 1, 'none'); part(-.1, .1, .35, .55, .78, .82, 0xffd166, 1, 'none'); part(-.6, .6, 1.1, 1.2, .8, 1.5, c, 0, 'metal');
        } else if (t.kind === 'green') {
          for (const g of [-1, 1]) part(g * .95 - .15, g * .95 + .15, 0, 2.5, .75, 1.25, 0x3a4540, 0, 'stone');
          part(-1.2, 1.2, 2.5, 2.85, .75, 1.25, 0x3a4540, 0, 'stone'); part(-.8, .8, 0, 2.5, 1.02, 1.2, 0x0f3b24, 0, 'none');
          for (let i = 0; i < 4; i++) part(-.72 + i * .15, .72 - i * .15, .1 + i * .18, 2.4 - i * .18, .98 - i * .03, 1.01 - i * .03, [c, 0x1b7f48, 0x7af0a6, 0xd9ffe6][i], 1, 'none');
        } else {
          part(-.7, .7, 0, .85, .85, 1.35, 0x6b4a33, 0, 'wood'); part(-.65, .65, .95, 2.15, 1.25, 1.35, 0xf4efe2, 0, 'wood'); part(-.52, .52, 1.05, 2.05, 1.22, 1.25, 0xbfe3ee, 1, 'none');
          [0xe5484d, 0xffb224, 0x46a758, 0x0091ff, 0x8e4ec6].forEach((q, i) => part(-.6 + i * .25, -.42 + i * .25, .85, 1.02, .95, 1.13, q, 1, 'none'));
        }
      }
      for (const [t, y] of plates) box(t.x - .42, t.x + .42, y, y + .025, t.z - .42, t.z + .42, GW_COLOR[t.kind], 1, 'none');
      def.gw.tasks = tasks; def.gw.paths = def.gw.paths.map(([x, z]) => ({ x, z }));
      return Object.assign({ boxes: K.B, props: K.P, lights: K.L, climbs: K.B.climbs || [] }, def);
    };
    LM.Art?.recordTown?.(K,stations);
    return K;
  }

  // Classic Beach: a straight seafront. Shops with a service lane behind, road, boardwalk, sand, a pier
  function gwbeach() {
    const K = town(811), { box, p } = K;
    const SAND = 0xf0d79c, WOOD = 0xb98a58, SEA = 0x1f7793;
    box(-70, 70, -.4, 0, -60, 6, 0xbcb6a8, 0, 'concrete');
    box(-70, 70, -.4, 0, 6, 28, SAND, 0, 'dirt');
    box(-160, 160, -.5, .03, 23, 190, SEA, 0, 'none');
    box(-70, 70, 0, .015, 20.8, 23, 0xd3b67b, 1, 'dirt');
    for (let i = 0; i < 24; i++) { const x = -36 + i * 3.1, z = 22.9 + Math.sin(i * 1.4) * .55; box(x, x + 3, .03, .06, z, z + .4, 0xf4ffff, 1, 'none'); if (i % 3) box(x + .6, x + 2.8, .03, .05, z + 2.8, z + 3, 0xa9e3ea, 1, 'none'); }
    for (let i = 0; i < 30; i++) { const x = -70 + K.r() * 140, z = 38 + K.r() * 60; box(x, x + 3 + K.r() * 5, .03, .07, z, z + .25, 0xbfeaf0, 1, 'none'); }
    // road, kerbs, boardwalk
    box(-70, 70, 0, .02, -5.5, 2.5, 0x565c62, 0, 'concrete');
    for (let x = -36; x < 36; x += 3) box(x, x + 1.5, .02, .035, -1.57, -1.43, 0xf2cf5b, 1, 'none');
    box(-37, 37, 0, .12, -8, -5.5, 0xddd2bd, 0, 'tile'); box(-37, 37, 0, .12, 2.5, 6, WOOD, 0, 'wood');
    for (const x of [-21, 5.5, 21.5]) K.cross('z', x, -5.5, 2.5, 3, .02);
    for (let x = -34; x < 36; x += 8) K.post(x, 5.6, 0x2c6e7f);
    for (const x of [-31, -26, -12, 11, 31]) K.palm(x, 7.3, 4.8 + (x & 3) * .3);
    // shop fronts
    K.house(-36, -23, -20, -8, 5, { c: 0x6f5bb5, fc: 0x3b3560, fk: 'carpet', rc: 0x453579, trim: 0xffd166, doors: [['s', -29, 3], ['n', -29, 2]], wins: [['s', -33.4, 2.2], ['s', -25, 1.8]] });
    K.sign('ARCADE', 's', -8, -29, 3.4, .19, 0x251c4a, 0xff6bc8);
    K.house(-20, -10, -20, -8, 4.6, { c: 0x49b3ad, k: 'wood', rc: 0xefe6cf, shut: 0xf7785d, doors: [['s', -15, 2.4], ['n', -15, 2]], wins: [['s', -18.3, 1.6], ['s', -11.7, 1.6], ['e', -14, 2]], roof: 'gable', along: 'z' });
    K.sign('SURF', 's', -8, -15, 3.3, .18, 0xfdf6e6, 0xf0583f);
    K.house(-7, 4, -20, -8, 4.4, { c: 0xf6a5b8, fc: 0xf4f4f0, fk: 'tile', rc: 0xffffff, rk: 'metal', trim: 0xffffff, doors: [['s', -1.5, 2.4], ['n', 2, 2]], wins: [['s', -5, 2.2], ['s', 2.1, 2.2], ['w', -12, 3]] });
    K.sign('ICES', 's', -8, -1.5, 3.45, .16, 0xfff7e8, 0xd43d6b); K.awning(-6.8, 3.8, -8, 1, 0xe85d85);
    K.house(7, 20, -20, -8, 12.5, { c: 0xf3e3bd, fc: 0xd8c7a7, fk: 'tile', ceil: 3.5, rc: 0xd96b4c, trim: 0x2f7f8f, doors: [['s', 13.5, 3], ['n', 13.5, 2]], wins: [['s', 9.5, 2.2], ['s', 17.5, 2.2]] });
    K.sign('HOTEL', 's', -8, 13.5, 10.6, .26, 0x2f7f8f, 0xfff4cf); K.awning(11.4, 15.6, -8, 1, 0x2f7f8f, 3.1);
    K.house(23, 36, -20, -8, 4.4, { c: 0xf2f0e4, k: 'wood', fc: 0xc2d5d6, fk: 'tile', rc: 0x2b7a9b, shut: 0x2b7a9b, shutDoors: [['s', 29.6, 2], ['n', 32, 2], ['w', -17, 2]], roof: 'gable' });
    K.sign('CABINS', 's', -8, 29.6, 3.3, .15, 0x2b7a9b, 0xffffff);
    // the changing cabins: lockers, benches and basins round the walls
    for (const [x1, x2, z] of [[23.6, 28, -19.3], [31, 35.4, -19.3]]) { box(x1, x2, .13, 2.2, z - .3, z + .3, 0x3a8fb0, 0, 'metal'); for (let x = x1 + .1; x < x2 - .3; x += .6) { box(x, x + .5, .25, 2.1, z + .3, z + .33, 0xf7c95e, 1, 'metal'); box(x, x + .5, .25, 2.1, z - .33, z - .3, 0xf7785d, 1, 'metal'); } }
    p('bench', 26.6, -8.9, 2, .13); p('bench', 32.4, -8.9, 2, .13); p('sink', 24, -11, 1, .13); p('sink', 24, -12.2, 1, .13); p('coatrack', 35.2, -10, 0, .13);
    // inside the shops
    for (const [x, c] of [[-34.7, 0xff5d8f], [-33.3, 0x3ddad7], [-31.9, 0xffd166], [-26.2, 0x3ddad7], [-24.8, 0xff5d8f]]) for (const z of [-12, -16.5]) {
      box(x - .42, x + .42, .13, 2, z - .4, z + .3, 0x1f1b38, 0, 'metal'); box(x - .34, x + .34, 1.15, 1.7, z + .3, z + .33, c, 1, 'none'); box(x - .4, x + .4, .85, .98, z + .3, z + .55, c, 1, 'none'); box(x - .42, x + .42, 1.78, 1.98, z + .3, z + .34, 0xfff4cf, 1, 'none');
    }
    box(-28.2, -26.9, .13, 1, -15.1, -13.8, 0xff5d8f, 0, 'metal'); box(-28.1, -27, 1, 1.05, -15, -13.9, 0xffe7a0, 1, 'none'); for (const [x, z] of [[-28.12, -15.02], [-26.98, -15.02], [-28.12, -13.88], [-26.98, -13.88]]) box(x - .05, x + .05, 1, 2.1, z - .05, z + .05, 0xffd166, 0, 'metal'); box(-28.2, -26.9, 2.1, 2.45, -15.1, -13.8, 0xff5d8f, 0, 'metal');
    p('teddy', -27.5, -14.4, 0, 1.05); p('vending', -35.2, -18.9, 0, .13); p('ball', -30.8, -19, 0, .13);
    const board = (x, y, z, c, ax) => { if (ax) { box(x - .9, x + .9, y, y + .07, z - .24, z + .24, c, 1, 'none'); box(x - .9, x + .9, y + .07, y + .08, z - .03, z + .03, 0xffffff, 1, 'none'); } else { box(x - .25, x + .25, y, y + 2, z - .05, z + .05, c, 0, 'none'); box(x - .16, x + .16, y + 2, y + 2.22, z - .05, z + .05, c, 1, 'none'); box(x - .03, x + .03, y, y + 2.2, z + .05, z + .06, 0xffffff, 1, 'none'); } };
    [0xf0583f, 0xffd166, 0x2b7a9b, 0xffffff, 0xf59ac0].forEach((c, i) => board(-19.2 + i * .65, .13, -19.4, c));
    box(-14, -12, .13, .85, -14.5, -13.5, 0x8a6240, 0, 'wood'); board(-13, .88, -14, 0xffd166, 1);
    p('counter', -18.6, -12, 1, .13); p('coatrack', -11, -18.5, 0, .13); p('coatrack', -11, -17.7, 0, .13); p('radio', -18.6, -12, 1, 1.04); p('shelf', -10.6, -11, 3, .13);
    box(-5.8, .6, .13, 1.15, -15.6, -14.8, 0xfff0f4, 0, 'tile'); box(-5.9, .7, 1.15, 1.22, -15.7, -14.7, 0xd43d6b, 0, 'none');
    [0xf7d9e3, 0x9fd8a8, 0x8a5a3c, 0xfff2b0, 0xf0583f, 0x9cc9ff].forEach((c, i) => box(-5.4 + i * .95, -4.7 + i * .95, 1.22, 1.32, -15.5, -15, c, 1, 'none'));
    p('fridge', -6.2, -18.9, 0, .13); p('counter', -4.5, -19.2, 0, .13); p('table', -5, -10.4, 0, .13); p('chair', -5, -11.2, 0, .13); p('table', 2.2, -10.4, 0, .13); p('chair', 2.2, -11.2, 0, .13);
    box(9.4, 13, .13, 1.2, -16.3, -15.5, 0x2f7f8f, 0, 'wood'); box(9.3, 13.1, 1.2, 1.27, -16.4, -15.4, 0xfff4cf, 0, 'stone'); box(8, 9, .13, 3.2, -19.6, -18.9, 0xb79c67, 0, 'metal');
    p('sofa', 17.8, -10.2, 0, .13); p('ctable', 17.8, -11.8, 0, .13); p('plant', 19.1, -19, 0, .13); p('armchair', 8.1, -11.5, 1, .13); p('plant', 8, -9, 0, .13); p('watercooler', 19.2, -15, 0, .13); p('smallbox', 16.5, -16, 0, .13);
    // the service lane and what is behind it
    box(-37, 37, 0, .02, -27, -20, 0x8a8a86, 0, 'concrete');
    for (let i = 0; i < 8; i++) { const x = -37 + i * 9.4, h = 7 + (i * 5 % 4) * 2.4; box(x, x + 9.3, 0, h, -40, -27, [0xe7b894, 0xf0e2c5, 0xa8cbc6, 0xefa79a][i % 4], 0, 'plaster'); for (let y = 3.5; y < h - 1; y += 2.5) for (let u = 1; u < 8; u += 2.4) box(x + u, x + u + 1.2, y, y + 1.3, -27, -26.94, 0x6ea7b8, 1, 'none'); }
    p('dumpster', -31.5, -25.9, 0); p('dumpster', -4, -21, 0); p('trashbag', -2.6, -20.9, 0); p('crate', 11, -25.8, 0); p('crate', 11.9, -25.9, 1); p('pallet', 17, -25.8, 0); p('acunit', -12, -26, 0); p('barrel', 4.7, -21, 0); p('bin', 22.4, -20.6, 0); p('dumpster', 33, -26, 0);
    box(-9.8, -7.2, 3.4, 3.46, -18, -17.95, 0xdddddd, 1); [0xf0583f, 0xffffff, 0x2b7a9b, 0xffd166].forEach((c, i) => box(-9.6 + i * .62, -9.1 + i * .62, 2.5, 3.4, -18, -17.96, c, 1, 'none'));
    // the pier
    box(26.5, 32.5, -.4, .3, 21.5, 34.8, WOOD, 0, 'wood');
    for (const x of [26.6, 32.4]) K.fence(x - .1, x + .1, 23.5, 34.7, 1.3, 0xfdf6e6); K.fence(26.6, 32.4, 34.5, 34.7, 1.3, 0xfdf6e6);
    K.house(27, 29.4, 30, 33.6, 3, { c: 0xf0583f, k: 'wood', rc: 0xfdf6e6, doors: [['e', 32, 1.8]], wins: [['s', 28.2, 1.2]] }); K.sign('BAIT', 'e', 29.4, 31.9, 2.72, .1, 0xfdf6e6, 0x2b7a9b);
    p('bucket', 31.8, 32.7, 0, .3); p('bench', 32, 26, 3, .3); p('barrel', 27.2, 25, 0, .3); box(31.6, 31.66, .3, 1.2, 33.9, 34, 0x6b4a2f, 1); box(31.6, 31.66, 1.2, 2.4, 34, 36.4, 0x6b4a2f, 1);
    // walls in the water leave only the pier open
    box(-36, 26.4, 0, 12, 25.6, 26, 0, 2); box(32.6, 36.4, 0, 12, 25.6, 26, 0, 2); box(26, 26.4, 0, 12, 26, 35.2, 0, 2); box(32.6, 33, 0, 12, 26, 35.2, 0, 2);
    K.border(-36, 36, -26.9, 35.2);
    K.boat(-18, 35, 1.8, 5, -.1, 0xf0583f); K.boat(8, 46, 5, 2, -.1, 0xffffff); K.boat(-40, 62, 6, 2.2, -.1, 0xffd166);
    // sand: tower, volleyball, castle, showers, towels, dinghy, patrol hut
    for (const [x, z] of [[5.3, 12], [7.7, 12], [5.3, 14.4], [7.7, 14.4]]) box(x - .1, x + .1, 0, 2.2, z - .1, z + .1, 0xfdf6e6, 0, 'wood');
    box(4.9, 8.1, 2.2, 2.4, 11.6, 14.8, WOOD, 0, 'wood'); box(5.2, 7.8, 2.4, 4.3, 12.8, 14.5, 0xf0583f, 0, 'wood'); box(4.8, 8.2, 4.3, 4.5, 11.5, 14.9, 0xfdf6e6, 0, 'wood'); box(5.7, 7.3, 3.1, 3.9, 14.5, 14.55, 0x8fd3e6, 1, 'none'); box(6.4, 6.46, 4.5, 6.3, 13, 13.06, 0x555555, 1); box(6.46, 7.7, 5.6, 6.3, 13, 13.04, 0xffd166, 1, 'none');
    for (const [a, b, c, d] of [[12, 20, 11, 11.1], [12, 20, 18.9, 19], [12, 12.1, 11, 19], [19.9, 20, 11, 19]]) box(a, b, 0, .012, c, d, 0xffffff, 1, 'none');
    for (const x of [11.7, 20.3]) box(x - .08, x + .08, 0, 2.6, 14.92, 15.08, 0x2b7a9b, 0, 'metal'); for (const y of [1.6, 1.85, 2.1, 2.35]) box(11.7, 20.3, y, y + .035, 14.98, 15.02, 0xffffff, 1, 'none'); p('ball', 14.4, 16.8, 0);
    box(-2.3, .1, 0, .3, 18.6, 20.4, 0xd9ba79, 0, 'dirt'); for (const [x, z] of [[-2, 18.9], [-.2, 18.9], [-2, 20.1], [-.2, 20.1]]) { box(x - .25, x + .25, .3, .85, z - .25, z + .25, 0xe4c684, 0, 'dirt'); box(x - .1, x + .1, .85, 1.05, z - .1, z + .1, 0xf0583f, 1, 'none'); } box(-1.6, -.6, .3, 1.15, 19, 20, 0xe4c684, 0, 'dirt'); p('bucket', .6, 18.4, 0);
    box(-17, -13, 0, .1, 9.4, 11.4, 0xcfd6d4, 0, 'tile'); box(-17, -13, 0, 2.3, 11.4, 11.6, 0x49b3ad, 0, 'tile'); for (const x of [-16, -15, -14]) { box(x - .04, x + .04, 2.1, 2.18, 10.8, 11.4, 0xaab4ba, 1); box(x - .14, x + .14, 2, 2.1, 10.7, 10.98, 0xaab4ba, 1); }
    [[-26, 12, 0xf0583f], [-22.5, 15, 0x2b7a9b], [-28, 18, 0xffd166], [-19, 18, 0xf59ac0], [-9, 13.5, 0x49b3ad], [-7.5, 18, 0xf0583f], [23.5, 17, 0xffd166], [3.2, 20.6, 0x6f5bb5]].forEach(([x, z, c], i) => {
      p('umbrella', x, z, 0); box(x + 1.1, x + 1.9, 0, .03, z - .9, z + .9, c, 1, 'carpet'); box(x + 1.1, x + 1.9, .03, .034, z + .3, z + .5, 0xffffff, 1, 'none');
      if (i % 2) { box(x - 2, x - 1.3, .2, .32, z - .9, z + .6, 0xfdf6e6, 0, 'wood'); box(x - 2, x - 1.3, .32, .85, z + .5, z + .65, 0xfdf6e6, 0, 'wood'); for (const q of [-.8, .4]) box(x - 1.95, x - 1.35, 0, .2, z + q, z + q + .1, 0x8a6240, 0, 'wood'); }
    });
    K.boat(-33, 20, 1.6, 3.6, 0, 0x2b7a9b);
    box(31.5, 35.5, 0, 2.7, 8.2, 11.4, 0xfdf6e6, 0, 'wood'); box(31.2, 35.8, 2.7, 2.95, 7.9, 11.7, 0xd92b2b, 0, 'wood'); K.sign('PATROL', 's', 11.4, 33.5, 2, .1, 0xd92b2b, 0xffffff); box(35.5, 35.56, 1, 1.9, 9, 10.6, 0x6ea7b8, 1);
    // boardwalk and kerb furniture
    box(-24.4, -22.4, .12, 1.05, 3, 4, 0x2c6e7f, 0, 'wood'); box(-24.6, -22.2, 2.5, 2.65, 2.7, 4.6, 0xffd166, 1, 'wood'); for (const x of [-24.35, -22.45]) box(x - .05, x + .05, 1.05, 2.5, 3.05, 3.15, 0x2c6e7f, 0, 'wood'); for (let i = 0; i < 4; i++) box(-24.3 + i * .5, -23.9 + i * .5, 1.05, 1.1, 3.5, 3.95, i % 2 ? 0xffffff : 0xf2dfb4, 1, 'none');
    for (const [x, q] of [[-16, 2], [-4, 2], [9, 2], [16, 2]]) p('bench', x, 3.1, q === 2 ? 0 : q, .12); for (const x of [-9, 13, 24]) p('bin', x, 5.6, 0, .12);
    p('car', -9, 1.2, 1); p('car', 14, -4.2, 1); p('car', -32, -4.2, 1); p('hydrant', 6.5, -6.1, 0, .12); p('mailbox', -8.4, -7.4, 0, .12); K.planter(-22.6, -20.4, -7.8, -7.1, 0xefe6cf); K.planter(20.4, 22.6, -7.8, -7.1, 0xefe6cf);
    const T = K.task;
    T('white', 'Win a prize', 'Arcade', -29, -14.4); T('white', 'Wax a surfboard', 'Surf shop', -15, -14); T('white', 'Choose a scoop', 'Ice cream parlour', -1.5, -13.7); T('white', 'Check in', 'Hotel lobby', 13.5, -14.4);
    T('white', 'Bait a hook', 'Pier', 31, 32.6); T('white', 'Practise a serve', 'Volleyball court', 16, 17); T('white', 'Build a sandcastle', 'Beach', -1.1, 17.6); T('white', 'Rinse off the sand', 'Showers', -15, 10.4); T('white', 'Buy a newspaper', 'Boardwalk', -21.4, 4.4);
    T('red', 'Sound the shark siren', 'Lifeguard tower', 6.5, 10.4, 's', 'crowd'); T('red', 'Pull the shop breakers', 'Service lane', -17, -25.5, 'n', 'blackout'); T('red', 'Jam the patrol lock', 'Beach patrol', 33.5, 12.9, 'n', 'jail');
    T('purple', 'Drop off the takings', 'Service lane', 6, -25.2, 'n');
    const hideout = K.hideout({ x: 29.5, z: -14, w: 13, d: 12 }, [['Storm drain', 'West beach', -33.6, 12, 'w', [-31, 12]], ['Boiler door', 'Service lane', 21.5, -25.5, 'n', [21.5, -22.6]], ['Beach hatch', 'East beach', 25.5, 8.6, 's', [22.7, 8.4]]], 'Change your outfit');
    return K.finish({
      title: 'Classic Beach', bounds: [-36, 36, -26.9, 35.2],
      spawns: [[-34, -6.8], [-25, -6.8], [-11, -6.8], [5, -6.8], [9, -6.8], [18, -6.8], [30, -6.8], [-28, 4.6], [-12, 4.6], [0, 4.6], [12, 4.6], [28, 4.6], [-24, 20], [-12, 16], [10, 20], [22, 12], [-20, -23], [0, -23.5], [14, -23], [28, -23]],
      gw: { hideout, paths: [[-29, -6.8], [-29, -14.4], [-29.4, -18], [-29.4, -22.8], [-15, -22.8], [-15, -14], [-15, -6.8], [-1.5, -6.8], [-1.5, -13.7], [-1.5, -6.8], [13.5, -6.8], [13.5, -14.4], [13.5, -6.8], [21.5, -6.4], [21.5, 4.5], [29.5, 6.8], [29.8, 21], [30.6, 29], [31, 32.6], [30.6, 29], [29.5, 20.4], [16, 17], [9.5, 17], [-1.1, 17.6], [-6, 16], [-12, 9.9], [-15, 10.4], [-15, 8.4], [-15, 4.7], [-21.4, 4.4], [-21, 2], [-21, -6.4]] },
      theme: { bg: 0x9bdcf2, sky: [0x2b8fdc, 0xd9f5ff, 0xe8d3a0], clouds: 1, fog: [0xd4f0f8, 75, 240], hemi: [0xffffff, 0xc7ad80, .84], sun: [0xfff0cf, .75, [12, 24, 14]], floor: 'concrete' },
    });
  }

  // Beach Redux: the resort at sunset. A ring road round an aquarium, with funfair, market, docks and beach outside it
  function gwredux() {
    const K = town(823), { box, p } = K;
    const INK = 0x342a52, PINK = 0xff5fa2, TEAL = 0x35d6cf, GOLD = 0xffc857, SEA = 0x3f7fae;
    box(-22, 60, -3, 0, -60, 22, 0x9d8f9c, 0, 'concrete'); box(14, 60, -3, 0, 22, 60, 0x9d8f9c, 0, 'concrete');
    box(-34.5, -22, -3, 0, -60, 60, 0xe9bd8d, 0, 'dirt'); box(-36, -34.5, -3, -.02, -60, 60, 0xc99a74, 0, 'dirt');
    box(-200, 200, -4, -.55, 10, 200, SEA, 0, 'none'); box(-200, -34.5, -4, -.12, -200, 200, SEA, 0, 'none');
    for (let i = 0; i < 20; i++) { const z = -32 + i * 3.3, x = -34.6 + Math.sin(i * 1.7) * .5; box(x - .35, x, -.12, .03, z, z + 3.1, 0xffe9ea, 1, 'none'); }
    for (let i = 0; i < 26; i++) { const s = i % 2, a = 45 + K.r() * 80, b = -80 + K.r() * 150; box(s ? -a : b, s ? -a + 5 : b + 5, -.55, s ? -.06 : -.5, s ? b : a, s ? b + .3 : a + .3, 0xffc6a5, 1, 'none'); }
    // ring road, pavements, crossings
    for (const [a, b, c, d] of [[-18, 22, -18, -12], [-18, 22, 12, 18], [-18, -12, -12, 12], [16, 22, -12, 12]]) box(a, b, 0, .02, c, d, 0x46435c, 0, 'concrete');
    for (let i = 0; i < 12; i++) for (const z of [-15, 15]) box(-16 + i * 3.1, -14.5 + i * 3.1, .02, .035, z - .07, z + .07, GOLD, 1, 'none');
    for (let i = 0; i < 7; i++) for (const x of [-15, 19]) box(x - .07, x + .07, .02, .035, -10.6 + i * 3.1, -9.1 + i * 3.1, GOLD, 1, 'none');
    box(-12, 16, 0, .12, -12, 12, 0xd9c6c9, 0, 'tile'); box(-18, 38, 0, .12, -20, -18, 0xc9b6bf, 0, 'tile'); box(22, 25, 0, .12, -18, 18, 0xc9b6bf, 0, 'tile'); box(-18, 38, 0, .12, 18, 22, 0xa9795c, 0, 'wood'); box(-22, -18, 0, .12, -32, 22, 0xa9795c, 0, 'wood');
    K.cross('z', 2, -18, -12, 3, .02); K.cross('z', 2, 12, 18, 3, .02); K.cross('x', 0, -18, -12, 3, .02); K.cross('x', 0, 16, 22, 3, .02);
    for (const [x, z] of [[-21.4, -14], [-21.4, -5], [-21.4, 5], [-21.4, 14], [-11, -11], [15, -11], [-11, 11], [23.6, -17.4], [23.6, 7.5]]) K.post(x, z, INK, 0xffd9a0);
    for (const [x, z] of [[-23.4, -18], [-23.4, -10], [-23.4, 3], [-23.4, 17], [9, 9.5], [-10.6, 6]]) K.palm(x, z, 5.4, .1);
    // aquarium: four glass halls round a cross-shaped walk
    K.house(-9, 5, -8, 8, 5.2, { c: 0x285f8c, k: 'panel', fc: 0x24415f, fk: 'tile', rc: 0x35d6cf, rk: 'metal', trim: TEAL, doors: [['w', 0, 3, 3], ['e', 0, 3, 3], ['n', -2, 2.4, 3], ['s', -2, 2.4, 3]], wins: [['e', -5, 2], ['e', 5, 2]] });
    K.sign('AQUARIUM', 'w', -9, 0, 3.7, .19, INK, TEAL); K.sign('AQUARIUM', 'e', 5, 0, 3.7, .19, INK, TEAL);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = -2 + sx * 4.4, cz = sz * 5;
      box(cx - 1.7, cx + 1.7, .13, .7, cz - 1.7, cz + 1.7, INK, 0, 'metal'); box(cx - 1.6, cx + 1.6, .7, 3.4, cz - 1.6, cz + 1.6, 0x2f9fce, 0, 'none'); box(cx - 1.7, cx + 1.7, 3.4, 3.7, cz - 1.7, cz + 1.7, INK, 0, 'metal');
      for (let i = 0; i < 9; i++) { const u = -1.3 + K.r() * 2.2, y = 1 + K.r() * 2, c = [PINK, GOLD, 0xffffff][i % 3], s = i % 2 ? 1 : -1; if (i % 4 < 2) { box(cx + u, cx + u + .4, y, y + .2, cz + s * 1.63 - .02, cz + s * 1.63 + .02, c, 1, 'none'); box(cx + u + .4, cx + u + .52, y - .05, y + .25, cz + s * 1.63 - .02, cz + s * 1.63 + .02, c, 1, 'none'); } else box(cx + s * 1.63 - .02, cx + s * 1.63 + .02, y, y + .2, cz + u, cz + u + .4, c, 1, 'none'); }
    }
    for (let i = 0; i < 7; i++) box(-2.6 + (i % 2) * .4, -1.4 - (i % 2) * .4, 4 + i * .08, 4.1 + i * .08, -3 + i, -2.4 + i, 0xbfeaf0, 1, 'none');
    // garden with the whale tail
    box(9.6, 13.4, .12, .45, -2.4, 1.4, 0x8db0bd, 0, 'stone'); box(9.8, 13.2, .45, .47, -2.2, 1.2, 0x4fb6cd, 1, 'none'); box(11.1, 11.9, .45, 2.4, -.9, -.1, 0x335f86, 0, 'metal'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(11.5 + s * (.3 + i * .5) - .3, 11.5 + s * (.3 + i * .5) + .3, 2.2 + i * .3, 2.7 + i * .3, -.8, -.2, 0x3f7199, 1, 'metal');
    K.planter(7.4, 10, -10.8, -9.8, 0x6b5a78, PINK); K.planter(12.4, 15, -10.8, -9.8, 0x6b5a78, GOLD); K.planter(7.4, 8.4, 3, 6, 0x6b5a78, 0xffffff); p('bench', 11.5, -4.2, 0, .12); p('bench', 11.5, 3.2, 2, .12); p('bench', -10.6, -4, 1, .12); p('vending', 6, 7, 1, .12); p('bin', 7, -9, 0, .12);
    // the mirror house
    K.house(-6, 10, -31, -21, 4.6, { c: PINK, k: 'wood', fc: 0x2b2440, fk: 'tile', rc: INK, trim: GOLD, shutDoors: [['s', 2, 2.6], ['w', -28, 2], ['e', -25, 2]] });
    K.sign('MIRRORS', 's', -21, 2, 3.3, .2, INK, GOLD); for (let i = 0; i < 16; i++) box(-6 + i, -5 + i, 4.6 + (i % 2) * .3, 5.4 + (i % 2) * .3, -21.1, -20.9, i % 2 ? GOLD : TEAL, 1, 'none');
    for (const [a, b, c, d] of [[-5.6, -.4, -30.6, -30.5], [4.4, 9.6, -30.6, -30.5], [-5.6, -.4, -21.5, -21.4], [4.4, 9.6, -21.5, -21.4], [-1.6, -1.4, -30.4, -29], [5.4, 5.6, -30.4, -29], [-1.6, -1.4, -23, -21.6], [5.4, 5.6, -23, -21.6]]) { box(a, b, .13, 2.8, c, d, 0xbfe3f0, 0, 'none'); box(a - .04, b + .04, 2.8, 2.95, c - .04, d + .04, GOLD, 1, 'metal'); }
    // ferris wheel, ring toss, carousel
    { const cx = -13, cz = -28.5, cy = 8.6, R = 6.6;
      for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; for (const z of [cz - .7, cz + .6]) { const u = .14 + Math.abs(Math.sin(a)) * .36, v = .14 + Math.abs(Math.cos(a)) * .36; box(x - u, x + u, y - v, y + v, z, z + .1, i % 2 ? PINK : 0xfff1d6, 1, 'none'); } }
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; for (let q = 1; q < 11; q++) { const x = cx + Math.cos(a) * R * q / 11, y = cy + Math.sin(a) * R * q / 11; box(x - .28, x + .28, y - .06, y + .06, cz - .03, cz + .03, 0xfff1d6, 1, 'none'); } const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; box(x - .55, x + .55, y - 1.15, y - .55, cz - .5, cz + .5, [PINK, TEAL, GOLD][i % 3], 1, 'metal'); box(x - .65, x + .65, y - .1, y, cz - .6, cz + .6, INK, 1, 'metal'); }
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) box(cx + s * (3.4 - i * .4) - .22, cx + s * (3.4 - i * .4) + .22, i * .96, (i + 1) * .96, cz + 1, cz + 1.3, INK, i < 3 ? 0 : 1, 'metal');
      box(cx - 4, cx + 4, 0, .3, cz - 2.4, cz + 2, 0x7a5a4a, 0, 'wood'); box(cx - 4, cx + 4, .3, 1.3, cz + 1.9, cz + 2, GOLD, 0, 'metal'); }
    box(-16.4, -11.6, 0, 1, -22.8, -22.2, 0xfff1d6, 0, 'wood'); box(-16.4, -11.6, 0, 3, -24.6, -24.4, PINK, 0, 'wood'); for (const x of [-16.35, -11.65]) box(x - .06, x + .06, 0, 3, -22.3, -22.18, INK, 0, 'wood'); K.awning(-16.6, -11.4, -23.8, 1, TEAL, 3.2); for (let i = 0; i < 5; i++) { box(-15.8 + i * .9, -15.6 + i * .9, 1, 1.45, -22.6, -22.4, [PINK, GOLD, TEAL][i % 3], 1, 'none'); p('teddy', -15.8 + i * .9, -24, 0); }
    { const x = 17.5, z = -27; box(x - 3.6, x + 3.6, 0, .3, z - 2.6, z + 2.6, 0xfff1d6, 0, 'wood'); box(x - 2.6, x + 2.6, 0, .3, z - 3.6, z + 3.6, 0xfff1d6, 0, 'wood'); box(x - .6, x + .6, .3, 3.6, z - .6, z + .6, GOLD, 0, 'metal'); box(x - .62, x + .62, 1, 2.6, z - .62, z + .62, 0xbfe3f0, 1, 'none');
      for (let i = 0; i < 4; i++) box(x - 3.9 + i, x + 3.9 - i, 3.6 + i * .4, 4 + i * .4, z - 3.9 + i, z + 3.9 - i, i % 2 ? 0xfff1d6 : PINK, 1, 'wood');
      for (const [a, b, c] of [[-2.2, -1.2, 0xffffff], [2.2, 1.2, 0xffd9a0], [1.2, -2.2, TEAL], [-1.2, 2.2, PINK]]) { box(x + a - .05, x + a + .05, .3, 3.6, z + b - .05, z + b + .05, GOLD, 0, 'metal'); box(x + a - .55, x + a + .55, .95, 1.35, z + b - .18, z + b + .18, c, 0, 'none'); box(x + a + .4, x + a + .65, 1.3, 1.85, z + b - .13, z + b + .13, c, 1, 'none'); box(x + a + .6, x + a + .85, 1.6, 1.85, z + b - .11, z + b + .11, c, 1, 'none'); } }
    p('barrier', 24, -26, 1); p('dumpster', 35.8, -29, 1); p('crate', 34, -30.6, 0); p('crate', 33, -30.6, 1); p('spool', 30, -30, 0); p('barrel', 27, -30.8, 0); p('car', 28.5, -23.6, 1);
    // east side: tiki bar, records, scooters
    K.house(25, 37, -17, -6, 4, { c: 0xb27a48, k: 'wood', fc: 0x7c5434, rc: 0xd8b05e, rk: 'grass', trim: 0x5b3a24, doors: [['w', -11.5, 3], ['s', 33, 2], ['n', 33, 2]], wins: [['w', -15, 2], ['w', -8, 2]], roof: 'gable' }); K.sign('TIKI', 'w', 25, -11.5, 3.05, .13, 0x5b3a24, GOLD);
    box(31.5, 32.2, .13, 1.2, -14.5, -9, 0x8d5c33, 0, 'wood'); box(31.3, 32.4, 1.2, 1.3, -14.6, -8.9, 0xd8b05e, 0, 'wood'); for (let i = 0; i < 4; i++) { box(30.4, 30.9, .13, .85, -13.9 + i * 1.4, -13.4 + i * 1.4, i % 2 ? PINK : TEAL, 0, 'wood'); box(31.7, 31.85, 1.3, 1.65, -14 + i * 1.3, -13.85 + i * 1.3, [PINK, TEAL, GOLD, 0x7bd66f][i], 1, 'none'); } p('shelf', 36.4, -12, 3, .13); p('fridge', 36.3, -14, 3, .13); p('table', 27.6, -15.2, 0, .13); p('chair', 26.4, -15.2, 1, .13); p('chair', 28.8, -15.2, 3, .13); p('plant', 26, -7, 0, .13);
    K.house(25, 37, -3, 6, 4.4, { c: 0x513b7c, fc: 0x3a2d57, fk: 'carpet', rc: INK, trim: TEAL, doors: [['w', 1.5, 2.4], ['n', 34, 2]], wins: [['w', -1.4, 1.8], ['w', 4.4, 1.6]] }); K.sign('VINYL', 'w', 25, 1.5, 3.2, .17, INK, PINK);
    for (const [x, z] of [[27.5, 4.6], [31, 4.6], [29.5, -1.9]]) { box(x - 1.2, x + 1.2, .13, .95, z - .4, z + .4, 0x7a5a4a, 0, 'wood'); for (let i = 0; i < 8; i++) box(x - 1.1 + i * .28, x - 1.04 + i * .28, .95, 1.2, z - .3, z + .3, [PINK, TEAL, GOLD, 0xffffff][i % 4], 1, 'none'); } p('counter', 35, 3.8, 3, .13); p('radio', 35, 3.8, 3, 1.04); p('armchair', 36, 0, 3, .13); p('piano', 31.5, -2.1, 0, .13);
    K.house(25, 37, 9, 18, 4.2, { c: 0x2f9c98, k: 'panel', fc: 0x8d8794, fk: 'concrete', rc: 0x26566f, rk: 'metal', trim: GOLD, doors: [['w', 13.5, 4, 3], ['s', 33, 2.4]], wins: [['n', 29, 2]] }); K.sign('SCOOTERS', 'w', 25, 13.5, 3.35, .13, INK, GOLD);
    for (const [x, z, c] of [[28, 10.8, PINK], [30, 10.8, GOLD], [32, 10.8, TEAL], [28, 16.4, 0xffffff]]) { box(x - .16, x + .16, .3, .6, z - .75, z + .6, c, 0, 'metal'); box(x - .18, x + .18, .6, .95, z - .05, z + .6, INK, 0, 'none'); box(x - .08, x + .08, .6, 1.25, z - .7, z - .55, c, 0, 'metal'); box(x - .35, x + .35, 1.2, 1.28, z - .66, z - .58, INK, 1, 'metal'); for (const q of [-.65, .5]) box(x - .08, x + .08, .13, .5, z + q - .2, z + q + .2, 0x20242a, 0, 'none'); } p('toolbox', 35.5, 10, 0, .13); p('tire', 36.2, 12, 1, .13); p('shelf', 36.4, 15, 3, .13);
    p('trashbag', 36, -4.6, 0); p('bin', 26, -4.5, 0); p('crate', 36, 6.7, 0);
    // docks over open water
    for (const [a, b, c, d] of [[-14, -11, 22, 32], [10, 13, 22, 32], [-11, 10, 29, 32]]) { box(a, b, -.25, .12, c, d, 0xb58460, 0, 'wood'); }
    for (const [x, z] of [[-14, 25], [-14, 31], [-11, 25], [10, 25], [13, 25], [13, 31], [-5, 29], [3, 29], [-5, 32], [3, 32]]) box(x - .14, x + .14, -1.2, .9, z - .14, z + .14, 0x5b4336, 0, 'wood');
    box(-13.9, -11.1, .12, .14, 28.8, 28.95, GOLD, 1); K.boat(-8, 25.6, 2.2, 4.6, -.7, 0xffffff); K.boat(5.4, 25.6, 2, 4.4, -.7, PINK); K.boat(-2, 34.6, 7, 2.4, -.7, 0xffffff); box(-4, 1, 0, 1.1, 34, 35.2, 0xeaf6f8, 0, 'metal'); box(-3.6, .6, .5, .9, 33.95, 34, INK, 1); K.boat(-24, 48, 5, 2, -.7, GOLD); K.boat(18, 60, 7, 2.4, -.7, TEAL);
    // walls keep walkers on the planks
    for (const [a, b, c, d] of [[-22, -14.05, 22.05, 22.3], [-10.95, 9.95, 22.05, 22.3], [-10.95, -10.7, 22.3, 28.95], [9.7, 9.95, 22.3, 28.95], [-10.95, 9.95, 28.7, 28.95], [-14.3, -14.05, 22.05, 32.3], [13.05, 13.3, 22.3, 32.3], [-22.2, -22, 22, 32.3]]) box(a, b, 0, 12, c, d, 0, 2);
    // the open south-east quay: taco truck and lighthouse
    box(18, 23.4, .3, 2.7, 24.2, 26.6, GOLD, 0, 'metal'); box(17, 18, .3, 1.7, 24.2, 26.6, PINK, 0, 'metal'); for (const x of [18.4, 22.2]) for (const z of [24.15, 26.4]) box(x, x + .8, 0, .7, z, z + .25, 0x20242a, 0, 'none'); box(19, 22.4, 1.1, 2.1, 24.14, 24.2, INK, 1); box(19, 22.4, 1, 1.1, 23.8, 24.2, 0xfff1d6, 0, 'wood'); K.sign('TACOS', 'n', 24.2, 20.7, 2.25, .08, PINK, 0xfff1d6); K.awning(18.9, 22.5, 24.2, -1, PINK, 2.85);
    p('umbrella', 26, 25, 0); p('chair', 26, 24, 0); p('chair', 26, 26, 2); p('umbrella', 16.2, 29, 0); p('chair', 16.2, 28, 0);
    for (let i = 0; i < 6; i++) { const r = 2.3 - i * .2; box(32 - r, 32 + r, i * 1.9, (i + 1) * 1.9, 27 - r, 27 + r, i % 2 ? 0xff7d6b : 0xfff1d6, 0, 'plaster'); } box(30.4, 33.6, 11.4, 11.6, 25.4, 28.6, INK, 0, 'metal'); box(31.2, 32.8, 11.6, 13, 26.2, 27.8, 0xfff3b0, 1, 'none'); box(30.9, 33.1, 13, 13.4, 25.9, 28.1, 0xff7d6b, 1, 'metal'); box(31.4, 32.6, 0, 2.2, 24.62, 24.7, INK, 1);
    // west beach: stage, boards, fire, parasols
    box(-31.4, -28.4, 0, .9, 7.4, 12.6, INK, 0, 'wood'); box(-31.6, -31.4, 0, 4, 7.2, 12.8, 0x5b3f8c, 0, 'panel'); for (let i = 0; i < 6; i++) box(-31.4, -31.34, 1.2 + (i % 3) * .8, 1.7 + (i % 3) * .8, 7.7 + i * .8, 8.3 + i * .8, [PINK, TEAL, GOLD][i % 3], 1, 'none'); box(-29.4, -28.6, .9, 1.7, 9, 11, 0x20242a, 0, 'metal'); for (const z of [9.5, 10.5]) box(-29.25, -28.75, 1.7, 1.74, z - .25, z + .25, TEAL, 1, 'none'); for (const z of [7.9, 12.1]) box(-29.6, -28.7, .9, 2.7, z - .4, z + .4, 0x20242a, 0, 'metal');
    box(-31, -28.4, 0, .1, -10.6, -5.6, 0xb58460, 0, 'wood'); [PINK, TEAL, GOLD, 0xffffff, 0x7b58c9].forEach((c, i) => { box(-30.6, -30.5, .1, 2.4, -10.2 + i, -9.7 + i, c, 0, 'none'); box(-30.5, -30.48, .1, 2.4, -9.98 + i, -9.92 + i, INK, 1, 'none'); }); box(-31, -30.7, 1.2, 1.3, -10.6, -5.6, 0x7a5a4a, 0, 'wood');
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; box(-27 + Math.cos(a) - .2, -27 + Math.cos(a) + .2, 0, .25, 19 + Math.sin(a) - .2, 19 + Math.sin(a) + .2, 0x6d6470, 0, 'stone'); } p('log', -27, 16.8, 1); p('log', -27, 21.2, 1); p('log', -29.2, 19, 0);
    [[-28, -20, PINK], [-31, -25, GOLD], [-27, -28, TEAL], [-31, -15, 0xffffff], [-30, 1, PINK]].forEach(([x, z, c]) => { p('umbrella', x, z, 0); box(x + 1.1, x + 1.9, 0, .03, z - .9, z + .9, c, 1, 'carpet'); });
    p('bench', -19, -9, 3, .12); p('bench', -19, 8.6, 3, .12); p('bin', -18.6, -4, 0, .12); p('hydrant', 14.6, -19.4, 0, .12); p('car', 19.8, -7, 0); p('car', -8, 13.4, 1); p('car', -5, -16.5, 1); p('car', 10.4, 16.6, 1); p('bench', 5, 19, 0, .12);
    K.border(-33.8, 38, -32, 32);
    const T = K.task;
    T('white', 'Toss a ring', 'Funfair', -14, -21.2); T('white', 'Ride the carousel', 'Funfair', 17.5, -22.5); T('white', 'Order a cooler', 'Tiki bar', 29.5, -11.5); T('white', 'Browse the records', 'Record store', 30, 3.2); T('white', 'Pick up tacos', 'Taco truck', 20.7, 22.9);
    T('white', 'Untangle a rope', 'Yacht dock', -1, 30.8); T('white', 'Request a song', 'Beach stage', -27.4, 10); T('white', 'Rent a board', 'Board hire', -29.2, -8); T('white', 'Feed the fish', 'Aquarium', -4.8, -2.4);
    T('red', 'Overdrive the ferris wheel', 'Funfair', -9.8, -24.4, 's', 'crowd'); T('red', 'Trip the neon grid', 'Whale garden', 13.6, 10, 'e', 'blackout'); T('red', 'Block the harbour cell', 'Marina', 8, 20.6, 's', 'jail'); T('red', 'Rig the deposit chute', 'Record alley', 35, -4.6, 's', 'deposit');
    T('purple', 'Bank the resort cash', 'Scooter alley', 32, 7.5, 'e');
    const hideout = K.hideout({ x: 2, z: -26, w: 16, d: 10 }, [['Beach burrow', 'South beach', -31, 27, 'w', [-27.5, 27]], ['Lighthouse door', 'Lighthouse quay', 27.5, 30, 's', [28.2, 27.4]], ['Laundry chute', 'Fairground yard', 35.8, -24, 'e', [32.6, -24]]], 'Swap your disguise');
    return K.finish({
      title: 'Beach Redux', bounds: [-33.8, 38, -32, 32],
      spawns: [[-20, -28], [-20, -17], [-20, -3], [-20, 12], [-20, 20], [-9, -19], [8, -19], [14, -19], [30, -19], [23.5, -4.5], [23.5, 10], [23.5, 19], [16, 20], [-6, 20], [-10, -9.6], [6.8, 5], [6.8, 11], [-27, 5], [-26, -14], [-26, 26], [28, 29], [28, -27]],
      gw: { hideout, paths: [[-14, -21.2], [-9, -19], [12, -19], [17.5, -22.5], [21, -19], [23.5, -18.6], [23.5, -11.5], [29.5, -11.5], [23.5, -11.5], [23.5, 1.5], [27.3, 1.5], [29.6, 3], [30, 3.2], [29.6, 3], [27.3, 1.5], [23.5, 1.5], [22.8, 8], [22.8, 19], [20.7, 22.9], [15, 20.4], [11.5, 21.5], [11.5, 30.5], [-1, 30.8], [-12.5, 30.5], [-12.5, 21], [-20, 20], [-20, 13], [-27.4, 10], [-26, 4], [-26, -4], [-29.2, -8], [-26, -4], [-20, 0], [-12, 0], [-8, 0], [-4.8, -2.4], [-4, 0], [6.6, 0], [6.6, -7], [6, -10.8], [2, -11], [2, -19]] },
      theme: { bg: 0xf7a58c, sky: [0x4b3f8f, 0xffb08a, 0xc26a7c], stars: 1, fog: [0xf0a392, 70, 230], hemi: [0xffe2d6, 0x8a6c93, .95], sun: [0xffc08a, .8, [-22, 14, 8]], floor: 'concrete' },
    });
  }

  // Classic Wild West: one dusty main street between two rows of false fronts, railway at the west end
  function gwwest() {
    const K = town(839), { box, p } = K;
    const DUST = 0xc99a63, PLANK = 0x9b6b3f, DARK = 0x5a3a24;
    box(-90, 90, -.4, 0, -90, 90, DUST, 0, 'dirt'); box(-26, 38, 0, .012, -6, 6, 0xb5834f, 1, 'dirt');
    for (const z of [-2.6, -1.2, 1.3, 2.7]) for (let x = -25; x < 37; x += 5) box(x, x + 4.4, .012, .02, z, z + .16, 0x9d6f42, 1, 'none');
    // mesas on the skyline
    for (const [x, z, w, h] of [[-60, -62, 30, 17], [-14, -72, 24, 22], [34, -66, 34, 15], [72, -20, 20, 19], [66, 40, 26, 14], [-20, 72, 40, 16], [30, 74, 22, 23], [-74, 26, 20, 20]]) for (let i = 0; i < 4; i++) box(x - w / 2 + i * 1.3, x + w / 2 - i * 1.3, i * h / 4, (i + 1) * h / 4, z - 8 + i, z + 8 - i, [0xa7512f, 0xc06a3c, 0xb25a34, 0xd0824c][i], 0, 'stone');
    // plank walks and crossings
    box(-25, 35, 0, .15, -9, -7, PLANK, 0, 'wood'); box(-25, 35, 0, .15, 7, 9, PLANK, 0, 'wood');
    for (const x of [-25.6, -9, 10, 21]) for (let z = -6.9; z < 6.8; z += .8) box(x - 1.2, x + 1.2, 0, .06, z, z + .6, 0xb58a5a, 0, 'wood');
    const porch = (x1, x2, s, c, y) => { const z = s * 7.2; for (let i = 0; i <= Math.round((x2 - x1) / 3.4); i++) { const x = x1 + .1 + (x2 - x1 - .2) * i / Math.round((x2 - x1) / 3.4); box(x - .08, x + .08, .15, y, z - .08, z + .08, DARK, 0, 'wood'); } box(x1, x2, y, y + .14, Math.min(s * 6.8, s * 9), Math.max(s * 6.8, s * 9), c, 0, 'wood'); };
    const front = (x1, x2, s, y, h, c) => { const a = s * 9, b = s * 8.75; box(x1, x2, y, y + h, Math.min(a, b), Math.max(a, b), c, 0, 'wood'); box(x1 - .2, x2 + .2, y + h, y + h + .22, Math.min(s * 9.1, s * 8.55), Math.max(s * 9.1, s * 8.55), 0xf0dfbd, 0, 'wood'); };
    // north side
    K.house(-24, -10, -20, -9, 6.6, { c: 0xa8452f, k: 'wood', ceil: 3.4, rc: DARK, trim: 0xf0dfbd, glass: 0xf6d98a, doors: [['s', -17, 2.4], ['n', -13, 2], ['w', -14.5, 2]], wins: [['s', -21.6, 2], ['s', -12.4, 2]] }); front(-24, -10, -1, 6.6, 1.9, 0xa8452f); K.sign('SALOON', 's', -8.75, -17, 6.95, .22, 0xf0dfbd, 0x7a2417);
    box(-24, -10, 3.05, 3.3, -9, -6.9, PLANK, 0, 'wood'); box(-10, -7.4, 3.05, 3.3, -9.8, -6.9, PLANK, 0, 'wood'); for (const x of [-23.8, -19.2, -14.8, -10.2, -7.5]) box(x - .08, x + .08, .15, 3.05, -7.1, -6.94, DARK, 0, 'wood');
    K.stair(-8.7, -13.98, '+z', 1.7, 0, 3.3, PLANK, 'wood'); for (const y of [3.7, 4.2]) box(-24, -7.4, y, y + .1, -7.04, -6.94, 0xf0dfbd, 0, 'wood'); for (let i = 0; i <= 14; i++) box(-24 + i * 1.18, -23.88 + i * 1.18, 3.3, 4.36, -7.06, -6.92, 0xf0dfbd, 0, 'wood');
    K.house(-6, 4, -20, -9, 4.6, { c: 0xb9a187, k: 'brick', fc: 0x8d8177, fk: 'tile', rc: 0x6b5a4c, doors: [['s', -1, 2.2], ['e', -12, 1.8]], wins: [['s', -4.4, 1.4], ['s', 2.4, 1.4]] }); front(-6, 4, -1, 4.6, 1.8, 0xb9a187); K.sign('BANK', 's', -8.75, -1, 4.9, .22, 0x2f4a3a, 0xf5cf6b); porch(-6, 4, -1, 0x6b5a4c, 3.1);
    K.house(8, 17, -20, -9, 4.2, { c: 0x8c7355, k: 'wood', fc: 0x7d6a55, rc: DARK, doors: [['s', 14, 2], ['w', -17, 1.8]] }); front(8, 17, -1, 4.2, 1.7, 0x8c7355); K.sign('SHERIFF', 's', -8.75, 12.5, 4.5, .17, 0xf0dfbd, 0x2c3f66); porch(8, 17, -1, DARK, 3);
    K.house(21, 33, -20, -9, 4.6, { c: 0x5f8a72, k: 'wood', rc: DARK, trim: 0xf0dfbd, doors: [['s', 27, 2.4], ['n', 24, 2]], wins: [['s', 23.4, 2], ['s', 30.6, 2]] }); front(21, 33, -1, 4.6, 1.8, 0x5f8a72); K.sign('GOODS', 's', -8.75, 27, 4.9, .21, 0xf0dfbd, 0x2f5a45); porch(21, 33, -1, 0x7a4a2c, 3.1);
    // south side
    K.house(-24, -12, 9, 20, 6.6, { c: 0x6c86a0, k: 'wood', ceil: 3.4, rc: DARK, trim: 0xf0dfbd, glass: 0xf6d98a, doors: [['n', -18, 2.2], ['s', -15, 2]], wins: [['n', -21.8, 1.8], ['n', -14.2, 1.8]] }); front(-24, -12, 1, 6.6, 1.7, 0x6c86a0); K.sign('HOTEL', 'n', 8.75, -18, 6.9, .22, 0xf0dfbd, 0x2c4560); porch(-24, -12, 1, 0x4c6075, 3.1);
    K.house(-8, 2, 9, 20, 4.2, { c: 0x7b6a5c, k: 'stone', fc: 0x6b5a4c, fk: 'dirt', rc: 0x3f3029, doors: [['n', -3, 5, 3], ['w', 16, 2], ['s', -.5, 2]] }); K.sign('SMITHY', 'n', 9, -3, 3.3, .13, DARK, 0xff9a4a);
    K.house(6, 19, 10, 22, 4.8, { c: 0x9c3f2c, k: 'wood', fc: 0xa9804e, fk: 'dirt', rc: 0x6b2f22, trim: 0xf0dfbd, shutDoors: [['n', 12.5, 3, 3.2], ['w', 13.2, 2], ['e', 18.6, 2], ['s', 9, 2]], roof: 'gable', along: 'z' }); K.sign('LIVERY', 'n', 10, 12.5, 3.75, .13, 0xf0dfbd, 0x7a2417);
    K.house(24, 34, 9, 22, 5.2, { c: 0xf2ead8, k: 'wood', rc: 0x5a4a44, trim: 0xffffff, glass: 0xe8b04a, doors: [['n', 29, 2.4, 2.9], ['w', 19, 1.8]], wins: [['e', 12.5, 1.4], ['e', 17, 1.4], ['w', 13, 1.4]], roof: 'gable', along: 'z' });
    box(27.4, 30.6, 5.2, 10, 9, 12.2, 0xf2ead8, 0, 'wood'); box(28.1, 29.9, 7.6, 9.4, 8.94, 9, DARK, 1); box(28.7, 29.3, 8, 8.7, 8.88, 8.94, 0xd8a83e, 1, 'metal'); for (let i = 0; i < 5; i++) box(27.2 + i * .33, 30.8 - i * .33, 10 + i * .7, 10.7 + i * .7, 8.8 + i * .33, 12.4 - i * .33, 0x5a4a44, 0, 'wood'); box(28.93, 29.07, 13.5, 15.1, 10.53, 10.67, 0xffffff, 1); box(28.6, 29.4, 14.4, 14.55, 10.53, 10.67, 0xffffff, 1);
    // saloon and bank
    box(-23, -21.8, .13, 1.2, -19, -11.5, 0x6b3a22, 0, 'wood'); box(-23.1, -21.6, 1.2, 1.28, -19.1, -11.4, 0xc98d4e, 0, 'wood'); for (let i = 0; i < 12; i++) box(-23.68, -23.55, 1.7, 2.1, -18.6 + i * .55, -18.45 + i * .55, [0x3f7d4a, 0xc98d2e, 0x7a2417][i % 3], 1, 'none'); p('piano', -18.5, -19.1, 0, .13);
    for (const [x, z] of [[-15.6, -14.4], [-19, -16.4], [-12.4, -17]]) { p('table', x, z, 0, .13); p('chair', x - .4, z - .85, 0, .13); p('chair', x + .4, z + .85, 2, .13); box(x - .3, x + .1, .9, .92, z - .1, z + .1, 0xffffff, 1, 'none'); } p('barrel', -10.9, -11, 0, .13); p('barrel', -10.9, -19.2, 0, .13);
    box(-5.7, -.1, .13, 1.15, -15.6, -15.2, 0x5a3a24, 0, 'wood'); box(1.6, 3.7, .13, 2.6, -15.6, -15.2, 0x5a3a24, 0, 'wood'); for (let x = -5.6; x < -.2; x += .3) box(x, x + .05, 1.15, 2.5, -15.43, -15.37, 0xd8a83e, 1, 'metal'); box(-5.7, -.1, 2.5, 2.62, -15.5, -15.3, 0xd8a83e, 1, 'metal');
    box(-5.7, -3.2, .13, 2.7, -19.7, -18.6, 0x59616a, 0, 'metal'); box(-5.2, -3.7, .4, 2.4, -18.6, -18.52, 0x89939c, 1, 'metal'); box(-4.6, -4.3, 1.1, 1.7, -18.52, -18.44, 0xd8a83e, 1, 'metal'); box(-4.85, -4.05, 1.35, 1.45, -18.52, -18.42, 0xd8a83e, 1, 'metal'); p('filecab', 3.2, -19, 0, .13); p('bench', 3.3, -13.8, 3, .13);
    // sheriff and shop
    for (let x = 8.6; x < 12.8; x += .32) box(x, x + .07, .13, 2.9, -15.5, -15.43, 0x3b3f46, 0, 'metal'); for (let z = -19.6; z < -17.4; z += .32) box(12.8, 12.87, .13, 2.9, z, z + .07, 0x3b3f46, 0, 'metal'); box(8.3, 12.9, 2.9, 3, -15.55, -15.38, 0x3b3f46, 0, 'metal'); box(12.76, 12.9, 2.9, 3, -19.7, -15.4, 0x3b3f46, 0, 'metal'); p('bench', 10.4, -19.2, 0, .13); p('desk', 15, -14.4, 0, .13); p('chair', 15, -15.2, 0, .13); p('coatrack', 16.4, -19.3, 0, .13);
    for (let i = 0; i < 4; i++) { box(8.9 + i * .85, 9.55 + i * .85, 1.3 - (i % 2) * .1, 2.2 - (i % 2) * .1, -9, -8.95, i % 2 ? 0xf0dfbd : 0xe2c893, 1, 'none'); box(9.08 + i * .85, 9.37 + i * .85, 1.62, 1.98, -8.95, -8.93, 0x6b4a33, 1, 'none'); }
    box(23, 29.6, .13, 1.1, -16, -15.3, 0x7a4a2c, 0, 'wood'); p('kettle', 24, -15.6, 0, 1.1); for (const x of [23, 26.4, 27.8, 31.6]) p('shelf', x, -19.4, 0, .13); p('fruitcrate', 31.8, -11, 0, .13); p('fruitcrate', 31.8, -12, 0, .13); p('barrel', 22, -11, 0, .13); p('barrel', 22, -12, 0, .13); p('smallbox', 32, -16, 0, .13); p('wheelbarrow', 34.2, -8, 0, .15);
    // hotel, forge, church
    box(-21.5, -17, .13, 1.15, 15.4, 16.1, 0x5a3a24, 0, 'wood'); box(-21.6, -16.9, 1.15, 1.23, 15.3, 16.2, 0xc98d4e, 0, 'wood'); box(-18.4, -17.7, 1.23, 1.28, 15.5, 15.9, 0xffffff, 1, 'none'); p('sofa', -22.9, 12, 1, .13); p('armchair', -13, 11, 3, .13); p('grandclock', -12.6, 14.5, 3, .13); p('lamp', -23.2, 19, 0, .13); p('drawers', -20, 19.3, 2, .13);
    box(-7.4, -5, .13, 1, 17.4, 19.5, 0x5d5148, 0, 'stone'); box(-7.1, -5.3, 1, 1.12, 17.7, 19.2, 0xff6a1f, 1, 'none'); box(-6.8, -5.6, 1.12, 1.3, 18, 18.9, 0xffc04a, 1, 'none'); box(-7.4, -5, 2.4, 4.2, 18, 19.6, 0x5d5148, 0, 'stone'); box(-6.7, -5.7, 4.4, 7, 18.3, 19.3, 0x5d5148, 0, 'stone'); box(-3.3, -2.7, .13, .6, 15.5, 16.1, DARK, 0, 'wood'); box(-3.6, -2.4, .6, .95, 15.6, 16, 0x3b3f46, 0, 'metal'); p('barrel', 1.2, 10, 0, .13); p('bucket', -4.2, 16.4, 0, .13); p('toolbox', 1, 18.6, 1, .13); p('pallet', 1, 13, 0, .13);
    for (const z of [12.6, 14.2]) for (const x of [26, 32]) p('bench', x, z, 2, .13); box(28, 30, .13, 1.1, 19.4, 20.2, 0xffffff, 0, 'wood'); p('candelabra', 29, 19.8, 0, 1.1); box(26, 32, 1.8, 3.8, 21.62, 21.7, 0xe8b04a, 1, 'none'); for (let i = 0; i < 5; i++) box(26.4 + i * 1.2, 26.6 + i * 1.2, 1.8, 3.8, 21.58, 21.62, [0x9a2f3f, 0x2f6f8f][i % 2], 1, 'none'); box(29.9, 29.96, 1.6, 5.2, 16.96, 17.02, 0xe5c98a, 1);
    // livery stalls, the hideout
    for (const [a, b, c, d] of [[6.3, 8.6, 13.1, 13.3], [16.4, 18.7, 13.1, 13.3], [6.3, 8.6, 18.8, 19], [16.4, 18.7, 18.8, 19]]) { box(a, b, .13, 2.3, c, d, 0x7a4a2c, 0, 'wood'); box(a - .04, b + .04, 2.3, 2.42, c - .04, d + .04, 0xf0dfbd, 1, 'wood'); } p('haybale', 17.8, 11, 0, .13); p('haybale', 17.8, 11, 0, .73); p('haybale', 17.8, 11.8, 0, .13); p('barrel', 6.8, 11, 0, .13); p('wheelbarrow', 7.4, 20.6, 0, .13); p('haybale', 17.8, 21.2, 0, .13);
    // station, tracks and train
    box(-31, -26.8, 0, .3, -17, 17, PLANK, 0, 'wood'); for (let z = -30; z < 30; z += 1.1) box(-36.6, -32, 0, .06, z, z + .4, 0x5b4434, 1, 'wood'); for (const x of [-35.6, -33]) box(x - .06, x + .06, .06, .18, -30, 30, 0x777d83, 0, 'metal');
    for (const z of [-7, -2.4, 2.4, 7]) box(-30.6, -30.4, .3, 3.3, z - .1, z + .1, DARK, 0, 'wood'); box(-31.2, -26.6, 3.3, 3.5, -8, 8, 0x8a3a28, 0, 'wood'); for (const z of [-7, 7]) box(-27.2, -27, .3, 3.3, z - .1, z + .1, DARK, 0, 'wood'); K.sign('STATION', 'e', -26.6, 0, 3.55, .17, 0xf0dfbd, 0x7a2417); box(-28, -27.4, .3, 1.35, -5.6, -3.2, DARK, 0, 'wood'); box(-28.1, -27.3, 1.35, 1.43, -5.7, -3.1, 0xc98d4e, 0, 'wood'); p('bench', -27.4, 4, 3, .3); p('bench', -27.4, 10, 3, .3); p('crate', -30.2, 12, 0, .3); p('crate', -30.2, 13, 0, .3); p('barrel', -27.4, 14.5, 0, .3); p('smallbox', -30.2, 12, 0, 1.1);
    box(-35.6, -33, .6, 1.2, -13, -4.6, 0x20242a, 0, 'metal'); box(-35.3, -33.3, 1.2, 2.9, -12.8, -7.4, 0x2d3f38, 0, 'metal'); box(-35.7, -32.9, 1.2, 3.9, -7.4, -4.6, 0x8a2a1f, 0, 'metal'); box(-35.9, -32.7, 3.9, 4.1, -7.6, -4.4, 0x20242a, 0, 'metal'); box(-34.6, -34, 2.9, 4.4, -12.2, -11.6, 0x20242a, 0, 'metal'); box(-34.8, -33.8, 4.4, 4.8, -12.4, -11.4, 0xd8a83e, 1, 'metal'); box(-34.6, -34, 2.9, 3.4, -9.6, -9, 0xd8a83e, 1, 'metal'); box(-34.6, -34, 2, 2.5, -13, -12.8, 0xffefb0, 1, 'none'); for (let i = 0; i < 4; i++) for (const x of [-35.75, -33.05]) box(x, x + .2, .1, 1.1, -12.4 + i * 2, -11.4 + i * 2, 0x8a2a1f, 0, 'metal');
    for (const [z, c] of [[-3.8, 0x7a4a2c], [4.4, 0x3f6a4c]]) { box(-35.7, -32.9, .7, 3.5, z, z + 7, c, 0, 'wood'); box(-35.9, -32.7, 3.5, 3.7, z - .1, z + 7.1, DARK, 0, 'wood'); for (let i = 0; i < 4; i++) box(-32.9, -32.86, 1.9, 2.8, z + .6 + i * 1.6, z + 1.6 + i * 1.6, 0xf6d98a, 1, 'none'); for (const q of [1, 5]) for (const x of [-35.75, -33.05]) box(x, x + .2, .1, .9, z + q, z + q + .9, 0x3b3f46, 0, 'metal'); }
    // back lots: water tower, corral with horses, graves, wagons
    for (const [x, z] of [[-29.4, -27.4], [-26.6, -27.4], [-29.4, -24.6], [-26.6, -24.6]]) box(x - .13, x + .13, 0, 4.4, z - .13, z + .13, DARK, 0, 'wood'); box(-30, -26, 4.4, 4.6, -28, -24, PLANK, 0, 'wood'); box(-29.6, -26.4, 4.6, 7.6, -27.6, -24.4, 0x8a5a34, 0, 'wood'); for (const y of [5.2, 6.8]) box(-29.66, -26.34, y, y + .12, -27.66, -24.34, 0x3b3f46, 1, 'metal'); for (let i = 0; i < 3; i++) box(-29.8 + i * .6, -26.2 - i * .6, 7.6 + i * .4, 8 + i * .4, -27.8 + i * .6, -24.2 - i * .6, DARK, 0, 'wood');
    K.fence(-26, -16.2, 23.4, 23.6, 1.4, 0xa87a4c); K.fence(-13.8, -4, 23.4, 23.6, 1.4, 0xa87a4c); K.fence(-26.1, -25.9, 23.5, 29.6, 1.4, 0xa87a4c); K.fence(-4.1, -3.9, 23.5, 29.6, 1.4, 0xa87a4c);
    const horse = (x, z, c, s) => { box(x - .7, x + .7, .8, 1.45, z - .24, z + .24, c, 0, 'none'); for (const a of [-.55, .5]) for (const b of [-.16, .1]) box(x + a - .06, x + a + .1, 0, .8, z + b - .04, z + b + .1, c, 0, 'none'); box(x + s * .75 - .17, x + s * .75 + .17, 1.25, 2.05, z - .14, z + .14, c, 1, 'none'); box(x + s * 1 - .3, x + s * 1 + .3, 1.8, 2.1, z - .12, z + .12, c, 1, 'none'); box(x + s * .62 - .06, x + s * .62 + .06, 1.4, 2.15, z - .06, z + .06, 0x2d211a, 1, 'none'); box(x - s * .76 - .05, x - s * .76 + .05, .7, 1.4, z - .06, z + .06, 0x2d211a, 1, 'none'); };
    horse(-22, 26, 0x7a4b2d, 1); horse(-18, 28, 0xe5d9c3, -1); horse(-9, 26.4, 0x3d2c22, 1); horse(-7, 28.6, 0xa56a3c, -1); horse(5.2, -4.8, 0x7a4b2d, 1); horse(-12, 5, 0xe5d9c3, -1);
    const trough = (x, z) => { box(x - .9, x + .9, 0, .55, z - .3, z + .3, 0x7a5535, 0, 'wood'); box(x - .8, x + .8, .55, .56, z - .2, z + .2, 0x5fa3b5, 1, 'none'); }; trough(6, -6.4); trough(-12.4, 6.4); trough(-11, 28.6);
    for (const [x1, x2, z] of [[3.6, 7, -5.9], [-14, -10.6, 5.9]]) K.fence(x1, x2, z - .05, z + .05, 1.1, DARK, 3.4);
    box(8.9, 11.1, 0, .8, -1.1, 1.1, 0x9a8a78, 0, 'stone'); box(9.2, 10.8, .8, .82, -.8, .8, 0x2f5866, 1, 'none'); for (const x of [9, 11]) box(x - .08, x + .08, .8, 2.5, -.08, .08, DARK, 0, 'wood'); box(8.7, 11.3, 2.5, 2.65, -.9, .9, 0x7a4a2c, 0, 'wood'); box(9.2, 10.8, 2.65, 2.85, -.5, .5, 0x7a4a2c, 0, 'wood'); box(9.97, 10.03, 1.4, 2.5, -.03, .03, 0xe5c98a, 1); box(9.85, 10.15, 1.1, 1.4, -.15, .15, 0x7a5535, 1, 'wood');
    const wagon = (x, z, c) => { box(x - 1.6, x + 1.6, .7, 1.3, z - .8, z + .8, 0x7a4a2c, 0, 'wood'); for (const a of [-1.1, 1]) for (const b of [-.95, .85]) { box(x + a - .5, x + a + .5, .25, .8, z + b, z + b + .12, DARK, 0, 'wood'); box(x + a - .3, x + a + .3, .02, 1.05, z + b + .01, z + b + .11, DARK, 1, 'wood'); } if (c) { box(x - 1.5, x + 1.5, 1.3, 2.3, z - .8, z + .8, c, 1, 'none'); box(x - 1.5, x + 1.5, 2.3, 2.7, z - .55, z + .55, c, 1, 'none'); } };
    wagon(16, -4.4, 0xf0e4cb); wagon(-20.5, 4.8, 0); wagon(-4, -26, 0xf0e4cb); wagon(26, 26.6, 0); p('haybale', -20.5, 4.8, 0, 1.3);
    for (let i = 0; i < 6; i++) { const x = 25 + (i % 3) * 2.2, z = -26.6 + Math.floor(i / 3) * 2.6; box(x - .35, x + .35, 0, .9, z - .08, z + .08, 0xa59c8e, 0, 'stone'); box(x - .22, x + .22, .9, 1.08, z - .08, z + .08, 0xa59c8e, 0, 'stone'); box(x - .4, x + .4, 0, .06, z + .15, z + 1.4, 0x8f653b, 1, 'dirt'); } K.fence(23, 31.4, -28.6, -28.4, 1, 0xf0dfbd); K.fence(22.9, 23.1, -28.5, -22.6, 1, 0xf0dfbd);
    const cactus = (x, z, h) => { box(x - .2, x + .2, 0, h, z - .2, z + .2, 0x4f7d45, 0, 'grass'); box(x - .8, x - .2, h * .45, h * .45 + .28, z - .14, z + .14, 0x4f7d45, 1, 'grass'); box(x - .8, x - .52, h * .45, h * .8, z - .14, z + .14, 0x4f7d45, 1, 'grass'); box(x + .2, x + .75, h * .55, h * .55 + .28, z - .14, z + .14, 0x5b8b4e, 1, 'grass'); box(x + .47, x + .75, h * .55, h * .95, z - .14, z + .14, 0x5b8b4e, 1, 'grass'); box(x - .1, x + .1, h, h + .12, z - .1, z + .1, 0xf08aa8, 1, 'none'); };
    for (const [x, z, h] of [[36.4, -24, 3], [36, 4.6, 2.6], [36.2, 27, 3.2], [4, 27.4, 2.6], [-20, -27.5, 2.8], [6, -27, 3.1], [-36.8, 24, 2.7], [-44, -38, 4], [44, 12, 3.6], [42, -30, 4], [10, 38, 3.8], [-30, 40, 3.6]]) cactus(x, z, h);
    for (const [x, z] of [[35.4, -14], [35.6, 12], [21.4, 24.2], [-31.2, 26], [-1, -28.4], [19, -21.4]]) p('rock', x, z, 0); for (const [x, z] of [[-11.4, -21], [18.4, -8.9], [5.2, -8.9], [-9.8, 8.9], [20.2, 8.9]]) p('barrel', x, z, 0, .15); p('bench', -5, -8.6, 0, .15); p('bench', 31.4, -8.6, 0, .15); p('bench', -21.8, 8.6, 2, .15);
    for (const x of [-15.5, -20]) { box(x - .65, x + .65, 0, 2.3, -23.6, -22.3, 0x8a6240, 0, 'wood'); box(x - .8, x + .8, 2.3, 2.45, -23.7, -22.1, DARK, 0, 'wood'); box(x - .4, x + .4, .1, 1.95, -22.3, -22.25, PLANK, 1, 'wood'); box(x - .08, x + .08, 1.5, 1.7, -22.25, -22.23, DARK, 1, 'none'); }
    // telegraph line along the street
    for (const x of [-24.6, -8, 5.6, 19.4, 35.4]) { box(x - .1, x + .1, 0, 6.2, 6.4, 6.6, DARK, 0, 'wood'); box(x - .1, x + .1, 5.6, 5.75, 5.8, 7.2, DARK, 1, 'wood'); } for (const z of [6, 7]) box(-24.6, 35.4, 5.78, 5.81, z - .015, z + .015, 0x2b2b2b, 1, 'none');
    box(12, 18, 0, 4.4, -34, -30, 0xa7512f, 0, 'stone'); box(9, 21, 0, 2.8, -34, -30, 0xb25a34, 0, 'stone');
    K.border(-38, 38, -30, 30);
    const T = K.task;
    T('white', 'Buy a train ticket', 'Station', -28.9, -4.4); T('white', 'Play a hand of cards', 'Saloon', -17, -14.4); T('white', 'Count your coins', 'Bank', -1, -14.3); T('white', 'Read wanted posters', 'Sheriff porch', 10.4, -7.9); T('white', 'Buy a sack of beans', 'General store', 27, -14.4);
    T('white', 'Pull the bell rope', 'Church', 29, 17); T('white', 'Draw some water', 'Town well', 10, 1.9); T('white', 'Hammer a horseshoe', 'Smithy', -3, 14.6); T('white', 'Sign the guest book', 'Hotel', -18, 14.5);
    T('red', 'Spook the horses', 'Corral', -15, 22.4, 's', 'crowd'); T('red', 'Break the jail lock', 'Sheriff cells', 11.4, -14.6, 'n', 'jail'); T('red', 'Loosen the vault dial', 'Bank vault', -1.6, -18.2, 'n', 'deposit'); T('red', 'Cut the telegraph line', 'Water tower', -23.5, -25.8, 'w', 'blackout');
    T('purple', 'Hide the payroll', 'Graveyard', 33.5, -25, 'e');
    const hideout = K.hideout({ x: 12.5, z: 16, w: 13, d: 12 }, [['Freight door', 'Rail yard', -29, 20, 's', [-26.6, 20]], ['Old mine shaft', 'North mine', 15, -28.4, 'n', [15, -25.4]], ['Dry wash door', 'South wash', 22, 27.8, 's', [22, 24.6]]], 'Change your duds');
    return K.finish({
      title: 'Classic Wild West', bounds: [-38, 38, -30, 30],
      spawns: [[-29, -12], [-29, 2], [-29, 14], [-20, -8], [-12, -8], [6, -8], [19, -8], [34, -6], [-22, 0], [-14, 0], [-4, 0], [5, 0], [15, 0], [26, 0], [34, 0], [-10, 11], [4, 8], [22, 14], [0, 24], [12, 25], [-10, -24], [10, -24], [20, -24]],
      gw: { hideout, paths: [[-28.9, -4.4], [-28.9, 0], [-25.6, 0], [-25.4, -5], [-24.6, -8], [-17, -8], [-17, -14.4], [-17, -8], [-1, -8], [-1, -14.3], [-1, -8], [10.4, -7.9], [27, -8], [27, -14.4], [27, -8], [21, -7.8], [21, 7.8], [29, 7.8], [29, 17], [29, 7.8], [21, 7.8], [10, 7.6], [10, 1.9], [10, 7.6], [-3, 7.8], [-3, 14.6], [-3, 7.8], [-18, 8], [-18, 14.5], [-18, 8], [-25.6, 7.6], [-25.6, 0], [-28.9, 0]] },
      theme: { bg: 0xf3c98c, sky: [0x3f94c9, 0xffe1ab, 0xc68a55], clouds: 1, fog: [0xf0cd97, 70, 210], hemi: [0xfff6e2, 0xa67a4e, .95], sun: [0xffdda0, .8, [18, 20, 12]], floor: 'dirt' },
    });
  }

  // Cliffside: a white village cut in two by a gorge, three bridges, the sea far below
  function gwcliff() {
    const K = town(857), { box, p } = K;
    const LOW = -18, ROCK = 0x9d8b78, WHITE = 0xf7f3e8, BLUE = 0x2f78b7, TERRA = 0xc9704a, PAVE = 0xe2d6bd;
    box(-220, 220, LOW - 1, LOW, -90, 260, 0x2a83ad, 0, 'none');
    for (const [a, b] of [[-38, -4], [4, 38]]) {
      box(a, b, LOW, -.3, -30, 28, ROCK, 0, 'stone'); box(a, b, -.3, 0, -30, 28, PAVE, 0, 'tile');
      for (let i = 0; i < 9; i++) { const x = a + 1 + i * 3.7, d = .6 + (i * 7 % 5) * .5; box(x, x + 3.2, LOW, -5 - (i * 5 % 4) * 2.3, 28, 28 + d, i % 2 ? 0x8b7967 : 0xab9882, 0, 'stone'); box(x - .5, x + 3.8, LOW, LOW + .15, 28 + d, 29.6 + d, 0xe6fbff, 1, 'none'); }
    }
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) box(s > 0 ? 3.4 - (i % 3) * .3 : -4, s > 0 ? 4 : -3.4 + (i % 3) * .3, LOW, -3 - (i * 3 % 5) * 1.6, -29 + i * 7, -23 + i * 7, i % 2 ? 0x8b7967 : 0xab9882, 1, 'stone');
    // the mountain behind the village, and houses stacked up it
    for (let i = 0; i < 4; i++) box(-70 - i * 4, 70 + i * 4, i ? i * 6 - 2 : LOW, 4 + i * 6, -64 - i * 8, -30 - i * 7, [0xa3917c, 0x927f6c, 0xb09c85, 0x857361][i], 0, 'stone');
    for (let i = 0; i < 19; i++) { const lv = i % 3, x = -46 + i * 5, y = 4 + lv * 6, z = -33 - lv * 7, h = 2.8 + (i * 5 % 3) * .8; if (Math.abs(x) < 4) continue; box(x - 2, x + 2, y, y + h, z - 3, z, [WHITE, 0xf2d6b8, 0xe8eef0, 0xf6e6a8][i % 4], 1, 'plaster'); box(x - 2.2, x + 2.2, y + h, y + h + .25, z - 3.2, z + .2, i % 3 ? TERRA : BLUE, 1, 'wood'); for (const u of [-1.2, .5]) box(x + u, x + u + .7, y + 1, y + 2, z, z + .05, BLUE, 1, 'none'); }
    // terraces, cypresses and trailing bougainvillea break up the rock
    for (let lv = 0; lv < 3; lv++) for (let i = 0; i < 24; i++) {
      const x = -58 + i * 5 + lv * 1.7, y = 4 + lv * 6, z = -30 - lv * 7, h = 1.6 + (i * 7 % 5) * .5;
      if (Math.abs(x) < 3.4 || Math.abs(x - 33.7) < 3) continue;
      if ((i + lv) % 3) for (let j = 0; j < 3; j++) box(x + j * .7 - .5, x + j * .7 + .3, y - .7 - (i * 3 + j * 5) % 4 * .5, y + .25, z, z + .22, [0x6f9150, 0x567c42, i % 4 ? 0x7fa05a : 0xd64f9a][j], 1, 'grass');
      if (i % 2) { box(x + 2.1, x + 2.7, y, y + h, z - .9, z - .3, 0x3d6b3f, 1, 'grass'); box(x + 2.22, x + 2.58, y + h, y + h + .8, z - .78, z - .42, 0x477a48, 1, 'grass'); }
    }
    box(-1.7, 1.7, LOW, 13, -30, -29.7, 0xcdf3fb, 1, 'none'); for (let i = 0; i < 5; i++) box(-1.4 + i * .65, -1.2 + i * .65, LOW, 13, -29.7, -29.6, 0xffffff, 1, 'none'); box(-4, 4, LOW, LOW + .2, -30, 34, 0x5fb9cf, 1, 'none'); box(-3, 3, LOW, LOW + 1.4, -29.7, -27, 0xe6fbff, 1, 'none');
    // road and the bridges
    for (const [a, b] of [[-38, -4], [4, 38]]) { box(a, b, 0, .02, -4, 4, 0x8c8378, 0, 'concrete'); for (const s of [-1, 1]) box(a, b, 0, .12, s < 0 ? -6 : 4, s < 0 ? -4 : 6, 0xf0e7d2, 0, 'tile'); }
    box(-4.2, 4.2, -1, .02, -4, 4, 0x8c8378, 0, 'concrete'); for (const s of [-1, 1]) { box(-4.2, 4.2, -1, .12, s < 0 ? -6.2 : 4, s < 0 ? -4 : 6.2, 0xd8c9ac, 0, 'stone'); box(-4.2, 4.2, .12, 1.1, s < 0 ? -6.2 : 5.95, s < 0 ? -5.95 : 6.2, 0xd8c9ac, 0, 'stone'); } for (const x of [-3.2, 3.2]) box(x - .8, x + .8, LOW, -1, -5.6, 5.6, 0xc7b596, 0, 'stone');
    box(-4.2, 4.2, -.12, .06, -15.2, -12.8, 0x9b6b3f, 0, 'wood'); for (let x = -4; x < 4; x += .7) box(x, x + .08, .06, .07, -15.2, -12.8, 0x5a3a24, 1, 'none'); for (const z of [-15.2, -12.8]) { for (const x of [-4, 4]) box(x - .12, x + .12, 0, 1.7, z - .12, z + .12, 0x5a3a24, 0, 'wood'); for (let i = 0; i < 8; i++) { const y = .85 + Math.abs(i - 3.5) * .16; box(-4 + i, -3 + i, y, y + .08, z - .04, z + .04, 0xe0c793, 1, 'none'); box(-3.55 + i, -3.5 + i, .06, y, z - .025, z + .025, 0xe0c793, 1, 'none'); } }
    box(-4.2, 4.2, -.8, .12, 20, 23.4, 0xd8c9ac, 0, 'stone'); for (const z of [20, 23.2]) box(-4.2, 4.2, .12, 1.05, z, z + .2, WHITE, 0, 'stone'); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(s > 0 ? 4 - i * .9 - .9 : -4 + i * .9, s > 0 ? 4 - i * .9 : -3.1 + i * .9, -4.5 + i * 1, -.8, 20.2, 23.2, 0xc7b596, 0, 'stone');
    // railings on every edge, with a clear wall over them
    const wall = (x1, x2, z1, z2) => box(x1, x2, 0, 14, z1, z2, 0, 2);
    for (const s of [-1, 1]) for (const [a, b] of [[-30, -15.3], [-12.7, -6.2], [6.2, 20], [23.4, 28]]) { const x = s * 4.15; box(x - .12, x + .12, 0, .9, a, b, WHITE, 0, 'plaster'); wall(s > 0 ? 3.7 : -4.05, s > 0 ? 4.05 : -3.7, a, b); }
    for (const [a, b] of [[-15.6, -15.25], [-12.75, -12.4], [-6.6, -6.2], [6.2, 6.6], [19.6, 20], [23.4, 23.8]]) wall(-4, 4, a, b);
    for (const [a, b] of [[-38, -4], [4, 38]]) { box(a, b, 0, .35, 27.4, 27.7, WHITE, 0, 'plaster'); box(a, b, .95, 1.05, 27.5, 27.6, BLUE, 0, 'metal'); for (let x = a + .2; x < b; x += 1.7) box(x, x + .09, .35, .95, 27.5, 27.6, BLUE, 0, 'metal'); }
    for (const s of [-1, 1]) box(s > 0 ? 37.5 : -37.8, s > 0 ? 37.8 : -37.5, 0, 1, -30, 27.5, WHITE, 0, 'plaster');
    K.border(-37.5, 37.5, -30, 27.4);
    for (const x of [-24, 24]) K.cross('z', x, -4, 4, 3, .02);
    // north-west: chapel, bakery, fountain square, upper terrace
    K.house(-36, -26, -19, -7, 5.6, { c: WHITE, fc: 0x8fb2c4, fk: 'tile', rc: WHITE, rk: 'plaster', trim: BLUE, doors: [['s', -31, 2.4, 3], ['e', -16, 2]], wins: [['w', -10, 1.4], ['e', -10, 1.4]] });
    for (let i = 0; i < 7; i++) { const r = [3.2, 3.2, 3, 2.6, 2.1, 1.4, .6][i]; box(-31 - r, -31 + r, 5.85 + i * .55, 6.4 + i * .55, -13.5 - r, -13.5 + r, i ? BLUE : WHITE, 0, 'plaster'); } box(-31.06, -30.94, 9.7, 11, -13.56, -13.44, 0xf5cf6b, 1); box(-31.4, -30.6, 10.4, 10.52, -13.56, -13.44, 0xf5cf6b, 1);
    for (const x of [-32.4, -29.6]) box(x - .3, x + .3, 6.35, 8.2, -7.6, -7, WHITE, 0, 'plaster'); box(-32.7, -29.3, 8.2, 8.7, -7.6, -7, WHITE, 0, 'plaster'); box(-31.5, -30.5, 6.9, 7.7, -7.55, -7.05, 0xd8a83e, 1, 'metal'); box(-31.1, -30.9, 7.7, 8.2, -7.4, -7.2, 0x5a3a24, 1);
    for (const z of [-10, -11.8]) for (const x of [-33.6, -28.4]) p('bench', x, z, 2, .13); box(-32.2, -29.8, .13, 1.05, -17.4, -16.4, 0xffffff, 0, 'stone'); for (let i = 0; i < 6; i++) { box(-32 + i * .38, -31.9 + i * .38, 1.05, 1.3 + (i % 2) * .1, -16.95, -16.85, 0xfff4cf, 1, 'none'); box(-31.98 + i * .38, -31.92 + i * .38, 1.32 + (i % 2) * .1, 1.42 + (i % 2) * .1, -16.93, -16.87, 0xffa83e, 1, 'none'); } box(-33, -29, 1.8, 4.4, -18.7, -18.64, BLUE, 1, 'none'); box(-31.6, -30.4, 2.2, 4, -18.64, -18.6, 0xf5cf6b, 1, 'none'); p('candelabra', -34.6, -17.6, 0, .13); p('candelabra', -27.4, -18.3, 0, .13);
    K.house(-22, -12, -19, -7, 4.2, { c: 0xf4d79b, fc: 0xc98d5e, fk: 'tile', rc: TERRA, shut: BLUE, doors: [['s', -17, 2.2], ['e', -15, 1.8], ['n', -20, 1.8]], wins: [['s', -20.3, 1.5], ['s', -13.7, 1.5]] }); K.sign('BAKERY', 's', -7, -17, 3.2, .14, WHITE, 0xb04a2f); K.awning(-21.6, -12.4, -7, 1, TERRA, 2.98);
    box(-19, -15, .13, 1, -15.4, -14.4, 0xffffff, 0, 'wood'); for (let i = 0; i < 5; i++) box(-18.6 + i * .75, -18.1 + i * .75, 1, 1.18, -15.1, -14.7, 0xd99a4e, 1, 'none'); box(-15.4, -12.4, .13, 2, -18.6, -17, 0xb5563a, 0, 'brick'); box(-14.6, -13.2, .8, 1.5, -17, -16.95, 0xff8a3d, 1, 'none'); p('shelf', -21.4, -14, 1, .13); p('counter', -13.2, -10.4, 1, .13); p('fruitcrate', -21.2, -9.6, 1, .13); p('smallbox', -18.6, -18.4, 0, .13);
    box(-9.4, -6.6, 0, .55, -11.4, -8.6, 0xd8c9ac, 0, 'stone'); box(-9.2, -6.8, .55, .57, -11.2, -8.8, 0x57bcd6, 1, 'none'); box(-8.25, -7.75, .55, 1.9, -10.25, -9.75, WHITE, 0, 'stone'); box(-8.7, -7.3, 1.9, 2.1, -10.7, -9.3, WHITE, 0, 'stone'); for (const [a, b] of [[-.6, 0], [.6, 0], [0, .6], [0, -.6]]) box(-8 + a - .04, -8 + a + .04, .57, 1.9, -10 + b - .04, -10 + b + .04, 0xcdf3fb, 1, 'none');
    box(-31, -11, 0, 2.4, -30, -23, 0xd8c9ac, 0, 'tile'); K.stair(-34.04, -26, '+x', 3, 0, 2.4, 0xe9dec6, 'concrete'); K.stair(-7.96, -26, '-x', 3, 0, 2.4, 0xe9dec6, 'concrete'); box(-31, -11, 2.4, 3.3, -23.3, -23, WHITE, 0, 'plaster');
    for (const x of [-28, -23.6, -19.2, -14.8]) { box(x - .15, x + .15, 2.4, 5, -23.8, -23.5, WHITE, 0, 'plaster'); box(x - .15, x + .15, 2.4, 5, -28.4, -28.1, WHITE, 0, 'plaster'); box(x - .1, x + .1, 5, 5.15, -28.6, -23.3, 0x8a6240, 1, 'wood'); } for (let z = -28.4; z < -23.4; z += .8) box(-28.4, -14.4, 5.15, 5.25, z, z + .12, 0x8a6240, 1, 'wood'); for (let i = 0; i < 16; i++) box(-28 + i * .85, -27.5 + i * .85, 4.7 + (i % 3) * .1, 5.3, -23.9 + (i % 4) * .2, -23.4 + (i % 4) * .2, i % 3 ? 0xd64f9a : 0x4d8a3e, 1, 'grass'); for (const x of [-26, -17]) p('bench', x, -28.6, 0, 2.4); p('table', -21.4, -26, 0, 2.4); p('chair', -21.4, -27, 0, 2.4); p('chair', -21.4, -25, 2, 2.4);
    // north-east: pottery and funicular
    K.house(11, 21, -19, -7, 4.4, { c: 0xe99f7c, fc: 0xb98a68, fk: 'tile', rc: TERRA, shut: 0x3f8f86, trim: WHITE, doors: [['s', 16, 2.4], ['w', -14, 2], ['n', 19, 1.8]], wins: [['s', 12.8, 1.5], ['s', 19.2, 1.5]] }); K.sign('POTTERY', 's', -7, 16, 3.3, .14, WHITE, 0x2f716a);
    const pot = (x, y, z, s, c) => { box(x - .18 * s, x + .18 * s, y, y + .15 * s, z - .18 * s, z + .18 * s, c, 1, 'none'); box(x - .28 * s, x + .28 * s, y + .15 * s, y + .55 * s, z - .28 * s, z + .28 * s, c, 1, 'none'); box(x - .15 * s, x + .15 * s, y + .55 * s, y + .75 * s, z - .15 * s, z + .15 * s, c, 1, 'none'); };
    box(12, 20.4, .13, .95, -18.5, -17.7, 0x8a6240, 0, 'wood'); for (let i = 0; i < 7; i++) if (i < 6) pot(12.6 + i * 1.05, .95, -18.1, .8, [TERRA, BLUE, WHITE, 0x3f8f86][i % 4]); box(16.8, 17.8, .13, .85, -13.9, -12.9, 0x6b5648, 0, 'wood'); pot(17.3, .85, -13.4, .8, 0xc58a68); p('barrel', 11.9, -9.2, 0, .13); p('shelf', 20.4, -14, 3, .13); p('bucket', 18.3, -14.4, 0, .13); for (const [x, z, s] of [[10.4, -7.6, 1.3], [21.7, -7.6, 1.1], [10.3, -18, 1.2]]) pot(x, 0, z, s, TERRA);
    K.house(25, 36, -20, -7, 5, { c: 0x4f9087, k: 'panel', fc: 0xb4b0a4, fk: 'tile', rc: 0x2f5f5a, rk: 'metal', trim: 0xf5cf6b, doors: [['s', 30.5, 3, 3], ['w', -10, 2]], wins: [['s', 27, 1.8], ['s', 34, 1.8], ['e', -12, 3]] }); K.sign('FUNICULAR', 's', -7, 30.5, 3.6, .17, WHITE, 0x2f5f5a);
    box(32, 35.4, .4, 2.9, -19, -14.6, 0xe0503d, 0, 'metal'); for (let i = 0; i < 3; i++) box(31.96, 32, 1.4, 2.4, -18.7 + i * 1.4, -17.6 + i * 1.4, 0xbfe3ee, 1, 'none'); box(32.3, 35.1, 1.4, 2.4, -14.6, -14.55, 0xbfe3ee, 1, 'none'); for (const x of [32.4, 34.8]) box(x, x + .15, .13, .3, -19.6, -12.6, 0x5c6266, 0, 'metal'); box(33.6, 33.8, 2.9, 4.8, -17, -16.8, 0x333333, 1); p('counter', 28.6, -14.4, 0, .13); p('computer', 28.6, -14.4, 0, 1.04); p('bench', 26, -17.4, 1, .13); p('vending', 25.9, -13.4, 1, .13); p('bin', 35, -8, 0, .13);
    // the track climbing the mountain
    for (let i = 0; i < 9; i++) { const y = 2 + i * 1.5, z = -30 - i * 1.6; box(32.2, 35.2, y, y + .5, z - 1.6, z, 0x6b5648, 1, 'wood'); for (const x of [32.5, 34.7]) box(x, x + .15, y + .5, y + .65, z - 1.6, z, 0xaab4ba, 1, 'metal'); }
    // south-west: taverna, gallery
    K.house(-36, -24, 7, 17, 4.2, { c: 0x5a9ac4, fc: 0xe0cfa8, fk: 'tile', rc: WHITE, rk: 'plaster', trim: WHITE, doors: [['n', -30, 2.4], ['s', -27, 2], ['e', 14.6, 1.8]], wins: [['n', -33.8, 1.8], ['n', -26.2, 1.6], ['s', -32, 3]] }); K.sign('TAVERNA', 'n', 7, -30, 3.2, .14, WHITE, BLUE); K.awning(-35.6, -24.4, 7, -1, BLUE, 2.98);
    box(-33.4, -28.6, .13, 1.1, 14.4, 15.1, 0x8a6240, 0, 'wood'); box(-33.5, -28.5, 1.1, 1.18, 14.3, 15.2, WHITE, 0, 'stone'); for (let i = 0; i < 4; i++) box(-33 + i * .7, -32.6 + i * .7, 1.18, 1.3, 14.5, 14.9, [0x6f8a3a, 0x3f3a4a, 0xe0503d, 0xf5cf6b][i], 1, 'none'); p('table', -34, 10, 0, .13); p('chair', -34, 10.9, 2, .13); p('table', -25.6, 10.6, 1, .13); p('chair', -26.6, 10.6, 1, .13); p('fridge', -35.3, 16.2, 1, .13); for (const x of [-34, -30]) { p('umbrella', x, 20, 0); p('chair', x, 19, 0); p('chair', x, 21, 2); }
    K.house(-20, -9, 7, 17, 4.6, { c: WHITE, fc: 0xcfc6b8, fk: 'wood', rc: 0xe8b04a, trim: 0xd64f9a, doors: [['n', -14.5, 2.4], ['s', -12, 2], ['w', 12, 2]], wins: [['n', -18, 1.8], ['n', -11, 1.8], ['e', 12, 3]] }); K.sign('GALLERY', 'n', 7, -14.5, 3.4, .15, 0xd64f9a, WHITE);
    for (const [x, c, d] of [[-18.4, 0xe0503d, 0xf5cf6b], [-16.4, BLUE, WHITE], [-14.4, 0x3f8f86, 0xd64f9a]]) { box(x - .75, x + .75, 1.1, 2.5, 16.62, 16.7, 0x5a3a24, 1, 'wood'); box(x - .65, x + .65, 1.2, 2.4, 16.58, 16.62, c, 1, 'none'); box(x - .3, x + .2, 1.5, 2, 16.55, 16.58, d, 1, 'none'); } box(-15.2, -13.8, .13, 1, 11.6, 13, 0xb8ad9d, 0, 'stone'); box(-14.8, -14.2, 1, 2.1, 12, 12.6, 0xd8a83e, 0, 'metal'); box(-14.65, -13.9, 2.1, 2.5, 12.1, 12.5, 0xd8a83e, 1, 'metal'); p('bench', -17.4, 13, 1, .13); p('bench', -10.4, 14.4, 3, .13);
    // south-east: wine cellar hideout, observatory, lighthouse
    K.house(10, 23, 7, 18, 4, { c: 0xb8a48a, k: 'stone', fc: 0x7a5c48, fk: 'dirt', rc: 0x6b7d4a, rk: 'grass', trim: 0x5a3a24, shutDoors: [['n', 13, 2], ['e', 15, 2], ['s', 18, 2]] }); K.sign('CELLAR', 'n', 7, 18.4, 2.95, .14, 0x5a3a24, 0xe8d3a4); box(10.4, 22.6, 4.76, 4.9, 7.4, 17.6, 0x6f9150, 1, 'grass');
    for (const [a, b, c, d] of [[10.4, 14.2, 7.4, 8.2], [18.8, 22.6, 7.4, 8.2], [10.4, 14.2, 16.8, 17.6], [18.8, 22.6, 16.8, 17.6]]) { box(a, b, .13, 2.5, c, d, 0x6b4a33, 0, 'wood'); for (let x = a + .1; x < b - .5; x += .72) for (const y of [.35, 1.05, 1.75]) for (const z of [c - .04, d]) box(x, x + .55, y, y + .55, z, z + .04, 0xa8703f, 1, 'wood'); } p('barrel', 10.9, 15.6, 0, .13); p('barrel', 22.2, 15.6, 0, .13); p('candelabra', 10.8, 9.6, 1, .13);
    K.house(27, 36, 7, 17, 4.8, { c: WHITE, fc: 0x3f4f75, fk: 'carpet', rc: 0x6e7fa8, trim: 0x3f4f75, doors: [['n', 31.5, 2.4], ['w', 14.4, 2], ['s', 34, 2]], wins: [['e', 12, 2.4], ['n', 28.6, 1.2]] }); K.sign('STARS', 'n', 7, 31.5, 3.4, .18, 0x3f4f75, 0xf5e6a0);
    for (let i = 0; i < 7; i++) { const r = [3.6, 3.6, 3.4, 3, 2.4, 1.6, .7][i]; box(31.5 - r, 31.5 + r, 5.05 + i * .55, 5.6 + i * .55, 12 - r, 12 + r, i ? 0x8fa3cf : WHITE, 0, 'metal'); } box(31.1, 31.9, 5.8, 8.4, 8.3, 9.4, 0x26304d, 1, 'none');
    box(30.6, 32.4, .13, .9, 14.4, 15.8, 0x3f4f75, 0, 'metal'); box(31.3, 31.7, .9, 1.6, 14.9, 15.3, 0xd8a83e, 0, 'metal'); for (let i = 0; i < 4; i++) box(31.25, 31.75, 1.5 + i * .28, 1.95 + i * .28, 15 - i * .3, 15.5 - i * .3, i === 3 ? 0xbfe3ee : 0xd8a83e, 1, 'metal'); p('globe', 28.2, 11, 0, .13); p('bookshelf', 28.5, 16.4, 2, .13); p('desk', 35.2, 9.6, 1, .13); for (let i = 0; i < 14; i++) box(27.3, 27.34, 2.7 + (i * 7 % 5) * .3, 2.78 + (i * 7 % 5) * .3, 7.8 + i * .6, 7.88 + i * .6, 0xfff4cf, 1, 'none');
    for (let i = 0; i < 6; i++) { const r = 1.9 - i * .17; box(33.5 - r, 33.5 + r, i * 1.7, (i + 1) * 1.7, 21.6 - r, 21.6 + r, i % 2 ? BLUE : WHITE, 0, 'plaster'); } box(32.1, 34.9, 10.2, 10.4, 20.2, 23, 0x333c44, 0, 'metal'); box(32.8, 34.2, 10.4, 11.6, 20.9, 22.3, 0xfff3b0, 1, 'none'); box(32.4, 34.6, 11.6, 12, 20.5, 22.7, BLUE, 1, 'metal');
    // viewpoints, planting, street life
    box(20.7, 20.8, 0, 1.2, 26.6, 26.7, 0x5c6266, 0, 'metal'); box(20.45, 21.05, 1.2, 1.55, 26.3, 27, 0x5c6266, 0, 'metal'); box(20.5, 20.7, 1.25, 1.5, 26.2, 26.3, 0x20242a, 1, 'none'); box(20.8, 21, 1.25, 1.5, 26.2, 26.3, 0x20242a, 1, 'none');
    for (const [x, z] of [[-16.6, 24.9], [-15.4, 24.9], [-16, 25.5]]) box(x - .04, x + .04, 0, 1.9, z - .04, z + .04, 0x8a6240, 0, 'wood'); box(-16.7, -15.3, .9, 1.9, 24.8, 24.86, WHITE, 1, 'none'); box(-16.6, -15.4, 1, 1.4, 24.76, 24.8, BLUE, 1, 'none'); box(-16.6, -15.4, 1.4, 1.8, 24.76, 24.8, 0xf5cf9b, 1, 'none'); p('bucket', -14.6, 24.6, 0);
    K.planter(-11.2, -9.6, 24.6, 25.6, 0xd8c9ac, 0xd64f9a); K.planter(8, 9.4, 25, 26, 0xd8c9ac, 0xd64f9a); K.planter(28.2, 30, 24.6, 25.4, 0xd8c9ac); K.planter(-25.4, -23, -8.6, -7.6, 0xd8c9ac, 0xd64f9a); K.planter(6, 7.4, 8, 10.4, 0xd8c9ac); K.planter(5.4, 6.6, -21, -18.6, 0xd8c9ac, 0xd64f9a); K.planter(-23.4, -22.4, 8, 10.4, 0xd8c9ac);
    for (const x of [-34, -20, -10, 10, 21, 34]) K.post(x, x % 4 ? 5.6 : -5.6, 0x2f4f6b); for (const [x, z, q] of [[-7, 25.6, 2], [6, 25.8, 2], [24.6, 25.8, 2], [-20, 25.8, 2], [-6.2, -17.4, 1], [6, -9, 1]]) p('bench', x, z, q); p('car', -12, 2.6, 1); p('car', 14, -2.6, 1); p('mailbox', 9, 5.6, 0, .12); p('bin', -7, 5.5, 0, .12); p('crate', 23.5, -23, 0); p('crate', 24.4, -23, 1); p('barrel', 12, -22.6, 0); p('hydrant', 22, 5.6, 0, .12); p('wheelbarrow', 28, -23, 0); p('rock', 16, -28.6, 0); p('rock', 7, -28, 0);
    box(6.2, 8.8, 0, 2.6, 12, 14.4, BLUE, 0, 'wood'); box(6, 9, 2.6, 2.8, 11.8, 14.6, WHITE, 0, 'wood'); K.sign('GUARD', 'n', 12, 7.5, 1.9, .09, WHITE, BLUE);
    K.boat(-20, 60, 6, 2.4, LOW - .1, WHITE); K.boat(26, 48, 5, 2, LOW - .1, 0xe0503d); K.boat(4, 86, 8, 3, LOW - .1, WHITE); for (let i = 0; i < 34; i++) { const x = -90 + K.r() * 180, z = 38 + K.r() * 110; box(x, x + 3 + K.r() * 4, LOW, LOW + .08, z, z + .3, 0xa9dcea, 1, 'none'); }
    const T = K.task;
    T('white', 'Light a candle', 'Chapel', -31, -15.4); T('white', 'Shape the dough', 'Bakery', -17, -13.4); T('white', 'Make a wish', 'Fountain square', -8, -7.6); T('white', 'Throw a pot', 'Pottery', 15.8, -13.4); T('white', 'Punch a ticket', 'Funicular', 30.4, -13.4);
    T('white', 'Track a comet', 'Observatory', 31.5, 12.6); T('white', 'Use the binoculars', 'East lookout', 20.7, 25.2); T('white', 'Paint the horizon', 'West lookout', -16, 23.8); T('white', 'Sample the olives', 'Taverna', -31, 13.3);
    T('red', 'Ring the storm bells', 'Chapel court', -24, -16, 'w', 'crowd'); T('red', 'Cut the cable power', 'Funicular yard', 30, -23.6, 'n', 'blackout'); T('red', 'Forge a release', 'Guard booth', 7.5, 15.8, 'n', 'jail');
    T('purple', 'Stow the contraband', 'Lighthouse', 30, 21.6, 'e');
    const hideout = K.hideout({ x: 16.5, z: 12.5, w: 13, d: 11 }, [['Smuggler tunnel', 'Taverna terrace', -36, 23.6, 'w', [-33.4, 23.6]], ['Cistern door', 'Fountain square', -8.5, -18.5, 'n', [-9.6, -16]], ['Clay chute', 'Pottery yard', 14, -26, 'n', [14, -23]]], 'Mix up your look');
    return K.finish({
      title: 'Cliffside', bounds: [-37.5, 37.5, -30, 27.4],
      spawns: [[-34, -5], [-27, -5], [-12, -5], [-6, 0], [6, 0], [10, -5], [22, -5], [36, -5], [-22, 5], [-8, 5], [12, 5], [25, 5], [36, 5], [-22, 20], [-10, 20], [8, 20], [16, 21], [26, 21], [-24, -21], [-10, -21], [8, -22], [18, -22], [34, -23]],
      gw: { hideout, paths: [[-31, -5], [-31, -15.4], [-31, -5], [-17, -5], [-17, -13.4], [-17, -5], [-8, -5], [-8, -7.6], [-10.6, -8], [-10.6, -14], [8, -14], [8, -5], [16, -5], [15.8, -13.4], [16, -5], [30.4, -5], [30.4, -13.4], [30.4, -5], [24, -5], [24, 5], [31.5, 5], [31.5, 12.6], [31.5, 5], [25, 5], [25, 21.8], [20.7, 25.2], [16, 21.8], [-8, 21.8], [-16, 23.8], [-22, 21.8], [-22, 5], [-31, 5], [-31, 13.3], [-31, 5], [-24, 5], [-24, -5]] },
      theme: { bg: 0x9fd6f2, sky: [0x2674c4, 0xdff3ff, 0x7fc0dc], clouds: 1, fog: [0xcfeaf6, 90, 290], hemi: [0xffffff, 0xb7a68e, .82], sun: [0xfff1d2, .78, [16, 22, 18]], floor: 'stone', leaf: 0x6f9150 },
    });
  }
  const NEW = { gwbeach, gwredux, gwwest, gwcliff, bakery, switchyard:()=>arena(0),court:()=>arena(1),gym:()=>arena(2), mall, school, depot, ship, castle,
    scrapyard: () => bin('Scrapworks', false, 8, 18), crusher: () => bin('Midnight Transfer', true, 10, 14) };
  Object.assign(LM.MAPS = LM.MAPS || {}, NEW);
  LM.MAP_MODES = LM.MAP_MODES || {};
  const add = (mode, keys) => { LM.MAP_MODES[mode] = LM.MAP_MODES[mode] || []; for (const k of keys) if (!LM.MAP_MODES[mode].includes(k)) LM.MAP_MODES[mode].push(k); };
  add('dodge',['bakery']);
  add('trash', ['scrapyard','crusher']);
  add('ph', ['school']); add('mur', ['mall', 'school']); add('bomb', ['switchyard','court','gym']); add('mur', ['ship', 'depot', 'castle']);
  LM.MAP_TITLES = Object.assign(LM.MAP_TITLES || {}, { gwbeach:'Classic Beach', gwredux:'Beach Redux', gwwest:'Classic Wild West', gwcliff:'Cliffside', bakery:'Pastry Park', switchyard:'Switchyard',court:'Sunken Court',gym:'Skyline Gym', scrapyard: 'Scrapworks', crusher: 'Midnight Transfer', mall: 'Cloverleaf Mall', school: 'Pinecrest School', depot: 'Lantern Cross Station', ship: 'The Marigold', castle: 'Duskmere Castle' });
})();
