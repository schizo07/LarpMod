// Missile Mania: the host's simulation. Bunkers and the upgrades bought for them, the missiles players build and
// fly, flak, autocannons, heat-seeking interceptors and flares, radar, jammers, repair crews and decoys, over one
// outdoor map. Plain arithmetic, no three.js or DOM, so the server worker, the host's page and the tests all run
// the same code. Every page draws the same terrain from
// X.ground, which is a pure function of position. The bunkers themselves are Rapier blocks (bunker.js): a round
// needs the physics engine in X.engine.R (or opts.R).
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const X = LM.Missile = {};
  const DT = X.DT = 1 / 60, GRAV = 9.8;
  const clamp = X.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const wrap = X.wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const hyp = Math.hypot;

  // ---------- the upgrade shop ----------
  // Every bunker starts as the bare base: walls, a roof and the command core, no defences. Upgrades are bought with
  // credits (cr) in the build phases, and stay for the rest of the match. bit is the upgrade's
  // place in a bunker's upgrade mask (up); needs lists the upgrades it requires; mat is the wall material it gives
  // (X.MATS in bunker.js). The host checks every purchase (Game.buy).
  const SHOP = X.SHOP = [
    { key: 'flak', name: 'Flak cannon', price: 120, needs: [], info: 'You aim and fire it yourself. Hits hard, but only while you are at the gun' },
    { key: 'radar', name: 'Radar', price: 180, needs: [], info: 'Warns you of incoming missiles, points to them and shows them on your map. Extends the autocannon\'s range' },
    { key: 'reinforced', name: 'Reinforced walls', price: 150, needs: [], mat: 1, info: 'Every block of your bunker gets 80% more hit points' },
    { key: 'auto', name: 'Autocannon', price: 200, needs: [], info: 'Shoots incoming missiles by itself. Short range, longer with radar' },
    { key: 'repair', name: 'Repair crew', price: 170, needs: [], info: 'Rebuilds one broken block every few seconds, from the ground up. Never the core' },
    { key: 'seeker', name: 'Heat-seekers', price: 260, needs: ['radar'], info: 'Fires an interceptor at missiles your radar sees. Flares fool it' },
    { key: 'decoy', name: 'Decoy bunker', price: 100, needs: [], info: 'A fake bunker beside yours. Bots go for it, and pilots can\'t tell which is real until it falls' },
    { key: 'jammer', name: 'Jammer', price: 220, needs: [], info: 'Scrambles the camera of an enemy missile that comes close, for a few seconds, then recharges' },
    { key: 'steel', name: 'Steel-faced walls', price: 260, needs: ['reinforced'], mat: 2, info: 'Every block gets 2.7 times its first hit points, and weighs more' },
    // flight abilities: bought once, then any X.SLOTS of them ride on your missiles (buying one you own puts it on or
    // takes it off). What each does in the air is X.ABIL.
    { key: 'burst', name: 'Super boost', price: 140, needs: [], abil: 1, info: 'A short, hard burn that needs no fuel. You barely turn while it lasts, so line up first. 2 a flight' },
    { key: 'hook', name: 'Grapple hook', price: 160, needs: [], abil: 1, info: 'Latches onto rock, ground or the bridge where you steer. Swing round it at full speed and let go. 3 a flight' },
    { key: 'slow', name: 'Slow motion', price: 120, needs: [], abil: 1, info: 'Your missile flies at under half speed while you hold it, so you can thread a gap. Your flight clock runs out twice as fast' },
    { key: 'chute', name: 'Drag chute', price: 80, needs: [], abil: 1, info: 'Dumps speed fast and lets the nose drag you round a corner you would have missed. 4 seconds a flight' },
    { key: 'split', name: 'Splinter', price: 180, needs: [], abil: 1, info: 'Breaks into several missiles that fly with you and go for the nearest bunker. Once a flight' },
    { key: 'cloak', name: 'Ghost', price: 160, needs: [], abil: 1, info: 'Nobody can see your missile for a few seconds: not players, not radar, not guns. Once a flight' },
  ];
  SHOP.forEach((s, i) => { s.i = i; s.bit = 1 << i; });
  const ITEM = X.ITEM = Object.fromEntries(SHOP.map(s => [s.key, s]));
  X.has = (up, key) => !!((up | 0) & ITEM[key].bit);
  X.upMask = (...keys) => keys.reduce((n, k) => n | ITEM[k].bit, 0);
  X.ALL_UP = (1 << SHOP.length) - 1;
  // Flight abilities: how many ride at once, the mask of them all, and what each does (X.fly)
  X.SLOTS = 2;
  X.ABILS = SHOP.filter(s => s.abil).reduce((n, s) => n | s.bit, 0);
  X.count = n => { let k = 0; for (n |= 0; n; n &= n - 1) k++; return k; };
  X.ABIL = {
    burst: { uses: 2, time: .9, push: 240, turn: .3, top: 215 },     // push over the missile's mass is the acceleration
    hook: { uses: 3, time: 2.4, reach: 85, least: 6, reel: 7, min: 9, kick: 1.12 },
    slow: { secs: 4, rate: .42, run: 2 },                            // rate: how fast the missile's own time goes
    chute: { secs: 4, drag: 4.5, grip: 2.4 },
    // a missile that split hits with keep of its warhead; each of the others is a small one of its own (KID)
    split: { uses: 1, more: 2, keep: .75 },
    cloak: { uses: 1, secs: 3.2, more: 1.4 },
  };
  X.matOf = up => X.has(up, 'steel') ? 2 : X.has(up, 'reinforced') ? 1 : 0;
  // The abilities that ride: those asked for that are owned, and with none asked for the first ones owned
  X.equip = function (up, eq) {
    let out = 0; const own = up & X.ABILS, want = eq === undefined || eq === null ? own : own & eq;
    for (const s of SHOP) if (s.bit & want && X.count(out) < X.SLOTS) out |= s.bit;
    return out;
  };
  // Why a bunker with these upgrades and credits can't buy item i, or '' if it can
  X.canBuy = function (up, cr, i) {
    const it = Number.isInteger(i) && SHOP[i];
    if (!it) return 'unknown';
    if (X.has(up, it.key)) return 'owned';
    if (it.needs.some(k => !X.has(up, k))) return 'needs';
    if (!(cr >= it.price)) return 'credits';
    return '';
  };
  // Credits at the start of a match, and the bonus at the start of every later round (the wallet carries over).
  X.ECON = { start: 300, round: 150 };
  // A round is a run of waves (X.WAVE): a build phase (the shop and the workshop are open; the first is the round's
  // own build clock, X.BUILD), then a flight phase in which every standing bunker launches missile after missile,
  // one in the air at a time, until the clock runs out and the last ones are down. The round ends when one bunker is
  // left, or after the last wave (most core left wins, then most damage dealt).
  X.WAVE = {
    count: 5,       // waves in a round (the lobby's Waves setting)
    ramp: .25,      // every wave after the first, hits on cores do 25% more (wave 5: twice), so rounds come to an end
    build: 30,      // seconds of build phase between waves; everyone pressing Ready ends it once `least` have passed
    least: 4,
    fly: 90,        // how long a flight phase takes launches (the lobby's Wave length setting)
    late: 15,       // then nothing more launches, and what still flies has this long to land
    rearm: 4,       // seconds after a missile is gone before the next one is on the pad
    run: 45,        // the flight clock: the longest one missile flies. Slow motion spends it faster
  };
  // Earning. The host awards every credit; nothing a page sends can add any. All amounts are credits.
  X.EARN = {
    wave: 60, grow: 10, most: 120,              // payday at each build phase between waves: 60, 70, 80 ... at most 120
    block: [5, 8, 12], half: .5,                // each block broken off a rival bunker, by its material; a half block counts half
    core: .6,                                   // each point of damage to a rival's core
    kill: 100,                                  // finishing a bunker off
    flak: 40, auto: 25, seeker: 25,             // shooting a missile down: with the manned flak cannon, the autocannon, an interceptor
    // style, paid as it happens (once each a flight unless it says otherwise)
    low: 9, lowEvery: 3, lowMost: 4, lowH: 9, lowV: 45, lowHome: 60,   // every 3 s within 9 m of the ground, at speed, 60 m from home: 9, at most 4 times
    canyon: 35,                                 // flown through the canyon, end to end, below its rim
    bridge: 30,                                 // under the canyon bridge
    long: 25, longAt: 320,                      // a hit on a rival bunker after flying more than 320 m
    near: 6, nearMost: 3,                       // a shell or interceptor that burst close but missed, up to 3 a flight
    shook: 20,                                  // a heat-seeker after you that a flare pulled away
    slit: 40,                                   // a direct hit on a core: through a firing slit or a hole
    skim: 8, skimEvery: .5, skimMost: 5, skimAt: 5, skimV: 45,     // half a second within 5 m of a rock face, a wall or the bridge, at speed
    scorch: 10, scorchEvery: .45, scorchMost: 4, scorchAt: 14,     // half a second of exhaust washing over a surface
    gturn: 12, gturnAt: 9, gturnEvery: .6, gturnMost: 4,           // holding a turn of 9 g or more
    sling: 20, slingAt: .8,                                        // a swing on the grapple that turned you by .8 rad or more
    // catching up
    insure: .6, insureBlock: 1.5, insureMost: 90,   // insurance at payday: of each point of core damage taken and each block lost, at most 90
    bounty: .5, bountyLead: 150,                // the leader (most worth, 150 ahead of the next) carries a bounty: 50% more for damaging them
    comeback: .2, comebackGap: 250, comebackMost: 120,   // the furthest behind, 250 or more behind the leader: 20% of the gap at payday, at most 120
  };
  // What an award in a 'cr' event was for: [player, credits, X.AWARDS index, ...]
  X.AWARDS = ['blocks', 'core', 'kill', 'flak', 'auto', 'seeker', 'low', 'canyon', 'bridge', 'long', 'near', 'shook', 'slit', 'bounty', 'missile', 'cheap', 'skim', 'scorch', 'gturn', 'sling'];
  // How much harder cores are hit in a wave
  X.ramp = wave => 1 + X.WAVE.ramp * Math.max(0, (wave | 0) - 1);
  // What a bunker is worth: its credits and the upgrades it owns. The leader and the comeback go by it.
  X.worth = p => (p.cr | 0) + SHOP.reduce((n, it) => n + (X.has(p.up, it.key) ? it.price : 0), 0);

  // ---------- quick play's upgrades ----------
  // One of three at the start of a round and after every wave, for the rest of that round. They stack: max is how many
  // times one can be taken. Game.grant says what each does; n is the level it would bring you to.
  const PERKS = X.PERKS = [
    { key: 'split', side: 'm', name: 'Splinter', max: 3, info: n => 'In flight, your missile becomes ' + (n + 2) + '. Once a flight' },
    { key: 'cloak', side: 'm', name: 'Ghost', max: 3, info: n => 'Vanish in flight: no player or gun sees you for ' + (3.2 + 1.4 * (n - 1)).toFixed(1) + ' s' },
    { key: 'bang', side: 'm', name: 'Bigger bang', max: 3, info: n => 'Warheads do ' + n * 35 + '% more' },
    { key: 'skin', side: 'm', name: 'Thick skin', max: 3, info: n => 'Missile hull +' + n * 45 + '%' },
    { key: 'turbo', side: 'm', name: 'Afterburner', max: 3, info: n => n + 2 + ' boosts a flight' },
    { key: 'drill', side: 'm', name: 'Drill nose', max: 2, info: n => 'Punches ' + (n > 1 ? 'deep ' : '') + 'through walls to the core' },
    { key: 'bombs', side: 'm', name: 'Bomblets', max: 3, info: n => n * 4 + ' bomblets scatter where you hit' },
    { key: 'hook', side: 'm', name: 'Grapple', max: 1, info: () => 'Hook on to rocks and swing round them at full speed' },
    { key: 'walls', side: 'b', name: 'Harder walls', max: 2, info: n => n > 1 ? 'Steel-faced: 2.7 times as tough' : 'Reinforced: 80% tougher' },
    { key: 'auto', side: 'b', name: 'Autocannon', max: 3, info: n => n > 1 ? 'Fires ' + (n - 1) * 45 + '% faster' : 'A gun that shoots at missiles by itself' },
    { key: 'seeker', side: 'b', name: 'Interceptors', max: 3, info: n => n > 1 ? 'Launches them more often' : 'Homing rockets go after incoming missiles' },
    { key: 'repair', side: 'b', name: 'Repair crew', max: 2, info: n => n > 1 ? 'Works twice as fast' : 'Puts broken blocks back during the fight' },
    { key: 'gun', side: 'b', name: 'Hot barrels', max: 3, info: n => 'Your flak cannon fires ' + n * 25 + '% faster' },
    { key: 'jammer', side: 'b', name: 'Jammer', max: 1, info: () => 'Scrambles the screen of whoever flies at you' },
  ];
  PERKS.forEach((k, i) => { k.i = i; });
  const PK = X.PK = Object.fromEntries(PERKS.map(k => [k.key, k.i]));
  // Three different upgrades to choose from. Until somebody has split or cloak, one of them is always on offer.
  X.offer = function (pk) {
    const open = PERKS.filter(k => (pk[k.i] | 0) < k.max), out = [], take = list => { const q = list.filter(k => !out.includes(k.i)); if (q.length) out.push(q[Math.floor(Math.random() * q.length)].i); };
    if (!pk[PK.split] && !pk[PK.cloak]) take(open.filter(k => k.key === 'split' || k.key === 'cloak')); else take(open.filter(k => k.side === 'm'));
    take(open.filter(k => k.side === 'b')); take(open); while (out.length < Math.min(3, open.length)) take(open);
    return out;
  };

  // ---------- the map: Gannet Bay ----------
  // 680 by 680 m. A tall massif in the middle with a canyon cut straight through it, hills to the north-west and
  // east, a lake in the west and the sea along the south. Bunkers sit on flattened pads around the edge.
  const LIMIT = X.LIMIT = 340, CEIL = X.CEIL = 150;
  const CANYON = X.CANYON = [-80, -95, 90, 75];
  const LAKE = X.LAKE = [-85, 25, 34];
  const SEA = X.SEA = 98;   // the beach starts here and runs down into the sea
  const BUNKERS = X.BUNKERS = [[-150, -145], [0, -170], [150, -145], [172, -15], [140, 90], [0, 94], [-140, 90], [-172, -15]];
  // which pads to use for each number of players, spread as far apart as possible
  const ORDER = X.ORDER = { 1: [0], 2: [0, 4], 3: [1, 4, 6], 4: [0, 2, 4, 6] }, ALL = [0, 4, 2, 6, 1, 5, 3, 7];
  X.pads = n => (ORDER[n] || ALL.slice(0, n)).slice();
  // How far along the canyon a point is (0 at the north-west mouth, 1 at the south-east) and how far from its line
  const canyonAt = X.canyonAt = function (x, z) {
    const [ax, az, bx, bz] = CANYON, dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    return [t, hyp(x - ax - dx * t, z - az - dz * t)];
  };
  function canyonDist(x, z) {
    const [ax, az, bx, bz] = CANYON, dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    return hyp(x - ax - dx * t, z - az - dz * t);
  }
  const originalPads=BUNKERS.map(p=>p.slice());
  function raw(x, z) {
    // Two sweeping glacial valleys and an archipelago of flat-topped sea stacks.
    // Leave the bridge / canyon corridor open on every course.
    if(X.terrain==='mmice'||X.terrain==='mmport'){
      const ice=X.terrain==='mmice', u=x+33*Math.sin(z*.022), v=z-27*Math.sin(x*.031);
      const ridge=Math.abs(Math.sin(u*.021)*Math.cos(v*.016));
      const islands=Math.sin(u*.032)+Math.cos(v*.038)+.45*Math.sin((x+z)*.057);
      const height=ice?4+87*ridge**1.6+5*Math.cos(v*.06): -9+36*smooth((islands-.18)*.9)+7*Math.sin(x*.07);
      return Math.max(-12,height-(height-3)*smooth(1-(canyonDist(x,z)-9)/18));
    }
    let h = 7 + 3.2 * Math.sin(x * .029 + 1.3) * Math.cos(z * .024 - .4) + 1.8 * Math.sin(x * .071 + z * .053 + 2) + 1.1 * Math.cos(x * .13 - z * .11);
    const mx = x - 10, mz = z + 15;
    h += 88 * Math.exp(-(mx * mx + mz * mz) / 4200);
    h += 42 * Math.exp(-((x + 70) ** 2 + (z + 115) ** 2) / 1500);
    h += 36 * Math.exp(-((x - 115) ** 2 + (z + 70) ** 2) / 1300);
    h += 18 * Math.exp(-((x - 75) ** 2 + (z - 40) ** 2) / 700);
    // a wall of hills round the range, except to the south where the sea is
    const edge = Math.max(Math.abs(x), z < 0 ? -z : 0) - 190;
    if (edge > 0 && z < 110) h += Math.min(edge,Math.max(0,100-edge)) * 1.6 * (1 + .25 * Math.sin(x * .05 + z * .04));
    const k = smooth(1 - (canyonDist(x, z) - 7) / 13);
    if (h > 4) h += (4 - h) * k;
    const lk = smooth(1 - (hyp(x - LAKE[0], z - LAKE[1]) - LAKE[2] + 10) / 16);
    h += (-7 - h) * lk;
    if (z > SEA) h = Math.min(h, 11 - (z - SEA) * .45);
    return Math.max(-12, h);
  }
  const PAD = BUNKERS.map(([x, z]) => Math.max(3, raw(x, z)));
  X.PAD = PAD;
  // Height of the ground (not the water) at a point.
  const ground = X.ground = function (x, z) {
    let h = raw(x, z);
    // Beyond the flight boundary, taper the ramp into distant foothills.
    const edge = Math.max(Math.abs(x), -z) - LIMIT;
    if (edge > 0 && h > 0) return h / (1 + (edge / 86) ** 2);
    for (let i = 0; i < BUNKERS.length; i++) {
      const dx = x - BUNKERS[i][0], dz = z - BUNKERS[i][1];
      if (dx * dx + dz * dz > 900) continue;
      const k = smooth(1 - (hyp(dx, dz) - 15) / 14); h += (PAD[i] - h) * k;
    }
    return h;
  };
  // What a missile hits: the ground or the water, whichever is higher.
  const floor = X.floor = (x, z) => Math.max(0, ground(x, z));
  // Rock stacks and a footbridge over the canyon: [x, y, z, half width, half height, half depth, yaw, colour].
  // The ground under a stack is found once, so the bottom always sits in the rock or the sea bed.
  const ROCKS = X.ROCKS = [
    [-60, 138, 6, 20], [-22, 150, 5, 24], [28, 141, 7, 18], [78, 152, 6, 22], [112, 135, 5, 15],
    [-97, 8, 3.5, 14], [-68, 42, 3, 11], [-108, 40, 4, 9],
  ].map(([x, z, r, h]) => { const g = ground(x, z) - 3; return [x, g + (h + 3) / 2, z, r, (h + 3) / 2, r, .4 + x * .01, 0x7d7266]; });
  const BRIDGE = X.BRIDGE = [-19, 40, -34, 34, 1.2, 3.5, Math.PI / 4, 0x9b6b43];
  const BOXES = X.BOXES = ROCKS.concat([BRIDGE]);
  const BOXQ = BOXES.map(b => [0, Math.sin(b[6] / 2), 0, Math.cos(b[6] / 2)]);
  function inBox(b, x, y, z, pad) {
    const dx = x - b[0], dz = z - b[2], c = Math.cos(b[6]), s = Math.sin(b[6]);
    return Math.abs(dx * c - dz * s) < b[3] + pad && Math.abs(y - b[1]) < b[4] + pad && Math.abs(dx * s + dz * c) < b[5] + pad;
  }
  X.inBox = inBox;
  // Rebuild from immutable geometry so removed pylons never shift network IDs.
  const coastline=BOXES.slice();
  X.course=(key,broken=[])=>{
    X.terrain=key;
    const scale=key==='mmice'?1.36:key==='mmport'?1.46:1;
    originalPads.forEach(([x,z],i)=>{
      BUNKERS[i]=[x*scale,z*scale];
      PAD[i]=Math.max(3,raw(...BUNKERS[i]));
    });
    BOXES.splice(0,BOXES.length,...coastline);
    if(key==='mmport'||key==='mmice'){
      for(let i=0;i<ROCKS.length;i++){
        const b=BOXES[i]=coastline[i].slice();
        b[1]=ground(b[0],b[2])-3+b[4];
      }
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6,x=82*Math.cos(angle),z=57*Math.sin(angle)-21;
        const height=key==='mmice'?20+9*(i%4):18+6*(i%3);
        const base=Math.max(0,ground(x,z)),r=key==='mmice'?8:4;
        BOXES.push([x,broken.includes(i)?-500:base+height/2,z,r,height/2,r,angle,key==='mmice'?0x91d6ee:0xcd5636]);
      }
    }
    BOXQ.splice(0,BOXQ.length,...BOXES.map(b=>[0,Math.sin(b[6]/2),0,Math.cos(b[6]/2)]));
  };
  X.blocked = (x, y, z, pad) => BOXES.some(b => inBox(b, x, y, z, pad));
  // Bunker geometry: a structure of blocks 12 m across (bunker.js lays them), its turret on a mount on the roof.
  // tall is the roof, mount the top of the turret mount, top where the turret's guns pivot.
  const BH = X.BUNKER = { half: 6, tall: 4.8, mount: 6, top: 7 };
  X.bunkerAt = i => [BUNKERS[i][0], PAD[i], BUNKERS[i][1]];
  // Clear line between two points? Only the ground blocks sight.
  const sight = X.sight = function (ax, ay, az, bx, by, bz) {
    const d = hyp(bx - ax, by - ay, bz - az), n = Math.ceil(d / 7);
    for (let i = 1; i < n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (ay + (by - ay) * t < ground(x, z) + .5) return false; }
    return true;
  };
  // Waypoints for bots: canyon mouths, the lake, the coast and the gaps round the massif.
  X.WAYS = { cnw: [-74, -89], cse: [84, 69], lake: [-85, 25], coast: [10, 118], west: [-125, -40], north: [-20, -128], east: [120, 10], south: [60, 100], neck: [-60, 70] };

  // ---------- flight ----------
  X.forward = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const fwd = X.forward;
  // Quaternions as [x, y, z, w]. A missile's body has its nose along -z, its right along +x and its top along +y.
  const qrot = X.qrot = function (q, v) {
    const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
    return [ix * w - iw * x - iy * z + iz * y, iy * w - iw * y - iz * x + ix * z, iz * w - iw * z - ix * y + iy * x];
  };
  const conj = q => [-q[0], -q[1], -q[2], q[3]];
  // yaw about y, then pitch about x, then roll about z (three.js order YXZ)
  X.euler = function (yaw, pitch, roll) {
    const c1 = Math.cos(pitch / 2), s1 = Math.sin(pitch / 2), c2 = Math.cos(yaw / 2), s2 = Math.sin(yaw / 2), c3 = Math.cos(roll / 2), s3 = Math.sin(roll / 2);
    return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3];
  };
  // yaw, pitch and roll from the orientation, for the camera, the bots and the map
  X.angles = function (m) {
    const n = qrot(m.q, [0, 0, -1]), r = qrot(m.q, [1, 0, 0]), u = qrot(m.q, [0, 1, 0]);
    m.yaw = Math.atan2(-n[0], -n[2]); m.pitch = Math.asin(clamp(n[1], -1, 1)); m.roll = Math.atan2(r[1], u[1]);
    return n;
  };
  X.setPose = function (m, yaw, pitch, roll, v) {
    m.q = X.euler(yaw, pitch, roll || 0); const f = fwd(yaw, pitch);
    if (v !== undefined) { m.v = v; m.vx = f[0] * v; m.vy = f[1] * v; m.vz = f[2] * v; }
    m.w = [0, 0, 0]; X.angles(m);
  };
  // The first surface along a line: the ground (not water), a rock stack or the bridge. { t, p } or null.
  X.surface = function (o, u, max) {
    let t = max, hit = false;
    for (let a = 0, b = 3; a < max; a = b, b = Math.min(max, b + 3)) {
      const x = o[0] + u[0] * b, z = o[2] + u[2] * b, g = ground(x, z);
      if (o[1] + u[1] * b > g) { if (o[1] + u[1] * b < -1) return null; if (b >= max) break; continue; }
      let lo = a, hi = b;
      for (let k = 0; k < 5; k++) { const c = (lo + hi) / 2; if (o[1] + u[1] * c > ground(o[0] + u[0] * c, o[2] + u[2] * c)) lo = c; else hi = c; }
      t = hi; hit = o[1] + u[1] * hi > 0; if (!hit) return null; break;
    }
    for (let k = 0; k < BOXES.length; k++) {
      const B = BOXES[k]; if (hyp(B[0] - o[0], B[2] - o[2]) > t + B[3] + B[5]) continue;
      const q = X.rayBox([B[0], B[1], B[2]], BOXQ[k], [B[3], B[4], B[5]], o, u, t, 0); if (q >= 0 && q < t) { t = q; hit = true; }
    }
    return hit ? { t, p: [o[0] + u[0] * t, o[1] + u[1] * t, o[2] + u[2] * t] } : null;
  };
  // Where a grapple fired now would bite: along the aim first, then fanning out to the sides and down
  const FAN = [[0, 0], [.3, 0], [-.3, 0], [0, -.35], [.6, -.05], [-.6, -.05], [0, .35], [1, -.15], [-1, -.15], [0, -.9], [1.45, -.1], [-1.45, -.1]];
  X.anchor = function (m, i) {
    const y = i && i.steer ? i.fy : m.yaw, p = i && i.steer ? i.fp : m.pitch, H = X.ABIL.hook;
    for (const [a, b] of FAN) { const h = X.surface([m.x, m.y, m.z], fwd(y + a, clamp(p + b, -1.5, 1.5)), H.reach); if (h && h.t > H.least) return h.p; }
    return null;
  };
  // One step of the flight model, shared with the pages so a player's own missile can be drawn ahead of the host.
  // i: { steer, fy, fp (where the nose should point), thrust, pow (engine power, .2 to 1), brake, boost (starts a
  // super boost), hook, slow, snap } or null to hold the attitude and coast.
  // The nose turns towards the aim as fast as the build's fins and guidance allow, fighting whatever the build does
  // to it (thrust off the centre line, lopsided fins, a tail that wants to be in front). Thrust pushes along the
  // motors only while it is held. The air turns the velocity gently towards the nose, by the square of the speed, so
  // a coasting missile can still be carved round, and a slow or heavy one keeps going where it was going.
  X.fly = function (m, i, dt) {
    const d = m.d, s = d.stages[m.stage], F = X.FLY, A = X.ABIL, ab = m.ab | 0;
    // slow motion: this missile's own time runs slower, and its flight clock faster
    m.slowing = i && i.slow && m.sl > 0 && ab & ITEM.slow.bit ? 1 : 0;
    m.run = Math.max(0, m.run - dt * (m.slowing ? A.slow.run : 1)); m.age += dt;
    if (m.slowing) { m.sl = Math.max(0, m.sl - dt); dt *= A.slow.rate; }
    // the super boost: a burn of its own that commits you to your line
    if (i && i.boost && m.bc > 0 && m.bt <= 0 && ab & ITEM.burst.bit) { m.bc--; m.bt = A.burst.time; }
    const burst = m.bt > 0 ? 1 : 0; if (burst) m.bt = Math.max(0, m.bt - dt);
    const vx0 = m.vx, vy0 = m.vy, vz0 = m.vz;
    let v = Math.hypot(m.vx, m.vy, m.vz);
    const thin = clamp(1 - (m.y - CEIL) / 40, 0, 1), qn = Math.min(2.5, (v / 60) * (v / 60)) * (.25 + .75 * thin), Qq = F.Q * qn;
    const iq = conj(m.q), vb = qrot(iq, [m.vx, m.vy, m.vz]);
    const aP = Math.atan2(vb[1], -vb[2]), aY = Math.atan2(vb[0], -vb[2]);
    // boosters are solid: once lit they burn out. The main motors burn while thrust is held, and just off the pad
    const solid = s.boost || m.age < F.kick, on = m.fuel > 0 && (solid || (i && i.thrust)) ? 1 : 0;
    const pow = solid ? 1 : clamp(i && i.pow !== undefined ? i.pow : 1, F.idle, 1), T = on ? pow * thin : 0;
    const brake = i && i.brake && s.brake ? 1 : 0, chute = i && i.brake && m.ch > 0 && ab & ITEM.chute.bit ? 1 : 0, snap = i && i.snap ? 1 : 0;
    if (chute) m.ch = Math.max(0, m.ch - dt);
    // the guidance: a turn rate towards the aim, and wings level
    const wd = [0, 0, -clamp(m.roll * 3, -2.5, 2.5)];
    if (i && i.steer) {
      const ab = qrot(iq, fwd(i.fy, i.fp)), err = Math.acos(clamp(-ab[2], -1, 1)), sn = Math.hypot(ab[0], ab[1]);
      const rate = F.rate * (burst ? A.burst.turn : 1) * (snap ? F.snap : 1), want = Math.min(err * (snap ? 7 : 6), rate) / (sn > 1e-4 ? sn : 1);
      if (sn > 1e-4) { wd[0] = ab[1] * want; wd[1] = -ab[0] * want; } else if (err > 1) wd[0] = rate;
    }
    // what the air and a lopsided build do to it: the tail wants to be behind (fins behind the centre of mass pull
    // the nose back into the airflow), thrust off the centre line and drag on one side turn it, uneven fins roll it
    const w = m.w, I = s.I, dq = F.kd * v * v, damp = F.damp * F.Q * Math.sqrt(qn);
    const L = F.lop, dist = [F.stab * Qq * s.stab[0] * Math.sin(aP) + (s.dtq[0] * dq + s.torque[0] * T) * L, -F.stab * Qq * s.stab[1] * Math.sin(aY) + (s.dtq[1] * dq + s.torque[1] * T) * L,
      F.roll * Qq * s.rollT + s.torque[2] * T * L];
    // the guidance pushes back with what its fins and the motor's exhaust vanes can give, a moment late (so an
    // airframe that wants to flip over wobbles); aero damping is taken implicitly
    const u = m.u || (m.u = [0, 0, 0]), lag = Math.min(1, dt / F.lag);
    for (let a = 0; a < 3; a++) {
      const c = damp * s.dampA[a], avail = (F.ctl * Qq * s.ctl[a] + (a < 2 && T ? F.tv * s.thrust * T : 0) + F.rcs) * (snap ? F.snapPush : 1);
      const wt = w[a] + (wd[a] - w[a]) * Math.min(1, dt / F.resp);
      u[a] += (clamp(I[a] / dt * (wt - w[a]) + c * wt - dist[a], -avail, avail) - u[a]) * lag;
      w[a] = clamp((w[a] + (u[a] + dist[a]) / I[a] * dt) / (1 + c * dt / I[a]), -14, 14);
    }
    const h = dt / 2, q = m.q, dq2 = [w[0] * h, w[1] * h, w[2] * h, 1];
    let nq = [q[3] * dq2[0] + q[0] * dq2[3] + q[1] * dq2[2] - q[2] * dq2[1], q[3] * dq2[1] - q[0] * dq2[2] + q[1] * dq2[3] + q[2] * dq2[0],
      q[3] * dq2[2] + q[0] * dq2[1] - q[1] * dq2[0] + q[2] * dq2[3], q[3] * dq2[3] - q[0] * dq2[0] - q[1] * dq2[1] - q[2] * dq2[2]];
    const nl = Math.hypot(...nq); m.q = nq = nq.map(c => c / nl);
    // forces: thrust along the motors, drag (more side-on and with the brakes out), gravity
    const fw = qrot(nq, s.force), cd = s.drag + (s.side[0] * Math.abs(Math.sin(aP)) + s.side[1] * Math.abs(Math.sin(aY))) * .5 + brake * s.brake * 2.4 + chute * A.chute.drag;
    const k = F.kd * cd * v / s.mass;
    const bp = burst ? A.burst.push / s.mass : 0, nose = bp ? qrot(nq, [0, 0, -1]) : fw, Tm = T / s.mass, top = burst ? A.burst.top : F.top;
    m.vx += (fw[0] * Tm + (bp && nose[0] * bp) - k * m.vx) * dt; m.vy += (fw[1] * Tm + (bp && nose[1] * bp) - k * m.vy - F.grav) * dt; m.vz += (fw[2] * Tm + (bp && nose[2] * bp) - k * m.vz) * dt;
    // the air on its side turns the velocity towards the nose, keeping the speed: by the square of the speed
    v = Math.hypot(m.vx, m.vy, m.vz);
    if (v > .01) {
      const g = F.grip * qn * (1 + brake * .5 + chute * A.chute.grip) / s.mass, b = qrot(conj(nq), [m.vx, m.vy, m.vz]);
      b[0] *= Math.exp(-g * s.side[1] * dt); b[1] *= Math.exp(-g * s.side[0] * dt);
      // over the top speed (after a super boost) it bleeds off instead of stopping dead
      const lim = v > top ? Math.max(top, v - 90 * dt) : v, n = lim / (Math.hypot(...b) || 1), o = qrot(nq, b);
      m.vx = o[0] * n; m.vy = o[1] * n; m.vz = o[2] * n; v = lim;
    }
    if (ab & ITEM.hook.bit) v = grapple(m, i, dt, v);
    m.v = v;
    m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
    if (on) {
      m.fuel = Math.max(0, m.fuel - dt * pow);
      if (m.fuel <= 0 && m.stage < d.stages.length - 1) { m.stage++; m.fuel = d.stages[m.stage].burn; m.hp = Math.min(m.hp, d.stages[m.stage].hp); m.dropped = 1; }
    }
    if (m.fuel <= 0) m.dead += dt;
    m.burning = on; m.boosting = burst; m.braking = brake | chute; m.chuting = chute;
    // the G-meter: how hard the path is bending
    const v0 = Math.hypot(vx0, vy0, vz0), cr = Math.hypot(vy0 * m.vz - vz0 * m.vy, vz0 * m.vx - vx0 * m.vz, vx0 * m.vy - vy0 * m.vx);
    m.g += ((v0 > 1 && v > 1 ? Math.asin(Math.min(1, cr / (v0 * v))) * v / dt / GRAV : 0) - m.g) * Math.min(1, dt / .12);
    X.angles(m);
  };
  // The grapple. Held, it bites the first surface near the aim; the rope then only lets the missile swing round the
  // bite, all its speed kept, and reels in a little. Letting go (or the rope's time running out) flings it on.
  function grapple(m, i, dt, v) {
    const H = X.ABIL.hook, held = i && i.hook;
    if (!m.hk) {
      if (!held) { m.hw = 0; return v; }
      if (m.hw || m.hn <= 0) return v;
      const p = X.anchor(m, i); if (!p) return v;
      m.hk = p; m.hl = hyp(p[0] - m.x, p[1] - m.y, p[2] - m.z); m.ht = H.time; m.hn--; m.hw = 1; m.ha = 0;
    }
    m.ht -= dt;
    const h = m.hk, x = m.x - h[0], y = m.y - h[1], z = m.z - h[2], L = hyp(x, y, z) || 1;
    if (!held || m.ht <= 0) { m.hk = null; m.slung = m.ha || 0; if (m.ha > .3) { const k = Math.min(X.FLY.top, v * H.kick) / (v || 1); m.vx *= k; m.vy *= k; m.vz *= k; v *= k; } return v; }
    m.hl = Math.max(H.min, Math.min(m.hl, L) - H.reel * dt);
    const o = (m.vx * x + m.vy * y + m.vz * z) / L;
    if (L >= m.hl && o > 0) {
      let a = m.vx - o * x / L, b = m.vy - o * y / L, c = m.vz - o * z / L; const n = hyp(a, b, c) || 1;
      // straight out along the rope there is no way round to swing: lose the outward part and carry on
      const keep = n > v * .15 ? v : n; m.vx = a / n * keep; m.vy = b / n * keep; m.vz = c / n * keep; v = keep;
    }
    if (L > m.hl) { const k = Math.min(1, (L - m.hl) / L, 30 * dt / L); m.x -= x * k; m.y -= y * k; m.z -= z * k; }
    m.ha += v / Math.max(8, L) * dt;
    return v;
  }
  // A fresh missile on the pad of bunker i, pointing up and out over the bay
  // ab: the mask of flight abilities it carries.
  X.launch = function (id, i, d, ab) {
    const [x, y, z] = X.bunkerAt(i);
    const m = { id, x, y: y + BH.top + 3, z, d, stage: 0, fuel: d.stages[0].burn, hp: d.hp, flares: d.flares, dead: 0, age: 0, hist: [], fy: 0, fp: 0, steer: 0,
      thrust: 0, pow: 1, run: X.WAVE.run, g: 0, ab: ab | 0, bc: X.ABIL.burst.uses, bt: 0, sl: X.ABIL.slow.secs, ch: X.ABIL.chute.secs, hn: X.ABIL.hook.uses, hk: null, hl: 0, ht: 0, hw: 0, ha: 0, su: X.ABIL.split.uses, cu: X.ABIL.cloak.uses, cl: 0, half: 0 };
    X.setPose(m, Math.atan2(x, z), 1.05, 0, 34); m.fy = m.yaw; m.fp = m.pitch;
    return m;
  };
  X.blankInput = () => ({ fy: 0, fp: 0, steer: 0, thrust: 0, pow: 1, launch: 0, boost: 0, split: 0, cloak: 0, brake: 0, hook: 0, slow: 0, snap: 0, flare: 0, det: 0, fire: 0, man: 0, ready: 0, ay: 0, ap: .3, def: 0, design: null });

  // ---------- weapons ----------
  const W = X.W = {
    // apart and muzzle: how far its barrels are from the middle and how far out they end
    flak: { speed: 210, life: 1.3, every: .2, dmg: 11, fuse: 7, blast: 8, spread: .012, apart: .45, muzzle: 4.4 },
    // the autocannon reaches `near` on its own sights and `far` while the bunker's radar finds it targets
    auto: { speed: 180, life: 1, every: .22, dmg: 6, fuse: 5.5, blast: 6, spread: .035, near: 70, far: 165, slew: 2.4 },
    // radar sees a missile within range that is in sight of its mast, and anything closer than close
    radar: { range: 300, close: 60 },
    // the jammer scrambles the camera of the nearest enemy missile within range for time seconds, then recharges
    jam: { range: 110, time: 3.5, cool: 14 },
    // the repair crew rebuilds one block every `every` seconds of play
    repair: { every: 3.5 },
    // the decoy: hit points, how far to the side of the bunker it stands, its half size
    decoy: { hp: 60, off: 15, half: [3.6, 2.2, 3.6], blast: 8 },
    seeker: { every: 5.5, range: 150, life: 4.5, turn: 2.6, top: 112, dmg: 40, fuse: 4.5, blast: 6 },
    // what a missile splits into: small, quick to turn, looking for a bunker ahead of it (see) and gone after life seconds
    kid: { hp: 16, turn: 3.2, life: 7, see: 190, gap: 7, v: 62, d: { dmg: 17, mass: 1.4, pierce: 0, bomblets: 0, emp: 0, wh: { he: 17, emp: 0 } } },
    wall: 2, splash: 12, exposed: 1.25, burnout: 9, flareLife: 2.6, emp: 26, bomblet: 9, bombletBlast: 7.5,
  };
  // The command core's health: more bunkers means more guns on the way in, so each core needs less to destroy
  X.coreHp = n => Math.round(X.FORT.coreHp * (n > 5 ? .7 : n > 3 ? .85 : n > 2 ? 1 : 1.25));
  // The physics engine (Rapier), shared by every round. The worker and the tests set it; pages load it (mode.js).
  X.engine = X.engine || { R: null, state: 'idle', at: 0 };
  X.HIST = 24;   // steps of missile positions kept for flak lag compensation (0.4 s)

  // ---------- one round ----------
  // people: [{ id, bot, cr, up }]. Each gets a bunker of blocks, with the upgrades in up (a mask of X.SHOP bits;
  // the walls' material follows from them) and cr credits to spend. opts: { waves (in the round), len (seconds a flight phase takes launches), hp (core health),
  // R (Rapier, or X.engine.R), from and designs (a snapshot to carry on from), blocks (its bunkers) }
  // The round is in waves (X.WAVE): start() begins the first flight phase (the round's own build clock was the first
  // build phase); then build and flight phases take turns. wave counts them from 1, phase is 'fly' or 'build' and
  // left is the time left in it.
  function Game(people, opts) {
    opts = opts || {};
    this.course=opts.course||'mmbay';
    this.broken=opts.from?.broken?.slice()||[];
    X.course(this.course,this.broken);
    const R = opts.R || X.engine.R;
    if (!R) throw new Error('Missile Mania needs the physics engine');
    this.quick = !!opts.quick; this.rearm = this.quick ? X.QUICK.rearm : X.WAVE.rearm;
    this.len = Number.isFinite(opts.len) ? clamp(opts.len, 10, 300) : X.WAVE.fly;
    this.t = 0; this.left = this.len; this.hm = opts.hp || X.FORT.coreHp; this.n = 0; this.sn = 0; this.on = false;
    this.waves = Math.max(1, Math.round(opts.waves || X.WAVE.count)); this.wave = 0; this.phase = 'build'; this.pt = 0; this.lead = ''; this.owed = new Map();
    this.pl = new Map(); this.missiles = new Map(); this.shells = []; this.seekers = []; this.kids = []; this.flares = []; this.events = []; this.outs = []; this.result = null;
    const pads = X.pads(people.length);
    people.forEach((p, k) => {
      const i = pads[k] === undefined ? k % BUNKERS.length : pads[k], [x, y, z] = X.bunkerAt(i), up = this.quick ? X.QUICK.up : (p.up | 0) & X.ALL_UP, a = Math.atan2(x, z);
      const q = { id: p.id, bot: !!p.bot, slot: i, x, y, z, hp: this.hm, up, cr: Number.isFinite(p.cr) ? Math.max(0, Math.floor(p.cr)) : X.ECON.start, out: false, last: '', lastT: -99, state: 'ready', cool: 0, dealt: 0, kills: 0, downs: 0, ins: 0,
        design: X.design(X.DEFAULT_CODE), emp: 0, ty: a, tp: .35, cd: 0, firing: 0, man: 0, target: '', look: 0, scd: 2, lag: 0, brain: null,
        aty: a, atp: .3, acd: 0, afire: 0, atarget: '', alook: 0, sy: a, jcd: 0, rt: W.repair.every, decoy: null, dn: 0, eq: X.equip(up, this.quick ? undefined : p.eq),
        mat: Math.max(clamp(p.mat | 0, 0, 2), X.matOf(up)), mount: 1, walls: 1, pk: PERKS.map(() => 0), of: [], pts: 0, sites: 0, barrel: 0 };
      if (this.quick) { q.eq = up & X.ABILS; q.pts = X.QUICK.points[0]; q.of = X.offer(q.pk); }
      if (X.has(up, 'decoy')) q.decoy = { hp: W.decoy.hp, side: Math.random() < .5 ? -1 : 1 };
      this.pl.set(p.id, q);
    });
    if (opts.from) this.restore(opts.from, opts.designs);
    this.plans = X.plans([...this.pl.values()].map(p => [p.slot, p.mat]));
    this.fort = new X.Fort(R, this.plans, opts.blocks);
    for (const p of this.pl.values()) for (let n = 0; n < X.SITES.length; n++) if (p.sites >> n & 1) for (const j of X.SITES[n].blocks) this.fort.made.get(p.slot).add(j);
    this.bySlot = new Map([...this.pl.values()].map(p => [p.slot, p]));
    for (const p of this.pl.values()) { p.mount = this.fort.mountOk(p.slot) ? 1 : 0; p.walls = this.fort.integrity(p.slot); p.dn = this.seats(p); }
  }
  X.Game = Game;
  const P = Game.prototype;
  P.ev = function (kind, ...a) { this.events.push([++this.n, kind, this.t, ...a]); };
  P.free = function () { if (this.fort) this.fort.free(); };
  P.alive = function () { return [...this.pl.values()].filter(p => !p.out); };
  P.start = function () { if (this.on) return; this.on = true; this.wave = 1; this.flight(); };
  // ---------- waves ----------
  // A flight phase: everyone standing launches as often as they can; the bounty goes on whoever leads
  P.flight = function () {
    this.phase = 'fly'; this.left = this.len; this.pt = 0;
    // whoever did not choose gets one of the three
    if (this.quick) for (const p of this.alive()) if (p.of.length) this.pick(p.id, Math.floor(Math.random() * p.of.length));
    for (const p of this.alive()) { p.state = 'ready'; p.cool = 0; }
    const up = this.alive().map(p => [p.id, X.worth(p)]).sort((a, b) => b[1] - a[1]);
    this.lead = !this.quick && up.length > 1 && up[0][1] - up[1][1] >= X.EARN.bountyLead ? up[0][0] : '';
    this.ev('wave', this.wave, 1, this.lead);
  };
  // The flight phase is over: what still flies is lost, then the next wave's build phase and its payday, or the end
  P.landed = function () {
    for (const m of this.air()) this.explode(m, 'time');
    this.seekers.length = 0; this.flares.length = 0; this.flush();
    for (const p of this.alive()) p.state = 'spent';
    if (this.wave >= this.waves) { this.end(this.standing()[0] || ''); return; }
    this.wave++; this.phase = 'build'; this.left = this.quick ? X.QUICK.build : X.WAVE.build; this.pt = 0;
    if (!this.quick) this.payday();
    else for (const p of this.alive()) { p.of = X.offer(p.pk); p.pts = Math.min(X.QUICK.points[2], p.pts + X.QUICK.points[1]); }
    this.ev('wave', this.wave, 0, this.lead);
  };
  // Payday at a build phase: the wave's income, insurance for the damage taken since the last one, and a comeback
  // bonus for the bunker furthest behind. Event: ['pay', player, income, insurance, comeback]
  P.payday = function () {
    const E = X.EARN, up = this.alive(); if (!up.length) return;
    const base = Math.min(E.most, E.wave + E.grow * Math.max(0, this.wave - 2));
    const worth = up.map(p => [p, X.worth(p)]).sort((a, b) => a[1] - b[1]), gap = worth[worth.length - 1][1] - worth[0][1];
    const behind = up.length > 1 && gap >= E.comebackGap ? worth[0][0] : null;
    for (const p of up) {
      const ins = Math.min(E.insureMost, Math.round(p.ins)), back = p === behind ? Math.min(E.comebackMost, Math.round(gap * E.comeback)) : 0;
      p.ins = 0; p.cr += base + ins + back;
      this.ev('pay', p.id, base, ins, back);
    }
  };
  // Credits from play: paid at once, with an event the pages show ('cr': [player, credits, X.AWARDS index, ...])
  P.award = function (p, amt, why, ...a) {
    if (typeof p === 'string') p = this.pl.get(p);
    amt = Math.round(amt);
    if (this.quick) return 0;   // nothing to buy, so nothing to earn
    if (!p || (!amt && why !== 'cheap')) return 0;
    p.cr = Math.max(0, p.cr + amt);
    this.ev('cr', p.id, amt, X.AWARDS.indexOf(why), ...a);
    return amt;
  };
  // Damage to a rival bunker builds up here (blocks broken, core damage) and is paid by flush() after each blast and
  // every half second, so one missile is one line on the attacker's screen
  P.owe = function (by, vic, blocks, core) {
    if (!by || !vic || by === vic.id || !this.pl.has(by)) return;
    let o = this.owed.get(by); if (!o) this.owed.set(by, o = new Map());
    const a = o.get(vic.id) || [0, 0]; a[0] += blocks; a[1] += core; o.set(vic.id, a);
  };
  P.flush = function () {
    const E = X.EARN;
    for (const [by, o] of this.owed) for (const [vid, [n, dmg]] of o) {
      const v = this.pl.get(vid); if (!v) continue;
      const b = n * (E.block[v.mat] || E.block[0]), c = dmg * E.core;
      if (b >= .5) this.award(by, b, 'blocks', vid, Math.max(1, Math.round(n)));
      if (c >= .5) this.award(by, c, 'core', vid, Math.round(dmg));
      if (vid === this.lead && b + c >= 1) this.award(by, (b + c) * E.bounty, 'bounty', vid);
    }
    this.owed.clear();
  };
  P.leave = function (id) {
    const p = this.pl.get(id); if (!p || p.out) return;
    p.hp = 0; this.knock(p, '', 'left');
  };
  // ---------- the shop ----------
  // A purchase: '' when it went through, otherwise why not (X.canBuy's reasons, 'out', 'closed' or 'unknown').
  // Open in the build phases only: before the round's first flight and between waves.
  P.shopOpen = function () { return !this.quick && (!this.on || this.phase === 'build'); };
  P.buy = function (id, i) {
    const p = this.pl.get(id);
    if (!p || !Number.isInteger(i) || !SHOP[i]) return 'unknown';
    if (p.out) return 'out';
    // an ability you own already goes on your missiles or comes off them, at any time and for nothing
    if (SHOP[i].abil && X.has(p.up, SHOP[i].key)) {
      if (p.eq & SHOP[i].bit) p.eq &= ~SHOP[i].bit; else if (X.count(p.eq) >= X.SLOTS) return 'slots'; else p.eq |= SHOP[i].bit;
      this.ev('buy', id, i); return '';
    }
    if (!this.shopOpen()) return 'closed';
    const why = X.canBuy(p.up, p.cr, i); if (why) return why;
    p.cr -= SHOP[i].price; this.give(p, SHOP[i].key);
    this.ev('buy', id, i);
    return '';
  };
  // ---------- quick play: upgrades and building ----------
  // Between flights: before the round's first one and after every wave
  P.open = function () { return this.quick && (!this.on || this.phase === 'build'); };
  // Take one of the three on offer (0 to 2)
  P.pick = function (id, n) {
    const p = this.pl.get(id), i = p && p.of[n]; if (!p || p.out || i === undefined) return 'unknown';
    p.of = []; this.grant(p, i); this.ev('perk', id, i, p.pk[i]); return '';
  };
  P.grant = function (p, i) {
    const k = PERKS[i]; if (!k || p.pk[i] >= k.max) return;
    p.pk[i]++;
    if (k.key === 'walls') this.give(p, p.pk[i] > 1 ? 'steel' : 'reinforced'); else if (ITEM[k.key]) this.give(p, k.key);
    p.eq = p.up & X.ABILS;
  };
  P.lvl = (p, key) => p && p.pk[PK[key]] | 0;
  // Build a piece (n: its place in X.SITES) or put back what was shot off it, for one point
  P.build = function (id, n) {
    const p = this.pl.get(id), S = Number.isInteger(n) && X.SITES[n]; if (!p || !S) return 'unknown';
    if (p.out) return 'out';
    if (!this.open()) return 'closed';
    if (p.pts < 1) return 'points';
    if (S.kind === 'decoy') {
      const side = S.key === 'd0' ? -1 : 1;
      if (p.decoy && p.decoy.hp > 0) return p.decoy.side === side && p.decoy.hp >= W.decoy.hp ? 'done' : p.decoy.side === side ? (p.decoy.hp = W.decoy.hp, p.pts--, this.ev('site', id, n), '') : 'decoy';
      p.decoy = { hp: W.decoy.hp, side }; p.up |= ITEM.decoy.bit;
    } else {
      if (!this.fort.gone(p.slot, n).length) return 'done';
      if (!this.fort.raise(p.slot, n)) return 'blocked';
    }
    p.pts--; p.sites |= 1 << n; p.walls = this.fort.integrity(p.slot); p.dn = this.seats(p);
    this.ev('site', id, n); return '';
  };
  // An upgrade goes on at once. Stronger walls: every block still standing takes the new material and keeps the
  // share of its hit points it had (a block at half health is at half of the stronger block's), so a purchase
  // neither heals the damage done nor wipes it; blocks already gone stay gone (the repair crew rebuilds them).
  P.give = function (p, ...keys) {
    if (typeof p === 'string') p = this.pl.get(p);
    if (!p) return;
    for (const key of keys) {
      p.up |= ITEM[key].bit;
      if (ITEM[key].abil && X.count(p.eq) < X.SLOTS) p.eq |= ITEM[key].bit;
      if (key === 'decoy' && !p.decoy) p.decoy = { hp: W.decoy.hp, side: Math.random() < .5 ? -1 : 1 };
      if (key === 'repair') p.rt = W.repair.every;
    }
    const mat = X.matOf(p.up);
    if (mat > p.mat) { p.mat = mat; if (this.fort) this.fort.setMat(p.slot, mat); }
    if (this.fort) p.dn = this.seats(p);
  };
  // Upgrades owned whose block is no longer standing where it was built: a mask of SHOP bits
  P.seats = function (p) {
    let dn = 0;
    for (const k in X.SEATS) if (k!=='flak' && k!=='auto' && X.has(p.up, k) && !this.fort.seatOk(p.slot, X.SEATS[k].j)) dn |= ITEM[k].bit;
    return dn;
  };
  // Owned and on its block
  P.ok = function (p, key) { return X.has(p.up, key) && !(p.dn & ITEM[key].bit); };
  // The radar works: owned, its mast standing, not knocked out by an EMP
  P.radar = function (p) { return this.ok(p, 'radar') && p.emp <= 0; };
  // Where a bunker's decoy stands, if it has one: { c (centre), q, half, hp }
  P.decoyOf = function (p) { const D = p.decoy; if (!D || D.hp <= 0 || p.out) return null; return Object.assign(X.decoyAt(p.slot, D.side), { hp: D.hp, p }); };
  P.hurtDecoy = function (p, dmg, by) {
    const D = p.decoy; if (!D || D.hp <= 0 || dmg <= 0) return;
    D.hp = Math.max(0, D.hp - dmg);
    if (D.hp <= 0) { const c = X.decoyAt(p.slot, D.side).c; this.ev('decoy', p.id, by || '', Math.round(c[0]), Math.round(c[1]), Math.round(c[2])); }
  };
  // What a straight path from a to b first runs into besides the ground: bunker blocks (not those of bunker
  // `skip`), rock stacks, the bridge and decoys. { t, p, block | core | rock | decoy } or null.
  P.solid = function (a, b, skip, pad) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hyp(d[0], d[1], d[2]);
    if (L < 1e-6) return null;
    const u = [d[0] / L, d[1] / L, d[2] / L];
    let best = this.fort.sweep(a, b, pad || 0, skip), bt = best ? best.t : L;
    for (let i = 0; i < BOXES.length; i++) {
      const B = BOXES[i];
      if (hyp(B[0] - a[0], B[2] - a[2]) > L + B[3] + B[5] + 4) continue;
      const t = X.rayBox([B[0], B[1], B[2]], BOXQ[i], [B[3], B[4], B[5]], a, u, bt, pad || 0);
      if (t >= 0 && t < bt) { bt = t; best = { rock: i }; }
    }
    for (const p of this.pl.values()) {
      const D = p.slot !== skip && this.decoyOf(p); if (!D) continue;
      const t = X.rayBox(D.c, D.q, D.half, a, u, bt, pad || 0);
      if (t >= 0 && t < bt) { bt = t; best = { decoy: p.id }; }
    }
    if (best) { best.t = bt; best.p = [a[0] + u[0] * bt, a[1] + u[1] * bt, a[2] + u[2] * bt]; }
    return best;
  };
  P.knock = function (p, by, how) {
    if (p.out) return;
    p.out = true; p.hp = 0; this.outs.push(p.id);
    const m = this.missiles.get(p.id); if (m) this.explode(m, 'lost');
    const k = by && by !== p.id && this.pl.get(by); if (k) k.kills++;
    // the magazine goes: what is left of the walls is thrown outwards
    if (this.fort) this.fort.blast([p.x, p.y + 1.6, p.z], 12, 90, 17, '');
    this.ev('down', p.id, by || '', how || 'blast');
    if (k) { this.flush(); this.award(k, X.EARN.kill, 'kill', p.id); }
  };
  // Damage to a bunker's command core. When it is gone, so is the bunker.
  P.hurtBunker = function (p, dmg, by) {
    if (p.out || dmg <= 0) return;
    if(this.coop && by && this.pl.get(by)?.bot===p.bot && by!==p.id)return;
    if (p.state === 'fly') dmg *= W.exposed;
    dmg *= X.ramp(this.wave);
    dmg = Math.min(p.hp, dmg); p.hp -= dmg;
    if (by && by !== p.id) { p.last = by; p.lastT = this.t; const a = this.pl.get(by); if (a) a.dealt += dmg; this.owe(by, p, 0, dmg); }
    if (by !== p.id) p.ins += dmg * X.EARN.insure;
    if (dmg >= .5) this.ev('hit', p.id, Math.round(dmg), by || '');
    if (p.hp <= .01) this.knock(p, p.last || by, 'blast');
  };
  // A missile blows up. how: ground, water, bunker, shot, fuel, clock, det, lost, range, time. hit: what it flew into
  // (Fort.sweep), if anything. The blast breaks blocks by warhead (X.FORT): high explosive is a round blast, a shaped
  // charge's jet punches a narrow hole deep along the flight, cluster bomblets chip spots round the impact and an EMP
  // breaks nothing but silences defences. The missile's mass and speed hit the block it struck as well. The core only
  // takes the share of a blast it can be seen from, unless it was hit itself or the jet reached it.
  // A design with its pilot's upgrades on it: the drill's jet and the extra bomblets
  P.tuned = function (d, p) {
    const drill = this.lvl(p, 'drill'), bombs = this.lvl(p, 'bombs'); if (!drill && !bombs) return d;
    return Object.assign(Object.create(d), { pierce: d.pierce + 34 * drill, bomblets: d.bomblets + 4 * bombs });
  };
  P.explode = function (m, how, hitId, by, hit) {
    if (m.gone) return; m.gone = true;
    // id: whose it is. What a missile split into goes off like a small missile of theirs
    const kid = !!m.kid, id = ownerOf(m), owner = this.pl.get(id);
    if (kid) this.kids.splice(this.kids.indexOf(m), 1); else this.missiles.delete(id);
    if (!kid && owner && owner.state === 'fly') { owner.state = 'cool'; owner.cool = this.rearm; }
    this.ev(kid ? 'pip' : 'boom', id, Math.round(m.x * 10) / 10, Math.round(m.y * 10) / 10, Math.round(m.z * 10) / 10, how, by || hitId || '');
    if (how === 'lost' || how === 'range' || how === 'time') return;
    if(this.course!=='mmbay'){
      for(let i=coastline.length;i<BOXES.length;i++){
        const b=BOXES[i],index=i-coastline.length;
        if(X.boxDist(b,BOXQ[i],b.slice(3,6),m.x,m.y,m.z)>4)continue;
        this.broken.push(index);b[1]=-500;
        if(owner)this.award(owner,15,'blocks');
      }
    }
    const d = kid ? m.d : this.tuned(m.d, owner), k = (.65 + .35 * Math.min(1.4, m.v / 60)) * (1 + .35 * this.lvl(owner, 'bang')) * (m.half ? X.ABIL.split.keep : 1), dmg = d.dmg * k, F = this.fort, C = X.FORT, wh = X.warheads(d);
    const at = [m.x, m.y, m.z], v = m.v || 1, u = [m.vx / v, m.vy / v, m.vz / v], broke = new Map(), units = new Map();
    const count = (n, slot, e) => { if (n) { broke.set(slot, (broke.get(slot) || 0) + n); units.set(slot, (units.get(slot) || 0) + X.unitOf(e)); } };
    // how much of each core near it the blast can see, before it breaks anything: the walls it breaks take it
    const seen = new Map();
    for (const p of this.pl.values()) { const dd = p.out ? 1e9 : F.coreDist(p.slot, ...at); if (dd < W.splash) seen.set(p.id, [dd, F.exposure(at, p.slot)]); }
    const tally = () => { for (const e of F.events) if ((e.t === 'snap' || e.t === 'shatter') && !e.counted) { e.counted = 1; count(1, e.slot, e); } };
    // the block it flew into takes the missile's weight and speed
    if (hit && hit.block && F.blocks.has(hit.block.id)) {
      const imp = d.mass * v * C.kin.imp / hit.block.mass; F.kick(hit.block, [u[0] * imp, u[1] * imp, u[2] * imp]);
      F.hurt(hit.block, d.mass * v * C.kin.dmg, id);
    }
    // round blasts: high explosive by its own numbers, the rest small
    const round = (b, T) => { if (b > 0) F.blast(at, T.r + T.rPer * b, T.dmg * b * k, T.push + T.pushPer * b, id); };
    if (wh.he) round(wh.he, C.he);
    const rest = d.dmg - wh.he - wh.emp;
    if (rest > 0) round(rest, C.small);
    let coreJet = -1, jetHit = 0;
    if (d.pierce) {
      const J = C.jet, [, slot, through] = F.jet(at, u, J.len + J.lenPer * d.pierce, d.pierce * J.dmg * k, id);
      if (slot >= 0 && !(hit && hit.core === slot)) { coreJet = slot; jetHit = d.pierce * k * J.core * Math.max(.4, 1 - J.loss * through); }
    }
    tally();
    for (const p of this.pl.values()) {
      if (p.out) continue;
      if (hit && hit.core === p.slot) { this.hurtBunker(p, dmg + d.pierce * k, id); continue; }
      if (coreJet === p.slot) this.hurtBunker(p, jetHit, id);
      const e = seen.get(p.id);
      if (e && e[1] > 0) this.hurtBunker(p, dmg * .6 * (1 - e[0] / W.splash) * e[1], id);
    }
    // decoys: a direct hit or a blast close by (and nobody is paid for one)
    for (const p of this.pl.values()) {
      const D = this.decoyOf(p); if (!D) continue;
      if (hit && hit.decoy === p.id) { this.hurtDecoy(p, (d.dmg + d.pierce) * k * 1.5 + 10, id); continue; }
      const e = X.boxDist(D.c, D.q, D.half, at[0], at[1], at[2]); if (e < W.decoy.blast) this.hurtDecoy(p, (d.dmg + d.pierce) * k * (1 - e / W.decoy.blast), id);
    }
    // EMP: the defences of every bunker near it go quiet for a while
    if (d.emp) for (const p of this.pl.values()) if (!p.out && p.id !== id && this.edge(p, m.x, m.y, m.z) < W.emp) { p.emp = Math.max(p.emp, d.emp); this.ev('emp', p.id, d.emp); }
    // cluster: bomblets come down round the impact, on whatever is under them, and chip it
    if (d.bomblets) {
      const list = [], B = C.chip;
      for (let b = 0; b < d.bomblets; b++) {
        const a = Math.random() * Math.PI * 2, r = B.ring[0] + Math.random() * (B.ring[1] - B.ring[0]), x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r;
        const top = Math.max(m.y + 6, X.floor(x, z) + 8), on = F.ray([x, top, z], [0, -1, 0], 40, 0), g = X.floor(x, z), y = on && on.p[1] > g ? on.p[1] : g, p = [x, y, z];
        list.push(Math.round(x), Math.round(z), Math.round(y));
        if (on && on.core !== undefined) { F.blast(p, B.r, B.dmg * k, B.push, id); const q = this.bySlot.get(on.core); if (q && !q.out) this.hurtBunker(q, W.bomblet * 2, id); continue; }
        const near = []; for (const q of this.pl.values()) { if (q.out) continue; const e = F.coreDist(q.slot, ...p); if (e < W.bombletBlast) near.push([q, e, F.exposure(p, q.slot)]); }
        F.blast(p, B.r, B.dmg * k, B.push, id);
        for (const [q, e, x2] of near) if (x2 > 0) this.hurtBunker(q, W.bomblet * (1 - e / W.bombletBlast) * x2, id);
      }
      tally();
      this.ev('cl', id, ...list);
    }
    // credit for broken walls, and word of them for the pages
    for (const [slot, n] of broke) {
      const p = this.bySlot.get(slot); if (!p) continue;
      if (id !== p.id) {
        const a = this.pl.get(id), u = units.get(slot) || 0; if (a) a.dealt += n * W.wall;
        if (!p.out) { p.last = id; p.lastT = this.t; p.ins += u * X.EARN.insureBlock; }
        this.owe(id, p, u, 0);
      }
      this.ev('wall', p.id, n, id);
    }
    // style that only a hit can show: a long shot, and straight onto a core through a slit or a hole
    const T = hitId && this.pl.get(hitId);
    if (how === 'bunker' && T && T.id !== id) {
      if (hit && hit.core === T.slot) this.award(id, X.EARN.slit, 'slit', T.id);
      if ((m.dist || 0) > X.EARN.longAt) this.award(id, X.EARN.long, 'long', Math.round(m.dist));
    }
    this.flush();
  };
  // How much of a block a break counts for: a whole block 1, a half block X.EARN.half
  X.unitOf = e => e && e.t === 'shatter' && e.st & X.HALF ? X.EARN.half : 1;
  // How far a point is from the walls of a bunker (0 inside)
  P.edge = function (p, x, y, z) { return Math.max(0, hyp(x - p.x, y - (p.y + BH.tall / 2), z - p.z) - BH.half); };
  P.hurtMissile = function (m, dmg, by, why) {
    if(this.coop && by && this.pl.get(by)?.bot===this.pl.get(ownerOf(m))?.bot)return;
    if (m.gone) return;
    m.hp -= dmg; if (!m.kid) this.ev('struck', m.id, Math.round(dmg), by);
    if (m.hp <= 0) { const p = this.pl.get(by); if (p) { p.downs++; this.award(p, X.EARN[why] || 0, why, ownerOf(m)); } this.explode(m, 'shot', '', by); }
  };
  // A shell from a bunker's gun: kind flak or auto, from that gun's pivot (X.devAt)
  P.fire = function (p, kind, yaw, pitch) {
    const w = W[kind], sy = yaw + (Math.random() - .5) * 2 * w.spread, sp = pitch + (Math.random() - .5) * 2 * w.spread, f = fwd(sy, sp), o = X.devAt(p.slot, kind);
    // the flak cannon's two barrels take turns: each shell starts at the end of the one that fired it
    const flak = kind === 'flak', side = flak ? (p.barrel = p.barrel ? 0 : 1) : 0, off = flak ? (side ? W.flak.apart : -W.flak.apart) : 0, out = flak ? W.flak.muzzle : 2;
    const x = o[0] + f[0] * out + Math.cos(sy) * off, y = o[1] + (flak ? .5 : 1.2) + f[1] * out, z = o[2] + f[2] * out - Math.sin(sy) * off;
    const s = { n: ++this.sn, own: p.id, slot: p.slot, kind, x, y, z, vx: f[0] * w.speed, vy: f[1] * w.speed, vz: f[2] * w.speed, life: w.life, lag: kind === 'flak' ? p.lag : 0 };
    this.shells.push(s);
    this.ev('fire', s.n, p.id, flak ? side * 2 : 1, Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(z * 10) / 10, Math.round(s.vx), Math.round(s.vy), Math.round(s.vz));
  };
  // Where a missile was `back` steps ago (what a shooter with that much lag was looking at)
  const past = (m, back) => { const h = m.hist; if (!back || !h.length) return m; return h[Math.max(0, h.length - 1 - back)] || m; };
  // A missile that a shell or an interceptor only just missed: its pilot is paid for the near miss
  P.nearMiss = function (m) {
    const E = X.EARN; if (m.kid || m.gone || (m.nears || 0) >= E.nearMost) return;
    m.nears = (m.nears || 0) + 1; this.award(m.id, E.near, 'near');
  };
  P.burst = function (s, x, y, z, wall) {
    const w = W[s.kind]; let hit = 0;
    for (const m of this.air()) {
      if (ownerOf(m) === s.own) continue;
      const q = past(m, s.lag), d = hyp(q.x - x, q.y - y, q.z - z);
      if (d < w.blast) { this.hurtMissile(m, w.dmg * (1 - .5 * d / w.blast), s.own, s.kind); hit = 1; }
      else if (d < w.blast * 2) this.nearMiss(m);
    }
    this.ev('burst', s.n, Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(z * 10) / 10, hit | (wall ? 2 : 0));
  };
  P.stepShells = function (dt) {
    const air = this.air();
    for (let k = this.shells.length - 1; k >= 0; k--) {
      const s = this.shells[k], w = W[s.kind], ox = s.x, oy = s.y, oz = s.z;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.life -= dt;
      // it hits a bunker (not its own: a gun fires over its own roof), a rock, the bridge or a decoy: the step's
      // path ends there
      const h = this.solid([ox, oy, oz], [s.x, s.y, s.z], s.slot);
      if (h) { s.x = h.p[0]; s.y = h.p[1]; s.z = h.p[2]; }
      let done = false;
      // proximity fuse: the closest point of this step's path to any rival missile
      for (const m of air) {
        if (m.gone || ownerOf(m) === s.own) continue;
        const q = past(m, s.lag), dx = s.x - ox, dy = s.y - oy, dz = s.z - oz, L = dx * dx + dy * dy + dz * dz;
        const t = clamp(((q.x - ox) * dx + (q.y - oy) * dy + (q.z - oz) * dz) / (L || 1), 0, 1), cx = ox + dx * t, cy = oy + dy * t, cz = oz + dz * t;
        if (hyp(q.x - cx, q.y - cy, q.z - cz) < w.fuse) { this.burst(s, cx, cy, cz); done = true; break; }
      }
      if (!done && (h || s.life <= 0 || s.y < floor(s.x, s.z))) { this.burst(s, s.x, s.y, s.z, h ? 1 : 0); done = true; }
      if (done) this.shells.splice(k, 1);
    }
  };
  // Everything flying that can be shot at: the missiles, and what they split into
  P.air = function () { return [...this.missiles.values(), ...this.kids]; };
  P.find = function (id) { return this.missiles.get(id) || this.kids.find(k => k.id === id); };
  const ownerOf = X.ownerOf = m => m.own || m.id;
  // ---------- defences ----------
  // Each upgrade works from its own place on the bunker (X.devAt) and only while the block it stands on is in place.
  // The nearest rival missile within range that can be seen from o (a gun's pivot; the flak cannon's by default).
  // radar: only those the bunker's radar sees as well.
  P.spot = function (p, range, o, radar) {
    o = o || [p.x, p.y + BH.top, p.z];
    let best = null, bd = range;
    for (const m of this.air()) {
      const own = ownerOf(m); if (own === p.id || m.cl > 0 || this.coop && this.pl.get(own)?.bot===p.bot) continue;
      const d = hyp(m.x - o[0], m.y - o[1], m.z - o[2]);
      if (d < bd && sight(o[0], o[1] + 1, o[2], m.x, m.y, m.z) && (!radar || X.radarSees(X.devAt(p.slot, 'radar'), m))) { bd = d; best = m; }
    }
    return best;
  };
  // What a radar mast at o picks up: anything within range in sight of it, or close by. Pages use the same test.
  X.radarSees = function (o, m) {
    if (m.cl > 0) return false;
    const R = W.radar, d = hyp(m.x - o[0], m.y - o[1], m.z - o[2]);
    return d < R.range && (d < R.close || sight(o[0], o[1] + .5, o[2], m.x, m.y, m.z));
  };
  // Aim that leads a target, for a shell of this speed from this bunker's gun (its pivot o; the flak cannon's by default)
  X.lead = function (p, m, speed, o) {
    const ox = o ? o[0] : p.x, oy = o ? o[1] + 1.2 : p.y + BH.top + .5, oz = o ? o[2] : p.z;
    let t = hyp(m.x - ox, m.y - oy, m.z - oz) / speed;
    for (let i = 0; i < 2; i++) t = hyp(m.x + m.vx * t - ox, m.y + m.vy * t - oy, m.z + m.vz * t - oz) / speed;
    const x = m.x + m.vx * t - ox, y = m.y + m.vy * t - oy, z = m.z + m.vz * t - oz;
    return [Math.atan2(-x, -z), Math.atan2(y, hyp(x, z))];
  };
  P.defend = function (p, i, dt) {
    p.cd = Math.max(0, p.cd - dt); p.acd = Math.max(0, p.acd - dt); p.jcd = Math.max(0, p.jcd - dt); p.firing = 0; p.afire = 0;
    if (i && X.has(p.up, 'flak')) { p.ty = wrap(i.ay); p.tp = clamp(i.ap, -.25, 1.45); }
    // knocked out by an EMP: nothing fires
    if (p.emp > 0) { p.emp = Math.max(0, p.emp - dt); return; }
    // the flak cannon, manned: only while the player is at the gun (not flying, or switched to the gun)
    if (this.ok(p, 'flak')) {
      const at = p.state !== 'fly' || (i && i.man);
      if (i && i.fire && at && this.on && p.cd < 1e-6) { this.fire(p, 'flak', p.ty, p.tp); p.cd = W.flak.every / (1 + .25 * this.lvl(p, 'gun')); p.firing = 1; }
    }
    // the autocannon: short range on its own sights, the radar's reach when there is one
    if (this.ok(p, 'auto')) {
      const w = W.auto, o = X.devAt(p.slot, 'auto'), far = this.radar(p), range = far ? w.far : w.near; p.alook -= dt;
      let m = p.atarget && this.find(p.atarget); if (m && m.cl > 0) m = null;
      if (m && hyp(m.x - o[0], m.y - o[1], m.z - o[2]) > range + 10) m = null;
      if (p.alook <= 0 || !m) { p.alook = .2; m = this.on ? this.spot(p, range, o, far) : null; p.atarget = m ? m.id : ''; }
      if (m) {
        const [ay, ap] = X.lead(p, m, w.speed, o), dy = wrap(ay - p.aty), dp = ap - p.atp, turn = w.slew * dt;
        p.aty = wrap(p.aty + clamp(dy, -turn, turn)); p.atp = clamp(p.atp + clamp(dp, -turn, turn), -.25, 1.45);
        if (Math.abs(dy) < .08 && Math.abs(dp) < .08 && p.acd < 1e-6) { this.fire(p, 'auto', p.aty, p.atp); p.acd = w.every / (1 + .45 * Math.max(0, this.lvl(p, 'auto') - 1)); p.afire = 1; }
      }
    }
    // heat-seekers: an interceptor at a missile the radar sees, every few seconds
    if (this.ok(p, 'seeker') && this.radar(p)) {
      const w = W.seeker, o = X.devAt(p.slot, 'seeker'); p.scd = Math.max(0, p.scd - dt);
      if (this.on && p.scd <= 0) {
        const busy = new Set(this.seekers.filter(s => s.own === p.id).map(s => s.tgt));
        let m = this.spot(p, w.range, o, true);
        if (m && busy.has(m.id)) m = null;
        if (!m) p.scd = .25;
        else {
          const [ay] = X.lead(p, m, 60, o);
          const s = { n: ++this.sn, own: p.id, slot: p.slot, x: o[0], y: o[1] + 1, z: o[2], yaw: ay, pitch: .9, v: 34, life: w.life, tgt: m.id, flare: 0 };
          this.seekers.push(s); p.scd = w.every * Math.pow(.65, Math.max(0, this.lvl(p, 'seeker') - 1)); p.sy = ay;
          this.ev('seeker', s.n, p.id, m.id);
        }
      }
    }
    // the jammer: the nearest enemy missile that comes within range gets its camera scrambled
    if (this.ok(p, 'jammer') && this.on && p.jcd <= 0) {
      const J = W.jam, o = X.devAt(p.slot, 'jammer'); let best = null, bd = J.range;
      for (const m of this.missiles.values()) {
        if (m.id === p.id || m.jam > 0 || m.cl > 0) continue;
        const d = hyp(m.x - o[0], m.y - o[1], m.z - o[2]);
        if (d < bd && sight(o[0], o[1], o[2], m.x, m.y, m.z)) { bd = d; best = m; }
      }
      if (best) { best.jam = J.time; p.jcd = J.cool; this.ev('jam', p.id, best.id); }
    }
  };
  P.stepSeekers = function (dt) {
    const w = W.seeker;
    for (let k = this.seekers.length - 1; k >= 0; k--) {
      const s = this.seekers[k]; s.life -= dt;
      const fl = s.flare && this.flares.find(f => f.n === s.flare), m = !fl && this.find(s.tgt);
      const tg = fl || (m && !(m.cl > 0) ? m : null);
      let boom = s.life <= 0 || !tg;
      if (tg) {
        const d = hyp(tg.x - s.x, tg.y - s.y, tg.z - s.z), lt = d / Math.max(30, s.v) * .6;
        const x = tg.x + (tg.vx || 0) * lt - s.x, y = tg.y + (tg.vy || 0) * lt - s.y, z = tg.z + (tg.vz || 0) * lt - s.z;
        const ay = Math.atan2(-x, -z), ap = Math.atan2(y, hyp(x, z)), turn = w.turn * dt;
        s.yaw = wrap(s.yaw + clamp(wrap(ay - s.yaw), -turn, turn)); s.pitch = clamp(s.pitch + clamp(ap - s.pitch, -turn, turn), -1.4, 1.4);
        if (d < w.fuse) boom = true;
      }
      s.v = Math.min(w.top, s.v + 60 * dt);
      const f = fwd(s.yaw, s.pitch);
      s.vx = f[0] * s.v; s.vy = f[1] * s.v; s.vz = f[2] * s.v;
      const a = [s.x, s.y, s.z];
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < floor(s.x, s.z)) boom = true;
      // into a bunker (not the one that fired it), a rock, the bridge or a decoy
      const h = this.solid(a, [s.x, s.y, s.z], s.slot);
      if (h) { s.x = h.p[0]; s.y = h.p[1]; s.z = h.p[2]; boom = true; }
      if (!boom) continue;
      this.seekers.splice(k, 1);
      let hit = 0;
      if (!fl) for (const q of this.air()) {
        if (ownerOf(q) === s.own) continue;
        const d = hyp(q.x - s.x, q.y - s.y, q.z - s.z);
        if (d < w.blast) { this.hurtMissile(q, w.dmg * (1 - .5 * d / w.blast), s.own, 'seeker'); hit = 1; }
        else if (d < w.blast * 2) this.nearMiss(q);
      }
      // pulled away by a flare: the pilot it was after shook it off
      if (s.flare && !hit && this.missiles.has(s.tgt)) this.award(s.tgt, X.EARN.shook, 'shook');
      this.ev('pop', s.n, Math.round(s.x * 10) / 10, Math.round(s.y * 10) / 10, Math.round(s.z * 10) / 10, hit);
    }
  };
  P.dropFlare = function (m) {
    if (m.flares <= 0) return;
    m.flares--;
    const f = { n: ++this.sn, x: m.x, y: m.y - 1, z: m.z, vx: m.vx * .3, vy: -2, vz: m.vz * .3, life: W.flareLife };
    this.flares.push(f);
    // every seeker chasing this missile and close enough to see the flare goes for it
    for (const s of this.seekers) if (s.tgt === m.id && !s.flare && hyp(s.x - m.x, s.y - m.y, s.z - m.z) < 95) s.flare = f.n;
    this.ev('flare', m.id, f.n);
  };

  // ---------- missiles ----------
  // One missile in the air at a time, paid for from the wallet (X.price: the first X.PRICE.free points of a design are free). A
  // design you can't afford flies as the free basic missile instead, so nobody is ever stuck on the pad.
  P.launch = function (p) {
    if (p.state !== 'ready' || p.out || !this.on || this.phase !== 'fly') return;
    let d = p.design, price = this.quick ? 0 : X.price(d);
    // quick play flies only its own three
    if (this.quick && !X.QUICK.picks.some(q => q.code === d.code)) d = X.design(X.QUICK.picks[0].code);
    if (price > p.cr) { d = X.design(X.DEFAULT_CODE); price = X.price(d); this.award(p, 0, 'cheap'); }
    const m = X.launch(p.id, p.slot, d, p.eq);
    m.hp = Math.round(m.hp * (1 + .45 * this.lvl(p, 'skin'))); m.bc += this.lvl(p, 'turbo');
    this.missiles.set(p.id, m); p.state = 'fly';
    this.ev('launch', p.id);
    if (price > 0) this.award(p, -price, 'missile');
  };
  // How close a point is to a wall beside it: rock stacks, the bridge, a rise in the ground or someone else's bunker
  P.wallNear = function (m, r) {
    for (let k = 0; k < BOXES.length; k++) { const B = BOXES[k]; if (hyp(B[0] - m.x, B[2] - m.z) < B[3] + B[5] + r && X.boxDist([B[0], B[1], B[2]], BOXQ[k], [B[3], B[4], B[5]], m.x, m.y, m.z) < r) return true; }
    const h = hyp(m.vx, m.vz) || 1, sx = -m.vz / h * r, sz = m.vx / h * r;
    if (ground(m.x + sx, m.z + sz) > m.y || ground(m.x - sx, m.z - sz) > m.y) return true;
    for (const q of this.pl.values()) if (q.id !== m.id && !q.out && this.edge(q, m.x, m.y, m.z) < r) return true;
    return false;
  };
  // Style, paid as it happens: flying low, through the canyon, under the bridge, skimming walls, washing a surface
  // with the exhaust, hard turns and swings on the grapple
  P.style = function (m, dt) {
    const E = X.EARN, p = this.pl.get(m.id); if (!p) return;
    m.dist = (m.dist || 0) + m.v * dt;
    const g = floor(m.x, m.z);
    if (m.y - g < E.lowH && m.v > E.lowV && hyp(m.x - p.x, m.z - p.z) > E.lowHome && (m.lows || 0) < E.lowMost) {
      m.low = (m.low || 0) + dt;
      if (m.low >= E.lowEvery) { m.low -= E.lowEvery; m.lows = (m.lows || 0) + 1; this.award(p, E.low, 'low'); }
    }
    if (m.slung) { if (m.slung >= E.slingAt) this.award(p, E.sling, 'sling'); m.slung = 0; }
    // the G-meter: a hard turn held
    if (m.g >= E.gturnAt && (m.gn || 0) < E.gturnMost) { m.gt = (m.gt || 0) + dt; if (m.gt >= E.gturnEvery) { m.gt = 0; m.gn = (m.gn || 0) + 1; this.award(p, E.gturn, 'gturn', Math.round(m.g)); } } else m.gt = Math.max(0, (m.gt || 0) - dt);
    // walls and exhaust need a look round, so only six times a second
    m.look = (m.look || 0) + dt;
    if (m.look >= .15 && m.age > 1.5) {
      const t = m.look; m.look = 0;
      if ((m.sks || 0) < E.skimMost && m.v > E.skimV && hyp(m.x - p.x, m.z - p.z) > 25 && this.wallNear(m, E.skimAt)) { m.sk = (m.sk || 0) + t; if (m.sk >= E.skimEvery) { m.sk = 0; m.sks = (m.sks || 0) + 1; this.award(p, E.skim, 'skim'); } }
      else m.sk = 0;
      if ((m.scs || 0) < E.scorchMost && (m.burning || m.boosting)) {
        const n = qrot(m.q, [0, 0, 1]), o = [m.x, m.y, m.z], far = [m.x + n[0] * E.scorchAt, m.y + n[1] * E.scorchAt, m.z + n[2] * E.scorchAt];
        if (X.surface(o, n, E.scorchAt) || this.solid(o, far, p.slot)) { m.sc = (m.sc || 0) + t; if (m.sc >= E.scorchEvery) { m.sc = 0; m.scs = (m.scs || 0) + 1; this.award(p, E.scorch, 'scorch'); } }
        else m.sc = 0;
      } else m.sc = 0;
    }
    // the canyon: in below the rim at one end, out at the other
    const [ct, cd] = canyonAt(m.x, m.z);
    if (cd < 12 && m.y < 30) { if (m.cy === undefined) m.cy = ct; else if (m.cy >= 0 && Math.abs(ct - m.cy) > .6) { m.cy = -1; this.award(p, E.canyon, 'canyon'); } }
    else if ((cd > 16 || m.y > 40) && m.cy >= 0) m.cy = undefined;
    // under the bridge's deck
    if (!m.br) {
      const B = BRIDGE, dx = m.x - B[0], dz = m.z - B[2], c = Math.cos(B[6]), sn = Math.sin(B[6]);
      if (Math.abs(dx * c - dz * sn) < B[3] && Math.abs(dx * sn + dz * c) < B[5] + 1.5 && m.y < B[1] - B[4] && m.y > g) { m.br = 1; this.award(p, E.bridge, 'bridge'); }
    }
  };
  P.stepMissile = function (m, i, dt) {
    const p = this.pl.get(m.id), held = p && p.man && X.has(p.up, 'flak');
    if (m.jam > 0) m.jam = Math.max(0, m.jam - dt);
    // switched to the flak cannon: the missile holds its course and its throttle
    if (i && !held && i.steer) { m.fy = i.fy; m.fp = i.fp; m.steer = 1; }
    if (i && !held) { m.thrust = i.thrust ? 1 : 0; m.pow = i.pow === undefined ? 1 : i.pow; }
    const ctl = held || !i ? { steer: m.steer, fy: m.fy, fp: m.fp, thrust: m.thrust, pow: m.pow } : i;
    if (!held && i && i.flare) this.dropFlare(m);
    m.hist.push({ x: m.x, y: m.y, z: m.z }); if (m.hist.length > X.HIST) m.hist.shift();
    const a = [m.x, m.y, m.z];
    X.fly(m, ctl, dt);
    if (this.quick) m.fuel = m.d.stages[m.stage].burn;   // the motor never runs dry in quick play
    if (m.cl > 0) m.cl = Math.max(0, m.cl - dt);
    if (!held && i && i.split) this.split(m);
    if (!held && i && i.cloak && m.cu > 0 && m.cl <= 0 && X.has(m.ab, 'cloak')) { m.cu--; m.cl = X.ABIL.cloak.secs + X.ABIL.cloak.more * Math.max(0, this.lvl(p, 'cloak') - 1); this.ev('veil', m.id); }
    if (m.dropped) { m.dropped = 0; this.ev('stage', m.id, m.stage); }
    this.style(m, dt);
    if (ctl.det) return this.explode(m, 'det');
    if (Math.abs(m.x) > LIMIT || Math.abs(m.z) > LIMIT) return this.explode(m, 'range');
    if (m.dead > W.burnout) return this.explode(m, 'fuel');
    if (m.run <= 0) return this.explode(m, 'clock');
    // flew into a bunker's blocks or its core, or a decoy: blow up where it struck
    let hit = this.fort.sweep(a, [m.x, m.y, m.z], .35);
    for (const q of this.pl.values()) {
      const D = this.decoyOf(q); if (!D) continue;
      const b = [m.x, m.y, m.z], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hyp(d[0], d[1], d[2]) || 1, t = X.rayBox(D.c, D.q, D.half, a, d.map(v => v / L), hit ? hit.t : L, .35);
      if (t >= 0) hit = { t, p: [a[0] + d[0] / L * t, a[1] + d[1] / L * t, a[2] + d[2] / L * t], decoy: q.id };
    }
    if (hit) {
      m.x = hit.p[0]; m.y = hit.p[1]; m.z = hit.p[2];
      if (hit.decoy) return this.explode(m, 'decoy', hit.decoy, '', hit);
      const q = this.bySlot.get(hit.slot); return this.explode(m, 'bunker', q ? q.id : '', '', hit);
    }
    const g = ground(m.x, m.z);
    if (m.y < Math.max(0, g) + .3) return this.explode(m, g < 0 ? 'water' : 'ground');
    if (X.blocked(m.x, m.y, m.z, .5)) return this.explode(m, 'ground');
  };
  // Split: the missile goes on with a lighter warhead, and the others fan out beside it
  P.split = function (m) {
    if (m.su <= 0 || m.age < .6 || !X.has(m.ab, 'split')) return;
    m.su--; m.half = 1; const n = X.ABIL.split.more + Math.max(0, this.lvl(this.pl.get(m.id), 'split') - 1), K = W.kid;
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 1 : -1, far = 1 + (k >> 1), yaw = m.yaw + side * .32 * far, pitch = m.pitch + (k % 3 - 1) * .1, f = fwd(yaw, pitch), id = '~' + ++this.sn;
      this.kids.push({ kid: 1, id, n: this.sn, own: m.id, x: m.x + f[0] * 2, y: m.y + f[1] * 2, z: m.z + f[2] * 2, yaw, pitch, v: Math.max(K.v, m.v), vx: m.vx, vy: m.vy, vz: m.vz, hp: K.hp, life: K.life, age: 0,
        side: side * far * K.gap, up: (k % 3 - 1) * 3, beat: Math.random() * 6, cl: m.cl, hist: [], d: K.d, look: 0, to: null });
    }
    this.ev('split', m.id, n);
  };
  // They keep their places beside the missile they came from, weaving, until a bunker comes up ahead: then each goes
  // for it by itself. With the missile gone they fly on the way they were going, still looking.
  P.stepKids = function (dt) {
    const K = W.kid;
    for (const s of [...this.kids]) {
      if (s.gone) continue;
      s.age += dt; s.life -= dt; s.cl = Math.max(0, s.cl - dt);
      s.hist.push({ x: s.x, y: s.y, z: s.z }); if (s.hist.length > X.HIST) s.hist.shift();
      const own = this.pl.get(s.own), lead = this.missiles.get(s.own), f0 = fwd(s.yaw, s.pitch);
      if ((s.look -= dt) <= 0) {
        s.look = .2; let best = null, bd = K.see;
        for (const q of this.pl.values()) {
          if (q.out || q.id === s.own || this.coop && own && q.bot === own.bot) continue;
          const dx = q.x - s.x, dy = q.y + 2.4 - s.y, dz = q.z - s.z, d = hyp(dx, dy, dz);
          if (d < bd && (dx * f0[0] + dy * f0[1] + dz * f0[2]) / (d || 1) > .72 && sight(s.x, s.y, s.z, q.x, q.y + 4, q.z)) { bd = d; best = q; }
        }
        s.to = best ? [best.x + s.side * .25, best.y + 2.6, best.z] : null;
      }
      let t = s.to;
      if (!t && lead) { const f = fwd(lead.yaw, lead.pitch), c = Math.cos(lead.yaw), n = Math.sin(lead.yaw); t = [lead.x + f[0] * 45 + c * s.side, lead.y + f[1] * 45 + s.up, lead.z + f[2] * 45 - n * s.side]; }
      let ay = s.yaw, ap = Math.max(s.pitch - dt * .15, -.5);
      if (t) { const dx = t[0] - s.x, dy = t[1] - s.y, dz = t[2] - s.z, h = hyp(dx, dz); ay = Math.atan2(-dx, -dz); ap = Math.atan2(dy, h); if (h > 35) { ay += Math.sin(s.age * 5 + s.beat) * .16; ap += Math.cos(s.age * 4.3 + s.beat) * .07; } }
      // clear of the ground ahead, unless that is where the bunker is
      if (!s.to || hyp(s.to[0] - s.x, s.to[2] - s.z) > 30) for (const r of [14, 30, 50]) { const g = floor(s.x + f0[0] * r, s.z + f0[2] * r) + 5; if (s.y + Math.tan(ap) * r < g) ap = Math.max(ap, Math.atan2(g - s.y, r)); }
      const turn = K.turn * dt; s.yaw = wrap(s.yaw + clamp(wrap(ay - s.yaw), -turn, turn)); s.pitch = clamp(s.pitch + clamp(ap - s.pitch, -turn, turn), -1.3, 1.3);
      const want = lead && !s.to ? lead.v * (hyp(lead.x - s.x, lead.z - s.z) > 20 && (lead.x - s.x) * f0[0] + (lead.z - s.z) * f0[2] > 0 ? 1.15 : 1) : Math.max(K.v, s.v); s.v += (Math.max(40, want) - s.v) * Math.min(1, dt * 2);
      const f = fwd(s.yaw, s.pitch), a = [s.x, s.y, s.z]; s.vx = f[0] * s.v; s.vy = f[1] * s.v; s.vz = f[2] * s.v; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      const h = this.solid(a, [s.x, s.y, s.z], own ? own.slot : -1);
      if (h) { s.x = h.p[0]; s.y = h.p[1]; s.z = h.p[2]; const q = h.slot !== undefined && this.bySlot.get(h.slot); this.explode(s, h.decoy ? 'decoy' : q ? 'bunker' : 'ground', h.decoy || (q ? q.id : ''), '', h.rock === undefined ? h : null); continue; }
      const g = ground(s.x, s.z); if (s.y < Math.max(0, g) + .3) { this.explode(s, g < 0 ? 'water' : 'ground'); continue; }
      if (s.life <= 0) this.explode(s, 'fuel');
    }
  };
  // One fixed step. input(id) gives a player's controls, or null for a bot (which thinks for itself here).
  P.step = function (input) {
    const dt = DT;
    if (this.result) return;
    this.t += dt;
    const inputs = new Map();
    for (const p of this.pl.values()) {
      if (p.out) continue;
      const i = p.bot ? X.Brain.think(this, p, dt) : input(p.id);
      inputs.set(p.id, i);
      if (i) { p.man = i.man ? 1 : 0; if (p.state !== 'fly' && i.design) p.design = i.design; }
      if (p.state === 'ready' && i && i.launch) this.launch(p);
    }
    for (const m of [...this.missiles.values()]) this.stepMissile(m, inputs.get(m.id), dt);
    if (this.kids.length) this.stepKids(dt);
    for (const p of this.pl.values()) if (!p.out) this.defend(p, inputs.get(p.id), dt);
    this.stepShells(dt);
    this.stepSeekers(dt);
    this.stepFort();
    for (let k = this.flares.length - 1; k >= 0; k--) {
      const f = this.flares[k]; f.life -= dt; f.vy -= 3 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vx *= .98; f.vz *= .98;
      if (f.life <= 0 || f.y < floor(f.x, f.z)) this.flares.splice(k, 1);
    }
    if (!(Math.round(this.t / DT) % 30)) this.flush();
    const left = this.alive();
    if(this.on && this.coop && left.every(p=>p.bot===left[0].bot))this.end(left[0]?.id||'');
    else if (this.on && this.pl.size > 1 && left.length <= 1) this.end(left[0] ? left[0].id : '');
    else if (this.on && this.pl.size === 1 && !left.length) this.end('');
    else if (this.on) this.clock(inputs, dt);
  };
  // The wave clock: a flight phase takes launches until its time is up, then waits for what is still in the air (at
  // most X.WAVE.late). A build phase ends when its time is up or, after a few seconds, when everyone standing is
  // ready (bots always are)
  P.clock = function (inputs, dt) {
    if (this.result) return;
    this.pt += dt; this.left = Math.max(0, this.left - dt);
    const up = this.alive();
    if (this.phase === 'fly') {
      for (const p of up) if (p.state === 'cool' && (p.cool = Math.max(0, p.cool - dt)) <= 0) p.state = 'ready';
      if (this.left <= 0) {
        for (const p of up) if (p.state === 'ready' || p.state === 'cool') { p.state = 'spent'; p.cool = 0; }
        if (!this.missiles.size && !this.kids.length || this.pt >= this.len + X.WAVE.late) this.landed();
      }
    } else if (this.left <= 0 || (this.pt >= (this.quick ? 1 : X.WAVE.least) && up.every(p => p.bot && !this.quick || (inputs.get(p.id) || {}).ready))) this.flight();
  };
  // The bunkers' physics: falling blocks that crush a core, mounts that fall, and how much wall is left
  P.stepFort = function () {
    const F = this.fort; F.step();
    for (const e of F.events) {
      const p = this.bySlot.get(e.slot); if (!p || p.out) continue;
      if (e.t === 'crush') { this.ev('crush', p.id, Math.round(e.dmg)); this.hurtBunker(p, e.dmg, p.last || ''); continue; }
      // a block that broke when it fell or landed, soon after a hit: the one who hit that bunker last broke it
      if ((e.t === 'snap' || e.t === 'shatter') && !e.counted && p.last && this.t - p.lastT < 12) { const u = X.unitOf(e); this.owe(p.last, p, u, 0); p.ins += u * X.EARN.insureBlock; }
    }
    F.events.length = 0;
    const look = !(Math.round(this.t / DT) % 15);
    for (const p of this.pl.values()) {
      p.mount = F.mountOk(p.slot) ? 1 : 0;
      // an upgrade whose block fell stops working (until the repair crew puts the block back)
      const dn = this.seats(p);
      if (!p.out) for (const k in X.SEATS) { const b = ITEM[k].bit; if (dn & b && !(p.dn & b)) this.ev('mount', p.id, ITEM[k].i); }
      p.dn = dn;
      // the repair crew: one block back where it was built every so often, from the ground up
      if (this.on && !p.out && X.has(p.up, 'repair') && (p.rt -= DT) <= 0) {
        p.rt = W.repair.every / (this.lvl(p, 'repair') > 1 ? 2 : 1);
        const id = F.repair(p.slot); if (id >= 0) { this.ev('fix', p.id, id); p.walls = F.integrity(p.slot); }
      }
      if (look) p.walls = F.integrity(p.slot);
    }
  };
  // Best first: still standing (by core health left, then damage dealt), then the last ones out
  P.standing = function () {
    const up = this.alive().sort((a, b) => Math.ceil(b.hp) - Math.ceil(a.hp) || b.dealt - a.dealt).map(p => p.id);
    return up.concat(this.outs.slice().reverse());
  };
  P.end = function (winner) { if (!this.result) { this.result = { winner }; this.ev('end', winner); } };

  // ---------- network form ----------
  const r1 = v => Math.round(v * 10), r2 = v => Math.round(v * 100), r3 = v => Math.round(v * 1000);
  // a bunker's state: ready to launch, flying, the next missile on its way to the pad, out, spent (no more launches this wave)
  const STATE = X.STATE = ['ready', 'fly', 'cool', 'out', 'spent'];
  // the designs of the missiles in the air, by player: pages need them to draw and fly them
  X.designs = function (g) { const out = {}; for (const m of g.missiles.values()) out[m.id] = m.d.code; return out; };
  X.pack = function (g) {
    const p = [], m = [], s = [], f = [];
    // a player: [id, slot, state, cool, core hp, upgrades, dealt, kills, downs, flak yaw, flak pitch, flags, last hit
    // by, EMP, walls %, material, upgrades out of action, credits, autocannon yaw, autocannon pitch, decoy hp (-1
    // destroyed), decoy side, jammer recharge, seeker rack yaw, insurance owed, abilities on its missiles,
    // upgrade levels (a digit for each of X.PERKS), upgrades on offer, building points, pieces built (a bit for each of X.SITES)]. flags: 1 flak firing, 2 at the
    // gun, 4 flak mount down, 8 autocannon firing.
    for (const q of g.pl.values()) p.push([q.id, q.slot, q.out ? 3 : STATE.indexOf(q.state), r1(q.cool), Math.ceil(q.hp), q.up, Math.round(q.dealt), q.kills, q.downs, r2(q.ty), r2(q.tp),
      (q.firing ? 1 : 0) | (q.man ? 2 : 0) | (q.mount ? 0 : 4) | (q.afire ? 8 : 0), q.last, r1(q.emp), Math.round(q.walls * 100), q.mat, q.dn, q.cr, r2(q.aty), r2(q.atp),
      q.decoy ? (q.decoy.hp > 0 ? Math.ceil(q.decoy.hp) : -1) : 0, q.decoy ? q.decoy.side : 0, r1(q.jcd), r2(q.sy), Math.round(q.ins), q.eq, q.pk.join(''), q.of.slice(), q.pts, q.sites]);
    for (const q of g.missiles.values()) m.push([q.id, r1(q.x), r1(q.y), r1(q.z), ...q.q.map(r3), r1(q.vx), r1(q.vy), r1(q.vz), ...q.w.map(r2), r1(q.fuel), Math.ceil(q.hp), q.flares, q.stage, r1(q.dead), r1(q.age),
      (q.boosting ? 1 : 0) | (q.braking ? 2 : 0) | (q.steer ? 4 : 0) | (q.thrust ? 8 : 0) | (q.slowing ? 16 : 0) | (q.chuting ? 32 : 0) | (q.burning ? 64 : 0) | (q.hw ? 128 : 0) | (q.half ? 256 : 0), r3(q.fy), r3(q.fp), r1(q.jam || 0),
      r2(q.pow), r1(q.run), r1(q.g), q.ab, r1(q.bt), q.bc, r1(q.sl), r1(q.ch), q.hn, q.su, q.cu, r1(q.cl), ...(q.hk ? [r1(q.hk[0]), r1(q.hk[1]), r1(q.hk[2]), r1(q.hl), r1(q.ht), r2(q.ha)] : [])]);
    const k = g.kids.map(q => [q.n, q.own, r1(q.x), r1(q.y), r1(q.z), r2(q.yaw), r2(q.pitch), r1(q.v), Math.ceil(q.hp), r1(q.life), q.side, r1(q.cl)]);
    for (const q of g.seekers) s.push([q.n, q.own, r1(q.x), r1(q.y), r1(q.z), r2(q.yaw), r2(q.pitch), q.tgt, q.flare, r1(q.v), r1(q.life)]);
    for (const q of g.flares) f.push([q.n, r1(q.x), r1(q.y), r1(q.z), r1(q.life)]);
    // a missile: [id, place, orientation, velocity, spin, fuel, hull, flares, stage, seconds without fuel, age, flags,
    // aim, jammed, engine power, flight clock, g, abilities, super boost left, super boosts, slow motion, chute,
    // grapples, splits and cloaks left, seconds of cloak, and while the grapple holds: its bite, the rope, its time and the swing so far]
    // wf how long a flight phase takes launches, wv the wave, wn how many in the round, ph 1 in a flight phase and 0 in a build phase, pt its time so far, ld the
    // player with the bounty on them
    return { t: r3(g.t), l: r1(g.left), hm: g.hm, on: g.on ? 1 : 0, p, m, s, f, k, o: g.outs.slice(), n: g.n, sn: g.sn, wv: g.wave, wn: g.waves, wf: g.len, ph: g.phase === 'fly' ? 1 : 0, pt: r1(g.pt), ld: g.lead };
  };
  // a: one packed missile. d: its design (X.design), from the designs sent with the snapshot.
  X.unpackMissile = function (a, d) {
    const n = (k, or) => Number.isFinite(a[k]) ? a[k] : or, q = [a[4], a[5], a[6], a[7]].map(v => v / 1000), L = Math.hypot(...q) || 1;
    const m = { id: a[0], x: a[1] / 10, y: a[2] / 10, z: a[3] / 10, q: q.map(v => v / L), vx: a[8] / 10, vy: a[9] / 10, vz: a[10] / 10, w: [a[11] / 100, a[12] / 100, a[13] / 100],
      fuel: a[14] / 10, hp: a[15], flares: a[16], stage: Math.min(a[17] | 0, d.stages.length - 1), dead: a[18] / 10, age: a[19] / 10,
      boosting: a[20] & 1, braking: a[20] >> 1 & 1, steer: a[20] >> 2 & 1, thrust: a[20] >> 3 & 1, slowing: a[20] >> 4 & 1, chuting: a[20] >> 5 & 1, burning: a[20] >> 6 & 1, hw: a[20] >> 7 & 1,
      fy: a[21] / 1000, fp: a[22] / 1000, jam: (a[23] || 0) / 10, d, hist: [], pow: n(24, 100) / 100, run: n(25, 100) / 10, g: n(26, 0) / 10, ab: n(27, 0), bt: n(28, 0) / 10, bc: n(29, 0), sl: n(30, 0) / 10, ch: n(31, 0) / 10, hn: n(32, 0),
      su: n(33, 0), cu: n(34, 0), cl: n(35, 0) / 10, half: a[20] >> 8 & 1,
      hk: Number.isFinite(a[39]) ? [a[36] / 10, a[37] / 10, a[38] / 10] : null, hl: n(39, 0) / 10, ht: n(40, 0) / 10, ha: n(41, 0) / 100 };
    m.v = Math.hypot(m.vx, m.vy, m.vz); X.angles(m);
    return m;
  };
  // Carry on from a published snapshot (a new host). Shells in flight are lost; everything else continues.
  // designs: the snapshot's designs (hs.md).
  P.restore = function (S, designs) {
    this.hm = S.hm || this.hm; this.t = (S.t || 0) / 1000; this.left = (S.l || 0) / 10; this.on = !!S.on; this.n = S.n || 0; this.sn = (S.sn || 0) + 100; this.outs = (S.o || []).filter(id => this.pl.has(id));
    this.wave = Math.max(0, S.wv | 0); this.waves = Math.max(1, S.wn | 0 || this.waves); if (S.wf > 0) this.len = S.wf; this.phase = S.ph ? 'fly' : 'build'; this.pt = (S.pt || 0) / 10; this.lead = typeof S.ld === 'string' && this.pl.has(S.ld) ? S.ld : '';
    for (const a of S.p || []) {
      const q = this.pl.get(a[0]); if (!q) continue;
      const [x, y, z] = X.bunkerAt(a[1] | 0);
      Object.assign(q, { slot: a[1] | 0, x, y, z, out: a[2] === 3, state: STATE[a[2]] || 'spent', cool: a[3] / 10, ins: Math.max(0, a[24] | 0), hp: a[4], up: (a[5] | 0) & X.ALL_UP, dealt: a[6], kills: a[7], downs: a[8], ty: a[9] / 100, tp: a[10] / 100, last: a[12] || '', emp: (a[13] || 0) / 10, mat: clamp(a[15] | 0, 0, X.MATS.length - 1) });
      q.eq = this.quick ? q.up & X.ABILS : X.equip(q.up, Number.isFinite(a[25]) ? a[25] : null);
      if (typeof a[26] === 'string') q.pk = PERKS.map((k, i) => clamp(+a[26][i] | 0, 0, k.max));
      if (Array.isArray(a[27])) q.of = a[27].filter(i => PERKS[i]); if (Number.isFinite(a[28])) q.pts = a[28] | 0; q.sites = a[29] | 0;
      if (Number.isFinite(a[17])) q.cr = Math.max(0, a[17] | 0);
      if (Number.isFinite(a[18])) { q.aty = a[18] / 100; q.atp = a[19] / 100; q.jcd = (a[22] || 0) / 10; q.sy = (a[23] || 0) / 100; }
      q.decoy = a[20] ? { hp: a[20] > 0 ? a[20] : 0, side: a[21] < 0 ? -1 : 1 } : X.has(q.up, 'decoy') ? { hp: W.decoy.hp, side: 1 } : null;
      q.mat = Math.max(q.mat, X.matOf(q.up));
      if (q.out) q.hp = 0;
    }
    for (const a of S.m || []) {
      const d = designs && typeof designs[a[0]] === 'string' && X.design(designs[a[0]]);
      if (!this.pl.has(a[0]) || !d || a.length < 23) continue;
      const m = X.unpackMissile(a, d);
      this.missiles.set(m.id, m); Object.assign(this.pl.get(m.id), { state: 'fly', design: d });
    }
    for (const q of this.pl.values()) if ((q.state === 'fly' && !this.missiles.has(q.id))) { q.state = 'cool'; q.cool = this.rearm; }
    for (const a of S.s || []) this.seekers.push({ n: a[0], own: a[1], x: a[2] / 10, y: a[3] / 10, z: a[4] / 10, yaw: a[5] / 100, pitch: a[6] / 100, tgt: a[7], flare: a[8], v: a[9] / 10, life: a[10] / 10 });
    for (const a of S.k || []) if (this.pl.has(a[1])) { const f = fwd(a[5] / 100, a[6] / 100), v = a[7] / 10; this.kids.push({ kid: 1, id: '~' + a[0], n: a[0], own: a[1], x: a[2] / 10, y: a[3] / 10, z: a[4] / 10, yaw: a[5] / 100, pitch: a[6] / 100, v, vx: f[0] * v, vy: f[1] * v, vz: f[2] * v, hp: a[8], life: a[9] / 10, side: a[10], up: 0, beat: 0, age: 1, cl: a[11] / 10, hist: [], d: W.kid.d, look: 0, to: null }); }
    for (const a of S.f || []) this.flares.push({ n: a[0], x: a[1] / 10, y: a[2] / 10, z: a[3] / 10, vx: 0, vy: -2, vz: 0, life: a[4] / 10 });
  };

  // ---------- the map as the game engine sees it ----------
  // The engine only needs bounds, spawns and a theme; the terrain, rocks and bunkers are drawn by client.js.
  LM.MAPS = LM.MAPS || {}; LM.MAP_TITLES = LM.MAP_TITLES || {}; LM.MAP_MODES = LM.MAP_MODES || {};
  LM.MAPS.mmbay = () => ({ title: 'Gannet Bay', props: [], boxes: [], bounds: [-LIMIT, LIMIT, -LIMIT, LIMIT], spawns: BUNKERS.map((b, i) => [b[0], b[1], PAD[i]]),
    theme: { bg: 0x9cc6e4, sky: [0x5d93c8, 0xcfe4f0, 0x9cc6e4], fog: [0xb6d2e6, 260, 900], hemi: [0xf4f8ff, 0x6b7a52, .62], sun: [0xfff0d4, 1.05, [-60, 90, 40]], phong: 1, shadow: false } });
  LM.MAP_TITLES.mmbay = 'Gannet Bay';
  for(const [key,title,sky] of [['mmice','Glacier Narrows',[0x61798a,0xb7edff,0xf4fbff]],['mmport','Breakwater | Crew vs bots',[0x64557a,0xffb374,0x99759a]]]){
    LM.MAP_TITLES[key]=title;
    LM.MAPS[key]=()=>{const def=LM.MAPS.mmbay();def.title=title;def.theme.sky=sky;return def;};
  }
  LM.MAP_MODES.missile = ['mmbay','mmice','mmport'];
})(typeof window !== 'undefined' ? window : globalThis);
