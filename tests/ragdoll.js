// Run with node tests/ragdoll.js /absolute/path/to/three.min.js (Three r128).
// Exercise the real character rig without a WebGL renderer.
'use strict';
const assert=require('assert').strict;
const THREE=require(process.argv[2] || 'three');
global.window={THREE};
require('../src/maps.js');
require('../src/core.js');
require('../src/wardrobe.js');
require('../src/ragdoll.js');
const E=window.LM.E, physics=E.ragdolls;
const col=[{minx:-50,maxx:50,minz:-50,maxz:50,miny:-.2,maxy:0}];
E.world=()=>({col});
E.scene=new THREE.Scene();
E.los=()=>true;
const look={color:0x334477,opts:{skin:1}};
const advance=n=>{ for(let i=0;i<n;i++) physics.update(1/60); };
function spawn(id,x,keep=false,live=null) {
  physics.spawn(id,look,[x,0,0],0,null,'g',keep,live);
  return E.scene.children[E.scene.children.length-1].userData;
}
const left=spawn('left',-2), right=spawn('right',2), centre=spawn('holder',0);
physics.blast(0,1,0);
advance(12);
assert.ok(left.waist.position.x<-3 && right.waist.position.x>3);
assert.ok(centre.waist.position.y>1.6);
assert.ok(right.kneeL.quaternion.angleTo(right.legL.quaternion)>.01);
advance(540);
assert.equal(E.scene.children.length,0);

col.push({minx:3,maxx:3.1,minz:-10,maxz:10,miny:0,maxy:12});
const wall=spawn('wall',1);
physics.blast(0,1,0);
for(let i=0;i<90;i++) {
  advance(1);
  for(const joint of [wall.waist,wall.neck,wall.elbR,wall.kneeL]) {
    assert.ok(joint.position.x<3 && joint.position.y>0,'joint crossed a wall or floor');
  }
}
physics.clear();
col.pop();

const live=E.makeChar(look.color,look.opts);
E.animChar(live,0,.1,0,false,{crouch:true});
const body=spawn('searchable',0,true,live);
assert.ok(body.waist.position.y<.6,'start in the crouched pose');
advance(600);
assert.ok(physics.has('searchable') && body.waist.position.y<.45);
const resting=body.waist.position.clone();
E.los=()=>false;
physics.blast(0,1,0); advance(15);
assert.ok(resting.distanceTo(body.waist.position)<.01,'wall shields remains');
E.los=()=>true;
physics.blast(0,1,0); advance(15);
assert.ok(resting.distanceTo(body.waist.position)>1,'second blast wakes resting body');
physics.clear();
assert.equal(E.scene.children.length,0);
// The fresh death model inherits the pose, never the held equipment.
const hunter={color:0xff7eb6,opts:{armor:true}}, armed=E.makeChar(hunter.color,hunter.opts);
const gun=E.makeWeapon(0,1.2);
armed.userData.handR.add(gun);
E.animChar(armed,5,.1,0,true,{gun,pitch:.52});
physics.spawn('hunter',hunter,[0,0,0],0,null,'g',true,armed);
const remains=E.scene.children[E.scene.children.length-1];
remains.traverse(o=>assert(!o.userData.muzzle));
advance(270);
assert(remains.userData.waist.position.y<.45);
physics.clear();
assert.equal(E.scene.children.length,0);
console.log('Passed rig, blast, wall, resting body and cleanup checks.');
