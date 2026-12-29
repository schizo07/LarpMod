'use strict';
// Bomb Brawl as a game mode: settings, rounds, scoring, input over the network, snapshot size and a change of host.
const assert = require('assert').strict;
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} }, performance };
for (const f of ['maps', 'maps2', 'core']) require('../src/' + f + '.js');
const LM = window.LM; let world;
LM.E = Object.assign({}, LM.E, { loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; }, world: () => world });
for (const f of ['bomb/sim', 'bomb/arenas', 'bomb/games', 'bomb/bots', 'guesswho', 'modes', 'bomb/mode']) require('../src/' + f + '.js');
const H = LM.H, X = LM.Bomb, B = LM.bomb;
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} is not within ${e} of ${b}`);
const packed = (i, c) => B.pack(Object.assign(X.blank(), i), c || [0, 0, 0, 0, 0]);
function game(people, bots, map, cfg) {
  const hs = H.newState('bomb'), ros = new Map(); Object.assign(hs.cfg.bomb, cfg); if (map) H.setMap(hs, map);
  for (let i = 0; i < people; i++) ros.set('p' + i, { pid: 'p' + i, name: 'P' + i, cl: i, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] }, bi: packed({}) });
  H.tick(hs, ros, .05); for (let i = 0; i < bots; i++) H.addBot(hs); H.start(hs, ros);
  const g = { hs, ros, step(dt = .05) { H.tick(g.hs, ros, dt); }, until(f, max) { for (let t = 0; t < max; t += .05) { if (f()) return t; g.step(); } return -1; } }; return g;
}
const at = k => B.GAME_KEYS ? 0 : X.GAME_KEYS.indexOf(k) + 1, [COOP, TEAMS, FFA] = [0, 1, 2];
assert.equal(H.MODES.bomb.name, 'Bomb Brawl'); assert.deepEqual(LM.MAP_MODES.bomb, Object.keys(X.ARENAS)); for (const k of LM.MAP_MODES.bomb) { const d = LM.MAPS[k](); assert.ok(d.spawns.length >= 8 && d.theme && LM.MAP_TITLES[k]); }
{ // Bots never block the picker. Each human needs a valid choice, including the default fighter.
  const g = game(2, 1, 'bbyard', { list: FFA, game: at('dm') });
  g.step();
  function pick(id, n, hero) {
    const a = g.ros.get(id).a;
    a.n = n; a.l = [[n, 'pickHero', 1, hero]]; g.step();
  }
  pick('p0', 1, 0); assert.equal(g.hs.ph, 'pre');
  pick('p1', 1, 99); assert.equal(g.hs.ph, 'pre');
  pick('p1', 2, X.FIGHTERS.length-1); assert.equal(g.hs.pl.p1.fighter,X.FIGHTERS.length-1); assert.equal(g.hs.ph, 'play');
}
{ // the playlist and game decide which arenas come up
  const hs = H.newState('bomb'); hs.cfg.bomb.list = TEAMS; hs.cfg.bomb.game = at('hockey'); assert.deepEqual(H.mapsFor('bomb', hs), ['bbrink']); hs.cfg.bomb.list = FFA; assert.equal(B.gameOf(hs.cfg.bomb), '', 'hockey needs teams'); assert.ok(H.mapsFor('bomb', hs).length > 5);
  hs.cfg.bomb.list = COOP; assert.equal(H.least(hs), 1); hs.cfg.bomb.list = TEAMS; assert.equal(H.least(hs), 2); hs.mode = 'ph'; assert.equal(H.least(hs), 2);
  H.setMap(hs, 'bbrink'); assert.notEqual(hs.map, 'bbrink', 'only maps of the chosen mode');
}
{ // a quick tap between two updates still counts once, and nonsense is ignored
  const q = B.blankFeed(); B.feed(q, packed({}, [0, 0, 0, 0, 0])); B.feed(q, packed({}, [1, 0, 0, 0, 0])); B.feed(q, packed({}, [1, 0, 0, 0, 0])); assert.deepEqual(q.pend, [1, 0, 0, 0, 0]); assert.equal(B.read(q).punch, 1); assert.equal(B.read(q).punch, 0);
  const was = JSON.stringify(q); for (const bad of [null, 'x', [1], [NaN, 0, 0, 0], [0, 0, Infinity, 0], {}]) B.feed(q, bad); assert.equal(JSON.stringify(q), was); B.feed(q, [0, 9999, 9999, 0]); assert.ok(Math.hypot(q.cur.mx, q.cur.mz) <= 1.0001);
}
{ // a guest walks, throws a bomb and stops when their page goes quiet
  const g = game(2, 0, 'bbyard', { list: FFA, game: at('dm') }), { hs, ros } = g; assert.deepEqual(hs.bk, ['dm', 'ffa', 1]); assert.equal(hs.ph, 'pre'); const f = hs._.bomb.m.sim.man('p1'), x = f.x;
  ros.get('p1').bi = packed({ mx: x > 0 ? -1 : 1 }); g.step(); assert.equal(f.x, x, 'nobody moves during the countdown'); g.until(() => hs.ph === 'play', 18); for (let i = 0; i < 10; i++) g.step(); assert.ok(Math.abs(f.x - x) > .5, JSON.stringify([f.x, x, f.in, hs.ph, hs._.bomb.m.age, hs._.bomb.m.sim.man('p1') === f]));
  ros.get('p1').bi = packed({ bomb: 1 }, [0, 0, 1, 0, 0]); g.step(); assert.ok(f.hold && f.hold.type === 'normal'); ros.get('p1').bi = null; for (let i = 0; i < 8; i++) g.step(); assert.ok(Math.hypot(f.vx, f.vz) < .2, 'lets go of the keys');
  const out = H.pub(hs); assert.ok(out.bb.b.some(b => b[9] === 'p1')); assert.ok(out.bb.e.some(e => X.KINDS[e[1]] === 'fuse')); assert.ok(!('_' in out)); assert.ok(out.rem > 100 && out.rem < 200, 'the clock is the game’s ' + out.rem);
}
{ // Lag compensation: a page sends the match time it shows with each new input number, and the server works out
  // how far behind that is, within X.LAG_MOST. Without one (an older page, or a bot) there is none.
  const g = game(2, 0, 'bbyard', { list: FFA, game: at('dm') }), { hs, ros } = g; g.until(() => hs.ph === 'play', 18); g.step();
  const sim = hs._.bomb.m.sim, f = sim.man('p1'), t = sim.t;
  ros.get('p1').bi = [...packed({}), 7, Math.round((t - .15) * 1000)]; g.step();
  near(f.lag, .15, .02, 'lag is how far the shown frame was behind when the input arrived');
  ros.get('p1').bi = [...packed({}), 8, Math.round((sim.t - 9) * 1000)]; g.step(); assert.equal(f.lag, X.LAG_MOST, 'capped');
  ros.get('p1').bi = [...packed({}), 9, Math.round((sim.t + 1) * 1000)]; g.step(); assert.equal(f.lag, 0, 'a time from the future means none');
  ros.get('p1').bi = [...packed({}), 10]; g.step(); assert.equal(f.lag, 0, 'no time sent, none');
  assert.equal(sim.man('p0').lag, 0);
}
{ // Only Keep Away supports FFA on Quilt Bowl.
  const g=game(2,0,'bbyard',{list:FFA,game:at('keep'),rounds:2});
  g.until(()=>g.hs.ph==='play',18);
  g.hs.cfg.bomb.game=0;
  g.hs.rotation=['bbquilt','bbcross'];
  g.hs._.bomb.m.end('p0');g.until(()=>g.hs.rd===2,12);
  assert.equal(g.hs.map,'bbcross');assert.notEqual(g.hs.bk[0],'keep');
  assert.equal(g.hs.rotation[0],'bbquilt');
}
{ // the round ends, points are shared out, the next round is another game, and the match ends
  const g = game(2, 2, '?', { list: FFA, rounds: 2, len: 0 }), { hs } = g; const first = hs.bk[0]; g.until(() => hs.ph === 'play', 18); const m = hs._.bomb.m; m.g.o.length = 0; m.end('p1'); if (m.game.order) m.g.winner = 'p1'; else m.g.s.p1 = 99; g.step(); assert.equal(hs.ph, 'end'); assert.equal(hs.win, 'b:p1'); assert.equal(hs.pl.p1.sc, 5); assert.deepEqual(Object.values(hs.pl).map(p => p.sc).sort(), [1, 2, 3, 5]);
  assert.ok(g.until(() => hs.rd === 2, 12) > 0); assert.notEqual(hs.bk[0], first); hs._.bomb.m.end(''); g.until(() => hs.ph === 'lobby', 20); assert.equal(hs.results.rows[0].id, 'p1'); assert.ok(!hs.bb && !hs.bk);
}
{ // teams are even, eight fight, and those who sat out play next
  const g = game(6, 5, 'bbyard', { list: TEAMS, game: at('elim'), rounds: 3 }), { hs } = g, side = t => Object.keys(hs.pl).filter(id => hs.pl[id].t === t); assert.equal(side('red').length, 4); assert.equal(side('blue').length, 4); const sat = side(''); assert.equal(sat.length, 3); assert.ok(sat.every(id => hs.pl[id].al === 0));
  g.until(() => hs.ph === 'play', 18); hs._.bomb.m.end('red'); const reds = side('red'); g.step(); assert.ok(reds.every(id => hs.pl[id].sc === 3)); g.until(() => hs.rd === 2, 12); assert.ok(sat.every(id => hs.pl[id].t), 'the bench plays');
}
{ // co-op: alone is fine, enemies stay out of the scoreboard, everybody shares the points
  const g = game(1, 1, 'bbtable', { list: COOP, game: at('ninja') }), { hs } = g; g.until(() => hs.ph === 'play', 18); const m = hs._.bomb.m;
  // Trigger the controlled kill as soon as the charger spawns, before bots can trade kills.
  assert.ok(g.until(() => m.foes().length > 0, 3) >= 0); assert.equal(Object.keys(hs.pl).length, 2);
  m.sim.kill(m.sim.man('p0'), 'blast', m.foes()[0].id); g.step(); const k = hs.ev.find(e => e[1] === 'k' && e[2] === 'p0'); assert.ok(k, 'player kill event'); assert.equal(k[8], 'charger'); assert.equal(hs.pl.p0.al, 0, 'one life'); m.end('us'); g.step(); assert.ok(Object.values(hs.pl).every(p => p.sc === 3));
}
{ // someone leaves: their side is empty, so the round is over
  const g = game(2, 0, 'bbyard', { list: FFA, game: at('dm') }), { hs, ros } = g; g.until(() => hs.ph === 'play', 18); ros.delete('p1'); g.step(); g.step(); assert.equal(hs.ph, 'end'); assert.equal(hs.win, 'b:p0');
}
{ // a new host carries on from the published state, in every game
  for (const k of X.GAME_KEYS) {
    const list = X.LISTS.findIndex(l => l[0] === X.GAMES[k].lists[0]), g = game(1, 5, '?', { list, game: at(k), len: 2 }); assert.equal(g.hs.bk[0], k); g.until(() => g.hs.ph === 'play', 18); for (let i = 0; i < 160; i++) g.step(); if (g.hs.ph !== 'play') continue;
    const old = g.hs._.bomb.m, wire = JSON.parse(JSON.stringify(H.pub(g.hs))); assert.ok(JSON.stringify(wire).length < 9000, k + ' is ' + JSON.stringify(wire).length + ' bytes'); g.hs = H.fix(wire); g.hs._.bomb = null; g.step(); const m = g.hs._.bomb.m;
    assert.notEqual(m, old); assert.equal(m.key, k); assert.ok(Math.abs(m.g.t - old.g.t) < .3); for (const f of old.sim.men.filter(q => q.alive)) { const n = m.sim.man(f.id); assert.ok(n && Math.hypot(n.x - f.x, n.z - f.z) < 1.4, k + ' ' + f.id); } for (const s in old.g.s) assert.ok(Math.abs(m.g.s[s] - old.g.s[s]) <= 1, k + ' keeps its score'); for (let i = 0; i < 60; i++) g.step();
  }
}
{ // the biggest state still fits the relay (16 KB), with eight players and a full wave
  let big = 0; for (const [map, list, k] of [['bbyard', COOP, 'onslaught'], ['bbswitch', COOP, 'runaround'], ['bbisles', TEAMS, 'ctf'], ['bbloop', FFA, 'race']]) { const g = game(8, 0, map, { list, game: at(k), len: 2 }); for (let i = 0; i < 500; i++) { g.step(); if (i % 5 === 0) big = Math.max(big, JSON.stringify(H.pub(g.hs)).length); } } assert.ok(big < 9000, big + ' bytes'); console.log('  biggest state ' + big + ' bytes');
}
console.log('bomb-mode: settings, rounds, scoring, input, snapshots, benches and a change of host');
