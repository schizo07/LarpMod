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
    const s=world({},[0,0],[.48,0]),[a,b]=s.men;
    s.limp(a,.8);s.limp(b,.8);
    const p=a.rag[1],q=b.rag[1];
    p.vx=6;q.vx=-4;
    a.safe=.1;s.apart();assert.equal(p.vx,6);
    a.safe=0;s.apart();
    assert(p.vx<q.vx && Math.abs(p.vx+q.vx-2)<1e-6,'tumbles exchange momentum');
    s.apart();assert.equal(said(s,'bump').length,1);
  }
  {
    const jump=mod=>{
      const s=world({},[0,0]);s.mod=mod;
      tap(s,s.men[0],'jump');return s.men[0].vy;
    };
    assert(jump(1)>jump(0)*1.2);
    const s=world({},[0,0],[.4,0]),[a,b]=s.men;
    a.safe=b.safe=-.001; // expired spawn timers
    a.vx=5;b.vx=-5;a.og=b.og=true;
    s.apart();
    assert(a.vx<0 && b.vx>0 && said(s,'bump').length===2);
    Object.assign(a,{x:0,y:1,og:false,vy:-6});b.x=.3;
    s.apart();
    assert(a.vy>0 && b.rag,'landing on a rival bounces and topples them');
  }
  for(const a of Object.values(X.ARENAS)){
    const s=new X.Sim(a),f=s.add('drop');
    assert(Number.isFinite(a.lowerFloor),a.title);
    s.spawn(f,[25,0,0,0],0);
    run(s,1.6);
    assert(!f.alive && f.rag,a.title+' still eliminates falling fighters');
    assert(f.rag.every(p=>p.y-p.r>=a.lowerFloor-.001),a.title+' lower floor holds body');
    const hits=said(s,'bodySlam');
    assert.equal(hits.length,1,a.title+' single lower floor impact');
    near(hits[0][3],a.lowerFloor,.04,a.title);
  }
  for(const map of ['bbrink','bbquilt'])for(const vy of [0,10]){
    const s=new X.Sim(X.ARENAS[map]),f=s.add('body');
    s.spawn(f,[0,0,0,0],0);f.vy=vy;s.kill(f,'blast','');
    run(s,.12);
    assert.equal(said(s,'bodySlam').length,0,'wait for floor contact');
    run(s,2);
    const hits=said(s,'bodySlam');
    assert.equal(hits.length,1,map+' one impact across rebounds');
    near(hits[0][3],0,.04,'impact at floor height');
    assert.equal(said(s,'thud').length,0);
    assert(f.rag[2].y<.4,'body settles flat');
    const restored=new X.Sim(X.ARENAS[map]);restored.restore(s.pack());
    assert(restored.man(f.id).slammed,'host migration preserves played impact');
  }
  {
    const s=world({},[0,0]),f=s.men[0];
    f.vy=6;s.kill(f,'blast','');run(s,2);
    assert.equal(said(s,'bodySlam').length,0,'open maps retain ordinary ragdoll sounds');
  }
  {
    function launch(x,y){
      const s=world({},[0,0]);
      s.blast(x,y,0,'normal','');
      return s.men[0];
    }
    const under=launch(0,.3),low=launch(-1,.2),high=launch(-1,1.3),edge=launch(-2.89,.3);
    near(under.vx,0,.001,'centred blast has no arbitrary sideways kick');
    assert(under.vy>low.vy && low.vy>high.vy);
    assert(low.rag[0].vx>low.rag[2].vx && high.rag[0].vx<high.rag[2].vx,'impact height reverses tumble');
    assert(edge.vx<1 && edge.vy<1,'pressure fades at blast radius');
  }
  {
    const s=world({},[0,0]),f=s.men[0];
    s.limp(f,1);
    for(const p of f.rag)p.vy=-7;
    s.stepRag(f);
    assert(f.rag[0].vy>0 && f.rag[0].vy<=2.21,'bounded rebound at first floor contact');
  }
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
  { // Falling cries are one-shot, and only play once recovery is impossible.
    const s=world({},[0,0]), f=s.men[0];
    Object.assign(f,{x:23,y:1,og:false,vy:-3,vx:4});
    run(s,.1);
    assert.ok(f.rag && f.alive);
    assert.equal(said(s,'falling').length,1);
    run(s,.9);
    assert.equal(said(s,'falling').length,1);
    assert.ok(!f.alive && f.rag);
    assert.equal(said(s,'die')[0][5],0);
    s.spawn(f,[0,0],0);
    Object.assign(f,{y:2,vy:-3});
    run(s,.7);
    assert.equal(said(s,'falling').length,1);
    s.kill(f,'blast','');
    assert.ok(f.rag);
    run(s,1);
    assert.equal(s.pack().f[0][16][11],100);
    run(s,2.1);
    assert.equal(s.pack().f.length,0);
  }
  { // running, as in BombSquad: hold any action button. A run gathers speed over a few seconds; walking never runs.
    const s = world({ solids: [X.solid([0, -.5, 0], [60, .5, 60])] }, [0, 20]), f = s.men[0], sp = () => Math.hypot(f.vx, f.vz);
    f.in.mz = -1; run(s, .4); near(sp(), X.P.walk, .05, 'walks'); run(s, 1); near(sp(), X.P.walk, .05, 'still walks'); assert.ok(f.z < 20 - 1.5, 'yaw 0 is -Z');
    f.in.run = 1; run(s, .5); assert.ok(sp() > X.P.walk * 1.2 && sp() < X.P.run * .75, 'a held button starts a run ' + sp());
    run(s, 4.5); near(sp(), X.P.run, .4, 'top run speed');
    f.in.mz = 0; f.in.run = 0; run(s, 1); assert.ok(sp() < .1, 'stops');
  }
  for(const load of [{in:{}},{type:'tnt'},{kind:'puck'},{kind:'flag'},{kind:'ball'},{type:'normal'},{type:'mine'}]){
    // Nobody runs while carrying anything, TNT also weighs down a walk.
    const s=world({},[0,0]),f=s.men[0];
    f.in.mx=1;f.in.run=1;
    const advance=n=>{for(let i=0;i<n;i++)s.stepMan(f);};
    s.take(f,load);advance(120);
    near(f.vx,X.P.walk*(load.type==='tnt'?.81:1),.01,'held speed');
    s.letGo(f);advance(180);
    assert.ok(f.vx>X.P.walk*1.5,'free to run');
  }
  {
    const s=world({},[0,0],[0,-3]),[a,b]=s.men;
    a.in.mz=-1;run(s,.6);a.in.mz=0;
    tap(s,a,'punch');run(s,.2);
    const hits=said(s,'hurt');
    assert.equal(hits.length,1,'light jab triggers one hit voice');
    assert.equal(hits[0][6],b.id);
    assert(hits[0][5]>0 && hits[0][5]<10);
  }
  { // Lag compensation: a punch or grab meets the others where the attacker's page drew them (f.lag seconds ago),
    // up to X.LAG_MOST. The damage still lands on the fighter as they are now.
    const dodge = (lag, button, near, far) => {
      const s = world({}, [0, 0], [0, -1]), [a, b] = s.men;
      run(s, near); b.z = -2.6; b.x = 0; b.vx = b.vz = 0; run(s, far);
      a.lag = lag; const hp = b.hp; tap(s, a, button); run(s, .2);
      return button === 'punch' ? hp - b.hp : a.hold === b ? 1 : 0;
    };
    assert.equal(dodge(0, 'punch', .4, .15), 0, 'no lag: the punch misses a fighter who has stepped away');
    assert.ok(dodge(.25, 'punch', .4, .15) > 0, 'a punch lands where the attacker saw them a quarter second ago');
    assert.equal(dodge(0, 'grab', .4, .15), 0, 'no lag: the grab misses');
    assert.equal(dodge(.25, 'grab', .4, .15), 1, 'a grab takes hold of who the attacker saw in reach');
    assert.equal(dodge(5, 'punch', .4, .4), 0, 'the reach back in time stops at ' + X.LAG_MOST + ' s');
    const s = world({}, [0, 0], [0, -1]); run(s, .2); const g = s.men[1], o = s.seen({ lag: .1 }, g);
    assert.ok(o !== g && o.hp === g.hp && o.alive === g.alive, 'only positions go back in time');
    assert.equal(s.seen({ lag: 0 }, g), g, 'no lag, no stand-in');
  }
  { // Punch damage is momentum: a dead-still jab chips about 3%, a walk does more, and a full run knocks down.
    const hit = (setup, dist) => { const s = world({}, [0, 0], [0, -dist]), [a, b] = s.men; setup(a, s); let n = 0; while (!said(s, 'punch').length && n++ < 400) { if (Math.abs(b.z - a.z) < 1.25) a.in.punch = 1; s.step(); }
      // The event tells players what the punch took, and whether gloves threw it, so they hear and see it at its size.
      const told = X.punchHit(said(s, 'punch')[0][5]); near(told.took, 100 - b.hp, 1e-9, 'the punch event carries the damage'); assert.equal(told.gloves, a.gloves > 0);
      return [100 - b.hp, Math.hypot(b.vx, b.vz), !!b.rag]; };
    const still = hit(() => { }, 1), walk = hit(a => { a.in.mz = -1; }, 4), fast = hit(a => { a.in.mz = -1; a.in.run = 1; }, 12), glove = hit(a => { a.in.mz = -1; a.in.run = 1; a.gloves = 20; }, 12);
    assert.ok(still[0] > 2 && still[0] < 4 && !still[2], 'a standing jab chips ' + still); assert.ok(walk[0] > 5 && walk[0] < 15 && !walk[2], 'walking punch ' + walk);
    assert.ok(fast[0] > 35 && fast[0] < 70 && fast[2], 'running punch ' + fast); assert.ok(glove[0] > fast[0] * 1.1 && glove[1] > fast[1], 'gloves ' + glove);
  }
  {
    const s=world({},[0,0]), f=s.men[0];
    s.hurt(f,20,{vx:4,vy:3,vz:0,how:'punch',limp:1});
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
    run(s, 1); near(b.fuse, 2, .08, 'cooks in the hand'); f.in.mz = -1; tap(s, f, 'bomb'); f.in.mz = 0; assert.equal(f.hold, null); assert.ok(b.vz < -4, 'thrown ahead'); tap(s, f, 'bomb'); assert.equal(f.hold, null); assert.equal(said(s, 'empty').length, 1);
    f.triple = 20; tap(s, f, 'bomb'); assert.ok(f.hold); tap(s, f, 'bomb'); tap(s, f, 'bomb'); assert.ok(f.hold); assert.equal(s.active(f), 3); run(s, 3.2); assert.equal(said(s, 'blast').length, 3);
  }
  {
    const s=world({},[0,0]),f=s.men[0];s.pull(f);const b=f.hold;
    f.yaw=0;f.vx=4;f.vy=-3;f.og=false;s.release(f);
    assert(b.vx>2 && b.vy<4,'moving sideways and descending carries into a throw');
  }
  {
    const s=world({},[9,9]);
    for(const x of [6,3,0]) s.addBomb('tnt',x,.5,0,{fuse:x?Infinity:0});
    s.step();assert.equal(said(s,'blast').length,1);run(s,.45);assert.equal(said(s,'blast').length,3,'reverse-order chain, each 0.1 to 0.2 s after the last');
  }
  { // a thrown bomb goes farther from a run, and higher from a jump
    const far = (runs, jumps) => { const s = world({}, [0, 8]), f = s.men[0]; if (runs) { f.in.mz = -1; f.in.run = 1; run(s, .6); } tap(s, f, 'bomb'); if (jumps) { tap(s, f, 'jump'); run(s, .1); } const z = f.z, b = f.hold; tap(s, f, 'bomb'); let top = 0; run(s, 1, () => { top = Math.max(top, b.y); }); return [z - b.z, top]; };
    const a = far(0, 0), b = far(1, 0), c = far(0, 1); assert.ok(b[0] > a[0] * 1.4, 'running throw ' + b + ' / ' + a); assert.ok(c[1] > a[1] + .4, 'jump throw ' + c);
  }
  { // a bomb thrown at the mouse comes down there, inside the arc ahead and no farther than a full throw
    const go = (aim, keep, o) => {
      const s = world(o || {}, [0, 0]), f = s.men[0]; f.yaw = Math.PI; run(s, .2); f.in.bomb = 1; s.step(); if (!keep) f.in.bomb = 0; run(s, .7);   // faces +z
      const b = s.bombs[0]; f.in.aim = X.readAim(X.packAim(aim)); const want = X.lob(f, f.in.aim, X.FULL, b.type, s); tap(s, f, 'punch'); let at = null, vy = 0;
      run(s, 1.2, () => { if (!at && vy < -2 && b.vy > vy + 2) at = { x: b.x, z: b.z }; vy = b.vy; }); return { at, want, d: Math.hypot(at.x, at.z), turn: Math.atan2(at.x, at.z) };
    };
    for (const aim of [{ x: 0, z: 1.5 }, { x: 1, z: 2.2 }, { x: -1.6, z: 1.6 }]) { const r = go(aim); near(r.at.x, aim.x, .35, 'lands at the mouse, x'); near(r.at.z, aim.z, .35, 'lands at the mouse, z'); near(r.at.x, r.want.x, .3, 'where the ring is, x'); near(r.at.z, r.want.z, .3, 'where the ring is, z'); }
    const far = go({ x: 0, z: 12 }), back = go({ x: .5, z: -3 }), held = go({ x: 0, z: 2 }, true), ledge = go({ x: 0, z: 2.4 }, false, { solids: [...FLAT.solids, X.solid([0, .5, 3], [3, .5, 1.2])] });
    near(ledge.at.z, 2.4, .4, 'and on a step up');
    assert.ok(far.d > 2.5 && far.d < 4.5, 'a far mouse is a full throw: ' + far.d.toFixed(1)); assert.ok(Math.abs(back.turn) < 1.3, 'never behind you: ' + back.turn.toFixed(2)); assert.ok(held.at.z > 1.4, 'holding the bomb key no longer lobs it backwards');
  }
  { // leaning into a throw carries it farther, and a snatched object has little swing in it
    const speed = (aim, held) => { const s = world({}, [0, 0]), f = s.men[0]; s.addBomb('normal', 0, .3, -.8); tap(s, f, 'grab'); run(s, held); const b = f.hold; f.in.mz = -aim; s.release(f); return -b.vz; };
    assert.ok(speed(1, .6) > speed(0, .6) * 1.2, 'leaning in');
    assert.ok(speed(0, .6) > speed(0, 0) * 1.3, 'just snatched');
  }
  { // a flying body bowls over whoever it meets, once, and the thrower gets the credit
    const s = world({}, [0, 0], [0, -2], [8, 8]), [a, b, c] = s.men; c.x = 0; c.z = 1.5;
    s.limp(a, 2); s.blame(a, 'p2'); for (const p of a.rag) { p.vz = -8; p.vy = 2; }
    run(s, .5);
    assert.ok(b.hp < 100 && b.hp > 70, 'bumped ' + b.hp); assert.equal(b.by, 'p2'); assert.ok(b.z < -2, 'carried along'); assert.equal(c.hp, 100);
    assert.equal(said(s, 'thud').filter(e => e[6] === 'p1').length >= 1, true); assert.equal(a.bowled.size, 1);
    const t = world({}, [0, 0], [0, -1]); t.limp(t.men[0], 2); run(t, .5); assert.equal(t.men[1].hp, 100, 'a body at rest hurts nobody');
  }
  { // grabbing somebody is heard from them too
    const s = world({}, [0, 1], [0, .1]); tap(s, s.men[0], 'grab'); assert.equal(said(s, 'grabbed')[0][6], 'p1');
  }
  { // A new host inherits the fraction of the arming delay already elapsed.
    const s=world({}), next=world({});
    s.addBomb('impact',0,6,0,{});
    run(s,.1);next.restore(s.pack());
    run(next,.05);assert.equal(said(next,'arm').length,0);
    run(next,.1);assert.equal(said(next,'arm').length,1);
  }
  { // impact bombs arm in flight: a point-blank touch only bounces
    const s = world({}, [0, 0], [0, -.8]), b = s.men[1]; s.addBomb('impact', 0, 1, -.2, { by: 'p0', vz: -5 }); run(s, .15); assert.equal(said(s, 'blast').length, 0); assert.equal(said(s, 'arm').length, 0); run(s, 1); assert.equal(said(s, 'arm').length, 1); assert.equal(said(s, 'blast').length, 1); assert.ok(b.hp < 100);
  }
  { // a sticky bomb squelches even when it is only set down, and only once
    const s = world({}, [5, 5]); s.addBomb('sticky', 0, .3, 0); run(s, 1); assert.equal(said(s, 'stick').length, 1); assert.equal(said(s, 'clunk').length, 0);
  }
  { // damage at the centre of each blast, less farther out
    // Ballistica's sum: 0.022 × mag × each body's (1 - distance / radius) × mass, the head counted five times.
    const dmg = (type, d) => { const s = world({}, [0, 0, { hp: 999 }]); s.men[0].hp = 999; s.blast(d, .6, 0, type, ''); return 999 - s.men[0].hp; };
    const by = (type, d) => { const s = BOMBS_R(type); let t = 0; for (const [m, h, w] of X.BODY) { const r = Math.hypot(d, h - .6 + .1 * X.UNIT); if (r < s.r) t += s.mag * (1 - r / s.r) * m * w; } return X.P.hpScale * t; };
    const BOMBS_R = k => X.BOMBS[k];
    for (const k of ['normal', 'sticky', 'ice', 'impact', 'mine', 'tnt']) { const v = by(k, 0); near(dmg(k, 0), v, .01, k); assert.ok(dmg(k, X.BOMBS[k].r * .7) < v * .5, k + ' falls off'); assert.equal(dmg(k, X.BOMBS[k].r + 1), 0); }
    near(dmg('normal', 0), 113, 2, 'a bomb in the belly kills'); assert.ok(dmg('normal', 1) > 60 && dmg('normal', 1) < 90, 'one a step away nearly does');
  }
  { // ice freezes for five seconds, and a frozen body breaks from a solid hit
    const s = world({}, [0, 0], [6, 6]), f = s.men[0]; s.blast(.5, .6, 0, 'ice', 'p1'); assert.ok(f.frozen > 4.9 && f.alive); const x = f.x; f.in.mz = 1; run(s, 4.8); assert.ok(f.frozen > 0 && f.z < 1, 'cannot walk'); run(s, .4); assert.equal(f.frozen, 0);
    s.freeze(f); s.hurt(f, 15, { by: 'p1' }); assert.ok(f.alive, 'a small knock leaves the ice'); s.hurt(f, 25, { by: 'p1' }); assert.ok(!f.alive); assert.equal(f.how, 'shatter');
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
    const d = s.addBomb('tnt', 0, 9, -9); run(s, 2); assert.ok(!d.gone && d.y < .6, 'a crate only goes off in a blast, however far it falls');
  }
  {
    const s=world({},[0,1],[0,.1]),[a,b]=s.men;
    b.safe=1;
    tap(s,a,'punch');run(s,.25);
    assert.equal(b.hp,100);
    assert.equal(said(s,'block').length,1);
    assert.equal(said(s,'block')[0][6],b.id);
  }
  for(const shield of [0,60,1]){   // none, holding, breaking on the blow
    const s=world({},[0,1],[0,.1]),[a,b]=s.men;
    tap(s,a,'grab'); assert.equal(b.held,a); a.shield=shield; s.events.length=0;
    b.in.punch=1; b.in.jump=1; a.holdT=0; b.in.grab=1; s.step();
    assert.equal(!!b.held,shield>0); assert.equal(a.hp,shield?100:94); assert.equal(a.holdT<.1,true);
    if(!shield)assert(!b.rag && !b.down,'punch escape restores control');
    run(s,.3); assert.equal(!!b.held,shield>0);
    const to=k=>said(s,k).filter(e=>e[6]==='p0');
    assert.equal(to('hurt').length,shield?0:1); if(!shield) assert.equal(to('hurt')[0][5],6);
    assert.equal(to('shield').length,shield?1:0); assert.equal(to('shieldBreak').length,shield===1?1:0);
    assert.equal(said(s,'punch').length,1); assert.equal(said(s,'swing').length,1);
    assert.equal(said(s,'swing')[0][5],2,'escape swing is never predicted');
  }
  { // A last-step drop can reach killY before the next predictive check.
    const s=world({},[0,0]), f=s.men[0];
    f.y=s.killY-.1;s.kill(f,'fall','');
    assert.equal(said(s,'falling').length,1);
    assert.equal(said(s,'die')[0][5],0);
  }
  {
    const s=world({},[0,1],[0,.1]),[a,b]=s.men;
    tap(s,a,'grab');a.holdT=X.P.hold-.1;tap(s,b,'jump');
    assert(!b.held && !b.rag && !b.down,'wriggle escape restores control');
    const bomb=s.addBomb('normal',0,0,0);
    s.take(a,bomb);s.carry();
    assert(Math.abs(bomb.y-a.y-X.P.bombHeight)<.001);
  }
  { // a blocked blow can't ride a wriggle timeout out of the grip on the same step
    const s=world({},[0,1],[0,.1]),[a,b]=s.men; tap(s,a,'grab'); a.shield=60; a.holdT=X.P.hold+1; tap(s,b,'punch'); assert.equal(said(s,'shield').length,1);
    const t=world({},[0,1],[0,.1]),[c,d]=t.men; tap(t,c,'grab'); c.shield=60; c.holdT=X.P.hold+1; d.in.punch=1; t.step(); assert.equal(d.held,c);
  }
  { // A host change preserves the protection immediately after release.
    const s=world({},[0,0],[0,-.8]),next=world({});
    s.men[0].freed='p1';s.men[0].freedT=s.t-.1;
    next.restore(JSON.parse(JSON.stringify(s.pack())));
    tap(next,next.men[0],'punch');run(next,.12);
    assert.equal(next.men[1].hp,100);
  }
  { // whoever was just let go can't be punched for a moment
    const s=world({},[0,0],[0,-.8]),[a,b]=s.men; a.freed=b.id; a.freedT=s.t; tap(s,a,'punch'); run(s,.2); assert.equal(said(s,'punch').length,0);
    run(s,.5); tap(s,a,'punch'); run(s,.2); assert.equal(said(s,'punch').length,1);
  }
  { // only the first body met pushes back, with BombSquad's fixed 400 for one step
    const s=world({},[0,0],[-.3,-.9],[.3,-.9]),a=s.men[0]; let back=0; tap(s,a,'punch'); run(s,.12,()=>{back=Math.max(back,a.vz);});
    assert.equal(said(s,'punch').length,2); near(back,400*X.TICK/X.P.mass*X.UNIT,.6,'one fixed rebound, then the feet grip');
  }
  { // the height of a blow decides which end of the body it throws
    const twist=at=>{ const s=world({},[0,0]),f=s.men[0]; s.hurt(f,20,{vz:-4,at,limp:1}); return f.rag[2].vz-f.rag[0].vz; };
    assert.ok(twist(1.3)<twist(.85),'high blow folds harder'); assert.ok(twist(.1)>0,'low blow sweeps the legs');
    near(twist(.85),twist(undefined),.01,'level blow unchanged');
  }
  { // a daze wears off half as fast in the air
    const s=world({},[0,0],[5,5]),[a,b]=s.men; s.limp(a,1); s.limp(b,1); for(const p of a.rag){p.y+=20;} run(s,.4);
    near(a.down,.8,.03,'airborne'); assert.ok(b.down<.7,'grounded '+b.down);
  }
  { // grab, carry, throw; a throw over the edge is a knockout for the thrower
    const s = world({ solids: [X.solid([0, -.5, 5], [6, .5, 6])] }, [0, -.1], [0, -.9]), [a, b] = s.men; const outs = []; s.onKill = (f, by, how) => outs.push([f.id, by, how]);
    tap(s, a, 'grab'); assert.equal(a.hold, b); run(s, .5); assert.ok(b.rag && b.rag[1].y > 1.3, 'overhead'); a.in.mz = -1; tap(s, a, 'grab'); a.in.mz = 0; assert.equal(b.held, null); run(s, 3); assert.deepEqual(outs, [['p1', 'p0', 'fall']]);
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
    assert.ok(drops.length >= 4 && drops.every(d => d[1] >= 2 && d[1] <= 6), JSON.stringify(drops)); drops.slice(1).forEach((d, i) => near(d[0] - drops[i][0], X.P.boxEvery, .05, 'every eight seconds')); assert.equal(said(s, 'power').length, 0, 'bots leave them');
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
    { // the rink skates as BombSquad's hockey maps do: no run, 8.16 m/s on ice grip of 3 m/s/s, and a long glide
      const s = new X.Sim(X.ARENAS.bbrink, { seed: 3 }); s.boxesOn = false; const f = s.add('p0'); s.spawn(f, [-9.5, 3, 0, -Math.PI / 2], 0); run(s, .3);
      f.in.mx = 1; f.in.run = 1; run(s, 1); near(Math.hypot(f.vx, f.vz), 3, .15, 'skating speed after 1 s'); assert.equal(f.gas, 0, 'nobody runs on the rink');
      run(s, 2); near(Math.hypot(f.vx, f.vz), X.P.skate, .05, 'skating top speed'); near(X.P.skate, 8.16, .01, '0.17 × 128 rad/s on a 0.3 ball');
      f.x = -9; f.in.mx = 0; f.in.run = 0; run(s, 1); near(Math.hypot(f.vx, f.vz), X.P.skate - 3, .15, 'a glide loses 3 m/s each second');
      const w = world({ solids: [X.solid([0, -.5, 0], [20, .5, 20], null, { ice: 1 })] }, [0, 0]), h = w.men[0]; h.in.mx = 1; h.in.run = 1; run(w, 1); assert.ok(h.gas > .5, 'other ice still runs'); }
    { // punching the puck: Ballistica's impulse with the speed term × 0.06, flat, on its 0.517 mass, so only a spin shoots it
      near(X.PUCK.mass, .517, .001, 'puck mass'); const puck = (moving) => { const s = new X.Sim(X.ARENAS.bbrink, { seed: 3 }); s.boxesOn = false; const f = s.add('p0'); s.spawn(f, [-9.5, 3, 0, -Math.PI / 2], 0); const o = s.addThing('puck', 6, 3, 0); run(s, .3);
        if (moving) { f.in.mx = 1; f.in.run = 1; let n = 0; while (o.x - f.x > 1.95 && n++ < 900) s.step(); } else { f.x = o.x - 1.3; run(s, .5); }
        f.in.punch = 1; let v = 0; for (let i = 0; i < 30 && !v; i++) { s.step(); f.in.punch = 0; if (Math.hypot(o.vx, o.vz) > .01) v = [Math.hypot(o.vx, o.vz), o.vy, Math.hypot(f.vx, f.vz)]; } return v; };
      const [still, up, back] = puck(0); near(still, .92, .1, 'a standing jab nudges the puck'); near(up, 0, .01, 'only sideways'); near(back, 1.36, .05, 'half the kick-back on the rink');
      assert.ok(puck(1)[0] < 1.5, 'a straight skating punch barely adds'); }
    for(const side of [-1,1]){
      const s=world(X.ARENAS.bbquilt,[0,0]), f=s.men[0];
      const ball=s.addThing('ball',0,0,0);
      s.take(f,ball);
      Object.assign(f,{yaw:-side*Math.PI/2,vx:side*X.P.run,og:true,tookT:-1});
      f.in.mx=side;
      s.release(f);
      assert(ball.vx*side>10);
      run(s,.9,()=>assert(ball.x*side<3.86,'midfield throw intercepted by padding'));
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]){
      const s=world(X.ARENAS.bbquilt,[0,0]),f=s.men[0];
      Object.assign(f,{x:dx*11,z:dz*4.4,y:1.5,vx:dx*18,vz:dz*18});
      const ball=s.addThing('ball',f.x,f.z,2);
      ball.vx=24*dx;ball.vz=24*dz;
      run(s,.3,()=>{for(const o of [ball,f])assert(Math.abs(o.x)<11.96 && Math.abs(o.z)<5.31,'closed football stands');});
    }
    for(const list of ['teams','coop']){
      const m=match('bbquilt','football',list,4),o=m.sim.things[0];
      const f=m.put('p0',[10.6,0]);m.sim.take(f,o);
      m.sim.kill(m.sim.man('p1'),'blast','p0');
      m.go(2.1);
      for(const p of m.players){
        const a=m.sim.man(p.id);
        assert(a.alive && a.hp===100 && !m.g.r[p.id]);
        assert(m.side(a.team)==='blue'?a.x>5:a.x< -5);
      }
      assert(!o.held && Math.abs(o.x)<.1);
    }
    { const m = match('bbquilt', 'football', 'teams', 2), o = m.sim.things[0], f = m.put('p0', [8, 0]); m.sim.take(f, o); m.put('p0', [10.5, 0]); m.sim.take(f, o); m.go(.1); assert.equal(m.g.s.red, 7, 'touchdown'); m.go(2.2); o.last = 'p0'; o.x = 10.6; o.z = 2; m.go(.05); assert.equal(m.g.s.red, 10, 'thrown over');m.put('p1',[-5,1]);m.go(2.1);assert(m.sim.man('p1').x>5,'field goal resets defenders too'); }
    { const m = match('bbloop', 'race', 'ffa', 2), L = m.arena.laps; m.g.drop = 999; for (let i = 0; i < 9; i++) { m.put('p0', L[i]); m.go(.05); } assert.equal(m.g.s.p0, 1, 'one lap'); assert.ok(m.sim.man('p0').alive); m.put('p0', L[3]); m.go(.05); assert.ok(!m.sim.man('p0').alive, 'a shortcut costs you'); m.put('p1', L[1]); m.go(.05); assert.equal(m.g.cp.p1, 2, 'one missed gate is forgiven'); }
    { const m = match('bbcross', 'elim', 'ffa', 3); m.sim.kill(m.sim.man('p2'), 'blast', ''); m.sim.kill(m.sim.man('p1'), 'blast', 'p0'); m.go(.05); assert.equal(m.result.key, 'p0'); assert.deepEqual(m.standing(), ['p0', 'p1', 'p2'], 'later is better'); }
    { const m = match('bbswitch', 'runaround', 'coop', 1); m.go(2.2); assert.equal(m.g.w, 1); m.go(.5); const e = m.foes()[0], P = m.arena.path; e.leg = P.length - 1; Object.assign(e, { x: P[5][0], z: P[5][1], y: 0, rag: null }); m.step(); assert.ok(m.g.gate < 12, 'one through the gate'); }
    { const m = match('bbtable', 'onslaught', 'coop', 2); m.go(3); m.sim.kill(m.sim.man('p1'), 'blast', ''); m.go(.1); assert.ok(!m.result); m.g.q.length = 0; for (const f of m.foes()) m.sim.kill(f, 'blast', 'p0'); m.go(4.3); assert.ok(m.sim.man('p1').alive, 'a cleared wave brings everyone back'); assert.equal(m.g.w, 2); }
  }
  {
    const players=['a','b','c'].map(id=>({id}));
    const m=new X.Match('bbyard','parcel',players,{list:'teams',seed:2});
    const [a,b,c]=m.sim.men,o=m.sim.things[0];
    m.sim.take(a,o);m.game.step(m);m.g.fuse=4;
    m.sim.letGo(a);m.sim.take(c,o);m.game.step(m);
    near(m.g.fuse,6-X.DT,.001,'friendly handoff');
    const saved=new X.Match('bbyard','parcel',players,{list:'teams',from:{...m.sim.pack(),g:m.g}});
    assert.equal(saved.sim.things[0].held.id,'c');assert.equal(saved.g.passes,1);
    [c.x,c.z,c.y]=m.arena.flags.blue[0];m.game.step(m);
    assert.equal(m.g.s.red,1);assert.equal(o.held,null);assert.deepEqual(m.g.scored.slice(0,3),['delivery','red','c']);
    m.sim.take(b,o);m.g.fuse=.001;m.game.step(m);
    assert.equal(m.g.fuse,0);assert.equal(said(m.sim,'blast').length,1);
    m.g.s.red=m.g.goal-1;m.sim.take(c,o);[c.x,c.z,c.y]=m.arena.flags.blue[0];
    m.game.step(m);
    assert.equal(m.result.key,'red');assert.equal(m.g.scored[3],m.g.finished);
    const t=new X.Match('bbyard','practice',[players[0]],{list:'coop'});
    assert.equal(t.foes().length,3);
    t.sim.kill(t.foes()[0],'punch','a');runPractice(t);
    function runPractice(t){for(let i=0;i<180;i++)t.step();}
    assert.equal(t.foes().filter(f=>f.alive).length,3);
    assert.equal(t.g.s.us,1);
  }
  assert.equal(Object.keys(X.GAMES).length, 17); for (const k in X.GAMES) for (const l of X.GAMES[k].lists) assert.ok(X.arenasFor(l, k).length, k + ' ' + l + ' has an arena');
  { // A huge hit carries through a shield; an ordinary one is soaked whole.
    const s = world({}, [0, 0], [5, 0]), [a, b] = s.men;
    s.apply(a, 'shield'); s.hurt(a, 100, { vx: 10 }); assert.equal(a.hp, 100); assert.equal(a.shield, 0); near(a.vx, 0, .01, 'a shield soaks the push too');
    s.apply(b, 'shield'); s.events.length = 0; s.hurt(b, 160, { vx: 10 });
    assert.equal(b.hp, 100 - (160 - X.P.shield - X.P.spill)); assert.equal(said(s, 'shieldBreak').length, 1); assert.equal(said(s, 'hurt').length, 1);
    near(b.vx, 10 * (160 - X.P.shield - X.P.spill) / 160, .01, 'only the share that broke through pushes');
    s.apply(b, 'shield'); b.hp = 100; s.hurt(b, 263, {}); assert.ok(!b.alive, 'a mine beats a shield');
  }
  { // Any wound sets off a curse.
    const s = world({}, [0, 0], [8, 0]), [a, b] = s.men;
    s.apply(a, 'curse'); run(s, .5); assert.ok(a.alive);
    s.hurt(a, 4, { by: b.id }); assert.ok(a.alive, 'a moment to fly first'); run(s, X.P.hitFuse + .05);
    assert.ok(!a.alive); assert.equal(a.how, 'curse'); assert.equal(said(s, 'blast').length, 1);
    s.apply(b, 'curse'); s.hurt(b, 200, {}); assert.equal(b.how, 'curse', 'a killing blow sets it off at once'); assert.equal(said(s, 'blast').length, 2);
  }
  { // Shattering a cursed fighter produces one knockout and one explosion.
    const s=world({},[0,0]), f=s.men[0];
    s.apply(f,'curse');s.freeze(f);s.hurt(f,25,{});
    run(s,.25);
    assert.equal(f.how,'shatter');
    for(const k of ['die','shatter','blast'])assert.equal(said(s,k).length,1,k);
  }
  { // Punching a live impact bomb or an armed mine sets it off; other bombs are only batted away.
    for (const [type, more, goes] of [['impact', { age: 1 }, true], ['mine', { armed: -1 }, true], ['impact', { age: 0 }, false], ['mine', { armed: 0 }, false], ['normal', { age: 1 }, false]]) {
      const s = world({}, [0, 0]), f = s.men[0], q = s.addBomb(type, 0, type === 'mine' ? .16 : .85, -.75, Object.assign({ by: 'x' }, more));
      if (type !== 'mine') q.vy = 1.5;
      // (a fresh impact bomb turns touchy 0.2 s after it is made, so look before then)
      tap(s, f, 'punch'); run(s, more.age === 0 ? .1 : .25);
      assert.equal(!s.bombs.includes(q), goes, `${type} ${JSON.stringify(more)}`);
      if (goes) assert.equal(said(s, 'blast')[0][6], f.id, 'whoever punched it gets the credit');
    }
  }
  { // A solid knock shakes loose whatever was carried, a graze or a shielded hit doesn't.
    const s = world({}, [0, 0]), f = s.men[0];
    tap(s, f, 'bomb'); const q = f.hold; assert.ok(q);
    s.hurt(f, X.P.fumble - 1, {}); assert.equal(f.hold, q);
    s.apply(f, 'shield'); s.hurt(f, 20, {}); assert.equal(f.hold, q); f.shield = 0;
    q.free = 5; s.hurt(f, X.P.fumble, {}); assert.equal(f.hold, null); assert.equal(q.held, null); assert.equal(q.free, 0, 'a dropped bomb arms afresh'); assert.ok(!f.rag);
    const flag = s.addThing('flag', 0, 0, 0); s.take(f, flag); s.hurt(f, 8, {}); assert.equal(flag.held, null);
  }
  { // A cursed box is followed by a medical one, also after a change of host.
    let rolls = 0; const s = new X.Sim(FLAT, { rand: () => { rolls++; return .9999; } });
    assert.equal(s.boxType(), 'curse');
    const t = new X.Sim(FLAT, { rand: () => .9999 }); t.restore(JSON.parse(JSON.stringify(s.pack())));
    assert.equal(t.boxType(), 'med'); assert.equal(t.boxType(), 'curse');
    assert.equal(s.boxType(), 'med'); assert.equal(rolls, 1);
  }
  { // A bot aims its throws: the bomb goes off on a standing target near or far, and the thrower backs clear.
    for (const [D, type] of [[3, 'normal'], [5, 'normal'], [7, 'normal'], [5, 'impact']]) {
      const s = world({ view: [-19, 19, 0, 0, -19, 19] }, [0, 0], [D, 1]), [f, g] = s.men, B = new X.Brain({ sim: s, arena: s.arena, game: {} }, f); let at = null, vy = 0;
      f.type = type; s.pull(f);
      run(s, 4, () => { if (at) { f.in = X.blank(); return; } f.in = B.think(); const e = said(s, 'blast')[0]; if (e) at = [e[2], e[4], g.x, g.z]; });
      assert.ok(at, `${type} at ${D} m goes off`); near(Math.hypot(at[0] - at[2], at[1] - at[3]), 0, 1.3, `${type} thrown ${D} m`);
      assert.ok(g.hp < 90, `${type} at ${D} m hurts them`); assert.equal(f.hp, 100, `${type} at ${D} m spares the thrower`);
    }
  }
}

// Bots run with a BombSquad run that turns wide and skids, so they must stop short of ledges on their own.
if (!only || only === 'rules') {
  const m = new X.Match('bbyard', 'dm', Array.from({ length: 6 }, (_, i) => ({ id: 'p' + i, cl: i, bot: true })), { list: 'ffa', len: 0, seed: 21 }); let self = 0;
  const onK = m.sim.onKill; m.sim.onKill = (f, by, how) => { if (how === 'fall' && !by) self++; if (onK) onK.call(m.sim, f, by, how); };
  for (let n = 0; n < 60 * 60 && !m.result; n++) { m.step(); m.news.length = 0; m.sim.events.length = 0; }
  assert.ok(self <= 3, self + ' bots ran off a ledge by themselves');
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
console.log('bomb: physics, six bombs, nine powerups, seventeen games and bot matches on ' + (only === 'rules' ? 'no arena' : only || 'every arena'));
