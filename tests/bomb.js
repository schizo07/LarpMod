'use strict';
// Bomb Brawl physics, bombs, powerups, arenas and every game. Runs in plain Node, without three.js or Rapier.
// node tests/bomb.js rules checks everything but the bot matches; node tests/bomb.js <arena> plays only those on one arena.
const assert = require('assert').strict;
for (const f of ['sim', 'arenas', 'games', 'bots']) require('../src/bomb/' + f + '.js');
const X = globalThis.LM.Bomb, only = process.argv[2];
const FLAT = { solids: [X.solid([0, -.5, 0], [20, .5, 20])], killY: -5, boxes: [] };
const world = (o, ...men) => { const s = new X.Sim(Object.assign({}, FLAT, o), { seed: 3 }); s.boxesOn = false; men.forEach(([x, z, more], i) => { const f = s.add('p' + i, more); s.spawn(f, [x, z, 0, 0], 0); }); return s; };
const run = (s, t, each) => { for (let i = 0; i < Math.round(t * 60); i++) { if (each) each(i); s.step(); } };
const said = (s, k) => s.events.filter(e => e[1] === k);
const tap = (s, f, k) => { f.in[k] = 1; s.step(); f.in[k] = 0; s.step(); };
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} is not within ${e} of ${b}`);

if (!only || only === 'rules') {
  {
    const s=world({},[0,0]), f=s.men[0];
    Object.assign(f,{og:false,y:3,vy:-2});
    assert.ok(!s.doomed(f),'falling onto a lower platform is safe');
    Object.assign(f,{x:21,vx:-5});
    assert.ok(!s.doomed(f),'a return to the ledge is possible');
    Object.assign(f,{vx:6});
    assert.ok(s.doomed(f),'a launch away from the arena is terminal');
    f.screamed=true;
    assert.ok(!s.doomed(f));
    s.spawn(f,[0,0],0);
    assert.equal(f.screamed,false);
  }
  { // running: hold any action button, or keep moving for a moment. Punching and throwing don't count.
    const s = world({}, [0, 0]), f = s.men[0], sp = () => Math.hypot(f.vx, f.vz);
    f.in.mz = -1; run(s, .4); near(sp(), X.P.walk, .1, 'walks first'); run(s, .6); near(sp(), X.P.run, .1, 'then runs'); assert.ok(f.z < -1.5, 'yaw 0 is -Z');
    f.in.mz = 0; run(s, .4); f.in.mz = -1; f.in.run = 1; run(s, .3); near(sp(), X.P.run, .1, 'a held button runs at once');
  }
  { // a punch standing still is a tap, at a run it hurts, and gloves make it worse
    const hit = (setup, dist) => { const s = world({}, [0, 0], [0, -dist]), [a, b] = s.men; setup(a, s); let n = 0; while (!said(s, 'punch').length && n++ < 90) { if (Math.abs(b.z - a.z) < 1.25) a.in.punch = 1; s.step(); } return [100 - b.hp, Math.hypot(b.vx, b.vz)]; };
    const still = hit(() => { }, 1), fast = hit(a => { a.in.mz = -1; a.in.run = 1; }, 4), glove = hit(a => { a.in.mz = -1; a.in.run = 1; a.gloves = 20; }, 4);
    assert.ok(still[0] > 0 && still[0] < 8, 'standing punch ' + still); assert.ok(fast[0] > still[0] * 2.5, 'running punch ' + fast); assert.ok(glove[0] > fast[0] * 2 && glove[1] > fast[1], 'gloves ' + glove);
    assert.ok(fast[0] < 18 && fast[1] < 5.4, 'ordinary run stays below knockdown ' + fast);
    assert.ok(glove[0] < 37 && glove[1] < 7.1, 'glove limits ' + glove);
  }
  {
    const s=world({},[0,0]), f=s.men[0];
    s.hurt(f,20,{vx:4,vy:3,vz:0,how:'punch'});
    near(f.rag.reduce((v,b)=>v+b.vx,0)/3,4,.01,'knockback applied once');
    f.in.mx=1; run(s,.15);
    assert.ok(f.rag.every(b=>Number.isFinite(b.y)) && Math.abs(f.rag[0].x-f.rag[2].x)>.01,'active tumble');
  }
  {
    const hit=spin=>{
      const s=world({},[0,0],[10,10]),[a,b]=s.men;
      a.in.mz=-1; a.in.run=1; run(s,.45);
      if(spin) run(s,.35,i=>{a.in.mx=-Math.sin(i*.24);a.in.mz=-Math.cos(i*.24);});
      b.x=a.x-Math.sin(a.yaw)*1.05; b.z=a.z-Math.cos(a.yaw)*1.05;
      a.in.punch=1; run(s,.1);
      return 100-b.hp;
    };
    assert(hit(true)>hit(false)*1.4,'running turn carries energy into punch');
  }
  {
    const s=world({},[0,0]), f=s.men[0]; f.vx=4; s.freeze(f); run(s,1);
    assert(f.x>3 && f.rag.every(p=>p.y<.4),'ice topples and slides');
    const ledge=world({},[18,0]), g=ledge.men[0]; g.vx=5; ledge.freeze(g); run(ledge,2);
    assert.equal(g.how,'fall');
  }
  {
    const s=world({},[0,0],[.6,0]),[a,b]=s.men;
    s.apply(a,'shield'); s.apply(b,'shield'); s.apply(a,'curse'); s.step();
    assert.equal(a.how,'curse'); assert.equal(a.shield,0);
    assert.equal(said(s,'blast').length,1); assert(b.alive && !b.shield);
  }
  { // one bomb at a time, three with Triple; the fuse burns from the moment it is pulled out
    const s = world({}, [0, 0]), f = s.men[0]; tap(s, f, 'bomb'); const b = f.hold; assert.equal(b.type, 'normal'); near(b.fuse, 3, .06, 'fuse');
    run(s, 1); near(b.fuse, 2, .08, 'cooks in the hand'); tap(s, f, 'bomb'); assert.equal(f.hold, null); assert.ok(b.vz < -4, 'thrown ahead'); tap(s, f, 'bomb'); assert.equal(f.hold, null); assert.equal(said(s, 'empty').length, 1);
    f.triple = 20; tap(s, f, 'bomb'); assert.ok(f.hold); tap(s, f, 'bomb'); tap(s, f, 'bomb'); assert.ok(f.hold); assert.equal(s.active(f), 3); run(s, 3.2); assert.equal(said(s, 'blast').length, 3);
  }
  { // a thrown bomb goes farther from a run, and higher from a jump
    const far = (runs, jumps) => { const s = world({}, [0, 8]), f = s.men[0]; if (runs) { f.in.mz = -1; f.in.run = 1; run(s, .6); } tap(s, f, 'bomb'); if (jumps) { tap(s, f, 'jump'); run(s, .1); } const z = f.z, b = f.hold; tap(s, f, 'bomb'); let top = 0; run(s, 1, () => { top = Math.max(top, b.y); }); return [z - b.z, top]; };
    const a = far(0, 0), b = far(1, 0), c = far(0, 1); assert.ok(b[0] > a[0] * 1.4, 'running throw ' + b + ' / ' + a); assert.ok(c[1] > a[1] + .6, 'jump throw ' + c);
  }
  { // damage at the centre of each blast, less farther out
    const dmg = (type, d) => { const s = world({}, [0, 0, { hp: 999 }]); s.men[0].hp = 999; s.blast(d, .6, 0, type, ''); return 999 - s.men[0].hp; };
    for (const [k, v] of [['normal', 100], ['sticky', 100], ['ice', 53], ['impact', 85], ['mine', 263], ['tnt', 220]]) { near(dmg(k, 0), v, v * .06, k); assert.ok(dmg(k, X.BOMBS[k].r * .7) < v * .5, k + ' falls off'); assert.equal(dmg(k, X.BOMBS[k].r + 1), 0); }
  }
  { // ice freezes for five seconds, and a frozen body breaks from a solid hit
    const s = world({}, [0, 0], [6, 6]), f = s.men[0]; s.blast(.5, .6, 0, 'ice', 'p1'); assert.ok(f.frozen > 4.9 && f.alive); const x = f.x; f.in.mz = 1; run(s, 4.8); assert.ok(f.frozen > 0 && f.z < 1, 'cannot walk'); run(s, .4); assert.equal(f.frozen, 0);
    s.freeze(f); s.hurt(f, 12, { by: 'p1' }); assert.ok(!f.alive); assert.equal(f.how, 'shatter');
  }
  { // sticky: holds on to somebody else, and to the floor
    const s = world({}, [0, 0], [0, -2.5]), [a, b] = s.men; a.type = 'sticky'; a.typeT = 20; tap(s, a, 'bomb'); const q = a.hold; run(s, .2); assert.equal(q.on, null, 'not to the thrower'); Object.assign(q, { vx: 0, vy: 0, vz: 0 }); s.letGo(a); q.y = 1; q.z = -1.2; q.vz = -7; q.free = 0; run(s, .3); assert.equal(q.on, b); b.in.mx = 1; run(s, 1); assert.ok(Math.hypot(q.x - b.x, q.z - b.z) < .7, 'rides along');
    const g = s.addBomb('sticky', 5, 2, 5, { by: 'p0' }); run(s, 1); assert.ok(g.stuck); near(g.y, g.r, .05, 'on the floor');
  }
  { // impact: goes off on whatever it touches, but not on its thrower
    const s = world({}, [0, 0], [0, -4]), [a, b] = s.men; s.addBomb('impact', 0, 1, 0, { by: 'p0', vy: 2 }); run(s, .1); assert.equal(said(s, 'blast').length, 0); s.bombs.length = 0;
    const q = s.addBomb('impact', 0, 1, -1.5, { by: 'p0', vz: -9 }); assert.equal(q.fuse, 20); run(s, .4); assert.equal(said(s, 'blast').length, 1); assert.ok(b.hp < 60);
  }
  { // mines arm after the throw, ignore each other and wait for company
    const s = world({}, [0, 0]), f = s.men[0]; f.mines = 3; tap(s, f, 'bomb'); const m = f.hold; assert.equal(m.type, 'mine'); assert.equal(f.mines, 2); run(s, 2); assert.equal(m.armed, 0, 'safe in the hand'); tap(s, f, 'bomb'); run(s, 1.6); assert.equal(m.armed, -1); s.addBomb('mine', m.x, 1, m.z, { armed: 1 }); run(s, 2); assert.equal(s.bombs.length, 2, 'mines ignore mines');
    Object.assign(f, { x: m.x, z: m.z }); run(s, .1); assert.ok(!f.alive); assert.equal(s.bombs.length, 0, 'and set each other off when one goes');
  }
  { // TNT: a big radius, set off by blasts and hard knocks, and it comes back
    const s = world({}, [9, 9]); s.setTnt([[0, 0, 0], [3, 0, 0]]); run(s, 1); assert.equal(s.bombs.length, 2); s.addBomb('normal', -2, .3, 0, { fuse: .1 }); run(s, .5); assert.equal(said(s, 'blast').length, 3, 'chain reaction'); s.boxesOn = false; run(s, X.P.tntBack + 1); assert.equal(s.bombs.length, 2);
    const d = s.addBomb('tnt', 0, 9, -9); run(s, 2); assert.ok(d.gone, 'dropped from high up');
  }
  for(const shield of [true,false]){
    const s=world({},[0,1],[0,.1]),[a,b]=s.men;
    if(shield) s.apply(a,'shield');
    tap(s,a,'grab'); assert.equal(b.held,a);
    tap(s,b,'punch'); run(s,.22);
    assert.equal(!!b.held,shield); assert.equal(a.hp,shield?100:94);
  }
  { // grab, carry, throw; a throw over the edge is a knockout for the thrower
    const s = world({ solids: [X.solid([0, -.5, 5], [6, .5, 6])] }, [0, 1], [0, .1]), [a, b] = s.men; const outs = []; s.onKill = (f, by, how) => outs.push([f.id, by, how]);
    tap(s, a, 'grab'); assert.equal(a.hold, b); run(s, .2); assert.ok(b.rag && b.rag[1].y > 1.3, 'overhead'); tap(s, a, 'grab'); assert.equal(b.held, null); run(s, 3); assert.deepEqual(outs, [['p1', 'p0', 'fall']]);
  }
  { // a carried player can wriggle free, and a lit bomb can be sent back
    const s = world({}, [0, 1], [0, .1]), [a, b] = s.men; tap(s, a, 'grab'); for (let i = 0; i < 14 && b.held; i++) { tap(s, b, 'jump'); run(s, .05); } assert.equal(b.held, null);
    const t = world({}, [0, 0], [0, 6]), q = t.addBomb('normal', 0, .3, -.8, { by: 'p1', slot: 'p1' }); tap(t, t.men[0], 'grab'); assert.equal(t.men[0].hold, q); assert.equal(q.by, 'p0'); tap(t, t.men[0], 'grab'); assert.ok(q.vz < 0);
  }
  { // powerups
    const s = world({}, [0, 0]), f = s.men[0];
    s.apply(f, 'shield'); s.hurt(f, 30, {}); assert.equal(f.hp, 100); near(f.shield, 35, .1, 'shield'); run(s, 17); assert.ok(f.shield > 0 && f.shield < 2); s.apply(f, 'shield'); run(s, 32.3); assert.ok(f.shield > 0); run(s, .4); assert.equal(f.shield, 0, 'a shield lasts 32.5 s at most');
    f.hp = 20; s.apply(f, 'curse'); run(s, 2); s.apply(f, 'med'); assert.equal(f.hp, 100); assert.equal(f.curse, 0, 'the med pack lifts a curse'); run(s, 4); assert.ok(f.alive);
    s.apply(f, 'curse'); run(s, 4.9); assert.ok(f.alive); run(s, .2); assert.ok(!f.alive); assert.equal(f.how, 'curse'); assert.equal(said(s, 'blast').length, 1);
    s.spawn(f, [0, 0], 0); s.apply(f, 'ice'); assert.equal(f.type, 'ice'); run(s, 19.9); assert.equal(f.type, 'ice'); run(s, .2); assert.equal(f.type, 'normal'); s.apply(f, 'mine'); assert.equal(f.mines, 3);
    const n = { }; for (let i = 0; i < 42000; i++) { const k = s.boxType(); n[k] = (n[k] || 0) + 1; } near(n.curse / 42000, 1 / 21, .006, 'cursed share'); assert.equal(Object.keys(n).length, 9);
  }
  { // boxes: two to six every nine seconds, gone after eight, and not for bots
    const at = [[8, 8], [9, 8], [8, 9], [-8, 8], [-9, 8], [0, 5]], s = world({ boxes: at }, [0, 5, { ai: true }]); s.boxesOn = true; const drops = []; run(s, 40, () => { if (!drops.length || said(s, 'box').length > drops.reduce((a, b) => a + b[1], 0)) { const n = said(s, 'box').length - drops.reduce((a, b) => a + b[1], 0); if (n) drops.push([s.t, n]); } });
    assert.ok(drops.length >= 4 && drops.every(d => d[1] >= 2 && d[1] <= 6), JSON.stringify(drops)); drops.slice(1).forEach((d, i) => near(d[0] - drops[i][0], 9, .05, 'every nine seconds')); assert.equal(said(s, 'power').length, 0, 'bots leave them');
    const t = world({ boxes: at }, [0, 0]); t.boxes.push({ id: 1, type: 'gloves', x: 0, y: .4, z: 0, vy: 0, age: 0 }, { id: 2, type: 'gloves', x: 5, y: .4, z: 0, vy: 0, age: 0 }); run(t, .1); assert.ok(t.men[0].gloves > 19); assert.equal(t.boxes.length, 1); run(t, 8); assert.equal(t.boxes.length, 0);
  }
  { // team mates hurt each other much less
    const s = world({}, [0, 0, { team: 'red' }], [2, 0, { team: 'red' }], [-2, 0, { team: 'blue' }]); const [a, b, c] = s.men; s.hurt(b, 40, { by: 'p0' }); s.hurt(c, 40, { by: 'p0' }); near(100 - b.hp, 14, .1, 'mate'); assert.equal(c.hp, 60);
  }
  { // everything survives the trip to a new host
    const s = world({}, [0, 0], [3, 0], [0, 4]), [a, b, c] = s.men; s.setTnt([[8, 8, 0]]); s.addThing('flag', 5, 5, 0, { team: 'red' }); s.apply(a, 'triple'); tap(s, a, 'bomb'); s.apply(b, 'shield'); s.freeze(c); s.limp(b, 1); s.boxes.push({ id: 90, type: 'med', x: 9, y: .4, z: 9, vy: 0, age: 1 }); run(s, .2);
    const wire = JSON.parse(JSON.stringify(s.pack())), t = world({}); t.setTnt([[8, 8, 0]]); t.restore(wire); const again = t.pack(); for (const k of ['f', 'b', 'o', 'p']) assert.deepEqual(JSON.parse(JSON.stringify(again[k])), wire[k], k); assert.equal(t.men[0].hold.held, t.men[0]); run(t, 1);
  }
  { // rules of single games, set up by hand
    const match = (arena, game, list, n, len = 0) => { const m = new X.Match(arena, game, Array.from({ length: n }, (_, i) => ({ id: 'p' + i, cl: i })), { list, len, seed: 5 }); m.sim.boxesOn = false; m.go = t => { for (let i = 0; i < t * 60; i++) m.step(); }; m.put = (id, p) => { const f = m.sim.man(id); m.sim.letGo(f); Object.assign(f, { x: p[0], z: p[1], y: p[2] || 0, vx: 0, vy: 0, vz: 0, rag: null, down: 0 }); return f; }; return m; };
    { const m = match('bbyard', 'ctf', 'teams', 2), [red, blue] = m.sim.things, home = m.arena.flags.red[0]; const f = m.put('p0', m.arena.flags.blue[0]); m.sim.take(f, blue); m.put('p0', home); m.sim.take(f, blue); m.sim.take(m.sim.man('p1'), red); m.go(.1); assert.equal(m.g.s.red, 0, 'your own flag must be home'); m.sim.sendHome(red); m.go(.1); assert.equal(m.g.s.red, 1); assert.equal(blue.held, null); assert.ok(red.lock(m.sim.man('p0')) && !red.lock(m.sim.man('p1')), 'no carrying your own flag'); }
    { const m = match('bbyard', 'assault', 'teams', 2); m.put('p1', [0, 0, .9]); m.put('p0', m.arena.flags.blue[0]); m.go(.05); assert.equal(m.g.s.red, 1); for (const id of ['p0', 'p1']) { const f = m.sim.man(id), t = m.arena.teams[f.team]; assert.ok(t.some(p => Math.hypot(p[0] - f.x, p[1] - f.z) < .4), id + ' is sent back'); } }
    { const m = match('bbcross', 'conquest', 'teams', 2); m.put('p0', m.arena.points[1]); m.go(.05); assert.equal(m.g.pt[1], 'red'); m.sim.kill(m.sim.man('p0'), 'blast', 'p1'); m.go(3.2); const f = m.sim.man('p0'); assert.ok(f.alive && Math.hypot(f.x - m.arena.points[1][0], f.z - m.arena.points[1][1]) < 1.6, 'back at the last capture'); m.g.pt.fill('blue'); m.g.pt[2] = ''; m.sim.kill(f, 'blast', 'p1'); m.go(.1); assert.equal(m.result.key, 'blue', 'no flags, no way back'); }
    { const m = match('bbyard', 'koth', 'teams', 4); m.put('p0', m.arena.hill); m.go(1); near(m.g.s.red, 1, .1, 'hill'); m.put('p1', m.arena.hill); m.go(1); near(m.g.s.red, 1, .15, 'contested'); assert.equal(m.g.own, '!'); }
    { const m = match('bbrink', 'hockey', 'teams', 2), o = m.sim.things[0]; m.put('p0', [0, 4]); m.put('p1', [0, -4]); m.go(.2); near(o.y, .22, .05, 'puck on ice'); o.vx = 9; m.go(2); assert.equal(m.g.s.red, 1, 'goal'); m.go(2.2); assert.ok(Math.abs(o.x) < .6, 'back to the middle'); m.put('p0', [0, 4]); o.x = 0; o.z = 4.9; o.vx = 12; o.vz = 3; m.go(3); assert.ok(Math.abs(o.x) < 10.5 && Math.abs(o.z) < 5.6, 'the boards hold'); }
    { const m = match('bbquilt', 'football', 'teams', 2), o = m.sim.things[0], f = m.put('p0', [8, 0]); m.sim.take(f, o); m.put('p0', [10.5, 0]); m.sim.take(f, o); m.go(.1); assert.equal(m.g.s.red, 7, 'touchdown'); m.go(2.2); o.last = 'p0'; o.x = 10.6; o.z = 2; m.go(.05); assert.equal(m.g.s.red, 10, 'thrown over'); }
    { const m = match('bbloop', 'race', 'ffa', 2), L = m.arena.laps; m.g.drop = 999; for (let i = 0; i < 9; i++) { m.put('p0', L[i]); m.go(.05); } assert.equal(m.g.s.p0, 1, 'one lap'); assert.ok(m.sim.man('p0').alive); m.put('p0', L[3]); m.go(.05); assert.ok(!m.sim.man('p0').alive, 'a shortcut costs you'); m.put('p1', L[1]); m.go(.05); assert.equal(m.g.cp.p1, 2, 'one missed gate is forgiven'); }
    { const m = match('bbcross', 'elim', 'ffa', 3); m.sim.kill(m.sim.man('p2'), 'blast', ''); m.sim.kill(m.sim.man('p1'), 'blast', 'p0'); m.go(.05); assert.equal(m.result.key, 'p0'); assert.deepEqual(m.standing(), ['p0', 'p1', 'p2'], 'later is better'); }
    { const m = match('bbswitch', 'runaround', 'coop', 1); m.go(2.2); assert.equal(m.g.w, 1); m.go(.5); const e = m.foes()[0], P = m.arena.path; e.leg = P.length - 1; Object.assign(e, { x: P[5][0], z: P[5][1], y: 0, rag: null }); m.step(); assert.ok(m.g.gate < 12, 'one through the gate'); }
    { const m = match('bbtable', 'onslaught', 'coop', 2); m.go(3); m.sim.kill(m.sim.man('p1'), 'blast', ''); m.go(.1); assert.ok(!m.result); m.g.q.length = 0; for (const f of m.foes()) m.sim.kill(f, 'blast', 'p0'); m.go(4.3); assert.ok(m.sim.man('p1').alive, 'a cleared wave brings everyone back'); assert.equal(m.g.w, 2); }
  }
  assert.equal(Object.keys(X.GAMES).length, 15); for (const k in X.GAMES) for (const l of X.GAMES[k].lists) assert.ok(X.arenasFor(l, k).length, k + ' ' + l + ' has an arena');
}

// Every place a game uses can be stood on and walked to, and bots finish every game in every playlist on every arena.
for (const a of only === 'rules' ? [] : only ? [only] : Object.keys(X.ARENAS)) {
  const A = X.ARENAS[a], s = new X.Sim(A), P = [...A.free, ...A.teams.red, ...A.teams.blue, ...(A.points || []), ...(A.foes || []), ...(A.boxes || []), ...(A.path || []), ...(A.laps || []), ...(A.grid || []), ...(A.hill ? [A.hill] : []), ...(A.flags ? [...A.flags.red, ...A.flags.blue] : [])];
  assert.ok(A.free.length >= 8);
  for (const p of P) { const g = s.ground(p[0], p[1], p[2] || 0, .5); assert.ok(g !== null && Math.abs(g - (p[2] || 0)) < .13, `${a}: ${p} stands on ${g}`); assert.ok(X.path(A, p, A.free[0]) && X.path(A, A.free[0], p), `${a}: no way to ${p}`); }
  for (const [list] of X.LISTS) for (const game of X.gamesFor(list, a)) {
    const m = new X.Match(a, game, Array.from({ length: 8 }, (_, i) => ({ id: 'p' + i, cl: i, bot: true })), { list, len: 0, seed: 11 }); let n = 0;
    const top = 60 * 260; while (!m.result && n++ < top) { m.step(); m.news.length = 0; m.sim.events.length = 0; if (n % 30 === 0) for (const f of m.sim.men) assert.ok([f.x, f.y, f.z, f.vx, f.vy, f.vz, f.hp].every(Number.isFinite), `${a} ${game}: a number went missing`); }
    assert.ok(m.result, `${a} ${list} ${game} never ends: ${JSON.stringify(m.g)}`); assert.ok(m.sim.men.length < 60);
  }
}
console.log('bomb: physics, six bombs, nine powerups, fifteen games and bot matches on ' + (only === 'rules' ? 'no arena' : only || 'every arena'));
