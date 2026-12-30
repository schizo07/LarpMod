'use strict';
// Moving Day rules: teams and vans, picking up and putting down, heavy things for two, throwing, shoving,
// the golden kettle, scoring, a new host taking over and bots that load their van.
const assert = require('assert').strict;
global.window = {THREE:{Raycaster:class {}, MeshLambertMaterial:class {}, MeshBasicMaterial:class {}}};
require('../src/maps.js'); require('../src/maps2.js'); require('../src/core.js');
const LM = window.LM;
let world;
// Bodies glide with no walls, which is all the rules need.
LM.E = { propInfo:LM.E.propInfo, loadMap(key) { const def=LM.MAPS[key](); world={name:key,def,props:[],spawns:def.spawns,bounds:def.bounds,col:[]}; },
  world:()=>world, groundAt:()=>0, ray:()=>null, los:()=>true, roofAbove:()=>false, path:()=>[],
  move(b,vx,vz,dt) { b.x+=vx*dt; b.z+=vz*dt; }, freeSpot:()=>[0,0,0] };
require('../src/guesswho.js'); require('../src/modes.js'); require('../src/moving.js');
const H = LM.H, M = LM.move, S = M.S;

function game(n, bots=0) {
  const hs=H.newState('move'); const ros=new Map();
  for (let i=0;i<n;i++) ros.set('p'+i,{name:'P'+i,cl:i,p:[0,0,0,0,0],a:{s:1,n:0,l:[]}});
  for (let i=0;i<bots;i++) H.addBot(hs);
  H.start(hs,ros);
  const step=(dt=.05)=>H.tick(hs,ros,dt);
  const act=(id,...a)=>{ const q=ros.get(id).a; q.l=[[++q.n,...a]]; step(.01); };
  step(.01);
  return {hs,ros,step,act};
}
function playing(n, bots) { const g=game(n, bots); g.hs.rem=0; g.step(.01); assert.equal(g.hs.ph,'play'); return g; }
const put=(g,id,x,z,yaw=0)=>{ g.ros.get(id).p=[x,0,z,yaw,0]; };
const good=(g,type)=>g.hs.goods.find(q=>M.KINDS[q[1]][0]===type && !q[6]);
const van=(team)=>world.def.vans.find(v=>v[4]===team);
const inside=(team)=>{ const v=van(team); return [(v[0]+v[1])/2,(v[2]+v[3])/2]; };

// two even teams, each by its own van, and a furnished house
{ const {hs}=game(6), teams={red:0,blue:0};
  for (const id in hs.pl) { const p=hs.pl[id], v=van(p.t); teams[p.t]++; assert.ok(Math.abs(p.sp[0]-(v[0]+v[1])/2)<3 && p.sp[1]<v[2],'spawns beside your own van'); }
  assert.deepEqual(teams,{red:3,blue:3});
  assert.ok(hs.goods.length>35,'the house is full of things');
  assert.ok(hs.goods.every(g=>!M.vanOf(g)),'nothing starts in a van');
  assert.ok(world.def.goods.every(([t])=>M.KINDS.some(k=>k[0]===t)),'every placed thing has a price');
  assert.ok(M.KINDS.every(([t])=>LM.PROPS[t]),'every kind has a model'); }
// odd numbers: one side has one more, and it changes between rounds
{ const {hs}=game(3); const n=Object.values(hs.pl).filter(p=>p.t==='red').length; assert.ok(n===1 || n===2); }

// picking up: only in reach, only once the round has started, one thing at a time
{ const g=game(2), {hs,act,step}=g, lamp=good(g,'lamp');
  put(g,'p0',lamp[2]+.5,lamp[4]); act('p0','grab',lamp[0]); assert.equal(hs.pl.p0.hd,0,'not before Go');
  hs.rem=0; step(.01);
  put(g,'p0',lamp[2]+6,lamp[4]); act('p0','grab',lamp[0]); assert.equal(hs.pl.p0.hd,0,'too far away');
  put(g,'p0',lamp[2]+.8,lamp[4],Math.PI/2); act('p0','grab',lamp[0]); assert.equal(hs.pl.p0.hd,lamp[0]); assert.equal(hs.pl.p0.ld,1);
  const sofa=good(g,'sofa'); put(g,'p0',sofa[2]+.5,sofa[4]); act('p0','grab',sofa[0]); assert.equal(sofa[6],'','still holding the lamp');
  // it rides in front of you, wherever you go
  put(g,'p0',3,-6,0); step(); assert.ok(Math.abs(lamp[2]-3)<.01 && lamp[4]<-6 && lamp[3]>.5,'carried in front');
  assert.ok(H.walkSpeed(hs,hs.pl.p0,false)<5.2,'a load slows you down');
  // put it down in your own van
  const [vx,vz]=inside(hs.pl.p0.t); put(g,'p0',vx,vz+1.4,0); step(); act('p0','drop');
  assert.equal(hs.pl.p0.hd,0); assert.equal(M.vanOf(lamp),hs.pl.p0.t);
  step(); assert.equal(hs.mv[hs.pl.p0.t==='red'?0:1],60,'the van is worth what is in it');
  assert.equal(hs.pl.p0.dv,60,'you get credit for loading it');
  // and anyone can take it back out
  const thief='p1'; put(g,thief,lamp[2]+.5,lamp[4]); act(thief,'grab',lamp[0]); assert.equal(lamp[6],thief); step(); assert.equal(hs.mv[0]+hs.mv[1],0); }

// heavy things: slow on your own, quicker with a teammate, and only a teammate can help
{ const g=playing(4), {hs,act,step}=g, sofa=good(g,'sofa');
  const ids=Object.keys(hs.pl), a=ids.find(id=>hs.pl[id].t==='red'), b=ids.find(id=>id!==a && hs.pl[id].t==='red'), foe=ids.find(id=>hs.pl[id].t==='blue');
  put(g,a,sofa[2],sofa[4]+1.2,Math.PI); act(a,'grab',sofa[0]); assert.equal(hs.pl[a].ld,2);
  const alone=H.walkSpeed(hs,hs.pl[a],false);
  put(g,foe,sofa[2]+1,sofa[4]); act(foe,'grab',sofa[0]); assert.equal(sofa[7],'','the other team cannot help');
  put(g,b,sofa[2],sofa[4]-.8); act(b,'grab',sofa[0]); assert.equal(sofa[7],b);
  assert.equal(hs.pl[a].ld,3); assert.equal(hs.pl[b].ld,3); assert.ok(H.walkSpeed(hs,hs.pl[a],false)>alone*1.5,'two carry it faster');
  act(a,'toss',0,0); assert.equal(sofa[6],a,'too heavy to throw');
  act(b,'shove',0); assert.equal(hs.pl[b].cd,0,'no hands free to shove');
  // the holder lets go, so the helper carries on alone
  act(a,'drop'); assert.equal(sofa[6],b); assert.equal(sofa[7],''); assert.equal(hs.pl[a].hd,0); assert.equal(hs.pl[b].ld,2);
  // a helper who walks off lets go
  put(g,a,sofa[2],sofa[4]+1.5); act(a,'grab',sofa[0]); assert.equal(sofa[7],a);
  put(g,a,sofa[2]+9,sofa[4]); step(); assert.equal(sofa[7],''); assert.equal(hs.pl[a].hd,0); }

// throwing: light things fly, land and knock over a rival they reach
{ const g=playing(2), {hs,act,step}=g, mug=good(g,'mug'), foe=hs.pl.p0.t===hs.pl.p1.t?null:'p1';
  assert.ok(foe);
  put(g,'p0',0,0,0); put(g,'p1',40,40); mug[2]=0; mug[4]=-.5; mug[3]=0;
  act('p0','grab',mug[0]); act('p0','toss',0,.3); assert.equal(mug[8],1); assert.equal(hs.pl.p0.hd,0);
  for (let i=0;i<40 && mug[8];i++) step();
  assert.equal(mug[8],0,'it landed'); assert.ok(mug[4]<-6,'it went where you aimed'); assert.equal(mug[3],0);
  // a rival in the way goes over
  put(g,'p0',0,0,0); put(g,'p1',0,-2.2); mug[2]=0; mug[4]=-.6; act('p0','grab',mug[0]); assert.equal(hs.pl.p0.hd,mug[0]);
  act('p0','toss',0,0);
  let hit; for (let i=0;i<20 && !hit;i++) { step(.02); hit=hs.ev.find(e=>e[1]==='sv' && e[3]==='p1'); }
  assert.ok(hit,'the throw knocked them over'); assert.ok(hs.pl.p1.rag>0); }

// shoving: a rival in front drops what they carry; behind you or on your team, nothing
{ const g=playing(4), {hs,act,step}=g, ids=Object.keys(hs.pl);
  const me=ids[0], mate=ids.find(id=>id!==me && hs.pl[id].t===hs.pl[me].t), foe=ids.find(id=>hs.pl[id].t!==hs.pl[me].t);
  const tv=good(g,'tv'), at=[tv[2]+.6,tv[4]]; put(g,foe,at[0],at[1]); act(foe,'grab',tv[0]); assert.equal(hs.pl[foe].hd,tv[0]);
  put(g,me,at[0],at[1]-1.2,Math.PI); act(me,'shove',0); assert.equal(hs.pl[foe].hd,tv[0],'facing away');
  hs.pl[me].cd=0; put(g,mate,at[0],at[1]-.8); act(me,'shove',Math.PI); assert.equal(hs.pl[mate].rag||0,0,'not your own team');
  put(g,mate,30,30); hs.pl[me].cd=0; act(me,'shove',Math.PI);
  assert.equal(hs.pl[foe].hd,0,'they drop it'); assert.equal(tv[6],''); assert.ok(hs.pl[foe].rag>0);
  const e=hs.ev.find(q=>q[1]==='sv' && q[3]===foe); assert.ok(e && e[2]===me && e[9]>0,'pushed the way you faced');
  act(foe,'grab',tv[0]); assert.equal(tv[6],'','no grabbing while stumbling');
  act(me,'shove',Math.PI); assert.ok(hs.pl[me].cd>0); const cd=hs.pl[me].cd; step(.5); assert.ok(hs.pl[me].cd<cd,'the cooldown runs down'); }

// the golden kettle turns up halfway, and is worth a lot
{ const g=playing(2), {hs,step}=g;
  assert.ok(!hs.goods.some(q=>q[12]));
  hs.rem=hs.cfg.move.time*.49; step();
  const gold=hs.goods.find(q=>q[12]); assert.ok(gold); assert.equal(M.valueOf(gold),S.gold.value);
  assert.ok(hs.ev.some(e=>e[1]==='mg' && e[2]===gold[0])); step(); assert.equal(hs.goods.filter(q=>q[12]).length,1,'only one'); }

// the bell: the fuller van wins, carriers get paid for what they loaded
{ const g=playing(2), {hs,act,step}=g, red=Object.keys(hs.pl).find(id=>hs.pl[id].t==='red'), blue=Object.keys(hs.pl).find(id=>hs.pl[id].t==='blue');
  const piano=good(g,'piano'), [rx,rz]=inside('red');
  put(g,red,piano[2],piano[4]+1,Math.PI); act(red,'grab',piano[0]); put(g,red,rx,rz+1.6,0); step(); act(red,'drop');
  const tv=good(g,'tv'), [bx,bz]=inside('blue'); put(g,blue,tv[2]+.5,tv[4]); act(blue,'grab',tv[0]); put(g,blue,bx,bz+1.2,0); step(); act(blue,'drop');
  hs.rem=0; step();
  assert.equal(hs.ph,'end'); assert.equal(hs.win,'red');
  assert.equal(hs.pl[red].sc,S.points.win+4.5); assert.equal(hs.pl[blue].sc,1.3);
  assert.ok(hs.ev.some(e=>e[1]==='mw' && e[2]===900 && e[3]===250)); }
{ const g=playing(2), {hs,step}=g; hs.rem=0; step(); assert.equal(hs.win,'draw','empty vans are a draw'); }

// a new host picks up the round from the published state, carried things and all
{ const g=playing(2), {hs,act,ros}=g, lamp=good(g,'lamp');
  put(g,'p0',lamp[2]+.5,lamp[4]); act('p0','grab',lamp[0]);
  const out=H.pub(hs); assert.ok(out.goods.some(q=>q.length===6),'resting things go out short');
  const copy=H.fix(JSON.parse(JSON.stringify(out)));
  put(g,'p0',2,-8,0); H.tick(copy,ros,.05);
  const c=copy.goods.find(q=>q[0]===lamp[0]); assert.equal(c[6],'p0'); assert.ok(Math.abs(c[2]-2)<.01,'still carried');
  const q=ros.get('p0').a; q.l=[[++q.n,'drop']]; H.tick(copy,ros,.01); assert.equal(copy.pl.p0.hd,0); }

// bots load their vans and steal from each other
{ const g=playing(0,6), {hs,step}=g;
  const shoves=new Set(); let helped=false;
  for (let i=0;i<20*90;i++) { step(); for (const e of hs.ev) if (e[1]==='sv') shoves.add(e[0]); helped ||= hs.goods.some(q=>q[7]); if (hs.ph!=='play') break; }
  assert.ok(hs.mv[0]>0 && hs.mv[1]>0,'both vans have something in them: '+hs.mv);
  assert.ok(helped,'bots help each other with heavy things');
  assert.ok(shoves.size>0,'bots shove rivals who carry something');
}
console.log('moving ok');
