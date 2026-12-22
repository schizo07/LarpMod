'use strict';
const assert = require('assert').strict;
global.window = {THREE:{Raycaster:class {}, MeshLambertMaterial:class {}, MeshBasicMaterial:class {}}};
require('../src/maps.js');
require('../src/maps2.js');
require('../src/core.js');
const LM = window.LM;
let world, visible = true;
LM.E = {
  propInfo:LM.E.propInfo,
  loadMap(key) {
    // TTT uses a clear test floor. Trash and Flood use the actual arena dimensions.
    const def = ['trash','flood','dr','slash','bomb','dodge'].some(mode => H.mapsFor(mode).includes(key)) ? LM.MAPS[key]() : {};
    world = { def, props:[], spawns: def.spawns || [[0,0],[4,0],[0,4],[4,4]] };
  },
  world: () => world,
  groundAt:()=>0, ray:()=>null,
  los: () => visible,
  freeSpot: () => [0,0,0],
  move() {},
  path: () => [],
};
require('../src/modes.js');
const H = LM.H;
function round(mode, n, map) {
  const hs = H.newState(mode), ros = new Map();
  for (let i=0; i<n; i++) ros.set('p'+i, { name:'Player'+i, cl:i, p:[0,0,0,0,0], a:{s:1,n:0,l:[]} });
  H.setMap(hs,map);
  H.start(hs,ros);
  const step = (dt=.05) => H.tick(hs,ros,dt);
  const act = (id,...args) => {
    const a = ros.get(id).a;
    a.l = [[++a.n,...args]];
    step();
  };
  const role = t => [...ros.keys()].find(id => hs.pl[id].t === t);
  step();
  return { hs,ros,step,act,role };
}
{
  const {hs,ros,step,act,role} = round('ttt',4,'office');
  assert.ok(Object.values(hs.pl).every(p=>!p.t));
  act('p0','take');
  assert.equal(hs.pl.p0.gn,1);
  assert.equal(hs.gd.length,0,'four players share one starting rifle');
  act('p0','s','p1');
  assert.equal(hs.pl.p1.hp,100);
  hs.rem=0; step();
  const t=role('t'), d=role('d'), i=role('i');
  assert.ok(t && d && i);
  act(i,'buy',0);
  assert.ok(!hs.pl[i].br);
  act(t,'buy',2);
  assert.equal(hs.pl[t].lo,0);
  visible=false;
  act(t,'blade',i);
  assert.equal(hs.pl[i].hp,100);
  visible=true; step(.8);
  act(t,'blade',i);
  assert.equal(hs.bd[0][4],0);
  assert.equal(hs.pl[t].lo,1);
  act(d,'inspect',i);
  assert.equal(hs.bd[0][4],1);
  assert.equal(hs.pl[d].st[0],t);
  const snapshot=H.fix(JSON.parse(JSON.stringify(H.pub(hs))));
  assert.equal(snapshot.bd.length,1);
  assert.equal(snapshot.pl[d].st[0],t);
  for (let n=0;n<5 && hs.ph==='play';n++) { act(d,'s',t); step(.4); }
  assert.equal(hs.win,'i');
  assert.equal(hs.pl[d].lo,2);
  assert.equal(ros.size,4);
}
{
  const {hs,step,act,role} = round('ttt',3,'house');
  hs.rem=0; step();
  assert.equal(role('d'),undefined);
  for (const id of Object.keys(hs.pl).filter(id=>id!==role('t'))) {
    for (let n=0;n<3;n++) { act(role('t'),'s',id); step(.4); }
  }
  assert.equal(hs.win,'t');
}
{
  const {hs,step,act,role} = round('ttt',8,'office');
  hs.rem=0; step();
  assert.equal(Object.values(hs.pl).filter(p=>p.t==='t').length,2);
  const d=role('d'), i=role('i');
  act(i,'s',d);
  assert.equal(hs.pl[d].hp,66);
  hs.rem=0; step();
  assert.equal(hs.win,'i');
  assert.equal(hs.pl[i].karma,966);
  hs.rem=0; step();
  assert.equal(hs.pl[i].karma,966);
  assert.equal(hs.pl[i].penalty,0);
}
{
  const {hs,ros,step,role} = round('ttt',4,'office');
  hs.rem=0; step();
  const t=role('t');
  ros.delete(t);
  hs.bots[t]={x:1,y:0,z:0,yaw:0};
  for (let i=0;i<50;i++) step();
  assert.ok(!hs._.ai[t].exposed, 'traitor waits while everyone is watching');
  hs.rem=hs.cfg.ttt.time-26;
  for (let i=0;i<40;i++) step();
  assert.ok(!hs._.ai[t].exposed,'no predictable public attack at 25 seconds');
  hs.rem=29;
  for (let i=0;i<40;i++) step();
  assert.ok(hs._.ai[t].exposed, 'traitor eventually attacks even in a crowd');
}
function court(n=2) {
  const game=round('dodge',n,'bakery'), {hs,ros,act,step,role}=game;
  for (const [id,r] of ros) {
    const [x,z,yaw]=hs.pl[id].sp;
    assert.ok(z*Math.cos(yaw)>0);
    r.p=[x,0,z,yaw,0];
  }
  const red=role('red'), blue=role('blue');
  act(red,'pie',0,0);
  assert.equal(hs.pies.length,0,'no throws before the whistle');
  hs.rem=0; step();
  return {...game,red,blue};
}
{
  const {hs,ros,red,blue,act,step}=court();
  act(red,'pie',Math.PI,0);
  assert.equal(hs.pies.length,0,'face the opposing team');
  act(red,'pie',0,0); act(red,'pie',0,0);
  assert.equal(hs.pies.length,1,'reload enforced');
  const migrated=H.fix(JSON.parse(JSON.stringify(H.pub(hs))));
  for(let i=0;i<10;i++) {step(); H.tick(migrated,ros,.05);}
  assert.equal(hs.win,'red'); assert.equal(migrated.win,'red');
  assert.equal(hs.pl[blue].al,0);
  assert.equal(hs.pl[red].sc,2);
}
{
  const {hs,red,blue,act,step}=court();
  act(red,'pie',0,0);
  for(let i=0;i<6;i++) step();
  act(blue,'catch');
  for(let i=0;i<4;i++) step();
  assert.equal(hs.win,'blue','timed catch eliminates thrower');
  assert.equal(hs.pl[blue].sc,2);
}
{
  const {hs,red,blue,act,step}=court();
  act(blue,'catch'); act(red,'pie',0,0);
  for(let i=0;i<7;i++) step();
  act(blue,'catch'); step(); step();
  assert.equal(hs.win,'red','early catch cannot be spammed');
}
{
  const {hs,red,blue,ros,step}=court();
  for(const id of [red,blue]) ros.get(id).a.l=[[++ros.get(id).a.n,'pie',ros.get(id).p[3],0]];
  for(let i=0;i<12;i++) step();
  assert.equal(hs.win,'draw','simultaneous hits');
}
{
  const {hs,ros,red,act,step}=court(4);
  const blue=Object.keys(hs.pl).find(id=>hs.pl[id].t==='blue' && ros.get(id).p[0]===ros.get(red).p[0]);
  const teammate=Object.keys(hs.pl).find(id=>id!==red && hs.pl[id].t==='red');
  ros.get(teammate).p=[ros.get(red).p[0],0,4,0,0];
  act(red,'pie',0,0);
  for(let i=0;i<12;i++) step();
  assert.equal(hs.pl[teammate].al,1);
  assert.equal(hs.pl[blue].al,0);
  hs.rem=0; step(); assert.equal(hs.win,'red');
}
{
  const {hs,step}=court(5);
  const team=()=>Object.keys(hs.pl).filter(id=>hs.pl[id].t==='blue');
  const first=team(); assert.equal(first.length,2);
  hs.rem=0; step(); hs.rem=0; step();
  assert.notDeepEqual(team(),first);
}
for (const key of H.mapsFor('trash')) {
  const bin=LM.MAPS[key]().bin;
  for (const eye of [7,7.6,8.2]) {
    const [,z]=H.landing(0,-.12,Math.PI,-Math.atan2(eye,8.12),bin,0,eye);
    assert.ok(Math.abs(z-8)<.001, 'landing follows the crosshair at different eye heights');
  }
  for (let i=0;i<H.junk.length;i++) {
    const {hs,ros,step,act,role}=round('trash',2,key);
    const boss=role('boss'), v=role('v');
    assert.equal(hs.pl[boss].sp[3],6);
    ros.get(boss).p=[0,6,-2,Math.PI,0];
    ros.get(v).p=[0,0,8,0,0];
    hs.rem=0; step();
    const pitch=-Math.atan2(7.6,10);
    act(v,'throw',i,Math.PI,pitch);
    assert.equal(hs.junk.length,0);
    act(boss,'throw',i,Math.PI,pitch);
    act(boss,'throw',i,Math.PI,pitch);
    assert.equal(hs.junk.length,1);
    assert.equal(hs.cfg.trash.time,60);
    assert.ok((8-H.junk[i][3])/hs.junk[0][7]<.55,'fast mid-bin landing');
    assert.equal(hs.stock[i],H.junk[i][4]-1);
    for (let k=0;k<40 && hs.ph==='play';k++) step();
    assert.equal(hs.win,'boss',key+' '+H.junk[i][0]);
    hs.rem=0; step();
    assert.equal(role('boss'),v);
    assert.notEqual(hs.map,key);
  }
  const {hs,step}=round('trash',3,key);
  hs.rem=0; step(); hs.rem=0; step();
  assert.equal(hs.win,'v');
  const game=round('trash',2,key);
  game.hs.rem=0; game.step();
  game.ros.get(game.role('boss')).p=[0,6,-.12,Math.PI,0];
  game.ros.get(game.role('v')).p=[-6,0,3,0,0];
  game.act(game.role('boss'),'throw',0,Math.PI,-.4);
  const migrated=H.fix(JSON.parse(JSON.stringify(H.pub(game.hs))));
  let bounced=false;
  for(let k=0;k<40;k++) {
    H.tick(migrated,game.ros,.05);
    const a=migrated.junk[0];
    if(a[7]<0) bounced=true;
    assert.ok(a[3]>=H.junk[0][2] && a[4]<=world.def.bin[1]-H.junk[0][3]);
  }
  assert.ok(bounced);
  migrated.stock.fill(0);
  for(let k=0;k<90;k++) H.tick(migrated,game.ros,.05);
  assert.equal(migrated.win,'v');
  const pile=round('trash',2,key);
  pile.hs.rem=0; pile.step();
  pile.hs.junk=[[1,4,0,.85,4,0,0,9,0],[2,0,0,.45,6.45,0,0,0,0]];
  pile.step();
  assert.ok(pile.hs.junk[1][7]>pile.hs.junk[0][7], 'car launches the barrel');
}
{
  const {hs,ros,step,role,act}=round('mur',5,'house');
  hs.rem=0; step();
  const killer=role('m');
  assert.equal(hs.pl[killer].hidden,1);
  act(killer,'k',role('i'));
  assert.ok(Object.values(hs.pl).every(p=>p.al===1));
  act(killer,'hideKnife');
  assert.equal(hs.pl[killer].hidden,0);
  act(killer,'hideKnife');
  ros.get(killer).p=[6,0,6,0,0];
  hs.pl[killer].br=4;
  for(let i=0;i<7;i++){ hs.lt=[[6,6,0]]; step(); }
  assert.equal(hs.lt.length,0);
  assert.equal(hs.pl[killer].gn,0);
  assert.equal(hs.pl[killer].sc,1);
  for(let i=0;i<100;i++) step();
  assert.equal(hs.pl[killer].br,0);
  assert.equal(hs.lt.length,0,'no instant clue respawn');
}
{
  const {hs,ros,step,role,act}=round('gw',2,'yard');
  hs.jobs=[[5,0,0],[10,0,0],[15,0,0],[20,0,0]];
  const local=hs._.npc[0];
  Object.assign(local,{x:5,z:0,y:0,ai:{bs:'job',goal:hs.jobs[0],tm:35}});
  hs._.npc=[local];
  const id=role('h'), p=hs.pl[id], h=ros.get(id);
  hs.rem=0; step();
  h.p=[5,0,0,0,0];
  const advance=n=>{for(let i=0;i<n*20;i++) step();};
  advance(2);
  assert.ok(local.ai.station>=1.9,'townsperson stops at the same station');
  h.p[0]=0; step(); assert.equal(p.work,0);
  advance(2);
  assert.equal(local.ai.bs,'pause');
  assert.equal(hs.reports.length,0,'townsfolk do not trigger reports');
  act(role('s'),'s','n'+local.i);
  assert.equal(hs._.npc.length,0);
  assert.equal(hs.ev.find(e=>e[1]==='nk')[7],local.sk,'death event retains NPC appearance');
  h.p[0]=5; advance(3);
  assert.equal(p.done,1);
  assert.equal(hs.reports[0][3],10);
  assert.equal(Math.round(hs.rem),hs.cfg.gw.time-15);
  advance(9);
  assert.ok(!hs.ev.some(e=>e[1]==='report'));
  advance(1); assert.equal(hs.reports[0][3],0);
  assert.equal(hs.ev.filter(e=>e[1]==='report' && e[2]===0).length,1);
  assert.equal(hs.reports.length,1,'one reward per station');
  h.p[0]=20; advance(3);
  assert.equal(hs.reports[1][3],0);
  assert.ok(hs.ev.some(e=>e[1]==='report' && e[2]===3));
  assert.equal(Math.round(hs.rem),hs.cfg.gw.time-48);
  advance(55); assert.equal(hs.reports[0][4],-1);
}
{
  const {hs,ros,step}=round('bomb',3,'gym');
  hs.rem=0; step(); hs.bh='p0'; hs.bt=.01;
  ros.get('p1').p=[2,0,-1,0,0];
  ros.get('p2').p=[-6,0,1,0,0];
  step();
  const blast=hs.ev.find(e=>e[1]==='x');
  assert.deepEqual(blast.slice(6),[['p1'],[[2,0,-1]]]);
}
{
  window.THREE={Vector3:class {}};
  const {hs,ros,step,act}=round('bomb',2,'gym');
  assert.deepEqual(hs.nf,[20,20]);
  hs.rem=0; step(); hs.bh='p0'; hs.bt=15; hs._.bc=0; hs._.roll=1;
  ros.get('p1').p=[0,0,-8,0,0];
  const view=H.bombView(), held=H.pub(hs);
  view.launch(held,ros.get('p0').p,0,1,0,0);
  assert.deepEqual(view.frame(held,0),[0,1.2,-.5]);
  const early=view.frame(held,.1);
  assert.ok(early[2]<-2,'release moves before host confirmation');
  act('p0','th',0,1,0);
  assert.equal(hs._.roll,0);
  const snapshot=H.pub(hs), saved=JSON.stringify(snapshot);
  const confirmed=view.frame(snapshot,.12);
  assert.ok(confirmed[2]<early[2] && confirmed[2]>early[2]-.55,'late acknowledgement keeps forward motion');
  assert.equal(view.pending,false);
  const remote=H.bombView();
  let last=remote.frame(snapshot,0);
  for(let i=1;i<=6;i++) {
    const next=remote.frame(snapshot,i/120);
    assert.ok(next[2]<last[2],'remote throw moves between host ticks');
    last=next;
  }
  assert.deepEqual(remote.frame(snapshot,.4),remote.frame(snapshot,.8),'prediction stops on stalled connection');
  assert.equal(JSON.stringify(snapshot),saved,'rendering leaves network state untouched');
  const migrated=JSON.parse(saved), velocity=migrated.bv.slice(0,3);
  assert.deepEqual(H.fix(migrated)._.bv,velocity);
  for(let i=0;i<8;i++) step();
  assert.equal(hs.bh,'p1','level throw tags target');
  assert.equal(view.frame(H.pub(hs),.5),null,'tag clears prediction');
  view.launch(held,ros.get('p0').p,0,1,0,1);
  assert.equal(view.frame(held,1.7),null,'unconfirmed throw expires');
  assert.ok(hs._.bc>0,'direct pass cooldown still active');
  act('p1','th',0,1,.5);
  assert.ok(hs.bp[1]>1.7,'looking up lobs the bomb');
}
{
  const {hs,ros,step,role}=round('dr',2,'sky');
  const id=role('r');
  ros.get(id).p=[0,0,world.def.finishZ+1,0,0];
  hs.rem=0; step();
  assert.equal(hs.fn,0,'a pre-round position cannot win the race');
  hs.rem-=30; step();
  assert.equal(hs.fn.w,id);
}
{
  const original=LM.E.freeSpot;
  let i=0;
  LM.E.freeSpot=()=>[4*(1+(i++ % 12)),5,i%2?3.3:0];
  const {hs,ros,step}=round('mur',5,'foundry');
  LM.E.freeSpot=original;
  assert.equal(hs.lt.length,9);
  assert.equal(new Set(hs.lt.map(l=>l[2])).size,2);
  const id=Object.keys(hs.pl).find(id=>hs.pl[id].t==='i' && !hs.pl[id].gn);
  hs.rem=0; step();
  for(let n=0;n<7;n++){
    const [x,z,y]=hs.lt[0];
    ros.get(id).p=[x,y,z,0,0]; step();
  }
  assert.equal(hs.pl[id].gn,1);
  assert.equal(hs.lt.length,2);
}
{
  const {hs,ros,step,act}=round('slash',4,'shift');
  hs.rem=0; step();
  const owner=name=>Object.keys(hs.pl).find(id=>hs.pl[id].power===name);
  const medic=owner('Mend'), runner=owner('Burst'), tech=owner('Focus');
  act(medic,'power'); assert.equal(hs.pl[medic].cooldown,0);
  hs.pl[medic].hp=50; act(medic,'power'); assert.equal(hs.pl[medic].hp,100);
  act(runner,'power'); assert.ok(hs.pl[runner].active>0);
  const f=hs.fz[0];
  ros.get(tech).p=[f.x,f.y,f.z,0,0];
  act(tech,'power'); act(tech,'repair',0);
  for(let i=0;i<120;i++) step();
  assert.equal(f.in,1);
  assert.equal(hs.pl[runner].active,0);
}
for (const map of H.mapsFor('slash')) {
  const {hs,ros,step,act,role}=round('slash',3,map);
  const killer=role('k'), [a,b]=[...ros.keys()].filter(id=>id!==killer);
  const wait=seconds=>{for(let i=0;i<seconds*20;i++) step();};
  hs.rem=0; step();
  assert.notEqual(hs.pl[a].power,hs.pl[b].power);
  assert.ok(['Rush','Shroud','Sense'].includes(hs.pl[killer].power));
  act(killer,'power');
  const left=hs.pl[killer].cooldown;
  act(killer,'power');
  assert.ok(left>0 && hs.pl[killer].cooldown<left,'cannot refresh power early');
  const upper=hs.fz[0];
  assert.ok(upper.y>0);
  ros.get(a).p=[upper.x,0,upper.z,0,0];
  act(a,'repair',0);
  assert.equal(upper.progress,0,'no repairs through floors');
  ros.get(a).p=[0,0,0,0,0];
  act(killer,'k',a);
  assert.equal(hs.pl[a].hp,50);
  wait(2); act(killer,'k',a);
  assert.ok(hs.pl[a].down);
  act(b,'rescue',a); wait(4);
  assert.equal(hs.pl[a].down,0);
  assert.equal(hs.pl[a].revives,1);
  for(let i=0;i<hs.need;i++) {
    const f=hs.fz[i];
    for(const id of [a,b]) {
      ros.get(id).p=[f.x,f.y,f.z,0,0];
      act(id,'repair',i);
    }
    wait(6);
    assert.equal(f.in,1,'cooperative repairs');
  }
  assert.equal(hs.gate,1);
  ros.get(a).p=[5,0,world.def.exitZ-1,0,0];
  step(); assert.equal(hs.pl[a].al,1,'must cross inside the lane');
  ros.get(a).p=[0,0,world.def.exitZ-1,0,0];
  ros.get(b).p=[0,0,1-world.def.exitZ,0,0];
  step(); assert.equal(hs.win,'s');
  for (const id of [a,b]) assert.equal(hs.pl[id].al,2);
  const duel=round('slash',2,map);
  duel.hs.rem=0; duel.step();
  for(let i=0;i<2;i++) { duel.act(duel.role('k'),'k',duel.role('s')); duel.step(2.1); }
  assert.equal(duel.hs.win,'k');
}
const ranges=[];
for (const key of H.mapsFor('flood')) {
  const full=round('flood',12,key);
  const corners=Object.keys(full.hs.rafts).map(id=>[0,2,6,8].map(i=>H.flood.cell(full.hs,id,i)));
  corners.forEach((deck,n)=>deck.forEach(([x,z])=>{
    for (const other of corners.slice(n+1)) for (const [u,v] of other)
      assert.ok(Math.hypot(x-u,z-v)>2,'adjacent rafts need clearance');
  }));
  const {hs,ros,step,act}=round('flood',2,key);
  const F=H.flood, deck=hs.rafts.p0;
  assert.equal(F.spare(deck),7);
  act('p0','build',0,3);
  act('p0','build',2,3);
  act('p0','build',6,3);
  assert.equal(deck[6],0,'over budget');
  act('p0','build',0,0);
  assert.equal(F.spare(deck),4);
  act('p0','build',4,0);
  assert.equal(deck[4],38,'centre is required');
  act('p0','ready');
  act('p0','build',0,1);
  assert.equal(deck[0],0,'ready locks the deck');
  for (const [id,r] of ros) {
    const [x,z]=F.cell(hs,id,4);
    r.p=[x,0,z,0,0];
  }
  act('p1','ready');
  step(1.1);
  assert.equal(hs.ph,'play');
  assert.equal(F.level(hs),0);
  step(4.1);
  assert.equal(F.level(hs),2);
  for (const r of ros.values()) r.p[1]=2;
  const [x,z]=F.cell(hs,'p0',4), [tx,tz]=F.cell(hs,'p1',4);
  ranges.push(Math.hypot(x-tx,z-tz));
  const shoot=()=>act('p0','blast',Math.atan2(x-tx,z-tz),-Math.atan2(1.76,Math.hypot(x-tx,z-tz)));
  shoot(); shoot();
  assert.equal(hs.rafts.p1[4],37,'cooldown blocks immediate second shot');
  const migrated=H.fix(JSON.parse(JSON.stringify(H.pub(hs))));
  assert.deepEqual(migrated.rafts,hs.rafts);
  for (let i=0;i<7;i++) { step(.25); shoot(); }
  assert.equal(hs.rafts.p1[4],0);
  assert.equal(hs.pl.p0.sc,1);
  step(3.2);
  assert.equal(hs.pl.p1.al,0);
  assert.equal(hs.ph,'end');
  assert.equal(hs.pl.p0.sc,6);
  const timed=round('flood',2,key);
  timed.act('p1','build',0,1);
  timed.hs.rem=0; timed.step();
  timed.hs.rem=0; timed.step();
  assert.equal(timed.hs.pl.p1.sc,5,'strongest deck wins on timeout');
}
assert.equal(new Set(ranges).size,2,'Flood arenas have distinct shooting distances');
console.log('Passed Slasher, Murder, TTT, Blend In, Bomb Tag, Dodgeball, Deathrun, Trash Compactor and Flood checks.');
