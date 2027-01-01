'use strict';
// Dodgeball on the real movement and walking grid: every rule, the courts' layout, and whole bot matches.
const assert = require('assert').strict, fs = require('fs'), vm = require('vm');
const window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} } };
const context = vm.createContext({ window, console });
function load(file, hooks = '') {
  const filename = require.resolve('../src/' + file + '.js');
  vm.runInContext(fs.readFileSync(filename, 'utf8').replace(/\}\)\(\);\s*$/, hooks + '})();'), context, { filename });
}
load('maps'); load('maps2'); load('core', 'LM.setWorld = w => world = w;'); load('guesswho'); load('modes'); load('dodge');
const { H, E, MAPS, setWorld, dodge: D } = window.LM, { S, F } = D;
E.loadMap = name => {
  const def = MAPS[name]();
  const col = def.boxes.filter(q => q[7] !== 1 || (q[4] <= .05 && q[3] >= .4 && q[5] >= .4))
    .map(([x, y, z, w, h, d]) => ({ minx: x - w / 2, maxx: x + w / 2, miny: y, maxy: y + h, minz: z - d / 2, maxz: z + d / 2 }));
  setWorld({ name, def, col, bounds: def.bounds, props: [], spawns: def.spawns, spawnsGiven: true });
};
const side = p => p.t === 'red' ? 1 : -1, COURTS = H.mapsFor('dodge');
assert.deepEqual([...COURTS], ['gym', 'rooftop', 'bakery']);

// A round with people in it. Everybody stands at their spawn facing the other team.
function court(n = 2, map = 'gym', whistle = true) {
  const hs = H.newState('dodge'), ros = new Map();
  for (let i = 0; i < n; i++) ros.set('p' + i, { name: 'P' + i, cl: i, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] } });
  H.setMap(hs, map); H.start(hs, ros);
  const step = (dt = .05, k = 1) => { for (let i = 0; i < k; i++) H.tick(hs, ros, dt); };
  const act = (id, ...a) => { const q = ros.get(id).a; q.l = [[++q.n, ...a]]; step(); };
  const put = (id, x, z, yaw = z > 0 ? 0 : Math.PI, y = 0) => { ros.get(id).p = [x, y, z, yaw, 0]; };
  for (const id of ros.keys()) { const [x, z, yaw] = hs.pl[id].sp; put(id, x, z, yaw); }
  const team = t => [...ros.keys()].filter(id => hs.pl[id].t === t), [red] = team('red'), [blue] = team('blue');
  const give = (id, fresh = 0) => { const b = hs.balls.find(q => !q[F.HELD] && !q[F.LIVE]); b[F.HELD] = id; b[F.FRESH] = fresh; hs.pl[id].ball = b[0]; return b; };
  const ev = k => hs.ev.filter(e => e[1] === k);
  const g = { hs, ros, step, act, put, team, red, blue, give, ev, p: id => hs.pl[id] };
  if (whistle) { hs.rem = 0; step(); assert.equal(hs.ph, 'play'); }
  return g;
}
const AT = (from, to) => Math.atan2(from[0] - to[0], from[1] - to[1]);

{ // the rush: nothing before the whistle, balls on the line, carried back before they can be thrown
  const g = court(4, 'gym', false), { hs, red, act, put, p } = g;
  assert.equal(hs.balls.length, 4); assert.ok(hs.balls.every(b => b[F.Z] === 0 && b[F.FRESH] === 1));
  put(red, hs.balls[0][F.X], .8); act(red, 'take'); assert.equal(p(red).ball, 0, 'not before the whistle');
  hs.rem = 0; g.step(); act(red, 'take');
  const b = hs.balls.find(q => q[F.HELD] === red); assert.ok(b && p(red).ball === b[0]);
  act(red, 'throw', 0, 0, 1, 0); assert.equal(p(red).ball, b[0], 'still at the line');
  put(red, 0, S.attack + .3); g.step(); put(red, 0, 1); act(red, 'throw', 0, .3, 1, 0);
  assert.equal(p(red).ball, 0, 'once carried back it can be thrown from anywhere'); assert.equal(b[F.LIVE], red);
}
{ // picking up: in reach, on your own half, one at a time
  const g = court(), { hs, red, act, put, p } = g, b = hs.balls[0], place = (x, z, y = S.r) => { b[F.X] = x; b[F.Y] = y; b[F.Z] = z; b[F.VX] = b[F.VY] = b[F.VZ] = 0; };
  for (const q of hs.balls.slice(1)) q[F.X] = -8, q[F.Z] = -12;
  put(red, 0, 5);
  place(0, 5 - S.reach - .2); act(red, 'take'); assert.equal(p(red).ball, 0, 'out of reach');
  place(0, -1.2); put(red, 0, .4); act(red, 'take'); assert.equal(p(red).ball, 0, 'on the other half');
  hs.open = 1; act(red, 'take'); assert.equal(p(red).ball, b[0], 'the line is down');
  act(red, 'drop'); assert.equal(p(red).ball, 0); assert.equal(b[F.HELD], ''); assert.equal(b[F.LIVE], '', 'a dropped ball hurts nobody');
  for (const bad of [NaN, Infinity]) { g.give(red); act(red, 'throw', bad, 0, 1, 0); assert.ok(p(red).ball, 'a broken throw is refused'); hs.balls.forEach(q => { q[F.HELD] = ''; }); p(red).ball = 0; }
}
{ // a hit puts one person out, never a teammate, and never after a bounce
  const g = court(4), { hs, step, act, put, p, team, red } = g, mate = team('red')[1], [b1, b2] = team('blue');
  put(red, 0, 6); put(mate, 0, 4); put(b1, 0, -6); put(b2, 7, -12); g.give(red);
  act(red, 'throw', 0, 0, .8, 0); step(.05, 14);
  assert.equal(p(mate).al, 1, 'a throw passes your own team'); assert.equal(p(b1).al, 0); assert.equal(p(red).sc, S.score.out);
  assert.deepEqual([...g.ev('k')[0].slice(2, 4)], [b1, red]); assert.equal(g.ev('k')[0][7], 'ball');
  put(b2, 0, -12); g.give(red); act(red, 'throw', 0, -.55, .6, 0); step(.05, 30);
  assert.equal(p(b2).al, 1, 'a ball that touched the floor is dead'); assert.equal(hs.ph, 'play');
}
{ // ducking and jumping both clear a throw, and standing still does not
  const run = (height, low, y = 0) => { const g = court(2), { hs, red, blue } = g; g.put(red, 0, 6); g.put(blue, 0, -6, Math.PI, y); g.ros.get(blue).cr = low; const b = g.give(red); b[F.HELD] = ''; g.p(red).ball = 0; b[F.LIVE] = red; Object.assign(b, { [F.X]: 0, [F.Y]: height, [F.Z]: 0, [F.VX]: 0, [F.VY]: .5, [F.VZ]: -28 }); g.step(.02, 20); return g.p(blue).al; };
  assert.equal(run(1.5, 0), 0); assert.equal(run(1.5, 1), 1, 'crouch under a high one'); assert.equal(run(.6, 0), 0); assert.equal(run(.6, 0, 1.15), 1, 'jump over a low one');
}
{ // catching: timed and facing it. The thrower goes out and the longest-out teammate comes back
  const setup = () => { const g = court(6), { hs, red, team } = g, [b1, b2, b3] = team('blue'); g.put(red, 0, 6); g.put(b1, 0, -6); for (const [i, id] of [b2, b3].entries()) { g.put(id, 5 + i * 2, -12); g.p(id).al = 0; g.p(id).hp = 0; g.p(id).outAt = i ? 1 : 2; } g.give(red); return Object.assign(g, { b1, b2, b3 }); };
  let g = setup(); g.act(g.red, 'throw', 0, .02, .5, 0); g.step(.05, 7); g.act(g.b1, 'hands'); g.step(.05, 4);
  assert.equal(g.p(g.red).al, 0, 'caught: the thrower is out'); assert.equal(g.p(g.b1).al, 1); assert.ok(g.p(g.b1).ball, 'and the catcher keeps it');
  assert.equal(g.p(g.b3).al, 1, 'the one out longest returns'); assert.equal(g.p(g.b2).al, 0); assert.ok(g.p(g.b3).inv > 0);
  assert.equal(g.p(g.b1).sc, S.score.caught); assert.deepEqual([...g.ev('rv')[0].slice(2)], [g.b3, g.b1]); assert.equal(g.ev('k').at(-1)[7], 'caught');
  g = setup(); g.put(g.b1, 0, -6, 0); g.act(g.red, 'throw', 0, .02, .5, 0); g.step(.05, 7); g.act(g.b1, 'hands'); g.step(.05, 4); assert.equal(g.p(g.b1).al, 0, 'not with your back to it');
  g = setup(); g.act(g.b1, 'hands'); g.step(.05, 10); g.act(g.red, 'throw', 0, .02, .5, 0); g.act(g.b1, 'hands'); g.step(.05, 12); assert.equal(g.p(g.b1).al, 0, 'too early, and no second try while the hands are down');
}
{ // a ball in hand blocks. A full-power throw knocks it loose
  for (const [power, lost] of [[.4, 0], [1, 1]]) {
    const g = court(2), { red, blue } = g; g.put(red, 0, 5); g.put(blue, 0, -5); g.give(red); g.give(blue);
    g.act(blue, 'hands'); g.act(red, 'throw', 0, .02, power, 0); g.step(.05, 9);
    assert.equal(g.p(blue).al, 1); assert.equal(g.p(red).al, 1, 'a block is not a catch'); assert.equal(!g.p(blue).ball, !!lost); assert.equal(g.ev('db')[0][4], lost);
  }
}
{ // a dive is quick, has a rest, and a held ball slips out after a while, to the other side
  const g = court(2), { hs, red, blue, act, step, p } = g, walk = H.walkSpeed(hs, p(red), true);
  act(red, 'dive'); assert.ok(H.walkSpeed(hs, p(red), true) > walk * 1.3); step(.05, 12); assert.equal(H.walkSpeed(hs, p(red), true), walk);
  act(red, 'dive'); assert.equal(p(red).dive, 0, 'still resting'); step(.05, 50); act(red, 'dive'); assert.ok(p(red).dive > 0);
  g.put(red, 6, 4); g.put(blue, -7, -12); const b = g.give(red); step(.05, Math.ceil(S.grip / .05) + 2); assert.equal(p(red).ball, 0); assert.equal(g.ev('dh')[0][2], red); step(.05, 50); assert.ok(b[F.Z] < 0, 'it rolls across');
}
{ // sideways movement bends a throw to that side, the same for both teams
  for (const id of ['red', 'blue']) for (const way of [-1, 1]) {
    const g = court(2), me = g[id], s = side(g.p(me)), yaw = s > 0 ? 0 : Math.PI; g.put(me, 0, s * 8); g.put(g[id === 'red' ? 'blue' : 'red'], 8, -s * 12);
    const b = g.give(me); g.act(me, 'throw', yaw, .05, .5, way); g.step(.05, 8);
    assert.ok(b[F.X] * way * s > .4, `${id} ${way}: to the right of the thrower is +`);
  }
}
{ // the end: the line drops, a level score goes to sudden death once, then it is a draw
  const g = court(4), { hs, step, red } = g; hs.rem = S.overtime + .02; step(); assert.equal(hs.open, 1); assert.equal(g.ev('ol').length, 1);
  assert.ok(E.world().col.some(c => c.off), 'and people can walk through');
  hs.rem = .01; step(); assert.equal(hs.ph, 'play'); assert.equal(hs.sd, 1); assert.ok(hs.rem > S.sudden - 1);
  hs.rem = .01; step(); assert.equal(hs.win, 'draw');
  hs.rem = 0; step(); assert.equal(hs.ph, 'pre'); assert.equal(hs.open, 0); assert.ok(E.world().col.every(c => !c.off), 'the next round has its line back');
  assert.ok(hs.balls.every(b => !b[F.HELD] && b[F.FRESH]) && Object.values(hs.pl).every(p => !p.ball));
}
{ // another host carries on from the published state
  const g = court(4), { hs, ros, red } = g; g.put(red, 0, 6); g.give(red); g.act(red, 'throw', 0, .2, .9, 0);
  const next = H.fix(JSON.parse(JSON.stringify(H.pub(hs)))); for (let i = 0; i < 40; i++) { g.step(); H.tick(next, ros, .05); }
  assert.equal(next.win, hs.win); assert.deepEqual(Object.values(next.pl).map(p => p.al), Object.values(hs.pl).map(p => p.al));
}
for (const map of COURTS) { // courts: level for both teams, room to play, and a loose ball always comes to rest inside
  E.loadMap(map); const W = E.world(), [x0, x1, z0, z1] = W.def.bounds, solid = W.def.boxes.filter(q => !q[7] && q[1] >= 0);
  const key = (q, f) => [q[0], q[1], q[2] * f + 0, q[3], q[4], q[5]].map(v => +v.toFixed(3)).join();
  assert.deepEqual(solid.map(q => key(q, 1)).sort(), solid.map(q => key(q, -1)).sort(), map + ' is the same from both ends');
  for (const [x, z] of W.def.spawns) assert.ok(E.navOk(x, z, 0), map + ' spawn');
  for (let i = 0; i < 400; i++) {
    const a = i * 2.4, v = 12 + i % 22, b = [1, (i % 15 - 7) * .8, 1.5, (i % 2 ? 1 : -1) * 9, Math.cos(a) * v, (i % 9) - 2, Math.sin(a) * v, (i % 3) - 1, 'x', '', 0];
    for (let k = 0; k < 400; k++) D.fly(b, .05);
    assert.ok(b[1] > x0 - .01 && b[1] < x1 + .01 && b[3] > z0 - .01 && b[3] < z1 + .01 && b[2] > .1 && b[2] < 2.2, `${map}: a ball got away to ${b.slice(1, 4)}`);
  }
}
// ---------- whole bot matches ----------
const total = { rounds: 0, throws: 0, hits: 0, caught: 0, blocks: 0, back: 0, seconds: 0, overtime: 0, sudden: 0 }, wins = {};
for (const map of COURTS) for (const n of [2, 3, 6, 10]) {
  const hs = H.newState('dodge'), ros = new Map(); for (let i = 0; i < n; i++) H.addBot(hs);
  H.setMap(hs, map); H.start(hs, ros);
  let seen = 0, t = 0, last = 0, ended = false;
  for (; hs.ph !== 'lobby' && t < 900; t += .05) {
    H.tick(hs, ros, .05);
    for (const e of hs.ev || []) if (e[0] > seen) { seen = e[0]; const k = e[1]; if (k === 'dt') { total.throws++; last = t; } if (k === 'k') total[e[7] === 'caught' ? 'caught' : 'hits']++; if (k === 'db') total.blocks++; if (k === 'rv') total.back++; if (k === 'ol') total.overtime++; if (k === 'ds') total.sudden++; }
    if (hs.ph === 'play') {
      total.seconds += .05; ended = false;
      for (const id in hs.bots) { const b = hs.bots[id], p = hs.pl[id]; if (p.al === 1 && !hs.open) assert.ok(b.z * side(p) > -.1, 'nobody crosses the line while it is up'); assert.ok(b.y < 1.7 && Number.isFinite(b.x)); }
      const held = hs.balls.filter(b => b[F.HELD]); assert.equal(new Set(held.map(b => b[F.HELD])).size, held.length);
      for (const b of held) assert.equal(hs.pl[b[F.HELD]].ball, b[0]);
    } else { last = t; if (hs.ph === 'end' && !ended) { ended = true; total.rounds++; wins[hs.win] = (wins[hs.win] || 0) + 1; } }
    assert.ok(t - last < 25, `${map}, ${n} bots: nobody threw for 25 seconds`);
  }
  assert.equal(hs.ph, 'lobby', 'the match ends');
}
console.log('  ' + Object.entries(total).map(([k, v]) => Math.round(v) + ' ' + k).join(', ') + ' · wins ' + JSON.stringify(wins));
assert.ok(total.hits > total.rounds && total.caught > 5 && total.back > 3);
assert.ok(Math.min(wins.red, wins.blue) > Math.max(wins.red, wins.blue) * .5, 'neither side is favoured');
console.log('dodgeball ok');
