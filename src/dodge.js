// Dodgeball: the courts, the host's rules, the ball physics and the drawing for one mode, kept in one file.
// Loads after modes.js (it registers itself with H.addMode) and before ui.js (which calls LM.dodge).
// Red plays at positive Z, Blue at negative Z. The line between them stops feet, never balls.
//
// Published state:  balls [[id, x, y, z, vx, vy, vz, bend, live, held, fresh], ...]
//                     live   who threw it, while it can still get somebody out, else ''
//                     held   who is carrying it, else ''
//                     fresh  1 from the opening rush until it has been carried back behind the attack line
//                   open  1 once the centre line has dropped    sd  1 in sudden death
// Player fields:    ball id in hand or 0, catch seconds left with hands out, cd seconds until they can go out again,
//                   dive / dv the same two for a dive, aim 1 while winding up, grip seconds a ball has been held,
//                   inv seconds of protection after coming back, outAt when they went out (for who returns first)
// Actions:          ['take']  ['throw', yaw, pitch, power 0-1, sideways -1..1]  ['hands']  ['dive']  ['drop']  ['aim', 0 or 1]
// Events:           ['k', victim, by, x, y, z, 'ball' or 'caught']  ['dc', catcher, thrower]  ['db', blocker, thrower, ball lost]
//                   ['dt', thrower, power]  ['rv', back in, thanks to]  ['ol'] the line dropped  ['ds'] sudden death  ['dh', player] held too long
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, H = LM.H;

  // ---------- numbers to tune ----------
  const S = {
    r: .21,                     // the ball
    speed: [15, 33],            // m/s, a flick to a full wind-up
    charge: .75,                // seconds for a full wind-up
    fly: 5.5, fall: 11,         // gravity on a thrown ball and on a loose one
    bend: 13,                   // sideways pull on a ball thrown on the run, m/s² at full speed
    bounce: .64, roll: .9, top: 8.4,
    reach: 1.8,                 // how far you can pick one up from
    hands: .42, rest: .8,       // seconds your hands are out for, and then down for
    guard: .62,                 // the same with a ball in them: that is a block
    dive: .42, diveRest: 2, diveSpeed: 10.5,
    grip: 10,                   // seconds before a held ball slips out
    attack: 3,                  // balls from the rush must go back this far before they can be thrown
    overtime: 20, sudden: 15,
    back: 1.2,                  // protection after coming back in
    score: { out: 1, caught: 2, team: 2 },
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const { ev, end, where, steer, aliveIds, rand, shuffle, r1, r2 } = H.kit;
  const side = p => p.t === 'red' ? 1 : -1;
  const ID = 0, X = 1, Y = 2, Z = 3, VX = 4, VY = 5, VZ = 6, BEND = 7, LIVE = 8, HELD = 9, FRESH = 10;
  const ballCount = n => clamp(2 + Math.ceil(n / 2), 3, 8);
  const court = () => { const b = E.world().def.bounds; return { w: b[1], l: b[3] }; };

  // The line is one thin wall in the map. Dropping it is the same for the host and every page.
  function colliders() {
    const W = E.world();
    if (!W.dodge || W.dodge.n !== W.col.length) {
      const line = W.col.find(c => c.maxz - c.minz < .1 && Math.abs(c.maxz + c.minz) < .01 && c.maxy > 4);
      W.dodge = { n: W.col.length, line, solid: W.col.filter(c => c !== line && c.maxy > .03) };
    }
    return W.dodge;
  }
  function line(open) { const c = colliders().line; if (c) c.off = !!open; }

  // ---------- the ball ----------
  // Moves one loose or flying ball. hit(speed) is called for every bounce. The host and every page run the same code.
  function fly(b, dt, hit) {
    const list = colliders().solid, steps = Math.max(1, Math.ceil(dt / .006)), h = dt / steps, r = S.r;
    for (let i = 0; i < steps; i++) {
      const live = b[LIVE] !== '', sp = Math.hypot(b[VX], b[VZ]);
      if (live && b[BEND]) { const a = b[BEND] * S.bend * h / (sp || 1), vx = b[VX], vz = b[VZ]; b[VX] -= vz * a; b[VZ] += vx * a; }
      b[VY] -= (live ? S.fly : S.fall) * h;
      b[X] += b[VX] * h; b[Y] += b[VY] * h; b[Z] += b[VZ] * h;
      if (b[Y] > S.top && b[VY] > 0) { b[Y] = S.top; b[VY] *= -S.bounce; if (hit) hit(-b[VY]); } // the roof, or the net over the court
      if (b[Y] < r) {
        b[Y] = r;
        if (b[VY] < -.9) { const v = -b[VY]; b[VY] = v * S.bounce; b[VX] *= .86; b[VZ] *= .86; if (hit) hit(v); }
        else { b[VY] = 0; const k = Math.exp(-S.roll * h); b[VX] *= k; b[VZ] *= k; if (Math.hypot(b[VX], b[VZ]) < .12) b[VX] = b[VZ] = 0; }
        b[LIVE] = '';
      }
      for (const c of list) {
        if (c.off || b[X] < c.minx - r || b[X] > c.maxx + r || b[Z] < c.minz - r || b[Z] > c.maxz + r || b[Y] < c.miny - r || b[Y] > c.maxy + r) continue;
        const px = clamp(b[X], c.minx, c.maxx), py = clamp(b[Y], c.miny, c.maxy), pz = clamp(b[Z], c.minz, c.maxz);
        let nx = b[X] - px, ny = b[Y] - py, nz = b[Z] - pz, d = Math.hypot(nx, ny, nz);
        if (d >= r) continue;
        if (d < 1e-5) { // its middle got inside: leave by the nearest side
          const out = [[c.maxx - b[X], 1, 0], [b[X] - c.minx, -1, 0], [c.maxz - b[Z], 0, 1], [b[Z] - c.minz, 0, -1]].sort((p, q) => p[0] - q[0])[0];
          nx = out[1]; ny = 0; nz = out[2]; d = -out[0];
        } else { nx /= d; ny /= d; nz /= d; }
        b[X] += nx * (r - d); b[Y] += ny * (r - d); b[Z] += nz * (r - d);
        const v = b[VX] * nx + b[VY] * ny + b[VZ] * nz;
        if (v < 0) {
          const k = (1 + (v < -1 ? S.bounce : 0)) * v; b[VX] -= k * nx; b[VY] -= k * ny; b[VZ] -= k * nz;
          if (hit && v < -1) hit(-v);
          b[LIVE] = '';
        }
      }
    }
  }
  // Where a throw starts and how fast it goes. The dotted line you aim with uses this too.
  function launch(w, yaw, pitch, power, sideways, low) {
    pitch = clamp(pitch, -1.2, 1.3);
    const v = S.speed[0] + (S.speed[1] - S.speed[0]) * clamp(power, 0, 1), c = v * Math.cos(pitch);
    return [w[0] - Math.sin(yaw) * .35, w[1] + (low ? .95 : 1.5), w[2] - Math.cos(yaw) * .35, -Math.sin(yaw) * c, v * Math.sin(pitch) + .6, -Math.cos(yaw) * c, clamp(sideways || 0, -1, 1)];
  }
  const ballOf = (hs, id) => (hs.balls || []).find(b => b[HELD] === id);
  // the nearest ball a body can pick up, or undefined. Pages use it for the prompt.
  function near(s, p, x, y, z) {
    let best, most = S.reach;
    for (const b of s.balls || []) {
      if (b[HELD] || b[LIVE] || b[Y] > y + 2) continue;
      const d = Math.hypot(b[X] - x, b[Z] - z);
      if (d < most && (s.open || b[Z] * side(p) > -.45)) { most = d; best = b; }
    }
    return best;
  }

  // ---------- rules ----------
  function letGo(hs, id, w, vx = 0, vy = 1, vz = 0) {
    const b = ballOf(hs, id), p = hs.pl[id];
    if (p) p.ball = p.aim = p.grip = 0;
    if (!b) return null;
    b[HELD] = ''; b[LIVE] = '';
    if (w) { b[X] = w[0]; b[Y] = w[1] + 1; b[Z] = w[2]; }
    b[VX] = vx; b[VY] = vy; b[VZ] = vz; b[BEND] = 0;
    return b;
  }
  function out(hs, ros, id, by, how) {
    const p = hs.pl[id], w = where(hs, ros, id) || [0, 0, 0];
    if (p.al !== 1) return;
    letGo(hs, id, w, rand(-1, 1), 2, rand(-1, 1));
    p.hp = p.al = p.catch = p.dive = p.inv = 0; p.outAt = hs._.clock;
    if (hs.pl[by]) hs.pl[by].sc += how === 'caught' ? S.score.caught : S.score.out;
    ev(hs, ['k', id, by, r1(w[0]), r1(w[1]), r1(w[2]), how]);
  }
  // A catch brings back whoever on your team has been out the longest.
  function comeBack(hs, team, by) {
    const id = Object.keys(hs.pl).filter(k => hs.pl[k].t === team && hs.pl[k].al !== 1 && hs.pl[k].on).sort((a, b) => hs.pl[a].outAt - hs.pl[b].outAt)[0];
    if (!id) return;
    const p = hs.pl[id], c = court(), x = r1(rand(-.7, .7) * c.w), z = side(p) * (c.l - 1.3), yaw = z > 0 ? 0 : Math.PI;
    Object.assign(p, { hp: 100, al: 1, ball: 0, catch: 0, cd: 0, dive: 0, dv: 0, aim: 0, grip: 0, inv: S.back });
    if (hs.bots[id]) Object.assign(hs.bots[id], { x, y: 0, z, yaw, vy: 0 });
    ev(hs, ['tp', id, x, z, 0, yaw]); ev(hs, ['rv', id, by]);
  }
  const facing = (yaw, vx, vz) => (Math.sin(yaw) * vx + Math.cos(yaw) * vz) / (Math.hypot(vx, vz) || 1); // 1: looking straight at it
  function strike(hs, ros, id, b, w) {
    const p = hs.pl[id], by = b[LIVE], yaw = hs.bots[id] ? hs.bots[id].yaw : ros.get(id)?.p?.[3] || 0;
    if (p.inv > 0) return false;
    if (p.catch > 0 && facing(yaw, b[VX], b[VZ]) > .25) {
      if (!p.ball) {
        b[LIVE] = ''; b[HELD] = id; b[FRESH] = 0; b[BEND] = 0;
        p.ball = b[ID]; p.grip = 0; p.catch = 0; p.cd = .25;
        ev(hs, ['dc', id, by]);
        if (hs.pl[by]?.al === 1) out(hs, ros, by, id, 'caught');
        comeBack(hs, p.t, id);
        return true;
      }
      // blocked with the ball in hand. A full-power throw knocks that one loose as well.
      const v = Math.hypot(b[VX], b[VZ]), hard = v > S.speed[0] + (S.speed[1] - S.speed[0]) * .82;
      b[LIVE] = ''; b[VX] *= -.42; b[VZ] *= -.42; b[VX] += rand(-2.5, 2.5); b[VY] = 4; p.cd = Math.min(p.cd, .2); p.catch = 0;
      if (hard) letGo(hs, id, w, rand(-3, 3), 3, side(p) * 2);
      ev(hs, ['db', id, by, hard ? 1 : 0]);
      return true;
    }
    const v = Math.hypot(b[VX], b[VZ]);
    b[LIVE] = ''; b[VX] *= -.3; b[VZ] *= -.3; b[VY] = 2 + v * .09; b[BEND] = 0;
    out(hs, ros, id, by, 'ball');
    return true;
  }
  function threw(hs, id, w, yaw, pitch, power, sideways, low) {
    const p = hs.pl[id], b = ballOf(hs, id);
    if (!w || !b || b[FRESH] || ![yaw, pitch, power].every(Number.isFinite)) return false;
    const q = launch(w, yaw, pitch, power, Number.isFinite(sideways) ? sideways : 0, low);
    for (let i = 0; i < 7; i++) b[X + i] = q[i];
    b[LIVE] = id; b[HELD] = '';
    p.ball = p.aim = p.grip = 0;
    ev(hs, ['dt', id, r2(clamp(power, 0, 1))]);
    return true;
  }

  const RULES = {
    rounds: hs => hs.cfg.dodge.rounds, pre: () => 4, play: hs => hs.cfg.dodge.time,
    assign(hs, ids) {
      const order = hs.order.slice(), c = court(), n = ballCount(ids.length);
      hs.open = hs.sd = 0; hs._.clock = 0; line(0);
      hs.balls = Array.from({ length: n }, (_, i) => [i + 1, r2(((i + .5) / n - .5) * (c.w * 2 - 2)), S.r, 0, 0, 0, 0, 0, '', '', 1]);
      if (order.length % 2) order.push(...order.splice(0, (hs.rd - 1) % order.length)); // the spare player changes each round
      order.forEach((id, i) => {
        const p = hs.pl[id], slot = i >> 1, count = Math.ceil((order.length - i % 2) / 2);
        p.t = i % 2 ? 'blue' : 'red'; p.hp = 100;
        p.ball = p.catch = p.cd = p.dive = p.dv = p.aim = p.grip = p.inv = p.outAt = 0;
        const x = (c.w * 2 - 2) * ((slot + .5) / count - .5), z = side(p) * (c.l - 1.3), yaw = z > 0 ? 0 : Math.PI;
        p.sp = [x, z, yaw];
        if (hs.bots[id]) Object.assign(hs.bots[id], { x, y: 0, z, yaw, vy: 0 });
      });
    },
    act(hs, id, a, ros) {
      const p = hs.pl[id];
      if (hs.ph !== 'play' || p?.al !== 1) return;
      const w = where(hs, ros, id);
      if (!w) return;
      if (a[1] === 'aim') p.aim = a[2] && p.ball ? 1 : 0;
      else if (a[1] === 'throw') threw(hs, id, w, a[2], a[3], a[4], a[5], ros.get(id)?.cr);
      else if (a[1] === 'take' && !p.ball) {
        const b = near(hs, p, w[0], w[1], w[2]);
        if (b) { b[HELD] = id; b[VX] = b[VY] = b[VZ] = b[BEND] = 0; p.ball = b[ID]; p.grip = 0; p.catch = 0; }
      } else if (a[1] === 'hands' && !(p.cd > 0)) { p.catch = p.ball ? S.guard : S.hands; p.cd = p.catch + S.rest; p.aim = 0; }
      else if (a[1] === 'dive' && !(p.dv > 0)) { p.dive = S.dive; p.dv = S.dive + S.diveRest; p.catch = 0; }
      else if (a[1] === 'drop' && p.ball) { const yaw = ros.get(id)?.p?.[3] || 0; letGo(hs, id, w, -Math.sin(yaw) * 2.5, 0, -Math.cos(yaw) * 2.5); }
    },
    tick(hs, ros, dt) {
      line(hs.open);
      if (hs.ph !== 'play') { if (hs.ph === 'end') for (const b of hs.balls || []) if (!b[HELD]) { b[LIVE] = ''; fly(b, Math.min(dt, .1)); } return; }
      hs._.clock = (hs._.clock || 0) + dt;
      if (!hs.open && (hs.rem <= S.overtime || hs.sd)) { hs.open = 1; line(1); ev(hs, ['ol']); }
      const ids = aliveIds(hs);
      for (const id of ids) {
        const p = hs.pl[id], w = where(hs, ros, id);
        for (const k of ['catch', 'cd', 'dive', 'dv', 'inv']) if (p[k] > 0) p[k] = r2(Math.max(0, p[k] - dt));
        const b = p.ball ? ballOf(hs, id) : null;
        if (!b) { p.ball = 0; continue; }
        if (w) { b[X] = w[0]; b[Y] = w[1] + 1; b[Z] = w[2]; if (b[FRESH] && Math.abs(w[2]) > S.attack) b[FRESH] = 0; }
        // Nobody sits on a ball: after ten seconds it slips out and rolls to the other side.
        if ((p.grip += dt) > S.grip) { ev(hs, ['dh', id]); letGo(hs, id, w, rand(-1, 1), 1.5, -side(p) * 7); }
      }
      for (const b of hs.balls) {
        if (b[HELD]) { if (hs.pl[b[HELD]]?.al !== 1) letGo(hs, b[HELD]); continue; }
        if (b[LIVE] && !hs.pl[b[LIVE]]) b[LIVE] = '';
        const parts = Math.max(1, Math.ceil(dt / .012));
        for (let i = 0; i < parts && !b[HELD]; i++) {
          fly(b, dt / parts);
          const owner = b[LIVE] && hs.pl[b[LIVE]];
          for (const id of ids) {
            const p = hs.pl[id], w = p.al === 1 && where(hs, ros, id);
            if (!w) continue;
            const dx = b[X] - w[0], dz = b[Z] - w[2], d = Math.hypot(dx, dz), low = ros.get(id)?.cr || p.dive > 0;
            if (d > .36 + S.r || b[Y] < w[1] - S.r || b[Y] > w[1] + (low ? 1.12 : 1.78) + S.r * .8) continue;
            if (owner) { if (p.t !== owner.t && strike(hs, ros, id, b, w)) break; continue; }
            // feet knock loose balls about
            if (b[Y] < w[1] + .6 && Math.hypot(b[VX], b[VZ]) < 3) { b[VX] += dx / (d || 1) * 20 * dt; b[VZ] += dz / (d || 1) * 20 * dt; }
          }
        }
        if (b[Y] < -3 || b[Y] > 30 || !Number.isFinite(b[X])) { b[X] = b[Z] = 0; b[Y] = 2; b[VX] = b[VY] = b[VZ] = 0; b[LIVE] = ''; } // never lose one
      }
    },
    check(hs) {
      const ids = aliveIds(hs), red = ids.filter(id => hs.pl[id].t === 'red').length, blue = ids.length - red;
      if (red && blue && hs.rem > 0) return;
      if (red && blue && red === blue && !hs.sd) { hs.sd = 1; hs.rem = S.sudden; ev(hs, ['ds']); return; }
      const win = red === blue ? 'draw' : red > blue ? 'red' : 'blue';
      for (const p of Object.values(hs.pl)) if (p.t === win && p.on) p.sc += S.score.team;
      end(hs, win);
    },
    bots(hs, ros, dt) {
      if (hs.ph !== 'play') return;
      const c = court(), claimed = new Set();
      for (const id in hs.bots) {
        const p = hs.pl[id], b = hs.bots[id], ai = hs._.ai[id] ||= {};
        if (p?.al !== 1) continue;
        const s = side(p), run = p.dive > 0 ? S.diveSpeed : 6.9;
        ai.skill ??= rand(.25, .75);
        // a throw on its way here: catch it, get out of its way, or fail to notice
        for (const q of hs.balls) {
          if (!q[LIVE] || hs.pl[q[LIVE]]?.t === p.t || ai.saw === q[ID] + q[LIVE] + Math.round(q[VX])) continue;
          const v2 = q[VX] ** 2 + q[VZ] ** 2, t = ((b.x - q[X]) * q[VX] + (b.z - q[Z]) * q[VZ]) / v2;
          if (t < 0 || t > .34) continue;
          const mx = q[X] + q[VX] * t - b.x, mz = q[Z] + q[VZ] * t - b.z;
          if (Math.hypot(mx, mz) > .9) continue;
          ai.saw = q[ID] + q[LIVE] + Math.round(q[VX]);
          const roll = Math.random(), look = () => { b.yaw = Math.atan2(q[VX], q[VZ]); };
          if (roll < ai.skill * .45) { look(); ai.eyes = .5; RULES.act(hs, id, [0, 'hands'], ros); }
          else if (roll < .3 + ai.skill * .75) { ai.dodge = [-q[VZ] / Math.sqrt(v2), q[VX] / Math.sqrt(v2)]; if (mx * ai.dodge[0] + mz * ai.dodge[1] > 0) ai.dodge = ai.dodge.map(v => -v); ai.duck = .45; if (Math.random() < .6) RULES.act(hs, id, [0, 'dive'], ros); }
        }
        if (ai.duck > 0) { ai.duck -= dt; E.move(b, ai.dodge[0] * run, ai.dodge[1] * run, dt, .35, 1.8); continue; }
        if (ai.eyes > 0) { ai.eyes -= dt; E.move(b, 0, 0, dt, .35, 1.8); continue; }
        const held = p.ball ? ballOf(hs, id) : null, home = z => hs.open ? z : s * Math.max(.6, z * s);
        if (!held) {
          ai.fire = 0; ai.wind = 0;
          let best = null, score = 1e9;
          for (const q of hs.balls) {
            if (q[HELD] || q[LIVE] || claimed.has(q[ID]) || (!hs.open && q[Z] * s < -.3)) continue;
            const d = Math.hypot(q[X] - b.x, q[Z] - b.z); if (d < score) { score = d; best = q; }
          }
          if (best) {
            claimed.add(best[ID]);
            steer(b, ai, best[X], home(best[Z]), run, dt);
            if (score < S.reach - .3 && (ai.grab = (ai.grab ?? rand(.05, .3)) - dt) <= 0) { RULES.act(hs, id, [0, 'take'], ros); ai.grab = undefined; ai.move = 0; }
            continue;
          }
          // nothing to pick up: keep moving near the back, watching them
          ai.move = (ai.move || 0) - dt;
          if (ai.move <= 0) { ai.x = rand(-.85, .85) * c.w; ai.z = s * rand(.45, .9) * c.l; ai.move = rand(.4, 1.1); }
          steer(b, ai, ai.x, ai.z, 5.2, dt, true); b.yaw = s > 0 ? 0 : Math.PI;
          continue;
        }
        if (held[FRESH]) { steer(b, ai, b.x, s * (S.attack + .8), run, dt, true); ai.fire = rand(.2, 1); continue; }
        ai.move = (ai.move || 0) - dt;
        if (ai.move <= 0) { ai.x = rand(-.85, .85) * c.w; ai.z = s * rand(.9, c.l * .6); ai.move = rand(.5, 1.3); }
        steer(b, ai, ai.x, ai.z, p.aim ? 4 : 5.4, dt, true);
        const foe = ai.foe && hs.pl[ai.foe]?.al === 1 ? ai.foe : (ai.foe = shuffle(aliveIds(hs).filter(k => hs.pl[k].t !== p.t))[0]);
        const f = foe && where(hs, ros, foe);
        if (!f) continue;
        if (ai.last === foe) { const k = Math.min(1, dt * 7); ai.vx = (ai.vx || 0) * (1 - k) + (f[0] - ai.fx) / dt * k; ai.vz = (ai.vz || 0) * (1 - k) + (f[2] - ai.fz) / dt * k; } else ai.vx = ai.vz = 0;
        ai.last = foe; ai.fx = f[0]; ai.fz = f[2];
        b.yaw = Math.atan2(b.x - f[0], b.z - f[2]);
        if ((ai.fire = (ai.fire || 0) - dt) > 0) continue;
        if (!p.aim) { p.aim = 1; ai.power = rand(.35, 1); ai.wind = ai.power * S.charge; }
        if ((ai.wind -= dt) > 0) continue;
        const v = S.speed[0] + (S.speed[1] - S.speed[0]) * ai.power, d = Math.hypot(f[0] - b.x, f[2] - b.z), t = d / v, err = (1.25 - ai.skill) * .17;
        const ax = f[0] + clamp(ai.vx, -7, 7) * t * .8 - b.x, az = f[2] + clamp(ai.vz, -7, 7) * t * .8 - b.z;
        const pitch = Math.atan2(f[1] + 1.05 - b.y - 1.5 + S.fly * t * t / 2 - .6 * t, d) + rand(-err, err) * .5;
        threw(hs, id, [b.x, b.y, b.z], Math.atan2(-ax, -az) + rand(-err, err), pitch, ai.power, rand(-.25, .25), false);
        ai.fire = rand(.5, 1.8); ai.foe = '';
      }
    },
    pub(hs, o) { if (hs.balls) o.balls = hs.balls.map(b => b.map((v, i) => typeof v === 'number' && i ? r2(v) : v)); },
  };
  H.addMode('dodge', { name: 'Dodgeball', map: 'gym', min: 2 }, { rounds: 6, time: 90 }, RULES);

  // ---------- the courts ----------
  // Shared shell: a floor, the line, and nets that keep the balls in. w and l are half the width and length.
  function shell(w, l, floor, kind, rail, wall = 1.1) {
    const boxes = [], spawns = [], box = (x, y, z, a, h, d, c, flag = 1, k = kind) => boxes.push([x, y, z, a, h, d, c, flag, k]);
    box(0, -.25, 0, w * 2, .25, l * 2, floor, 0);
    box(0, 0, 0, w * 2, 9, .08, 0, 2);
    for (const s of [-1, 1]) {
      box(0, 0, s * (l + .15), w * 2 + .6, wall, .3, rail, 0); box(0, wall, s * (l + .15), w * 2 + .6, 9 - wall, .3, 0, 2);
      box(s * (w + .15), 0, 0, .3, wall, l * 2, rail, 0); box(s * (w + .15), wall, 0, .3, 9 - wall, l * 2, 0, 2);
      for (let i = 0; i < 8; i++) spawns.push([r1((i - 3.5) * (w * 2 - 2) / 8), s * (l - 1.3)]);
    }
    const mark = (x, z, a, d, c, y = .004) => box(x, y, z, a, .01, d, c, 1, 'paint');
    return { boxes, spawns, box, mark, w, l };
  }
  function gym() {
    const K = shell(9, 13.5, 0xd79a55, 'wood', 0x7d3f35), { box, mark, w, l } = K, white = 0xf7f1e2;
    for (const s of [-1, 1]) {
      const c = s > 0 ? 0xd4443c : 0x2b6fc4;
      mark(0, s * S.attack, w * 2, .09, white, .012); mark(0, s * (l - 2.4), w * 2, .09, c, .012); mark(0, s * (l - 1.2), w * 2 - .6, 2.2, c);
      mark(s * (w - .35), 0, .09, l * 2, white, .022);
      // two vaulting boxes a side: jump on them, duck behind them, bounce a ball off them
      for (const x of [-4.6, 4.6]) { const z = s * 7.6; box(x, 0, z, 1.9, 1.05, .8, 0xc98a4b, 0, 'wood'); }
      K.mats = (K.mats || []).concat([[-4.6, s * 7.6], [4.6, s * 7.6]]);
    }
    mark(0, 0, w * 2, .16, 0xf2c13c, .03);
    return { title: 'Gymnasium', boxes: K.boxes, spawns: K.spawns, props: [], bounds: [-w, w, -l, l], mats: K.mats,
      theme: { bg: 0xe9dcc4, sky: [0xb9d6e6, 0xefe4cc, 0xd8c7a6], fog: [0xeadfc8, 40, 110], hemi: [0xfff6e4, 0xa98b66, 1.05], sun: [0xfff0cc, .7, [9, 18, 5]], floor: 'wood' } };
  }
  function rooftop() {
    const K = shell(8.5, 12, 0x4c6a62, 'concrete', 0x5a4a48), { box, mark, w, l } = K, white = 0xf4ead2;
    for (const s of [-1, 1]) {
      const c = s > 0 ? 0xd4443c : 0x2b6fc4;
      mark(0, s * (l / 2 + .6), w * 2 - 1, l - 2.2, s > 0 ? 0x9c4a42 : 0x39689a); mark(0, s * S.attack, w * 2 - 1, .09, white, .018); mark(0, s * (l - .5), w * 2 - 1, .09, white, .018);
      for (const x of [-1, 1]) mark(x * (w - .5), s * l / 2, .09, l, white, .024);
      // air conditioners: tall cover in the corners of each half, a low vent in the middle
      for (const x of [-1, 1]) box(x * (w - 1.9), 0, s * 6.2, 1.7, 1.5, 1.3, 0xa9b0ad, 0, 'metal');
      box(0, 0, s * 8.2, 2.6, .8, .9, 0x8c9693, 0, 'metal');
    }
    mark(0, 0, w * 2 - 1, .16, 0xf2c13c, .032);
    return { title: 'Rooftop Court', pit: [-34, 0x4a4656], boxes: K.boxes, spawns: K.spawns, props: [], bounds: [-w, w, -l, l],
      theme: { bg: 0xf0a872, sky: [0x3d5f9a, 0xf6b27a, 0x6a5470], fog: [0xe6a47c, 45, 190], hemi: [0xffe2c4, 0x5c5570, .95], sun: [0xffb36b, .95, [-16, 12, 8]], floor: 'concrete' } };
  }
  Object.assign(LM.MAPS, { gym, rooftop });
  Object.assign(LM.MAP_TITLES, { gym: 'Gymnasium', rooftop: 'Rooftop Court' });
  LM.MAP_MODES.dodge = ['gym', 'rooftop', 'bakery'];

  const T = window.THREE;
  const F = { X, Y, Z, VX, VY, VZ, LIVE, HELD, FRESH, ID };
  let diveEnds = 0;   // your own dive, timed on your page: the host's copy of it arrives late
  LM.dodge = { S, F, fly, launch, near, line, ballOf,
    speed: (me, run) => me && (me.dive > 0 || diveEnds && me.al === 1 && Date.now() < diveEnds) ? S.diveSpeed : 5.2 * (run ? 1.35 : 1) * (me && me.aim ? .8 : 1) };
  if (!T.InstancedMesh) return; // the rules tests run without a renderer

  // ---------- drawing ----------
  const RED = 0xff5a48, BLUE = 0x3fa2ff, balls = new Map();
  let V = null, G0 = { charge: 0, t0: 0, grabbed: 0 };
  const css = `#dgcue{position:absolute;left:50%;top:50%;width:92px;height:92px;margin:-46px;border-radius:50%;border:6px solid var(--c-butter,#ffd23f);opacity:0;pointer-events:none}
    #dgpow{position:absolute;left:50%;top:calc(50% + 34px);width:124px;height:13px;margin-left:-62px;border:3px solid #241a18;border-radius:5px 3px 6px 3px/3px 6px 3px 5px;background:#231f21c0;pointer-events:none;display:none}#dgpow i{display:block;height:100%;width:0;background:#ffd23f}`;
  // one playground ball: pebbled rubber, a moulded ring and a star
  function skin(color) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), hex = '#' + color.toString(16).padStart(6, '0');
    g.fillStyle = hex; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.09)' : 'rgba(60,0,0,.13)'; g.fillRect(i * 73 % 256, i * 37 % 128, 2, 2); }
    g.strokeStyle = 'rgba(70,14,14,.55)'; g.lineWidth = 3; for (const y of [44, 84]) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    g.fillStyle = '#fff3d6';
    for (const x of [64, 192]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 6.5 : 15; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); }
    const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  function build() {
    const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    const hud = document.getElementById('hud') || document.body, el = id => { const d = document.createElement('div'); d.id = id; hud.appendChild(d); return d; };
    const geo = new T.SphereGeometry(1, 22, 15), mats = [0xd8402f, 0xd8402f, 0xd8402f].map(c => new T.MeshPhongMaterial({ map: skin(c), shininess: 24, specular: 0x553333 }));
    const sh = document.createElement('canvas'); sh.width = sh.height = 64; { const g = sh.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(20,10,20,.62)'); q.addColorStop(1, 'rgba(20,10,20,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
    const shade = new T.MeshBasicMaterial({ map: new T.CanvasTexture(sh), transparent: true, depthWrite: false }), disc = new T.PlaneGeometry(1, 1); disc.rotateX(-Math.PI / 2);
    const ring = new T.RingGeometry(.3, .38, 28); ring.rotateX(-Math.PI / 2);
    V = { geo, mat: mats[0], shade, disc, ring, cue: el('dgcue'), pow: el('dgpow'), dots: new T.InstancedMesh(new T.SphereGeometry(.045, 7, 5), new T.MeshBasicMaterial({ color: 0xfff1c9, transparent: true, opacity: .85 }), 18), pick: new T.Mesh(ring, new T.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .8, depthWrite: false })) };
    V.pow.innerHTML = '<i></i>'; V.dots.frustumCulled = false; V.dots.visible = V.pick.visible = false; E.scene.add(V.dots, V.pick);
  }
  const ball = r => { const m = new T.Mesh(V.geo, V.mat); m.scale.setScalar(r); m.castShadow = true; return m; };
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _a = new T.Vector3();
  function clear() { for (const o of balls.values()) { E.scene.remove(o.mesh); E.scene.remove(o.shade); } balls.clear(); if (V) { V.dots.visible = V.pick.visible = false; V.cue.style.opacity = 0; V.pow.style.display = 'none'; } }

  // c: {s, me, m, dt, id, snd, age, charge, touch}
  function frame(c) {
    const { s, me, m, dt, id, snd } = c;
    if (!s || s.mode !== 'dodge' || !Array.isArray(s.balls) || !E.world()) { if (balls.size) clear(); return; }
    if (!V) build();
    line(s.open);
    const seen = new Set(), mine = me && me.al === 1;
    let soon = 9;
    for (const q of s.balls) {
      seen.add(q[ID]);
      let o = balls.get(q[ID]);
      if (!o) { o = { mesh: ball(S.r), shade: new T.Mesh(V.disc, V.shade), b: q.slice(), ex: 0, ey: 0, ez: 0, sq: 0, tr: 0 }; E.scene.add(o.mesh, o.shade); balls.set(q[ID], o); }
      if (o.from !== q) { // a new snapshot: carry on from it, and smooth away whatever it disagrees about
        const was = [o.b[X], o.b[Y], o.b[Z]], jump = o.b[HELD] !== q[HELD] || (o.b[LIVE] !== q[LIVE] && q[LIVE]);
        o.from = q; o.b = q.slice(); if (!q[HELD] && s.ph !== 'pre') fly(o.b, clamp(c.age || 0, 0, .12));
        o.ex = jump ? 0 : was[0] - o.b[X]; o.ey = jump ? 0 : was[1] - o.b[Y]; o.ez = jump ? 0 : was[2] - o.b[Z];
        if (Math.hypot(o.ex, o.ey, o.ez) > 3) o.ex = o.ey = o.ez = 0;
      } else if (!q[HELD] && s.ph !== 'pre') fly(o.b, Math.min(dt, .1), v => { if (v > 1.6) { o.sq = Math.min(.34, v * .03); snd.at('dg_ball', o.b[X], o.b[Y], o.b[Z], clamp(v / 12, .12, 1), 'dg' + q[ID]); } });
      const k = Math.exp(-dt * 14); o.ex *= k; o.ey *= k; o.ez *= k; o.sq *= Math.exp(-dt * 11);
      const held = !!q[HELD], b = o.b, x = b[X] + o.ex, y = b[Y] + o.ey, z = b[Z] + o.ez, v = Math.hypot(b[VX], b[VZ]);
      o.mesh.visible = o.shade.visible = !held;
      if (held) continue;
      o.mesh.position.set(x, y - o.sq * S.r * .5, z); o.mesh.scale.set(S.r * (1 + o.sq * .5), S.r * (1 - o.sq), S.r * (1 + o.sq * .5));
      if (v > .05) { _a.set(b[VZ] / v, 0, -b[VX] / v); o.mesh.quaternion.premultiply(_q.setFromAxisAngle(_a, v / S.r * dt * (b[LIVE] ? .35 : 1))); }
      const lift = clamp(1 - y / 5, .15, 1); o.shade.position.set(x, .03 + q[ID] * .0006, z); o.shade.scale.setScalar(S.r * (2.3 + y * .5)); o.shade.material.opacity = 1; o.shade.scale.multiplyScalar(.7 + .3 * lift);
      if (b[LIVE]) {
        const team = s.pl[b[LIVE]]?.t;
        if ((o.tr -= dt) <= 0) { o.tr = .016; E.effects.puff([x, y, z], [0, 0, 0], S.r * 1.7, .2, team === 'red' ? RED : BLUE, .42, { drag: 0 }); }
        if (mine && team !== me.t) { // how long until it gets here, if it is coming here at all
          const t = ((m.x - x) * b[VX] + (m.z - z) * b[VZ]) / (v * v || 1);
          if (t > 0 && t < soon && Math.hypot(x + b[VX] * t - m.x, z + b[VZ] * t - m.z) < 1.1) soon = t;
        }
      }
    }
    for (const [k, o] of balls) if (!seen.has(k)) { E.scene.remove(o.mesh); E.scene.remove(o.shade); balls.delete(k); }
    // a ring closes on the crosshair as a throw comes in: put your hands out when it is small
    const cue = mine && soon < .7; V.cue.style.opacity = cue ? clamp(1.2 - soon, .3, 1) : 0;
    if (cue) { V.cue.style.transform = `scale(${(.55 + soon * 2.6).toFixed(3)})`; V.cue.style.borderColor = soon < S.hands ? '#7dffa6' : '#ffd23f'; }
    // the ball you would pick up
    const p = mine && !me.ball && s.ph === 'play' ? near(s, me, m.x, m.y, m.z) : null, po = p && balls.get(p[ID]);
    V.pick.visible = !!po; if (po) { V.pick.position.set(po.mesh.position.x, .05, po.mesh.position.z); V.pick.scale.setScalar(1 + .12 * Math.sin(performance.now() / 110)); }
    // dotted line while winding up
    const aim = mine && me.ball && c.charge > 0; V.dots.visible = aim; V.pow.style.display = aim ? 'block' : 'none';
    if (aim) {
      V.pow.firstChild.style.width = Math.round(c.charge * 100) + '%'; V.pow.firstChild.style.background = c.charge >= 1 ? '#ff5a48' : '#ffd23f';
      const q = [0, ...launch([m.x, m.y, m.z], m.yaw, m.pitch, c.charge, sideways(m), m.crouch), id, '', 0]; let n = 0;
      for (let i = 0; i < 18; i++) { const live = q[LIVE]; if (live) fly(q, .03); const k = live ? 1 - i / 26 : 0; if (live) n++; _m.makeScale(k, k, k); _m.setPosition(q[X], q[Y], q[Z]); V.dots.setMatrixAt(i, _m); }
      V.dots.instanceMatrix.needsUpdate = true;
    }
  }
  // how fast you are moving across your own view, -1 (left) to 1 (right): this is what bends a throw
  const sideways = m => clamp(((m.hvx || 0) * Math.cos(m.yaw) - (m.hvz || 0) * Math.sin(m.yaw)) / 7, -1, 1);

  // c: {IN, m, me, s, G, pushAct, toastNo, snd, send}
  function input(c) {
    const { IN, m, me, s, G, pushAct, toastNo, snd, send } = c, touch = IN.touch, E1 = IN.edge, b = me.ball && ballOf(s, c.id);
    const act = a => { pushAct(a); send(); };
    if (E1.q || (touch && E1.b)) {
      if (me.dv > 0) { if (me.dv < S.diveRest - .2) toastNo('Still getting your breath back'); }
      else if (Math.hypot(m.hvx || 0, m.hvz || 0) < 1) toastNo('Dive while you are moving');
      else { act(['dive']); diveEnds = Date.now() + S.dive * 1000; me.dive = S.dive; me.dv = S.dive + S.diveRest; snd.play('dash', .8); }
    }
    const take = E1.e || (IN.keys.KeyE && !me.ball) || (touch && E1.c && !me.ball);
    if (take && !me.ball) {
      if (near(s, me, m.x, m.y, m.z)) { if (m.useCd <= 0) { m.useCd = .2; act(['take']); snd.play('pick'); } }
      else if (E1.e || (touch && E1.c)) toastNo('No ball in reach');
      G.charge = 0; return;
    }
    // right click: hands out. Without a ball, so does left click.
    const hands = touch ? (me.ball ? E1.c : E1.a || E1.throwBomb) : E1.alt || (!me.ball && E1.a && !E1.e);
    if (hands) {
      if (!(me.cd > 0)) { act(['hands']); me.catch = me.ball ? S.guard : S.hands; me.cd = me.catch + S.rest; G.charge = 0; snd.play('swing', .45); }
      return;
    }
    if (E1.b && !E1.alt && !touch && me.ball) { act(['drop']); G.charge = 0; return; }
    if (!me.ball) { G.charge = 0; return; }
    if (IN.fire) {
      if (b && b[FRESH]) { if (E1.a || E1.throwBomb) toastNo('Take it back behind your line first'); return; }
      if (!G.charge) { if (!(E1.a || E1.throwBomb) || E1.e) return; G0.t0 = performance.now(); act(['aim', 1]); }
      G.charge = clamp((performance.now() - G0.t0) / 1000 / S.charge, .001, 1);
    } else if (G.charge > 0) {
      act(['throw', +m.yaw.toFixed(4), +m.pitch.toFixed(4), +G.charge.toFixed(2), +sideways(m).toFixed(2)]);
      m.swing = 1; snd.play('dg_throw', .6 + .5 * G.charge); G.charge = 0; G.shake = Math.max(G.shake || 0, .08);
    }
  }

  // first person: the ball in your hands, wound up, held out to block, or empty hands out to catch
  let mineBall = null; const hp = { k: 0, a: 0 };
  function hand(vm, s, me, m, swX, swY, fists, charge, dt) {
    if (mineBall) mineBall.visible = false;
    if (!s || s.mode !== 'dodge' || !me || me.al !== 1 || !V) return;
    if (!mineBall) { mineBall = ball(.096); mineBall.castShadow = false; vm.add(mineBall); }
    hp.k += ((me.catch > 0 ? 1 : 0) - hp.k) * Math.min(1, dt * 22); hp.a += ((charge > 0 ? .35 + charge * .65 : 0) - hp.a) * Math.min(1, dt * 14);
    const { k, a } = hp, shake = charge >= 1 ? Math.sin(performance.now() / 17) * .004 : 0;
    if (me.ball && m.swing <= 0) {
      mineBall.visible = true;
      mineBall.position.set((.23 + swX + .13 * a) * (1 - k) + shake, (-.235 + swY + .2 * a) * (1 - k) - .05 * k, -.5 + .06 * a - .06 * k); mineBall.rotation.set(-a * 1.4, .5, .2);
      const x = mineBall.position.x, y = mineBall.position.y, z = mineBall.position.z;
      fists[1].visible = true; fists[1].position.set(x + .085, y - .045, z + .05); fists[1].rotation.set(.3, -.5, .6);
      fists[0].visible = true; fists[0].position.set(x - .1 - .1 * a * (1 - k), y - .04 - .12 * a * (1 - k), z + .04 - .1 * a * (1 - k)); fists[0].rotation.set(.3, .5, -.6);
    } else if (k > .04 && !me.ball) for (const i of [0, 1]) {
      const q = i ? 1 : -1; fists[i].visible = true; fists[i].position.set(q * (.34 - .16 * k), -.42 + .26 * k, -.5 - .12 * k); fists[i].rotation.set(.3, q * -.35, q * .5);
    }
  }
  // other people
  function pose(v, pl, dt) {
    const u = v.char.userData, to = (k, want, s) => (u[k] = (u[k] || 0) + (want - (u[k] || 0)) * Math.min(1, dt * s)), mix = (x, y, k) => x + (y - x) * k;
    const a = to('dgAim', pl.aim && pl.ball ? 1 : 0, 9), c = to('dgCatch', pl.catch > 0 ? 1 : 0, 20), h = to('dgHold', pl.ball ? 1 : 0, 12), d = to('dgDive', pl.dive > 0 ? 1 : 0, 16);
    if (!v.dgBall && V) { v.dgBall = ball(S.r); (u.handR || u.armR).add(v.dgBall); v.dgBall.position.set(0, -.36, -.17); }
    if (v.dgBall) v.dgBall.visible = !!pl.ball;
    if (v.swing > 0) return;
    const p = v.cur.pitch || 0;
    if (h > .01) { // carried in front in both hands
      u.armR.rotation.set(mix(u.armR.rotation.x, .75, h), 0, mix(u.armR.rotation.z, -.12, h)); u.elbR.rotation.x = mix(u.elbR.rotation.x, .75, h);
      u.armL.rotation.set(mix(u.armL.rotation.x, .85, h), 0, mix(u.armL.rotation.z, .42, h)); u.elbL.rotation.x = mix(u.elbL.rotation.x, .9, h);
    }
    if (a > .01) {
      u.waist.rotation.y = mix(u.waist.rotation.y, -.75, a); u.waist.rotation.x = mix(u.waist.rotation.x, .16 + p * .3, a);
      u.armR.rotation.set(mix(u.armR.rotation.x, 2.35 + p * .4, a), 0, mix(u.armR.rotation.z, .75, a)); u.elbR.rotation.x = mix(u.elbR.rotation.x, 1.15, a);
      u.armL.rotation.set(mix(u.armL.rotation.x, 1.5 + p, a), 0, mix(u.armL.rotation.z, -.6, a)); u.elbL.rotation.x = mix(u.elbL.rotation.x, .08, a);
      u.neck.rotation.y = mix(u.neck.rotation.y, .7, a);
    }
    if (c > .01) {
      for (const [arm, el, q] of [[u.armR, u.elbR, -1], [u.armL, u.elbL, 1]]) { arm.rotation.set(mix(arm.rotation.x, 1.45, c), 0, mix(arm.rotation.z, q * .22, c)); el.rotation.x = mix(el.rotation.x, .35, c); }
      u.waist.rotation.x = mix(u.waist.rotation.x, -.22, c);
    }
    if (d > .01) { u.waist.rotation.x = mix(u.waist.rotation.x, -1.05, d); u.armR.rotation.x = mix(u.armR.rotation.x, 2.7, d); u.armL.rotation.x = mix(u.armL.rotation.x, 2.7, d); u.neck.rotation.x = mix(u.neck.rotation.x, .7, d); }
  }

  // returns true when the event was one of this mode's
  function event(e, c) {
    const k = e[1], { id, name, at, say, toast, snd, feed } = c, pos = at(e[2]);
    if (k === 'dt') { if (e[2] !== id && pos) snd.at('dg_throw', pos[0], pos[1] + 1.4, pos[2], .7 + .4 * e[3], 'dt' + e[2]); }
    else if (k === 'dc') {
      if (pos) { snd.at('dg_catch', pos[0], pos[1] + 1.3, pos[2], 1, 'dc' + e[2]); E.effects.puff([pos[0], pos[1] + 1.3, pos[2]], [0, .6, 0], .7, .35, 0xffffff, .6); }
      feed(name(e[2]) + ' caught ' + name(e[3]) + "'s throw"); snd.play('dg_cheer', .8);
      if (e[2] === id) say('Caught!', name(e[3]) + ' is out', 1800);
    } else if (k === 'db') {
      if (pos) { snd.at('dg_block', pos[0], pos[1] + 1.3, pos[2], 1, 'db' + e[2]); E.effects.sparks([pos[0], pos[1] + 1.3, pos[2]], 6, 2.5); }
      if (e[2] === id) toast(e[4] ? 'Blocked, but it knocked your ball loose' : 'Blocked');
    } else if (k === 'rv') {
      E.ragdolls.remove(e[2]); if (pos) E.fx('poof', [pos[0], .5, pos[2]]);
      feed(name(e[2]) + ' is back in');
      if (e[2] === id) { say("You're back in!", name(e[3]) + ' caught one for you', 2200); snd.play('dg_back'); }
    } else if (k === 'ol') { say('The line is down!', 'Everyone can go anywhere', 2600); snd.play('dg_line'); }
    else if (k === 'ds') { say('Sudden death', 'Next team ahead wins', 2400); snd.play('dg_whistle'); }
    else if (k === 'dh') { if (e[2] === id) toast('You held it too long. It slipped out'); }
    else return false;
    return true;
  }
  const count = (s, t) => Object.values(s.pl).filter(p => p.al === 1 && p.t === t).length;
  Object.assign(LM.dodge, { frame, input, hand, pose, event, clear, skin, RED, BLUE,
    top: s => `<span style="color:#ff786a">Red ${count(s, 'red')}</span><span style="color:#65caff">Blue ${count(s, 'blue')}</span>` + (s.open ? `<span style="color:#ffd23f">${s.sd ? 'Sudden death' : 'Line is down'}</span>` : ''),
    stats(me, s, id) {
      const b = me.ball && ballOf(s, id), left = Math.ceil(S.grip - (me.grip || 0));
      return `<div class="stat">${me.t === 'red' ? 'Red' : 'Blue'} team · ${me.ball ? 'Ball in hand' : 'Empty hands'}</div><div class="stat" style="font-size:13px">` +
        (b && b[FRESH] ? 'Take it back behind your line' : me.ball ? (left <= 4 ? 'Throw it! ' + left : 'Hold click to wind up') : me.cd > 0 && !(me.catch > 0) ? 'Hands down…' : 'Right click to catch') + '</div>';
    },
    hint(me, s, m, touch) { return me.ball || s.ph !== 'play' ? '' : near(s, me, m.x, m.y, m.z) ? (touch ? 'Tap Grab' : 'E · Grab the ball') : ''; },
    buttons: (me, charge) => me.ball ? [charge > 0 ? 'Release' : 'Hold Throw', 'Dive', 'Block'] : ['Catch', 'Dive', 'Grab'],
  });
})();
