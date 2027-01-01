// What is built around two of the Dodgeball courts: a school gym and a city rooftop. The courts themselves are in
// dodge.js. Everything here stands outside the rails or hangs over people's heads, so none of it is ever in the way.
(function () {
  'use strict';
  const { LM, THREE: T } = window, { Art } = LM, pi = Math.PI, sides = [-1, 1];
  const ink = 0x1c1a24, steel = 0x7d868e, iron = 0x3b4450, cream = 0xf3e6c9, oak = 0xa86f3c, warm = 0xffd79a, amber = 0xf2b53a, red = 0xc9413a, blue = 0x2a62ad;

  // ---------- Gymnasium ----------
  function pad(k, x, y, z, w, h, ry, c) { // a stitched wall mat
    k.at(x, y, z, ry, () => { k.plate(0, 0, .05, w - .04, h, .1, c, 'paint', .05); k.box(0, h * .24, .103, w - .16, .018, .008, ink); k.box(0, -h * .24, .103, w - .16, .018, .008, ink); });
  }
  function hoop(k, x, z, ry) {
    k.at(x, 0, z, ry, () => {
      for (const s of sides) { k.beam([s * .5, 4.5, 0], [s * .34, 3.6, 1.25], .07, iron); k.beam([s * .5, 3.2, 0], [s * .34, 3.3, 1.25], .07, iron); }
      k.box(0, 3.55, 1.3, 1.8, 1.1, .06, 0xf7f3ea); k.box(0, 3.55, 1.335, 1.68, .98, .012, 0xe9f1f4);
      for (const s of sides) { k.box(s * .3, 3.37, 1.345, .045, .46, .012, red); k.box(0, 3.37 + s * .22, 1.345, .64, .045, .012, red); }
      const g = new T.TorusGeometry(.24, .022, 6, 20); k.mesh(g, 0, 3.1, 1.62, 1, 1, 1, 0xe2622d, 'paint', pi / 2); g.dispose();
      for (let i = 0; i < 12; i++) { const a = i * pi / 6, b = a + pi / 6; k.pipe([Math.cos(a) * .24, 3.09, 1.62 + Math.sin(a) * .24], [Math.cos(b) * .13, 2.68, 1.62 + Math.sin(b) * .13], .009, cream, 'paint', 4); k.pipe([Math.cos(b) * .24, 3.09, 1.62 + Math.sin(b) * .24], [Math.cos(a) * .13, 2.68, 1.62 + Math.sin(a) * .13], .009, cream, 'paint', 4); }
    });
  }
  function scoreboard(k, x, y, z, ry) {
    k.at(x, y, z, ry, () => {
      k.plate(0, 0, .1, 5.6, 2.1, .2, ink, 'paint', .1); k.box(0, .78, .205, 5.3, .36, .02, red); k.sign(0, .78, .222, 4.6, .34, 'HOME OF THE OWLS', null, cream, 0, false);
      for (const s of sides) { k.sign(s * 1.75, .35, .212, 1.2, .26, s < 0 ? 'RED' : 'BLUE', null, cream, 0, false); k.sign(s * 1.75, -.3, .212, 1.1, .8, s < 0 ? '12' : '09', 0x2a0d0b, 0xff6a3c); k.halo(s * 1.75, -.3, .3, 0xff6a3c, 1.1, .25); }
      k.sign(0, -.1, .212, 1.5, .6, '2:00', 0x2a0d0b, 0xffc23c);
      for (let i = 0; i < 3; i++) k.cyl((i - 1) * .34, -.68, .21, .06, .05, i ? 0x5a2417 : 0xffb03c, i ? 'paint' : 'lit', 10);
    });
  }
  function bars(k, x, z, ry) { // climbing wall bars
    k.at(x, 0, z, ry, () => { for (let i = -2; i <= 2; i++) k.box(i * .95, 1.9, .07, .09, 3.6, .13, oak, 'wood'); for (let j = 0; j < 13; j++) k.pipe([-1.9, .35 + j * .27, .16], [1.9, .35 + j * .27, .16], .022, 0xd9a86a, 'paint', 6); });
  }
  Art.worlds.gym = {
    sky: ['borough', 0x7fb2d6, 0xa9b29a, .3, 2, 1.25, .4, 1],
    light: { hemi: [0xfff6e6, 0xc9aa80, 1.22], sun: [0xfff0cc, .5, [9, 18, 5]], fog: [0xe7d8ba, 40, 120] },
    build(k, w) {
      const wall = 0xf0ead6, dado = 0x2f6a5c, W = 14.6, L = 17, TOP = 9.6;
      // the hall: painted block walls, a green dado, high windows, a boarded ceiling on steel trusses
      for (const s of sides) {
        k.box(0, TOP / 2, s * (L + .15), W * 2 + .6, TOP, .3, wall, 'brick'); k.box(0, .9, s * (L - .02), W * 2, 1.8, .06, dado); k.box(0, 1.84, s * (L - .03), W * 2, .1, .09, cream);
        k.box(s * (W + .15), TOP / 2, 0, .3, TOP, L * 2, wall, 'brick'); k.box(s * (W - .03), 5.2, 0, .1, .12, L * 2, dado);
        for (let i = -3; i <= 3; i++) {
          k.window(s * (W - .02), 7.2, i * 4.6, 3.6, 2.5, -s * pi / 2, 'glazing', 0xe9e2cc, 5);
          k.box(s * (W - .1), 4.8, i * 4.6 + 2.3, .2, 9.6, .34, cream);
          k.spill(s * (W - 4), 3, i * 4.6, 0xfff0cf, .3, 3.5, 4, 2);
        }
        // pull-out benches along both sides, full of the other classes
        for (let i = 0; i < 4; i++) {
          const x = s * (10.15 + i * .95), y = .55 + i * .5; k.box(x, y, 0, .72, .07, 23, 0xc98b4c, 'wood'); k.box(x + s * .36, y - .25, 0, .05, .5, 23, 0x7a4f2e, 'wood'); k.box(x - s * .37, y + .005, 0, .03, .085, 23, blue);
          for (let j = -5; j <= 5; j += 2) k.box(x, y / 2, j * 2, .07, y, .07, iron);
          for (let j = -11; j <= 11; j++) if (k.r() > .34) Art.spectators(k, x + s * .08, y + .035, j * .98, s, (j * 5 + i * 7 + 90) % 12);
        }
      }
      k.box(0, .006, 0, W * 2, .012, L * 2, 0xbd8346, 'wood'); // the floor beyond the rails
      k.box(0, TOP + .1, 0, W * 2 + .6, .2, L * 2 + .6, 0xcdb892, 'wood');
      for (let i = -3; i <= 3; i++) { k.truss(0, TOP - .55, i * 4.6 + .01, W * 2, .8, .2, 0x8a3b32, 16); if (i < 3) for (const x of [-9, -3, 3, 9]) {
        const z = i * 4.6 + 2.3; k.cyl(x, TOP - .85, z, .36, .3, iron, 'paint', 12, .12); k.cyl(x, TOP - 1.02, z, .33, .05, 0xfff3cf, 'lit', 12); k.pipe([x, TOP, z], [x, TOP - .7, z], .02, ink, 'paint', 4); k.halo(x, TOP - 1.1, z, 0xffeec0, 1.9, .5); k.spill(x, 1.2, z, 0xffeabf, .34, 3.4, 5, 2.8);
      } }
      for (const s of sides) k.pipe([s * 5, TOP - 1.05, -L], [s * 5, TOP - 1.05, L], .09, 0xb9b2a0, 'paint', 10);
      for (const s of sides) {
        const c = s > 0 ? red : blue, ry = s > 0 ? pi : 0, z = s * (L - .1);
        for (let i = -4; i <= 4; i++) if (Math.abs(i) > 0) pad(k, i * 1.5 + Math.sign(i) * .3, 1.05, z, 1.5, 2, ry, i % 2 ? c : cream);
        hoop(k, 0, z, ry); bars(k, -10.6, z, ry);
        // double doors with push bars and a lit exit sign
        k.at(10.6, 0, z, ry, () => { k.box(0, 1.2, .02, 2.7, 2.5, .08, cream); for (const q of sides) { k.box(q * .62, 1.12, .07, 1.18, 2.24, .08, c); k.box(q * .62, 1.72, .115, .34, .6, .02, 0x274552); k.box(q * .62, 1.02, .15, .9, .07, .07, steel); } k.sign(0, 2.78, .08, .9, .3, 'EXIT', 0x14402c, 0x8effb0); k.halo(0, 2.78, .16, 0x8effb0, .9, .4); });
        // the team's corner: banner, bench, water and a rack of balls
        k.at(s > 0 ? -5.6 : 5.6, 5.6, z, ry, () => { k.pipe([-1.15, 1.15, .1], [1.15, 1.15, .1], .035, 0xc89a45, 'paint', 6); k.box(0, .2, .1, 2, 1.9, .03, c); k.box(0, -.68, .12, 1.8, .08, .02, amber); k.sign(0, .5, .125, 1.7, .46, s > 0 ? 'RED TEAM' : 'BLUE TEAM', null, cream, 0, false); k.sign(0, -.08, .125, 1.5, .42, 'FAIR PLAY', null, amber, 0, false); });
        k.box(-3.6, .45, s * 15.9, 3.2, .07, .4, oak, 'wood'); for (const x of [-4.9, -2.3]) k.box(x, .21, s * 15.9, .07, .42, .34, iron);
        k.at(3.6, 0, s * 15.9, 0, () => { for (const y of [.35, .85]) { for (const q of sides) k.pipe([-1.1, y, q * .17], [1.1, y, q * .17], .02, steel, 'paint', 5); for (let i = -2; i <= 2; i++) k.mesh(ball, i * .44, y + .2, 0, .2, .2, .2, [0xd8402f, 0xe9a13a, 0x2f7fc2][(i + 5) % 3]); } for (const a of sides) for (const q of sides) k.box(a * 1.12, .55, q * .17, .045, 1.1, .045, steel); });
        for (const x of [-4.6, 4.6]) { // leather tops and slats on the vaulting boxes
          const Z = s * 7.6; k.plate(x, 1.075, Z, 1.94, .84, .06, 0x8d5a34, 'paint', .04, 0, pi / 2); for (const y of [.28, .54, .8]) for (const q of sides) { k.box(x, y, Z + q * .405, 1.9, .03, .014, 0x6c4427); k.box(x + q * .955, y, Z, .014, .03, .8, 0x6c4427); }
          for (const q of sides) k.box(x, .67, Z + q * .41, .42, .07, .02, ink);
        }
      }
      scoreboard(k, 0, 6.5, -L + .1, 0); k.clock(0, 6.6, L - .1, .7, pi, red, cream, 2);
      for (const x of [-2.6, 2.6]) { const z = L - .1; k.sign(x, 6.6, z - .02, 2.6, .9, x < 0 ? 'GO RED' : 'GO BLUE', x < 0 ? red : blue, cream, pi, false); }
      // centre circle with the school's owl
      const C = .036; Art.floorRing(k, 0, C, 0, 1.9, .09, cream); k.print(0, C + .004, 0, 2.5, 2.5, 'gymowl', c => { c.save(); c.scale(1, .25); c.font = '900 200px "Arial Black",Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f2c13c'; c.beginPath(); c.arc(256, 256, 210, 0, 7); c.fill(); c.fillStyle = '#7d3f35'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(256 + s * 30, 150); c.lineTo(256 + s * 150, 80); c.lineTo(256 + s * 130, 210); c.fill(); } c.beginPath(); c.ellipse(256, 290, 120, 150, 0, 0, 7); c.fill(); for (const s of [-1, 1]) { c.fillStyle = '#f7f1e2'; c.beginPath(); c.arc(256 + s * 55, 225, 50, 0, 7); c.fill(); c.fillStyle = '#1c1a24'; c.beginPath(); c.arc(256 + s * 50, 228, 23, 0, 7); c.fill(); } c.fillStyle = '#f2a03c'; c.beginPath(); c.moveTo(232, 262); c.lineTo(280, 262); c.lineTo(256, 308); c.fill(); c.restore(); }, 0, -pi / 2);
    },
  };
  const ball = new T.SphereGeometry(1, 12, 8);

  // ---------- Rooftop Court ----------
  const DROP = -34;
  function block(k, x, z, w, d, top, c, n) { // a neighbouring building: brick, rows of windows, a parapet and something on the roof
    const h = top - DROP; k.box(x, DROP + h / 2, z, w, h, d, c, 'brick'); k.box(x, top + .25, z, w + .5, .5, d + .5, n % 2 ? 0x5b4a4f : 0xb99a7c);
    const face = (px, pz, len, ry) => k.at(px, 0, pz, ry, () => {
      const cols = Math.max(2, Math.floor(len / 2.6)), step = len / cols;
      for (let y = top - 2.4; y > top - 21; y -= 3.1) { k.box(0, y - 1.2, .03, len, .12, .07, n % 2 ? 0x6d565a : 0xa98a70); for (let i = 0; i < cols; i++) { const on = k.r() < .36; k.box((i + .5) * step - len / 2, y, .03, 1.3, 1.6, .06, on ? [0xffd07e, 0xffe6ae, 0xffb765][i % 3] : 0x38435c, on ? 'lit' : 'paint'); k.box((i + .5) * step - len / 2, y, .066, .06, 1.6, .02, 0x4a3d42); } }
    });
    if (Math.abs(z) > Math.abs(x) * .8) face(x, z - Math.sign(z) * d / 2, w, z > 0 ? pi : 0); else face(x - Math.sign(x) * w / 2, z, d, x > 0 ? -pi / 2 : pi / 2);
    if (n % 3 === 0) tower(k, x + w * .12, top + .5, z, .8); else if (n % 3 === 1) for (let i = 0; i < 3; i++) k.pipe([x + i * .8 - 1, top + .4, z], [x + i * .8 - 1, top + 3 + i * 1.1, z], .05, iron, 'paint', 5); else { k.box(x, top + 1.3, z, 3, 2, 2.6, 0x8d7f78); k.box(x, top + 2.4, z, 3.3, .2, 2.9, 0x574b50); }
  }
  function tower(k, x, y, z, s) { // a wooden water tank on legs
    k.at(x, y, z, 0, () => {
      for (const a of sides) for (const b of sides) { k.beam([a * 1.3, 0, b * 1.3], [a * 1.05, 2.5, b * 1.05], .15, iron); k.beam([a * 1.3, .1, b * 1.3], [a * 1.05, 2.3, -b * 1.05], .06, iron); k.beam([a * 1.3, .1, b * 1.3], [-a * 1.05, 2.3, b * 1.05], .06, iron); }
      k.cyl(0, 2.55, 0, 1.75, .16, iron, 'paint', 16); k.cyl(0, 4.15, 0, 1.6, 3.1, 0x9a6a44, 'wood', 18, 1.5); for (const q of [3, 3.9, 4.8, 5.5]) k.cyl(0, q, 0, 1.63, .07, ink, 'paint', 18); k.cyl(0, 6.25, 0, 1.75, 1.1, 0x6b4a3b, 'wood', 18, .05); k.pipe([.4, 0, .4], [.4, 2.5, .4], .1, steel, 'paint', 8);
    }, 0, 0, s);
  }
  function fence(k, x, z, len, ry, c) { // chain link on posts, standing on the rail
    k.at(x, 1.1, z, ry, () => {
      const n = Math.round(len / 2.8), step = len / n;
      for (let i = 0; i <= n; i++) { k.cyl(i * step - len / 2, 1.65, 0, .045, 3.3, iron, 'paint', 7); k.mesh(ball, i * step - len / 2, 3.33, 0, .07, .07, .07, c); }
      for (const y of [.06, 3.26]) k.pipe([-len / 2, y, 0], [len / 2, y, 0], .032, iron, 'paint', 6);
      for (let i = 0; i < n; i++) for (const a of sides) k.print((i + .5) * step - len / 2, 1.66, a * .004, step, 3.2, 'chainlink', q => { q.clearRect(0, 0, 512, 128); q.strokeStyle = '#aab4ba'; q.lineWidth = 2.6; for (let u = -8; u < 24; u++) { q.beginPath(); q.moveTo(u * 32, 0); q.lineTo(u * 32 + 146, 128); q.moveTo(u * 32 + 146, 0); q.lineTo(u * 32, 128); q.stroke(); } }, a > 0 ? 0 : pi);
    });
  }
  Art.worlds.rooftop = {
    sky: ['borough', 0x5a79b5, 0xf0a676, .2, 2, 1.25, .38, 1.02], pit: true,
    light: { hemi: [0xffdfc2, 0x75668a, .86], sun: [0xffb877, .92, [-16, 13, 8]], fog: [0xe2a482, 48, 190] },
    build(k, w) {
      const W = 12.5, L = 16.5, brick = 0x9c5a48, roof = 0x6f6a72;
      // our own building: gravel roof round the court, parapet, and the wall going down to the street
      for (const s of sides) {
        k.box(s * (W + 8.8) / 2, -.15, 0, W - 8.8, .3, L * 2, roof, 'concrete'); k.box(0, -.15, s * (L + 12.3) / 2, 17.6, .3, L - 12.3, roof, 'concrete');
        k.box(s * (W + .2), DROP / 2 + .5, 0, .4, -DROP + 1, L * 2 + .8, brick, 'brick'); k.box(0, DROP / 2 + .5, s * (L + .2), W * 2 + .8, -DROP + 1, .4, brick, 'brick');
        k.box(s * (W + .2), 1.06, 0, .62, .14, L * 2 + 1, cream, 'stone'); k.box(0, 1.06, s * (L + .2), W * 2 + 1, .14, .62, cream, 'stone');
        fence(k, s * 8.65, 0, 24, pi / 2, s > 0 ? amber : amber); fence(k, 0, s * 12.15, 17.3, 0, s > 0 ? red : blue);
      }
      k.box(0, DROP - .2, 0, 240, .4, 240, 0x4a4656, 'concrete'); // the street, with traffic
      for (const s of sides) { k.box(s * 20, DROP + .02, 0, 9, .05, 200, 0x33313d); k.box(0, DROP + .02, s * 24, 200, .05, 9, 0x33313d); for (let i = -9; i < 10; i++) { k.box(s * 20, DROP + .06, i * 9, .25, .02, 4, amber); k.box(i * 9, DROP + .06, s * 24, 4, .02, .25, amber); if (i % 2) { k.box(s * 18 + (i % 3), DROP + .8, i * 9 + 3, 1.9, 1.3, 4.2, [amber, red, 0x4a7fa5, cream][(i + 9) % 4]); k.box(s * 18 + (i % 3), DROP + .8, i * 9 + 5.15, 1.5, .25, .1, 0xfff0b0, 'lit'); } } }
      const near = [[-34, -18, 14, 18, 3], [-36, 4, 15, 17, -5], [-34, 25, 16, 16, 7], [34, -22, 15, 18, -3], [36, 0, 16, 19, 6], [34, 24, 15, 20, -7], [-12, -40, 17, 14, 5], [9, -42, 18, 15, -4], [30, -44, 16, 16, 9], [-31, -44, 15, 15, -2], [-10, 40, 19, 14, -3], [12, 41, 17, 15, 8], [32, 46, 15, 15, 1], [-32, 46, 15, 16, 4]];
      near.forEach(([x, z, a, d, top], i) => block(k, x, z, a, d, top, [0xa8604a, 0x8b6a73, 0xb98660, 0x6f7790, 0x9c5a4f][i % 5], i));
      tower(k, -10.3, 0, -14.2, .95);
      // the stair hut, with its door, a lamp and somebody's sign
      k.box(10.4, 1.5, 14.2, 3.4, 3, 3.6, 0xb0674f, 'brick'); k.box(10.4, 3.08, 14.2, 3.8, .2, 4, 0x4c4450); k.at(10.4, 0, 12.37, pi, () => { k.box(0, 1.05, .02, 1.16, 2.12, .08, ink); k.box(0, 1.04, .06, .98, 2, .06, 0x3f7d6d); k.cyl(.36, 1, .12, .04, .06, amber); k.lantern(0, 2.5, .02, 0, warm, iron); });
      k.board(-3.2, 1.7, 13.9, 3.6, .8, 'NO SPITTING', pi, blue, cream); for (const x of [-4.7, -1.7]) k.pipe([x, 0, 13.98], [x, 2.1, 13.98], .05, iron, 'paint', 6);
      // washing line, pigeon loft, deck chairs and planters in the strip behind the fence
      for (const x of [-7.2, 3.8]) k.pipe([x, 0, -14.6], [x, 2.5, -14.6], .05, iron, 'paint', 6); k.cable([-7.2, 2.4, -14.6], [3.8, 2.4, -14.6], .25, .012, cream, 'paint', 12);
      for (let i = 0; i < 8; i++) { const x = -6.1 + i * 1.25, y = 2.4 - .25 * 4 * ((x + 7.2) / 11) * (1 - (x + 7.2) / 11); k.box(x, y - .42, -14.6, .78, .84, .02, [0xf3e6c9, 0xc9413a, 0x5aa0c8, 0xf2b53a, 0xf3e6c9, 0x6fa36b][i % 6]); if (i % 2) k.box(x, y - .25, -14.6, 1.15, .26, .022, [0xc9413a, 0xf2b53a][i % 4 >> 1]); }
      for (const s of sides) { const x = s * 10.7; for (const z of [-7, -2, 3]) { k.box(x, .3, z, .7, .6, 2.2, 0x8a5a3a, 'wood'); k.box(x, .61, z, .6, .02, 2.1, 0x3d2c22); for (let i = -2; i <= 2; i++) k.plant(x, .44, z + i * .42, .9, 0x3d2c22); } k.at(x, 0, 8, -s * pi / 2, () => { for (const q of [-.8, .8]) { k.box(q, .42, .1, .62, .05, .7, [red, blue][q > 0 ? 1 : 0]); k.box(q, .8, -.34, .62, .8, .05, [red, blue][q > 0 ? 1 : 0], 'paint', -.35); for (const a of sides) { k.beam([q + a * .32, 0, .4], [q + a * .32, .62, -.3], .045, oak); k.beam([q + a * .32, 0, -.4], [q + a * .32, .46, .4], .045, oak); } } k.cyl(0, .3, 0, .24, .6, steel, 'paint', 10); k.cyl(0, .7, 0, .05, .2, red, 'paint', 8); }); }
      k.at(-11, 0, 13.6, 0, () => { k.box(0, .8, 0, 1.8, 1.5, 2.6, 0x6f8b7a, 'wood'); k.box(0, 1.62, 0, 2.1, .12, 2.9, 0x4c4450); for (let i = 0; i < 5; i++) { k.mesh(ball, -.6 + i * .3, 1.79, .8 - i * .42, .11, .1, .17, i % 2 ? 0x8d96a6 : 0xd9d4ca); k.mesh(ball, -.6 + i * .3, 1.92, .94 - i * .42, .06, .06, .06, 0x5d6b80); } });
      // bulbs strung corner to corner and along the fence
      const line = (a, b, sag, n) => { k.cable(a, b, sag, .014, ink, 'paint', 14); for (let i = 1; i < n; i++) { const t = i / n, p = a.map((v, j) => v + (b[j] - v) * t - (j === 1 ? 4 * sag * t * (1 - t) : 0)); k.cyl(p[0], p[1] - .09, p[2], .05, .1, 0xffe2a0, 'lit', 7); k.halo(p[0], p[1] - .1, p[2], 0xffc870, .7, .55); } };
      const post = [[-8.9, -12.4], [8.9, -12.4], [8.9, 12.4], [-8.9, 12.4]]; for (const [x, z] of post) { k.cyl(x, 3.2, z, .08, 6.4, iron, 'paint', 8); k.mesh(ball, x, 6.45, z, .14, .14, .14, amber); }
      post.forEach(([x, z], i) => { const [a, b] = post[(i + 1) % 4]; line([x, 6.3, z], [a, 6.3, b], .7, i % 2 ? 22 : 15); }); line([-8.9, 6.3, -12.4], [8.9, 6.3, 12.4], 1, 26); line([8.9, 6.3, -12.4], [-8.9, 6.3, 12.4], 1, 26);
      for (const s of sides) for (const z of [-8, 0, 8]) k.spill(s * 6, 1.2, z, 0xffc27a, .34, 4, 4, 4);
      // the air conditioners and the low vent in play: fans, grilles, feet and pipes, all flush to their boxes
      for (const s of sides) {
        for (const x of sides) { const X = x * 6.6, Z = s * 6.2; for (const q of sides) { k.vent(X, .72, Z + q * .66, 1.4, 1.06, q > 0 ? 0 : pi, 8); k.vent(X + q * .86, .72, Z, 1, 1.06, q * pi / 2, 8); } k.box(X, 1.52, Z, 1.76, .05, 1.36, 0x6d7678); k.cyl(X, 1.57, Z, .5, .06, ink, 'paint', 18); for (let i = 0; i < 4; i++) k.at(X, 1.61, Z, i * pi / 2 + .3, () => k.box(.23, 0, 0, .42, .02, .15, steel, 'paint', .3)); k.box(X, .06, Z, 1.78, .12, 1.38, iron); }
        k.hazard(0, .68, s * 8.2 + .456, 2.5, .14); k.hazard(0, .68, s * 8.2 - .456, 2.5, .14, pi); for (let i = -2; i <= 2; i++) k.box(i * .5, .815, s * 8.2, .36, .03, .74, 0x5e686b); k.box(0, .05, s * 8.2, 2.66, .1, .96, iron);
      }
      Art.floorRing(k, 0, .05, 0, 1.7, .09, 0xf4ead2); Art.billboard(k, 0, 9.6, -36, 15, 4.2, 0, 'Rooftop Rumble', 'EVERY   SUMMER   NIGHT', 0x2a2140, 0xff8a5c, true);
      for (const x of [-5, 5]) k.pipe([x, 5, -36], [x, 8, -36], .2, iron, 'paint', 8);
    },
  };
})();
