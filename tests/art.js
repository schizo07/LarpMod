'use strict';
// node tests/art.js path/to/three.js (r128). Build real game geometry with no GPU.
const assert=require('assert').strict;
const T=require(process.argv[2]||'three');
const noop=()=>{};
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}), createLinearGradient:()=>({addColorStop:noop})},
  {get:(obj,k)=>obj[k]||noop});
global.document={createElement:()=>({getContext:()=>ctx})};
global.addEventListener=noop;
global.innerWidth=1280; global.innerHeight=720;
if(!global.navigator) global.navigator={userAgent:'test'};
global.window={THREE:{...T,WebGLRenderer:class {
  constructor(){this.shadowMap={};}
  setPixelRatio(){} setSize(){}
}}};
const html=require('fs').readFileSync(require.resolve('../index.html'),'utf8');
for(const [,file] of html.matchAll(/<script src="src\/([\w-]+)\.js/g)) {
  if(!['net','ui','audio','guesswho-ui'].includes(file)) require('../src/'+file+'.js');
}
const {E,MAPS,PROPS}=window.LM;
E.init({});
const types=new Set();
function check(mesh) {
  if(!mesh.isMesh) return;
  const m=mesh.material;
  if(!m.customProgramCacheKey || !m.customProgramCacheKey().startsWith('lm-')) return;
  const variant=m.customProgramCacheKey();
  if(variant==='lm-panels') {
    const {border,position}=mesh.geometry.attributes;
    assert.equal(border.count,position.count);
    assert(border.array.every(x=>Number.isFinite(x)&&x>=0));
  }
  const key=variant+m.type;
  if(types.has(key)) return;
  const shader={...T.ShaderLib[m.isMeshPhongMaterial?'phong':'lambert'],uniforms:{}};
  m.onBeforeCompile(shader);
  assert(shader.fragmentShader.includes('float lmTone'));
  assert(shader.vertexShader.includes(variant==='lm-panels'?'lmBorder = border':'lmEye = -mvPosition'));
  types.add(key);
}
const {Art,MAP_MODES}=window.LM;
const rotation=new Set(Object.values(MAP_MODES).flat());
// This suite loads the base maps. The Wobble Royale, Bomb Brawl and Chaos Jenga arenas have their own suites.
assert.equal(rotation.size,42);
for (const key of ['depot','castle']) assert(MAP_MODES.mur.includes(key),key+' in Murder rotation');
// Repeated furnishings use one packed transform list per model. A wall
// can hide the whole box, but cannot drop a partly visible chair at an edge.
{
  const quality=E.high;
  E.high=false;
  const theme={sun:[0xffffff,1,[1,3,1]]};
  const pass=Art.visibility({boxes:[]},theme);
  pass.wall([-1.9,-2,-5.1],[1.9,2,-4.9]);
  const geo=new T.BoxGeometry(1,1,1),mat=new T.MeshBasicMaterial();
  const items=[[0,-10],[3.69,-10],[0,-3],[0,5]].map(([x,z])=>{
    const o=new T.Mesh(geo,mat);o.position.set(x,0,z);o.updateMatrixWorld();return o;
  });
  const copies=[0,1].map(()=>{
    const o=new T.InstancedMesh(geo,mat,items.length);
    items.forEach((item,i)=>o.setMatrixAt(i,item.matrix));return o;
  });
  pass.instances(copies,items);
  const c=new T.PerspectiveCamera(68,1,.1,100),update=pass.finish();
  const checkCopies=ids=>{
    update(c);
    for(const o of copies){
      assert.equal(o.count,ids.length);
      assert.equal(o.visible,!!ids.length);
      ids.forEach((id,i)=>{
        const m=new T.Matrix4();o.getMatrixAt(i,m);
        assert(m.elements.every((v,j)=>Math.abs(v-items[id].matrix.elements[j])<1e-5));
      });
    }
  };
  checkCopies([1,2]);
  c.rotation.y=Math.PI;checkCopies([3]);
  c.rotation.y=Math.PI/2;checkCopies([]);
  c.rotation.y=0;checkCopies([1,2]);
  c.position.z=-6;checkCopies([0]);
  E.high=quality;
  for(const o of copies)o.dispose();
  geo.dispose();mat.dispose();
}
for(const key of Object.keys(MAPS)) {
  assert(Art.worlds[key]?.sky,key+' missing a panorama');
  const w=E.loadMap(key);
  w.animateSet(E.camera,17.5);
  w.root.traverse(check);
  const set=w.root.getObjectByName('Scenery / '+key);
  const hit=new Set([...w.solid,...w.propMeshes]);
  assert.equal(w.propMeshes.length,w.props.length,key+' tagged prop count');
  for(const [i,target] of w.propMeshes.entries()) {
    assert.equal(target.userData.wp,i);
    assert.equal(target.parent,w.props[i].mesh);
    assert(w.solid.includes(target));
    assert(!target.visible);
  }
  assert(set,key+' needs a world-owned set');
  set.traverse(o=>{
    assert(!hit.has(o),key+' decoration intercepts a shot or disguise');
    if(!o.geometry) return;
    const {position}=o.geometry.attributes;
    for(const a of Object.values(o.geometry.attributes)){
      assert.equal(a.count,position.count,key+' attribute count');
      assert(a.array.every(Number.isFinite),key+' non-finite vertices on '+o.name);
    }
    assert(o.matrix.elements.every(Number.isFinite),key+' invalid local transform');
  });
  if (MAP_MODES.slash.includes(key)) {
    assert.deepEqual(E.scene.fog.near,w.def.theme.fog[1]);
    assert.deepEqual(E.scene.fog.far,w.def.theme.fog[2]);
    for(const state of [0,1,2,0]) {
      E.setPallets(w.pallets.map(()=>state));
      E.setGate([state===1,state===2]);
      E.updateGate(1);
      for(const p of w.pallets) {
        assert.equal(p.col.off,state!==1);
        assert.equal(p.g.visible,state!==2);
      }
      for(const [i,g] of w.gates.entries()) {
        assert.equal(g.col.off,i+1===state);
        assert.equal(g.hl.rotation.y,-g.hr.rotation.y);
        assert(g.hl.getObjectByName('Set / paint') && g.hr.getObjectByName('Set / paint'));
      }
    }
    const first=Art.generator(),other=Art.generator();
    assert.notEqual(first.userData.bar,other.userData.bar);
    assert.notEqual(first.userData.light,other.userData.light);
    assert.equal(first.children[0].geometry,other.children[0].geometry);
  }
  if (MAP_MODES.dr.includes(key)) {
    for(const t of w.traps){
      E.updateTraps({[t.i]:.8},[]);
      assert.equal(t.btn.material.color.getHex(),0xffd23f);
      if(t.slab) assert(!t.slab.visible && t.col.off,key+' drop hatch');
    }
    E.updateTraps({},[]);
    for(const t of w.traps) if(t.slab) assert(t.slab.visible && !t.col.off,key+' closed hatch');
  }
}
for(const key of Object.keys(PROPS)) {
  const prop=E.makeProp(key,{wp:1}),copy=E.makeProp(key,{pp:'player'});
  assert.equal(prop.children.length,copy.children.length);
  prop.children.forEach((m,i)=>{
    assert.equal(m.geometry,copy.children[i].geometry);
    assert.equal(m.material,copy.children[i].material);
    assert.equal(m.userData.wp,1);
    assert.equal(copy.children[i].userData.pp,'player');
    assert(m.geometry.attributes.position.array.every(Number.isFinite),key+' invalid vertices');
  });
  prop.position.set(1.32,.017,-3.04); copy.position.copy(prop.position);
  prop.rotation.y=copy.rotation.y=Math.PI/2;
  prop.updateMatrixWorld(true); copy.updateMatrixWorld(true);
  // Aim at the centre of every catalogue part in turn. The raycaster has
  // to select the same triangle and return the correct owner through gaps.
  for(const [,,,,x,y,z] of PROPS[key].p){
    const centre=new T.Vector3(x,y,z).applyMatrix4(prop.matrixWorld);
    const dir=new T.Vector3(.193,-.333,-1).normalize();
    const eye=centre.clone().addScaledVector(dir,-5);
    const real=E.ray(eye,dir,9,prop.children), actor=E.ray(eye,dir,9,copy.children);
    assert(real && actor,key+' missed prop');
    assert.equal(real.object.userData.wp,1);
    assert.equal(actor.object.userData.pp,'player');
    assert.equal(real.distance,actor.distance,key+' actor/prop sightlines');
  }
}
for(const opts of [{},{killer:true},{outfit:'npc'}]) E.makeChar(0x234553,opts).traverse(check);
// A rig and a matching second player share immutable meshes. Attachments
// stay in elbow space after pitches, recoil and transitions to/from crouch.
for(const opts of [{armor:true},{outfit:'npc'},{santa:true},{killer:true}]){
  const actor=E.makeChar(0xffd23f,opts), twin=E.makeChar(0xffd23f,opts);
  const parts=g=>{const a=[];g.traverse(o=>{if(o.isMesh)a.push(o.geometry);});return a;};
  const geos=parts(actor), other=parts(twin);
  assert(geos.length<=20);
  geos.forEach((g,i)=>{
    assert.equal(g,other[i]);
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
  });
  actor.traverse(check);
  if(!opts.armor)continue;
  const u=actor.userData;
  assert.equal(u.handR,u.elbR);
  for(let kind=0;kind<4;kind++){
    const gun=E.makeWeapon(kind,kind===3?1.1:1.2);
    u.handR.add(gun);
    assert.equal(gun.userData.muzzle.z,[-.63,-.37,-.73,-.32][kind]-.025);
    for(const speed of [0,6])for(const crouch of [false,true])for(const kick of [0,1]){
      for(const pitch of [-1.47,-.8,0,.5,1.47]){
        E.animChar(actor,speed,.1,0,true,{pitch,gun,crouch,kick});
        actor.updateMatrixWorld(true);
        const grip=gun.localToWorld(new T.Vector3(0,-.102,.071));
        const hold=gun.localToWorld(gun.userData.support.clone());
        assert(grip.distanceTo(u.elbR.localToWorld(new T.Vector3(0,-.31,0)))<.001);
        assert(hold.distanceTo(u.elbL.localToWorld(new T.Vector3(0,-.31,0)))<.001);
        const a=pitch+kick*.069,forward=new T.Vector3(0,Math.sin(a),-Math.cos(a));
        assert(new T.Vector3(0,0,-1).transformDirection(gun.matrixWorld).distanceTo(forward)<1e-5);
      }
    }
    u.handR.remove(gun);
    E.animChar(actor,0,.1,.5,false,{});
    assert.equal(u.elbL.rotation.y,0);
    assert.equal(u.elbR.rotation.z,0);
  }
}
assert(types.size>=2);
// Missile Mania: every block, and every preset missile built from them, is finite inked geometry; boosters sit in
// their own group so they can drop off
{
  for(const f of ['land','sim','blocks','bunker','view'])require('../src/missile/'+f+'.js');
  const X=window.LM.Missile,V=X.View;
  for(const b of X.BLOCKS)for(const d of [0,3,4,5]){
    const g=V.block(b.i,d,0x3366cc);let n=0;
    g.traverse(o=>{if(o.geometry){n++;for(const at of Object.values(o.geometry.attributes))assert(at.array.every(Number.isFinite),b.key);}});
    assert(n>0,b.key);
  }
  for(const p of X.PRESETS){
    const d=X.design(p.code),g=V.missile(d,0xcc3333);
    g.traverse(check);
    assert.equal(g.userData.flames.length,d.blocks.filter(b=>X.BLOCKS[b.k].motor).length,p.name+' flames');
    assert.equal(g.userData.stage.children.length>0,d.drop.length>0,p.name+' stage');
    const loose=V.debris(d,0xcc3333,g,d.blocks.map((b,i)=>i));assert.equal(loose.length,d.blocks.length);
  }
  // bunkers: the core, the flag and a turret for every defence; the walls are instanced blocks, every kind whole and half
  // the bare base, and one with every upgrade: each roof upgrade a group of its own, the crew inside, and a decoy
  { const bare=V.bunker(4,0x3366cc,0);bare.traverse(check);assert.equal(Object.keys(bare.userData.dev).length,0);assert(!bare.userData.crew.visible);assert.equal(bare.userData.tilt.children.length,0,'no flak cannon on a bare mount');
    const all=V.bunker(4,0x3366cc,X.ALL_UP);all.traverse(check);all.userData.mount.traverse(check);assert(all.userData.tilt.children.length,'the flak cannon');
    for(const k of ['auto','seeker','radar','jammer']){const d=all.userData.dev[k];assert(d&&d.g,k);d.g.traverse(o=>{check(o);if(o.geometry)for(const at of Object.values(o.geometry.attributes))assert(at.array.every(Number.isFinite),k);});}
    assert(all.userData.crew.visible&&all.userData.crew.children.length===3,'the repair crew');
    const dec=V.decoy(0x3366cc);dec.traverse(check);let n=0;dec.traverse(o=>{if(o.geometry){n++;for(const at of Object.values(o.geometry.attributes))assert(at.array.every(Number.isFinite),'decoy');}});assert(n>0,'decoy'); }
  const fort=V.Fort(400),base=X.baseBlocks(X.plans([[0,0],[4,1]]));fort.set(base.concat([[base.length,X.bst(3,0,4)|3,0,5,0,0,0,0,1]]));
  assert.equal(fort.userData.meshes.reduce((n,m)=>n+m.count,0),base.length+1);fort.traverse(o=>{if(o.geometry)for(const at of Object.values(o.geometry.attributes))assert(at.array.every(Number.isFinite),'fort');});
}
console.log('Geometry and shader hooks OK',Object.keys(MAPS).length,'maps,',Object.keys(PROPS).length,'disguises',...types);

