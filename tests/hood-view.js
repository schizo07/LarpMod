'use strict';
// Worst Neighbours Ever on screen, in the real script order and without a browser: node tests/hood-view.js path/to/three.js (r128).
// The lobby street, the island and houses, controls, event effects and banners, the crane, a guest fed only by
// snapshots, plots dropping away and the Motel. Needs Rapier, like tests/hood.js. Add a map key to run one map.
const fs=require('fs'), vm=require('vm'), assert=require('assert').strict;
const THREE=require(process.argv[2]||'three'), noop=()=>{};
let RAPIER;
try { RAPIER=require('@dimforge/rapier3d-compat'); } catch (e) { console.log('hood view: skipped (install @dimforge/rapier3d-compat to run it)'); process.exit(0); }
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}), createLinearGradient:()=>({addColorStop:noop})},
  {get:(obj,k)=>obj[k]||noop});
const dom=new Map();
function element() {return {style:{setProperty:noop},classList:{add(c){this.set.add(c);},remove(c){this.set.delete(c);},toggle:noop,contains(c){return this.set.has(c);},set:new Set()},dataset:{},value:'',
  get firstChild(){return this.first ||= element();}, get firstElementChild(){return this.firstChild;}, get lastChild(){return this.last ||= element();},
  children:[],textContent:'',on:{},getContext:()=>ctx,
  addEventListener(k,f){(this.on[k] ||= []).push(f);},contains:()=>false,closest:()=>null,getBoundingClientRect:()=>({left:440,top:160,width:400,height:400}),remove(){this.removed=true;},setAttribute:noop,appendChild:noop,append:noop,insertBefore:noop,querySelector:select,querySelectorAll:()=>[]};}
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
  if(file==='src/ui.js') src=src.replace('LM.G = G;', 'LM.test={onState,charLook,gwc,enterRoom,netStep,frame,leave,pid,renderMenu,renderLobby,renderHud}; LM.G = G;');
  vm.runInContext(src,context,{filename:file});
}
assert(loaded.has('src/hood/client.js'),'the page loads the mode');
const {test,G,H,E,IN,sfx,Hood:N,hood:X,Jenga:J}=win.LM, S=N.S;
const heard=[]; sfx.at=(name,x,y,z,v)=>{ assert([x,y,z,v].every(Number.isFinite),name); heard.push(name); }; sfx.play=name=>heard.push(name);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function finite(group){ let tris=0; group.updateMatrixWorld(true); group.traverse(m=>{ assert(m.matrixWorld.elements.every(Number.isFinite),m.name); const g=m.geometry; if(!g) return; for(const a of Object.values(g.attributes)) assert(Array.from(a.array).every(Number.isFinite)); tris+=(g.index||g.attributes.position).count/3; }); return tris; }
const only=process.argv[3], me=test.pid; let t=performance.now();
const step=(n=1)=>{ for(let i=0;i<n;i++){ const W=X.world(G.hs); if(W) W.at-=50; test.netStep(); test.frame(t+=50); } };
const start=(W,k,extra)=>{ const D=N.EVENTS[k], e=Object.assign({k,t0:W.sim.t,t1:W.sim.t+D.d,say:D.say||''}); X.EV[k].start(W,e); Object.assign(e,extra||{}); W.ev.push(e); return e; };
(async()=>{
  for(const map of N.MAPS.filter(k=>!only||only===k)){
    // the lobby shows a quiet street of four, in the menu instead of Chaos Jenga
    test.enterRoom('SOLO',true,'hood',true); X.prepare(); for(let i=0;i<200 && !N.engine.R;i++) await wait(25);
    while(Object.keys(G.hs.bots).length<5) H.addBot(G.hs);
    H.setMap(G.hs,map); step(2);
    let d=X.debug(); assert.equal(d.plots,4); assert.equal(d.blocks,4*N.house(N.layout(4).plots[0]).length); assert.equal(d.shown.men.size,0);
    test.renderLobby(true);
    // a round: the island, a house each, everybody home
    H.start(G.hs,G.ros); step(3);
    assert.equal(G.st.map,map); assert.equal(E.world().name,map); assert(win.LM.MAP_TITLES[map]); assert.equal(G.st.ph,'pre');
    d=X.debug(); const L=N.layoutOf(G.st.hl); assert.equal(d.plots,L.plots.length); assert.equal(d.blocks,N.baseBlocks(L).length); assert.equal(d.men,Object.keys(G.st.pl).length);
    finite(E.scene); finite(d.root);
    G.hs.rem=0; step(4); assert.equal(G.st.ph,'play');
    const W=X.world(G.hs); W.next=1e9;
    const at=()=>X.debug().shown.men.get(me).slice(0,3), a=at();
    IN.keys.KeyW=true; step(8); IN.keys={}; step(2); const b=at(); assert(Math.hypot(a[0]-b[0],a[2]-b[2])>.6,'W walks');
    test.renderHud(true); assert(select('#top').innerHTML.includes('neighbours left')); assert(select('#stats').innerHTML.includes('lawn') || select('#stats').innerHTML.includes('lot'));
    assert(select('#stats').innerHTML.includes('100 HP'));
    const oldLot=G.st.pl[me].pt;
    start(W,'swap'); step(4);
    assert.notEqual(G.st.pl[me].pt,oldLot);
    assert.equal(X.debug().L.own[G.st.pl[me].pt],me);
    // Ordinary clicks have no combat effect.
    const other=[...W.sim.men.values()].find(m=>m.id!==me), mine=W.sim.men.get(me), p=W.sim.feet(mine); W.sim.place(other,[p[0],.05,p[2]-1.3]); G.me.yaw=0; mine.cool=0;
    IN.fire=true; IN.edge.a=true; step(1); IN.fire=false; step(1); assert(!heard.includes('shove'),'no shove action');
    // events: a banner each, and their effects on screen
    heard.length=0;
    const tw=start(W,'tornado'), hoa=start(W,'hoa'), king=start(W,'king'), feud=start(W,'feud'); step(3);
    d=X.debug(); assert(d.banner && !d.banner.classList.contains('hide'),'a banner'); assert(d.fx.twister.visible,'the twister'); assert(d.fx.drone.visible,'the drone'); assert(d.fx.crown.visible,'the crown');
    assert(d.fx.rope.visible || !W.sim.rope,'the rope'); assert(heard.includes('wn_notice'),'the banner is heard');
    test.renderHud(true); assert(select('#stats').innerHTML.includes('hood-ev'),'events listed');
    for(let i=0;i<12;i++){ step(1); finite(X.debug().root); }
    for(const e of [tw,hoa,king,feud]) e.t1=W.sim.t; step(3); d=X.debug(); assert(!d.fx.twister.visible && !d.fx.drone.visible && !d.fx.crown.visible && !d.fx.rope.visible,'effects go away');
    // the parcel: held over your head, thrown with a click, and it goes off
    const pc=start(W,'parcel'); pc.holder=me; pc.lastT=W.sim.t-1; step(2); assert(X.hint(G.st.pl[me],me,G.st).includes('Throw') || X.hint(G.st.pl[me],me,G.st).includes('throw'));
    IN.fire=true; IN.edge.a=true; step(1); IN.fire=false; step(1); assert.equal(pc.holder,'','thrown'); assert(X.debug().shots>=1,'the parcel flies');
    pc.t1=W.sim.t+.1; step(4); assert(heard.includes('boom'),'boom');
    // the demolition permit: you go up the crane, aim and fire
    const pm=start(W,'permit'); if(W.crane.id!==me){ X.EV.permit.stop(W,pm); W.crane=null; const mm=W.sim.men.get(me), q=W.sim.feet(mm); W.sim.dropMan(mm); W.crane={id:me,shots:3,cool:0,prop:0,yaw:0,pitch:-.45,back:q}; pm.a=me; }
    step(3); assert(X.crane(G.st,me),'on the crane'); near3(E.camera.position.toArray(),L.crane.eye,.3,'camera in the cab');
    assert(X.debug().fx.ring.visible,'the aiming mark'); test.renderHud(true); assert(select('#stats').innerHTML.includes('Demolition permit'));
    G.me.pitch=-.5; G.me.yaw=0; W.crane.cool=0; IN.fire=true; IN.edge.a=true; step(1); IN.fire=false; step(2); assert.equal(W.crane.shots,2,'one shot'); assert(heard.includes('wn_crane'),'launch heard');
    pm.t1=W.sim.t; step(3); assert(!X.crane(G.st,me)); assert(W.sim.men.has(me),'back down');
    // a guest sees the same street from the snapshots alone
    const wire=[]; for(let i=0;i<6;i++){ step(1); wire.push(JSON.parse(JSON.stringify(H.pub(G.hs)))); }
    const id=Object.keys(G.st.pl).find(k=>k!==me && G.st.pl[k].al===1)||me, cx=(s,extra)=>Object.assign({G,s,id,dt:.016,host:false,hs:null,rem:30,inPlay:true,touch:false,color:()=>0xffffff,name:()=>'x',look:()=>({key:'n',color:0xffffff,opts:{}}),say:noop,toast:noop,feed:noop,mark:noop,vote:noop},extra);
    const truth=W.sim.list(); let off=0;
    X.close(); for(const s of wire){ X.frame(cx(s)); await wait(50); } X.frame(cx(wire[5])); await wait(120); X.frame(cx(wire[5]));
    d=X.debug(); assert.equal(d.shown.blocks.size,truth.length); assert(d.snaps>=5);
    for(const k of truth){ const q=d.shown.blocks.get(k[0]); assert(q,'block '+k[0]); off=Math.max(off,Math.hypot(q[2]-k[2],q[3]-k[3],q[4]-k[4])); }
    assert(off<.6,'guest houses off by '+off.toFixed(2)); assert.equal(d.men,Object.keys(wire[5].pl).filter(k=>wire[5].pl[k].on!==0).length); finite(d.root);
    assert(d.own,'the guest walks ahead of the host');
    X.camera(cx(wire[5],{wheel:0}),[0,0,0]); assert(E.camera.position.toArray().every(Number.isFinite));
    X.close(); step(2);
    // a plot drops away, shaking first
    const pi=W.sim.plots.find(q=>q.st===0 && q.i!==G.st.pl[me].pt).i; W.sim.plots[pi].st=1; W.sim.plots[pi].t0=W.sim.t; step(2);
    d=X.debug(); assert(d.fx && d.root.children.length>0); W.sim.drop(pi,.4); step(20); assert(X.debug().shown.plots.get(pi).st>=2);
    // fall, wait at the Motel, watch somebody
    G.hs.pl[me].hp=100; W.sim.place(W.sim.men.get(me),[L.hx+6,3,0]); step(90); assert.equal(G.st.pl[me].al,0); assert(X.island(me),'at the Motel');
    if(G.st.ph==='play'){ IN.edge.a=true; step(1); assert(G.specId && G.specId!==me); test.renderHud(true); assert(select('#spec').innerHTML.includes('Watching')); IN.edge.b=true; step(1); assert.equal(G.specId,''); }
    G.board=true; step(1); G.board=false; IN.touch=true; step(3); IN.touch=false;
    // the end of the round
    G.hs.rem=0; step(4); assert.equal(G.st.ph,'end'); assert(G.msg.big && G.msg.big.length>3,'the result');
    const root=X.debug().root; test.leave(); assert(!root.parent); assert.equal(X.debug().key,''); assert(!X.world(G.hs||{})); heard.length=0;
    console.log('hood view',map,'OK');
  }
})().catch(e=>{ console.error(e); process.exit(1); });
function near3(a,b,e,why){ assert(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<e,why+': '+a.map(v=>v.toFixed(2))+' vs '+b.map(v=>v.toFixed(2))); }
