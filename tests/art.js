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
assert.equal(rotation.size,36);
for(const key of Object.keys(MAPS)) {
  const w=E.loadMap(key);
  w.animateSet(E.camera,17.5);
  w.root.traverse(check);
  const set=w.root.getObjectByName('Scenery / '+key);
  const hit=new Set([...w.solid,...w.propMeshes]);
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
    assert(Art.worlds[key].sky,key+' missing a panorama');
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
  const prop=E.makeProp(key,{wp:1}),copy=E.makeProp(key);
  assert.equal(prop.children.length,copy.children.length);
  prop.children.forEach((m,i)=>{assert.equal(m.geometry,copy.children[i].geometry);assert.equal(m.userData.wp,1);});
}
for(const opts of [{},{killer:true},{outfit:'npc'}]) E.makeChar(0x234553,opts).traverse(check);
assert(types.size>=2);
console.log('Geometry and shader hooks OK',Object.keys(MAPS).length,'maps,',Object.keys(PROPS).length,'disguises',...types);

