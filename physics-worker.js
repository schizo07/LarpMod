﻿'use strict';
// One match per worker. The shared mode scripts have a single current world,
// and a slow Rapier step must never block the WebSocket relay.
const {parentPort,workerData}=require('node:worker_threads');
const {mode,config,map,bots,players}=workerData;
async function start(){
  const classic=!['bomb','brawl','trash','hood','missile'].includes(mode);
  const R=['brawl','trash','hood','move','missile'].includes(mode)?require('@dimforge/rapier3d-compat'):null;
  if(R)await R.init();
  global.window={performance,RAPIER:R,THREE:classic?require("three"):{Raycaster:class{},MeshLambertMaterial:class{},MeshBasicMaterial:class{}}};
  for(const file of ['maps','maps2','maps3','core'])require('./src/'+file);
  const LM=window.LM;
  let world;
  if(classic){
    const E=LM.E,T=window.THREE;
    E.loadMap=E.physicsMap;
    const ray=new T.Ray(),box=new T.Box3(),point=new T.Vector3();
    E.ray=(o,d,far)=>{
      ray.set(o,d);
      let hit=null;
      for(const c of E.world().col){
        if(c.off)continue;
        box.min.set(c.minx,c.miny,c.minz);box.max.set(c.maxx,c.maxy,c.maxz);
        if(!ray.intersectBox(box,point))continue;
        const distance=o.distanceTo(point);
        if(distance<=far){far=distance;hit={distance,point:point.clone()};}
      }
      return hit;
    };
  }else LM.E={...LM.E,loadMap(key){
    const def=LM.MAPS[key]();
    world={def,props:[],spawns:def.spawns,bounds:def.bounds,col:[]};
  },world:()=>world};
  const scripts={
    bomb:['bomb/sim','bomb/arenas','bomb/games','bomb/bots'],
    brawl:['brawl/sim','brawl/BrawlAssetManifest','brawl/arenas','brawl/bots'],
    trash:['brawl/sim','jenga/sim','jenga/maps'],
    hood:['brawl/sim','jenga/sim','hood/sim','hood/fits','hood/maps','hood/events','hood/antics','hood/bots'],
    missile:['missile/land','missile/sim','missile/blocks','missile/bunker','missile/bots']
  };
  const name=mode==='trash'?'jenga':mode;
  for(const file of [...(classic?['prophunt','guesswho','modes','snow','dodge','moving-sites','moving','shuffle']:[...scripts[mode],'guesswho','modes',name+'/mode'])])require('./src/'+file);
  if(mode==='move') LM.move.setRapier(R);
  else if(R)Object.assign((mode==='trash'?LM.Jenga:mode==='hood'?LM.Hood:mode==='missile'?LM.Missile:LM.Brawl).engine,{R,state:'ready'});
  const H=LM.H, hs=H.newState(mode), roster=new Map(players.map(p=>[p.pid,p]));
  for(const k of Object.keys(hs.cfg[mode])){
    const limit={time:classic?600:300,blind:60,auto:1,rounds:10,len:2,list:2,game:20,ffa:1,waves:12,len:300,quick:1,gm:mode==='hood'?LM.Hood.GAMES.length:0,mod:mode==='bomb'?LM.Bomb.MODS.length-1:0}[k];
    const v=config?.[k];
    if(Number.isInteger(v)&&v<=(limit||0)&&v>=(k==='time'?30:k==='rounds'?1:0))hs.cfg[mode][k]=v;
  }
  if(H.mapsFor(mode,hs).includes(map))H.setMap(hs,map);
  for(const {id,nm,cl} of bots)hs.bots[id]={nm,cl,x:0,y:0,z:0,yaw:0,m:'',r:0,vy:0};
  H.tick(hs,roster,0);
  if(roster.size+bots.length<H.least(hs))throw Error('Not enough players');
  H.start(hs,roster);
  const walk=classic?require('./physics-walk')(LM,hs,roster):null;
  // Every physics step goes out as soon as it is taken (PHYSICS_SEND_HZ, 20 to 60, can send fewer).
  // An input that arrives now is in the next snapshot, at most one step later.
  const STEP=1000/60,every=Math.max(1,Math.round(60/Math.min(60,Math.max(20,Number(process.env.PHYSICS_SEND_HZ)||60))));
  let previous=performance.now(),ticks=0,phase='',timer=0,stopped=false;
  const publish=()=>{
    const state=H.pub(hs);
    if(walk && hs.ph!=='lobby'){
      state.motion=walk.snapshot();
      // Remote guns and melee animations consume these action edges.
      // Keep them separate from the constantly changing position delta.
      state.fxInputs={};
      for(const [id,{a}] of roster)if(a){
        const l=a.l.filter(t=>['s','k','w','t','kt'].includes(t[1]));
        state.fxInputs[id]={s:a.s,n:a.n,l};
      }
    }
    parentPort.postMessage(state);
  };
  function tick(){
    const now=performance.now(),dt=Math.min(.10,(now-previous)/1000);
    previous=now;
    walk?.advance(dt);
    H.tick(hs,roster,dt);
    walk?.events();
    if(!classic)LM[name].pump(hs,dt);
    if(++ticks%every===0 || phase!==hs.ph){publish();phase=hs.ph;}
  }
  // setInterval(fn,16.67) runs every 16 ms in Node and drifts. Aim each step at its own slot on a 60 Hz clock,
  // so every snapshot holds one new physics step.
  let due=performance.now();
  function loop(){
    if(stopped)return;
    tick();
    due+=STEP;
    const now=performance.now();
    if(now-due>100)due=now;   // a long stall: carry on from here instead of racing to catch up
    timer=setTimeout(loop,Math.max(0,due-now));
  }
  loop();
  parentPort.on('message',m=>{
    if(m.stop){stopped=true;clearTimeout(timer);H.toLobby(hs);publish();return;}
    if(m.leave){roster.delete(m.leave);return;}
    roster.set(m.pid,m);
    // Preserve quick taps between ticks (including press counters).
    if(!classic && m.bi && mode!=='trash' && mode!=='hood')LM[name].heard(hs,m.pid,m.bi);
    if(m.ji && mode==='trash')LM.jenga.own(hs,m.pid,m.ji);
    if(m.ji && mode==='hood')LM.hood.own(hs,m.pid,m.ji);
  });
}
start().catch(err=>{throw err;});
