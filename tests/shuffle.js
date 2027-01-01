'use strict';
// Death by Shuffle rules: the draft, every event out of the music box, every card and trinket, ghosts, points,
// what each seat may see, a new host taking over, and how fast bot tables play out.
const assert = require('assert').strict;
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} } };
require('../src/maps.js'); require('../src/maps2.js'); require('../src/core.js');
const LM = window.LM;
let world;
LM.E = { propInfo: LM.E.propInfo, loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; },
  world: () => world, groundAt: () => 0, ray: () => null, los: () => true, roofAbove: () => false, move() {}, path: () => [], freeSpot: () => [0, 0, 0] };
require('../src/guesswho.js'); require('../src/modes.js'); require('../src/shuffle.js');
const H = LM.H, X = LM.shuffle, S = X.S;
// fix what Math.random says while something happens
const rolled = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

function table(n, bots = 0) {
  const hs = H.newState('shuf'), ros = new Map();
  for (let i = 0; i < n; i++) ros.set('p' + i, { name: 'P' + i, cl: i, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] } });
  for (let i = 0; i < bots; i++) H.addBot(hs);
  H.tick(hs, ros, 0);
  H.start(hs, ros);
  const step = (dt = .05) => H.tick(hs, ros, dt);
  const act = (id, ...a) => { const q = ros.get(id).a; q.l = [[++q.n, ...a]]; step(.01); };
  step(.01);
  return { hs, ros, step, act, sh: () => hs.sh, q: id => hs.pl[id].sq, al: id => hs.pl[id].al, out: (id, how) => hs.sh.r.l.some(r => r[0] === id && r[1] === how) };
}
// a table past its first draft, seats in order p0, p1, ... with empty hands
function playing(n) {
  const g = table(n), { hs } = g;
  hs.rem = 0; g.step(.01); assert.equal(hs.ph, 'play'); assert.equal(hs.sh.s, 'draft');
  for (let i = 0; i < n; i++) { const q = g.q('p' + i); assert.equal(q.h.length, 1); assert.equal(q.of.length, 3); q.of = []; q.h = []; q.st = i; }
  hs.rem = 0; g.step(.01); assert.equal(hs.sh.s, 'wind');
  return g;
}
// put an event on the table, with its clock running
function force(g, key, who) {
  X._start(g.hs, key, who); assert.equal(g.sh().s, 'pop'); assert.equal(g.sh().d.k, key);
  g.hs.rem = 0; g.step(.001); return g.sh().d;
}
const time = g => { g.hs.rem = 0; g.step(.001); };
const hand = (g, id, ...cards) => { g.q(id).h = cards; };
const play = (g, id, key, to = '') => g.act(id, 'play', g.sh().d ? g.sh().d.i : 0, g.q(id).h.indexOf(key), key, to);

// the draft: three different trinkets, one pick each, and it ends early when everybody has chosen
{
  const g = table(3), { hs } = g; hs.rem = 0; g.step(.01);
  const offer = g.q('p0').of.slice(); assert.equal(new Set(offer).size, 3);
  g.act('p0', 'take', 1); assert.deepEqual(g.q('p0').m, [offer[1]]); assert.deepEqual(g.q('p0').of, []);
  g.act('p0', 'take', 0); assert.equal(g.q('p0').m.length, 1, 'one each');
  g.act('p1', 'take', 0); assert(hs.rem > 1); g.act('p2', 'take', 0); assert(hs.rem < 1, 'nobody left to wait for');
}
// the revolver: a live one kills and is counted, a click hands the gun over, doing nothing turns it on yourself
{
  let g = playing(4), d = force(g, 'gun', 'p0');
  g.act('p1', 'aim', d.i, 'p2'); assert.equal(d.step, 'pick', 'only the holder aims');
  g.act('p0', 'aim', d.i - 1, 'p2'); assert.equal(d.step, 'pick', 'an old click does nothing');
  g.act('p0', 'aim', d.i, 'p2'); assert.equal(d.v, 'p2'); assert.deepEqual(d.hot, ['p2']);
  rolled(.99, () => time(g)); assert.equal(g.al('p2'), 1); assert.equal(d.t, 'p2', 'a click: the gun is theirs'); assert.equal(d.by, 'p0');
  g.act('p2', 'aim', d.i, 'p0'); rolled(.1, () => time(g));
  assert.equal(g.al('p0'), 0); assert.equal(g.q('p2').ko, 1); assert.equal(g.sh().s, 'show'); assert(g.out('p0', 'gun'));
  g = playing(3); d = force(g, 'gun', 'p0'); time(g); assert.equal(d.v, 'p0'); rolled(.1, () => time(g)); assert.equal(g.al('p0'), 0, 'too slow'); assert.equal(g.q('p0').ko, 0);
}
// the cleaver: early and late both kill, in time sends it on to somebody else, quicker
{
  for (const [at, how] of [[.4, 'flinch'], [-.95, 'late']]) { const g = playing(3), d = force(g, 'duck', 'p0'); g.hs.rem = d.cue + at; g.act('p0', 'duck', d.i, g.hs.rem); assert.equal(g.al('p0'), 0); assert(g.out('p0', how)); }
  const g = playing(3), d = force(g, 'duck', 'p0'), rx = d.rx;
  g.hs.rem = d.cue - .3; g.act('p1', 'duck', d.i, g.hs.rem); assert.equal(d.n, 0, 'not your head');
  g.act('p0', 'duck', d.i, g.hs.rem); assert.equal(g.al('p0'), 1); assert.equal(d.n, 1); assert.notEqual(d.t, 'p0'); assert(d.rx < rx);
  // a late packet still counts when the page saw it in time
  const t = d.t; g.hs.rem = d.cue - d.rx - .2; g.act(t, 'duck', d.i, d.cue - .2); assert.equal(g.al(t), 1, 'lag is forgiven');
  const u = d.t; time(g); assert.equal(g.al(u), 0, 'never ducked');
}
// the cake: thrown to anybody but straight back, and the fuse is nobody's business
{
  const g = playing(4), d = force(g, 'cake', 'p0');
  g.act('p0', 'throw', d.i, 'p2'); assert.equal(d.t, 'p0', 'not in the same breath'); g.step(.5);
  g.act('p0', 'throw', d.i, 'p2'); assert.equal(d.t, 'p2'); g.step(.5);
  g.act('p2', 'throw', d.i, 'p0'); assert.equal(d.t, 'p2', 'not straight back');
  g.act('p2', 'throw', d.i, 'p3'); assert.equal(d.t, 'p3'); assert.equal(H.pub(g.hs).sh.d.fuse, undefined);
  g.sh().hid.fuse = .01; g.step(.05); assert.equal(g.al('p3'), 0); assert.equal(g.q('p2').ko, 1, 'whoever threw it gets the credit');
}
// the fuse burns at the same speed on a server that steps 250 times a second
{ const g = playing(3), d = force(g, 'cake', 'p0'); g.sh().hid.fuse = 2; for (let i = 0; i < 480; i++) g.step(.004); assert.equal(g.al('p0'), 1); assert(Math.abs(d.age - 1.92) < .02); for (let i = 0; i < 30; i++) g.step(.004); assert.equal(g.al('p0'), 0); }
// the jury: the accused do not vote, the dead do, a Loud Voice counts twice
{
  const g = playing(5), { hs } = g; force(g, 'gun', 'p4'); g.act('p4', 'aim', g.sh().d.i, 'p3'); rolled(.1, () => time(g)); assert.equal(g.al('p3'), 0);
  const d = force(g, 'jury', 'p0'), [a, b] = d.pair, voters = ['p0', 'p1', 'p2', 'p4'].filter(k => !d.pair.includes(k));
  g.act(a, 'vote', d.i, b); assert.deepEqual(d.votes, {});
  g.act(voters[0], 'vote', d.i, a); g.act('p3', 'vote', d.i, b); g.q(voters[1]).m = ['loud'];
  assert(hs.rem > 2); g.act(voters[1], 'vote', d.i, b); assert(hs.rem < 2, 'everybody has voted');
  time(g); assert.equal(g.al(b), 0); assert.equal(g.al(a), 1);
}
// handcuffs: nothing happens until one of them dies
{
  const g = playing(5), d = force(g, 'cuffs', 'p0'), [a, b] = d.pair;
  assert.equal(g.sh().s, 'show'); assert.equal(X.seatedIds(g.hs).length, 5); assert(d.pair.includes(g.sh().want), 'and Mortimer comes back for them');
  const c = ['p0', 'p1', 'p2', 'p3', 'p4'].find(k => !d.pair.includes(k)), e = force(g, 'gun', c);
  g.act(c, 'aim', e.i, a); rolled(.1, () => time(g)); assert.equal(g.al(a), 0); assert.equal(g.al(b), 0); assert(g.out(b, 'cuffs')); assert.equal(g.sh().cuff, null);
}
// lights out: a secret shooter, then the table guesses. Right kills them, wrong pays them.
{
  for (const right of [1, 0]) {
    const g = playing(5), d = force(g, 'dark', 'p0'); assert.equal(g.sh().hid.who, 'p0');
    g.act('p1', 'shoot', d.i, 'p2'); assert.equal(d.step, 'dark', 'no gun'); g.act('p0', 'shoot', d.i, 'p1');
    assert.equal(g.al('p1'), 0); assert.equal(d.step, 'guess');
    const seen = JSON.stringify(H.pub(g.hs).sh.r) + JSON.stringify(g.hs.ev.filter(e => e[1] === 'so')); assert(!seen.includes('p0'), 'the shooter is not given away');
    for (const k of ['p2', 'p3', 'p4']) g.act(k, 'vote', d.i, right ? 'p0' : 'p4' === k ? 'p3' : 'p4');
    time(g); assert.equal(g.al('p0'), right ? 0 : 1); assert.equal(g.q('p0').ko, 1); assert.equal(g.q('p0').h.length, right ? 0 : 1); assert.equal(g.sh().r.x, (right ? 'who:' : 'away:') + 'p0');
  }
}
// the wire bomb: neighbours know, and only an honest one is paid
{
  const g = playing(5), d = force(g, 'wire', 'p0'), good = g.sh().hid.good;
  assert.deepEqual(d.nb.slice().sort(), ['p1', 'p4']); assert.equal(d.sec.p1, good + 1); assert.equal(d.good, undefined);
  g.act('p2', 'tip', d.i, good); g.act('p1', 'tip', d.i, good); g.act('p4', 'tip', d.i, (good + 1) % 3); assert.deepEqual(d.tip, { p1: good, p4: (good + 1) % 3 });
  g.act('p0', 'cut', d.i, good); assert.equal(g.al('p0'), 1); assert.equal(g.q('p1').h.length, 1); assert.equal(g.q('p4').h.length, 0);
  const e = force(g, 'wire', 'p2'); g.act('p2', 'cut', e.i, (g.sh().hid.good + 1) % 3); assert.equal(g.al('p2'), 0);
}
// the hostage: cards given in secret
{
  for (const save of [1, 0]) {
    const g = playing(4); for (const k of ['p1', 'p2', 'p3']) hand(g, k, 'dud', 'dud');
    const d = force(g, 'host', 'p0'); assert.equal(d.need, 3);
    g.act('p0', 'give', d.i, 0, 'dud'); g.act('p1', 'give', d.i, 0, 'plate'); assert.deepEqual(g.sh().hid.got, {}, 'only cards you hold');
    for (const [k, i] of [['p1', 0], ['p1', 0], ['p2', 0]].slice(0, save ? 3 : 2)) g.act(k, 'give', d.i, i, 'dud');
    time(g); assert.equal(g.al('p0'), save); assert.equal(g.sh().r.x, (save ? 3 : 2) + '/3');
  }
}
// the saw: pushes are counted at a human speed, whatever a page claims
{
  const g = playing(2), d = force(g, 'saw', 'p0'), other = d.pair.find(k => k !== 'p0'), side = d.pair[0] === 'p0' ? 1 : -1;
  g.act('p0', 'mash', d.i, 999); assert(d.bal * side > 0 && d.bal * side < .25, 'one burst is not the whole fight');
  for (let i = 0; i < 60 && g.sh().s === 'do'; i++) { g.step(.1); g.act('p0', 'mash', d.i, 2); }
  assert.equal(g.al(other), 0); assert.equal(g.hs.pl.p0.sq.ko, 1);
}
// roulette: every pull is a card, every chamber is closer, passing costs one
{
  const g = playing(3), d = force(g, 'roul', 'p0'); g.sh().hid.at = 2;
  g.act('p0', 'skip', d.i); assert.equal(d.t, 'p0', 'nothing to pay with');
  g.act('p0', 'pull', d.i); assert.equal(g.q('p0').h.length, 1); assert.equal(d.t, 'p2', 'on to the left');
  hand(g, 'p2', 'dud'); g.act('p2', 'skip', d.i); assert.equal(d.t, 'p1'); assert.equal(g.q('p2').h.length, 0); assert.equal(d.n, 1);
  g.act('p1', 'pull', d.i); hand(g, 'p0'); g.act('p0', 'pull', d.i); assert.equal(g.al('p0'), 0);
}
// cards
{
  const shoot = (g, v, r = .1) => { const by = X.seatedIds(g.hs).find(k => k !== v), d = force(g, 'gun', by); g.act(by, 'aim', d.i, v); return [by, () => rolled(r, () => time(g))]; };
  let g = playing(4); hand(g, 'p1', 'plate', 'mirror', 'nine');
  play(g, 'p1', 'plate'); assert.equal(g.q('p1').h.length, 3, 'not before you are in danger');
  let [by, bang] = shoot(g, 'p1'); play(g, 'p1', 'plate'); assert.deepEqual(g.q('p1').h, ['mirror', 'nine']); play(g, 'p1', 'mirror'); assert.equal(g.q('p1').h.length, 2, 'one at a time');
  assert(g.hs.ev.some(e => e[1] === 'sc' && e[3] === ''), 'played face down'); bang(); assert.equal(g.al('p1'), 1); assert(g.out('p1', 'plate'));
  [by, bang] = shoot(g, 'p1'); assert.equal(g.q('p1').arm, null, 'an unused plate does not carry over'); play(g, 'p1', 'mirror'); bang(); assert.equal(g.al('p1'), 1); assert.equal(g.al(by), 0); assert(g.out(by, 'shards')); assert.equal(g.q('p1').ko, 1);
  [by, bang] = shoot(g, 'p1'); bang(); assert.equal(g.al('p1'), 1); assert(g.out('p1', 'nine')); assert.deepEqual(g.q('p1').h, []);
  [by, bang] = shoot(g, 'p1'); hand(g, by, 'dud'); play(g, by, 'dud'); bang(); assert.equal(g.al('p1'), 1, 'a dud'); assert.equal(g.sh().d.t, 'p1');
  // hot potato moves the trouble, whatever it is
  for (const k of ['gun', 'duck', 'cake', 'wire', 'host', 'jury', 'roul']) {
    g = playing(5); for (const p of ['p2', 'p3', 'p4']) hand(g, p, 'dud', 'dud'); hand(g, 'p1', 'swap');
    const d = force(g, k, k === 'gun' ? 'p0' : 'p1'); if (k === 'gun') g.act('p0', 'aim', d.i, 'p1');
    const to = ['p2', 'p3', 'p4'].find(p => !(d.pair || []).includes(p)); play(g, 'p1', 'swap', to);
    assert((d.hot || []).includes(to) && !d.hot.includes('p1'), k + ' moved'); assert.equal(g.q('p1').h.length, 0);
    if (k === 'wire') assert(!d.nb.includes(to) && d.sec[d.nb[0]], 'the new neighbours are told');
  }
  g = playing(3); hand(g, 'p0', 'thief', 'wink'); hand(g, 'p1', 'nine');
  play(g, 'p0', 'thief', 'p2'); assert.equal(g.q('p0').h.length, 2, 'nothing to steal'); play(g, 'p0', 'thief', 'p1'); assert.deepEqual(g.q('p0').h, ['wink', 'nine']); assert.deepEqual(g.q('p1').h, []);
  play(g, 'p0', 'wink', 'p2'); X._start(g.hs, 'cake'); assert.equal(g.sh().d.t, 'p2', 'Mortimer saw it');
}
// trinkets
{
  let g = playing(4); const q = g.q;
  q('p0').m = ['pockets']; assert.equal(X.limit(g.hs, 'p0'), S.hand + 2); q('p1').m = ['copy']; assert.equal(X.limit(g.hs, 'p1'), S.hand + 2, 'a copied trinket works'); assert.equal(X.limit(g.hs, 'p2'), S.hand);
  const shot = (v, by) => { const d = force(g, 'gun', by); g.act(by, 'aim', d.i, v); rolled(.1, () => time(g)); };
  q('p0').m = ['ribbon']; q('p3').m = ['vulture']; q('p1').m = []; hand(g, 'p0', 'dud');
  shot('p0', 'p1'); assert.equal(g.al('p0'), 0); assert.equal(g.al('p1'), 0, 'the ribbon takes the killer'); assert.deepEqual(q('p3').h, ['dud'], 'the vulture eats');
  g = playing(3); g.q('p0').m = ['second', 'sock', 'echo']; { const d = force(g, 'gun', 'p1'); g.act('p1', 'aim', d.i, 'p0'); rolled(.1, () => time(g)); }
  assert.equal(g.al('p0'), 1); assert.equal(g.q('p0').sw, 1); assert.equal(g.q('p0').h.length, 1, 'the sock pays for surviving');
  g.q('p1').m = ['pin']; hand(g, 'p1', 'wink'); hand(g, 'p0', 'dud'); hand(g, 'p2'); play(g, 'p1', 'wink', 'p2'); assert.deepEqual(g.q('p0').h, [], 'the pin'); 
  hand(g, 'p0', 'wink'); const r = Math.random; Math.random = () => .2; play(g, 'p0', 'wink', 'p2'); Math.random = r; assert.deepEqual(g.q('p0').h, ['wink'], 'the bell');
  g.q('p2').m = ['steady']; { const d = force(g, 'gun', 'p2'); g.act('p2', 'aim', d.i, 'p1'); rolled(.999, () => time(g)); assert.equal(g.al('p1'), 0, 'steady hands never click'); }
  const n = { p0: 0, p1: 0, p2: 0, p3: 0 }; g = playing(4); g.q('p0').m = ['seat']; for (let i = 0; i < 4000; i++) { g.sh().last = ''; X._start(g.hs, 'cake'); n[g.sh().d.t]++; } assert(n.p0 < n.p1 * .7, 'the back row');
}
// everyone draws after a death, drafts come round again, ghosts haunt, points are shared out
{
  const g = playing(5), { hs } = g, down = v => { const by = X.seatedIds(hs).find(k => k !== v), d = force(g, 'gun', by); g.act(by, 'aim', d.i, v); rolled(.1, () => time(g)); };
  down('p4'); time(g); assert.equal(g.sh().s, 'wind'); assert(['p0', 'p1', 'p2', 'p3'].every(k => g.q(k).h.length === 1)); assert.deepEqual(g.q('p4').h, []);
  g.act('p4', 'haunt', 'p2'); assert.equal(g.q('p4').hv, 'p2'); g.act('p0', 'haunt', 'p2'); assert.equal(g.q('p0').hv, '');
  for (const k of ['p0', 'p1', 'p2', 'p3']) hand(g, k); down('p3'); time(g); assert.equal(g.sh().s, 'draft', 'a second draft after two deaths'); time(g); assert(['p0', 'p1', 'p2'].every(k => g.q(k).m.length === 1), 'the slow get one anyway');
  for (const k of ['p0', 'p1', 'p2']) { hand(g, k); g.q(k).m = []; g.q(k).ko = 0; } down('p2'); time(g); hand(g, 'p0'); hand(g, 'p1');
  const d = force(g, 'duck', 'p1'); time(g); assert.equal(g.al('p1'), 0); time(g); assert.equal(hs.ph, 'end'); assert.equal(hs.win, 'w:p0');
  assert.equal(hs.pl.p0.sc, 5 + 1); assert.equal(hs.pl.p1.sc, 3); assert.equal(hs.pl.p2.sc, 2); assert.equal(hs.pl.p4.sc, 0);
}
// somebody leaves in the middle of their own event
{ const g = playing(4); for (const k of ['gun', 'duck', 'cake', 'wire', 'jury', 'dark'].slice(0, 2)) { const who = X.seatedIds(g.hs)[0]; force(g, k, who); g.ros.delete(who); g.step(.01); assert.equal(g.sh().s, 'show'); assert.equal(g.sh().r.x, 'gone'); } }
// a new host carries on without the secrets
for (const k of ['cake', 'wire', 'dark', 'roul', 'host']) {
  const g = playing(5); for (const p of ['p1', 'p2', 'p3']) hand(g, p, 'dud', 'dud'); force(g, k, 'p0');
  const copy = H.fix(JSON.parse(JSON.stringify(H.pub(g.hs)))); delete copy.sh.hid;
  for (let i = 0; i < 4000 && copy.sh.s !== 'show'; i++) H.tick(copy, g.ros, .05);
  assert.equal(copy.sh.s, 'show', k + ' resolves under a new host');
}
// the owl: it turns to whoever is next a moment before it stops, and that is who gets it. Lights Out points at nobody
for (const k of ['gun', 'cake', 'roul', 'dark']) {
  const g = playing(5), { hs } = g; g.sh().nx = k; assert(!g.sh().to); hs.rem = S.stop + .2; g.step(.01); assert(!g.sh().to, 'too early to know');
  hs.rem = S.stop - .1; g.step(.01); const to = g.sh().to; if (k === 'dark') assert.equal(to, '-'); else assert.equal(g.al(to), 1);
  hs.rem = 0; g.step(.001); assert.equal(g.sh().d.k, k); assert(!g.sh().to);
  if (k === 'cake' || k === 'roul') assert.equal(g.sh().d.t, to, k + ' goes to whom the owl faced');
}
// bot tables: one winner at most, the promised pace, and a state small enough to send
{
  const first = [], len = [], per = []; let size = 0;
  for (let i = 0; i < 24; i++) {
    const n = [3, 6, 8, 12][i % 4], g = table(0, n), { hs } = g; let t = 0, seen = -1, events = 0, one = 0;
    hs.rem = 0; g.step(.01);
    while (hs.ph === 'play' && t < 900) { g.step(.05); t += .05; if (hs.sh.sv !== seen) { seen = hs.sh.sv; events++; size = Math.max(size, JSON.stringify(H.pub(hs)).length); } if (!one && X.seatedIds(hs).length < n) one = t; }
    assert.equal(hs.ph, 'end', n + ' bots finish'); const win = hs.win.slice(2); assert(X.seatedIds(hs).length <= 1); if (win) assert.equal(hs.pl[win].al, 1);
    first.push(one); per.push(events / (n - 1)); if (n === 6) len.push(t);
  }
  const mid = a => a.sort((x, y) => x - y)[a.length >> 1];
  assert(mid(first) < 45, 'first death at ' + mid(first)); assert(mid(per) < 2.6, 'events per death ' + mid(per)); assert(mid(len) < 240, 'six players take ' + mid(len)); assert(size < 9000, 'state size ' + size);
  const g = table(1, 4), { hs } = g; let ends = 0; for (let i = 0; i < 40000 && hs.ph !== 'lobby'; i++) { const was = hs.ph; g.step(.1); if (was === 'play' && hs.ph === 'end') ends++; }
  assert.equal(ends, 3); assert.equal(hs.ph, 'lobby'); assert(hs.results.rows[0].sc > 0); g.step(.1); assert.equal(hs.sh, undefined, 'the lobby clears the table');
  console.log('first death', mid(first) | 0, 's, events per death', mid(per).toFixed(1), ', six players', mid(len) | 0, 's, state', size);
}
console.log('Death by Shuffle rules OK');
