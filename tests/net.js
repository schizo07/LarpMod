'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const vm = require('vm');

// Drive the browser transport with deterministic sockets and timers.
function setup() {
  const sockets = [], timers = new Map(), window = {};
  class WebSocket {
    constructor() { sockets.push(this); this.sent = []; }
    send(data) { this.sent.push(JSON.parse(data)); }
    receive(data) { this.onmessage?.({ data: JSON.stringify(data) }); }
    close() { this.closed = true; this.onclose?.(); }
  }
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/net.js'), 'utf8'), {
    window, WebSocket, console,
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  });
  function advance(ms) {
    const [[fn, delay]] = timers;
    assert.equal(delay, ms);
    timers.delete(fn);
    fn();
  }
  return { ready: window.LM.net.wsRoom('ws://test/ws'), sockets, timers, advance };
}

async function run() {
  {
    const { ready, sockets, timers, advance } = setup();
    advance(4000);
    assert.equal(await ready, null);
    assert.ok(sockets[0].closed);
    sockets[0].receive({ t: 'hi', id: 'late', all: [] });
    sockets[0].close();
    assert.equal(timers.size, 0, 'local fallback must retire the server connection');
  }
  {
    const { ready, sockets, timers } = setup();
    sockets[0].close();
    assert.equal(await ready, null);
    assert.equal(timers.size, 0);
  }
  {
    const { ready, sockets, timers, advance } = setup();
    sockets[0].receive({ t: 'hi', id: 'first', all: [{ peer: 'old', presence: {} }] });
    const room = await ready;
    assert.equal(room.peers().length, 2);
    await room.presence({ gc: 'ABCD', nm: 'Sam' });
    sockets[0].close();
    assert.equal(room.connected(), false);
    assert.equal(room.peers().length, 1);
    advance(2000);
    advance(4000);
    assert.ok(sockets[1].closed);
    advance(2000);
    const socket = sockets[2];
    socket.onopen?.();
    socket.receive({ t: 'hi' });
    assert.equal(room.connected(), false);
    await room.presence({ gc: null, nm: 'Alex' });
    assert.deepEqual(socket.sent, []);
    socket.receive({ t: 'hi', id: 'new', all: [] });
    assert.equal(room.connected(), true);
    assert.equal(room.peers()[0].peer, 'new');
    assert.deepEqual(socket.sent, [{ t: 'd', p: { nm: 'Alex' } }]);
    assert.equal(timers.size, 0);
  }
  console.log('Passed connection fallback, retry, and presence recovery checks.');
}

run().catch(error => { console.error(error); process.exitCode = 1; });
