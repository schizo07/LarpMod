'use strict';
// Wobble Royale physics checks. These need the Rapier package, which LarpMod doesn't install by default:
//   npm install --no-save @dimforge/rapier3d-compat@0.21.0 && node tests/brawl.js
// Without it the test prints a note and passes, so `npm test` still works on a fresh copy.
const assert = require('assert').strict;
let R;
try { R = require('@dimforge/rapier3d-compat'); } catch (e) {
  console.log('brawl: skipped (install @dimforge/rapier3d-compat to run the physics checks)');
  process.exit(0);
}
const B = require('../src/brawl/sim.js');
require('../src/brawl/bots.js');

function world() {
  const sim = new B.Sim(R);
  sim.addBox(0, -.5, 0, 8, .5, 8);
  // the wobble starts at a random point in play; here every run is the same
  const add = sim.addFighter.bind(sim); sim.addFighter = (id, o) => { const f = add(id, o); f.s.seed = sim.fighters.length * 6 - 3; return f; };
  return sim;
}
const run = (sim, n, fn) => { for (let i = 0; i < n; i++) { if (fn) fn(i); sim.step(); } };

(async () => {
  await R.init();

  { // stands up on its own and walks at about the set speed
    const sim = world(), a = sim.addFighter('a');
    run(sim, 300);
    assert.ok(a.bodies[2].translation().y > 1.25, 'head stays up while standing');
    run(sim, 110, () => sim.setInput(a, { mz: 1 }));
    const v = a.bodies[0].linvel();
    assert.ok(Math.hypot(v.x, v.z) > 2.4, 'walks forward');
    assert.ok(a.bodies[2].translation().y > 1.2, 'head stays up while walking');
  }

  const hits = sim => sim.events.filter(e => e.t === 'hit');
  const pair = (z, x) => { const sim = world(), a = sim.addFighter('a'), b = sim.addFighter('b', { x: x || 0, z, yaw: Math.PI }); a.s.seed = 3; b.s.seed = 9; run(sim, 60); return [sim, a, b]; };
  // one arm out to one side, then swept across at `speed` rad/s; the aim only changes every `every` steps
  function sweep(z, side, dir, speed, every) {
    const [sim, a, b] = pair(z); let yaw = -1.2 * dir, sent = yaw;
    for (let i = 0; i < 20 + 144 / speed + 25; i++) {
      if (i > 20 && Math.abs(yaw + 1.2 * dir) < 2.4) yaw += dir * speed / 60;
      if (i % (every || 1) === 0) sent = yaw;
      sim.setInput(a, { yaw: sent, pitch: .05, [side]: 1 }); sim.step();
    }
    return { sim, a, b, hits: hits(sim) };
  }

  { // buttons alone never hurt anybody: clicking, holding, mashing and walking into someone with both arms out
    for (const z of [.5, .7, .9]) for (const on of [i => i % 10 < 3, i => i % 60 < 40, () => true]) {
      const [sim, a, b] = pair(z);
      run(sim, 240, i => sim.setInput(a, { yaw: 0, pitch: .05, mz: i % 90 < 45 ? .6 : -.3, gl: on(i) ? 1 : 0, gr: on(i + 5) ? 1 : 0 }));
      assert.equal(hits(sim).length, 0, 'no hit without a swing'); assert.equal(b.s.stam, 100); sim.free();
    }
    // turning with both hands down is not a swing either, and small aim jitter isn't one
    const [sim, a] = pair(.6);
    run(sim, 200, i => sim.setInput(a, { yaw: Math.sin(i / 8) * 1.2, pitch: 0 })); assert.equal(hits(sim).length, 0, 'arms down');
    run(sim, 200, i => sim.setInput(a, { yaw: (i % 2) * .05, pitch: 0, gl: 1 })); assert.equal(hits(sim).length, 0, 'jitter');
    // aim help moves the arms but is not a swing
    run(sim, 200, i => sim.setInput(a, { yaw: .8, ay: i % 40 < 20 ? -.8 : 0, ap: i % 30 < 15 ? .3 : 0, gl: 1 })); assert.equal(hits(sim).length, 0, 'aim help');
  }

  { // a swung arm hits, from either hand, in both directions and at any normal range and speed
    let n = 0, landed = 0; const by = { gl: 0, gr: 0 }, dmg = { 5: [], 14: [] };
    for (const side of ['gl', 'gr']) for (const dir of [-1, 1]) for (const z of [.6, .7, .8]) for (const speed of [5, 9, 14]) {
      const r = sweep(z, side, dir, speed); n++;
      if (r.hits.length) { landed++; by[side]++; if (dmg[speed]) dmg[speed].push(r.hits[0].dmg / (r.hits[0].part === 'head' ? 1.6 : r.hits[0].part.includes('_') ? .5 : 1)); }
      assert.ok(r.hits.length < 2, 'one swing hits one person once'); r.sim.free();
    }
    const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
    console.log('brawl: swings landed', landed + '/' + n, by, 'mean damage slow', mean(dmg[5]).toFixed(1), 'fast', mean(dmg[14]).toFixed(1));
    assert.ok(landed / n > .8, 'swings land'); assert.ok(Math.min(by.gl, by.gr) >= 13, 'both hands work');
    assert.ok(mean(dmg[14]) > mean(dmg[5]) * 1.15, 'faster swings hit harder');
    assert.equal(sweep(1.5, 'gl', 1, 9).hits.length, 0, 'out of reach is out of reach');
  }

  { // a swing sent 20 times a second still lands
    let ok = 0; for (const side of ['gl', 'gr']) for (const dir of [-1, 1]) for (const z of [.6, .75]) { const r = sweep(z, side, dir, 8, 3); if (r.hits.length) ok++; r.sim.free(); }
    assert.ok(ok >= 6, 'network-rate swings land ' + ok + '/8');
  }

  { // stretched-out arms get there quickly, stay still, and the body keeps up with a turning aim
    const sim = world(), a = sim.addFighter('a'); run(sim, 60);
    const tip = () => B.math.toWorld(a.bodies[6], B.HAND_TIP), chest = () => { const q = a.bodies[1].rotation(), v = B.math.qrot(q, { x: 0, y: 0, z: 1 }); return Math.atan2(v.x, v.z); };
    let out = -1, move = 0, last = null;
    run(sim, 90, i => { sim.setInput(a, { yaw: 0, pitch: .05, gr: 1 }); const t = tip(); if (out < 0 && t.z - a.xf[9] > .4) out = i; });
    for (const arms of [{ gl: 1, gr: 0 }, { gl: 0, gr: 1 }, { gl: 1, gr: 1 }]) for (const pitch of [.05, -.6, .8]) {
      run(sim, 90, i => { sim.setInput(a, Object.assign({ yaw: 0, pitch }, arms)); const t = B.math.toWorld(a.bodies[arms.gr ? 6 : 4], B.HAND_TIP); if (i > 60) move = Math.max(move, Math.hypot(t.x - last.x, t.y - last.y, t.z - last.z) * 60); last = t; });
    }
    run(sim, 30, () => sim.setInput(a, { yaw: 0, pitch: 0, gl: 0, gr: 1 }));
    assert.ok(out > 0 && out < 15, 'out within a quarter of a second, took ' + out + ' steps'); assert.ok(move < 1, 'a resting arm does not shake: ' + move.toFixed(2) + ' m/s');
    let lag = 0, yaw = 0; run(sim, 40, () => { yaw += .1; sim.setInput(a, { yaw }); const d = yaw + .7 - chest(); if (yaw > 1) lag = Math.max(lag, Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))); });   // the reaching shoulder leads by .7
    assert.ok(lag < .5, 'the chest follows the aim, behind by ' + lag.toFixed(2));
  }

  { // punches and kicks: the way you move picks the move, a tap throws it, and each one does its job
    const go = (mx, mz, btn, z, seed, air, hold) => {
      const sim = new B.Sim(R, { moves: 1 }); sim.addBox(0, -.5, 0, 12, .5, 12); const a = sim.addFighter('a'), b = sim.addFighter('b', { z, yaw: Math.PI }); a.s.seed = seed; b.s.seed = seed + 5;
      const st = (n, i) => run(sim, n, () => sim.setInput(a, Object.assign(B.blankInput(), { pitch: .05 }, i)));
      st(50); if (air) { st(1, { jump: 1 }); st(9); }
      const q = { ...b.bodies[0].translation() }, o = { a, b, sim, low: 9, top: 0, mine: 9, kind: '' };
      st(hold || 5, { mx, mz, [btn]: 1 }); for (let k = 0; k < 70; k++) { st(1); if (a.s.mv) o.kind = a.s.mv.k; o.low = Math.min(o.low, b.bodies[2].translation().y); o.top = Math.max(o.top, b.bodies[0].translation().y); o.mine = Math.min(o.mine, a.bodies[2].translation().y); }
      const p = b.bodies[0].translation(); o.x = p.x - q.x; o.z = p.z - q.z; o.hits = hits(sim); return o;
    };
    const want = [['jab', 0, 0, 'gl'], ['haymaker', 0, 1, 'gr'], ['hook', 1, 0, 'gl'], ['hook', -1, 0, 'gr'], ['uppercut', 0, -1, 'gr'], ['slam', 0, 0, 'gr', 1], ['front', 0, 0, 'kick'], ['lunge', 0, 1, 'kick'], ['roundhouse', 1, 0, 'kick'], ['roundhouse', -1, 0, 'kick'], ['sweep', 0, -1, 'kick']], seen = {};
    for (const [k, mx, mz, btn, air] of want) for (const z of [.7, .85]) for (const seed of [1, 7]) {
      const o = go(mx, mz, btn, z, seed, air); assert.equal(o.kind || o.hits[0]?.kind, k); assert.equal(o.hits.length, 1, k + ' hits once from ' + z + ' m'); assert.equal(o.hits[0].kind, k);
      assert.ok(o.mine > .8, k + ' leaves its owner standing'); (seen[k + (mx || '')] = seen[k + (mx || '')] || []).push(o); o.sim.free();
    }
    const mean = (k, f) => seen[k].reduce((n, o) => n + f(o), 0) / seen[k].length;
    assert.ok(mean('front', o => o.z) > mean('jab', o => o.z) * 1.8, 'a kick shoves further than a jab'); assert.ok(mean('uppercut', o => o.top) > .9, 'an uppercut lifts them'); assert.ok(mean('sweep', o => o.low) < .5, 'a sweep puts them on the floor');
    assert.ok(mean('hook1', o => o.x) < -.1 && mean('hook-1', o => o.x) > .1, 'a hook sends them the way it swings');
    const far = go(0, 0, 'gl', 1.6, 3); assert.equal(far.hits.length, 0, 'out of reach'); assert.equal(far.b.s.stam, 100);
    const held = go(0, 0, 'gl', .7, 3, 0, 60); assert.equal(held.hits.length, 0, 'holding the button is a reach, not a punch');
    // a jab beats a haymaker that is still winding up
    const s = new B.Sim(R, { moves: 1 }); s.addBox(0, -.5, 0, 12, .5, 12); const a = s.addFighter('a'), b = s.addFighter('b', { z: .7, yaw: Math.PI }); run(s, 50);
    for (let i = 0; i < 60; i++) { s.setInput(a, Object.assign(B.blankInput(), { mz: i < 8 ? 1 : 0, gl: i < 2 ? 1 : 0 })); s.setInput(b, Object.assign(B.blankInput(), { yaw: Math.PI, gr: i > 2 && i < 5 ? 1 : 0 })); s.step(); }
    assert.deepEqual(hits(s).map(e => e.by + e.kind), ['bjab'], 'a jab stops a wind-up');
    // the same buttons do nothing of the kind in the games that only borrow these bodies
    const plain = world(), c = plain.addFighter('c'); plain.addFighter('d', { z: .7, yaw: Math.PI }); run(plain, 50); run(plain, 80, i => plain.setInput(c, { gl: i % 10 < 4 ? 1 : 0, kick: i % 20 < 4 ? 1 : 0 })); assert.equal(hits(plain).length, 0);
  }

  { // jump and headbutt presses a moment too early still count
    const sim = world(), a = sim.addFighter('a'); run(sim, 60);
    run(sim, 1, () => sim.setInput(a, { jump: 1 })); run(sim, 5, () => sim.setInput(a, { jump: 0 })); assert.ok(a.s.air, 'jumps at once');
    let up = 0; run(sim, 90, () => { const near = !a.s.grounded && a.bodies[0].linvel().y < 0 && a.s.ground < .95 && a.s.ground > .86; if (near && !up) { up = 1; sim.setInput(a, { jump: 1 }); } else sim.setInput(a, { jump: 0 }); if (up && a.s.jumpT > 0) up = 2; });
    assert.equal(up, 2, 'a press just before landing jumps on landing');
  }

  { // swinging back and forth wears down stability until a knockout; knockouts get longer
    const [sim, a, b] = pair(.65);
    run(sim, 900, i => { const p = b.bodies[1].translation(), q = a.bodies[0].translation(), dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), k = d > .6 ? 1 : 0; sim.setInput(a, { yaw: Math.atan2(dx, dz) + Math.sin(i / 60 * Math.PI * 2 * 1.4) * 1.1, pitch: .05, gr: 1, mx: dx / d * k, mz: dz / d * k }); });
    assert.ok(hits(sim).length > 4, 'swings land'); assert.ok(b.s.koN >= 1, 'swings cause a knockout');
    const durs = [];
    const c = world(), x = c.addFighter('x');
    for (let k = 0; k < 4; k++) { c.damage(x, 200, null); durs.push(x.s.koDur); x.s.ko = .001; c.step(); }
    assert.deepEqual(durs, [2.5, 4, 5.5, 7], 'knockout lengths escalate and cap at 7 s');
  }

  { // holding both buttons grabs the other fighter; walking back drags them
    const sim = world(), a = sim.addFighter('a'), b = sim.addFighter('b', { z: .85, yaw: Math.PI });
    run(sim, 60);
    run(sim, 90, () => sim.setInput(a, { yaw: 0, gl: 1, gr: 1 }));
    assert.ok(a.s.arms.l.mode === 'held' || a.s.arms.r.mode === 'held', 'a hand grabs');
    const z0 = b.bodies[0].translation().z;
    run(sim, 120, () => sim.setInput(a, { yaw: 0, gl: 1, gr: 1, mz: -1 }));
    assert.ok(b.bodies[0].translation().z < z0 - .8, 'grabbed fighter is dragged');
  }

  for (const out of [false, true]) { // two hands and Space carry somebody overhead, awake or out cold on the floor, and letting go throws them
    const sim = world(), a = sim.addFighter('a'), b = sim.addFighter('b', { z: .8, yaw: Math.PI }), at = i => b.bodies[i].translation();
    const yaw = () => Math.atan2(at(1).x - a.bodies[0].translation().x, at(1).z - a.bodies[0].translation().z);
    run(sim, 60);
    if (out) {
      sim.damage(b, 200, null); b.s.ko = b.s.koDur = 20; run(sim, 80);
      run(sim, 120, () => { const d = Math.hypot(at(1).x - a.bodies[0].translation().x, at(1).z - a.bodies[0].translation().z), w = yaw(), k = d > .45 ? .6 : 0; sim.setInput(a, { yaw: w, mx: Math.sin(w) * k, mz: Math.cos(w) * k }); });
    }
    const y = yaw();
    run(sim, 40, () => sim.setInput(a, { yaw: y, pitch: out ? -1 : .1, gl: 1, gr: 1, mx: 0, mz: 0 }));
    run(sim, 100, () => sim.setInput(a, { pitch: .1, jump: 1 }));
    assert.ok(a.s.lifting, 'lifting'); assert.ok(at(1).y > 1.4, 'carried above the shoulders'); assert.ok(a.bodies[0].translation().y < .9, 'without taking off');
    const x0 = at(1).x, z0 = at(1).z;
    run(sim, 90, () => sim.setInput(a, { gl: 0, gr: 0, jump: 0 }));
    assert.ok(Math.hypot(at(1).x - x0, at(1).z - z0) > 1.4, 'thrown');
    assert.ok(sim.events.some(e => e.t === 'throw'));
  }

  { // whoever is being carried can be eliminated at any moment
    const sim = world(), a = sim.addFighter('a'), b = sim.addFighter('b', { z: .8, yaw: Math.PI });
    run(sim, 60); run(sim, 40, () => sim.setInput(a, { yaw: 0, pitch: .1, gl: 1, gr: 1 })); run(sim, 40, () => sim.setInput(a, { jump: 1 }));
    assert.ok(a.s.lifting); sim.eliminate(b, 'fall'); run(sim, 20); assert.ok(!a.s.lifting);
  }

  { // falling off the platform eliminates
    const sim = world(), a = sim.addFighter('a');
    run(sim, 420, () => sim.setInput(a, { mz: 1 }));
    assert.equal(a.s.alive, false, 'walking off the edge eliminates');
    assert.ok(sim.events.some(e => e.t === 'elim'), 'elimination event');
  }

  { // compact network input survives a round trip
    const i = { mx: .5, mz: -1, yaw: 1.2, pitch: -.4, gl: 1, gr: 0, jump: 1, head: 0, kick: 1 };
    const o = B.unpackInput(B.packInput(i));
    for (const k of ['gl', 'gr', 'jump', 'head', 'kick']) assert.equal(o[k], i[k]);
    assert.ok(Math.abs(o.mx - .5) < .01 && Math.abs(o.yaw - 1.2) < .001 && Math.abs(o.pitch + .4) < .02);
  }

  { // one hand holds on while the other arm swings
    const [sim, a, b] = pair(.65);
    run(sim, 60, () => sim.setInput(a, { yaw: 0, pitch: .05, gl: 1 })); assert.equal(a.s.arms.l.otherF, b, 'left hand holds'); sim.events.length = 0;
    run(sim, 200, i => sim.setInput(a, { yaw: i < 20 ? -i * .055 : -Math.cos((i - 20) / 60 * Math.PI * 3) * 1.1, pitch: .1, gl: 1, gr: i > 10 ? 1 : 0 }));   // wind up, then swing
    assert.equal(a.s.arms.l.otherF, b, 'and the other keeps its hold');
    assert.ok(hits(sim).length > 0, 'the free hand hits');
  }

  { // shoved over the edge, a stretched-out hand catches the ledge and hauls its owner back up; a hard shove is still out
    for (const [shove, saved] of [[2.5, true], [6, false]]) {
      const sim = world(), a = sim.addFighter('a', { z: 7.8, yaw: Math.PI }); a.s.seed = 1; run(sim, 40);
      a.bodies.forEach(b => b.setLinvel({ x: 0, y: 1, z: shove }, true)); let held = 0, low = 9;
      run(sim, 260, i => { if (held || a.s.arms.l.mode === 'held' || a.s.arms.r.mode === 'held') held++; low = Math.min(low, a.xf[1]); sim.setInput(a, i < 12 ? { yaw: Math.PI } : { yaw: Math.PI, pitch: .2, mz: -1, gl: 1, gr: 1, jump: held > 25 ? 1 : 0 }); });
      assert.equal(held > 0, saved, 'catches the edge'); assert.equal(a.s.alive, saved);
      if (saved) { assert.ok(low < 0, 'really was hanging'); assert.ok(a.bodies[0].translation().y > .3 && a.bodies[0].translation().z < 8, 'climbs back up'); assert.ok(a.s.arms.l.mode !== 'held' && a.s.arms.r.mode !== 'held', 'and lets go'); }
    }
  }

  // Real ledges include swinging pods, kinematic decks and a conveyor. Start
  // after the ropes/decks retract, then climb with the camera facing away.
  require('../src/brawl/arenas.js');
  for (const both of [0,1]) for (const [key,x,z,start] of [['kiln',0,4,0],['observatory',0,5.4,0],
    ['ring',.75,4.5,12.05],['gondola',3.05,1.3,0],['grinder',1,2.1,50]]) {
    const arena=B.ARENAS[key], sim=new B.Sim(R,{killY:arena.killY});
    const clock={A:start,T:60,seed:17}, stage=arena.build(sim,clock);
    sim.movers.push(dt=>{stage.update(dt); clock.A+=dt;});
    const f=sim.addFighter('a',{x,z:z-.2,yaw:Math.PI});
    f.s.seed=1;
    run(sim,40);
    f.bodies.forEach(b=>b.setLinvel({x:0,y:1,z:2.9},true));
    let held=0, climbed=false, landed=false;
    run(sim,180,i=>{
      if(f.s.arms.l.support || f.s.arms.r.support) held++;
      if(f.s.climbing) climbed=true;
      if(climbed && f.s.grounded && !f.s.climbing && f.xf[1]>.37 && f.xf[2]<z) landed=true;
      sim.setInput(f,i<12 ? {yaw:Math.PI} :
        {yaw:held>1?0:Math.PI,pitch:.2,gl:1,gr:both,jump:held>1?1:0});
    });
    assert(landed,key+' must return the fighter to the deck');
    sim.free();
  }

  { // four bots brawl for 20 s without the simulation blowing up
    const sim = world(), bounds = { minX: -8, maxX: 8, minZ: -8, maxZ: 8 };
    const bots = [[-2, -2], [2, -2], [-2, 2], [2, 2]].map(([x, z], k) => new B.Bot(sim, sim.addFighter('b' + k, { x, z }), { bounds }));
    run(sim, 1200, () => bots.forEach(b => sim.setInput(b.f, b.think(B.DT))));
    assert.ok(hits(sim).filter(e => e.kind === 'swing').length > 3, 'bots land swings');
    for (const b of bots) for (const body of b.f.bodies) { const t = body.translation(); assert.ok(Number.isFinite(t.x + t.y + t.z), 'no NaN'); }
  }

  console.log('brawl: all physics checks passed');
})().catch(e => { console.error(e); process.exit(1); });
