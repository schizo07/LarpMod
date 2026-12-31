'use strict';
// Worst Neighbours Ever: houses, shoves and the other physics, every event, the finale, rules, snapshots, a change of
// host and bot matches. Needs the Rapier package, like tests/jenga.js. Add `physics`, `events`, `rules`, `bots` or
// `cost` to run one part.
const assert = require('assert').strict;
let R;
try { R = require('@dimforge/rapier3d-compat'); } catch (e) {
  console.log('hood: skipped (install @dimforge/rapier3d-compat to run it)');
  process.exit(0);
}
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} }, RAPIER: R, performance };
for (const f of ['maps', 'maps2', 'core']) require('../src/' + f + '.js');
const LM = window.LM;
let world;
LM.E = Object.assign({}, LM.E, { loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; }, world: () => world });
for (const f of ['guesswho', 'modes', 'brawl/sim', 'jenga/sim', 'hood/sim', 'hood/maps', 'hood/mode']) require('../src/' + f + '.js');
const H = LM.H, J = LM.Jenga, N = LM.Hood, S = N.S, X = LM.hood;

const keys = (i, n) => X.packInput(Object.assign(N.blank(), i), n || [0, 0, 0]);
function game(people, bots, map, cfg) {
  const hs = H.newState('hood'), ros = new Map();
  H.setMap(hs, map || 'hmaple'); Object.assign(hs.cfg.hood, cfg);
  for (let i = 0; i < people; i++) ros.set('p' + i, { pid: 'p' + i, name: 'P' + i, cl: i % 10, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, ji: keys({}) });
  for (let i = 0; i < bots; i++) H.addBot(hs);
  H.tick(hs, ros, .05);
  H.setMap(hs, map || 'hmaple'); H.start(hs, ros);
  const g = { hs, ros, step(dt = .05) { H.tick(hs, ros, dt); }, until(f, max) { for (let t = 0; t < max; t += .05) { if (f()) return t; g.step(); } return -1; },
    W: () => hs._.hood, ids: () => Object.keys(hs.pl).filter(id => hs.pl[id].t === 'v'), go() { g.step(); hs.rem = 0; g.step(); assert.equal(hs.ph, 'play'); } };
  return g;
}
const run = (sim, sec, f) => { for (let i = 0; i < sec * 60; i++) { if (f) f(i); sim.step(); } };
const near = (a, b, e, why) => assert.ok(Math.abs(a - b) <= e, why + ': ' + a + ' is not ' + b);
const full = n => Array.from({ length: n }, (_, i) => 'p' + i);
const fresh = (n, map) => { const L = N.layout(n, full(n)); return { L, sim: new N.Sim(R, map || 'hmaple', L) }; };

function physics() {
  { // a grid for everybody, one house a plot, the same on every page
    for (const [n, c] of [[2, 2], [3, 4], [5, 6], [7, 9], [12, 12]]) assert.equal(N.layout(n).plots.length, c, n + ' players');
    const L = N.layout(12, full(12)), a = N.baseBlocks(L); assert.equal(a.length, 12 * N.house(L.plots[0]).length); assert.deepEqual(a, N.baseBlocks(N.layoutOf({ own: full(12) })));
    assert.ok(N.house(L.plots[0]).length <= 26, 'a house is ' + N.house(L.plots[0]).length + ' blocks');
    for (const p of L.plots) { assert.equal(N.plotAt(L, p.x, p.z), p.i); assert.equal(N.plotAt(L, ...p.home), p.i); }
    assert.equal(N.plotAt(L, L.hx + 1, 0), -1); assert.equal(N.layoutOf({ own: [1, 2, 3] }), null);
    // the wire: what goes in comes out, and a quiet street sends only the mask
    const k = [700, N.st(4, 11) | 1, -12.34, 3.5, 7.21, .5, -.5, .5, -.5], [o] = N.unpackBlocks(N.packBlocks([k]));
    assert.deepEqual(o.slice(0, 2), k.slice(0, 2)); k.slice(2, 5).forEach((v, i) => near(o[i + 2], v, .006, 'position'));
    const hb = N.packHood(a, a); assert.ok(hb.length < 60, 'a still street is ' + hb.length + ' characters'); assert.equal(N.unpackHood(a, hb).length, a.length);
    const moved = a.map(b => b.slice()); moved[3][3] += 1; moved.splice(10, 1); moved.push([a.length, N.st(0, 2) | 2, 0, 1, 0, 0, 0, 0, 1]);
    const back = N.unpackHood(a, N.packHood(a, moved)); assert.equal(back.length, a.length); near(back.find(b => b[0] === 3)[3], a[3][3] + 1, .01, 'moved'); assert.ok(!back.some(b => b[0] === 10), 'gone'); assert.ok(back.some(b => b[0] === a.length), 'new half');
    for (const bad of [null, 5, '!!', '|']) assert.ok(Array.isArray(N.unpackHood(a, bad)));
    const m = J.unpackMan(J.packMan([1, 2, 3, 0, N.FLAGS.PARCEL | N.FLAGS.CROWN, 4, -2])); assert.equal(m[4], N.FLAGS.PARCEL | N.FLAGS.CROWN);
  }
  { // twelve houses with somebody in each stand still and go to sleep
    const { L, sim } = fresh(12); for (let i = 0; i < 12; i++) sim.addMan('p' + i, N.inside(L, i, 0));
    const was = sim.list(); run(sim, 6);
    sim.list().forEach((k, i) => assert.ok(Math.hypot(k[2] - was[i][2], k[3] - was[i][3], k[4] - was[i][4]) < .05, 'house drifts'));
    assert.ok([...sim.blocks.values()].every(k => k.body.isSleeping()), 'still houses sleep');
    for (const m of sim.men.values()) near(sim.feet(m)[1], 0, .08, 'stands on the floor'); sim.free();
  }
  for (const map of N.MAPS) { // walking out of the door, and a roof over your head inside
    const { L, sim } = fresh(4, map), P = L.plots[0], m = sim.addMan('a', N.inside(L, 0, 0)); run(sim, .5);
    assert.ok(sim.roofed(m, sim.feet(m)), map + ' a roof inside');
    m.in.mz = P.face; run(sim, 1.4); const p = sim.feet(m);
    assert.ok((p[2] - P.home[1]) * P.face > S.A + .5, map + ' out of the door: ' + p[2].toFixed(2)); assert.ok(!sim.roofed(m, p), map + ' open sky outside'); sim.free();
  }
  { // a shove sends somebody flying, credits the shover, and shifts a wall
    const { L, sim } = fresh(4), P = L.plots[0], a = sim.addMan('a', [P.x - 3, .05, P.z + 4]), b = sim.addMan('b', [P.x - 1.5, .05, P.z + 4]); run(sim, .4);
    sim.shove(a, -Math.PI / 2); run(sim, .1); assert.ok(b.body.linvel().x > 5 && b.hit > 0, 'b flies'); assert.equal(b.by, 'a');
    run(sim, 1); assert.ok(sim.feet(b)[0] - (P.x - 1.5) > 2.5, 'b landed ' + (sim.feet(b)[0] - P.x + 1.5).toFixed(1) + ' m away');
    const w = [...sim.blocks.values()].find(k => k.plot === 1 && (k.st >> 2 & 7) === 1), t = w.body.translation(), c = sim.addMan('c', [t.x - 1.6, .05, t.z]); run(sim, .3);
    sim.shove(c, -Math.PI / 2); run(sim, 1); assert.ok(Math.hypot(w.body.translation().x - t.x, w.body.translation().z - t.z) > .03, 'the wall shifts'); sim.free();
  }
  { // blasts, twisters, ropes, falls and cracked logs
    const { L, sim } = fresh(4), P = L.plots[0], a = sim.addMan('a', [P.x, .05, P.z + 4]), b = sim.addMan('b', [P.x + 3, .05, P.z + 4]); run(sim, .4);
    sim.blast([P.x, .5, P.z + 4], 8, 12, 'x', a); run(sim, .1); assert.ok(b.body.linvel().x > 3, 'shockwave'); assert.equal(a.hit, 0, 'the source is spared');
    const before = [...sim.blocks.values()].filter(k => k.plot === 1).map(k => k.body.translation().y); let top = 0;
    run(sim, 4, () => { sim.twist(L.plots[1].x, L.plots[1].home[1], 7); for (const k of sim.blocks.values()) if (k.plot === 1) top = Math.max(top, k.body.translation().y); });
    assert.ok(top > Math.max(...before) + 3, 'the twister lifts logs to ' + top.toFixed(1));
    sim.place(a, [P.x, .05, P.z]); sim.place(b, [P.x + 3, .05, P.z]); sim.tie(a, b, 4.5); b.body.setLinvel({ x: 20, y: 4, z: 0 }, true); run(sim, .6);
    assert.ok(Math.hypot(sim.feet(a)[0] - sim.feet(b)[0], sim.feet(a)[2] - sim.feet(b)[2]) < 5, 'roped together'); sim.untie(); assert.equal(sim.rope, null);
    sim.place(a, [L.hx + 4, 2, 0]); let fell = null; run(sim, 3, () => { fell = fell || sim.events.find(e => e.t === 'fall'); }); assert.equal(fell && fell.who, 'a');
    const k = [...sim.blocks.values()].find(k => k.plot === 2 && (k.st >> 2 & 7) === 0); sim.harm(k); assert.equal(k.st & 1, 1); sim.t += 1; sim.harm(k); assert.ok(!sim.blocks.has(k.id), 'snapped');
    assert.equal([...sim.blocks.values()].filter(b => b.plot === 2 && b.st & N.HALF).length, 2, 'two halves, same house'); sim.free();
  }
  { // a plot drops away with its house, on the path every page draws
    const { L, sim } = fresh(4), i = 3, m = sim.addMan('a', N.inside(L, i, 0)); run(sim, .5); sim.drop(i, 1); let gone = false;
    run(sim, 3, () => { gone = gone || sim.events.some(e => e.t === 'fall'); }); assert.ok(gone, 'the resident goes with it');
    const t = sim.plots[i].body.translation(), f = N.fallAt(sim.plots[i], sim.t - sim.plots[i].t0, N.WORLDS.hmaple.g); near(t.y, f.y, .5, 'on its path');
    assert.ok([...sim.blocks.values()].filter(k => k.plot === i).every(k => k.body.translation().y < -5), 'the house went too'); assert.equal(sim.plotUnder([L.plots[i].x, 0, L.plots[i].z]), -1); sim.free();
  }
  { // every prop the neighbourhood throws has a body
    const { sim } = fresh(2); N.PROPS.forEach((d, i) => { const s = sim.addShot(i, [0, 20, 0], [0, -1, 0], null, undefined, .4); assert.ok(s.body.mass() > 0, d.id); }); run(sim, 4); assert.ok(sim.shots.size <= S.maxProps); sim.free();
  }
  console.log('hood physics OK');
}

function events() { // each event starts, does its thing and ends cleanly, on a street full of bots
  const did = {};
  for (const k of Object.keys(X.EV)) {
    const g = game(0, 6, 'hmaple', { time: 180 }), { hs } = g; g.go(); const W = g.W(); W.next = 1e9;
    for (let i = 0; i < 20; i++) g.step();
    const e = X.EV[k] && W.ev.length === 0 && (() => { const fn = W.ev; return null; })();
    const deeds=hs.hl.own.slice(); const startT = W.sim.t; const blocks0 = W.sim.list(); let zaps = 0, moved = 0, maxUp = 0;
    // start it the way the scheduler does
    const ev = (() => { const D = N.EVENTS[k], ex = { k, t0: W.sim.t, t1: W.sim.t + Math.min(D.d, 25), say: D.say || '' }; X.EV[k].start(W, ex); W.ev.push(ex); return ex; })();
    const pub0 = H.pub(hs); assert.ok(pub0.hw[4].some(d => d[0] === k), k + ' is published');
    if (k === 'hoa') ev.rule = 'nojump';
    if (k === 'blower') for (const id in hs.bots) {}   // bots hold their blowers on their own
    g.until(() => { for (const m of W.sim.men.values()) { if (m.zapT > startT) zaps = Math.max(zaps, 1); maxUp = Math.max(maxUp, W.sim.feet(m)[1]); } return !W.ev.some(x => x === ev); }, 30);
    assert.ok(!W.ev.includes(ev), k + ' ends');
    const after = new Map(W.sim.list().map(b => [b[0], b])); for (const b of blocks0) { const a = after.get(b[0]); if (!a || Math.hypot(a[2] - b[2], a[3] - b[3], a[4] - b[4]) > .2) moved++; }
    did[k] = moved;
    for (const b of W.sim.list()) assert.ok(b.every(Number.isFinite), k + ' blocks finite');
    if (['termites', 'tornado', 'reno', 'sale'].includes(k)) assert.ok(moved > 0 || [...W.sim.blocks.values()].some(b => b.st & 1), k + ' does damage');
    if (k === 'swap') {
      assert.notDeepEqual(hs.hl.own,deeds);
      for (const id in hs.bots) assert.equal(hs.hl.own[hs.pl[id].pt],id);
    }
    if (k === 'feud') assert.equal(W.sim.rope, null, 'untied');
    if (k === 'permit') { assert.equal(W.crane, null, 'back down'); assert.ok(Object.keys(hs.pl).every(id => hs.pl[id].al !== 1 || W.sim.men.has(id)), 'the operator is back'); }
    if (k === 'moon' || k === 'sprinkler') { g.step(); near(W.sim.K.g, N.WORLDS.hmaple.g, .01, 'gravity back'); near(W.sim.K.foot, N.WORLDS.hmaple.foot, .01, 'grip back'); }
  }
  // the parcel goes off where it lands, and the HOA zaps people who break the rule
  { const g = game(2, 0), { hs, ros } = g; g.go(); const W = g.W(); W.next = 1e9; const [a, b] = g.ids(), ex = { k: 'parcel', t0: W.sim.t, t1: W.sim.t + 3 }; X.EV.parcel.start(W, ex); W.ev.push(ex); ex.holder = a; for (let i = 0; i < 8; i++) g.step();
    ros.get(a).ji = keys({ act: 1, yaw: 0 }, [0, 1, 0]); g.step(); ros.get(a).ji = keys({}, [0, 1, 0]); g.step(); assert.equal(ex.holder, '', 'thrown'); assert.ok(W.sim.shots.has(ex.shot));
    let boom = false; g.until(() => { boom = boom || (hs.hw || H.pub(hs).hw)[5].some(c => c[1] === 98); return boom; }, 5); assert.ok(boom, 'it went off'); }
  { const g = game(2, 0), { hs, ros } = g; g.go(); const W = g.W(); W.next = 1e9; const [a] = g.ids(), ex = { k: 'hoa', t0: W.sim.t - 4, t1: W.sim.t + 8 }; X.EV.hoa.start(W, ex); ex.rule = 'nojump'; W.ev.push(ex);
    ros.get(a).ji = keys({ jump: 1 }, [1, 0, 0]); g.step(); ros.get(a).ji = keys({}, [1, 0, 0]); g.step(); g.step(); assert.ok(W.sim.men.get(a).zapT > 0, 'zapped for jumping'); assert.equal(hs.pl[a].hp,84); assert.ok(ex.zaps.some(z => z[0] === a)); }
  console.log('hood events OK:', Object.entries(did).map(([k, n]) => k + ' ' + n).join(', '));
}

function rules() {
  { // everybody gets a house, no shoves before or after Go, and nonsense from the network is ignored
    const g = game(5, 0), { hs, ros } = g; g.step(); assert.equal(H.MODES.hood.name, 'Worst Neighbours Ever');
    const ids = g.ids(); assert.equal(ids.length, 5); assert.equal(hs.hl.own.length, 6); assert.equal(new Set(ids.map(id => hs.pl[id].pt)).size, 5);
    for (const id of ids) assert.equal(hs.hl.own[hs.pl[id].pt], id);
    const W = g.W(); for (const id of ids) { const p = W.sim.feet(W.sim.men.get(id)); assert.equal(W.sim.plotUnder(p), hs.pl[id].pt, 'spawns at home'); }
    const [a, b] = ids; W.sim.place(W.sim.men.get(b), [W.sim.feet(W.sim.men.get(a))[0], .05, W.sim.feet(W.sim.men.get(a))[2] - 1.4]);
    ros.get(a).ji = keys({ act: 1, yaw: 0 }, [0, 1, 0]); g.step(); assert.equal(W.sim.men.get(b).hit, 0, 'no shoving in the countdown');
    hs.rem = 0; g.step(); assert.equal(hs.ph, 'play'); ros.get(a).ji = keys({ act: 1, yaw: 0 }, [0, 2, 0]); g.step(); assert.equal(W.sim.men.get(b).hit,0,'no shove after Go');
    const q = W.feeds.get(a), before = JSON.stringify(q); for (const bad of [null, 'x', [1], [NaN, 0, 0, 0, 0, 0, 0], {}]) X.feed(q, bad); assert.equal(JSON.stringify(q), before);
    X.feed(q, [0, 999, 999, 0, 0, 0, 99]); assert.ok(Math.hypot(q.cur.mx, q.cur.mz) < 1.001); assert.ok(q.cur.prop < N.CRANE.length); ros.get(a).ji = null; g.step(); assert.equal(q.cur.mx, 0);
  }
  { // four falls put you at the Motel and credit the attacker; the last one standing wins
    const g = game(3, 0), { hs } = g; g.go(); const W = g.W(); W.next = 1e9; const [a, b, c] = g.ids(), ma = W.sim.men.get(a);
    assert.equal(hs.pl[a].hp,100);
    for(const hp of [75,50,25]){
      W.sim.place(ma,[W.L.hx+3,3,0]);g.until(()=>hs.pl[a].hp===hp,5);
      assert.equal(hs.pl[a].hp,hp);assert.ok(!ma.isle);
    }
    hs.pl[b].hp=25;
    ma.by = c; ma.byT = W.sim.t; W.sim.place(ma, [W.L.hx + 3, 3, 0]); ma.by = c; ma.byT = W.sim.t;
    assert.ok(g.until(() => hs.pl[a].al === 0, 5) >= 0); assert.equal(hs.pl[c].sc, 1, 'a knockout point'); assert.ok(W.sim.men.get(a).isle); assert.equal(hs.ph, 'play');
    const e = hs.ev.find(e => e[1] === 'k'); assert.deepEqual([e[2], e[3], e[7]], [a, c, 'fall']);
    W.sim.place(W.sim.men.get(b), [W.L.hx + 3, 3, 0]); assert.ok(g.until(() => hs.ph === 'end', 5) >= 0);
    assert.deepEqual(H.pub(hs).ho, ['last', c]); assert.equal(hs.pl[c].sc, 1 + X.POINTS.survive + X.POINTS.last);
  }
  { // before Go a fall costs nothing; time up lets everybody standing win; late arrivals wait at the Motel
    const g = game(2, 0, 'hcrater'), { hs, ros } = g; g.step(); const [a] = g.ids(), W = g.W(); W.sim.place(W.sim.men.get(a), [W.L.hx + 3, 1, 0]); g.until(() => 0, 4); assert.equal(hs.pl[a].al, 1); assert.ok(W.sim.plotUnder(W.sim.feet(W.sim.men.get(a))) >= 0, 'back home');
    g.go(); ros.set('late', { pid: 'late', name: 'Late', cl: 7, p: null, a: null, ji: null }); g.step(); assert.equal(hs.pl.late.al, 0); assert.ok(g.W().sim.men.get('late').isle);
    hs.rem = .01; g.step(); assert.equal(hs.ph, 'end'); assert.deepEqual(H.pub(hs).ho, ['time', 2]);
  }
  { // events come faster as the round goes on, and in the finale every plot but one drops away
    const g = game(0, 8, 'hmaple', { time: 90 }), { hs } = g; g.go(); const W = g.W(), seen = [];
    for (const m of W.sim.men.values()) m.safe = true;   // keep everybody up, so the round runs to the end
    let last = -1; g.until(() => { for (const e of W.ev) if (e.t0 > last) { seen.push([W.clock, e.k]); last = e.t0; } return hs.ph === 'end'; }, 100);
    assert.ok(seen.length >= 6, seen.length + ' events'); assert.ok(seen[0][0] >= 5 && seen[0][0] < 6, 'first at ' + seen[0][0]); assert.ok(seen.some(s => s[1] === 'evict'));
    assert.equal(W.sim.plots.filter(p => p.st === 0).length, 1, 'one plot left: ' + W.sim.plots.map(p => p.st).join(''));
    const gaps = seen.filter(s => s[1] !== 'evict').map((s, i, a) => i ? s[0] - a[i - 1][0] : 0).slice(1); assert.ok(gaps[0] > gaps[gaps.length - 1], 'speeding up: ' + gaps.map(v => v.toFixed(0)).join(' '));
    console.log('hood schedule:', seen.map(s => s[1] + '@' + s[0].toFixed(0)).join(' '));
  }
  { // twelve neighbours in the middle of chaos fit in a snapshot, and a quiet street sends no houses
    const g = game(4, 8), { hs } = g; g.go(); const W = g.W(); W.next = 1e9;
    for (let i = 0; i < 80; i++) g.step();
    const still = JSON.stringify(H.pub(hs)).length;
    for (const k of ['tornado', 'sale', 'feud', 'hoa', 'king']) { const ex = { k, t0: W.sim.t, t1: W.sim.t + 10 }; X.EV[k].start(W, ex); W.ev.push(ex); }
    // what the server sends a page each step: only the keys that changed (see physics-rooms.js)
    let most = 0, sent = 0, prev = null; const n = 180;
    for (let i = 0; i < n; i++) { g.step(1 / 60); const o = JSON.parse(JSON.stringify(H.pub(hs))); most = Math.max(most, JSON.stringify(o).length); if (prev) for (const k in o) if (JSON.stringify(o[k]) !== JSON.stringify(prev[k])) sent += JSON.stringify(o[k]).length + k.length + 4; prev = o; }
    assert.ok(most < 14000, 'snapshot is ' + most + ' bytes'); assert.ok(sent / n < 4000, 'each step sends ' + (sent / n).toFixed(0) + ' bytes');
    console.log('hood snapshot, 12 players: quiet', still, 'bytes; in a twister, a sale, a feud, an HOA notice and a crown, up to', most, 'bytes whole and', (sent / n).toFixed(0), 'bytes a step on average');
    { const blocks = N.mergeBlocks(N.unpackHood(W.sim.base, H.pub(hs).hb), H.pub(hs).hw[10]), truth = W.sim.list(); assert.equal(blocks.length, truth.length); for (const k of truth) { const o = blocks.find(b => b[0] === k[0]); assert.ok(o && Math.hypot(o[2] - k[2], o[3] - k[3], o[4] - k[4]) < .02, 'block ' + k[0] + ' on the wire'); } }
  }
  { // a new host carries on with the same houses, people, plots and events
    const g = game(4, 0), { hs, ros } = g; g.go(); const W = g.W(); W.next = 1e9;
    W.sim.harm([...W.sim.blocks.values()][5]); W.sim.drop(1, .5); const ex = { k: 'king', t0: W.sim.t, t1: W.sim.t + 10 }; X.EV.king.start(W, ex); W.ev.push(ex); const fe = { k: 'feud', t0: W.sim.t, t1: W.sim.t + 10 }; X.EV.feud.start(W, fe); W.ev.push(fe);
    g.until(() => 0, 1);
    const sent = JSON.parse(JSON.stringify(H.pub(hs))), blocks = N.mergeBlocks(N.unpackHood(W.sim.base, sent.hb), sent.hw[10]), men = [...W.sim.men].map(([id, m]) => [id, W.sim.feet(m)]), hs2 = H.fix(sent); H.tick(hs2, ros, .001);
    const W2 = hs2._.hood; assert.equal(W2.sim.blocks.size, blocks.length); W2.sim.list().forEach(k => { const o = blocks.find(b => b[0] === k[0]); assert.ok(o && o[1] === k[1] && Math.hypot(o[2] - k[2], o[3] - k[3], o[4] - k[4]) < .05); });
    for (const [id, p] of men) { const q = W2.sim.feet(W2.sim.men.get(id)); near(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), 0, .15, id); }
    assert.ok(W2.sim.plots[1].st >= 2, 'the dropping plot keeps dropping'); assert.ok(W2.ev.some(e => e.k === 'king' && e.plot === ex.plot)); assert.ok(W2.sim.rope, 'still tied');
    H.tick(hs2, ros, .05); assert.equal(hs2.ph, 'play'); near(W2.clock, W.clock, .2, 'same clock');
  }
  { // nothing leaks into other games
    const g = game(2, 0), { hs } = g; g.go(); H.toLobby(hs); assert.ok(!('hw' in H.pub(hs))); H.setMode(hs, 'ph'); assert.ok(!Object.keys(H.pub(hs)).some(k => /^h[wblo]$/.test(k)));
  }
  console.log('hood rules OK');
}

function bots() { // bots play whole rounds on their own, on every map
  for (const map of N.MAPS) {
    const g = game(0, 9, map, { rounds: 2, time: 120 }), { hs } = g, out = [];
    for (let r = 1; r <= 2; r++) {
      assert.ok(g.until(() => { if (hs.ph === 'play') for (const id of g.ids()) if (hs.pl[id].al === 0 && !out.some(o => o[0] === id && o[1] === r)) out.push([id, r, g.W().clock]); return hs.ph === 'end' && hs.rd === r; }, 140) >= 0, map + ' round ' + r + ' ends');
      for (const k of g.W().sim.list()) assert.ok(k.every(Number.isFinite));
      if (r < 2) assert.ok(g.until(() => hs.rd === r + 1, 14) >= 0);
    }
    const early = out.filter(o => o[2] < 30).length;
    assert.ok(early <= 4, map + ': ' + early + ' bots out in the first 30 s'); assert.ok(out.length >= 6, map + ': only ' + out.length + ' bots went out');
    console.log('hood', map, 'bots OK:', out.map(o => o[2].toFixed(0)).join(' '));
  }
}

function cost() { // what a full room costs the host per physics step
  const g = game(0, 12, 'hmaple', { time: 240 }), { hs } = g; g.go(); const W = g.W(); W.next = 1e9;
  const time = (n, f) => { const t = performance.now(); for (let i = 0; i < n; i++) { if (f) f(); g.step(1 / 60); } return (performance.now() - t) / n; };
  time(60);
  const quiet = time(240);
  for (const k of ['tornado', 'blower', 'sale', 'termites']) { const ex = { k, t0: W.sim.t, t1: W.sim.t + 20 }; X.EV[k].start(W, ex); W.ev.push(ex); }
  const busy = time(300);
  let pub = 0; { const t = performance.now(); for (let i = 0; i < 60; i++) JSON.stringify(H.pub(hs)); pub = (performance.now() - t) / 60; }
  console.log('hood cost: 12 players, quiet', quiet.toFixed(2), 'ms a step, tornado + blowers + sale + termites', busy.toFixed(2), 'ms, snapshot', pub.toFixed(2), 'ms');
  assert.ok(busy < 12, 'too slow: ' + busy.toFixed(1) + ' ms a step');
}

(async () => {
  X.prepare(); await new Promise(r => setTimeout(r, 250)); assert.equal(N.engine.state, 'ready');
  const only = process.argv[2], parts = { physics, events, rules, bots, cost };
  for (const k in parts) if (!only || only === k) parts[k]();
})().catch(e => { console.error(e); process.exit(1); });
