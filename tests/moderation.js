'use strict';
const assert=require('assert').strict;
let clock=1000000;
const peers=new Map();
for (const id of ['A','B','C','D']) {
  const p={presence:{gc:id==='D'?'ELSE':'TEST',pid:id,nm:id},session:id,joined:clock,removeFromRoom(room){this.removed=room;}};
  peers.set(id,p);
}
const [a,b,c,d]=peers.values();
const code='test-only-verified-player';
const mod=require('../moderation')(peers,(p,m)=>{p.last=m;},code,()=>clock);
function act(p,action,target) { clock+=500; mod.command(p,{action,target,code}); }
act(a,'start','B'); assert.match(a.last.text,/verified/);
act(a,'verify'); assert(a.last.verified);
act(a,'start','D'); assert.match(a.last.text,/room/);
act(a,'start','B'); assert.match(a.last.text,/protected/);
b.hasKill=true;
act(a,'start','B'); assert.equal(c.last.vote,true);
assert.equal(b.last.vote,false);
act(d,'yes'); act(b,'yes'); act(a,'yes'); assert(!b.removed);
act(c,'yes'); assert.equal(b.removed,'TEST');
assert(mod.blocked({session:'B'},'TEST'));
assert(!mod.blocked(b,'ELSE'));
act(a,'start','C'); assert.match(a.last.text,/cooldown/);
clock+=310000; mod.sweep();
assert(!mod.blocked(b,'TEST'));
act(a,'start','C'); assert(b.last.vote);
clock+=31000; act(b,'yes'); assert(!c.removed);
console.log('Passed verification, join grace, kill exception, voting, timeout, cooldown and room bans.');
