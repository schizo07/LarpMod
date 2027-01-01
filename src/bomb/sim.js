// Bomb Brawl physics: runners, limp bodies, bombs, carried things and powerup boxes on boxy arenas.
// No three.js and no page APIs, so the same file runs on the host's page and in Node tests.
// Everything moves in fixed 1/60 s steps. Units are metres and seconds; health is a percentage.
// A runner at yaw 0 faces -Z, like everywhere else in LarpMod.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const X = LM.Bomb = LM.Bomb || {};
  const DT = X.DT = 1 / 60;

  X.FIGHTERS=[
    ['Slate',0x302f3b,'Field agent'],['Vega',0xd8d8e0,'Silver knight'],
    ['Bramble',0x998776,'Polar bruiser'],['Unit 9',0x858ba9,'Cyborg'],['Orin',0xe8dcc0,'Alchemist'],
    ['Piper',0x259698,'Stunt pilot'],['Roux',0xfff4e0,'Pastry chef'],['Cinder',0x703c85,'Pumpkin guard']
  ];

  // ---------- numbers to tune ----------
  // Movement, punches, throws, blasts and bombs follow BombSquad's own physics, ported from the Ballistica engine
  // (https://github.com/efroemling/ballistica, MIT License; the notice and every value with its source are in
  // BOMBSQUAD_PHYSICS.md).
  // Ballistica has its own units, in which a character stands about 1.2 tall; a fighter here is 1.5 m, so its
  // lengths, speeds and accelerations are multiplied by U. Its physics steps every 8 ms (TICK). Its per-step
  // smoothing runs here as two half steps in each 1/60 s frame (Q ticks each), so it keeps the same time constants.
  const U = X.UNIT = 1.25, TICK = X.TICK = .008, Q = DT / 2 / TICK;
  // How far back a punch or grab may reach for where a player's page drew the others (see seen()).
  const LAG_MOST = X.LAG_MOST = .3, LAG_STEPS = Math.ceil(LAG_MOST / DT) + 2;
  const P = X.P = {
    bombHeight: 1.98, gravity: 20 * U,
    // The roller ball: 7.68 rad/s at a 0.3 radius walks, a run adds up to 15 rad/s more as the smoothed speed
    // "gears up" to 7 units/s. That feedback settles at 6.45 units/s, which is P.run.
    walk: 7.68 * .3 * U, runAdd: 15 * .3 * U, gearUp: 7 * U,
    speedUp: .985, speedDown: .94, uphill: .2 / U, downhill: .1 / U,
    gasUp: .95, gasDown: .5, gasIdle: .02, gasHold: .05, gasAir: .05, steer: .975,
    // Traction is friction on the ball (mu 1.2 at 20 units/s/s of gravity). The ball can't push on air.
    accel: 1.2 * 20 * U, iceAccel: 7, airAccel: 0,
    // Hockey maps: nobody runs, and the ball is driven at 0.17 × 128 rad/s (× its 0.3 radius) by a motor far
    // stronger than the grip of ice friction 0.01 (1.2 × sqrt(1 × 0.01) at 20 units/s/s). A punch kicks back half.
    skate: .17 * 128 * .3 * U, skateGrip: 1.2 * Math.sqrt(.01) * 20 * U, skateKick: .5,
    jump: 5.44 * U, jumpFor: .056, turn: 25,
    radius: .36, height: 1.5,
    punchCd: .4, gloveCd: .3, punchPower: 1.2, glovePower: 1.4, punchFor: .28, punchFrom: .08, jab: 22.7,
    // Ballistica body masses (head, torso, pelvis, roller ball) and how high each sits on a standing spaz.
    mass: 1.4725, hpScale: .022, koTick: .04,
    freeze: 5, shield: 65, shieldDecay: 2, spill: 50, fumble: .1, hitFuse: .05,
    joltAt: 3 * U, joltHurt: 5 / U, shatterSoon: 8 * U, shatterAt: 2 * U, maxBody: Math.sqrt(300) * U,
    timed: 20, curse: 5, mines: 3, hold: 3, credit: 5,
    boxEvery: 8, boxLife: 8, tntBack: 20, bodyMass: 10,
  };
  P.run = P.walk / (1 - P.runAdd / P.gearUp);
  // [mass, height above the feet when standing, weight in damage] for pelvis, torso and head.
  const BODY = X.BODY = [[.33, .34 * U, 1], [.6116, .48 * U, 1], [.4598, .93 * U, 5]];
  // Throwing pushes the held thing for 50 ms with 50 sideways and 80 up (60 and 60 with no direction held).
  // Masses: the 0.3 bomb sphere, the mine slab, the crate and a whole spaz.
  const HEFT = X.HEFT = { normal: .5655, sticky: .5655, ice: .5655, impact: .5655, mine: .882, tnt: 1.2005, man: 1.4725 };
  // Jump speed while carrying each of those, from the roller-spring model in BOMBSQUAD_PHYSICS.md.
  const LIFT = { bomb: .77, mine: .68, tnt: .6, man: .55, thing: .77 };
  // The puck: a 0.7 radius, 0.48 thick cylinder at density 0.14 × 5 (mass 0.517). Its 0.5 friction meets the ice's
  // 0.01 (or a plain floor's 1), and props scale contact friction by 0.2. Punches count its speed term × 0.06.
  // Walls give back about a sixth, as for a bomb (the same 5000 stiffness, 10 damping contact). Top speed 20.
  const PUCK = X.PUCK = { mass: Math.PI * .7 * .7 * .48 * .14 * 5, ice: 1.2 * Math.sqrt(.5 * .01) * .2, floor: 1.2 * Math.sqrt(.5) * .2, punch: .06, wall: .17, top: 20 * U };
  // radius in metres, impulse magnitude, seconds until it goes off. Radii are a spaz's 2.0 times each type's scale.
  const BOMBS = X.BOMBS = {
    normal: { r: 2 * U, mag: 2000, fuse: 3 },
    sticky: { r: 2 * U, mag: 2000, fuse: 3 },
    ice: { r: 2.4 * U, mag: 1000, fuse: 3, freeze: 1 },
    impact: { r: 1.4 * U, mag: 2000, fuse: 20 },
    mine: { r: 1.4 * U, mag: 5000, fuse: Infinity },
    tnt: { r: 2.9 * U, mag: 4000, fuse: Infinity },
    curse: { r: 3 * U, mag: 2000, fuse: 0 },
  };
  // Head impact speed (units/s) against the summed jolt (see Sim.jolt and BOMBSQUAD_PHYSICS.md).
  const JOLT = [[6.8, 0], [8, 1.51], [10, 3.42], [12, 5.87], [15, 9.6], [18, 13.33]];
  // Collision sizes: a 0.3 sphere, the 0.7 crate (as a ball of its half width) and the mine's 0.18 slab.
  X.BOMB_R = { tnt: .35 * U, mine: .16, ball: .3 * U };
  X.BOMB_KEYS = Object.keys(BOMBS);
  // Weights out of 21, so a cursed box is 1 in 21 (4.76%).
  const BOXES = X.BOXES = { triple: 3, ice: 3, gloves: 3, impact: 3, sticky: 3, mine: 2, shield: 2, med: 1, curse: 1 };
  X.BOX_KEYS = Object.keys(BOXES);
  X.BUTTONS = ['punch', 'grab', 'bomb', 'jump', 'run'];

  // ---------- helpers ----------
  const clamp = X.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const angle = X.angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  // A 'punch' event that landed on a fighter carries what the fighter took, so players hear and see the hit as
  // BombSquad sizes it: 1 + damage %, negative with boxing gloves. Values under 1 are the older kinds of punch
  // (a bomb or object batted away, a held fighter's escape), read as a strength from 0 to 1.
  X.punchValue = (took, gloves) => (gloves ? -1 : 1) * (1 + Math.max(0, took || 0));
  X.punchHit = v => Math.abs(v) >= 1 ? { took: Math.abs(v) - 1, gloves: v < 0 } : null;
  X.rng = seed => { let s = (seed >>> 0) || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  X.blank = () => ({ mx: 0, mz: 0, punch: 0, grab: 0, bomb: 0, jump: 0, run: 0 });

  // ---------- aiming a throw with the mouse ----------
  // in.aim is { x, z }, metres from the thrower to where the mouse points. Bots, pads and phones leave it out and throw
  // the way they face. On the wire it shares the number that holds the buttons (bit 5 up).
  const ARC = 1.05, AIMED = 32;   // radians either side of where you face
  X.packAim = a => { const d = Math.hypot(a.x, a.z), t = Math.round((Math.atan2(a.x, a.z) / (2 * Math.PI) + 1) * 128) & 127; return AIMED | t << 6 | Math.min(63, Math.round(d / .2)) << 13; };
  X.readAim = n => { if (!(n & AIMED)) return null; const t = (n >> 6 & 127) / 128 * 2 * Math.PI, d = (n >> 13 & 63) * .2; return { x: Math.sin(t) * d, z: Math.cos(t) * d }; };
  // The direction that gives, kept inside the arc in front of you.
  X.aimLine = (yaw, a) => { const t = yaw + clamp(angle(yaw, Math.atan2(-a.x, -a.z)), -ARC, ARC); return { x: -Math.sin(t), z: -Math.cos(t), d: Math.hypot(a.x, a.z) }; };
  // A bomb thrown at the mouse comes down there, or as far as a full throw reaches. f: who throws. power: see release().
  // sim: for the height of the ground there.
  X.lob = (f, a, power, type, sim) => {
    const l = X.aimLine(f.yaw, a), g = sim.ground(f.x + l.x * l.d, f.z + l.z * l.d, f.y + 2, 0), up = g === null ? 0 : clamp(g - f.y, -4, 2), k = .05 / (HEFT[type] || HEFT.normal) * U, vy = f.vy + 80 * power * k, T = (vy + Math.sqrt(vy * vy + 2 * P.gravity * (P.bombHeight - .3 - up))) / P.gravity;
    const ox = -Math.sin(f.yaw) * .5, oz = -Math.cos(f.yaw) * .5, far = 50 * power * k + Math.max(0, f.vx * l.x + f.vz * l.z);
    let vx = (l.x * l.d - ox) / T, vz = (l.z * l.d - oz) / T; const v = Math.hypot(vx, vz), m = v > far ? far / v : 1; vx *= m; vz *= m;
    return { vx, vy, vz, x: f.x + ox + vx * T, z: f.z + oz + vz * T };
  };
  X.FULL = (.8 - .1) * 1.15;   // the power of a throw with the stick pushed all the way

  // ---------- arena blocks ----------
  // Every solid is a box: centre c, half sizes h and three axes. Most are straight; ramps and rink corners are turned.
  const STRAIGHT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  X.solid = function (c, h, axes, o) {
    const ax = axes || STRAIGHT, e = [0, 1, 2].map(i => Math.abs(ax[0][i]) * h[0] + Math.abs(ax[1][i]) * h[1] + Math.abs(ax[2][i]) * h[2]);
    return Object.assign({ tint: 0xffffff }, o, { c, h, ax, straight: !axes, lo: c.map((v, i) => v - e[i]), hi: c.map((v, i) => v + e[i]) });
  };
  // Pushes a ball out of a box. Returns { d, x, y, z } (depth and direction) or null.
  const out = { d: 0, x: 0, y: 0, z: 0 };
  function touch(s, x, y, z, r) {
    if (x < s.lo[0] - r || x > s.hi[0] + r || y < s.lo[1] - r || y > s.hi[1] + r || z < s.lo[2] - r || z > s.hi[2] + r) return null;
    const dx = x - s.c[0], dy = y - s.c[1], dz = z - s.c[2], A = s.ax;
    const l0 = dx * A[0][0] + dy * A[0][1] + dz * A[0][2], l1 = dx * A[1][0] + dy * A[1][1] + dz * A[1][2], l2 = dx * A[2][0] + dy * A[2][1] + dz * A[2][2];
    const q0 = clamp(l0, -s.h[0], s.h[0]), q1 = clamp(l1, -s.h[1], s.h[1]), q2 = clamp(l2, -s.h[2], s.h[2]);
    let n0 = l0 - q0, n1 = l1 - q1, n2 = l2 - q2, d = Math.hypot(n0, n1, n2);
    if (d > r) return null;
    if (d < 1e-6) {   // the centre is inside: leave through the nearest face
      const g0 = s.h[0] - Math.abs(l0), g1 = s.h[1] - Math.abs(l1), g2 = s.h[2] - Math.abs(l2);
      n0 = n1 = n2 = 0;
      if (g1 <= g0 && g1 <= g2) { n1 = l1 < 0 ? -1 : 1; out.d = g1 + r; } else if (g0 <= g2) { n0 = l0 < 0 ? -1 : 1; out.d = g0 + r; } else { n2 = l2 < 0 ? -1 : 1; out.d = g2 + r; }
    } else { n0 /= d; n1 /= d; n2 /= d; out.d = r - d; }
    out.x = n0 * A[0][0] + n1 * A[1][0] + n2 * A[2][0]; out.y = n0 * A[0][1] + n1 * A[1][1] + n2 * A[2][1]; out.z = n0 * A[0][2] + n1 * A[1][2] + n2 * A[2][2];
    return out;
  }
  // Where a line enters a box, as a share of its length, or null.
  function cut(s, a, b) {
    let t0 = 0, t1 = 1;
    for (let i = 0; i < 3; i++) {
      const A = s.ax[i], p = (a[0] - s.c[0]) * A[0] + (a[1] - s.c[1]) * A[1] + (a[2] - s.c[2]) * A[2], v = (b[0] - a[0]) * A[0] + (b[1] - a[1]) * A[1] + (b[2] - a[2]) * A[2];
      if (Math.abs(v) < 1e-9) { if (Math.abs(p) > s.h[i]) return null; continue; }
      let u = (-s.h[i] - p) / v, w = (s.h[i] - p) / v; if (u > w) [u, w] = [w, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, w);
      if (t0 > t1) return null;
    }
    return t0;
  }

  X.cut = cut;
  // The renderer can check a jump before its apex without taking away control.
  X.canLand = function(solids,f,margin){
    return solids.some(s=>{
      const drop=f.y+margin-(s.straight ? s.hi[1] : s.lo[1]);
      if(drop<0 && (f.vy<=0 || f.vy*f.vy+2*P.gravity*drop<0))return false;
      const t=(f.vy+Math.sqrt(f.vy*f.vy+2*P.gravity*drop))/P.gravity;
      const x=f.x+f.vx*t, z=f.z+f.vz*t;
      const gap=Math.hypot(Math.max(0,s.lo[0]-x,x-s.hi[0]),Math.max(0,s.lo[2]-z,z-s.hi[2]));
      return gap<=margin+P.airAccel*t*t*.5;
    });
  };

  class Sim {
    constructor(arena, o) {
      o = o || {};
      this.arena = arena; this.solids = arena.solids; this.hockey = !!arena.hockey; this.killY = arena.killY === undefined ? -6 : arena.killY;
      this.rand = o.rand || X.rng(o.seed || 1); this.t = 0; this.n = 0; this.past = [];
      this.men = []; this.bombs = []; this.boxes = []; this.things = [];
      this.events = []; this.lastBox = ''; this.boxT = 4; this.friendly = .35; this.boxesOn = true; this.tnt = [];
      this.id = 1;
    }
    emit(k, x, y, z, v, who) { this.events.push([++this.n, k, x, y, z, v === undefined ? 1 : v, who || '']); }
    man(id) { return this.men.find(f => f.id === id) || null; }

    // ---------- looking around ----------
    // The highest floor under a point, or null. slack: how far above y a floor may still count.
    ground(x, z, y, slack) {
      const a = [x, y + (slack === undefined ? .4 : slack), z], b = [x, this.killY - 2, z]; let best = null, on = null;
      for (const s of this.solids) {
        if (s.wall || x < s.lo[0] || x > s.hi[0] || z < s.lo[2] || z > s.hi[2] || s.lo[1] > a[1]) continue;
        const t = cut(s, a, b);
        if (t === null || t <= 0) continue;
        const h = a[1] + (b[1] - a[1]) * t;
        if (best === null || h > best) { best = h; on = s; }
      }
      this.on = on;
      return best;
    }
    clear(a, b) { for (const s of this.solids) { const t = cut(s, a, b); if (t !== null && t < .97) return false; } return true; }
    // Moves a ball out of everything it overlaps. hit(n, solid) sees each contact.
    push(b, r, hit) {
      for (const s of this.solids) {
        const n = touch(s, b.x, b.y, b.z, r);
        if (!n) continue;
        b.x += n.x * n.d; b.y += n.y * n.d; b.z += n.z * n.d;
        if (hit) hit(n, s);
      }
    }

    // ---------- people ----------
    add(id, o) {
      const f = Object.assign({
        id, team: '', kind: '', ai: false, cl: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, gas: 0, spd: 0, dx: 0, dz: 0, pa: 0, pad: 0, pl: 0, pld: 0, avs: 0, dizzy: 0, alive: true, hp: 100, speed: 1, power: 1, size: 1,
        in: X.blank(), was: X.blank(), og: false, ice: false, mv: 0, running: false, air: 0,
        punchT: 0, punchCd: 0, hits: null, grabCd: 0, hold: null, held: null, holdT: 0, rag: null, down: 0, frozen: 0, safe: 0,
        type: 'normal', typeT: 0, gloves: 0, triple: 0, shield: 0, curse: 0, mines: 0, by: '', byT: -99, how: '', screamed: false, throwT: 0, jumpT: 0, tookT: -99, kickT: -99, joltT: -99, frozeT: -99, grabbedT: -99, bowled: null, freed: '', freedT: -99, recoiled: false,
      }, o);
      this.men.push(f); return f;
    }
    remove(id) { const f = this.man(id); if (!f) return; this.letGo(f); this.freeFrom(f); this.men.splice(this.men.indexOf(f), 1); }
    spawn(f, at, safe) {
      this.letGo(f); this.freeFrom(f);
      Object.assign(f, { screamed: false, x: at[0], y: at[2] || 0, z: at[1], yaw: at[3] === undefined ? Math.atan2(at[0], at[1]) : at[3], vx: 0, vy: 0, vz: 0, gas: 0, spd: 0, dx: 0, dz: 0, pa: 0, pad: 0, pl: 0, pld: 0, avs: 0, dizzy: 0, alive: true, hp: 100, rag: null, down: 0, frozen: 0, safe: safe || 0,
        type: f.base || 'normal', typeT: 0, gloves: 0, triple: 0, shield: 0, curse: 0, mines: 0, by: '', byT: -99, punchT: 0, punchCd: 0, grabCd: 0, mv: 0, was: Object.assign({}, f.in) });
    }
    // Don't announce a ring-out while air steering can reach a lower tier.
    doomed(f) {
      if (!f.alive || f.held || f.screamed || f.vy>-.9 || (!f.rag && f.og)) return false;
      const margin=f.rag ? 1.15 : .42*f.size;
      return !X.canLand(this.solids,f,margin);
    }
    height(f) { return f.rag ? f.rag[1].y : f.y + .85; }
    foe(a, b) { return a !== b && (!a.team || a.team !== b.team); }
    blame(f, by) { if (by && by !== f.id) { f.by = by; f.byT = this.t; } }

    // Who is dropped, and by whom
    letGo(f, kick) {
      const h = f.hold; if (!h) return null;
      f.hold = null;
      h.held = null;
      if(h.bomb && !kick && !h.gone)this.onRecord?.('drop',f.id,1);
      if (h.bomb) h.free = 0;   // however it got loose, an impact bomb has to arm again
      if (h.in) { f.freed = h.id; f.freedT = this.t; }
      if (h.type === 'mine') h.armed = 1.5;
      if (h.rag) { h.down = Math.max(h.down, .5); }
      if (kick) { h.vx = kick[0]; h.vy = kick[1]; h.vz = kick[2]; if (h.rag) for (const p of h.rag) { p.vx = kick[0]; p.vy = kick[1]; p.vz = kick[2]; } }
      return h;
    }
    // Escaping is an active dismount. Throws and forced drops still use letGo alone.
    escapeGrab(f, lift) {
      const h=f.held;
      this.letGo(h,[h.vx-Math.sin(h.yaw)*2.6,lift,h.vz-Math.cos(h.yaw)*2.6]);
      f.rag=null;
      f.down=0;
      f.og=false;
    }
    freeFrom(f) { if (f.held) this.letGo(f.held); }

    limp(f, time) {
      this.letGo(f);
      if (!f.rag) {
        const v = { vx: f.vx, vy: f.vy, vz: f.vz };
        f.bowled = null;
        f.rag = [[.24, .22], [.8, .27], [1.28, .27]].map(([y, r]) => Object.assign({ x: f.x, y: f.y + y * f.size, z: f.z, r: r * f.size }, v));
      }
      f.down = Math.max(f.down, time);
    }
    // One hit, sized as BombSquad sizes them (a percentage of health here, a thousand points there).
    // o: { by, vx, vy, vz push in m/s, how, freeze, limp, ko: knockout steps, at: height it landed,
    //      each: a push for each of pelvis, torso and head, part: the one body a punch struck, kick: a real impulse,
    //      tell: always sound it }
    hurt(f, dmg, o) {
      if (!f.alive) return 0;
      if (f.safe > 0) {
        if ((dmg > 0 || o.how === 'punch') && o.how !== 'fall' && o.how !== 'shatter')
          this.emit('block', f.x, f.y + .9, f.z, 1, f.id);
        return 0;
      }
      const by = o.by && this.man(o.by), mate = by && by !== f && f.team && by.team === f.team;
      if (mate) dmg *= this.friendly; else if (by && by !== f && by.team === 'foe') dmg *= .65;
      // It's no fun to die from a bump: an impact that would kill leaves 1%, unless it is 20% more than that.
      if (o.how === 'fall' && dmg >= f.hp) dmg = Math.max(dmg - 20, f.hp - 1);
      this.blame(f, o.by);
      let k = 1;
      if (f.shield > 0) {
        // A shield takes the whole hit, push and all. Only what breaks it by more than 50 gets through, with that
        // share of the push.
        const over = Math.max(0, dmg - f.shield - P.spill);
        f.shield -= dmg;
        if (f.shield > 0 || o.tell) this.emit('shield', f.x, f.y + .9, f.z, 1, f.id);
        if (f.shield <= 0) this.emit('shieldBreak', f.x, f.y + .9, f.z, o.tell ? 0 : 1, f.id);
        if (f.shield < 0) f.shield = 0;
        k = dmg > 0 ? over / dmg : 0;
        if (over > 0) { f.hp -= over; this.emit('hurt', f.x, this.height(f) + .9, f.z, Math.round(over), f.id); }
        dmg = over;
        if (!(over > 0)) return 0;
      } else if (dmg > 0 || o.how === 'punch') {
        f.hp -= dmg;
        // Even a standing jab needs the victim's hit voice. Keep chip damage
        // from the edge of explosions below the usual feedback threshold.
        if (dmg >= 10 || o.tell || o.how === 'punch')
          this.emit('hurt', f.x, this.height(f) + .9, f.z, Math.max(1,Math.round(dmg)), f.id);
      }
      if(dmg>0 && f.alive && f.hp>0)this.onRecord?.('survive',f.id,dmg);
      if (o.kick) f.kickT = this.t;
      // A frozen body shatters from a hit over 20%, or one that would kill.
      if (f.frozen > 0 && (dmg > 20 || f.hp <= 0)) { this.emit('shatter', f.x, f.y + .8, f.z, 1, f.id); this.kill(f, 'shatter', o.by); return dmg; }
      const m = k / Math.sqrt(f.size);
      const v = [(o.vx || 0) * m, (o.vy || 0) * m, (o.vz || 0) * m];
      if (f.held && Math.hypot(...v) > 3) this.freeFrom(f);
      if (dmg >= P.fumble) this.letGo(f);   // any real hurt drops whatever was carried
      const alreadyDown = !!f.rag;
      f.vx += v[0]; f.vy += v[1]; f.vz += v[2]; if (v[1] > 1) f.og = false;
      // Where a blow lands sets the tumble: high up folds them back harder, far below the hips sweeps the legs.
      const lever = o.at === undefined ? 1 : clamp(1 + (o.at - this.height(f)) * 2, -1, 1.6);
      // Knockout: the steps Ballistica gives the hit, or for older callers the same rule run on the damage.
      let ko = o.ko !== undefined ? o.ko * k : this.ko(dmg / P.hpScale);
      if (o.limp && ko <= 0) ko = Math.min(40, .7 * dmg);
      if (o.freeze && !f.shield && f.hp > 0) this.freeze(f);
      else if (ko > 0 && !f.shield && !f.frozen) this.limp(f, ko * P.koTick);
      if (f.rag) {
        // Each body takes its own share of the push, so a blast from below lifts the hips and one from above folds
        // the head away. The three balls weigh the same here, a third of the spaz each.
        const share = o.each ? o.each.map((e, i) => e.map(u => u * m * BODY[i][0] * 3 / P.mass)) : null;
        f.rag.forEach((p, i) => {
          if (share) { const e = share[i]; p.vx += e[0] - (alreadyDown ? 0 : v[0]); p.vy += e[1] - (alreadyDown ? 0 : v[1]); p.vz += e[2] - (alreadyDown ? 0 : v[2]); return; }
          if (o.part !== undefined) { const h = (i === o.part ? 3 : 0) - (alreadyDown ? 0 : 1); p.vx += v[0] * h; p.vy += v[1] * h; p.vz += v[2] * h; return; }
          // New particles already inherited the impulse. Only add torque on top.
          const h = (alreadyDown ? 1 : 0) + (i-1)*.44*lever; p.vx += v[0] * h; p.vy += v[1] * h; p.vz += v[2] * h; });
      }
      // Any wound sets off a curse: a moment later, or at once if the wound was the last one.
      if (f.curse > 0 && dmg > 0) { if (f.hp <= 0) { this.detonateCurse(f); return dmg; } f.curse = Math.min(f.curse, P.hitFuse); }
      if (f.hp <= 0) this.kill(f, o.how || 'hit', o.by);
      return dmg;
    }
    freeze(f) {
      this.letGo(f); this.freeFrom(f);
      this.limp(f, P.freeze);
      // Tip the rigid body in the direction of travel, even on a direct hit.
      const speed=Math.hypot(f.vx,f.vz);
      const dx=speed>.2?f.vx/speed:-Math.sin(f.yaw), dz=speed>.2?f.vz/speed:-Math.cos(f.yaw);
      f.rag.forEach((p,i)=>{ p.vx+=(i-1)*dx*2; p.vz+=(i-1)*dz*2; });
      f.frozen = P.freeze; f.frozeT = this.t; this.emit('freeze', f.x, f.y + .8, f.z, 1, f.id);
    }
    kill(f, how, by) {
      if (!f.alive) return;
      if (!by || by === f.id) by = this.t - f.byT < P.credit ? f.by : '';
      this.letGo(f); this.freeFrom(f);
      // A deep drop can cross killY in a single tick before the steering
      // check, especially after a collision or a late release from a grab.
      if(how==='fall' && f.y<this.killY && !f.screamed){
        f.screamed=true;
        this.emit('falling',f.x,f.y,f.z,1,f.id);
      }
      f.alive = false; f.how = how; f.hp = 0; f.frozen = 0;
      for (const b of this.bombs) if (b.on === f) b.on = null;
      // Capture the blast position before shattering removes the ragdoll.
      const cursedShatter=how==='shatter' && f.curse>0;
      const height=this.height(f);
      if(cursedShatter)f.curse=0;
      if (how === 'shatter' || how === 'left') f.rag = null; else this.limp(f, 9);
      f.slammed=false;
      if(f.rag && (this.arena.enclosed || Number.isFinite(this.arena.lowerFloor))){
        // A vertical launch can leave all three masses balanced on the feet.
        // Tip the body without changing its centre-of-mass velocity.
        const [feet,,head]=f.rag;
        if(head.y-feet.y>.7*f.size && Math.hypot(head.vx-feet.vx,head.vz-feet.vz)<2){
          const yaw=Math.hypot(f.vx,f.vz)>.5?Math.atan2(f.vx,f.vz):f.yaw;
          const x=1.65*Math.sin(yaw),z=1.65*Math.cos(yaw);
          head.vx+=x;head.vz+=z;feet.vx-=x;feet.vz-=z;
        }
      }
      f.deadT = this.t;
      this.emit('die', f.x, this.height(f), f.z, f.screamed ? 0 : 1, f.id);
      if (this.onKill) this.onKill(f, by || '', how);
      if(cursedShatter)this.blast(f.x,height,f.z,'curse',f.id);
    }

    // ---------- bombs ----------
    addBomb(type, x, y, z, o) {
      const s = BOMBS[type];
      const b = Object.assign({ id: this.id++, bomb: true, type, x, y, z, vx: 0, vy: 0, vz: 0, r: X.BOMB_R[type] || X.BOMB_R.ball, fuse: s.fuse, wx: 0, wz: 0, age: 0, by: '', held: null, free: 0, on: null, stuck: false, armed: 0, still: false, slot: '' }, o);
      this.bombs.push(b); return b;
    }
    active(f) { return this.bombs.filter(b => b.slot === f.id && b.type !== 'mine').length; }
    limit(f) { return f.triple > 0 ? 3 : 1; }
    pull(f) {
      const mine = f.mines > 0;
      if (!mine && this.active(f) >= this.limit(f)) { this.emit('empty', f.x, f.y, f.z, 1, f.id); return null; }
      if (mine) f.mines--;
      const b = this.addBomb(mine ? 'mine' : f.type, f.x, f.y + 1.7, f.z, { by: f.id, slot: f.id });
      this.take(f, b); f.tookT = this.t; this.emit('fuse', f.x, f.y + 1.5, f.z, 1, f.id);
      return b;
    }
    take(f, o) {
      if (o.held) this.letGo(o.held);
      f.hold = o; o.held = f; f.holdT = 0;
      if (o.bomb) { o.on = null; o.stuck = false; o.still = false; o.by = f.id; }
    }
    // how: the button that threw it. BombSquad's throw (SpazNode::Throw and its 50 ms push).
    release(f, how) {
      const h = f.hold; if (!h) return;
      const s = Math.sin(f.yaw), c = Math.cos(f.yaw), person = !h.bomb && !!h.in;
      if (!h.bomb && !person) {   // flags, pucks and footballs keep their own throw
        const run = Math.max(0, -f.vx * s - f.vz * c), aim = Math.min(1, Math.hypot(f.in.mx, f.in.mz)), grip = clamp((this.t - f.tookT) / .5, 0, 1);
        const v = 6.2 * (.82 + .23 * aim) * (.6 + .4 * grip) + run * .95, up = 4 + (f.og ? 0 : 2.8);
        const lateral = (c * f.vx - s * f.vz) * .78, arc = f.og ? up : up - 2.8 + clamp(f.vy * .72, -2.5, 3.4);
        this.letGo(f, [-s * v + c * lateral, arc, -c * v - s * lateral]);
        h.x = f.x - s * .5; h.z = f.z - c * .5; h.thrown = f.id; h.thrownT = this.t; h.vx *= 1.1; h.vz *= 1.1;
        f.throwT = .3; this.emit('throw', f.x, f.y + 1.2, f.z, 1, f.id); return;
      }
      // Power grows with how far the stick is pushed, and is cut back for 0.5 s after a pick-up.
      const at = f.in.aim, line = at && X.aimLine(f.yaw, at), mx = line ? line.x : f.in.mx || 0, mz = line ? line.z : f.in.mz || 0, aim = Math.min(1, Math.hypot(mx, mz));
      let tp = .8 * (.6 + .4 * aim); const since = this.t - f.tookT; if (since < .5) tp *= .4 + .6 * Math.max(0, since) / .5;
      let power = (tp < .1 ? -.2 - (.1 - tp) : tp - .1) * 1.15;
      // Thrown the way the stick points (50 out, 80 up), or ahead and up (60, 60) with no direction held.
      let fx = -s * 60, fy = 60, fz = -c * 60;
      if (aim > 0) { const k = Math.min(1, aim / .1), ax = mx / aim * 50, az = mz / aim * 50; fx = k * ax + (1 - k) * fx; fy = k * 80 + (1 - k) * fy; fz = k * az + (1 - k) * fz; }
      // The pro trick: throw with another button while the bomb button is still held, and it lobs gently backward.
      let back = -.25;
      if (how !== 'bomb' && f.in.bomb && !at) { power *= -.2; back = -1; }
      const m = person ? HEFT.man : HEFT[h.type] || HEFT.normal, k = .05 / m * U, kb = .05 / P.mass * U;
      const push = [fx * power, Math.abs(fy * power), fz * power];
      if (at && h.bomb) { const q = X.lob(f, at, power, h.type, this); push[0] = (q.vx - f.vx) / k; push[2] = (q.vz - f.vz) / k; }
      if(person){
        h.flight={by:f.id,x:f.x,z:f.z,until:this.t+1.2};
        this.onRecord?.('toss',f.id,0);
      }
      this.letGo(f, [f.vx + push[0] * k, f.vy + push[1] * k, f.vz + push[2] * k]);
      if(person && h.rag && !h.frozen){
        // Equal opposing impulses tumble the body without adding launch speed.
        const [feet,,head]=h.rag;
        const spin=clamp(Math.hypot(push[0],push[2])*.044,.3,1.7);
        head.vx-=s*spin;feet.vx+=s*spin;head.vz-=c*spin;feet.vz+=c*spin;
      }
      f.vx += back * push[0] * kb; f.vz += back * push[2] * kb; f.vy += (back < -.5 ? 1 : back) * push[1] * kb;
      h.x = f.x - s * .5; h.z = f.z - c * .5;
      if (h.bomb) { h.free = 0; } else { this.blame(h, f.id); h.bowled = null; h.down = Math.max(h.down, .9); }
      f.throwT = .3; this.emit('throw', f.x, f.y + 1.2, f.z, 1, f.id);
    }
    // The nearest thing in reach: lit bombs first, then flags and boxes, then people.
    reach(f) {
      const x = f.x - Math.sin(f.yaw) * .55, z = f.z - Math.cos(f.yaw) * .55, y = f.y + .7; let best = null, score = 9;
      const look = (o, r, bias, w = o) => { if (o.held || o === f) return; const oy = o.in ? this.height(w) : w.y, d = Math.hypot(w.x - x, (oy - y) * .8, w.z - z); if (d < r && d + bias < score) { score = d + bias; best = o; } };
      for (const b of this.bombs) if (b.type !== 'mine' && !(b.on === f)) look(b, 1.15, 0);
      for (const o of this.things) if (!(o.lock && o.lock(f))) look(o, 1.25, .15);
      for (const g of this.men) if (g.alive && !(g.safe > 0)) look(g, 1.05, .5, this.seen(f, g));   // where f's page shows them
      return best;
    }
    grab(f) {
      const o = this.reach(f);
      f.grabCd = .35; f.throwT = .2;
      if (!o) { this.emit('miss', f.x, f.y + 1, f.z, 1, f.id); return; }
      if (o.in) { this.letGo(o); o.grabbedT = this.t; if (!o.frozen) { this.limp(o, .4); this.emit('grabbed', o.x, o.y + 1, o.z, 1, o.id); } this.blame(o, f.id); }
      this.take(f, o); f.tookT = this.t; this.emit('grab', f.x, f.y + 1, f.z, 1, f.id);
      if (this.onGrab) this.onGrab(f, o);
    }
    // BombSquad's blast (bomb.py Blast, RigidBody::ApplyImpulse): a sphere 0.1 below the bomb that, for one 8 ms
    // step, pushes each body away from its centre with mag × (1 - distance / radius) × its mass. Sideways push is
    // halved and upward push doubled, so blasts throw people up. Damage sums the same falloff times mass, with the
    // head counted five times over. Nothing blocks it.
    blast(x, y, z, type, by) {
      const s = BOMBS[type];
      this.emit('blast', x, y, z, X.BOMB_KEYS.indexOf(type), by);
      const cy = y - .1 * U, kick = s.mag * TICK * U;   // m/s at full strength; mass cancels out of the push
      const amt = (px, py, pz) => { const d = Math.hypot(px - x, py - cy, pz - z); return d < s.r ? 1 - d / s.r : 0; };
      const push = (px, py, pz, k, flat) => {
        const dx = px - x, dy = flat ? 0 : py - cy, dz = pz - z, L = Math.hypot(dx, dy, dz) || 1e-4, m = kick * k / L;
        return [dx * m * .5, dy * m * (dy > 0 ? 2 : 1), dz * m * .5];
      };
      for (const f of this.men) {
        if (!f.alive) continue;
        let dmg = 0; const v = [0, 0, 0], each = [];
        for (const [px, py, pz, m, w] of this.bodies(f)) {
          const k = amt(px, py, pz), e = k > 0 ? push(px, py, pz, k) : [0, 0, 0];
          dmg += s.mag * k * m * w; each.push(e); for (let j = 0; j < 3; j++) v[j] += e[j] * m / P.mass;
        }
        if (dmg <= 0) continue;
        if(f.team==='foe' && type!=='curse')this.onRecord?.('blast',by,1);
        this.hurt(f, P.hpScale * dmg, { by, vx: v[0], vy: v[1], vz: v[2], each, at: y, how: type === 'curse' ? 'curse' : 'blast',
          freeze: s.freeze, ko: this.ko(dmg), kick: 1 });
      }
      for (const b of this.bombs) {
        if (b.gone) continue;
        const k = amt(b.x, b.y, b.z); if (k <= 0) continue;
        // Bombs caught in a blast go off 0.1 to 0.2 s later, and get pushed like everything else.
        if (!b.held && !b.on && !b.stuck) { const e = push(b.x, b.y, b.z, k); b.vx += e[0]; b.vy += e[1]; b.vz += e[2]; }
        if (b.fuse > .2) b.fuse = .1 + this.rand() * .1; if (!b.slot) b.by = by;   // one blast sets off the next
      }
      for (const o of this.things) {
        const k = amt(o.x, o.y, o.z); if (k <= 0 || o.fixed) continue;
        if (o.held) this.letGo(o.held);
        // a puck is pushed three times as hard, and only sideways
        const e = push(o.x, o.y, o.z, o.kind === 'puck' ? 3 * k : k, o.kind === 'puck');
        o.vx += e[0]; o.vy += e[1]; o.vz += e[2]; o.last = by || o.last;
      }
      for (const b of this.boxes) if (amt(b.x, b.y, b.z) > 0) b.age = 99;
    }
    stepBombs() {
      for (const b of this.bombs.slice()) {
        if (b.gone) continue;
        if (b.fuse > 0) b.fuse -= DT;
        if (b.fuse <= 0) { this.explode(b); continue; }
        // An impact bomb is touchy from 0.2 s after it is made, even if that was in somebody's hands, and says so.
        const was = b.age; b.age += DT;
        if (b.type === 'impact' && b.age >= .2 && was < .2) this.emit('arm', b.x, b.y, b.z);
        if (b.held) continue;
        b.free += DT;
        const live = b.type === 'impact' && b.age >= .2;
        // A mine arms 1.25 s after it is let go and can go off 0.25 s after that.
        if (b.armed > 0) { const left = b.armed; b.armed -= DT; if (left > .25 && b.armed <= .25) this.emit('arm', b.x, b.y, b.z); if (b.armed <= 0) b.armed = -1; }
        if (b.on) {   // stuck to somebody
          const f = b.on, s = Math.sin(f.yaw), c = Math.cos(f.yaw), h = f.rag ? f.rag[1] : { x: f.x, y: f.y + .85, z: f.z };
          b.x = h.x + b.ox * c + b.oz * s; b.y = h.y + b.oy; b.z = h.z - b.ox * s + b.oz * c; continue;
        }
        if (b.stuck) { this.trip(b); continue; }
        b.vy -= P.gravity * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
        // A bomb is a rolling ball: friction on the floor spins it up until it rolls, and then it hardly slows.
        // The crate and the mine slide instead. Spin keeps decaying a little in the air too.
        const ball = b.type !== 'mine' && b.type !== 'tnt', spinOff = Math.exp(-.02 / (.4 * .09) * DT);
        let boom = false, hard = 0, floor = null;
        this.push(b, b.r, (n, s) => {
          const v = b.vx * n.x + b.vy * n.y + b.vz * n.z;
          if (v < 0) {
            hard = Math.max(hard, -v);
            // Ballistica's soft contact (5000 stiffness, 10 damping) gives a bomb about a sixth of its speed back.
            const e = ball ? (this.mod===2?.64:.17) : .05, j = -(1 + (v < -.5 ? e : 0)) * v; b.vx += n.x * j; b.vy += n.y * j; b.vz += n.z * j;
          }
          if (n.y > .5) floor = s;
          if (b.type === 'sticky') { if (!b.stuck) this.emit('stick', b.x, b.y, b.z, clamp(-v / 8, .2, 1)); b.stuck = true; b.vx = b.vy = b.vz = 0; }
          if (live) boom = true;
        });
        if (floor && !b.stuck) {
          // friction 1.2 × sqrt(0.3 bomb × 1 floor), scaled 0.2 for a ball, 0.7 for the crate; a mine slab grips fully
          const mu = floor.ice ? .02 : b.type === 'mine' ? .657 : b.type === 'tnt' ? .46 : .131, g = mu * P.gravity * DT;
          if (ball) {
            const sx = b.vx - b.wx, sz = b.vz - b.wz, slip = Math.hypot(sx, sz);
            if (slip > 3.5 * g) { const ux = sx / slip, uz = sz / slip; b.vx -= ux * g; b.vz -= uz * g; b.wx += ux * g * 2.5; b.wz += uz * g * 2.5; }
            else { b.vx -= sx / 3.5; b.vz -= sz / 3.5; b.wx = b.vx; b.wz = b.vz; }
            // rolling: the 0.02 spin damping on the ball and its inertia about the contact point
            const roll = Math.exp(-.02 / (1.4 * .09) * DT); b.vx *= roll; b.vz *= roll; b.wx *= roll; b.wz *= roll;
          } else {
            const L = Math.hypot(b.vx, b.vz), k = L > 0 ? Math.max(0, 1 - g / L) : 0; b.vx *= k; b.vz *= k;
            if (b.type === 'mine') { b.vx *= Math.pow(.98, DT / TICK); b.vz *= Math.pow(.98, DT / TICK); }
          }
        } else { b.wx *= spinOff; b.wz *= spinOff; }
        const top = 20 * U, sp = Math.hypot(b.vx, b.vy, b.vz); if (sp > top) { b.vx *= top / sp; b.vy *= top / sp; b.vz *= top / sp; }
        if (hard > 1.5 && !b.stuck) this.emit('clunk', b.x, b.y, b.z, clamp(hard / 8, .2, 1));
        if (b.y < this.killY) { b.gone = true; continue; }
        for (const f of this.men) {
          if (!f.alive || boom) continue;
          // A sticky bomb can stick to its thrower 0.25 s after the throw; for 0.1 s after it is made, a bomb
          // passes through people.
          const own = f.id === b.by && b.free < .25, d = this.gap(f, b); if (d > .34 + b.r) continue;
          if (live && f.id !== b.by) boom = true;
          else if (b.type === 'sticky' && !own && !(f.shield > 0)) {
            const h = f.rag ? f.rag[1] : { x: f.x, y: f.y + .85, z: f.z }, dx = b.x - h.x, dz = b.z - h.z, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
            Object.assign(b, { on: f, ox: dx * c - dz * s, oz: dx * s + dz * c, oy: clamp(b.y - h.y, -.6, .6), vx: 0, vy: 0, vz: 0 }); this.emit('stick', b.x, b.y, b.z);
          } else if (b.type !== 'mine' && !own && b.age > .1) {   // bumps off
            const L = Math.hypot(b.x - f.x, b.z - f.z) || 1, nx = (b.x - f.x) / L, nz = (b.z - f.z) / L, v = (b.vx - f.vx) * nx + (b.vz - f.vz) * nz;
            if (v < 0) {
              b.vx -= nx * v * 1.35; b.vz -= nz * v * 1.35;
              if (v < -9) this.hurt(f, b.type === 'tnt' ? 24 : 7, { by: b.by, vx: -nx * 2, vz: -nz * 2, limp: b.type === 'tnt' });
            }
          }
        }
        if (boom) { b.fuse = 0; this.explode(b); continue; }
        this.trip(b);
        for (const q of this.bombs) {
          if (q === b || q.gone || q.held || q.on || q.type === 'mine') continue;
          const d = Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z), r = q.r + b.r; if (d > r || d < 1e-4) continue;
          if (live && !(q.type === 'impact' && q.by === b.by)) { b.fuse = 0; break; }
          const nx = (b.x - q.x) / d, ny = (b.y - q.y) / d, nz = (b.z - q.z) / d, m = q.type === 'tnt' && b.type !== 'tnt' ? 1 : .5;
          b.x += nx * (r - d) * m; b.y += ny * (r - d) * m; b.z += nz * (r - d) * m;
          const v = (b.vx - q.vx) * nx + (b.vy - q.vy) * ny + (b.vz - q.vz) * nz; if (v < 0) { b.vx -= nx * v * m; b.vy -= ny * v * m; b.vz -= nz * v * m; if (!q.stuck) { q.vx += nx * v * (1 - m); q.vz += nz * v * (1 - m); } }
        }
      }
      // Resolve hits on earlier entries too. A reverse-ordered chain
      // must go off in the same physics step, without recursion.
      let next;
      while((next=this.bombs.find(b=>!b.gone && b.fuse<=0))) this.explode(next);
      this.bombs = this.bombs.filter(b => !b.gone);
    }
    // an armed mine waits for anything that isn't another mine
    trip(b) {
      if (b.type !== 'mine' || b.armed >= 0) return;
      const near = o => Math.hypot(o.x - b.x, o.z - b.z) < .55 && Math.abs((o.in ? (o.rag ? o.rag[0].y - .2 : o.y) : o.y - (o.r || .3)) - b.y) < .5;
      if (this.men.some(f => f.alive && near(f)) || this.bombs.some(q => q.type !== 'mine' && !q.held && !q.gone && near(q)) || this.things.some(o => !o.fixed && !o.held && near(o))) b.fuse = 0;
    }
    explode(b) { if (b.gone) return; b.gone = true; if (b.held) this.letGo(b.held); this.blast(b.x, b.y, b.z, b.type, b.by); if (b.home !== undefined) this.tnt[b.home].t = P.tntBack; }
    gap(f, b) {   // from a point to the nearest part of somebody
      if (f.rag) return Math.min(...f.rag.map(p => Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z)));
      const y = clamp(b.y, f.y + .35, f.y + 1.15 * f.size); return Math.hypot(f.x - b.x, y - b.y, f.z - b.z) - (f.size - 1) * .3;
    }

    // ---------- powerup boxes ----------
    // A cursed box is always followed by a medical one, so there is a cure to race for.
    boxType() {
      let type = 'triple';
      if (this.lastBox === 'curse') type = 'med';
      else { let n = this.rand() * 21; for (const k in BOXES) { n -= BOXES[k]; if (n < 0) { type = k; break; } } }
      return this.lastBox = type;
    }
    dropBoxes() {
      const at = this.arena.boxes || []; if (!at.length) return;
      const n = Math.min(at.length, 2 + Math.floor(this.rand() * 5)), order = at.map((p, i) => [this.rand(), i]).sort((a, b) => a[0] - b[0]);
      for (const [, i] of order.slice(0, n)) { const p = at[i], y = p[2] || 0; this.boxes.push({ id: this.id++, type: this.boxType(), x: p[0], y: y + .75, z: p[1], vy: 0, age: 0 }); this.emit('box', p[0], y + .4, p[1]); }
    }
    stepBoxes() {
      if (this.boxesOn) { this.boxT -= DT; if (this.boxT <= 0) { this.boxT = P.boxEvery; this.dropBoxes(); } }
      for (const b of this.boxes) {
        b.age += DT; const g = this.ground(b.x, b.z, b.y); b.vy -= P.gravity * DT; b.y += b.vy * DT; if (g !== null && b.y < g + .36) { b.y = g + .36; b.vy = 0; }
        for (const f of this.men) if (b.age < 90 && f.alive && !f.ai && Math.hypot(f.x - b.x, f.z - b.z) < .8 && Math.abs(this.height(f) - b.y - .4) < 1) { this.apply(f, b.type); b.age = 99; }
      }
      this.boxes = this.boxes.filter(b => b.age < P.boxLife && b.y > this.killY);
      this.tnt.forEach((s, i) => { if (s.t > 0 && (s.t -= DT) <= 0) this.placeTnt(i); });
    }
    setTnt(list) { this.tnt = (list || []).map(p => ({ p, t: 0 })); this.tnt.forEach((s, i) => this.placeTnt(i)); }
    placeTnt(i) { const p = this.tnt[i].p; this.tnt[i].t = 0; this.addBomb('tnt', p[0], (p[2] || 0) + .4 + (p[3] || 0), p[1], { home: i }); }
    apply(f, type) {
      this.emit(type === 'curse' ? 'curse' : 'power', f.x, f.y + 1, f.z, X.BOX_KEYS.indexOf(type), f.id);
      if (type === 'triple') f.triple = P.timed; else if (type === 'gloves') f.gloves = P.timed; else if (type === 'shield') f.shield = P.shield;
      else if (type === 'med') { f.hp = 100; f.curse = 0; } else if (type === 'curse') f.curse = f.curse || P.curse; else if (type === 'mine') f.mines = P.mines;
      else { f.type = type; f.typeT = P.timed; }
    }

    // ---------- flags, pucks and balls ----------
    addThing(kind, x, z, y, o) {
      const t = Object.assign({ id: this.id++, kind, team: '', x, y: (y || 0) + .4, z, vx: 0, vy: 0, vz: 0, r: kind === 'puck' ? .4 : kind === 'ball' ? .36 : .3, held: null, home: [x, z, y || 0], last: '', idle: 0 }, o);
      this.things.push(t); return t;
    }
    sendHome(o) { if (o.held) this.letGo(o.held); Object.assign(o, { x: o.home[0], y: o.home[2] + .4, z: o.home[1], vx: 0, vy: 0, vz: 0, idle: 0, last: '', thrown: '' }); }
    stepThings() {
      for (const o of this.things) {
        if (o.fixed) continue;
        if (o.held) { o.last = o.held.id; o.idle = 0; continue; }
        o.idle += DT; o.vy -= P.gravity * DT; o.x += o.vx * DT; o.y += o.vy * DT; o.z += o.vz * DT;
        const r = o.kind === 'puck' ? .22 : o.r;
        const bounce = (n, s) => {
          const v = o.vx * n.x + o.vy * n.y + o.vz * n.z; if (v >= 0) return;
          const e = o.kind === 'flag' ? .1 : o.kind === 'puck' ? (n.y > .6 ? 0 : PUCK.wall) : .55, j = -(1 + (v < -1 ? e : 0)) * v; o.vx += n.x * j; o.vy += n.y * j; o.vz += n.z * j;
          if (v < -2) this.emit('clunk', o.x, o.y, o.z, clamp(-v / 8, .2, 1));
          if (n.y > .5) { const L = Math.hypot(o.vx, o.vz), d = o.kind === 'puck' ? (s.ice ? PUCK.ice : PUCK.floor) * P.gravity : o.kind === 'ball' ? 1.6 : 8, k = L > 0 ? Math.max(0, 1 - d * DT / L) : 0; o.vx *= k; o.vz *= k; }
        };
        this.push(o, r, bounce);
        if (o.kind === 'puck') for (const s of this.solids) {   // a puck is wide and flat: its rim meets walls, not floors
          if (s.hi[1] < o.y + .15) continue; const n = touch(s, o.x, o.y + .1, o.z, .42); if (!n || Math.abs(n.y) > .3) continue;
          o.x += n.x * n.d; o.z += n.z * n.d; bounce(n, s);
        }
        if (o.kind === 'puck') { const sp = Math.hypot(o.vx, o.vy, o.vz); if (sp > PUCK.top) { o.vx *= PUCK.top / sp; o.vy *= PUCK.top / sp; o.vz *= PUCK.top / sp; } }
        else { const sp = Math.hypot(o.vx, o.vz); if (sp > 17) { o.vx *= 17 / sp; o.vz *= 17 / sp; } }
        if (o.kind !== 'flag') for (const f of this.men) {
          if (!f.alive || (o.thrown === f.id && this.t - o.thrownT < .3)) continue;
          const L = Math.hypot(o.x - f.x, o.z - f.z), R = .34 + o.r; if (L > R || L < 1e-4 || Math.abs(o.y - f.y - .4) > 1) continue;
          const nx = (o.x - f.x) / L, nz = (o.z - f.z) / L, v = (o.vx - f.vx) * nx + (o.vz - f.vz) * nz; o.x += nx * (R - L); o.z += nz * (R - L);
          if (v < 0) { o.vx -= nx * v * 1.35; o.vz -= nz * v * 1.35; o.last = f.id; if (v < -9 && Math.hypot(f.vx, f.vz) < 4) this.hurt(f, 12, { by: o.last === f.id ? '' : o.last, vx: -nx * 3, vz: -nz * 3, limp: 1 }); }
        }
        // A player can press the football into the stands after the bounce.
        if(o.kind==='ball')this.push(o,r,bounce);
        if (o.y < this.killY && this.onLost) this.onLost(o); else if (o.y < this.killY) this.sendHome(o);
      }
    }

    // ---------- one step for one runner ----------
    stepMan(f) {
      if (!f.alive) { if (f.rag && this.t - f.deadT < 3) this.stepRag(f); return; }
      const i = f.in, w = f.was, hit = k => i[k] && !w[k], s0 = Math.sin(f.yaw), c0 = Math.cos(f.yaw);
      for (const k of ['punchCd', 'grabCd', 'punchT', 'throwT', 'safe', 'gloves', 'triple', 'jumpT']) if (f[k] > 0) f[k] -= DT;
      if (f.typeT > 0 && (f.typeT -= DT) <= 0) f.type = f.base || 'normal';
      if (f.shield > 0) { f.shield -= P.shieldDecay * DT; if (f.shield <= 0) { f.shield = 0; this.emit('shieldBreak', f.x, f.y + .9, f.z, .5, f.id); } }
      if (f.curse > 0) { const was = Math.ceil(f.curse); f.curse -= DT; if (f.curse <= 0) { this.detonateCurse(f); return; } if (Math.ceil(f.curse) !== was) this.emit('tick', f.x, f.y + 1, f.z, 1, f.id); }
      if (f.frozen > 0) { f.frozen -= DT; if (f.frozen <= 0) { f.frozen = 0; this.emit('thaw', f.x, f.y + .8, f.z, 1, f.id); } }

      if (f.held) {   // carried overhead: mash to slip free sooner
        if(hit('punch') && !f.frozen && f.punchCd<=0){
          const holder=f.held, protectedByShield=holder.shield>0;
          f.punchCd=P.punchCd; f.punchT=.26; f.hits=new Set(this.men.map(p=>p.id));
          if(!protectedByShield) this.escapeGrab(f,2.4);
          this.hurt(holder,6,{by:f.id,how:'punch',tell:true});
          // Held fighters have no local prediction. Mark the authoritative
          // escape swing even if prediction resumes before the sound arrives.
          this.emit('swing',f.x,f.y+1,f.z,2,f.id);
          this.emit('punch',holder.x,holder.y+1,holder.z,protectedByShield?0:.35,f.id);
          // A blocked blow is this step's whole escape attempt: no mashing or timing out on top of it.
          if(protectedByShield && f.held && f.rag) this.stepRag(f);
          return;
        }
        if (hit('jump') || hit('grab') || hit('bomb')) f.held.holdT += .28;
        if (!f.frozen && f.held.holdT > P.hold) this.escapeGrab(f,3);
        if (f.rag) this.stepRag(f); return;
      }
      if (f.rag) {
        this.stepRag(f); if (!f.alive || !f.rag) return;
        // Nobody shakes off a knock in mid-air: the daze wears off half as fast without contact.
        f.down -= DT * (f.rag.some(p => p.hit) ? 1 : .5);
        // BombSquad stands you up the moment the knockout ends and something is underfoot, still sliding.
        const h = f.rag[1];
        if (!f.frozen && f.down <= 0) { const g = this.ground(h.x, h.z, h.y, .2); if (g !== null && h.y - g < 1.1) { Object.assign(f, { x: h.x, z: h.z, y: g + .02, vx: h.vx, vy: 0, vz: h.vz, rag: null, down: 0, og: true, gas: 0, spd: Math.hypot(h.vx, h.vz) }); } }
        return;
      }
      const can = !f.frozen;
      let mx = can ? i.mx : 0, mz = can ? i.mz : 0; const L = Math.hypot(mx, mz); if (L > 1) { mx /= L; mz /= L; }
      const stick = Math.min(1, L);
      f.mv = L > .3 ? f.mv + DT : 0;
      const load = f.hold;
      // Any held button is the run trigger, as on a BombSquad pad. Nobody runs while carrying something, in the
      // first 200 ms of a throw, or on a hockey map, where everybody skates.
      const held = can && !!(i.run || i.jump || i.bomb || i.grab || i.punch), skate = this.hockey;
      const running = held && L > .02 && !load && !(f.throwT > .1) && !skate;
      // The ball's speed, skewed so that downhill speeds a run up and uphill slows it.
      let vy = f.vy, walkK = 1, skew = 1;
      if (f.og) { if (vy < 0) { vy *= 2; walkK = 1 - vy * P.downhill; } else { skew = walkK = Math.max(0, 1 - vy * P.uphill); vy = 0; } }
      const ballSpeed = Math.hypot(f.vx, vy, f.vz) * skew, bodySpeed = Math.hypot(f.vx, f.vy, f.vz) / U;
      for (let half = 0; half < 2; half++) {
        // run gas: rises over ~0.16 s while running, drops off when not, carrying or airborne
        if (running) { const want = stick * stick < .3 ? stick * stick / .3 : 1, k = Math.pow(want > f.gas ? P.gasUp : P.gasDown, Q); f.gas = k * f.gas + (1 - k) * want; }
        else f.gas = Math.max(0, f.gas - P.gasIdle * Q);
        if (load) f.gas = Math.max(0, f.gas - P.gasHold * Q);
        if (!f.og) f.gas = Math.max(0, f.gas - P.gasAir * Q);
        // A held run button smooths steering, more the faster you go: running turns in wide arcs.
        if (held) {
          let nx = mx, nz = mz; const dot = nx * f.dx + nz * f.dz;
          if (dot < 0) { nx -= f.gas * f.dx * dot; nz -= f.gas * f.dz * dot; }
          const len = Math.hypot(nx, nz), want = f.gas + (1 - f.gas) * len, m = len ? want / len : 1; nx *= m; nz *= m;
          let k = P.steer * (.9 + .1 * f.gas); if (bodySpeed < 2) k *= bodySpeed / 2; k = Math.pow(k, Q);
          f.dx = k * f.dx + (1 - k) * nx; f.dz = k * f.dz + (1 - k) * nz;
          const now = Math.hypot(f.dx, f.dz), r = now ? want / now : 1; f.dx *= r; f.dz *= r;
        } else { f.dx = mx; f.dz = mz; }
        const k = Math.pow(ballSpeed > f.spd ? P.speedUp : P.speedDown, Q); f.spd = k * f.spd + (1 - k) * ballSpeed;
      }
      f.running = f.gas > .2 && L > .02;
      // A skater's ball spins at one speed set by the stick, with no gearing or slopes; ice grip sets the push.
      const gear = Math.min(1, f.spd / P.gearUp), top = (skate ? P.skate : walkK * P.walk + gear * f.gas * P.runAdd) * f.speed * (load?.type==='tnt'?.81:1);
      const a = (f.frozen ? 5 : !f.og ? P.airAccel : f.ice ? (skate ? P.skateGrip : P.iceAccel) : P.accel) * DT;
      const dx = f.dx * top - f.vx, dz = f.dz * top - f.vz, dl = Math.hypot(dx, dz), k = dl > a ? a / dl : 1;
      f.vx += dx * k; f.vz += dz * k;
      const yaw = f.yaw; if (Math.hypot(f.dx, f.dz) > .2) f.yaw += clamp(angle(f.yaw, Math.atan2(-f.dx, -f.dz)), -P.turn * DT, P.turn * DT);
      // Punch momentum builds from spinning and from moving, through BombSquad's two-stage filters.
      const av = angle(yaw, f.yaw) / DT, spin = Math.min(25, Math.abs(av));
      for (let half = 0; half < 2; half++) {
        f.pad = (f.pad + spin * .0004 * Q) * Math.pow(.965, Q); f.pa = (f.pa + f.pad * Q) * Math.pow(.92, Q);
        if (spin < 5) f.pa *= Math.pow(.8 + .04 * spin, Q);
        f.pld = (f.pld + bodySpeed * .004 * Q) * Math.pow(.95, Q); f.pl = (f.pl + f.pld * Q) * Math.pow(.96, Q);
        if (bodySpeed < 5) f.pl *= Math.pow(.9 + .02 * bodySpeed, Q);
        // Spinning faster than 10 rad/s for about a second makes you dizzy enough to fall over.
        const k = Math.pow(.92, Q); f.avs = k * f.avs + (1 - k) * av;
        f.dizzy = Math.abs(f.avs) > 10 ? f.dizzy + Q : Math.max(0, f.dizzy - 2 * Q);
      }
      if (f.dizzy > 120) { f.dizzy = 0; this.emit('hurt', f.x, f.y + 1.75, f.z, 1, f.id); this.limp(f, 40 * P.koTick); return; }

      if (can) {
        if (hit('jump')) f.jumpT = P.jumpFor;   // the roller spring pushes for 7 steps, and only against something
        if (f.jumpT > 0 && f.og) {
          const lift = !load ? 1 : load.in ? LIFT.man : load.type === 'tnt' ? LIFT.tnt : load.type === 'mine' ? LIFT.mine : load.bomb ? LIFT.bomb : LIFT.thing;
          f.vy = P.jump * lift * (this.mod===1?1.26:1); f.og = false; f.jumpT = 0; this.emit('jump', f.x, f.y, f.z, 1, f.id);
        }
        // Every button throws what you carry.
        if (hit('punch')) { if (f.hold) this.release(f, 'punch'); else if (f.punchCd <= 0) { f.punchT = P.punchFor; f.punchCd = f.gloves > 0 ? P.gloveCd : P.punchCd; f.hits = new Set(); f.recoiled = false; this.emit('swing', f.x, f.y + 1, f.z, 1, f.id); } }
        if (hit('bomb')) { if (f.hold) this.release(f, 'bomb'); else this.pull(f); }
        else if (hit('grab')) { if (f.hold) this.release(f, 'grab'); else if (f.grabCd <= 0) this.grab(f); }
        const into = P.punchFor - f.punchT; if (f.punchT > 0 && into >= P.punchFrom) this.strike(f, into);
      }

      f.vy -= P.gravity * DT; const stuck = f.og && f.vy <= 0; if (stuck) f.vy = Math.min(f.vy, -4);
      f.x += f.vx * DT; f.y += f.vy * DT; f.z += f.vz * DT;
      const wasAir = !f.og, fall = f.vy; f.og = false; let jolt = 0;
      const r = P.radius;
      for (let part = 0; part < 2; part++) {
        for (const s of this.solids) {
          const oy = part ? 1.08 * f.size : r, n = touch(s, f.x, f.y + oy, f.z, r - part * .03); if (!n) continue;
          if (n.y > (stuck && !part ? .25 : .55)) {   // floor, or a lip low enough to walk over
            f.y += Math.min(n.d / n.y, .12); f.og = true; f.ice = !!s.ice; f.floor = s; if (f.vy < 0) f.vy = 0; continue; }
          f.x += n.x * n.d; f.y += n.y * n.d; f.z += n.z * n.d;
          const v = f.vx * n.x + f.vy * n.y + f.vz * n.z; if (v < 0) { if (part) jolt = Math.max(jolt, -v); f.vx -= n.x * v; f.vy -= n.y * v; f.vz -= n.z * v; }
        }
      }
      if (!f.og && stuck) f.vy = Math.max(f.vy, -.5);
      f.air = f.og ? 0 : f.air + DT;
      if (f.og && wasAir && fall < -4.5) this.emit('land', f.x, f.y, f.z, clamp(-fall / 12, .3, 1), f.id);
      // BombSquad has no fall damage on your feet. Only the head, slammed into something, hurts.
      if (jolt > P.joltAt) this.jolt(f, jolt);
      if (f.y < this.killY) { this.kill(f, 'fall', ''); return; }
    }
    // BombSquad's punch (spaz.py PunchHitMessage, RigidBody::ApplyImpulse). into: seconds since the button.
    strike(f, into) {
      const s = Math.sin(f.yaw), c = Math.cos(f.yaw), x = f.x - s * .72, y = f.y + .85, z = f.z - c * .72, reach = .62 * f.size;
      // Power swings from 0.7 up to 1 and back over the first 200 ms of a punch, and is gone after that.
      const pp = into < .2 ? .7 + .3 * (.5 + .5 * Math.sin(into / .2 * 2 * Math.PI - Math.PI / 2)) : 0;
      const scale = (f.gloves > 0 ? P.glovePower : P.punchPower) * pp;
      // Spin momentum sets the base, and moving momentum times 40 adds to it.
      // Not Ballistica: a jab from a standstill still chips about 3% (more with gloves), where BombSquad's current
      // physics gives almost nothing. P.jab is that floor in impulse units, before the power scale.
      const total = Math.max(scale * f.pa * scale * 110 + f.pl * scale * 40, P.jab * scale);
      // The fist travels along the facing, swept sideways by a spin, and a little upward.
      const arc = clamp(f.avs * .03, -.6, .6), nx = -(s + c * arc), nz = -(c - s * arc), nl = Math.hypot(nx, nz, .1);
      const dir = [nx / nl, .1 / nl, nz / nl];
      // Applied for one 8 ms step with Ballistica's 1.8 boost, and twice that upward. Damage is 5 times the impulse.
      const push = (m, k) => { const v = total * 1.8 * TICK / m * U * k; return [dir[0] * v, dir[1] * 2 * v, dir[2] * v]; };
      // The first body met kicks back with a fixed 400 for one step (half on a hockey map), so a slow jab rebounds.
      const recoil = () => { if (f.recoiled) return; f.recoiled = true; const k = 400 * (this.hockey ? P.skateKick : 1) * TICK / P.mass * U; f.vx -= dir[0] * k; f.vz -= dir[2] * k; };
      for (const g of this.men) {
        if (g === f || !g.alive || f.hits.has(g.id) || g.held === f || this.gap(this.seen(f, g), { x, y, z }) > reach) continue;
        if (g.id === f.freed && this.t - f.freedT < .36) continue;   // only just let go of them
        f.hits.add(g.id);
        const dmg = (this.mod===3?6.75:5) * total, v = push(P.mass, 1), B = this.bodies(this.seen(f, g));
        const part = Math.hypot(B[2][0] - x, B[2][1] - y, B[2][2] - z) < Math.hypot(B[1][0] - x, B[1][1] - y, B[1][2] - z) ? 2 : 1;
        const took = this.hurt(g, P.hpScale * dmg * f.power, { by: f.id, vx: v[0], vy: v[1], vz: v[2], how: 'punch', at: y, ko: this.ko(dmg), part, kick: 1 });
        if(took>0)this.onRecord?.('hit',f.id,took);
        this.emit('punch', x, y, z, X.punchValue(took, f.gloves > 0), f.id);
        recoil();
      }
      const shove = (o, m) => {
        if (o.held || f.hits.has(o)) return; if (Math.hypot(o.x - x, (o.y - y) * .6, o.z - z) > reach + (o.r || .3)) return; f.hits.add(o);
        if (o.bomb) { const v = push(HEFT[o.type] || HEFT.normal, 1); o.vx += v[0]; o.vy += v[1]; o.vz += v[2]; o.stuck = false; o.free = 0; if (o.type !== 'tnt') o.by = f.id; }
        else if (o.kind === 'puck') {   // the same impulse with its speed term × 0.06, flat, on the puck's mass; it counts as a body met
          const t = Math.max(scale * f.pa * scale * 110 + f.pl * scale * 40 * PUCK.punch, P.jab * scale), h = Math.hypot(dir[0], dir[2]) || 1, v = t * 1.8 * TICK / PUCK.mass * U / h;
          o.vx += dir[0] * v; o.vz += dir[2] * v; recoil();
        }
        else { const v = (4 + Math.max(0, -f.vx * s - f.vz * c) * 1.4) * (f.gloves > 0 ? 1.5 : 1) * m; o.vx -= s * v; o.vz -= c * v; o.vy += 1.5 * m; }
        o.last = f.id; this.emit('punch', o.x, o.y, o.z, .4, f.id);
      };
      for (const b of this.bombs) {
        if (b.on || (b.type === 'mine' && b.armed >= 0)) continue;
        // Touchy bombs go off when punched; the rest are only batted away.
        const touchy = !b.held && (b.type === 'mine' || (b.type === 'impact' && b.age >= .2)), fresh = !f.hits.has(b);
        shove(b, 1);
        if (touchy && fresh && f.hits.has(b)) { b.by = f.id; b.fuse = Math.min(b.fuse, P.hitFuse); }
      }
      for (const o of this.things) if (!o.fixed) shove(o, o.kind === 'flag' ? .7 : 1.4);
    }
    // Knockout from Ballistica's impulse damage: (damage * 0.02 - 24) knockout steps, at most 26, each 40 ms on the ground.
    ko(dmg) { return Math.max(0, Math.min(26, Math.floor(dmg * .02) - 24)); }
    // Where a spaz's pelvis, torso and head are, with each one's mass and weight in damage.
    bodies(f) {
      if (f.rag) return f.rag.map((p, i) => [p.x, p.y, p.z, BODY[i][0], BODY[i][2]]);
      return BODY.map(([m, h, w]) => [f.x, f.y + h * f.size, f.z, m, w]);
    }
    // A head slammed into something (Ballistica's jolt damage). Ballistica adds up every 8 ms step in which the
    // head's speed changes by more than 3 units/s; its soft contact spreads a knock over about three steps, so the
    // table gives that sum for a head meeting a surface at each speed. 5% per unit, and a knockout of 3.5 steps per
    // unit. Not right after a blast or punch, a pick-up, or another jolt.
    jolt(f, speed) {
      if (this.t - f.kickT < .3 || this.t - f.joltT < .5 || this.t - f.grabbedT < .5) return;
      const v = speed / U, T = JOLT; let k = 0;
      if (v >= T[T.length - 1][0]) k = T[T.length - 1][1] + (v - T[T.length - 1][0]) * 1.24;
      else for (let j = 1; j < T.length; j++) if (v < T[j][0]) { const [a, p] = T[j - 1], [b, q] = T[j]; k = Math.max(0, p + (q - p) * (v - a) / (b - a)); break; }
      if (k <= 0) return;
      f.joltT = this.t;
      this.hurt(f, 5 * k, { how: 'fall', ko: Math.min(40, Math.floor(3.5 * k)), tell: true });
    }
    // Three linked balls (feet, hips, head) that fall, fold and roll.
    stepRag(f) {
      const R = f.rag, old = R.map(p => [p.x, p.y, p.z]);
      // A conscious fighter can twist and tuck in the air and roll on contact.
      // Opposing impulses redistribute momentum without creating a second jump.
      if(f.alive && !f.frozen && !f.held){
        const roll = DT * (R.some(p=>p.hit) ? 5 : 2.8);
        const x = f.in.mx*roll, z = f.in.mz*roll;
        R[0].vx-=x; R[0].vz-=z; R[2].vx+=x; R[2].vz+=z;
        const tuck=DT*(f.in.jump ? 7 : 2.3);
        R[1].vy-=tuck; R[0].vy+=tuck*.5; R[2].vy+=tuck*.5;
      }
      const lower=this.arena.lowerFloor;
      const body=!f.alive && (this.arena.enclosed || Number.isFinite(lower));
      for (const p of R) { p.vy -= P.gravity * DT * (body && p.vy<0 ? 1.35 : 1); p.x += p.vx * DT; p.y += p.vy * DT; p.z += p.vz * DT; p.hit = null; }
      let floorHit=null, floorSpeed=2.5;
      if (f.held) { const h = f.held, k = Math.sin(h.yaw), c = Math.cos(h.yaw); Object.assign(R[1], { x: h.x - k * .28, y: h.y + 1.62, z: h.z - c * .28 }); }
      const link = (a, b, len, min) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-4; if (min && d >= len) return; const e = (d - len) / d * .5, hold = f.held ? (a === R[1] ? [0, 2] : b === R[1] ? [2, 0] : [1, 1]) : [1, 1]; a.x += dx * e * hold[0]; a.y += dy * e * hold[0]; a.z += dz * e * hold[0]; b.x -= dx * e * hold[1]; b.y -= dy * e * hold[1]; b.z -= dz * e * hold[1]; };
      for (let n = 0; n < 5; n++) {
        link(R[0], R[1], .56 * f.size); link(R[1], R[2], .5 * f.size); link(R[0], R[2], f.frozen ? 1.06*f.size : (f.alive && f.in.jump ? .53 : .64) * f.size, true);
        if (!f.held) for (const p of R) this.push(p, p.r, (c, s) => {
          p.hit = { x: c.x, y: c.y, z: c.z, ice: s.ice };
          if(body && p!==R[0] && !s.wall && c.y>.65 && -p.vy>floorSpeed){
            floorHit=p;floorSpeed=-p.vy;
          }
        });
        if(body)for(const p of R)if(p.y-p.r<lower){
          p.y=lower+p.r;
          p.hit={x:0,y:1,z:0,ice:false};
          if(-p.vy>floorSpeed){floorHit={x:p.x,y:lower,z:p.z,r:0};floorSpeed=-p.vy;}
        }
      }
      let slam = 0, jolt = 0;
      R.forEach((p, i) => {
        const vx = (p.x - old[i][0]) / DT, vy = (p.y - old[i][1]) / DT, vz = (p.z - old[i][2]) / DT;
        const incoming=p.hit ? -(p.vx*p.hit.x+p.vy*p.hit.y+p.vz*p.hit.z) : 0;
        slam=Math.max(slam,incoming); if (i === 2) jolt = incoming;
        // A downed spaz lies on a braked ball (friction 1.2) with its body sliding at a tenth of that.
        // Ice and frozen bodies keep sliding.
        const mu = i === 0 ? 1.2 : .12, flat = Math.hypot(vx, vz) || 1;
        const k = p.hit ? (f.frozen ? .994 : p.hit.ice ? .995 : Math.max(0, 1 - mu * P.gravity * DT * Math.max(.3, p.hit.y) / flat)) : .999;
        const L = Math.hypot(vx, vy, vz), m = L > P.maxBody ? P.maxBody / L : 1;
        p.vx = vx * k * m; p.vy = vy * m; p.vz = vz * k * m;
        // Rebound along the contact normal once per hard impact. Retain tangential slide.
        if(incoming>2.5 && !f.frozen && !f.held){
          const n=p.hit,closing=-(p.vx*n.x+p.vy*n.y+p.vz*n.z);
          const impulse=Math.max(0,closing+Math.min(2.2,incoming*.23));
          p.vx+=n.x*impulse;p.vy+=n.y*impulse;p.vz+=n.z*impulse;
        }
      });
      const h = R[1]; f.x = h.x; f.z = h.z; f.y = h.y - .55; f.vx = h.vx; f.vy = h.vy; f.vz = h.vz;
      // A frozen head knocked hard enough shatters: 10 m/s in the first second, then only 2.5 m/s.
      if (f.alive && f.frozen && !f.held && jolt > (this.t - f.frozeT < 1 ? P.shatterSoon : P.shatterAt)) { this.emit('shatter', f.x, f.y + .8, f.z, 1, f.id); this.kill(f, 'shatter', ''); return; }
      if (f.alive && !f.frozen && !f.held && jolt > P.joltAt) { this.jolt(f, jolt); if (!f.alive || !f.rag) return; }
      if(body){
        if(floorHit && !f.slammed && this.t-f.deadT<2){
          f.slammed=true;
          this.emit('bodySlam',floorHit.x,floorHit.y-floorHit.r,floorHit.z,clamp(floorSpeed/12,.4,1),f.id);
        }
      }else if(slam>3.5 && this.t-(f.thudT??-9)>.3){
        f.thudT=this.t;this.emit('thud',h.x,h.y,h.z,clamp(slam/12,.2,1),f.id);
      }
      if (f.alive && f.y < this.killY) this.kill(f, 'fall', '');
    }
    carry() {
      for (const f of this.men) {
        const h = f.hold; if (!h) continue;
        f.holdT += DT;
        const s = Math.sin(f.yaw), c = Math.cos(f.yaw), y = f.y + (h.bomb ? P.bombHeight : 1.72);
        if (h.in) { if (!h.rag) { h.x = f.x - s * .3; h.z = f.z - c * .3; h.y = f.y + 1.3; h.vx = f.vx; h.vy = 0; h.vz = f.vz; h.yaw = f.yaw; } }
        else { h.x = f.x - s * .12; h.y = y; h.z = f.z - c * .12; h.vx = f.vx; h.vy = f.vy; h.vz = f.vz; }
      }
    }
    detonateCurse(f) {
      f.shield=f.safe=f.curse=0;
      const y=this.height(f);
      this.kill(f,'curse','');
      this.blast(f.x,y,f.z,'curse',f.id);
    }
    // Resolve the fastest closing contact once per pair. A glancing hit turns
    // the two bodies without stacking three impulses or adding more damage.
    tumbleContact(a,b) {
      let left,right,nx,ny,nz,speed=0;
      for(const p of a.rag)for(const q of b.rag){
        const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z,r=p.r+q.r,d2=x*x+y*y+z*z;
        if(d2>=r*r || d2<1e-8)continue;
        const d=Math.sqrt(d2),v=((p.vx-q.vx)*x+(p.vy-q.vy)*y+(p.vz-q.vz)*z)/d;
        if(v>speed){speed=v;left=p;right=q;nx=x/d;ny=y/d;nz=z/d;}
      }
      if(!left)return;
      const impulse=speed*.58;
      left.vx-=nx*impulse;left.vy-=ny*impulse;left.vz-=nz*impulse;
      right.vx+=nx*impulse;right.vy+=ny*impulse;right.vz+=nz*impulse;
      if(speed>4.2 && !(a.contactUntil>this.t || b.contactUntil>this.t)){
        a.contactUntil=b.contactUntil=this.t+.15;
        this.emit('bump',(left.x+right.x)/2,(left.y+right.y)/2,(left.z+right.z)/2,Math.min(1,speed/10),a.id);
      }
    }
    apart() {
      const M = this.men;
      for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
        const a = M[i], b = M[j];
        if (!a.alive || !b.alive) continue;
        if (a.curse>0 || b.curse>0) {
          const r=.32*(a.size+b.size);
          const contact=a.held===b || b.held===a || (a.rag ? a.rag.some(p=>this.gap(b,p)<=r)
            : b.rag ? b.rag.some(p=>this.gap(a,p)<=r)
            : Math.abs(a.y-b.y)<1.3 && Math.hypot(a.x-b.x,a.z-b.z)<=r);
          if(contact){
            if(a.curse>0) this.detonateCurse(a);
            if(b.alive && b.curse>0) this.detonateCurse(b);
            continue;
          }
        }
        if(a.held || b.held)continue;
        const exposed=!(a.safe>0 || b.safe>0 || this.hockey);
        if(a.rag || b.rag){
          if(exposed && a.rag && b.rag && !(a.frozen>0 || b.frozen>0))this.tumbleContact(a,b);
          continue;
        }
        if(Math.abs(a.y-b.y)>1.3)continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), r = .31 * (a.size + b.size); if (d >= r || d < 1e-4) continue;
        const upper=a.y>b.y?a:b, lower=upper===a?b:a;
        const stomp=upper.y-lower.y>.87 && upper.vy-lower.vy < -4.6 && !upper.og;
        if(stomp && exposed){
          upper.vy=2.7;lower.down=Math.max(lower.down,.2);
          this.limp(lower,.21);
          this.emit('bump',lower.x,lower.y+1,lower.z,1,lower.id);
          this.emit('bump',upper.x,upper.y,upper.z,.55,upper.id);
          continue;
        }
        const nx = dx / d, nz = dz / d, e = (r - d) * .5; a.x -= nx * e; a.z -= nz * e; b.x += nx * e; b.z += nz * e;
        const v = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if(v<0){
          const slam=v < -4 && exposed;
          const j=v*(slam?.62:.5);
          a.vx+=nx*j;a.vz+=nz*j;b.vx-=nx*j;b.vz-=nz*j;
          if(slam){
            const air=!a.og&&!b.og;
            for(const f of [a,b]){
              this.emit('bump',f.x,f.y+.85,f.z,Math.min(1,-v/10),f.id);
              if(air && v < -7)this.limp(f,.27);
            }
          }
        }
      }
    }
    // A body in flight is a projectile: whoever it runs into goes down with it.
    bowl() {
      for (const a of this.men) {
        if (!a.alive || !a.rag || a.held) continue;
        const h = a.rag[1];
        for (const g of this.men) {
          if (g === a || !g.alive || g.rag || g.held || g.safe > 0 || (a.bowled && a.bowled.has(g.id))) continue;
          if (g.id === a.by && this.t - a.byT < .45) continue;   // still leaving the thrower's hands
          const dx = g.x - h.x, dz = g.z - h.z, d = Math.hypot(dx, dz) || 1e-4, nx = dx / d, nz = dz / d;
          const v = (h.vx - g.vx) * nx + (h.vz - g.vz) * nz;
          if (v < 3.8 || Math.min(...a.rag.map(p => this.gap(g, p))) > .34 + h.r) continue;
          (a.bowled || (a.bowled = new Set())).add(g.id);
          const by = this.t - a.byT < P.credit && a.by ? a.by : a.id;
          this.emit('thud', h.x, h.y, h.z, clamp(v / 10, .2, 1), g.id);
          this.hurt(g, Math.min(22, 4 + (v - 3.8) * 4), { by, vx: nx * v * .6, vz: nz * v * .6, vy: 1.6, limp: 1 });
          for (const p of a.rag) { p.vx -= nx * v * .45; p.vz -= nz * v * .45; }
        }
      }
    }
    step() {
      this.t += DT;
      for (const f of this.men.slice()) {
        // Keep air control until even full steering cannot reach another landing.
        if(f.vy < -2 && this.doomed(f)){
          f.screamed=true;
          this.emit('falling',f.x,f.y,f.z,1,f.id);
          this.limp(f,2);
          const [feet,,head]=f.rag;
          head.vx+=2;feet.vx-=2;head.vz-=1.6;feet.vz+=1.6;
        }
        this.stepMan(f); Object.assign(f.was, f.in);
      }
      for(const f of this.men)if(f.flight){
        const a=f.flight;
        if(!f.alive || f.held || this.t>a.until || !f.rag)f.flight=null;
        else this.onRecord?.('toss',a.by,Math.hypot(f.x-a.x,f.z-a.z));
      }
      this.apart(); this.bowl(); this.carry(); this.stepBombs(); this.stepThings(); this.stepBoxes();
      this.remember();
    }

    // ---------- lag compensation ----------
    // A player's page shows everyone else a moment in the past: their trip to the server and back plus the
    // playback buffer. f.lag (seconds, set from the time their page was showing) lets their punches and grabs
    // meet other fighters where that page drew them, so a hit lands where you saw it. Only positions go back
    // in time; health, shields and who is alive are always as they are now.
    remember() {
      const m = new Map();
      for (const g of this.men) m.set(g.id, { x: g.x, y: g.y, z: g.z, rag: g.rag ? g.rag.map(p => ({ x: p.x, y: p.y, z: p.z })) : null });
      this.past.push({ t: this.t, m });
      while (this.past.length > LAG_STEPS) this.past.shift();
    }
    // g as f's page had it: a stand-in with older positions, or g itself.
    seen(f, g) {
      if (!(f.lag > 0) || g === f || !this.past || !this.past.length) return g;
      const t = this.t - Math.min(f.lag, LAG_MOST), P = this.past;
      let i = P.length - 1; while (i > 0 && P[i].t > t) i--;
      const a = P[i].m.get(g.id), b = P[i + 1] && P[i + 1].m.get(g.id);
      if (!a) return g;
      const k = b ? clamp((t - P[i].t) / DT, 0, 1) : 0, q = b || a;
      // a teleport, a spawn or a change of ragdoll in between: use the nearer of the two, not a blend
      const same = b && !a.rag === !b.rag && Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) < 3;
      const near = same || k < .5 ? a : q, o = Object.create(g);
      o.x = same ? a.x + (b.x - a.x) * k : near.x; o.y = same ? a.y + (b.y - a.y) * k : near.y; o.z = same ? a.z + (b.z - a.z) * k : near.z;
      o.rag = near.rag && (same ? near.rag.map((p, j) => ({ x: p.x + (b.rag[j].x - p.x) * k, y: p.y + (b.rag[j].y - p.y) * k, z: p.z + (b.rag[j].z - p.z) * k })) : near.rag);
      return o;
    }

    // ---------- on the wire ----------
    // Whole centimetres and tenths, as plain arrays. A new host can carry on from one of these.
    pack() {
      const c = v => Math.round(v * 100), d = v => Math.round(v * 10), M = this.men.filter(f => f.alive || (f.rag && this.t - (f.deadT || 0) < 3));
      const who = h => h ? h.id : 0;
      return {
        t: Math.round(this.t * 1000) / 1000, q: [d(this.boxT), this.tnt.map(s => d(s.t)), this.id, this.lastBox],
        f: M.map(f => {
          const flags = (f.og ? 1 : 0) | (f.running ? 2 : 0) | (f.gloves > 0 ? 4 : 0) | (f.triple > 0 ? 8 : 0) | (f.safe > 0 ? 16 : 0) | (f.held ? 32 : 0) | (f.alive ? 0 : 64) | (f.ai ? 128 : 0);
          const a = [f.id, f.team, f.kind, f.cl, c(f.x), c(f.y), c(f.z), c(angle(0, f.yaw)), d(f.vx), d(f.vy), d(f.vz), flags, Math.ceil(f.hp), c(Math.max(0, f.punchT)), c(Math.max(0, f.throwT)), who(f.hold),
            [d(f.gloves), d(f.triple), X.BOMB_KEYS.indexOf(f.type), d(f.typeT), d(f.shield), d(f.curse), f.mines, d(f.frozen), d(f.down), d(f.safe), f.screamed?1:0, f.alive?0:c(this.t-f.deadT)].map(v => v > 0 ? v : 0)];
          if (f.rag) a.push(f.rag.flatMap(p => [c(p.x), c(p.y), c(p.z)]));
          if(!f.alive && f.slammed)a[16].push(1);
          if(f.freed && this.t-f.freedT<.36)a[18]=[f.freed,Math.round((this.t-f.freedT)*1000)];
          return a;
        }),
        b: this.bombs.map(b => [b.id, X.BOMB_KEYS.indexOf(b.type), c(b.x), c(b.y), c(b.z), d(b.vx), d(b.vy), d(b.vz), isFinite(b.fuse) ? c(b.fuse) : -1, b.by, b.slot, b.stuck ? 1 : b.on ? b.on.id : 0, c(b.armed), b.home === undefined ? -1 : b.home, ...(b.type==='impact'?[Math.round(b.age*1000)]:[])]),
        o: this.things.map(o => [o.id, o.kind, o.team, c(o.x), c(o.y), c(o.z), d(o.vx), d(o.vy), d(o.vz), o.home, o.fixed ? 1 : 0, o.last]),
        p: this.boxes.map(b => [b.id, X.BOX_KEYS.indexOf(b.type), c(b.x), c(b.y), c(b.z), d(b.age)]),
      };
    }
    restore(s) {
      this.t = +s.t || 0; this.boxT = s.q[0] / 10; this.tnt.forEach((q, i) => { q.t = (s.q[1][i] || 0) / 10; }); this.id = s.q[2] | 0; this.lastBox = s.q[3] || '';
      this.men = []; this.bombs = []; this.things = []; this.boxes = []; this.past = [];
      for (const a of s.f) {
        const [g, tr, ty, tt, sh, cu, mi, fr, dn, sf] = a[16];
        const f = this.add(a[0], { team: a[1], kind: a[2], cl: a[3], x: a[4] / 100, y: a[5] / 100, z: a[6] / 100, yaw: a[7] / 100, vx: a[8] / 10, vy: a[9] / 10, vz: a[10] / 10, og: !!(a[11] & 1), alive: !(a[11] & 64), ai: !!(a[11] & 128), hp: a[12],
          gloves: g / 10, triple: tr / 10, type: X.BOMB_KEYS[ty] || 'normal', typeT: tt / 10, shield: sh / 10, curse: cu / 10, mines: mi, frozen: fr / 10, down: dn / 10, safe: sf / 10 });
        f.screamed=!!a[16][10];f.slammed=!!a[16][12]; if(!f.alive)f.deadT=this.t-(a[16][11]||0)/100;
        if(a[18]){f.freed=a[18][0];f.freedT=this.t-a[18][1]/1000;}
        f.wantHold = a[15];
        if (a[17]) f.rag = [0, 1, 2].map(i => ({ x: a[17][i * 3] / 100, y: a[17][i * 3 + 1] / 100, z: a[17][i * 3 + 2] / 100, vx: f.vx, vy: f.vy, vz: f.vz, r: [.22, .27, .27][i] }));
      }
      for (const a of s.b) { const b = this.addBomb(X.BOMB_KEYS[a[1]], a[2] / 100, a[3] / 100, a[4] / 100, { id: a[0], vx: a[5] / 10, vy: a[6] / 10, vz: a[7] / 10, fuse: a[8] < 0 ? Infinity : a[8] / 100, by: a[9], slot: a[10], stuck: a[11] === 1, armed: a[12] / 100, age: (a[14]??1000)/1000, wx: a[5] / 10, wz: a[7] / 10 }); if (a[13] >= 0) b.home = a[13]; if (typeof a[11] === 'string') { b.on = this.man(a[11]); b.ox = b.oz = 0; b.oy = .3; } }
      for (const a of s.o) this.addThing(a[1], 0, 0, 0, { id: a[0], team: a[2], x: a[3] / 100, y: a[4] / 100, z: a[5] / 100, vx: a[6] / 10, vy: a[7] / 10, vz: a[8] / 10, home: a[9], fixed: !!a[10], last: a[11] });
      for (const a of s.p) this.boxes.push({ id: a[0], type: X.BOX_KEYS[a[1]], x: a[2] / 100, y: a[3] / 100, z: a[4] / 100, vy: 0, age: a[5] / 10 });
      this.id = s.q[2] | 0;
      for (const f of this.men) if (f.wantHold) { const h = this.man(f.wantHold) || this.bombs.find(b => b.id === f.wantHold) || this.things.find(b => b.id === f.wantHold); if (h) { f.hold = h; h.held = f; } }
    }
  }
  X.Sim = Sim; X.touch = touch; X.cut = cut;
  if (typeof module !== 'undefined' && module.exports) module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
