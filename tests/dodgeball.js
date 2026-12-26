'use strict';
// Pastry Park on the real movement and walking grid: table layout, and whole bot matches.
const assert = require('assert').strict;
const fs = require('fs');
const vm = require('vm');
const window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} } };
const context = vm.createContext({ window, console });
function load(file, hooks = '') {
  const filename = require.resolve('../src/' + file + '.js');
  vm.runInContext(fs.readFileSync(filename, 'utf8').replace(/\}\)\(\);\s*$/, hooks + '})();'), context, { filename });
}
load('maps'); load('maps2'); load('core', 'LM.setWorld = w => world = w;'); load('guesswho'); load('modes');
const { H, E, MAPS, setWorld } = window.LM;
E.loadMap = name => {
  const def = MAPS[name]();
  const col = def.boxes.filter(q => q[7] !== 1 || (q[4] <= .05 && q[3] >= .4 && q[5] >= .4))
    .map(([x, y, z, w, h, d]) => ({ minx: x - w / 2, maxx: x + w / 2, miny: y, maxy: y + h, minz: z - d / 2, maxz: z + d / 2 }));
  setWorld({ name, def, col, bounds: def.bounds, props: [], spawns: def.spawns, spawnsGiven: true });
};
const sideOf = t => t === 'red' ? 1 : -1;

// ---------- layout ----------
E.loadMap('bakery');
const tables = E.world().def.pieTables;
for (const team of ['red', 'blue']) {
  const own = tables.filter(t => t[4] === team);
  assert.equal(own.length, 2);
  for (const [x, z, w, d] of own) {
    assert.ok(z * sideOf(team) > 9 && Math.abs(z) + d / 2 < 11, 'against the back wall, behind the spawns');
    // every place along the front is open, in reach, and can be walked to from any spawn
    for (let k = -2; k <= 2; k++) {
      const px = x + k / 2 * (w / 2 - .3), pz = z - sideOf(team) * (d / 2 + .5);
      assert.ok(E.navOk(px, pz, 0), 'open floor at ' + px + ', ' + pz);
      assert.ok(H.pieTable(E.world().def, team, px, 0, pz) >= 0);
      assert.equal(H.pieTable(E.world().def, team === 'red' ? 'blue' : 'red', px, 0, pz), -1);
      for (const s of E.world().spawns.filter(s => s[1] * sideOf(team) > 0)) {
        const end = E.path(s[0], s[1], px, pz, 0, 0).at(-1);
        assert.ok(Math.hypot(end[0] - px, end[1] - pz) < .01, 'reachable from every spawn');
      }
    }
    // the stall is solid, and jumping does not put anyone on top of it
    const b = { x, y: 0, z: z - sideOf(team) * 2, vy: 0, hvx: 0, hvz: 0, og: true };
    for (let i = 0; i < 120; i++) { E.pmove(b, 0, sideOf(team), 7, 1 / 60, .35, 1.8, { jump: 7.1, cap: 7 }); assert.ok(Math.abs(b.z) < Math.abs(z) - d / 2 - .3, 'stopped by the table'); }
  }
}
const bySide = team => JSON.stringify(tables.filter(t => t[4] === team).map(([x, z, w, d]) => [x, Math.abs(z), w, d]));
assert.equal(bySide('red'), bySide('blue'), 'both teams get the same tables');

// ---------- bot matches ----------
const total = { rounds: 0, takes: 0, throws: 0, hits: 0, seconds: 0, timeouts: 0 }, wins = {};
for (const n of [2, 3, 5, 8, 12]) for (let game = 0; game < 4; game++) {
  const hs = H.newState('dodge'), ros = new Map();
  for (let i = 0; i < n; i++) H.addBot(hs);
  H.setMap(hs, 'bakery'); H.start(hs, ros);
  let round = 0, had = {}, start = 0, t = 0, flying = 0;
  const dt = .05;
  while (hs.ph !== 'lobby' && t < 900) {
    if (hs.rd !== round) {
      round = hs.rd; had = {}; start = t;
      const ids = Object.keys(hs.pl), red = ids.filter(id => hs.pl[id].t === 'red').length;
      assert.ok(Math.abs(red - (ids.length - red)) <= 1, 'balanced teams');
      assert.equal(new Set(ids.map(id => hs.pl[id].sp.join())).size, n, 'separate spawns');
      for (const id of ids) { assert.equal(hs.pl[id].pie, 0); assert.ok(hs.pl[id].sp[1] * sideOf(hs.pl[id].t) > 0); }
    }
    H.tick(hs, ros, dt); t += dt;
    for (const id in hs.bots) {
      const p = hs.pl[id], b = hs.bots[id];
      if (hs.rd !== round || !['play', 'end'].includes(hs.ph)) continue;
      assert.ok(b.z * sideOf(p.t) > .3, 'bots stay on their half');
      if (p.pie && !had[id]) { total.takes++; assert.ok(H.pieTable(E.world().def, p.t, b.x, b.y, b.z) >= 0, 'pies only come from a table'); }
      if (!p.pie && had[id] && p.al) total.throws++;
      had[id] = p.pie;
    }
    if (hs.ph === 'end' && start >= 0) {
      total.rounds++; total.seconds += t - start - 4; if (t - start > 63) total.timeouts++;
      total.hits += Object.values(hs.pl).filter(p => !p.al).length;
      if (n % 2 === 0) wins[hs.win] = (wins[hs.win] || 0) + 1; // odd games give Red the spare player
      start = -1e9;
    }
  }
  assert.equal(hs.ph, 'lobby', n + ' bots finish a match');
}
assert.equal(total.rounds, 120);
assert.ok(total.throws > total.rounds * 2 && total.takes >= total.throws);
assert.ok(total.timeouts < total.rounds * .1, 'rounds are decided by hits: ' + total.timeouts + ' ran out');
assert.ok(Math.min(wins.red, wins.blue) > 15, 'neither side is favoured: ' + JSON.stringify(wins));
console.log('Passed Dodgeball tables and ' + total.rounds + ' bot rounds: ' + total.takes + ' pies taken, ' + total.throws + ' thrown, ' + total.hits + ' hits, '
  + (total.seconds / total.rounds).toFixed(1) + ' s a round, ' + total.timeouts + ' timeouts, ' + JSON.stringify(wins));
