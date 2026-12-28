// Guess Who host rules on a flat test yard. Run with node tests/guesswho.js
'use strict';
const assert = require('assert').strict;
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} } };
require('../src/maps.js'); require('../src/maps2.js'); require('../src/core.js'); require('../src/guesswho.js');
const LM = window.LM, GW = LM.GW;
const T = (x, z, kind, more) => Object.assign({ x, z, kind, name: kind + x + z, zone: 'z' + Math.round((x + z) / 10) }, more);
const data = () => ({
  tasks: [T(5, 0, 'white'), T(10, 0, 'white'), T(15, 0, 'white'), T(20, 0, 'white'), T(25, 0, 'white'), T(30, 0, 'white'),
    T(0, 10, 'red', { effect: 'crowd' }), T(0, 15, 'red', { effect: 'jail' }), T(0, 20, 'red', { effect: 'deposit' }), T(0, 25, 'red', { effect: 'blackout' }),
    T(-10, 0, 'purple'), T(-20, 0, 'green', { to: { x: 60, z: 60 } }), T(62, 60, 'color'), T(58, 60, 'green', { to: { x: -20, z: 0 } }), T(40, 0, 'purple')],
  paths: [[0, 0], [30, 0], [30, 30], [0, 30]].map(([x, z]) => ({ x, z })), hideout: { x: 60, z: 60, w: 10, d: 10 },
});
let world, visible = true;
LM.E = {
  propInfo: LM.E.propInfo, loadMap() { world = { def: { gw: data() }, props: [], spawns: [[0, -20], [4, -20]] }; }, world: () => world,
  groundAt: () => 0, groundBelow: (x, z, y) => y > -.3 ? 0 : -2, navOk: () => true, ray: () => null, los: () => visible, freeSpot: () => [0, 0, 0],
  move(b, vx, vz, dt) { b.x += vx * dt; b.z += vz * dt; b.y = 0; b.og = true; }, path: (ax, az, bx, bz) => [[bx, bz, 0, 0]], pathNext: (b, P, i) => i,
};
require('../src/modes.js');
const H = LM.H, real = Math.random;
// Repeatable AI decisions, including abandoning an errand and acting on a tip.
Math.random = LM.rng(77123);
function round(n, variant, bots) {
  const hs = H.newState('gw'), ros = new Map();
  for (let i = 0; i < n; i++) ros.set('p' + i, { name: 'P' + i, cl: i, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] } });
  for (let i = 0; i < (bots || 0); i++) H.addBot(hs);
  do H.start(hs, ros); while (variant && hs.gw.v !== variant);
  assert.equal(new Set(hs.gw.activeRed).size,hs.gw.activeRed.length);
  assert(hs.gw.activeRed.length<=(hs.gw.v==='deposit'?2:4));
  // Individual effect fixtures address specific terminals by number.
  if(!bots) hs.gw.activeRed=GW.layout().red.slice();
  const step = (dt = .05) => H.tick(hs, ros, dt), run = s => { for (let i = 0; i < Math.round(s * 20); i++) step(); };
  step(); // actions count from the first tick they are seen
  const act = (id, ...args) => { const a = ros.get(id).a; a.l = [[++a.n, ...args]]; step(); };
  const ids = t => Object.keys(hs.pl).filter(id => hs.pl[id].t === t);
  const go = () => { hs.rem = 0; step(); };
  const put = (id, x, z) => { ros.get(id).p = [x, 0, z, 0, 0]; };
  const evs = k => hs.ev.filter(e => e[1] === k);
  return { hs, ros, step, run, act, ids, go, put, evs };
}
{ // odds and the draw
  assert.deepEqual(GW.odds(['a', 'b'], { a: 1, b: 3 }, 1), { a: 25, b: 75 });
  const o = GW.odds(['a', 'b', 'c'], {}, 2); assert.equal(o.a, 67);
  const { hs, ros, ids } = round(5), first = ids('s')[0];
  assert.equal(ids('s').length, 1);
  assert.ok(H.pub(hs).odds[first] < 5, 'the last Hunter is unlikely next');
  const seen = new Set();
  for (let i = 0; i < 40; i++) { H.start(hs, ros); seen.add(ids('s')[0]); }
  assert.equal(seen.size, 5, 'everyone gets a turn');
  assert.equal(new Set(Array.from({ length: 300 }, (_, i) => GW.shirt(i))).size, 300);
  const shirts = [...ids('h').map(i => hs.pl[i].sk), ...hs._.npc.map(n => n.sk)];
  assert.equal(new Set(shirts).size, shirts.length);
}
{ // Refreshed: white +1, no repeats, moving cancels, delayed notice
  const { hs, run, act, ids, go, put, evs } = round(3, 'refresh'), [a] = ids('h');
  hs._.npc = [];
  act(a, 'use', 0); assert.equal(hs.pl[a].g.job, -1, 'no jobs during the head start');
  go(); put(a, 5, 1); act(a, 'use', 0); assert.equal(hs.pl[a].g.job, 0);
  run(2); put(a, 7, 1); run(.1); assert.equal(hs.pl[a].g.job, -1); assert.equal(hs.gw.n, 0);
  put(a, 5, 1); act(a, 'use', 0); run(4.3); assert.equal(hs.gw.n, 0); run(.4); assert.equal(hs.gw.n, 1);
  assert.equal(evs('gn').length, 0); run(5); assert.equal(evs('gn').length, 0); run(1.2); assert.equal(evs('gn')[0][2], 0);
  act(a, 'use', 0); assert.equal(hs.pl[a].g.job, -1, 'needs a different job'); assert.equal(evs('gno').length, 1);
  // reds score 4 or 5, reveal the Hider and lock hideouts from outside only
  put(a, 0, 20); act(a, 'use', 8); run(6.2); assert.equal(hs.gw.n, 6);
  assert.ok(GW.active(hs.pl[a].g.rv, hs.rem)); assert.equal(hs.gw.fx[0], 'deposit');
  put(a, -20, 0); act(a, 'use', 11); assert.equal(hs.pl[a].g.job, -1, 'locked');
  const ally=ids('h').find(id=>id!==a);
  put(ally,-20,0); act(ally,'use',11);
  assert.equal(hs.pl[ally].g.job,11,'sabotage only locks out the revealed player');
  act(ally,'stop');
  run(GW.REVEAL); act(a, 'use', 11); run(1); const tp = evs('tp')[0]; assert.deepEqual(tp.slice(3, 6), [60, 60, 0]);
  put(a, 62, 60); const sk = hs.pl[a].sk; act(a, 'use', 12); run(5); assert.equal(hs.pl[a].sk, sk); run(.4); assert.notEqual(hs.pl[a].sk, sk);
  act(a, 'use', 12); run(5.4); act(a, 'use', 12); assert.equal(hs.pl[a].g.job, -1, 'two swaps');
  hs.gw.n = hs.gw.goal; run(.1); assert.equal(hs.win, 'h');
}
{ // jail and timeout
  const { hs, run, act, ids, go, put } = round(3, 'refresh'), [a] = ids('h'), [s] = ids('s');
  go(); put(a, 0, 15); act(a, 'use', 7); run(6.1); assert.equal(hs.gw.n, 4);
  assert.ok(GW.active(hs.pl[s].g.jail, hs.rem)); act(s, 'aim', 1); assert.equal(hs.pl[s].g.aim, 0);
  hs.rem = 0; run(.05); assert.equal(hs.win, 's', 'the clock favours Hunters');
}
{ // Red alerts precede white alerts. Prisoners are extra civilians.
  const {hs,ids,go,put,act,run,evs}=round(3,'refresh');
  const [h]=ids('h'), before=hs._.npc.length;
  go(); put(h,0,15); act(h,'use',7); run(6.2);
  assert.equal(hs._.npc.length,before+4);
  assert.equal(evs('gn').length,0);
  run(2); assert.equal(evs('gn')[0][2],7);
}
{ // A teammate's deposit sabotage turns in carried jobs exactly once.
  const {hs,ids,go,put,act,run}=round(3,'deposit');
  const [h,ally]=ids('h'), g=hs.pl[h].g, first=g.list[0];
  hs._.npc=[]; go(); put(h,5+first*5,0); act(h,'use',first); run(4.7);
  assert.equal(g.carry,first);
  put(ally,0,20); act(ally,'use',8); run(6.2);
  assert.equal(g.carry,-1); assert.deepEqual(g.done,[first]);
  put(h,-10,0); act(h,'use',10); assert.equal(g.job,-1);
}
{ // a walkable slab under the street is not the floor
  world = null; round(2); assert.ok(GW.layout().tasks.every(t => t.y === 0));
}
{ // hideout doors
  world = null; round(2);
  const b = { x: 55.5, z: 60 };
  assert.ok(!GW.barrier(b, 54, 60, false)); assert.ok(GW.barrier(b, 54, 60, true)); assert.equal(b.x, 54);
  assert.ok(!GW.barrier({ x: 58, z: 60 }, 57, 60, true), 'people already inside can move and leave');
}
{ // Deposit: collect, carry, deliver; a caught Hider's list stops counting
  const { hs, run, act, ids, go, put } = round(3, 'deposit'), [a, b] = ids('h'), g = hs.pl[a].g, i = g.list[0];
  hs._.npc = []; go(); assert.equal(hs.gw.goal, 8);
  put(a, 5 + i * 5, 0); act(a, 'use', i); run(4.7); assert.equal(g.carry, i); assert.equal(hs.gw.n, 0);
  act(a, 'use', g.list[1]); assert.equal(g.job, -1);
  put(a, -10, 0); act(a, 'use', 10); run(2.2); assert.equal(hs.gw.n, 1); assert.deepEqual(g.done, [i]);
  const second = GW.layout().purple[1], j = g.list[1];
  put(a, 5 + j * 5, 0); act(a, 'use', j); run(4.7);
  put(a, 40, 0); act(a, 'use', second); run(2.2);
  assert.equal(hs.gw.n, 2); assert.deepEqual(g.done, [i,j]);
  put(a, -10, 0); act(a, 'use', 10); run(2.2);
  assert.equal(hs.gw.n, 2, 'a delivery cannot score at both drops');
  hs.pl[b].al = 0; run(.1); assert.equal(hs.gw.goal, 4);
}
{ // the revolver
  const { hs, run, act, ids, go, put, evs } = round(4, 'refresh'), [s] = ids('s'), [a, b] = ids('h'), g = hs.pl[s].g;
  const shot = (tgt = '') => { act(s, 'aim', 1); run(.4); act(s, 's', tgt, -1, 0, 0, 0, 0, 0); };
  hs._.npc.length = 4; hs._.npc.forEach(n => { n.x = 40; n.z = 0; n.ai = { dir: 1, wait: 999, task: -1 }; });
  put(s, 0, 0); put(a, 0, -10); put(b, 0, -20); put(ids('h')[2], 30, 30); go();
  act(s, 's', a, -1, 0, 0, 0, 0, 0); assert.equal(hs.pl[a].al, 1, 'must aim first');
  visible = false; shot(a); assert.equal(hs.pl[a].al, 1); visible = true; run(1.6);
  act(s, 's', b, -1, 0, 0, 0, 0, 0); assert.equal(hs.pl[a].al, 0, 'the first body stops the bullet'); assert.equal(hs.pl[b].al, 1);
  act(s, 's', b, -1, 0, 0, 0, 0, 0); assert.equal(hs.pl[b].al, 1, 'cooldown');
  run(1.6); put(b, 0, -46); act(s, 's', b, -1, 0, 0, 0, 0, 0); assert.equal(hs.pl[b].al, 1, 'out of range'); run(1.6);
  put(b, 3, -20); act(s, 's', '', -1, 0, 0, 0, 0, 0); assert.equal(hs.pl[b].al, 1, 'wide'); run(1.6);
  for (let i = 1; i <= 3; i++) {
    const n = hs._.npc[0]; n.x = 0; n.z = -5; shot('n' + n.i);
    assert.equal(g.miss, i); assert.equal(evs('nk').length, i);
    if (i < 3) { assert.ok(Math.abs(GW.left(g.blind, hs.rem) - 10) < .1); act(s, 'aim', 1); assert.equal(g.aim, 0); run(10.2); }
  }
  assert.equal(hs.pl[s].al, 0); assert.equal(g.fired, 1); assert.equal(hs.gw.sob[0][0], s); run(.05); assert.equal(hs.win, 'h');
  // everything a new host needs survives publishing
  const again = H.fix(JSON.parse(JSON.stringify(H.pub(hs)))); again.ph = 'play'; again.rem = 50; H.tick(again, new Map(), .05);
}
{ // Another Hunter blocks a shot without taking damage or costing a strike.
  const {hs,act,run,ids,go,put,evs}=round(6);
  const [s,other]=ids('s'),[target]=ids('h');
  hs._.npc=[]; go();
  for(const id in hs.pl) put(id,10,10);
  put(s,0,0); put(other,0,-3); put(target,0,-8);
  act(s,'aim',1); run(.4); act(s,'s',target,-1,0,0,0,0,0);
  assert.equal(evs('gwMiss').length,1);
  assert.equal(hs.pl[other].al,1); assert.equal(hs.pl[target].al,1);
  assert.equal(hs.pl[s].g.miss,0);
}
{ // aiming roots the Hunter, and a new host can take over mid-round
  const { hs, ros, run, act, ids, go, put } = round(3), [s] = ids('s');
  go(); act(s, 'aim', 1); assert.equal(hs.pl[s].g.aim, 1); put(s, 3, 0); run(.05); assert.equal(hs.pl[s].g.aim, 0);
  const next = H.fix(JSON.parse(JSON.stringify(H.pub(hs))));
  for (let i = 0; i < 200; i++) H.tick(next, ros, .05);
  assert.equal(next.ph, 'play'); assert.equal(next._.npc.length, hs._.npc.length);
}
{ // townsfolk: only white jobs, one at a time, 4-5 s stops, changing zone, snapping to face where they walk
  const { hs, step, go } = round(2, 'refresh'); go();
  const last = {}, since = {}, visits = [], P = window.LM.E.world().gwl.tasks;
  for (let k = 0; k < 20 * 200; k++) {
    step(); hs.rem = 200;
    const at = {};
    for (const n of hs._.npc) {
      if (n.po === 3) {
        const i = n.ai.task; assert.equal(P[i].kind, 'white'); assert.ok(!at[i], 'one body per job'); at[i] = 1;
        if (since[n.i] === undefined) { since[n.i] = k; assert.notEqual(last[n.i], P[i].zone); last[n.i] = P[i].zone; }
      } else if (since[n.i] !== undefined) { visits.push((k - since[n.i]) / 20); delete since[n.i]; }
    }
  }
  assert.ok(visits.length > 60); assert.ok(visits.every(v => v <= 5.2));
  assert.ok(visits.some(v => v < 3.8), 'some give up early'); assert.ok(visits.filter(v => v >= 3.9).length > visits.length * .7);
}
{ // whole games between bots finish and state stays small
  const wins = { h: 0, s: 0 }; let big = 0;
  for (let i = 0; i < 24; i++) {
    const { hs, step, go } = round(0, i % 2 ? 'refresh' : 'deposit', 6); go();
    for (let k = 0; k < 2600 && hs.ph === 'play'; k++) { step(.1); if (k % 100 === 0) big = Math.max(big, JSON.stringify(H.pub(hs)).length); }
    assert.equal(hs.ph, 'end'); wins[hs.win]++;
  }
  console.log('bot games', wins, 'largest state', big);
  assert.ok(big < 6000);
}
Math.random = real;
console.log('Passed Guess Who checks.');
