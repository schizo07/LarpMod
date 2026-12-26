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
load('guesswho');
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
  if (LM.MAP_MODES.slash.includes(name)) {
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
for (const name of ['shift','abbey','timber']) {
  const def=testWorld(name);
  for (const [x,z,y=0] of def.spawns) assert.ok(LM.E.navOk(x,z,y),name+' spawn '+[x,z,y]);
  for (const [x,z,tx,tz,y] of def.climbs) assert.ok(LM.E.path(x,z,tx,tz,0,y),name+' stairs '+[x,z]);
}
for (const name of LM.MAP_MODES.bomb) {
  const def=testWorld(name);
  assert.equal(def.bounds[1]-def.bounds[0],36);
  assert.equal(def.spawns.length,16);
  const solid=def.boxes.filter(b=>b[7]!==1);
  // the middle stays open: nothing solid above knee-to-waist cover
  for (const [x,y,z,w,h,d] of solid) if (y+h>1) {
    assert.ok(Math.abs(x)-w/2>=5.5 || Math.abs(z)-d/2>=5.5,name+' middle blocked by '+[x,y,z]);
  }
  const reaches=(x,z,y,X,Z,Y)=>{
    const p=LM.E.path(x,z,X,Z,y,Y), end=p && p.at(-1);
    return !!end && Math.hypot(end[0]-X,end[1]-Z)<.6 && Math.abs(end[2]-Y)<.3;
  };
  const [sx,sz,sy=0]=def.spawns[0];
  for (const [x,z,y=0] of def.spawns) {
    assert.ok(Math.abs(LM.E.groundAt(x,z,.35,y)-y)<.01,name+' spawn height '+[x,z]);
    assert.ok(LM.E.navOk(x,z,y),name+' spawn '+[x,z]);
    assert.ok(reaches(sx,sz,sy,x,z,y),name+' ground lane to '+[x,z]);
    assert.ok(reaches(x,z,y,0,0,0),name+' lane to middle '+[x,z]);
  }
  // every roof hop works both ways for a sprinting runner without the bomb
  const top=(x,z)=>LM.E.groundAt(x,z,.1,2.6);
  let stairs=0;
  for (const [x,z,y,X,Z,Y] of def.hops) {
    assert.ok(Math.abs(top(x,z)-y)<.35 && Math.abs(top(X,Z)-Y)<.35,name+' hop ends '+[x,z,X,Z]+' '+[top(x,z),top(X,Z)]);
    for (const [ax,az,bx,bz] of [[x,z,X,Z],[X,Z,x,z]]) {
      const l=Math.hypot(bx-ax,bz-az), dx=(bx-ax)/l, dz=(bz-az)/l, goal=top(bx,bz);
      const landed=[1,3,5,7,9,11,13,15].some(wait=>{
        const e={x:ax,z:az,y:top(ax,az),vy:0,og:true,hvx:dx*8,hvz:dz*8};
        for (let i=0;i<90;i++) {
          LM.E.pmove(e,dx,dz,8.28,1/60,.35,1.8,{jump:i===wait?7.1:0,cap:8.28});
          if ((e.x-ax)*dx+(e.z-az)*dz>=l-.35) return i>wait && e.y>=goal-.35;
        }
      });
      assert.ok(landed,name+' hop '+[ax,az,bx,bz]);
    }
    if (reaches(sx,sz,sy,x,z,y)) stairs++;
  }
  assert.ok(stairs>=4,name+' roofs need stairs, found '+stairs);
  console.log(def.title+': '+def.hops.length+' roof hops both ways, '+stairs+' starts reachable by stairs.');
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

assert.ok(LM.MAP_MODES.dr.length >= 9);
{
  const zone=[-3,3,10,15], kills=(kind,a,z,y=0) => LM.E.trapKills({kind,zone},a,0,y,z);
  for (const [kind,a] of [['spike',1],['fire',1],['crush',1],['push',1.6]]) {
    for (const z of [9.9,15.01,15.3]) assert.ok(!kills(kind,a,z), kind+' spares a runner at '+z);
  }
  for (const [kind,a] of [['spike',1],['fire',1],['crush',1],['push',.9]]) assert.ok(kills(kind,a,12.5),kind+' still hits inside');
}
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
  assert.ok(Math.hypot(dx-def.traps[0].btn[0], dz-def.traps[0].btn[1]) < 1.5, name+' Death starts at the first button');
  assert.ok(def.traps.every((t,i) => !i || t.zone[2] > def.traps[i-1].zone[3]), name+' traps in order');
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
  // Sprinting Death needs half the time a sprinting runner needs over the same trap interval, with real colliders.
  const time = (lane, height, speed, from, to) => {
    const e = { x: lane, y: height, z: from, og: true, hvz: speed };
    let t = 0;
    for (; e.z < to && t < 20; t += 1/240) LM.E.pmove(e, 0, 1, speed, 1/240, .35, 1.8, { jump: 0, cap: speed });
    assert.ok(e.z >= to && e.y === height, name+' lane clear at '+e.z);
    return t;
  };
  LM.setWorld({ def, col: col.concat({minx:-9,maxx:-6,miny:-1,maxy:0,minz:-20,maxz:def.courseEnd+20}), bounds: def.bounds });
  for (let i = 1; i < def.traps.length; i++) {
    const a = def.traps[i-1].btn[1], b = def.traps[i].btn[1];
    const ratio = time(-7.5, 0, LM.H.DR_SPEED.r*1.32, a, b) / time(6.65, dy, LM.H.DR_SPEED.d*1.32, a, b);
    assert.ok(Math.abs(ratio-2) < .05, name+' interval '+i+' ratio '+ratio);
  }
  // The duel arena mirrors on both axes, hides the spawns and keeps every bot lane clear.
  const A = def.arena, [ax, az] = A.c, r = v => Math.round(v*100)/100 + 0;
  const near = def.boxes.filter(b => b[7] !== 1 && Math.abs(b[0]-ax) < 10 && Math.abs(b[2]-az) < 15)
    .map(b => [r(b[0]-ax), b[1], r(b[2]-az), b[3], b[4], b[5]]);
  const keys = near.map(b => b.join()).sort();
  for (const [sx, sz] of [[-1,1],[1,-1]])
    assert.deepEqual(near.map(b => [r(b[0]*sx), b[1], r(b[2]*sz), ...b.slice(3)].join()).sort(), keys, name+' arena symmetry');
  assert.ok(near.filter(b => b[1] === 0 && b[4] < 1.3).length >= 4 && near.filter(b => b[4] === 2.6).length >= 5, 'low and tall cover');
  const hit = (p, q, y) => near.some(([x,by,z,w,h,d]) => {
    for (let i=0;i<=200;i++) { const X=p[0]+(q[0]-p[0])*i/200-ax, Z=p[1]+(q[1]-p[1])*i/200-az;
      if (y>by && y<by+h && Math.abs(X-x)<w/2 && Math.abs(Z-z)<d/2) return true; }
    return false;
  });
  assert.ok(hit(...A.spawns, 1.5), 'spawns cannot see each other');
  for (const [i, j] of A.links) {
    const e = { x: A.nodes[i][0], y: 0, z: A.nodes[i][1], og: true }, [tx, tz] = A.nodes[j];
    for (let k=0; k<400 && Math.hypot(tx-e.x,tz-e.z)>.15; k++) {
      const l=Math.hypot(tx-e.x,tz-e.z); LM.E.move(e,(tx-e.x)/l*5,(tz-e.z)/l*5,1/60,.35,1.8);
    }
    assert.ok(Math.hypot(tx-e.x,tz-e.z) <= .15, name+' arena lane '+[i,j]);
  }
  console.log(def.title + ' passed all 16 runner routes and trap button checks.');
}
