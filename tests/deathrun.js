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
load('core', 'LM.rotBox=rotBox; LM.setWorld = w => world = w;');
load('modes', 'LM.runBot = runBot;');
const LM = window.LM;
assert.ok(LM.H.startLocked('dr','r'));
assert.ok(LM.H.startLocked('dr','d'));
assert.ok(!LM.H.startLocked('gw','h'));

function testWorld(name) {
  const def=LM.MAPS[name]();
  const col=def.boxes.filter(b=>b[7]!==1).map(([x,y,z,w,h,d])=>({
    minx:x-w/2,maxx:x+w/2,miny:y,maxy:y+h,minz:z-d/2,maxz:z+d/2
  }));
  if (['foundry',...LM.MAP_MODES.slash].includes(name)) {
    for (const [type,x,z,rot,y=0] of def.props) {
      const info=LM.E.propInfo(type);
      const [a,b,c,d]=LM.rotBox(info,rot||0);
      col.push({minx:x+a,maxx:x+b,minz:z+c,maxz:z+d,miny:y,maxy:y+info.maxy});
    }
  }
  if (name==='timber') for (const [x,z,s] of def.trees) {
    col.push({minx:x-.25*s,maxx:x+.25*s,minz:z-.25*s,maxz:z+.25*s,miny:0,maxy:4*s});
  }
  LM.setWorld({def,col,bounds:def.bounds,props:[]});
  return def;
}
{
  testWorld('bakery');
  for (const sign of [-1,1]) {
    const p={x:0,y:0,z:sign*4,hvx:0,hvz:0,vy:0,og:true};
    for(let i=0;i<120;i++) LM.E.pmove(p,0,-sign,7,1/60,.35,1.8,{jump:i===22?7.1:0,cap:7});
    assert.ok(p.z*sign>=.38 && p.z*sign<.5,'cannot jump the centre stripe');
  }
}
for (const name of ['foundry','shift','abbey','timber']) {
  const def=testWorld(name);
  for (const [x,z,y=0] of def.spawns) assert.ok(LM.E.navOk(x,z,y),name+' spawn '+[x,z,y]);
  for (const [x,z,tx,tz,y] of def.climbs) assert.ok(LM.E.path(x,z,tx,tz,0,y),name+' stairs '+[x,z]);
}
for (const name of LM.MAP_MODES.slash) {
  const def=testWorld(name);
  assert.equal(def.gates.length,2);
  if (name==='shift') assert.ok(def.bounds[1]-def.bounds[0]>58);
  if (['shift','abbey','timber'].includes(name)) {
    for (const [x,z,y=0] of [...def.fuseSpots,...def.killerSpawn]) {
      assert.ok(LM.E.navOk(x,z,y),name+' objective '+[x,z,y]);
      assert.ok(LM.E.path(0,2,x,z,0,y),name+' route '+[x,z,y]);
    }
  }
  for (const [x,,z] of def.gates) assert.ok(LM.E.path(0,2,x,z+Math.sign(z)*4,0,0),name+' gate '+z);
  for (const [x,z,y] of def.fuseSpots) if (y) {
    assert.ok(LM.E.navOk(x,z,y),name+' station floor '+[x,z,y]);
    assert.ok(LM.E.path(0,2,x,z,0,y),name+' upper route '+[x,z,y]);
  }
}
for (const name of LM.MAP_MODES.bomb) {
  const def=testWorld(name);
  assert.equal(def.bounds[1]-def.bounds[0],30);
  for(const [x,z] of def.spawns) {
    assert.equal(LM.E.groundAt(x,z,.35,0),0);
    assert.ok(LM.E.navOk(x,z,0),name+' spawn '+[x,z]);
  }
}
for (const name of ['house','office','manor','yard','ship']) {
  const def=testWorld(name);
  const rng=LM.rng(88);
  for (let i=0;i<50;i++) {
    const [x,z,y]=LM.E.freeSpot(rng,.55);
    const [a,b,c,d]=def.bounds;
    assert.ok(x>a && x<b && z>c && z<d && Number.isFinite(y));
    if(name==='ship' && z>-9) assert.ok(x>=-40 && x<=42 && (x<34 || Math.abs(z)<6.5));
  }
}
const walk=(e,x,z)=>{for(let i=0;i<90;i++) LM.E.move(e,x,z,1/60,.35,1.8);};
testWorld('ship');
for (const x of [-43,36,41,45]) {
  const e={x,y:1.6,z:-12,vy:4};
  walk(e,0,9);
  assert.ok(e.z<=-9,'quay water entry at '+x);
}
testWorld('yard');
const runner={x:0,y:0,z:16,og:true};
walk(runner,0,9);
assert.ok(runner.z<20);
LM.setWorld({def:{},bounds:[-10,10,-10,10],col:[]});
const move=(e,jump)=>LM.E.pmove(e,1,0,5,1/60,.35,1.8,{jump:jump?7.1:0,cap:5});
const late={x:0,z:0,y:1,og:false,grace:.08};
move(late,true);
assert.ok(late.vy>6 && late.hvx>0);
move(late,true);
assert.ok(late.vy<6.5,'no double jump');
const early={x:0,z:0,y:.08,og:false,vy:-3};
move(early,true); move(early,false); move(early,false);
assert.ok(early.vy>6,'jump pressed just before landing');
console.log('Passed dock boundaries, spawn, countdown and jump checks.');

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
