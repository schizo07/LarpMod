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
    const def = ['dr','slash'].some(mode => H.mapsFor(mode).includes(key)) ? LM.MAPS[key]() : {};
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
