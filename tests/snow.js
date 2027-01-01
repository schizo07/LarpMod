'use strict';
// Snowball Fight rules: scooping, damage by size, healing, the shrinking zone, the storm and scoring.
const assert = require('assert').strict;
global.window = {THREE:{Raycaster:class {}, MeshLambertMaterial:class {}, MeshBasicMaterial:class {}}};
require('../src/maps.js'); require('../src/maps2.js'); require('../src/core.js');
const LM = window.LM;
let world, walls = [];
LM.E = { propInfo:LM.E.propInfo, loadMap(key) { const def=LM.MAPS[key](); world={def,props:[],spawns:def.spawns,bounds:def.bounds,col:walls}; },
  world:()=>world, groundAt:()=>0, ray:()=>null, los:()=>true, roofAbove:()=>false, move() {}, path:()=>[],
  freeSpot:(r,rad,a)=>[a[0]+1+r()*(a[1]-a[0]-2),a[2]+1+r()*(a[3]-a[2]-2),0] };
require('../src/guesswho.js'); require('../src/modes.js'); require('../src/snow.js');
const H = LM.H, S = LM.snow.S;
function game(n,map='village') {
  const hs=H.newState('snow'); H.setMap(hs,map); const ros=new Map();
  for (let i=0;i<n;i++) ros.set('p'+i,{name:'P'+i,cl:i,p:[0,0,0,0,0],a:{s:1,n:0,l:[]}});
  H.start(hs,ros);
  const step=(dt=.05)=>H.tick(hs,ros,dt);
  const act=(id,...a)=>{ const q=ros.get(id).a; q.l=[[++q.n,...a]]; step(.01); };
  step(.01);
  return {hs,ros,step,act};
}
function playing(n) {
  const g=game(n);
  g.act('p0','scoop',g.hs.snow[0][0]); assert.equal(g.hs.pl.p0.ball,0,'no scooping before the start');
  g.hs.rem=0; g.step(.01); assert.equal(g.hs.ph,'play');
  return g;
}
const put=(g,id,x,z)=>{ g.ros.get(id).p=[x,0,z,0,0]; };
// everyone starts apart
{ const {hs}=game(8), at=Object.values(hs.pl).map(p=>p.sp);
  for (const a of at) for (const b of at) if (a!==b) assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>6,'spawns are spread out'); }
// scooping: one press, one stack, paid when the animation ends, and only if you stay
{ const g=playing(2), {hs,act,step}=g;
  put(g,'p0',5,5); put(g,'p1',30,30);
  hs.snow=[[900,5,6,0,4,4],[901,15,15,0,4,4],[902,5,3,0,10,10]];
  act('p0','scoop',901); step(2); assert.equal(hs.pl.p0.ball,0,'too far away');
  act('p0','scoop',900); for (let i=0;i<20;i++) step(); assert.equal(hs.pl.p0.ball,0,'still digging after a second');
  act('p0','scoop',900); for (let i=0;i<4;i++) step(); assert.equal(hs.pl.p0.ball,1); for (let i=0;i<40;i++) step(); assert.equal(hs.pl.p0.ball,1,'no more without another press');
  act('p0','scoop',902); step(.3); put(g,'p0',5,20); for (let i=0;i<30;i++) step(); assert.equal(hs.pl.p0.ball,1,'walking off cancels');
  put(g,'p0',5,5);
  for (let i=0;i<6;i++) { act('p0','scoop',902); for (let k=0;k<25;k++) step(); }
  assert.equal(hs.pl.p0.ball,4,'four stacks at most');
}
// drifts hold ten, refill slowly and survive the storm. Small piles hold four and do not.
{ const g=playing(2), {hs,step}=g;
  const big=hs.snow.filter(s=>s[5]===10); assert.equal(big.length,world.def.drifts.length); assert.ok(big.every(s=>s[4]===10));
  big[0][4]=0; for (let i=0;i<200;i++) step(); assert.ok(Math.abs(big[0][4]-10/S.drift.grow)<.05);
  put(g,'p0',hs.rings[4][0],hs.rings[4][1]); put(g,'p1',hs.rings[4][0],hs.rings[4][1]);
  hs.rem=9; step(); assert.equal(hs.snow.filter(s=>s[5]===10).length,big.length); assert.ok(hs.snow.filter(s=>s[5]===4).every(s=>s[4]<=4 && Math.hypot(s[1]-hs.rings[4][0],s[2]-hs.rings[4][1])<8)); }
// damage, healing, knock-down and protection
const downs=[];
for (const power of [0,1]) for (let n=1;n<=4;n++) {
  const g=playing(2), {hs,act,step}=g;
  put(g,'p0',0,6); put(g,'p1',0,0); hs.pl.p0.ball=n; hs.pl.p0.hp=50; hs.pl.p1.dig=1; hs.pl.p1.aim=1;
  act('p0','snow',0,0,power); assert.equal(hs.pl.p0.ball,0); assert.equal(hs.balls.length,power?hs.balls.length:1);
  const copy=H.fix(JSON.parse(JSON.stringify(H.pub(hs)))); // a new host picks up a ball in flight
  let hit; for (let i=0;i<12;i++) { step(); H.tick(copy,g.ros,.05); hit ||= hs.ev.find(e=>e[1]==='sb'); }
  for (const s of [hs,copy]) {
    assert.equal(s.pl.p1.hp,100-[0,10,15,20,25][n]); assert.equal(s.pl.p0.hp,50+[0,2,3,4,5][n]);
  }
  assert.equal(hit[6],[0,10,15,20,25][n]); assert.ok(hit[9]<0,'pushed the way the ball flew');
  downs.push([power,n,hit[7],-hit[9]]); assert.ok(hs.pl.p1.slow>hs.pl.p1.inv && hs.pl.p1.inv>hs.pl.p1.rag && !hs.pl.p1.dig && !hs.pl.p1.aim);
  assert.equal(hs.pl.p0.sc,n===4?1:.5); const sc=hs.pl.p0.sc;
  const hp=hs.pl.p1.hp; hs.pl.p1.inv=1; hs.pl.p0.ball=4; act('p0','snow',0,0,1); for (let i=0;i<8;i++) step();
  assert.equal(hs.pl.p1.hp,hp,'protected while down and just after'); assert.equal(hs.pl.p0.sc,sc,'no points for hitting someone protected'); assert.ok(hs.ev.some(e=>e[1]==='sb' && e[6]===0));
  hs.pl.p1.rag=1; hs.pl.p1.ball=2; act('p1','snow',0,0,1); assert.equal(hs.pl.p1.ball,2,'no throwing from the floor');
}
for (let i=0;i<8;i++) { if (i%4) assert.ok(downs[i][2]>downs[i-1][2] && downs[i][3]>downs[i-1][3],'more snow, more force'); if (i>3) assert.ok(downs[i][2]>downs[i-4][2] && downs[i][3]>downs[i-4][3],'harder throw, more force'); }
// a longer hold flies faster and farther
{ const range=p=>{ let [x,y,z,vx,vy,vz]=LM.snow.launch([0,0,0],0,.2,p); while(y>0) { y+=vy*.01; vy-=S.gravity*.01; z+=vz*.01; } return -z; };
  assert.ok(range(.5)>range(0)*1.8 && range(1)>range(.5)*1.5); }
// cover blocks even the fastest snowball, and empty hands throw nothing
{ walls=[{minx:-2,maxx:2,miny:0,maxy:3,minz:2,maxz:2.25}];
  const g=playing(2); put(g,'p0',0,6); put(g,'p1',0,0);
  g.act('p0','snow',0,0,1); assert.equal(g.hs.balls.length,0);
  g.hs.pl.p0.ball=4; g.act('p0','snow',0,0,1); for (let i=0;i<12;i++) g.step();
  assert.equal(g.hs.pl.p1.hp,100); assert.equal(g.hs.balls.length,0); walls=[]; }
// credit: storm deaths soon after a hit, and assists
{ const setup=()=>{ const g=playing(4), {hs}=g; hs.rem=100; const z=LM.snow.zone(hs,100); hs.snow=[]; hs._.item=99; for (const id of ['p0','p1','p3']) put(g,id,z.x,z.z); put(g,'p2',z.x+z.r+4,z.z); return g; };
  const shoot=(g,by,n=1)=>{ const w=g.ros.get('p2').p; g.hs.pl.p2.inv=0; g.hs.balls.push([++g.hs.ballN,by,n,w[0],1.2,w[2]+.3,0,0,-20,0,1]); g.step(.02); };
  { const g=setup(), {hs,step}=g; hs.pl.p2.hp=100; shoot(g,'p1'); shoot(g,'p0'); hs.pl.p2.hp=S.storm[1]*4; for (let i=0;i<200 && hs.pl.p2.al;i++) step(); assert.equal(hs.pl.p2.al,0);
    assert.equal(hs.pl.p0.sc,.5+3,'last to hit gets the knockout'); assert.equal(hs.pl.p1.sc,.5+1,'the other gets an assist'); assert.equal(hs.pl.p3.sc,0); const e=hs.ev.find(q=>q[1]==='k'); assert.deepEqual([e[3],e[7],e[8]],['p0','storm',['p1']]); }
  { const g=setup(), {hs,step}=g; shoot(g,'p0'); hs.pl.p2.hp=1e4; for (let i=0;i<210;i++) step(); hs.pl.p2.hp=.01; step(); assert.equal(hs.pl.p2.al,0); assert.equal(hs.ev.find(q=>q[1]==='k')[3],'','too long ago for a knockout'); assert.equal(hs.pl.p0.sc,.5+1,'but still an assist'); }
  { const g=setup(), {hs,step}=g; shoot(g,'p1'); hs.pl.p2.hp=5; shoot(g,'p0'); assert.equal(hs.pl.p0.sc,.5+3); assert.equal(hs.pl.p1.sc,.5+1,'assist on a snowball knockout'); }
  { const g=setup(), {hs,step}=g; hs.pl.p2.hp=.01; step(); assert.ok(Object.values(hs.pl).every(p=>p.sc===0),'nobody hit them, nobody scores'); } }
// each zone sits inside the one before and only ever shrinks
for (let k=0;k<50;k++) { const {hs}=playing(2), R=hs.rings;
  for (let i=1;i<R.length;i++) assert.ok(Math.hypot(R[i][0]-R[i-1][0],R[i][1]-R[i-1][1])+R[i][2]<=R[i-1][2]+.2);
  let last=99; for (let t=180;t>=120;t--) assert.equal(LM.snow.zone(hs,t).r,S.ringSize[0],'still for the first minute');
  { let was=S.ringSize[0]; for (let t=119;LM.snow.zone(hs,t+1).r>0;t--) { const now=LM.snow.zone(hs,t).r; assert.ok(was-now>.3,'never stops: '+t); was=now; } assert.equal(LM.snow.zone(hs,34).r,0); }
  for (const time of [150,240]) { hs.cfg.snow.time=time; assert.equal(LM.snow.zone(hs,time-60).r,S.ringSize[0]); assert.ok(LM.snow.zone(hs,time-61).r<S.ringSize[0]); assert.equal(LM.snow.zone(hs,1).r,0); } hs.cfg.snow.time=180;
  for (let t=180;t>=0;t--) { const z=LM.snow.zone(hs,t); assert.ok(z.r<=last+1e-9); last=z.r; } assert.equal(last,0); }
// the storm, a knockout, and the score
{ const g=playing(3), {hs,step}=g;
  hs.rem=110; const z=LM.snow.zone(hs,110);
  put(g,'p0',z.x,z.z); put(g,'p1',z.x,z.z); put(g,'p2',z.x+z.r+5,z.z);
  hs.pl.p2.hp=S.storm[z.stage]*2+.01;
  for (let i=0;i<20;i++) step(); assert.ok(hs.pl.p2.hp<hs.pl.p0.hp && hs.pl.p2.al===1); assert.equal(hs.pl.p0.hp,100);
  for (let i=0;i<22;i++) step(); assert.equal(hs.pl.p2.al,0); assert.ok(hs.ev.some(e=>e[1]==='k'&&e[2]==='p2'&&e[7]==='storm'));
  put(g,'p0',z.x,z.z+2); hs.pl.p1.hp=5; hs.pl.p0.ball=1; g.act('p0','snow',0,0,.5); for (let i=0;i<8;i++) step();
  assert.equal(hs.win,'p:p0'); assert.equal(hs.pl.p0.sc,.5+3+5,'a hit, a knockout and surviving'); assert.equal(hs.pl.p1.sc,0); assert.equal(hs.pl.p2.sc,0);
  hs.rem=0; step(); assert.equal(hs.rd,2); assert.equal(hs.pl.p2.hp,100); assert.equal(hs.pl.p0.ball,0);
  H.setMode(hs,'ph'); assert.ok(!hs.rings && !hs.snow && !hs.balls,'nothing is left behind for other modes');
}
// drinks go in the pocket, take three seconds, and are lost to nobody when interrupted
{ const g=playing(2), {hs,step,act}=g, p=hs.pl.p0; put(g,'p0',0,6); put(g,'p1',0,-6); hs.snow=[]; hs._.item=99;
  hs.items=[[1,0,6,0,0],[2,0,6,0,1],[3,0,6,0,0]]; step(); assert.equal(hs.items.length,2,'one drink at a time, of either kind'); assert.equal(p.cola,1); assert.equal(p.potion,0); hs.items=[];
  for (let i=0;i<40;i++) step(); assert.ok(!p.soda && !p.fx,'nothing happens until you drink');
  act('p0','drink',1); assert.equal(p.drink,0,'no cola at full health');
  p.hp=50; act('p0','hold',1); assert.equal(p.hold,1); act('p0','drink',1); for (let i=0;i<50;i++) step(); assert.equal(p.cola,1); assert.equal(p.hp,50);
  act('p0','hold',0); assert.equal(p.drink,0); for (let i=0;i<30;i++) step(); assert.equal(p.cola,1,'switching away stops it');
  p.ball=2; act('p0','drink',1); step(1); act('p0','snow',0,0,1); assert.equal(p.ball,2,'no throwing while drinking');
  hs.balls=[[77,'p1',1,0,1.2,5.5,0,0,20,.5,1]]; step(); assert.equal(p.drink,0,'a hit interrupts'); assert.equal(p.cola,1); p.rag=p.inv=0; p.hp=50;
  act('p0','drink',1); for (let i=0;i<61;i++) step(); assert.equal(p.cola,0); assert.equal(p.hold,0); for (let i=0;i<40;i++) step(); assert.ok(p.hp>53 && p.hp<56,'gradual'); for (let i=0;i<70;i++) step(); assert.ok(Math.abs(p.hp-60)<.1);
  p.potion=1; hs.items=[[3,0,6,0,0]]; step(); assert.equal(hs.items.length,1,'no cola while carrying a potion'); assert.ok(!p.cola); act('p0','drink',2); for (let i=0;i<62;i++) step(); assert.equal(p.potion,0); assert.equal(p.cola,1,'free again once it is finished'); }
// potions: a secret until finished, all three turn up, and they last fifteen seconds
{ const got=new Set();
  for (let k=0;k<60;k++) { const g=playing(2), {hs}=g; put(g,'p0',0,6); hs._.item=99; hs.items=[[1,0,6,0,1]]; g.step(); g.act('p0','drink',2);
    if (k<8) { for (let i=0;i<55;i++) g.step(); assert.ok(!hs.pl.p0.fx && !/ghost|tiny|huge/.test(JSON.stringify(H.pub(hs))),'nothing sent out gives it away'); for (let i=0;i<8;i++) g.step(); } else { g.step(1.6); g.step(1.6); }
    got.add(hs.pl.p0.fx); assert.ok(hs.ev.some(e=>e[1]==='dk' && e[4]===hs.pl.p0.fx));
    if (!k) { for (let i=0;i<285;i++) g.step(); assert.ok(hs.pl.p0.fx); for (let i=0;i<20;i++) g.step(); assert.equal(hs.pl.p0.fx,''); } }
  assert.deepEqual([...got].sort(),['ghost','huge','tiny']);
  const hit=(me,them,off=0,n=4)=>{ const g=playing(2), {hs}=g; put(g,'p0',off,6); put(g,'p1',0,0); Object.assign(hs.pl.p0,{ball:n,fx:me,fxT:9}); Object.assign(hs.pl.p1,{fx:them,fxT:9}); g.act('p0','snow',0,them==='tiny'?-.12:0,1); for (let i=0;i<8;i++) g.step(); return 100-hs.pl.p1.hp; };
  assert.equal(hit('',''),25); assert.equal(hit('ghost',''),25); assert.equal(hit('tiny',''),25); assert.equal(hit('huge',''),25);
  assert.equal(hit('','tiny'),38); assert.equal(hit('','huge'),15);
  assert.equal(hit('','',.75),0); assert.equal(hit('huge','',.75),25,'a huge snowball is easier to land'); assert.equal(hit('','huge',.75),15,'a huge player is easier to hit');
  assert.equal(hit('','',.6),25); assert.equal(hit('tiny','',.6),0,'a tiny snowball is harder to land'); assert.equal(hit('','tiny',.5),0,'a tiny player is harder to hit'); }
// the two-level map: people and drifts on both floors, three stairs, two lifts that never disagree
for (let n=5;n<=16;n++) for (let k=0;k<30;k++) { const low=Object.values(game(n,'station').hs.pl).filter(p=>!p.sp[3]).length; assert.ok(low>0 && low<=n*.6,'both levels get players: '+low+' of '+n); }
{ const {hs,step}=game(12,'station'), def=world.def, top=def.levels[1];
  assert.equal(hs.map,'station'); assert.equal(def.lifts.length,2);
  const ys=Object.values(hs.pl).map(p=>p.sp[3]||0); assert.ok(ys.includes(0) && ys.includes(top));
  assert.ok(hs.snow.some(s=>s[5]===10 && s[3]===top) && hs.snow.some(s=>s[5]===10 && s[3]===0));
  assert.ok(hs.rings[0][2]<S.ringSize[0]);
  const ends=new Set(); for (let k=0;k<60;k++) { const R=game(3,'station').hs.rings, e=R[4]; ends.add(def.lifts.findIndex(l=>l[0]===e[0] && l[1]===e[1])); assert.equal(e[2],0,'and shrinks to nothing');
    for (let i=1;i<5;i++) assert.ok(Math.hypot(R[i][0]-R[i-1][0],R[i][1]-R[i-1][1])+R[i][2]<=R[i-1][2]+.25,'each zone inside the last'); }
  assert.deepEqual([...ends].sort(),[0,1],'ends at either lift, never anywhere else');
}
// a lift waits for its button, goes up, stays three seconds and comes back
{ const g=game(2,'station'), {hs,act,step,ros}=g; hs.rem=0; step(.01); const l=world.def.lifts[0], top=world.def.levels[1], at=(x,y,z)=>{ ros.get('p0').p=[x,y,z,0,0]; }, L=()=>LM.snow.lifts(hs.cfg.snow.time-hs.rem,hs.lifts)[0];
  for (let i=0;i<200;i++) step(); assert.ok(L().y<.13,'waits at the bottom'); hs.pl.p0.hp=hs.pl.p1.hp=100;
  at(l[0]+6,0,l[1]); act('p0','lift',0); assert.equal(hs.lifts[0],-1,'only from inside'); at(l[0],top,l[1]); act('p0','lift',0); assert.equal(hs.lifts[0],-1,'and not from above it');
  at(l[0],.12,l[1]); act('p0','lift',0); assert.ok(hs.lifts[0]>=0); assert.equal(hs.lifts[1],-1,'the other one stays put');
  const body={x:l[0],y:.12,z:l[1],vy:0}; let high=0, t=0, copy=H.fix(JSON.parse(JSON.stringify(H.pub(hs))));
  for (;t<9;t+=.1) { const y=L().y; assert.ok(LM.snow.ride(body,[L()]),'never falls through'); if (y>top-.01) high+=.1; if (t<7) act('p0','lift',0); else step(.01); step(.09); }
  assert.ok(high>2.7 && high<3.5,'up for three seconds: '+high); assert.ok(L().y<.13); assert.ok(copy.lifts[0]>=0,'a new host knows it was moving');
  at(l[0],.12,l[1]); act('p0','lift',0); step(1); assert.ok(L().y>.13,'can be used again'); body.y=L().y; body.vy=5; assert.ok(!LM.snow.ride(body,[L()]),'can jump off'); }
// a snowball in the face blinds, one in the chest or the back of the head does not
{ for (const [y,yaw,want] of [[1.7,0,true],[1,0,false],[1.7,Math.PI,false]]) {
    const g=playing(2), {hs,step}=g; hs.snow=[]; put(g,'p0',20,0); put(g,'p1',0,0); g.ros.get('p1').p[3]=yaw; hs.balls=[[1,'p0',2,0,y,-1,0,0,40,.5,1]]; step(.05);
    assert.equal(hs.pl.p1.hp,85); assert.equal(hs.pl.p1.blind>0,want,y+' '+yaw); } }
// trees and icicles: a hit drops what they hold on whoever is below, once, until it builds up again
{ const g=playing(3), {hs,step}=g, [x,z,lo,,r]=LM.snow.overhead()[3]; hs._.item=99; hs.snow=[]; put(g,'p0',x+30,z); put(g,'p1',x+r*.5,z); put(g,'p2',x+r+2,z);
  assert(lo>1.7,'nobody bumps their head on it'); const shoot=()=>{ hs.balls=[[1,'p0',1,x,lo+.3,z,0,0,0,.5,1]]; step(.01); };
  shoot(); assert.equal(hs.balls.length,0,'the branches stop it'); assert.equal(hs.pl.p1.hp,100,'it takes a moment to land'); for(let i=0;i<12;i++) step();
  assert.equal(hs.pl.p1.hp,100-S.drop.tree.damage); assert.ok(hs.pl.p1.rag>0 && hs.pl.p1.blind>0); assert.equal(hs.pl.p2.hp,100,'only those underneath'); assert.ok(hs.pl.p0.sc>0); assert.ok(hs.snow.length,'and there is snow to scoop');
  hs.pl.p1.inv=hs.pl.p1.rag=0; shoot(); for(let i=0;i<12;i++) step(); assert.equal(hs.pl.p1.hp,100-S.drop.tree.damage,'bare for a while'); }
{ const g=game(2,'station'), {hs,step}=g; hs.rem=0; step(.01); const L=LM.snow.overhead(); assert.ok(L.length>=15 && L.every(q=>q[5]===1),'icicles in the tunnels: '+L.length);
  const [x,z,lo]=L[0]; hs._.item=99; put(g,'p0',x,z); g.ros.get('p1').p=[x+9,0,z,0,0]; hs.balls=[[1,'p1',1,x,lo+.5,z,0,0,0,.5,1]]; for(let i=0;i<12;i++) step(); assert.equal(hs.pl.p0.hp,100-S.drop.ice.damage);
  g.ros.get('p0').p=[L[1][0],world.def.levels[1],L[1][1],0,0]; hs.pl.p0.inv=hs.pl.p0.rag=0; hs.balls=[[2,'p1',1,L[1][0],lo+.5,L[1][1],0,0,0,.5,1]]; for(let i=0;i<12;i++) step(); assert.equal(hs.pl.p0.hp,100-S.drop.ice.damage,'not through the floor above'); }
// giant snowballs: a full snowball at a pile, bigger with distance, a shove, and they stop snowballs until they break
{ const g=playing(3), {hs,step,act}=g, p=hs.pl.p0; hs._.item=99; hs.snow=[[900,0,10,0,4,4]]; put(g,'p0',0,8.5); put(g,'p1',0,-10); put(g,'p2',40,40); p.ball=3; act('p0','roll',0,900); assert.equal(p.push,0,'it takes a full snowball');
  p.ball=4; act('p0','roll',0,900); assert.ok(p.push && !p.ball); const q=hs.rolls[0], r0=q[4]; act('p0','snow',0,0,1); assert.equal(hs.balls.length,0,'both hands are busy');
  for(let i=0;i<40;i++){ put(g,'p0',0,8.5-i*.25); step(); } assert.ok(q[4]>r0+.2,'it grows'); assert.ok(Math.abs(q[2]-(8.5-39*.25-q[4]-.55))<.3,'right in front of you');
  hs.balls=[[5,'p1',4,0,q[4],q[2]-3,0,0,40,.5,1]]; step(.1); assert.equal(hs.balls.length,0); assert.equal(p.hp,100,'it covers whoever pushes it');
  act('p0','shove',0); assert.equal(p.push,0); for(let i=0;i<30;i++) step(); assert.ok(hs.pl.p1.hp<=100-S.roll.damage[0] && hs.pl.p1.rag>0,'flattened'); assert.equal(hs.pl.p1.hits[0][0],'p0');
  for(let i=0;i<900 && hs.rolls.length;i++) { hs.rem=150; step(); } assert.equal(hs.rolls.length,0,'it melts in the end'); }
{ walls=[{minx:-5,maxx:5,miny:0,maxy:3,minz:-4,maxz:-3.6}]; const g=playing(2), {hs,step}=g; hs._.item=99; hs.snow=[]; put(g,'p0',0,2); put(g,'p1',0,-7); hs.rolls=[[7,0,0,0,.8,0,-12,'','p0']]; for(let i=0;i<20;i++) step(); assert.equal(hs.rolls.length,0,'it breaks on a wall'); assert.equal(hs.pl.p1.hp,100); assert.ok(hs.snow.length); walls=[]; }
// being knocked over, or out, lets go of it
{ const g=playing(2), {hs,step}=g; hs.snow=[]; put(g,'p0',0,0); put(g,'p1',0,9); hs.rolls=[[7,0,-1.2,0,.6,0,0,'p0','p0']]; hs.pl.p0.push=7; hs.balls=[[1,'p1',1,0,1.2,1,0,0,-40,.2,1]]; step(.05); assert.equal(hs.pl.p0.push,0); assert.equal(hs.rolls[0][7],''); }
// sliding: fast, low, sweeps people over, grabs snow, then a rest. Ice carries you farther
{ const g=playing(2), {hs,step,act}=g, p=hs.pl.p0, speed=()=>H.runStep(hs,p,{crouch:true},true,.01), slow=speed(); hs._.item=99; hs.snow=[[901,0,-1.5,0,2,4]]; put(g,'p0',0,0); put(g,'p1',0,-4);
  act('p0','slide'); assert.ok(speed()>slow*3); hs.balls=[[1,'p1',1,0,1.6,-.6,0,0,20,.2,1]]; step(.02); assert.equal(p.hp,100,'a throw goes over you');
  for(let i=0;i<14;i++){ put(g,'p0',0,-i*.3); step(.05); } assert.equal(p.ball,1,'snow on the way'); assert.equal(hs.pl.p1.hp,100-S.slide.damage); assert.ok(hs.pl.p1.rag>0); for(let i=0;i<6;i++) step(); act('p0','slide'); assert.equal(p.slide,0,'a rest');
  const time=(x,z)=>{ const g=playing(2); g.hs.snow=[]; put(g,'p0',x,z); put(g,'p1',40,40); g.act('p0','slide'); let n=0; while(g.hs.pl.p0.slide>0){ g.step(); n++; } return n*.05; }; const [a,b,c,d]=world.def.ice[0]; assert.ok(time((a+b)/2,(c+d)/2)>time(30,30)+1); }
// whole bot rounds use all of it and end
{ const seen=new Set(); for(let k=0;k<4;k++){ const hs=H.newState('snow'), ros=new Map(); for(let i=0;i<8;i++) H.addBot(hs); H.setMap(hs,k%2?'station':'village'); H.start(hs,ros); for(const id in hs.bots) Object.assign(hs.bots[id],{}); let n=0, last=0;
  LM.E.move=(b,vx,vz,dt)=>{ b.x+=vx*dt; b.z+=vz*dt; }; while(hs.ph!=='end' && n++<4200){ H.tick(hs,ros,.05); for(const e of hs.ev) if(e[0]>last){ last=e[0]; if(e[1]==='sb') seen.add(e[13]); } for(const q of hs.rolls) assert.ok(q.slice(1,7).every(Number.isFinite)); for(const b of Object.values(hs.bots)) assert.ok(Number.isFinite(b.x+b.z),'a bot fell out of the world'); } assert.equal(hs.ph,'end'); } LM.E.move=()=>{};
  for(const how of ['snow','face','roll','slide']) assert.ok(seen.has(how),'bots never managed: '+how+' '+[...seen]); }
console.log('Passed Snowball Fight checks.');
