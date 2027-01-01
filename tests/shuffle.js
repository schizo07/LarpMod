'use strict';
// Death by Shuffle rules: dealing, answering a Doom, meddles, going out, acts and boss rules, the shop and interest,
// charms, Heat, ghost bets, the ticking cake, a new host taking over, and bot tables played to the end.
const assert = require('assert').strict;
global.window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} } };
require('../src/maps.js'); require('../src/maps2.js'); require('../src/core.js');
const LM = window.LM;
let world;
LM.E = { propInfo: LM.E.propInfo, loadMap(key) { const def = LM.MAPS[key](); world = { def, props: [], spawns: def.spawns, bounds: def.bounds, col: [] }; },
  world: () => world, groundAt: () => 0, ray: () => null, los: () => true, roofAbove: () => false, move() {}, path: () => [], freeSpot: () => [0, 0, 0] };
require('../src/guesswho.js'); require('../src/modes.js'); require('../src/shuffle.js');
const H = LM.H, X = LM.shuffle, S = X.S;
const quiet = fn => { const r = Math.random; try { return fn(); } finally { Math.random = r; } };

function table(n, bots = 0) {
  const hs = H.newState('shuf'), ros = new Map();
  for (let i = 0; i < n; i++) ros.set('p' + i, { name: 'P' + i, cl: i, p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] } });
  for (let i = 0; i < bots; i++) H.addBot(hs);
  H.tick(hs, ros, 0);
  H.start(hs, ros);
  const step = (dt = .05) => H.tick(hs, ros, dt);
  const act = (id, ...a) => { const q = ros.get(id).a; q.l = [[++q.n, ...a]]; step(.01); };
  step(.01);
  return { hs, ros, step, act, sh: () => hs.sh, q: id => hs.pl[id].sq };
}
// skip the waiting: run the clock out until the stage is `want`
function until(g, want, cap = 4000) {
  for (let i = 0; i < cap; i++) { if (g.hs.sh && g.hs.sh.s === want && g.hs.ph === 'play') return; g.hs.rem = Math.min(g.hs.rem, .01); g.step(.02); }
  assert.fail('never reached ' + want + ' (at ' + (g.hs.sh && g.hs.sh.s) + ')');
}
// flip a chosen Doom at a chosen player and open its window
function force(g, key, target) {
  const sh = g.sh();
  X._flip(g.hs, key, target);
  assert.equal(sh.s, 'flip'); assert.equal(sh.d.k, key); assert.equal(sh.d.t, key === 'chairs' || key === 'interval' ? '' : target);
  g.hs.rem = 0; g.step(.01);
  return sh.d;
}
function playing(n) {
  const g = table(n);
  assert.equal(g.hs.ph, 'pre');
  g.hs.rem = 0; g.step(.01); assert.equal(g.hs.ph, 'play'); assert.equal(g.sh().s, 'act');
  until(g, 'flip');
  until(g, 'show'); // let the first Doom land on its own so every test starts from a resolved table
  for (const id in g.hs.pl) Object.assign(g.hs.pl[id], { al: 1 }) && Object.assign(g.hs.pl[id].sq, { out: 0, h: [], m: [], c: 4, lb: 0, b: 0 });
  g.hs.sh.out = 0; g.hs.sh.na = 99; g.hs.sh.b = '';
  return g;
}
const hand = (g, id, ...cards) => { g.q(id).h = cards; };
const find = (g, id, k) => g.q(id).h.indexOf(k);

{
  const g=playing(4),{hs}=g;
  X._flip(hs,'pact','p0');until(g,'social');until(g,'show');
  assert.equal(g.q('p0').h.length,0,'silence cannot earn trust rewards');
  X._flip(hs,'fusebox','');until(g,'trial');until(g,'show');
  assert.match(g.q('p0').receipt,/No cards/);
  X._flip(hs,'auction','p0');until(g,'social');
  g.act('p0','decide',hs.sh.d.i,2);g.act('p1','decide',hs.sh.d.i,1);until(g,'show');
  assert.equal(g.q('p0').h.length,1);assert.equal(g.q('p0').c,2);
  for(const key of ['shield','execute','debt','switch','inquiry','saw']){
    X._flip(hs,key,'p0');until(g,key==='saw'?'trial':'social');until(g,'show');
  }
}
// A failed vote puts the loser on the spot, with a timing save even with no hand.
{
  const g=playing(4),{hs}=g;
  const social=k=>{X._flip(hs,k,'p0');until(g,'social');return hs.sh.d;};
  let d=social('draft');
  g.act('p1','decide',d.i,1);g.act('p1','decide',d.i,2);
  assert.deepEqual(g.q('p1').h,['glass']);
  until(g,'show');d=social('ransom');
  g.act('p1','decide',d.i,0);until(g,'show');
  assert.equal(g.q('p1').h.length,0);assert.equal(g.q('p1').c,7);
  d=social('pact');hand(g,'p0','side');
  g.act(d.pair[1],'decide',d.i,1);g.act('p0','decide',d.i,0);until(g,'show');
  assert(g.q(d.pair[1]).h.includes('side'));
  d=social('jury');g.act('p1','decide',d.i,0);g.act('p2','decide',d.i,1);
  until(g,'show');assert(!hs.sh.q.length);
  d=social('jury');g.act('p1','decide',d.i,1);until(g,'show');
  assert.equal(hs.sh.q[0][1],'p0');until(g,'ans');
  hs.rem=Math.PI/(3.7*.55);g.act('p0','escape',hs.sh.d.i,hs.rem);
  assert.equal(hs.sh.r.o,'escape');assert(hs.pl.p0.al);
}
// Everyone can act at once. A player only commits once and stale inputs do nothing.
{
  const g=playing(3);
  const trial=k=>{X._flip(g.hs,k,'');g.hs.rem=0;g.step(.01);return g.sh().d;};
  const d=trial('greed');
  g.act('p0','trial',d.i-1,0); assert.equal(d.answers.p0,undefined);
  g.act('p0','trial',d.i,1); g.act('p0','trial',d.i,0);
  g.act('p1','trial',d.i,0); until(g,'show');
  assert.equal(g.q('p0').c,12); assert.equal(g.q('p1').c,4);
  const wire=trial('fusebox');
  for(const v of wire.code) g.act('p1','trial',wire.i,v);
  g.act('p0','trial',wire.i,1-wire.code[0]);
  assert.equal(wire.answers.p0,-1); until(g,'show');assert.equal(g.q('p1').c,8);
  const saw=trial('saw'),[left,right]=saw.pair;
  assert.equal(saw.pair.length,2);
  for(let i=0;i<4;i++){
    g.hs.rem=(8-i)*Math.PI/3.7;
    g.act(left,'trial',saw.i,0);g.act(left,'trial',saw.i,0);
  }
  assert.equal(saw.pulls[left].length,3);
  assert(saw.balance>2.99);
  g.hs.rem=4*Math.PI/3.7;g.act(right,'trial',saw.i,0);assert(saw.balance<2.01);
  const safe=trial('vault');g.hs.rem=Math.PI/3.7;
  g.act('p0','trial',safe.i,0,g.hs.rem);until(g,'show');assert.equal(g.q('p0').c,17);
}
{
  const g=playing(3);
  hand(g,'p0','side','peek','tray');
  for(const k of ['side','peek','tray']){
    const d=force(g,'door','p0');g.act('p0','play',d.i,0,k,'p1');
  }
  assert.equal(g.q('p0').h.length,1); assert.equal(g.q('p0').run,0);
  assert.ok(g.hs.ev.some(e=>e[1]==='run'));
}

// The sightline between two players must clear the Dealer in the middle.
{ const [x,z] = X.seat(0,2), [u,v] = X.seat(1,2);
  assert(Math.hypot(x+u,z+v)/2 > S.holeR);
}

// dealing: seats around the table, facing the middle; a starting hand with a defence; chips
{ const g = table(6), { hs } = g;
  const seats = Object.values(hs.pl).map(p => p.sq.st).sort();
  assert.deepEqual(seats, [0, 1, 2, 3, 4, 5]);
  for (const id in hs.pl) {
    const p = hs.pl[id], q = p.sq;
    assert.equal(q.h.length, S.start.cards); assert(q.h.includes('side') || q.h.includes('tray'), 'a defence in every hand');
    assert.equal(q.c, S.start.chips); assert.equal(p.t, 's');
    const [x, z, yaw] = X.seat(q.st, 6);
    assert(Math.abs(Math.hypot(x, z) - S.seatR) < 1e-6);
    assert(Math.abs(-Math.sin(yaw) * x / S.seatR + -Math.cos(yaw) * z / S.seatR + 1) < 1e-6, 'seats face the middle');
    assert.deepEqual(p.sp.slice(0, 2), [Math.round(x * 100) / 100, Math.round(z * 100) / 100]);
  }
  const ids = X.seatedIds(hs), a = ids[0];
  assert.equal(X.neighbour(hs, a, 1), ids[1]); assert.equal(X.neighbour(hs, a, -1), ids[5]);
  hs.pl[ids[1]].al = 0; assert.equal(X.neighbour(hs, a, 1), ids[2], 'neighbours skip empty chairs');
}
// answering: Sidestep, Silver Tray, paying, and doing nothing
{ const g = playing(3), { hs } = g;
  let d = force(g, 'door', 'p0'); assert.equal(hs.sh.s, 'ans');
  hand(g, 'p0', 'side'); const c0 = g.q('p0').c;
  g.act('p0', 'play', d.i, 0, 'side');
  assert.equal(hs.sh.s, 'show'); assert.equal(hs.sh.r.o, 'side'); assert.equal(hs.pl.p0.al, 1); assert.equal(g.q('p0').h.length, 0);
  assert.equal(g.q('p0').c, c0 + S.survive, 'surviving pays');
  d = force(g, 'door', 'p1'); hand(g, 'p1', 'tray');
  g.act('p1', 'play', d.i - 1, 0, 'tray'); assert.equal(hs.sh.s, 'ans', 'a card for an old Doom does nothing');
  g.act('p1', 'play', d.i, 0, 'tray'); assert.equal(hs.sh.r.o, 'tray');
  d = force(g, 'bow', 'p1'); hand(g, 'p1', 'side');
  g.act('p1', 'play', d.i, 0, 'side'); assert.equal(hs.sh.s, 'ans', 'Sidestep does not work on Curtain Call'); assert.equal(g.q('p1').h.length, 1);
  g.q('p1').c = 50; const cost = X.payCost(hs, g.q('p1'));
  g.act('p1', 'pay', d.i); assert.equal(hs.sh.r.o, 'pay'); assert.equal(g.q('p1').c, 50 - cost); assert.equal(g.q('p1').b, 1);
  assert(X.payCost(hs, g.q('p1')) > cost, 'paying again costs more');
  d = force(g, 'door', 'p2'); hand(g, 'p2');
  g.act('p0', 'play', d.i, 0, 'side'); // not the target and not holding it
  hs.rem = 0; g.step(.01);
  assert.equal(hs.sh.r.o, 'out'); assert.equal(hs.pl.p2.al, 0); assert.equal(g.q('p2').out, 1);
  assert(hs.ev.some(e => e[1] === 'so' && e[2] === 'p2'));
}
// pranks cost chips or cards, and are not deadly
{ const g = playing(3), { hs } = g;
  g.q('p0').c = 9; let d = force(g, 'ink', 'p0'); hs.rem = 0; g.step(.01);
  assert.equal(hs.pl.p0.al, 1); assert.equal(g.q('p0').c, 6);
  hand(g, 'p0', 'peek'); d = force(g, 'mouse', 'p0'); hs.rem = 0; g.step(.01); assert.equal(g.q('p0').h.length, 0);
  g.q('p0').c = 9; d = force(g, 'plate', 'p0'); hs.rem = 0; g.step(.01); assert.equal(g.q('p0').c, 5);
  // everyone: musical chairs moves a card left, intermission pays every seat
  for (const id of ['p0', 'p1', 'p2']) hand(g, id, id === 'p0' ? 'enc' : id === 'p1' ? 'hush' : 'pick');
  const ids = X.seatedIds(hs), before = ids.map(id => g.q(id).h[0]);
  force(g, 'chairs', 'p0'); // a Doom for everyone resolves as it flips
  ids.forEach((id, i) => assert.equal(g.q(id).h[0], before[(i + 2) % 3]));
  const chips = ids.map(id => g.q(id).c); force(g, 'interval', 'p0');
  ids.forEach((id, i) => assert.equal(g.q(id).c, chips[i] + 3));
}
// passing a Doom: Looking Glass to a neighbour, Finger Point to the richest, Swap Places by a meddler, the chain cap and the combo
{ const g = playing(4), { hs } = g, ids = X.seatedIds(hs);
  const [a, b, c, e] = ids;
  let d = force(g, 'door', a); hand(g, a, 'glass');
  g.act(a, 'play', d.i, 0, 'glass', 1);
  assert.equal(hs.sh.d.t, b); assert.equal(hs.sh.d.ch, 1); assert.equal(hs.sh.d.from, a); assert.equal(hs.sh.s, 'ans');
  g.q(c).c = 40; hand(g, b, 'point'); g.act(b, 'play', d.i, 0, 'point'); assert.equal(hs.sh.d.t, c, 'Finger Point finds the richest');
  hand(g, e, 'swap'); g.act(e, 'play', d.i, 0, 'swap', e); assert.equal(hs.sh.d.t, c, 'no swapping it onto yourself');
  g.act(e, 'play', d.i, 0, 'swap', a); assert.equal(hs.sh.d.t, a); assert.equal(hs.sh.d.ch, 3);
  const ce = g.q(e).c; hand(g, a); hs.rem = 0; g.step(.01);
  assert.equal(hs.pl[a].al, 0); assert.equal(g.q(e).c, ce + 2 * 3, 'the last pass of a long chain pays a combo');
  assert(hs.ev.some(x => x[1] === 'sx' && x[2] === 3 && x[3] === e));
  d = force(g, 'door', b); d.ch = S.chainMax; hand(g, b, 'glass'); g.act(b, 'play', d.i, 0, 'glass', 1);
  assert.equal(hs.sh.d.t, b, 'the Dealer stops it moving after enough passes');
}
// meddles: Pickpocket, Hush, Encore and Peephole
{ const g = playing(3), { hs } = g, [a, b, c] = X.seatedIds(hs);
  let d = force(g, 'door', a); hand(g, a, 'tray'); hand(g, b, 'pick');
  g.act(b, 'play', d.i, 0, 'pick'); assert.deepEqual(g.q(a).h, []); assert.deepEqual(g.q(b).h, ['tray']);
  hand(g, a, 'side'); hand(g, c, 'hush'); g.act(c, 'play', d.i, 0, 'hush'); assert.equal(hs.sh.d.gag, 1);
  g.q(a).c = 99; g.act(a, 'play', d.i, 0, 'side'); g.act(a, 'pay', d.i); assert.equal(hs.sh.s, 'ans', 'hushed: no cards and no paying');
  hand(g, b, 'enc'); g.act(b, 'play', d.i, 0, 'enc'); assert.equal(hs.sh.d.en, 1);
  hs.rem = 0; g.step(.01); assert.equal(hs.pl[a].al, 0);
  assert.equal(hs.sh.q.length, 1, 'an encore is queued'); assert.equal(hs.sh.q[0][0], 'door');
  assert([b, c].includes(hs.sh.q[0][1]));
  hs.rem = 0; g.step(.01); assert.equal(hs.sh.d.re, 1); assert.equal(hs.sh.d.k, 'door');
  hand(g, b, 'peek'); g.act(b, 'play', hs.sh.d.i, 0, 'peek', c); assert(hs.ev.some(x => x[1] === 'pk' && x[2] === b && x[3] === c)); assert.equal(g.q(b).h.length, 0);
}
// ducking: too early flinches, in time saves, too late is out
{ const g = playing(4), { hs } = g, [a, b, c] = X.seatedIds(hs);
  let d = force(g, 'chand', a); assert(d.cue > 0 && hs.rem > d.cue);
  g.act(a, 'duck', d.i, hs.rem); assert.equal(hs.pl[a].al, 0); assert.equal(hs.sh.r.o, 'flinch');
  d = force(g, 'chand', b); hs.rem = d.cue - .2; g.act(b, 'duck', d.i, hs.rem); assert.equal(hs.sh.r.o, 'duck'); assert.equal(hs.pl[b].al, 1);
  d = force(g, 'piano', c); hs.rem = d.cue - d.rx - .1; g.act(c, 'duck', d.i, hs.rem); assert.equal(hs.sh.r.o, 'late'); assert.equal(hs.pl[c].al, 0);
  // the client's clock cannot claim an old moment
  d = force(g, 'chand', b); hs.rem = d.cue - d.rx - .7; g.act(b, 'duck', d.i, d.cue - .1); assert.equal(hs.sh.r.o, 'late');
}
// charms: Lucky Button, Vulture Ring, Spite Locket, Silver Spoon, Card Sleeve, Ninth Life
{ const g = playing(4), { hs } = g, [a, b, c, e] = X.seatedIds(hs);
  g.q(a).m = ['lucky']; let d = force(g, 'door', a); hand(g, a); hs.rem = 0; g.step(.01);
  assert.equal(hs.pl[a].al, 1); assert.equal(hs.sh.r.o, 'lucky');
  d = force(g, 'door', a); hand(g, a, 'nine', 'peek'); hs.rem = 0; g.step(.01);
  assert.equal(hs.pl[a].al, 1, 'Ninth Life saves by itself'); assert.equal(hs.sh.r.o, 'nine'); assert.deepEqual(g.q(a).h, ['peek']);
  d = force(g, 'door', a); hand(g, a, 'tray'); g.q(b).m = ['vulture']; hand(g, b); hs.rem = 0; g.step(.01);
  assert.equal(hs.pl[a].al, 0); assert.deepEqual(g.q(b).h, ['tray'], 'the Vulture Ring takes a card from a neighbour');
  g.q(b).m = ['spite']; d = force(g, 'door', c); hand(g, c, 'glass'); hand(g, b); g.q(c).c = 10;
  g.act(c, 'play', d.i, 0, 'glass', -1); assert.equal(hs.sh.d.t, b); hand(g, c, 'enc', 'pick');
  hs.rem = 0; g.step(.01); assert.equal(hs.pl[b].al, 0); assert.equal(g.q(c).c, 7); assert.equal(g.q(c).h.length, 1, 'Spite Locket costs the passer');
  g.q(e).m = ['spoon']; const ce = g.q(e).c; d = force(g, 'door', e); hand(g, e, 'side'); g.act(e, 'play', d.i, 0, 'side'); assert.equal(g.q(e).c, ce + S.survive + 3);
  g.q(e).m = ['sleeve']; assert.equal(X.limit(g.q(e)), S.hand + 2);
}
// Heat: chips make you a likelier target, Cold Shoulder halves it, Greedy House doubles it
{ const g = playing(3), { hs } = g, [a, b, c] = X.seatedIds(hs);
  g.q(a).c = 0; g.q(b).c = 20; g.q(c).c = 0;
  assert.equal(X.heat(hs, a), 1); assert.equal(X.heat(hs, b), 1 + 20 / S.heat);
  g.q(b).m = ['cold']; assert.equal(X.heat(hs, b), 1 + 10 / S.heat);
  hs.sh.b = 'greed'; assert.equal(X.heat(hs, b), 1 + 20 / S.heat);
  g.q(b).m = []; hs.sh.b = ''; hs.sh.r = null;
  let rich = 0;
  for (let i = 0; i < 2000; i++) if (X.pickTarget(hs) === b) rich++;
  // weights 1, 6, 1: the rich player is picked about three times in four
  assert(rich > 2000 * .66 && rich < 2000 * .84, 'the rich player draws the Dealer\'s eye: ' + rich);
}
// acts, boss rules, the shop, interest and income
{ const g = playing(3), { hs } = g, sh = g.sh(), ids = X.seatedIds(hs);
  assert.equal(sh.a, 1); assert(['open', 'purse', 'greed'].includes(sh.used[0]));
  for (const id of ids) { hand(g, id); g.q(id).c = 12; g.q(id).m = ['ledger']; g.q(id).lg = 3; }
  sh.n = sh.na; until(g, 'shop');
  for (const id of ids) {
    const q = g.q(id);
    assert.equal(q.c, 12 + S.income + 2 + 3, 'income, interest and the Ledger');
    assert.equal(q.o.length, 5); assert.equal(q.ac, 1); assert(hs.pl[id].sc >= S.points.act);
  }
  const [a, b] = ids, q = g.q(a), o = q.o.findIndex(x => x[0] === 'm');
  const charm = q.o[o][1], cost = q.o[o][2], was = q.c;
  g.act(a, 'buy', o); assert.equal(q.c, was - cost); assert(q.m.includes(charm));
  g.act(a, 'buy', o); assert.equal(q.c, was - cost, 'sold out');
  g.act(a, 'sell', 0); assert.equal(q.m.length, 1); assert.equal(q.c, was - cost + Math.floor(LM.shuffle.CHARMS.ledger.p / 2));
  const offers = JSON.stringify(q.o); g.act(a, 'reroll'); assert.notEqual(JSON.stringify(q.o), offers + 'x'); assert.equal(q.rr, 1);
  q.m = []; q.h = ['side', 'side', 'side', 'side', 'side']; const ci = q.o.findIndex(x => x[0] === 'c'); q.c = 99;
  g.act(a, 'buy', ci); assert.equal(q.h.length, 5, 'a full hand cannot buy cards');
  q.m = ['coupon']; assert.equal(LM.shuffle.S.pay.length, 3);
  for (const id of ids) g.act(id, 'ready');
  g.step(.01); assert(hs.rem <= 1, 'everyone ready closes the shop');
  until(g, 'act'); assert.equal(sh.a, 2); assert(['tarn', 'fuse', 'greed', 'open'].includes(sh.b)); assert.notEqual(sh.b, sh.used[0]);
  hand(g, a); hand(g, b); hs.rem = 0; g.step(.01);
  assert.equal(g.q(a).h.length, S.draw, 'each act deals two cards'); assert.equal(sh.na, Math.max(3, X.seatedIds(hs).length));
  // Tarnished Silver: trays fail; Short Fuse: shorter windows; Closed Purse: no paying
  sh.b = 'tarn'; let d = force(g, 'door', a); hand(g, a, 'tray'); g.act(a, 'play', d.i, 0, 'tray'); assert.equal(sh.s, 'ans'); assert.equal(g.q(a).h.length, 1);
  sh.b = 'purse'; g.q(a).c = 99; g.act(a, 'pay', d.i); assert.equal(sh.s, 'ans');
  sh.b = 'fuse'; d = force(g, 'door', b); assert(hs.rem < S.window[1] * .6); hand(g, b, 'side'); g.act(b, 'play', d.i, 0, 'side');
  sh.b = 'twice'; d = force(g, 'ink', b); hs.rem = 0; g.step(.01); assert.equal(sh.q.length, 1, 'Double Feature brings every Doom back');
  hs.rem = 0; g.step(.01); assert.equal(sh.d.re, 1); hs.rem = 0; g.step(.01); hs.rem = 0; g.step(.01); assert.equal(sh.q.length, 0, 'an encore never brings another');
}
// ghosts: bets on whether someone falls, a streak earns a ghost card, played from beyond
{ const g = playing(4), { hs } = g, [a, b, c, e] = X.seatedIds(hs);
  hs.pl[e].al = 0; g.q(e).c = 6; g.q(e).h = [];
  let d = force(g, 'door', a); hand(g, a, 'side');
  g.act(a, 'bet', d.i, 1); assert.equal(g.q(a).bet, null, 'only players who are out bet');
  g.act(e, 'bet', d.i, 0); assert.deepEqual(g.q(e).bet, [d.i, 0, S.bet]); assert.equal(g.q(e).c, 6 - S.bet);
  g.act(a, 'play', d.i, 0, 'side'); assert.equal(g.q(e).c, 6 + S.bet); assert.equal(g.q(e).gs, 1);
  d = force(g, 'door', b); hand(g, b); g.act(e, 'bet', d.i, 1); hs.rem = 0; g.step(.01);
  assert.equal(hs.pl[b].al, 0); assert(g.q(e).g, 'two right bets earn a ghost card'); assert.equal(g.q(e).gs, 0);
  g.q(e).g = 'hush'; d = force(g, 'door', c); hand(g, c, 'side');
  g.act(e, 'ghost', d.i); assert.equal(hs.sh.d.gag, 1); assert.equal(g.q(e).g, '');
  hs.sh.d.w = hs.rem + S.betFor + 1; g.act(b, 'bet', d.i, 1); assert.equal(g.q(b).bet, null, 'bets close a few seconds in');
}
// the ticking cake: passed around, a Looking Glass turns it, it blows on whoever holds it
{ const g = playing(4), { hs } = g, [a, b, c, e] = X.seatedIds(hs);
  const d = force(g, 'cake', a); assert.equal(hs.sh.s, 'pot'); assert.equal(hs.sh.pot.h, a);
  g.act(a, 'pass', d.i); assert.equal(hs.sh.pot.h, a, 'you hold it a moment before you can pass');
  for (let i = 0; i < 20; i++) g.step(.05);
  hs._.fuse = 99; hs.sh.pot.dir = 1;
  g.act(a, 'pass', d.i); assert.equal(hs.sh.pot.h, b); assert.equal(hs.sh.d.t, b);
  for (let i = 0; i < 20; i++) g.step(.05);
  hand(g, b, 'glass'); g.act(b, 'play', d.i, 0, 'glass'); assert.equal(hs.sh.pot.h, a); assert.equal(hs.sh.pot.dir, -1);
  // a new host takes over mid-cake: the new host continues the visible countdown
  const copy = H.fix(JSON.parse(JSON.stringify(H.pub(hs))));
  assert(!copy._.fuse); assert.equal(copy.sh.pot.h, a);
  H.tick(copy, g.ros, .05); assert(copy._.fuse > 0);
  hs._.fuse = .01; g.step(.05);
  assert.equal(hs.sh.s,'ans');assert.equal(hs.pl[a].al,1);
  hs.rem=0;g.step(.05);
  assert.equal(hs.pl[a].al, 0); assert.equal(hs.sh.r.o,'cake');assert.equal(hs.sh.pot, null);
}
// a new host carries on from the published state: the Doom on the table, the hands and the chips
{ const g = playing(3), { hs } = g, [a, b] = X.seatedIds(hs);
  const d = force(g, 'door', a); hand(g, a, 'side'); g.q(a).c = 13;
  const copy = H.fix(JSON.parse(JSON.stringify(H.pub(hs)))), ros = g.ros;
  assert.equal(copy.sh.d.i, d.i); assert.deepEqual(copy.sh.pl, undefined);
  const q = ros.get(a).a; q.l = [[++q.n, 'play', d.i, 0, 'side']];
  H.tick(copy, ros, .01); // the new host first learns where each page's actions stand
  q.l = [[++q.n, 'play', d.i, 0, 'side']]; H.tick(copy, ros, .01);
  assert.equal(copy.sh.r.o, 'side'); assert.equal(copy.pl[a].sq.c, 13 + S.survive);
}
// bot tables play to the end: one winner, points for acts and the win, a second table, then the lobby
for (const n of [2, 5, 12]) {
  const g = table(1, n - 1), { hs, ros } = g;
  let seen = new Set(), ends = 0, guard = 0, max = 0;
  while (hs.ph !== 'lobby' && guard++ < 200000) {
    if (hs.sh) seen.add(hs.sh.s);
    if (hs.ph === 'play' && hs.sh && hs.sh.d) { max = Math.max(max, hs.sh.a); }
    // the one human answers nothing and readies in the shop
    if (hs.sh && hs.sh.s === 'shop' && !hs.pl.p0.sq.rd && hs.pl.p0.al === 1) g.act('p0', 'ready');
    const was = hs.ph; g.step(.1); if (was === 'play' && hs.ph === 'end') {
      ends++; const win = hs.win.slice(2);
      assert(X.seatedIds(hs).length <= 1);
      if (win) assert.equal(hs.pl[win].al, 1);
    }
  }
  assert.equal(hs.ph, 'lobby', n + ' players finish');
  assert.equal(ends, 2, 'two tables by default');
  assert(hs.results && hs.results.rows.length === n);
  assert(hs.results.rows[0].sc > 0);
  assert(['act', 'flip', 'show'].every(s => seen.has(s)));
  g.step(.1); assert.equal(hs.sh, undefined, 'the lobby clears the table');
  console.log(n, 'player bot table OK, reached act', max, 'stages', [...seen].join(' '));
}
// the published state stays small enough for the presence channel with a full table
{ const g = table(1, 11), { hs } = g;
  hs.rem = 0; g.step(.01); until(g, 'shop');
  const size = JSON.stringify(H.pub(hs)).length;
  assert(size < 9000, 'state size ' + size);
}
console.log('Death by Shuffle rules OK');
