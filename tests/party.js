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
    const def = ['dr','slash','dodge'].some(mode => H.mapsFor(mode).includes(key)) ? LM.MAPS[key]() : {};
    world = { def, props:[], spawns: def.spawns || [[0,0],[4,0],[0,4],[4,4]] };
  },
  world: () => world,
  groundAt:()=>0, ray:()=>null,
  los: () => visible,
  freeSpot: () => [0,0,0],
  move() {},
  path: () => [],
};
require('../src/guesswho.js');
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
function court(n=2) {
  const game=round('dodge',n,'bakery'), {hs,ros,act,step,role}=game;
  for (const [id,r] of ros) {
    const [x,z,yaw]=hs.pl[id].sp;
    assert.ok(z*Math.cos(yaw)>0);
    r.p=[x,0,z,yaw,0];
  }
  const red=role('red'), blue=role('blue');
  // Stand in front of one of your own tables, take a pie and go back to where you were.
  const table=id=>world.def.pieTables.find(t=>t[4]===hs.pl[id].t);
  const front=id=>{const [x,z,,d]=table(id); return [x,0,z-Math.sign(z)*(d/2+.5),0,0];};
  const fetch=id=>{const r=ros.get(id), was=r.p; r.p=front(id); act(id,'take'); r.p=was; return hs.pl[id].pie;};
  assert.ok(Object.values(hs.pl).every(p=>p.pie===0),'everyone starts empty-handed');
  assert.equal(fetch(red),0,'no pickups before the whistle');
  act(red,'pie',0,0);
  assert.equal(hs.pies.length,0,'no throws before the whistle');
  hs.rem=0; step();
  return {...game,red,blue,front,fetch};
}
{
  const {hs,ros,red,blue,act,step,fetch}=court();
  act(red,'pie',0,0);
  assert.equal(hs.pies.length,0,'empty hands cannot throw');
  assert.equal(fetch(red),1);
  act(red,'pie',Math.PI,0);
  assert.equal(hs.pies.length,0,'face the opposing team');
  assert.equal(hs.pl[red].pie,1,'a refused throw keeps the pie');
  act(red,'pie',0,0); act(red,'pie',0,0);
  assert.equal(hs.pies.length,1,'one pie, one throw');
  assert.equal(hs.pl[red].pie,0);
  const migrated=H.fix(JSON.parse(JSON.stringify(H.pub(hs))));
  for(let i=0;i<10;i++) {step(); H.tick(migrated,ros,.05);}
  assert.equal(hs.win,'red'); assert.equal(migrated.win,'red');
  assert.equal(hs.pl[blue].al,0);
  assert.equal(hs.pl[red].sc,2);
}
{
  // Where a pie can be taken. Tables: the player's own, within reach, on the floor.
  const {hs,ros,red,blue,act,step,front}=court(), r=ros.get(red);
  const from=p=>{r.p=p; act(red,'take'); const got=hs.pl[red].pie; hs.pl[red].pie=0; return got;};
  const near=front(red);
  assert.equal(from(near),1,'at the table');
  assert.equal(from([near[0],0,7,0,0]),0,'too far away');
  assert.equal(from([near[0],0,near[2]-H.PIE_REACH,0,0]),0,'just out of reach');
  assert.equal(from([near[0],2,near[2],0,0]),0,'in the air');
  assert.equal(from(front(blue)),0,'not from the other team');
  assert.equal(from([NaN,0,near[2],0,0]),0); assert.equal(from(null),0);
  // One at a time, and several requests in one update still give one.
  r.p=near;
  r.a.l=[1,2,3].map(()=>[++r.a.n,'take']); step();
  assert.equal(hs.pl[red].pie,1,'carrying capacity is one');
  // The hand stays empty until the next pickup, however long that takes.
  act(red,'pie',0,1.2);
  assert.equal(hs.pl[red].pie,0);
  for(let i=0;i<100;i++) {step(); assert.equal(hs.pl[red].pie,0,'no automatic refill');}
  assert.equal(hs.ph,'play');
  act(red,'take'); assert.equal(hs.pl[red].pie,1,'back for another');
  // Knocked out players carry nothing and take nothing.
  hs.pl[red].al=0; hs.pl[red].pie=0; act(red,'take'); assert.equal(hs.pl[red].pie,0);
}
{
  // A second pie can be taken and thrown while the first is still in the air.
  const {hs,red,act,fetch}=court();
  fetch(red); act(red,'pie',0,.9);
  const first=hs.pies[0].slice();
  assert.equal(fetch(red),1); assert.equal(hs.pies.length,1);
  assert.ok(hs.pies[0][3]<first[3],'the first keeps flying');
  assert.deepEqual([first[4],first[6]],[hs.pies[0][4],hs.pies[0][6]]);
  act(red,'pie',0,.9); assert.equal(hs.pies.length,2);
}
{
  // Catching is gone: the old action does nothing and the pie still hits.
  const {hs,red,blue,act,step,fetch}=court();
  fetch(red); act(red,'pie',0,0);
  for(let i=0;i<10 && hs.ph==='play';i++) act(blue,'catch');
  assert.equal(hs.win,'red'); assert.equal(hs.pl[blue].al,0); assert.equal(hs.pl[red].al,1);
  const hit=hs.ev.find(e=>e[1]==='k');
  assert.deepEqual([hit[2],hit[3],hit[7]],[blue,red,'pie']);
  for (const p of Object.values(H.pub(hs).pl)) for (const k of ['catching','glove','reload']) assert.ok(!(k in p),k);
  // The next round starts empty-handed again.
  hs.pl[red].pie=1; hs.rem=0; step();
  assert.equal(hs.ph,'pre'); assert.ok(Object.values(hs.pl).every(p=>p.pie===0));
}
{
  const {hs,red,blue,ros,step,fetch}=court();
  fetch(red); fetch(blue);
  for(const id of [red,blue]) ros.get(id).a.l=[[++ros.get(id).a.n,'pie',ros.get(id).p[3],0]];
  for(let i=0;i<12;i++) step();
  assert.equal(hs.win,'draw','simultaneous hits');
}
{
  const {hs,ros,red,act,step,fetch}=court(4);
  const blue=Object.keys(hs.pl).find(id=>hs.pl[id].t==='blue' && ros.get(id).p[0]===ros.get(red).p[0]);
  const teammate=Object.keys(hs.pl).find(id=>id!==red && hs.pl[id].t==='red');
  ros.get(teammate).p=[ros.get(red).p[0],0,4,0,0];
  fetch(red); act(red,'pie',0,0);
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
  const {hs,ros,step}=round('mur',5,'manor');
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
  const {hs,ros,step,act,role}=round('dr',3,'lava');
  const d=role('d'), [a]=[...ros.keys()].filter(id=>id!==d), tr=world.def.traps[1];
  assert.equal(tr.kind,'spike');
  assert.equal(hs.pl[d].sp[1],world.def.traps[0].btn[1]);
  hs.rem=0; step();
  const original=LM.E.trapKills;
  LM.E.TRAP_TIME=4.5;
  LM.E.trapKills=(t,age,x,y,z)=>t.kind==='spike' && age>.25 && age<2.4 && z>t.zone[2]+.1 && z<t.zone[3]-.1;
  const z=(tr.zone[2]+tr.zone[3])/2;
  ros.get(d).p=[6.65,tr.btn[2],tr.btn[1],0,0];
  act(d,'tr',1);
  // This position was sent before the spikes came up on the runner's screen; they have crossed since.
  ros.get(a).p=[0,0,z,0,0,1,.1];
  step(.3); assert.equal(hs.pl[a].al,1,'old position is judged at the age the runner saw');
  ros.get(a).p=[0,0,tr.zone[3]+.1,0,0,1,.35];
  step(.1); assert.equal(hs.pl[a].al,1,'cleared trap is harmless');
  ros.get(a).p=[0,0,z,0,0,1,.5];
  step(.1); assert.equal(hs.pl[a].al,0,'standing in raised spikes kills');
  assert.equal(LM.H.trapAge(2,[0,0,0,0,0,1,-1],1),1.5,'reported delay is bounded');
  assert.equal(LM.H.trapAge(1,[0,0,0,0,0,1,9],1),1);
  assert.equal(LM.H.trapAge(1,[0,0,0,0],1),1);
  LM.E.trapKills=original;
}
{
  const {hs,ros,step,act,role}=round('dr',2,'orbit');
  const w=role('r'), d=role('d');
  hs.rem=0; step(); hs.rem-=60;
  ros.get(w).p=[0,0,world.def.finishZ+1,0,0]; step();
  act(w,'fc',2);
  assert.equal(hs.fn.st,'duel'); assert.equal(hs.fn.m,'pistol');
  const tp=hs.ev.filter(e=>e[1]==='tp');
  assert.deepEqual(tp.map(e=>[e[3],e[4]]),world.def.arena.spawns);
  step(1);
  act(w,'s','');                       // a miss spends the only round
  step(1); act(w,'s',d);
  assert.equal(hs.pl[d].al,1,'no second shot while reloading');
  for(let i=0;i<4;i++) step(.5);
  act(w,'s',d);
  assert.equal(hs.pl[d].al,0,'one hit wins'); assert.equal(hs.win,'r');
}
{
  const names=Array.from({length:7},(_,i)=>'p'+i);
  let {hs,ros,role}=round('mur',7,'house');
  const step=()=>H.tick(hs,ros,.05); // follows hs across the host change
  const seen=[role('m')];
  const next=()=>{ hs.rem=0; step(); hs.rem=0; step(); hs.rem=0; step(); };
  for(let n=1;n<21;n++) {
    if (n%3===0) {
      // back to the lobby, through another mode, and on to a new host
      H.toLobby(hs); H.setMode(hs,'gw'); step(); H.setMode(hs,'mur');
      hs=H.fix(JSON.parse(JSON.stringify(H.pub(hs))));
      H.start(hs,ros);
    } else { next(); if (hs.ph==='lobby') H.start(hs,ros); }
    seen.push(names.find(id=>hs.pl[id].t==='m'));
  }
  for(let c=0;c<3;c++) assert.equal(new Set(seen.slice(c*7,c*7+7)).size,7,'everyone once per cycle');
  for(let n=1;n<21;n++) assert.notEqual(seen[n],seen[n-1],'no back-to-back killer');
  // a player who leaves and rejoins mid-cycle doesn't get a second turn, and a newcomer gets one
  H.toLobby(hs); H.start(hs,ros);
  const first=names.find(id=>hs.pl[id].t==='m'), gone=ros.get(first);
  ros.delete(first); H.toLobby(hs); step(); H.start(hs,ros);
  const turns=[first,names.find(id=>hs.pl[id]?.t==='m')];
  ros.set(first,gone); ros.set('new',{name:'New',cl:8,p:[0,0,0,0,0],a:{s:1,n:0,l:[]}});
  while(turns.length<8) { H.toLobby(hs); H.start(hs,ros); turns.push(Object.keys(hs.pl).find(id=>hs.pl[id].t==='m')); }
  assert.equal(new Set(turns).size,8);
}
console.log('Passed Murder, Dodgeball and Deathrun checks.');
