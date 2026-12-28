'use strict';
// Guess Who towns: the gw data, and that a body can really walk to and between everything in it.
const assert = require('assert').strict;
const fs = require('fs');
const vm = require('vm');
const window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} } };
const context = vm.createContext({ window });
for (const file of ['maps', 'maps2', 'core']) {
  const filename = require.resolve('../src/' + file + '.js');
  let src = fs.readFileSync(filename, 'utf8');
  if (file === 'core') src = src.replace(/\}\)\(\);\s*$/, 'LM.rotBox=rotBox; LM.setWorld = w => world = w;})();');
  vm.runInContext(src, context, { filename });
}
const LM = window.LM, E = LM.E;
const only = process.argv[2], bad = [];
const ok = (v, msg) => { if (!v) bad.push(msg); };
const TITLES = { gwbeach: 'Classic Beach', gwredux: 'Beach Redux', gwwest: 'Classic Wild West', gwcliff: 'Cliffside' };
const MIN_TO = 2.3; // a portal must not drop a player inside the reach of the next one

for (const name in TITLES) {
  if (only && only !== name) continue;
  const def = LM.MAPS[name](), { tasks, paths, hideout } = def.gw, b = def.bounds;
  assert.equal(def.title, TITLES[name]);
  assert.equal(LM.MAP_TITLES[name], TITLES[name]);
  for (const q of def.boxes) assert.ok(q.slice(0, 7).every(Number.isFinite) && q[3] > 0 && q[4] > 0 && q[5] > 0, name + ' box ' + q);
  for (const q of def.props) assert.ok(LM.PROPS[q[0]], name + ' prop ' + q);
  const col = def.boxes.filter(q => q[7] !== 1 || (q[4] <= .05 && q[3] >= .4 && q[5] >= .4)).map(([x, y, z, w, h, d]) => ({ minx: x - w / 2, maxx: x + w / 2, miny: y, maxy: y + h, minz: z - d / 2, maxz: z + d / 2 }));
  for (const [type, x, z, rot, y = 0] of def.props) {
    const i = E.propInfo(type), [x1, x2, z1, z2] = LM.rotBox(i, rot || 0);
    col.push({ minx: x + x1, maxx: x + x2, minz: z + z1, maxz: z + z2, miny: y, maxy: y + i.maxy });
  }
  LM.setWorld({ name, def, col, bounds: b, props: [], spawns: def.spawns, spawnsGiven: true });
  const stand = p => { let y = E.groundAt(p.x, p.z, .3, 0); return y; };
  const at = p => name + ' ' + (p.name || 'point') + ' (' + p.x + ', ' + p.z + ')';
  const inside = (p, r) => Math.abs(p.x - r.x) < r.w / 2 && Math.abs(p.z - r.z) < r.d / 2;
  const home = { x: def.spawns[0][0], z: def.spawns[0][1] };
  const REACH = 2.4; // how far the host lets a body stand from a job
  const reach = p => { const y = stand(p), r = E.path(home.x, home.z, p.x, p.z, stand(home), y), e = r && r[r.length - 1]; return !!e && Math.hypot(e[0] - p.x, e[1] - p.z) < .3 && Math.abs(e[2] - y) < .3; };

  // the mix of tasks
  const kinds = k => tasks.filter(t => t.kind === k);
  assert.ok(tasks.every(t => ['white', 'red', 'purple', 'green', 'color'].includes(t.kind) && t.name && t.zone));
  assert.ok(kinds('white').length >= 7 && kinds('red').length >= 2 && kinds('red').length <= 4 && kinds('purple').length === 2 && kinds('green').length >= 6 && kinds('color').length >= 1, name + ' mix');
  const [first,second]=kinds('purple');
  assert.ok(Math.hypot(first.x-second.x,first.z-second.z)>45,name+' deposits should be in separate districts');
  assert.ok(kinds('red').every(t => ['crowd', 'jail', 'deposit', 'blackout'].includes(t.effect)));
  assert.equal(new Set(kinds('red').map(t => t.effect)).size, kinds('red').length, name + ' repeats a sabotage');
  assert.equal(new Set(tasks.filter(t => t.kind !== 'green').map(t => t.name)).size, tasks.length - kinds('green').length);

  // everything is on the ground, free to stand on, and reachable
  const spots = [...tasks, ...tasks.filter(t => t.to).map(t => ({ ...t.to, name: t.name + ' exit' })), ...def.spawns.map(s => ({ x: s[0], z: s[1], name: 'spawn' }))];
  for (const p of spots) {
    ok(p.x > b[0] && p.x < b[1] && p.z > b[2] && p.z < b[3], at(p) + ' out of bounds');
    ok(stand(p) >= 0 && stand(p) < .42, at(p) + ' not at ground level');
    ok(E.navOk(p.x, p.z, stand(p)), at(p) + ' blocked');
    ok(reach(p) !== inside(p, hideout), at(p) + (inside(p, hideout) ? ' can be walked into' : ' unreachable'));
  }
  tasks.forEach((t, i) => tasks.slice(i + 1).forEach(u => ok(Math.hypot(t.x - u.x, t.z - u.z) > 2.6, at(t) + ' too close to ' + u.name)));
  for (const t of kinds('green')) {
    assert.ok(t.to, at(t) + ' has no exit');
    ok(kinds('green').every(u => Math.hypot(t.to.x - u.x, t.to.z - u.z) > MIN_TO), at(t) + ' exit re-enters a portal');
  }

  // the loop: every leg is walked in a straight line by the real movement code, and it closes
  for (const t of kinds('white')) ok(paths.some(p => Math.hypot(p.x - t.x, p.z - t.z) < .05), at(t) + ' not on the path');
  for (let i = 0; i < paths.length; i++) {
    const p = paths[i], q = paths[(i + 1) % paths.length], body = { x: p.x, z: p.z, y: stand(p), vy: 0 };
    for (let n = 0; n < 1500 && Math.hypot(q.x - body.x, q.z - body.z) > .12; n++) {
      const dx = q.x - body.x, dz = q.z - body.z, d = Math.hypot(dx, dz);
      E.move(body, dx / d * 2.6, dz / d * 2.6, 1 / 30, .35, 1.8);
    }
    ok(Math.hypot(q.x - body.x, q.z - body.z) <= .12, name + ' leg ' + [p.x, p.z] + ' -> ' + [q.x, q.z] + ' stopped at ' + [body.x.toFixed(1), body.z.toFixed(1)]);
  }

  // the hideout: closed walls, and only green doors, three in and three out
  const doorsIn = kinds('green').filter(g => !inside(g, hideout)), doorsOut = kinds('green').filter(g => inside(g, hideout)), mid = { x: hideout.x, z: hideout.z };
  assert.ok(doorsIn.length >= 3 && doorsOut.length >= 3, name + ' hideout doors');
  for (const g of doorsIn) { ok(inside(g.to, hideout), at(g) + ' does not lead in'); ok(!inside(g, { ...hideout, w: hideout.w + 2, d: hideout.d + 2 }), at(g) + ' counts as inside'); }
  for (const g of doorsOut) ok(!inside(g.to, { ...hideout, w: hideout.w + 2, d: hideout.d + 2 }), at(g) + ' does not lead out');
  doorsOut.forEach((g, i) => doorsOut.slice(i + 1).forEach(u => ok(Math.hypot(g.to.x - u.to.x, g.to.z - u.to.z) > 20, name + ' hideout exits come out together')));
  assert.ok(kinds('color').every(t => inside(t, hideout)), name + ' colour station outside the hideout');
  for (const t of tasks.filter(t => inside(t, hideout))) {
    const edge = Math.min(hideout.w / 2 - Math.abs(t.x - hideout.x), hideout.d / 2 - Math.abs(t.z - hideout.z)), r = E.path(mid.x, mid.z, t.x, t.z, stand(mid), stand(t));
    ok(edge > REACH, at(t) + ' can be used through the wall'); ok(r && Math.hypot(r.at(-1)[0] - t.x, r.at(-1)[1] - t.z) < .3, at(t) + ' unreachable inside');
  }
  const X1 = hideout.x - hideout.w / 2 + .15, X2 = hideout.x + hideout.w / 2 - .15, Z1 = hideout.z - hideout.d / 2 + .15, Z2 = hideout.z + hideout.d / 2 - .15, ring = [];
  for (let x = X1; x <= X2; x += .1) ring.push([x, Z1], [x, Z2]);
  for (let z = Z1; z <= Z2; z += .1) ring.push([X1, z], [X2, z]);
  for (const [x, z] of ring) for (const y of [.6, 1.6, 2.6]) ok(col.some(c => x > c.minx - 1e-6 && x < c.maxx + 1e-6 && z > c.minz - 1e-6 && z < c.maxz + 1e-6 && c.miny <= y && c.maxy >= y), name + ' hideout wall open at ' + [x.toFixed(1), y, z.toFixed(1)]);

  for (const [x, z, tx, tz, y] of def.climbs) ok(E.path(x, z, tx, tz, 0, y)?.at(-1)[2] > y - .1, name + ' stairs ' + [x, z]);
  const rng = LM.rng(5); let far = 0;
  for (let i = 0; i < 200; i++) { const [x, z, y] = E.freeSpot(rng, .45); assert.ok(x || z, name + ' freeSpot'); ok(y < 5, name + ' crowd spot on a roof ' + [x, z, y]); far = Math.max(far, Math.hypot(x - home.x, z - home.z)); }
  assert.ok(far > 45);
  console.log(def.title + ': ' + def.boxes.length + ' boxes, ' + def.props.length + ' props, ' + tasks.length + ' tasks, ' + paths.length + ' path points, ' + doorsIn.length + ' ways into the hideout');
}
assert.ok(!bad.length, '\n' + [...new Set(bad)].join('\n'));
console.log('Passed Guess Who map checks.');
