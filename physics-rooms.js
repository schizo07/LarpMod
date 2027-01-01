'use strict';
const {Worker}=require('node:worker_threads');
const path=require('node:path');
const modes=['bomb','brawl','trash','hood','missile','ph','slash','gw','mur','dr','snow','dodge','move','shuf'];
const valid=p=>p.lm===1 && typeof p.pid==='string' && /^[a-z0-9]{10}$/.test(p.pid);
const controls=(a,n)=>Array.isArray(a) && a.length>=n-1 && a.length<=n &&
  a.every(v=>Number.isFinite(v)&&Math.abs(v)<1e9)?a:null;

// Never reuse a serialized frame across seats at the card table.
function tableView(h,id,now){
  const sh={...h.sh},pl={...h.pl},me=pl[id]?.sq;
  delete sh.deck;
  if(!me?.m.includes('eye')) delete sh.nx;
  if(sh.d){
    sh.d={...sh.d};
    if(sh.d.cursed!==id)delete sh.d.cursed;
    for(const field of ['votes','answers']){
      const choices=sh.d[field];
      if(choices)sh.d[field]=Object.fromEntries(Object.entries(choices).map(([k,v])=>[k,k===id?v:null]));
    }
  }
  for(const [k,p] of Object.entries(pl)){
    if(!p.sq||k===id)continue;
    const sq={...p.sq,o:[],bet:null,g:'',receipt:''};
    delete sq.peeks;delete sq.legacy;
    if(sh.b!=='open' && !(me?.peeks?.[k]>now))sq.h=Array(sq.h.length).fill(null);
    pl[k]={...p,sq};
  }
  return {...h,pl,sh};
}

// The worker accepts inputs only. Never hydrate a world from a browser snapshot.
function player(p,mode){
  const a=p.a, classic=modes.indexOf(mode)>=5;
  const scalar=v=>typeof v==='string'?v.length<=48:Number.isFinite(v)&&Math.abs(v)<1e9;
  const arg=v=>scalar(v)||v===null||Array.isArray(v)&&v.length<=8&&v.every(scalar);
  const action=t=>Array.isArray(t)&&Number.isSafeInteger(t[0])&&typeof t[1]==='string'&&t.length<=12&&
    (classic?t.every((v,i)=>arg(v)||(i===2&&t[1]==='s'&&v&&typeof v==='object'&&
      Object.entries(v).every(([k,n])=>/^[a-z0-9]{1,10}$/.test(k)&&Number.isInteger(n)&&n>0&&n<=8))):
      t.length===4&&(t[1]==='pickHero'||mode==='missile'&&t[1]==='buy')&&Number.isInteger(t[2])&&Number.isInteger(t[3]));
  const walk=classic && Array.isArray(p.walk)?p.walk.slice(-40).filter(v=>controls(v,6)&&v.length===6&&
    Number.isInteger(v[0])&&Number.isInteger(v[1])&&v[2]>0&&v[2]<=.1&&Math.hypot(v[3],v[4])<=1.001):[];
  const view=controls(p.view,4)||controls(p.view,2);
  const extra=classic?{walk,view,cast:Array.isArray(p.cast)?p.cast.slice(0,2).filter(scalar):[],
    m:typeof p.m==='string'?p.m.slice(0,32):'',r:Number.isFinite(p.r)?p.r:0,fl:!!p.fl,
    fb:Math.min(100,Math.max(0,p.fb|0)),si:[1,2].includes(p.si)?p.si:0}:{};
  const actions=a && typeof a.s==='string' && a.s.length<=16 && Number.isSafeInteger(a.n) && Array.isArray(a.l)
    ? {s:a.s,n:a.n,l:a.l.slice(-8).filter(action)}:null;
  return {...extra,pid:p.pid,name:String(typeof p.nm==='string'?p.nm:'Player').slice(0,16),cl:Number.isInteger(p.cl)&&p.cl>=0&&p.cl<10?p.cl:0,
    bi:classic||mode==='trash'||mode==='hood'?null:controls(p.bi,mode==='bomb'?6:mode==='missile'?9:7),md:mode==='missile'&&typeof p.md==='string'&&p.md.length<=161?p.md:'',ji:mode==='trash'||mode==='hood'?controls(p.ji,8):null,jv:typeof p.jv==='string'?p.jv.slice(0,24):'',a:actions};
}
module.exports=function rooms(peers,update,send){
  const matches=new Map();
  const limit=Math.max(1,Number(process.env.MAX_PHYSICS_ROOMS)||6);
  const members=code=>[...peers.values()].filter(q=>q.presence.gc===code && valid(q.presence));
  function close(m){
    if(matches.get(m.code)!==m)return;
    matches.delete(m.code);
    m.worker.terminate();
  }
  function output(m,h,error){
    if(matches.get(m.code)!==m)return;
    const ready=[],patchReady=[];
    const msg={t:'d',peer:'@physics',replace:true,at:Date.now(),p:{gc:m.code,owner:m.owner.presence.pid,h,error}};
    // Reuse the relay's coalescing and per-connection flow control. New
    // arrivals always get a complete baseline, even in the middle of a round.
    let delta=null;
    const prev=m.previous;
    // Preserve the vote-kick join-grace exception for confirmed kills.
    for(const [seq,kind,victim,killer] of h?.ev||[]){
      if(seq<=(prev?.evn||0)||kind!=='k'||killer===victim)continue;
      const peer=m.players.get(killer);
      if(peer)peer.hasKill=true;
    }
    if(h && prev && prev.ph===h.ph && prev.rd===h.rd){
      const hd={};
      for(const key of new Set([...Object.keys(prev),...Object.keys(h)]))
        if(JSON.stringify(prev[key])!==JSON.stringify(h[key]))hd[key]=h[key]??null;
      delta={t:'d',peer:msg.peer,at:msg.at,p:{gc:m.code,owner:msg.p.owner},hd};
      // Nothing changed since the last snapshot: skip it, but still say something twice a second,
      // because pages take a long silence for a lost server.
      if(!Object.keys(hd).length && msg.p.owner===m.sentOwner && msg.at-m.sentAt<500 &&
        [...m.players.values()].every(q=>m.synced.has(q)))return;
    }
    for(const peer of m.players.values()){
      if(h?.mode==='shuf' && h.sh){
        update(peer,{...msg,p:{...msg.p,h:tableView(h,peer.presence.pid,msg.at)}});
        m.synced.add(peer);
      }else if(delta && m.synced.has(peer))update(peer,delta,patchReady);
      else {update(peer,msg,ready);m.synced.add(peer);}
    }
    m.previous=h;m.sentOwner=msg.p.owner;m.sentAt=msg.at;
    if(error || h.ph==='lobby')close(m);
  }
  function leave(peer){
    const {gc,pid}=peer.presence,m=matches.get(gc);
    if(!m || m.players.get(pid)!==peer)return;
    m.players.delete(pid);m.synced.delete(peer);
    if(!m.players.size)return close(m);
    if(peer===m.owner)m.owner=m.players.values().next().value;
    m.worker.postMessage({leave:pid});
  }
  function changed(peer){
    const p=peer.presence,m=matches.get(p.gc);
    if(!m || !valid(p))return;
    if(m.players.has(p.pid) && m.players.get(p.pid)!==peer)return;
    m.players.set(p.pid,peer);
    m.worker.postMessage(player(p,m.mode));
  }
  function command(peer,action){
    const p=peer.presence,code=p.gc,h=p.h;
    const active=matches.get(code);
    if(active){
      if(action==='stop' && peer===active.owner)active.worker.postMessage({stop:true});
      return;
    }
    const fail=text=>send(peer,{t:'physicsError',text});
    if(action!=='start'||!valid(p)||!code||h?.ph!=='lobby'||!modes.includes(h.mode))return fail('The lobby is not ready yet.');
    const all=members(code);
    const owner=all.filter(q=>q.presence.h?.v===1).sort((a,b)=>a.presence.hj-b.presence.hj)[0];
    if(owner!==peer)return fail('Only the room owner can start a match.');
    if(matches.size>=limit)return fail('All physics rooms are busy. Try again shortly.');
    const players=new Map(all.map(q=>[q.presence.pid,q]));
    if(players.size!==all.length)return fail('Two players have the same ID. Rejoin in a new tab.');
    const config=h.cfg?.[h.mode];
    // Preserve the lobby bot identities, never their positions or scores.
    const bots=Object.entries(h.bots||{}).filter(([id,v])=>/^b[a-z0-9]{1,5}$/.test(id)&&Array.isArray(v))
      .slice(0,12).map(([id,[nm,cl]])=>({id,nm:typeof nm==='string'?nm.slice(0,16):'Bot',cl:Number.isInteger(cl)?cl%10:0}));
    const worker=new Worker(path.join(__dirname,'physics-worker.js'),{workerData:{
      mode:h.mode,map:h.mp,config,bots,players:[...players.values()].map(q=>player(q.presence,h.mode))
    }});
    const m={worker,owner,code,players,mode:h.mode,synced:new Set()};
    matches.set(code,m);
    worker.on('message',state=>output(m,state));
    worker.on('error',err=>{console.error('Physics worker:',err);output(m,null,'Physics stopped. Returning to the lobby.');});
    worker.on('exit',()=>output(m,null,'Physics stopped. Returning to the lobby.'));
  }
  return {command,changed,leave,active:code=>matches.has(code)};
};
