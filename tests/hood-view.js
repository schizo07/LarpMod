'use strict';
// Worst Neighbours Ever on screen, in the real script order and without a browser: node tests/hood-view.js path/to/three.js (r128).
// The lobby street, all ten kinds of street, controls, every event with its banner and effects, gear in the hand, the
// crane, a guest fed only by snapshots, lots dropping away and the Motel. Needs Rapier, like tests/hood.js. Add a map
// key to run one map, and after it a part (streets, gear, guest, or 1/3 for a third of the events) to run parts side by side.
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
const only=process.argv[3]==='all'?'':process.argv[3], me=test.pid, part=process.argv[4]||'', does=k=>!part||part===k, slice=/^\d+\/\d+$/.test(part)?part.split('/').map(Number):null; let t=performance.now();
const step=(n=1)=>{ for(let i=0;i<n;i++){ const W=X.world(G.hs); if(W) W.at-=50; test.netStep(); test.frame(t+=50); } };
const play=(map,gm)=>{ H.setMap(G.hs,map); G.hs.cfg.hood.gm=gm; H.start(G.hs,G.ros); step(3); };
const calm=W=>{ W.next=1e9; for(const p of Object.values(G.hs.pl)) p.hp=100; };
(async()=>{
  for(const map of N.MAPS.filter(k=>!only||only===k)){
    // the lobby shows a quiet street, in the menu instead of Chaos Jenga
    test.enterRoom('SOLO',true,'hood',true); X.prepare(); for(let i=0;i<200 && !N.engine.R;i++) await wait(25);
    while(Object.keys(G.hs.bots).length<5) H.addBot(G.hs);
    H.setMap(G.hs,map); step(2);
    let d=X.debug(); const idle=N.layout('quiet',4,3); assert.equal(d.lots,idle.plots.length); assert.equal(d.blocks,N.baseBlocks(idle).length); assert.equal(d.shown.men.size,0);
    test.renderLobby(true); 
    // every kind of street: lots, houses, everybody on it, nothing broken
    if(does('streets')) for(let gm=1;gm<=N.GAMES.length;gm++){
      play(map,gm); assert.equal(G.st.map,map); assert.equal(G.st.ph,'pre'); assert.equal(G.st.hl.gm,N.GAMES[gm-1].k);
      d=X.debug(); const L=N.layoutOf(G.st.hl); assert.equal(d.lots,L.plots.length,N.GAMES[gm-1].k); assert.equal(d.blocks,N.baseBlocks(L).length); assert.equal(d.men,Object.keys(G.st.pl).length); finite(d.root);
      const role=X.role('v'); assert(role[0]===N.GAMES[gm-1].n && role[1].length>12,'the street and its rule are on the card');
      G.hs.rem=0; step(3); assert.equal(G.st.ph,'play'); finite(X.debug().root); H.toLobby(G.hs); step(1);
    }
    play(map,1); assert.equal(E.world().name,map); assert(win.LM.MAP_TITLES[map]);
    G.hs.rem=0; step(4); let W=X.world(G.hs), L=W.L; calm(W);
    const at=()=>X.debug().shown.men.get(me).slice(0,3), a=at(); G.me.yaw=a[2]<W.sim.plots[W.sim.men.get(me).at].pose.z?Math.PI:0;
    IN.keys.KeyW=true; step(5); IN.keys={}; step(2); const b=at(); assert(Math.hypot(a[0]-b[0],a[2]-b[2])>.4,'W walks');
    test.renderHud(true); assert(select('#top').innerHTML.includes('neighbours left')); assert(select('#top').innerHTML.includes('Quiet Street')); assert(select('#stats').innerHTML.includes('lot')); assert(select('#stats').innerHTML.includes('100 HP'));
    // ordinary clicks have no combat effect
    const other=[...W.sim.men.values()].find(m=>m.id!==me), mine=W.sim.men.get(me), home=()=>{ const q=W.sim.plots[0]; W.sim.place(mine,N.fromPlot(q.pose,3.9,.05,3.9)); step(2); };
    home(); { const p=W.sim.feet(mine); W.sim.place(other,[p[0],p[1],p[2]-1.3]); } G.me.yaw=0; heard.length=0;
    IN.fire=true; IN.edge.a=true; step(1); IN.fire=false; step(1); assert(!heard.some(k=>k==='shove'||k==='wn_bat'),'no shove action'); assert(!X.aiming(G.st,me));
    assert(!select('#top').innerHTML.includes('class="tm"'),'no neighbourhood clock');
    X.kit.give(W,mine,'bat');mine.n=2;X.kit.give(W,mine,'grapple');step(2);
    assert.equal(mine.it,'grapple');
    IN.pick=0;step(3);assert.equal(mine.it,'bat','select first slot');
    assert.equal(mine.n,2,'charges preserved');
    IN.pick=1;step(3);assert.equal(mine.it,'grapple','select second slot');
    // gear in the hand: drawn, named in the HUD, used with a click
    if(does('gear')) for(const k in N.ITEMS){
      { const p=W.sim.feet(mine); mine.yaw=0; other.shield=0; W.sim.place(other,[p[0],p[1],p[2]-1.6]); G.me.yaw=0; G.me.pitch=k==='phone'||k==='grapple'?-.6:0; }
      X.kit.give(W,mine,k); mine.cool=0; G.hs.pl[me].hp=50; step(2); d=X.debug(); assert(d.views.get(me).item && d.views.get(me).item.length,k+' is held'); finite(d.root);
      test.renderHud(true); assert(select('#stats').innerHTML.includes(N.ITEMS[k].n.replace(/&/g,'&amp;')),k+' in the HUD'); assert.equal(X.aiming(G.st,me),!!N.ITEMS[k].aim);
      if(N.ITEMS[k].use){ assert(X.buttons(me,G.st,true)[0],k+' has a touch label'); heard.length=0; IN.fire=true; IN.edge.a=true; step(3); IN.fire=false; step(4); assert(heard.length,k+' is heard'); finite(X.debug().root); }
      calm(W); if(G.st.pl[me].al===1) home();
    }
    // every event: a banner of its own, its effects on screen, and gone afterwards
    G.me.pitch=0; let seen=0; const missed=[], keys=Object.keys(N.EVENTS).filter((k,i)=>slice?i%slice[1]===slice[0]-1:!part||part.split(',').includes(k));
    for(const k of keys){
      if(G.hs.ph!=='play' || G.st.pl[me].al!==1 || Object.values(G.hs.pl).filter(p=>p.al===1).length<4 || W.sim.plots.filter(q=>q.st===0).length<5){ H.toLobby(G.hs); step(1); play(map,1); G.hs.rem=0; step(4); W=X.world(G.hs); L=W.L; }
      calm(W); W.clock=0; // Keep the scripted event showcase clear of the automatic finale.
      if(k==='tide') continue;
      heard.length=0; if(k==='prefab') for(const b of W.sim.blocks.values()) if(b.plot===0) b.body.setTranslation({x:60,y:20,z:60},true);
      const e=X.startEvent(W,k); if(!e){ missed.push(k); continue; } seen++;
      step(2); d=X.debug(); if(!N.EVENTS[k].quiet) assert(d.rows.length && d.rows[0].el.className.startsWith('hood-row'),k+' has a banner'); if(!N.EVENTS[k].quiet) assert(heard.some(n=>/^wn_(siren|good|you|notice)$/.test(n)),k+' is announced');
      if(['hoa','drone','twister','tornado','nuke','strike','king','permit','dark'].includes(k)){ const o={hoa:'drone',drone:'guard',tornado:'twister',nuke:'nuke',strike:'sat',king:'crown'}[k]; if(o) assert(d.fx[o].visible,k+' is on screen'); }
      test.renderHud(true); X.hint(G.st.pl[me],me,G.st);
      for(let i=0;i<6;i++){ calm(W); if(e.D.warn>3 && !e.done) e.t0-=2; step(10); finite(X.debug().root); if(G.st.ph!=='play') break; }
      if(W.ev.includes(e)){ e.t1=W.sim.t; step(3); }
      d=X.debug(); if(!W.ev.some(x=>x.k===k)) for(const o of {hoa:['drone','beam'],tornado:['twister'],nuke:['nuke'],feud:['rope'],king:['crown']}[k]||[]) assert(!d.fx[o].visible,k+' goes away');
    }
    assert(missed.length<4,'did not start: '+missed);
    if(!does('guest')){ test.leave(); console.log('hood view',map,part,'OK',seen,'events'); continue; }
    // the demolition permit: you go up the crane, aim and fire
    H.toLobby(G.hs); step(1); play(map,1); G.hs.rem=0; step(4); W=X.world(G.hs); L=W.L; calm(W);
    let pm; for(let i=0;i<80;i++){ pm=X.startEvent(W,'permit'); if(pm && (W.crane && W.crane.id===me)) break; if(pm){ pm.t1=0; step(2); } }
    assert(W.crane && W.crane.id===me,'your turn on the crane'); step(3); assert(X.crane(G.st,me),'on the crane'); near3(E.camera.position.toArray(),L.crane.eye,.3,'camera in the cab');
    assert(X.debug().fx.ring.visible,'the aiming mark'); test.renderHud(true); assert(select('#stats').innerHTML.includes('Crane'));
    const n=W.crane.shots; G.me.pitch=-.5; G.me.yaw=0; W.crane.cool=0; IN.fire=true; IN.edge.a=true; step(1); IN.fire=false; step(2); assert.equal(W.crane.shots,n-1,'one shot'); assert(heard.includes('wn_crane'),'launch heard');
    pm.t1=W.sim.t; step(3); assert(!X.crane(G.st,me)); assert(W.sim.men.has(me),'back down');
    // a guest sees the same street from the snapshots alone, with lots that have moved
    W.sim.alter(1,{sf:'ice'}); W.sim.key_(1,'y',3,0,.2); W.sim.key_(2,'ax',.3,0,.2); calm(W); step(20);
    const wire=[]; for(let i=0;i<6;i++){ step(1); wire.push(JSON.parse(JSON.stringify(H.pub(G.hs)))); }
    const id=Object.keys(G.st.pl).find(k=>k!==me && G.st.pl[k].al===1)||me, cx=(s,extra)=>Object.assign({G,s,id,dt:.016,host:false,hs:null,rem:30,inPlay:true,touch:false,color:()=>0xffffff,name:()=>'x',look:()=>({key:'n',color:0xffffff,opts:{}}),say:noop,toast:noop,feed:noop,mark:noop,vote:noop},extra);
    const truth=W.sim.list(), pose=W.sim.plots.map(q=>[q.pose.x,q.pose.y,q.pose.z]); let off=0;
    X.close(); for(const s of wire){ X.frame(cx(s)); await wait(50); } X.frame(cx(wire[5])); await wait(120); X.frame(cx(wire[5]));
    d=X.debug(); assert.equal(d.shown.blocks.size,truth.length); assert(d.snaps>=5); assert.equal(d.shown.lots[1].sf,'ice');
    d.shown.poses.forEach((o,i)=>{ if(W.sim.plots[i].st<2) near3([o.x,o.y,o.z],pose[i],.25,'lot '+i); });
    for(const k of truth){ const q=d.shown.blocks.get(k[0]); assert(q,'block '+k[0]); off=Math.max(off,Math.hypot(q[2]-k[2],q[3]-k[3],q[4]-k[4])); }
    assert(off<.6,'guest houses off by '+off.toFixed(2)); assert.equal(d.men,Object.keys(wire[5].pl).filter(k=>wire[5].pl[k].on!==0).length); finite(d.root);
    assert(d.own,'the guest walks ahead of the host');
    // the guest's own neighbour, walked ahead of the host on a lot that is rising and shrinking, is where the host has it
    { const o=W.sim.men.get(id), think=N.think; W.feeds.set(id,X.blankFeed()); N.think=(hs,w,who,m,K)=>who===id?X.read(w.feeds.get(id)):think(hs,w,who,m,K); const q=W.sim.plots[4]; W.sim.place(o,N.fromPlot(q.pose,0,.05,q.P.face*3.1)); W.sim.key_(4,'y',5,0,3); W.sim.key_(4,'h',4,0,3); X.close(); let far=0;
      for(let i=0;i<30;i++){ X.feed(W.feeds.get(id),X.packInput(Object.assign(N.blank(),{mx:i%10<5?.4:-.4}),[0,0,0])); calm(W); step(1); const s=JSON.parse(JSON.stringify(H.pub(G.hs))); X.frame(cx(s)); await wait(45); X.frame(cx(s)); const m=X.debug().shown&&X.debug().shown.men.get(id), p=W.sim.feet(o); if(i>10&&m) far=Math.max(far,Math.hypot(m[0]-p[0],m[1]-p[1],m[2]-p[2])); }
      assert(W.sim.plots[4].pose.y>1,'the lot rose'); assert(far<1.1,'the guest is '+far.toFixed(2)+' m off on a rising lot'); N.think=think; }
    X.camera(cx(wire[5],{wheel:0}),[0,0,0]); assert(E.camera.position.toArray().every(Number.isFinite));
    X.close(); step(2);
    // a lot drops away, shaking first
    const under=W.sim.men.get(me).at, pi=W.sim.plots.find(q=>q.st===0 && q.i!==under).i; W.sim.warn(pi); step(2); assert.equal(X.debug().shown.lots[pi].st,1); W.sim.drop(pi,.4); step(20); assert(X.debug().shown.lots[pi].st>=2);
    // fall, wait at the Motel, watch somebody
    calm(W); W.sim.place(W.sim.men.get(me),[L.hx+9,3,0]); step(90); assert.equal(G.st.pl[me].al,0); assert(X.island(me),'at the Motel');
    if(G.st.ph==='play'){ IN.edge.a=true; step(1); assert(G.specId && G.specId!==me); test.renderHud(true); assert(select('#spec').innerHTML.includes('Watching')); IN.edge.b=true; step(1); assert.equal(G.specId,''); }
    G.board=true; step(1); G.board=false; IN.touch=true; step(3); IN.touch=false;
    // the end of the round
    G.hs.cfg.hood.gm=0; G.hs.rem=0; step(4); assert.equal(G.st.ph,'end'); assert(G.msg.big && G.msg.big.length>3,'the result');
    // and the vote for the next street
    assert.equal(G.st.hv.o.length,4); const want=G.st.hv.o[1]; IN.pick=1; step(3); IN.pick=-1; assert.equal(G.jv,want,'a number key votes'); assert.equal(G.st.hv.n[want],1,'the vote is counted');
    G.hs.rem=0; step(4); assert.equal(G.st.hl.gm,want,'the vote decides the street'); step(3); assert(!G.jv,'the vote is spent');
    const root=X.debug().root; test.leave(); assert(!root.parent); assert.equal(X.debug().key,''); assert(!X.world(G.hs||{})); heard.length=0;
    console.log('hood view',map,'OK',seen,'events');
  }
})().catch(e=>{ console.error(e); process.exit(1); });
function near3(a,b,e,why){ assert(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<e,why+': '+a.map(v=>v.toFixed(2))+' vs '+b.map(v=>v.toFixed(2))); }
