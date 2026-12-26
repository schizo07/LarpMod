// LarpMod: maps made for Prop Hunt. Same formats as maps.js, built with LM.MAPKIT. Everything is original.
// Doors sit in the middle of each wall here (CENTRE), so stairs, exhibits and worktops can be planned around them.
(function () {
  'use strict';
  const LM = window.LM = window.LM || {};
  const { building, stairs, railHole, bx, forest, cabin, mound, FURN } = LM.MAPKIT;
  const CENTRE = 20;

  Object.assign(FURN, {
    // Frostpeak Lodge
    fireside: [['sofa', 'w'], ['armchair', 'c'], ['armchair', 'w'], ['ctable', 'c'], ['plant', 'k'], ['lamp', 'k'], ['bookshelf', 'w'], ['grandclock', 'w'], ['mug', 'o'], ['mug', 'o'], ['radio', 'o']],
    skiroom: [['bench', 'w'], ['shelf', 'w'], ['wardrobe', 'w'], ['coatrack', 'k'], ['coatrack', 'k'], ['drawers', 'w'], ['bucket', 'k'], ['smallbox', 'c'], ['mug', 'o'], ['toolbox', 'o']],
    bunk: [['bed', 'w'], ['bed', 'w'], ['wardrobe', 'w'], ['drawers', 'w'], ['lamp', 'k'], ['chair', 'c'], ['teddy', 'o'], ['mug', 'o'], ['smallbox', 'c']],
    // Halloway Museum
    paintings: [['bench', 'c'], ['plant', 'k'], ['candelabra', 'k'], ['globe', 'k'], ['armchair', 'w'], ['drawers', 'w'], ['bin', 'k'], ['radio', 'o']],
    antiquity: [['crate', 'k'], ['candelabra', 'k'], ['candelabra', 'k'], ['bench', 'w'], ['barrel', 'k'], ['globe', 'c'], ['pumpkin', 'c']],
    natural: [['rock', 'k'], ['stump', 'k'], ['plant', 'k'], ['bench', 'w'], ['log', 'w'], ['plant', 'c'], ['bin', 'k']],
    giftshop: [['counter', 'w'], ['shelf', 'w'], ['shelf', 'w'], ['table', 'c'], ['drawers', 'w'], ['teddy', 'o'], ['teddy', 'o'], ['mug', 'o'], ['mug', 'o'], ['smallbox', 'o'], ['globe', 'c'], ['ball', 'c'], ['bin', 'k']],
    archive: [['filecab', 'w'], ['filecab', 'w'], ['shelf', 'w'], ['desk', 'desk'], ['bookshelf', 'w'], ['crate', 'k'], ['globe', 'k'], ['smallbox', 'c'], ['mug', 'o'], ['toolbox', 'o']],
    // Route 9 Stopover
    motel: [['bed', 'w'], ['drawers', 'w'], ['tv', 'w'], ['lamp', 'k'], ['armchair', 'w'], ['bin', 'k'], ['mug', 'o'], ['radio', 'o'], ['smallbox', 'c']],
    laundry: [['washer', 'w'], ['washer', 'w'], ['washer', 'w'], ['washer', 'w'], ['table', 'c'], ['bench', 'w'], ['bucket', 'k'], ['bin', 'k'], ['vending', 'w'], ['smallbox', 'o'], ['can', 'o']],
    mart: [['counter', 'w'], ['shelf', 'c'], ['shelf', 'c'], ['fridge', 'w'], ['fridge', 'w'], ['vending', 'w'], ['fruitcrate', 'o'], ['can', 'o'], ['can', 'o'], ['bin', 'k'], ['gascan', 'c']],
    workshop: [['shelf', 'w'], ['drawers', 'w'], ['tire', 'c'], ['tire', 'k'], ['barrel', 'k'], ['toolbox', 'o'], ['gascan', 'o'], ['spool', 'c'], ['crate', 'k'], ['bucket', 'k']],
    // Tinkerwick Toyworks
    paint: [['shelf', 'w'], ['barrel', 'k'], ['barrel', 'k'], ['bucket', 'c'], ['bucket', 'c'], ['table', 'c'], ['drawers', 'w'], ['sink', 'w'], ['gascan', 'o'], ['bucket', 'o'], ['bin', 'k'], ['barrel', 'w'], ['crate', 'w'], ['table', 'c'], ['spool', 'c'], ['teddy', 'o'], ['ball', 'o']],
    packing: [['crate', 'k'], ['crate', 'k'], ['pallet', 'c'], ['shelf', 'w'], ['shelf', 'w'], ['table', 'c'], ['smallbox', 'o'], ['smallbox', 'o'], ['smallbox', 'c'], ['teddy', 'o'], ['spool', 'c'], ['crate', 'c'], ['crate', 'w'], ['barrel', 'w'], ['table', 'c'], ['ball', 'o'], ['toolbox', 'o'], ['smallbox', 'c']],
    design: [['desk', 'desk'], ['desk', 'desk'], ['whiteboard', 'w'], ['drawers', 'w'], ['plant', 'k'], ['teddy', 'o'], ['ball', 'c'], ['mug', 'o'], ['mug', 'o']],
    playroom: [['teddy', 'c'], ['ball', 'c'], ['ball', 'c'], ['smallbox', 'c'], ['ctable', 'c'], ['sofa', 'w'], ['shelf', 'w'], ['teddy', 'o'], ['ball', 'o'], ['bookshelf', 'w'], ['lamp', 'k']],
  });

  // a low wall with an invisible one above it. Returns the play area.
  function edge(B, x1, x2, z1, z2, h, col, kind) {
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    for (const x of [x1, x2]) B.push([x, 0, mz, .3, h, z2 - z1, col, 0, kind], [x, h, mz, .3, 18, z2 - z1, 0, 2]);
    for (const z of [z1, z2]) B.push([mx, 0, z, x2 - x1, h, .3, col, 0, kind], [mx, h, z, x2 - x1, 18, .3, 0, 2]);
    return [x1 + .5, x2 - .5, z1 + .5, z2 - .5];
  }
  // a framed picture on a wall. along 'x': the wall runs along x; s: the side it faces
  function picture(B, x, y, z, along, s, w, h, art) {
    const put = (a, b, c, d, out, th, col) => along === 'x' ? bx(B, x + a, x + b, z + (s > 0 ? out : -out - th), z + (s > 0 ? out + th : -out), y + c, d, col, 1, 'none')
      : bx(B, x + (s > 0 ? out : -out - th), x + (s > 0 ? out + th : -out), z + a, z + b, y + c, d, col, 1, 'none');
    put(-w / 2, w / 2, 0, h, 0, .05, 0xc79a3c);
    put(-w / 2 + .1, w / 2 - .1, .1, h - .2, .05, .02, art[0]);
    put(-w / 2 + .1, w / 2 - .1, .1, (h - .2) * .38, .07, .015, art[1]);
    put(w * .08, w * .3, h * .45, h * .28, .07, .015, art[2]);
  }
  const ART = [[0x7fb4d8, 0x4f7f4a, 0xf4d35e], [0xe39a63, 0x7a3b3b, 0xfff0c9], [0x2f3e66, 0x1d2540, 0xe8e2c8], [0xa9cfa4, 0x3f6f5a, 0xd9573f], [0xd8b0c8, 0x6b4f7a, 0xf7efe0]];
  function result(title, B, P, trees, bounds, storeys, spawns, theme, more) {
    return Object.assign({ title, boxes: B, props: P, trees, bounds, spawns, climbs: B.climbs, levels: [0, ...storeys.filter(s => s.y0).map(s => s.y0)],
      ceilings: storeys.flatMap(s => s.ceilings), lights: storeys.flatMap(s => s.lights), theme }, more);
  }

  // ---------- Frostpeak Lodge: a mountain hotel with a gallery round the fireside hall, a ski hire hut and a sauna ----------
  function lodge() {
    const B = [], P = [], H = 3.05, L1 = 3.3, LOG = 0x8a5a34, DARK = 0x4a3020, STONE = 0x7d7a78, SNOW = 0xeaf2f8;
    B.push([0, -.2, 0, 90, .2, 78, 0xdfeaf2, 0, 'grass']);
    const cols = [8, 7, 9, 8], rows = [8, 8, 8], x1 = -16, z1 = -12;
    const st = stairs(B, -6.4, .02, 9.2, '-z', 1.5, .3, 11, LOG, 'wood'), hole = st.hole(.1, L1 - .65);
    const well = [2.5, 12.5, -.5, 8.5], hall = { fireside: 1, hall: 1, lobby: 1 };
    // the fireplace: a stone stack in the middle of the hall, open on both sides, up through the gallery
    for (const x of [6.3, 8.7]) bx(B, x - .45, x + .45, 3, 5, .02, 2.2, STONE, 0, 'stone');
    bx(B, 5.85, 9.15, 3, 5, 2.22, 5.1, STONE, 0, 'stone'); bx(B, 5.6, 9.4, 2.7, 5.3, 1.75, .2, DARK, 0, 'wood');
    bx(B, 6.75, 8.25, 3.4, 4.6, .02, .16, DARK, 0, 'wood'); bx(B, 6.95, 8.05, 3.6, 4.4, .18, .45, 0xff8a3d, 1, 'none'); bx(B, 7.2, 7.8, 3.8, 4.2, .63, .35, 0xffd23f, 1, 'none');
    const look = { outWall: LOG, outKind: 'wood', wall: 0xc79a68, trim: SNOW, floor: 0x9a6a40, glass: 0xffd9a0, ceil: 0xd8b48a, dm: CENTRE, cols, rows, x1, z1, H, hub: hall, merge: { fireside: 1, hall: 1 } };
    const g = building(B, P, Object.assign({}, look, { seed: 61, mid: true,
      types: [['kitchen', 'dining', 'dining', 'storage'], ['skiroom', 'hall', 'fireside', 'fireside'], ['study', 'hall', 'fireside', 'fireside']],
      floors: { fireside: [0x9c3f38, 'carpet'], skiroom: [0x7f8a92, 'tile'] },
      out: [['s', 2, 2.8], ['n', 1], ['w', 1], ['e', 1]], holesAbove: [hole, well], keep: [[-7.6, -5.2, 3.6, 11], [5.2, 9.8, 2.2, 5.8]] }));
    const u = building(B, P, Object.assign({}, look, { seed: 62, y0: L1,
      types: [['bunk', 'bath', 'bunk', 'bedroom'], ['bedroom', 'hall', 'hall', 'hall'], ['bunk', 'hall', 'hall', 'hall']],
      floors: { hall: [0x7d4a35, 'carpet'], bunk: [0x9a6a40, 'wood'] }, out: [['s', 2]],
      holes: [hole, well], keep: [[-7.6, -5.2, 3, 10]] }));
    railHole(B, hole, L1, '-z', DARK); railHole(B, well, L1, '', DARK);
    // timber frame, stepped snowy roof and chimney
    for (const x of [-16.4, -8, -1, 8, 16.4]) for (const s of [-1, 1]) if (!((x === 8 || x === -1) && s > 0)) bx(B, x - .16, x + .16, s * 12.4 - .16, s * 12.4 + .16, 0, 6.6, DARK, 0, 'wood');
    for (let i = 0; i < 4; i++) { bx(B, -16.6 + i * .5, 16.6 - i * .5, -12.8 + i * 2.6, 12.8 - i * 2.6, 6.85 + i * .55, .4, DARK, 1, 'wood'); bx(B, -16.6 + i * .5, 16.6 - i * .5, -12.8 + i * 2.6, 12.8 - i * 2.6, 7.25 + i * .55, .15, SNOW, 1, 'none'); }
    bx(B, 5.9, 9.1, 3.1, 4.9, 7.3, 3.4, STONE, 1, 'stone');
    // antlers over the hearth, a row of skis on the ski room wall, rugs
    bx(B, 7.4, 7.6, 2.86, 3, 4.5, .5, DARK, 1, 'wood'); for (const s of [-1, 1]) { bx(B, 7.5 + s * .5 - .35, 7.5 + s * .5 + .35, 2.8, 2.9, 4.95, .08, 0xe8dcc0, 1, 'none'); for (const a of [.3, .6, .85]) bx(B, 7.5 + s * a - .03, 7.5 + s * a + .03, 2.8, 2.9, 5.0, .35, 0xe8dcc0, 1, 'none'); }
    for (let i = 0; i < 5; i++) bx(B, -15.94, -15.86, -3.4 + i * .28, -3.3 + i * .28, .3, 1.9, [0xd9483b, 0x2f6fb3, 0xf2b21b, 0x3c8f6a, 0xf4f4f4][i], 1, 'none');
    // terrace with a balcony above, open where the front door is
    bx(B, -1, 17, 12.22, 17.5, 0, .3, 0x9a6a40, 0, 'wood');
    bx(B, -.8, 7.8, 12.22, 15.5, L1 - .25, .25, 0x9a6a40, 0, 'wood');
    bx(B, -.8, 7.8, 15.4, 15.5, L1, 1, DARK, 0, 'wood'); bx(B, -.8, -.7, 12.22, 15.4, L1, 1, DARK, 0, 'wood'); bx(B, 7.7, 7.8, 12.22, 15.4, L1, 1, DARK, 0, 'wood');
    for (const x of [-.6, 7.6]) bx(B, x - .15, x + .15, 15.2, 15.5, .3, L1 - .55, DARK, 0, 'wood');
    // ski hire hut and sauna, each with a counter or benches
    cabin(B, -27, -14, 8, 7, 'e', 0x9c4a38); bx(B, -30.4, -29.6, -16, -12.4, .02, .95, 0x6b4a33, 0, 'wood');
    cabin(B, 27, 13, 7, 7, 'w', 0xb07a4a); bx(B, 29.2, 30.1, 10, 16, .02, .45, 0xc79a68, 0, 'wood'); bx(B, 26, 27, 15.2, 16.2, .02, .8, 0x333333, 0, 'metal');
    // chairlift: base station, towers, cable and chairs
    bx(B, 23, 31, -23, -17, 2.9, .25, 0xc0392b, 0, 'metal'); for (const [x, z] of [[23.3, -22.7], [30.7, -22.7], [23.3, -17.3], [30.7, -17.3]]) bx(B, x - .2, x + .2, z - .2, z + .2, 0, 2.9, 0x3a3f44, 0, 'metal');
    bx(B, 26, 28, -21.5, -19.5, 0, 1.1, 0x4f5b66, 0, 'metal'); bx(B, 26.6, 27.4, -20.9, -20.1, 1.1, 1.8, 0x3a3f44, 0, 'metal');
    for (const x of [18, 4, -10]) { bx(B, x - .25, x + .25, -20.75, -20.25, 0, 6.2, 0x5d6670, 0, 'metal'); bx(B, x - .2, x + .2, -22, -19, 6.2, .25, 0x3a3f44, 1, 'metal'); }
    for (const z of [-21.8, -19.2]) { bx(B, -32, 27, z - .03, z + .03, 6.45, .06, 0x222222, 1, 'none'); for (let x = -25; x < 22; x += 9) { bx(B, x - .04, x + .04, z - .04, z + .04, 5, 1.45, 0x222222, 1, 'none'); bx(B, x - .8, x + .8, z - .3, z + .3, 4.6, .1, 0xd9483b, 1, 'none'); bx(B, x - .8, x + .8, z + .25, z + .33, 4.7, .5, 0xd9483b, 1, 'none'); } }
    // frozen pond, snow banks, paths and a snowman
    bx(B, -31, -18, 9, 20, 0, .02, 0xa9dcf0, 1, 'tile');
    const banks = [mound(B, 24, -4, 4.5, 3, SNOW, 'grass'), mound(B, -26, 0, 4, 2, SNOW, 'grass')];
    bx(B, 2, 5, 17.5, 26, 0, .02, 0xc4cdd4, 1, 'stone'); bx(B, -23, -16.2, -1.2, 1.2, 0, .02, 0xc4cdd4, 1, 'stone');
    for (const [w, y] of [[1.1, 0], [.8, .9], [.5, 1.55]]) bx(B, -12 - w / 2, -12 + w / 2, 18 - w / 2, 18 + w / 2, y, w * .85, 0xffffff, 0, 'none');
    bx(B, -12.3, -11.7, 17.7, 18.3, 1.98, .1, 0x222222, 1, 'none'); bx(B, -12.2, -11.8, 17.8, 18.2, 2.08, .3, 0x222222, 1, 'none'); bx(B, -12.04, -11.96, 17.4, 17.75, 1.75, .08, 0xff7a1f, 1, 'none');
    P.push(['umbrella', 11, 14.8, 0, .3], ['chair', 9.9, 14.8, 1, .3], ['chair', 12.1, 14.8, 3, .3], ['bench', 15.6, 16.9, 2, .3], ['plant', .2, 16.6, 0, .3], ['barrel', 16.3, 13, 0, .3],
      ['bench', 1, 12.7, 0, L1], ['plant', 7, 14.8, 0, L1], ['mug', -30, -14.6, 0, .97], ['radio', -30, -13, 0, .97], ['bench', -27, -17, 0], ['coatrack', -24, -16.6, 0], ['shelf', -27.4, -11.1, 2], ['bucket', -24, -11.2, 0],
      ['bucket', 26.4, 11, 0], ['bench', 27.4, 10, 0], ['bucket', 29.6, 12, 0, .47], ['stump', -16, 17, 0], ['stump', -17.6, 21, 0], ['log', 12, -15.6, 1], ['log', 14, -15.6, 1], ['log', 13, -15.8, 1, .45], ['crate', 24.4, -18.6, 0], ['barrel', 29.6, -18.4, 0],
      ['bench', 24.5, -21.8, 0], ['cone', 21, -15, 0], ['cone', 21, -19, 0], ['bin', -1.6, 18.6, 0], ['bench', -4, 19, 2], ['bench', -20, 7.4, 0], ['wheelbarrow', -20, -8, 1], ['pallet', -22, -20, 0], ['crate', -22, -20, 0, .14], ['smallbox', -30, -20, 0], ['stump', 8, -16.6, 0], ['barrel', -3, -13.6, 0], ['bin', -6.5, -13.6, 0], ['trashbag', -7.4, -13.4, 0], ['spool', 20, 20, 0], ['crate', 32, 20, 0]);
    const trees = [];
    forest(trees, 34, 6161, [-33, 33, -24.5, 24.5], [[-20, 20, -23, 24], [-33, -16, 6, 22], [-32, -21, -19, -9], [20, 32, -24, -14], [22, 32, 8, 18], ...banks]);
    return result('Frostpeak Lodge', B, P, trees, edge(B, -35, 35, -26, 26, 1.1, 0x5c3b25, 'wood'), [g, u],
      [[3.5, 21], [0, 22], [7, 21], [-7, 21], [-20, -4], [19, 0], [-12, -16], [0, -16.4], [18, -15], [2, 14, .3], [-3.5, 2], [-3.5, -2], [1, 10], [11, -2], [0, 1, L1], [14.5, 4, L1]],
      { bg: 0xbcd8ec, sky: [0x5d8fc7, 0xffdcc0, 0xdfeaf2], clouds: 1, fog: [0xe4eef5, 40, 130], hemi: [0xffffff, 0xa9b9cc, .95], sun: [0xffe2bd, .7, [-18, 16, 12]], floor: 'grass', leaf: 0x2f5a4a, leaf2: 0xdfeaf2 });
  }

  // ---------- Halloway Museum: two floors of galleries round a rotunda, with a sculpture garden ----------
  function museum() {
    const B = [], P = [], H = 3.65, L1 = 3.9, STONE = 0xd8cdb8, BASE = 0xefe9dc, BONE = 0xf3ead2, GOLD = 0xd4a937, GLASS = 0xbfe3ef;
    B.push([0, -.2, 0, 96, .2, 84, 0x7fa35c, 0, 'grass']);
    const cols = [9, 9, 10, 9, 9], rows = [9, 10, 9], x1 = -23, z1 = -14;
    const sa = stairs(B, -1.6, .02, 3.55, '-x', 1.6, .3, 13, BASE, 'stone', .4), sb = stairs(B, 1.6, .02, -3.55, '+x', 1.6, .3, 13, BASE, 'stone', .4);
    const ha = sa.hole(.1, L1 - .65), hb = sb.hole(.1, L1 - .65), well = [-4, 4, -1.5, 1.5];
    const show = []; // floor taken by exhibits
    const plinth = (x, z, w, h, d, y, c) => { bx(B, x - w / 2, x + w / 2, z - d / 2, z + d / 2, y, h, c || BASE, 0, 'stone'); };
    // dinosaur in the double room on the east side: spine, ribs, neck, skull, tail and legs on a long base
    plinth(18.5, -4.6, 2.6, .3, 9, .02, 0x6b5b45); show.push([16.6, 20.4, -9.6, .4]);
    bx(B, 18.4, 18.6, -7.6, -2.2, 1.75, .18, BONE, 0, 'none');
    for (let i = 0; i < 7; i++) { const z = -6.6 + i * .6, w = .75 - Math.abs(i - 3) * .1; for (const s of [-1, 1]) { bx(B, 18.5 + s * w - .05, 18.5 + s * w + .05, z - .05, z + .05, 1.05, .8, BONE, 1, 'none'); bx(B, Math.min(18.5, 18.5 + s * w), Math.max(18.5, 18.5 + s * w), z - .05, z + .05, 1.8, .08, BONE, 1, 'none'); } }
    for (const z of [-6.6, -3.2]) for (const s of [-1, 1]) { bx(B, 18.5 + s * .55 - .1, 18.5 + s * .55 + .1, z - .1, z + .1, .32, 1.5, BONE, 0, 'none'); bx(B, 18.5 + s * .55 - .16, 18.5 + s * .55 + .16, z - .1, z + .35, .32, .12, BONE, 1, 'none'); }
    for (let i = 0; i < 4; i++) bx(B, 18.4, 18.6, -2.3 + i * .35, -1.9 + i * .35, 1.9 + i * .22, .18, BONE, 1, 'none');
    bx(B, 18.2, 18.8, -1, .1, 2.65, .35, BONE, 1, 'none'); bx(B, 18.25, 18.75, -.9, 0, 2.45, .14, BONE, 1, 'none');
    for (let i = 0; i < 4; i++) bx(B, 18.42, 18.58, -8 - i * .3, -7.6 - i * .3, 1.6 - i * .25, .16, BONE, 1, 'none');
    // Egypt: sarcophagi, a little pyramid and columns
    for (const x of [-20.8, -16.2]) { plinth(x, -11.8, 1.2, .5, 2.4, .02); bx(B, x - .4, x + .4, -12.8, -10.8, .52, .45, GOLD, 0, 'metal'); bx(B, x - .3, x + .3, -12.7, -12.2, .97, .1, 0x2f6f9f, 1, 'none'); show.push([x - 1, x + 1, -13.4, -10.2]); }
    for (let i = 0; i < 4; i++) bx(B, -19.4 + i * .3, -17.6 - i * .3, -9.6 + i * .3, -7.8 - i * .3, .02 + i * .4, .4, 0xd9b878, 0, 'stone'); show.push([-20.2, -16.8, -10.2, -7.2]);
    // glass cases
    const gem = (x, z, y, c) => { plinth(x, z, .8, .85, .8, y); bx(B, x - .36, x + .36, z - .36, z + .36, y + .85, .7, GLASS, 0, 'none'); bx(B, x - .17, x + .17, z - .17, z + .17, y + 1.55, .1, c, 1, 'none'); show.push([x - .9, x + .9, z - .9, z + .9]); };
    gem(-11.4, -11, .02, 0xe0475a); gem(-7.6, -7.6, .02, 0x3fb58a); gem(7.4, -11, .02, 0x4a7fe0); gem(11.6, -7.6, .02, GOLD); gem(-11.6, 7.4, .02, 0x9a5fd0); gem(11.6, 11, .02, 0xe8883a);
    // rotunda: a globe fountain under the well
    for (const [w, y, h, c] of [[2.4, .02, .45, BASE], [.8, .47, .9, STONE], [1.2, 1.37, 1.1, 0x4a86b8]]) bx(B, -w / 2, w / 2, -w / 2, w / 2, y, h, c, 0, 'stone');
    bx(B, -.62, .1, -.63, .63, 1.7, .4, 0x5f9a58, 1, 'none'); show.push([-2.2, 2.2, -2.2, 2.2]);
    const look = { outWall: STONE, outKind: 'stone', wall: 0xf0e8d8, trim: 0x5f6b75, glass: 0xa9d3e6, ceil: 0xf7f2e6, dm: CENTRE, cols, rows, x1, z1, H, hub: { rotunda: 1, lobby: 1 }, merge: { rotunda: 1, natural: 1 }, extra: .75,
      floors: { rotunda: [0xe3dccb, 'tile'], antiquity: [0xcfa968, 'stone'], paintings: [0x8d3b44, 'carpet'], natural: [0x6c8a6a, 'carpet'], giftshop: [0xb98a5a, 'wood'], archive: [0x7d8590, 'carpet'], lobby: [0xe3dccb, 'tile'] } };
    const g = building(B, P, Object.assign({}, look, { seed: 71, mid: true,
      types: [['antiquity', 'paintings', 'lobby', 'paintings', 'natural'], ['giftshop', 'rotunda', 'rotunda', 'rotunda', 'natural'], ['breakroom', 'antiquity', 'lobby', 'paintings', 'bath']],
      out: [['s', 2, 2.8], ['n', 2], ['w', 1], ['e', 0]], holesAbove: [ha, hb, well], keep: show.concat([[-8.4, -.4, 2.2, 4.8], [.4, 8.4, -4.8, -2.2]]) }));
    const u = building(B, P, Object.assign({}, look, { seed: 72, y0: L1,
      types: [['archive', 'antiquity', 'paintings', 'natural', 'storage'], ['study', 'rotunda', 'rotunda', 'rotunda', 'archive'], ['library', 'paintings', 'music', 'paintings', 'antiquity']],
      out: [['s', 2]], holes: [ha, hb, well], keep: [[-9, -6.4, 2.2, 4.8], [6.4, 9, -4.8, -2.2]] }));
    railHole(B, ha, L1, '-x', 0x5f6b75, 'metal'); railHole(B, hb, L1, '+x', 0x5f6b75, 'metal'); railHole(B, well, L1, '', GOLD, 'glass');
    // pictures, clear of the doors in the middle of each wall
    let n = 0;
    for (const y of [.02, L1]) for (const s of [-1, 1]) for (const x of [-12, -7, 7, 12]) picture(B, x, y + 1.35, s * 5 + (s > 0 ? .13 : -.13), 'x', s, 1.5, 1.1, ART[n++ % 5]);
    // grand front: steps, columns, pediment, banners, dome
    bx(B, -8, 8, 14.22, 18.5, 0, .3, BASE, 0, 'stone');
    for (const x of [-7, -4.2, 4.2, 7]) { bx(B, x - .4, x + .4, 17.2, 18, .3, 6.9, BASE, 0, 'stone'); bx(B, x - .55, x + .55, 17.05, 18.15, .3, .3, STONE, 0, 'stone'); }
    bx(B, -8, 8, 14.22, 18.5, L1 - .25, .25, BASE, 0, 'stone'); bx(B, -8, 8, 18.4, 18.5, L1, 1, BASE, 0, 'stone'); for (const x of [-7.95, 7.95]) bx(B, x - .05, x + .05, 14.22, 18.4, L1, 1, BASE, 0, 'stone');
    bx(B, -8.4, 8.4, 14.3, 18.8, 7.2, .5, BASE, 1, 'stone'); bx(B, -6, 6, 14.3, 18.7, 7.7, .5, BASE, 1, 'stone'); bx(B, -3.4, 3.4, 14.3, 18.6, 8.2, .5, BASE, 1, 'stone');
    for (const s of [-1, 1]) { bx(B, s * 12 - .7, s * 12 + .7, 14.22, 14.28, 2.6, 4.2, s < 0 ? 0x9c3340 : 0x2f6f9f, 1, 'none'); bx(B, s * 12 - .35, s * 12 + .35, 14.28, 14.31, 4.6, .8, GOLD, 1, 'none'); }
    for (let i = 0; i < 5; i++) { const w = 6 - i * i * .3; bx(B, -w, w, -w, w, 8 + i * .8, .8, i ? 0x6fa391 : BASE, 1, i ? 'metal' : 'stone'); } bx(B, -.15, .15, -.15, .15, 12, 1.6, GOLD, 1, 'none');
    // garden: paths, hedges, abstract sculptures, a pond and a ticket booth
    bx(B, -2, 2, 18.5, 29, 0, .02, 0xcfc3ad, 1, 'stone'); bx(B, -31, 31, 20, 22, 0, .02, 0xcfc3ad, 1, 'stone'); bx(B, -31, -23.3, -1, 1, 0, .02, 0xcfc3ad, 1, 'stone');
    for (const s of [-1, 1]) { bx(B, s * 14 - 7, s * 14 + 7, 24, 25, 0, 1.2, 0x3f7a42, 0, 'grass'); bx(B, s * 28.5 - .5, s * 28.5 + .5, -16, 12, 0, 1.2, 0x3f7a42, 0, 'grass'); }
    bx(B, -21.5, -20.5, 16.4, 17.4, 0, 3.4, 0xd9483b, 0, 'metal'); bx(B, -21.5, -17.5, 16.4, 17.4, 3.4, .8, 0xd9483b, 0, 'metal'); bx(B, -18.5, -17.5, 16.4, 17.4, 0, 2, 0xf2b21b, 0, 'metal');
    bx(B, 17, 19, 16, 18, 0, .5, BASE, 0, 'stone'); for (let i = 0; i < 4; i++) bx(B, 17.4 + (i % 2) * .3, 18.3 + (i % 2) * .3, 16.5, 17.5, .5 + i * .75, .75, [0x2f6f9f, 0xf4f4f4, 0x2f6f9f, 0xf4f4f4][i], 0, 'none');
    bx(B, -9, 5, -25, -19, 0, .3, STONE, 0, 'stone'); bx(B, -8.6, 4.6, -24.6, -19.4, .3, .02, 0x4f9fc0, 1, 'none');
    bx(B, 9, 12, 26.2, 28.4, 0, 1.1, 0x9c3340, 0, 'wood'); bx(B, 9, 12, 26.2, 28.4, 2.4, .3, 0xf4efe6, 0, 'wood'); for (const x of [9.1, 11.9]) for (const z of [26.3, 28.3]) bx(B, x - .08, x + .08, z - .08, z + .08, 1.1, 1.3, 0x7a5230, 0, 'wood');
    P.push(['bench', -11.5, 0, 1], ['bench', 11.5, 0, 3], ['bench', -4.4, 0, 1], ['bench', 4.4, 0, 3], ['plant', -13.2, -4.2, 0], ['plant', 13.2, 4.2, 0], ['plant', -13.2, 4.2, 0], ['candelabra', -3, -4.2, 0], ['candelabra', 3, 4.2, 0], ['globe', -12, -2.6, 0], ['bin', 13.2, -4.2, 0], ['crate', -6, -3, 0], ['smallbox', 6.6, 2.6, 0],
      ['bench', -10.5, 0, 1, L1], ['bench', 10.5, 0, 3, L1], ['plant', -13.2, 4.2, 0, L1], ['globe', 12.8, 3.2, 0, L1], ['candelabra', 4.6, 4.2, 0, L1], ['candelabra', -4.6, -4.2, 0, L1], ['armchair', -12.6, -3.6, 0, L1], ['bin', 13.2, -3.4, 0, L1]);
    P.push(['plant', -6, 16, 0, .3], ['plant', 6, 16, 0, .3], ['bench', -3, 15, 0, L1], ['bench', 3, 15, 0, L1], ['bench', -10, 23, 2], ['bench', 10, 23, 2], ['bin', -7.6, 23, 0], ['bin', 26, 22.8, 0], ['bench', -26, 6, 1], ['bench', 26, -8, 3], ['plant', -26, -6, 0], ['plant', 26, 8, 0],
      ['umbrella', -25.4, 12.4, 0], ['chair', -25.4, 11.4, 0], ['chair', -25.4, 13.4, 2], ['mailbox', 4, 27, 0], ['cone', 14, 27.4, 0], ['barrier', 18, 27.4, 0], ['crate', 14, -17, 0], ['crate', 15, -17, 0], ['pallet', 18, -17.4, 0], ['crate', 18, -17.4, 0, .14], ['dumpster', 22, -17, 0], ['trashbag', 24, -17, 0], ['bucket', 8, -18, 0], ['wheelbarrow', -13, -21, 0], ['rock', -12, -25, 0], ['rock', 8, -25, 0], ['stump', -20, -21, 0], ['log', -24, -23, 0], ['bench', -2, -17, 2], ['smallbox', 10.5, 27.2, 0, 1.1], ['ball', 22, 26.5, 0]);
    const trees = [[-29, -24, 1.1, 'round'], [29, -24, 1, 'round'], [-29, 27, 1, 'round'], [29, 27, 1.1, 'round'], [-16, 27.5, .9, 'round'], [-25, 19, .9, 'round'], [24, 14, .9, 'round'], [-16, -25, 1, 'round'], [14, -24, 1, 'round'], [22, -23, .9, 'round']];
    return result('Halloway Museum', B, P, trees, edge(B, -32, 32, -28, 30, 1, 0xb7ab97, 'stone'), [g, u],
      [[0, 26], [-5, 21], [5, 21], [-15, 21], [15, 21], [-26, 0], [26, 0], [0, -16.5], [-15, -17], [12, -20], [-8, 0], [8, 0], [0, 11], [0, -9], [-11, 0, L1], [11, 0, L1]],
      { bg: 0xa9d8f0, sky: [0x4a90d0, 0xe6f2f5, 0x9fbf80], clouds: 1, fog: [0xdcebf0, 45, 150], hemi: [0xffffff, 0x94998a, .95], sun: [0xfff0d0, .7, [14, 22, 16]], floor: 'grass', leaf: 0x4d8f3c });
  }

  // ---------- Route 9 Stopover: a diner, a two-storey motel, a petrol station and a pool at sunset ----------
  function stopover() {
    const B = [], P = [], H = 3.05, L1 = 3.3, RED = 0xc8433a, TEAL = 0x3aa39a, CREAM = 0xf4e6c8, STEEL = 0xaeb8c2;
    B.push([0, -.2, 0, 96, .2, 80, 0xc9a06c, 0, 'dirt']);
    bx(B, -34, 34, 3, 27, 0, .02, 0x5a5c62, 1, 'concrete');
    for (let x = -30; x < 32; x += 6) bx(B, x, x + 3, 23.9, 24.1, .02, .015, 0xf2c14e, 1, 'none');
    // the motel: a corridor along the front, rooms behind, and stairs at the west end
    const cols = [7, 6, 6, 6], x1 = 5, z1 = -20;
    const st = stairs(B, 6.2, .02, -9.25, '+x', 1.5, .3, 11, STEEL, 'metal'), hole = st.hole(.1, L1 - .65);
    const look = { outWall: CREAM, outKind: 'plaster', wall: 0xf3dfc0, trim: RED, floor: 0x9a5f4a, floorKind: 'carpet', dm: CENTRE, cols, rows: [7, 4.6], x1, z1, H,
      floors: { hall: [0xb7a98c, 'tile'], laundry: [0xdfe8ee, 'tile'], motel: [0x4f7f86, 'carpet'], lobby: [0xb7a98c, 'tile'] }, hub: { hall: 1 }, merge: { hall: 1 } };
    const g = building(B, P, Object.assign({}, look, { seed: 81, mid: true, types: [['laundry', 'motel', 'motel', 'office'], ['hall', 'hall', 'hall', 'hall']],
      out: [['s', 1], ['s', 3], ['n', 0], ['e', 1]], holesAbove: [hole], keep: [[5, 11.8, -10.4, -8.2]] }));
    const u = building(B, P, Object.assign({}, look, { seed: 82, y0: L1, types: [['motel', 'motel', 'bath', 'motel'], ['hall', 'hall', 'hall', 'hall']],
      out: [['e', 1], ['s', 2]], holes: [hole], keep: [[10, 12.4, -10.4, -8.2]] }));
    railHole(B, hole, L1, '+x', RED, 'metal');
    // walkway along the front of the upper floor, with an outside flight at the east end
    bx(B, 16, 33.2, -8.18, -6.2, L1 - .25, .25, 0xb7a98c, 0, 'concrete');
    bx(B, 16, 33.2, -6.28, -6.2, L1, 1, RED, 0, 'metal'); bx(B, 16, 16.08, -8.18, -6.28, L1, 1, RED, 0, 'metal'); bx(B, 33.12, 33.2, -8.18, -6.28, L1, 1, RED, 0, 'metal');
    bx(B, 30.22, 33.2, -11.8, -8.18, L1 - .25, .25, 0xb7a98c, 0, 'concrete'); bx(B, 33.12, 33.2, -11.8, -8.18, L1, 1, RED, 0, 'metal');
    stairs(B, 32, 0, -15.98, '+z', 1.6, .3, 11, STEEL, 'metal'); bx(B, 30.22, 31.15, -11.88, -11.8, L1, 1, RED, 0, 'metal');
    for (const x of [16.3, 22, 28, 33]) bx(B, x - .1, x + .1, -6.4, -6.2, 0, L1 - .25, STEEL, 0, 'metal');
    // the diner: booths under the front windows, a long bar with stools
    const booths = [];
    for (const x of [-26.4, -20.6, -17, -10.9]) {
      bx(B, x - .4, x + .4, -8.6, -7.4, .02, .74, 0xf4f4f4, 0, 'none'); for (const s of [-1, 1]) { bx(B, x + s * 1.05 - .28, x + s * 1.05 + .28, -8.6, -7.4, .02, .45, RED, 0, 'carpet'); bx(B, x + s * 1.38 - .07, x + s * 1.38 + .07, -8.6, -7.4, .02, 1.05, RED, 0, 'carpet'); }
      booths.push([x - 1.7, x + 1.7, -9, -7.2]); P.push(['mug', x, -8.2, 0, .76]);
    }
    bx(B, -25.5, -20, -12.9, -12.1, .02, 1.02, TEAL, 0, 'panel'); bx(B, -25.6, -19.9, -13, -12, 1.04, .06, 0xf4f4f4, 0, 'none');
    for (let x = -25; x < -20; x += 1.1) { bx(B, x - .05, x + .05, -11.45, -11.35, .02, .6, STEEL, 0, 'metal'); bx(B, x - .2, x + .2, -11.6, -11.2, .62, .1, RED, 0, 'carpet'); }
    const d = building(B, P, { x1: -28, z1: -20, cols: [9.5, 9.5], rows: [5.5, 7.5], seed: 83, H: 3.2, dm: CENTRE, outWall: STEEL, outKind: 'metal', wall: CREAM, trim: RED, types: [['kitchen', 'bath'], ['bar', 'bar']],
      hub: { bar: 1 }, merge: { bar: 1 }, floors: { bar: [0xe9e4da, 'tile'] }, out: [['s', 0], ['s', 1], ['w', 0], ['e', 1]], keep: booths.concat([[-26.4, -19, -13.6, -10.4]]) });
    P.push(['can', -24, -12.4, 0, 1.1], ['kettle', -21.4, -12.5, 0, 1.1], ['vending', -9.6, -13.8, 3], ['plant', -10, -7.8, 0], ['radio', -22.6, -12.5, 0, 1.1], ['chair', -13.4, -11.4, 1], ['table', -14.8, -11.4, 0], ['chair', -14.8, -12.3, 0], ['can', -15, -11.4, 0, .77]);
    bx(B, -28.4, -8.6, -6.7, -5.3, 2.75, .15, TEAL, 1, 'metal'); bx(B, -22, -15, -6.6, -6.3, 3.6, 1.6, RED, 1, 'metal'); bx(B, -21.4, -15.6, -6.3, -6.25, 4, .8, 0xfff1c2, 1, 'none');
    // petrol station: canopy, pumps, shop and workshop
    bx(B, -27, -12, 6, 15, 4.2, .5, CREAM, 0, 'metal'); bx(B, -27.1, -11.9, 5.9, 15.1, 4.35, .2, RED, 1, 'metal');
    for (const x of [-24, -15]) {
      bx(B, x - .2, x + .2, 10.3, 10.7, 0, 4.2, STEEL, 0, 'metal'); bx(B, x - .7, x + .7, 7.8, 13.2, 0, .18, 0xb5ada0, 0, 'concrete');
      for (const z of [8.8, 12.2]) { bx(B, x - .4, x + .4, z - .3, z + .3, .18, 1.7, RED, 0, 'metal'); for (const s of [-1, 1]) bx(B, Math.min(x + s * .4, x + s * .42), Math.max(x + s * .4, x + s * .42), z - .2, z + .2, 1.2, .4, 0xf4f4f4, 1, 'none'); bx(B, x - .42, x + .42, z - .32, z + .32, 1.88, .2, 0xf4f4f4, 0, 'metal'); }
    }
    const s = building(B, P, { x1: -4, z1: 8, cols: [8, 7], rows: [8], seed: 84, H: 3, dm: CENTRE, outWall: 0xf0d9b0, outKind: 'brick', wall: CREAM, trim: TEAL, types: [['mart', 'workshop']], floors: { mart: [0xe9e4da, 'tile'], workshop: [0x8d8d8d, 'concrete'] }, out: [['w', 0], ['n', 1, 2.8], ['s', 0]] });
    // roadside sign, pool with loungers, water tower
    for (const x of [-32, -30]) bx(B, x - .15, x + .15, 19.8, 20.2, 0, 7.5, STEEL, 0, 'metal'); bx(B, -33, -29, 19.7, 20.3, 7.5, 2.4, TEAL, 1, 'metal'); bx(B, -32.6, -29.4, 19.6, 20.4, 8.1, 1.1, 0xfff1c2, 1, 'none'); bx(B, -32.6, -29.4, 19.6, 20.4, 7.65, .25, RED, 1, 'none');
    bx(B, 17, 31, 2, 14, .02, .02, 0xe8dcc0, 1, 'tile'); bx(B, 19.7, 28.3, 4.7, 5, .04, .3, 0xf4f4f4, 0, 'tile'); bx(B, 19.7, 28.3, 11, 11.3, .04, .3, 0xf4f4f4, 0, 'tile'); bx(B, 19.7, 20, 5, 11, .04, .3, 0xf4f4f4, 0, 'tile'); bx(B, 28, 28.3, 5, 11, .04, .3, 0xf4f4f4, 0, 'tile'); bx(B, 20, 28, 5, 11, .04, .02, 0x4fc0d8, 1, 'none');
    for (const x of [20.5, 23, 25.5]) { bx(B, x - .35, x + .35, 12.2, 13.8, .04, .35, 0xf4f4f4, 0, 'panel'); bx(B, x - .35, x + .35, 13.6, 13.8, .39, .5, TEAL, 0, 'carpet'); }
    for (const [x, z] of [[-1.2, -17.8], [1.2, -17.8], [-1.2, -15.4], [1.2, -15.4]]) bx(B, x - .12, x + .12, z - .12, z + .12, 0, 5, 0x6b4a33, 0, 'wood'); bx(B, -1.7, 1.7, -18.3, -14.9, 5, 2.6, 0x9a6a40, 0, 'wood'); bx(B, -1.9, 1.9, -18.5, -14.7, 7.6, .3, RED, 1, 'wood');
    // red rocks and cacti
    for (const [x, z, w, h] of [[-32, -23, 4, 3], [-29.5, -24, 3, 1.8], [31, 21, 4, 2.6], [12, 24.6, 3, 1.4]]) { bx(B, x - w / 2, x + w / 2, z - 1.2, z + 1.2, 0, h, 0xb0603a, 0, 'stone'); bx(B, x - w / 2 + .5, x + w / 2 - .5, z - .8, z + .8, h, .5, 0xc87848, 0, 'stone'); }
    for (const [x, z] of [[-32, 0], [1.5, -8], [33, -22], [-6, 24.6], [23, 24]]) { bx(B, x - .22, x + .22, z - .22, z + .22, 0, 2.4, 0x4f8a52, 0, 'grass'); bx(B, x - .8, x + .8, z - .15, z + .15, 1.1, .3, 0x4f8a52, 0, 'grass'); for (const a of [-.65, .65]) bx(B, x + a - .15, x + a + .15, z - .15, z + .15, 1.4, .6, 0x4f8a52, 0, 'grass'); }
    P.push(['car', -19.5, 10, 0], ['car', 8, 1, 1], ['car', 1, -2, 0], ['car', 27, 18, 1], ['vending', 20, -7.8, 0], ['bench', 24, -7.7, 0], ['bin', 25.6, -7.8, 0], ['plant', 14.6, -7.7, 0], ['bench', 18.5, -7.8, 0, L1], ['plant', 32.6, -7, 0, L1], ['chair', 26, -7.7, 0, L1],
      ['umbrella', 18.6, 3.6, 0], ['umbrella', 29.4, 12.6, 0], ['chair', 18.6, 4.6, 2], ['chair', 29.4, 11.6, 0], ['ball', 18.6, 8, 0], ['bucket', 29.6, 5, 0], ['tire', 12, 13, 0], ['tire', 12, 14, 0], ['tire', 12.2, 13.4, 0, .7], ['barrel', 12, 10, 0], ['gascan', -13, 13.6, 0], ['bucket', -25.6, 9, 0], ['cone', -11, 20, 0], ['cone', -6, 20, 0], ['barrier', 2, 20, 0],
      ['bin', -5.2, 9, 0], ['bench', -8, -5.9, 0], ['hydrant', 14, 20, 0], ['mailbox', 4, -5, 0], ['dumpster', -5, -18, 1], ['trashbag', -6.4, -20, 0], ['crate', -5, -14, 0], ['crate', -30, -12, 0], ['barrel', -30, -10.6, 0], ['pallet', -30, -16, 0], ['spool', 2, 21.6, 0], ['stump', -31, 5, 0], ['rock', -31, 14, 0], ['rock', 32, 0, 0], ['wheelbarrow', 3, -23, 0], ['crate', 12, -22.4, 0], ['acunit', 18, -21, 0], ['acunit', 24, -21, 0], ['log', -14, -23.4, 0]);
    return result('Route 9 Stopover', B, P, [], edge(B, -35, 35, -26, 26, 1, 0x9a6a40, 'wood'), [g, u, d, s],
      [[-9, 3], [-29, 2], [3, 4], [10, 5], [15, -3], [27, -3], [-3, 0], [-20, 18], [-8, 17], [6, 19], [20, 21], [15, 9], [-2, -21], [-18, -9.6], [19, -10.2], [26, -10.2, L1]],
      { bg: 0xf0a878, sky: [0x3f5fa0, 0xffb27a, 0xc9834e], clouds: 1, fog: [0xf0b98c, 45, 150], hemi: [0xffe6cc, 0x9a6f58, .95], sun: [0xffc48a, .75, [-22, 12, 14]], floor: 'dirt' });
  }

  // ---------- Tinkerwick Toyworks: an assembly hall with conveyors under a gallery, workshops, and a toy railway outside ----------
  function toyworks() {
    const B = [], P = [], H = 3.65, L1 = 3.9, BRICK = 0xb0503f, NAVY = 0x2f4a78, YEL = 0xf2b630, MINT = 0x6fc0a4, STEEL = 0x8a949e, TOY = [0xd9483b, 0x2f7fd0, 0xf2b630, 0x4fa85a, 0x9a5fc0];
    B.push([0, -.2, 0, 92, .2, 84, 0x86a862, 0, 'grass']);
    const cols = [11, 10, 11], rows = [9, 13, 9], x1 = -16, z1 = -15.5, show = [];
    const st = stairs(B, 2, .02, 4.6, '+x', 1.6, .3, 13, STEEL, 'metal', .38), hole = st.hole(.1, L1 - .65), well = [-8, 8, -2.6, 2.6];
    // two conveyors with toys riding on them, a press at one end and a robot arm
    for (const z of [-1.3, 1.3]) {
      bx(B, -7.5, 7.5, z - .45, z + .45, .02, .7, 0x3a4048, 0, 'metal'); bx(B, -7.6, 7.6, z - .4, z + .4, .72, .08, 0x222428, 0, 'carpet'); for (const s of [-1, 1]) bx(B, -7.6, 7.6, z + s * .47 - .03, z + s * .47 + .03, .72, .12, YEL, 0, 'metal');
      P.push(['teddy', -5, z, 0, .8], ['smallbox', -2.5, z, 0, .8], ['teddy', 2, z, 0, .8], ['ball', 4.5, z, 0, .8]);
    }
    show.push([-9, 9, -2.6, 2.6]);
    for (const x of [-11.8, 11.8]) { bx(B, x - .9, x + .9, -4.8, -3, .02, 1, NAVY, 0, 'metal'); bx(B, x - .7, x - .5, -4.7, -4.5, 1.02, 1.5, STEEL, 0, 'metal'); bx(B, x + .5, x + .7, -4.7, -4.5, 1.02, 1.5, STEEL, 0, 'metal'); bx(B, x - .8, x + .8, -4.8, -3.2, 2.52, .5, YEL, 0, 'metal'); bx(B, x - .35, x + .35, -4.3, -3.5, 1.9, .62, STEEL, 0, 'metal'); show.push([x - 1.6, x + 1.6, -5.4, -2.3]); }
    const look = { outWall: BRICK, outKind: 'brick', wall: 0xf0e4c8, trim: NAVY, glass: 0xbfe3ef, dm: CENTRE, cols, rows, x1, z1, H, hub: { assembly: 1, lobby: 1 }, merge: { assembly: 1 },
      floors: { assembly: [0x9fa6a8, 'concrete'], paint: [0xcfd6d8, 'tile'], packing: [0x9a8a70, 'concrete'], design: [0x5f86a8, 'carpet'], playroom: [0x6fae8a, 'carpet'], lobby: [0xd8c8a0, 'tile'] } };
    const g = building(B, P, Object.assign({}, look, { seed: 91, mid: true, types: [['paint', 'storage', 'breakroom'], ['assembly', 'assembly', 'assembly'], ['packing', 'lobby', 'office']],
      out: [['s', 1, 2.8], ['w', 1, 2.8], ['e', 1], ['n', 1]], holesAbove: [hole, well], keep: show.concat([[.8, 8, 3.4, 5.8]]) }));
    const u = building(B, P, Object.assign({}, look, { seed: 92, y0: L1, types: [['design', 'meeting', 'storage'], ['assembly', 'assembly', 'assembly'], ['playroom', 'design', 'bath']],
      out: [['w', 1]], holes: [hole, well], keep: [[6.4, 9, 3.4, 5.8]] }));
    railHole(B, hole, L1, '+x', NAVY, 'metal'); railHole(B, well, L1, '', YEL, 'metal');
    P.push(['table', -11.5, 1, 1], ['toolbox', -11.5, .6, 0, .785], ['teddy', -11.5, 1.4, 0, .785], ['chair', -12.7, 1, 1], ['table', 11.6, 1, 1], ['smallbox', 11.6, .6, 0, .785], ['ball', 11.6, 1.4, 0, .785], ['chair', 12.7, 1, 3], ['shelf', -5.4, -6, 0], ['shelf', 4.4, -6, 0], ['drawers', -15.4, -4, 1], ['crate', 15, -5, 0], ['crate', 8.6, 5, 0], ['barrel', 7.4, -5.4, 0], ['spool', -6, 4, 0], ['fruitcrate', -13.6, -1.4, 0], ['bench', 13.6, -1.8, 1],
      ['crate', -13, 3, 0], ['crate', 13, 4.6, 0], ['barrel', -14, 4.6, 0], ['spool', -9.6, 4.6, 0], ['bucket', -4, 4, 0], ['toolbox', -8, 5.4, 0], ['pallet', 12.6, 2.8, 0], ['cone', -2, -4, 0], ['tire', 3, -4.4, 0], ['smallbox', -5, -4.4, 0], ['bin', 6, -5.6, 0],
      ['bench', -11, 5.6, 2, L1], ['crate', 12.5, -4, 0, L1], ['plant', -14.6, 5, 0, L1], ['smallbox', 4, -4.6, 0, L1], ['spool', -5, -4.6, 0, L1], ['watercooler', 14.8, 5.4, 0, L1], ['teddy', -9.6, -4.4, 0, L1]);
    // west loading dock with a balcony and stairs to the upper floor
    bx(B, -21, -16.22, -5, 5, 0, .3, 0x9a9a94, 0, 'concrete'); bx(B, -19.4, -16.22, -3, 3, L1 - .25, .25, STEEL, 0, 'metal');
    bx(B, -19.4, -19.32, -3, 1.1, L1, 1, YEL, 0, 'metal'); bx(B, -19.4, -16.22, 2.92, 3, L1, 1, YEL, 0, 'metal'); bx(B, -19.32, -16.22, -3, -2.92, L1, 1, YEL, 0, 'metal');
    stairs(B, -24.34, 0, 2, '+x', 1.6, .3, 13, STEEL, 'metal', .38);
    // saw-tooth roof, chimneys, clock
    for (let i = 0; i < 4; i++) { const a = -14 + i * 7; bx(B, a, a + 6, -14, 14, 8, .7, NAVY, 1, 'metal'); bx(B, a, a + 3.5, -14, 14, 8.7, .7, NAVY, 1, 'metal'); bx(B, a + 5.9, a + 6, -13, 13, 8.1, .5, 0xffe2a8, 1, 'none'); }
    for (const x of [-12, -8]) { bx(B, x - .7, x + .7, -13.5, -12.1, 8, 5, BRICK, 1, 'brick'); bx(B, x - .85, x + .85, -13.65, -11.95, 12.4, .6, 0xf4efe6, 1, 'stone'); }
    bx(B, -2, 2, 15.72, 15.9, 5.2, 2.2, YEL, 1, 'none'); bx(B, -.9, .9, 15.9, 15.95, 5.4, 1.8, 0xfaf6e8, 1, 'none'); bx(B, -.05, .05, 15.95, 15.98, 6.3, .7, 0x222222, 1, 'none'); bx(B, 0, .5, 15.95, 15.98, 6.25, .1, 0x222222, 1, 'none');
    // giant building blocks in the garden, a rocket and a teddy statue by the gate
    const block = (x, z, y, w, c) => { bx(B, x - w / 2, x + w / 2, z - w / 2, z + w / 2, y, w, c, 0, 'none'); bx(B, x - w / 2 - .02, x + w / 2 + .02, z - w * .3, z + w * .3, y + w * .2, w * .6, 0xfaf6e8, 1, 'none'); };
    block(24, 18, 0, 2, TOY[0]); block(26.2, 18.4, 0, 2, TOY[1]); block(25, 18.2, 2, 2, TOY[2]); block(28, 14, 0, 1.6, TOY[3]); block(-27, 14, 0, 2, TOY[4]); block(-24.6, 14.4, 0, 1.4, TOY[2]);
    for (const [w, y, h, c] of [[2, .6, 3, 0xf4f4f4], [2.04, 1.8, .5, TOY[0]], [1.5, 3.6, .9, TOY[0]], [.8, 4.5, .8, TOY[0]]]) bx(B, 11 - w / 2, 11 + w / 2, 21 - w / 2, 21 + w / 2, y, h, c, 0, 'metal'); for (const [a, c] of [[-1.3, 0], [1.3, 0], [0, -1.3], [0, 1.3]]) bx(B, 11 + a - .3, 11 + a + .3, 21 + c - .3, 21 + c + .3, 0, 1.6, TOY[1], 0, 'metal');
    bx(B, -12.4, -9.6, 19.6, 22.4, 0, .5, 0xd8cdb8, 0, 'stone'); for (const [w, y, h] of [[1.6, .5, 1.6], [1.1, 2.1, 1]]) bx(B, -11 - w / 2, -11 + w / 2, 21 - w / 2, 21 + w / 2, y, h, 0x9c6b3e, 0, 'none'); for (const s of [-1, 1]) { bx(B, -11 + s * .5 - .2, -11 + s * .5 + .2, 20.8, 21.1, 3.1, .35, 0x9c6b3e, 1, 'none'); bx(B, -11 + s * .95 - .2, -11 + s * .95 + .2, 20.7, 21.3, 1.2, .8, 0x9c6b3e, 1, 'none'); bx(B, -11 + s * .25 - .06, -11 + s * .25 + .06, 21.55, 21.58, 2.65, .12, 0x222222, 1, 'none'); }
    // the toy railway along the east side, with an engine and two open wagons
    for (const x of [22.4, 23.6]) bx(B, x - .05, x + .05, -24, 10, 0, .1, STEEL, 1, 'metal'); for (let z = -23.5; z < 10; z += 1.2) bx(B, 22, 24, z - .15, z + .15, 0, .04, 0x6b4a33, 1, 'wood');
    bx(B, 22.1, 23.9, -2, 2.4, .35, .5, 0x222428, 0, 'metal'); bx(B, 22.3, 23.7, -.2, 2.2, .85, 1.1, TOY[1], 0, 'metal'); bx(B, 22.1, 23.9, -2, -.2, .85, 2, TOY[0], 0, 'metal'); bx(B, 21.9, 24.1, -2.2, 0, 2.85, .15, YEL, 0, 'metal'); bx(B, 22.8, 23.2, 1.4, 1.8, 1.95, .7, 0x222428, 1, 'metal');
    for (const [z, c] of [[-7, TOY[3]], [-12, TOY[2]]]) { bx(B, 22.1, 23.9, z, z + 4, .35, .3, 0x6b4a33, 0, 'wood'); for (const x of [22.14, 23.86]) bx(B, x - .04, x + .04, z, z + 4, .65, .5, c, 0, 'metal'); for (const q of [z + .04, z + 3.96]) bx(B, 22.18, 23.82, q - .04, q + .04, .65, .5, c, 0, 'metal'); }
    // paths, gate lodge, delivery lorry
    bx(B, -2, 2, 15.8, 28, 0, .02, 0xd8c8a0, 1, 'stone'); bx(B, -30, -21, -6, 6, 0, .02, 0x7b7d80, 1, 'concrete'); bx(B, 16.3, 21.5, -1.4, 1.4, 0, .02, 0xd8c8a0, 1, 'stone');
    bx(B, -30, -27.6, -22, -15.5, .5, 2.6, 0xf4f4f4, 0, 'metal'); bx(B, -29.9, -27.7, -15.5, -13.6, .5, 1.9, TOY[0], 0, 'metal'); bx(B, -29.8, -27.8, -21.6, -14, .1, .4, 0x222428, 0, 'metal'); bx(B, -30.03, -27.57, -20.5, -17, 1.2, 1, YEL, 1, 'none');
    cabin(B, 25.5, -19, 6, 6, 's', 0x7a9a5a);
    P.push(['crate', -18, -4, 0, .3], ['pallet', -19.6, -3.4, 0, .3], ['crate', -19.6, -3.4, 0, .44], ['barrel', -20.2, 4.2, 0, .3], ['smallbox', -17, 4.2, 0, .3], ['plant', -17, -2, 0, L1], ['crate', 23, -5, 0, .65], ['smallbox', 23, -10.6, 0, .65], ['teddy', 23, -9.4, 0, .65], ['barrel', 24.2, 6, 0],
      ['bench', -4, 18, 1], ['bench', 4, 18, 3], ['bin', 4, 20.4, 0], ['plant', -4, 16.4, 0], ['plant', 4, 16.4, 0], ['mailbox', 3.2, 26, 0], ['ball', 8, 24, 0], ['ball', -20, 20, 0], ['bench', 18, 20, 0], ['umbrella', 18, 9, 0], ['chair', 18, 8, 0], ['chair', 18, 10, 2], ['stump', -22, 24, 0], ['log', 28, 6, 1], ['wheelbarrow', -18, 12, 0], ['pumpkin', 28, 24, 0],
      ['dumpster', -12, -18, 0], ['trashbag', -9.8, -18, 0], ['crate', 8, -17, 0], ['crate', 9, -17, 0], ['spool', 12, -18.4, 0], ['tire', -25, -12, 0], ['cone', -25, -8, 0], ['cone', -25, 8, 0], ['barrier', -28, 9, 0], ['shelf', 25.5, -21.4, 0], ['toolbox', 24, -17, 0], ['bucket', 27.6, -17.2, 0], ['gascan', 27.6, -21, 0], ['acunit', 3, -17, 2], ['pallet', -18, -20, 0], ['barrel', -20, -20, 0], ['rock', 14, -24, 0], ['hydrant', -7, 25, 0]);
    const trees = [[-28, 24, 1.1, 'round'], [-18, 25, .9, 'round'], [17, 25, 1, 'round'], [29, 20, .9, 'round'], [-29, 10.8, .8, 'round'], [16, -21, 1, 'round'], [-22, -24, 1, 'round'], [4, -24, .9, 'round'], [-6, -24, 1, 'round'], [29, -8, 1, 'round'], [29, 1, .9, 'round']];
    return result('Tinkerwick Toyworks', B, P, trees, edge(B, -32, 32, -27, 28, 1.2, 0x9c4a3a, 'brick'), [g, u],
      [[0, 24], [-5, 22], [5, 22], [-16, 17], [19, 15], [19, 2], [19, -6], [0, -19.5], [-8, -21], [-24, 0], [-23, -16], [18, -14], [-10, 0], [10, 0], [0, 11], [-11, 0, L1]],
      { bg: 0xa9dcf2, sky: [0x3f9ae0, 0xfff0d0, 0x9fc07a], clouds: 1, fog: [0xe6f0ec, 45, 150], hemi: [0xffffff, 0x98a08a, .95], sun: [0xfff0c8, .7, [16, 20, 14]], floor: 'grass', leaf: 0x57a04a });
  }

  const NEW = { lodge, museum, stopover, toyworks };
  Object.assign(LM.MAPS, NEW);
  LM.MAP_MODES.ph.push(...Object.keys(NEW));
  Object.assign(LM.MAP_TITLES, { lodge: 'Frostpeak Lodge', museum: 'Halloway Museum', stopover: 'Route 9 Stopover', toyworks: 'Tinkerwick Toyworks' });
})();
