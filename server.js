#!/usr/bin/env node
// LarpMod server: serves the game files and links players together, so a copy you host yourself
// works online with friends. Run npm ci first to install the server physics engine.
//
//   node server.js            -> http://localhost:8080
//   PORT=3000 node server.js  -> another port
//
// Players open the address in a browser. Everyone on the same server sees the same room list.
// Each open page shares one small "presence" object; the server passes changes on to everyone else.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const PORT = +process.env.PORT || +process.argv[2] || 8080;
const ROOT = __dirname;
const MAX_PEERS = +process.env.MAX_PEERS || 64;
const MAX_MSG = 64 * 1024;       // largest message a page may send
const MAX_PRESENCE = 48 * 1024;  // largest presence a page may keep

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ts': 'text/plain; charset=utf-8',
};

// ---------- asset listing ----------
// GET /__files?dir=assets/brawl lists the files under assets/ or sfx/ with a size and time stamp,
// so a page can spot newly added models and sounds with one quiet request instead of many probes.
function listFiles(rel) {
  if (!/^(assets|sfx)(\/[\w.-]+)*$/.test(rel) || rel.split('/').some(s => s.startsWith('.'))) return null;
  const out = {}, base = path.join(ROOT, rel);
  const walk = (dir, depth) => {
    let names = [];
    try { names = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const d of names) {
      if (d.name.startsWith('.')) continue;
      const full = path.join(dir, d.name);
      if (d.isDirectory() && depth < 4) walk(full, depth + 1);
      else if (d.isFile() && TYPES[path.extname(d.name).toLowerCase()]) {
        try { const st = fs.statSync(full); out[path.relative(ROOT, full).split(path.sep).join('/')] = st.size + '-' + Math.round(st.mtimeMs); } catch (e) { }
      }
    }
  };
  walk(base, 0);
  return out;
}

// ---------- static files ----------
const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (p === '/__files') {
    const dir = new URLSearchParams((req.url || '').split('?')[1] || '').get('dir') || '';
    const files = listFiles(dir);
    if (!files) { res.writeHead(400); return res.end(); }
    const body = JSON.stringify({ files });
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
    return res.end(body);
  }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(ROOT, p));
  const ext = path.extname(file).toLowerCase();
  // a folder address without its slash, like /dev/brawl-tuner, goes to the folder's page
  if (!ext && file.startsWith(ROOT + path.sep) && !path.basename(file).startsWith('.')) {
    try { if (fs.statSync(path.join(file, 'index.html')).isFile()) { res.writeHead(301, { Location: '/' + path.relative(ROOT, file).split(path.sep).map(encodeURIComponent).join('/') + '/' }); return res.end(); } } catch (e) { }
  }
  if (!file.startsWith(ROOT + path.sep) || !TYPES[ext] || path.basename(file).startsWith('.')) { res.writeHead(404); return res.end('Not found'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[ext], 'Content-Length': st.size, 'Cache-Control': ext === '.wav' || ext === '.ogg' ? 'public, max-age=86400' : 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
});

// ---------- tiny WebSocket (RFC 6455) ----------
const peers = new Map(); // id -> { sock, presence, at }
const votes = require('./moderation')(peers,sendTo,process.env.LM_VERIFY_CODES);
let nextId = 1;

// Snapshots are mostly numbers and shrink to about a third. Every frame is packed on its own (no shared
// context), so one packed copy serves the whole room.
function frame(str, pack) {
  let data = Buffer.from(str, 'utf8'), first = 0x81;
  if (pack && data.length > 200) { data = zlib.deflateRawSync(data, { level: 3, finishFlush: zlib.constants.Z_SYNC_FLUSH }).subarray(0, -4); first = 0xC1; }
  const n = data.length;
  let head;
  if (n < 126) head = Buffer.from([first, n]);
  else if (n < 65536) { head = Buffer.alloc(4); head[0] = first; head[1] = 126; head.writeUInt16BE(n, 2); }
  else { head = Buffer.alloc(10); head[0] = first; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([head, data]);
}
const INFLATE = { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: MAX_MSG };
const TAIL = Buffer.from([0, 0, 255, 255]);
// Agree to compression unless the page insists on a small window.
const packs = offer => (offer || '').split(',').some(o => { const p = o.split(';').map(v => v.trim()); return p[0] === 'permessage-deflate' && !p.some(v => v.startsWith('server_max_window_bits')); });
function sendTo(peer, obj) { const s = peer.sock; if (!s.destroyed && s.writable) s.write(frame(JSON.stringify(obj), peer.pack)); }
function broadcast(fromId, obj) { const f = frame(JSON.stringify(obj)); for (const [id, p] of peers) if (id !== fromId && !p.sock.destroyed) { p.out.delete(fromId); p.sock.write(f); } }

// ---------- one newest update instead of a queue ----------
// A copy of Flow in src/net.js: hold back while the oldest unconfirmed update is later than the round trip explains.
const SLACK = 90;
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
const clear = peer => peer.sock.writableLength < 32768 && (!peer.flow || peer.flow.ready(Date.now()));
// Adds a newer update to one that is still waiting, with the same result as sending both.
function merge(old, u) {
  if (!old || u.replace) return u;
  const o = { ...old, at: u.at, p: { ...old.p, ...u.p } };
  if ('h' in u.p) delete o.hd;
  if (u.hd) {
    if (o.p.h) { o.p.h = { ...o.p.h, ...u.hd }; for (const k in u.hd) if (u.hd[k] === null) delete o.p.h[k]; }
    else o.hd = { ...o.hd, ...u.hd };
  }
  return o;
}
// The page counts updates from the first one, so the ones sent before it said it would confirm them count too.
function sent(peer) { if (peer.flow) peer.flow.push(Date.now()); else peer.told++; }
// ready: frames of this same update already built for other people, by whether they are packed
function update(peer, u, ready) {
  if (peer.sock.destroyed || !peer.sock.writable) return;
  if (peer.out.size || !clear(peer)) { peer.out.set(u.peer, merge(peer.out.get(u.peer), u)); return drain(peer); }
  const k = peer.pack ? 1 : 0, f = ready && ready[k] || frame(JSON.stringify(u), peer.pack);
  if (ready) ready[k] = f;
  sent(peer);
  peer.sock.write(f);
}
function drain(peer) {
  while (peer.out.size && !peer.sock.destroyed && clear(peer)) {
    let next = null;   // the game host's snapshot goes first
    for (const u of peer.out.values()) if (!next || u.hd || u.p.h) { next = u; if (u.hd || u.p.h) break; }
    peer.out.delete(next.peer);
    sent(peer);
    peer.sock.write(frame(JSON.stringify(next), peer.pack));
  }
}

// Other rooms only need the fields displayed by the room browser.
function listing(p) {
  return {lm:p.lm,gc:p.gc,nm:p.nm,h:p.h ? {mode:p.h.mode,ph:p.h.ph} : null};
}
function snapshot(peer,p,full) {
  const data=full?{...p.presence}:listing(p.presence);
  if(full && physics.active(data.gc))delete data.a;
  return {t:'d',peer,replace:true,p:data,at:p.at};
}
function control(sock, op, payload) {
  const b = payload || Buffer.alloc(0);
  sock.write(Buffer.concat([Buffer.from([0x80 | op, b.length]), b]));
}

const physics=require('./physics-rooms')(peers,update,sendTo);
server.on('upgrade', (req, sock) => {
  if ((req.url || '').split('?')[0] !== '/ws' || (req.headers.upgrade || '').toLowerCase() !== 'websocket' || !req.headers['sec-websocket-key']) { sock.destroy(); return; }
  if (peers.size >= MAX_PEERS) { sock.end('HTTP/1.1 503 Server Full\r\n\r\n'); return; }
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  const existing=/(?:^|;\s*)lmSession=([a-f0-9]{32})(?:;|$)/.exec(req.headers.cookie||'');
  const session=existing ? existing[1] : crypto.randomBytes(16).toString('hex');
  const pack=packs(req.headers['sec-websocket-extensions']);
  const cookie=existing?'':'Set-Cookie: lmSession='+session+'; HttpOnly; SameSite=Strict; Path=/ws\r\n';
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'+cookie+(pack?'Sec-WebSocket-Extensions: permessage-deflate; server_no_context_takeover; client_no_context_takeover\r\n':'')+'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  sock.setNoDelay(true);

  const id = 'p' + (nextId++).toString(36) + crypto.randomBytes(3).toString('hex');
  const me = { sock, session, pack, flow: null, told: 0, out: new Map(), heard: 0, presence: {}, at: Date.now(), alive: true,
    removeFromRoom(room) {
      physics.leave(me);
      me.presence={};
      broadcast(id,{t:'bye',peer:id});
      sendTo(me,{t:'mod',removed:room,text:'Voted out of '+room+' for five minutes.'});
    }
  };
  peers.set(id, me);
  sendTo(me, { t:'hi', id, patches:true, physics:true, flow:true, moderation:votes.enabled, all: [...peers].filter(([k]) => k !== id).map(([k, p]) => ({ peer: k, presence: listing(p.presence), at: p.at })) });

  let buf = Buffer.alloc(0), parts = [], partsLen = 0, packed = false;
  sock.on('drain', () => drain(me));
  const bye = () => { if (!peers.has(id)) return; physics.leave(me); peers.delete(id); broadcast(id, { t: 'bye', peer: id }); try { sock.destroy(); } catch (e) { } };

  function onText(str) {
    let m; try { m = JSON.parse(str); } catch (e) { return; }
    if (m?.t==='physics') return physics.command(me,m.action);
    if (m?.t==='mod') return votes.command(me,m);
    if (m?.t==='flow') { if (!me.flow) { me.flow=new Flow(); me.flow.sent=me.flow.acked=me.told; } return; }
    if (m?.t==='ack') { if (me.flow) { me.flow.ack(m.n,Date.now()); drain(me); } return; }
    if (me.flow && m?.t==='d') sendTo(me,{t:'ack',n:++me.heard});
    if (!m || m.t !== 'd' || typeof m.p !== 'object' || m.p === null) return;
    const old=me.presence, next = Object.assign({},old);
    if (m.hd && old.h) {
      next.h={...old.h,...m.hd};
      for (const k of Object.keys(m.hd)) if (m.hd[k]===null) delete next.h[k];
    }
    for (const k of Object.keys(m.p)) { if (m.p[k] === null) delete next[k]; else next[k] = m.p[k]; }
    if (JSON.stringify(next).length > MAX_PRESENCE) return;
    if (next.gc && (typeof next.gc!=='string' || next.gc.length>16)) return;
    if (votes.blocked(me,next.gc)) return me.removeFromRoom(next.gc);
    if (old.gc!==next.gc) { me.joined=Date.now(); me.hasKill=false; }
    // Kill events originate in the game host's public round snapshot.
    if (next.gc && !physics.active(next.gc) && Array.isArray(next.h?.ev) && (m.p.h || m.hd?.ev)) {
      for (const e of next.h.ev) if (Array.isArray(e) && e[1]==='k' && e[3] && e[3]!==e[2] && e[0]>(old.h?.evn||0)) {
        for (const q of peers.values()) if (q.presence.gc===next.gc && q.presence.pid===e[3]) q.hasKill=true;
      }
    }
    if(old.gc!==next.gc || old.pid!==next.pid)physics.leave(me);
    me.presence = next; me.at = Date.now();
    if(['gc','pid','nm','walk','view','cast','bi','ji','a','jv'].some(k=>k in m.p))physics.changed(me);
    if (Number.isFinite(m.ping)) sendTo(me,{t:'pong',ping:m.ping});
    const moved=old.gc!==next.gc;
    const changed=moved || old.nm!==next.nm || old.h?.mode!==next.h?.mode || old.h?.ph!==next.h?.ph;
    if (!Object.keys(m.p).length && !m.hd) return;
    // Physics inputs terminate here. Sending them to the other browsers
    // as well would spend bandwidth on data they no longer simulate.
    const fields={...m.p};
    if(physics.active(next.gc)){
      for(const key of ['walk','view','bi','ji','a','p','r','jv'])delete fields[key];
      if(!moved && !Object.keys(fields).length && !m.hd)return;
    }
    const news={t:'d',peer:id,p:fields,hd:m.hd,at:me.at}, ready=[];
    for (const [key,other] of peers) {
      if (key===id || other.sock.destroyed) continue;
      const same=next.gc && next.gc===other.presence.gc;
      if (moved && (same || (old.gc && old.gc===other.presence.gc)))
        update(me,snapshot(key,other,!!same));
      if (same && !moved) update(other,news,ready);
      else if (changed) update(other,snapshot(id,me,!!same));
    }
  }

  sock.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    if (buf.length > MAX_MSG * 2) return bye();
    while (buf.length >= 2) {
      const buf0 = buf[0], fin = buf0 & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; const big = buf.readBigUInt64BE(2); if (big > BigInt(MAX_MSG)) return bye(); len = Number(big); off = 10; }
      if (len > MAX_MSG || !masked) return bye();
      if (buf.length < off + 4 + len) return;
      const mask = buf.slice(off, off + 4), data = Buffer.from(buf.slice(off + 4, off + 4 + len));
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      buf = buf.slice(off + 4 + len);
      me.alive = true;
      if (op === 0x8) { control(sock, 0x8); return bye(); }
      if (op === 0x9) { control(sock, 0xA, data.slice(0, 125)); continue; }
      if (op === 0xA) continue;
      if (op === 0x1 || op === 0x0) {
        if (op) packed = pack && !!(buf0 & 0x40);
        parts.push(data); partsLen += data.length;
        if (partsLen > MAX_MSG) return bye();
        if (fin) {
          let all = Buffer.concat(parts); parts = []; partsLen = 0;
          if (packed) { try { all = zlib.inflateRawSync(Buffer.concat([all, TAIL]), INFLATE); } catch (e) { return bye(); } }
          onText(all.toString('utf8'));
         }
      }
    }
  });
  sock.on('close', bye);
  sock.on('error', bye);
});

// drop pages that stopped answering
setInterval(() => {
  votes.sweep();
  for (const [id, p] of peers) {
    if (!p.alive) { physics.leave(p); peers.delete(id); broadcast(id, { t: 'bye', peer: id }); try { p.sock.destroy(); } catch (e) { } continue; }
    p.alive = false;
    try { control(p.sock, 0x9); } catch (e) { }
  }
}, 15000);

server.listen(PORT, () => {
  console.log('LarpMod is running. Open http://localhost:' + PORT + ' in a browser.');
  console.log('Friends on your network or the internet use this computer\'s address and port ' + PORT + '.');
});
