'use strict';
// Slasher rules, map checks and full bot rounds on the real movement and walking grid.
// `node tests/slasher.js camp` checks one map only, so maps can run side by side.
const assert = require('assert').strict;
const fs = require('fs');
const vm = require('vm');
const window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} } };
const context = vm.createContext({ window, console });
function load(file, hooks = '') {
  const filename = require.resolve('../src/' + file + '.js');
  const src = fs.readFileSync(filename, 'utf8');
  vm.runInContext(src.replace(/\}\)\(\);\s*$/, hooks + '})();'), context, { filename });
}
load('maps'); load('maps2');
load('core', 'LM.rotBox=rotBox; LM.setWorld = w => world = w; LM.nav=navReady; LM.nodeAt=nodeAt;');
// modes.js picks up its companion modules the way index.html lists them
for (const [, file] of fs.readFileSync(require.resolve('../index.html'), 'utf8').matchAll(/<script src="src\/(\w+)\.js/g))
  if (['guesswho', 'prophunt'].includes(file)) load(file);
load('modes');
const LM = window.LM, H = LM.H, E = LM.E;
const plain = v => JSON.parse(JSON.stringify(v));

const cover = {};
let sightline = null; // set to force sight on or off
E.loadMap = name => {
  if (cover[name]) { // same geometry and walking grid, fresh doors and pallets
    const W = cover[name]; for (const b of [...W.gates, ...W.pallets]) b.col.off = W.pallets.includes(b);
    LM.setWorld(W); return W;
  }
  const def = LM.MAPS[name](), col = [];
  const box = (x, y, z, w, h, d, more) => { const c = { minx: x - w / 2, maxx: x + w / 2, miny: y, maxy: y + h, minz: z - d / 2, maxz: z + d / 2, ...more }; col.push(c); return c; };
  for (const [x, y, z, w, h, d, , flag] of def.boxes) if (flag !== 1) box(x, y, z, w, h, d, { clear: flag === 2 });
  for (const [type, x, z, rot, y = 0] of def.props) {
    const info = E.propInfo(type), [a, b, c, d] = LM.rotBox(info, rot || 0);
    col.push({ minx: x + a, maxx: x + b, minz: z + c, maxz: z + d, miny: y, maxy: y + info.maxy });
  }
  for (const [x, z, s] of def.trees || []) box(x, 0, z, .5 * s, 4 * s, .5 * s);
  if (def.gen) box(def.gen[0], 0, def.gen[1], 1.6, 1.25, 1);
  const gates = def.gates.map(([x, y, z, w, h, d]) => ({ col: box(x, y, z, w, h, d, { gate: 1 }) }));
  const pallets = def.pallets.map(([x, z, turned]) => ({ g: {}, col: box(x, 0, z, turned ? .6 : 2.4, 2.9, turned ? 2.4 : .6, { gate: 1, off: true, clear: true }) }));
  const W = { def, col, gates, pallets, bounds: def.bounds, props: [], spawns: def.spawns, spawnsGiven: true };
  cover[name] = W; LM.setWorld(W);
  return W;
};
E.los = (a, b) => {
  if (sightline !== null) return sightline;
  const d = [0, 1, 2].map(i => b[i] - a[i]);
  return !E.world().col.some(c => {
    if (c.off || c.clear) return false;
    let lo = 0, hi = .97;
    for (const [i, p, q] of [[0, c.minx, c.maxx], [1, c.miny, c.maxy], [2, c.minz, c.maxz]]) {
      if (Math.abs(d[i]) < 1e-9) { if (a[i] < p || a[i] > q) return false; continue; }
      const s = (p - a[i]) / d[i], t = (q - a[i]) / d[i];
      lo = Math.max(lo, Math.min(s, t)); hi = Math.min(hi, Math.max(s, t));
    }
    return lo < hi;
  });
};

// Everyone plays the same plain pair unless a test hands out other characters: neither has a passive that
// changes repairs, vaults, stuns or rescues.
const PLAIN = ['scout', 'hollow'];
function round(n, map, bots = 0, casts = []) {
  const hs = H.newState('slash'), ros = new Map();
  for (let i = 0; i < n; i++) ros.set('p' + i, { name: 'P' + i, cl: i, cast: casts[i] === undefined ? PLAIN : casts[i], p: [0, 0, 0, 0, 0], a: { s: 1, n: 0, l: [] } });
  for (let i = 0; i < bots; i++) H.addBot(hs);
  H.setMap(hs, map); H.start(hs, ros);
  const step = (dt = .05) => { H.tick(hs, ros, dt); E.setGate(hs.exits.map(g => g.open)); E.setPallets(hs.pal); };
  const wait = s => { for (let t = 0; t < s - 1e-9; t += .05) step(); };
  const act = (id, ...a) => { const q = ros.get(id).a; q.l = [[++q.n, ...a]]; step(); };
  const at = (id, x, z, y = 0, yaw = 0, pitch = 0) => { ros.get(id).p = [x, y, z, yaw, pitch]; };
  const role = t => Object.keys(hs.pl).filter(id => hs.pl[id].t === t);
  const saw = (...e) => hs.ev.some(v => e.every((x, i) => v[i + 1] === x));
  step();
  return { hs, ros, step, wait, act, at, role, saw };
}
// wait out the gap, then hit the check exactly (off = distance from the centre)
function check(g, id, off = 0) {
  const [, , stamp, target] = g.hs.pl[id].task;
  while (stamp - g.hs.rem < (target + off) * H.repairDial.seconds) g.step();
  g.act(id, 'tune', stamp, target + off);
}

// The cast: picks, one power and one passive each, and what every one of them does.
function castRules() {
  const C = H.slashCast, all = [...Object.values(C.s), ...Object.values(C.k)];
  assert.equal(new Set(all.map(c => c.power)).size, all.length, 'every character has a power of their own');
  assert.equal(new Set(all.map(c => c.trait)).size, all.length, 'and a passive of their own');
  assert.ok(Object.keys(C.s).length >= 4 && Object.keys(C.k).length >= 3);
  for (const c of all) assert.ok(H.slashPowers[c.power] && c.info && c.name);
  assert.deepEqual(plain(H.castPick(['runner', 'stag'])), ['runner', 'stag']);
  for (const bad of [null, 'runner', ['stag', 'runner'], ['constructor', 7], [{}, []]]) assert.deepEqual(plain(H.castPick(bad)), ['', '']);

  { // both picks count, survivors may match, and the slasher pick is used only by the slasher
    const g = round(4, 'camp', 2, Array(4).fill(['bruiser', 'butcher'])), seen = new Set();
    for (let n = 0; n < 12; n++) {
      for (const id of ['p0', 'p1', 'p2', 'p3']) { const p = g.hs.pl[id]; seen.add(p.t); assert.equal(p.who, p.t === 'k' ? 'butcher' : 'bruiser'); assert.equal(p.power, C[p.t][p.who].power); }
      for (const id of Object.keys(g.hs.bots)) { const p = g.hs.pl[id]; assert.ok(C[p.t][p.who], 'bots get someone'); assert.equal(p.power, C[p.t][p.who].power); }
      H.start(g.hs, g.ros);
    }
    assert.equal(seen.size, 2);
    g.ros.get('p0').cast = ['acrobat', 'stag']; H.start(g.hs, g.ros); // a changed pick applies to the next round
    assert.equal(g.hs.pl.p0.who, g.hs.pl.p0.t === 'k' ? 'stag' : 'acrobat');
    const moved = H.fix(JSON.parse(JSON.stringify(H.pub(g.hs)))); // and survives a host change
    assert.equal(moved.pl.p1.who, g.hs.pl.p1.who);
  }
  { // no pick: a draw without repeats while the six last
    const g = round(7, 'camp', 0, Array(7).fill(null)), who = g.role('s').map(id => g.hs.pl[id].who);
    assert.equal(new Set(who).size, 6);
  }
  const set = (g, id, who) => { const p = g.hs.pl[id]; p.who = who; p.power = C[p.t][who].power; p.cooldown = p.active = 0; return p; };
  const fresh = (n = 4) => { const g = round(n, 'farm'); g.hs.rem = 0; g.step(); return { ...g, k: g.role('k')[0], s: g.role('s') }; };
  const { def } = E.world(), beside = ([x, z, turned], d) => turned ? [x + d, z] : [x, z + d];

  { // Calibrated: the same near miss passes for one and fails for the other
    const g = fresh(), f = g.hs.fz[0], off = H.repairDial.width * 1.2; g.at(g.k, 50, 0);
    for (const [who, ok] of [['tech', true], ['scout', false]]) {
      const id = g.s[0]; delete g.hs.pl[id].task; set(g, id, who); g.at(id, f.x, f.z, f.y); g.act(id, 'repair', 0);
      g.hs.pl[id].task[3] = .5; check(g, id, off); assert.equal(!!g.hs.pl[id].task, ok, who);
    }
  }
  { // First responder
    const g = fresh(), [a, b] = g.s; g.at(g.k, 50, 0); g.at(a, 0, 0); g.at(b, 1, 0); set(g, a, 'medic');
    Object.assign(g.hs.pl[b], { down: 30, hp: 0, by: g.k }); g.act(a, 'rescue', b); g.wait(2.75); assert.ok(!g.hs.pl[b].down, 'faster than four seconds');
  }
  { // Heavy hands, Thick skull and Demolisher
    const stun = (who, killer) => { const g = fresh(2), o = E.world().def.pallets[0]; set(g, g.s[0], who); set(g, g.k, killer);
      g.at(g.s[0], ...beside(o, 1)); g.at(g.k, ...beside(o, -1)); g.act(g.s[0], 'drop', 0); return [g, g.hs.pl[g.k].stun]; };
    const plainStun = stun('scout', 'hollow')[1], [g, long] = stun('bruiser', 'warden');
    assert.ok(long > plainStun + .9); assert.ok(stun('scout', 'butcher')[1] < plainStun * .7);
    g.wait(3.7); g.act(g.k, 'break', 0); g.wait(1.7); assert.equal(g.hs.pal[0], 2, 'the Warden breaks it early');
  }
  { // Nimble and Long stride; both kinds of crossing start and land where they should
    assert.ok(H.vaultFor({ t: 's', who: 'acrobat' }) < H.vaultTime.s && H.vaultFor({ t: 'k', who: 'stag' }) < H.vaultTime.k);
    assert.equal(H.vaultFor({ t: 's', who: 'scout' }), H.vaultTime.s);
    for (const slow of [false, true]) {
      const path = Array.from({ length: 41 }, (_, i) => plain(H.vaultAt([1, 2, 3], [1, 5], i / 40, slow)));
      assert.deepEqual(path[0], [1, 2, 3]); path[40].forEach((v, i) => assert.ok(Math.abs(v - [1, 2, 5][i]) < 1e-9));
      assert.ok(path.every((p, i) => !i || p[2] >= path[i - 1][2]), 'never backwards'); assert.ok(Math.max(...path.map(p => p[1])) > 2.5);
    }
  }
  assert.equal(H.heartRange({ t: 'k', who: 'warden' }, { t: 's', who: 'runner' }), 16);
  assert.equal(H.heartRange({ t: 'k', who: 'hollow' }, { t: 's', who: 'runner' }), 11);
  assert.equal(H.heartRange({ t: 'k', who: 'warden' }, { t: 's', who: 'scout' }), 24);

  { // Brace eats one hit, then it is spent
    const g = fresh(), id = g.s[0], p = set(g, id, 'bruiser'); g.at(id, 0, 0); g.at(g.k, 0, 1.5);
    g.act(id, 'power'); g.act(g.k, 'k', id); assert.equal(p.hp, 100); assert.ok(!p.active && g.saw('brace', id, g.k));
    g.wait(2.2); g.act(g.k, 'k', id); assert.equal(p.hp, 50);
  }
  { // Flare marks the Slasher for a while
    const g = fresh(); set(g, g.s[0], 'scout'); g.act(g.s[0], 'power'); assert.ok(g.hs.pl[g.k].shown > 5); g.wait(6.2); assert.ok(!g.hs.pl[g.k].shown);
  }
  { // Vanish: not spotted, and over as soon as they work
    const g = fresh(), id = g.s[0], p = set(g, id, 'acrobat'), f = g.hs.fz[0]; for (const o of g.s.slice(1)) g.at(o, 50, 0);
    g.at(id, f.x, f.z, f.y); g.at(g.k, f.x, f.z + 5, f.y, 0); g.hs._.spc = {}; g.hs._.spt = {}; g.hs.ev.length = 0;
    g.act(id, 'power'); g.wait(1); assert.ok(H.vanished(p)); assert.ok(!g.saw('sp', id));
    g.act(id, 'repair', 0); g.step(); assert.ok(!H.vanished(p)); g.wait(1); assert.ok(g.saw('sp', id), 'visible again');
  }
  { // Scent needs blood, and shows only the injured
    const g = fresh(), p = set(g, g.k, 'stag'), [a, b] = g.s;
    g.act(g.k, 'power'); assert.equal(p.cooldown, 0, 'not wasted'); g.hs.pl[a].hp = 50;
    g.act(g.k, 'power'); assert.ok(p.cooldown > 30 && g.hs.pl[a].shown && !g.hs.pl[b].shown);
  }
  console.log('Passed Slasher cast.');
}

function rules() {
  sightline = true;
  const D = H.repairDial;
  assert.ok(D.seconds < 1.5 && D.width < .07 && D.perfect < D.width / 2, 'checks are fast and narrow');
  assert.ok(!H.slashPowers.Sense, 'no reveal-everyone power');

  // two spare generators at every player count
  for (const [n, need] of [[2, 2], [4, 3], [5, 4], [8, 4]]) {
    const { hs } = round(n, 'camp');
    assert.equal(hs.need, need); assert.equal(hs.fz.length, need + 2);
    assert.ok(hs.fz[0].y > 0);
  }
  { // repairs: passive charge, grading, penalties
    const g = round(3, 'timber'), { hs, act, at, role, step, saw } = g; hs.rem = 0; step();
    const id = role('s')[0], p = hs.pl[id], f = hs.fz[0];
    at(role('k')[0], 40, 40);
    at(id, f.x, f.z, f.y); act(id, 'repair', 0);
    const [, , stamp, target] = p.task;
    act(id, 'tune', stamp, target);
    assert.ok(f.progress < .3, 'cannot answer before the check starts');
    check(g, id, -.045);
    const charged = f.progress; assert.ok(charged > 3 && charged < 8, 'hit plus passive charge');
    assert.ok(saw('tune', id, 0, 1));
    act(id, 'tune', stamp, target); assert.ok(f.progress < charged + .2, 'spent check cannot score again');
    check(g, id); assert.ok(saw('tune', id, 0, 2));
    const before = f.progress; check(g, id, -.12);
    assert.ok(!p.task && f.progress < before, 'miss costs charge and stops the repair'); assert.ok(saw('tune', id, 0, 0));
    act(id, 'repair', 0); g.wait(5.5); assert.ok(!p.task, 'ignored check shorts out');
    act(id, 'repair', 0); at(id, 0, 0); step(); assert.ok(!p.task, 'leaving stops the repair');
    // flawless solo repair still takes a while; Focus and company shorten it
    const time = (ids, focus) => { f.progress = 0; f.in = 0; hs.gate = 0; const t = hs.rem;
      for (const k of ids) { at(k, f.x, f.z, f.y); hs.pl[k].power = focus ? 'Focus' : 'Burst'; hs.pl[k].active = focus ? 90 : 0; delete hs.pl[k].task; act(k, 'repair', 0); }
      while (!f.in) { step(); for (const k of ids) { const q = hs.pl[k].task; if (q && q[2] - hs.rem >= q[3] * D.seconds) act(k, 'tune', q[2], q[3]); } }
      return t - hs.rem; };
    const solo = time([id]), pair = time(role('s')), focus = time([id], true);
    assert.ok(solo > 20 && solo < 40, 'solo ' + solo); assert.ok(pair < solo * .7); assert.ok(focus < solo * .7);
  }
  { // powered gates have to be opened, one at a time
    const g = round(3, 'camp'), { hs, act, at, role, step, wait, saw } = g; hs.rem = 0; step();
    const [a, b] = role('s'), k = role('k')[0], S = E.world().def.gates[1][2]; at(k, 30, 0);
    at(a, 0, S - 1.5); act(a, 'gate', 1); assert.ok(!hs.pl[a].task, 'no power, no gate');
    hs.fz.slice(0, hs.need).forEach((f, i) => { f.progress = H.genWork - .02; at(b, f.x, f.z, f.y); act(b, 'repair', i); });
    assert.equal(hs.gate, 1); assert.ok(hs.exits.every(e => !e.open)); assert.ok(saw('g'));
    at(b, 0, S + 4); step(); assert.equal(hs.pl[b].al, 1, 'a closed exit lets nobody out'); at(b, 20, 0);
    act(a, 'gate', 1); wait(6); at(a, 20, 0); step(); assert.ok(!hs.pl[a].task);
    const kept = hs.exits[1].p; assert.ok(kept > 5.5 && kept < 6.5, 'progress is kept');
    at(a, 0, S - 1.5); act(a, 'gate', 1); wait(6.3);
    assert.deepEqual(plain(hs.exits.map(e => e.open)), [0, 1]); assert.ok(saw('open', a, 1));
    at(b, 0, 4 - S - 8); step(); assert.equal(hs.pl[b].al, 1, 'the other gate is still shut');
    at(b, 5, S + 4); step(); assert.equal(hs.pl[b].al, 1, 'must be inside the lane');
    at(a, 0, S + 4); at(b, 0, S + 4); step(); assert.equal(hs.win, 's');
    assert.ok([a, b].every(id => hs.pl[id].al === 2));
  }
  { // windows, pallets, strikes
    const g = round(2, 'farm'), { hs, act, at, role, step, wait, saw } = g; hs.rem = 0; step();
    const s = role('s')[0], k = role('k')[0], def = E.world().def;
    const side = ([x, z, turned], d) => turned ? [x + d, z] : [x, z + d];
    const o = def.pallets[0];
    at(s, ...side(o, 1)); at(k, ...side(o, 6)); act(k, 'drop', 0); assert.equal(hs.pal[0], 0, 'only survivors drop pallets');
    at(k, ...side(o, -1)); act(s, 'drop', 0);
    assert.equal(hs.pal[0], 1); assert.ok(hs.pl[k].stun > 2); assert.ok(saw('drop', s, 0, k));
    act(k, 'k', s); assert.equal(hs.pl[s].hp, 100, 'stunned');
    wait(2.7); act(k, 'k', s); assert.equal(hs.pl[s].hp, 100, 'no striking over a pallet');
    act(k, 'vault', 1, 0); assert.ok(!saw('vault', k), 'the Slasher cannot vault a pallet');
    act(s, 'vault', 1, 0); assert.ok(saw('vault', s, 1, 0));
    act(k, 'break', 0); wait(1); assert.equal(hs.pal[0], 1); wait(1.6); assert.equal(hs.pal[0], 2); assert.ok(saw('broke', k, 0));
    at(s, ...side(o, 1)); act(s, 'drop', 0); assert.equal(hs.pal[0], 2, 'broken for good');
    act(k, 'k', s); assert.equal(hs.pl[s].hp, 50);
    wait(2.1);
    const w = def.vaults[0]; at(s, ...side(w, 1)); at(k, ...side(w, -1));
    act(k, 'k', s); assert.equal(hs.pl[s].hp, 50, 'no striking through a window');
    act(k, 'vault', 0, 0); at(k, ...side(w, 1.8)); act(k, 'k', s); assert.equal(hs.pl[s].hp, 50, 'busy climbing');
    wait(1.7); act(k, 'k', s); assert.ok(hs.pl[s].down || hs.win);
  }
  { // torch: aim, facing, light and immunity all matter
    const g = round(2, 'camp'), { hs, ros, at, role, step, wait, saw } = g; hs.rem = 0; step();
    const s = role('s')[0], k = role('k')[0], q = hs.pl[k];
    const hold = (yaw, facing, pitch, fl, z = -6) => { delete hs.pl[s].beam; at(s, 0, 0, 0, yaw, pitch); at(k, 0, z, 0, facing); ros.get(s).fl = fl; wait(1.3); return !!q.blind; };
    assert.ok(!hold(0, Math.PI, 0, false), 'light off'); assert.ok(!hold(.6, Math.PI, 0, true), 'aimed wide');
    assert.ok(!hold(0, Math.PI, .7, true), 'aimed high'); assert.ok(!hold(0, 0, 0, true), 'looking away');
    assert.ok(!hold(0, Math.PI, 0, true, -14), 'too far');
    sightline = false; assert.ok(!hold(0, Math.PI, 0, true), 'wall'); sightline = true;
    assert.ok(hold(0, Math.PI, 0, true), 'blinded'); assert.ok(saw('dazzle', s, k));
    wait(3); assert.ok(!q.blind && q.immune > 0); wait(2); assert.ok(!q.blind, 'immune for a while');
    wait(5); assert.ok(q.blind, 'works again later');
  }
  { // Surge
    const g = round(4, 'camp'), { hs, act, at, role, step, wait } = g; hs.rem = 0; step();
    const k = role('k')[0], [a, b, c] = role('s'), f = hs.fz[0];
    hs.pl[k].power = 'Surge'; f.progress = 30; at(k, 50, 0); at(b, 45, 0); at(c, -50, 0);
    at(a, f.x, f.z, f.y); act(a, 'repair', 0); act(k, 'power');
    assert.ok(f.progress > 17 && f.progress < 19 && !hs.pl[a].task, 'drains and interrupts');
    assert.ok(hs.pl[a].shown && hs.pl[b].shown && !hs.pl[c].shown, 'only culprits and close survivors');
    const left = hs.pl[k].cooldown; act(k, 'power'); assert.ok(hs.pl[k].cooldown < left);
    wait(5.2); assert.ok(!hs.pl[a].shown);
  }
  { // survivor powers, injuries and rescue
    const g = round(4, 'shift'), { hs, act, at, role, step, wait } = g; hs.rem = 0; step();
    role('s').forEach((id, i) => { hs.pl[id].who = ['medic', 'runner', 'tech'][i]; hs.pl[id].power = ['Mend', 'Burst', 'Focus'][i]; });
    const owner = n => Object.keys(hs.pl).find(id => hs.pl[id].power === n), k = role('k')[0], medic = owner('Mend'), run = owner('Burst');
    act(medic, 'power'); assert.equal(hs.pl[medic].cooldown, 0);
    hs.pl[medic].hp = 50; act(medic, 'power'); assert.equal(hs.pl[medic].hp, 100);
    act(run, 'power'); assert.ok(hs.pl[run].active > 0);
    act(k, 'k', run); assert.equal(hs.pl[run].hp, 50); wait(2.1); act(k, 'k', run); assert.ok(hs.pl[run].down);
    act(medic, 'rescue', run); wait(4.1); assert.equal(hs.pl[run].down, 0); assert.equal(hs.pl[run].revives, 1);
  }
  castRules();
  const pub = H.pub(round(4, 'camp').hs);
  assert.ok(pub.pal && pub.exits.length === 2 && !H.pub(H.newState('ph')).pal);
  sightline = null;
  console.log('Passed Slasher rules.');
}

// Two ways out of every generator site. Someone standing anywhere on the way out (a 1.25 m radius fills a
// doorway or a stair) must leave another walkable route to open ground 14 m away. Both routes are then walked.
function exits(name, [x, z, y = 0]) {
  const n = LM.nav(), HOLD = 1.25, FAR = 14, what = name + ' generator ' + [x, z, y];
  const at = v => [n.x0 + (Math.floor(n.cell[v] / n.nz) + .5) * .5, n.z0 + (n.cell[v] % n.nz + .5) * .5, n.Y[v]];
  const next = v => [0, 1, 2, 3, 4, 5, 6, 7].map(d => n.adj[v * 8 + d]).filter(u => u >= 0);
  const here = [LM.nodeAt(x, z, y, -1, .6)];
  for (const v of here) for (const u of next(v)) if (!here.includes(u) && Math.hypot(at(u)[0] - x, at(u)[1] - z) < 1.6) here.push(u);
  const out = held => {
    const free = v => { if (!held) return true; const p = at(v); return Math.hypot(p[0] - held[0], p[1] - held[1]) > HOLD || Math.abs(p[2] - held[2]) > 1.6; };
    const from = new Map(here.filter(free).map(v => [v, -1])), queue = [...from.keys()];
    if (!queue.length) return []; // standing on the generator itself
    for (const v of queue) {
      const p = at(v);
      if (Math.hypot(p[0] - x, p[1] - z) > FAR && p[2] < .5) { const way = []; for (let u = v; u !== -1; u = from.get(u)) way.unshift(u); return way; }
      for (const u of next(v)) if (!from.has(u) && free(u)) { from.set(u, v); queue.push(u); }
    }
    return null;
  };
  const first = out(); assert.ok(first, what + ' cut off');
  let second = first;
  for (const v of new Set(first.flatMap(v => [v, ...next(v)]))) {
    const way = out(at(v));
    assert.ok(way, what + ' has one exit, held at ' + at(v));
    if (way.length > second.length) second = way;
  }
  for (const way of [first, second]) {
    const b = { x: at(way[0])[0], z: at(way[0])[1], y: at(way[0])[2], vy: 0 };
    let i = 0;
    for (let t = 0; t < 40 && i < way.length; t += 1 / 30) {
      const [px, pz] = at(way[i]), dx = px - b.x, dz = pz - b.z, d = Math.hypot(dx, dz);
      if (d < .2) { i++; continue; }
      const speed = Math.min(5, d * 20); E.move(b, dx / d * speed, dz / d * speed, 1 / 30, .35, 1.8);
    }
    assert.ok(i === way.length, what + ' route blocked at ' + [b.x, b.y, b.z].map(v => v.toFixed(1)));
  }
}

const SITES = { camp: 25, farm: 24, shift: 22, abbey: 20, timber: 20 };
const SIZE = { camp: 120, farm: 125, shift: 84, abbey: 90, timber: 96 };
// Measure the chase when the killer commits to going around. The normal
// bot grid ignores movable barriers, so bake downed pallets into a test grid.
function chaseRoutes(name) {
  const world=E.world(), {def}=world;
  const col=world.col.map(c=>world.pallets.some(p=>p.col===c)?{...c,gate:0,off:false}:c);
  LM.setWorld({...world,col,nav:null});
  try {
    for(const [x,z,turned] of [...def.vaults,...def.pallets]){
      const side=d=>turned?[x+d,z]:[x,z+d];
      const start=side(-1), end=side(1);
      const path=E.path(...start,...end,0,0);
      const label=name+' chase at '+[x,z];
      assert.ok(path && Math.hypot(path.at(-1)[0]-end[0],path.at(-1)[1]-end[1])<.6,label+' cuts off a landing');
      let previous=start, distance=0;
      for(const p of path){
        distance+=Math.hypot(p[0]-previous[0],p[1]-previous[1]);
        previous=p;
      }
      assert.ok(distance>=10,label+' has a short bypass '+distance);
      // Require solid cover across a sightline away from the opening's wall.
      const covered=[-1,1].some(s=>{
        const [a,b]=side(s*1.1), [c,d]=side(s*4.7);
        return !E.los([a,1.6,b],[c,1.6,d]);
      });
      assert.ok(covered,label+' has no screen to hide the turn');
    }
  } finally { LM.setWorld(world); }
}

function mapCheck(name) {
  const { def } = E.loadMap(name);
  chaseRoutes(name);
  assert.equal(def.gates.length, 2);
  assert.ok(def.bounds[1] - def.bounds[0] > SIZE[name], name + ' size');
  assert.ok(def.vaults.length >= 9 && def.pallets.length >= 9, name + ' chase cover');
  const reach = (x, z, y, what) => {
    assert.ok(E.navOk(x, z, y), name + ' ' + what + ' ' + [x, z, y]);
    const end = E.path(0, 2, x, z, 0, y)?.at(-1);
    assert.ok(end && Math.hypot(end[0] - x, end[1] - z) < .6, name + ' route to ' + what + ' ' + [x, z, y]);
  };
  const pal = def.pallets.map(() => 1);
  for (const [kind, list] of [[0, def.vaults], [1, def.pallets]]) list.forEach(([x, z, turned], i) => {
    const sides = [-1, 1].map(d => turned ? [x + d, z] : [x, z + d]);
    sides.forEach(([a, b], k) => {
      reach(a, b, 0, 'vault side');
      assert.deepEqual(plain(H.obstacle(def, pal, false, a, 0, b)), ['vault', kind, i]);
      assert.deepEqual(plain(H.vaultEnd(def, kind, i, a, b)), sides[1 - k]);
      if (kind) return;
      const e = { x: a, y: 0, z: b, vy: 0, og: true };
      for (let n = 0; n < 60; n++) E.pmove(e, turned ? -Math.sign(a - x) : 0, turned ? 0 : -Math.sign(b - z), 8, 1 / 60, .35, 1.8, { jump: 7.1, cap: 8 });
      assert.ok((turned ? (e.x - x) * (a - x) : (e.z - z) * (b - z)) > 0, name + ' window can be jumped ' + [x, z]);
    });
  });
  for (const [x, z, y = 0] of [...def.fuseSpots, ...def.killerSpawn, ...def.spawns]) reach(x, z, y, 'spot');
  for (const [x, z, y = 0] of def.fuseSpots) if (!y) assert.ok(!H.obstacle(def, [], false, x, 0, z), name + ' generator clear of pallets ' + [x, z]);
  assert.equal(def.fuseSpots.length, SITES[name], name + ' generator sites'); assert.ok(def.fuseSpots.some(s => s[2] > 0));
  for (const s of def.fuseSpots) exits(name, s);
  for (const [x, , z] of def.gates) reach(x, z + Math.sign(z) * 4, 0, 'gate');
  for (const [x, z, tx, tz, y] of def.climbs || []) assert.ok(E.path(x, z, tx, tz, 0, y), name + ' stairs ' + [x, z]);

  // Bots restore power, open a gate and leave when the Slasher (an idle player) never comes.
  const g = round(1, name, 3), { hs, step } = g;
  if (hs.pl.p0.t !== 'k') { hs.order = ['p0', ...hs.order.filter(id => id !== 'p0')]; hs.rd = 0; H.start(hs, g.ros); }
  while (hs.pl.p0.t !== 'k') { hs.order.sort(); H.start(hs, g.ros); }
  g.at('p0', ...E.world().def.killerSpawn[0]);
  hs.rem = 0; step();
  let left = 0;
  while (hs.ph === 'play') { left = hs.rem; step(); }
  assert.equal(hs.win, 's', name + ' bot escape'); assert.equal(hs.gate, 1);
  assert.ok(Object.values(hs.pl).filter(p => p.al === 2).length >= 2, name + ' bots out');
  console.log('Passed ' + def.title + ': ' + def.vaults.length + ' windows, ' + def.pallets.length + ' pallets, bots out after ' + Math.round(hs.cfg.slash.time - left) + ' s.');
}

module.exports = { round, H, E, LM };
if (require.main === module) {
  const only = process.argv[2];
  if (!only || only === 'rules') rules();
  for (const name of LM.MAP_MODES.slash) if (!only || only === name) mapCheck(name);
}
