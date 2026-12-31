// Worst Neighbours Ever maps: Maple Rise, Crater Close and Frostbite Grove. The plots and houses move, so client.js
// draws them; the map itself holds only what never moves: the Motel where people who are out wait, and the scenery.
(function () {
  'use strict';
  const LM = window.LM, N = LM.Hood, S = N.S;
  const LOOK = N.LOOK = {
    hmaple: { grass: [0x7fbf5a, 0x6fae4e], dirt: 0x8a6a4a, rock: 0x8f7f6a, path: 0xd8c7a4, roofs: [0x8a3b32, 0x3c4f66, 0x5a4a3a, 0x7a5b2a], chimney: 0xa8563f, trim: 0xf6f0e2,
      theme: { bg: 0x8fc7ee, sky: [0x3b86d0, 0xd9eefa, 0x9cc59a], clouds: 1, fog: [0xc6e2f2, 80, 260], hemi: [0xffffff, 0xa89c86, .86], sun: [0xfff0d0, .8, [14, 24, 18]], floor: 'grass', trim: 'metal' } },
    hcrater: { grass: [0x9aa1b8, 0x8a90a8], dirt: 0x5f6275, rock: 0x777a8c, path: 0xc9ccd8, roofs: [0x3d4a7a, 0x6b3d7a, 0x2f5f6b, 0x7a4a3d], chimney: 0x8b8fa3, trim: 0xe8ecff,
      theme: { bg: 0x080816, sky: [0x04040d, 0x12142c, 0x070713], stars: 1, fog: [0x10122a, 90, 280], hemi: [0xdfe4ff, 0x4a4668, .78], sun: [0xfff6e2, .95, [-18, 20, 12]], floor: 'concrete', trim: 'metal' } },
    hfrost: { grass: [0xf2f8ff, 0xe4eef8], dirt: 0x8fa9bd, rock: 0x7f98ad, path: 0xb9d2e6, roofs: [0x8c3a32, 0x2f5a4e, 0x4a4060, 0x7a5a32], chimney: 0x9b4f3f, trim: 0xffffff, snow: true,
      theme: { bg: 0xdbeaf5, sky: [0x86b4d6, 0xf3f9ff, 0xdfeaf2], clouds: 1, fog: [0xe4f0f8, 55, 190], hemi: [0xffffff, 0xc2d4e4, .95], sun: [0xfffaf0, .6, [12, 22, 14]], floor: 'snow', trim: 'metal' } },
  };
  function map(key) {
    const L = LOOK[key], boxes = [], I = S.isle;
    const box = (x, y, z, sx, sy, sz, c, flag = 0, kind = 'none') => boxes.push([x, y, z, sx, sy, sz, c, flag, kind]);
    // the Motel: a lawn with a sign, for people who are out
    box(I.x, I.y - .5, I.z, I.r * 2, .5, I.r * 2, L.grass[0], 0, LOOK[key].snow ? 'snow' : 'grass');
    box(I.x, I.y - 2.5, I.z, I.r * 2 - 1, 2, I.r * 2 - 1, L.rock, 0, 'stone');
    box(I.x, I.y - 5, I.z, I.r * 1.2, 2.5, I.r * 1.2, L.rock, 0, 'stone');
    for (const s of [-1, 1]) box(I.x + s * 3, I.y, I.z - 4.6, .22, 3.4, .22, 0x4b4038, 0, 'wood');
    box(I.x, I.y + 1.3, I.z - 4.6, 6.6, 2.2, .16, 0x2b2430, 0, 'wood');
    box(I.x - 4, I.y, I.z + 1, .5, .45, 3, 0x9b6b3f, 0, 'wood'); box(I.x + 4, I.y, I.z + 1, .5, .45, 3, 0x9b6b3f, 0, 'wood');
    return {
      title: N.WORLDS[key].title, boxes, props: [], bounds: [-46, 46, -64, 46], pit: [-60, LOOK[key].snow ? 0xb9cde0 : 0x2c3350, 0],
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
    for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 1 + i * .5; Art.rock(k, I.x + Math.cos(a) * r, I.y - 3.4 - (7 - i) * .5, I.z + Math.sin(a) * r, 2.4, 2.2 + (7 - i) * .35, 2.4, L.rock); }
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
  const SKY = {
    hmaple: ['stratus', 0x2363ac, 0xc9d8f3, .127, 2, 1.62, .478, .99], hcrater: ['orbit', 0x060615, 0x060c1a, .218, 1, 1.94, .519, .86],
    hfrost: ['solstice', 0x86b4d6, 0xdfeaf2, .15, 2, 1.38, .36, 1],
  };
  for (const k of N.MAPS) { const t = LOOK[k].theme; Art.worlds[k] = { sky: SKY[k], light: { hemi: t.hemi, sun: t.sun, fog: t.fog }, pit: true, build: BUILD[k] }; }
})();
