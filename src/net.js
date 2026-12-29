// LarpMod sync layer.
// Every open copy of the page publishes one small "presence" object about itself (name, room code,
// position, last few actions). The host's copy also publishes the game state. Everyone reads everyone's.
// On claude.ai this uses the page's `room` capability. Opened anywhere else (or in tests), tabs in the
// same browser talk over a BroadcastChannel instead.
(function () {
  'use strict';
  const LM = window.LM = window.LM || {};
  const now = () => Date.now();

  function wrapClaude(r) {
    return {
      kind: 'online',
      peers() { try { return r.peers(); } catch (e) { return []; } },
      onPeers(fn) { try { return r.onPeers(fn, () => { }); } catch (e) { return () => { }; } },
      presence(p) { try { return r.presence(p).catch(() => { }); } catch (e) { return Promise.resolve(); } },
      connected() { try { return r.connected(); } catch (e) { return false; } },
    };
  }

  function localRoom(channel) {
    const key = 'loc' + Math.random().toString(36).slice(2, 10);
    const all = new Map();
    const fns = new Set();
    let mine = {}, cache = null;
    const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel(channel) : null;
    const emit = () => { cache = null; const ps = api.peers(); for (const f of fns) { try { f({ peers: ps }); } catch (e) { console.error(e); } } };
    const send = () => { if (bc) bc.postMessage({ peer: key, presence: mine }); };
    if (bc) bc.onmessage = (e) => {
      const d = e.data || {};
      if (d.hello) { send(); return; }
      if (d.bye) { all.delete(d.peer); emit(); return; }
      if (typeof d.peer === 'string' && d.peer !== key) {
        const prev = all.get(d.peer), j = JSON.stringify(d.presence || {});
        if (!prev || prev.j !== j) all.set(d.peer, { j, presence: Object.freeze(JSON.parse(j)), at: now(), seen: now() });
        else prev.seen = now();
        emit();
      }
    };
    setInterval(() => {
      send();
      let ch = false;
      for (const [k, v] of all) if (now() - v.seen > 6000) { all.delete(k); ch = true; }
      if (ch) emit();
    }, 1500);
    addEventListener('pagehide', () => { if (bc) bc.postMessage({ bye: 1, peer: key }); });
    if (bc) bc.postMessage({ hello: 1 });
    const api = {
      kind: 'local',
      peers() {
        if (cache) return cache;
        const out = [{ peer: key, isMe: true, sameTab: true, kind: 'viewer', presence: mine, updatedAt: now() }];
        for (const [k, v] of all) out.push({ peer: k, isMe: false, sameTab: false, kind: 'viewer', presence: v.presence, updatedAt: v.at });
        return (cache = out);
      },
      onPeers(fn) { fns.add(fn); setTimeout(() => fn({ peers: api.peers() })); return () => fns.delete(fn); },
      presence(p) {
        const m = Object.assign({}, mine);
        for (const k in p) { if (p[k] === null || p[k] === undefined) delete m[k]; else m[k] = p[k]; }
        mine = JSON.parse(JSON.stringify(m)); cache = null; send(); return Promise.resolve();
      },
      connected: () => true,
    };
    return api;
  }

  // Keeps old updates from piling up on a slow connection. Each side counts the updates the other has confirmed and
  // holds back while the oldest unconfirmed one is later than the connection's own round trip explains. What is held
  // merges into one newest update, so a slow player skips frames instead of falling further and further behind.
  // server.js has a copy of this.
  const SLACK = 90;    // ms of queue allowed on top of the round trip
  class Flow {
    constructor() { this.sent = this.acked = this.turn = this.probe = 0; this.wait = []; this.low = this.next = Infinity; this.held = this.quiet = false; }
    ready(t) {
      if (!this.wait.length) return true;
      if (!this.quiet && t - this.wait[0] < Math.min(this.low, 1000) + SLACK) return true;
      this.held = true; return false;
    }
    push(t) {
      if (!this.turn) this.turn = t;
      this.sent++;
      if (this.quiet && !this.wait.length) this.probe = this.sent;
      this.wait.push(t);
    }
    ack(n, t) {
      if (!Number.isInteger(n) || n <= this.acked || n > this.sent) return;
      const rtt = t - this.wait[n - this.acked - 1];
      this.wait.splice(0, n - this.acked); this.acked = n;
      this.low = Math.min(this.low, rtt); this.next = Math.min(this.next, rtt);
      // Measure the round trip afresh now and then. On a busy line that takes one update sent with nothing queued
      // ahead of it, or the queue itself would slowly be counted as distance.
      const clean = this.quiet && this.probe && n >= this.probe;
      if (clean) this.next = rtt;
      else if (this.quiet || t - this.turn < 15000) return;
      else if (this.held) { this.quiet = true; return; }
      this.low = this.next; this.next = Infinity; this.turn = t; this.probe = 0; this.held = this.quiet = false;
    }
  }

  // Browsers slow a hidden page's timers to one a second, which would stall a match for everyone but its host.
  // Timers in a worker keep their pace.
  function ticker(fn, ms) {
    try {
      const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),' + ms + ')'], { type: 'text/javascript' }));
      const w = new Worker(url);
      let plain = 0;
      w.onmessage = () => fn();
      w.onerror = () => { w.terminate(); plain ||= setInterval(fn, ms); };
      return w;
    } catch (e) { return setInterval(fn, ms); }
  }

  // A LarpMod server you run yourself (node server.js) links pages over a WebSocket at /ws.
  function wsRoom(url) {
    return new Promise((resolve) => {
      let ws, done = false, myId = '', mine = {}, cache = null, open = false;
      let probe=0, lastPong=0, latency=null, patches=false;
      let physicsState=null;
      let sent={}, flow=null, got=0, told=0, ackT=0;   // what the server has, and updates confirmed both ways
      const all = new Map(), fns = new Set();
      const emit = change => { cache = null; const ps = api.peers(); for (const f of fns) { try { f({ peers: ps, change }); } catch (e) { console.error(e); } } };
      const api = {
        kind: 'server',
        physicsCommand(action){
          if(open && api.physics)ws.send(JSON.stringify({t:'physics',action}));
        },
        moderate(action,value) {
          if (!open || !api.moderation) return;
          ws.send(JSON.stringify({t:'mod',action,...(action==='verify'?{code:value}:{target:value})}));
        },
        ping: () => open && now()-lastPong<6000 ? latency : null,
        peers() {
          if (cache) return cache;
          const out = [{ peer: myId || 'me', isMe: true, sameTab: true, kind: 'viewer', presence: mine, updatedAt: now() }];
          for (const [k, v] of all) out.push({ peer: k, isMe: false, sameTab: false, kind: 'viewer', presence: v.presence, updatedAt: v.at });
          return (cache = out);
        },
        onPeers(fn) { fns.add(fn); setTimeout(() => fn({ peers: api.peers() })); return () => fns.delete(fn); },
        presence(p) {
          const m={...mine};
          for (const [key,value] of Object.entries(p)) {
            if (value==null) delete m[key];
            else {
              const data=JSON.stringify(value);
              if (data!==JSON.stringify(mine[key])) m[key]=JSON.parse(data);
            }
          }
          mine=m; cache=null;
          flush();
          return Promise.resolve();
        },
        connected: () => open,
      };
      // Sends whatever the server doesn't have yet, unless the line is still busy with earlier updates.
      const flush = () => {
        if (!open || (flow && (!flow.ready(now()) || ws.bufferedAmount>32768))) return;
        const d={}, msg={t:'d',p:d}, was=sent.h, h=mine.h;
        for (const key in sent) if (!(key in mine)) d[key]=null;
        for (const key in mine) if (mine[key]!==sent[key]) d[key]=mine[key];
        if (patches && d.h && was && h.mode===was.mode && h.rd===was.rd && h.ph===was.ph) {
          msg.hd={};
          for (const key of new Set([...Object.keys(was),...Object.keys(h)]))
            if (JSON.stringify(was[key])!==JSON.stringify(h[key])) msg.hd[key]=h[key]??null;
          delete d.h;
        }
        const t=now();
        if (t-probe>=2000) msg.ping=probe=t;
        if (!msg.ping && !msg.hd && !Object.keys(d).length) return;
        sent=mine;
        try { ws.send(JSON.stringify(msg)); flow?.push(t); } catch (e) { }
      };
      const confirm = () => {
        clearTimeout(ackT); ackT=0;
        if (open && told!==got) try { ws.send(JSON.stringify({t:'ack',n:told=got})); } catch (e) { }
      };
      const dial = () => {
        try { ws = new WebSocket(url); } catch (e) {
          if (done) setTimeout(dial, 2000);
          else resolve(null);
          return;
        }
        // Only the server greeting confirms a usable session. Retire stalled
        // attempts before falling back to local rooms or scheduling a retry.
        const disconnected = () => {
          clearTimeout(timeout);
          ws.onmessage = ws.onclose = null;
          if (ackT) { clearTimeout(ackT); ackT=0; }
          if (!done) { resolve(null); return; }
          if (open) { open = false; all.clear(); emit(); }
          setTimeout(dial, 2000);
        };
        const timeout = setTimeout(() => {
          disconnected();
          ws.close();
        }, 4000);
        ws.onclose = disconnected;
        ws.onmessage = (e) => {
          let m; try { m = JSON.parse(e.data); } catch (er) { return; }
          if (!m) return;
          if (!open) {
            if (m.t !== 'hi' || typeof m.id !== 'string' || !Array.isArray(m.all)) return;
            clearTimeout(timeout);
            open = true; patches=!!m.patches; probe=0; latency=null;
            api.physics=!!m.physics; api.moderation=!!m.moderation; api.verified=false;
            myId = m.id; physicsState=null; all.clear();
            for (const q of m.all || []) all.set(q.peer, { presence: Object.freeze(q.presence || {}), at: q.at });
            flow=m.flow ? new Flow() : null; got=told=0; sent={};
            if (flow) ws.send('{"t":"flow"}');
            if (Object.keys(mine).length) { ws.send(JSON.stringify({ t: 'd', p: mine })); sent=mine; flow?.push(now()); }
            if (!done) { done = true; resolve(api); }
            emit();
          } else if(m.t==='physicsError'){
            api.onPhysicsError?.(m.text);
          } else if (m.t==='mod') {
            if ('verified' in m) api.verified=!!m.verified;
            if (m.removed && mine.gc===m.removed) { mine={}; sent={}; cache=null; }
            api.onModeration?.(m);
          } else if (m.t==='pong' && m.ping===probe) {
            lastPong=now(); latency=Math.max(0,lastPong-probe);
          } else if (m.t==='ack') {
            flow?.ack(m.n,now()); flush();
          } else if (m.t === 'd' && m.peer) {
            if (flow) {   // game snapshots are confirmed at once, small updates together
              got++;
              if (m.hd || m.p?.h) confirm(); else if (!ackT) ackT=setTimeout(confirm,30);
            }
            if(m.peer==='@physics'){
              if(m.replace)physicsState=m.p;
              else if(physicsState?.h && physicsState.gc===m.p.gc){
                const h={...physicsState.h,...m.hd};
                for(const k in m.hd)if(m.hd[k]===null)delete h[k];
                physicsState={...m.p,h};
              }else return;
              api.onPhysics?.(physicsState);
              return;
            }
            const prev = all.get(m.peer), pr = Object.assign({}, prev && !m.replace ? prev.presence : {});
            if (m.hd && pr.h) {
              pr.h={...pr.h,...m.hd};
              for (const k in m.hd) if (m.hd[k]===null) delete pr.h[k];
            }
            for (const k in m.p || {}) { if (m.p[k] === null) delete pr[k]; else pr[k] = m.p[k]; }
            all.set(m.peer, { presence: Object.freeze(pr), at: now() }); emit(m);
          } else if (m.t === 'bye') { all.delete(m.peer); emit(); }
        };
        ws.onerror = () => { };
      };
      dial();
    });
  }

  async function connect() {
    const use = window.claude && window.claude.use;
    if (typeof use === 'function') {
      let r = null;
      try { r = await Promise.race([Promise.resolve(use('room')), new Promise(res => setTimeout(() => res(null), 30000))]); } catch (e) { r = null; }
      return r ? wrapClaude(r) : null;
    }
    // Hosted yourself: use a LarpMod server if one answers (same address, or ?server=wss://host:port).
    try {
      const q = new URLSearchParams(location.search).get('server');
      let url = '';
      if (q && /^wss?:\/\//.test(q)) url = q.replace(/\/?$/, '').replace(/\/ws$/, '') + '/ws';
      else if (/^https?:$/.test(location.protocol)) url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
      if (url && typeof WebSocket === 'function') { const r = await wsRoom(url); if (r) return r; }
    } catch (e) { }
    return localRoom('larpmod-test');
  }

  LM.net = { connect, localRoom, wsRoom, ticker, Flow };
})();
