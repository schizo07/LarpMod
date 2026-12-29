// Bomb Brawl brains: press the same buttons a player does. Used for lobby bots and co-op enemies.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {}, X = LM.Bomb, DT = X.DT;
  const feet = f => f.rag ? f.rag[1].y - .5 : f.y;
  class Brain {
    constructor(m, f) { this.m = m; this.f = f; const r = m.sim.rand; this.r = r; this.tick = r() * .2; this.path = null; this.pathT = 0; this.throwIn = 2.5 + r() * 3; this.cook = 0; this.react = .1 + r() * .15; this.last = X.blank(); this.stuck = 0; this.px = f.x; this.pz = f.z; this.press = {}; this.strafe = r() < .5 ? 1 : -1; }
    // a tap: down for one step, then up long enough to count again
    tap(i, k) { if (!(this.press[k] > 0)) { i[k] = 1; this.press[k] = .14; } }
    nearest() { let best = null, d = 1e9; for (const g of this.m.sim.men) { if (!g.alive || !this.m.sim.foe(this.f, g) || g.held === this.f || g.safe > .5) continue; const e = Math.hypot(g.x - this.f.x, g.z - this.f.z) + Math.abs(feet(g) - this.f.y) * 1.5; if (e < d) { d = e; best = g; } } return [best, d]; }
    // Something about to blow up nearby: which way is out?
    danger() {
      const f = this.f, S = this.m.sim; let ax = 0, az = 0, worst = 0;
      for (const b of S.bombs) {
        if (b.held === f || (b.held && b.fuse > 1)) continue;
        const mine = b.type === 'mine'; if (mine ? b.armed === 0 : b.type === 'tnt') continue;
        const r = mine ? 1.4 : X.BOMBS[b.type].r + .5, dx = f.x - b.x, dz = f.z - b.z, d = Math.hypot(dx, dz); if (d > r || Math.abs(b.y - f.y) > (b.vy < -3 ? 12 : 2.5) || (!mine && b.fuse > 1.7 && b.type !== 'impact')) continue;
        const w = 1 - d / r + .1; ax += dx / (d || 1) * w; az += dz / (d || 1) * w; worst = Math.max(worst, w);
      }
      for (const g of S.men) if (g !== f && g.alive && g.curse > 0 && g.curse < 2.2) { const dx = f.x - g.x, dz = f.z - g.z, d = Math.hypot(dx, dz) || 1; if (d < 3.6) { ax += dx / d; az += dz / d; worst = 1; } }
      return worst ? [ax, az] : null;
    }
    // Turns a wish to go somewhere into a safe direction: never off an edge.
    steer(i, dx, dz) {
      const L = Math.hypot(dx, dz); if (L < 1e-3) return;
      const f = this.f, base = Math.atan2(dx, dz), S = this.m.sim, look = f.ice ? 1.3 : .75;
      for (const t of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
        const a = base + t, x = Math.sin(a), z = Math.cos(a), h = S.ground(f.x + x * look, f.z + z * look, f.y, .7), v = S.ground(f.x + x * .4 + f.vx * .14, f.z + z * .4 + f.vz * .14, f.y, .7);
        if (h !== null && h > f.y - 2.6 && v !== null) { i.mx = x; i.mz = z; return; }
      }
      const n = X.near(this.m.arena, f.x, f.z, f.y); if (n) { const d = Math.hypot(n.x - f.x, n.z - f.z) || 1; i.mx = (n.x - f.x) / d; i.mz = (n.z - f.z) / d; }
    }
    go(i, at) {
      const f = this.f; this.pathT -= DT;
      const moved = !this.goal || Math.hypot(this.goal[0] - at[0], this.goal[1] - at[1]) > .9;
      if (this.pathT <= 0 || (moved && this.pathT < .5)) { this.path = X.path(this.m.arena, [f.x, f.z, f.y], [at[0], at[1], at[2] || 0]); this.goal = at.slice(); this.pathT = .8 + this.r() * .4; this.leg = 1; }
      const P = this.path; if (!P || P.length < 2) { this.steer(i, at[0] - f.x, at[1] - f.z); return; }
      while (this.leg < P.length - 1 && Math.hypot(P[this.leg].x - f.x, P[this.leg].z - f.z) < .42 && Math.abs(P[this.leg].y - f.y) < .7) this.leg++;
      const p = P[Math.min(this.leg, P.length - 1)], end = this.leg >= P.length - 1 && Math.abs(p.y - f.y) < .6 && Math.hypot(at[0] - p.x, at[1] - p.z) < .8, tx = end ? at[0] : p.x, tz = end ? at[1] : p.z, d = Math.hypot(tx - f.x, tz - f.z);
      if (d > .08) { i.mx = (tx - f.x) / d; i.mz = (tz - f.z) / d; }
      const from = P[this.leg - 1], leap = from && Math.hypot(from.x - p.x, from.z - p.z) > .75;
      if (f.og && (p.y > f.y + .45 ? d < 1.2 : leap && Math.hypot(from.x - f.x, from.z - f.z) < .45 && Math.hypot(f.vx, f.vz) > 2)) { this.tap(i, 'jump'); if (leap) this.leap = { x: p.x, z: p.z, t: .8 }; }
      this.stuck = Math.hypot(f.x - this.px, f.z - this.pz) < .012 ? this.stuck + DT : 0; if (this.stuck > .7) { this.tap(i, 'jump'); this.pathT = 0; this.stuck = 0; }
    }
    think() {
      const f = this.f, m = this.m, S = m.sim, i = X.blank();
      for (const k in this.press) this.press[k] -= DT;
      if (!f.alive || m.result) { if (f.alive && m.result && (m.result.key === f.team || m.result.key === f.id)) { if (S.t % .8 < .06) i.jump = 1; } return i; }
      if (f.held) { if (f.held.holdT>.45 && this.r()<.08) this.tap(i, f.held.shield>0?'jump':'punch'); return i; }
      if (f.rag || f.frozen) return i;
      this.tick -= DT; if (this.tick > 0) { Object.assign(i, this.last, { punch: 0, grab: 0, bomb: 0, jump: 0 }); this.move(i, this.plan); return this.done(i); }
      this.tick = this.react; this.plan = f.team === 'foe' ? (m.game.foe ? m.game.foe(m, f) : m.key === 'football' ? m.game.think(m, f) : null) : m.game.think ? m.game.think(m, f) : null;
      [this.foe, this.foeD] = this.nearest(); this.flee = this.danger();
      this.act(i); this.move(i, this.plan); return this.done(i);
    }
    done(i) { this.guard(i); this.px = this.f.x; this.pz = this.f.z; this.last = i; return i; }
    // BombSquad's run can't turn or stop on a coin: it steers in wide arcs and skids about 0.8 m from full speed.
    // Before each step, look along where the body is really heading for as far as it would take to stop. If that
    // runs off the floor, let go of run (which steers at once again) and brake back toward safe ground.
    guard(i) {
      const f = this.f, S = this.m.sim; if (!f.og || f.rag || this.leap) return;
      const P = this.path, p = P && P[this.leg], from = P && P[this.leg - 1];
      if (p && from && Math.hypot(from.x - p.x, from.z - p.z) > .75 && Math.hypot(from.x - f.x, from.z - f.z) < 1.6) return;   // lining up a jump
      const unsafe = (dx, dz, far) => { for (let d = .45; d <= far; d += .35) { const g = S.ground(f.x + dx * d, f.z + dz * d, f.y, .7); if (g === null || g < f.y - 2.6 || g < S.killY + 1) return true; } return false; };
      const sp = Math.hypot(f.vx, f.vz), a = f.ice ? X.P.iceAccel : X.P.accel, stop = sp * sp / (2 * a) + f.gas * .8 + .5;
      const heading = sp > .5 ? [f.vx / sp, f.vz / sp] : null, run = Math.hypot(f.dx, f.dz) > .2 ? [f.dx / Math.hypot(f.dx, f.dz), f.dz / Math.hypot(f.dx, f.dz)] : null;
      if (!(heading && unsafe(heading[0], heading[1], stop)) && !(run && f.gas > .2 && unsafe(run[0], run[1], stop))) return;
      i.run = i.punch = i.grab = i.jump = 0; if (!f.hold) i.bomb = 0;
      const want = Math.hypot(i.mx, i.mz);
      if (want > .1 && !unsafe(i.mx / want, i.mz / want, 1.2)) return;
      if (heading) { i.mx = -heading[0]; i.mz = -heading[1]; }
    }
    act(i) {
      const f = this.f, S = this.m.sim, q = this.plan, foe = this.foe, D = this.foeD, turned = o => Math.abs(X.angle(f.yaw, Math.atan2(f.x - o.x, f.z - o.z))), fuse = f.kind === 'fuse';
      if (fuse) { if (foe && D < 2.6 && !(f.curse > 0)) S.apply(f, 'curse'), f.curse = 1.1; return; }
      const h = f.hold;
      if (h && h.bomb) {   // aim, cook, throw
        this.cook -= .15; const ready = h.type === 'normal' || h.type === 'ice' ? h.fuse < 1.9 : true;
        if ((foe && turned(foe) < .3 && this.cook <= 0 && ready && D > 1.6) || (h.fuse < 1.25 && isFinite(h.fuse)) || this.cook < -2.5) this.tap(i, 'bomb'); return;
      }
      if (h && h.in) { if (this.r() < .3) this.tap(i, 'grab'); return; }
      if (h && q && q.shoot && Math.abs(q.at[0] - f.x) < q.shoot && turned({ x: q.at[0], z: q.at[1] }) < .3) { this.tap(i, 'grab'); return; }
      if (h) return;
      if (q && q.hit && Math.hypot(q.hit.x - f.x, q.hit.z - f.z) < 1.25 && turned(q.hit) < .5) { this.tap(i, 'punch'); return; }
      if (q && q.take && Math.hypot(q.take.x - f.x, q.take.z - f.z) < 1.2 && turned(q.take) < 1) { this.tap(i, 'grab'); return; }
      if (!foe) return;
      const lit = S.bombs.find(b => !b.held && b.by && b.by !== f.id && b.type !== 'mine' && b.type !== 'tnt' && !b.stuck && b.fuse > 1.1 && b.fuse < 3 && Math.hypot(b.x - f.x, b.z - f.z) < 1.1);
      if (lit && !f.kind && this.r() < .35 && turned(lit) < .9) { this.tap(i, 'grab'); this.cook = 0; return; }   // straight back at them
      if (D < 1.35 && turned(foe) < .6 && Math.abs(feet(foe) - f.y) < 1.1) { if (this.r() < (f.kind === 'charger' ? .45 : f.kind ? .22 : .32)) this.tap(i, !f.kind && foe.rag && this.r() < .4 ? 'grab' : 'punch'); return; }
      this.throwIn -= .15; const thrower = !f.kind || FOES[f.kind].type;
      if (thrower && this.throwIn <= 0 && D > 2.6 && D < 9 && !(q && q.race && D > 5) && S.active(f) < S.limit(f) && Math.abs(feet(foe) - f.y) < 3) { this.throwIn = (f.kind ? 1.6 : 2.2) + this.r() * 3; this.cook = .2 + this.r() * .6; this.tap(i, 'bomb'); }
    }
    move(i, q) {
      const f = this.f, foe = this.foe && this.foe.alive ? this.foe : null; i.mx = i.mz = 0; i.run = 1;
      if (this.leap) { this.leap.t -= DT; const dx = this.leap.x - f.x, dz = this.leap.z - f.z, d = Math.hypot(dx, dz); if (this.leap.t < 0 || (f.og && this.leap.t < .7) || d < .1) this.leap = null; else { i.mx = dx / d * Math.min(1, d * 1.5); i.mz = dz / d * Math.min(1, d * 1.5); return; } }
      if (this.flee && !(q && q.path && this.r() < .5)) { this.steer(i, this.flee[0], this.flee[1]); return; }
      if (f.hold && f.hold.bomb && foe && f.hold.type !== 'mine') { const d = Math.hypot(foe.x - f.x, foe.z - f.z); if (d > 1.4) { this.steer(i, foe.x - f.x, foe.z - f.z); if (d < 4) { i.mx *= .35; i.mz *= .35; i.run = 0; } } return; }
      const chase = q && q.foe && q.foe.alive ? q.foe : foe;
      if (q && q.at) {
        const d = Math.hypot(q.at[0] - f.x, q.at[1] - f.z), level = Math.abs((q.at[2] || 0) - f.y) < 1;
        if (!q.path && !q.race && foe && this.foeD < (q.rush ? 1.7 : 3) && !(q.take && d < 2) && !q.hit) { this.close(i, foe); return; }
        if (q.path && foe && this.foeD < 1.5) { this.close(i, foe); return; }
        if (q.near && d < q.near && level) { if (foe && this.foeD < 6) this.steer(i, foe.x - f.x, foe.z - f.z); if (d > q.near * .7) this.steer(i, q.at[0] - f.x, q.at[1] - f.z); else { i.mx *= .3; i.mz *= .3; i.run = 0; } return; }
        if (q.hit) { this.steer(i, q.at[0] - f.x, q.at[1] - f.z); return; }
        this.go(i, q.at); return;
      }
      if (q && (q.run || q.dodge)) {   // keep moving, away from company and toward the middle
        const v = this.m.arena.view, a = this.m.sim.t * .8 + f.x, cx = (v[0] + v[1]) / 2, cz = (v[4] + v[5]) / 2; let x = (cx - f.x) * .12 + Math.sin(a) * .5, z = (cz - f.z) * .16 + Math.cos(a) * .5;
        if (foe && this.foeD < 5) { x += (f.x - foe.x) / this.foeD * 1.6; z += (f.z - foe.z) / this.foeD * 1.6; }
        for (const b of this.m.sim.bombs) if (b.y > f.y + 2 && Math.hypot(b.x - f.x, b.z - f.z) < 3) { x += (f.x - b.x) * .5; z += (f.z - b.z) * .5; }
        this.steer(i, x, z); if (q.dodge && !this.flee) i.run = 0; return;
      }
      if (chase) { if (this.foeD < 2.2 && Math.abs(feet(chase) - f.y) < .9) this.close(i, chase); else this.go(i, [chase.x, chase.z, feet(chase)]); }
    }
    close(i, foe) { if (this.f.og && feet(foe) - this.f.y > .35) this.tap(i, 'jump'); const f = this.f, d = this.foeD, back = f.punchCd > .1 && !f.kind && d < 1.1 ? -1 : 1; this.steer(i, (foe.x - f.x) * back + (d > 1 ? (foe.z - f.z) * .15 * this.strafe : 0), (foe.z - f.z) * back); if (back > 0 && d < .75) { i.mx *= .4; i.mz *= .4; } }
  }
  const FOES = X.FOES;
  X.Brain = Brain;
})(typeof window !== 'undefined' ? window : globalThis);
