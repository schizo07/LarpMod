'use strict';
// Real relay smoke test, with an ephemeral loopback port and three clients.
// Run on Node 22+ (native WebSocket).
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:pause}=require('node:timers/promises');
const code='temporary-test-account';
const child=spawn(process.execPath,['-e',`
  const http=require('http'), listen=http.Server.prototype.listen;
  http.Server.prototype.listen=function(){ return listen.call(this,0,'127.0.0.1',()=>console.log(this.address().port)); };
  require('./server');
`],{cwd:require('path').join(__dirname,'..'),env:{...process.env,LM_VERIFY_CODES:code}});
const sockets=[];
const timeout=setTimeout(()=>{child.kill();process.exit(1);},12000);
async function test(){
  const port=Number((await once(child.stdout,'data'))[0]);
  async function connect(id) {
    const socket=new WebSocket('ws://127.0.0.1:'+port+'/ws');
    sockets.push(socket);
    const waiters=[];
    socket.addEventListener('message',event=>{
      const m=JSON.parse(event.data);
      const i=waiters.findIndex(([t])=>t===m.t);
      if(i>=0) waiters.splice(i,1)[0][1](m);
    });
    const wait=t=>new Promise(resolve=>waiters.push([t,resolve]));
    const send=m=>socket.send(JSON.stringify(m));
    const hi=await wait('hi');
    assert(hi.moderation);
    const ready=wait('pong');
    send({t:'d',p:{lm:1,pid:id,nm:id,gc:'PLAY'},ping:1});
    await ready;
    return {send,wait,id:hi.id};
  }
  const a=await connect('a'), b=await connect('b'), c=await connect('c');
  const auth=a.wait('mod');
  a.send({t:'mod',action:'verify',code});
  assert((await auth).verified);
  await pause(510);
  const start={t:'mod',action:'start',target:b.id};
  const grace=a.wait('mod'); a.send(start);
  assert.match((await grace).text,/protected/);
  a.send({t:'d',p:{h:{mode:'gw',evn:1,ev:[[1,'k','c','b']]}}});
  await pause(510);
  const ballot=c.wait('mod'); a.send(start); assert((await ballot).vote);
  const gone=a.wait('bye'); c.send({t:'mod',action:'yes'});
  assert.equal((await gone).peer,b.id);
  const denied=b.wait('mod');
  b.send({t:'d',p:{gc:'PLAY',pid:'b'}});
  assert.equal((await denied).removed,'PLAY');
  console.log('Three-client relay moderation check passed.');
}
test().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{
  for(const s of sockets) s.close();
  child.kill(); clearTimeout(timeout);
});
