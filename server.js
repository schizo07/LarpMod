#!/usr/bin/env node
// LarpMod server: serves the game files and links players together, so a copy you host yourself
// works online with friends. No packages needed, just Node.js 16 or newer.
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

const PORT = +process.env.PORT || +process.argv[2] || 8080;
const ROOT = __dirname;
const MAX_PEERS = +process.env.MAX_PEERS || 64;
const MAX_MSG = 64 * 1024;       // largest message a page may send
const MAX_PRESENCE = 16 * 1024;  // largest presence a page may keep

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

function frame(str) {
  const data = Buffer.from(str, 'utf8'), n = data.length;
  let head;
  if (n < 126) head = Buffer.from([0x81, n]);
  else if (n < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 126; head.writeUInt16BE(n, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([head, data]);
}
function sendTo(peer, obj) { const s = peer.sock; if (!s.destroyed && s.writable) s.write(frame(JSON.stringify(obj))); }
function broadcast(fromId, obj) { const f = frame(JSON.stringify(obj)); for (const [id, p] of peers) if (id !== fromId && !p.sock.destroyed) p.sock.write(f); }

// Other rooms only need the fields displayed by the room browser.
function listing(p) {
  return {lm:p.lm,gc:p.gc,nm:p.nm,h:p.h ? {mode:p.h.mode,ph:p.h.ph} : null};
}
function snapshot(peer,p,full) {
  return {t:'d',peer,replace:true,p:full?p.presence:listing(p.presence),at:p.at};
}
function control(sock, op, payload) {
  const b = payload || Buffer.alloc(0);
  sock.write(Buffer.concat([Buffer.from([0x80 | op, b.length]), b]));
}

server.on('upgrade', (req, sock) => {
  if ((req.url || '').split('?')[0] !== '/ws' || (req.headers.upgrade || '').toLowerCase() !== 'websocket' || !req.headers['sec-websocket-key']) { sock.destroy(); return; }
  if (peers.size >= MAX_PEERS) { sock.end('HTTP/1.1 503 Server Full\r\n\r\n'); return; }
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  const existing=/(?:^|;\s*)lmSession=([a-f0-9]{32})(?:;|$)/.exec(req.headers.cookie||'');
  const session=existing ? existing[1] : crypto.randomBytes(16).toString('hex');
  const cookie=existing?'':'Set-Cookie: lmSession='+session+'; HttpOnly; SameSite=Strict; Path=/ws\r\n';
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'+cookie+'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  sock.setNoDelay(true);

  const id = 'p' + (nextId++).toString(36) + crypto.randomBytes(3).toString('hex');
  const me = { sock, session, presence: {}, at: Date.now(), alive: true,
    removeFromRoom(room) {
      me.presence={};
      broadcast(id,{t:'bye',peer:id});
      sendTo(me,{t:'mod',removed:room,text:'Voted out of '+room+' for five minutes.'});
    }
  };
  peers.set(id, me);
  sendTo(me, { t:'hi', id, patches:true, moderation:votes.enabled, all: [...peers].filter(([k]) => k !== id).map(([k, p]) => ({ peer: k, presence: listing(p.presence), at: p.at })) });

  let buf = Buffer.alloc(0), parts = [], partsLen = 0;
  const bye = () => { if (!peers.has(id)) return; peers.delete(id); broadcast(id, { t: 'bye', peer: id }); try { sock.destroy(); } catch (e) { } };

  function onText(str) {
    let m; try { m = JSON.parse(str); } catch (e) { return; }
    if (m?.t==='mod') return votes.command(me,m);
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
    if (next.gc && Array.isArray(next.h?.ev) && (m.p.h || m.hd?.ev)) {
      for (const e of next.h.ev) if (Array.isArray(e) && e[1]==='k' && e[3] && e[3]!==e[2] && e[0]>(old.h?.evn||0)) {
        for (const q of peers.values()) if (q.presence.gc===next.gc && q.presence.pid===e[3]) q.hasKill=true;
      }
    }
    me.presence = next; me.at = Date.now();
    if (Number.isFinite(m.ping)) sendTo(me,{t:'pong',ping:m.ping});
    const moved=old.gc!==next.gc;
    const changed=moved || old.nm!==next.nm || old.h?.mode!==next.h?.mode || old.h?.ph!==next.h?.ph;
    if (!Object.keys(m.p).length && !m.hd) return;
    const update=frame(JSON.stringify({t:'d',peer:id,p:m.p,hd:m.hd,at:me.at}));
    for (const [key,other] of peers) {
      if (key===id || other.sock.destroyed) continue;
      const same=next.gc && next.gc===other.presence.gc;
      if (moved && (same || (old.gc && old.gc===other.presence.gc)))
        sendTo(me,snapshot(key,other,!!same));
      if (same && !moved) other.sock.write(update);
      else if (changed) sendTo(other,snapshot(id,me,!!same));
    }
  }

  sock.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    if (buf.length > MAX_MSG * 2) return bye();
    while (buf.length >= 2) {
      const fin = buf[0] & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80;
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
        parts.push(data); partsLen += data.length;
        if (partsLen > MAX_MSG) return bye();
        if (fin) { const s = Buffer.concat(parts).toString('utf8'); parts = []; partsLen = 0; onText(s); }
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
    if (!p.alive) { peers.delete(id); broadcast(id, { t: 'bye', peer: id }); try { p.sock.destroy(); } catch (e) { } continue; }
    p.alive = false;
    try { control(p.sock, 0x9); } catch (e) { }
  }
}, 15000);

server.listen(PORT, () => {
  console.log('LarpMod is running. Open http://localhost:' + PORT + ' in a browser.');
  console.log('Friends on your network or the internet use this computer\'s address and port ' + PORT + '.');
});
