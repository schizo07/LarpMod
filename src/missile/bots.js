// Missile Mania bots: pick a rival, a route and one of the preset designs that can fly it (and that they can pay
// for: missiles come out of the same credits as upgrades), steer it in low over the ground by pointing the nose the
// way a player's camera would, man the flak cannon when they are not flying and buy upgrades for their bunker in the
// build phases. They make the same inputs a player does, are always ready when a build phase can end, and their
// launches and purchases go through the same checks and the same wallet as everyone's (Game.launch, Game.buy).
(function (root) {
  'use strict';
  const X = root.LM.Missile, clamp = X.clamp, wrap = X.wrap, hyp = Math.hypot;
  const designs = g => (g.quick ? X.QUICK.picks : X.PRESETS).map(p => X.design(p.code)).filter(Boolean);
  // How hard a straight leg is: its length plus a penalty for climbing over high ground.
  function leg(a, b) {
    const L = hyp(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 15)); let top = 0;
    for (let k = 1; k < n; k++) { const t = k / n; top = Math.max(top, X.floor(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)); }
    return { L, top };
  }
  // Candidate routes from a bunker to a rival: straight, along one of the course's lanes (a canyon, a tunnel, the
  // coast), or along one and then another that starts near where it ends. Way points are [x, z] in the open and
  // [x, z, y] where the missile has to keep to a height: inside a tunnel or down in a canyon.
  const known = new WeakMap();
  function lanes() {
    if (known.has(X.land)) return known.get(X.land);
    const out = [];
    for (const l of X.LANES) {
      const p = l.p.map(q => l.open ? q : q.length > 2 ? q : [q[0], q[1], X.floor(q[0], q[1]) + 7]); let L = 0;
      for (let i = 1; i < p.length; i++) L += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      for (const q of [p, p.slice().reverse()]) out.push({ name: l.name, p: q, L, tight: !l.open, tube: !l.open && q.slice(0, 4).some(a => X.tunnelAt(a[0], a[2], a[1])), top: l.open ? Math.max(...q.slice(1).map((b, i) => leg(q[i], b).top)) : 0 });
    }
    known.set(X.land, out); return out;
  }
  function routes(from, to) {
    const all = lanes(), end = o => o.p[o.p.length - 1], open = hyp(to[0] - from[0], to[1] - from[1]), out = [];
    const add = list => {
      let L = 0, top = 0, at = from, way = [], hard = 0, near = 0;   // near: a tunnel too close to the pad to line up with
      for (const o of list) { const l = leg(at, o.p[0]); L += l.L + o.L * .75; if (o.tight) hard++; if (o === list[0] && o.tube && l.L < 130) near = 1; top = Math.max(top, l.top, o.top); at = end(o); way = way.concat(o.p); }
      const l = leg(at, to); L += l.L; top = Math.max(top, l.top);
      const climb = Math.max(0, top - 22);
      out.push({ way, hard, names: list.map(o => o.name), L: L + 60, score: L + near * 150 + climb * 4 + climb * climb * .04 });   // a big climb (over the massif) costs more than its length
    };
    add([]);
    for (const a of all) {
      const d0 = hyp(a.p[0][0] - from[0], a.p[0][1] - from[1]), d1 = hyp(end(a)[0] - to[0], end(a)[1] - to[1]);
      if (d0 + a.L * .9 + d1 < open * 1.7 + 60) add([a]);
      for (const b of all) if (b.name !== a.name || b.L !== a.L) { const gap = hyp(end(a)[0] - b.p[0][0], end(a)[1] - b.p[0][1]); if (gap < 90 && d0 + a.L * .9 + gap + b.L * .9 + hyp(end(b)[0] - to[0], end(b)[1] - to[1]) < open * 1.6 + 60) add([a, b]); }
    }
    return out;
  }
  X.routes = routes;
  function choose(g, p, b) {
    const rivals = g.alive().filter(q => q.id !== p.id && (!g.coop || q.bot!==p.bot));
    if (!rivals.length) return false;
    // whoever hit us last, sometimes; otherwise the weakest or the nearest
    const near = rivals.slice().sort((a, c) => hyp(a.x - p.x, a.z - p.z) - hyp(c.x - p.x, c.z - p.z));
    // weakest: the least core left, and the most wall gone
    const weak = rivals.slice().sort((a, c) => a.hp + a.walls * 40 - c.hp - c.walls * 40);
    const last = p.last && rivals.find(q => q.id === p.last);
    const r = Math.random(), T = last && r < .35 ? last : r < .65 ? weak[0] : near[Math.floor(Math.random() * Math.min(2, near.length))];
    const opts = routes([p.x, p.z], [T.x, T.z]).map(o => Object.assign(o, { score: o.score + Math.random() * 130 + (g.quick ? 0 : o.hard * 400) })).sort((a, c) => a.score - c.score);
    const best = opts[0];
    // a missile that can get there, and that leaves credits for the bunker: at most 40% of the wallet while there is
    // still something on the wish list, all of it once there is not
    const all = designs(g), fits = all.filter(d => d.range * .92 > best.L);
    const want = !g.quick && b.wish && b.wish.some(k => !X.has(p.up, k)), purse = want ? p.cr * .4 : p.cr;
    const cheap = fits.filter(d => g.quick || X.price(d) <= purse);
    b.design = cheap.length ? cheap[Math.floor(Math.random() * cheap.length)] : fits.length ? fits.slice().sort((a, c) => X.price(a) - X.price(c))[0] : all.slice().sort((a, c) => c.range - a.range)[0];
    b.tgt = T.id; b.way = best.way; b.names = best.names; b.k = 0; b.seg = null; b.lastD = 1e9; b.aim = null;
    // a rival with a decoy: radar helps identify the real bunker
    b.decoy = g.decoyOf(T) && Math.random() < (g.ok(p,'radar')?.25:.5) ? T.id : '';
    return true;
  }
  // how far to the side of its lane a missile is
  function off1(way, k, m) { const b = way[k], a = way[k - 1] || way[k + 1]; if (!a || !b) return 0; const l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return Math.abs((m.x - a[0]) * (b[1] - a[1]) - (m.z - a[1]) * (b[0] - a[0])) / l; }
  function fly(g, p, m, b, i, dt) {
    let T = g.pl.get(b.tgt);
    if (!T || T.out) { const rivals = g.alive().filter(q => q.id !== p.id && (!g.coop || q.bot!==p.bot)); T = rivals.sort((a, c) => hyp(a.x - m.x, a.z - m.z) - hyp(c.x - m.x, c.z - m.z))[0]; if (!T) return; b.tgt = T.id; b.way = []; b.k = 0; }
    const way = b.way || [];
    // going for the decoy, while it stands; then for the real thing
    const D = b.decoy === T.id ? g.decoyOf(T) : null; if (!D) b.decoy = '';
    const G = D ? { x: D.c[0], y: D.c[1] - D.half[1], z: D.c[2] } : T;
    // past a way point: near it, or (on a lane) level with it along the line
    while (b.k < way.length) {
      const q = way[b.k], n = way[b.k + 1], d = hyp(q[0] - m.x, q[1] - m.z);
      if (d < (q.length > 2 ? 12 : 32) || n && d < 45 && (m.x - q[0]) * (n[0] - q[0]) + (m.z - q[1]) * (n[1] - q[1]) > 0 || q.length < 3 && b.wk === b.k && d < 95 && d > b.wd + .15) b.k++; else { b.wk = b.k; b.wd = d; break; }   // (or it is going past: no circling round a point)
    }
    // on a lane: aim at a point on its line a little way ahead
    const q0 = way[b.k - 1], q1 = way[b.k], tight = !!q1 && q1.length > 2 && (b.k === 0 ? hyp(q1[0] - m.x, q1[1] - m.z) < 75 : q0.length > 2 && hyp(q1[0] - q0[0], q1[1] - q0[1]) < 200);
    let carrot = null, hold = null;
    if (tight) {
      let at = b.k ? q0 : [m.x, m.z, q1[2]], k = b.k, left = clamp(m.v * .5, 24, 46);
      const dx = q1[0] - at[0], dz = q1[1] - at[1], l = hyp(dx, dz) || 1, t = clamp(((m.x - at[0]) * dx + (m.z - at[1]) * dz) / l / l, 0, 1); at = [at[0] + dx * t, at[1] + dz * t, at[2] + (q1[2] - at[2]) * t];
      for (; k < way.length && way[k].length > 2; k++) { const e = way[k], d = hyp(e[0] - at[0], e[1] - at[1]); if (d >= left) { const f = left / d; at = at.map((v, i) => v + (e[i] - v) * f); left = 0; break; } left -= d; at = e; }
      if (left > 8 && k >= way.length && way.length > 1) { const a = way[way.length - 2], l = hyp(at[0] - a[0], at[1] - a[1]) || 1; at = [at[0] + (at[0] - a[0]) / l * left, at[1] + (at[1] - a[1]) / l * left, at[2]]; }
      carrot = at;
      // too high or too far to one side to go straight at it: stay above the land until it is open, and if it is the
      // mouth of a tunnel that has been missed, forget the lane and go over the top
      const free = (x, y, z) => { for (let k = 1; k <= 5; k++) { const f = k / 5; if (!X.clear(m.x + (x - m.x) * f, m.y + (y - m.y) * f, m.z + (z - m.z) * f, 1)) return false; } return true; };
      if (!X.tunnelAt(m.x, m.y, m.z)) {
        const miss = () => { b.way = []; b.names = ['missed']; b.k = 0; b.up = 1; carrot = null; };
        // the next mouth: has to be lined up with it in good time, or it is the rock face instead
        let j = b.k; while (j < way.length && j < b.k + 3 && way[j].length > 2 && !X.tunnelAt(way[j][0], way[j][2], way[j][1])) j++;
        const w = way[j], a = way[j + 1] || way[j - 1], inside = w && w.length > 2 && j < b.k + 3, left = w ? hyp(w[0] - m.x, w[1] - m.z) : 1e9;
        const arch = inside && X.tunnelAt(w[0], w[2], w[1]).t.kind === 'arch';
        if (inside && a && !arch && left < 20 + m.v * .75) {
          const s = way[j + 1] ? 1 : -1, l = hyp(a[0] - w[0], a[1] - w[1]) || 1, ux = (a[0] - w[0]) / l * s, uz = (a[1] - w[1]) / l * s, t = -((m.x - w[0]) * ux + (m.z - w[1]) * uz), side = Math.abs((m.x - w[0]) * uz - (m.z - w[1]) * ux), h = hyp(m.vx, m.vz) || 1;
          if (side > 5 + left * .22 || Math.abs(m.y - w[2]) > 7 + left * .4 || (m.vx * ux + m.vz * uz) / h < .8 || t < -2) miss();
        }
        // over high ground beside a canyon, or something in between: stay up until the way down is open
        if (carrot) {
          const side = off1(way, b.k, m), h = hyp(m.vx, m.vz) || 1;
          const q = way[b.k], e = way[b.k - 1] || way[b.k + 1] || q, s = way[b.k - 1] ? 1 : -1, l = hyp(q[0] - e[0], q[1] - e[1]) || 1, along = (m.vx * (q[0] - e[0]) + m.vz * (q[1] - e[1])) / l / h * s;
          const low = side < 10 && X.floor(m.x, m.z) < carrot[2] + 5;   // already down in it
          if (!low || along < .8 && m.y > carrot[2] + 12 || !free(carrot[0], carrot[2], carrot[1]) && !(low && q.length > 2 && m.y < carrot[2] + 9)) { hold = carrot; carrot = null; }   // (down in a canyon, a bend or an arch ahead is no reason to climb out)
        }
      }
    }
    const dT = hyp(G.x - m.x, G.z - m.z), final = b.k >= (b.way || []).length && dT < 130 && X.sight(m.x, m.y, m.z, G.x, G.y + 4, G.z);
    // a jammed camera: no new look at the target, and the aim wanders
    const jam = m.jam > 0;
    let yawT, pitchT, coast = false;
    if (final) {
      // where to hit it: the core if it can be seen, else a hole in a wall that faces us, else the wall itself
      b.aimT = (b.aimT || 0) - dt;
      if (!jam && (b.aimT <= 0 || !b.aim || b.aimId !== T.id + (D ? 'd' : ''))) { b.aim = D ? D.c.slice() : g.fort.aimAt(T.slot, [m.x, m.y, m.z]) || [T.x, T.y + 2, T.z]; b.aimT = .25; b.aimId = T.id + (D ? 'd' : ''); }
      if (!b.aim) b.aim = [G.x, G.y + 2, G.z];
      // come in at wall height and drop onto the aim only near the end: low over the ground short of the pad is a crash
      const P = b.aim, dx = P[0] - m.x, dz = P[2] - m.z, dh = hyp(dx, dz);
      let py = dh > 16 && m.y - G.y < 9 ? Math.max(P[1], G.y + 3.4) : P[1];
      // and clear of the ground short of it: some pads have a rise in front of them
      if (dh > 14) for (const s of [8, 16, 24, 32]) { if (s > dh - 10) break; py = Math.max(py, X.floor(m.x + dx / dh * s, m.z + dz / dh * s) + 1.8); }
      yawT = Math.atan2(-dx, -dz); pitchT = clamp(Math.atan2(py - m.y, dh), -1.1, .9);
      // high above the way in (it had to clear the rim of the pad): brakes out, so it can still dive onto it. Lined
      // up with nothing in the way: the super boost
      const high = m.y - py > dh * .3;
      if (dT < 100 && dT > 45 && !high && m.bc > 0 && Math.abs(wrap(yawT - Math.atan2(-m.vx, -m.vz))) < .07 && Math.abs(pitchT - Math.atan2(m.vy, hyp(m.vx, m.vz))) < .07) i.boost = 1;
      if (high && dh < 120) { i.brake = 1; i.snap = 1; coast = m.v > 48; }
      // Use the same hard turn pilots get to correct a steep final dive.
      if(!jam && dh<50 && dh>12)i.snap=1;
      const d3 = hyp(dx, P[1] - m.y, dz);
      if (d3 < 8 && d3 > b.lastD + .05) i.det = 1;
      b.lastD = d3;
    } else if (carrot) {
      yawT = Math.atan2(-(carrot[0] - m.x), -(carrot[1] - m.z)); pitchT = Math.atan2(clamp((carrot[2] - m.y) * 1.5, -.55 * m.v, .5 * m.v), hyp(m.vx, m.vz) + 1);
    } else {
      const wp = hold || (b.way || [])[b.k] || [G.x, G.z];
      yawT = Math.atan2(-(wp[0] - m.x), -(wp[1] - m.z));
      const hx = -Math.sin(m.yaw), hz = -Math.cos(m.yaw), L = hyp(wp[0] - m.x, wp[1] - m.z) || 1, wx = (wp[0] - m.x) / L, wz = (wp[1] - m.z) / L;
      let top = X.floor(m.x, m.z);
      for (const s of [12, 25, 38]) top = Math.max(top, X.floor(m.x + hx * s, m.z + hz * s));
      for (const s of [50, 70, 95]) { const k = Math.min(s, L); top = Math.max(top, X.floor(m.x + wx * k, m.z + wz * k)); }
      // drop down towards the target near the end, so the final dive starts low
      const want = top + (dT < 170 ? 9 : 13);
      pitchT = clamp(Math.atan2(want - m.y, 30 + m.v * .5), -.55, .8);
    }
    if (jam) { yawT += Math.sin(m.age * 6.3) * .35; pitchT += Math.cos(m.age * 4.1) * .12; }
    // the missile goes where its momentum takes it, not where its nose points: aim past the wanted course, on the
    // far side of the way it is going now, and a little up against gravity
    const vy = Math.atan2(-m.vx, -m.vz), vp = Math.atan2(m.vy, hyp(m.vx, m.vz)), off = wrap(yawT - vy), up = pitchT - vp;
    // ground coming up along the way we are really going: climb early enough to clear it
    const hv = hyp(m.vx, m.vz) || 1, hx = m.vx / hv, hz = m.vz / hv, reach = clamp(m.v / 60, .7, 1.8);
    let need = -2;
    if (!final && !carrot) for (const s of [15, 30, 50, 75, 105]) { const k = s * reach, x = m.x + hx * k, z = m.z + hz * k; need = Math.max(need, Math.atan2(X.floor(x, z) + 7 - m.y, k)); }
    const past = (want, now, k) => now + clamp((want - now) * k, -1.15, 1.15);
    i.steer = 1; i.fy = wrap(past(vy + off, vy, 2.1)); i.fp = clamp(past(vp + up, vp, 2.1) + .07, -1.35, 1.35);
    if (carrot) { i.fy = wrap(past(vy + off, vy, 2.6)); i.fp = clamp(past(vp + up, vp, 2.8) + .09, -1.2, 1.2); }
    if (need > vp - .04) i.fp = Math.max(i.fp, clamp(past(need + .12, vp, 2.6) + .1, -1.3, 1.35));
    // full engine, but off the throttle while it swings round to a course well off its line, and to save fuel at speed
    i.thrust = 1; i.pow = final || m.v < 80 ? 1 : .6;
    if (coast || final && !m.boosting && m.v > (dT < 70 ? 66 : 80)) i.thrust = 0;   // not so fast that it cannot turn onto the aim
    if (carrot) { i.thrust = m.v < 66 || m.v < 80 && Math.abs(off) < .12 ? 1 : 0; i.pow = .9; if (Math.abs(off) > .18 || Math.abs(up) > .3 || m.v > 84) i.snap = 1; }
    if (Math.abs(off) > 1.2 && m.v > 55 && need < vp - .1) i.thrust = Math.abs(wrap(m.yaw - i.fy)) < .7 ? 1 : 0;
    if (Math.abs(off) > .9 && m.v > 60 && !final && X.has(m.ab, 'chute')) i.brake = 1;
    // about to fly into something: pull up
    const L = m.v || 1, f = [m.vx / L, m.vy / L, m.vz / L];
    // (skimming the rim of the target's pad on the way in is fine: a missile that pulls up there sails over the bunker)
    if (!carrot) for (const s of [10, 22, 36]) {
      const x = m.x + f[0] * s, y = m.y + f[1] * s, z = m.z + f[2] * s, dTo = hyp(x - G.x, z - G.z), rim = final && dTo < 45, g = X.floor(x, z) + (rim ? 1.2 : 3.5);
      if (y < g && !(final && dTo < 14)) { i.fp = Math.max(i.fp, rim ? clamp(past(Math.atan2(g - m.y, s) + .08, vp, 2), -1, 1) : 1.15); i.thrust = 1; i.pow = 1; break; }
    }
    // something standing in the way: over it; the bridge over the canyon: over the deck or well under it
    for (const s of [12, 25, 40, 58, 80, 100]) {
      const x = m.x + hx * s * reach, z = m.z + hz * s * reach, y = m.y + f[1] * s, Bq = X.BRIDGE;
      if (Bq && X.inBox(Bq, x, Bq[1], z, 6)) { if (carrot && m.y < Bq[1] - 5) continue; const want = m.y > Bq[1] + 2 ? Bq[1] + Bq[4] + 8 : Bq[1] - 12, a = Math.atan2(want - m.y, s * reach); i.fp = clamp(past(a, vp, 2), -1, 1); break; }
      const box = s < 60 && X.BOXES.find(q => q !== Bq && X.inBox(q, x, y, z, 3));
      if (box) { i.fp = Math.max(i.fp, .9); break; }
    }
    if (b.up > 0) { b.up -= dt; i.fp = 1.25; i.snap = 1; i.thrust = 1; i.pow = 1; if (m.bc > 0 && b.up > .8) i.boost = 1; }
    // the tricks: split on the way in, and out of sight while the guns are awake
    if (b.trick === undefined || m.age < .1) b.trick = [95 + Math.random() * 75, 70 + Math.random() * 90];
    if (m.su > 0 && dT < b.trick[0] && b.k >= (b.way || []).length) i.split = 1;
    if (m.cu > 0 && dT < b.trick[1] && b.k >= (b.way || []).length) i.cloak = 1;
    // a seeker is close: flare
    b.fcd = (b.fcd || 0) - dt;
    if (m.flares > 0 && b.fcd <= 0 && g.seekers.some(s => s.tgt === m.id && !s.flare && hyp(s.x - m.x, s.y - m.y, s.z - m.z) < 55)) { i.flare = 1; b.fcd = .8; }
  }
  // Manning the flak gun: lead the nearest incoming missile, with a wandering error and a moment to react.
  function gun(g, p, b, i, dt) {
    b.look = (b.look || 0) - dt;
    let m = b.aim && g.find(b.aim); if (m && m.cl > 0) m = null;
    if (b.look <= 0 || !m) { b.look = .25; const q = g.spot(p, 230); if (q && q.id !== b.aim) b.react = .75 + Math.random() * .5; b.aim = q ? q.id : ''; m = q; }
    if (!m) { i.ay = p.ty; i.ap = p.tp; return null; }
    b.ex = clamp((b.ex || 0) + (Math.random() - .5) * dt * .8, -.07, .07); b.ep = clamp((b.ep || 0) + (Math.random() - .5) * dt * .8, -.055, .055);
    const [ay, ap] = X.lead(p, m, X.W.flak.speed);
    i.ay = ay + b.ex; i.ap = ap + b.ep;
    b.react -= dt;
    // Fire short bursts, then reacquire the lead instead of tracking perfectly throughout the approach.
    if (b.react <= 0 && (-b.react % .85) < (g.quick ? .5 : .32) && hyp(m.x - p.x, m.z - p.z) < (g.quick ? 150 : 125)) i.fire = 1;
    return m;
  }
  // What a bot wants for its bunker, roughly in order; each bot shuffles it a little. Something it can't afford yet
  // it saves up for a while, then settles for the next thing it can.
  const WISH = ['flak', 'radar', 'reinforced', 'burst', 'auto', 'repair', 'chute', 'seeker', 'decoy', 'jammer', 'steel'];
  function wishes() { const w = WISH.slice(); for (let i = 1; i < w.length - 1; i++) if (Math.random() < .35) [w[i], w[i + 1]] = [w[i + 1], w[i]]; return w; }
  X.Brain = {
    shop(g, p, b, dt) {
      b.shopT -= dt; if (b.shopT > 0) return;
      b.shopT = .7 + Math.random() * .8;
      if (!g.shopOpen() || (g.on && (g.left<=dt || g.pt+dt>=X.WAVE.least))) return;
      for (const key of b.wish) {
        if(!g.wave && key==='flak')continue;
        const it = X.ITEM[key], why = X.canBuy(p.up, p.cr, it.i);
        if (why === 'owned' || why === 'needs') continue;
        if (why === 'credits') { b.save = (b.save || 0) + 1; if (b.save < 12) return; continue; }
        if (!g.buy(p.id, it.i)) { b.save = 0; return; }
      }
    },
    // quick play: an upgrade, then a piece at a time: what was shot away first, then whatever is still to build
    yard(g, p, b, dt) {
      b.shopT -= dt; if (b.shopT > 0 || !g.open()) return;
      b.shopT = .5 + Math.random() * 1.1;
      if (p.of.length) { g.pick(p.id, Math.floor(Math.random() * p.of.length)); return; }
      if (p.pts < 1) return;
      const all = X.SITES.map((S, n) => n), hurt = all.filter(n => X.SITES[n].blocks.length && (X.SITES[n].kind === 'own' || p.sites >> n & 1) && g.fort.gone(p.slot, n).length), fresh = all.filter(n => X.SITES[n].kind !== 'own' && !(p.sites >> n & 1) && !(X.SITES[n].kind === 'decoy' && p.decoy && p.decoy.hp > 0));
      const list = hurt.length && Math.random() < .8 ? hurt : fresh; if (list.length) g.build(p.id, list[Math.floor(Math.random() * list.length)]);
    },
    fly,
    think(g, p, dt) {
      const b = p.brain || (p.brain = { wait: .8 + Math.random() * 2.2, way: [], k: 0, wish: wishes(), shopT: .3 + Math.random() * .8, save: 0 });
      b.design = b.design || X.design(X.DEFAULT_CODE);
      // a bot given a brain of its own (the tests do) leaves the shop alone
      if (b.wish) { if (g.quick) X.Brain.yard(g, p, b, dt); else X.Brain.shop(g, p, b, dt); }
      const i = X.blankInput(); i.design = b.design; i.ready = 1; i.ay = p.ty; i.ap = p.tp;
      // it is ready once it has chosen and built, and after a flight it may fly something else, or stay on its gun a while
      if (b.wish && g.quick && g.on && g.phase === 'build' && g.pt < 9 && (p.of.length || p.pts > 0)) i.ready = 0;
      if (g.quick && p.state !== 'fly' && b.used !== 0) { b.used = 0; const r = Math.random(); b.design = X.design(X.QUICK.picks[r < .5 ? 0 : r < .75 ? 1 : 2].code); i.design = b.design; }
      if (!g.on) return i;
      const m = g.missiles.get(p.id), flak = g.ok(p, 'flak');
      const busy = flak && p.state !== 'fly' ? gun(g, p, b, i, dt) : null;
      if (p.state === 'ready') {
        b.wait -= dt;
        // hold the launch while something is coming in and we have the gun
        if (b.wait <= 0 && !(busy && hyp(busy.x - p.x, busy.z - p.z) < 170) && choose(g, p, b)) { i.design = b.design; i.launch = 1; b.wait = g.quick && Math.random() < .45 ? 5 + Math.random() * 6 : .5 + Math.random() * 1.5; b.used = 1; }
      }
      if (m) fly(g, p, m, b, i, dt);
      return i;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
