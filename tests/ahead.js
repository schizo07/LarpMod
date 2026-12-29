'use strict';
// A guest's own character over a slow, uneven connection: how soon keys show, and how closely the page's guess matches
// what the host decides. Time is simulated. The Chaos Jenga part needs Rapier, like tests/jenga.js.
const assert = require('assert').strict;
let R = null; try { R = require('@dimforge/rapier3d-compat'); } catch (e) { }
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} }, RAPIER: R, performance };
for (const f of ['maps', 'maps2', 'core']) require('../src/' + f + '.js');
const LM = window.LM; let world;
LM.E = Object.assign({}, LM.E, { loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; }, world: () => world });
for (const f of ['ahead', 'bomb/sim', 'bomb/arenas', 'bomb/games', 'bomb/bots', 'bomb/ahead', 'guesswho', 'modes', 'bomb/mode', 'brawl/sim', 'jenga/sim', 'jenga/maps', 'jenga/mode', 'jenga/ahead']) require('../src/' + f + '.js');
const H = LM.H, X = LM.Bomb, J = LM.Jenga;

// Messages arrive in order, each delay ms late plus up to jitter ms.
function pipe(delay, jitter, rand) { let free = 0; const q = []; return { put(t, m) { free = Math.max(free, t + (delay + rand() * jitter) / 1000); q.push([free, m]); }, take(t) { const out = []; while (q.length && q[0][0] <= t) out.push(q.shift()[1]); return out; } }; }

function bomb(delay, jitter, keys, seconds) {
  const hs = H.newState('bomb'), ros = new Map(), rand = X.rng(7); H.setMap(hs, 'bbyard'); Object.assign(hs.cfg.bomb, { list: 2, game: X.GAME_KEYS.indexOf('dm') + 1 });
  for (const id of ['p0', 'p1']) ros.set(id, { pid: id, name: id, cl: 0, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, bi: [0, 0, 0, 0] });
  H.tick(hs, ros, .05); H.start(hs, ros); H.tick(hs, ros, .05); hs.rem = 0; H.tick(hs, ros, .05); assert.equal(hs.ph, 'play');
  const run = new X.Runner('bbyard', 'p1'), m = hs._.bomb.m, f = m.sim.man('p1'); m.sim.boxesOn = false; m.sim.solids = run.sim.solids = [X.solid([0, -.5, 0], [40, .5, 40])]; m.sim.spawn(f, [0, 3, 0], 0); m.sim.spawn(m.sim.man('p0'), [-7, -3, 0], 0);
  const up = pipe(delay, jitter, rand), down = pipe(delay, jitter, rand), counts = [0, 0, 0, 0, 0], host = [], guest = []; let was = {}, shot = 0, moved = 0;
  const start = [f.x, f.z];
  for (let n = 0; n < seconds * 120; n++) {
    const t = n / 120, i = Object.assign(X.blank(), keys(t));
    X.BUTTONS.forEach((k, b) => { if (i[k] && !was[k]) counts[b] = counts[b] + 1 & 7; }); was = i;
    const a = LM.bomb.pack(i, counts); a.push(run.input(a, t)); up.put(t, a);
    for (const q of up.take(t)) { LM.bomb.heard(hs, 'p1', q); ros.get('p1').bi = q; }
    if (n % 2 === 0) { hs._.bomb.frameAt = performance.now(); m.step(id => id === 'p1' ? LM.bomb.read(hs._.bomb.feeds.get(id)) : null); host.push([t, f.x, f.y, f.z]); }
    if (t - shot >= .05) { shot = t; down.put(t, JSON.parse(JSON.stringify(H.pub(hs).bb))); }
    for (const s of down.take(t)) run.snapshot(s, new Map(s.f.map(q => [q[0], { id: q[0], x: q[4] / 100, y: q[5] / 100, z: q[6] / 100, vx: 0, vz: 0, fl: q[11], rag: q[17], frozen: q[16][7] }])));
    const p = run.now(t); if (p) { guest.push([t, p.x, p.y, p.z]); if (!moved && Math.hypot(p.x - start[0], p.z - start[1]) > .05) moved = t; }
  }
  // the host reaches the same moment of input one trip later
  let worst = 0, sum = 0, k = 0; const trip = (delay + jitter / 2) / 1000;
  for (const [t, x, y, z] of guest) { const h = host.find(q => q[0] >= t + trip); if (!h || t < 1) continue; const e = Math.hypot(h[1] - x, h[2] - y, h[3] - z); worst = Math.max(worst, e); sum += e; k++; }
  return { moved, worst, mean: sum / k, news: run.news.map(e => e[0]), far: Math.hypot(f.x - start[0], f.z - start[1]) };
}
{
  const go = t => t < .5 ? {} : { mx: Math.floor(t / .7) % 2 ? 1 : -1, mz: Math.floor(t / 1.1) % 2 ? .5 : -.5, run: 1, jump: t % 1.3 < .1 ? 1 : 0 };
  for (const [delay, jitter] of [[20, 5], [75, 20], [150, 40]]) {
    const r = bomb(delay, jitter, go, 6);
    assert.ok(r.moved - .5 < .07, 'keys show at once with ' + delay * 2 + ' ms: ' + (r.moved - .5)); assert.ok(r.mean < .3, 'mean error ' + r.mean); assert.ok(r.worst < 1.6, 'worst error ' + r.worst); assert.ok(r.news.includes('jump'), 'your own jump is heard at once');
    console.log(`  Bomb Brawl, ${delay * 2} to ${delay * 2 + jitter * 2} ms round trip: keys show after ${Math.round((r.moved - .5) * 1000)} ms, guess off by ${r.mean.toFixed(2)} m on average, ${r.worst.toFixed(2)} m at worst`);
  }
}
{ // the host's word goes: limp, carried and frozen people are not predicted, and old hosts that send no numbers still work
  const m = new X.Match('bbyard', 'dm', [{ id: 'a', cl: 0 }, { id: 'b', cl: 1 }], { list: 'ffa', len: 1, seed: 3 }), run = new X.Runner('bbyard', 'a'), f = m.sim.man('a');
  const look = () => { const s = JSON.parse(JSON.stringify(m.pack())); s.a = { a: [n, 1] }; run.snapshot(s, new Map(s.f.map(q => [q[0], { id: q[0], x: 0, y: 0, z: 50, fl: q[11], rag: q[17], frozen: q[16][7] }]))); return s; };
  let n = run.input([0, 0, 0, 0], 0); run.now(0); run.now(.1); look(); assert.ok(run.now(.12));
  m.sim.limp(f, 2); look(); assert.equal(run.now(.14), null); f.rag = null; f.down = 0; look(); assert.ok(run.now(.16)); f.frozen = 3; look(); assert.equal(run.now(.18), null); f.frozen = 0; f.alive = false; look(); assert.equal(run.now(.2), null); f.alive = true;
  const s = look(); delete s.a; run.snapshot(s, new Map([['a', { id: 'a', fl: 1, frozen: 0 }]])); assert.equal(run.now(.22), null);
}
{ // Your punch on a fighter is shown the moment your fist meets them as you see them, and only once: the host's
  // copy adds nothing but a big hit's number. Shielded, protected and teammate fighters wait for the host.
  const punch = (trip, other) => {
    const hs = H.newState('bomb'), ros = new Map(), rand = X.rng(5); H.setMap(hs, 'bbyard'); Object.assign(hs.cfg.bomb, { list: 2, game: X.GAME_KEYS.indexOf('dm') + 1 });
    for (const id of ['p0', 'p1']) ros.set(id, { pid: id, name: id, cl: 0, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, bi: [0, 0, 0, 0] });
    H.tick(hs, ros, .05); H.start(hs, ros); H.tick(hs, ros, .05); hs.rem = 0; H.tick(hs, ros, .05);
    const run = new X.Runner('bbyard', 'p1'), m = hs._.bomb.m, f = m.sim.man('p1'), g = m.sim.man('p0'); m.sim.boxesOn = false; m.sim.solids = run.sim.solids = [X.solid([0, -.5, 0], [40, .5, 40])];
    m.sim.spawn(f, [0, 3, 0], 0); m.sim.spawn(g, [0, 2.1, 0], 0); f.safe = g.safe = 0; Object.assign(g, other || {});
    const up = pipe(trip * 500, 0, rand), down = pipe(trip * 500, 0, rand), counts = [0, 0, 0, 0, 0]; let was = {}, seen = null, host = null;
    for (let n = 0; n < 2 * 120; n++) {
      const t = n / 120, i = Object.assign(X.blank(), t >= 1 && t < 1.1 ? { punch: 1 } : {});
      X.BUTTONS.forEach((k, b) => { if (i[k] && !was[k]) counts[b] = counts[b] + 1 & 7; }); was = i;
      const a = LM.bomb.pack(i, counts); a.push(run.input(a, t)); up.put(t, a);
      for (const q of up.take(t)) { LM.bomb.heard(hs, 'p1', q); ros.get('p1').bi = q; }
      if (n % 2 === 0) { m.step(id => id === 'p1' ? LM.bomb.read(hs._.bomb.feeds.get(id)) : null); if (!host && m.sim.events.some(e => e[1] === 'punch' && X.punchHit(e[5]))) host = t; m.sim.events.length = 0; g.x = 0; g.z = 2.1; g.vx = g.vz = 0; }
      if (n % 2 === 0) down.put(t, JSON.parse(JSON.stringify(m.pack())));
      for (const s of down.take(t)) { s.a = { p1: hs._.bomb.feeds.get('p1').applied }; const men = new Map(s.f.map(q => [q[0], { id: q[0], team: q[1], kind: q[2], x: q[4] / 100, y: q[5] / 100, z: q[6] / 100, vx: 0, vz: 0, fl: q[11], hp: q[12], shield: q[16][4] / 10, safe: (q[16][9] || 0) / 10, rag: q[17], frozen: q[16][7] }])); run.snapshot(s, men); run.sees(men); }
      run.now(t); if (!seen && run.news.some(e => e[0] === 'punch')) seen = t; run.news.length = 0;
    }
    return { seen: seen && seen - 1, host: host && host - 1 + trip / 2 };   // the host's copy reaches the page half a trip later
  };
  const r = punch(.3);
  assert.ok(r.seen !== null && r.seen < .12, 'your punch shows as your fist lands: ' + r.seen); assert.ok(r.host > r.seen + .25, 'the host copy comes a round trip later: ' + r.host);
  console.log(`  Bomb Brawl punch, 300 ms round trip: your hit shows after ${Math.round(r.seen * 1000)} ms instead of ${Math.round(r.host * 1000)} ms`);
  assert.equal(punch(.3, { shield: 10 }).seen, null, 'a shield waits for the host');
  const run = new X.Runner('bbyard', 'p1'); run.sees(new Map([['p1', { id: 'p1', team: 'red', fl: 0, hp: 100 }], ['p2', { id: 'p2', team: 'red', fl: 0, hp: 100, x: 0, y: 0, z: 0 }], ['p3', { id: 'p3', team: 'blue', fl: 0, hp: 100, x: 0, y: 0, z: 0 }]]));
  assert.deepEqual(run.ghosts.map(g => g.id), ['p3'], 'teammates are not punched ahead'); assert.ok(run.ghosts.every(g => g.safe > 0), 'and nobody is grabbed ahead');
}
{ // a page that slept starts over instead of replaying minutes
  const l = new LM.Ahead(1 / 60); let steps = 0; const o = { ready: true, step() { steps++; }, save: () => ({}), load() { } }; l.send('a', {}, 0); l.advance(0, o); l.advance(.1, o); assert.ok(steps >= 5 && steps <= 6); l.advance(90, o); assert.ok(steps <= 6); assert.equal(l.rewind([1, 1], o), false); assert.equal(l.rewind(null, o), false);
}

async function jenga(delay, jitter) {
  const hs = H.newState('trash'), ros = new Map(), rand = X.rng(9); H.setMap(hs, 'jclassic');
  for (const id of ['p0', 'p1']) ros.set(id, { pid: id, name: id, cl: 0, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, ji: [0, 0, 0, 0, 0, 0, 0] });
  H.tick(hs, ros, .05); H.setMap(hs, 'jclassic'); H.start(hs, ros); H.tick(hs, ros, .05); hs.rem = 0; H.tick(hs, ros, .05); assert.equal(hs.ph, 'play');
  const M = LM.jenga, W = hs._.jenga, id = Object.keys(hs.pl).find(k => hs.pl[k].t === 'v'), boss = W.boss, sim = W.sim, man = sim.men.get(id), out = {};
  for (const who of [id, boss]) {
    const run = new J.Climber(R, 'jclassic', who), up = pipe(delay, jitter, rand), down = pipe(delay, jitter, rand), host = [], guest = []; let shot = 0, n = [0, 0, 0], jumped = 0, moved = 0, start = null, lastB = '', blocks = null;
    const at = () => who === id ? sim.feet(man) : [sim.car[0], sim.car[1], 0];
    for (let k = 0; k < 4 * 120; k++) {
      const t = k / 120, i = J.blank(); if (t > .5) { i.mx = Math.floor((t - .5) / .4) % 2 ? -1 : 1; i.jump = t % 1.2 < .1 ? 1 : 0; } if (i.jump && !jumped) n[0] = n[0] + 1 & 7; jumped = i.jump;
      const a = M.packInput(i, n); a.push(run.input(a, t)); up.put(t, a); for (const q of up.take(t)) M.feed(W.feeds.get(who), q);
      if (k % 2 === 0) { W.t += J.DT; if (who === id) man.in = M.read(W.feeds.get(who)); else sim.drive(M.read(W.feeds.get(who))); sim.step(); host.push([t, ...at()]); }
      if (t - shot >= .05) { shot = t; W.blocks = J.packBlocks(sim.list()); const s = H.pub(hs); down.put(t, JSON.parse(JSON.stringify([s.jw, s.jb]))); }
      for (const [w, b] of down.take(t)) { if (b !== lastB) { lastB = b; blocks = new Map(J.unpackBlocks(b).map(q => [q[0], q])); } run.snapshot({ t: w[0], blocks, men: new Map(Object.keys(w[1]).map(q => [q, J.unpackMan(w[1][q])])), car: w[3] }, w[5][who], who === boss); }
      const p = run.now(t), q = p && (p.man || [...p.car, 0]); if (q) { guest.push([t, ...q.slice(0, 3)]); if (t < .5) start = q; else if (!moved && Math.hypot(q[0] - start[0], q[2] - start[2]) > .05) moved = t; }
    }
    let worst = 0, sum = 0, c = 0; for (const [t, x, y, z] of guest) { const h = host.find(q => q[0] >= t + (delay + jitter / 2) / 1000); if (!h || t < 1) continue; const e = Math.hypot(h[1] - x, h[2] - y, h[3] - z); worst = Math.max(worst, e); sum += e; c++; }
    run.free(); out[who === id ? 'survivor' : 'launcher'] = { moved: moved - .5, worst, mean: sum / c };
  }
  M.dispose(); return out;
}
(async () => {
  if (!R) console.log('  Chaos Jenga: skipped (install @dimforge/rapier3d-compat to run it)');
  else {
    await R.init(); J.engine.R = R; J.engine.state = 'ready';
    const r = await jenga(75, 20);
    for (const k in r) { console.log(`  Chaos Jenga ${k}, 150 to 190 ms round trip: keys show after ${Math.round(r[k].moved * 1000)} ms, off by ${r[k].mean.toFixed(2)} m on average, ${r[k].worst.toFixed(2)} m at worst`); assert.ok(r[k].moved < .07, k + ' ' + r[k].moved); assert.ok(r[k].mean < .35, k + ' ' + r[k].mean); }
  }
  console.log('ahead: your own character answers at once and agrees with the host');
})().catch(e => { console.error(e); process.exitCode = 1; });
