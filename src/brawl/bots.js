// Wobble Brawl bots. A bot only produces the same inputs a player would, so it never touches physics
// directly. Bots punch, grab, headbutt, dropkick, and try to carry a knocked-out fighter to an edge.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const B = LM.Brawl = LM.Brawl || {};
  const rnd = (a, b) => a + Math.random() * (b - a);

  class Bot {
    // bounds: { minX, maxX, minZ, maxZ } of the main floor, so bots know where the edges are.
    constructor(sim, f, opt) {
      opt = opt || {};
      this.sim = sim; this.f = f; this.bounds = opt.bounds || null; this.skill = opt.skill === undefined ? .6 : opt.skill;
      this.target = null; this.retarget = 0; this.next = rnd(.2, .6); this.hold = 0; this.holdSide = 'l';
      this.jumpAt = -1; this.kickAt = -1; this.mash = 0; this.wander = rnd(0, 6.28); this.carry = false;
    }

    think(dt) {
      const sim = this.sim, f = this.f, s = f.s, i = B.blankInput();
      if (!s.alive) return i;
      const p = f.bodies[0].translation();
      if (s.ko > 0) {   // mash to wake sooner
        this.mash -= dt;
        if (this.mash <= 0) { this.mash = rnd(.08, .2); i.jump = Math.random() < .5 ? 1 : 0; i.mx = rnd(-1, 1); }
        return i;
      }
      this.retarget -= dt;
      if (!this.target || !this.target.s.alive || this.retarget <= 0) {
        let best = null, bd = 1e9;
        for (const g of sim.fighters) {
          if (g === f || !g.s.alive) continue;
          const q = g.bodies[0].translation(), d = Math.hypot(q.x - p.x, q.z - p.z) + (g.s.ko > 0 ? 1.5 : 0) + Math.random() * 1.5;
          if (d < bd) { bd = d; best = g; }
        }
        this.target = best; this.retarget = rnd(1.5, 3);
      }
      const t = this.target;
      let mx = Math.cos(this.wander), mz = Math.sin(this.wander);
      if (!t) { this.wander += rnd(-1, 1) * dt; i.mx = mx * .4; i.mz = mz * .4; return this.edges(i, p); }

      const th = t.bodies[2].translation(), tp = t.bodies[0].translation();
      const dx = tp.x - p.x, dz = tp.z - p.z, dist = Math.hypot(dx, dz);
      i.yaw = Math.atan2(dx, dz);
      i.pitch = Math.max(-1, Math.min(1, Math.atan2(th.y - f.bodies[1].translation().y - .1, Math.max(.3, dist))));
      const L = s.arms.l, R = s.arms.r;
      const holding = (L.mode === 'held' && L.otherF === t) || (R.mode === 'held' && R.otherF === t);

      // carrying a knocked-out fighter: lift and walk to the nearest edge, then let go
      if (holding && t.s.ko > 0 && this.bounds) {
        const e = this.nearestEdge(p);
        i.gl = 1; i.gr = 1; i.jump = 1;
        i.mx = e.x; i.mz = e.z;
        i.yaw = Math.atan2(e.x, e.z); i.pitch = .4;
        if (e.d < .6) { i.gl = 0; i.gr = 0; this.hold = 0; }
        return i;
      }

      if (dist > .75) { i.mx = dx / dist; i.mz = dz / dist; }
      else if (dist < .45) { i.mx = -dx / dist * .5; i.mz = -dz / dist * .5; }

      // dropkick from a few metres away
      if (this.jumpAt < 0 && dist > 1.6 && dist < 2.6 && Math.random() < .25 * this.skill * dt) { this.jumpAt = 0; this.kickAt = rnd(.12, .22); }
      if (this.jumpAt >= 0) {
        this.jumpAt += dt;
        i.jump = this.jumpAt < .06 ? 1 : 0;
        if (this.jumpAt > this.kickAt) i.kick = 1;
        if (this.jumpAt > .8) this.jumpAt = -1;
      }

      // close range: punches, grabs and headbutts
      if (this.hold > 0) {
        this.hold -= dt;
        i[this.holdSide === 'l' ? 'gl' : 'gr'] = 1;
        if (t.s.ko > 0) { i.gl = 1; i.gr = 1; this.hold = Math.max(this.hold, .5); }
      } else if (dist < 1.2) {
        this.next -= dt;
        if (this.next <= 0) {
          const r = Math.random();
          if (r < .18) { this.hold = rnd(.7, 1.6); this.holdSide = Math.random() < .5 ? 'l' : 'r'; }
          else if (r < .28 && dist < .85) i.head = 1;
          else i[Math.random() < .5 ? 'gl' : 'gr'] = 1;
          this.next = rnd(.25, .6) / (.5 + this.skill);
        }
      }
      return this.edges(i, p);
    }

    // keep away from edges unless carrying someone
    edges(i, p) {
      const b = this.bounds;
      if (!b) return i;
      const m = 1.1;
      if (p.x < b.minX + m) i.mx = Math.max(i.mx, .7);
      if (p.x > b.maxX - m) i.mx = Math.min(i.mx, -.7);
      if (p.z < b.minZ + m) i.mz = Math.max(i.mz, .7);
      if (p.z > b.maxZ - m) i.mz = Math.min(i.mz, -.7);
      return i;
    }
    nearestEdge(p) {
      const b = this.bounds, c = [
        { x: -1, z: 0, d: p.x - b.minX }, { x: 1, z: 0, d: b.maxX - p.x },
        { x: 0, z: -1, d: p.z - b.minZ }, { x: 0, z: 1, d: b.maxZ - p.z }];
      return c.filter(e => !b.walls || !b.walls.includes(e.x + ',' + e.z)).sort((a, b2) => a.d - b2.d)[0] || c[0];
    }
  }
  B.Bot = Bot;
  if (typeof module !== 'undefined' && module.exports) module.exports = Bot;
})(typeof window !== 'undefined' ? window : globalThis);
