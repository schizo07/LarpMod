'use strict';
// Wobble Royale as a game mode: arena plans, snapshots, button presses, rounds, scoring and a change of host.
// Needs the Rapier package, like tests/brawl.js. Add an arena key to check only the bot matches on that one.
const assert = require('assert').strict;
let R;
try { R = require('@dimforge/rapier3d-compat'); } catch (e) {
  console.log('brawl-mode: skipped (install @dimforge/rapier3d-compat to run it)');
  process.exit(0);
}
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} }, RAPIER: R, performance };   // Rapier times itself with window.performance
for (const f of ['maps', 'maps2', 'core']) require('../src/' + f + '.js');
const LM = window.LM;
let world;
LM.E = Object.assign({}, LM.E, { loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; }, world: () => world });
for (const f of ['guesswho', 'modes', 'brawl/sim', 'brawl/BrawlAssetManifest', 'brawl/arenas', 'brawl/bots', 'brawl/mode']) require('../src/' + f + '.js');
const H = LM.H, B = LM.Brawl;
const X = LM.brawl;

const packed = (i, counts) => X.packInput(Object.assign(B.blankInput(), i), counts || [0, 0, 0, 0, 0]);
function game(people, bots, map, cfg) {
  const hs = H.newState('brawl'), ros = new Map();
  H.setMap(hs, map); Object.assign(hs.cfg.brawl, cfg);
  for (let i = 0; i < people; i++) ros.set('p' + i, { pid: 'p' + i, name: 'P' + i, cl: i, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, bi: packed({}) });
  H.tick(hs, ros, .05);
  for (let i = 0; i < bots; i++) H.addBot(hs);
  H.start(hs, ros);
  const g = { hs, ros, step(dt = .05) { H.tick(hs, ros, dt); }, until(f, max) { for (let t = 0; t < max; t += .05) { if (f()) return t; g.step(); } return -1; } };
  return g;
}
const alive = hs => Object.keys(hs.pl).filter(id => hs.pl[id].al === 1);
const said = (hs, k) => hs.ev.filter(e => e[1] === k);
const only = process.argv[2];

(async () => {
  X.prepare();
  await new Promise(r => setTimeout(r, 250));
  assert.equal(B.engine.state, 'ready');

  if (!only) {
    { // every page works out the same collapse, and every arena ends with nowhere left for a crowd
      for (const k of LM.MAP_MODES.brawl) {
        const a = B.ARENAS[k], plan = JSON.stringify(a.plan(90, 5)); a.plan(60, 9);
        assert.equal(JSON.stringify(a.plan(90, 5)), plan, k + ' plan depends only on time and seed');
        assert.notEqual(JSON.stringify(a.plan(90, 6)), plan, k + ' changes with the seed');
        const first = a.next(0, 90, 5); assert.ok(first && first.at > 5, k + ' gives people time to settle');
        assert.equal(a.map().spawns.length, 12, k + ' has room for twelve');
      }
      assert.equal(B.ARENAS.ring.plan(90, 5).drop.filter(t => t > 90).length, 1, 'one tile lasts until sudden death');
    }
    { // a quick tap between two updates still counts once, and repeats of the same update do not
      const q = X.blankFeed(), on = k => k.cur.gl;
      X.feed(q, packed({}, [0, 0, 0, 0, 0])); X.feed(q, packed({}, [1, 0, 0, 0, 0])); X.feed(q, packed({}, [1, 0, 0, 0, 0]));
      assert.deepEqual(q.pend, [1, 0, 0, 0, 0]); assert.ok(!on(q));
      X.feed(q, packed({}, [0, 0, 7, 0, 0])); assert.equal(q.pend[2], 2, 'a burst is capped');
      const before = JSON.stringify(q); for (const bad of [null, 'x', [1], [NaN, 0, 0, 0, 0, 0], [0, 0, 0, 0, Infinity], {}]) X.feed(q, bad);
      assert.equal(JSON.stringify(q), before, 'nonsense from the network is ignored');
      X.feed(q, [0, 9999, 9999, 0, 0, 0]); assert.ok(Math.hypot(q.cur.mx, q.cur.mz) <= 1.0001, 'nobody outruns the speed limit');
    }
    { // aim sent at network speed turns smoothly, arrives exactly, and takes the short way round
      const q = X.blankFeed(), seen = []; X.feed(q, packed({ yaw: 6.2 })); X.read(q); X.read(q); X.read(q);
      X.feed(q, packed({ yaw: .3 })); for (let i = 0; i < 4; i++) seen.push(X.read(q).yaw);
      const step = seen.map((y, i) => y - (i ? seen[i - 1] : 6.2)); assert.ok(step.slice(0, 3).every(d => d > .1 && d < .15), 'even steps ' + step); assert.ok(Math.abs(Math.cos(seen[3]) - Math.cos(.3)) < 1e-3);
      const own = X.blankFeed(); X.feed(own, packed({ yaw: 1 })); X.read(own); X.feed(own, packed({ yaw: 1.4 })); assert.ok(Math.abs(X.read(own).yaw - 1.4) < .01, 'no delay when every step has news');
    }
    { // a guest holds a hand out and swings through the network feed: it hits. Aim help alone never does.
      const g = game(2, 0, 'ring', { time: 60 }), { hs, ros } = g; g.until(() => hs.ph === 'play', 8);
      const W = hs._.brawl, a = W.who.get('p0'), b = W.who.get('p1');
      const place = () => { W.sim.respawn(a, 0, 0, 0); W.sim.respawn(b, .1, .65, Math.PI); b.s.lastBy = null; };
      place(); let yaw = .7;
      for (let i = 0; i < 30; i++) { ros.get('p0').bi = packed({ yaw, gr: 1 }, [0, 1, 0, 0, 0]); g.step(); }
      assert.equal(b.s.stam, 100, 'aim help is not a swing');
      place(); for (let i = 0; i < 40; i++) { yaw = Math.sin(i * .05 * Math.PI * 2 * 1.3) * 1.2; ros.get('p0').bi = packed({ yaw, gr: 1 }, [0, 1, 0, 0, 0]); g.step(); }
      assert.equal(b.s.lastBy, 'p0', 'the guest’s swing landed');
      // a page that goes quiet lets go and stops
      ros.get('p0').bi = packed({ mz: 1, gl: 1 }); g.step(); assert.ok(a.input.mz > .9); ros.get('p0').bi = null; g.step(); assert.equal(a.input.mz, 0); assert.equal(a.input.gl, 0);
    }
    { // held at the start, then a push out ends the round and pays the winner
      const g = game(2, 0, 'ring', { rounds: 2, time: 60 }), { hs, ros } = g;
      g.step(); const W = hs._.brawl, f = W.who.get('p0'), x0 = f.xf[0], z0 = f.xf[2];
      ros.get('p0').bi = packed({ mx: 1 }); for (let i = 0; i < 20; i++) g.step();
      assert.equal(hs.ph, 'pre'); assert.ok(Math.hypot(f.xf[0] - x0, f.xf[2] - z0) < .4, 'locked during the countdown');
      g.until(() => hs.ph === 'play', 6); assert.equal(hs.ph, 'play');
      f.s.lastBy = 'p1'; f.s.lastByT = W.sim.t; W.sim.eliminate(f, 'fall');
      g.until(() => hs.ph === 'end', 2); assert.equal(hs.ph, 'end');
      assert.equal(hs.win, 'p:p1'); assert.equal(hs.pl.p1.sc, 1); assert.equal(hs.pl.p1.outs, 1); assert.equal(hs.pl.p0.al, 0);
      assert.equal(said(hs, 'k')[0][2], 'p0'); assert.equal(said(hs, 'k')[0][3], 'p1');
      const map = hs.map; g.until(() => hs.ph === 'play', 20);
      assert.equal(hs.rd, 2); assert.notEqual(hs.map, map, 'the next round is on another arena'); assert.equal(hs.pl.p0.al, 1);
      // match point: the second win ends the match
      hs._.brawl.sim.eliminate(hs._.brawl.who.get('p0'), 'fall'); g.until(() => hs.ph === 'end', 2); assert.equal(hs.pl.p1.sc, 2); assert.equal(X.champion(hs), 'p1');
      const t = g.until(() => hs.ph === 'over' || hs.ph === 'lobby', 20); assert.ok(t > 5 && t < 12, 'the match ends after the replay'); assert.equal(hs.results.mode, 'brawl');
      g.until(() => hs.ph === 'lobby', 30); assert.equal(H.pub(hs).wb, undefined, 'the lobby carries no snapshot');
    }
    { // A drop triggers one scream while the fighter is still falling.
      const g = game(2, 0, 'ring', {}), { hs } = g;
      g.until(() => hs.ph === 'play', 8);
      const f = hs._.brawl.who.get('p0');
      const sim=hs._.brawl.sim;
      const airborne={...f,s:{...f.s,grounded:false,coyote:0},bodies:[{
        translation:()=>({x:0,y:1,z:0}),linvel:()=>({x:0,y:-2,z:0})
      }]};
      assert.equal(sim.doomed(airborne),false,'ordinary descent above the ring');
      airborne.bodies[0].translation=()=>({x:12,y:1,z:0});
      airborne.s.climbing=true;
      assert.equal(sim.doomed(airborne),false,'climbing is recoverable');
      airborne.s.climbing=false;
      assert.equal(sim.doomed(airborne),true,'clear fall outside the ring');
      for (const body of f.bodies) {
        const p = body.translation();
        body.setTranslation({x:p.x+12,y:p.y,z:p.z},true);
      }
      assert.equal(said(hs,'wf').length,0);
      const onset=g.until(()=>said(hs,'wf').length,2);
      assert.ok(onset>=0 && onset<=.25,'fall cue at the edge, got '+onset);
      assert.equal(hs.pl.p0.al,1);
      assert.equal(said(hs,'wf')[0][2],'p0');
      g.until(()=>hs.ph==='end',3);
      assert.equal(hs.pl.p0.al,0);
      assert.equal(said(hs,'wf').length,1);
    }
    { // both go over together: nobody wins, and the score stays put
      const g = game(2, 0, 'gondola', { rounds: 2 }), { hs } = g; g.until(() => hs.ph === 'play', 8);
      const W = hs._.brawl; W.sim.eliminate(W.who.get('p0'), 'fall'); g.step(); W.sim.eliminate(W.who.get('p1'), 'fall'); g.until(() => hs.ph === 'end', 2);
      assert.equal(hs.win, 'p:'); assert.ok(!hs.pl.p0.sc && !hs.pl.p1.sc);
    }
    { // somebody leaving loses their place without upsetting the round
      const g = game(3, 0, 'grinder', {}), { hs, ros } = g; g.until(() => hs.ph === 'play', 8);
      ros.delete('p2'); g.until(() => alive(hs).length === 2, 12); assert.equal(alive(hs).length, 2); assert.equal(hs.ph, 'play');
      ros.set('p9', { pid: 'p9', name: 'Late', cl: 3, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, bi: packed({}) }); g.step(); g.step();
      assert.notEqual(hs.pl.p9.al, 1, 'latecomers wait for the next round');
    }
    { // a new host carries on from the last snapshot: same places, same collapse
      const g = game(3, 3, 'ring', { time: 60 }), { hs, ros } = g; g.until(() => hs.ph === 'play' && hs._.brawl.A > 14, 30);
      const pub = JSON.parse(JSON.stringify(H.pub(hs))), ids = Object.keys(pub.wb[2]), was = ids.map(id => B.unpackPose(pub.wb[2][id]));
      const next = H.fix(JSON.parse(JSON.stringify(pub))); H.tick(next, ros, .02);
      const W = next._.brawl; assert.ok(W, 'a world was rebuilt'); assert.equal(next.ws, hs.ws);
      assert.ok(Math.abs(W.A - pub.wb[0]) < .15); assert.deepEqual([...W.who.keys()].sort(), ids.slice().sort());
      ids.forEach((id, k) => { const a = W.who.get(id).xf, b = was[k].xf; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < .35, 'nobody jumps'); });
      const wb = H.pub(next).wb; assert.ok(wb[1] >= pub.wb[1], 'world time never runs backwards');
      for (let i = 0; i < 40; i++) H.tick(next, ros, .05); assert.ok(next.ph === 'play' || next.ph === 'end');
    }
    { // a full room still fits in one network message
      const g = game(12, 0, 'ring', { time: 60 }), { hs } = g; let most = 0, all = 0;
      for (const id in hs.pl) {
        hs.pl[id].nm = 'Sixteen letters!';
        g.ros.get(id).bi.push(1234567); // include prediction acknowledgements in the size budget
      }
      g.until(() => { if (hs.ph !== 'play') return false; const p = H.pub(hs); most = Math.max(most, JSON.stringify(p.wb).length); all = Math.max(all, JSON.stringify(p).length); return hs._.brawl.A > 25; }, 40);
      console.log('brawl-mode: largest snapshot', most, 'characters, whole state', all); assert.ok(most < 2300); assert.ok(all < 8000);
    }
  }
  // bots alone finish a round on every arena, each in its own process so they run side by side
  if (!only) {
    const codes = await Promise.all(LM.MAP_MODES.brawl.map(map => new Promise(r => require('child_process').spawn(process.execPath, [__filename, map], { stdio: 'inherit' }).on('close', r))));
    assert.ok(codes.every(k => k === 0), 'a bot match failed');
    console.log('brawl-mode: all checks passed');
    process.exit(0);
  }
  for (const map of [only]) {
    const g = game(1, 5, map, { time: 60, rounds: 2 }), { hs } = g, outs = [];
    g.until(() => hs.ph === 'play', 8); hs._.brawl.sim.eliminate(hs._.brawl.who.get('p0'), 'fall');
    const t = g.until(() => { for (const e of said(hs, 'k')) if (!outs.some(o => o[0] === e[0])) outs.push(e); return hs.ph === 'end'; }, 75);
    assert.ok(t > 3, map + ' ends in time'); assert.ok(t < 71, map + ' is not a stalemate');
    for (const e of outs) assert.ok(e.slice(4, 7).every(Number.isFinite), 'every elimination has a place');
    assert.equal(outs.length, 6 - alive(hs).length, map + ' reports every elimination');
    assert.ok(alive(hs).length < 2, map + ' ends with a winner or nobody');
    console.log('brawl-mode:', map, 'round of', Math.round(t), 's,', outs.filter(e => e[3]).length + '/' + outs.length, 'credited');
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
