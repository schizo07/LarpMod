'use strict';
// Run with node tests/client.js path/to/three.js, using the r128 build. Add a mode key to check only that mode.
// Exercise the real script order, lobby, player views, controls and HUD without a browser.
const fs=require('fs'), vm=require('vm'), assert=require('assert').strict;
const THREE=require(process.argv[2]||'three'), noop=()=>{};
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}), createLinearGradient:()=>({addColorStop:noop})},
  {get:(obj,k)=>obj[k]||noop});
const dom=new Map();
function element() {return {style:{setProperty:noop},classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},dataset:{},value:'',
  get firstChild(){return this.first ||= element();}, get firstElementChild(){return this.firstChild;}, get lastChild(){return this.last ||= element();},
  children:[],textContent:'',on:{},getContext:()=>ctx,
  addEventListener(k,f){(this.on[k] ||= []).push(f);},contains:()=>false,closest:()=>null,getBoundingClientRect:()=>({left:440,top:160,width:400,height:400}),remove:noop,setAttribute:noop,appendChild:noop,append:noop,insertBefore:noop,querySelector:select,querySelectorAll:()=>[]};}
function select(k){if(!dom.has(k)) dom.set(k,element());return dom.get(k);}
const document={...element(),head:element(),querySelectorAll:k=>k==='.tb'?['a','b','c'].map(t=>Object.assign(select('#tb-'+t),{dataset:{t}})):[],exitPointerLock(){this.pointerLockElement=null;},createElement:element,body:element(),documentElement:element(),getElementById:select};
const win={THREE:{...THREE,WebGLRenderer:class {
  constructor(){this.shadowMap={};}
  setPixelRatio(){} setSize(){} render(){}
}},document,console:{...console,error(e){throw e;}},performance,on:{},addEventListener(k,f){(win.on[k] ||= []).push(f);},
  navigator:{userAgent:'test'},requestAnimationFrame:noop,setTimeout:noop,setInterval:noop,clearInterval:noop,clearTimeout:noop,
  matchMedia:()=>({matches:false}),innerWidth:1280,innerHeight:720,location:{protocol:'file:'}};
win.window=win;
const context=vm.createContext(win);
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const loaded=new Set();
for(const [,file] of html.matchAll(/<script src="(src\/[\w\/-]+\.js)/g)){
  assert(!loaded.has(file),'duplicate script '+file); loaded.add(file);
  let src=fs.readFileSync(require.resolve('../'+file),'utf8');
  if(file==='src/ui.js') src=src.replace('LM.G = G;', 'LM.test={charLook,gwc,enterRoom,netStep,frame,leave,pid,renderMenu,renderLobby,renderHud}; LM.G = G;');
  vm.runInContext(src,context,{filename:file});
}
const {test,G,H,E,IN,sfx}=win.LM;
// Neither secret roles nor player identity can leak into the wardrobe.
for(let sk=0;sk<win.LM.GW.SHIRTS;sk++){
  const npc=test.gwc.look(sk);
  const hider=test.charLook({id:'hx',cl:2},{t:'h',sk},{mode:'gw'});
  assert.equal(hider.color,npc.color);
  assert.deepEqual(hider.opts,npc.opts);
}
for(let cn=0;cn<12;cn++){
  const look=(id,cl,role)=>test.charLook({id,cl},{cn,...role},{mode:'mur'});
  const hidden=look('aa',0,{t:'m',hidden:1,gn:0});
  assert.deepEqual(hidden,look('zz',3,{t:'i',gn:0}));
  assert.deepEqual(hidden,look('bb',7,{t:'i',gn:1}));
}
assert(test.charLook({id:'aa',cl:2},{t:'h'},{mode:'ph'}).opts.armor);
let t=performance.now();
const only=process.argv[3], want=k=>!only||only===k;
for(const mode of ['gw','bomb','slash','ph','mur','dr','dodge','trash','snow','brawl'].filter(want)){
  test.enterRoom('SOLO',true,mode,true);
  test.netStep();
  if(mode==='snow') H.setMap(G.hs,'station');
  H.start(G.hs,G.ros); test.netStep();
  test.frame(t+=50);
  G.hs.rem=0;
  for(let i=0;i<5;i++){test.netStep();test.frame(t+=50);}
  assert.equal(G.st.mode,mode); assert.equal(G.st.ph,'play');
  if(mode==='gw'){
    assert(E.world().def.gw,'the selected town must have authored tasks');
    assert(G.st.odds[test.pid]>0);
    // Exercise the spectator camera and HUD without ending the whole round.
    G.st.pl[test.pid].al=0;
    test.frame(t+=50);
    assert(G.gwGhost,'a spectator gets free flight');
  }
  G.menu=true; test.renderMenu(); G.menu=false; test.renderMenu();
  if(mode==='snow'){
    const {snow}=win.LM, world=E.world(), s=G.st;
    const lifts=E.scene.children.filter(o=>o.name==='Snow lift');
    assert.equal(lifts.length,2);
    const targets=world.solid.length;
    for(const [elapsed,y] of [[-.1,.12],[1.25,2.26],[3,4.4],[6.75,2.26],[8.1,.12]]){
      s.lifts=[elapsed<0?-1:0,-1];
      snow.frame({s,me:s.pl[test.pid],m:G.me,id:test.pid,slot:0,views:new Map(),dt:.016,
        rem:s.cfg.snow.time-Math.max(0,elapsed),age:0,alive:true,say:noop,snd:{at:noop,play:noop}});
      assert(Math.abs(lifts[0].position.y-y)<1e-6);
      assert.equal(lifts[1].position.y,.12);
      assert.equal(world.solid.length,targets);
      for(const [i,g] of lifts.entries()){
        assert.equal(g.position.y,world.snowLifts[i].c.maxy);
        assert.equal(g.userData.knob.material.color.getHex(),world.snowLifts[i].busy?0x35d07a:0xff3b30);
        assert(world.solid.includes(g.userData.deck));
        assert.equal(g.userData.trim.parent,g);
      }
    }
    snow.clear();
    assert.equal(world.solid.length,targets-2);
    for(const g of lifts)assert(!g.parent&&!world.solid.includes(g.userData.deck));
  }
  console.log(mode,E.world().name,'frame OK');
  test.leave();
}

// ---------- Slasher: spotted cue, generator sounds and smoke ----------
if(want('slash')) {
  const {play,at,machines}=sfx, fx=E.fx; let cues=[], loops=[], seen=[];
  sfx.play=n=>{cues.push(n);}; sfx.at=(n,...a)=>{cues.push(n+'@'+a.slice(0,3).map(v=>+v.toFixed(1)));};
  sfx.machines=l=>{loops=l.map(m=>m.name);}; E.fx=(k,...a)=>{seen.push(k); fx(k,...a);};
  const count=n=>cues.filter(c=>c.split('@')[0]===n).length, puffs=()=>seen.filter(k=>k==='exhaust').length;
  const step=(n=1)=>{for(let i=0;i<n;i++){test.netStep();test.frame(t+=50);}};
  const begin=()=>{ // this page is the survivor; the bots stay put
    test.enterRoom('SOLO',true,'slash',true); test.netStep(); H.start(G.hs,G.ros); G.hs.rem=0; step(2);
    if(G.hs.pl[test.pid].t==='k'){const s=Object.keys(G.hs.pl).find(id=>id!==test.pid); G.hs.pl[test.pid].t='s'; G.hs.pl[s].t='k';}
    for(const id of Object.keys(G.hs.bots)) if(G.hs.pl[id].t==='s') G.hs.pl[id].al=0;
    const k=Object.keys(G.hs.bots).find(id=>G.hs.pl[id].t==='k'); G.hs.pl[k].stun=1e6; G.hs._.spc[test.pid]=1e6;
    return k;
  };
  const stand=i=>{const f=G.hs.fz[i]; Object.assign(G.me,{x:f.x+1,z:f.z,y:f.y,vy:0}); return f;};
  const killer=begin();
  let f=stand(0); step(3); cues=[]; seen=[];
  assert.deepEqual([...loops],[],'an idle generator is silent');

  const tell=(...e)=>{G.hs.ev.push([++G.hs.evn,...e]);};
  tell('sp',test.pid,killer); step(); assert.equal(count('seen'),1); assert.equal(count('spotted'),0,'the old cue is gone from spotting');
  tell('shown',test.pid); step(); assert.equal(count('spotted'),1,'Surge keeps its own cue'); cues=[];

  const task=(i,wait=30)=>{G.hs.pl[test.pid].task=['repair',i,G.hs.rem-wait,.5,wait];};
  task(0); step(10);
  assert.deepEqual(cues.filter(c=>c.startsWith('gen_')),['gen_start@'+[f.x,f.y+.8,f.z].map(v=>+v.toFixed(1))],'one cue, at the machine');
  assert.deepEqual([...loops],['gen_whir']);
  // the next check gives the player a new task: still the same repair
  task(0); step(3); assert.equal(count('gen_start'),1);
  // walking off, then coming back
  delete G.hs.pl[test.pid].task; step(3); assert.deepEqual([...loops],[]); assert.equal(puffs(),0);
  task(0); step(3); assert.equal(count('gen_start'),2);
  // a missed check: electrical failure, sparks and smoke, and the motor stops
  cues=[]; G.hs.pl[test.pid].task=['repair',0,G.hs.rem+H.repairDial.seconds+1,.5,0]; step(3);
  assert.equal(count('gen_fault'),1); assert.equal(seen.filter(k=>k==='fault').length,1); assert.deepEqual([...loops],[]);
  assert.ok(!count('install')&&!count('thud')&&!count('ui_error'),'nothing but the arc');
  // finished: it catches, keeps running after the player leaves, and smokes
  cues=[]; f.progress=H.genWork; task(0); step(2);
  assert.equal(f.in,1); assert.equal(count('gen_catch'),1); assert.deepEqual([...loops],['gen_run']);
  seen=[]; step(40); assert.equal(count('gen_catch'),1); assert.ok(puffs()>=6&&puffs()<=16,'steady exhaust '+puffs());
  Object.assign(G.me,{x:f.x>0?-50:50,z:f.z>0?-50:50,y:0}); step(4); seen=[]; step(20); assert.equal(puffs(),0,'no smoke out of sight');
  assert.deepEqual([...loops],['gen_run'],'the engine decides what is in earshot');
  // two machines at once
  stand(1); cues=[]; task(1); step(3); assert.deepEqual([...loops].sort(),['gen_run','gen_whir']); assert.equal(count('gen_start'),1);
  // a page that joins now hears what is running, without cues for things that already happened
  const keep=JSON.parse(JSON.stringify(G.hs)); test.leave(); step(); assert.deepEqual([...loops],[],'leaving is silent');
  test.enterRoom('SOLO',true,'slash',true); cues=[]; G.hs=H.fix(keep); G.evSeen=-1; G.myRd=keep.rd; stand(1); step(2);
  assert.deepEqual([...loops].sort(),['gen_run','gen_whir']); assert.equal(cues.filter(c=>c.startsWith('gen_')).length,0,'late join '+cues);
  // a new round starts quiet
  H.start(G.hs,G.ros); step(2); assert.deepEqual([...loops],[]);
  H.toLobby(G.hs); step(2); assert.deepEqual([...loops],[]);
  test.leave(); Object.assign(sfx,{play,at,machines}); E.fx=fx;
  console.log('Slasher spotting and generator feedback OK');
}

// ---------- Dodgeball: E or Take pie picks up, click or Throw throws ----------
if(want('dodge')) {
  const canvas=select('#c'), send=(el,k,e={})=>{for(const f of el.on[k]||[]) f({preventDefault:noop,stopPropagation:noop,changedTouches:[],...e});};
  const tap=code=>{send(win,'keydown',{code,key:code}); step(); send(win,'keyup',{code,key:code});};
  const click=(button=0)=>{send(canvas,'mousedown',{button}); step(); send(win,'mouseup',{button});};
  const step=(n=1)=>{for(let i=0;i<n;i++){test.netStep();test.frame(t+=50);}};
  const sent=f=>{const n=G.act.n; f(); return [...G.act.l.filter(a=>a[0]>n).map(a=>a[1])];};
  const {play}=sfx; sfx.play=noop;
  for(const touch of [false,true]) {
    // One idle opponent, so nothing ends the round early.
    test.enterRoom('SOLO',true,'dodge',true); test.netStep(); H.start(G.hs,G.ros); step(); G.hs.rem=0; step(2);
    G.hs.bots={};
    const me=()=>G.hs.pl[test.pid], team=me().t;
    const foe=Object.keys(G.hs.pl).find(id=>G.hs.pl[id].t!==team);
    const roster={pid:foe,name:'Foe',cl:3,p:[7.5,0,team==='red'?-3:3,0,0],a:{s:'x',n:0,l:[]}};
    G.hs.bots[foe]={nm:'Foe',cl:3,x:roster.p[0],y:0,z:roster.p[2],yaw:0,m:'',r:0,vy:0};
    const calm=()=>{G.hs._.ai[foe]={shop:[roster.p[0],roster.p[2]],grab:1e9};}; calm();
    document.pointerLockElement=canvas; IN.touch=touch; document.body.classList.contains=()=>touch;
    const [tx,tz,,td]=E.world().def.pieTables.find(q=>q[4]===team), hint=()=>{test.renderHud(true); return select('#hint').textContent;};
    const dim={}; for(const k of ['a','c']) select('#tb-'+k).classList.toggle=(n,v)=>{if(n==='unavailable') dim[k]=v;};
    const buttons=()=>{test.renderHud(true); return ['a','b','c'].map(k=>select('#tb-'+k).textContent+(k in dim?dim[k]?' off':' on':''));}, stats=()=>{test.renderHud(true); return select('#stats').innerHTML;};
    const away=()=>{Object.assign(G.me,{x:0,z:Math.sign(tz)*5,y:0,vy:0,useCd:0,yaw:team==='red'?0:Math.PI,pitch:1.2}); calm(); step(4);};
    const atTable=()=>{Object.assign(G.me,{x:tx,z:tz-Math.sign(tz)*(td/2+.5),y:0,vy:0,useCd:0}); calm(); step(4);};
    const press=k=>{const e={changedTouches:[{identifier:7,clientX:900,clientY:500}]}, b=select('#tb-'+k); send(b,'touchstart',e); step(); send(b,'touchend',e);};
    const pickup=touch?()=>press('c'):()=>tap('KeyE');
    const toss=touch?()=>press('a'):()=>click();
    assert.equal(G.st.ph,'play');
    away();
    assert.equal(me().pie,0); assert.equal(hint(),''); assert.match(stats(),/No pie/);
    assert.deepEqual(sent(pickup),[],'nothing to take out here');
    assert.deepEqual(sent(toss),[],'nothing to throw');
    if(touch) assert.deepEqual(buttons(),['Throw off','','Take pie off']);
    atTable();
    assert.match(hint(),touch?/^Tap Take pie$/:/^E · Take a pie$/);
    if(touch) assert.deepEqual(buttons(),['Throw off','','Take pie on']);
    assert.deepEqual(sent(toss),[],'throwing never picks one up'); step(5);
    assert.deepEqual(sent(pickup),['take']); step(5);
    assert.equal(me().pie,1); assert.equal(G.st.pl[test.pid].pie,1);
    assert.equal(hint(),''); assert.match(stats(),/Pie in hand/);
    if(touch) assert.deepEqual(buttons(),['Throw on','','Take pie off']);
    assert.deepEqual(sent(pickup),[],'one at a time and picking up never throws'); assert.equal(me().pie,1);
    away();
    if(!touch) assert.deepEqual(sent(()=>{tap('KeyF'); click(2);}),[],'F and right click do nothing now');
    assert.deepEqual(sent(toss),['pie']); assert.equal(me().pie,0); assert.equal(G.hs.pies.length,1);
    G.hs.rem=1e3; const until=G.hs.rem-8; while(G.hs.rem>until && G.hs.ph==='play') {calm(); step();}
    assert.equal(G.hs.ph,'play'); assert.equal(me().pie,0,'the hand stays empty'); assert.equal(G.hs.pies.length,0);
    atTable(); assert.deepEqual(sent(pickup),['take']); assert.equal(me().pie,1,'back for another');
    // Bots show the pie they carry.
    G.hs.pl[foe].pie=1; G.hs._.ai[foe]={fire:1e9,move:1e9,x:roster.p[0],z:roster.p[2]}; step(3);
    let shown=0; E.scene.traverse(o=>{if(o.scale.x===.8 && o.children.length===4 && o.visible) shown++;}); assert.equal(shown,1,'carried pie');
    test.leave();
  }
  IN.touch=false; document.body.classList.contains=()=>false; sfx.play=play;
  console.log('Dodgeball pickup and throw controls OK');
}

// ---------- Prop Hunt controls ----------
if(want('ph')) {
  const canvas=select('#c'), send=(el,k,e={})=>{for(const f of el.on[k]||[]) f({preventDefault:noop,stopPropagation:noop,changedTouches:[],...e});};
  const down=()=>send(canvas,'mousedown',{button:0}), up=()=>send(win,'mouseup',{button:0});
  const key=(k,code)=>send(win,k,{code,key:code});
  let heard=[]; sfx.play=n=>{heard.push(n);};
  const cues=()=>heard.filter(n=>/reload|shell|pump/.test(n)).join(' ');
  const run=(seconds,step=.05)=>{for(let i=Math.round(seconds/step);i>0;i--) test.frame(t+=step*1000);};
  const enter=role=>{
    test.enterRoom('SOLO',true,'ph',true); test.netStep(); H.start(G.hs,G.ros); test.netStep(); G.hs.rem=0; test.netStep(); test.netStep();
    assert.equal(G.st.ph,'play'); G.st.pl[test.pid].t=role; G.st.pl[test.pid].al=1; document.pointerLockElement=canvas; run(.5); heard=[];
  };
  const arm=(w,ammo)=>{const m=G.me; m.w=w; m.ammo=ammo; m.reload=m.cue=m.cool=0; IN.fire=false; IN.tap=0; heard=[];};
  const shots=f=>{const n=G.act.n; f(); return G.act.n-n;};
  enter('h');
  for(const [w,name] of [[0,'rifle'],[1,'SMG'],[2,'shotgun']]) {
    const mag=[30,45,6][w];
    arm(w,mag); assert.equal(shots(()=>{down();up();run(1);}),1,name+' click shorter than a frame');
    for(const held of [.05,.1,.15,.2]) for(const step of [.01,.05]) { arm(w,mag); assert.equal(shots(()=>{down();run(held,step);up();run(1);}),1,name+' '+held+' s click at '+step); }
    // the browser stalls and the button-up is delivered late: a stall counts as one short frame
    arm(w,mag); assert.equal(shots(()=>{down();test.frame(t+=900);test.frame(t+=400);up();run(1);}),1,name+' click across a stall');
    arm(w,mag); assert.equal(shots(()=>{for(let i=0;i<3;i++){down();run(.05);up();run(1);}}),3,name+' three clicks');
    arm(w,mag); const n=shots(()=>{down();run(1);up();run(1);});
    assert(w===2?n===1:n>=6,name+' held for a second fired '+n);
  }
  arm(1,45); assert.equal(shots(()=>{G.me.cool=.05;down();up();run(1);}),1,'a click just before the gun is ready still fires');
  arm(2,6); assert.equal(shots(()=>{key('keydown','KeyE');run(.2);key('keyup','KeyE');}),0,'E does not shoot');
  // touch: the button and a cancelled press
  const A=select('#tb-a'), touch={changedTouches:[{identifier:7,clientX:900,clientY:500}]};
  for(const held of [0,.15]) { arm(1,45); assert.equal(shots(()=>{send(A,'touchstart',touch);run(held);send(A,'touchend',touch);run(1);}),1,'touch tap'); }
  arm(1,45); assert(shots(()=>{send(A,'touchstart',touch);run(1);send(A,'touchend',touch);run(1);})>6,'touch hold');
  arm(1,45); assert.equal(shots(()=>{send(A,'touchstart',touch);send(A,'touchcancel',touch);run(1);}),0,'cancelled touch');

  // shotgun: one sound per missing shell, then one pump
  const reload=()=>{key('keydown','KeyR');key('keyup','KeyR');};
  for(const missing of [1,2,3,6]) {
    arm(2,6-missing); reload(); run(missing*.32+.6,.01);
    assert.equal(cues(),'shell '.repeat(missing)+'pump'); assert.equal(G.me.ammo,6); assert(G.me.reload<=0);
  }
  arm(2,2); reload(); run(.7,.01); assert.equal(cues(),'shell shell'); assert.equal(G.me.ammo,4,'each sound is one shell in the gun');
  key('keydown','Digit1'); key('keyup','Digit1'); run(3); assert.equal(cues(),'shell shell','switching stops the reload'); assert.equal(G.me.ammoW[2],4);
  arm(2,0); down(); up(); run(.4,.01); G.st.pl[test.pid].al=0; run(3); G.st.pl[test.pid].al=1; run(3); assert.equal(cues(),'shell','death stops the reload');
  arm(2,0); reload(); run(.4,.01); G.myRd=-1; test.netStep(); G.st.pl[test.pid].t='h'; run(3); assert.equal(cues(),'shell','a new round stops the reload');
  arm(0,0); down(); up(); run(.1); key('keydown','Digit2'); key('keyup','Digit2'); run(3); assert.equal(cues(),'','the rifle reload cue goes with the rifle');
  arm(1,3); reload(); run(3); assert.equal(cues(),'smg_reload'); assert.equal(G.me.ammo,45);
  test.leave();

  // taunt wheel
  const n=sfx.TAUNT_NAMES.length;
  assert.equal(n,15); assert.equal(G.wheelAt(10,10,n),-1);
  const spot=i=>[Math.sin(i*2*Math.PI/n)*140,-Math.cos(i*2*Math.PI/n)*140];
  for(let i=0;i<n;i++) assert.equal(G.wheelAt(...spot(i),n),i);
  document.body.classList.contains=()=>false; IN.touch=false;
  enter('p');
  const played=f=>{const from=G.act.n; f(); return [...G.act.l.filter(a=>a[0]>from && a[1]==='u').map(a=>a[2])];};
  const steer=([x,y])=>{for(let k=0;k<4;k++) send(win,'mousemove',{movementX:x/3.6,movementY:y/3.6});};
  run(.3); const yaw=G.me.yaw;
  for(let i=0;i<n;i++) {
    G.me.tauntCd=0;
    assert.deepEqual(played(()=>{key('keydown','KeyG'); assert(G.tauntMenu); steer(spot(i)); key('keyup','KeyG');}),[i],'hold, point and release');
    assert(!G.tauntMenu); assert(G.me.tauntCd>3.9); run(.05);
  }
  assert.equal(G.me.yaw,yaw,'the camera stays put while the wheel is open'); assert.equal(document.pointerLockElement,canvas,'the mouse stays grabbed');
  // a tap leaves it open for a click; during the cooldown it says no and stays open
  assert.deepEqual(played(()=>{key('keydown','KeyG');key('keyup','KeyG');steer(spot(4));down();up();run(.05);}),[]); assert(G.tauntMenu);
  const shape=G.me.m; G.me.tauntCd=0;
  assert.deepEqual(played(()=>{down();up();run(.05);}),[4]); assert(!G.tauntMenu); assert.equal(G.me.m,shape,'the click does not reach the game');
  G.me.tauntCd=0; key('keydown','KeyG'); key('keyup','KeyG'); send(canvas,'mousedown',{button:2}); assert(!G.tauntMenu,'right click closes');
  key('keydown','KeyG'); key('keyup','KeyG'); assert.equal(played(()=>{down();up();}).length,1,'the middle plays a random one');
  G.me.tauntCd=0; key('keydown','KeyG'); key('keyup','KeyG'); G.st.pl[test.pid].al=0; run(.05); assert(!G.tauntMenu,'death closes it'); G.st.pl[test.pid].al=1;
  // phone: Taunt opens it, a tap on the wheel plays, sliding off does not
  const wheel=select('#taunts'), at=([x,y])=>({changedTouches:[{identifier:3,clientX:640+x,clientY:360+y}]});
  IN.touch=true; IN.edge.b=true; run(.05); assert(G.tauntMenu);
  assert.deepEqual(played(()=>{send(wheel,'touchstart',at(spot(9)));send(wheel,'touchmove',at([260,0]));send(wheel,'touchend',at([260,0]));}),[]);
  assert.deepEqual(played(()=>{send(wheel,'touchstart',at(spot(9)));send(wheel,'touchend',at(spot(9)));}),[9]); assert(!G.tauntMenu);
  // nothing to choose before the match
  H.toLobby(G.hs); test.netStep(); test.renderLobby(true);
  assert(!/sampleChoice|audition/.test(select('#lobbyin').innerHTML)); key('keydown','KeyG'); assert(!G.tauntMenu);
  test.leave();
  console.log('Prop Hunt triggers, reloads and taunt wheel OK');
}
