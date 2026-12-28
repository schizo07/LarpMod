'use strict';
// Chaos Jenga on screen, in the real script order and without a browser: node tests/jenga-view.js path/to/three.js (r128).
// Models, scenery, both roles, a guest fed only by snapshots, the vote and the lobby island. Needs Rapier, like tests/jenga.js.
// Add `props` or a map key to run one part.
const fs=require('fs'), vm=require('vm'), assert=require('assert').strict;
const THREE=require(process.argv[2]||'three'), noop=()=>{};
let RAPIER;
try { RAPIER=require('@dimforge/rapier3d-compat'); } catch (e) { console.log('jenga view: skipped (install @dimforge/rapier3d-compat to run it)'); process.exit(0); }
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}), createLinearGradient:()=>({addColorStop:noop})},
  {get:(obj,k)=>obj[k]||noop});
const dom=new Map();
function element() {return {style:{setProperty:noop},classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},dataset:{},value:'',
  get firstChild(){return this.first ||= element();}, get firstElementChild(){return this.firstChild;}, get lastChild(){return this.last ||= element();},
  children:[],textContent:'',on:{},getContext:()=>ctx,
  addEventListener(k,f){(this.on[k] ||= []).push(f);},contains:()=>false,closest:()=>null,getBoundingClientRect:()=>({left:440,top:160,width:400,height:400}),remove:noop,setAttribute:noop,appendChild:noop,append:noop,insertBefore:noop,querySelector:select,querySelectorAll:()=>[]};}
function select(k){if(!dom.has(k)) dom.set(k,element());return dom.get(k);}
const document={...element(),head:element(),querySelectorAll:k=>k==='.tb'?['a','b','c','s','duck'].map(t=>Object.assign(select('#tb-'+t),{dataset:{t}})):[],exitPointerLock(){this.pointerLockElement=null;},createElement:element,body:element(),documentElement:element(),getElementById:select};
const win={THREE:{...THREE,WebGLRenderer:class {
  constructor(){this.shadowMap={};}
  setPixelRatio(){} setSize(){} render(){}
}},document,console:{...console,error(e){throw e;}},performance,on:{},addEventListener(k,f){(win.on[k] ||= []).push(f);},
  navigator:{userAgent:'test'},btoa,atob,requestAnimationFrame:noop,setTimeout:noop,setInterval:noop,clearInterval:noop,clearTimeout:noop,
  matchMedia:()=>({matches:false}),innerWidth:1280,innerHeight:720,location:{protocol:'file:'}};
win.window=win; win.RAPIER=RAPIER;
const context=vm.createContext(win);
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const loaded=new Set();
for(const [,file] of html.matchAll(/<script src="(src\/[\w\/-]+\.js)/g)){
  assert(!loaded.has(file),'duplicate script '+file); loaded.add(file);
  let src=fs.readFileSync(require.resolve('../'+file),'utf8');
  if(file==='src/ui.js') src=src.replace('LM.G = G;', 'LM.test={onState,eliminationAudio,charLook,gwc,enterRoom,netStep,frame,leave,pid,renderMenu,renderLobby,renderHud}; LM.G = G;');
  vm.runInContext(src,context,{filename:file});
}
const {test,G,H,E,IN,sfx,Jenga:J,jenga:X}=win.LM, S=J.S, same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const heard=[]; sfx.at=(name,x,y,z,v)=>{ assert([x,y,z,v].every(Number.isFinite),name); heard.push(name); }; sfx.play=name=>heard.push(name);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// every number that reaches the graphics card, and nothing left behind
function finite(group){ let tris=0; group.updateMatrixWorld(true); group.traverse(m=>{ assert(m.matrixWorld.elements.every(Number.isFinite),m.name); const g=m.geometry; if(!g) return; for(const a of Object.values(g.attributes)) assert(Array.from(a.array).every(Number.isFinite)); tris+=(g.index||g.attributes.position).count/3; }); return tris; }
const only=process.argv[3], me=test.pid; let t=performance.now();
const step=(n=1)=>{ for(let i=0;i<n;i++){ const W=X.world(G.hs); if(W) W.at-=50; test.netStep(); test.frame(t+=50); } };   // 50 ms of game time each
(async()=>{
  // the ammunition: all eleven models are solid, distinct and about the size of the body the physics uses
  if(!only || only==='props'){
    for(const look of Object.values(J.LOOK)){
      const car=J.launcher(look), bounds=new THREE.Box3().setFromObject(car);
      assert(bounds.getSize(new THREE.Vector3()).length()<10,'launcher trim must fit on deck');
    }
    assert.equal(J.PROPS.length,11);
    J.PROPS.forEach((d,i)=>{
      const g=J.model(i), tris=finite(g), b=new THREE.Box3().setFromObject(g), size=b.getSize(new THREE.Vector3()).toArray(), c=b.getCenter(new THREE.Vector3());
      assert(tris>60 && tris<9000,d.id+' '+tris); assert(c.length()<.6,d.id+' sits on its body'); 
      const want=d.size.map(v=>v*2), sort=a=>a.slice().sort((x,y)=>y-x), a=sort(size), w=sort(want);
      assert(a[0]<w[0]*1.45 && a[0]>w[0]*.7,d.id+' '+size.map(v=>v.toFixed(1))+' for '+want.map(v=>v.toFixed(1)));
    });
    J.freeModels(); console.log('jenga props OK');
  }
  for(const map of J.MAPS.filter(k=>!only||only===k)){
    // the lobby shows a tower, and votes from the buttons
    test.enterRoom('SOLO',true,'trash',true); X.prepare(); for(let i=0;i<200 && !J.engine.R;i++) await wait(25); step(2);
    let d=X.debug(); assert.equal(d.blocks,J.tower(1).length); assert.equal(d.shown.men.size,0);
    const click=(a,m)=>{ const b={tagName:'BUTTON',dataset:{a,m},closest:()=>null}; for(const f of document.on.click) f({target:{closest:q=>q==='[data-a]'?b:null},preventDefault:noop}); };
    click('jvote',map); step(1); assert.equal(G.hs.jv[map],1); assert.equal(G.hs.mp,map);
    for(let i=0;i<200;i++){ H.start(G.hs,G.ros); if(G.hs.pl[me].t==='boss') break; H.toLobby(G.hs); G.hs.mp=map; }   // the order is drawn at random; you go first here
    step(3);
    assert.equal(G.st.map,map); assert.equal(E.world().name,map); assert(win.LM.MAP_TITLES[map]); assert.equal(G.st.ph,'pre');
    finite(E.scene);
    assert(!G.jv,'the vote is used up when a round starts');
    // the first round: you are the attacker
    d=X.debug(); assert.equal(G.st.pl[me].t,'boss'); assert.equal(d.blocks,J.tower(1).length); assert.equal(d.men,Object.keys(G.st.pl).length);
    G.hs.rem=0; step(4); assert.equal(G.st.ph,'play');
    const y=G.hs.jw?0:X.world(G.hs).sim.car[1];
    IN.keys.KeyW=IN.keys.KeyD=true; step(10); IN.keys={}; step(2);
    assert(X.world(G.hs).sim.car[1]>y+1,'W raises the launcher'); assert(X.world(G.hs).sim.car[0]>1,'D slides it right');
    assert(Math.abs(E.camera.position.y-(X.debug().shown.car[1]+S.eye[1]))<.3); assert(X.debug().ring.visible);
    IN.wheel=1; step(1); assert.equal(X.debug().prop,1); IN.edge.q=true; step(1); assert.equal(X.debug().prop,0); IN.pick=2; step(1); assert.equal(X.debug().prop,2);
    // aim at the tower, wind up and let go
    const o=E.camera.position, to=[0,12-o.y,-o.z]; G.me.yaw=Math.atan2(o.x,o.z); G.me.pitch=Math.atan2(to[1],Math.hypot(o.x,o.z));
    IN.fire=true; IN.edge.a=true; step(14); assert(X.debug().shown.car[3]>.6,'winding up'); assert.equal(X.debug().shots,0); IN.fire=false; step(2);
    assert.equal(X.debug().shots,1,'one car in the air'); test.renderHud(true); assert(select('#stats').innerHTML.includes('Loading'));
    step(40); assert(heard.includes('impact_wood') || heard.includes('trap_crush'),'the hit is heard'); finite(X.debug().root);
    assert(select('#top').innerHTML.includes('survivors'));
    // a guest sees the same thing from the snapshots alone, blended between them
    const wire=[]; for(let i=0;i<6;i++){ step(1); wire.push(JSON.parse(JSON.stringify(H.pub(G.hs)))); }
    const id=Object.keys(G.st.pl).find(k=>k!==me && G.st.pl[k].al===1) || me, ctx=(s,extra)=>Object.assign({G,s,id,dt:.016,host:false,hs:null,rem:30,inPlay:true,touch:false,color:()=>0xffffff,name:()=>'x',look:()=>({key:'n',color:0xffffff,opts:{}}),say:noop,toast:noop,feed:noop,mark:noop,vote:noop},extra);
    const sim=X.world(G.hs).sim, truth=[...sim.blocks.values()].map(k=>sim.xf(k)); let off=0;
    X.close(); for(const s of wire){ X.frame(ctx(s)); await wait(50); } X.frame(ctx(wire[5])); await wait(120); X.frame(ctx(wire[5]));
    d=X.debug(); assert.equal(d.blocks,truth.length); assert(d.snaps>=5);
    const got=d.shown.blocks; for(const k of truth){ const q=got.get(k[0]); assert(q,'block '+k[0]); off=Math.max(off,Math.hypot(q[2]-k[2],q[3]-k[3],q[4]-k[4])); }
    assert(off<.6,'guest tower off by '+off.toFixed(2)); assert.equal(d.men,Object.keys(wire[5].pl).length); finite(d.root);
    X.camera(ctx(wire[5],{wheel:0}),[0,0,0]); assert(E.camera.position.toArray().every(Number.isFinite));
    X.close(); step(2);
    // cracked and snapped blocks change their look
    const k=[...sim.blocks.values()][0]; k.st=1; step(1); assert(X.debug().root.children.some(g=>g.userData.c && g.userData.c.visible),'cracks show');
    // the end of the round: the reason, the vote and the walk on the island
    G.hs.rem=0; step(4); assert.equal(G.st.ph,'end'); assert.equal(G.st.jo,'time'); same(G.st.jt,[1,0]); assert(G.msg.big==='Survivors win');
    G.hs.rem=X.SHOW-5; step(30); assert(X.debug().voting); assert(X.island(me),'the attacker joins the others on the island');
    IN.pick=J.MAPS.indexOf(map); step(1); assert.equal(G.jv,map); step(1); assert.equal(G.hs.jv[map],1);
    const at=()=>X.debug().shown.men.get(me).slice(0,3), a=at(); IN.keys.KeyW=true; step(8); IN.keys={}; const b=at(); assert(Math.hypot(a[0]-b[0],a[2]-b[2])>.8,'you can walk there');
    // the second round: you are a survivor
    G.hs.rem=0; step(4); assert.equal(G.st.rd,2); assert.equal(G.st.map,map,'the vote picks the map'); assert.equal(G.st.pl[me].t,'v'); assert(!X.debug().voting);
    G.hs.rem=0; step(3); assert(at()[1]>S.top-1); assert(!X.debug().ring.visible); test.renderHud(true); assert(select('#stats').innerHTML.includes('Layer'));
    const y0=at()[1]; let top=0; IN.edge.j=true; for(let i=0;i<8;i++){ step(1); top=Math.max(top,at()[1]-y0); } assert(top>.5,'a tap jumps');
    // fall, watch somebody, come back
    const W=X.world(G.hs), falling=W.sim.men.get(me);
    // Far enough out that even Moon gravity cannot give time to steer back.
    W.sim.place(falling,[22,12,22],0);
    const screams=()=>G.hs.ev.filter(e=>e[1]==='wf' && e[2]===me);
    assert.equal(screams().length,0,'jumping stays silent');
    step(12);
    assert.equal(screams().length,1,'scream before elimination');
    assert.equal(G.hs.pl[me].al,1);
    step(68);
    assert.equal(G.st.pl[me].al,0); assert(X.island(me)); assert(G.hs.ph!=='play' || heard.includes('fallscream'));
    if(G.st.ph==='play'){ IN.edge.a=true; step(1); assert(G.specId && G.specId!==me); test.renderHud(true); assert(select('#spec').innerHTML.includes('Watching')); IN.edge.b=true; step(1); assert.equal(G.specId,''); }
    G.board=true; step(1); G.board=false; IN.touch=true; step(3); IN.touch=false;
    const root=X.debug().root; test.leave(); assert(!root.parent); assert.equal(X.debug().key,''); assert(!X.world(G.hs||{})); heard.length=0;
    console.log('jenga view',map,'OK');
  }
})().catch(e=>{ console.error(e); process.exit(1); });
