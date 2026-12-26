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

  // A LarpMod server you run yourself (node server.js) links pages over a WebSocket at /ws.
  function wsRoom(url) {
    return new Promise((resolve) => {
      let ws, done = false, myId = '', mine = {}, cache = null, open = false;
      let probe=0, lastPong=0, latency=null, patches=false;
      const all = new Map(), fns = new Set();
      const emit = change => { cache = null; const ps = api.peers(); for (const f of fns) { try { f({ peers: ps, change }); } catch (e) { console.error(e); } } };
      const api = {
        kind: 'server',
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
          const m={...mine}, d={};
          for (const [key,value] of Object.entries(p)) {
            if (value==null) {
              if (key in mine) { delete m[key]; d[key]=null; }
            } else {
              const data=JSON.stringify(value);
              if (data!==JSON.stringify(mine[key])) m[key]=d[key]=JSON.parse(data);
            }
          }
          const msg={t:'d',p:d};
          if (patches && d.h && mine.h && d.h.mode===mine.h.mode && d.h.rd===mine.h.rd && d.h.ph===mine.h.ph) {
            msg.hd={};
            for (const key of new Set([...Object.keys(mine.h),...Object.keys(d.h)]))
              if (JSON.stringify(mine.h[key])!==JSON.stringify(d.h[key])) msg.hd[key]=d.h[key]??null;
            delete d.h;
          }
          mine=m; cache=null;
          if (open) {
            if (now()-probe>=2000) msg.ping=probe=now();
            if (!msg.ping && !msg.hd && !Object.keys(d).length) return Promise.resolve();
            try { ws.send(JSON.stringify(msg)); } catch (e) { }
          }
          return Promise.resolve();
        },
        connected: () => open,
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
            api.moderation=!!m.moderation; api.verified=false;
            myId = m.id; all.clear();
            for (const q of m.all || []) all.set(q.peer, { presence: Object.freeze(q.presence || {}), at: q.at });
            if (Object.keys(mine).length) ws.send(JSON.stringify({ t: 'd', p: mine }));
            if (!done) { done = true; resolve(api); }
            emit();
          } else if (m.t==='mod') {
            if ('verified' in m) api.verified=!!m.verified;
            if (m.removed && mine.gc===m.removed) { mine={}; cache=null; }
            api.onModeration?.(m);
          } else if (m.t==='pong' && m.ping===probe) {
            lastPong=now(); latency=Math.max(0,lastPong-probe);
          } else if (m.t === 'd' && m.peer) {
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

  LM.net = { connect, localRoom, wsRoom };
})();
