'use strict';
// How old game snapshots are when they reach a guest on a slow connection. Runs the real server and the real page
// transport through a loopback proxy with a set delay and speed. Needs Node 22 or newer (native WebSocket).
// LAG_ROOT=folder tests another copy of server.js and src/net.js.
const assert = require('node:assert/strict'), fs = require('node:fs'), net = require('node:net'), path = require('node:path'), vm = require('node:vm');
const { spawn } = require('node:child_process'), { once } = require('node:events'), { setTimeout: pause } = require('node:timers/promises');
if (typeof WebSocket !== 'function') { console.log('lag: skipped (needs Node 22 or newer)'); process.exit(0); }
const ROOT = process.env.LAG_ROOT ? path.resolve(process.env.LAG_ROOT) : path.join(__dirname, '..'), OLD = !!process.env.LAG_ROOT;
const child = spawn(process.execPath, ['-e', `
  const http=require('http'), listen=http.Server.prototype.listen;
  http.Server.prototype.listen=function(){ return listen.call(this,0,'127.0.0.1',()=>console.log(this.address().port)); };
  require('./server');`], { cwd: ROOT });
child.stderr.on('data', d => process.stderr.write(d));
const servers = [], proxies = [];

// One direction of a line: bytes leave at `rate` per second and arrive `delay` ms later. Whatever is waiting is a queue
// the sender can't see, like the buffers in a home router.
function line(from, to, o) {
  let free = 0;
  from.on('data', d => { for (let i = 0; i < d.length; i += 1200) { const part = d.subarray(i, i + 1200), t = performance.now(); free = Math.max(free, t) + part.length / o.rate * 1000; o.bytes += part.length; setTimeout(() => { if (!to.destroyed) to.write(part); }, free - t + o.delay); } });
}
async function proxy(port, up, down) {
  const s = net.createServer(a => { const b = net.connect(port, '127.0.0.1'); proxies.push(a, b); a.setNoDelay(true); b.setNoDelay(true); a.on('error', () => { }); b.on('error', () => { }); line(a, b, up); line(b, a, down); });
  s.listen(0, '127.0.0.1'); await once(s, 'listening'); servers.push(s); return s.address().port;
}
async function page(port) {
  const win = { location: { protocol: 'http:' } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/net.js'), 'utf8'), { window: win, WebSocket, console, setTimeout, clearTimeout, setInterval, URLSearchParams, location: win.location });
  const room = await win.LM.net.wsRoom('ws://127.0.0.1:' + port + '/ws'); assert(room, 'connected'); return room;
}
const FAST = () => ({ delay: 0, rate: 1e8, bytes: 0 });
// A snapshot like Bomb Brawl's with eight players, about 2.5 KB and new every time
const noise = n => Array.from({ length: 8 }, (_, i) => ['player' + i, 'red', '', i, ...Array.from({ length: 24 }, (_, k) => Math.round(Math.sin(n * .13 + i * 7 + k * 3) * 900))]);
const pl = Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['player' + i, { nm: 'Player ' + i, t: 'red', al: 1, sc: i, cl: i, sp: [0, 0, 0] }]));

async function play(port, name, hostUp, guestDown, seconds) {
  const host = await page(await proxy(port, hostUp, FAST())), guest = await page(await proxy(port, FAST(), guestDown)), code = name.slice(0, 8);
  const ages = []; let n = 0, last = null, keys = null;
  guest.onPeers(() => { const h = guest.peers().find(p => p.presence.pid === 'host')?.presence.h; if (h && h.at !== last) { last = h.at; ages.push(performance.now() - h.at); assert.deepEqual(JSON.parse(JSON.stringify(h.pl)), pl); keys = h; } });
  host.presence({ lm: 1, pid: 'host', nm: 'Host', gc: code }); guest.presence({ lm: 1, pid: 'guest', nm: 'Guest', gc: code }); await pause(400);
  let state; const tick = () => { n++; state = { v: 1, mode: 'bomb', rd: 1, ph: 'play', at: performance.now(), pl, bb: { f: noise(n) } }; if (n % 40 < 20) state.odd = n; host.presence({ lm: 1, pid: 'host', nm: 'Host', gc: code, h: state }); guest.presence({ p: [n, 0, 0], bi: [n, 0, 0, 0] }); };
  const timer = setInterval(tick, 50); await pause(seconds * 1000); clearInterval(timer);
  const late = ages.slice(Math.floor(ages.length * .6)).sort((a, b) => a - b), got = ages.length, mid = late[late.length >> 1], worst = late[late.length - 1];
  // quiet for a moment: the last state must arrive whole, whatever was skipped on the way
  if (!OLD) { await pause(700); assert.equal(keys.at, state.at, name + ': the last snapshot arrives'); assert.equal(keys.odd, state.odd, name + ': removed fields go too'); assert.equal(host.peers().find(p => p.presence.pid === 'guest').presence.bi[0], n, name + ': the last keys arrive'); }
  console.log(`  ${name}: snapshots ${Math.round(mid)} ms old, ${Math.round(worst)} at worst, ${(got / seconds).toFixed(0)} a second, ${Math.round(guestDown.bytes / seconds / 1024)} KB/s to the guest`);
  return { mid, worst, rate: got / seconds, share: got / n };
}
// Browsers pack what they send; Node's client doesn't. So speak to the server directly: a packed update in two pieces,
// then a plain one, then one that unpacks to far too much.
async function packed(port) {
  const zlib = require('node:zlib'), s = net.connect(port, '127.0.0.1'); proxies.push(s); s.on('error', () => { }); let got = Buffer.alloc(0), gone = false; s.on('data', d => { got = Buffer.concat([got, d]); }); s.on('close', () => { gone = true; });
  s.write('GET /ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Extensions: permessage-deflate; client_max_window_bits\r\n\r\n');
  for (let i = 0; i < 40 && !got.length; i++) await pause(50); assert.match(got.toString('latin1'), /permessage-deflate; server_no_context_takeover; client_no_context_takeover/);
  const send = (first, data) => { const h = data.length < 126 ? Buffer.from([first, 128 | data.length]) : Buffer.from([first, 254, data.length >> 8, data.length & 255]); s.write(Buffer.concat([h, Buffer.alloc(4), data])); };
  const pack = t => zlib.deflateRawSync(t, { finishFlush: zlib.constants.Z_SYNC_FLUSH }).subarray(0, -4), watch = await page(port), name = () => watch.peers().find(p => p.presence.gc === 'PACKED')?.presence.nm;
  const z = pack(JSON.stringify({ t: 'd', p: { lm: 1, gc: 'PACKED', nm: 'packed é' } })); send(0x41, z.subarray(0, 9)); send(0x80, z.subarray(9)); await pause(100); assert.equal(name(), 'packed é');
  send(0x81, Buffer.from(JSON.stringify({ t: 'd', p: { nm: 'plain' } }))); await pause(100); assert.equal(name(), 'plain');
  send(0xC1, pack(' '.repeat(4e6))); await pause(150); assert(gone, 'an oversized message ends the connection'); assert.equal(name(), undefined);
}
(async () => {
  const port = Number(String((await once(child.stdout, 'data'))[0]));
  if (!OLD) await packed(port);
  const [good, slow, up, crawl] = await Promise.all([
    play(port, 'good line', FAST(), { delay: 30, rate: 1e6, bytes: 0 }, 6),
    play(port, 'slow guest', FAST(), { delay: 30, rate: 14e3, bytes: 0 }, 9),
    play(port, 'weak host', { delay: 30, rate: 14e3, bytes: 0 }, FAST(), 9),
    play(port, 'crawling guest', FAST(), { delay: 30, rate: 4e3, bytes: 0 }, 9),
  ]);
  if (!OLD) {
    assert(good.share > .9 && good.mid < 90, 'a good line gets every snapshot');
    assert(slow.worst < 700 && slow.rate > 3, 'a slow guest keeps up');
    assert(crawl.worst < 900 && crawl.rate > 2 && crawl.share < .9, 'a very slow one skips frames instead of falling behind');
    assert(up.worst < 700 && up.rate > 3, 'so does a room with a slow host');
    const flow = f => fs.readFileSync(path.join(ROOT, f), 'utf8').match(/class Flow \{[\s\S]*?\n( *)\}\r?\n(?=\1\S|\r?\n)/)[0].replace(/\s+/g, ' ');
    assert.equal(flow('server.js'), flow('src/net.js'), 'both copies of Flow match');
    console.log('lag: snapshots stay fresh on slow lines');
  }
  process.exitCode = 0;
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => { child.kill(); setTimeout(() => process.exit(), 50); });
