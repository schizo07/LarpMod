'use strict';
// Wobble Brawl physics checks. These need the Rapier package, which LarpMod doesn't install by default:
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

  { // punching wears down stability until a knockout; knockouts get longer
    const sim = world(), a = sim.addFighter('a'), b = sim.addFighter('b', { z: .85, yaw: Math.PI });
    run(sim, 60);
    run(sim, 900, i => sim.setInput(a, { yaw: 0, pitch: .1, gl: i % 24 < 4 ? 1 : 0, gr: i % 24 >= 12 && i % 24 < 16 ? 1 : 0 }));
    assert.ok(sim.events.some(e => e.t === 'hit'), 'punches land');
    assert.ok(b.s.koN >= 1, 'punches cause a knockout');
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

  { // four bots brawl for 20 s without the simulation blowing up
    const sim = world(), bounds = { minX: -8, maxX: 8, minZ: -8, maxZ: 8 };
    const bots = [[-2, -2], [2, -2], [-2, 2], [2, 2]].map(([x, z], k) => new B.Bot(sim, sim.addFighter('b' + k, { x, z }), { bounds }));
    run(sim, 1200, () => bots.forEach(b => sim.setInput(b.f, b.think(B.DT))));
    for (const b of bots) for (const body of b.f.bodies) { const t = body.translation(); assert.ok(Number.isFinite(t.x + t.y + t.z), 'no NaN'); }
  }

  console.log('brawl: all physics checks passed');
})().catch(e => { console.error(e); process.exit(1); });
