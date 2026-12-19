'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const vm = require('vm');

// Load the real movement and runner AI without initializing WebGL.
const window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} } };
const context = vm.createContext({ window });
function load(file, hooks = '') {
  const filename = require.resolve('../src/' + file + '.js');
  const src = fs.readFileSync(filename, 'utf8');
  vm.runInContext(src.replace(/\}\)\(\);\s*$/, hooks + '})();'), context, { filename });
}
load('maps');
load('maps2');
load('core', 'LM.setWorld = w => world = w;');
load('modes', 'LM.runBot = runBot;');
const LM = window.LM;

for (const name of LM.MAP_MODES.dr) {
  const def = LM.MAPS[name]();
  const lobby = { mode: 'dr' };
  LM.H.setMap(lobby, name);
  assert.equal(lobby.mp, name);
  assert.equal(def.title, LM.MAP_TITLES[name]);
  assert.equal(def.traps.length, name === 'lava' ? 9 : 8);
  const stripe = def.boxes.filter(b => b[1] === .006 && b[3] === .5 && b[5] === .4);
  assert.equal(stripe.length, 32);
  assert.ok(Math.abs(stripe.reduce((sum,b) => sum+b[2],0)/stripe.length - def.finishZ) < .001);
  const col = def.boxes.filter(b => b[7] !== 1).map(([x, y, z, w, h, d]) => ({
    minx: x - w / 2, maxx: x + w / 2, minz: z - d / 2, maxz: z + d / 2, miny: y, maxy: y + h,
  }));
  LM.setWorld({ def, col, bounds: def.bounds });
  const [dx, dz, dy] = def.deathSpawn;
  assert.equal(LM.E.groundAt(dx, dz, .35, dy), dy);
  for (const { kind, zone: [minx, maxx, minz, maxz], btn: [x, z, y] } of def.traps) {
    assert.ok(minz < z && z < maxz && x > maxx);
    assert.equal(LM.E.groundAt(x, z, .35, y), dy);
    // Idle drop traps supply a floor that the renderer normally creates.
    if (kind === 'drop') col.push({ minx, maxx, minz, maxz, miny: -1, maxy: 0 });
  }
  assert.equal(def.spawns.length, 16);
  for (const [x, z] of def.spawns) {
    assert.equal(LM.E.groundAt(x, z, .35, 0), 0);
    const bot = { x, z, y: 0, og: true }, ai = { hes: 0 };
    for (let i = 0; i < 1200 && bot.y > -2 && bot.z < def.finishZ; i++) {
      LM.runBot({ _: { ta: {} } }, bot, ai, .05, def.traps);
    }
    assert.ok(bot.z >= def.finishZ, name + ' failed from ' + [x, z] + ' at ' + bot.z);
  }
  console.log(def.title + ' passed all 16 runner routes and trap button checks.');
}
