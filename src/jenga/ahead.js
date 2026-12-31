// Chaos Jenga: your own survivor, or the launcher you drive, ahead of the host (see src/ahead.js). The survivor walks in
// a small physics world of its own where the blocks stay as the last snapshot had them. Being knocked about is left
// to the host.
(function (root) {
  'use strict';
  const LM = root.LM, J = LM.Jenga, DT = J.DT;
  const KEPT = ['coyote', 'buffer', 'held', 'ground', 'og', 'yaw', 'spd', 'dj'];

  class Climber {
    constructor(R, map, id) {
      this.id = id; this.map = map; this.m = null; this.car = null; this.last = null; this.glide = new LM.Glide(); this.wire = null;
      this.sim = new J.Sim(R, map, 1, { blocks: [[0, 0, 0, -500, 0, 0, 0, 0, 1]] });
      this.sim.dropBlock(this.sim.blocks.get(0));
      this.line = new LM.Ahead(DT);
      const me = this;
      this.o = {
        get ready() { return !!(me.m || me.car); },
        step: i => this.step(i),
        save: () => { if (!this.m) return {}; const s = {}, v = this.m.body.linvel(); for (const k of KEPT) s[k] = this.m[k]; s.v = [v.x, v.y, v.z]; s.p = this.sim.feet(this.m); return s; },
        load: p => this.load(p),
      };
    }
    free() { this.sim.free(); this.m = this.car = null; }
    // a: the packed input without its number
    input(a, now) {
      const i = Object.assign(J.blank(), { mx: a[1], mz: a[2] });
      LM.jenga.BTN.forEach((k, b) => { i[k] = a[0] >> b & 1; });
      return this.line.send([a[0], a[1], a[2]].join(), i, now);
    }
    step(i) {
      if (this.car) { this.sim.car = this.car; this.sim.drive(i); return; }
      this.m.in = i; this.sim.walk(this.m); this.sim.world.step();
    }
    load(p) {
      const w = this.at, old = p && p.s;
      if (this.car) { this.car = [w.car[0], w.car[1]]; return; }
      const a = w.me, m = this.m, sim = this.sim, last = this.last;
      sim.place(m, a, a[3]); m.og = !(a[4] & J.FLAGS.AIR); m.coyote = m.og ? .1 : 0; m.buffer = m.ground = 0; m.held = p && p.i ? p.i.jump : 0; m.spd = a[5];
      let v = [0, a[6], 0];
      if (old && old.p && Math.hypot(old.p[0] - a[0], old.p[1] - a[1], old.p[2] - a[2]) < .25) { v = [old.v[0], a[6], old.v[2]]; for (const k of KEPT) if (k !== 'og') m[k] = old[k]; }
      else if (last && w.t > last.t) { const d = Math.max(.02, w.t - last.t); v = [(a[0] - last.p[0]) / d, a[6], (a[2] - last.p[2]) / d]; if (Math.hypot(v[0], v[2]) > 15) v[0] = v[2] = 0; }
      m.body.setLinvel({ x: v[0], y: v[1], z: v[2] }, true);
    }
    // f: a decoded snapshot. ack: what the host had used of your input. boss: you drive the launcher
    snapshot(f, ack, boss) {
      const a = f.men.get(this.id), sim = this.sim;
      const was = this.m ? sim.feet(this.m) : this.car ? [this.car[0], this.car[1], 0] : null, wasCar = !!this.car;
      if (this.wire !== f.blocks) {   // only sent again when something moved
        this.wire = f.blocks;
        for (const [id, k] of [...sim.blocks]) if (!f.blocks.has(id) || f.blocks.get(id)[1] !== k.st) sim.dropBlock(k);
        for (const [id, k] of f.blocks) {
          const b = sim.blocks.get(id);
          if (b) { b.body.setTranslation({ x: k[2], y: k[3], z: k[4] }, false); b.body.setRotation({ x: k[5], y: k[6], z: k[7], w: k[8] }, false); }
          else sim.addBlock(k[1], k.slice(2, 5), k.slice(5, 9), id).body.setBodyType(sim.R.RigidBodyType.Fixed, false);
        }
      }
      const walker = !boss && a && !(a[4] & J.FLAGS.HIT);
      this.car = boss ? [f.car[0], f.car[1]] : null;
      if (!walker && this.m) { sim.dropMan(this.m); this.m = null; }
      if (walker && !this.m) this.m = sim.addMan(this.id, a, a[3]);
      if (walker || boss) {
        this.at = { t: f.t, me: a, car: f.car };
        if (!this.line.rewind(ack, this.o)) { if (this.m) { sim.dropMan(this.m); this.m = null; } this.car = null; }
      }
      this.last = a ? { t: f.t, p: a } : null;
      const is = this.m ? sim.feet(this.m) : this.car ? [this.car[0], this.car[1], 0] : null;
      if (was && is && wasCar === !!this.car) this.glide.add({ x: was[0], y: was[1], z: was[2] }, { x: is[0], y: is[1], z: is[2] });
    }
    // { car } or { man } in the form a snapshot has them, or null
    now(now) {
      this.line.advance(now, this.o);
      const d = this.line.acc, m = this.m;
      if (this.car) return { car: this.car.slice() };
      if (!m) return null;
      const p = this.sim.feet(m), v = m.body.linvel();
      return { man: [p[0] + v.x * d, p[1] + (m.og ? 0 : v.y * d), p[2] + v.z * d, m.yaw, m.og ? 0 : J.FLAGS.AIR, m.spd, m.vy] };
    }
  }
  J.Climber = Climber;
})(typeof window !== 'undefined' ? window : globalThis);
