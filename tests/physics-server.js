'use strict';
// Run the production relay, transport and physics workers. Neither page steps a world.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {spawn}=require('node:child_process'),{once}=require('node:events'),{setTimeout:pause}=require('node:timers/promises');
// A Missile Mania design code (the Hornet preset in src/missile/blocks.js)
const HORNET='1o7aFnzcDH7cBq7cAH8cAnDdCg7eAi7gAuDhCmziDG7iBj7iEG8iAmDjC';
if(typeof WebSocket!=='function'){console.log('physics integration needs Node 22+');process.exit(0);}
const child=spawn(process.execPath,['-e',`
  const http=require('http'),listen=http.Server.prototype.listen;
  http.Server.prototype.listen=function(){return listen.call(this,0,'127.0.0.1',()=>console.log(this.address().port));};
  require('./server');`],{cwd:require('path').join(__dirname,'..')});
child.stderr.pipe(process.stderr);
const sockets=[];
class Socket extends WebSocket{constructor(url){super(url);sockets.push(this);}}
async function page(port,pid){
  const window={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/net.js'),'utf8'),{window,WebSocket:Socket,console,setTimeout,clearTimeout,setInterval});
  const net=await window.LM.net.wsRoom('ws://127.0.0.1:'+port+'/ws');
  assert(net.physics);
  const page={net,pid,frames:[]};
  net.onPhysics=p=>{assert(!p.error,p.error);page.frames.push(p);};
  net.onPhysicsError=text=>assert.fail(text);
  return page;
}
async function until(predicate,label){
  for(let i=0;i<500;i++){if(predicate())return;await pause(20);}
  assert.fail(label);
}
(async()=>{
  const port=Number((await once(child.stdout,'data'))[0].toString().trim());
  const a=await page(port,'aaaaaaaaaa'), b=await page(port,'bbbbbbbbbb');
  const both=[a,b];
  for(const mode of ['ph','slash','mur','dr','dodge','snow','move','shuf','gw']){
    for(const p of both){
      p.frames.length=0;
      await p.net.presence({lm:1,nm:p.pid,pid:p.pid,gc:'PLAY',hj:1,walk:null,view:null,a:{s:'1',n:0,l:[]},
        h:p===a?{v:1,ph:'lobby',mode,bots:{btest:['Bot',2]},cfg:{[mode]:{blind:1}}}:null});
    }
    await until(()=>a.net.peers().some(q=>q.presence.pid===b.pid),'joined');
    a.net.physicsCommand('start');
    await until(()=>both.every(p=>p.frames[0]?.h?.mode===mode),'start '+mode);
    if(mode==='move')await until(()=>both.every(p=>p.frames.at(-1).h.goods?.[0]?.[14]?.length===4),'multiplayer cargo rotation');
    const first=a.frames[0].h;
    for(const p of both){
      assert(first.motion[p.pid],mode+' missing spawn');
      if(mode==='shuf'){
        assert.equal(first.motion[p.pid].si,1,'seated before the first input');
        const view=p.frames[0].h,other=both.find(q=>q!==p);
        assert(view.pl[p.pid].sq.h.every(Boolean),'player receives their own cards');
        assert(view.pl[other.pid].sq.h.length&&view.pl[other.pid].sq.h.every(k=>k===null)&&!view.pl[other.pid].sq.of.length,'hands and offers are private');
        assert(!('hid' in view.sh)&&!('nx' in view.sh)&&!('want' in view.sh),'the host keeps its secrets');
      }
      await p.net.presence({h:null,p:[900,900,900,0,0],view:[1,0],walk:[[first.rd,1,.016,1,0,0],[first.rd,2,.016,1,0,0]]});
    }
    await until(()=>both.every(p=>both.every(q=>p.frames.at(-1)?.h.motion?.[q.pid]?.ack===2)),'ack '+mode);
    for(const p of both){
      const pos=a.frames.at(-1).h.motion[p.pid].p;
      assert(Math.abs(pos[0]-first.motion[p.pid].p[0])<1 && pos[3]===1);
      assert.equal(JSON.stringify(pos),JSON.stringify(b.frames.at(-1).h.motion[p.pid].p));
    }
    a.net.physicsCommand('stop');
    await until(()=>both.every(p=>p.frames.at(-1).h.ph==='lobby'),'back to lobby '+mode);
    console.log(mode,'server movement OK');
  }
  for(const [mode,map] of [['bomb','bbyard'],['trash','jclassic'],['hood','hmaple'],['brawl','ring'],['missile','mmbay']]){
    for(const p of both){
      p.frames.length=0;
      await p.net.presence({lm:1,nm:p.pid,pid:p.pid,gc:'PLAY',hj:1,jv:map,bi:null,ji:null,a:{s:'1',n:0,l:[]},
        h:p===a?{v:1,ph:'lobby',mode,mp:map,bots:{},cfg:{bomb:{list:2,game:1,len:1,rounds:1,mod:1},missile:{rounds:1,waves:5,quick:0},hood:{rounds:1,gm:4}}}:null});
    }
    await until(()=>a.net.peers().some(q=>q.presence.pid===b.pid),'joined');
    a.net.physicsCommand('start');
    await until(()=>both.every(p=>p.frames.length),'match starts');
    assert.equal(a.frames[0].h.map,map);
    assert.deepEqual(JSON.stringify(a.frames[0]),JSON.stringify(b.frames[0]));
    // Lobby settings must survive the server's whitelist.
    if(mode==='missile')assert(a.frames[0].h.cfg.missile.waves===5&&a.frames[0].h.cfg.missile.quick===0);
    if(mode==='hood')assert.equal(a.frames[0].h.cfg.hood.gm,4);
    for(const p of both){
      // Missile Mania's build phase ends when everyone presses Ready; a buys the flak cannon (item 0) on the way,
      // b sends a purchase the relay drops
      await p.net.presence(mode==='missile'?{h:null,bi:[64,0,0,0,0,300,0,1,0],md:p===a?HORNET:'junk',a:{s:'1',n:1,l:[[1,'buy',p===a?0:'flak',1]]}}:{h:null,a:{s:'1',n:1,l:[[1,'pickHero',1,6]]}});
    }
    await until(()=>both.every(p=>p.frames.at(-1)?.h.ph==='play'),'warmup ends');
    if(mode==='missile'){
      await until(()=>a.frames.at(-1).h.mm?.p?.find(r=>r[0]===a.pid)?.[5]===1,'the server sold a the flak cannon');
      assert.equal(a.frames.at(-1).h.mm.p.find(r=>r[0]===b.pid)[5],0,'and nothing to b');
    }
    if(mode==='bomb'){
      assert.equal(a.frames.at(-1).h.pl[a.pid].fighter,6);
      for(const p of both)assert.equal(p.frames.at(-1).h.bb.g.mod,1);
    }
    for(const [i,p] of both.entries()){
      const n=42+i;
      await p.net.presence(mode==='trash'||mode==='hood'?{ji:[0,1,0,0,0,0,0,n]}:{bi:mode==='bomb'?[0,100,0,0,n]:mode==='missile'?[0,0,0,1,0,300,0,n]:[0,100,0,0,0,0,n]});
    }
    await until(()=>both.every(p=>{
      const {bb,wb,jw,hw,mm}=p.frames.at(-1).h,ack=bb?.a||wb?.[5]||jw?.[5]||hw?.[6]||mm?.a;
      return both.every((q,i)=>ack?.[q.pid]?.[0]===42+i);
    }),'both inputs acknowledged in '+mode);
    b.net.physicsCommand('stop');await pause(100);assert.equal(b.frames.at(-1).h.ph,'play');
    if(mode==='missile'){
      // the press counter launched both missiles, and the snapshot shows them flying
      await until(()=>a.frames.at(-1).h.mm?.m?.length===2,'both missiles launched');
      assert(JSON.stringify(a.frames.at(-1).h.mm).length<4000);
      // the server checked and rebuilt the design each page sent: a's is flying, b's junk was ignored for the default
      const md=a.frames.at(-1).h.md;assert.equal(md[a.pid],HORNET);assert.notEqual(md[b.pid],'junk');assert(/^1[\w-]+$/.test(md[b.pid]));
    }
    if(mode==='bomb'){
      // Every physics step goes out: about 60 snapshots a second, each one step newer than the last.
      const from=a.frames.length,t0=performance.now();await pause(1000);
      const got=a.frames.slice(from),rate=got.length/((performance.now()-t0)/1000);
      assert(rate>50 && rate<66,'bomb snapshots a second: '+rate.toFixed(1));
      const times=got.map(p=>p.h.bb.t),steps=times.slice(1).map((t,i)=>Math.round((t-times[i])*60));
      assert(steps.filter(n=>n===1).length>=steps.length*.9,'one physics step per snapshot: '+steps.join());
      console.log('bomb',rate.toFixed(0),'snapshots a second');
      const late=await page(port,'cccccccccc');
      await late.net.presence({lm:1,pid:late.pid,nm:'Late',gc:'PLAY'});
      await until(()=>late.frames.at(-1)?.h.pl[late.pid],'late join baseline');
      assert(late.frames.at(-1).h.bb.f.length>=2);
      await late.net.presence({gc:null});
      await b.net.presence({gc:null});
      await until(()=>a.frames.at(-1).h.ph==='lobby','natural match finish');
      assert(a.frames.at(-1).h.results.rows.length>=2);
      console.log(mode,'late join and final results OK');
      continue;
    }
    if(mode==='brawl'){
      await a.net.presence({gc:null});
      await until(()=>b.frames.at(-1).owner===b.pid,'creator can leave');
      b.net.physicsCommand('stop');
    }else a.net.physicsCommand('stop');
    await until(()=>b.frames.at(-1).h.ph==='lobby','back to lobby');
    console.log(mode,'server physics OK');
  }
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{
  for(const s of sockets){s.onclose=null;s.close();}
  child.kill();
});
