// Worst Neighbours Ever maps: Maple Rise, Crater Close and Frostbite Grove float; the other six stand in the worlds of
// the old Deathrun courses, on whatever `base` says (drawn by view.js, moves with the lot). The plots and houses move, so client.js
// draws them; the map itself holds only what never moves: the Motel where people who are out wait, and the scenery.
(function () {
  'use strict';
  const LM = window.LM, N = LM.Hood, S = N.S;
  const LOOK = N.LOOK = {
    // surf, side, under: what a lot's top, sides and base are made of. plant: what grows by the door. pane: the windows.
    // step: footsteps. mist: the twister. base: see BASES in view.js; without one a lot is a floating rock.
    hmaple: { grass: [0x7fbf5a, 0x6fae4e], dirt: 0x8a6a4a, rock: 0x8f7f6a, path: 0xd8c7a4, roofs: [0x8a3b32, 0x3c4f66, 0x5a4a3a, 0x7a5b2a], chimney: 0xa8563f, trim: 0xf6f0e2,
      theme: { bg: 0x8fc7ee, sky: [0x3b86d0, 0xd9eefa, 0x9cc59a], clouds: 1, fog: [0xc6e2f2, 80, 260], hemi: [0xffffff, 0xa89c86, .86], sun: [0xfff0d0, .8, [14, 24, 18]], floor: 'grass', trim: 'metal' } },
    hcrater: { surf: 'concrete', plant: 'rock', step: 'step_concrete', grass: [0x9aa1b8, 0x8a90a8], dirt: 0x5f6275, rock: 0x777a8c, path: 0xc9ccd8, roofs: [0x3d4a7a, 0x6b3d7a, 0x2f5f6b, 0x7a4a3d], chimney: 0x8b8fa3, trim: 0xe8ecff,
      theme: { bg: 0x080816, sky: [0x04040d, 0x12142c, 0x070713], stars: 1, fog: [0x10122a, 90, 280], hemi: [0xdfe4ff, 0x4a4668, .78], sun: [0xfff6e2, .95, [-18, 20, 12]], floor: 'concrete', trim: 'metal' } },
    hfrost: { surf: 'snow', plant: 'rock', pane: 0xffc34a, mist: 0xdfe9f2, grass: [0xf2f8ff, 0xe4eef8], dirt: 0x8fa9bd, rock: 0x7f98ad, path: 0xb9d2e6, roofs: [0x8c3a32, 0x2f5a4e, 0x4a4060, 0x7a5a32], chimney: 0x9b4f3f, trim: 0xffffff, snow: true,
      theme: { bg: 0xdbeaf5, sky: [0x86b4d6, 0xf3f9ff, 0xdfeaf2], clouds: 1, fog: [0xe4f0f8, 55, 190], hemi: [0xffffff, 0xc2d4e4, .95], sun: [0xfffaf0, .6, [12, 22, 14]], floor: 'snow', trim: 'metal' } },
    hmelt: { base: 'drum', surf: 'metal', side: 'metal', under: 'metal', plant: 'vent', pane: 0xffa64a, step: 'step_metal', mist: 0x6a4b48, ground: -20, grass: [0x8d8288, 0x7c7279], dirt: 0x5a4a4e, rock: 0x6d4944, trim2: 0xc06a35, path: 0xc9a06a, roofs: [0x6b2f28, 0x3e3a46, 0x7a4a2a, 0x4c3338], chimney: 0xa64c37, trim: 0xffd9a8,
      theme: { bg: 0x210c19, sky: [0x210c19, 0x471114, 0x3d0f17], fog: [0x5a2321, 60, 210], hemi: [0xe2b4a8, 0xff6a30, .72], sun: [0xffc59c, .8, [-12, 18, 12]], floor: 'metal', trim: 'metal' } },
    hneon: { base: 'tower', surf: 'tile', side: 'concrete', under: 'concrete', plant: 'vent', pane: 0xffd98a, step: 'step_concrete', mist: 0x5a4a8e, ground: -26, grass: [0x6b6590, 0x5b5780], dirt: 0x39304f, rock: 0x3a3358, trim2: 0x241d3a, neon: [0xff409b, 0x6aeefc], lights: [0xffc36b, 0xffd98a, 0x9fd8ff, 0xff9a6a], path: 0xa79cc8, roofs: [0x8a2f6b, 0x2c4d86, 0x54307a, 0x1f6a72], chimney: 0x6a6488, trim: 0xeadcff,
      theme: { bg: 0x0c0926, sky: [0x0c0926, 0x130721, 0x1f1136], stars: 1, fog: [0x2a1a40, 55, 200], hemi: [0xc9ccff, 0x8a54c4, .78], sun: [0xd4e2ff, .62, [-8, 18, -12]], floor: 'tile', trim: 'metal' } },
    hquay: { base: 'deck', surf: 'wood', side: 'wood', under: 'wood', plant: 'rope', pane: 0xffe2a0, step: 'step_wood', mist: 0xa9b8c4, ground: -20, grass: [0xc79a68, 0xb5895a], dirt: 0x8a6444, rock: 0x624536, trim2: 0x3a4356, path: 0xe6d3ae, roofs: [0x9a3d34, 0x2e6d77, 0x41597a, 0x8a6a3a], chimney: 0xa8563f, trim: 0xf6f0e2,
      theme: { bg: 0x4377a2, sky: [0x4377a2, 0xf0c79a, 0x365b76], clouds: 1, fog: [0xcea98d, 70, 230], hemi: [0xffe9cb, 0x7d8cab, .85], sun: [0xffcd92, .82, [-17, 15, 8]], floor: 'wood', trim: 'metal' } },
    htemple: { base: 'steps', surf: 'grass', side: 'stone', under: 'stone', plant: 'palm', pane: 0x8affb4, mist: 0xbfc79a, ground: -20, grass: [0x8fae58, 0x7e9f4c], dirt: 0x857b50, rock: 0x878659, trim2: 0x6b6a48, path: 0xcdbd84, roofs: [0x5d6b34, 0x8a5a2e, 0x4c6147, 0x7a6a3a], chimney: 0x94895c, trim: 0xfff2c8,
      theme: { bg: 0x3b7f77, sky: [0x3b7f77, 0xcfe0a8, 0x376352], clouds: 1, fog: [0x8ba77a, 60, 210], hemi: [0xfff6dc, 0x5a7a62, .82], sun: [0xffe9a0, .86, [-21, 17, 8]], floor: 'grass', trim: 'stone' } },
    hclock: { base: 'belfry', surf: 'stone', side: 'brick', under: 'brick', plant: '', pane: 0xffcf84, step: 'step_concrete', mist: 0x8a6a78, ground: -26, grass: [0xa88a74, 0x987a68], dirt: 0x6b4438, rock: 0x86584a, trim2: 0x443444, path: 0xd8b98a, roofs: [0x36505a, 0x5a3348, 0x6a4a2c, 0x3d4366], chimney: 0x8a4c3c, trim: 0xffe6b8,
      theme: { bg: 0x262438, sky: [0x262438, 0xc98a72, 0x76495b], clouds: 1, fog: [0x9a6672, 60, 220], hemi: [0xffd9bd, 0x85668c, .82], sun: [0xffc58c, .92, [-13, 15, 6]], floor: 'stone', trim: 'metal' } },
    hmesa: { base: 'mesa', surf: 'dirt', side: 'dirt', under: 'concrete', plant: 'cactus', pane: 0xffe0a0, mist: 0xd9a66e, ground: -22, grass: [0xe0a56c, 0xd2955c], dirt: 0xb0623c, rock: 0xc0784d, path: 0xf0d2a0, roofs: [0x8a3b2a, 0x4a6a63, 0x9a6a34, 0x5a4038], chimney: 0xa8563f, trim: 0xfff0d2,
      theme: { bg: 0x69b4cd, sky: [0x69b4cd, 0xf0c49a, 0xda9468], clouds: 1, fog: [0xe5b795, 80, 260], hemi: [0xfff5dd, 0xc98f6c, .86], sun: [0xffe6bc, .8, [21, 19, 9]], floor: 'dirt', trim: 'wood' } },
  };
  function map(key) {
    const L = LOOK[key], boxes = [], I = S.isle;
    const box = (x, y, z, sx, sy, sz, c, flag = 0, kind = 'none') => boxes.push([x, y, z, sx, sy, sz, c, flag, kind]);
    // the Motel: a lawn with a sign, for people who are out
    box(I.x, I.y - .5, I.z, I.r * 2, .5, I.r * 2, L.grass[0], 0, L.surf || 'grass');
    if (L.ground) { box(I.x, I.y - 1.1, I.z, I.r * 2 + .6, .6, I.r * 2 + .6, L.trim2 || L.dirt, 0, L.under); box(I.x, L.ground - 2, I.z, I.r * 1.5, I.y - .9 - L.ground + 2, I.r * 1.5, L.rock, 0, L.under); }
    else box(I.x, I.y - 2.5, I.z, I.r * 2 - 1, 2, I.r * 2 - 1, L.rock, 0, 'stone');
    if (!L.ground) box(I.x, I.y - 5, I.z, I.r * 1.2, 2.5, I.r * 1.2, L.rock, 0, 'stone');
    for (const s of [-1, 1]) box(I.x + s * 3, I.y, I.z - 4.6, .22, 3.4, .22, 0x4b4038, 0, 'wood');
    box(I.x, I.y + 1.3, I.z - 4.6, 6.6, 2.2, .16, 0x2b2430, 0, 'wood');
    box(I.x - 4, I.y, I.z + 1, .5, .45, 3, 0x9b6b3f, 0, 'wood'); box(I.x + 4, I.y, I.z + 1, .5, .45, 3, 0x9b6b3f, 0, 'wood');
    return {
      title: N.WORLDS[key].title, boxes, props: [], bounds: [-46, 46, -64, 46], pit: [-60, L.snow ? 0xb9cde0 : 0x2c3350, 0],
      spawns: Array.from({ length: S.MAX }, (_, i) => [(i % 4 - 1.5) * 6, (Math.floor(i / 4) - 1) * 6, 0]),
      signs: [], theme: Object.assign({ phong: 1 }, L.theme),
    };
  }
  for (const k of N.MAPS) { LM.MAPS[k] = () => map(k); LM.MAP_TITLES[k] = N.WORLDS[k].title; }
  LM.MAP_MODES.hood = N.MAPS.slice();

  // ---------- scenery, only where the drawing engine is loaded ----------
  const Art = LM.Art;
  if (!Art || !Art.worlds) return;
  const pi = Math.PI;
  // far-off floating lots with other people's houses on them, at peace
  function skyline(k, L) {
    // The retired courses supply the landmarks around the playable lots.
    k.backdrop(() => {
      for (let i=0;i<8;i++) {
        const a=i*pi/4, x=66*Math.cos(a), z=66*Math.sin(a);
        if (L===LOOK.hmaple) {
          if(i%2) Art.airship(k,x,9+i,z,a,.75);
          else Art.tower(k,x,z,7,16+i,0);
        } else if (L===LOOK.hfrost) {
          Art.rock(k,x,-9,z,8,14+i,8,0x8ac7ee,'snow');
          Art.rock(k,x,1+i,z,6,6,6,0xecfaff,'snow');
          if(i%2) Art.dish(k,x,6+i,z,a,1.65);
        } else {
          Art.tank(k,x,-12,z,4,18+i,0x494468,0xff763d,true);
          Art.stack(k,x+5,-12,z,25+i,1.4,0x86445b);
        }
      }
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * pi * 2 + k.r() * .3, r = 84 + k.r() * 50, x = Math.cos(a) * r, z = Math.sin(a) * r, y = -14 + k.r() * 26, s = 5 + k.r() * 5;
        Art.rock(k, x, y - s * .6, z, s * 1.4, s, s * 1.4, L.rock);
        k.cyl(x, y, z, s * 1.3, .9, L.grass[i % 2], 'paint', 10);
        if (i % 3 !== 1) {
          const c = [0xf2d8a8, 0xd9e6f2, 0xf0c9c0, 0xdde8c8][i % 4], roof = L.roofs[i % L.roofs.length];
          k.box(x, y + 1.6, z, 3.4, 2.4, 3, c, 'wood', 0, a);
          k.box(x, y + 3.05, z, 3.9, .3, 3.5, roof, 'paint', 0, a);
          k.box(x + .9, y + 3.6, z, .4, .8, .4, L.chimney, 'stone', 0, a);
        }
      }
    });
  }
  function motel(k, L) {
    const I = S.isle;
    if (!L.ground) for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 1 + i * .5; Art.rock(k, I.x + Math.cos(a) * r, I.y - 3.4 - (7 - i) * .5, I.z + Math.sin(a) * r, 2.4, 2.2 + (7 - i) * .35, 2.4, L.rock); }
    k.sign(I.x, I.y + 2.4, I.z - 4.5, 6, 1.4, 'THE MOTEL', 0x2b2430, 0xffe2a8, 0);
  }
  const BUILD = {
    hmaple(k) { skyline(k, LOOK.hmaple); motel(k, LOOK.hmaple); },
    hcrater(k) {
      skyline(k, LOOK.hcrater); motel(k, LOOK.hcrater);
      k.backdrop(() => { for (let i = 0; i < 18; i++) { const a = i / 18 * pi * 2, r = 120 + k.r() * 40; Art.rock(k, Math.cos(a) * r, -40 + k.r() * 10, Math.sin(a) * r, 12, 6, 12, 0x83869a); } });
    },
    hfrost(k, w, root) { skyline(k, LOOK.hfrost); motel(k, LOOK.hfrost); Art.weather(k, root, 'snow', 1600); },
  };
  // ---------- the old courses, round a street ----------
  const drum = new THREE.CylinderGeometry(.92, 1, 1, 10); drum.deleteAttribute('uv');   // no texture coordinates of its own: stones keep their size
  const round = (n, r, f, from = 0) => { for (let i = 0; i < n; i++) { const a = from + i / n * pi * 2; f(Math.sin(a) * r, Math.cos(a) * r, a, i); } };
  const clear = (x, z, r = 15) => Math.hypot(x - S.isle.x, z - S.isle.z) > r;     // keep the Motel's view
  Object.assign(BUILD, {
    hmelt(k, w, root) {
      motel(k, LOOK.hmelt); Art.liquid(k, root, -20, 0x3d0f17, 0xff5319, 0xffde75, 0x8c1e0a, true, null, 330); Art.weather(k, root, 'ash', 1700);
      k.backdrop(() => {
        round(10, 58, (x, z, a, i) => { if (!clear(x, z)) return;
          const h = 20 + k.r() * 10; Art.tank(k, x, -20, z, 4.6, h, 0x6d4944, 0x9a4936, true); Art.stack(k, x * 1.17, -20, z * 1.17, 38 + k.r() * 16, 1.9, 0xa64c37);
          Art.pipeRun(k, [[x, h - 24, z], [x, h - 17, z], [x * 1.17, h - 17, z * 1.17], [x * 1.17, h - 26, z * 1.17]], 1.3, 0x485160); k.halo(x * .9, -12, z * .9, 0xff5521, 15, .9); void i; }, .2);
        round(5, 84, (x, z, a) => { k.at(x, -20, z, a, () => { k.box(0, 9, 0, 30, 18, 13, 0x563f41, 'works'); for (let i = -3; i <= 3; i++) { k.box(i * 4, 7, -6.6, 2.2, 7, .3, 0xff6423, 'lit'); k.box(i * 4, 19.4, 0, 2.6, 3, 13.4, 0x3c2c33, 'works'); } k.truss(0, 24, 0, 34, 2, 1.2, 0x485160, 17); }); }, .7);
        round(12, 47, (x, z, a, i) => { if (i % 2) return; k.cyl(x, -18.4, z, 3.4, 3.4, 0x44313a, 'works', 14, 2.6); k.cyl(x, -16.6, z, 3, .1, 0xffdc75, 'lit', 18); k.halo(x, -16, z, 0xff6621, 12, 1); });
      });
    },
    hneon(k, w, root) {
      motel(k, LOOK.hneon); Art.weather(k, root, 'rain', 1300);
      k.backdrop(() => {
        const names = ['ROOFTOP BAR', 'AFTER DARK', 'HI-FI', 'ECLIPSE', 'STUDIO 99', 'NIGHT OWL', 'NO VACANCY'];
        k.box(0, -26.4, 0, 260, .3, 260, 0x1f1136);
        for (let i = -5; i <= 5; i++) { k.box(i * 11, -26.1, 0, .22, .1, 220, i % 2 ? 0xe82a88 : 0x58318d, 'lit'); k.box(0, -26.1, i * 11, 220, .1, .22, i % 2 ? 0x2a9ae8 : 0x58318d, 'lit'); }
        round(13, 56, (x, z, a, i) => { if (!clear(x, z, 17)) return; const W = 11 + k.r() * 4, top = Art.tower(k, x, z, W, 30 + k.r() * 26, i % 2);
          if (i % 2 === 0) { const d = Math.abs(Math.sin(a)) > .7, s = d ? -Math.sign(x) : -Math.sign(z); Art.marquee(k, x + (d ? s * (W / 2 + .4) : 0), Math.min(top - 2, 5 + i % 3 * 2.4), z + (d ? 0 : s * (W / 2 + .4)), d ? s * pi / 2 : s > 0 ? 0 : pi, names[i / 2 % names.length], [0xff9149, 0x6aeefc, 0xff409b][i % 3], 9.4, 2); } });
        round(17, 82, (x, z, a, i) => Art.tower(k, x, z, 12 + k.r() * 6, 46 + k.r() * 32, i % 2), .1);
      });
    },
    hquay(k, w, root) {
      motel(k, LOOK.hquay); Art.liquid(k, root, -20, 0x194158, 0x437485, 0xffdb94, 0x758aa2, false, null, 330);
      k.backdrop(() => {
        round(6, 58, (x, z, a, i) => { if (!clear(x, z, 20)) return;
          k.at(x, -20, z, a, () => { k.box(0, 1.2, 0, 15, 5, 12, 0x8d9292, 'works'); k.box(0, 3.8, 0, 15.4, .4, 12.4, 0xb9b6a8, 'concrete'); for (let n = 0; n < 7; n++) { const c = [0xa74834, 0x2e6d77, 0xc3af89, 0x4a6a8e][(n + i) % 4]; k.box(-5 + n % 3 * 3, 5.3 + Math.floor(n / 3) * 2.5, 2.6, 2.7, 2.45, 6, c, 'works'); } });
          Art.crane(k, x * 1.02, -16, z * 1.02, a + pi / 2, 1.5, 0xd88b36); }, .4);
        for (const [x, z] of [[48, -50], [-50, 46]]) { k.cyl(x, -2, z, 4.4, 36, 0xeae1cb, 'works', 20, 2.6); for (let i = 0; i < 3; i++) k.cyl(x, -12 + i * 10, z, 4.1 - i * .5, 3.6, 0x973938, 'paint', 20, 3.9 - i * .5); k.cyl(x, 16.5, z, 3.7, .8, 0x181927, 'paint', 20); k.cyl(x, 18.4, z, 1.9, 3, 0xffedbc, 'lit', 16); k.cyl(x, 20.8, z, 3, 2, 0x92402e, 'paint', 16, .25); k.halo(x, 18.4, z, 0xffc36b, 16, 1); k.cyl(x, -20, z, 9, 5, 0x6d7276, 'stone', 9, 7); }
        round(9, 74, (x, z, a, i) => { if (i % 3 === 0) k.at(x, -20, z, a + 1, () => { k.box(0, 1.6, 0, 7, 3.6, 24, [0x2f4a66, 0x7a3430, 0x2f5f52][i / 3], 'works'); k.box(0, 3.7, 0, 7.3, .5, 24.4, 0xeae1cb); k.box(0, 6.2, 8, 5.4, 4.6, 5, 0xeae1cb, 'works'); k.box(0, 7.2, 8, 5.6, 1, 5.2, 0x22304a); k.cyl(0, 10, 8, 1, 3.4, 0xb4493a); }); else Art.rock(k, x, -21, z, 5, 4 + k.r() * 4, 5, 0x6d7276); }, .25);
      });
    },
    htemple(k, w, root) {
      motel(k, LOOK.htemple); Art.liquid(k, root, -20, 0x123c3b, 0x3f7967, 0xf0e8a5, 0x67a48a, false, null, 330); Art.weather(k, root, 'pollen', 1100);
      k.backdrop(() => {
        round(7, 60, (x, z, a, i) => { if (clear(x, z, 18)) Art.shrine(k, x, -20, z, 2 + (i % 3) * .5, a + pi); }, .3);
        round(34, 1, (x, z, a, i) => { const r = 45 + k.r() * 34, X = Math.sin(a) * r, Z = Math.cos(a) * r; if (!clear(X, Z, 11)) return; const s = 2.2 + k.r() * 2; Art.rock(k, X, -20, Z, s * 2.6, s * 2.4, s * 2.4, 0x6b7653); Art.palm(k, X, -20 + s * .9, Z, s * 1.25, .08); Art.bush(k, X, -19.4 + s * 1.1, Z, s * 1.9); void i; });
      });
    },
    hclock(k, w, root) {
      motel(k, LOOK.hclock);
      for (const [x, z, r, s] of [[-45, 8, 7, .2], [-45, 19, 4, -.35], [45, -6, 7, -.2], [45, -17, 4, .35]]) { Art.gear(k, root, x, -2, z, r, s, x < 0 ? pi / 2 : -pi / 2); k.pipe([x, -2, z], [x * 1.16, -2, z], .6, 0x485160); }
      for (const s of [-1, 1]) { k.box(s * 51, -10, 7 * -s, 4, 34, 44, 0x6b4438, 'brick'); k.box(s * 51, 7.3, 7 * -s, 5, .8, 45, 0x443444, 'works'); }
      k.backdrop(() => {
        k.box(0, -27.4, 0, 300, 1, 300, 0x4b3440, 'stone');
        for (let i = 0; i < 90; i++) { const a = k.r() * 6.28, r = 26 + k.r() * 74, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 4 + k.r() * 8, q = 4 + k.r() * 3; if (Math.abs(Math.abs(x) - 51) < 7) continue; k.box(x, -27 + h / 2, z, q, h, q, [0x775145, 0x8a6350, 0x6a4a52][i % 3], 'brick', 0, i % 4 * .2); k.cyl(x, -27 + h + 1.4, z, q * .78, 2.8, [0x36505a, 0x5a3348, 0x443444][i % 3], 'works', 4, .1); if (i % 3 === 0) k.box(x, -27 + h * .6, z, q + .1, .9, q * .5, 0xffc36b, 'lit', 0, i % 4 * .2); }
        round(8, 66, (x, z, a, i) => { const h = 6 + (i * 5 % 4) * 5; k.box(x, h / 2 - 13.5, z, 9, h + 27, 9, 0x775145, 'stone'); k.box(x, h, z, 10, .8, 10, 0x443444, 'works'); k.box(x, h - 9, z, 9.6, .5, 9.6, 0xd2883d); for (const s of [-1, 1]) { Art.clockFace(k, x, h - 4.4, z + s * 4.56, s > 0 ? 0 : pi, 3.6); Art.clockFace(k, x + s * 4.56, h - 4.4, z, s * pi / 2, 3.6); } k.cyl(x, h + 4.6, z, 7, 8.6, 0x36505a, 'works', 4, .5); k.cyl(x, h + 10, z, .6, 3.4, 0xd2883d, 'paint', 8, .04); }, .4);
      });
    },
    hmesa(k) {
      motel(k, LOOK.hmesa);
      k.backdrop(() => {
        k.box(0, -23.6, 0, 320, 1.6, 320, 0xb5653f, 'dirt');
        // the railway runs along the canyon floor and over a trestle, with the Canyon Express on it
        for (const x of [-39, 39]) { const y = x < 0 ? -4 : -14; for (let z = -84; z <= 84; z += 6) { k.box(x, y - .4, z, 4.4, .5, 6.1, 0x80563d, 'wood'); for (const s of [-1, 1]) { k.box(x + s * 1.1, y, z, .2, .26, 6.1, 0x485160); k.box(x + s * 1.9, (y - 23) / 2, z, .5, y + 23, .5, 0x62443d, 'wood'); } k.beam([x - 1.9, y - .6, z], [x + 1.9, -22.8, z], .3, 0x704231, 'wood'); }
          Art.locomotive(k, x, y, x < 0 ? -8 : 20, 0, 1.5); for (let i = 0; i < 3; i++) { const z = (x < 0 ? -8 : 20) + 13 + i * 11.6; k.box(x, y + 1.4, z, 3.6, .5, 11, 0x181927); k.box(x, y + 3.6, z, 3.5, 3.9, 10.6, [0xad4f30, 0x4a6a63, 0xb3854a][i], 'wood'); k.box(x, y + 5.7, z, 3.8, .4, 11, 0x433737, 'works'); for (const q of [-4, 4]) k.pipe([x - 1.7, y + .7, z + q], [x + 1.7, y + .7, z + q], .65, 0x181927); } }
        round(15, 72, (x, z, a, i) => { let y = -23; for (let n = 0; n < 4; n++) { const h = 5 + k.r() * 7, r = 15 - n * 2.4; k.mesh(drum, x, y + h / 2, z, r, h, r, [0xc0784d, 0xb0623c, 0xd08a58, 0xa85a38][(n + i) % 4], 'concrete'); y += h; if (n > 1 && i % 2) break; } });
        for (const [x, z] of [[-56, 44], [54, 50], [57, -30]]) { Art.tank(k, x, -22, z, 4, 24, 0xb4a181, 0x8c3f32); Art.stack(k, x + 7, -22, z, 34, 1.4, 0xa04d3a, false); }
      });
    },
  });
  const SKY = {
    hmelt: ['furnace', 0x210c19, 0x471114, .13, 2, 1.26, .422, .78], hneon: ['midnight', 0x0c0926, 0x130721, .11, 2, 1.4, .54, .69],
    hquay: ['seaport', 0x4377a2, 0x365b76, .19, 2, 1.25, .328, 1, 'inland'], htemple: ['temple', 0x3b7f77, 0x376352, .092, 2, 1.32, .417, .91],
    hclock: ['steeples', 0x262438, 0x76495b, .134, 2, 1.43, .434], hmesa: ['canyon', 0x69b4cd, 0xda9468, .085, 2, 1.213, .368, .973],
    hmaple: ['stratus', 0x2363ac, 0xc9d8f3, .127, 2, 1.62, .478, .99], hcrater: ['orbit', 0x060615, 0x060c1a, .218, 1, 1.94, .519, .86],
    hfrost: ['solstice', 0x86b4d6, 0xdfeaf2, .15, 2, 1.38, .36, 1],
  };
  for (const k of N.MAPS) { const t = LOOK[k].theme; Art.worlds[k] = { sky: SKY[k], light: { hemi: t.hemi, sun: t.sun, fog: t.fog }, pit: true, build: BUILD[k] }; }
})();
