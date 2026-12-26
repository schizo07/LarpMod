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
for(const file of ['maps','maps2','maps3','core','effects','prophunt','guesswho']) require('../src/'+file+'.js');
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
for(const key of Object.keys(MAPS)) E.loadMap(key).root.traverse(check);
for(const key of Object.keys(PROPS)) {
  const prop=E.makeProp(key,{wp:1}),copy=E.makeProp(key);
  assert.equal(prop.children.length,copy.children.length);
  prop.children.forEach((m,i)=>{assert.equal(m.geometry,copy.children[i].geometry);assert.equal(m.userData.wp,1);});
}
for(const opts of [{},{killer:true},{outfit:'npc'}]) E.makeChar(0x234553,opts).traverse(check);
assert(types.size>=2);
console.log('Geometry and shader hooks OK',Object.keys(MAPS).length,'maps,',Object.keys(PROPS).length,'disguises',...types);

