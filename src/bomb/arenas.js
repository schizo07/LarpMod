// Bomb Brawl arenas: toy-block stages built from a handful of boxes and ramps.
// The camera looks along -Z from above, so x runs across the screen and +z is nearest the viewer.
// Each arena lists what every game needs (spawns, flags, hill, goals, checkpoints, path), and `games` says which
// games can be played on it. The physics uses `solids`; client.js draws the same list, so what you see is what you hit.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {}, X = LM.Bomb;

  function kit() {
    const solids = [];
    const K = {
      solids,
      // from x1 to x2, y1 to y2, z1 to z2
      box(x1, x2, y1, y2, z1, z2, o) { solids.push(X.solid([(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2], [(x2 - x1) / 2, (y2 - y1) / 2, (z2 - z1) / 2], null, o)); return K; },
      // a plank whose upper face runs from one point to another
      ramp(a, b, width, o) {
        const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d), u = d.map(v => v / L), g = Math.hypot(u[0], u[2]), s = [u[2] / g, 0, -u[0] / g], th = (o && o.th) || .4;
        const n = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]].map(v => v * (u[2] * s[0] - u[0] * s[2] < 0 ? -1 : 1));
        solids.push(X.solid(a.map((v, i) => (v + b[i]) / 2 - n[i] * th / 2), [L / 2, th / 2, width / 2], [u, n, s], Object.assign({ ramp: 1 }, o))); return K;
      },
      // a humped bridge along x
      arch(x1, x2, z, y, rise, width, o) { const n = 6; for (let i = 0; i < n; i++) { const p = k => [x1 + (x2 - x1) * k / n, y + rise * Math.sin(Math.PI * k / n), z]; K.ramp(p(i), p(i + 1), width, o); } return K; },
      // a block turned about its middle
      turn(x, y1, y2, z, w, d, yaw, o) { const c = Math.cos(yaw), s = Math.sin(yaw); solids.push(X.solid([x, (y1 + y2) / 2, z], [w / 2, (y2 - y1) / 2, d / 2], [[c, 0, -s], [0, 1, 0], [s, 0, c]], o)); return K; },
    };
    return K;
  }
  const both = f => { f(-1); f(1); };
  const span = (K, s, a, b, ...r) => K.box(s < 0 ? -b : a, s < 0 ? -a : b, ...r);
  const pine = { k: 'wood', tint: 0xeac48b }, oak = { k: 'wood', tint: 0xd59d53 }, birch = { k: 'wood', tint: 0xf0d3a0 }, dark = { k: 'wood', tint: 0x7d4f34 }, red = { k: 'wood', tint: 0xcf5b46 }, blue = { k: 'wood', tint: 0x4a86c5 }, stone = { k: 'stone', tint: 0x7a7e4d }, slab = { k: 'stone', tint: 0xdac179 }, moss = { k: 'stone', tint: 0x739046 };
  const mirror = list => list.concat(list.map(([x, z, y]) => [-x, z, y]));
  const T = (red) => ({ red, blue: red.map(([x, z, y]) => [-x, z, y]) });
  const ALL = ['dm', 'elim', 'koth', 'keep'], TEAM = ['ctf', 'assault', 'conquest'], WAVES = ['onslaught', 'ninja', 'last'];

  const A = X.ARENAS = {
    bbtrestle: {
      title:'Switchyard Heights',scene:'timber',killY:-6,view:[-10.6,10.6,-1,3.4,-6.5,6.5],
      games:[...ALL,...TEAM,'meteor','last'],
      build(K){
        both(s=>{
          span(K,s,5,10,-1,0,-6,6,s<0?red:blue);
          for(const z of [-4.8,4.8])span(K,s,6,9,-6,-1,z-.8,z+.8,dark);
          K.ramp([s*5.1,0,-4.6],[s*2.2,1.6,-4.6],2.7,oak);
          span(K,s,6.4,7.3,0,1.2,-2.7,-1.4,dark);
          span(K,s,6.4,7.3,0,1.2,1.4,2.7,dark);
        });
        K.box(-2.25,2.25,.95,1.6,-6,-3.2,birch);
        K.box(-5,5,-.55,0,-1.25,1.25,pine);
        K.box(-5,5,-.55,0,4,5.6,oak);
        for(const x of [-1.65,1.65])K.box(x-.28,x+.28,-6,.95,-5.6,-3.6,dark);
      },
      free:mirror([[-9,-4,0],[-9,4,0],[-6,-.3,0],[-2,4.8,0]]),
      teams:T([[-9,-4,0],[-9,4,0],[-8,-1,0],[-8,1,0]]),flags:T([[-9,0,0]]),
      hill:[0,-4.6,1.6,1.3],points:[[-8,0,0],[0,-4.6,1.6],[0,0,0],[0,4.8,0],[8,0,0]],
      boxes:[[0,-4.6,1.6],[0,4.8,0],...mirror([[-5.8,2,0],[-8,-3.8,0]])],
      tnt:mirror([[-3.2,0,0]]),foes:mirror([[-8,-5,0],[-7,5,0]])
    },
    bbsundae: {
      title:'Cherry Summit',scene:'table',killY:-5,view:[-10,10,-1,3.6,-7,7],
      games:[...ALL,'conquest','meteor','onslaught','last'],
      build(K){
        const jam={k:'sugar',tint:0xc34965},mint={k:'sugar',tint:0x5eab98};
        K.box(-2.6,2.6,-3,1.65,-2.6,2.6,jam);
        both(s=>{
          span(K,s,6,9.5,-1,0,-6.5,6.5,mint);
          K.box(-6,6,-1,0,s*5-1.5,s*5+1.5,birch);
          K.ramp([s*6.1,0,0],[s*2.5,1.65,0],2.55,pine);
          K.ramp([0,0,s*4.5],[0,1.65,s*2.5],2.15,oak);
          for(const z of [-3,3])span(K,s,7.3,8.3,0,1.1,z-.5,z+.5,jam);
        });
      },
      free:mirror([[-8,-5,0],[-8,5,0],[-3,-5,0],[-3,5,0]]),
      teams:T([[-8,-5,0],[-8,5,0],[-8,-1,0],[-8,1,0]]),hill:[0,0,1.65,2],
      points:[[-8,0,0],[0,0,1.65],[8,0,0]],foes:mirror([[-7,-5,0],[-7,5,0]]),
      boxes:mirror([[-8,0,0],[-4,5,0],[-4,-5,0]]),tnt:[[0,-1.8,1.65],[0,1.8,1.65]]
    },
    bbfort: {
      title:'Pinecone Fort',scene:'yard',enclosed:true,killY:-6,view:[-9.4,9.4,-.8,2.6,-6.5,6.5],
      games:[...ALL,...TEAM,'meteor','onslaught','last'],
      build(K){
        K.box(-9,9,-1,0,-6,6,{k:'felt',tint:0x679162});
        const rail={...oak,wall:1},stop={wall:1,hide:1};
        both(s=>{
          for(const o of [rail,stop]){
            const h=o.hide?14:.72;
            span(K,s,8.7,9.5,-1,h,-6.4,6.4,o);
            K.box(-9,9,-1,h,s*6-.35,s*6+.35,o);
          }
          span(K,s,3,4,0,1.48,-2.5,2.5,s<0?red:blue);
          span(K,s,4,5.5,0,.78,s*2-.5,s*2+.5,pine);
          K.box(-1.6,1.6,0,.82,s*3.9-.45,s*3.9+.45,dark);
        });
      },
      free:mirror([[-7,-4,0],[-7,4,0],[-6,0,0],[-2,1,0]]),
      teams:T([[-7,-4,0],[-7,4,0],[-6,-1,0],[-6,1,0]]),flags:T([[-7.7,0,0]]),
      hill:[0,0,0,2.1],points:[[-7,0,0],[0,0,0],[7,0,0]],foes:mirror([[-7,-4,0],[-7,4,0]]),
      boxes:mirror([[-3.5,-4,0],[-3.5,4,0],[-1.7,0,0]]),tnt:mirror([[-5.6,0,0]])
    },
    // A long front deck, a spool in the pit, and two high decks joined by one narrow plank.
    bbyard: {
      title: 'Timber Yard', scene: 'yard', killY: -5, view: [-10.6, 10.6, -.8, 3.6, -7, 7.2], games: [...ALL, ...TEAM, 'onslaught', 'last','parcel','practice'],
      build(K) {
        K.box(-10, 10, -1.2, 0, 3, 7, pine); both(s => {
          span(K, s, 2, 10, 1.4, 2.2, -7, -3, birch); span(K, s, 7.6, 9.4, -3, 1.4, -6.4, -4.2, dark); span(K, s, 2.6, 4, -3, 1.4, -6.4, -4.2, dark);
          K.ramp([s * 8.4, 0, 3.1], [s * 8.4, 2.2, -3.1], 3.2, oak);
          for (let i = 0; i < 3; i++) span(K, s, 10, 10.6, -1.2 + i * 1.1, 1 + i * 1.1, 1.6 - i * 2.6, 3.8 - i * 2.6, Object.assign({}, i % 2 ? oak : pine));
        });
        K.box(-2.05, 2.05, 2, 2.2, -5.6, -4.3, oak);
        K.box(-2.2, 2.2, -.3, .9, -1.7, 1.3, red); K.box(-1.2, 1.2, -3, -.3, -1, .8, dark); K.ramp([0, 0, 3.1], [0, .9, 1.25], 2, oak);
      },
      free: [[-8.6, 5.6, 0], [8.6, 5.6, 0], [-3, 5.8, 0], [3, 5.8, 0], [-8.6, -5, 2.2], [8.6, -5, 2.2], [-3.4, -5, 2.2], [3.4, -5, 2.2]],
      teams: T([[-8.8, 5, 0], [-7, 6, 0], [-8.4, -5, 2.2], [-6.4, -6, 2.2]]), flags: T([[-9.1, 6, 0]]), points: [[-9.1, 6, 0], [-6, -5, 2.2], [0, 0, .9], [6, -5, 2.2], [9.1, 6, 0]],
      hill: [0, -.2, .9, 1.7], boxes: [[-9, 4, 0], [9, 4, 0], [-3, -6.2, 2.2], [3, -6.2, 2.2], [0, 6.2, 0], [0, -.9, .9]], tnt: [[0, 4.4, 0], [-9.2, -6.2, 2.2], [9.2, -6.2, 2.2]],
      foes: [[-8.6, -5.4, 2.2], [8.6, -5.4, 2.2], [-3, -5, 2.2], [3, -5, 2.2]],
    },
    // Stone islets in warm mist: green lowlands, terraces behind them, a humped bridge and three stepping stones.
    bbisles: {
      title: 'Lantern Isles', scene: 'mist', killY: -5, view: [-10.8, 10.8, -.6, 4, -7, 6.8], games: [...ALL, ...TEAM, 'ninja', 'last'],
      build(K) {
        both(s => {
          span(K, s, 2.4, 10.4, -2.4, 0, 1, 6.6, moss); span(K, s, 4.2, 10.4, -1.4, 2, -6.6, -2.4, stone); span(K, s, 4.2, 10.4, 2, 2.1, -6.6, -2.4, slab);
          K.ramp([s * 5.6, 0, 2.6], [s * 5.6, 2.1, -2.5], 1.8, birch); span(K, s, 8.6, 10.4, 0, .9, 1, 3, stone); span(K, s, 9, 10.4, 2.1, 3, -6.6, -5, stone);
          K.turn(s * 2.35, -1.2, 2.05, -4.6, 1.5, 1.5, .5 * s, slab);
        });
        K.turn(0, -1.2, 2.05, -4.8, 1.6, 1.6, .2, slab); K.arch(-2.6, 2.6, 4.4, -.02, .8, 1.9, Object.assign({ th: .6 }, stone));
      },
      free: [[-9, 5.4, 0], [9, 5.4, 0], [-3.6, 5.6, 0], [3.6, 5.6, 0], [-8, -3.4, 2.1], [8, -3.4, 2.1], [-5.2, -5.6, 2.1], [5.2, -5.6, 2.1]],
      teams: T([[-9, 5.4, 0], [-7.4, 4.2, 0], [-8, -3.6, 2.1], [-6, -5.4, 2.1]]), flags: T([[-9.4, 5.8, 0]]), points: [[-9.4, 5.8, 0], [-7.4, -4.6, 2.1], [0, 4.4, .78], [7.4, -4.6, 2.1], [9.4, 5.8, 0]],
      hill: [0, 4.4, .75, 1.6], boxes: [[-9.4, 2, .9], [9.4, 2, .9], [-3.2, 1.8, 0], [3.2, 1.8, 0], [0, -4.8, 2.05], [-9.6, -3, 2.1], [9.6, -3, 2.1]], tnt: [[-4.9, -5.8, 2.1], [4.9, -5.8, 2.1], [-9.6, 4, 0], [9.6, 4, 0]],
      foes: [[-8, -5, 2.1], [8, -5, 2.1], [-6, -3.2, 2.1], [6, -3.2, 2.1]],
    },
    // An ice rink sunk into a crate of blocks. Nobody falls out of this one. hockey: everybody skates here, in
    // every game, as on BombSquad's hockey maps.
    bbrink: {
      enclosed: true, hockey: true,
      title: 'Cold Snap Rink', scene: 'rink', killY: -9, view: [-11, 11, -.2, 2.4, -6, 7.2], games: ['hockey', 'dm', 'koth'],
      build(K) {
        const ice = { k: 'ice', tint: 0x97acc8, ice: 1 }, wall = { k: 'trim', tint: 0x47312a, wall: 1 }, air = { hide: 1, wall: 1 };
        K.box(-10.6, 10.6, -.5, 0, -5.6, 5.6, ice);
        both(s => { K.box(-10.6, 10.6, 0, .8, s < 0 ? -6 : 5.4, s < 0 ? -5.4 : 6, wall); K.box(-11, 11, .8, 9, s < 0 ? -6 : 5.4, s < 0 ? -5.4 : 6, air); span(K, s, 10.3, 11, 0, .8, -5.6, 5.6, wall); span(K, s, 10.3, 11, .8, 9, -5.6, 5.6, air);
          both(q => { K.turn(s * 9.75, 0, .8, q * 4.85, 2.4, .6, s * q * Math.PI / 4, wall); K.turn(s * 10.05, 0, 9, q * 5.15, 2.6, .6, s * q * Math.PI / 4, air); });
          both(q => span(K, s, 8.3, 9.35, 0, 1.35, q < 0 ? -1.75 : 1.6, q < 0 ? -1.6 : 1.75, { k: 'net', tint: s < 0 ? 0xe2584c : 0x4a86e0, wall: 1 }));
          span(K, s, 9.3, 9.45, 0, 1.35, -1.75, 1.75, { k: 'net', tint: 0xf0ece0, wall: 1 }); span(K, s, 8.3, 9.45, 1.35, 1.47, -1.75, 1.75, { k: 'net', tint: 0xf0ece0, wall: 1 });
        });
      },
      goals: [[-9.3, -8.45, -1.6, 1.6, 'red'], [8.45, 9.3, -1.6, 1.6, 'blue']], ball: [0, 0, 0],
      free: [[-7, -3.6, 0], [7, -3.6, 0], [-7, 3.6, 0], [7, 3.6, 0], [-2.6, -4, 0], [2.6, -4, 0], [-2.6, 4, 0], [2.6, 4, 0]],
      teams: T([[-5.4, 0, 0], [-4.4, -2.6, 0], [-4.4, 2.6, 0], [-7.2, -3, 0]]), hill: [0, 0, 0, 1.9], boxes: [[-5, -4.4, 0], [5, -4.4, 0], [-5, 4.4, 0], [5, 4.4, 0], [0, -4.4, 0], [0, 4.4, 0]], tnt: [[0, -3.2, 0], [0, 3.2, 0]],
    },
    // Staggered padded screens block direct field goals but leave two cutting lanes.
    bbquilt: {
      enclosed: true,
      title: 'Quilt Bowl', scene: 'quilt', killY: -5, view: [-12.3, 12.3, -.6, 2, -5.8, 5.8], games: ['football', 'ctf', 'assault', 'keep', 'ninja', 'onslaught'],
      build(K) {
        K.box(-12, 12, -1, 0, -5.4, 5.4, { k: 'felt', tint: 0x8d9d4a });
        // Keep the low, visible rail and close the stands above it, including
        // the corners. Use thick backstops so fast throws cannot tunnel out.
        const barrier={wall:1,hide:1};
        both(s=>{
          const z0=s<0?-5.7:5.3, z1=s<0?-5.3:5.7;
          K.box(-12.3,12.3,-1,.42,z0,z1,{k:'trim',tint:0xcf924c,wall:1});
          span(K,s,11.95,12.3,-1,.42,-5.3,5.3,{k:'trim',tint:s<0?0xb94b40:0x3f72b8,wall:1});
          K.box(-14,14,-1,14,s<0?-7:5.3,s<0?-5.3:7,barrier);
          span(K,s,11.95,14,-1,14,-7,7,barrier);
          const pad={k:'felt',tint:s<0?0xc44539:0x366ac1};
          const stripe={k:'felt',tint:0xffedbc};
          span(K,s,3.85,4.85,0,2.92,-2.25,2.25,pad);
          span(K,s,3.85,4.85,2.92,3.08,-2.25,2.25,stripe);
          span(K,s,3.85,4.85,3.08,3.35,-2.25,2.25,pad);
          for(const z of [-4.3,4.3]){
            span(K,s,6.95,7.95,0,1.85,z-1,z+1,pad);
            span(K,s,6.95,7.95,1.85,2,z-1,z+1,stripe);
          }
        });
      },
      ends: [[-12, -9.6, 'red'], [9.6, 12, 'blue']], ball: [0, 0, 0],
      free: [[-8, -3.6, 0], [8, -3.6, 0], [-8, 3.6, 0], [8, 3.6, 0], [-3, -4, 0], [3, -4, 0], [-3, 4, 0], [3, 4, 0]],
      teams: T([[-7, 0, 0], [-6.4, -2.6, 0], [-6.4, 2.6, 0], [-8.6, -1.4, 0]]), flags: T([[-10.8, 0, 0]]), hill: [0, 0, 0, 1.9],
      boxes: [[-5, -4.2, 0], [5, -4.2, 0], [-5, 4.2, 0], [5, 4.2, 0], [0, -4.2, 0], [0, 4.2, 0]], tnt: [[-2, 0, 0], [2, 0, 0]], foes: [[10.6, -3.6, 0], [10.6, 0, 0], [10.6, 3.6, 0], [8.6, -2, 0], [8.6, 2, 0]],
    },
    // A wooden track that climbs one side and drops down the other.
    bbloop: {
      title: 'Plank Speedway', scene: 'yard', killY: -5, view: [-11.3, 11.3, -.6, 2.8, -6.9, 6.9], games: ['race', 'dm', 'elim', 'keep'],
      build(K) {
        K.box(-11, 11, -.8, 0, 3.4, 6.7, pine).box(-11, 11, .8, 1.6, -6.7, -3.4, birch); both(s => { K.ramp([s * 9.35, 0, 3.5], [s * 9.35, 1.6, -3.5], 3.3, oak); span(K, s, 7.6, 9, -4, .8, -6, -4.2, dark); span(K, s, 11, 11.35, -.8, .5, 3.4, 6.7, red); span(K, s, 11, 11.35, .8, 2.1, -6.7, -3.4, blue); });
        K.box(-3, 3, 0, .22, 3.4, 3.8, red).box(-3, 3, 1.6, 1.82, -3.8, -3.4, blue);
      },
      laps: [[3.4, 5, 0], [9.3, 4.8, 0], [9.3, 0, .8], [8.4, -5, 1.6], [0, -5, 1.6], [-8.4, -5, 1.6], [-9.3, 0, .8], [-9.3, 4.8, 0], [0, 5, 0]], lapR: 1.9,
      grid: [[-1.2, 4.2, 0], [-1.2, 5.8, 0], [-2.6, 4.2, 0], [-2.6, 5.8, 0], [-4, 4.2, 0], [-4, 5.8, 0], [-5.4, 4.2, 0], [-5.4, 5.8, 0]],
      free: [[-8, 5, 0], [8, 5, 0], [-8, -5, 1.6], [8, -5, 1.6], [-2.6, 5.6, 0], [2.6, 5.6, 0], [-2.6, -5.6, 1.6], [2.6, -5.6, 1.6]],
      teams: T([[-8.6, 5, 0], [-6.8, 5.8, 0], [-8.6, -5, 1.6], [-6.8, -5.8, 1.6]]), boxes: [[-5.6, 5, 0], [5.6, 5, 0], [-4.6, -5, 1.6], [4.6, -5, 1.6], [-9.3, 0, .8], [9.3, 0, .8]], tnt: [],
    },
    // A frozen lake with open water in the middle. Everything slides.
    bbfrost: {
      title: 'Frostbite Lagoon', scene: 'frost', killY: -2.6, view: [-10.8, 10.8, -.4, 2, -7, 7], games: ['race', 'dm', 'elim', 'meteor'],
      build(K) {
        const ice = { k: 'ice', tint: 0x9daee3, ice: 1 }, snow = { k: 'snow', tint: 0xe9f1f6 };
        K.box(-10.2, 10.2, -.7, 0, 2.3, 6.4, ice).box(-10.2, 10.2, -.7, 0, -6.4, -2.3, ice); both(s => { span(K, s, 5.2, 10.2, -.7, 0, -2.3, 2.3, ice); both(q => { K.turn(s * 9.6, -.7, .75, q * 5.9, 2.8, 1.2, s * q * .8, snow); K.turn(s * 5, -.7, .3, q * 2.1, 1.7, 1, -s * q * .7, snow); }); });
      },
      laps: [[3.6, 4.4, 0], [7.8, 3.6, 0], [8, 0, 0], [7.6, -3.8, 0], [0, -4.4, 0], [-7.6, -3.8, 0], [-8, 0, 0], [-7.8, 3.6, 0], [0, 4.4, 0]], lapR: 2.2,
      grid: [[-1.2, 3.6, 0], [-1.2, 5.2, 0], [-2.6, 3.6, 0], [-2.6, 5.2, 0], [-4, 3.6, 0], [-4, 5.2, 0], [-5.4, 3.6, 0], [-5.4, 5.2, 0]],
      free: [[-7.6, 3.4, 0], [7.6, 3.4, 0], [-7.6, -3.4, 0], [7.6, -3.4, 0], [-2.6, 4.8, 0], [2.6, 4.8, 0], [-2.6, -4.8, 0], [2.6, -4.8, 0]],
      teams: T([[-8, 3, 0], [-8, -3, 0], [-6.6, 4, 0], [-6.6, -4, 0]]), boxes: [[-8, 0, 0], [8, 0, 0], [0, 4.2, 0], [0, -4.2, 0], [-4, -5, 0], [4, 5, 0]], tnt: [],
    },
    // Five pads and four beams. Whoever holds the middle holds the map.
    bbcross: {
      title: 'Crossbeam Quarry', scene: 'yard', killY: -5, view: [-10.4, 10.4, -.6, 3.2, -6.8, 6.8], games: [...ALL, 'conquest', 'assault', 'meteor', 'last'],
      build(K) {
        K.box(-2.8, 2.8, -.2, .7, -2.2, 2.2, red).box(-1.4, 1.4, -4, -.2, -1.1, 1.1, dark);
        both(s => {
          span(K, s, 5.2, 10, -.8, 0, 2.4, 6.4, pine); span(K, s, 6, 9, -4, -.8, 3.2, 5.6, dark); span(K, s, 5.2, 10, .7, 1.5, -6.4, -2.4, birch); span(K, s, 6, 9, -4, .7, -5.6, -3.2, dark);
          K.ramp([s * 5.5, 0, 3.5], [s * 2.4, .7, 1.2], 1.7, oak); K.ramp([s * 5.5, 1.5, -3.5], [s * 2.4, .7, -1.2], 1.7, oak); K.ramp([s * 8.6, 0, 2.5], [s * 8.6, 1.5, -2.5], 1.7, oak);
          span(K, s, 9.3, 10, 0, .8, 5.6, 6.4, blue);
        });
      },
      free: [[-8.6, 5, 0], [8.6, 5, 0], [-8.6, -5, 1.5], [8.6, -5, 1.5], [-6.2, 5.6, 0], [6.2, 5.6, 0], [-6.2, -5.6, 1.5], [6.2, -5.6, 1.5]],
      teams: T([[-8, 5, 0], [-6.4, 4, 0], [-8, -5, 1.5], [-6.4, -4.4, 1.5]]), flags: T([[-8.8, 4.2, 0]]), points: [[-8, 4.4, 0], [-8, -4.4, 1.5], [0, 0, .7], [8, -4.4, 1.5], [8, 4.4, 0]], hill: [0, 0, .7, 1.7],
      boxes: [[-6, 3, 0], [6, 3, 0], [-9.2, -3, 1.5], [9.2, -3, 1.5], [0, 1.4, .7], [0, -1.4, .7]], tnt: [[-9.2, -5.8, 1.5], [9.2, -5.8, 1.5]], foes: [[-8, -5, 1.5], [8, -5, 1.5], [-6.4, -3.4, 1.5], [6.4, -3.4, 1.5]],
    },
    // A tea table: one broad top, sugar-cube cover and a pile of books to climb.
    bbtable: {
      title: 'Teatime Table', scene: 'table', killY: -5, view: [-9.8, 9.8, -.4, 2.6, -6.6, 6.6], games: ['meteor', 'dm', 'elim', 'koth', 'keep', ...WAVES],
      build(K) {
        const top = { k: 'wood', tint: 0xb97a4c }, sugar = { k: 'sugar', tint: 0xf7f1e4 };
        K.box(-7.4, 7.4, -.7, 0, -6, 6, top); both(s => { span(K, s, 7.4, 9.4, -.7, 0, -4.2, 4.2, top); both(q => K.turn(s * 7.6, -.7, -.004, q * 4.2, 3.4, 2.6, s * q * .73, top)); });
        K.box(-6, -4.6, 0, 1, -3, -1.6, sugar).box(-6, -5.2, 0, .55, -1.6, -.8, sugar).box(4.8, 6.2, 0, 1, 1.4, 2.8, sugar).box(5.6, 6.2, 0, .55, 2.8, 3.5, sugar);
        K.box(1.6, 5, 0, .4, -4.8, -2.4, blue).box(2, 4.8, .4, .8, -4.7, -2.6, red).box(-4.6, -1.8, 0, .4, 2.6, 4.6, { k: 'wood', tint: 0x7aa66a });
      },
      free: [[-7.8, 0, 0], [7.8, 0, 0], [-6, 4.4, 0], [6, 4.6, 0], [-3.4, -5, 0], [0, 5.2, 0], [6.6, -4, 0], [0, -1, 0]],
      teams: T([[-8, 0, 0], [-7, 2.4, 0], [-7.8, -2, 0], [-6, 4.6, 0]]), hill: [0, 0, 0, 1.8], boxes: [[-7.6, -2.4, 0], [7.6, 2.4, 0], [3.4, -3.6, .8], [-3.2, 3.6, .4], [-2, -4.6, 0], [2.4, 4.6, 0]], tnt: [[-3.4, -2.3, 0], [3.4, 2.1, 0]],
      foes: [[-8.4, -2.6, 0], [8.4, 2.6, 0], [-3, -5.2, 0], [3, 5.2, 0], [8.4, -2.6, 0], [-8.4, 2.6, 0]],
    },
    // Three rows joined into a long switchback. Trouble starts at the top left and wants out at the bottom right.
    bbswitch: {
      title: 'Switchback Siding', scene: 'timber', killY: -5, view: [-11.4, 11.4, -.6, 4, -7, 6.8], games: ['runaround', 'onslaught', 'dm', 'elim'],
      build(K) {
        K.box(-11, 11, 1.6, 2.4, -6.8, -4.2, birch).box(-11, 11, .5, 1.2, -1.8, .8, oak).box(-11, 11, -.8, 0, 3.4, 6.4, pine);
        K.ramp([9.6, 2.4, -4.3], [9.6, 1.2, -1.7], 2.8, red).ramp([-9.6, 1.2, .7], [-9.6, 0, 3.5], 2.8, red); both(s => { span(K, s, 5, 6.4, -4, 1.6, -6.2, -4.8, dark); span(K, s, 5, 6.4, -4, .5, -1.2, .2, dark); });
      },
      path: [[-10, -5.5, 2.4], [9.6, -5.5, 2.4], [9.6, -.5, 1.2], [-9.6, -.5, 1.2], [-9.6, 4.9, 0], [10.3, 4.9, 0]],
      free: [[6, 5, 0], [-6, 5, 0], [0, 5.6, 0], [3, 4.4, 0], [-3, 4.4, 0], [-4, -.5, 1.2], [4, -.5, 1.2], [0, -5.4, 2.4]],
      teams: T([[-8, 5, 0], [-6, 4.4, 0], [-8, -.4, 1.2], [-5, -.6, 1.2]]), boxes: [[-5, 5.6, 0], [5, 5.6, 0], [0, -.4, 1.2], [6, -.4, 1.2], [-6, -.4, 1.2], [0, -5.6, 2.4]], tnt: [[2.4, -5.8, 2.4], [-2.4, .2, 1.2], [1.6, 4, 0]],
      foes: [[-10, -5.5, 2.4], [-8.6, -5, 2.4]],
    },
  };
  for (const k in A) { const a = A[k], K = kit(); a.key = k; a.build(K); a.solids = K.solids; a.tnt = a.tnt || []; }

  // ---------- walking grid for bots ----------
  // Half-metre cells, each with every floor that has headroom. Links go up small steps, down drops and over knee-high
  // blocks (with a jump), so a path never leads into a hole.
  const CELL = .5;
  X.grid = function (a) {
    if (a.grid_) return a.grid_;
    const [x0, x1, , , z0, z1] = a.view, nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL), S = new X.Sim(a), cells = [], nodes = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + .5) * CELL, z = z0 + (j + .5) * CELL, list = [];
      let y = 6;
      for (let n = 0; n < 4; n++) {
        const g = S.ground(x, z, y, 0); if (g === null) break;
        // room to stand, away from walls and with floor under both feet
        const free = !a.solids.some(s => X.touch(s, x, g + .62, z, .3) || X.touch(s, x, g + 1.25, z, .28)), firm = [[.28, 0], [-.28, 0], [0, .28], [0, -.28]].every(([p, q]) => { const h = S.ground(x + p, z + q, g, .45); return h !== null && h > g - .5; });
        if (free && firm) { const node = { i: nodes.length, x, z, y: g, to: [] }; nodes.push(node); list.push(node); }
        y = g - .3;
      }
      cells.push(list);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (const p of cells[j * nx + i]) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const u = i + dx, v = j + dz; if (u < 0 || v < 0 || u >= nx || v >= nz) continue;
      for (const q of cells[v * nx + u]) {
        const up = q.y - p.y; if (up > 1.05 || up < -3) continue;
        if (up < -.45 && cells[v * nx + u].some(o => o !== q && o.y > q.y && o.y < p.y + .5)) continue;
        p.to.push([q.i, Math.hypot(dx, dz) * CELL + (up > .4 ? 1.5 : up < -.45 ? .6 : 0), up > .4]);
      }
    }
    // running jumps over gaps, and hops onto blocks whose foot is too tight to stand at
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (const p of cells[j * nx + i]) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let k = 2; k <= (dx && dz ? 3 : 5); k++) {
      const u = i + dx * k, v = j + dz * k; if (u < 0 || v < 0 || u >= nx || v >= nz) break;
      if (cells[(j + dz * (k - 1)) * nx + i + dx * (k - 1)].some(o => Math.abs(o.y - p.y) < .45)) break;
      const q = cells[v * nx + u].find(o => o.y - p.y < 1 && o.y - p.y > -1.2); if (!q) continue;
      const y = Math.max(p.y, q.y) + .75; if (a.solids.some(s => { const t = X.cut(s, [p.x, y, p.z], [q.x, y, q.z]); return t !== null; })) break;
      p.to.push([q.i, k * CELL * Math.hypot(dx, dz) + 3, true]); break;
    }
    return a.grid_ = { nodes, cells, nx, nz, x0, z0 };
  };
  X.near = function (a, x, z, y) {
    const G = X.grid(a), i = Math.floor((x - G.x0) / CELL), j = Math.floor((z - G.z0) / CELL); let best = null, d = 9e9;
    for (let r = 0; r < 4 && (!best || r < 2); r++) for (let v = j - r; v <= j + r; v++) for (let u = i - r; u <= i + r; u++) {
      if (u < 0 || v < 0 || u >= G.nx || v >= G.nz || Math.max(Math.abs(u - i), Math.abs(v - j)) !== r) continue;
      for (const n of G.cells[v * G.nx + u]) { const e = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 2; if (e < d) { d = e; best = n; } }
    }
    return best;
  };
  // Shortest walk between two places, as grid nodes, or null.
  X.path = function (a, from, to) {
    const G = X.grid(a), s = X.near(a, ...from), g = X.near(a, ...to); if (!s || !g) return null;
    const cost = new Float32Array(G.nodes.length).fill(1e9), prev = new Int32Array(G.nodes.length).fill(-1), heap = [[0, s.i]]; cost[s.i] = 0;
    const put = e => { let i = heap.push(e) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
    const h = n => Math.hypot(n.x - g.x, n.z - g.z), done = new Uint8Array(G.nodes.length);
    while (heap.length) {
      const i = pop()[1]; if (done[i]) continue; done[i] = 1;
      if (i === g.i) { const out = []; for (let k = i; k >= 0; k = prev[k]) out.push(G.nodes[k]); return out.reverse(); }
      for (const [j, c] of G.nodes[i].to) { const n = cost[i] + c; if (n < cost[j]) { cost[j] = n; prev[j] = i; put([n + h(G.nodes[j]), j]); } }
    }
    return null;
  };

  // ---------- register with the shared engine ----------
  // The engine only supplies sky, light and fog. These maps hold invisible boxes, and client.js draws the arena.
  const SKY = {
    timber: { bg: 0x6e5d50, sky: [0x32281f, 0xb9a68c, 0x50362c], fog: [0xc6af92, 34, 78], hemi: [0xffede0, 0x775f50, .54], sun: [0xffdeac, .87, [-11, 21, 8]] },
    yard: { bg: 0x9a7a58, sky: [0x7fa9c9, 0xe8c99a, 0x8a6a4c], fog: [0xb4936c, 38, 90], hemi: [0xfff3e2, 0x86684c, .56], sun: [0xffe4b8, .95, [-9, 22, 12]] },
    mist: { bg: 0x446a78, sky: [0x33465e, 0x94c5be, 0x437784], fog: [0x648b99, 34, 68], hemi: [0xd4efff, 0x494a66, .52], sun: [0xffedcf, .61, [10, 20, 9]] },
    rink: { bg: 0x3c3a52, sky: [0x2c2a44, 0x7a6f8c, 0x2c2a44], fog: [0x4a4660, 40, 90], hemi: [0xf1f3ff, 0x8a6f63, .53], sun: [0xfff3da, .6, [-6, 24, 10]] },
    quilt: { bg: 0x5c4a78, sky: [0x4a3c6c, 0xc08aa0, 0x4a3c6c], fog: [0x6c5a88, 38, 90], hemi: [0xffeedd, 0x6e4d36, .5], sun: [0xffe2b8, .72, [9, 20, 12]] },
    frost: { bg: 0x1c3550, sky: [0x122a48, 0x6fb0c8, 0x1c3550], fog: [0x2c4d68, 34, 80], hemi: [0xe6f6ff, 0x4d6f8a, .53], sun: [0xe8f4ff, .66, [-10, 20, 8]] },
    table: { bg: 0x8a5a62, sky: [0x6a4a6e, 0xe0a890, 0x6a4250], fog: [0x9a6a6e, 40, 92], hemi: [0xffeedd, 0x8a6268, .55], sun: [0xffdfae, .86, [8, 22, 10]] },
  };
  LM.MAPS = LM.MAPS || {}; LM.MAP_TITLES = LM.MAP_TITLES || {}; LM.MAP_MODES = LM.MAP_MODES || {};
  for (const k in A) {
    const a = A[k];
    LM.MAP_TITLES[k] = a.title;
    LM.MAPS[k] = () => ({ title: a.title, props: [], bounds: [a.view[0], a.view[1], a.view[4], a.view[5]], spawns: a.free.map(p => p.slice()),
      boxes: a.solids.filter(s => s.straight && !s.hide).map(s => [s.c[0], s.lo[1], s.c[2], s.h[0] * 2, s.h[1] * 2, s.h[2] * 2, s.tint, 2, 'wood']), theme: Object.assign({ phong: 1, floor: 'wood' }, SKY[a.scene]) });
  }
  // Scenery only. This plane catches bodies, never living fighters or pickups.
  const lowerFloor={timber:-9.1,yard:-6.6,mist:-10.1,rink:-4.5,quilt:-4.3,frost:-2.1,table:-5.7};
  for(const a of Object.values(A))a.lowerFloor=lowerFloor[a.scene];
  LM.MAP_MODES.bomb = Object.keys(A);
  if (typeof module !== 'undefined' && module.exports) module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
