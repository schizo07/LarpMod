// Bomb Brawl: your own runner, ahead of the host (see src/ahead.js). Running, jumping, turning and the punch swing are
// predicted. Hits, bombs, grabs, falls and knockouts are left to the host, and so is anybody limp, frozen or carried.
(function (root) {
  'use strict';
  const LM = root.LM, X = LM.Bomb;
  const KEPT = ['mv', 'gas', 'spd', 'dx', 'dz', 'pa', 'pad', 'pl', 'pld', 'avs', 'dizzy', 'punchCd', 'jumpT', 'ice', 'air'];   // not in the snapshot
  const EXACT = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw'];
  const SOUNDS = new Set(['jump', 'land', 'swing']);

  class Runner {
    constructor(map, id) {
      const sim = this.sim = new X.Sim(X.ARENAS[map]);
      this.id = id; this.f = null; this.others = []; this.news = []; this.live = false; this.glide = new LM.Glide();
      sim.hurt = () => 0; sim.kill = () => { };
      sim.emit = (k, x, y, z, v) => { if (this.live && SOUNDS.has(k)) this.news.push([k, x, y, z, v === undefined ? 1 : v]); };
      this.line = new LM.Ahead(X.DT);
      const me = this;
      this.o = {
        get ready() { return !!me.f; },
        step: i => this.step(i),
        save: () => { const s = {}; for (const k of KEPT) s[k] = this.f[k]; for (const k of EXACT) s[k] = this.f[k]; return s; },
        load: p => this.load(p),
      };
    }
    // a: the packed input without its number
    input(a, now) {
      const i = { mx: a[1] / 100, mz: a[2] / 100 };
      X.BUTTONS.forEach((k, b) => { i[k] = a[0] >> b & 1; });
      return this.line.send(a.join(), i, now);
    }
    step(i) {
      const f = this.f;
      f.in = i; f.was.bomb = f.was.grab = 1;   // held already, so neither starts here
      this.sim.stepMan(f);
      f.was = Object.assign({}, i);
      for (const g of this.others) {
        const dx = g.x - f.x, dz = g.z - f.z, d = Math.hypot(dx, dz), r = .31 * (f.size + g.size);
        if (d >= r || d < 1e-4 || Math.abs(g.y - f.y) > 1.3) continue;
        const nx = dx / d, nz = dz / d, v = (g.vx - f.vx) * nx + (g.vz - f.vz) * nz;
        f.x -= nx * (r - d) * .5; f.z -= nz * (r - d) * .5;
        if (v < 0) { f.vx += nx * v * .5; f.vz += nz * v * .5; }
      }
    }
    load(p) {
      const { sim, s, a } = this;
      sim.restore({ t: s.t, q: [0, [], 1], f: [a], b: [], o: [], p: [] });
      const f = this.f = sim.men[0], old = p && p.s;
      f.shield = f.curse = 0; f.hp = 100;
      if (old) {
        for (const k of KEPT) f[k] = old[k];
        // The wire is rounded. Where both agree, go on with the finer numbers.
        if (Math.hypot(old.x - f.x, old.y - f.y, old.z - f.z) < .03 && Math.hypot(old.vx - f.vx, old.vy - f.vy, old.vz - f.vz) < .2) for (const k of EXACT) f[k] = old[k];
      }
      if (f.punchT > 0) f.hits = new Set();
      f.was = Object.assign(X.blank(), p && p.i);
      const id = a[15], b = id && s.b.find(q => q[0] === id), o = id && s.o.find(q => q[0] === id);
      f.hold = !id ? null : b ? { type: X.BOMB_KEYS[b[1]] } : o ? { kind: o[1] } : { in: {} };
    }
    // s: a snapshot from the host. men: the same, decoded
    snapshot(s, men) {
      const a = s.f.find(q => q[0] === this.id), m = men.get(this.id), was = this.f && { x: this.f.x, y: this.f.y, z: this.f.z };
      if (!a || !m || m.fl & (32 | 64) || m.rag || m.frozen > 0) { this.f = null; return; }
      this.s = s; this.a = a;
      this.others = [...men.values()].filter(g => g.id !== this.id && !(g.fl & (32 | 64)) && !g.rag).map(g => ({ x: g.x, y: g.y, z: g.z, vx: g.vx, vz: g.vz, size: X.FOES && X.FOES[g.kind] && X.FOES[g.kind].size || 1 }));
      this.live = false;
      if (!this.line.rewind(s.a && s.a[this.id], this.o)) this.f = null;
      else if (was) this.glide.add(was, this.f);
    }
    // The runner as of now, or null when the host's word is all there is
    now(now) {
      this.live = true; this.line.advance(now, this.o); this.live = false;
      const f = this.f, d = this.line.acc;
      if (!f) return null;
      return { x: f.x + f.vx * d, y: f.y + (f.og ? 0 : f.vy * d), z: f.z + f.vz * d, yaw: f.yaw, vx: f.vx, vy: f.vy, vz: f.vz, og: f.og, running: f.running, punch: Math.max(0, f.punchT) };
    }
  }
  X.Runner = Runner; X.AHEAD_SOUNDS = SOUNDS;
})(typeof window !== 'undefined' ? window : globalThis);
