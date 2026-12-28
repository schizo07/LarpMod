// Chaos Jenga maps: Classic, Moon, Volcano and Winter. One layout (plinth, launch deck and lobby island) with
// different physics (J.WORLDS in sim.js) and scenery. The tower itself is drawn by client.js.
(function () {
  'use strict';
  const LM = window.LM, J = LM.Jenga, S = J.S;
  const LOOK = {
    jclassic: { rock: 0x9a8a72, top: 0x7fae5a, kind: 'grass', deck: 0x3d6fa5, trim: 0xf2b33d, blocks: [0xe0b273, 0xd6a462, 0xe8bd82, 0xcf9a58, 0xdcab6b],
      theme: { bg: 0x8fc7ee, sky: [0x3b86d0, 0xd9eefa, 0x9cc59a], clouds: 1, fog: [0xc6e2f2, 70, 240], hemi: [0xffffff, 0xa89c86, .86], sun: [0xfff0d0, .8, [14, 24, 18]], floor: 'grass', trim: 'metal' } },
    jmoon: { rock: 0x8b8d99, top: 0xa9abb8, kind: 'concrete', deck: 0xd8dce6, trim: 0xff7a3c, blocks: [0xc7c3d6, 0xb6b4cb, 0xd3cfdd, 0xa9a8c2, 0xc0bccf],
      theme: { bg: 0x080816, sky: [0x04040d, 0x12142c, 0x070713], stars: 1, fog: [0x10122a, 80, 260], hemi: [0xdfe4ff, 0x4a4668, .74], sun: [0xfff6e2, .95, [-18, 20, 12]], floor: 'concrete', trim: 'metal' } },
    jvolcano: { rock: 0x4a3036, top: 0x5b3b3c, kind: 'stone', deck: 0x4b4a55, trim: 0xffa02e, blocks: [0xb9774a, 0xa9673f, 0xc98956, 0x965635, 0xb06e45],
      theme: { bg: 0x3a1218, sky: [0x210c19, 0x9a3a1c, 0x471114], fog: [0x6a2a20, 55, 190], hemi: [0xffd0b0, 0xff5a20, .72], sun: [0xffb384, .74, [-14, 18, 14]], floor: 'stone', trim: 'metal' } },
    jwinter: { rock: 0x8fa9bd, top: 0xf2f9ff, kind: 'snow', deck: 0xb8483c, trim: 0xf6fbff, snow: true, blocks: [0xd9c3a0, 0xcfb692, 0xe2cfae, 0xc7ac86, 0xd6be99],
      theme: { bg: 0xdbeaf5, sky: [0x86b4d6, 0xf3f9ff, 0xdfeaf2], clouds: 1, fog: [0xe4f0f8, 45, 170], hemi: [0xffffff, 0xc2d4e4, .95], sun: [0xfffaf0, .6, [12, 22, 14]], floor: 'snow', trim: 'metal' } },
  };
  J.LOOK = LOOK;
  function map(key) {
    const L = LOOK[key], K = J.WORLDS[key], boxes = [], e = S.L / 2, h = S.hole, w = e - h, low = K.lava ? 5.5 : 26;
    // centre x and z, underside, size, colour, flag (0 solid, 1 looks only, 2 invisible), surface
    const box = (x, y, z, sx, sy, sz, c, flag = 0, kind = 'none') => boxes.push([x, y, z, sx, sy, sz, c, flag, kind]);
    // plinth: four slabs around the escape hole
    const base = 0x4b4038, stone = K.lava ? 'stone' : 'concrete';
    for (const s of [-1, 1]) {
      box(s * (h + w / 2), -low, 0, w, low, S.L, L.rock, 0, stone);
      box(0, -low, s * (h + w / 2), h * 2, low, w, L.rock, 0, stone);
      box(s * (h + .09), .002, 0, .18, .02, h * 2 + .36, L.trim, 1); box(0, .002, s * (h + .09), h * 2, .02, .18, L.trim, 1);
    }
    box(0, -3.4, 0, h * 2, .3, h * 2, 0x020204, 1);
    for (const s of [-1, 1]) for (const [x, z, sx, sz] of [[s * (h - .01), 0, .02, h * 2], [0, s * (h - .01), h * 2, .02]]) box(x, -3.4, z, sx, 3.38, sz, 0x08070a, 1);
    // launch deck and the mast the launcher climbs, behind the attacker
    const C = S.car, dz = C.z + 1.5;
    box(0, -2, dz, C.x * 2 + 8, 1.2, 8, L.deck, 0, 'metal'); box(0, -.8, dz - 3.9, C.x * 2 + 8, .3, .2, L.trim, 1);
    box(0, -low, dz, 6, low - 2, 6, base, 0, stone);
    for (const s of [-1, 1]) box(s * (C.x + 3.2), -.8, dz + 2.6, .8, C.y1 + 5, .8, L.deck, 1, 'metal');
    for (let y = 3; y < C.y1 + 4; y += 6) box(0, y, dz + 2.8, C.x * 2 + 6.4, .35, .35, L.trim, 1, 'metal');
    // lobby island
    const I = S.island;
    box(I.x, I.y - .5, I.z, I.r * 2, .5, I.r * 2, L.top, 0, L.kind); box(I.x, I.y - 2, I.z, I.r * 2 - .8, 1.5, I.r * 2 - .8, L.rock, 0, stone); box(I.x, I.y - 4.5, I.z, I.r * 1.3, 2.5, I.r * 1.3, L.rock, 0, stone);
    for (const s of [-1, 1]) { box(I.x + s * 3, I.y, I.z + 4.6, .22, 3.4, .22, base, 0, 'wood'); }
    box(I.x, I.y + 1.3, I.z + 4.6, 6.6, 2.4, .16, 0x2b2430, 0, 'wood');
    box(I.x - 4, I.y, I.z - 1, .5, .45, 3, 0x9b6b3f, 0, 'wood'); box(I.x + 4, I.y, I.z - 1, .5, .45, 3, 0x9b6b3f, 0, 'wood');
    return {
      title: K.title, boxes, props: [], bounds: [-32, 32, -28, 36], pit: [K.lava || -44, K.lava ? 0x5a1c12 : 0x2c3350, 0],
      spawns: Array.from({ length: J.MAX }, (_, i) => [(i % 5 - 2) * 1.7, (Math.floor(i / 5) - 2) * 1.7, S.top]),
      signs: [], theme: Object.assign({ phong: 1 }, L.theme),
    };
  }
  J.MAPS = Object.keys(J.WORLDS);
  for (const k of J.MAPS) { LM.MAPS[k] = () => map(k); LM.MAP_TITLES[k] = J.WORLDS[k].title; }
  LM.MAP_MODES.trash = J.MAPS.slice();

  // ---------- scenery, only where the drawing engine is loaded ----------
  const Art = LM.Art;
  if (!Art || !Art.worlds) return;
  const pi = Math.PI, ring = (k, n, r0, r1, draw) => { for (let i = 0; i < n; i++) { const a = i / n * pi * 2 + k.r() * .3, r = r0 + k.r() * (r1 - r0); draw(Math.cos(a) * r, Math.sin(a) * r, i); } };
  function under(k, L, moss) {   // floating rock under the island, the deck and the plinth
    const I = S.island;
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1 + i * .5; Art.rock(k, I.x + Math.cos(a) * r, I.y - 3.4 - (9 - i) * .5, I.z + Math.sin(a) * r, 2.4, 2.2 + (9 - i) * .35, 2.4, i % 3 ? L.rock : moss); }
    // Riveted lift towers with cross-braces, cable guides and a beacon at each end.
    const steel=0x293042, gold=0xffce6c, z=S.car.z+4.3;
    for(const s of [-1,1]){
      const x=s*(S.car.x+3.2);
      for(const b of [-1,1]) k.box(x+b*.58,15,z,.16,32,.26,steel,'alloy');
      for(let i=0;i<10;i++){
        const y=i*3;
        k.beam([x-.55,y,z],[x+.55,y+3,z],.14,L.deck,'alloy');
        k.beam([x+.55,y,z],[x-.55,y+3,z],.14,L.deck,'alloy');
        k.box(x,y,z,1.54,.21,.5,steel,'alloy');
        k.box(x,y+.25,z-.3,.66,.12,.15,L.trim,'paint');
      }
      k.cyl(x,31,z,.42,.36,steel,'alloy');
      k.cyl(x,31.5,z,.25,.78,gold,'lit');k.halo(x,31.6,z,gold,3,.75);
      k.cable([x,30,z],[s*5.4,30,z],1.2,.045,steel,'alloy');
      for(let i=0;i<4;i++){
        const y=I.y-1.2-i*.25;
        k.box(I.x+s*4.95,y,I.z,.4,.25,9-i*1.1,L.deck,'alloy');
      }
      for(const dx of [-1,1]){
        k.box(I.x+dx*5,I.y+.015,I.z+4.7*s,1.38,.025,.14,L.trim,'paint');
        k.box(I.x+dx*5.61,I.y+.015,I.z+4.1*s,.14,.025,1.2,L.trim,'paint');
      }
    }
    k.backdrop(()=>{
      // Distinct middle-distance silhouettes between the pit and the sky.
      for(const s of [-1,1]) k.at(s*32,0,-31,s*-.4,()=>{
        if(L===LOOK.jmoon){
          k.cyl(0,5,0,1.7,19,steel,'alloy');
          for(let i=0;i<3;i++)k.cyl(0,3+i*5,0,2.1,.8,L.trim,'paint');
          k.cyl(0,16,0,1.7,4,0xc9d7ef,'alloy',16,7);
          k.cyl(0,18,0,7,.28,0x65dfff,'lit',16);
          k.cyl(0,20,0,.14,6,steel,'alloy');
          for(const a of [-1,1]){
            k.beam([0,22,0],[a*6,18,0],.14,steel,'alloy');
            k.box(a*9,7,0,14,.45,1,steel,'alloy');
            for(let j=0;j<4;j++)k.box(a*(4.6+3.15*j),7,.6,3,5,.3,0x254985,'paint',-.32);
          }
          k.halo(0,22.8,0,0x65dfff,5,.8);
        }else if(L===LOOK.jvolcano){
          for(let i=0;i<3;i++){
            const x=i*6-6,y=12+i*4;
            k.cyl(x,y/2-3,0,3,y+6,steel,'alloy',12,2);
            for(let j=0;j<5;j++)k.cyl(x,y-j*3,0,2.25+j*.14,.33,0x7c4640,'alloy');
            k.cyl(x,y+.1,0,1.94,.25,0xff8739,'lit');
            k.halo(x,y+.6,0,0xff682a,8,.78);
            k.pipe([x,3,1],[x,3,6],.91,0x6f4846,'alloy');
            k.pipe([x,3,6],[x,-6,6],.88,0x86524b,'alloy');
          }
          k.box(0,9,2.8,20,1.2,1,steel,'alloy');
          for(let j=-4;j<=4;j++)k.box(j*2,9,3.35,1,.44,.1,gold,'lit');
        }else{
          const snow=!!L.snow;
          Art.rock(k,0,-6,0,14,13,13,L.rock);
          k.cyl(0,1,0,11,1.3,L.top,'paint',12);
          if(snow){
            k.box(0,4,0,13,5,8,0x823f34,'wood');
            for(const d of [-1,1])k.box(0,8,d*2.42,15,.68,6.2,0xf2fbff,'snow',d*.54);
            for(let j=-2;j<=2;j++){
              k.box(j*2.45,4,4.1,1.8,2,.22,steel,'alloy');
              for(const q of [-1,1]) k.box(j*2.45+q*.39,4,4.26,.68,1.65,.1,gold,'lit');
            }
            k.box(-4,9,1,1.4,5,1.4,steel,'stone');
            k.halo(0,4,4.8,gold,9,.52);
          }else{
            k.cyl(0,7,0,3.5,11,0xf6cf8b,'paint',10,2);
            k.cyl(0,14,0,3.3,3,0xaf473a,'paint',10,.15);
            k.pipe([0,10,0],[0,10,3],.48,steel,'alloy');
            for(let j=0;j<4;j++){
              const a=.47+j*pi/2;
              k.beam([0,10,3],[7*Math.cos(a),10+7*Math.sin(a),3],.24,steel,'wood');
              k.box(4.8*Math.cos(a),10+4.8*Math.sin(a),3.2,4,1.1,.14,0xf0dc9d,'paint',0,0,a);
            }
          }
        }
      });
    });
    k.sign(I.x, I.y + 2.5, I.z + 4.5, 6, 1.5, 'LOBBY ISLAND', 0x2b2430, 0xffe2a8, pi);
    k.sign(0, S.car.y1 + 2.4, S.car.z + 4.1, 12, 2.4, 'CHAOS JENGA', 0x2b2430, 0xffc534, pi);
  }
  const BUILD = {
    jclassic(k, w, root) {
      under(k, LOOK.jclassic, 0x7fae5a);
      k.backdrop(() => { ring(k, 13, 62, 110, (x, z, i) => { const s = 7 + k.r() * 10, y = -26 + k.r() * 22; Art.rock(k, x, y, z, s, s * .8, s, 0x9a8a72); k.cyl(x, y + s * .62, z, s * .82, 1.2, i % 2 ? 0x7fae5a : 0x93bb62, 'paint', 12); if (i % 3 === 0) for (let j = 0; j < 4; j++) k.box(x + (k.r() - .5) * s, y + s * .7 + 1.4 + j * 2.1, z + (k.r() - .5), 6, 2, 2, j % 2 ? 0xe0b273 : 0xcf9a58, 'wood', 0, j % 2 * pi / 2); }); });
    },
    jmoon(k) {
      under(k, LOOK.jmoon, 0x777a8a);
      k.backdrop(() => {
        ring(k, 26, 48, 120, (x, z) => { const s = 5 + k.r() * 13; Art.rock(k, x, -34 + k.r() * 9, z, s * 1.6, s * .7, s * 1.5, 0x83869a); });
        ring(k, 8, 60, 90, (x, z) => { k.cyl(x, -27, z, 7, 1.6, 0x9a9daf, 'paint', 18, 5.4); });
        k.at(34, 2, -48, .5, () => { k.cyl(0, 0, 0, 2.2, 9, 0xe7e9f2, 'alloy', 12); k.cyl(0, 6, 0, 2.2, 3.4, 0xff7a3c, 'paint', 12, .3); for (let i = 0; i < 3; i++) k.box(Math.cos(i * 2.09) * 2.4, -4, Math.sin(i * 2.09) * 2.4, 1.1, 3.4, 1.1, 0xff7a3c); });
      });
    },
    jvolcano(k, w, root) {
      under(k, LOOK.jvolcano, 0x3a2428);
      Art.weather(k, root, 'ash', 900);
      Art.liquid(k, root, -5, 0x461020, 0xf24b16, 0xffdf77, 0x8d2311, true);
      k.backdrop(() => {
        ring(k, 22, 46, 100, (x, z, i) => { const s = 5 + k.r() * 9; Art.rock(k, x, -4, z, s, s * (1 + k.r()), s, i % 2 ? 0x4a3036 : 0x3a252b); });
        for (let i = 0; i < 9; i++) k.cyl(-20 + i * .4, i * 5 - 6, -112, 46 - i * 4.4, 5.1, i % 2 ? 0x3d262b : 0x472d31, 'stone', 14, 42 - i * 4.4);
        k.cyl(-17, 40, -112, 6, 1, 0xff6a22, 'lit', 14); k.halo(-17, 42, -112, 0xff5a1a, 40, .8);
      });
      for (const [x, z] of [[-9, -9], [10, -8], [-11, 6], [11, 9]]) k.halo(x, -4, z, 0xff5a1a, 9, .5);
    },
    jwinter(k, w, root) {
      under(k, LOOK.jwinter, 0xf2f9ff);
      Art.weather(k, root, 'snow', 1900);
      k.backdrop(() => { ring(k, 26, 46, 105, (x, z, i) => { const s = 5 + k.r() * 11, y = -26 + k.r() * 10; Art.rock(k, x, y, z, s, s * 1.1, s, 0x8fa9bd); Art.rock(k, x, y + s * .5, z, s * .86, s * .7, s * .86, 0xf2f9ff, 'snow'); if (i % 2) for (let j = 0; j < 3; j++) k.cyl(x, y + s + 1 + j * 1.7, z, 2.6 - j * .7, 2.4, j % 2 ? 0x2f6b56 : 0x3a7c62, 'paint', 9, .2); }); });
    },
  };
  const SKY = {
    jclassic: ['stratus', 0x2363ac, 0xc9d8f3, .127, 2, 1.62, .478, .99], jmoon: ['orbit', 0x060615, 0x060c1a, .218, 1, 1.94, .519, .86],
    jvolcano: ['furnace', 0x210c19, 0x471114, .13, 2, 1.26, .422, .78], jwinter: ['solstice', 0x86b4d6, 0xdfeaf2, .15, 2, 1.38, .36, 1],
  };
  for (const k of J.MAPS) { const t = LOOK[k].theme; Art.worlds[k] = { sky: SKY[k], light: { hemi: t.hemi, sun: t.sun, fog: t.fog }, pit: true, build: BUILD[k] }; }
})();
