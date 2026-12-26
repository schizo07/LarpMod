// Run with node tests/effects.js /absolute/path/to/three.min.js (Three r128).
'use strict';
const assert=require('assert').strict;
const THREE=require(process.argv[2] || 'three');
global.window={THREE};
// Texture masks are written to a canvas. No GPU is needed for geometry tests.
global.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData(){}
})})};
require('../src/maps.js');
require('../src/core.js');
require('../src/effects.js');
const E=window.LM.E;
E.scene=new THREE.Scene();
E.camera=new THREE.PerspectiveCamera();
const beam=E.makeBeam(), vertices=beam.geometry.attributes.position;
for(const [pitch,yaw] of [[0,0],[.45,Math.PI/2],[-.7,-2],[0,Math.PI]]) {
  beam.rotation.set(pitch,yaw,0,'YXZ');
  E.camera.rotation.copy(beam.rotation);
  const forward=E.camera.getWorldDirection(new THREE.Vector3());
  let length=0;
  for(let i=0;i<vertices.count;i++) {
    const v=new THREE.Vector3().fromBufferAttribute(vertices,i).applyQuaternion(beam.quaternion);
    assert.ok(v.dot(forward)>-1e-5,'beam projects behind the player');
    length=Math.max(length,v.dot(forward));
  }
  assert.ok(Math.abs(length-7)<1e-5);
}
const floor=new THREE.Mesh(new THREE.BoxGeometry(10,.2,10));
const wall=new THREE.Mesh(new THREE.BoxGeometry(.2,4,10));
floor.position.y=-.1; wall.position.x=1;
for(const mesh of [floor,wall]) mesh.updateMatrixWorld();
E.world=()=>({solid:[floor,wall]});
const advance=n=>{for(let i=0;i<n;i++) E.effects.update(1/60);};
E.fx('blood',[0,1,0],{from:[-2,0,0]});
advance(60);
assert.equal(E.scene.children.length,2);
assert.ok(E.scene.children.some(o=>Math.abs(o.position.x-.888)<.001));
assert.ok(E.scene.children.some(o=>Math.abs(o.position.y-.012)<.001));
advance(900);
assert.equal(E.scene.children.length,0,'decals expire');
E.mobile=true;
for(let i=0;i<20;i++) E.fx('blood',[0,1,0],{minor:true});
assert.ok(E.scene.children.length<=80);
E.effects.clear();
assert.equal(E.scene.children.length,0);
// generators: a failure throws glowing sparks and dark smoke, a running one breathes light grey, and both clear
const looks=()=>E.scene.children.filter(o=>o.isSprite||o.isMesh).map(o=>({add:o.material.blending===THREE.AdditiveBlending,
  c:o.material.color,flat:o.isMesh}));
E.mobile=false;
E.fx('fault',[0,1,0]); advance(18);
assert.ok(looks().filter(o=>o.flat&&o.add&&o.c.r>.7).length>=8,'sparks');
assert.ok(looks().filter(o=>!o.flat&&!o.add&&o.c.r<.15&&o.c.g<.15&&o.c.b<.15).length>=5,'black smoke');
advance(180); assert.equal(E.scene.children.filter(o=>!o.isLight).length,0,'a failure is brief');
E.fx('exhaust',[0,1,0]); const puff=looks()[0], y=E.scene.children.find(o=>o.isSprite).position.y; advance(30);
assert.ok(puff.c.r>.7&&Math.abs(puff.c.r-puff.c.b)<.06&&!puff.add,'light grey exhaust');
assert.ok(E.scene.children.find(o=>o.isSprite).position.y>y+.2,'exhaust rises');
E.effects.clear();
for(const mobile of [false,true]) {
  E.mobile=mobile;
  for(let i=0;i<300;i++) E.fx('exhaust',[0,1,0]);
  const puffs=looks().length; assert.ok(puffs<=(mobile?35:101),'exhaust leaves room for everything else');
  E.fx('blood',[0,1,0],{from:[-2,0,0]}); assert.ok(looks().length>puffs+8,'blood still fits');
  for(let i=0;i<20;i++) E.fx('fault',[0,1,0]);
  assert.ok(looks().length<=(mobile?80:166)); E.effects.clear();
}
console.log('Passed generator smoke and sparks.');
console.log('Passed torch direction, blood placement, expiry and effect pool checks.');
