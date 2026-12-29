'use strict';
// Two whole pages, a host and a guest, joined by a slow connection: node tests/guest.js path/to/three.js (r128).
// Checks that a guest's keys show at once on their own screen and that both screens agree a moment later.
// Time is simulated. The Chaos Jenga part needs Rapier. Each page is built like the one in tests/client.js.
const fs=require('fs'), vm=require('vm'), assert=require('assert').strict;
const THREE=require(process.argv[2]||'three'), noop=()=>{};
let RAPIER=null; try { RAPIER=require('@dimforge/rapier3d-compat'); } catch (e) { }
const TRIP=80;   // ms each way
let now=1000; const clock={now:()=>now}, line=[];
class Clock extends Date { constructor(...a){ if(a.length) super(...a); else super(1.7e12+now); } static now(){ return 1.7e12+now; } }

// The same interface as wsRoom in src/net.js. Everything arrives TRIP ms later.
const rooms=[];
function makeRoom(id){
  const all=new Map(), fns=new Set(); let mine={};
  const room={ id, kind:'server', connected:()=>true, ping:()=>TRIP*2,
    peers:()=>[{peer:id,isMe:true,sameTab:true,presence:mine,updatedAt:Clock.now()},...[...all].map(([k,v])=>({peer:k,isMe:false,sameTab:false,presence:v.presence,updatedAt:v.at}))],
    onPeers(fn){ fns.add(fn); return ()=>fns.delete(fn); },
    presence(p){
      const d={}; for(const k in p) if(JSON.stringify(p[k]??null)!==JSON.stringify(mine[k]??null)) d[k]=p[k]==null?null:JSON.parse(JSON.stringify(p[k]));
      mine={...mine,...d}; for(const k in mine) if(mine[k]===null) delete mine[k];
      if(Object.keys(d).length) line.push([now+TRIP,id,JSON.stringify(d)]); return Promise.resolve();
    },
    hear(from,d){ const pr={...(all.get(from)||{}).presence,...d}; for(const k in pr) if(pr[k]===null) delete pr[k]; all.set(from,{presence:Object.freeze(pr),at:Clock.now()}); for(const f of fns) f({change:{peer:from,p:d}}); } };
  rooms.push(room); return room;
}
function page(room){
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
}},document,console:{...console,error(e){throw e;}},performance:clock,Date:Clock,on:{},addEventListener(k,f){(win.on[k] ||= []).push(f);},
  navigator:{userAgent:'test'},btoa,atob,requestAnimationFrame:noop,setTimeout:noop,setInterval:noop,clearInterval:noop,clearTimeout:noop,
  matchMedia:()=>({matches:false}),innerWidth:1280,innerHeight:720,location:{protocol:'file:'}};
win.window=win; if(RAPIER) win.RAPIER=RAPIER;
const context=vm.createContext(win);
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const loaded=new Set();
for(const [,file] of html.matchAll(/<script src="(src\/[\w\/-]+\.js)/g)){
  assert(!loaded.has(file),'duplicate script '+file); loaded.add(file);
  let src=fs.readFileSync(require.resolve('../'+file),'utf8');
  if(file==='src/ui.js') src=src.replace('LM.G = G;', 'LM.test={firstRoundKeys,onState,charLook,gwc,enterRoom,netStep,frame,leave,pid,renderMenu,renderLobby,renderHud}; LM.G = G;');
  vm.runInContext(src,context,{filename:file});
  if(file==='src/net.js') win.LM.net.connect=()=>Promise.resolve(room);
}
return {win,...win.LM.test,LM:win.LM,G:win.LM.G,key(k,code){ for(const f of win.on[k]||[]) f({code,key:code,preventDefault:noop,target:{tagName:'BODY'}}); }};
}
const host=page(makeRoom('A')), guest=page(makeRoom('B')); let nextNet=0;
function run(ms,each){ for(const end=now+ms;now<end;){
  now+=1000/60;
  while(line.length && line[0][0]<=now){ const [,from,d]=line.shift(); for(const r of rooms) if(r.id!==from) r.hear(from,JSON.parse(d)); }
  if(now>=nextNet){ nextNet=now+50; host.netStep(); guest.netStep(); }
  host.frame(now); guest.frame(now); if(each) each();
} }
// Presses a key on the guest's page and times when each screen shows the guest moving.
function press(code,at){
  const a=at(guest), b=at(host), t=now, seen={};
  guest.key('keydown',code);
  run(600,()=>{ for(const [n,p,s] of [['guest',guest,a],['host',host,b]]){ const q=at(p); assert(q.every(Number.isFinite)); if(!seen[n] && Math.hypot(q[0]-s[0],q[2]-s[2])>.05) seen[n]=now-t; } });
  guest.key('keyup',code); run(900);
  const p=at(guest), q=at(host); return {...seen,off:Math.hypot(...p.map((v,i)=>v-q[i]))};
}
(async()=>{
  await new Promise(r=>setTimeout(r,20));   // both pages connect
  const enter=mode=>{ host.enterRoom('TEST',true,mode,false); host.netStep(); run(400); guest.enterRoom('TEST',false); run(700); assert.equal(guest.G.host,false); assert(guest.G.st,'the guest sees the match'); };
  // The two perspectives send the same walking inputs and render worker
  // positions even when there is no peer-to-peer position stream.
  {
    enter('dodge');
    const H=host.LM.H, hs=H.newState('dodge');
    H.tick(hs,host.G.ros,0); H.start(hs,host.G.ros);
    const h=H.pub(hs);
    h.motion={};
    for(const p of [host,guest]){
      const [x,z,yaw]=h.pl[p.pid].sp;
      h.motion[p.pid]={p:[x,0,z,yaw,0],ack:0,vy:0};
    }
    const send=()=>{for(const p of [host,guest])p.G.net.onPhysics({gc:'TEST',owner:host.pid,h:JSON.parse(JSON.stringify(h))});};
    const spawns={...h.motion};
    send();run(200);
    h.ph='play';
    send();
    for(const p of [host,guest])p.key('keydown','KeyW');
    run(200);
    for(const p of [host,guest]){
      const mine=p.G.net.peers()[0].presence;
      assert(!mine.p && mine.walk.some(frame=>Math.hypot(frame[3],frame[4])>.9));
      const other=p===host?guest:host;
      assert.deepEqual(Array.from(p.G.ros.get(other.pid).p),spawns[other.pid].p);
      p.key('keyup','KeyW');
      const ack=mine.walk.at(-1)[1],step=p.G.steps.find(e=>e.input[1]===ack);
      h.motion[p.pid]={p:[step.x,step.y,step.z,0,0],ack,vy:0};
    }
    send();
    for(const p of [host,guest])assert(p.G.steps.every(e=>e.input[1]>h.motion[p.pid].ack));
    guest.leave();host.leave();run(400);
    console.log('  Server walking: both pages predict, acknowledge and render remote positions');
  }
  // The page that owns an online lobby must become a predicting guest too.
  {
    const net=host.G.net, commands=[];
    net.physics=true;net.physicsCommand=cmd=>commands.push(cmd);
    enter('bomb');
    const click=a=>{
      const button={dataset:{a},closest:()=>button};
      for(const fn of host.win.document.on.click)fn({target:button});
    };
    click('start');
    assert.deepEqual(commands,['start']);
    assert.equal(host.G.hs.ph,'lobby','no parallel browser match');
    const H=host.LM.H, hs=H.newState('bomb');
    H.tick(hs,host.G.ros,0);H.start(hs,host.G.ros);
    const snapshot=()=>{
      for(const p of [host,guest])p.G.net.onPhysics({gc:'TEST',owner:host.pid,h:JSON.parse(JSON.stringify(H.pub(hs)))});
      run(200);
    };
    snapshot();
    assert(!host.G.host && !guest.G.host && !host.G.hs && !guest.G.hs);
    assert.equal(host.G.authority,host.pid);
    click('tolobby');assert.deepEqual(commands,['start','stop']);
    H.toLobby(hs);snapshot();
    assert(host.G.host && !guest.G.host && !host.G.authority);
    assert.equal(host.G.hs.ph,'lobby');
    net.physics=false;guest.leave();host.leave();run(400);
    console.log('  Server physics: creator and guest both use snapshots, lobby control restored');
  }
  const start=()=>{ const {H}=host.LM; H.start(host.G.hs,host.G.ros); run(300); host.G.hs.rem=0; run(500); assert.equal(guest.G.st.ph,'play'); };
  {
    enter('bomb'); Object.assign(host.G.hs.cfg.bomb,{list:2,game:host.LM.Bomb.GAME_KEYS.indexOf('dm')+1}); host.LM.H.setMap(host.G.hs,'bbyard'); start();
    const sim=host.G.hs._.bomb.m.sim, f=sim.man(guest.pid); sim.boxesOn=false; sim.spawn(f,[-3,5,0],0); sim.spawn(sim.man(host.pid),[8.4,-5,2.2],0); run(700);
    const at=p=>{ const m=p.LM.bomb.debug().shown.men.get(guest.pid); return [m.x,m.y,m.z]; };
    const r=press('KeyD',at); console.log(`  Bomb Brawl, ${TRIP*2} ms round trip: the guest's own screen moves after ${Math.round(r.guest)} ms, the host's after ${Math.round(r.host)} ms, then ${r.off.toFixed(2)} m apart`);
    assert(r.guest<=60,'own keys show at once: '+r.guest); assert(r.host>=TRIP); assert(r.off<.1);
    // a bomb in hand stays in the runner's hands on the runner's own screen, and flies off when thrown
    guest.key('keydown','KeyE'); run(60);
    const scene=()=>guest.LM.bomb.debug().shown;
    const mine=()=>scene().men.get(guest.pid);
    assert(scene().bombs.has(mine().hold) && !f.hold,'local bomb before host receipt');
    guest.key('keyup','KeyE'); run(300); guest.key('keydown','KeyA'); let far=0, held=0;
    run(500,()=>{ const s=guest.LM.bomb.debug().shown, m=s.men.get(guest.pid), b=s.bombs.get(m.hold); if(b){ const mesh=guest.LM.bomb.debug().bombs.get(m.hold); assert.equal(mesh.rotation.x,0); assert.equal(mesh.rotation.z,0); held++; far=Math.max(far,Math.hypot(b.x-m.x,b.z-m.z)); } });
    assert(held>20,'the bomb is held'); assert(far<.6,'and keeps up: '+far); guest.key('keyup','KeyA'); guest.key('keydown','KeyE'); run(60);
    assert(!mine().hold && f.hold && scene().bombs.get(f.hold.id).vy>0,'local throw before host receipt');
    guest.key('keyup','KeyE'); run(500);
    // Pick up a loose item before the host can reply. A competing host
    // pickup must then cancel our preview.
    sim.bombs.length=0;
    sim.spawn(f,[-3,5,0],0);
    const ball=sim.addThing('ball',-3,4.5,0);
    run(350);
    guest.key('keydown','KeyL');run(50);guest.key('keyup','KeyL');
    assert.equal(mine().hold,ball.id,'preview nearby item');
    assert(!f.hold);
    sim.take(sim.man(host.pid),ball);run(420);
    assert(!mine().hold && ball.held===sim.man(host.pid),'host resolves competing grabs');
    sim.letGo(sim.man(host.pid));sim.things.length=0;
    const box={id:sim.id++,type:'shield',x:-3,y:.36,z:4.05,vy:0,age:0};
    sim.boxes.push(box);run(400);
    assert(scene().boxes.has(box.id));
    guest.key('keydown','KeyW');run(180);guest.key('keyup','KeyW');
    assert(!scene().boxes.has(box.id) && mine().shield>0,'power-up responds before confirmation');
    run(500);assert(f.shield>0 && mine().shield>0);
    // knocked down: the page follows the host and comes back to its own keys afterwards
    sim.limp(f,.6); run(400); assert(guest.LM.bomb.debug().shown.men.get(guest.pid).rag); f.x=0; run(4500); if(!f.alive) run(4000);
    sim.bombs.length=0; sim.spawn(f,[-3,5,0],0); run(600); assert(press('KeyW',at).guest<=60);
    guest.leave(); host.leave(); run(400);
  }
  if(!RAPIER) console.log('  Chaos Jenga: skipped (install @dimforge/rapier3d-compat to run it)');
  else {
    await RAPIER.init();
    {
      for(const page of [host,guest]) page.LM.Brawl.engine.R=RAPIER;
      enter('brawl'); host.LM.H.setMap(host.G.hs,'ring'); start(); run(700);
      const ages=[];
      run(500,()=>{
        const age=host.LM.brawl.debug().shown.t-guest.LM.brawl.debug().shown.t;
        ages.push(age*1000);
      });
      const age=ages.reduce((a,b)=>a+b,0)/ages.length;
      assert(age<TRIP+65,'guest playback added too much delay: '+age);
      console.log('  Wobble Royale: mean guest pose age',Math.round(age),'ms');
      const at=p=>Array.from(p.LM.brawl.debug().shown.men.get(guest.pid).xf.slice(0,3));
      const r=press('KeyW',at);
      console.log('  Wobble Royale: guest',r.guest,'host',r.host,'settled difference',r.off);
      assert(r.guest<120 && r.guest<r.host,'guest moves before the round trip');
      assert(r.off<.18,'guest settles back onto host pose');
      const y=at(guest)[1];
      guest.key('keydown','Space');run(70);guest.key('keyup','Space');
      assert(at(guest)[1]>y+.1,'jump previews before host reply');
      run(1600);assert(Math.abs(at(guest)[1]-at(host)[1])<.15);
      guest.leave();host.leave();run(400);
    }
    enter('trash'); for(let i=0;i<20 && !(host.LM.Jenga.engine.R && guest.LM.Jenga.engine.R);i++){ run(50); await new Promise(r=>setTimeout(r,50)); }
    host.LM.H.setMap(host.G.hs,'jclassic'); start(); const boss=host.G.hs.pl[guest.pid].t==='boss';
    const at=p=>{ const s=p.LM.jenga.debug().shown, m=s.men.get(guest.pid); return boss?[s.car[0],s.car[1],0]:m.slice(0,3); };
    const r=press('KeyD',at); console.log(`  Chaos Jenga ${boss?'launcher':'survivor'}: the guest's own screen moves after ${Math.round(r.guest)} ms, the host's after ${Math.round(r.host)} ms, then ${r.off.toFixed(2)} m apart`);
    assert(r.guest<=60,'own keys show at once: '+r.guest); assert(r.off<.2);
    guest.leave(); host.leave();
  }
  console.log('guest: a guest\'s own keys show at once, and both screens agree');
})().catch(e=>{ console.error(e); process.exitCode=1; });
