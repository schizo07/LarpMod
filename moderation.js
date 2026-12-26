'use strict';
// Single relay, in-memory ballots. Verification codes are individual, issued
// by the server operator. No verification flag is accepted from presence.
module.exports = function moderation(peers, send, codes, now=Date.now) {
  const keys = new Set((codes||'').split(',').map(s=>s.trim()).filter(s=>s.length>=16));
  const ballots=new Map(), nextVote=new Map(), bans=new Map();
  const note=(p,text,extra={})=>send(p,{t:'mod',text,...extra});
  function members(room) {
    return [...peers.values()].filter(p=>p.presence.gc===room && p.presence.pid);
  }
  function announce(room,text,extra) {
    for(const p of members(room)) note(p,text,extra);
  }
  function sweep() {
    for(const [room,b] of ballots) {
      const group=members(room);
      if(now()>=b.end || !group.includes(b.target)) {
        ballots.delete(room);
        announce(room,'Vote closed.');
      }
    }
    for(const map of [nextVote,bans]) for(const [key,end] of map) if(now()>=end) map.delete(key);
  }
  function blocked(p,room) {
    return room && bans.get(room+'|'+p.session)>now();
  }
  function command(p,m) {
    if(now() < p.nextCommand) return;
    p.nextCommand=now()+450;
    if(m.action==='verify') {
      if(keys.has(m.code)) p.account=m.code;
      return note(p,p.account?'Verified for this connection.':'Verification failed.',{verified:!!p.account});
    }
    sweep();
    const room=p.presence.gc;
    if(!room || !p.presence.pid) return;
    const group=members(room);
    let b=ballots.get(room);
    if(m.action==='start') {
      if(!p.account) return note(p,'Only verified players can start votes.');
      if(b || nextVote.get(p.account)>now() || nextVote.get('room:'+room)>now()) return note(p,'A vote is active or on cooldown.');
      const target=peers.get(m.target);
      if(!group.includes(target) || target.session===p.session) return note(p,'Select another player in this room.');
      if(now()-target.joined<60000 && !target.hasKill) return note(p,'New players are protected for one minute.');
      const eligible=new Set(group.map(q=>q.session));
      eligible.delete(target.session);
      if(eligible.size<2) return note(p,'A vote requires three separate players.');
      nextVote.set(p.account,now()+120000);
      nextVote.set('room:'+room,now()+60000);
      b={target,eligible,yes:new Set([p.session]),need:Math.floor(eligible.size/2)+1,end:now()+30000};
      ballots.set(room,b);
    } else if(m.action==='yes' && b && b.eligible.has(p.session) && !b.yes.has(p.session)) b.yes.add(p.session);
    else return note(p,'No pending vote for you.');
    const name=String(b.target.presence.nm||'Player').slice(0,32);
    if(b.yes.size<b.need) {
      for(const q of group) note(q,'Remove '+name+'? '+b.yes.size+'/'+b.need+' votes.',{vote:b.eligible.has(q.session)&&!b.yes.has(q.session),end:b.end-now()});
      return;
    }
    ballots.delete(room);
    bans.set(room+'|'+b.target.session,now()+300000);
    announce(room,name+' was voted out.');
    for(const q of group) if(q.session===b.target.session) q.removeFromRoom(room);
  }
  return {command,blocked,sweep,enabled:keys.size>0};
};
