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
    const {ready,sockets}=setup(), socket=sockets[0];
    socket.receive({t:'hi',id:'host',patches:true,all:[]});
    const room=await ready;
    const h={mode:'dr',rd:1,ph:'play',rem:40,tu:[],pl:{runner:{hp:100}}};
    await room.presence({gc:'TEST',h});
    socket.receive({t:'d',peer:'other',p:socket.sent[0].p,replace:true});
    h.tu.push(1);
    await room.presence({gc:'TEST',h});
    assert.deepEqual(socket.sent[1],{t:'d',p:{},hd:{tu:[1]}});
    socket.receive({...socket.sent[1],peer:'other'});
    assert.equal(room.peers()[1].presence.h.tu[0],1);
    assert.equal(room.peers()[1].presence.h.pl.runner.hp,100);
    socket.receive({t:'d',peer:'other',replace:true,p:{gc:'EXIT'}});
    assert.equal(room.peers()[1].presence.h,undefined);
  }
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
    const ping=sockets[0].sent[0].ping;
    assert.ok(Number.isFinite(ping));
    sockets[0].receive({t:'pong',ping:ping-1});
    assert.equal(room.ping(),null);
    sockets[0].receive({t:'pong',ping});
    assert.ok(room.ping()>=0);
    sockets[0].close();
    assert.equal(room.ping(),null);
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
