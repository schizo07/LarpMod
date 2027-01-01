// Worst Neighbours Ever physics: a street of separate floating lots, a house on each, and the people living there.
// Built from Chaos Jenga's pieces: the same Rapier blocks that crack and then snap, the same walking capsule and the
// same ammunition. No three.js and no page APIs, so the same file runs in a page and in Node. Fixed 1/60 s steps.
//
// A lot ("plate" below) is one body with everything that has ever happened to it on its record: surface, size, height,
// spin, rocking, a hole, a hill. Records only grow, so events stack without knowing about each other, and a lot's pose
// is a function of its record and the time (N.poseAt). Every page can therefore draw it and walk on it without being
// sent where it is.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const J = LM.Jenga, N = LM.Hood = LM.Hood || {};
  const DT = N.DT = J.DT, clamp = J.clamp, rot = J.rot, R2 = Math.SQRT1_2;

  // ---------- sizes, in metres. Lawns start at y = 0. ----------
  const S = N.S = {
    half: 5, slab: 2, pitch: 12.8,      // a lot is 10 m square and 2 m thick, with 2.8 m of nothing to the next one
    A: 3, LH: .75, T: .6, door: .7,     // a house: half width to the wall centre, log height, log thickness, half the door
    back: 1.4,                          // how far the house sits back from the lawn's middle
    killY: -16, isle: { x: 0, y: 10, z: -52, r: 6 },   // below killY you are out; the Motel is where you wait
    duel: { x: 0, y: 34, z: 0, r: 5.5 },               // the roof terrace two people settle things on
    hill: { hh: 2, r: 3.7 }, tile: 1.35,
    maxProps: 16, propLife: 12,
    blow: { reach: 8.5, cos: .8, a: 30 },
    MAX: 12,
  };

  // The neighbourhoods, each with its own physics (borrowed from the Jenga worlds). The last six stand in the old Deathrun worlds.
  N.WORLDS = {
    hmaple: Object.assign({}, J.WORLDS.jclassic, { title: 'Maple Rise', slip: .6, note: 'A tidy street with a long way down' }),
    hcrater: Object.assign({}, J.WORLDS.jmoon, { title: 'Crater Close', note: 'Low gravity. Everything floats further' }),
    hfrost: Object.assign({}, J.WORLDS.jwinter, { title: 'Frostbite Grove', slip: .45, foot: 20, note: 'Icy lawns. Hard to stop at the edge' }),
    hmelt: Object.assign({}, J.WORLDS.jclassic, { title: 'Cinder Row', g: 13.5, slip: .6, note: 'Hot air rises, and so do you. Longer jumps' }),
    hneon: Object.assign({}, J.WORLDS.jclassic, { title: 'Neon Heights', slip: .5, foot: 30, note: 'Rooftops in the rain. A little slippery' }),
    hquay: Object.assign({}, J.WORLDS.jclassic, { title: 'Breakwater Quay', slip: .6, note: 'Dry decks on tall legs over cold water' }),
    htemple: Object.assign({}, J.WORLDS.jclassic, { title: 'Temple Terrace', slip: .65, note: 'Old stones, good grip' }),
    hclock: Object.assign({}, J.WORLDS.jclassic, { title: 'Belfry Close', slip: .6, note: 'Everybody lives on top of a clock tower' }),
    hmesa: Object.assign({}, J.WORLDS.jclassic, { title: 'Red Mesa Halt', slip: .55, foot: 44, note: 'Loose sand. Give yourself room to stop' }),
  };
  for (const k in N.WORLDS) N.WORLDS[k].killY = S.killY;
  N.MAPS = Object.keys(N.WORLDS);

  // Block kinds: half sizes x, y, z and mass. A block's state packs flags, kind and plot:
  //   bit 0 cracked, bit 1 half a block, bits 2-4 kind, bits 5-8 the plot it was built on
  const KIND = N.KIND = [
    [3.3, .375, .3, 140],    // 0 long log
    [2.7, .375, .3, 115],    // 1 short log
    [1.3, .375, .3, 55],     // 2 beside the door, long layer
    [1.0, .375, .3, 45],     // 3 beside the door, short layer
    [3.75, .15, 1.2, 80],    // 4 roof plank
    [.35, .6, .35, 70],      // 5 chimney
    [.6, .55, .6, 90],       // 6 a crate, to climb on the roof
    [.28, 1.35, .28, 90],    // 7 a porch post
  ];
  const HALF = N.HALF = 2;
  N.kind = st => st >> 2 & 7;
  N.plotOf = st => st >> 5 & 15;
  N.st = (kind, plot) => kind << 2 | plot << 5;
  N.ext = st => { const k = KIND[st >> 2 & 7] || KIND[0]; return [(st & HALF ? k[0] / 2 : k[0]) - .02, k[1], k[2] - .02]; };

  // The ammunition: Chaos Jenga's props, plus a few things from people's garages. Same collider format as J.PROPS.
  const b = (hx, hy, hz, x = 0, y = 0, z = 0) => ['b', hx, hy, hz, x, y, z], s = (r, x = 0, y = 0, z = 0) => ['s', r, x, y, z], c = (hh, r, x = 0, y = 0, z = 0, ax = 'y') => ['c', hh, r, x, y, z, ax];
  N.PROPS = J.PROPS.concat([
    { id: 'parcel', n: 'Parcel', m: 30, v: 14, cool: 1, size: [.45, .35, .45], parts: [b(.45, .35, .45)], tip: 'Ticking' },
    { id: 'sofa', n: 'Sofa', m: 260, v: 20, cool: 1, size: [1.2, .55, .5], parts: [b(1.2, .3, .5, 0, -.25), b(1.2, .35, .14, 0, .3, .36)], tip: 'Comfy' },
    { id: 'flamingo', n: 'Lawn flamingo', m: 25, v: 20, cool: 1, bounce: .5, size: [.35, .7, .25], parts: [s(.3, 0, .2), c(.35, .05, 0, -.35)], tip: 'Pink' },
    { id: 'bin', n: 'Wheelie bin', m: 90, v: 20, cool: 1, size: [.4, .6, .45], parts: [b(.4, .6, .45)], tip: 'Smells' },
  ]);
  N.PROP = {}; N.PROPS.forEach((d, i) => { N.PROP[d.id] = i; });
  N.SALE = ['fridge', 'duck', 'pickle', 'toast', 'gnome', 'ned', 'sofa', 'flamingo', 'bin', 'sofa', 'flamingo', 'bin', 'bowl'].map(k => N.PROP[k]);
  N.CRANE = ['bowl', 'fridge', 'car'].map(k => N.PROP[k]);   // what a demolition permit allows

  // Sounds and effects that travel with a snapshot.
  N.CUES = ['wood', 'crack', 'break', 'launch', 'bonk', 'metal', 'quack', 'rumble', 'swing', 'zap', 'boom', 'thump', 'wind', 'creak', 'blow', 'pick',
    'boing', 'splash', 'freeze', 'sizzle', 'tick', 'beep', 'siren', 'throw', 'eat', 'shield', 'slip', 'grow', 'shrink', 'swap', 'spawn', 'blast', 'reel', 'cough', 'good', 'bad', 'rocket', 'grind', 'flash', 'shot', 'thunder'];

  // ---------- the rounds: one is rolled each time ----------
  // every: seconds between events at the start and at the end of a round. many: how many at once.
  N.GAMES = [
    { k: 'quiet', n: 'Quiet Street', say: 'A lot each. What could go wrong?', every: [6.5, 3.4] },
    { k: 'rush', n: 'Rush Hour', say: 'Events come twice as fast', every: [3.2, 1.7] },
    { k: 'pile', n: 'Everything at Once', say: 'Two to four events at a time', every: [7.5, 5], many: [2, 4] },
    { k: 'terrace', n: 'Terraced Housing', say: 'Lots in a row. When the owner goes, the lot goes', every: [6.5, 3.6] },
    { k: 'hill', n: 'Up the Hill', say: 'Every lot is higher than the last', every: [6.5, 3.4] },
    { k: 'scatter', n: 'Bad Planning', say: 'No two lots line up', every: [6, 3.2] },
    { k: 'share', n: 'House Share', say: 'Two big lots. Everybody shares', every: [5.5, 3] },
    { k: 'volcano', n: 'Volcano Views', say: 'The lava climbs with every knockout', every: [7, 4] },
    { k: 'sweeper', n: 'Street Sweeper', say: 'Jump the bar. It speeds up with every knockout', every: [8, 4.5] },
    { k: 'paving', n: 'Loose Paving', say: 'One step cracks a slab. The next one drops it', every: [8, 5] },
    { k: 'bridge', n: 'Toll Bridges', say: 'Too far to jump. Planks join the lots, while they last', every: [6.5, 3.6] },
    { k: 'chain', n: 'Stepping Stones', say: 'Lots a long way apart, with one small rock between each', every: [6.5, 3.6] },
    { k: 'allot', n: 'Allotments', say: 'Plenty of lots, half the size. Nobody built a house', every: [5.5, 2.9] },
    { k: 'ring', n: 'Roundabout', say: 'The street goes round the green, and never stops', every: [6.5, 3.6] },
    { k: 'plain', n: 'Flood Plain', say: 'The river comes up twice a minute. Know where your roof is', every: [7, 4] },
    { k: 'party', n: 'Block Party', say: 'Everybody starts with gear, and more keeps coming', every: [6.5, 3.6] },
    { k: 'evict', n: 'Eviction Day', say: 'Every few seconds the bank takes another lot', every: [7, 4.2] },
  ];
  N.GAME = {}; N.GAMES.forEach(g => { N.GAME[g.k] = g; });
  N.RULES = {
    nojump: 'No jumping on the lawns', move: 'Keep moving. No loitering', nosprint: 'No running in the neighbourhood',
    indoors: 'Curfew: everybody indoors',
  };
  // Where a twister is: it crosses from one side to the other with a wobble. e: [r, sx, sz, ex, ez, wobble]
  N.twisterAt = (d, k) => { k = clamp(k, 0, 1); const sx = d[1], sz = d[2], ex = d[3], ez = d[4], L = Math.hypot(ex - sx, ez - sz) || 1, w = Math.sin(k * Math.PI * 2.2) * d[5]; return [sx + (ex - sx) * k - (ez - sz) / L * w, sz + (ez - sz) * k + (ex - sx) / L * w]; };

  // ---------- the neighbourhood ----------
  // More lots than people, so there is always somewhere to jump to. Doors face the middle row.
  N.grid = n => n <= 2 ? [2, 2] : n <= 4 ? [3, 2] : n <= 7 ? [3, 3] : [4, 3];
  const paired = (c, r) => (c - 1) * r + (r - 1) * c;   // neighbours side by side in a grid
  N.count = (gm, n) => { if (gm === 'share') return 2; if (gm === 'ring') return 8; if (gm === 'allot') { const g = N.beds(n); return g[0] * g[1]; } if (gm === 'chain') { const g = N.grid(n); return g[0] * g[1] + paired(g[0], g[1]); } if (gm === 'sweeper') return 1; if (gm === 'paving') { const k = N.tiles(n); return k * k * 3; } if (gm === 'terrace') return n <= 6 ? Math.max(4, n) : n + n % 2; if (gm === 'hill') return Math.max(5, n); const g = N.grid(n); return g[0] * g[1]; };
  N.beds = n => n <= 4 ? [4, 2] : n <= 7 ? [4, 3] : n <= 10 ? [5, 3] : [5, 4];   // allotments
  N.tiles = n => clamp(5 + Math.ceil(n / 3), 6, 8);   // slabs along one side of each of the three floors
  // gm: which round it is. n: how many people it is for. seed: house styles and crooked lots. own: player id per lot.
  N.layout = function (gm, n, seed, own) {
    const G = N.GAME[gm] || N.GAMES[0], r = J.rng((seed | 0) + 7), plots = [], P = S.pitch, count = N.count(G.k, n);
    const add = (x, y, z, h, face, homes) => plots.push({ i: plots.length, x, y, z, h, face, homes: homes || [[x, z - face * S.back]], style: Math.floor(r() * 3), turn: r() });
    if (G.k === 'share') for (const s of [-1, 1]) add(s * 10.7, 0, 0, 9.2, 1, [[s * 10.7 - 4.6, -2], [s * 10.7 + 4.6, -2]]);
    else if (G.k === 'sweeper') add(0, 0, 0, 13, 1, []);
    else if (G.k === 'paving') { const k = N.tiles(n), w = S.tile * 2 + .04; for (let y = 0; y < 3; y++) for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) add((i - (k - 1) / 2) * w, y * -6, (j - (k - 1) / 2) * w, S.tile, 1, []); }
    else if (G.k === 'ring') {
      add(0, 0, 0, 4.9, 1); const R = 11.8;
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; add(Math.cos(a) * R, 0, Math.sin(a) * R, 3.5, 1, []); plots[i + 1].orb = [R, a, .085]; }
    } else if (G.k === 'allot') { const [cols, rows] = N.beds(n), w = 7.9; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) add((i - (cols - 1) / 2) * w, (r() - .5) * .7, (j - (rows - 1) / 2) * w, 2.85, j * 2 < rows - 1 ? 1 : -1, []); }
    else if (G.k === 'bridge' || G.k === 'chain') {
      const [cols, rows] = N.grid(n), w = G.k === 'bridge' ? 15.7 : 17.4, at = (i, j) => [(i - (cols - 1) / 2) * w, (j - (rows - 1) / 2) * w], mid = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const [x, z] = at(i, j); add(x, 0, z, S.half, j * 2 < rows - 1 ? 1 : -1); if (i) mid.push([x - w / 2, z, j * cols + i - 1, j * cols + i, 0]); if (j) mid.push([x, z - w / 2, (j - 1) * cols + i, j * cols + i, 1]); }
      if (G.k === 'chain') for (const [x, z] of mid) add(x + (r() - .5) * 1.2, (r() - .5) * .5, z + (r() - .5) * 1.2, 1.25, 1, []);
      else plots.spans = mid.map(([x, z, a, b, t]) => ({ a, b, x, z: t ? z : z + plots[a].face * .08, t, off: t ? 4.55 : 2.68 }));   // two planks each, clear of the houses and crates
    }
    else if (G.k === 'hill') { const R = P / 2 / Math.sin(Math.PI / count) + .1; for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2, z = Math.sin(a) * R; add(Math.cos(a) * R, i * .95, z, S.half, z > 0 ? -1 : 1); } }
    else {
      const [cols, rows] = G.k === 'terrace' ? count > 6 ? [count / 2, 2] : [count, 1] : N.grid(n), odd = G.k === 'scatter';
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const x = (i - (cols - 1) / 2) * P, z = (j - (rows - 1) / 2) * P, q = odd ? [(r() - .5) * 1.1, (r() - .5) * 1.7, (r() - .5) * 1.1, S.half + (r() - .5) * .5] : [0, 0, 0, S.half];
        add(x + q[0], q[1], z + q[2], q[3], j * 2 < rows - 1 ? 1 : -1);
      }
    }
    let hx = 0, hz = 0; for (const p of plots) { p.home = p.homes[0] || null; hx = Math.max(hx, Math.abs(p.x) + p.h); hz = Math.max(hz, Math.abs(p.z) + p.h); }
    const L = { gm: G.k, n, seed: seed | 0, kind: G.k === 'paving' ? 'tiles' : G.k === 'sweeper' ? 'disc' : 'lots', plots, hx, hz, own: own || plots.map(() => ''), spans: plots.spans || [] }; delete plots.spans;
    L.crane = { x: 0, y: 15, z: L.hz + 7.5 }; L.crane.eye = [0, L.crane.y + .45, L.crane.z - 1.5];   // the crane's cab looks along -z
    return L;
  };
  // hl: { gm, n, seed, own }. Everything else about the street follows from it.
  N.layoutOf = hl => hl && N.GAME[hl.gm] && hl.n >= 1 && hl.n <= S.MAX && Array.isArray(hl.own) && (N.GAME[hl.gm].k === 'paving' || hl.own.length === N.count(hl.gm, hl.n)) ? N.layout(hl.gm, hl.n, hl.seed, N.count(hl.gm, hl.n) === hl.own.length ? hl.own.map(v => typeof v === 'string' ? v : '') : null) : null;

  // One house: [kind, x, y, z, turned, plot]. Log-cabin style: even layers have the front and back long and the sides
  // short, odd layers the other way round, so the corners interlock like a Jenga tower. The bottom layers leave a door.
  // Styles: a cabin with a chimney, a low bungalow, and an open porch on posts. Crates beside it lead up to the roof.
  // tall: a loft conversion. over: built the wrong way up.
  N.house = function (p, home, style, tall, over) {
    const out = [], [hx, hz] = home, f = p.face, A = S.A, H = S.LH, y0 = p.y, layers = tall ? 8 : style === 1 ? 3 : 4;
    let top;
    if (style === 2) {
      top = 2.7;
      for (const dz of [-2.4, 0, 2.4]) for (const sx of [-1, 1]) out.push([7, hx + sx * 3.1, y0 + 1.35, hz + dz, 0]);
      for (let l = 0; l < 2; l++) out.push([1, hx, y0 + (l + .5) * H, hz - f * 1.4, 0]);   // a low wall to hide behind
    } else {
      top = layers * H;
      for (let l = 0; l < layers; l++) {
        const y = y0 + (l + .5) * H, even = !(l % 2);
        out.push([even ? 0 : 1, hx, y, hz - f * A, 0]);                       // back
        for (const sx of [-1, 1]) out.push([even ? 1 : 0, hx + sx * A, y, hz, 1]);   // sides
        if (l < 3 || tall && l > 3 && l < 7) for (const sx of [-1, 1]) { const k = even ? 2 : 3, e = KIND[k][0]; out.push([k, hx + sx * (S.door + e), y, hz + f * A, 0]); }
        else out.push([1, hx, y, hz + f * A, 0]);                             // the lintel over the door
      }
    }
    for (const dz of [-1, 0, 1]) out.push([4, hx, y0 + top + .15, hz + dz * 2.4, 0]);
    if (style !== 2) out.push([5, hx - 1.8, y0 + top + .3 + .6, hz - f * 1.4, 0]);
    if (over) { const h = top + .3; for (let i = out.length - 1; i >= 0; i--) if (out[i][0] === 5) out.splice(i, 1); for (const k of out) k[2] = y0 + h - (k[2] - y0); out.sort((a, b) => a[2] - b[2]); return out; }
    const c = p.homes.length > 1 ? 0 : 1; if (c) for (const [z, y] of [[3.1, 0], [1.6, 0], [1.6, 1]]) out.push([6, hx + 4.3, y0 + .55 + y * 1.1, hz + f * (z - .8), 0]);
    return out;
  };
  // Every block a fresh round starts with: [id, state, x, y, z, qx, qy, qz, qw]. The same on every page.
  const TURN = [0, R2, 0, R2], FLAT = [0, 0, 0, 1];
  N.baseBlocks = function (L) {
    const out = [];
    for (const p of L.plots) p.homes.forEach((h, n) => { for (const [k, x, y, z, t] of N.house(p, h, (p.style + n) % 3)) out.push([out.length, N.st(k, p.i), x, y, z, ...(t ? TURN : FLAT)]); });
    for (const s of L.spans) for (const d of [-1, 1]) out.push([out.length, N.st(4, s.a), s.x + (s.t ? d * s.off : 0), L.plots[s.a].y + .15, s.z + (s.t ? 0 : d * s.off), ...(s.t ? TURN : FLAT)]);
    return out;
  };
  // Where the nth person on a lot starts, relative to its middle: the front lawn, a few steps from the door.
  N.lawn = (P, n) => { const a = n * 2.4 + .4, r = P.homes.length ? n ? .9 + n * .16 : 0 : P.h * .62; return P.homes.length ? [clamp(Math.cos(a) * r, -P.h + .8, P.h - .8), P.face * (P.h - 1.8) - (n ? Math.abs(Math.sin(a) * r) * P.face * .5 : 0)] : [Math.cos(a) * r, Math.sin(a) * r]; };

  // ---------- one lot's record ----------
  // st 0 there, 1 about to go, 2 falling, 3 gone (since t0, tipping towards ax). The rest is what events did to it:
  //   sf surface  y, h: [time, value, ...] keys for height (added to where it was built) and half size
  //   sp [since, speed] spinning  tl [since, axis, how far] rocking  ho [since, x, z, half] hole  mt since: a hill
  //   lg 1: low gravity  fl [since, axis]: rolling right over once  xt [which N.FIT, since, a number of its own]
  N.SURF = ['', 'ice', 'lava', 'bounce', 'glue', 'worn', 'slime', 'scorch'];
  N.fresh = i => ({ i, st: 0, t0: 0, ax: 0, sf: '', y: null, h: null, sp: null, tl: null, ho: null, mt: 0, lg: 0, fl: null, xt: null });
  const FIELDS = ['st', 't0', 'ax', 'sf', 'y', 'h', 'sp', 'tl', 'ho', 'mt', 'lg', 'fl', 'xt'], r2 = v => typeof v === 'number' ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(r2) : v;
  // Only what differs from a fresh lot is sent: [index, { field: value }], or [index, state, since] for a plain fall.
  N.packPlots = list => list.filter(q => FIELDS.some(k => q[k])).map(q => { const o = {}; for (const k of FIELDS) if (q[k]) o[k] = r2(q[k]); return [q.i, o]; });
  N.unpackPlots = (list, count) => {
    const out = Array.from({ length: count }, (_, i) => N.fresh(i)), num = a => Array.isArray(a) && a.length && a.every(v => typeof v === 'number' && isFinite(v)) ? a : null;
    for (const d of Array.isArray(list) ? list : []) {
      const q = Array.isArray(d) && out[d[0]], o = d && d[1]; if (!q || !o || typeof o !== 'object') continue;
      for (const k of ['st', 't0', 'ax', 'mt', 'lg']) q[k] = +o[k] || 0;
      for (const k of ['y', 'h', 'sp', 'tl', 'ho', 'fl', 'xt']) q[k] = num(o[k]);
      q.sf = N.SURF.includes(o.sf) ? o.sf : ''; if (q.xt && !N.FITS[q.xt[0]]) q.xt = null;
    }
    return out;
  };
  const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
  // The value of a list of [time, value] keys at t.
  N.keyAt = (k, t) => { if (t <= k[0]) return k[1]; for (let i = 2; i < k.length; i += 2) if (t < k[i]) return k[i - 1] + (k[i + 1] - k[i - 1]) * ease((t - k[i - 2]) / Math.max(.01, k[i] - k[i - 2])); return k[k.length - 1]; };
  const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const quatXZ = (rx, rz) => { const h = Math.hypot(rx, rz); if (h < 1e-6) return [0, 0, 0, 1]; const s = Math.sin(h / 2) / h; return [rx * s, 0, rz * s, Math.cos(h / 2)]; };
  N.quatXZ = quatXZ; N.mul = mul;
  const moves = (q, P) => !!(q.st >= 2 || q.y || q.h || q.sp || q.tl || q.ho || q.mt || q.fl || P && P.orb);
  // Where a lot is at time t: { x, y, z } of the middle of its lawn, its turn q, half size h, hole half ho, hill up 0-1.
  N.poseAt = function (P, q, t, g) {
    const o = { x: P.x, y: P.y, z: P.z, h: P.h, q: FLAT, ho: 0, mt: 0 };
    if (!q || !moves(q, P)) return o;
    if (q.h) o.h = N.keyAt(q.h, t);
    if (q.y) o.y += N.keyAt(q.y, t);
    if (q.ho) o.ho = q.ho[3] * ease((t - q.ho[0]) / 1.6);
    if (q.mt) o.mt = ease((t - q.mt) / 3.5);
    let rx = 0, rz = 0, yaw = 0;
    if (P.orb) { const a = P.orb[1] + P.orb[2] * t; o.x = Math.cos(a) * P.orb[0]; o.z = Math.sin(a) * P.orb[0]; yaw = -a; }   // going round the green
    if (q.fl) { const n = Math.PI * 2 * ease((t - q.fl[0]) / N.ROLL); rx += Math.cos(q.fl[1]) * n; rz += Math.sin(q.fl[1]) * n; }
    if (q.sp) { const a = Math.max(0, t - q.sp[0]); yaw += q.sp[1] * (a < 4 ? a * a / 8 : a - 2); }
    if (q.tl) { const a = Math.max(0, t - q.tl[0]), n = Math.sin(a * .75) * q.tl[2] * ease(a / 3); rx += Math.cos(q.tl[1]) * n; rz += Math.sin(q.tl[1]) * n; }
    if (q.st >= 2) { const a = Math.max(0, t - q.t0), n = Math.min(1.2, .22 * a * a); rx += Math.cos(q.ax) * n; rz += Math.sin(q.ax) * n; o.y -= .4 * g * a * a; }
    o.q = quatXZ(rx, rz); if (yaw) o.q = mul(o.q, [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)]);
    return o;
  };
  const inv = q => [-q[0], -q[1], -q[2], q[3]];
  // Between the world and a lot. y is the height above its lawn. Lots turn about a point one slab half below the lawn.
  N.toPlot = (o, x, y, z) => { if (o.q === FLAT) return [x - o.x, y - o.y, z - o.z]; const v = rot(inv(o.q), [x - o.x, y - o.y + S.slab / 2, z - o.z]); return [v[0], v[1] - S.slab / 2, v[2]]; };
  N.fromPlot = (o, x, y, z) => { if (o.q === FLAT) return [x + o.x, y + o.y, z + o.z]; const v = rot(o.q, [x, y + S.slab / 2, z]); return [v[0] + o.x, v[1] + o.y - S.slab / 2, v[2] + o.z]; };
  // The solid rectangles of a lawn: one, or four round a hole. [x, z, half x, half z]
  N.rects = (h, ho, hole) => {
    if (!(ho > .05) || !hole) return [[0, 0, h, h]];
    const x0 = clamp(hole[1] - ho, -h, h), x1 = clamp(hole[1] + ho, -h, h), z0 = clamp(hole[2] - ho, -h, h), z1 = clamp(hole[2] + ho, -h, h), out = [];
    const put = (a, b, c, d) => { if (b - a > .04 && d - c > .04) out.push([(a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2]); };
    put(-h, h, -h, z0); put(-h, h, z1, h); put(-h, x0, z0, z1); put(x1, h, z0, z1);
    return out;
  };
  // Is a spot (relative to the lot) over solid lawn, at least `edge` from any drop?
  N.onLawn = (q, o, x, z, edge) => { const e = edge || 0; if (Math.abs(x) > o.h - e || Math.abs(z) > o.h - e) return false; return !(q.ho && o.ho > .05 && Math.abs(x - q.ho[1]) < o.ho + e && Math.abs(z - q.ho[2]) < o.ho + e); };

  // How high the ground is at a spot on a lot: the lawn, or the hill on it.
  N.hillAt = (q, x, z) => q.mt && q.pose && q.pose.mt > .5 ? Math.max(0, S.hill.hh * 2 * (1 - Math.hypot(x, z) / S.hill.r)) : 0;

  // ---------- the sea ----------
  // Under the street there is nothing, until something rises. sea: [kind, time, height, time, height, ...]
  N.SEAS = { lava: { n: 'Lava', hurt: 24, every: .55, pop: 11 }, acid: { n: 'Drain water', hurt: 4, every: .5, pop: 0 }, tide: { n: 'The tide', hurt: 7, every: .5, pop: 0 } };
  N.seaAt = (sea, t) => sea && N.SEAS[sea[0]] ? N.keyAt(sea.slice(1), t) : -99;
  // ---------- the street sweeper: [angle, since, speed] ----------
  N.barAt = (b, t) => b[0] + b[2] * (t - b[1]);

  // ---------- things in the air: thrown along a fixed arc, so only the throw is sent ----------
  N.FLY = {
    rocket: { v: 27, g: .1, r: .25, life: 2.6 }, snow: { v: 24, g: .55, r: .22, life: 2 }, potion: { v: 19, g: .8, r: .25, life: 3 }, parcel: { v: 15, g: .9, r: .4, life: 3 }, coco: { v: 23, g: .75, r: .26, life: 2.4 }, coal: { v: 25, g: .5, r: .2, life: 2.2 },
  };
  // f: [id, kind, x, y, z, vx, vy, vz, since, by]
  N.flyAt = (f, t, G) => { const a = t - f[8], g = N.FLY[f[1]].g * G; return [f[2] + f[5] * a, f[3] + f[6] * a - g * a * a / 2, f[4] + f[7] * a]; };

  // ---------- the wire ----------
  // Blocks are 16 bytes: id, state, then position in cm and a turn. Only blocks that moved from where they were built
  // are sent, plus a mask of which built blocks are still there, so a quiet street costs a few dozen bytes.
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  const raw = t => { try { const s = atob(typeof t === 'string' ? t : ''), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; } catch (e) { return new Uint8Array(0); } };
  N.b64 = b64; N.raw = raw;
  const cm = v => clamp(Math.round(v * 100), -32767, 32767);
  function putXf(dv, o, k, i) {
    for (let j = 0; j < 3; j++) dv.setInt16(o + j * 2, cm(k[i + j]));
    const sg = k[i + 6] < 0 ? -1 : 1;
    for (let j = 0; j < 3; j++) dv.setInt16(o + 6 + j * 2, Math.round(clamp(k[i + 3 + j] * sg, -1, 1) * 32767));
  }
  function getXf(dv, o, out) {
    for (let j = 0; j < 3; j++) out.push(dv.getInt16(o + j * 2) / 100);
    const q = [0, 1, 2].map(j => dv.getInt16(o + 6 + j * 2) / 32767);
    out.push(...q, Math.sqrt(Math.max(0, 1 - q[0] * q[0] - q[1] * q[1] - q[2] * q[2])));
    return out;
  }
  const BODY = 16, SHOT = 17;
  N.packBlocks = list => { const u = new Uint8Array(list.length * BODY), dv = new DataView(u.buffer); list.forEach((k, i) => { dv.setUint16(i * BODY, k[0]); dv.setUint16(i * BODY + 2, k[1]); putXf(dv, i * BODY + 4, k, 2); }); return b64(u); };
  N.unpackBlocks = t => { const u = raw(t), dv = new DataView(u.buffer), out = []; for (let o = 0; o + BODY <= u.length; o += BODY) out.push(getXf(dv, o + 4, [dv.getUint16(o), dv.getUint16(o + 2)])); return out; };
  // hb: "mask|moved". base: N.baseBlocks of the round's layout.
  N.packHood = (base, list) => {
    const have = new Map(list.map(k => [k[0], k])), mask = new Uint8Array(Math.ceil(base.length / 8)), moved = [];
    for (const o of base) { const k = have.get(o[0]); if (!k) continue; mask[o[0] >> 3] |= 1 << (o[0] & 7); if (k[1] !== o[1] || Math.abs(k[2] - o[2]) + Math.abs(k[3] - o[3]) + Math.abs(k[4] - o[4]) > .006 || Math.abs(k[5] * o[5] + k[6] * o[6] + k[7] * o[7] + k[8] * o[8]) < .99998) moved.push(k); }
    for (const k of list) if (k[0] >= base.length) moved.push(k);
    return b64(mask) + '|' + N.packBlocks(moved);
  };
  N.unpackHood = (base, t) => {
    if (typeof t !== 'string' || t.indexOf('|') < 0) return base.map(k => k.slice());
    const [m, rest] = t.split('|'), mask = raw(m), out = new Map();
    for (const o of base) if (mask[o[0] >> 3] >> (o[0] & 7) & 1) out.set(o[0], o.slice());
    for (const k of N.unpackBlocks(rest)) if (KIND[k[1] >> 2 & 7]) out.set(k[0], k);
    return [...out.values()];
  };
  // A baseline with the blocks that moved since laid over it. moved: N.packBlocks text.
  N.mergeBlocks = (list, moved) => { if (typeof moved !== 'string' || !moved) return list; const m = new Map(list.map(k => [k[0], k])); for (const k of N.unpackBlocks(moved)) if (KIND[k[1] >> 2 & 7]) m.set(k[0], k); return [...m.values()]; };
  // props: [id, type, x,y,z, q.., vx,vy,vz]
  N.packShots = list => { const u = new Uint8Array(list.length * SHOT), dv = new DataView(u.buffer); list.forEach((k, i) => { const o = i * SHOT; u[o] = k[0]; u[o + 1] = k[1]; putXf(dv, o + 2, k, 2); for (let j = 0; j < 3; j++) dv.setInt8(o + 14 + j, clamp(Math.round(k[9 + j] * 2), -127, 127)); }); return b64(u); };
  N.unpackShots = t => { const u = raw(t), dv = new DataView(u.buffer), out = []; for (let o = 0; o + SHOT <= u.length; o += SHOT) if (N.PROPS[u[o + 1]]) { const k = getXf(dv, o + 2, [u[o], u[o + 1]]); for (let j = 0; j < 3; j++) k.push(dv.getInt8(o + 14 + j) / 2); out.push(k); } return out; };
  // a person, in Chaos Jenga's format. The flags byte has room for ours.
  N.FLAGS = Object.assign({}, J.FLAGS, { BLOW: 8, CROWN: 16, SWING: 32, TIED: 64, ZAP: 128 });

  // The first block a ray meets, like J.rayBlocks but for houses.
  const unrot = (q, v) => rot([-q[0], -q[1], -q[2], q[3]], v);
  N.rayBlocks = function (blocks, o, d, max) {
    let best = null;
    for (const k of blocks) {
      const q = [k[5], k[6], k[7], k[8]], p = unrot(q, [o[0] - k[2], o[1] - k[3], o[2] - k[4]]), v = unrot(q, d), e = N.ext(k[1]);
      let near = 0, far = best ? best.t : max, ax = -1;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(v[i]) < 1e-8) { if (Math.abs(p[i]) > e[i]) { far = -1; break; } continue; }
        let a = (-e[i] - p[i]) / v[i], z = (e[i] - p[i]) / v[i];
        if (a > z) [a, z] = [z, a];
        if (a > near) { near = a; ax = i; }
        far = Math.min(far, z);
        if (near > far) break;
      }
      if (near > far || ax < 0) continue;
      const n = [0, 0, 0]; n[ax] = v[ax] > 0 ? -1 : 1;
      best = { t: near, id: k[0], n: rot(q, n), p: o.map((x, i) => x + d[i] * near) };
    }
    return best;
  };
  // Where a crane shot goes: along the crosshair to a house, else to the lawn, else 40 m out.
  N.aim = function (blocks, L, yaw, pitch) {
    const o = L.crane.eye, d = J.dir(yaw, pitch), hit = N.rayBlocks(blocks, o, d, 90);
    if (hit) return hit;
    const t = d[1] < -.05 ? Math.min(80, o[1] / -d[1]) : 40;
    return { t, id: -1, n: [0, 1, 0], p: o.map((x, i) => x + d[i] * t) };
  };
  N.ROLL = 6.5;   // seconds a lot takes to roll over
  N.blank = () => ({ mx: 0, mz: 0, yaw: 0, pitch: 0, jump: 0, act: 0, run: 0, prop: 0 });
  // What each kind of body does to the person in it. s: how it is drawn [across, up]. k: how far a knock sends them.
  N.MORPHS = {
    giant: { n: 'Giant', s: [1.65, 1.65], sp: .88, jump: 1.2, k: .5, hp: 200, col: [.72, .62] },
    wide: { n: 'Wide load', s: [2.6, 1], sp: .8, jump: 1, k: .7, hp: 150, col: [.05, .85] },
    mini: { n: 'Pocket sized', s: [.55, .55], sp: 1.25, jump: 1.25, k: 1.5, hp: 60 },
    ape: { n: 'Silverback', s: [1.22, 1.1], sp: 1.2, jump: 1.45, k: .7, hp: 150 },
    hare: { n: 'Easter Bunny', s: [.9, .95], sp: 1.15, jump: 1.6, k: 1.1, hp: 90 },
    vamp: { n: 'Night owl', s: [1, 1.06], sp: 1.25, jump: 1.2, k: .9, hp: 110 },
    ghoul: { n: 'Undead', s: [1, 1], sp: .74, jump: .9, k: .6, hp: 130 },
  };
  N.BODIES = Object.keys(N.MORPHS).filter(k => k !== 'ghoul');   // what an event may turn somebody into; that one is catching
  // Bits on a person that everybody can see (`hi`).
  N.ON = { FLU: 1, PARCEL: 2, RUN: 4, FUSE: 8, BOUNTY: 16, SHIELD: 32, DUEL: 64, LINK: 1 << 16, NOTICE: 1 << 17, KILLER: 1 << 18, DEPUTY: 1 << 19, DIG: 1 << 20 };
  // Things that wear off. Each is a time on the person (m.fx) and one of the bits above. n: the HUD's word for it
  N.FX = { frozen: { b: 128, n: 'Frozen solid' }, nap: { b: 256, n: 'Asleep' }, cola: { b: 512, n: 'Sugar rush' }, chili: { b: 1024, n: 'Very hot chili' }, burn: { b: 2048, n: 'On fire' }, blind: { b: 4096, n: 'Seeing spots' }, leech: { b: 8192, n: 'Draining people' }, letter: { b: 16384, n: 'Somebody wrote a letter about you' }, star: { b: 32768, n: 'Star power' } };

  // ---------- the world ----------
  class Sim {
    // L: N.layout(...). old: { blocks, shots, plots, t } from a snapshot, to carry a round on.
    constructor(R, map, L, old) {
      this.R = R; this.key = map; this.L = L; this.K = Object.assign({}, N.WORLDS[map]); this.G0 = this.K.g; this.t = old && old.t || 0; this.mod = [1, 1, 0, 0];
      this.world = new R.World({ x: 0, y: -this.K.g, z: 0 });
      this.world.timestep = DT;
      this.world.numSolverIterations = 6;
      this.queue = new R.EventQueue(true);
      this.blocks = new Map(); this.shots = new Map(); this.men = new Map(); this.owner = new Map(); this.plots = []; this.fly = new Map();
      this.events = []; this.nextShot = 0; this.nextFly = 1; this.rope = null;
      this.base = N.baseBlocks(L); this.nextBlock = this.base.length;
      for (const p of L.plots) {
        const q = old && old.plots && old.plots[p.i] ? Object.assign({}, old.plots[p.i]) : N.fresh(p.i);
        q.P = p; q.body = null; q.cols = []; this.plots.push(q);
        if (q.st < 3) this.found(q);
      }
      for (const I of [S.isle, S.duel]) this.world.createCollider(R.ColliderDesc.cuboid(I.r, 1, I.r).setTranslation(I.x, I.y - 1, I.z).setFriction(.8));
      const list = old && Array.isArray(old.blocks) ? old.blocks : this.base;
      for (const k of list) this.addBlock(k[1], k.slice(2, 5), k.slice(5, 9), k[0]);
      for (const k of old && old.shots || []) { const p = this.addShot(k[1], k.slice(2, 5), k.slice(9, 12), k.slice(5, 9), k[0]); p.t = 3; }
    }
    free() { if (this.world) { this.queue.free(); this.world.free(); this.world = null; } }
    cue(kind, p, v) { this.events.push({ t: 'cue', k: N.CUES.indexOf(kind), x: p[0], y: p[1], z: p[2], v: clamp(v, 0, 1) }); }

    // ---------- lots ----------
    found(q) {   // gives a lot its body
      const o = q.pose = N.poseAt(q.P, q, this.t, this.G0), c = N.fromPlot(o, 0, -S.slab / 2, 0), R = this.R, d = moves(q, q.P) ? R.RigidBodyDesc.kinematicPositionBased() : R.RigidBodyDesc.fixed();
      q.body = this.world.createRigidBody(d.setTranslation(c[0], c[1], c[2]).setRotation({ x: o.q[0], y: o.q[1], z: o.q[2], w: o.q[3] }));
      this.shape(q);
    }
    // Fits the colliders to the lot's size, hole and hill.
    shape(q) {
      const R = this.R, o = q.pose, key = o.h.toFixed(3) + (o.ho > .05 ? '/' + o.ho.toFixed(3) : '');
      if (key !== q.shaped) {
        q.shaped = key;
        const list = N.rects(o.h - .01, o.ho, q.ho), same = q.cols.length === list.length;
        if (!same) { for (const c of q.cols) { this.owner.delete(c.handle); this.world.removeCollider(c, true); } q.cols = []; }
        list.forEach(([x, z, hx, hz], n) => {
          if (same) { q.cols[n].setHalfExtents({ x: hx, y: S.slab / 2, z: hz }); q.cols[n].setTranslationWrtParent({ x, y: 0, z }); return; }
          const c = this.world.createCollider(R.ColliderDesc.cuboid(hx, S.slab / 2, hz).setTranslation(x, 0, z).setFriction(q.sf === 'ice' ? .12 : .9), q.body);
          q.cols.push(c); this.owner.set(c.handle, { plot: q });
        });
      }
      const fit = q.xt ? q.xt[0] + '/' + q.xt[2] : '';   // whatever has been built on it
      if (fit !== (q.fitted || '')) {
        q.fitted = fit; for (const c of q.fits || []) { this.owner.delete(c.handle); this.world.removeCollider(c, true); } q.fits = [];
        if (q.xt) for (const p of N.fitParts(q.xt, q.P.face)) {
          if (p.n) continue; const d = p.s === 'c' ? R.ColliderDesc.cylinder(p.e[1], p.e[0]) : p.s === 's' ? R.ColliderDesc.ball(p.e[0]) : R.ColliderDesc.cuboid(p.e[0], p.e[1], p.e[2]);
          if (p.r) d.setRotation({ x: 0, y: Math.sin(p.r / 2), z: 0, w: Math.cos(p.r / 2) });
          const c = this.world.createCollider(d.setTranslation(p.p[0], p.p[1] + S.slab / 2, p.p[2]).setFriction(.7), q.body); q.fits.push(c); this.owner.set(c.handle, { plot: q, fit: N.FITS[q.xt[0]] });
        }
      }
      if (q.mt && !q.hill) { q.hill = this.world.createCollider(R.ColliderDesc.cone(S.hill.hh, S.hill.r).setTranslation(0, S.slab / 2 - S.hill.hh, 0).setFriction(.7), q.body); this.owner.set(q.hill.handle, { plot: q, hill: 1 }); }
      if (q.hill) q.hill.setTranslationWrtParent({ x: 0, y: S.slab / 2 + S.hill.hh * (o.mt * 2 - 1), z: 0 });
    }
    // Something happened to a lot. Its body follows the record from now on.
    alter(i, change) {
      const q = this.plots[i]; if (!q || q.st >= 2) return null;
      Object.assign(q, change);
      if (change.sf !== undefined) for (const c of q.cols) c.setFriction(q.sf === 'ice' ? .12 : .9);
      if (change.xt !== undefined) this.shape(q);
      if (moves(q, q.P)) q.body.setBodyType(this.R.RigidBodyType.KinematicPositionBased, true);
      this.rouse(i); return q;
    }
    rouse(i) { for (const k of this.blocks.values()) if (i === undefined || k.plot === i) k.body.wakeUp(); for (const m of this.men.values()) m.body.wakeUp(); }
    // Add a key to a lot's height or size: from what it is now to `to`, starting after `wait` and taking `take` seconds.
    key_(i, field, to, wait, take) {
      const q = this.plots[i]; if (!q || q.st >= 2) return;
      const now = field === 'y' ? q.y ? N.keyAt(q.y, this.t) : 0 : q.pose.h;
      this.alter(i, { [field]: [this.t + wait, now, this.t + wait + take, to] });
    }
    movePlots(t, jump) {
      for (const q of this.plots) {
        if (q.st >= 3 || !moves(q, q.P)) continue;
        const o = q.pose = N.poseAt(q.P, q, t, this.G0);
        if (q.st >= 2 && o.y < -70) { q.st = 3; for (const c of q.cols) this.owner.delete(c.handle); if (q.hill) this.owner.delete(q.hill.handle); for (const c of q.fits || []) this.owner.delete(c.handle); q.fits = []; if (q.body) this.world.removeRigidBody(q.body); q.body = q.hill = null; q.cols = []; continue; }
        const c = N.fromPlot(o, 0, -S.slab / 2, 0), p = { x: c[0], y: c[1], z: c[2] }, r = { x: o.q[0], y: o.q[1], z: o.q[2], w: o.q[3] };
        if (jump) { q.body.setTranslation(p, false); q.body.setRotation(r, false); }
        q.body.setNextKinematicTranslation(p); q.body.setNextKinematicRotation(r);
        this.shape(q);
      }
    }
    // Which lot is somebody over: 0 or more, or -1. Lots can be at any height, so the highest one below wins.
    plotUnder(p, edge) {
      let best = -1, by = -1e9;
      for (const q of this.plots) {
        if (q.st >= 2) continue;
        const v = N.toPlot(q.pose, p[0], p[1], p[2]);
        if (v[1] > -1.2 && q.pose.y > by && N.onLawn(q, q.pose, v[0], v[2], edge)) { best = q.i; by = q.pose.y; }
      }
      return best;
    }
    // Starts a lot on its way down.
    drop(i, ax) { const q = this.plots[i]; if (!q || q.st >= 2) return; const p = q.pose; this.alter(i, { st: 2, t0: this.t, ax: ax === undefined ? Math.random() * 6.28 : ax }); this.cue('rumble', [p.x, p.y, p.z], 1); }
    warn(i) { const q = this.plots[i]; if (!q || q.st) return false; q.st = 1; q.t0 = this.t; return true; }

    addBlock(st, p, q, id, vel) {
      const R = this.R, e = N.ext(st), kd = KIND[st >> 2 & 7] || KIND[0];
      if (id === undefined) id = this.nextBlock;
      this.nextBlock = Math.max(this.nextBlock, id + 1);
      const d = R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1], p[2]).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }).setLinearDamping(.05).setAngularDamping(.3);
      if (vel) d.setLinvel(vel[0], vel[1], vel[2]);
      const body = this.world.createRigidBody(d);
      const col = this.world.createCollider(R.ColliderDesc.cuboid(e[0], e[1], e[2]).setMass(st & HALF ? kd[3] / 2 : kd[3]).setFriction(this.K.slip).setRestitution(.02), body);
      const k = { id, st, body, col, load: 0, hurt: -9, v: 0, say: 0, plot: st >> 5 & 15 };
      this.blocks.set(id, k); this.owner.set(col.handle, { block: k });
      return k;
    }
    dropBlock(k) { if (!this.blocks.has(k.id)) return; for (const m of this.men.values()) if (m.on === k) m.on = null; this.owner.delete(k.col.handle); this.world.removeRigidBody(k.body); this.blocks.delete(k.id); }
    xf(k) { const t = k.body.translation(), q = k.body.rotation(); return [k.id, k.st, t.x, t.y, t.z, q.x, q.y, q.z, q.w]; }
    list() { return [...this.blocks.values()].map(k => this.xf(k)); }
    // A cracked block snaps into two halves, each free to fall.
    snap(k) {
      if (k.st & HALF || !this.blocks.has(k.id)) return;
      const a = this.xf(k), q = a.slice(5), v = k.body.linvel(), w = k.body.angvel(), L = KIND[k.st >> 2 & 7][0];
      this.dropBlock(k);
      for (const sd of [-1, 1]) {
        const o = rot(q, [sd * L / 2, 0, 0]), n = this.addBlock((k.st | HALF) & ~1, [a[2] + o[0], a[3] + o[1], a[4] + o[2]], q, undefined, [v.x, v.y - .5, v.z]);
        const lean = rot(q, [0, 0, -sd * .7]);
        n.body.setAngvel({ x: w.x + lean[0], y: w.y + lean[1], z: w.z + lean[2] }, true);
      }
      this.cue('break', a.slice(2, 5), 1); this.events.push({ t: 'snap', x: a[2], y: a[3], z: a[4] });
    }
    harm(k) {
      if (!k || this.t - k.hurt < .3) return;
      k.hurt = this.t;
      if (k.st & HALF) return;
      if (k.st & 1) this.snap(k);
      else { k.st |= 1; const p = k.body.translation(); this.cue('crack', [p.x, p.y, p.z], 1); }
    }
    kick(k, v) { const m = k.body.mass(); k.body.applyImpulse({ x: v[0] * m, y: v[1] * m, z: v[2] * m }, true); }

    addShot(type, p, v, q, id, scale) {
      const R = this.R, d = N.PROPS[type];
      if (id === undefined) { id = this.nextShot; this.nextShot = (this.nextShot + 1) & 255; } else this.nextShot = (id + 1) & 255;
      if (this.shots.has(id)) this.dropShot(this.shots.get(id));
      while (this.shots.size >= S.maxProps) this.dropShot([...this.shots.values()].filter(s => !s.keep).sort((a, c) => c.t - a.t)[0] || [...this.shots.values()][0]);
      const bd = R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1], p[2]).setLinvel(v[0], v[1], v[2]).setCcdEnabled(true).setAngularDamping(.2);
      if (q) bd.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] });
      const body = this.world.createRigidBody(bd), shot = { id, type, body, t: 0, v: 0, cols: [] };
      const vol = k => k[0] === 'b' ? 8 * k[1] * k[2] * k[3] : k[0] === 's' ? 4.19 * k[1] ** 3 : 6.28 * k[1] * k[2] ** 2, all = d.parts.reduce((n, k) => n + vol(k), 0), mass = d.m * (scale || 1);
      for (const k of d.parts) {
        const o = k[0] === 's' ? 2 : k[0] === 'b' ? 4 : 3;
        const cd = k[0] === 'b' ? R.ColliderDesc.cuboid(k[1], k[2], k[3]) : k[0] === 's' ? R.ColliderDesc.ball(k[1]) : R.ColliderDesc.cylinder(k[1], k[2]);
        if (k[6] === 'x') cd.setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }); else if (k[6] === 'z') cd.setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 });
        cd.setTranslation(k[o], k[o + 1], k[o + 2]).setMass(mass * vol(k) / all).setFriction(.5).setRestitution(d.bounce || .08).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(1200);
        const col = this.world.createCollider(cd, body);
        shot.cols.push(col.handle); this.owner.set(col.handle, { shot });
      }
      this.shots.set(id, shot);
      return shot;
    }
    dropShot(s) { if (!s) return; for (const h of s.cols) this.owner.delete(h); this.world.removeRigidBody(s.body); this.shots.delete(s.id); }
    shotList() { return [...this.shots.values()].map(s => { const t = s.body.translation(), q = s.body.rotation(), v = s.body.linvel(); return [s.id, s.type, t.x, t.y, t.z, q.x, q.y, q.z, q.w, v.x, v.y, v.z]; }); }


    toIsland(m, i) { const a = i * 2.4, r = 1.2 + i % 4 * .9, I = S.isle; m.isle = true; m.duel = false; this.morph(m, ''); this.place(m, [I.x + Math.cos(a) * r, I.y + .05, I.z + Math.sin(a) * r], Math.atan2(I.x, I.z - 1)); }
    // Is there a roof over this spot? (a ray up meets a block within 4 m)
    roofed(m, p) { return !!this.world.castRay(new this.R.Ray({ x: p[0], y: p[1] + 1.8, z: p[2] }, { x: 0, y: 1, z: 0 }), 4, true, undefined, undefined, undefined, m && m.body); }
    // The height of whatever is underneath a point, or null.
    floor(x, y, z, reach) { const h = this.world.castRay(new this.R.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), reach || 40, true); return h ? y - (h.timeOfImpact === undefined ? h.toi : h.timeOfImpact) : null; }
    // Another shape of body. The walking capsule stays; a bigger one goes round it with its foot on the same floor.
    morph(m, k) {
      if ((m.mo || '') === (k || '')) return;
      if (m.extra) { this.owner.delete(m.extra.handle); this.world.removeCollider(m.extra, true); m.extra = null; }
      m.mo = k || ''; const D = N.MORPHS[k]; if (!D || !D.col) return;
      const [hh, r] = D.col, R = this.R;
      m.extra = this.world.createCollider(R.ColliderDesc.capsule(hh, r).setTranslation(0, hh + r - J.S.half - J.S.r + .02, 0).setMass(60).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Min), m.body);
      this.owner.set(m.extra.handle, { man: m });
    }
    // Knock somebody: add to their speed and loosen their footing. by: who did it, for the knockout.
    push(m, v, hit, by) {
      if (!m || m.isle || m.out || m.safe) return;
      const D = N.MORPHS[m.mo], k = (D ? D.k : 1) * (m.on_ & N.FX.frozen.b ? 1.6 : 1);   // a block of ice slides
      const u = m.body.linvel(); m.body.setLinvel({ x: u.x + v[0] * k, y: Math.max(u.y, 0) + v[1] * Math.min(1, k), z: u.z + v[2] * k }, true);
      m.hit = Math.max(m.hit, hit * Math.min(1, k + .2)); m.ground = Math.max(m.ground, .08);
      if (by && by !== m.id) { m.by = by; m.byT = this.t; }
    }
    // A swing from m along yaw: people in front fly, logs in front shift. C: { reach, cos, v, up, block }. Returns who it met.
    swing(m, yaw, C) {
      const d = [-Math.sin(yaw), 0, -Math.cos(yaw)], p = this.feet(m), met = [], big = m.mo === 'giant' ? 1.4 : 1;
      for (const o of this.men.values()) {
        if (o === m || o.isle || o.out) continue;
        const q = this.feet(o), dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dz);
        if (L > C.reach * big || Math.abs(dy) > 2 || L > .4 && (dx * d[0] + dz * d[2]) / L < C.cos) continue;
        this.push(o, [d[0] * C.v, C.up, d[2] * C.v], .5, m.id); met.push(o);
      }
      let wood = 0;
      for (const b of this.blocks.values()) {
        const t = b.body.translation(), dx = t.x - p[0], dz = t.z - p[2], L = Math.hypot(dx, dz);
        if (L > C.reach + .8 || t.y < p[1] - .3 || t.y > p[1] + 2.4 || L > .3 && (dx * d[0] + dz * d[2]) / L < C.cos) continue;
        b.body.applyImpulse({ x: d[0] * C.block, y: 30, z: d[2] * C.block }, true); if (C.wreck && !wood++) this.harm(b);
      }
      return met;
    }
    // The nearest person in front of m with nothing in between.
    ahead(m, yaw, reach, cos) {
      const d = [-Math.sin(yaw), 0, -Math.cos(yaw)], p = this.feet(m); let best = null, bd = reach;
      for (const o of this.men.values()) {
        if (o === m || o.isle || o.out || !!o.duel !== !!m.duel) continue;
        const q = this.feet(o), v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(v[0], v[2]);
        if (L > bd || Math.abs(v[1]) > 6 || L > .4 && (v[0] * d[0] + v[2] * d[2]) / L < cos) continue;
        const D = Math.hypot(v[0], v[1], v[2]) || 1, hit = this.world.castRay(new this.R.Ray({ x: p[0], y: p[1] + 1.2, z: p[2] }, { x: v[0] / D, y: v[1] / D, z: v[2] / D }), D, true, undefined, undefined, undefined, m.body), who = hit && this.owner.get(hit.collider.handle);
        if (hit && !(who && who.man === o)) continue;
        best = o; bd = L;
      }
      return best;
    }
    // Throws something along an arc. Returns its record.
    launch(k, p, v, by) { const f = [this.nextFly, k, ...[...p, ...v].map(r2), Math.round(this.t * 1000) / 1000, by || '']; this.nextFly = this.nextFly % 9999 + 1; this.fly.set(f[0], f); return f; }
    stepFly() {
      for (const f of [...this.fly.values()]) {
        const D = N.FLY[f[1]], a = N.flyAt(f, Math.max(f[8], this.t - DT), this.G0), b = N.flyAt(f, this.t, this.G0), d = b.map((v, i) => v - a[i]), L = Math.hypot(...d) || 1e-6, by = this.men.get(f[9]);
        const hit = this.world.castRay(new this.R.Ray({ x: a[0], y: a[1], z: a[2] }, { x: d[0] / L, y: d[1] / L, z: d[2] / L }), L + D.r, true, undefined, undefined, undefined, by && by.body), who = hit && this.owner.get(hit.collider.handle);
        let man = who && who.man;
        if (!man) for (const m of this.men.values()) { if (m === by || m.isle || m.out) continue; const q = this.feet(m), D2 = N.MORPHS[m.mo], w = D2 ? D2.s[0] : 1, up = 1.7 * (D2 ? D2.s[1] : 1); if (Math.hypot(b[0] - q[0], b[2] - q[2]) < .4 * w + D.r && b[1] > q[1] - .2 && b[1] < q[1] + up + .2) { man = m; break; } }
        if (!man && !hit && this.t - f[8] < D.life && b[1] > S.killY) continue;
        this.fly.delete(f[0]); this.events.push({ t: 'land', f, p: b, man: man || null, block: who && who.block || null, d: d.map(v => v / L) });
      }
    }
    // A leaf blower held by m: a steady wind in a cone.
    blow(m, yaw) {
      const C = S.blow, d = [-Math.sin(yaw), 0, -Math.cos(yaw)], p = this.feet(m);
      for (const o of this.men.values()) {
        if (o === m || o.isle || o.out || o.safe) continue;
        const q = this.feet(o), dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz);
        if (L > C.reach || Math.abs(q[1] - p[1]) > 2.5 || L > .2 && (dx * d[0] + dz * d[2]) / L < C.cos) continue;
        const a = (C.a * (1 - L / C.reach) + 9) * DT, u = o.body.linvel();
        o.body.setLinvel({ x: u.x + d[0] * a, y: u.y + .08, z: u.z + d[2] * a }, true); o.hit = Math.max(o.hit, .14);
        o.by = m.id; o.byT = this.t;
      }
      for (const b of this.blocks.values()) {
        const t = b.body.translation(), dx = t.x - p[0], dz = t.z - p[2], L = Math.hypot(dx, dz);
        if (L > C.reach - 2 || L < .2 || (dx * d[0] + dz * d[2]) / L < C.cos || Math.abs(t.y - p[1] - 1) > 2) continue;
        b.body.applyImpulse({ x: d[0] * 260 * DT, y: 0, z: d[2] * 260 * DT }, true);
      }
    }
    // An explosion or a shockwave at p. power is the speed it gives somebody standing right there.
    blast(p, r, power, by, skip, wreck) {
      for (const m of this.men.values()) {
        if (m === skip || m.isle || m.out) continue;
        const q = this.feet(m), dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz, q[1] - p[1]);
        if (L > r) continue;
        const k = power * (1 - L / r * .7) / Math.max(.3, Math.hypot(dx, dz));
        this.push(m, [dx * k, power * .45 * (1 - L / r), dz * k], .6, by);
      }
      for (const b of this.blocks.values()) {
        const t = b.body.translation(), dx = t.x - p[0], dy = t.y - p[1], dz = t.z - p[2], L = Math.hypot(dx, dy, dz);
        if (L > r) continue;
        const k = power * .45 * (1 - L / r) / Math.max(.3, L);
        this.kick(b, [dx * k, Math.abs(dy) * k + power * .2 * (1 - L / r), dz * k]);
        if (wreck && L < wreck) this.harm(b);
      }
      for (const s of this.shots.values()) { const t = s.body.translation(), dx = t.x - p[0], dz = t.z - p[2], L = Math.hypot(dx, t.y - p[1], dz); if (L < r && !s.keep) { const k = power * .5 * (1 - L / r) / Math.max(.3, L), mm = s.body.mass(); s.body.applyImpulse({ x: dx * k * mm, y: power * .3 * mm, z: dz * k * mm }, true); } }
    }
    // A twister at (x, z): lifts, spins and flings whatever is inside r.
    twist(x, z, r) {
      for (const b of this.blocks.values()) {
        const t = b.body.translation(), dx = t.x - x, dz = t.z - z, L = Math.hypot(dx, dz);
        if (L > r || t.y > 26) continue;
        const k = 1 - L / r, up = t.y < 13 ? 26 * k + 4 : -4, sw = 20 * k + 6, inn = t.y < 10 ? 9 * k : -14;
        const ux = dx / Math.max(.4, L), uz = dz / Math.max(.4, L);
        this.kick(b, [(-uz * sw - ux * inn) * DT, up * DT, (ux * sw - uz * inn) * DT]);
        if (k > .45 && this.t - b.hurt > 1.5 && Math.random() < .01) this.harm(b);
      }
      for (const m of this.men.values()) {
        if (m.isle || m.out || m.safe) continue;
        const q = this.feet(m), dx = q[0] - x, dz = q[2] - z, L = Math.hypot(dx, dz);
        if (L > r || q[1] > 20) continue;
        const k = 1 - L / r, u = m.body.linvel(), ux = dx / Math.max(.4, L), uz = dz / Math.max(.4, L);
        const sw = (18 * k + 5) * DT, up = (q[1] < 7 ? 24 * k + 2 : -6) * DT, inn = (q[1] < 6 ? 7 * k : -16) * DT;
        m.body.setLinvel({ x: u.x - uz * sw - ux * inn, y: u.y + up, z: u.z + ux * sw - uz * inn }, true); m.hit = Math.max(m.hit, .25);
      }
      for (const s of this.shots.values()) { if (s.keep) continue; const t = s.body.translation(), dx = t.x - x, dz = t.z - z, L = Math.hypot(dx, dz); if (L < r && t.y < 20) { const mm = s.body.mass(), k = 1 - L / r; s.body.applyImpulse({ x: -dz / Math.max(.4, L) * 18 * k * mm * DT, y: 24 * k * mm * DT, z: dx / Math.max(.4, L) * 18 * k * mm * DT }, true); } }
    }
    // Two people on one rope.
    tie(a, b, len) { this.untie(); const R = this.R; this.rope = { joint: this.world.createImpulseJoint(R.JointData.rope(len, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), a.body, b.body, true), a, b }; }
    untie() { if (this.rope) { if (this.world.getImpulseJoint(this.rope.joint.handle)) this.world.removeImpulseJoint(this.rope.joint, true); this.rope = null; } }
    // Gravity and grip can change for a while (zero-g zoning, sprinklers).
    // wx, wz: a wind that leans on everybody outdoors.
    tune(g, foot, wx, wz) {
      this.mod = [g, foot, wx || 0, wz || 0];
      const B = N.WORLDS[this.key], K = this.K;
      K.g = B.g * g; K.jump = B.jump * Math.sqrt(g) * (g < 1 ? 1.15 : 1); K.air = B.air * (g < 1 ? .7 : 1); K.foot = B.foot * foot;
      this.world.gravity = { x: 0, y: -K.g, z: 0 };
    }


    // How somebody walks right now: the lot they are on, their body, what they carry and what they have caught.
    // The host and a guest walking ahead of it both use this, so what goes in here is felt at once.
    legs(m) {
      if (m.isle) { const B = N.WORLDS[this.key], K = this.K; return { sp: 1, jump: B.jump / K.jump, foot: B.foot / K.foot, air: B.air / K.air, g: B.g / K.g }; }   // nothing reaches the Motel
      const o = { sp: 1, jump: 1, foot: 1, air: 1, g: 1 }, q = m.at >= 0 && !m.isle && !m.duel ? this.plots[m.at] : null, on = m.under === 'lawn' && q ? q.sf : '', D = N.MORPHS[m.mo], F = N.ON, f = m.on_ | 0;
      if (on === 'ice') o.foot *= .1; else if (on === 'glue') { o.sp *= .42; o.jump *= .6; } else if (on === 'slime') o.sp *= .6;
      if (q && q.lg) { o.g *= .35; o.air *= .7; }
      if (D) { o.sp *= D.sp; o.jump *= D.jump; }
      if (m.it === 'shoes') o.sp *= 1.5; else if (m.it === 'boots') { o.jump *= 1.35; o.g *= .62; } else if (m.it === 'brolly' && !m.og && m.vy < -1) o.g *= .22;
      if (f & F.PARCEL) { o.sp *= 1.3; o.jump *= 1.15; } if (f & F.RUN) o.sp *= 1.25;
      if (f >> 7) { const X = N.FX; if (f & X.cola.b) { o.sp *= 1.3; o.jump *= 1.3; } if (f & X.chili.b) o.sp *= 1.55; if (f & X.star.b) { o.sp *= 1.3; o.jump *= 1.15; } if (f & (X.frozen.b | X.nap.b)) { o.sp = 0; o.jump = 0; if (f & X.frozen.b) o.foot *= .05; } } if (f & F.FLU) o.sp *= .82;
      return o;
    }
    walk(m) {
      const press = m.in.jump && !m.held, o = this.legs(m), K = this.K, i = m.in, was = m.vy;
      if (m.gs !== o.g) { m.gs = o.g; m.body.setGravityScale(o.g, true); }
      if (m.it === 'brolly' && o.g < 1 && m.vy < -4.5) { const v = m.body.linvel(); m.body.setLinvel({ x: v.x, y: -4.5, z: v.z }, true); }
      this.K = Object.assign({}, K, { jump: K.jump * o.jump, foot: K.foot * o.foot, air: K.air * o.air, g: K.g * o.g });
      if (o.sp !== 1) m.in = Object.assign({}, i, { mx: i.mx * o.sp, mz: i.mz * o.sp });
      m.under = '';
      J.Sim.prototype.walk.call(this, m);
      this.K = K; m.in = i;
      const p = this.feet(m); m.at = m.isle ? -1 : this.plotUnder(p);
      if (m.og) m.dj = 0;
      if (!m.isle && o.jump) {
        const lift = v => { const u = m.body.linvel(); m.body.setLinvel({ x: u.x, y: v, z: u.z }, true); m.vy = v; };
        if (m.it === 'jet' && i.act) { lift(Math.min(6.5, m.vy + (K.g * o.g + 17) * DT)); m.og = false; m.ground = Math.max(m.ground, .05); }
        else if (m.it === 'cloud' && press && !m.og && !m.dj && !(m.coyote > 0) && m.hit <= 0) { m.dj = 1; lift(K.jump * o.jump * .95); m.puff = this.t; }   // a jump off thin air
      }
      if ((this.mod[2] || this.mod[3]) && !m.isle && !m.duel && !m.safe && !this.roofed(m, p)) { const u = m.body.linvel(); m.body.setLinvel({ x: u.x + this.mod[2] * DT, y: u.y, z: u.z + this.mod[3] * DT }, true); }
      // a trampoline throws you back up, harder the harder you land
      const net = m.og && m.under === 'net', soft = m.og && m.under === 'lawn' && m.at >= 0 ? this.plots[m.at].sf : '';
      if (net) { const v = m.body.linvel(), up = Math.sqrt(2 * this.K.g * 13.5); m.body.setLinvel({ x: v.x * .5, y: up, z: v.z * .5 }, true); m.og = false; m.vy = up; m.ground = .15; m.hit = 0; m.sprung = this.t; }
      if (soft === 'slime' && was < -3 && m.hit <= 0) { const v = m.body.linvel(), up = clamp(-was * .7, 0, K.jump * 1.1); m.body.setLinvel({ x: v.x, y: up, z: v.z }, true); m.og = false; m.vy = up; m.ground = .15; m.sprung = this.t; }
      if (soft === 'bounce' && m.hit <= 0) {
        const v = m.body.linvel(), up = clamp(-was * .92, K.jump * 1.25, K.jump * 2.1); m.body.setLinvel({ x: v.x, y: up, z: v.z }, true); m.og = false; m.vy = up; m.ground = .15; m.sprung = this.t;
      }
    }
    probe(m, x, y, z, reach) { const g = J.Sim.prototype.probe.call(this, m, x, y, z, reach), w = g && this.owner.get(g.col.handle); if (m) m.under = w ? w.plot ? w.hill ? 'hill' : w.fit ? w.fit === 'net' ? 'net' : 'fit' : 'lawn' : 'block' : g ? 'stone' : ''; return g; }

    step() {
      this.t += DT;
      for (const m of this.men.values()) this.walk(m);
      this.movePlots(this.t);
      for (const k of this.blocks.values()) { const v = k.body.linvel(); k.v = Math.hypot(v.x, v.y, v.z); }
      for (const s of this.shots.values()) { const v = s.body.linvel(); s.v = Math.hypot(v.x, v.y, v.z); }
      this.world.step(this.queue);
      this.queue.drainContactForceEvents(e => {
        const A = this.owner.get(e.collider1()), C = this.owner.get(e.collider2()), s = A && A.shot || C && C.shot;
        if (!s) return;
        const o = A && A.shot ? C : A, push = e.totalForceMagnitude() * DT, p = s.body.translation(), at = [p.x, p.y, p.z], d = N.PROPS[s.type];
        if (o && o.man) {
          if (push < 120 || o.man.hit > .3 || o.man.safe) return;
          o.man.hit = clamp(push / 1000, .35, .8); o.man.ground = .05;
          if (s.by) { o.man.by = s.by; o.man.byT = this.t; }
          this.cue('bonk', this.feet(o.man), clamp(push / 1200, .4, 1)); this.events.push({ t: 'hit', who: o.man.id });
        } else if (s.v > 5) {
          if (o && o.block && push > 1800) this.harm(o.block);
          if (this.t - (s.said || -9) > .12) { s.said = this.t; this.cue(d.id === 'duck' ? 'quack' : ['bowl', 'dumpster', 'car', 'train', 'fridge', 'bin'].includes(d.id) ? 'metal' : 'wood', at, clamp(push / 12000, .35, 1)); }
        }
      });
      let falling = 0;
      for (const k of [...this.blocks.values()]) {
        const p = k.body.translation(), v = k.body.linvel(), now = Math.hypot(v.x, v.y, v.z);
        if (now > 2.5) falling++;
        if (k.v - now > 2.4 && this.t - k.say > .3) { k.say = this.t; this.cue('wood', [p.x, p.y, p.z], clamp((k.v - now) / 9, .25, 1)); }
        if (k.load > 2.2) { this.snap(k); continue; }
        if (p.y < S.killY - 12 || Math.hypot(p.x, p.z) > 120 || p.y > 80) this.dropBlock(k);
      }
      if (falling > 8 && this.t - (this.rumbled || -9) > 2.5) { this.rumbled = this.t; this.cue('rumble', [0, 2, 0], clamp(falling / 30, .4, 1)); }
      for (const s of [...this.shots.values()]) { s.t += DT; const p = s.body.translation(); if (!s.keep && s.t > S.propLife || p.y < S.killY - 8 || Math.hypot(p.x, p.z) > 130) this.dropShot(s); }
      this.stepFly();
      let n = 0;
      for (const m of this.men.values()) {
        n++;
        const p = this.feet(m);
        if (m.sprung === this.t) this.cue('boing', p, 1);
        if (m.isle) { if (p[1] < S.isle.y - 6) this.toIsland(m, n); continue; }
        if (m.out) continue;
        if (p[1] < S.killY) { m.out = true; this.events.push({ t: 'fall', who: m.id, p }); }
      }
    }
  }
  // Standing and landing are Chaos Jenga's, unchanged. Walking wraps it.
  for (const k of ['feet', 'place', 'addMan', 'dropMan']) Sim.prototype[k] = J.Sim.prototype[k];
  N.Sim = Sim;
  if (typeof module !== 'undefined' && module.exports) module.exports = N;
})(typeof window !== 'undefined' ? window : globalThis);
