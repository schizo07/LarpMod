// Your own movement, ahead of the host. In the modes where the host runs the physics, a guest's keys would otherwise
// show only after a trip to the host and back. Instead the page runs the same movement code on your own character at
// once and keeps the last second of input. Each snapshot says which input the host had used, and for how many
// steps. The page starts again from the host's answer and replays what the host hasn't seen yet. The host still
// decides everything: a wrong guess only lasts until the next snapshot.
//
// This file keeps the time line. bomb/ahead.js and jenga/ahead.js move the characters.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const KEEP = 90;       // steps remembered
  const MOST = 30;       // steps replayed at most, half a second
  const BEAT = .1;       // seconds after which unchanged input gets a new number, so both clocks stay lined up
  let seq = 0;           // one count for the whole page, because the host remembers it between rounds

  class Ahead {
    constructor(dt) { this.dt = dt; this.reset(); }
    reset() { this.tick = 0; this.acc = 0; this.at = null; this.past = []; this.first = new Map(); this.input = null; this.key = ''; this.sentAt = -1; }
    // The input from now on. key: its packed form. Returns the number to send along.
    send(key, input, now) {
      if (key !== this.key || now - this.sentAt > BEAT) {
        this.key = key; this.sentAt = now; this.input = input;
        this.first.set(++seq, this.tick + 1);
        if (this.first.size > 200) this.first.delete(this.first.keys().next().value);
      }
      return seq;
    }
    run(o) {
      const i = this.input;
      if (o.ready) o.step(i);
      this.past.push({ tick: ++this.tick, i, s: o.ready ? o.save() : null });
      if (this.past.length > KEEP) this.past.shift();
    }
    // Runs the steps that are due. o: { ready, step(input), save() }
    advance(now, o) {
      const gone = this.at === null ? 0 : now - this.at;
      this.at = now;
      if (!this.input) return;
      if (gone > .4) { this.past = []; this.first.clear(); this.key = ''; this.acc = 0; return; }   // the page was asleep
      this.acc += gone;
      while (this.acc >= this.dt) { this.acc -= this.dt; this.run(o); }
    }
    // A snapshot: ack is [input number, steps the host has run with it]. o.load(before) puts the character where the
    // host has it, with what was saved after the same step here. Returns false if the snapshot can't be placed.
    rewind(ack, o) {
      const from = Array.isArray(ack) ? this.first.get(ack[0]) : undefined;
      if (from === undefined || !(ack[1] >= 0)) return false;
      const base = Math.min(this.tick, from + ack[1] - 1);
      o.load(this.past.find(p => p.tick === base) || null);
      for (const p of this.past) if (p.tick > base && p.tick > this.tick - MOST) { o.step(p.i); p.s = o.save(); }
      return true;
    }
  }

  // Hides corrections: what is drawn slides to the new place instead of jumping. A long way is a real teleport.
  class Glide {
    constructor() { this.clear(); }
    clear() { this.x = this.y = this.z = 0; }
    add(was, is) {
      this.x += was.x - is.x; this.y += was.y - is.y; this.z += was.z - is.z;
      if (Math.hypot(this.x, this.y, this.z) > 1.8) this.clear();
    }
    fade(dt) { const k = Math.exp(-dt * 13); this.x *= k; this.y *= k; this.z *= k; }
  }

  LM.Ahead = Ahead; LM.Glide = Glide;
})(typeof window !== 'undefined' ? window : globalThis);
