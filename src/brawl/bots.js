// Wobble Royale bots. A bot only produces the same inputs a player would, so it never touches physics
// directly. Bots tap out punches and kicks, step back from big wind-ups, grab, dropkick, and try to carry a knocked-out
// fighter to an edge. Without sim.moves they swing a stretched-out arm by turning their aim instead.
// In the arenas they feel for the floor with rays, so they cope with ground that moves, tips or falls away.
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
      this.tap = null; this.chain = 0; this.swing = null; this.probe = 0; this.bad = []; this.leap = 0; this.flee = null; this.edge = null; this.mind = rnd(.5, 1.1);
    }

    // Is there safe ground under this spot, near height y? sim.risky knows what is about to give way.
    floor(x, z, y) {
      const sim = this.sim, how = sim.hazard && sim.hazard(x, y, z);
      if (how || (sim.risky && sim.risky(x, z))) return false;
      const hit = sim.world.castRay(new sim.R.Ray({ x, y: y + .35, z }, { x: 0, y: -1, z: 0 }), 2, true, undefined, undefined, undefined, undefined, c => !sim.parts.has(c.handle));
      return !!hit;
    }
    // Looks around in eight directions about ten times a second.
    sense(p) {
      const s = this.f.s;
      this.bad = [];
      let gone = 0;
      const look = 1 + Math.min(1.6, Math.hypot(s.gvx, s.gvz) * .5);   // look further along a moving belt
      for (let k = 0; k < 8; k++) {
        const x = Math.sin(k * Math.PI / 4), z = Math.cos(k * Math.PI / 4), along = (x * s.gvx + z * s.gvz) > .3 ? look : .95;
        if (!this.floor(p.x + x * along, p.z + z * along, p.y)) { this.bad.push([x, z]); gone++; }
      }
      const here = this.floor(p.x + s.gvx * .7, p.z + s.gvz * .7, p.y);
      this.flee = null;
      if (!here || gone > 5) {   // standing on something that is going: find the nearest place that isn't
        let best = null;
        for (let k = 0; k < 12; k++) for (const d of [1.4, 2.2, 3, 4, 5.2]) {
          const a = k / 12 * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), score = d + (x * s.gvx + z * s.gvz) * .6 + Math.random() * .4;
          if ((!best || score < best.score) && this.floor(p.x + x * d, p.z + z * d, p.y)) best = { x, z, d, score };
        }
        this.flee = best;
      }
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
          const q = g.bodies[0].translation(), d = Math.hypot(q.x - p.x, q.z - p.z) + (g.s.ko > 1 ? (this.bounds ? 1.5 : -1.2) : 0) + (Math.abs(q.y - p.y) > 1.2 ? 4 : 0) + Math.random() * 1.5;
          if (d < bd) { bd = d; best = g; }
        }
        this.target = best; this.retarget = rnd(1.5, 3);
      }
      if (!this.bounds) {
        this.probe -= dt; this.leap -= dt;
        if (this.probe <= 0) { this.probe = rnd(.08, .14); this.sense(p); }
        // over nothing: grab the edge and climb back up
        const holds = (s.arms.l.mode === 'held' && !s.arms.l.otherF) || (s.arms.r.mode === 'held' && !s.arms.r.otherF);
        if (!s.grounded && this.leap <= 0 && (holds || s.ground > 1.2)) {
          if (!this.edge) { const c = this.sim.boxes.filter(b => b.kind !== 'crate' && b.kind !== 'map').map(b => { const q = b.body.translation(); return { x: q.x, z: q.z, d: Math.hypot(Math.max(0, Math.abs(q.x - p.x) - b.hx), Math.max(0, Math.abs(q.z - p.z) - b.hz)) + Math.abs(q.y - p.y) * .2 }; }).sort((a, b) => a.d - b.d)[0]; this.edge = c || { x: 0, z: 0 }; }
          const ex = this.edge.x - p.x, ez = this.edge.z - p.z, L = Math.hypot(ex, ez) || 1;
          i.gl = i.gr = 1; i.yaw = Math.atan2(ex, ez); i.pitch = .7; i.mx = ex / L; i.mz = ez / L; i.jump = holds ? 1 : 0;
          return i;
        }
        this.edge = null;
        if (this.flee) {
          i.mx = this.flee.x; i.mz = this.flee.z; i.yaw = Math.atan2(i.mx, i.mz);
          if (s.grounded && this.leap <= 0 && !this.floor(p.x + i.mx * .7, p.z + i.mz * .7, p.y)) { i.jump = 1; this.leap = .9; }
          return i;
        }
      }
      const t = this.target;
      let mx = Math.cos(this.wander), mz = Math.sin(this.wander);
      if (!t) { this.wander += rnd(-1, 1) * dt; i.mx = mx * .4; i.mz = mz * .4; return this.edges(i, p); }

      const th = t.bodies[2].translation(), tp = t.bodies[0].translation();
      const dx = tp.x - p.x, dz = tp.z - p.z, dist = Math.hypot(dx, dz);
      i.yaw = Math.atan2(dx, dz);
      i.pitch = Math.max(-1, Math.min(1, Math.atan2(th.y - f.bodies[1].translation().y - .1, Math.max(.3, dist))));
      const L = s.arms.l, R = s.arms.r;
      // swings go for the upper chest
      const chest = t.bodies[1].translation(), mine = f.bodies[1].translation();
      const holding = (L.mode === 'held' && L.otherF === t) || (R.mode === 'held' && R.otherF === t);

      // carrying a knocked-out fighter: lift and walk to the nearest edge, then let go
      if (holding && t.s.ko > 0) {
        const e = this.bounds ? this.nearestEdge(p) : this.nearestDrop(p);
        i.gl = 1; i.gr = 1; i.jump = 1;
        i.mx = e.x; i.mz = e.z;
        i.yaw = Math.atan2(e.x, e.z); i.pitch = .4;
        if (e.d < .6) { i.gl = 0; i.gr = 0; this.hold = 0; if (!this.bounds) { this.leap = 0; this.retarget = 0; } }
        return i;
      }
      // someone is out cold: take hold with both hands
      if (!this.bounds && t.s.ko > .8 && dist < 1.3) {
        const c = t.bodies[1].translation();
        i.yaw = Math.atan2(c.x - p.x, c.z - p.z);
        i.pitch = Math.max(-1.3, Math.min(.4, Math.atan2(c.y - p.y - .45, Math.max(.2, Math.hypot(c.x - p.x, c.z - p.z)))));
        i.gl = i.gr = 1;
        if (dist > .35) { i.mx = dx / dist * .8; i.mz = dz / dist * .8; }
        return this.avoid(i, p);
      }

      if (dist > .62) { i.mx = dx / dist; i.mz = dz / dist; }
      else if (dist < .42) { i.mx = -dx / dist * .5; i.mz = -dz / dist * .5; }

      // dropkick from a few metres away
      if (this.jumpAt < 0 && dist > 1.6 && dist < 2.6 && Math.random() < .25 * this.skill * dt) { this.jumpAt = 0; this.kickAt = rnd(.12, .22); }
      if (this.jumpAt >= 0) {
        this.jumpAt += dt;
        i.jump = this.jumpAt < .06 ? 1 : 0;
        if (this.jumpAt > this.kickAt) i.kick = 1;
        if (this.jumpAt > .8) this.jumpAt = -1;
      }

      // close range: punches and kicks, or swings, grabs and headbutts
      if (sim.moves && this.hold <= 0) { if (this.fight(i, t, dist, dx, dz, p, dt)) return i; }
      else if (this.swing) this.swingArm(i, dt, Math.atan2(chest.x - p.x, chest.z - p.z), Math.max(-.7, Math.min(.6, Math.atan2(chest.y - mine.y + .06, Math.max(.4, dist)))));
      else if (this.hold > 0) {
        this.hold -= dt;
        i[this.holdSide === 'l' ? 'gl' : 'gr'] = 1;
        if (t.s.ko > 0) { i.gl = 1; i.gr = 1; this.hold = Math.max(this.hold, .5); }
      } else if (dist < .95) {
        this.next -= dt;
        if (this.next <= 0) {
          const r = Math.random();
          if (r < .18) { this.hold = rnd(.7, 1.6); this.holdSide = Math.random() < .5 ? 'l' : 'r'; }
          else if (r < .28 && dist < .85) i.head = 1;
          else {   // wind up on one side, then sweep through the target and often straight back again
            const side = Math.random() < .5 ? 'gl' : 'gr', both = Math.random() < .15, from = (side === 'gl' ? 1 : -1) * (Math.random() < .7 ? 1 : -1);
            this.swing = { side, both, from, t: 0, wind: rnd(.26, .36), speed: rnd(6, 8) + 5 * this.skill, off: rnd(.8, 1.15), again: Math.random() < this.skill * .6 ? 1 : 0, slop: rnd(-1, 1) * (1 - this.skill) * .2 };
          }
          this.next = rnd(.25, .6) / (.5 + this.skill);
        }
      }
      return this.edges(i, p);
    }

    // Picks moves the way a player does: a direction and a quick tap. Returns true while a tap is going on.
    fight(i, t, dist, dx, dz, p, dt) {
      const s = this.f.s, ux = dx / (dist || 1), uz = dz / (dist || 1);
      if (this.tap) {
        const w = this.tap; w.t += dt;
        i[w.b] = w.t < .07 ? 1 : 0; i.mx = ux * w.f + uz * w.l; i.mz = uz * w.f - ux * w.l;
        if (w.t > .1) this.tap = null;
        return true;
      }
      // somebody winding up a big one: step out of reach, if quick enough to see it
      const m = t.s.mv; if (m && !m.thrown && m !== this.saw) { this.saw = m; if (B.MOVES[m.k].wind > .1 && Math.random() < this.skill * .45) this.back = .3; }
      if (this.back > 0) { this.back -= dt; i.mx = -ux; i.mz = -uz; return false; }
      if (dist > 1.35 || s.mv || Math.abs(t.bodies[0].translation().y - p.y) > .9) return false;
      this.next -= dt; if (this.next > 0) return false;
      const fist = Math.random() < .5 ? 'gl' : 'gr', side = Math.random() < .5 ? 1 : -1, tap = (b, f, l) => { this.tap = { b, f, l: l || 0, t: 0 }; };
      const open = this.bounds || this.floor(p.x + ux * 1.9, p.z + uz * 1.9, p.y), brink = !this.bounds && !this.floor(p.x + ux * (dist + 1.3), p.z + uz * (dist + 1.3), p.y);
      if (this.chain > 0) { this.chain--; tap(fist, 0); this.next = rnd(.14, .24); return false; }
      let r = Math.random();
      if (brink && r < .3) tap('kick', open && dist > .9 ? 1 : 0);   // their back is to a drop: shove them
      else if (dist > .98) { r = Math.random(); if (!open) return false; if (r < .4) tap(fist, 1); else if (r < .75) tap('kick', 1); else tap('kick', 0, side); }
      else if (t.s.down > 0 || t.s.daze > .2) tap(fist, open ? 1 : 0);
      else if (r < .3) { tap(fist, 0); this.chain = 1 + (Math.random() < this.skill ? 1 : 0); }
      else if (r < .45) tap(fist, 0, side);
      else if (r < .56) tap(fist, -1);
      else if (r < .67) tap('kick', 0);
      else if (r < .78) tap('kick', -1);
      else if (r < .87) tap('kick', 0, side);
      else { this.hold = rnd(.7, 1.6); this.holdSide = Math.random() < .5 ? 'l' : 'r'; }
      this.next = rnd(.3, .8) / (.5 + this.skill);
      return false;
    }

    // One swing: the same thing a player does with a held button and the mouse.
    swingArm(i, dt, yaw, pitch) {
      const w = this.swing;
      w.t += dt;
      if (this.f.s.ko > 0 || this.f.s.arms.l.mode === 'held' || this.f.s.arms.r.mode === 'held') { this.swing = null; return; }
      const arc = w.off * 2, turned = Math.max(0, w.t - w.wind) * w.speed;
      i[w.side] = 1; if (w.both) i.gl = i.gr = 1;
      i.yaw = yaw + w.from * (w.off - Math.min(arc, turned)); i.pitch = pitch + w.slop;
      if (turned < arc + .8) return;
      if (w.again-- > 0) { w.from = -w.from; w.t = w.wind; } else this.swing = null;
    }

    // keep away from edges unless carrying someone
    edges(i, p) {
      const b = this.bounds;
      if (!b) return this.avoid(i, p);
      const m = 1.1;
      if (p.x < b.minX + m) i.mx = Math.max(i.mx, .7);
      if (p.x > b.maxX - m) i.mx = Math.min(i.mx, -.7);
      if (p.z < b.minZ + m) i.mz = Math.max(i.mz, .7);
      if (p.z > b.maxZ - m) i.mz = Math.min(i.mz, -.7);
      return i;
    }
    // Never walks where the last look found no floor. Jumps a gap when there is ground on the far side.
    avoid(i, p) {
      const s = this.f.s, want = Math.hypot(i.mx, i.mz);
      if (want > .3 && s.grounded && this.leap <= 0) {
        const x = i.mx / want, z = i.mz / want;
        if (!this.floor(p.x + x * .95, p.z + z * .95, p.y)) {
          if (this.floor(p.x + x * 2.1, p.z + z * 2.1, p.y) && this.target && Math.hypot(this.target.xf[0] - p.x, this.target.xf[2] - p.z) > 1.8) { i.jump = 1; this.leap = .9; return i; }
          i.mx = i.mz = 0;
        }
      }
      if (this.leap > 0 && !s.grounded) return i;
      for (const [x, z] of this.bad) {
        const d = i.mx * x + i.mz * z;
        if (d > 0) { i.mx -= x * d; i.mz -= z * d; }
        i.mx -= x * .28 * this.mind; i.mz -= z * .28 * this.mind;
      }
      // a belt carries everyone the same way, so walk against it when the end is near
      const L = Math.hypot(i.mx, i.mz); if (L > 1) { i.mx /= L; i.mz /= L; }
      return i;
    }
    nearestDrop(p) {
      let best = null;
      for (let k = 0; k < 8; k++) {
        const x = Math.sin(k * Math.PI / 4), z = Math.cos(k * Math.PI / 4);
        for (let d = .5; d < 6; d += .7) {
          const wall = this.sim.world.castRay(new this.sim.R.Ray({ x: p.x, y: p.y + .5, z: p.z }, { x, y: 0, z }), d, true, undefined, undefined, undefined, undefined, c => !this.sim.parts.has(c.handle));
          if (wall) break;
          if (!this.floor(p.x + x * d, p.z + z * d, p.y)) { if (!best || d < best.d) best = { x, z, d }; break; }
        }
      }
      return best || { x: 0, z: 1, d: 9 };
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
