'use strict';
// Worst Neighbours Ever: the ten kinds of street, jumps, lots that change shape, gear, every event starting and ending
// cleanly, events piling up on one lot, rules, snapshots, a change of host and bot matches. Needs the Rapier package,
// like tests/jenga.js. Add `physics`, `events`, `rules`, `bots` or `cost` to run one part.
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
for (const f of ['guesswho', 'modes', 'brawl/sim', 'jenga/sim', 'hood/sim', 'hood/fits', 'hood/maps', 'hood/events', 'hood/antics', 'hood/bots', 'hood/mode']) require('../src/' + f + '.js');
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
const street = (gm, n, map) => { const L = N.layout(gm || 'quiet', n || 4, 5); return { L, sim: new N.Sim(R, map || 'hmaple', L) }; };
const GM = k => N.GAMES.findIndex(g => g.k === k) + 1;
const calm = g => { const W = g.W(); W.next = 1e9; return W; };
const heal = g => { for (const p of Object.values(g.hs.pl)) if (p.al === 1) p.hp = p.mx || 100; };

function physics() {
  for (const G of N.GAMES) for (const n of [1, 2, 7, 12]) { // every kind of street has room for everybody, and is the same on every page
    const L = N.layout(G.k, n, 77), L2 = N.layoutOf(JSON.parse(JSON.stringify({ gm: G.k, n, seed: 77, own: L.own }))), a = N.baseBlocks(L);
    assert.ok(L.plots.length >= (L.kind === 'lots' && G.k !== 'share' && G.k !== 'ring' ? n : 1), G.k + ' for ' + n); assert.deepEqual(L.plots, L2.plots); assert.deepEqual(a, N.baseBlocks(L2));
    for (const p of L.plots) assert.ok([p.x, p.y, p.z, p.h].every(Number.isFinite));
    assert.ok(G.n && G.say.length > 12 && G.every.length === 2, G.k + ' has a name and a rule');
  }
  assert.equal(N.layoutOf(null), null);
  { // the wire: what goes in comes out, and a quiet street sends only the mask
    const L = N.layout('quiet', 12, 3), a = N.baseBlocks(L), k = [700, N.st(4, 11) | 1, -12.34, 3.5, 7.21, .5, -.5, .5, -.5], [o] = N.unpackBlocks(N.packBlocks([k]));
    assert.deepEqual(o.slice(0, 2), k.slice(0, 2)); k.slice(2, 5).forEach((v, i) => near(o[i + 2], v, .006, 'position'));
    const hb = N.packHood(a, a); assert.ok(hb.length < 90, 'a still street is ' + hb.length + ' characters'); assert.equal(N.unpackHood(a, hb).length, a.length);
    for (const bad of [null, 5, '!!', '|']) assert.ok(Array.isArray(N.unpackHood(a, bad)));
    for (const bad of [null, 5, 'x', [1], [[99, {}]], [[0, null]], [[0, { sf: 'evil', y: ['a'], st: 9 }]]]) assert.equal(N.unpackPlots(bad, 12).length, 12);
    const q = N.fresh(3); Object.assign(q, { sf: 'ice', y: [1, 0, 3, 5], h: [2, 5, 6, 3], st: 1, t0: 4 }); const w = N.unpackPlots(JSON.parse(JSON.stringify(N.packPlots([N.fresh(0), q]))), 5); assert.equal(w[3].sf, 'ice'); assert.deepEqual(w[3].y, q.y); assert.equal(w[3].st, 1); assert.equal(w[0].sf, '');
  }
  for (const gm of N.GAMES.map(g => g.k)) { // houses stand still and go to sleep, with somebody on every lawn
    const { L, sim } = street(gm, 12); for (let i = 0; i < 12; i++) { const P = L.plots[i % L.plots.length], v = N.lawn(P, i % 3); sim.addMan('p' + i, [P.x + v[0], P.y + .05, P.z + v[1]], 0); }
    const was = new Map(sim.list().map(k => [k[0], k])); run(sim, 4);
    for (const k of sim.list()) { const o = was.get(k[0]); assert.ok(o && Math.hypot(k[2] - o[2], k[3] - o[3], k[4] - o[4]) < .05, gm + ': a house drifts'); }
    assert.ok([...sim.blocks.values()].every(k => k.body.isSleeping()), gm + ': still houses sleep'); sim.free();
  }
  for (const map of N.MAPS) for (const fast of [0, 1]) { // the gap between two lots can always be jumped, walking or running
    const { L, sim } = street('quiet', 4, map), P = L.plots[0], m = sim.addMan('a', [P.x - 2, .05, P.z + P.face * 3.9], 0); run(sim, .3); let off = false, ok = false;
    run(sim, 4, () => { const p = sim.feet(m), x = p[0] - P.x; m.in = Object.assign(N.blank(), { mx: ok ? 0 : off && x > S.pitch - S.half + 1 ? -.4 : 1, run: fast, jump: x > S.half - .8 && x < S.half + .5 && !off ? 1 : 0 }); if (m.in.jump) off = true; if (off && m.og && x > S.pitch - S.half) ok = true; });
    assert.ok(ok && sim.feet(m)[1] > -1, map + (fast ? ' running' : ' walking') + ' jump lands on the next lot'); sim.free();
  }
  { // a lot takes any mix of changes at once: smaller, higher, tipped and iced, and you stay on it
    const { L, sim } = street(), P = L.plots[0], q = sim.plots[0], m = sim.addMan('a', [P.x, .05, P.z + P.face * 3], 0); run(sim, .3);
    sim.alter(0, { sf: 'ice' }); sim.key_(0, 'h', 3.4, 0, 2); sim.key_(0, 'y', 4, .5, 2); run(sim, 4); const p = sim.feet(m);
    near(q.pose.y, 4, .02, 'risen'); near(q.pose.h, 3.4, .02, 'shrunk'); assert.equal(q.sf, 'ice'); near(p[1], 4, .3, 'carried up'); assert.equal(sim.plotUnder(p), 0);
    const v = [1.2, .4, -2], w = N.toPlot(q.pose, ...N.fromPlot(q.pose, ...v)); v.forEach((x, i) => near(w[i], x, 1e-4, 'to a lot and back'));
    sim.alter(1, { ho: [sim.t, 0, 0, 1.6] }); run(sim, 6); assert.equal(N.onLawn(sim.plots[1], sim.plots[1].pose, 0, 0, 0), false, 'a hole is a hole'); sim.free();
  }
  { // a lot drops away with its house on the path every page draws
    const { L, sim } = street(), i = 3, P = L.plots[i], m = sim.addMan('a', [P.x, .05, P.z + P.face * 3], 0); run(sim, .5); assert.ok(sim.warn(i)); assert.ok(!sim.warn(i)); sim.drop(i, 1); let gone = false;
    run(sim, 3, () => { gone = gone || sim.events.some(e => e.t === 'fall'); }); assert.ok(gone, 'whoever is on it goes with it');
    const o = N.poseAt(P, sim.plots[i], sim.t, sim.G0); assert.ok(o.y < -10, 'fallen'); assert.equal(sim.plotUnder([P.x, 0, P.z]), -1); sim.free();
  }
  { // swings, blasts, twisters, ropes and cracked logs
    const { L, sim } = street(), P = L.plots[0], a = sim.addMan('a', [P.x - 3, .05, P.z + P.face * 4]), b = sim.addMan('b', [P.x - 1.2, .05, P.z + P.face * 4]); run(sim, .4);
    const met = sim.swing(a, -Math.PI / 2, { reach: 2.7, cos: .35, v: 13, up: 5, block: 420, hurt: 12 }); run(sim, .1); assert.ok(met.includes(b) && b.body.linvel().x > 5 && b.hit > 0, 'a bat sends people flying'); assert.equal(b.by, 'a');
    sim.place(b, [P.x + 1, .05, P.z + P.face * 4]); run(sim, .5); sim.blast([P.x - 1, .5, P.z + P.face * 4], 8, 12, 'x', a, 0); run(sim, .1); assert.ok(b.body.linvel().x > 3, 'shockwave');
    const Q = L.plots[1], before = [...sim.blocks.values()].filter(k => k.plot === 1).map(k => k.body.translation().y); let top = 0;
    run(sim, 4, () => { sim.twist(Q.x, Q.home[1], 7); for (const k of sim.blocks.values()) if (k.plot === 1) top = Math.max(top, k.body.translation().y); }); assert.ok(top > Math.max(...before) + 3, 'the twister lifts logs to ' + top.toFixed(1));
    sim.place(a, [P.x - 3, .05, P.z + P.face * 4]); sim.place(b, [P.x, .05, P.z + P.face * 4]); sim.tie(a, b, 4.5); b.body.setLinvel({ x: 20, y: 4, z: 0 }, true); run(sim, .6);
    assert.ok(Math.hypot(sim.feet(a)[0] - sim.feet(b)[0], sim.feet(a)[2] - sim.feet(b)[2]) < 5.5, 'roped together'); sim.untie(); assert.equal(sim.rope, null);
    const k = [...sim.blocks.values()].find(k => k.plot === 2 && (k.st >> 2 & 7) === 0); sim.harm(k); assert.equal(k.st & 1, 1); sim.t += 1; sim.harm(k); assert.ok(!sim.blocks.has(k.id), 'snapped'); sim.free();
  }
  { // body shapes change how you move, and a trampoline throws you
    const { L, sim } = street(), P = L.plots[0], hop = mo => { const m = sim.addMan('m' + mo, [P.x, .05, P.z + P.face * 4]); if (mo) sim.morph(m, mo); run(sim, .4); let up = 0; m.in = Object.assign(N.blank(), { jump: 1 }); run(sim, 1.2, i => { if (i > 2) m.in = N.blank(); up = Math.max(up, sim.feet(m)[1]); }); sim.dropMan(m); return up; };
    const h = hop(''), g = hop('giant'); assert.ok(h > 1 && g > .5, 'jumps ' + h.toFixed(1) + ' and ' + g.toFixed(1)); sim.alter(0, { sf: 'bounce' }); const b = sim.addMan('b', [P.x, .3, P.z + P.face * 4]); let up = 0; run(sim, 4, () => { up = Math.max(up, sim.feet(b)[1]); }); assert.ok(up > 1.7, 'bounced ' + up.toFixed(1)); sim.free();
  }
  console.log('hood physics OK');
}

function events(part) { // each event is announced, does its thing and ends cleanly, on a street full of bots
  const did = {}; let n = 0;
  const all = Object.keys(N.EVENTS), [at, of] = (part || '1/1').split('/').map(Number);   // `events 2/4` runs the second quarter
  for (const k of all.filter((_, i) => i % of === at - 1)) {
    const D = N.EVENTS[k]; assert.ok(D.n && /^#[0-9a-f]{6}$/.test(D.c) && ['lot', 'man', 'all', 'end'].includes(D.s), k + ' has a name, a colour and a scope');
    if (['nuke', 'strike', 'demolish', 'lava', 'repo', 'rain', 'tornado', 'bombs', 'hole'].includes(k)) assert.ok(D.warn >= .6 && D.hard || D.warn >= 1.5, k + ' warns first');
    const g = game(0, 6, 'hmaple', { time: 180, gm: 1 }), { hs } = g; g.go(); const W = calm(g); W.clock = 30; for (let i = 0; i < 20; i++) g.step();
    if (k === 'prefab') for (const b of W.sim.blocks.values()) if (b.plot < 3) b.body.setTranslation({ x: 90, y: 20, z: 90 }, true);
    if (k === 'thief') for (const m of W.sim.men.values()) X.kit.give(W, m, 'bat');
    let e = null; for (let i = 0; i < 6 && !e; i++) e = X.startEvent(W, k); assert.ok(e, k + ' starts'); n++;
    const was = W.sim.list(), out0 = H.pub(hs); assert.ok(out0.he.some(d => d[0] === k), k + ' is published'); assert.ok(JSON.stringify(out0.he).length < 900, k + ' is small on the wire');
    const over = g.until(() => { heal(g); W.next = 1e9; return !W.ev.includes(e) || hs.ph !== 'play'; }, 62);
    if (k !== 'tide') assert.ok(over >= 0, k + ' ends');
    for (const b of W.sim.list()) assert.ok(b.every(Number.isFinite), k + ' blocks finite'); for (const q of W.sim.plots) assert.ok([q.pose.x, q.pose.y, q.pose.z, q.pose.h, ...q.pose.q].every(Number.isFinite), k + ' lots finite');
    const now = new Map(W.sim.list().map(b => [b[0], b])); did[k] = was.filter(b => { const a = now.get(b[0]); return !a || Math.hypot(a[2] - b[2], a[3] - b[3], a[4] - b[4]) > .2; }).length;
    if (hs.ph !== 'play') continue;
    g.step(); if (k === 'feud' || k === 'duel') assert.equal(W.sim.rope, null, 'untied'); if (k === 'permit') assert.equal(W.crane, null, 'back down');
    if (D.mods) assert.deepEqual(H.pub(hs).hw[4], [1, 1, 0, 0], k + ' puts gravity, grip and wind back'); if (['flood'].includes(k)) assert.equal(W.sea, null);
    for (const id in hs.pl) if (hs.pl[id].al === 1) { const m = W.sim.men.get(id); assert.ok(m && !m.isle && !m.duel, k + ': ' + id + ' is on the street'); }
  }
  assert.ok(all.length > 90, all.length + ' events');
  for (const k of ['flu', 'parcel', 'run', 'fuse', 'feud', 'bounty', 'noisy', 'duel', 'king', 'hoa', 'drone']) assert.ok(N.EVENTS[k].d >= 9, k + ' lasts ' + N.EVENTS[k].d + ' s');
  { // events pile up on one lot without undoing each other
    const g = game(0, 5, 'hmaple', { gm: 1 }), W = (g.go(), calm(g)), q = W.sim.plots[0]; for (const k of ['shrink', 'raise', 'ice', 'spin']) assert.ok(X.startEvent(W, k, { p: 0 }), k); g.until(() => { heal(g); return false; }, 9);
    const all = W.sim.plots.filter(q => q.sf === 'ice').length + W.sim.plots.filter(q => q.pose.y > 1).length + W.sim.plots.filter(q => q.pose.h < 4).length; assert.ok(all >= 3, 'all still there: ' + all); assert.ok(q);
  }
  { // the parcel is thrown with a click and goes off; the HOA shoots people who break its rule
    const g = game(3, 0, 'hmaple', { gm: 1 }), { hs, ros } = g; g.go(); const W = calm(g), e = X.startEvent(W, 'parcel'); g.until(() => e.done, 4); g.until(() => 0, .4); const id = e.d.a, m = W.sim.men.get(id), Q = W.sim.plots[0]; m.cool = 0; W.sim.place(m, N.fromPlot(Q.pose, 0, .05, Q.P.face * 4)); ros.get(id).ji = keys({ act: 1, yaw: Q.P.face > 0 ? Math.PI : 0, pitch: .3 }, [0, 1, 0]); g.step(); ros.get(id).ji = keys({}, [0, 1, 0]); g.step(); assert.ok(e.d.x || e.d.a !== id, 'thrown');
    let boom = false; g.until(() => { boom = boom || H.pub(hs).hw[5].some(c => c[1] === 98); return boom; }, 20); assert.ok(boom, 'it went off');
    const h = game(3, 0, 'hmaple', { gm: 1 }); h.go(); const V = calm(h), o = X.startEvent(V, 'hoa', { r: 'nojump' }); h.until(() => o.done, 5); const [a] = h.ids(); h.until(() => 0, .3); V.sim.place(V.sim.men.get(a), N.fromPlot(V.sim.plots[0].pose, 0, .05, V.sim.plots[0].P.face * 4)); h.until(() => 0, .3); const hp = h.hs.pl[a].hp;
    h.ros.get(a).ji = keys({ jump: 1 }, [1, 0, 0]); h.step(); h.ros.get(a).ji = keys({}, [1, 0, 0]); h.until(() => h.hs.pl[a].hp < hp, 3); assert.ok(h.hs.pl[a].hp < hp, 'shot for jumping');
  }
  console.log('hood events OK:', n, 'events; blocks moved:', Object.entries(did).filter(d => d[1]).map(([k, n]) => k + ' ' + n).join(', '));
}

function rules() {
  { // everybody gets a lot, no shoves before or after Go, and nonsense from the network is ignored
    const g = game(5, 0, 'hmaple', { gm: 1 }), { hs, ros } = g; g.step(); assert.equal(H.MODES.hood.name, 'Worst Neighbours Ever');
    const ids = g.ids(); assert.equal(ids.length, 5); assert.equal(new Set(ids.map(id => hs.pl[id].pt)).size, 5); for (const id of ids) assert.equal(hs.hl.own[hs.pl[id].pt], id);
    const W = g.W(); for (const id of ids) { const p = W.sim.feet(W.sim.men.get(id)); assert.equal(W.sim.plotUnder(p), hs.pl[id].pt, 'spawns at home'); assert.ok(!W.sim.roofed(W.sim.men.get(id), p), 'outside the house'); }
    const [a, b] = ids, side = () => { const p = W.sim.feet(W.sim.men.get(a)); W.sim.place(W.sim.men.get(b), [p[0] - 1.4, p[1] + .05, p[2]]); };
    side(); ros.get(a).ji = keys({ act: 1, yaw: Math.PI / 2 }, [0, 1, 0]); g.step(); assert.equal(W.sim.men.get(b).hit, 0, 'no shoving in the countdown');
    hs.rem = 0; g.step(); assert.equal(hs.ph, 'play'); calm(g); side(); ros.get(a).ji = keys({ act: 1, yaw: Math.PI / 2 }, [0, 2, 0]); g.step(); assert.equal(W.sim.men.get(b).hit, 0, 'no shove after Go');
    X.kit.give(W, W.sim.men.get(a), 'bat'); W.sim.men.get(a).cool = 0; side(); ros.get(a).ji = keys({ yaw: Math.PI / 2 }, [0, 2, 0]); g.step(); side(); ros.get(a).ji = keys({ act: 1, yaw: Math.PI / 2 }, [0, 3, 0]); g.step(); assert.ok(W.sim.men.get(b).hit > 0 && hs.pl[b].hp < 100, 'a bat does'); assert.equal(W.sim.men.get(b).by, a);
    const q = W.feeds.get(a), before = JSON.stringify(q); for (const bad of [null, 'x', [1], [NaN, 0, 0, 0, 0, 0, 0], {}]) X.feed(q, bad); assert.equal(JSON.stringify(q), before);
    X.feed(q, [0, 999, 999, 0, 0, 0, 99]); assert.ok(Math.hypot(q.cur.mx, q.cur.mz) < 1.001); assert.ok(q.cur.prop < N.CRANE.length); ros.get(a).ji = null; g.step(); assert.equal(q.cur.mx, 0);
  }
  { // falls put you at the Motel and credit whoever hit you; the last one standing wins, and no fall is survived
    const g = game(3, 0, 'hmaple', { gm: 1 }), { hs } = g; g.go(); const W = calm(g), [a, b, c] = g.ids(), ma = W.sim.men.get(a);
    W.sim.place(ma, [W.L.hx + 5, 3, 0]); ma.by = c; ma.byT = W.sim.t; assert.ok(g.until(() => hs.pl[a].al === 0, 6) >= 0); assert.equal(hs.pl[c].sc, X.POINTS.ko, 'a knockout point'); assert.ok(W.sim.men.get(a).isle); assert.equal(hs.ph, 'play');
    const e = hs.ev.find(e => e[1] === 'k'); assert.deepEqual([e[2], e[3], e[7]], [a, c, 'fall']);
    W.sim.place(W.sim.men.get(b), [W.L.hx + 5, 3, 0]); assert.ok(g.until(() => hs.ph === 'end', 6) >= 0); assert.deepEqual(H.pub(hs).ho, ['last', c]); assert.equal(hs.pl[c].sc, X.POINTS.ko + X.POINTS.last);
  }
  { // before Go a fall costs nothing; time up lets everybody standing win; late arrivals wait at the Motel
    const g = game(2, 0, 'hcrater', { gm: 1 }), { hs, ros } = g; g.step(); const [a] = g.ids(), W = g.W(); W.sim.place(W.sim.men.get(a), [W.L.hx + 5, 1, 0]); g.until(() => 0, 4); assert.equal(hs.pl[a].al, 1); assert.ok(W.sim.plotUnder(W.sim.feet(W.sim.men.get(a))) >= 0, 'back home');
    g.go(); ros.set('late', { pid: 'late', name: 'Late', cl: 7, p: null, a: null, ji: null }); g.step(); assert.equal(hs.pl.late.al, 0); assert.ok(g.W().sim.men.get('late').isle); hs.rem = .01; g.step(); assert.equal(hs.ph, 'end'); assert.deepEqual(H.pub(hs).ho, ['time', 2]);
  }
  { // the street is drawn each round and never twice running, or picked by the host
    const seen = [], g = game(0, 3, 'hmaple', { gm: 0, rounds: 8 }); for (let i = 0; i < 12; i++) { H.toLobby(g.hs); H.start(g.hs, g.ros); g.step(); seen.push(g.hs.hl.gm); } assert.ok(new Set(seen).size >= 4, seen.join());
    for (const G of N.GAMES) { const h = game(0, 3, 'hmaple', { gm: GM(G.k) }); h.step(); assert.equal(h.hs.hl.gm, G.k); }
  }
  { // events keep coming, faster as the round goes on, and the end can't be sat out
    const g = game(0, 8, 'hmaple', { time: 120, gm: 1 }), { hs } = g; g.go(); const W = g.W(), seen = [], had = new Set(); let most = 0, tide = false;
    g.until(() => { heal(g); for (const m of W.sim.men.values()) if (!m.isle && W.sim.feet(m)[1] < -3 && !W.sea) W.sim.place(m, X.kit.home(W, m.id, 0)); most = Math.max(most, W.ev.length); for (const e of W.ev) if (!had.has(e)) { had.add(e); seen.push([W.clock, e.k]); } tide = tide || W.ev.some(e => e.k === 'tide'); return hs.ph === 'end'; }, 124);
    assert.ok(seen[0][0] <= 5, 'first at ' + seen[0][0]); assert.ok(seen.length >= 3, seen.length + ' events'); assert.ok(most === 1, 'Quiet Street must finish one event before another starts: '+JSON.stringify(seen)); assert.ok(tide, 'the sea rises'); assert.ok(new Set(seen.map(s => s[1])).size >= 3, 'variety');
    let gap = 0; seen.forEach((s, i) => { if (i) gap = Math.max(gap, s[0] - seen[i - 1][0]); }); assert.ok(gap >= 4, 'recovery time between events');
    console.log('hood schedule:', seen.map(s => s[1] + '@' + s[0].toFixed(0)).join(' '));
  }
  for (const n of [2, 6]) { // the sea alone finishes a round in which nothing happens and nobody moves
    const g = game(n, 0, 'hmaple', { time: 120, gm: 1 }), { hs } = g; g.go(); const W = calm(g); W.clock = 66; hs.rem = 54; let top = -99; g.until(() => { W.next = 1e9; if (W.sea) top = N.seaAt(W.sea, W.sim.t); return hs.ph === 'end'; }, 56);
    assert.equal(hs.ph, 'end'); assert.ok(top > .3 && ['last', 'none'].includes(hs.ho[0]), 'the sea at ' + top.toFixed(1) + ' leaves ' + hs.ho); assert.ok(g.ids().filter(id => hs.pl[id].al === 1).length <= 1);
  }
  { // paving: one step cracks a slab, the next drops it. sweeper: the bar turns, and speeds up with every knockout. volcano: the lava climbs
    const g = game(2, 0, 'hmaple', { gm: GM('paving') }); g.go(); const W = calm(g), m = W.sim.men.get(g.ids()[0]); g.until(() => W.clock > 1.7, 4); const at = m.at; assert.equal(W.sim.plots[at].sf, 'worn'); assert.equal(W.sim.plots[at].st, 0, 'clock ' + W.clock + ' since ' + m.since + ' t ' + W.sim.t); assert.equal(H.pub(g.hs).hp.p.find(p => p[0] === at)[1].sf, 'worn'); assert.ok(g.until(() => W.sim.plots[at].st >= 2, 4) >= 0, 'drops under somebody standing about');
    for (const [k, f] of [['sweeper', V => V.bar[2]], ['volcano', V => V.level]]) { const h = game(4, 0, 'hmaple', { gm: GM(k) }); h.go(); const V = calm(h), was = f(V), [a] = h.ids(); V.sim.place(V.sim.men.get(a), [V.L.hx + 5, 3, 0]); h.until(() => h.hs.pl[a].al === 0, 10);   /* lava gives you a few seconds to scramble out */ assert.equal(h.hs.pl[a].al, 0); assert.ok(f(V) > was, k + ' gets worse'); }
    const t = game(6, 0, 'hmaple', { gm: GM('terrace') }); t.go(); const V = calm(t), [a] = t.ids(), lot = t.hs.pl[a].pt; V.sim.place(V.sim.men.get(a), [V.L.hx + 9, 3, V.L.hz + 9]); assert.ok(t.until(() => V.sim.plots[lot].st >= 2, 10) >= 0, 'the lot goes with its owner');
  }
  { // twelve neighbours in the middle of chaos fit in a snapshot
    const g = game(4, 8, 'hmaple', { gm: 1 }), { hs } = g; g.go(); const W = calm(g); for (let i = 0; i < 80; i++) g.step(); const still = JSON.stringify(H.pub(hs)).length;
    for (const k of ['tornado', 'sale', 'feud', 'hoa', 'king', 'bombs', 'crates', 'ice', 'raise']) X.startEvent(W, k); for (const m of W.sim.men.values()) X.kit.give(W, m, 'snow');
    let most = 0, sent = 0, prev = null; const n = 180;   // what the server sends a page each step: only the keys that changed (see physics-rooms.js)
    for (let i = 0; i < n; i++) { heal(g); g.step(1 / 60); const o = JSON.parse(JSON.stringify(H.pub(hs))); most = Math.max(most, JSON.stringify(o).length); if (prev) for (const k in o) if (JSON.stringify(o[k]) !== JSON.stringify(prev[k])) sent += JSON.stringify(o[k]).length + k.length + 4; prev = o; }
    assert.ok(most < 14000, 'snapshot is ' + most + ' bytes'); assert.ok(sent / n < 4500, 'each step sends ' + (sent / n).toFixed(0) + ' bytes');
    { const o = H.pub(hs), blocks = N.mergeBlocks(N.unpackHood(W.sim.base, o.hb), o.hw[8]), truth = W.sim.list(); assert.equal(blocks.length, truth.length); for (const k of truth) { const o = blocks.find(b => b[0] === k[0]); assert.ok(o && Math.hypot(o[2] - k[2], o[3] - k[3], o[4] - k[4]) < .02, 'block ' + k[0] + ' on the wire'); } }
    const p = game(4, 8, 'hmaple', { gm: GM('paving') }); p.go(); calm(p); let big = 0; p.until(() => { big = Math.max(big, JSON.stringify(H.pub(p.hs)).length); return p.hs.ph === 'end'; }, 60); assert.ok(big < 14000, 'paving is ' + big + ' bytes');
    console.log('hood snapshot, 12 players: quiet', still, 'bytes; nine events at once', most, 'bytes whole and', (sent / n).toFixed(0), 'bytes a step on average; loose paving up to', big);
  }
  { // a new host carries on with the same houses, people, lots, gear and events
    const g = game(5, 0, 'hmaple', { gm: 1 }), { hs, ros } = g; g.go(); const W = calm(g), ids = g.ids(); W.sim.harm([...W.sim.blocks.values()][5]); 
    const king = X.startEvent(W, 'king'), fe = X.startEvent(W, 'feud'), [spare, rod, big] = ids.filter(id => id !== fe.d.a && id !== fe.d.b).sort((x, y) => (hs.pl[x].pt === king.d.p) - (hs.pl[y].pt === king.d.p)), gone = hs.pl[spare].pt, [glue, up] = W.L.plots.map(p => p.i).filter(i => i !== gone); W.sim.drop(gone, .5); W.sim.alter(glue, { sf: 'glue' }); W.sim.key_(up, 'y', 3, 0, 1); X.kit.give(W, W.sim.men.get(rod), 'rod'); X.kit.become(W, W.sim.men.get(big), 'giant'); g.until(() => fe.done, 4); g.until(() => { heal(g); return 0; }, .6);
    const sent = JSON.parse(JSON.stringify(H.pub(hs))), blocks = N.mergeBlocks(N.unpackHood(W.sim.base, sent.hb), sent.hw[8]), men = [...W.sim.men].filter(([, m]) => !m.isle).map(([id, m]) => [id, W.sim.feet(m)]), hs2 = H.fix(sent); H.tick(hs2, ros, .001);
    const V = hs2._.hood; assert.equal(V.sim.blocks.size, blocks.length); V.sim.list().forEach(k => { const o = blocks.find(b => b[0] === k[0]); assert.ok(o && o[1] === k[1] && Math.hypot(o[2] - k[2], o[3] - k[3], o[4] - k[4]) < .05); });
    for (const [id, p] of men) { const q = V.sim.feet(V.sim.men.get(id)); near(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), 0, .15, id); }
    assert.ok(V.sim.plots[gone].st >= 2, 'the dropping lot keeps dropping'); assert.equal(V.sim.plots[glue].sf, 'glue'); near(V.sim.plots[up].pose.y, W.sim.plots[up].pose.y, .1, 'the raised lot'); assert.equal(V.sim.men.get(rod).it, 'rod'); assert.equal(V.sim.men.get(big).mo, 'giant'); assert.ok(V.ev.some(e => e.k === 'king' && e.d.p === king.d.p)); assert.ok(V.sim.rope, 'still tied');
    H.tick(hs2, ros, .05); assert.equal(hs2.ph, 'play'); near(V.clock, W.clock, .2, 'same clock');
  }
  { // nothing leaks into other games
    const g = game(2, 0), { hs } = g; g.go(); H.toLobby(hs); assert.ok(!('hw' in H.pub(hs))); H.setMode(hs, 'ph'); assert.ok(!Object.keys(H.pub(hs)).some(k => X.KEYS.includes(k)));
  }
  console.log('hood rules OK');
}

function gear() { // everything you can hold does something, structures hold you up, and what lies about works
  const g = game(4, 0, 'hmaple', { gm: 1 }), { hs, ros } = g; g.go(); const W = calm(g), [a, b, c] = g.ids(), sim = W.sim, K = X.kit, A = sim.men.get(a), B = sim.men.get(b), q = sim.plots[0], f = q.P.face, press = [0, 0, 0];
  K.raze(W, 0); const face = f > 0 ? 0 : Math.PI, wait = s => { for (let t = 0; t < s; t += .05) { W.next = 1e9; g.step(); } };
  // a behind b, both looking the way b faces, 1.8 m apart
  const set = (d = 1.8) => { for (const m of [A, B]) { m.fx = {}; m.shield = 0; m.hit = 0; m.mend = 0; sim.morph(m, ''); } for (const id of [a, b, c]) if (hs.pl[id].al) { delete hs.pl[id].mx; hs.pl[id].hp = 100; } sim.place(A, N.fromPlot(q.pose, 0, .05, d / 2), 0); sim.place(B, N.fromPlot(q.pose, 0, .05, -d / 2), 0); sim.place(sim.men.get(c), N.fromPlot(sim.plots[5].pose, 0, .05, 4)); wait(.3); };
  const use = (k, pitch = 0, d, hold = .1) => { set(d); K.give(W, A, k); A.cool = 0; press[1] = (press[1] + 1) & 7; ros.get(a).ji = keys({ act: 1, yaw: 0, pitch }, press); wait(hold); ros.get(a).ji = keys({ yaw: 0, pitch }, press); wait(.1); };
  const hp = id => hs.pl[id].hp;
  for (const k of ['bat', 'gavel', 'blade', 'dagger', 'freezer', 'long', 'staff', 'cane']) { use(k); assert.ok(hp(b) < 100, k + ' hurts'); }
  for (const k of ['snow', 'coco', 'coal', 'rocket']) { use(k, 0, 5); wait(.6); assert.ok(hp(b) < 100, k + ' hits'); }
  use('dagger'); assert.ok(hp(b) < 50, 'from behind'); use('freezer'); assert.ok(B.fx.frozen > sim.t && B.on_ & N.FX.frozen.b); { const p = sim.feet(B); ros.get(b).ji = keys({ mz: -1 }); wait(.5); const r = sim.feet(B); assert.ok(Math.hypot(p[0] - r[0], p[2] - r[2]) < .5, 'frozen people stay put'); ros.get(b).ji = keys({}); }
  use('camera'); assert.ok(B.fx.blind > sim.t); use('letter', 0, 4); assert.equal(hp(b), 100); wait(8.4); assert.ok(hp(b) <= 60, 'the letter arrives');
  use('phone', -.5, 6); assert.ok(W.ev.some(e => e.k === 'orbital')); wait(3); assert.ok(hp(b) < 100 || hp(a) < 100, 'it lands');
  use('mine'); assert.ok([...W.loot.values()].some(l => l.k === 'mine')); W.loot.clear(); use('foam', 0, 3, .5); assert.ok(B.hit > 0 || sim.feet(B)[2] !== 0); use('envelope'); assert.ok(!A.it || A.it !== 'envelope');
  use('cola'); assert.ok(A.on_ & N.FX.cola.b); use('chili'); assert.ok(A.fx.chili > sim.t); use('golem'); assert.ok(W.ev.some(e => e.k === 'golem')); wait(3); assert.ok(hp(b) < 100, 'the snowman throws'); X.kit.struck(W, N.fromPlot(q.pose, W.ev.find(e => e.k === 'golem').d.n[0], 1, W.ev.find(e => e.k === 'golem').d.n[1]), 1, 9, b); wait(.2); assert.ok(!W.ev.some(e => e.k === 'golem'), 'and can be knocked down');
  { set(); K.give(W, A, 'jet'); const y = sim.feet(A)[1]; ros.get(a).ji = keys({ act: 1 }, press); wait(1); assert.ok(sim.feet(A)[1] > y + 2, 'the jetpack flies'); ros.get(a).ji = keys({}, press); wait(2); }
  { set(); K.give(W, A, 'cloud'); let top = 0; press[0]++; ros.get(a).ji = keys({ jump: 1 }, press); wait(.3); ros.get(a).ji = keys({}, press); wait(.1); press[0]++; ros.get(a).ji = keys({ jump: 1 }, press); wait(.1); assert.equal(A.dj, 1); for (let i = 0; i < 10; i++) { top = Math.max(top, sim.feet(A)[1]); wait(.05); } assert.ok(top > 2, 'jumps again: ' + top.toFixed(1)); ros.get(a).ji = keys({}, press); wait(1); }
  { set(4); sim.place(A, N.fromPlot(q.pose, 0, .05, 4)); K.give(W, A, 'grapple'); A.cool = 0; const H = sim.plots.find(o => o.i !== 0 && K.housed(W, o.i) > 8).P, p = sim.feet(A), to = [H.x, H.y + 3, H.z + H.home[1] * 0], yaw = Math.atan2(-(to[0] - p[0]), -(to[2] - p[2])); press[1] = (press[1] + 1) & 7; ros.get(a).ji = keys({ act: 1, yaw, pitch: .06 }, press); wait(.1); assert.ok(Math.hypot(A.body.linvel().x, A.body.linvel().z) > 5, 'pulled'); ros.get(a).ji = keys({}, press); wait(1.5); }
  { set(); K.give(W, A, 'totem'); K.hurt(W, A, 500); assert.ok(hs.pl[a].al === 1 && hp(a) > 0 && !A.it, 'the gnome takes it'); K.give(W, A, 'tea'); hs.pl[a].hp = 50; wait(3); assert.ok(hp(a) > 52, 'tea'); }
  // what can be built: solid, the same on every page, and it goes when it should
  for (const name of N.FITS) { set(); K.fit(W, 0, name, name === 'gate' ? 1 : 7); const solid = N.fitParts(q.xt, f).filter(p => !p.n).length; assert.equal(q.fits.length, solid, name); assert.ok(solid < 60 && N.fitParts(q.xt, f).every(p => [...p.p, ...p.e].every(Number.isFinite))); const w = N.unpackPlots(JSON.parse(JSON.stringify(N.packPlots([q]))), 1)[0]; assert.deepEqual(w.xt, q.xt); sim.alter(0, { xt: null }); assert.equal(q.fits.length, 0); }
  { K.fit(W, 0, 'net'); sim.place(A, [q.pose.x, -4, q.pose.z + 7.5]); let low = 0, top = -99; for (let i = 0; i < 50; i++) { wait(.05); const y = sim.feet(A)[1]; low = Math.min(low, y); if (low < -8) top = Math.max(top, y); } assert.ok(low > -10 && top > 1, 'the umbrella throws you back: ' + low.toFixed(1) + ' to ' + top.toFixed(1)); sim.alter(0, { xt: null }); }
  // out together, stolen gear, undead
  { set(); sim.place(B, N.fromPlot(sim.plots[4].pose, 0, .05, 4)); const e = X.startEvent(W, 'outbreak', { a }); wait(1.5); assert.equal(A.mo, 'ghoul'); const p = sim.feet(A); sim.place(B, [p[0] + .9, p[1], p[2]]); wait(.3); assert.equal(B.mo, 'ghoul', 'it spreads'); e.t1 = sim.t; wait(.2); assert.equal(A.mo + B.mo, '', 'and wears off'); }
  { set(); for (const k of [c, a]) hs.pl[k].hp = 100; const e = X.startEvent(W, 'link', { a, b }); wait(2); assert.ok(e.done); A.it = B.it = ''; K.kill(W, A, 'hp'); assert.equal(hs.pl[b].al, 0, 'both go'); assert.ok(B.isle); }
  // what lies about: in a game of its own, since some of it sets off events that can knock a bystander out
  { const g = game(4, 0, 'hmaple', { gm: 1 }), { hs } = g; g.go(); const W = calm(g), [a, b, c] = g.ids(), sim = W.sim, K = X.kit, A = sim.men.get(a), wait = s => { for (let t = 0; t < s; t += .05) { W.next = 1e9; g.step(); } }; K.raze(W, 0); void b; void c;
    for (const k in N.LOOT) {
      if (k === 'switch') continue;
      A.fx = {}; A.shield = 0; sim.morph(A, ''); hs.pl[a].hp = 100; sim.place(A, N.fromPlot(sim.plots[0].pose, 0, .05, .9), 0); wait(.3); W.loot.clear();
      const id = K.put(W, k, 0, 0, .9, k === 'xmark' ? a : ''); if (k === 'alarm') assert.ok(X.startEvent(W, 'climb')); wait(5);
      const l = W.loot.get(id); assert.ok(N.LOOT[k].keep || N.LOOT[k].life ? true : !l, k + ' is taken'); for (const e of W.ev) e.t1 = 0; wait(.2); if (hs.pl[a].al !== 1) assert.fail(k + ' put somebody out');
    } }
  console.log('hood gear OK:', Object.keys(N.ITEMS).length, 'things to hold,', N.FITS.length, 'to build,', Object.keys(N.LOOT).length, 'to step on');
}

function motel() { // whoever is out walks about the Motel with nothing on them, whatever is going on in the street; then they vote
  for (const [how, k] of [['fall', ''], ['hp', 'moon'], ['hp', 'snow'], ['fall', 'bounty'], ['hp', 'leech'], ['hp', 'chill'], ['hp', 'flu']]) {
    const g = game(4, 0, 'hmaple', { gm: 1 }), { hs, ros } = g; g.go(); const W = calm(g), [a] = g.ids(), m = W.sim.men.get(a);
    X.kit.give(W, m, 'boots'); X.kit.become(W, m, 'wide'); for (const f in N.FX) X.kit.fx(W, m, f, 60); if (k) { X.startEvent(W, k, k === 'moon' || k === 'snow' ? {} : { a }); g.until(() => 0, 3.2); } X.kit.give(W, m, 'boots');
    if (how === 'fall') W.sim.place(m, [W.L.hx + 6, 3, 0]); else X.kit.kill(W, m, 'hp'); assert.ok(g.until(() => m.isle, 6) >= 0); g.until(() => 0, .5);
    const o = H.pub(hs); assert.ok(!o.hi[a], 'nothing left: ' + JSON.stringify(o.hi[a])); assert.deepEqual([m.it, m.mo, m.on_, m.extra || null, hs.pl[a].mx], ['', '', 0, null, undefined]); assert.ok(Object.keys(m.fx).length === 0);
    const p = W.sim.feet(m); ros.get(a).ji = keys({ mx: p[0] > 0 ? -1 : 1 }); g.until(() => 0, .5); const r = W.sim.feet(m); assert.ok(Math.abs(r[0] - p[0]) > 1.2, 'walks: ' + (r[0] - p[0]).toFixed(1)); ros.get(a).ji = keys({ jump: 1 }, [1, 0, 0]); let top = 0; g.until(() => { top = Math.max(top, W.sim.feet(m)[1]); return false; }, .6); assert.ok(top > S.isle.y + .9 && top < S.isle.y + 2.4, 'jumps ' + (top - S.isle.y).toFixed(1));
  }
  { // three streets and a wild card; the most votes win, the last street is not on it, and a fixed street means no vote
    const g = game(3, 0, 'hmaple', { gm: 0, rounds: 3 }), { hs, ros } = g; g.go(); hs.rem = .01; g.step(); assert.equal(hs.ph, 'end'); const v = H.pub(hs).hv; assert.equal(v.o.length, 4); assert.equal(v.o[3], '?'); assert.ok(!v.o.includes(hs.hl.gm)); for (const k of v.o.slice(0, 3)) assert.ok(N.GAME[k]);
    const [a, b, c] = [...ros.values()]; a.jv = v.o[1]; b.jv = v.o[1]; c.jv = 'nonsense'; g.step(); assert.deepEqual(H.pub(hs).hv.n, { [v.o[1]]: 2 }); c.jv = v.o[0]; g.step(); hs.rem = .01; g.until(() => hs.ph === 'pre', 2); assert.equal(hs.hl.gm, v.o[1], 'the vote counts'); assert.ok(!H.pub(hs).hv);
    const h = game(3, 0, 'hmaple', { gm: 2, rounds: 3 }); h.go(); h.hs.rem = .01; h.step(); assert.ok(!H.pub(h.hs).hv); const l = game(3, 0, 'hmaple', { gm: 0, rounds: 1 }); l.go(); l.hs.rem = .01; l.step(); assert.ok(!H.pub(l.hs).hv, 'nothing comes next');
  }
  console.log('hood motel and vote OK');
}

function bots() { // bots play every kind of street on their own, spread over the three maps
  const T = [];
  N.GAMES.forEach((G, n) => {
    const map = N.MAPS[n % N.MAPS.length], g = game(0, 8, map, { rounds: 1, time: 120, gm: n + 1 }), { hs } = g; let len = 0;
    assert.ok(g.until(() => { if (hs.ph === 'play') len = g.W().clock; return hs.ph === 'end'; }, 140) >= 0, G.k + ' ends');
    for (const k of g.W().sim.list()) assert.ok(k.every(Number.isFinite)); assert.ok(len > 9, G.k + ' is over in ' + len.toFixed(0) + ' s'); T.push(G.k + ' ' + len.toFixed(0) + ' s, ' + hs.ho[0]);
    assert.ok(g.ids().filter(id => hs.pl[id].al === 0).length >= 6, G.k + ': too many made it');
  });
  console.log('hood bots OK:', T.join('; '));
}

function cost() { // what a full room costs the host per physics step
  const g = game(0, 12, 'hmaple', { time: 240, gm: 1 }), { hs } = g; g.go(); const W = calm(g);
  const time = (n, f) => { const t = performance.now(); for (let i = 0; i < n; i++) { if (f) f(); g.step(1 / 60); } return (performance.now() - t) / n; };
  time(60); const quiet = time(240); for (const k of ['tornado', 'bombs', 'sale', 'termites', 'crates', 'quake']) X.startEvent(W, k);
  const busy = time(300, () => heal(g)); let pub = 0; { const t = performance.now(); for (let i = 0; i < 60; i++) JSON.stringify(H.pub(hs)); pub = (performance.now() - t) / 60; }
  console.log('hood cost: 12 players, quiet', quiet.toFixed(2), 'ms a step, six disasters at once', busy.toFixed(2), 'ms, snapshot', pub.toFixed(2), 'ms'); assert.ok(busy < 12, 'too slow: ' + busy.toFixed(1) + ' ms a step');
}

(async () => {
  X.prepare(); await new Promise(r => setTimeout(r, 250)); assert.equal(N.engine.state, 'ready');
  const only = process.argv[2], parts = { physics, events, gear, motel, rules, bots, cost };
  for (const k in parts) if (!only || only === k) parts[k](process.argv[3]);
})().catch(e => { console.error(e); process.exit(1); });
