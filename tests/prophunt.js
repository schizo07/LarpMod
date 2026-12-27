'use strict';
// Prop Hunt: prop layouts (doors, overlaps, support, synchronization), new maps and what shooting furniture costs.
// node tests/prophunt.js [map ... | rules] runs one part, so the parts can run side by side.
const assert = require('assert').strict;
const fs = require('fs');
const vm = require('vm');

const window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} } };
const context = vm.createContext({ window });
function load(file, hooks = '') {
  const filename = require.resolve('../src/' + file + '.js');
  vm.runInContext(fs.readFileSync(filename, 'utf8').replace(/\}\)\(\);\s*$/, hooks + '})();'), context, { filename });
}
for (const f of ['maps', 'maps2', 'maps3']) load(f);
load('core', 'LM.setWorld = w => world = w;');
load('prophunt');
const LM = window.LM, E = LM.E;

function world(def) {
  const col = def.boxes.filter(([, , , w, h, d, , f]) => f !== 1 || h > 0 && h <= .05 && w >= .4 && d >= .4).map(([x, y, z, w, h, d]) => ({
    minx: x - w / 2, maxx: x + w / 2, miny: y, maxy: y + h, minz: z - d / 2, maxz: z + d / 2 }));
  for (const [x, z, s] of def.trees || []) col.push({ minx: x - .25 * s, maxx: x + .25 * s, miny: 0, maxy: 4 * s, minz: z - .25 * s, maxz: z + .25 * s });
  for (const [y, , a, b, c, d] of def.ceilings || []) col.push({ minx: a, maxx: b, miny: y, maxy: y + .3, minz: c, maxz: d, ceil: 1 });
  for (const [t, x, z, q, y = 0] of def.props) {
    const f = LM.PH.foot(t, x, z, ((q || 0) % 4 + 4) % 4), i = E.propInfo(t);
    col.push({ minx: f[0], maxx: f[1], minz: f[2], maxz: f[3], miny: y + Math.max(0, i.miny), maxy: y + i.maxy });
  }
  LM.setWorld({ def, col, bounds: def.bounds, spawns: def.spawns, spawnsGiven: !!def.spawns, props: [] });
}
const over = (a, b, e) => a[0] < b[1] - e && a[1] > b[0] + e && a[2] < b[3] - e && a[3] > b[2] + e;

function audit(name, def, V, tag) {
  const all = def.props.map(p => ({ p, y: p[4] || 0, f: LM.PH.foot(p[0], p[1], p[2], p[3]), h: E.propInfo(p[0]).maxy }));
  const where = o => `${name} ${tag}: ${o.p.join(' ')}`;
  for (const o of all) {
    for (const d of V.doors) {
      if (Math.abs(d.y - o.y) > 1.5) continue;
      const way = d.along ? [d.gap[0], d.gap[1], d.z - 1.1, d.z + 1.1] : [d.x - 1.1, d.x + 1.1, d.gap[2], d.gap[3]];
      assert.ok(!over(o.f, way, 0), where(o) + ' blocks the door at ' + [d.x, d.z, d.y]);
    }
    // nothing sunk into a wall, nothing hanging in the air
    for (const b of V.near(...o.f)) if (b.y1 < o.y + o.h - .01 && b.y2 > o.y + .06) assert.ok(!over(o.f, [b.x1, b.x2, b.z1, b.z2], .02), where(o) + ' is inside ' + [b.x1, b.x2, b.y1, b.y2, b.z1, b.z2].map(v => v.toFixed(2)));
    const base = all.some(q => q !== o && q.y < o.y && o.p[1] >= q.f[0] && o.p[1] <= q.f[1] && o.p[2] >= q.f[2] && o.p[2] <= q.f[3] && o.y - q.y - q.h < .15 && q.y + q.h - o.y < .25);
    assert.ok(base || Math.abs(V.floorAt(o.p[1], o.p[2], o.y) - o.y) < .06, where(o) + ' has nothing under it');
    // chairs tuck in under a parasol
    for (const q of all) if (q !== o && o.p[0] !== 'umbrella' && q.p[0] !== 'umbrella' && q.y < o.y + o.h - .03 && q.y + q.h > o.y + .23) assert.ok(!over(o.f, q.f, .03), where(o) + ' overlaps ' + q.p.join(' '));
  }
}

const args = process.argv.slice(2), rules = !args.length || args.includes('rules');
const maps = args.length ? args.filter(a => a !== 'rules') : LM.MAP_MODES.ph;
if (rules) {
  assert.deepEqual([...LM.MAP_MODES.ph].sort(), ['lodge', 'manor', 'museum', 'school', 'stopover', 'toyworks']);
  for (const k in LM.MAP_MODES) assert.ok(!LM.MAP_MODES[k].includes('foundry'), 'foundry is retired from ' + k);
  assert.ok(!LM.MAPS.foundry && LM.MAPS.shift && LM.MAP_MODES.slash.includes('shift'));
}
for (const name of maps) {
  const bare = LM.MAPS[name]();
  assert.equal(bare.title, LM.MAP_TITLES[name]);
  const V = LM.PH.survey(bare);
  assert.ok(V.doors.length > 8, name + ' doors');
  for (const d of V.doors) {
    const way = d.along ? [d.gap[0], d.gap[1], d.z - .9, d.z + .9] : [d.x - .9, d.x + .9, d.gap[2], d.gap[3]];
    for (const o of V.near(...way)) assert.ok(o.y2 < d.y + .45 || o.y1 > d.y + 1.79 || !over(way, [o.x1, o.x2, o.z1, o.z2], .3), name + ': a wall or fixture stands in the door at ' + [d.x, d.z, d.y] + ' ' + JSON.stringify(o));
  }
  // where a body can go with no props at all
  world({ ...bare, props: [] });
  const spawns = bare.spawns || [E.freeSpot(LM.rng(77), .45)]; // some maps let the engine pick
  const [sx, sz, sy = 0] = spawns[0], probs = [];
  const reach = (x, z, y) => { const p = E.path(sx, sz, x, z, sy, y); if (!p) return false; const e = p[p.length - 1]; return Math.hypot(e[0] - x, e[1] - z) < 1 && Math.abs(e[2] - y) < .5; };
  const goals = V.doors.flatMap(d => d.sides.map(([x, z]) => [x, z, V.floorAt(x, z, d.y)])).filter(g => {
    const ok = reach(...g); if (!ok) probs.push('door ' + g.map(v => +v.toFixed(2))); return ok; });
  for (const [x, z, y = 0] of spawns) if (!E.navOk(x, z, V.floorAt(x, z, y))) probs.push('spawn ' + [x, z, y]);
  for (const c of bare.climbs) if (!reach(c[2], c[3], c[4])) probs.push('stairs ' + c);
  if (['lodge', 'museum', 'stopover', 'toyworks', 'school'].includes(name)) assert.deepEqual(probs, [], name + ' routes');

  const seen = new Set(), mugs = new Set();
  for (const seed of [1, 77, 123456789, 2147483646]) {
    const def = LM.PH.layout(LM.MAPS[name](), seed), again = LM.PH.layout(LM.MAPS[name](), seed);
    const key = JSON.stringify(def.props);
    assert.equal(key, JSON.stringify(again.props), name + ' host and client layouts match');
    assert.ok(!seen.has(key)); seen.add(key);
    assert.ok(def.props.length > bare.props.length * .85, name + ' keeps its props: ' + def.props.length + ' of ' + bare.props.length);
    const still = def.props.filter(p => bare.props.some(q => q[0] === p[0] && Math.hypot(q[1] - p[1], q[2] - p[2]) < .3)).length;
    assert.ok(still < def.props.length * .35, name + ' moved too little: ' + still);
    for (const p of def.props) if (p[0] === 'mug') mugs.add(Math.round(p[1] * 2) + ',' + Math.round(p[2] * 2) + ',' + Math.round(p[4] || 0));
    audit(name, def, V, 'seed ' + seed);
    world(def);
    for (const [x, z, y = 0] of def.spawns || []) assert.ok(E.navOk(x, z, V.floorAt(x, z, y)), name + ' spawn ' + [x, z, y]);
    for (const g of goals) assert.ok(reach(...g), name + ' seed ' + seed + ' cuts off the door at ' + g);
  }
  if (name !== 'manor' || mugs.size) assert.ok(mugs.size > 5, name + ' mugs move around: ' + mugs.size);
  console.log(LM.MAP_TITLES[name] + ': ' + V.doors.length + ' doors stay clear in four layouts.');
}

if (rules) {
  let W, seedSeen;
  const loads = [];
  LM.sfx = { taunts: 12 };
  E.loadMap = (map, force, seed) => {
    loads.push([map, seed]); seedSeen = seed;
    const def = LM.PH.layout(LM.MAPS[map](), seed);
    // Mirror loadMap's generated starts. This rules-only fixture stubs
    // freeSpot below, while the layout audits above use real navigation.
    if (!def.spawns?.length) {
      const rand = LM.rng(77);
      def.spawns = Array.from({ length: 16 }, () => E.freeSpot(rand, .45, def.spawnArea));
    }
    W = { name: map, seed, def, spawns: def.spawns, props: def.props.map((p, id) => ({ id, type: p[0], x: p[1], z: p[2], y: p[4] || 0 })) };
  };
  E.world = () => W;
  E.freeSpot = () => [0, 0, 0];
  load('guesswho');
  load('modes');
  const H = LM.H, hs = H.newState('ph'), ros = new Map();
  for (let i = 0; i < 3; i++) ros.set('p' + i, { name: 'P' + i, cl: i, p: [0, 0, 0, 0, 0], m: 'smallbox', a: { s: 1, n: 0, l: [] } });
  H.setMap(hs, 'school'); H.start(hs, ros);
  assert.ok(Number.isInteger(hs.ps) && hs.ps > 0 && hs.ps === seedSeen);
  assert.equal(JSON.parse(JSON.stringify(H.pub(hs))).ps, hs.ps, 'clients receive the seed');
  hs.rem = 0; H.tick(hs, ros, .05); assert.equal(hs.ph, 'play');
  const hunter = Object.keys(hs.pl).find(id => hs.pl[id].t === 'h');
  const shot = (wp, wi = 0) => { const a = ros.get(hunter).a; a.l = [[++a.n, 's', '', wp, 0, 0, 0, wi]]; H.tick(hs, ros, 1); return hs.pl[hunter].hp; };
  shot(0); // the first action after joining only sets the counter
  hs.pl[hunter].hp = 100;
  assert.equal(shot(7), 94); assert.equal(shot(7), 88, 'every shot into the same furniture costs health');
  assert.equal(shot(W.props.length), 88, 'unknown furniture is ignored'); assert.equal(shot(1.5), 88);
  // one blast is one action, so it costs 10 once however many pellets land; resending an action changes nothing
  assert.equal(shot(7, 2), 78); H.tick(hs, ros, 1); assert.equal(hs.pl[hunter].hp, 78);
  // a burst that arrives at once is capped at 20
  { const a = ros.get(hunter).a; a.l = [1, 2, 3, 4, 5, 6].map(() => [++a.n, 's', '', 7, 0, 0, 0, 1]); H.tick(hs, ros, .001); assert.equal(hs.pl[hunter].hp, 58); }
  // a manual taunt keeps its number, and a second one inside four seconds is refused
  const prop = Object.keys(hs.pl).find(id => hs.pl[id].t === 'p'), sing = i => { const a = ros.get(prop).a; a.l = [[++a.n, 'u', i]]; H.tick(hs, ros, .05); return [...hs.ev.filter(e => e[1] === 'u' && e[2] === prop).map(e => e[3])]; };
  assert.deepEqual(sing(11), [11]); assert.deepEqual(sing(3), [11]);
  H.tick(hs, ros, 4); assert.deepEqual(sing(3), [11, 3]);
  assert.ok(!('hit' in H.pub(hs)));
  const moved = H.fix(JSON.parse(JSON.stringify(H.pub(hs)))); // a new host keeps the round's layout
  assert.equal(moved.ps, hs.ps);
  const first = hs.ps; hs.ph = 'end'; hs.rem = 0; H.tick(hs, ros, .05);
  assert.ok(hs.ps > 0 && hs.ps !== first, 'a new round gets a new layout');
  // Manor has no authored spawns. Always exercise it, even if the random
  // second round above drew a map with fixed starts.
  H.setMap(hs, 'manor'); H.start(hs, ros);
  assert.equal(W.name, 'manor');
  assert.equal(W.spawns.length, 16);
  for (const p of Object.values(hs.pl)) assert.ok(p.sp.every(Number.isFinite));
  H.setMode(hs, 'mur'); H.start(hs, ros);
  assert.equal(loads[loads.length - 1][1], 0, 'other modes keep their fixed props');
  assert.ok(!('ps' in H.pub(hs)));
  console.log('Passed Prop Hunt seed, shooting cost, taunt, host migration and rotation checks.');
}
