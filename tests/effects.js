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
console.log('Passed torch direction, blood placement, expiry and effect pool checks.');
