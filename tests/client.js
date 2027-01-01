'use strict';
// Run with node tests/client.js path/to/three.js, using the r128 build. Add a mode key to check only that mode.
// Chaos Jenga has its own suite, tests/jenga-view.js.
// Exercise the real script order, lobby, player views, controls and HUD without a browser.
const fs=require('fs'), vm=require('vm'), assert=require('assert').strict;
const THREE=require(process.argv[2]||'three'), noop=()=>{};
// Missile Mania's bunkers are Rapier blocks: the engine is loaded here and handed to the mode, as the server worker does
const RAPIER=require('@dimforge/rapier3d-compat');
RAPIER.init().then(()=>{
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}), createLinearGradient:()=>({addColorStop:noop})},
  {get:(obj,k)=>obj[k]||noop});
const dom=new Map();
function element() {return {style:{setProperty:noop},classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},dataset:{},value:'',
  get firstChild(){return this.first ||= element();}, get firstElementChild(){return this.firstChild;}, get lastChild(){return this.last ||= element();},
  children:[],textContent:'',on:{},getContext:()=>ctx,toDataURL:()=>'',
  addEventListener(k,f){(this.on[k] ||= []).push(f);},contains:()=>false,closest:()=>null,getBoundingClientRect:()=>({left:440,top:160,width:400,height:400}),remove:noop,setAttribute:noop,appendChild:noop,append:noop,insertBefore:noop,querySelector:select,querySelectorAll:()=>[]};}
function select(k){if(!dom.has(k)) dom.set(k,element());return dom.get(k);}
const document={...element(),head:element(),querySelectorAll:k=>k==='.tb'?['a','b','c','s','duck'].map(t=>Object.assign(select('#tb-'+t),{dataset:{t}})):[],exitPointerLock(){this.pointerLockElement=null;},createElement:element,body:element(),documentElement:element(),getElementById:select};
const win={THREE:{...THREE,WebGLRenderer:class {
  constructor(){this.shadowMap={};}
  setPixelRatio(){} setSize(){} render(){}
}},document,console:{...console,error(e){throw e;}},performance,on:{},addEventListener(k,f){(win.on[k] ||= []).push(f);},
  navigator:{userAgent:'test'},btoa,atob,requestAnimationFrame:noop,setTimeout:noop,setInterval:noop,clearInterval:noop,clearTimeout:noop,
  matchMedia:()=>({matches:false}),innerWidth:1280,innerHeight:720,location:{protocol:'file:'}};
win.window=win;
const context=vm.createContext(win);
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const loaded=new Set();
for(const [,file] of html.matchAll(/<script src="(src\/[\w\/-]+\.js)/g)){
  assert(!loaded.has(file),'duplicate script '+file); loaded.add(file);
  let src=fs.readFileSync(require.resolve('../'+file),'utf8');
  if(file==='src/ui.js') src=src.replace('LM.G = G;', 'LM.test={firstRoundKeys,onState,charLook,gwc,enterRoom,netStep,frame,leave,pid,renderMenu,renderLobby,renderHud}; LM.G = G;');
  vm.runInContext(src,context,{filename:file});
}
const {test,G,H,E,IN,sfx}=win.LM;
Object.assign(win.LM.Missile.engine,{R:RAPIER,state:'ready'});
{
  const card=select('#round-keys');
  for(const mode of Object.keys(H.MODES)){
    test.firstRoundKeys({rd:1,mode},{al:1});
    assert(!card.hidden && card.innerHTML.includes(H.MODES[mode].name),mode);
    test.firstRoundKeys({rd:2,mode},{al:1}); assert(card.hidden);
  }
  IN.touch=true; test.firstRoundKeys({rd:1,mode:'bomb'},{al:1});
  assert(card.innerHTML.includes('Punch') && !card.innerHTML.includes('LMB'));
  IN.touch=false; test.firstRoundKeys({rd:1,mode:'bomb'},{al:0}); assert(card.hidden);
}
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
let shuffleOverlay;
const appendBody=document.body.appendChild;
document.body.appendChild=function(el){if(el.id==='shuf')shuffleOverlay=el;return appendBody.call(this,el);};
const pinned=[]; select('#hud').appendChild=el=>pinned.push(el); // markers are made once and reused
let t=performance.now();
const only=process.argv[3], want=k=>!only||only===k;
for(const mode of ['gw','bomb','slash','ph','mur','dr','dodge','snow','move','shuf','brawl','missile'].filter(want)){
  test.enterRoom('SOLO',true,mode,true);
  test.netStep();
  if(['brawl','move','missile'].includes(mode) && process.argv[4]) H.setMap(G.hs,process.argv[4]);
  if(mode==='snow') H.setMap(G.hs,'station');
  H.start(G.hs,G.ros); test.netStep();
  test.frame(t+=50);
  G.hs.rem=0;
  for(let i=0;i<5;i++){test.netStep();test.frame(t+=50);}
  assert.equal(G.st.mode,mode); assert.equal(G.st.ph,'play');
  if(['gw','slash','mur','ph'].includes(mode)){
    for(const type of ['keydown','keyup'])for(const f of win.on[type]||[])f({code:'KeyV',preventDefault:noop});
    assert(G.act.l.some(a=>a[1]==='trick'),mode+' ability bound to V');
    test.netStep();test.frame(t+=50);
  }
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
  if(mode==='shuf'){
    // seated at the table: the camera looks over your shoulder, names and keys choose people, Q E R F play cards, Space does the rest
    const X=win.LM.shuffle, hs=G.hs, id=test.pid, me=()=>hs.pl[id].sq, step=(n=4)=>{for(let i=0;i<n;i++){test.netStep();test.frame(t+=50);}};
    const key=(k,n=3)=>{IN.keys[k]=true;step(1);IN.keys[k]=false;step(n);};
    const html=k=>select('.q-'+k).innerHTML, bots=Object.keys(hs.bots), sh=()=>hs.sh;
    // put an event on the table with everybody alive, and wait for its clock
    const on=(k,who=id)=>{for(const p in hs.pl){hs.pl[p].al=1;hs.pl[p].sq.h=[];hs.pl[p].sq.m=[];}X._start(hs,k,who);step(1);assert.equal(sh().s,'pop');assert(E.scene.getObjectByName('Shuffle '+k).visible,k+' comes out of the box');hs.rem=0;step(1);return sh().d;};
    assert(me(),'a seat at the table'); assert.equal(sh().s,'draft'); step(2);
    assert(html('draft').includes('Take a trinket')); const offer=me().of.slice(); key('Digit2'); assert.deepEqual([...me().m],[offer[1]],'2 takes the second trinket');
    for(const b of bots)hs.pl[b].sq.of=[]; hs.rem=0; step(2); assert.equal(sh().s,'wind'); step(8);
    const [sx,sz]=X.seat(me().st,sh().ns);
    assert.equal(G.me.sit,1); const back=Math.hypot(E.camera.position.x-sx,E.camera.position.z-sz);
    assert(back>1&&back<2&&E.camera.position.y>1.8,'over the shoulder');
    assert(Object.values(G.st.bots).every(b=>b[8]===1),'bots sit down');
    const table=E.scene.getObjectByName('Shuffle table'); assert(table.visible); assert.equal(Object.values(X.view().people).filter(p=>p.char.visible).length,bots.length+1);
    let d=on('gun'); me().h=['plate','wink'];step(2);
    assert(html('hand').includes('q-print')&&html('hand').includes('Tin Plate')); assert(html('doom').includes('Click who to shoot'));
    const list=[...X.ui().picks]; assert.equal(list.length,bots.length); hs.pl[list[0]].sq.h=['nine']; step(1);
    assert(X.ui().tag[list[0]].el.className.includes('pick')); assert(!X.ui().tag[list[0]].html.includes('Ninth'),'other hands stay hidden');
    me().m=['eye'];step(2);assert(X.ui().tag[list[0]].html.includes('Ninth'),'unless you have the Glass Eye');
    key('Digit1',1); assert.equal(sh().d.v,list[0],'1 is the first on your left'); assert(X.view().people[id].gun.visible,'the gun is in your hand');
    d=on('gun',bots[0]); d.v=id;d.step='aim';d.hot=[id];hs.rem=2.6; me().h=['swap','plate'];step(1);
    assert(html('doom').includes('You are the target')); key('KeyE',1); assert.deepEqual([...me().arm],[d.i,'plate']); step(1); assert(html('me').includes('is ready'));
    key('KeyQ',1); assert(html('act').includes('Who gets the Hot Potato')); const to=X.ui().picks[1]; key('Digit2',1); assert.equal(sh().d.v,to,'a card that needs somebody asks who');
    d=on('duck'); hs.rem=d.cue+.5;step(1); assert.equal(html('big'),''); hs.rem=d.cue-.1;step(1); assert(html('big').includes('DUCK')); key('Space',1); assert.equal(d.n,1,'Space ducks'); assert(X.view().low[id]>0,'and you are seen to');
    d=on('cake'); step(1); sh().hid.held=1; step(1); key('Digit1',1); assert.equal(d.t,list[0]); assert(X.view().arc||d.n===1,'the cake flies');
    d=on('wire'); assert(html('act').includes('Cut red')); key('Digit3',1); assert.equal(d.cut,2);
    d=on('saw'); const side=d.pair[0]===id?1:-1; d.bal=0; for(let i=0;i<6;i++)key('Space',1); step(3); assert(d.bal*side>-.5&&hs._.mash[id],'hammering counts');
    d=on('roul'); sh().hid.at=5; me().h=['dud']; step(1); key('KeyC',1); assert.notEqual(d.t,id,'C pays to pass');
    d=on('host',bots[0]); me().h=['dud']; step(1); key('KeyQ',1); assert.equal(sh().hid.got[id],1,'a card is given');
    d=on('jury',bots[0]); if(!d.pair.includes(id)){ key('Digit1',1); assert(d.pair.includes(d.votes[id])); step(1); assert(Object.values(X.ui().tag).some(q=>/vote/.test(q.html))); }
    d=on('dark'); assert(html('doom').includes('It is you')); key('Digit1',2); assert.equal(d.step,'guess');
    d=on('cuffs'); step(2); assert(X.view().links.every(m=>m.visible),'the chain is drawn');
    // a bot is blown up: the body flies, the chair tips, the seat is empty
    d=on('cake',bots[0]); sh().hid.fuse=.0001; step(3); assert.equal(hs.pl[bots[0]].al,0); assert(E.ragdolls.has(bots[0])); assert(!X.view().people[bots[0]].char.visible); assert(html('doom').includes('Out!'));
    // and then me: I can vote and haunt
    d=on('cake'); sh().hid.fuse=.0001; step(3); assert.equal(hs.pl[id].al,0); sh().dr=9; hs.rem=0; step(3); assert(html('me').includes('You are a ghost')); key('Digit1',1); assert(me().hv,'a ghost haunts');
    test.renderHud(true); test.renderLobby(true);
  }
  if(mode==='move'){
    if(process.argv[4])assert.equal(E.world().name,process.argv[4]);
    // Both grip styles share the same host inventory.
    const {move}=win.LM, me=()=>G.hs.pl[test.pid];
    const g=G.hs.goods.find(q=>!move.heavy(move.full(q)) && !q[6]);
    Object.assign(G.me,{x:g[2]+.7,z:g[4],y:g[3],vy:0,yaw:Math.PI/2,pitch:0});
    assert(move.near(G.st,G.me,test.pid),'E would pick it up');
    const walk=n=>{for(let i=0;i<n;i++){test.netStep();test.frame(t+=50);}};
    IN.fire=true; IN.edge.a=true; walk(7);
    assert.equal(me().hd,g[0]);assert(E.scene.getObjectByName('Hauling grips').visible);
    assert(Math.hypot(E.camera.position.x-G.me.x,E.camera.position.z-G.me.z)<.2,'first person');
    IN.fire=false; walk(7); assert.equal(me().hd,0);
    assert(!E.scene.getObjectByName('Hauling grips').visible);
    IN.edge.e=true; walk(4);
    assert.equal(me().hd,g[0],'E picked it up'); assert(me().ld===1);
    test.renderHud(true); assert(/F to throw/.test(select('#hint').textContent),'the hint says what to do: '+select('#hint').textContent);
    const tapKey=code=>{
      for(const type of ['keydown','keyup']){
        for(const f of win.on[type]||[])f({code,preventDefault:noop});
        walk(2);
      }
    };
    tapKey('KeyF');
    assert.equal(me().hd,0,'F threw it');
    const sprites=()=>E.scene.children.filter(o=>o.isSprite && o.visible).length;
    for(let i=0;i<30;i++){test.netStep();test.frame(t+=50);}
    assert(sprites()>=2,'both vans show what they hold');
    // the host says it was damaged: the loss floats up and the price tag shows it
    const hg=G.hs.goods.find(q=>q[0]===g[0]), price=move.priceOf(hg);
    Object.assign(hg,{3:0,8:0,9:0,10:0,11:0,13:price-40}); H.kit.ev(G.hs,['md',hg[0],40,hg[2],0,hg[4]]);
    const before=sprites(); for(let i=0;i<2;i++){test.netStep();test.frame(t+=50);}
    assert(sprites()>before,'a -$40 floats up');
    Object.assign(G.me,{x:hg[2]+.7,z:hg[4],y:0,yaw:Math.PI/2}); test.renderHud(true);
    assert(/\(was \$/.test(select('#hint').textContent),'the tag shows the damage: '+select('#hint').textContent);
    // Route real keyboard events through the bindings, including the shop action.
    Object.assign(G.me,{x:0,z:2,y:0,yaw:0,pitch:0,useCd:0});
    Object.assign(hg,{2:0,3:0,4:1,6:'',7:'',8:0,9:0,10:0,11:0,13:150});
    walk(3);tapKey('KeyE');assert.equal(me().hd,hg[0],'E keeps the load until toggled');
    G.me.yaw=Math.PI/2;
    for(let j=1;j<=20;j++){G.me.x=j*.19;walk(1);}
    walk(6);
    assert(move.hint(G.st,G.st.pl[test.pid],G.me,test.pid,false).includes('Sell'));
    tapKey('KeyF');assert.equal(me().cash,150);assert(!G.hs.goods.includes(hg));
    Object.assign(G.me,{x:0,z:2});walk(3);tapKey('KeyF');assert.equal(me().bat,2);assert.equal(me().cash,0);
    const rival=Object.keys(G.st.bots)[0];
    G.hs.pl[rival].bat=2;walk(2);
    assert(E.scene.getObjectByName('Rival bat').visible);
    for(const id of [test.pid,rival])Object.assign(G.hs.pl[id],{rag:15,blow:[5,1]});
    walk(5);
    assert(E.ragdolls.has(test.pid) && E.ragdolls.has(rival),'both players tumble');
    assert(E.scene.getObjectByName('Dizzy stars'),'stars follow knockdown state');
    assert(!E.scene.getObjectByName('Rival bat').visible);
    for(let j=0;j<185;j++)E.ragdolls.update(.05);
    assert(E.ragdolls.at(test.pid)?.toArray().every(Number.isFinite),'body lasts beyond normal despawn');
    assert(E.camera.position.distanceTo(E.ragdolls.at(test.pid))>.5,'camera follows the body');
    assert(move.hint(G.st,G.st.pl[test.pid],G.me,test.pid,false).includes('Up in'));
    for(const id of [test.pid,rival])G.hs.pl[id].rag=.01;
    H.tick(G.hs,G.ros,.05);
    walk(2);
    assert(!E.ragdolls.has(test.pid) && !E.ragdolls.has(rival),'recovery removes bodies');
    assert(!E.scene.getObjectByName('Dizzy stars'),'stars follow knockdown state');
    // Several players can grip one load. Beam endpoints follow each animated wrist.
    const peers=Object.keys(G.st.bots).slice(0,2), views=new Map();
    for(const [i,id] of peers.entries()){
      const handR=new THREE.Group();handR.position.set(i+1,1,1);
      views.set(id,{char:{userData:{handR}},root:handR});
    }
    const item=move.full(G.st.goods[0]).slice();item[6]=test.pid;item[7]=peers[0];item[16]=[peers[1]];
    const render=()=>move.frame({s:{...G.st,goods:[item]},m:G.me,id:test.pid,views,alive:true,dt:.05});
    const beams=()=>E.scene.children.filter(x=>x.name==='Remote grab beam' && x.visible);
    render();assert.equal(beams().length,2);
    views.get(peers[0]).root.position.x=3;render();assert.equal(beams()[0].position.x,3);
    item[7]='';item[16]=[];render();assert.equal(beams().length,0);
    item[6]='';item[8]=0;item[12]=0;
    for(let i=0;i<30;i++)render();
    const mesh=E.scene.getObjectByName('Cargo '+item[0]),start=mesh.getWorldPosition(new THREE.Vector3());
    G.me.x+=6;E.camera.position.x+=6;E.camera.updateMatrixWorld();render();
    assert(mesh.getWorldPosition(new THREE.Vector3()).distanceTo(start)<.001,'loose cargo stays in world space');
    const commands=[];
    move.input({s:{...G.st,goods:[item]},me:{},m:{x:5,y:0,z:-6,gripping:item[0]},id:test.pid,IN:{edge:{},fire:false},pushAct:a=>commands.push(a)});
    assert.deepEqual(Array.from(commands[0]),['drop',item[0]],'short click releases before grab acknowledgement');
    // free for all: a van of your own, the HUD talks about it, and you wear your own colour
    test.leave(); test.enterRoom('SOLO',true,'move',true); test.netStep(); G.hs.cfg.move.ffa=1;
    H.start(G.hs,G.ros); test.netStep(); test.frame(t+=50); G.hs.rem=0;
    for(let i=0;i<5;i++){test.netStep();test.frame(t+=50);}
    assert.equal(E.world().name,'mapleffa'); const side=me().t; assert(/^v\d$/.test(side),'a van of your own: '+side);
    test.renderHud(true); assert(/Your van/.test(select('#top').innerHTML),'the top line: '+select('#top').innerHTML);
    assert.equal(test.charLook({id:'aa',cl:2},{t:side},{mode:'move'}).color,0xffd23f,'your own colour');
    assert(sprites()>=Object.keys(G.st.pl).length,'every van in use shows its owner');
  }
  console.log(mode,E.world().name,'frame OK');
  test.leave();
  if(mode==='shuf')assert.equal(shuffleOverlay.style.display,'none','leave immediately hides cards and seat labels');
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
  test.enterRoom('SOLO',true,'slash',true); cues=[]; G.hs=H.fix(keep); G.evSeen=-1; G.myRd=keep.rd;
  // Receive the saved map before the host checks repair sightlines. The
  // newly created lobby may be showing a different map from this round.
  G.st=H.pub(G.hs); test.onState(); stand(1); step(2);
  assert.deepEqual([...loops].sort(),['gen_run','gen_whir']); assert.equal(cues.filter(c=>c.startsWith('gen_')).length,0,'late join '+cues);
  // a new round starts quiet
  H.start(G.hs,G.ros); step(2); assert.deepEqual([...loops],[]);
  H.toLobby(G.hs); step(2); assert.deepEqual([...loops],[]);
  test.leave(); Object.assign(sfx,{play,at,machines}); E.fx=fx;
  console.log('Slasher spotting and generator feedback OK');
}

// ---------- Slasher: the cast, picks, third person, vaults, the red light and what the killer may know ----------
if(want('slash')) {
  const cast=H.slashCast, looks=new Set(), kept=G.cast;
  const parts=g=>{const l=[]; g.traverse(o=>{if(o.isMesh)l.push(o.geometry);}); return l;};
  for(const t of ['s','k']) for(const who of Object.keys(cast[t])){
    const look=test.charLook({id:'zz',cl:4},{t,who},{mode:'slash'}), a=E.makeChar(look.color,look.opts);
    assert.equal(look.key[0],t==='k'?'k':'c'); looks.add(parts(a).map(g=>g.uuid).join());
    const other=test.charLook({id:'zz',cl:5},{t,who},{mode:'slash'});
    assert.notEqual(look.key,other.key,'twins wear their own colours');
    for(const g of parts(a)) assert(g.attributes.position.array.every(Number.isFinite),who);
    // a crossing always lets go of the body again
    for(const climb of [false,true]) for(const k of [0,.2,.5,.8,1,0]) E.animChar(a,5,.05,0,false,{vault:k,climb});
    assert.deepEqual([a.userData.body.rotation.z,a.userData.body.position.x],[0,0]);
  }
  assert.equal(looks.size,Object.keys(cast.s).length+Object.keys(cast.k).length,'no two look the same');

  test.enterRoom('SOLO',true,'slash',true); test.netStep();
  test.renderLobby(true); const lobby=select('#lobbyin').innerHTML;
  assert(!lobby.includes('data-a="cast"'));
  const step=(n=1)=>{for(let i=0;i<n;i++){test.netStep();test.frame(t+=50);}};
  const start=role=>{ // everyone else stands still, far off
    for(let i=0;i<99;i++){H.start(G.hs,G.ros); if(G.hs.pl[test.pid].t===role)break;}
    step(1); test.renderHud(true);
    const w=role==='k'?'stag':'acrobat',b={dataset:{a:'hero',w},closest:()=>b};
    assert(select('#hero-pick').innerHTML.includes(cast[role][w].name));
    for(const f of document.on.click) f({target:b});
    step(1);
    assert.equal(G.hs.pl[test.pid].t,role); assert.equal(G.hs.pl[test.pid].who,role==='k'?'stag':'acrobat');
    assert.equal(G.hs.ph,'play','last Slasher pick starts play'); step(2);
    for(const id of Object.keys(G.hs.bots)) if(G.hs.pl[id].t==='s') G.hs.pl[id].al=0;
    const id=Object.keys(G.hs.bots).find(k=>role==='k'||G.hs.pl[k].t==='k'); G.hs.pl[id].al=1; G.hs.pl[id].stun=1e6; G.hs.bots[id].still=1;
    return id;
  };
  const away=()=>Math.hypot(E.camera.position.x-G.me.x,E.camera.position.z-G.me.z);
  const killer=start('s');
  const W=E.world(), open=W.def.killerSpawn[0], foe=G.hs.bots[killer];
  Object.assign(G.me,{x:open[0],z:open[1],y:0,vy:0,yaw:0,pitch:0}); step(12);
  assert(away()>.9,'survivors play in third person: '+away());
  // a crossing turns the body to face the sill and moves it along the shared path
  const [vx,vz,turned]=W.def.vaults[0];
  Object.assign(G.me,{x:turned?vx-1:vx,z:turned?vz:vz-1,yaw:1,vy:0}); step(2); G.me.useCd=0; IN.edge.j=true; test.frame(t+=50);
  assert(G.me.vault); assert.equal(G.me.vault.time,H.vaultTime.s*cast.s.acrobat.vault);
  const face=G.me.vault.yaw; assert(Math.abs((turned?-Math.sin(face):-Math.cos(face))-1)<1e-9,'square to the sill');
  let top=0; for(let i=0;i<12&&G.me.vault;i++){test.frame(t+=50); top=Math.max(top,G.me.y);}
  assert(!G.me.vault&&top>.4&&G.me.y===0); assert(turned?G.me.x>vx:G.me.z>vz,'landed on the far side');
  // the light points where the killer looks, stops at walls and goes out under Shroud
  const {fan,light}=G.stain.userData;
  // The randomly assigned bot may already have used Shroud before the freeze.
  Object.assign(G.hs.pl[killer],{active:0,cooldown:60});
  Object.assign(foe,{x:open[0],z:open[1],y:0,yaw:.7}); Object.assign(G.me,{x:open[0]+3,z:open[1]}); step(30);
  assert(fan.visible&&light.intensity>1); assert(Math.hypot(G.stain.position.x-foe.x,G.stain.position.z-foe.z)<.2);
  assert(Math.cos(G.stain.rotation.y-foe.yaw)>.998); const far=G.stain.userData.len; assert(far>.3&&far<=5.5);
  const ray=E.ray; E.ray=()=>({distance:1.2,point:new THREE.Vector3()}); step(1); assert(G.stain.userData.len<=1.2,'a wall cuts it short'); E.ray=ray;
  Object.assign(G.hs.pl[killer],{power:'Shroud',active:5}); step(1); assert(!fan.visible&&light.intensity===0);
  G.hs.pl[killer].active=0; step(1); assert(fan.visible);
  test.leave(); assert(G.screen==='home');

  // the killer reads on or off, whatever the charge; survivors still see their own progress
  test.enterRoom('SOLO',true,'slash',true); test.netStep(); start('k');
  Object.assign(G.me,{x:open[0],z:open[1],y:0}); step(2); assert(away()<.2,'the Slasher keeps first person');
  const machine=()=>{let bar; E.scene.traverse(o=>{if(o.userData?.bar&&o.userData.light&&o.visible&&Math.abs(o.position.x-G.hs.fz[0].x)<.1&&Math.abs(o.position.z-G.hs.fz[0].z)<.1)bar=o.userData.bar;}); return bar.scale.x;};
  const words=()=>pinned.filter(p=>p.className?.startsWith('pin ')).map(p=>p.lastChild.textContent.split(' · ')[0]);
  G.hs.fz[0].progress=37; step(2);
  assert.equal(words().length,G.hs.fz.length); assert(words().every(w=>w==='Off')); assert.equal(machine(),.01);
  G.hs.fz[1].in=1; step(2); assert.equal(words().filter(w=>w==='On').length,1);
  G.hs.gate=1; G.hs.exits[0].p=6; step(2); assert.deepEqual(words(),['Closed','Closed']);
  G.hs.exits[1].open=1; step(2); assert.deepEqual(words(),['Closed','Open']);
  test.renderHud(true); assert(!select('#top').innerHTML.includes('%'));
  test.leave();

  // over the network: this page hosts, a friend's page only publishes what it picked
  const net=G.net, sent=[], friend={lm:1,pid:'friend1',nm:'Pal',cl:2,gc:'ABCD',j:1,p:[0,0,0,0,0],fl:1,a:null,cast:['acrobat','butcher']};
  G.net={peers:()=>[{peer:'x',presence:friend,updatedAt:Date.now()}],presence:p=>{sent.push(p);}};
  test.enterRoom('ABCD',true,'slash'); test.netStep();
  test.renderLobby(true); assert(!select('#lobbyin').innerHTML.includes('data-a="cast"'));
  friend.a={s:'warmup',n:0,l:[]};
  H.start(G.hs,G.ros); test.netStep();
  const p=G.hs.pl.friend1, choice=p.t==='k'?'stag':'acrobat';
  friend.a={s:'warmup',n:1,l:[[1,'pickHero',1,choice]]};test.netStep();
  assert.equal(p.who,choice);assert.equal(p.power,cast[p.t][choice].power);
  G.hs.rem=0;test.netStep();
  friend.a={s:'warmup',n:2,l:[[2,'pickHero',1,Object.keys(cast[p.t]).find(x=>x!==choice)]]};
  test.netStep(); assert.equal(p.who,choice,'cannot swap after warmup');
  test.leave(); G.net=net; G.cast=kept;
  assert.deepEqual([...H.castPick(['runner','hollow'])],['runner','hollow']);
  console.log('Slasher cast, third person, vault, red light and killer markers OK');
}

// ---------- Dodgeball: grab, wind up and throw, catch, block, dive, with a mouse and by touch ----------
if(want('dodge')) {
  const canvas=select('#c'), send=(el,k,e={})=>{for(const f of el.on[k]||[]) f({preventDefault:noop,stopPropagation:noop,changedTouches:[],...e});};
  const step=(n=1)=>{for(let i=0;i<n;i++){test.netStep();test.frame(t+=50);}};
  const tap=code=>{send(win,'keydown',{code,key:code}); step(); send(win,'keyup',{code,key:code});};
  const sent=f=>{const n=G.act.n; f(); return [...G.act.l.filter(a=>a[0]>n).map(a=>a[1])];};
  const {S,F}=win.LM.dodge, {play,at}=sfx, real=performance.now; sfx.play=sfx.at=noop;
  let clock=real.call(performance); performance.now=()=>clock;
  for(const touch of [false,true]) {
    test.enterRoom('SOLO',true,'dodge',true); test.netStep(); H.start(G.hs,G.ros); step(); G.hs.rem=0; step(2); assert.equal(G.st.ph,'play');
    const me=()=>G.hs.pl[test.pid], foe=Object.keys(G.hs.pl).find(id=>G.hs.pl[id].t!==me().t), side=me().t==='red'?1:-1;
    // one idle opponent out of the way, so nothing ends the round early
    for(const id in G.hs.bots) if(id!==foe){delete G.hs.bots[id];delete G.hs.pl[id];}
    G.hs.order=[test.pid,foe];
    const calm=()=>{const b=G.hs.bots[foe]; Object.assign(b,{x:8,z:-side*12.5}); G.hs._.ai[foe]={eyes:1e9}; G.hs.rem=60;};
    const go=(n=1)=>{for(let i=0;i<n;i++){calm();clock+=50;step();}}; go();
    document.pointerLockElement=canvas; IN.touch=touch; document.body.classList.contains=()=>touch;
    const press=(k,n=1)=>{const e={changedTouches:[{identifier:7,clientX:900,clientY:500}]}, b=select('#tb-'+k); send(b,'touchstart',e); go(n); send(b,'touchend',e); go();};
    const click=(button=0,n=1)=>{send(canvas,'mousedown',{button}); go(n); send(win,'mouseup',{button}); go();};
    const grab=touch?()=>press('c'):()=>tap('KeyE'), toss=n=>touch?press('a',n):click(0,n), hands=()=>touch?press(me().ball?'c':'a'):click(2), dive=()=>touch?press('b'):tap('KeyQ');
    const text=id=>{test.renderHud(true); return select(id)[id==='#stats'?'innerHTML':'textContent'];}, buttons=()=>{test.renderHud(true); return ['a','b','c'].map(k=>select('#tb-'+k).textContent);};
    const ball=G.hs.balls[0], lay=(x,z)=>{for(const b of G.hs.balls) Object.assign(b,{[F.X]:-8,[F.Y]:S.r,[F.Z]:-side*12,[F.VX]:0,[F.VY]:0,[F.VZ]:0,[F.LIVE]:''}); ball[F.X]=x; ball[F.Z]=z; go();};
    Object.assign(G.me,{x:0,y:0,z:side*6,vy:0,useCd:0,yaw:side>0?0:Math.PI,pitch:.1});
    lay(0,-side*10); assert.equal(text('#hint'),''); assert.deepEqual(sent(grab),[],'nothing in reach'); assert.match(text('#stats'),/Empty hands/);
    if(touch) assert.deepEqual(buttons(),['Catch','Dive','Grab']);
    lay(0,side*5); assert.match(text('#hint'),touch?/^Tap Grab$/:/^E · Grab the ball$/);
    assert.deepEqual(sent(grab),['take']); go(2); assert.equal(me().ball,ball[0]); assert.match(text('#stats'),/Ball in hand/); assert.equal(text('#hint'),'');
    if(touch) assert.deepEqual(buttons(),['Hold Throw','Dive','Block']);
    ball[F.FRESH]=1; G.me.z=side*1; go(2); assert.deepEqual(sent(()=>toss(6)),[],'carry it back first'); assert.match(text('#stats'),/behind your line/);
    G.me.z=side*6; go(2); assert.equal(ball[F.FRESH],0);
    me().cd=0; G.st.pl[test.pid].cd=0; assert.deepEqual(sent(hands),['hands']); assert(me().catch>0,'a block'); assert.equal(me().ball,ball[0]); go(40);
    assert.deepEqual(sent(()=>toss(8)),['aim','throw']); assert.equal(me().ball,0); assert.equal(ball[F.LIVE]||test.pid,test.pid);
    assert(Math.hypot(ball[F.VX],ball[F.VZ])>S.speed[0]+2 || !ball[F.LIVE],'a longer hold is a faster throw');
    lay(0,-side*10); go(10); assert.deepEqual(sent(hands),['hands'],'empty hands catch'); assert(me().catch>0); assert.deepEqual(sent(hands),[],'and then rest');
    assert.deepEqual(sent(dive),[],'no dive standing still'); send(win,'keydown',{code:'KeyA',key:'a'}); if(touch) IN.joy=null; go(4);
    if(!touch){ const x=G.me.x; assert.deepEqual(sent(dive),['dive']); go(5); assert(Math.abs(G.me.x-x)>1.6,'a dive covers ground'); assert.deepEqual(sent(dive),[],'one at a time'); } send(win,'keyup',{code:'KeyA',key:'a'});
    if(!touch){ lay(G.me.x,G.me.z-side); go(30); G.me.useCd=0; grab(); go(2); assert(me().ball); assert.deepEqual(sent(()=>tap('KeyF')),['drop']); assert.equal(me().ball,0); }
    // other people show the ball they hold, and every event has its own words
    ball[F.HELD]=foe; G.hs.pl[foe].ball=ball[0]; go(3);
    { let n=0; E.scene.traverse(o=>{ if(o.parent && o.geometry?.type==='SphereGeometry' && o.visible && Math.abs(o.scale.x-S.r)<1e-6 && o.parent!==E.scene) n++; }); assert(n>=1,'a carried ball'); }
    for(const e of [['dt',foe,.5],['dc',foe,test.pid],['db',test.pid,foe,1],['rv',test.pid,foe],['ol'],['ds'],['dh',test.pid]]) assert.equal(win.LM.dodge.event([1,...e],{id:test.pid,name:String,at:()=>[0,0,0],say:noop,toast:noop,snd:sfx,feed:noop}),true,e[0]);
    test.leave();
  }
  IN.touch=false; document.body.classList.contains=()=>false; sfx.play=play; sfx.at=at; performance.now=real;
  console.log('Dodgeball controls OK');
}

// ---------- Missile Mania: the build screen, launch, steer, split, cloak, the gun, the HUD and touch ----------
if(want('missile')) {
  const send=(el,k,e={})=>{for(const f of el.on[k]||[]) f({preventDefault:noop,stopPropagation:noop,changedTouches:[],...e});};
  const step=(n=1)=>{for(let i=0;i<n;i++){test.netStep();test.frame(t+=50);}};
  const tap=code=>{send(win,'keydown',{code,key:code}); step(); send(win,'keyup',{code,key:code}); step();};
  const hold=(code,n)=>{send(win,'keydown',{code,key:code}); step(n); send(win,'keyup',{code,key:code});};
  const {missile:mc,Missile:X}=win.LM, d=()=>mc.debug(), Y=X.Yard, site=k=>X.SITES.findIndex(s=>s.key===k);
  const {play,at}=sfx; sfx.play=sfx.at=noop;
  test.enterRoom('SOLO',true,'missile',true); test.netStep();
  if(process.argv[4])H.setMap(G.hs,process.argv[4]);
  while(Object.keys(G.hs.bots).length<3)H.addBot(G.hs);
  H.start(G.hs,G.ros); step(2);
  if(process.argv[4])assert.equal(X.terrain,process.argv[4]);
  const W=()=>G.hs._.missile.m, me=W().pl.get(test.pid);
  // the bots stay home and never shoot or build, so nothing here is luck
  const still=()=>{for(const p of W().pl.values()) if(p.bot){p.brain={wait:1e9,def:2,way:[],k:0};p.scd=1e9;}};
  still();
  assert.equal(G.st.ph,'pre');
  assert(Math.cos(G.me.yaw - Math.atan2(me.x,me.z)) > .99,'start facing the bay');
  assert.equal(d().bunkers.size,Object.keys(G.hs.pl).length,'every bunker is drawn');
  { // the terrain, rocks, trees and bunkers are real geometry, and the ground mesh follows the height the host collides with
    let meshes=0; d().root.traverse(o=>{ if(!o.geometry || o.name==='Missile effects') return; meshes++; for(const at of Object.values(o.geometry.attributes)) assert(at.array.every(Number.isFinite),'finite '+o.name); });
    const ground=d().root.getObjectByName('Missile ground'), P=ground.geometry.attributes.position;
    for(let i=0;i<P.count;i+=997) assert(Math.abs(P.getY(i)-X.ground(P.getX(i),P.getZ(i)))<1e-4);
    // Static plates are batched. Check the core, the moving gun pivots and the blocks the walls are built from.
    assert(meshes >= 3*d().bunkers.size,'missing bunker parts');
    for(const [,{g}] of d().bunkers){
      const core=g.userData.core.children.find(o=>o.isMesh);
      assert.equal(core.material.customProgramCacheKey(),'lm-figures','inked core');
      const top=g.userData.mount.position; assert(Math.abs(top.y-(g.position.y+X.BUNKER.mount))<.05,'the mount sits on its block');
      assert.equal(g.userData.barrels.length,2,'two barrels');
    }
  }
  const drawn=()=>d().fort.userData.meshes.reduce((n,m)=>n+m.count,0), made=()=>[...W().fort.blocks.keys()].length;
  // the build screen: your bunker from above, a box where something can go, three upgrades and three missiles
  assert(Y.isOpen(),'the build screen is up'); const {el,parts:[head,ups,mis]}=Y.debug();
  assert(E.camera.position.distanceTo(new THREE.Vector3(me.x,me.y,me.z))<60 && E.camera.position.y>me.y+10,'over your bunker');
  assert.match(head.innerHTML,/6 pieces to place/); assert.equal((ups.innerHTML.match(/data-u=/g)||[]).length,3,'three upgrades'); assert.match(mis.innerHTML,/Hammer/);
  assert(Y.debug().boxes.filter(b=>b.visible).length>=14,'places to build'); assert(!Y.debug().boxes[site('h0')].visible,'nothing to patch yet');
  const button=data=>{const b={dataset:data,closest:q=>q==='button'||q==='.col'?b:null}; send(el,'click',{target:b}); step();};
  const over=n=>{ E.camera.updateMatrixWorld(); const v=Y.debug().boxes[n].getWorldPosition(new THREE.Vector3()).project(E.camera); return {clientX:(v.x+1)/2*win.innerWidth,clientY:(1-v.y)/2*win.innerHeight,pointerType:'mouse',target:{closest:()=>null}}; };
  const click=n=>{const q=over(n); send(el,'pointerdown',{pointerId:1,...q}); send(el,'pointerup',{pointerId:1,type:'pointerup',...q}); step(2);};
  { const n=site('t11'), before=made(); click(n); assert(me.sites>>n&1,'a click builds a tower'); assert.equal(me.pts,X.QUICK.points[0]-1,'for one piece'); assert.equal(made(),before+6); step(12); assert(drawn()>=made(),'and it is drawn'); assert(!Y.debug().boxes[n].visible,'nothing more to do there'); }
  { const q=over(site('f1')); send(el,'pointerdown',{pointerId:1,...q}); const y=Y.debug().yaw; send(el,'pointermove',{pointerId:1,...q,clientX:q.clientX+90}); send(el,'pointerup',{pointerId:1,type:'pointerup',...q}); step(); assert(Math.abs(Y.debug().yaw-y)>.3,'a drag looks round'); assert.equal(me.pts,X.QUICK.points[0]-1,'and builds nothing'); }
  { const i=me.of[1]; button({u:'1'}); assert.equal(me.pk[i],1,'an upgrade taken'); assert.equal(me.of.length,0); step(); assert(!/data-u=/.test(ups.innerHTML) && ups.innerHTML.includes(X.PERKS[i].name),'and listed'); }
  button({m:'2'}); assert.equal(me.design.code,X.QUICK.picks[2].code,'a click picks a missile'); tap('Digit2'); assert.equal(me.design.code,X.QUICK.picks[1].code,'and so does 2');
  tap('Space'); step(3); assert.equal(G.hs.ph,'play','Ready ends the build'); still();
  assert(!Y.isOpen(),'the build screen closes for the flights');
  test.renderHud(true); assert.match(select('#stats').innerHTML,/Missile ready/); assert(!/credits|<\/b> cr/.test(select('#stats').innerHTML+select('#top').innerHTML),'no credits on screen');
  assert.match(select('#top').innerHTML,/Wave <b>1\/4<\/b> · Flight/,'the wave on the top bar');
  assert(d().mini && !d().mini.hidden,'the map in the corner'); assert(!d().panel.hidden && /Hammer/.test(d().panel.innerHTML),'the three missiles');
  // radar: a missile coming in that the mast can see sets off the warning and the arrow; an EMP blinds it, and a cloak hides it
  { const g=W(), bot=[...g.pl.values()].find(p=>p.bot), o=X.devAt(me.slot,'radar'); let from=null;
    for(let k=0;k<72&&!from;k++){const a=k*Math.PI/36,p=[o[0]+Math.cos(a)*150,o[1]+45,o[2]+Math.sin(a)*150]; if(Math.abs(p[0])<440&&Math.abs(p[2])<440&&X.sight(o[0],o[1]+.5,o[2],...p)) from=p;}
    const q=X.launch(bot.id,bot.slot,X.design(X.PRESETS[0].code)); Object.assign(q,{x:from[0],y:from[1],z:from[2]});
    const yaw=Math.atan2(-(me.x-from[0]),-(me.z-from[2])); X.setPose(q,yaw,-.1,0,60); q.stage=q.d.stages.length-1; q.fuel=5; q.fy=yaw; q.fp=-.1; q.steer=1; g.missiles.set(bot.id,q); bot.state='fly';
    step(1); assert(d().dir && !d().dir.hidden,'the arrow points at it'); assert.match(d().warn.innerHTML,/Radar: incoming/);
    me.emp=5; step(1); assert(d().dir.hidden,'no radar under an EMP'); me.emp=0;
    q.cl=2; step(1); assert(d().dir.hidden && d().missiles.get(bot.id).g.visible===false,'a cloaked missile is not there at all'); q.cl=0; step(1); assert(d().missiles.get(bot.id).g.visible,'until it runs out');
    g.missiles.delete(bot.id); bot.state='ready'; step(2); }
  // launch: the camera rides behind the missile that was picked
  tap('Escape');assert(G.menu);tap('Escape');assert(!G.menu);
  W().grant(me,X.PK.split); W().grant(me,X.PK.cloak); tap('Space'); step(4);
  let m=W().missiles.get(test.pid); assert(m,'launched'); assert(d().flying); assert.equal(m.d.code,X.QUICK.picks[1].code);
  const cam=E.camera.position; assert(Math.hypot(cam.x-m.x,cam.y-m.y,cam.z-m.z)<25,'missile camera');
  test.renderHud(true); assert.match(select('#stats').innerHTML,/Missile hull/); assert.match(select('#hint').textContent,/boost.*split.*vanish/);
  // D pushes the aim right and the nose follows; W up; the mouse aims too
  step(6); let y=m.yaw; hold('KeyD',6); assert(wrapA(m.yaw-y)<-.15,'turns right '+wrapA(m.yaw-y));
  y=m.fp; hold('KeyW',4); step(); assert(m.fp>y,'climbs');
  const fy=m.fy; G.me.yaw+=.4; step(2); assert(wrapA(m.fy-fy)>.3,'mouse aims');
  // a jammer's work: the camera feed is scrambled while it lasts
  m.jam=2; step(2); assert(d().jam && !d().jam.hidden,'jammed'); m.jam=0; step(2); assert(d().jam.hidden,'clear again');
  m.y=150; X.setPose(m,Math.atan2(m.x,m.z),.1,0,60); m.fy=m.yaw; G.me.yaw=m.yaw;
  tap('Space'); assert(m.boosting||m.bc<X.ABIL.burst.uses+2,'Space boosts'); IN.alt=true; step(2); assert(m.slowing,'right mouse: slow motion'); IN.alt=false; step(2); assert(!m.slowing);
  // a click splits it, and C takes it out of sight: a ghost for its pilot
  IN.fire=true; step(2); IN.fire=false; step(1); assert(W().kids.length>=2,'split'); assert.equal(m.su,0); assert.equal(d().kids.size,W().kids.length,'each one drawn');
  { const o=d().missiles.get(test.pid), flesh=o.g.getObjectByProperty('isMesh',true); tap('KeyC'); assert(m.cl>1,'cloaked'); assert(o.ghost && o.g.visible && !o.trail,'a ghost with no trail'); m.cl=.01; step(2); assert(!o.ghost && o.trail,'and back'); void flesh; }
  // Q: to the flak gun and back; the missile holds its course meanwhile
  tap('KeyQ'); assert(d().man,'at the gun'); assert.equal(me.man,1);
  const [bx,by,bz]=X.bunkerAt(me.slot); assert(Math.hypot(cam.x-bx,cam.z-bz)<8 && cam.y>by+8,'gun camera');
  const held=m.fy; hold('KeyD',4); assert.equal(m.fy,held,'no steering from the gun');
  const fired=new Set(), raw=W().fire; W().fire=function(...a){const r=raw.apply(this,a), e=this.events.filter(q=>q[1]==='fire').pop(); if(a[1]==='flak')fired.add(e[5]>>1&1); return r;};
  IN.fire=true; step(12); assert.equal(fired.size,2,'the barrels take turns'); assert(d().tracers.length>0,'tracers drawn'); IN.fire=false; W().fire=raw; step();
  tap('KeyQ'); assert(!d().man);
  // E blows it up into its blocks; the next one is on the pad a second later
  if(W().missiles.has(test.pid)){tap('KeyE'); step(1);} assert(!W().missiles.has(test.pid)); assert(d().bits.length>0,'debris'); assert(!d().flying);
  for(const k of [...W().kids])W().explode(k,'det'); step(2); assert.equal(d().kids.size,0,'and the others are gone');
  me.state='cool';me.cool=1;step(1);tap('Space');step(1);assert(!W().missiles.has(test.pid),'not yet');step(24);assert.equal(me.state,'fly','one queued launch');
  tap('KeyE');step(30);assert.equal(me.state,'ready','no repeated launch without another press');
  // the flight phase ends: the build screen is back, with what was shot away in amber, one click to put it right
  { const F=W().fort, first=X.seatId(W().plans,me.slot,0); for(const j of X.SITES[site('h2')].blocks.slice(0,4)) F.drop(F.blocks.get(first+j));
    W().left=0; step(40); assert.equal(W().phase,'build'); assert.equal(W().wave,2); assert(Y.isOpen(),'the build screen'); step(4);
    const n=site('h2'), [k,gone]=Y.debug().mode[n]; assert(k==='fix'&&gone>=4,'damage to patch '+k+gone); const pts=me.pts; Y.debug().o.onSite(n); step(3); assert.equal(me.pts,pts-1); assert.equal(F.gone(me.slot,n).length,0,'put back'); }
  test.renderHud(true); assert.match(select('#top').innerHTML,/Wave <b>2\/4<\/b> · Build/);
  tap('Space'); W().pt=1; step(3); assert.equal(W().phase,'fly'); assert(!Y.isOpen()); still();
  assert(!me.of.length && me.pk.reduce((a,b)=>a+b)>=4,'an upgrade was picked for whoever did not choose');
  // phones: the right buttons for each moment
  IN.touch=true; document.body.classList.contains=()=>true; test.renderHud(true);
  assert.equal(select('#tb-a').textContent,'Fire'); assert.equal(select('#tb-j').textContent,'Launch');
  IN.edge.j=true; test.frame(t+=50); step(2);   // the stub page has no jump button to touch
  assert(W().missiles.has(test.pid),'tap Launch'); test.renderHud(true);
  assert.equal(select('#tb-a').textContent,'Split'); assert.equal(select('#tb-c').textContent,'Vanish'); assert.equal(select('#tb-j').textContent,'Gun'); assert.equal(select('#tb-duck').textContent,'Boost');
  IN.touch=false; document.body.classList.contains=()=>false;
  // a missile into a bot's bunker breaks blocks off it, and the drawn bunker shows the hole
  { const g=W(), bot=[...g.pl.values()].find(p=>p.bot), f=X.frame(bot.slot), from=X.toWorld(f,0,3.3,-15), at=X.toWorld(f,-3,2.1,-6), other=[...g.pl.values()].find(p=>p.bot && p!==bot);
    const q=X.launch(other.id,other.slot,X.design(X.PRESETS[2].code)); Object.assign(q,{x:from[0],y:from[1],z:from[2]});
    const yaw=Math.atan2(-(at[0]-from[0]),-(at[2]-from[2])), pitch=Math.atan2(at[1]-from[1],Math.hypot(at[0]-from[0],at[2]-from[2])); X.setPose(q,yaw,pitch,0,70); q.stage=q.d.stages.length-1; q.fuel=5; q.fy=yaw; q.fp=pitch; q.steer=1; g.missiles.set(other.id,q); other.state='fly'; other.brain={wait:1e9,def:2,way:[],k:0,design:q.d,tgt:bot.id};
    step(8); assert(g.fort.missing(bot.slot).length>0,'the wall is broken'); assert(d().chips && d().chips.live.some(Boolean),'chips'); }
  // your bunker goes up: everyone who is out sees it from outside, then you watch
  W().hurtBunker(me,9999,Object.keys(G.hs.bots)[0]); step(2); assert(d().hitCam && d().hitCam.down,'the camera is on it'); assert(d().fx.live.length>40,'with everything going off'); step(2);
  assert.equal(G.hs.pl[test.pid].al,0); test.renderHud(true); assert.match(select('#spec').innerHTML,/Your bunker is gone/);
  test.leave(); assert(!d().root,'everything is taken down'); assert(!Y.isOpen()); assert.equal(E.camera.far,400);
  sfx.play=play; sfx.at=at;
  // A guest's page: snapshots from a host elsewhere are played back a moment late, and the guest's own missile
  // is flown ahead from the newest one with the aim held now.
  {
    const hs=H.newState('missile'), ros=new Map(), me='guestaaaaa'; ros.set(me,{pid:me,name:'Guest',cl:3,p:[0,0,0,0,0],a:{s:1,n:0,l:[]},bi:null,md:''});
    H.tick(hs,ros,.05); H.addBot(hs); H.start(hs,ros);
    for(const p of hs._.missile.m.pl.values()) if(p.bot){p.brain={wait:1e9,def:1,way:[],k:0};}
    const pushed=[], ctx=()=>({G,s:JSON.parse(JSON.stringify(H.pub(hs))),id:me,dt:.05,host:false,hs:null,rem:hs.rem,inPlay:true,touch:false,color:c=>0x405060+c,name:id=>id,say:noop,toast:noop,feed:noop,mark:noop,push:a=>pushed.push(a),wheel:0});
    const tick=()=>{H.tick(hs,ros,.05);mc.pump(hs,.05);const c=ctx();mc.frame(c);mc.camera(c,[0,0,0]);};
    const keys=(edge,k={})=>({keys:k,edge,fire:false,jx:0,jy:0,touch:false});
    const aim={yaw:0,pitch:.3}, drive=(edge,k,more)=>{const q=mc.control({IN:Object.assign(keys(edge||{},k),more),dt:.05,m:aim,s:ctx().s,id:me});ros.get(me).bi=q.a;ros.get(me).md=mc.code();tick();};
    for(let i=0;i<3;i++) drive();
    const P=hs._.missile.m.pl.get(me), count=()=>d().fort.userData.meshes.reduce((n,m)=>n+m.count,0), rd=hs.rd;
    assert(Y.isOpen(),'the guest builds too'); Y.debug().o.onSite(site('f0')); Y.debug().o.onPick(0); assert.equal(JSON.stringify(pushed),JSON.stringify([['site',site('f0'),rd],['pick',0,rd]]),'asked of the host');
    hs._.missile.m.build(me,site('f0')); hs._.missile.m.pick(me,0); for(let i=0;i<10;i++) drive();
    assert.equal(d().shown.b.size,X.NB*2+6,'a built wall comes with the blocks'); assert.equal(count(),X.NB*2+6,'every block drawn'); assert(!Y.debug().boxes[site('f0')].visible);
    hs._.missile.m.grant(P,X.PK.split); P.pk[X.PK.cloak]||hs._.missile.m.grant(P,X.PK.cloak);
    hs.rem=0; for(let i=0;i<4;i++) drive();
    assert.equal(hs.ph,'play'); assert(d().snaps>0 && d().shown,'playing back snapshots');
    drive({j:true}); drive(); drive();
    const host=hs._.missile.m.missiles.get(me); assert(host,'launched from the guest page'); assert.equal(host.d.code,mc.code(),'the one that was picked');
    for(let i=0;i<4;i++) drive();
    assert(d().fore,'own missile flown ahead');
    let drawn=d().shown.m.get(me); assert(Math.hypot(host.x-drawn.x,host.y-drawn.y,host.z-drawn.z)<12,'close to the host');
    // the guest's own key turns the drawn missile before the host has it
    for(let i=0;i<6;i++) drive(); drawn=d().shown.m.get(me); const before=drawn.yaw; drive({},{KeyD:true}); drive({},{KeyD:true}); drawn=d().shown.m.get(me); assert(wrapA(drawn.yaw-before)<0,'turns at once');
    assert(d().missiles.has(me) && d().bunkers.size===2);
    // split and cloak go out as presses and come back in the snapshots
    drive({},{},{fire:true}); drive(); drive({},{KeyC:true}); for(let i=0;i<4;i++) drive();
    assert(hs._.missile.m.kids.length>=2 && d().kids.size===hs._.missile.m.kids.length,'the others fly on the guest too'); assert(d().shown.m.get(me).cl>0 && d().missiles.get(me).ghost,'cloaked');
    { const F=hs._.missile.m.fort, k=[...F.blocks.values()].find(b=>X.sideOf(b.id)===1), n=count(); F.hurt(k,9999,'x'); for(let i=0;i<4;i++) drive();
      assert(!d().shown.b.has(k.id),'a block that goes on the host is gone on the guest too'); assert(count()<n+1); assert(d().chips && d().chips.live.some(Boolean),'chips fly'); }
    mc.close(); assert(!d().root);
  }
  console.log('Missile Mania guest playback, prediction, building and splitting OK');
  console.log('Missile Mania build screen, launch, steering, split, cloak, gun, HUD and touch OK');
}
function wrapA(a){return Math.atan2(Math.sin(a),Math.cos(a));}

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
  assert.equal(n,20); assert.equal(G.wheelAt(10,10,n),-1);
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
// Bomb Brawl: every arena framed whole on any screen, screen-direction controls, touch buttons and a guest's playback.
if(want('bomb')){
  const M=win.LM.bomb, X=win.LM.Bomb, canvas=select('#c'), T=THREE;
  const send=(el,k,e={})=>{for(const f of el.on[k]||[]) f({preventDefault:noop,stopPropagation:noop,target:el,button:0,...e});};
  const run=(n,step=16)=>{for(let i=0;i<n;i++) test.frame(t+=step);};
  const begin=(map,list,game)=>{
    test.enterRoom('SOLO',true,'bomb',true); test.netStep();
    Object.assign(G.hs.cfg.bomb,{list,game:X.GAME_KEYS.indexOf(game)+1}); H.setMap(G.hs,map); test.netStep(); H.start(G.hs,G.ros); test.netStep(); run(2); test.netStep();
  };
  for(const [i,map] of win.LM.MAP_MODES.bomb.entries()){
    const a=X.ARENAS[map], list=a.games.includes('dm')?2:0, game=X.gamesFor(X.LISTS[list][0],map)[0];
    begin(map,list,game); assert.equal(G.st.map,map); assert.equal(M.debug().key,map);
    const cam=E.camera, was=cam.aspect;
    for(const aspect of [16/9,2.17,1,390/760]){
      cam.aspect=aspect; cam.updateProjectionMatrix(); run(1); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      assert.equal(cam.rotation.y,0,'no yaw'); assert(cam.rotation.x<-.7,'looks down');
      const [x0,x1,y0,y1,z0,z1]=a.view; let far=0;
      for(const x of [x0,x1]) for(const y of [y0,y1+1.6]) for(const z of [z0,z1]){
        const p=new T.Vector3(x,y,z).project(cam); assert(Math.abs(p.x)<=1 && Math.abs(p.y)<=1,map+' corner '+[x,y,z]+' off a '+aspect.toFixed(2)+' screen'); far=Math.max(far,Math.abs(p.x),Math.abs(p.y));
      }
      assert(far>.85,map+' fills a '+aspect.toFixed(2)+' screen, reaches '+far.toFixed(2));
    }
    cam.aspect=was; cam.updateProjectionMatrix(); run(1);
    const men=M.debug().men; assert(men.size>=1); for(const id in G.st.pl) if(men.has(id)) assert(men.get(id).tag,'a name over '+id);
  }
  // Controls. Up the screen is always -Z.
  const think=X.Brain.prototype.think; X.Brain.prototype.think=()=>X.blank(); // nobody interrupts
  const wall=win.performance; win.performance={now:()=>t}; // the match runs on these frames, however slow this computer is
  for(const [list,k] of [[0,'practice'],[1,'parcel']]){
    begin('bbyard',list,k);test.renderHud(true);
    assert.equal(M.debug().shown.g.k,k);
    if(k==='parcel')assert.equal(M.debug().things.size,1);
    else {
      assert.equal(M.debug().men.size,4,'one trainee and three targets');
      assert(!G.hs._.bomb.m.players.some(p=>p.bot));
    }
  }
  begin('bbyard',2,'dm'); test.renderHud(true);
  assert.equal(X.art.portraits.length,X.FIGHTERS.length);
  X.FIGHTERS.forEach(([name,color],hero)=>{
    assert(select('#hero-pick').innerHTML.includes(name));
    assert(X.View.man(color,{hero},'',1).userData.u.neck);
  });
  const pick={dataset:{a:'hero',w:'7'},closest:()=>pick};
  for(const fn of document.on.click) fn({target:pick});
  test.netStep(); assert.equal(G.hs.pl[test.pid].fighter,7); assert.equal(G.hs.ph,'play','bots never block ready players');
  G.hs.rem=0; test.netStep(); run(1); assert.equal(G.st.ph,'play');
  {
    const sim=G.hs._.bomb.m.sim, f=sim.man(test.pid);
    const start=[f.x,f.z,f.y,f.yaw];
    sim.spawn(f,[1,5.8,0],0);
    send(win,'keydown',{code:'KeyS'});send(win,'keydown',{code:'ShiftLeft'});run(11);
    send(win,'keydown',{code:'Space'});run(12);
    const jumper=M.debug().men.get(test.pid);
    assert(f.vy>0 && !f.rag && jumper.fallTime>0,'running jump off the front edge scrambles before the apex');
    run(22);
    assert(f.rag && f.screamed && jumper.fallTime>.3,'scramble continues into the physical fall');
    for(const code of ['KeyS','ShiftLeft','Space'])send(win,'keyup',{code});
    sim.spawn(f,[1,5,0],0);run(12);
    send(win,'keydown',{code:'Space'});run(15);
    assert(f.vy>0 && !jumper.fallTime,'a jump over solid ground stays in the normal pose');
    send(win,'keyup',{code:'Space'});sim.spawn(f,start,0);run(12);
    sim.apply(f,'triple'); sim.apply(f,'ice'); run(2);
    const actor=M.debug().men.get(test.pid);
    const {shown,fit}=M.debug(),cam=E.camera,wide=fit(X.ARENAS.bbyard,cam.aspect);
    const ctx={G,s:G.st,id:test.pid,dt:1/60},step=()=>M.camera(ctx,[0,0,0]);
    const saved=shown.men;
    shown.men=new Map([['a',{x:3,y:0,z:0}],['b',{x:5,y:0,z:0}]]);
    for(let i=0;i<80;i++)step();
    assert.deepEqual(M.debug().view.pos,wide.pos,'a cluster never pulls the camera in');
    Object.assign(shown.men.get('a'),{falling:true,y:-40});
    for(let i=0;i<20;i++)step();
    assert.deepEqual(M.debug().view.pos,wide.pos,'ignore falling players');
    for(let i=0;i<70;i++)step();
    assert.equal(M.debug().view.d,wide.d,'no zoom during respawn');
    Object.assign(shown.men.get('a'),{falling:false,y:0});
    for(let i=0;i<80;i++)step();
    shown.men.get('a').x=X.ARENAS.bbyard.view[0]+.5;step();
    cam.updateMatrixWorld(true);
    for(const p of shown.men.values())assert(Math.abs(new T.Vector3(p.x,2,p.z).project(cam).x)<1,'keep both fighters on screen');
    M.camera({...ctx,s:{...G.st,ph:'pre'}},[0,0,0]);
    assert.equal(M.debug().view.d,wide.d,'restore arena framing at countdown');
    shown.men=saved;
    f.safe=1;run(3);
    assert(actor.spawnGlow>0 && actor.g.userData.tilt.visible);
    f.safe=0;run(3);assert.equal(actor.spawnGlow,0);
    assert(actor.icons.has('triple') && actor.icons.has('ice'));
    assert(actor.icons.get('ice').position.y>actor.tag.position.y);
    const meter=actor.icons.get('ice').userData.meter;
    const initial=meter.geometry.drawRange.count;
    f.typeT=X.P.timed/2;run(2);
    assert(initial>0 && meter.geometry.drawRange.count<=initial*.51);
    f.triple=f.typeT=0; f.type='normal'; run(2);
    {
      const start=f.yaw,rig=actor.g.userData.tilt;
      const facing=()=>2*Math.atan2(rig.quaternion.y,rig.quaternion.w);
      f.yaw=start+Math.PI;
      run(1);
      const first=Math.abs(X.angle(start,facing()));
      assert(first>.01 && first<.4,'a reversal starts smoothly');
      assert(Math.abs(X.angle(start+Math.PI,f.yaw))<.01,'animation leaves physics heading alone');
      run(17);
      assert(Math.abs(X.angle(facing(),f.yaw))<.02,'turn settles');
      f.yaw-=2*Math.PI-.06;run(1);
      assert(Math.abs(X.angle(facing(),f.yaw))<.08,'wrap follows the short arc');
      f.yaw=start;run(18);
    }
    const other=sim.men.find(p=>p!==f);
    sim.emit('punch',f.x,f.y+1,f.z,.85,f.id);
    sim.emit('hurt',other.x,other.y+1,other.z,15,other.id);
    run(2);
    assert(actor.followThrough>.3 && M.debug().men.get(other.id).flinch>.2,'hard punch and recoil');
    sim.emit('blast',0,.35,5,X.BOMB_KEYS.indexOf('normal'),f.id);
    run(60);
    assert(actor.followThrough<.01 && M.debug().men.get(other.id).flinch<.01,'hit reactions settle');
    // Landed punches sound, flash and count as BombSquad's do: three thuds split at 10% and 50%, gloves add a
    // smack, a number only from 35%, and a flash that grows with the hit. Other damage shows no number.
    {
      const savedAt=sfx.at, heard=[], dbg=M.debug(), flashes=[], label=(d,gloves)=>{
        heard.length=0; flashes.length=0; const popped=dbg.pops.length;
        sim.emit('punch',f.x,f.y+1,f.z,X.punchValue(d,gloves),f.id); run(10);
        return [heard.filter(n=>/^bb_(jab|punch|heavy|gloves)$/.test(n)).sort().join(),dbg.pops.length>popped?dbg.pops.at(-1):null,flashes[0]];
      };
      dbg.marks.push=function(...o){flashes.push(...o);return Array.prototype.push.apply(this,o);};
      sfx.at=name=>heard.push(name);
      assert.equal(X.punchValue(12,true),-13); assert.equal(JSON.stringify(X.punchHit(-13)),'{"took":12,"gloves":true}'); assert.equal(X.punchHit(.4),null);
      const [weak,none,small]=label(4), [normal]=label(10), [strong,shown,big]=label(55), [gloved]=label(20,true), [blocked,,blockedFlash]=label(0);
      assert.deepEqual([weak,normal,strong,gloved,blocked],['bb_jab','bb_punch','bb_heavy','bb_gloves,bb_punch','']);
      assert(none===null && shown,'only a big punch shows its damage');
      assert(big.r>small.r*2 && big.life<.1 && blockedFlash===undefined,'a short flash that grows with the hit');
      const before=dbg.pops.length; sim.emit('hurt',other.x,other.y+1,other.z,60,other.id); run(2);
      assert.equal(dbg.pops.length,before,'no number for damage that is not a punch');
      sfx.at=savedAt; delete dbg.marks.push;
    }
    // Blasts shake the camera as BombSquad's do: TNT five times as far as any other bomb, and nothing else shakes it.
    {
      const {jolt}=M.debug(), adds=[]; let a=jolt.a;
      Object.defineProperty(jolt,'a',{configurable:true,get:()=>a,set:x=>{if(x>a)adds.push(x-a);a=x;}});
      const blast=type=>{adds.length=0;sim.emit('blast',0,.35,5,X.BOMB_KEYS.indexOf(type),f.id);run(3);return adds.slice();};
      sim.emit('punch',f.x,f.y+1,f.z,X.punchValue(60),f.id); sim.emit('hurt',f.x,f.y+1,f.z,60,f.id); run(3);
      assert.equal(adds.length,0,'punches and hurts leave the camera still');
      const [bomb]=blast('normal'), [mine]=blast('mine'), [tnt]=blast('tnt');
      assert(Math.hypot(...jolt.p)>0,'the view moves');
      assert(Math.abs(mine-bomb)<1e-9 && Math.abs(tnt/bomb-5)<1e-9,'TNT shakes five times as hard as any other bomb');
      adds.length=0; sim.emit('blast',0,.35,5,0,f.id); sim.emit('blast',0,.35,5,0,f.id); run(3);
      assert.equal(adds.length,2,'shakes add up');
      delete jolt.a; jolt.a=a; run(90);
    }
    const previousAt=sfx.at,impacts=[];
    sfx.at=(name,...args)=>impacts.push([name,args.at(-1)]);
    sim.emit('bodySlam',0,0,0,.88,other.id);run(5);
    sfx.at=previousAt;
    assert.deepEqual(impacts.filter(([name])=>name==='bb_slam'||name==='bb_thud'),[['bb_slam',other.id]]);
    sim.apply(f,'shield');run(2);
    const shield=actor.icons.get('shield').userData.meter;
    assert.equal(shield.geometry.drawRange.count,360);
    assert.notEqual(actor.g.userData.dome.material,M.debug().men.get(other.id).g.userData.dome.material);
    const charge=actor.g.userData.dome.material.uniforms.charge;
    assert(charge.value>.95);
    f.shield=X.P.shield/2;run(2);
    assert(charge.value>.45 && charge.value<=.5);
    assert.equal(shield.geometry.drawRange.count,180);
    assert.equal(actor.shieldFlash,0,'passive drain stays quiet');
    sim.emit('shield',f.x,f.y+1,f.z,1,f.id);run(2);
    assert(actor.shieldFlash>0);
    const current=M.debug().live.men.get(f.id),holder=M.debug().live.men.get(other.id);
    current.fl|=32;holder.hold=f.id;holder.shield=X.P.shield/2;
    assert.match(M.hint(G.st,f.id,true),/damage shield.*50%/);
    holder.shield=0;assert.match(M.hint(G.st,f.id,false),/escape/);
    f.shield=0;run(2);
    assert(!actor.g.userData.dome.visible);
    f.hp=26;run(5);assert.equal(actor.pulse,0);
    f.hp=25;run(5);const slow=actor.pulse;assert(slow>0);
    f.hp=10;actor.pulse=0;run(5);assert(actor.pulse>slow);
    const skin=actor.g.userData.skin;
    const shader={fragmentShader:T.ShaderLib.phong.fragmentShader};
    skin.onBeforeCompile(shader);
    assert(shader.fragmentShader.includes('float grazing'),'clay finish hooks into the installed Phong shader');
    assert(shader.fragmentShader.includes('bbTurn'),'fighters are inked when no finishing pass runs');
    // The arena's baked shade: occluded corners, the sun's shadow and open, lit floor all appear.
    const baked=win.LM.Bomb.View.SHADE, px=baked.bbShade.value.image;
    assert(px.width>100 && px.height>60,'shade covers the arena');
    let ao=[255,0], sun=[255,0];
    for(let i=0;i<px.data.length;i+=4){
      ao=[Math.min(ao[0],px.data[i]),Math.max(ao[1],px.data[i])];
      sun=[Math.min(sun[0],px.data[i+2]),Math.max(sun[1],px.data[i+2])];
    }
    assert(ao[0]<190 && ao[1]>245 && sun[0]<60 && sun[1]===255,'baked occlusion and sun shadow vary');
    assert(skin.color.g<skin.color.r && skin!==M.debug().men.get(other.id).g.userData.skin);
    f.hp=100;run(1);assert.equal(skin.color.g,1);
    const pickup={id:934,type:'ice',x:0,y:.36,z:5,vy:0,age:0};
    sim.boxes.push(pickup);run(11);
    const cube=M.debug().boxes.get(pickup.id);
    assert(cube && cube.scale.x>1,'pickup pops into view');
    run(10);assert.equal(cube.scale.x,1);
    sim.boxes=sim.boxes.filter(b=>b!==pickup);run(1);
    assert(cube.scale.x<1 && cube.scale.x>0);
    run(10);assert(!M.debug().boxes.has(pickup.id));
    assert.equal(actor.icons.size,0);
  }
  document.pointerLockElement=canvas; IN.touch=false; Object.assign(IN,{keys:{},edge:{},tap:0,fire:false,alt:false}); run(12);
  const bi=()=>{const q=G.bi, o={mx:q[1]/100,mz:q[2]/100}; M.BUTTONS.forEach((b,i)=>o[b]=q[0]>>i&1); return o;};
  const only=k=>{const q=bi(); return M.BUTTONS.filter(b=>q[b]).join()===k;};
  assert(only(''));
  for(const [key,x,z] of [['KeyW',0,-1],['KeyS',0,1],['KeyA',-1,0],['KeyD',1,0]]){ send(win,'keydown',{code:key}); run(1); assert.deepEqual([bi().mx,bi().mz],[x,z],key); send(win,'keyup',{code:key}); run(1); }
  send(win,'keydown',{code:'KeyF'}); run(1); assert(only('punch'),'F punches'); send(win,'keyup',{code:'KeyF'}); run(12);
  send(canvas,'mousedown',{button:2}); run(1); assert(only('grab'),'right click grabs'); send(win,'mouseup',{button:2}); run(12);
  send(canvas,'mousedown',{button:0}); run(1); assert(only('punch'),'left click punches'); send(win,'mouseup',{button:0}); run(12); assert(only(''));
  send(win,'mousemove',{movementX:40,movementY:5}); send(win,'keydown',{code:'KeyE'}); run(1); assert(only('bomb'),'E pulls a bomb'); send(win,'keyup',{code:'KeyE'}); run(12); assert(only(''));
  assert(G.hs._.bomb.m.sim.man(test.pid).in.aim,'and the mouse aims it');
  // and it reaches the physics: you are holding a lit bomb a moment later
  assert(M.debug().bombs.size>0,'a bomb came out');
  const timed=[...M.debug().bombs.values()].find(o=>o.userData.wick);
  assert(timed,'standard bomb has a visible fuse');
  if(timed){
    assert(timed.userData.heat>0 && timed.userData.tint===0xffbb36,'fresh fuse casts warm light');
    const light=M.debug().stage.userData.fuseLight,quality=E.high;
    E.high=true;run(1);
    assert(light.visible && light.intensity>0 && light.position.toArray().every(Number.isFinite));
    E.high=false;run(1);
    assert(!light.visible && !light.intensity,'lower quality keeps the glow without a point light');
    E.high=quality;
    const y=timed.userData.lamp.position.y;
    run(4);
    assert(timed.userData.lamp.position.y<y,'spark follows a shortening wick');
  }
  assert(/[1-3]\.\d/.test(M.hint(G.st,test.pid,false)),'the hint counts the fuse');
  const lit=G.hs._.bomb.m.sim.bombs.find(b=>M.debug().bombs.get(b.id)===timed);
  lit.fuse=1.5;run(2);assert.equal(timed.userData.tint,0xff6012);
  lit.fuse=.8;run(2);assert.equal(timed.userData.tint,0xff2412);
  send(win,'keydown',{code:'Space'}); run(1); assert(only('jump')); send(win,'keyup',{code:'Space'}); run(12);
  send(win,'keydown',{code:'KeyW'}); run(1); send(win,'blur'); assert.equal(bi().mz,0,'losing the window lets go'); run(1);
  for(const [code,action] of [['KeyJ','punch'],['KeyK','bomb'],['KeyL','grab']]){
    send(win,'keydown',{code});send(win,'keyup',{code});run(1);
    assert(only(action),code+' survives a tap between frames');
    assert(select('#round-keys').hidden,'combat clears the controls card');
    run(12);assert(only(''));
  }
  // A keyboard/mouse conflict swaps the actions in this mode alone.
  const dialog=select('#bindings'), bindList=select('#bind-list');
  dialog.showModal=noop;
  send(select('#bind-open'),'click');
  for(const mode of Object.values(H.MODES))assert(select('#bind-mode').innerHTML.includes(mode.name));
  const chooseSlot=slot=>send(bindList,'click',{target:{closest:()=>({dataset:{slot}})}});
  chooseSlot('Mouse0');send(dialog,'keydown',{code:'KeyE'});
  assert.equal(win.LM.bindings.slot('ph','Mouse0'),'Mouse0');
  send(win,'keydown',{code:'KeyE'});run(1);assert(only('punch'));send(win,'keyup',{code:'KeyE'});run(12);
  send(canvas,'mousedown',{button:0});run(1);assert(only('bomb'));send(win,'mouseup',{button:0});run(12);
  chooseSlot('KeyW');send(dialog,'mousedown',{button:1});
  assert.equal(win.LM.bindings.slot('bomb','KeyW'),undefined);
  send(canvas,'mousedown',{button:1});run(1);assert.equal(bi().mz,-1);
  send(win,'mouseup',{button:1});run(1);assert.equal(bi().mz,0);
  send(select('#bind-reset'),'click');
  assert.equal(win.LM.bindings.slot('bomb','Mouse0'),'Mouse0');
  // touch
  const real=el=>{const c=new Set(); el.classList={add:k=>c.add(k),remove:k=>c.delete(k),contains:k=>c.has(k),toggle:(k,on)=>{(on===undefined?!c.has(k):on)?c.add(k):c.delete(k);}};};
  const [A,B2,C,D]=['a','b','c','duck'].map(k=>select('#tb-'+k)); [A,B2,C,D].forEach(real);
  IN.touch=true; test.renderHud(true); assert.deepEqual([A,B2,C].map(b=>b.textContent),['Punch','Bomb','Grab']);
  for(const b of [A,B2,C]) assert(!b.classList.contains('hide')); assert(D.classList.contains('hide'),'nothing to crouch for');
  const finger=(id,b)=>({target:{closest:()=>b},changedTouches:[{identifier:id,clientX:900,clientY:300,target:{closest:k=>/^\.tb$/.test(k)?b:null}}]});
  for(const [b,k] of [[A,'punch'],[B2,'bomb'],[C,'grab']]){ send(b,'touchstart',finger(5,b)); run(1); assert(bi()[k],k+' button'); send(b,'touchend',finger(5,b)); run(14); assert(!bi()[k],k+' let go'); }
  IN.touch=false; document.pointerLockElement=null; X.Brain.prototype.think=think;
  // events and results have words
  const c={G,s:G.st,id:test.pid,name:id=>id,feed:noop,say:noop,toast:noop,mark:noop};
  for(const e of [[1,'k',test.pid,'',0,-9,0,'fall'],[1,'k',test.pid,'zz',0,0,0,'blast'],...['capture','touch','goal','touchdown','fieldgoal','point','flagHome','lap','cut','wave','clear','leak'].map(k=>[1,'bn',k,'red',test.pid])]) assert.equal(M.event(e,c),true,e.join());
  for(const w of ['b:','b:red','b:us','b:lost','b:'+test.pid]){ const r=M.result(w,G.st,test.pid); assert(r[0]&&r[1]&&typeof r[2]!=='object',w); }
  // A guest sees motion between snapshots, never past the newest, and nothing left over after leaving.
  const host=JSON.parse(JSON.stringify(H.pub(G.hs).bb)), clock={at:t}; win.performance={now:()=>clock.at};
  const g={...G.st,rd:G.st.rd+50,bb:null}, id=host.f[0][0], xs=[];
  const paint=()=>{ M.frame({G,s:g,id:test.pid,dt:.016,host:false,hs:null,rem:30,inPlay:true,touch:false,color:()=>0xffffff,name:q=>q,say:noop,toast:noop,feed:noop,mark:noop}); };
  for(let i=0;i<40;i++){ const s=JSON.parse(JSON.stringify(host)); s.r=g.rd; s.t=host.t+i*.05; s.f[0][4]=i*20; g.bb=s; for(let j=0;j<3;j++){ clock.at+=50/3; paint(); xs.push(M.debug().shown.men.get(id).x); } }
  const late=xs.slice(60); for(let i=1;i<late.length;i++){ const d=late[i]-late[i-1]; assert(d>0 && d<.14,'steady motion, step '+d.toFixed(3)); }
  assert(late.at(-1)<=39*.2+1e-6,'never guesses ahead'); assert(late.at(-1)>39*.2-.9,'and is only a moment behind: '+late.at(-1));
  let previous;
  for(let i=0;i<14;i++){
    const s=JSON.parse(JSON.stringify(host)); s.r=g.rd; s.t=host.t+2+i*.05;
    const x=10*i;
    s.f[0][17]=[x-30,300,0,x,350,0,x+40,390,0]; g.bb=s;
    for(let j=0;j<3;j++){clock.at+=50/3; paint();}
    const limbs=M.debug().men.get(id).limbs;
    if(i===9) previous=limbs.map(l=>l.upper.quaternion.clone());
    if(i===13) assert(limbs.length===4 && limbs.every((l,j)=>previous[j].angleTo(l.upper.quaternion)>.001 && Number.isFinite(l.point.y)),'independent limb motion');
  }
  let stoodUp=false;
  for(let i=0;i<16;i++){
    const s=JSON.parse(JSON.stringify(host)); s.r=g.rd; s.t=host.t+2.7+i*.05;
    s.f[0][17]=null; s.f[0][11]=0; g.bb=s;
    for(let j=0;j<3;j++){clock.at+=50/3; paint(); stoodUp ||= !!M.debug().men.get(id).rise;}
  }
  assert(stoodUp && !M.debug().men.get(id).rise && !M.debug().men.get(id).limbs,'recovers to locomotion');
  // Even if all fall events were evicted, a snapshot must restore one
  // scream per player. A subsequent event for that drop must not repeat it.
  const savedAt=sfx.at, cries=[], savedStop=sfx.stopFighter, stops=[];
  sfx.stopFighter=who=>{if(who===id)stops.push(who);};
  sfx.at=(name,...args)=>{if(name.startsWith('bb_fall'))cries.push(args.at(-1));};
  for(let i=0;i<3;i++){
    const s=JSON.parse(JSON.stringify(host));s.r=g.rd;s.t=host.t+3.43+i*.025;
    s.f[0][16][10]=1;
    s.e=i===0?[]:[[999,X.KINDS.indexOf('falling'),1,-1,1,1,id]];
    g.bb=s;clock.at+=25;paint();
  }
  sfx.at=savedAt;
  assert.deepEqual(cries,[id]);
  // Render a remote knockout through blackening, disappearance and respawn.
  for(let i=0;i<54;i++){
    const s=JSON.parse(JSON.stringify(host));s.r=g.rd;s.t=host.t+3.5+i*.05;
    if(i<47){
      s.f[0][11]=64;s.f[0][16][11]=i*5;
      s.f[0][17]=[0,30,0,50,28,0,100,30,0];
    }else{s.f[0][11]=1;s.f[0][17]=null;}
    g.bb=s;
    for(let j=0;j<3;j++){clock.at+=50/3;paint();}
    const actor=M.debug().men.get(id);
    if(i===23)assert(stops.length,'a death snapshot cuts the falling voice even without a die event');
    if(i===46)stops.length=0;
    if(i===23)assert(actor.ash.mat.color.r<.02 && actor.g.userData.tilt.visible);
    if(i===46)assert(!actor.g.userData.tilt.visible);
    if(i===53)assert(!actor.ash && actor.g.userData.tilt.visible);
  }
  assert(stops.length,'respawning clears any remaining death voice');
  sfx.stopFighter=savedStop;
  const swings=[];
  sfx.at=name=>{if(name==='bb_swing')swings.push(M.debug().shown.men.get(id).punch);};
  for(let i=0;i<10;i++){
    const s=JSON.parse(JSON.stringify(host));s.r=g.rd;s.t=host.t+6.2+i*.05;
    s.f[0][13]=i<3?0:Math.max(0,26-5*(i-3));
    s.e=i<3?[]:[[1001,X.KINDS.indexOf('swing'),1,1,1,1,id]];
    g.bb=s;
    for(let j=0;j<3;j++){clock.at+=50/3;paint();}
  }
  sfx.at=savedAt;
  assert(swings.length===1 && swings[0]>.2,'swing cue plays once at the start of the rendered punch');
  // A held guest can be back in local prediction before the escape reaches playback.
  const holderId=host.f.find(row=>row[0]!==test.pid)[0];
  for(const shield of [false,true]){
    const heard=[],base=1100+Number(shield)*10;
    sfx.at=(name,...args)=>heard.push([name,args.at(-1)]);
    for(let i=0;i<12;i++){
      const s=JSON.parse(JSON.stringify(host));s.r=g.rd;s.t=host.t+6.7+Number(shield)*.6+i*.05;
      s.e=[[base,X.KINDS.indexOf('grab'),0,1,0,1,holderId]];
      if(i>=4)s.e.push(
        [base+1,X.KINDS.indexOf(shield?'shield':'hurt'),0,1,0,shield?1:6,holderId],
        [base+2,X.KINDS.indexOf('swing'),0,1,0,2,test.pid],
        [base+3,X.KINDS.indexOf('punch'),0,1,0,shield?0:.35,test.pid]);
      g.bb=s;
      for(let j=0;j<3;j++){clock.at+=50/3;paint();}
    }
    const cues=heard.filter(([name])=>/^bb_(attack|hurt|shield|punch|grab|swing)/.test(name));
    assert.deepEqual(cues,[[shield?'bb_shield':'bb_hurt'+M.debug().men.get(holderId).hero,holderId],
      ['bb_attack'+M.debug().men.get(test.pid).hero,test.pid],['bb_punch',test.pid]]);
  }
  sfx.at=savedAt;
  // A close duel zooms in. A split or a motion preference restores the base frame.
  {
    const saved=G.reduce;G.reduce=false;
    const f=M.debug().shown, original=[f.men,f.bombs,f.g];
    f.g={k:'dm'};f.bombs=new Map();
    f.men=new Map([[-1,{x:-1,y:0,z:0,vx:0,vy:0,vz:0}],[1,{x:1,y:0,z:0,vx:0,vy:0,vz:0}]]);
    const camera=()=>M.camera({G,s:g,id,dt:1/60},[0,0,0]);
    for(let i=0;i<140;i++)camera();
    assert(M.debug().focus.k>.1);
    const close=M.debug().focus.k;
    f.bombs.set(17,{x:-10,z:6,y:1,vx:-15,vz:1});camera();
    assert(M.debug().focus.k>0 && M.debug().focus.k<close,'a predicted threat eases the camera back');
    f.men.get(1).x=22;camera();assert.equal(M.debug().focus.k,0);
    G.reduce=true;camera();assert.equal(M.debug().focus,null);
    [f.men,f.bombs,f.g]=original;G.reduce=saved;
  }
  // A recorded finish rewinds only the displayed scene, and reduced motion skips it.
  for(const reduced of [false,true]){
    const saved=G.reduce;G.reduce=reduced;
    g.rd++;g.ph='play';
    for(let i=0;i<45;i++){
      g.bb=JSON.parse(JSON.stringify(host));g.bb.r=g.rd;g.bb.t=i*.05;
      g.bb.f[0][4]=i*10;clock.at+=50;paint();
    }
    g.ph='end';g.win='b:red';paint();clock.at+=500;paint();
    assert.equal(M.debug().replaying,!reduced);
    if(!reduced)assert(M.debug().shown.t<M.debug().live.t);
    clock.at+=3600;paint();assert(!M.debug().replaying);
    G.reduce=saved;
  }
  const savedPlay=sfx.play, results=[];
  sfx.play=name=>results.push(name);
  for(const side of ['red','blue','']){
    g.rd++;g.ph='play';g.bb.r=g.rd;paint();
    results.length=0;
    g.ph='end';g.win='b:'+side;paint();paint();
    assert.deepEqual(results,side?['bb_round','bb_say_'+side]:['bb_round']);
  }
  sfx.play=savedPlay;
  win.performance=wall; t=wall.now(); test.leave(); assert.equal(M.debug().key,''); assert.equal(M.debug().men.size,0);
}
// Wobble Royale controls: arms follow the held buttons, the aim follows the mouse, and touch has the same three arms.
if(want('brawl')){
  const X=win.LM.brawl, B=win.LM.Brawl, canvas=select('#c');
  const send=(el,k,e={})=>{for(const f of el.on[k]||[]) f({preventDefault:noop,stopPropagation:noop,target:el,button:0,...e});};
  const run=(n,step=16)=>{for(let i=0;i<n;i++) test.frame(t+=step);};
  const bi=()=>B.unpackInput(G.bi), hands=()=>{const i=bi(); return [i.gl,i.gr].join('');};
  test.enterRoom('SOLO',true,'brawl',true); test.netStep(); H.start(G.hs,G.ros); test.netStep(); G.hs.ph='play'; G.hs.rem=60; test.netStep();
  assert.equal(G.st.ph,'play'); document.pointerLockElement=canvas; IN.touch=false; IN.tap=0; run(2);
  send(canvas,'mousedown',{button:0}); run(1); assert.equal(hands(),'10','left button, left arm');
  send(canvas,'mousedown',{button:2}); run(1); assert.equal(hands(),'11','both at once');
  send(win,'mouseup',{button:0}); run(1); assert.equal(hands(),'01','each lets go on its own');
  const kick=()=>bi().kick; for(const k of ['KeyE','ShiftLeft']){ IN.keys[k]=true; run(1); assert.equal(kick(),1,k+' kicks'); IN.keys[k]=false; run(1); assert.equal(kick(),0); } run(14);
  // the aim answers on the next frame, and a violent flick is limited instead of ignored
  for(let i=0;i<4;i++) send(win,'mousemove',{movementX:1,movementY:0});
  const yaw=()=>bi().yaw, turn=(x)=>{const a=yaw(); send(win,'mousemove',{movementX:x,movementY:0}); run(1); return Math.abs(Math.atan2(Math.sin(yaw()-a),Math.cos(yaw()-a)));};
  assert(Math.abs(turn(100)-.24)<.02); assert(Math.abs(turn(900)-.528)<.02,'a huge flick still turns');
  assert(X.debug().arms.sw.speed>B.SWING.rate,'the page knows it is swinging'); assert(X.debug().arms.r>.3);
  // losing the window lets go of everything, without waiting for a frame that may never come
  IN.keys.KeyW=true; run(1); assert(Math.hypot(bi().mx,bi().mz)>.9);
  send(win,'blur'); assert.equal(hands(),'00'); assert.equal(Math.hypot(bi().mx,bi().mz),0);
  // touch: both arms, or one each, and dragging the same thumb aims
  const real=el=>{const c=new Set(); el.classList={add:k=>c.add(k),remove:k=>c.delete(k),contains:k=>c.has(k),toggle:(k,on)=>{(on===undefined?!c.has(k):on)?c.add(k):c.delete(k);}};};
  const A=select('#tb-a'), L=select('#tb-duck'), R=select('#tb-s'), pad=select('#touch'); [A,L,R].forEach(real);
  IN.touch=true; test.renderHud(true);
  assert.equal(A.textContent,'Both'); assert.equal(L.textContent,'Left'); assert.equal(R.textContent,'Right'); assert.equal(select('#tb-b').textContent,'Kick');
  for(const b of [A,L,R]) assert(!b.classList.contains('hide'));
  const finger=(id,x,b)=>({target:{closest:k=>b&&/arm/.test(k)&&b.classList.contains('arm')?b:null},changedTouches:[{identifier:id,clientX:x,clientY:300,target:{closest:k=>b&&/arm|^\.tb$/.test(k)?b:null}}]});
  for(const [b,want] of [[A,'11'],[L,'10'],[R,'01']]){
    send(b,'touchstart',finger(5,900,b)); run(1); assert.equal(hands(),want,b.textContent);
    send(pad,'touchmove',finger(5,900,b)); const a=yaw(); send(pad,'touchmove',finger(5,860,b)); run(1); assert(Math.abs(yaw()-a)>.3,b.textContent+' drag swings');
    send(b,'touchend',finger(5,860,b)); run(1); assert.equal(hands(),'00'); assert.equal(IN.look,null,'the thumb is free again');
  }
  // a second thumb takes over the aim when the first one lifts
  send(L,'touchstart',finger(5,800,L)); send(pad,'touchmove',finger(5,800,L)); send(R,'touchstart',finger(6,900,R)); run(1); assert.equal(hands(),'11');
  send(L,'touchend',finger(5,800,L)); send(pad,'touchmove',finger(6,900,R)); const a=yaw(); send(pad,'touchmove',finger(6,940,R)); run(1);
  assert(Math.abs(yaw()-a)>.3); assert.equal(hands(),'01'); send(R,'touchend',finger(6,940,R)); run(1); assert.equal(hands(),'00');
  IN.touch=false;
  // a guest sees their own arm follow the mouse before the host has answered, and nothing else moves
  const N=B.PARTS.length, rest=new Float32Array(N*7);
  B.PARTS.forEach((p,i)=>{rest.set(p.center,i*7); rest[i*7+6]=1;});
  const s=JSON.parse(JSON.stringify(G.st)), id=test.pid, snap=(time,flags=0)=>{s.wb=[time,time,{[id]:B.packPose(rest,flags,100)},'',[]];};
  const guest=()=>X.frame({G,s,id,dt:.016,host:false,hs:null,rem:30,inPlay:true,touch:false,color:()=>0xffffff,name:()=>'me',say:noop,toast:noop,feed:noop,mark:noop,sound:noop});
  X.close(); snap(1); guest(); snap(1.05);
  s.wb[4]=[[1,X.SOUNDS.indexOf('brawl_hit_heavy'),0,1,0,.9,.8,.1,.3]];
  guest();
  const aim=(gr,yaw)=>{for(let i=0;i<30;i++) X.control({IN:{keys:{},edge:{},jx:0,jy:0,fire:false,alt:!!gr,touch:false},m:{yaw,pitch:-.24},dt:.016});};
  const fist=()=>{const x=X.debug().shown.men.get(id).xf; return [x[6*7],x[6*7+2]];}, chest=()=>[...X.debug().shown.men.get(id).xf.slice(7,14)].map(v=>v.toFixed(2)).join();
  aim(0,Math.PI); guest(); const idle=fist(), body=chest();
  aim(1,Math.PI); guest(); const ahead=fist(); assert(ahead[1]>idle[1]+.25,'reaches forward at once');
  aim(1,Math.PI/2); guest(); assert(fist()[0]<ahead[0]-.2 || fist()[0]>ahead[0]+.2,'and follows a turn'); assert.equal(chest(),body);
  X.close(); snap(1,B.FLAGS.KO); aim(1,Math.PI); guest(); assert(Math.abs(fist()[1]-idle[1])<.05,'a knocked-out body stays limp');
  test.leave();
  console.log('Brawl arm controls OK');
}
}).catch(e=>{console.error(e);process.exit(1);});
