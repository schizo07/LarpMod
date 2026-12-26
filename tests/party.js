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
    const def = ['trash','dr','slash','bomb','dodge'].some(mode => H.mapsFor(mode).includes(key)) ? LM.MAPS[key]() : {};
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
  assert.ok(hs.ev.some(e=>e[1]==='hd' && e[2]===d && e[3]===t && e[4]>0));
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
  // recall is immediate, on the host and on the thrower's screen
  view.launch(H.pub(hs),[0,0,-8],0,1,.5,2);
  view.recall(H.pub(hs),2.01);
  assert.equal(view.frame(H.pub(hs),2.02),null,'recalled bomb leaves the air at once');
  assert.ok(view.recalled);
  act('p1','z');
  assert.equal(hs.bs,0); assert.equal(hs.bh,'p1');
  assert.ok(hs.ev.some(e=>e[1]==='bz'));
  act('p0','z'); assert.equal(hs.bh,'p1','only the holder can recall');
}
{
  const at=(x,z,vx=0,vz=0,y=0)=>({id:'t',x,y,z,vx,vz}), from=[0,0,0];
  // follow the assisted throw to its closest approach to the moving target
  const miss=(t,yaw,power=.15,pitch=0)=>{
    const a=H.assistThrow(from,yaw,power,pitch,[t]), v=H.throwVelocity(a.yaw,a.power,a.pitch), o=H.throwOrigin(from,a.yaw);
    let best=1e9;
    for (let s=0;s<1.5;s+=.005) best=Math.min(best,Math.hypot(
      o[0]+v[0]*s-t.x-t.vx*(s+.1), o[1]+v[1]*s-11*s*s-t.y-1.05, o[2]+v[2]*s-t.z-t.vz*(s+.1)));
    return [a.id,best];
  };
  for (const d of [3,6,10,15,20]) for (const v of [-8,0,8]) for (const y of [0,2.4]) {
    const [id,gap]=miss(at(0,-d,v,0,y),0,.15,Math.atan2(y-.55,d));
    assert.equal(id,'t','assist finds a runner at '+[d,v,y]);
    assert.ok(gap<.4,'led throw meets the runner at '+[d,v,y]+' gap '+gap);
  }
  assert.equal(miss(at(0,-10),.15)[0],'t','sloppy aim still counts');
  assert.equal(miss(at(0,-10),.6)[0],'','far off target is left alone');
  assert.equal(miss(at(0,-10),0,1,.8)[0],'','a deliberate lob is left alone');
  visible=false;
  assert.equal(miss(at(0,-10),0)[0],'','no lock through walls');
  visible=true;
}
{
  // A runner crossing the path between host steps is still hit, but not behind a wall.
  const cross=(open,wall)=>{
    const {hs,ros,step,act}=round('bomb',2,'gym');
    hs.rem=0; step(); hs.bh='p0'; hs.bt=15; hs._.bc=0;
    ros.get('p0').p=[0,0,0,0,0]; ros.get('p1').p=[-1.5,0,-2.2,0,0];
    act('p0','th',0,1,0); hs._.bw={p1:[-1.5,0,-2.2]}; hs.bp=[0,1.2,-1.6];
    ros.get('p1').p=[1.4,0,-2.2,0,0];
    visible=open; if (wall) LM.E.ray=()=>({distance:.2});
    H.tick(hs,ros,.05);
    visible=true; LM.E.ray=()=>null;
    return hs.bh;
  };
  assert.equal(cross(true),'p1','swept hit');
  assert.equal(cross(false),'p0','blocked by a wall');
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
console.log('Passed Murder, TTT, Bomb Tag, Dodgeball, Deathrun, and Trash Compactor checks.');
