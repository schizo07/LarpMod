'use strict';
// Moving Day rules: teams and vans, picking up and putting down, heavy things for two, throwing, shoving,
// the golden kettle, scoring, a new host taking over and bots that load their van.
const assert = require('assert').strict;
if (process.argv[2]==='paths') {
  // The real collision world, as the server worker builds it: a walker can get from the back of every van to every
  // thing in the house and garden, and to every place the golden kettle can appear.
  global.window={performance,THREE:require('three')};
  for (const f of ['maps','maps2','maps3','core','prophunt','guesswho','modes','snow','moving-sites','moving']) require('../src/'+f+'.js');
  const {E}=window.LM;
  for (const key of window.LM.MAP_MODES.move.flatMap(k=>[k,k+'ffa'])) {
    E.physicsMap(key);
    const def=E.world().def, lost=[]; let n=0;
    for (const v of def.vans) {
      const sx=(v[0]+v[1])/2, sz=(v[2]+v[3])/2;
      for (const [type,x,z,,y=0] of [...def.goods,...def.goldSpots.map(([x,z,y])=>['gold',x,z,0,y])]) {
        // (a thing on a worktop is taken from the floor beside it)
        const ok=[y,y-.94].some(f=>{const P=E.path(sx,sz,x,z,.4,f),end=P && P[P.length-1];return end && Math.hypot(end[0]-x,end[1]-z)<1.6 && Math.abs(end[2]-y)<1.3;});
        if(!ok)lost.push(type+' at '+[x,z,y].join(',')+' from van '+v[4]);
        n++;
      }
      const back=E.path(sx,v[2]-3,sx,sz,0,.4), end=back && back[back.length-1];
      assert.ok(end && Math.hypot(end[0]-sx,end[1]-sz)<.6 && end[2]>.3,key+': cannot climb into van '+v[4]);
    }
    assert.deepEqual(lost,[],key+': out of reach');
    console.log(key+': '+n+' paths from the vans OK');
  }
  return;
}
global.window = {performance,THREE:{Raycaster:class {}, MeshLambertMaterial:class {}, MeshBasicMaterial:class {}}};
require('../src/maps.js'); require('../src/maps2.js'); require('../src/core.js');
const LM = window.LM;
let world;
// Bodies glide with no walls, which is all the rules need.
LM.E = { propInfo:LM.E.propInfo, loadMap(key) { const def=LM.MAPS[key](); world={name:key,def,props:[],spawns:def.spawns,bounds:def.bounds,col:[]}; },
  world:()=>world, groundAt:()=>0, ray:()=>null, los:()=>true, roofAbove:()=>false, path:()=>[],
  move(b,vx,vz,dt) { b.x+=vx*dt; b.z+=vz*dt; }, freeSpot:()=>[0,0,0] };
require('../src/guesswho.js'); require('../src/modes.js'); require('../src/moving-sites.js'); require('../src/moving.js');
const H = LM.H, M = LM.move, S = M.S;

function game(n, bots=0, ffa=0) {
  const hs=H.newState('move'); const ros=new Map();
  for (let i=0;i<n;i++) ros.set('p'+i,{name:'P'+i,cl:i%10,p:[0,0,0,0,0],a:{s:1,n:0,l:[]}});
  for (let i=0;i<bots;i++) H.addBot(hs);
  hs.cfg.move.ffa=ffa;
  H.start(hs,ros);
  const step=(dt=.05)=>H.tick(hs,ros,dt);
  const act=(id,...a)=>{ const q=ros.get(id).a; q.l=[[++q.n,...a]]; step(.01); };
  step(.01);
  return {hs,ros,step,act};
}
function playing(n, bots, ffa) { const g=game(n, bots, ffa); g.hs.rem=0; g.step(.01); assert.equal(g.hs.ph,'play'); return g; }
const put=(g,id,x,z,yaw=0)=>{ g.ros.get(id).p=[x,0,z,yaw,0]; };
// a resting thing of this kind (a few are missing each round, so another one stands in for it if need be)
const good=(g,type)=>{
  const k=M.KINDS.findIndex(q=>q[0]===type), free=g.hs.goods.filter(q=>!q[6] && !q[8] && !q[12] && !M.vanOf(q));
  const q=free.find(q=>q[1]===k);
  if (q) return q;
  const o=free.find(q=>!!M.KINDS[q[1]][2]===!!M.KINDS[k][2] && q[13]===M.priceOf(q));
  o[1]=k; o[13]=M.KINDS[k][1]; return o;
};
const van=(team)=>world.def.vans.find(v=>v[4]===team);
const events=(hs,k)=>hs.ev.filter(e=>e[1]===k);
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
  act('p0','grab',lamp[0]);act('p0','drop');step();
  assert.equal(hs.pl.p0.dv,60,'reloading the same item cannot inflate credit');
  // and anyone can take it back out
  const thief='p1'; put(g,thief,lamp[2]+.5,lamp[4]); act(thief,'grab',lamp[0]); assert.equal(lamp[6],thief); step(); assert.equal(hs.mv[0]+hs.mv[1],0); }

// heavy things: slow on your own, quicker with a teammate, and only a teammate can help
{ const g=playing(4), {hs,act,step}=g, sofa=good(g,'sofa');
  const ids=Object.keys(hs.pl), a=ids.find(id=>hs.pl[id].t==='red'), b=ids.find(id=>id!==a && hs.pl[id].t==='red'), foe=ids.find(id=>hs.pl[id].t==='blue');
  put(g,a,sofa[2],sofa[4]+1.2,Math.PI); act(a,'grab',sofa[0]); assert.equal(hs.pl[a].ld,2);
  const alone=H.walkSpeed(hs,hs.pl[a],false);
  put(g,foe,sofa[2]+1,sofa[4]); act(foe,'grab',sofa[0]); assert.equal(sofa[7],foe,'rivals can contest cargo');act(foe,'drop');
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

// ---------- fragile loot ----------
// a throw from the middle of an empty lawn: returns the good once it has landed
function fling(g, id, thing, pitch=.2) {
  const {hs,act,step}=g; put(g,id,0,0,0); thing[2]=0; thing[4]=-.6; thing[3]=0;
  act(id,'grab',thing[0]); assert.equal(hs.pl[id].hd,thing[0]); act(id,'toss',0,pitch);
  for (let i=0;i<60 && thing[8];i++) step();
  assert.equal(thing[8],0,'it landed'); return thing;
}
{ const g=playing(2), {hs,act,step}=g; put(g,'p1',40,40);
  // a gentle put-down costs nothing
  const lamp=good(g,'lamp'); put(g,'p0',lamp[2]+.6,lamp[4]); act('p0','grab',lamp[0]); step(); act('p0','drop');
  assert.equal(M.valueOf(lamp),60); assert.equal(events(hs,'md').length,0,'no damage for a put-down');
  // a hard landing does, more for fragile things than for sturdy ones
  const tv=fling(g,'p0',good(g,'tv')), bin=fling(g,'p0',good(g,'bin')), chair=fling(g,'p0',good(g,'chair'));
  const lost=q=>1-M.valueOf(q)/M.priceOf(q);
  assert.equal(M.fragility(tv),'fragile'); assert.equal(M.fragility(bin),'sturdy'); assert.equal(M.fragility(chair),'normal');
  assert.ok(lost(tv)>lost(chair) && lost(chair)>lost(bin) && lost(bin)>0,'fragile loses most: '+[lost(tv),lost(chair),lost(bin)]);
  const e=events(hs,'md').find(q=>q[2]===tv[0]); assert.ok(e,'pages are told'); assert.equal(e[3],250-M.valueOf(tv));
  assert.ok(Math.abs(e[4]-tv[2])<.2 && Math.abs(e[6]-tv[4])<.2,'where it landed');
  // a softer throw breaks less
  const [a,b]=hs.goods.filter(q=>M.KINDS[q[1]][0]==='lamp'); fling(g,'p0',a,-.6); fling(g,'p0',b,.4);
  assert.ok(M.valueOf(a)>M.valueOf(b),'speed matters: '+M.valueOf(a)+' '+M.valueOf(b));
  // it never drops below a fifth of its price
  for (let i=0;i<6 && M.valueOf(tv);i++) fling(g,'p0',tv);assert(!hs.goods.includes(tv));
  assert.equal(M.valueOf(tv),Math.round(250*S.fragile.floor)); }
// every building: what lands on the mattresses, in the straw or in the pool is not damaged; the lift goes up and down
for (const key of ['penthouse','gallery','manorhaul','freight']) {
  const g=playing(2), {hs,step,act}=g, was=world; LM.E.loadMap(key); const def=world.def; assert.ok(def.soft.length && def.ramps.length>2,key);
  const tv=good(g,'tv'), drop=(x,z)=>{ Object.assign(tv,{2:x,3:2,4:z,6:'',7:'',8:1,9:0,10:-14,11:0}); for(let i=0;i<20&&tv[8];i++)step(.02); };
  for (const [a,b,c,d] of def.soft) { drop((a+b)/2,(c+d)/2); assert.equal(tv[8],0,'it lands'); assert.equal(M.valueOf(tv),250,key+': a soft landing'); }
  drop(0,16); assert.ok(M.valueOf(tv)<250,key+': the road is not soft');
  for (const [x,z,low,high] of def.lifts) { const p=g.ros.get('p0').p; hs.pl.p0.liftUntil=0; p[0]=x;p[1]=low;p[2]=z; act('p0','lift'); const e=events(hs,'tp').pop(); assert.ok(e && Math.abs(e[5]-high)<.3,'up in the lift'); hs.pl.p0.liftUntil=0; p[1]=high; act('p0','lift'); assert.ok(Math.abs(events(hs,'tp').pop()[5]-low)<.3,'and down again'); }
  world=was;
}
// knocked out of your hands, it hits the floor; with a helper, nothing falls
{ const g=playing(4), {hs,act,step}=g, ids=Object.keys(hs.pl);
  const me=ids[0], mate=ids.find(id=>id!==me && hs.pl[id].t===hs.pl[me].t), foe=ids.find(id=>hs.pl[id].t!==hs.pl[me].t), foeMate=ids.find(id=>id!==foe && hs.pl[id].t===hs.pl[foe].t);
  const globe=good(g,'globe'); put(g,foe,globe[2]+.6,globe[4]); act(foe,'grab',globe[0]);
  put(g,me,globe[2]+.6,globe[4]+1.2,0); put(g,mate,30,30); put(g,foeMate,-30,30); act(me,'shove',0);
  assert.equal(hs.pl[foe].hd,0); assert.ok(M.valueOf(globe)<150,'the globe broke a little: '+M.valueOf(globe));
  assert.ok(events(hs,'md').some(e=>e[2]===globe[0]));
  const sofa=good(g,'sofa'), [sx,sz]=[sofa[2],sofa[4]]; put(g,foe,sx,sz+1.2,0); step(.6); act(foe,'grab',sofa[0]); put(g,foeMate,sx,sz-.8); act(foeMate,'grab',sofa[0]);
  assert.equal(sofa[7],foeMate); hs.pl[me].cd=0; put(g,me,sx,sz+2.4,0); act(me,'shove',0); assert.ok(hs.pl[foe].rag>0,'shoved');
  assert.equal(sofa[6],foeMate,'the helper took it'); assert.equal(M.valueOf(sofa),500,'so it never fell'); }
// a throw hurts when it hits a wall or a person, and a fall from height hurts
{ const g=playing(2), {hs,act,step}=g; put(g,'p1',40,40);
  world.col.push({minx:-3,maxx:3,miny:0,maxy:3,minz:-3.2,maxz:-3});
  const mug=good(g,'mug'); put(g,'p0',0,0,0); mug[2]=0; mug[4]=-.6; act('p0','grab',mug[0]); act('p0','toss',0,0);
  let hit; for (let i=0;i<40 && !hit;i++) { step(.02); hit=events(hs,'md').find(e=>e[2]===mug[0]); }
  world.col.length=0;
  assert.ok(hit && hit[6]>-3.1,'it cracked against the wall'); assert.ok(M.valueOf(mug)<20);
  const radio=good(g,'radio'); put(g,'p0',0,0,0); put(g,'p1',0,-2.2); radio[2]=0; radio[4]=-.6; act('p0','grab',radio[0]); act('p0','toss',0,0);
  let bump; for (let i=0;i<20 && !bump;i++) { step(.02); bump=hs.ev.find(e=>e[1]==='sv' && e[3]==='p1'); }
  assert.ok(bump); assert.ok(events(hs,'md').some(e=>e[2]===radio[0]),'hitting someone dents it too');
  const plant=good(g,'plant'); put(g,'p0',plant[2]+.6,plant[4]); act('p0','grab',plant[0]);
  put(g,'p0',0,0,0); g.ros.get('p0').p[1]=3; step(); act('p0','drop'); g.ros.get('p0').p[1]=0;
  assert.ok(M.valueOf(plant)<40,'dropped off a roof: '+M.valueOf(plant)); }
// vans count what things are worth now, and a new host keeps every dent
{ const g=playing(2), {hs,act,step,ros}=g, red=Object.keys(hs.pl).find(id=>hs.pl[id].t==='red'), blue=Object.keys(hs.pl).find(id=>id!==red);
  put(g,blue,40,40);
  const tv=fling(g,red,good(g,'tv')), worth=M.valueOf(tv); assert.ok(worth<250);
  const [rx,rz]=inside('red'); put(g,red,tv[2]+.6,tv[4]); act(red,'grab',tv[0]); put(g,red,rx,rz+1.2,0); step(); act(red,'drop'); step();
  assert.equal(hs.mv[0],worth,'the van counts the damaged price'); assert.equal(hs.pl[red].dv,worth);
  const lamp=good(g,'lamp'); lamp[13]=33; put(g,blue,lamp[2]+.6,lamp[4]); act(blue,'grab',lamp[0]);
  const out=H.pub(hs), short=out.goods.find(q=>q[0]===tv[0]), carried=out.goods.find(q=>q[0]===lamp[0]), fine=out.goods.find(q=>q[0]!==tv[0] && q[0]!==lamp[0] && q.length<13);
  assert.equal(short.length,7); assert.equal(short[6],worth,'a damaged resting thing carries its value');
  assert.equal(carried[13],33); assert.equal(fine.length,6,'undamaged things stay short');
  const copy=H.fix(JSON.parse(JSON.stringify(out))); H.tick(copy,ros,.05);
  assert.equal(M.valueOf(copy.goods.find(q=>q[0]===tv[0])),worth); assert.equal(M.valueOf(copy.goods.find(q=>q[0]===lamp[0])),33);
  assert.equal(copy.mv[0],worth,'the new host counts the same van');
  copy.rem=0; H.tick(copy,ros,.01); assert.equal(copy.win,'red'); }

// ---------- free for all ----------
{ const {hs}=game(8,0,1), sides=new Set();
  assert.equal(world.name,'mapleffa'); assert.equal(world.def.vans.length,10); assert.ok(world.def.ffa);
  for (const id in hs.pl) { const p=hs.pl[id], v=van(p.t); sides.add(p.t); assert.ok(v,'a van of your own'); assert.ok(Math.abs(p.sp[0]-(v[0]+v[1])/2)<1.2 && p.sp[1]<v[2],'spawns behind it'); }
  assert.equal(sides.size,8,'one van each');
  assert.deepEqual([...sides].sort(),world.def.vans.slice(0,8).map(v=>v[4]).sort(),'the vans nearest the house');
  assert.equal(hs.mv.length,10);
  // ten vans in a row along the kerb, apart from each other, inside the edge and clear of the house and garden
  const vs=world.def.vans; for (const v of vs) { assert.ok(v[0]>-23 && v[1]<23 && v[2]>5 && v[3]<18); for (const q of vs) if (q!==v) assert.ok(q[1]<v[0] || q[0]>v[1],'vans do not overlap'); }
  assert.ok(vs.every((v,i)=>i<2 || Math.abs(v[0]+v[1])>=Math.abs(vs[i-2][0]+vs[i-2][1])),'listed centre out');
  assert.equal(LM.MAPS.maple().vans.length,2,'Teams keeps its two vans'); }
// more players than vans: two share one, and count as a team
{ const {hs}=game(12,0,1), n={}; for (const id in hs.pl) n[hs.pl[id].t]=(n[hs.pl[id].t]||0)+1;
  assert.equal(Object.keys(n).length,10); assert.equal(Object.values(n).filter(k=>k===2).length,2); }
{ const g=playing(3,0,1), {hs,act,step}=g, [a,b,c]=['p0','p1','p2'];
  assert.ok(hs.pl[a].t!==hs.pl[b].t);
  // nobody helps anybody
  const piano=good(g,'piano'); put(g,a,piano[2],piano[4]+1,Math.PI); act(a,'grab',piano[0]); put(g,b,piano[2],piano[4]-.9); act(b,'grab',piano[0]);
  assert.equal(piano[7],b,'contest in free for all'); act(b,'drop'); assert.equal(hs.pl[a].ld,2);
  // shoves hit anyone
  const tv=good(g,'tv'); put(g,b,tv[2]+.6,tv[4]); act(b,'grab',tv[0]); put(g,c,tv[2]+.6,tv[4]+1.2,0); act(c,'shove',0);
  assert.equal(hs.pl[b].hd,0,'anyone can be shoved');
  // the most money wins, the rest is scored as in Teams
  act(a,'drop'); step(.7);
  const [ax,az]=inside(hs.pl[a].t); put(g,a,piano[2],piano[4]+1,Math.PI); act(a,'grab',piano[0]); put(g,a,ax,az+1.6,0); step(); act(a,'drop');
  const lamp=good(g,'lamp'), [bx,bz]=inside(hs.pl[b].t); put(g,b,lamp[2]+.6,lamp[4]); act(b,'grab',lamp[0]); put(g,b,bx,bz+1.2,0); step(); act(b,'drop');
  hs.rem=0; step();
  assert.equal(hs.win,hs.pl[a].t); assert.equal(hs.pl[a].sc,S.points.win+4.5); assert.equal(hs.pl[b].sc,.3); assert.equal(hs.pl[c].sc||0,0);
  const mw=events(hs,'mw')[0]; assert.equal(mw.length,12); assert.equal(mw.slice(2).reduce((x,y)=>x+y,0),960); }
{ const g=playing(3,0,1), {hs,step}=g; hs.rem=0; step(); assert.equal(hs.win,'draw','nobody loaded anything'); }

// bots: they lob sturdy things into their van from the kerb, never fragile ones
{ const g=playing(0,2), {hs}=g, id=Object.keys(hs.bots)[0], b=hs.bots[id], v=van(hs.pl[id].t);
  for (const [type,thrown] of [['bin',true],['tv',false]]) {
    const q=good(g,type), cx=(v[0]+v[1])/2; Object.assign(b,{x:cx,z:v[2]-2.5,y:0,yaw:0}); hs.goods.forEach(o=>{ if (o[6]===id) { o[6]=''; } });
    q[6]=id; hs.pl[id].hd=q[0]; hs.pl[id].ld=1; hs._.ai[id]={};
    H.tick(hs,g.ros,.05);
    assert.equal(!!q[8],thrown,type+(thrown?' is lobbed':' is carried'));
    if (thrown) { for (let i=0;i<60 && q[8];i++) H.tick(hs,g.ros,.02); assert.equal(M.vanOf(q),hs.pl[id].t,'into the van'); }
  } }
// bot rounds in both settings: vans fill, rivals get shoved, nothing fragile is thrown
for (const ffa of [0,1]) {
  const g=playing(0,8,ffa), {hs,step}=g, shoves=new Set(), filled=new Set(); let helped=false, lobbed=0;
  for (let i=0;i<20*200;i++) {
    step();
    for (const e of hs.ev) if (e[1]==='sv') shoves.add(e[0]);
    hs.mv.forEach((v,k)=>{ if (v>0) filled.add(k); });
    helped ||= hs.goods.some(q=>q[7]);
    for (const q of hs.goods) if (q[8]) { assert.notEqual(M.fragility(q),'fragile','bots never throw fragile things'); lobbed++; }
    if (hs.ph!=='play') break;
  }
  assert.equal(hs.ph,'end','the bell rang');
  assert.ok(filled.size>=(ffa?6:2),(ffa?'most':'both')+' vans had something in them: '+[...filled]);
  assert.ok(ffa ? hs.win===hs.pl[Object.keys(hs.pl).find(id=>hs.pl[id].t===hs.win)]?.t || hs.win==='draw' : ['red','blue','draw'].includes(hs.win),'a winner: '+hs.win);
  assert.equal(helped,!ffa,ffa?'nobody helps in free for all':'bots help each other with heavy things');
  assert.ok(shoves.size>0,'bots shove rivals who carry something');
  if (ffa) assert.equal(Object.keys(hs.pl).length,new Set(Object.values(hs.pl).map(p=>p.t)).size);
}

// ---------- the real map: from every van a walker reaches every thing ----------
{ const r=require('child_process').spawnSync(process.execPath,[__filename,'paths'],{encoding:'utf8'});
  if (r.status!==0) { process.stdout.write(r.stdout); process.stderr.write(r.stderr); assert.fail('paths'); }
  process.stdout.write(r.stdout); }
console.log('moving ok');

// Real-time bat duration, repeated hits and capped utility purchases.
{
  const g=playing(2,false,true),{hs,act,step}=g, a=hs.pl.p0,b=hs.pl.p1;
  put(g,'p0',0,2);put(g,'p1',0,1);a.cash=1000;
  for(const i of [1,1,1,2,2,2,0,0])act('p0','shop',i);
  assert.deepEqual([a.cash,a.lift,a.pad,a.bat],[485,2,6,2]);
  act('p0','shove',0);
  assert(b.blow && b.rag>14.98);
  act('p1','shove',Math.PI);assert(!a.rag);
  for(let i=0;i<600;i++)step(1/60);
  act('p0','shove',0);assert(b.rag>4.9 && b.rag<5);
  for(let i=0;i<297;i++)step(1/60);
  assert(b.rag>0);
  step(.03);assert(!b.rag && !b.blow && b.guard===5);
  act('p0','shove',0);assert(!b.rag,'protected while getting up');
  for(let i=0;i<101;i++)step(.05);
  act('p0','shove',0);assert(b.rag>0 && !b.blow);
}
{
  const g=playing(2),{hs,act}=g,p=hs.pl.p0,lamp=good(g,'lamp');
  put(g,'p0',0,2);p.cash=500;act('p0','shop',4);
  assert.equal(p.cash,300);
  put(g,'p0',lamp[2]+.5,lamp[4]);act('p0','grab',lamp[0]);act('p0','utility');
  assert.equal(p.basket.length,1);assert(!hs.goods.includes(lamp));assert(!p.hd);
  act('p0','utility');assert.equal(p.basket.length,0);assert(hs.goods.includes(lamp));
  put(g,'p0',0,2);hs.rem=20;act('p0','shop',7);assert.equal(p.cash,270);
}
async function physical(){
  const R=require('@dimforge/rapier3d-compat'); await R.init();
  LM.Brawl={loadRapier:async()=>R};
  const g=playing(3,false,true), {hs,step,act}=g; await Promise.resolve();
  world.col.push({minx:-50,maxx:50,miny:-1,maxy:0,minz:-50,maxz:50});
  const tv=good(g,'tv');const mug=good(g,'mug');hs.goods=[tv];tv[2]=0;tv[3]=.05;tv[4]=1;
  for(let i=0;i<3;i++){put(g,'p'+i,0,2);act('p'+i,'grab',tv[0]);}
  assert.equal(tv[16][0],'p2');
  act('p0','beam',2,2,1);step();
  assert(tv[14].every(Number.isFinite));assert(tv[15].some(Math.abs));
  act('p0','shop',-1,tv[0]);assert(hs.goods.includes(tv),'another player still has a grip');
  act('p2','drop');act('p1','drop');
  act('p0','shop',-1,mug[0]);assert(hs.goods.includes(tv),'stale sale cannot sell a different item');
  put(g,'p0',4.55,2,Math.PI/2);
  act('p0','shop',-1,tv[0]); // the load is on the pad, the seller is outside
  assert.equal(events(hs,'mt').at(-1)[3],hs.pl.p0.cash);
  put(g,'p0',0,2);
  assert(!hs.goods.includes(tv));assert(hs.pl.p0.cash>0);
  act('p0','shop',0);assert.equal(hs.pl.p0.bat,2);
  put(g,'p1',0,1);act('p0','shove',0);
  assert.equal(hs.pl.p0.bat,1);assert(hs.pl.p1.rag>14.9);
  mug[2]=6;mug[3]=4;mug[4]=0;mug[10]=-35;hs.goods.push(mug);
  for(let i=0;i<15;i++)step();
  assert(!hs.goods.includes(mug),'high-speed impact destroyed the mug');
  assert(events(hs,'md').some(e=>e[2]===mug[0] && e.at(-1)===1));
  const missile=mug.slice();missile[0]=++hs.goodN;missile[13]=100;missile[2]=0;missile[3]=1;missile[4]=0;
  missile[9]=0;missile[10]=0;missile[11]=-13;hs.goods.push(missile);
  hs._.fly[missile[0]]='p0';put(g,'p2',0,-2);
  for(let i=0;i<5;i++)step();
  assert(hs.pl.p2.rag>0,'physical throw knocks over an opponent');
  console.log('Rapier contested grip, rotation, sale and bat OK');
}
physical().catch(e=>{console.error(e);process.exitCode=1;});
