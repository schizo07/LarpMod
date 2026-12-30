'use strict';
// Client frames are replayed once, in order, against the worker's collision
// world. A small time allowance absorbs packet jitter without accepting speed
// or position from a client. Both room owner and guests use this path.
module.exports=function walking({E,H,GW,snow,move,PROPS},s,ros){
  const bodies=new Map(), mode=s.mode;
  let round=-1,event=0;
  function spawn(id,p){
    const [x,z,yaw,y=0]=p.sp;
    const m={x,y,z,yaw,vy:0,hvx:0,hvz:0,stam:1,ack:0,budget:0,idle:0};
    bodies.set(id,m);
    return m;
  }
  function step(m,p,r,dt,wx,wz,flags){
    const hunter=mode==='gw' && p.t==='s';
    const locked=(s.ph==='pre' && H.startLocked(mode,p.t)) ||
      (hunter && (p.g?.aim || GW.active(p.g?.jail,s.rem)));
    if(locked || r.si){wx=wz=flags=m.hvx=m.hvz=m.buffer=m.grace=0;}
    if((flags&4 && p.t!=='p') || p.down)m.crouch=true;
    else if(m.crouch && E.canStand(m,.35,1.8))m.crouch=false;
    const run=!!(flags&1) && !hunter && !m.crouch && Math.hypot(wx,wz)>.3;
    const sp=H.runStep(s,p,m,run,dt),[rad,hgt]=H.walkDims(m);
    const ox=m.x,oz=m.z;
    if(mode==='snow')snow.ride(m,snow.lifts(snow.roundTime(s,s.rem),s.lifts));
    if(m.vault){
      const v=m.vault,k=Math.min(1,(v.t+=dt)/v.time);
      [m.x,m.y,m.z]=H.vaultAt(v.from,v.to,k,p.t==='k');
      m.vy=m.hvx=m.hvz=0;m.og=true;
      if(k===1){m.y=v.from[1];m.vault=null;}
    }else if((mode==='snow' || mode==='move') && p.rag>0){
      const drag=Math.exp(-dt*(mode==='move'?move.S.slide:1.2));
      m.hvx*=drag;m.hvz*=drag;
      E.move(m,m.hvx,m.hvz,dt,rad,hgt);
    }else{
      E.pmove(m,wx,wz,sp,dt,rad,hgt,{jump:flags&2 && !p.down?7.1:0,cap:mode==='dr'?sp*1.32:sp});
      if(mode==='gw')GW.barrier(m,ox,oz,hunter || (s.ph==='play' && GW.active(p.g?.rv,s.rem)));
    }
  }
  function advance(dt){
    if(round!==s.rd){round=s.rd;bodies.clear();event=s.evn||0;}
    const W=E.world();
    W.gates.forEach((g,i)=>g.col.off=!!s.exits?.[i]?.open);
    W.pallets.forEach((g,i)=>g.col.off=s.pal?.[i]!==1);
    W.traps.forEach(({col},i)=>{if(col)col.off=s.ta?.[i]>.3 && s.ta[i]<4;});
    for(const id of bodies.keys())if(!ros.has(id))bodies.delete(id);
    for(const [id,r] of ros){
      const p=s.pl[id];
      if(!p?.sp)continue;
      // A card player has no walking frames. Derive the pose from the
      // assigned seat even when the client has sent no movement since joining.
      if(mode==='shuf')r.si=p.al===1 && p.sq ? 1 : 0;
      const m=bodies.get(id)||spawn(id,p);
      m.m=r.m=p.t==='p' && mode==='ph'?(Object.hasOwn(PROPS,r.m)?r.m:'smallbox'):'';
      m.r=r.r||0;
      m.budget=Math.min(.3,m.budget+dt);
      m.idle+=dt;
      if(p.al===1){
        for(const [rd,n,t,x,z,flags] of r.walk||[]){
          if(rd!==round || n<=m.ack)continue;
          if(t>m.budget+.001)break;
          m.ack=n;m.budget-=t;m.idle=0;
          step(m,p,r,t,x,z,flags);
        }
        // A stalled connection can't keep a body suspended above a pit.
        if(m.idle>.25){step(m,p,r,dt,0,0,0);m.budget=Math.max(0,m.budget-dt);}
      }
      r.cr=!!m.crouch;
      r.p=[m.x,m.y,m.z,...(r.view||[m.yaw,0])];
    }
  }
  function events(){
    // H.tick can replace the map and all spawn points on this tick.
    if(s.ph==='pre' && s.rd!==round)advance(0);
    for(const [n,kind,id,a,b,c,d,down,vx,vz] of s.ev||[]){
      if(n<=event)continue;
      event=n;
      const m=bodies.get(id);
      if(kind==='tp' && m)Object.assign(m,{x:a,z:b,y:c,yaw:d,hvx:0,hvz:0,vy:0,vault:null});
      if(kind==='vault' && m)m.vault={from:[m.x,m.y,m.z],to:H.vaultEnd(E.world().def,a,b,m.x,m.z),t:0,time:H.vaultFor(s.pl[id])};
      if(kind==='drop' && bodies.has(b))bodies.get(b).vault=null;
      if((kind==='sb' || kind==='sv') && down && bodies.has(a))Object.assign(bodies.get(a),{hvx:vx,hvz:vz,vy:4});
    }
  }
  function snapshot(){
    const out={};
    for(const [id,r] of ros){
      const m=bodies.get(id);
      if(!m || !r.p)continue;
      out[id]={p:[m.x,m.y,m.z,r.p[3],r.p[4]].map(v=>Math.round(v*1000)/1000),
        ack:m.ack,vy:m.vy,hvx:m.hvx,hvz:m.hvz,og:!!m.og,grace:m.grace||0,buffer:m.buffer||0,cr:r.cr,m:r.m,r:r.r,fl:r.fl,fb:r.fb,si:r.si};
    }
    return out;
  }
  return {advance,events,snapshot};
};

