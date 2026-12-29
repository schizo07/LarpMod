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
        this.cook -= .15; this.shot = null; const timed = h.type === 'normal' || h.type === 'ice' || h.type === 'sticky', ready = !timed || h.fuse < 1.4, late = (isFinite(h.fuse) && h.fuse < (timed ? .55 + this.react : 1.25)) || this.cook < -2.5;
        // Throw once a throw would go off on somebody. A timed bomb cooks while it would still roll past them or give
        // them time to run, down to its last moment (one more think, then a little over half a second).
        const a = foe && (late || (this.cook <= 0 && ready && D > 1.6)) ? this.pick(late) : null;
        if (a && (late || a.miss < 1.1 + (timed ? 1.9 - h.fuse : 0))) { this.tap(i, 'bomb'); if (i.bomb) this.shot = a; }
        else if (late) this.tap(i, 'bomb');
        return;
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
      if (i.bomb && this.shot && f.hold && f.hold.bomb) { const a = this.shot; i.mx = a.mx; i.mz = a.mz; this.shot = null; if (a.t) this.duck = { x: a.x, z: a.z, t: a.t + .1 }; return; }   // the throw goes where the stick points
      if (this.duck && (this.duck.t -= DT) <= 0) this.duck = null;   // then backs away from where it will go off
      if (this.duck && !this.leap && Math.hypot(this.duck.x - f.x, this.duck.z - f.z) < 3.6) { this.steer(i, f.x - this.duck.x, f.z - this.duck.z); return; }
      if (this.leap) { this.leap.t -= DT; const dx = this.leap.x - f.x, dz = this.leap.z - f.z, d = Math.hypot(dx, dz); if (this.leap.t < 0 || (f.og && this.leap.t < .7) || d < .1) this.leap = null; else { i.mx = dx / d * Math.min(1, d * 1.5); i.mz = dz / d * Math.min(1, d * 1.5); return; } }
      if (this.flee && !(q && q.path && this.r() < .5)) { this.steer(i, this.flee[0], this.flee[1]); return; }
      // A lit bomb wants throwing room: back off when they are close, close in when they are far.
      if (f.hold && f.hold.bomb && foe && f.hold.type !== 'mine') { const d = Math.hypot(foe.x - f.x, foe.z - f.z), k = d < 3 ? -.6 : d < 4.5 ? .25 : 1; this.steer(i, (foe.x - f.x) * k, (foe.z - f.z) * k); i.mx *= Math.abs(k); i.mz *= Math.abs(k); if (k < 1) i.run = 0; return; }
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
    // Where a throw with the stick at (mx, mz) goes off, and when: a copy of the bot and its bomb, alone on the same
    // arena, takes this step with the bomb button down (so Sim.release does the throw), then the bomb plays out.
    // Null if it falls off the world, or below low on its way down.
    fly(mx, mz, at, low = -1e9) {
      const f = this.f, G = this.ghost || (this.ghost = new X.Sim(this.m.arena)), b = Object.assign({}, f.hold);
      const g = Object.assign({}, f, { in: Object.assign(X.blank(), { mx, mz, bomb: 1, run: 1 }), was: X.blank(), hold: b, hits: new Set() });
      delete b.home; b.held = g; G.t = this.m.sim.t + DT; G.men = [g]; G.bombs = [b]; G.stepMan(g); G.men = []; G.events.length = 0;
      if (b.held) return null;
      // seen: when it first comes within 3 m of where they will be, which is when a bot starts running from it
      const end = Math.min(isFinite(b.fuse) ? b.fuse : 9, 3.5), out = (t, seen) => ({ x: b.x, y: b.y, z: b.z, t, seen: seen === undefined ? t : seen }); let seen;
      for (let t = DT; t < end + DT; t += DT) {
        G.stepBombs(); if (b.y < G.killY || (b.y < low && b.vy < 0)) return null;
        if (at) { const p = at(t), d = Math.hypot(b.x - p[0], b.z - p[1]); if (seen === undefined && d < 3) seen = t; }
        if (b.gone) return out(t, seen);
        if (b.stuck) return out(t + b.fuse, seen);
        if (!isFinite(b.fuse) && b.free > .3 && Math.hypot(b.vx, b.vy, b.vz) < .3) return out(Math.max(t, b.armed > 0 ? t + b.armed : t), seen);
      }
      G.events.length = 0; return out(end, seen);
    }
    // How bad a blast at r is for the thrower and its friends, where they will be by then.
    harm(r) {
      const S = this.m.sim, u = Math.min(r.t, .5), R = 2.8; let bad = 0;
      for (const g of S.men) if (g.alive && !S.foe(this.f, g)) { const e = Math.hypot(r.x - g.x - g.vx * u, r.z - g.z - g.vz * u); if (e < R && Math.abs(r.y - g.y) < 2) bad += (R - e) * 4; }
      return bad;
    }
    // The best throw at any of the three nearest foes: a cornered or knocked-down one beats a runner. With no time
    // left and nothing worth it, the bomb goes wherever it hurts the thrower least (off the world will do).
    pick(late) {
      const f = this.f, S = this.m.sim, list = S.men.filter(g => g.alive && S.foe(f, g) && g.held !== f && !(g.safe > .5)).map(g => [Math.hypot(g.x - f.x, g.z - f.z), g]).filter(e => e[0] < 11).sort((a, b) => a[0] - b[0]).slice(0, 3);
      let best = null; for (const [, g] of list) { const a = this.aim(g); if (a && (!best || a.miss < best.miss)) best = a; }
      if (best) best = best.fine();
      if (late && !(best && best.miss < 6)) for (let j = 0; j < 8; j++) {
        const mx = Math.sin(j * Math.PI / 4), mz = Math.cos(j * Math.PI / 4), r = this.fly(mx, mz), miss = 2.5 + (r ? this.harm(r) : 0);
        if (!best || miss < best.miss) best = { mx, mz, L: 1, miss, t: r ? r.t : 0, x: r ? r.x : 0, z: r ? r.z : 0 };
      }
      return best;
    }
    // The stick for a throw that goes off on foe where it will be by then, as a good player leads a runner. Tries a
    // few stick lengths, each pointed so the bomb's flat speed (thrower's drift included) heads at them, then
    // fine-tunes the best one. Keeps a little error so bots stay beatable.
    aim(foe) {
      const f = this.f, S = this.m.sim, h = f.hold, x0 = f.x - Math.sin(f.yaw) * .5, z0 = f.z - Math.cos(f.yaw) * .5, fy = feet(foe);
      const lead = h.type === 'mine' ? .2 : .55 + this.r() * .45, at = t => [foe.x + foe.vx * t * lead, foe.z + foe.vz * t * lead];
      const stuck = foe.rag || foe.frozen || foe.held || h.type === 'mine', k = .05 / (X.HEFT[h.type] || X.HEFT.normal) * X.UNIT * 50;
      const shot = (L, t0, turn) => {
        const [tx, tz] = at(t0), d = Math.hypot(tx - x0, tz - z0) || 1, ux = (tx - x0) / d, uz = (tz - z0) / d;
        // the push across the line cancels the thrower's own sideways drift
        const p = Math.max(.05, (.8 * (.6 + .4 * L) - .1) * 1.15 * k), n = Math.max(-1, Math.min(1, -(f.vz * ux - f.vx * uz) / p)), a = Math.sqrt(1 - n * n);
        let dx = a * ux - n * uz, dz = a * uz + n * ux; if (turn) { const cs = Math.cos(turn), sn = Math.sin(turn); [dx, dz] = [dx * cs + dz * sn, dz * cs - dx * sn]; }
        const r = this.fly(dx * L, dz * L, at, Math.min(fy, f.y) - 2.5); if (!r) return null;
        const [ex, ez] = at(r.t); let miss = Math.hypot(r.x - ex, r.z - ez) + Math.max(0, Math.abs(r.y - fy - .3) - .8) * 2 + Math.hypot(foe.vx, foe.vz) * r.t * .3 + (stuck ? 0 : Math.max(0, r.t - r.seen - .15) * 3);   // a runner can turn, and anybody can run from a bomb they see coming
        miss += this.harm(r);
        return { mx: dx * L, mz: dz * L, L, miss, t: r.t, x: r.x, z: r.z, turn: turn || 0, ex, ez };
      };
      const t0 = isFinite(h.fuse) && h.fuse < 3.5 ? h.fuse : 1; let best = null;
      for (const L of [.15, .4, .7, 1]) { const o = shot(L, t0); if (o && (!best || o.miss < best.miss)) best = o; }
      if (!best) return null;
      // fine-tune (only for the foe picked): lead by its own flight time, turn by the sideways error, and try a little
      // more and less
      best.fine = () => {
        const turn = best.turn + X.angle(Math.atan2(best.x - x0, best.z - z0), Math.atan2(best.ex - x0, best.ez - z0));
        for (const L of [best.L, best.L - .12, best.L + .12]) if (L > .1 && L <= 1) { const o = shot(L, best.t, turn); if (o && o.miss < best.miss) best = o; }
        const e = (this.r() - .5) * .1, g = 1 + (this.r() - .5) * .1, cs = Math.cos(e), sn = Math.sin(e), L = Math.min(1, best.L * g) / best.L;
        return Object.assign(best, { mx: (best.mx * cs + best.mz * sn) * L, mz: (best.mz * cs - best.mx * sn) * L });
      };
      return best;
    }
    close(i, foe) { if (this.f.og && feet(foe) - this.f.y > .35) this.tap(i, 'jump'); const f = this.f, d = this.foeD, back = f.punchCd > .1 && !f.kind && d < 1.1 ? -1 : 1; this.steer(i, (foe.x - f.x) * back + (d > 1 ? (foe.z - f.z) * .15 * this.strafe : 0), (foe.z - f.z) * back); if (back > 0 && d < .75) { i.mx *= .4; i.mz *= .4; } }
  }
  const FOES = X.FOES;
  X.Brain = Brain;
})(typeof window !== 'undefined' ? window : globalThis);
