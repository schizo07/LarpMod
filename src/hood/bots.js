// Worst Neighbours Ever bots. They weigh up the lots they could reach, hop between them, climb crates to a roof when
// the ground is no good, look for things to hit people with and use them. Host only.
(function (root) {
  'use strict';
  const LM = root.LM, J = LM.Jenga, N = LM.Hood, S = N.S, DT = N.DT, clamp = J.clamp;
  const rand = (a, b) => a + Math.random() * (b - a), face = (p, q) => Math.atan2(-(q[0] - p[0]), -(q[2] - p[2]));

  // The space between two lots, and how much higher the second one is. Lots are treated as squares.
  function gap(a, b) {
    const A = a.pose, B = b.pose, dx = Math.abs(A.x - B.x) - A.h - B.h, dz = Math.abs(A.z - B.z) - A.h - B.h;
    return [Math.hypot(Math.max(0, dx), Math.max(0, dz)), B.y - A.y];
  }
  // How far somebody can jump up (dy), in this street's gravity.
  const canHop = (W, g, dy) => dy < 1.05 && g < (W.key === 'hcrater' ? 7.5 : W.key === 'hmelt' ? 5.3 : 4.9) - Math.max(0, dy) * 1.7;
  // The planks between two lots of the toll bridges, those still lying there: [x, z] of the middle of the nearer one.
  function plank(W, i, j, p) {
    const S_ = W.L.spans, n = S_.findIndex(s => s.a === i && s.b === j || s.a === j && s.b === i); if (n < 0) return null;
    const s = S_[n], id = W.sim.base.length - S_.length * 2 + n * 2; let best = null, bd = 1e9;
    for (const k of [0, 1]) { const b = W.sim.blocks.get(id + k), t = b && !(b.st & N.HALF) && b.body.translation(), w = W.sim.base[id + k]; if (!t || Math.hypot(t.x - w[2], t.y - w[3], t.z - w[4]) > .5) continue; const d = Math.hypot(t.x - p[0], t.z - p[2]); if (d < bd) { bd = d; best = { x: t.x, z: t.z, t: s.t }; } }
    return best;
  }
  // The first lot on the way from i to each lot that can be reached, and how many hops away it is.
  function routes(W, i) {
    const P = W.sim.plots, out = new Map([[i, { first: i, n: 0 }]]), todo = [i];
    while (todo.length) {
      const a = todo.shift(), at = out.get(a); if (at.n > 3) continue;
      for (const q of P) { if (q.st || out.has(q.i)) continue; const [g, dy] = gap(P[a], q); if (!canHop(W, g, dy) && !plank(W, a, q.i, [P[a].pose.x, 0, P[a].pose.z])) continue; out.set(q.i, { first: at.n ? at.first : q.i, n: at.n + 1 }); todo.push(q.i); }
    }
    return out;
  }
  // How bad it is to be on a lot right now. Under 0 is good.
  function worry(W, q, m, a, count) {
    const sim = W.sim, t = sim.t; let n = 0;
    if (q.st) n += 200;
    if (q.sf === 'lava') n += 60; if (q.sf === 'scorch') n += 22; if (q.sf === 'glue' || q.sf === 'slime') n += 5; if (q.fl) n += 90; if (q.P.h < 2) n += 25; if (q.sf === 'ice') n += 4;
    if (q.tl) n += 5; if (q.sp) n += 3; if (q.ho) n += 3; n += Math.max(0, 5 - q.pose.h) * 3;
    if (W.sea) { const y = Math.max(N.seaAt(W.sea, t + 2), N.seaAt(W.sea, t + 6)); if (q.pose.y < y + .2) n += 45; else n -= Math.min(6, (q.pose.y - y) * .6); }
    const weather = W.ev.some(e => e.k === 'rain' || e.k === 'snow' || e.k === 'hoa' && e.d.r === 'indoors');
    if (weather) n -= count[q.i] > 1 ? 25 : 0;
    for (const e of W.ev) {
      if (e.k === 'nuke') { const o = sim.plots[e.d.p].pose; if (Math.hypot(o.x - q.pose.x, o.z - q.pose.z) < 15) n += 70; }
      else if (e.d.p === q.i) n += { strike: 80, repo: 120, lava: 70, demolish: 15, hole: 12, gnomes: 12, drone: 25, king: a.greed > .4 ? -30 : 0, rocket: a.greed > .6 ? -25 : 10, salvo: 130, meteor: 60, icicles: 40, eye: e.done ? a.rage > .6 && m.it === 'coal' ? -10 : 28 : 30, skeleton: a.rage > .7 ? -4 : 14, fire: 12, over: 90, disco: -16, cake: -22, star: a.greed > .4 ? -14 : 4, stall: -10, climb: a.nerve > .7 ? -14 : 0, scorch: 30 }[e.k] || 0;
      if (e.k === 'beacon') n += q.i === e.d.p ? -220 : 40;
      if (e.k === 'doom' && e.d.s.includes(q.i)) n += 150;
      if ((e.k === 'treasure' || e.k === 'notice') && e.d.a === m.id && e.d.p === q.i) n -= 120;
      if (e.k === 'run' && e.d.a === m.id && e.d.p === q.i) n -= 150;
      if (e.k === 'chairs' && e.d.s.includes(q.i)) n -= 110;
    }
    for (const l of W.loot.values()) if (l.p === q.i) n += l.k === 'gnome' || l.k === 'mine' || l.k === 'fire' ? 5 : l.k === 'peel' || l.k === 'glass' ? 1 : m.it || l.h > 1.4 || !N.wanted(l) ? 0 : -9;
    return n;
  }
  const local = (q, p) => N.toPlot(q.pose, p[0], p[1], p[2]);

  N.think = function (hs, W, id, m, K) {
    const sim = W.sim, i = N.blank(); i.yaw = m.yaw; i.tap = {};
    let a = W.minds.get(id);
    if (!a) W.minds.set(id, a = { wait: rand(0, .4), goal: null, greed: Math.random(), rage: rand(.2, 1), nerve: rand(.45, .97), stuck: 0, trig: 0, hop: 0 });
    const p = sim.feet(m);
    if (m.isle || hs.ph !== 'play' && hs.ph !== 'pre') {   // strolling about the Motel
      if ((a.wait -= DT) < 0) { a.wait = rand(1, 3); a.idle = Math.random() < .5 ? rand(-3, 3) : null; }
      if (a.idle != null) { i.mx = Math.cos(a.idle) * .4; i.mz = Math.sin(a.idle) * .4; if (Math.hypot(p[0] - S.isle.x, p[2] - S.isle.z) > 3.5) { i.mx = (S.isle.x - p[0]) * .15; i.mz = (S.isle.z - p[2]) * .15; } }
      return i;
    }
    if (hs.ph === 'pre') return i;
    const men = K.living(W), others = men.filter(o => o !== m && !!o.duel === !!m.duel);
    let near = null, nd = 1e9; for (const o of others) { const q = sim.feet(o), d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (d < nd) { nd = d; near = o; } }
    if (m.duel) {   // on the roof: go at them, but mind the edge
      if (near) { const q = sim.feet(near), I = S.duel, r = Math.hypot(p[0] - I.x, p[2] - I.z), f = r > 4.3 ? [I.x, 0, I.z] : q, d = Math.hypot(f[0] - p[0], f[2] - p[2]) || 1; if (nd > 1.6 || r > 4.3) { i.mx = (f[0] - p[0]) / d; i.mz = (f[2] - p[2]) / d; i.run = nd > 4 ? 1 : 0; } hit(W, m, a, i, near, nd, p, K); }
      return i;
    }
    if (W.L.kind === 'tiles') slabs(W, m, a, i, p); else lots(W, m, a, i, p, near, nd, K);
    // the electric lawns, the sweeper's bar
    const wires = W.ev.find(e => e.k === 'surge'); if (wires) { const k = (sim.t - wires.t0) % 3; if (k > 2.62 && m.og && a.nerve > .5 && sim.t - wires.t0 > 2) i.jump = 1; }
    if (W.bar && m.og) { const w = W.bar[2], v = local(sim.plots[0], p), r = Math.hypot(v[0], v[2]), th = Math.atan2(v[2], v[0]); let d = (th - N.barAt(W.bar, sim.t)) * Math.sign(w) % Math.PI; if (d < 0) d += Math.PI; const T = d / Math.abs(w); if (r > .8 && T < .24 + .5 / Math.max(1, r * w) && T > .04) { if (a.dodge === undefined) a.dodge = Math.random() < a.nerve + .1 - Math.max(0, w - 1.6) * .16; if (a.dodge) i.jump = 1; } else a.dodge = undefined; }
    const rule = W.ev.find(e => e.k === 'hoa' && sim.t > e.t0 + 1); if (rule && a.nerve > .6) { if (rule.d.r === 'nojump' && !a.air) i.jump = 0; if (rule.d.r === 'nosprint' && !a.air) i.run = 0; if (rule.d.r === 'move' && !i.mx && !i.mz && m.at >= 0) { const q = sim.plots[m.at].pose, d = Math.hypot(q.x - p[0], q.z - p[2]) || 1, s = Math.sin(sim.t * 2) > 0 ? 1 : -1; i.mx = (q.x - p[0]) / d * .6 * s; i.mz = (q.z - p[2]) / d * .6 * s; } }
    // the parcel: run at somebody, throw it when they are close
    if (m.on_ & N.ON.PARCEL && near) { const q = sim.feet(near); i.yaw = face(p, q); i.pitch = clamp((q[1] - p[1]) / Math.max(3, nd) + nd * .012, -.6, .8); if (nd < 9 && (a.trig -= DT) < 0) { a.trig = rand(.5, 1.1); i.act = 1; i.tap.act = 1; i.yaw += rand(-.12, .12); } return i; }
    if (near) hit(W, m, a, i, near, nd, p, K);
    if (!i.act) foes(W, m, a, i, p);
    if (m.it === 'jet' && !m.og && m.at < 0 && p[1] < 1.5) i.act = 1;
    if (m.it === 'cloud' && !m.og && !m.dj && m.vy < -2.5 && m.at < 0) i.jump = m.held ? 0 : 1;
    if (!i.act && (i.mx || i.mz)) i.yaw = Math.atan2(-i.mx, -i.mz);
    return i;
  };
  // The evil eye, a skeleton: hit it if it is close, throw things if it is not.
  function foes(W, m, a, i, p) {
    const D = N.ITEMS[m.it]; if (!D || !D.use || m.cool > 0 || !['bat', 'gavel', 'blade', 'coal', 'coco', 'snow', 'rocket', 'long'].includes(m.it)) return;
    for (const e of W.ev) { const c = e.D.at && !(e.k === 'golem' && e.d.a === m.id) && e.D.at(W, e); if (!c) continue; const d = Math.hypot(c[0] - p[0], c[2] - p[2]), melee = ['bat', 'gavel', 'blade'].includes(m.it); if (d > (melee ? 2.6 : 17) || (a.trig -= DT) > 0) continue; a.trig = rand(.2, .7); i.yaw = face(p, c) + (melee ? 0 : rand(-.05, .05)); const F = N.FLY[m.it], T = F ? d / F.v : 0; i.pitch = Math.atan2(c[1] - p[1] - 1.55 + (F ? F.g * W.sim.G0 * T * T / 2 : 0), Math.max(.5, d)); i.act = 1; i.tap.act = 1; return; }
  }
  // Uses whatever it is holding.
  function hit(W, m, a, i, o, d, p, K) {
    const sim = W.sim, D = N.ITEMS[m.it]; if (!D || !D.use || m.cool > 0) return;
    const hp = (W.hs.pl[m.id].hp || 0) / (W.hs.pl[m.id].mx || 100), q = sim.feet(o);
    if (D.hold) { if (d < 6.5 && Math.abs(q[1] - p[1]) < 2) { i.yaw = face(p, q); i.act = 1; } return; }
    if ((a.trig -= DT) > 0) return; a.trig = rand(.12, .42) / (.5 + a.rage * .7);
    let go = false, aim = 0;
    if (m.it === 'bat' || m.it === 'gavel' || m.it === 'blade') go = d < 2.5;
    else if (m.it === 'dagger') go = d < 2.1;
    else if (m.it === 'camera') go = d < 9 && Math.random() < .4;
    else if (m.it === 'cola' || m.it === 'chili') go = m.on_ & N.ON.RUN || hp > .5 && Math.random() < .08;
    else if (m.it === 'envelope' || m.it === 'golem') go = m.og && Math.random() < .2;
    else if (m.it === 'grapple') go = false;
    else if (m.it === 'food') go = hp < .62;
    else if (m.it === 'shield') go = m.on_ & N.ON.NOTICE ? W.ev.some(e => e.k === 'notice' && e.t1 - sim.t < 5) : hp < .5 || W.ev.some(e => e.k === 'bombs' || e.k === 'superb' || e.k === 'nuke' && e.t0 + e.D.warn - sim.t < 6);
    else if (m.it === 'peel' || m.it === 'mine') go = m.og && d < 7 && Math.random() < .4;
    else if (d < ({ rod: 14, freezer: 14, cane: 15, staff: 19, long: 45, letter: 25 }[m.it] || 20) && (m.it !== 'rocket' && m.it !== 'phone' || d > 6) && Math.random() < a.rage) { const s = sim.ahead(m, face(p, q), 21, .95); go = s === o || m.it === 'long' && d > 20; aim = 1; }
    if (!go) return;
    i.yaw = face(p, q); i.act = 1; i.tap.act = 1; i.pitch = Math.atan2(q[1] - p[1] - (m.it === 'phone' ? 1.45 : .5), Math.max(.5, d)) + (m.it === 'long' ? rand(-.05, .05) : 0); if (m.it === 'long') i.yaw += rand(-.05, .05);
    if (aim && N.FLY[m.it]) { const F = N.FLY[m.it], T = d / F.v, v = o.body.linvel(), t = [q[0] + v.x * T, q[1] + 1 + (o.og ? 0 : v.y * T * .5), q[2] + v.z * T], L = Math.hypot(t[0] - p[0], t[2] - p[2]); i.yaw = face(p, t) + rand(-.06, .06); i.pitch = Math.atan2(t[1] - p[1] - 1.55 + F.g * sim.G0 * T * T / 2, L) - (m.it === 'snow' ? .05 : m.it === 'coco' ? .06 : m.it === 'coal' ? .04 : m.it === 'potion' ? .1 : 0) + rand(-.04, .04); }
  }
  // Loose paving: keep walking, towards wherever most slabs are left.
  function slabs(W, m, a, i, p) {
    const P = W.sim.plots;
    if ((a.wait -= DT) < 0 || !a.goal || P[a.goal.i].st || Math.abs(P[a.goal.i].P.y - p[1]) > 2) {
      a.wait = rand(.25, .5); let best = null, bs = -1e9;
      for (const q of P) { if (q.st || q.i === m.at || Math.abs(q.P.y - p[1]) > 2) continue; const d = Math.hypot(q.P.x - p[0], q.P.z - p[2]); if (d > 6.5) continue; let n = 0; for (const o of P) if (!o.st && o.P.y === q.P.y && Math.hypot(o.P.x - q.P.x, o.P.z - q.P.z) < 4.2) n++; const s = n - (q.sf ? 2.5 : 0) - Math.abs(d - 3) * 1.1 + rand(0, 2.5) * (1.6 - a.nerve); if (s > bs) { bs = s; best = q; } }
      a.goal = best && { i: best.i };
    }
    if (!a.goal) return;
    const q = P[a.goal.i].P, dx = q.x - p[0], dz = q.z - p[2], L = Math.hypot(dx, dz) || 1; i.mx = dx / L; i.mz = dz / L; i.run = L > 3 ? 1 : 0;
    if (m.og) { const x = p[0] + i.mx * .75, z = p[2] + i.mz * .75; if (!P.some(o => o.st < 2 && Math.abs(o.P.y - p[1]) < 2 && Math.abs(o.P.x - x) < S.tile && Math.abs(o.P.z - z) < S.tile)) i.jump = 1; }
  }
  function lots(W, m, a, i, p, near, nd, K) {
    const sim = W.sim, P = sim.plots, t = sim.t, here = m.at >= 0 ? P[m.at] : null, v = m.body.linvel();
    // in the air: steer for the landing spot, and brake so as not to run past it
    if (!m.og) {
      let q = a.to !== undefined && P[a.to] && P[a.to].st < 2 ? P[a.to] : here;
      if (!q || a.to === undefined && !here) { let bd = 1e9; for (const o of P) if (o.st < 2) { const d = Math.hypot(o.pose.x - p[0], o.pose.z - p[2]) - o.pose.h; if (d < bd && o.pose.y < p[1] + 1) { bd = d; q = o; } } }
      if (q) {
        const c = local(q, p), e = q.pose.h - 1.1, T = a.land && a.to === q.i ? a.land : [clamp(c[0], -e, e), clamp(c[2], -e, e)], w = N.fromPlot(q.pose, T[0], 0, T[1]), dx = w[0] - p[0], dz = w[2] - p[2];
        const x = clamp(dx * 1.6 - v.x * .35, -1, 1), z = clamp(dz * 1.6 - v.z * .35, -1, 1), L = Math.max(1, Math.hypot(x, z)); i.mx = x / L; i.mz = z / L; i.run = 1;
      }
      a.air = true; return;
    }
    if (a.air) { a.air = false; if (here) { a.to = undefined; a.land = null; a.wait = 0; } }
    if (!here) {
      if (a.over && P[a.over.to].st < 2) { const d = Math.hypot(a.over.x - p[0], a.over.z - p[2]) || 1; i.mx = (a.over.x - p[0]) / d; i.mz = (a.over.z - p[2]) / d; i.run = 1; stuck(m, a, i); return; }   // on a plank: carry on to the other end
      a.to = undefined; return;
    }
    const o = here.pose, L = local(here, p), f = here.P.face, sea = N.seaAt(W.sea, t + 2.5), rough = o.y < sea + .3 || here.sf === 'lava' && !here.st;
    if ((a.wait -= DT) <= 0) {
      a.wait = rand(.3, .55);
      const count = P.map(() => 0); for (const k of sim.blocks.values()) if ((k.st >> 2 & 7) === 4 && !(k.st & N.HALF)) count[k.plot]++;
      const way = routes(W, here.i); let best = here.i, bw = worry(W, here, m, a, count) - 4;
      for (const [j, r] of way) if (j !== here.i) { const w = worry(W, P[j], m, a, count) + r.n * 7 + (a.fear && a.fear[j] > t ? 30 : 0) + (near && a.rage > .55 && (m.it === 'bat' || m.it === 'gavel' || m.on_ & N.ON.PARCEL) && near.at === j ? -14 : 0) + (m.on_ & N.ON.PARCEL && near && near.at === j ? -60 : 0) + (m.flu > t ? near && near.at === j ? -6 : 0 : near && near.flu > t && near.at === j ? 15 : 0); if (w < bw) { bw = w; best = j; } }
      a.to = best === here.i ? undefined : way.get(best).first; a.land = null;
      const roof = count[here.i] > 0;
      a.climb = a.to === undefined && rough && [...sim.blocks.values()].filter(k => k.plot === here.i && (k.st >> 2 & 7) === 6).length > 1;
      if (a.to === undefined && !a.climb) {   // something to do on this lot
        let g = null; const e = Math.max(.6, o.h - 1.3), home = here.P.homes.length === 1 ? here.P.home : null, inside = home && [home[0] - here.P.x, home[1] - here.P.z];
        const loot = [...W.loot.values()].find(l => l.p === here.i && (l.k === 'xmark' ? l.by === m.id : N.wanted(l) && !(l.h > 1.4) && (!m.it || !N.ITEMS[l.k] && !['crate', 'present'].includes(l.k)))) || (m.on_ & N.ON.NOTICE ? [...W.loot.values()].find(l => l.p === here.i && l.k === 'shield') : null);
        if (loot && loot.k === 'shield' && m.it && m.on_ & N.ON.NOTICE) { m.it = ''; m.n = 0; }   // drops what it holds for the wrap
        const weather = W.ev.some(e => e.k === 'rain' || e.k === 'snow' || e.k === 'hoa' && e.d.r === 'indoors');
        const wall = W.ev.find(e => e.k === 'burnwall'), gapAt = wall && wall.d.w.slice(3).sort((x, y) => Math.abs(x - p[wall.d.w[0] ? 0 : 2]) - Math.abs(y - p[wall.d.w[0] ? 0 : 2]))[0], gapTo = wall && local(here, wall.d.w[0] ? [gapAt, 0, p[2]] : [p[0], 0, gapAt]);
        const mark = W.ev.flatMap(e => Array.isArray(e.d.m) ? e.d.m.filter(b => b[4] !== 9) : e.k === 'strike' && e.d.p === here.i ? [N.fromPlot(o, e.d.x, 0, e.d.z)] : []).find(b => Math.hypot(b[0] - p[0], b[2] - p[2]) < 5);
        if (mark) { const c = local(here, [mark[0], mark[1], mark[2]]), d = Math.hypot(L[0] - c[0], L[2] - c[2]) || 1; g = [clamp(L[0] + (L[0] - c[0]) / d * 5, -e, e), clamp(L[2] + (L[2] - c[2]) / d * 5, -e, e)]; if (Math.hypot(g[0] - c[0], g[1] - c[2]) < 3.4) g = [-Math.sign(c[0] || 1) * e, -Math.sign(c[2] || 1) * e]; }
        else if (wall && a.nerve > .5 && Math.abs(gapTo[0]) < e && Math.abs(gapTo[2]) < e) g = [gapTo[0], gapTo[2]];
        else if (weather && roof && inside) g = [inside[0] + rand(-1.4, 1.4), inside[1] + rand(-1.4, 1.4)];
        else if (loot) g = [loot.x, loot.z];
        else if (near && near.at === here.i && (['bat', 'gavel', 'blade', 'dagger', 'blower', 'foam'].includes(m.it) || m.mo === 'ghoul' || m.on_ & N.ON.PARCEL)) { const c = local(here, sim.feet(near)); g = [clamp(c[0], -e, e), clamp(c[2], -e, e)]; }
        else if (near && nd < 3 && (near.mo === 'ghoul' && m.mo !== 'ghoul' || near.on_ & (N.ON.PARCEL | N.ON.FUSE | N.ON.FLU | N.FX.leech.b | N.ON.NOTICE))) { const c = local(here, sim.feet(near)); g = [clamp(L[0] * 2 - c[0], -e, e), clamp(L[2] * 2 - c[2], -e, e)]; }
        else if (a.goal && Math.random() < .82) g = a.goal;
        else g = here.P.homes.length ? [rand(-e, e), f * rand(Math.min(2.4, e), e)] : [rand(-e, e) * .7, rand(-e, e) * .7];
        a.goal = g;
      }
    }
    let T = null, run = 0;
    if (a.climb) {   // up the crates and on to the roof
      const h = here.P.home, x = h[0] - here.P.x + 4.3, z = h[1] - here.P.z, y = L[1], c = y < .7 ? [x, z + f * 2.3] : y < 1.8 ? [x, z + f * .8] : y < 2.35 ? [x - 2.2, z + f * .6] : [clamp(L[0], x - 7, x - 1.6), clamp(L[2], z - 2, z + 2)];
      if (y < .7 && Math.abs(L[0] - x) > .8) T = [x, z + f * 4.1]; else T = c;
      const d = Math.hypot(T[0] - L[0], T[1] - L[2]); if (d < 1.7 && y < 2.35 && (y > .7 || Math.abs(L[0] - x) < .8)) i.jump = 1;
    } else if (a.to !== undefined && P[a.to].st < 2) {
      // to the edge nearest the next lot, round the house if it is in the way, then jump
      const q = P[a.to], way = W.L.spans.length ? plank(W, here.i, a.to, p) : null;
      if (way) {
        const x = way.t ? 0 : Math.sign(q.pose.x - o.x), z = way.t ? Math.sign(q.pose.z - o.z) : 0, c = local(here, [way.x - x * 3.3, 0, way.z - z * 3.3]), off = way.t ? L[0] - c[0] : L[2] - c[2], deep = way.t ? (c[2] - L[2]) * z : (c[0] - L[0]) * x;
        a.over = { to: a.to, x: way.x + x * 4.6, z: way.z + z * 4.6 };
        if (Math.abs(off) < .55 && deep < 1.6) { const d = Math.hypot(a.over.x - p[0], a.over.z - p[2]) || 1; i.mx = (a.over.x - p[0]) / d; i.mz = (a.over.z - p[2]) / d; i.run = 1; stuck(m, a, i); return; }
        const inn = K.housed(W, here.i) > 6 && Math.abs(L[0]) < 2.8 && L[2] * f < 1.4 && L[2] * f > -4.3, side = Math.abs(L[0]) > 3.6;
        T = inn ? Math.abs(L[0]) > .5 ? [0, L[2]] : [0, f * 3] : Math.abs(c[0]) > 3.6 && !side && L[2] * f < 2.4 ? [L[0], f * 3] : Math.abs(c[0]) > 3.6 && !side ? [Math.sign(c[0]) * 4.3, f * 3.3] : [c[0] - x * .4, c[2] - z * .4]; run = 1;
        const w = N.fromPlot(o, T[0], 0, T[1]), D = Math.hypot(w[0] - p[0], w[2] - p[2]) || 1; i.mx = (w[0] - p[0]) / D; i.mz = (w[2] - p[2]) / D; i.run = D > 2 ? 1 : 0; stuck(m, a, i); return;
      }
      const big = here.P.homes.length !== 1, c = local(here, [q.pose.x, 0, q.pose.z]), e = o.h - .15, side = Math.abs(c[0]) > Math.abs(c[2]) ? Math.sign(c[0]) : 0, back = !side && Math.sign(c[2]) === -f, house = !big && K.housed(W, here.i) > 6;
      let from;
      if (side) from = [side * e, here.sp ? clamp(c[2], -e, e) : f * Math.min(3.3, e)]; else from = [back && house ? -Math.min(4.2, e) : clamp(c[0], -e * .7, e * .7), Math.sign(c[2]) * e];
      if (W.L.gm === 'hill') from = [clamp(c[0], -e, e), clamp(c[2], -e, e)];
      const edge = Math.hypot(from[0] - L[0], from[1] - L[2]), inHouse = house && Math.abs(L[0]) < 2.8 && L[2] * f < 1.4 && L[2] * f > -4.3, behind = house && back;
      if (inHouse) T = Math.abs(L[0]) > .5 ? [0, L[2]] : [0, f * 3];
      else if (behind && L[2] * f > 2.2 && L[0] > -3.4) T = [-Math.min(4.2, e), f * 2.9];
      else if (house && !back && L[2] * f < 1.9 && Math.abs(L[0]) > 2.8 && !(side && side === Math.sign(L[0]))) T = [L[0], f * 3];
      else { T = from; run = 1; }
      const [g] = gap(here, q), w = local(q, p), h2 = q.pose.h - (g > .3 ? .9 : .4), qf = q.P.face, qb = q.P.homes.length === 1 && w[2] * qf < -q.pose.h && K.housed(W, q.i) > 6;
      a.land = [qb ? -Math.min(4.2, h2) : clamp(w[0], -h2, h2), clamp(w[2], -h2, h2)];
      if (T === from && edge < 1.5) {
        const to = N.fromPlot(q.pose, a.land[0], 0, a.land[1]), dx = to[0] - p[0], dz = to[2] - p[2], D = Math.hypot(dx, dz) || 1; i.mx = dx / D; i.mz = dz / D; i.run = 1;
        const x = L[0], z = L[2], n = local(here, [p[0] + i.mx * .55, p[1], p[2] + i.mz * .55]); if (g > .3 && !N.onLawn(here, o, n[0], n[2], .02)) { i.jump = 1; (a.fear = a.fear || {})[here.i] = t + 5; }
        void x; void z; stuck(m, a, i); return;
      }
    } else if (a.goal) {
      T = a.goal; const house = here.P.homes.length === 1 && K.housed(W, here.i) > 6, inn = (x, z) => Math.abs(x) < 2.9 && z * f < 1.5 && z * f > -4.4;
      if (house) { const A = inn(L[0], L[2]), B = inn(T[0], T[1]); if (A !== B && L[1] < 1) { if (B) T = Math.abs(L[0]) > .6 ? [0, f * 3] : [0, f * -.5]; else T = Math.abs(L[0]) > .5 ? [0, L[2]] : [0, f * 3]; } }
      run = near && nd > 4 && m.it === 'bat' && a.goal && near.at === here.i || W.ev.some(e => e.k === 'bombs' || e.k === 'strike' || e.k === 'burnwall' || e.k === 'superb' || e.k === 'meteor') ? 1 : 0;
    }
    if (T) {
      const w = N.fromPlot(o, T[0], 0, T[1]), dx = w[0] - p[0], dz = w[2] - p[2], D = Math.hypot(dx, dz);
      if (D > .35) { const k = Math.min(1, D * 1.3); i.mx = dx / D * k; i.mz = dz / D * k; i.run = run; }
    }
    // never walk off by accident: look where these legs will be in a moment
    const s = m.under === 'lawn' ? .32 : .1, n = local(here, [p[0] + v.x * s + i.mx * .3, p[1], p[2] + v.z * s + i.mz * .3]);
    if (L[1] < .6 && !N.onLawn(here, o, n[0], n[2], .35)) {
      const c = here.ho && Math.hypot(L[0] - here.ho[1], L[2] - here.ho[2]) < o.ho + 1.6 ? [L[0] * 2 - here.ho[1], L[2] * 2 - here.ho[2]] : [0, L[2] * .5], w = N.fromPlot(o, clamp(c[0], -o.h + 1, o.h - 1), 0, clamp(c[1], -o.h + 1, o.h - 1)), dx = w[0] - p[0], dz = w[2] - p[2], D = Math.hypot(dx, dz) || 1;
      i.mx = dx / D; i.mz = dz / D; i.run = 0; if (a.to === undefined) a.goal = null;
    }
    stuck(m, a, i);
  }
  function stuck(m, a, i) { if (m.og && m.spd < .5 && Math.hypot(i.mx, i.mz) > .3) { if ((a.stuck += DT) > .5) { a.stuck = 0; i.jump = 1; if (Math.random() < .5) { a.goal = null; a.wait = 0; } } } else a.stuck = 0; }

  // A bot on the crane: aims at the busiest house and fires.
  N.operate = function (hs, W, C, K) {
    const sim = W.sim, i = N.blank(); i.tap = {};
    let a = W.minds.get('crane:' + C.id);
    if (!a || a.round !== C) { a = { round: C, wait: rand(1, 2), target: null }; W.minds.set('crane:' + C.id, a); }
    if (!a.target || (a.wait -= DT) < -2) {
      const men = K.living(W).filter(m => m.at >= 0 && !m.duel), m = men.length && K.pick(men), p = m ? sim.feet(m) : [0, 0, 0];
      a.target = [p[0] + rand(-1.5, 1.5), p[1] + 1 + rand(0, 1), p[2] + rand(-1.5, 1.5)]; a.prop = Math.floor(Math.random() * N.CRANE.length);
      if (a.wait < -2) a.wait = rand(.8, 1.6);
    }
    const o = W.L.crane.eye, d = a.target.map((v, k) => v - o[k]);
    i.yaw = Math.atan2(-d[0], -d[2]); i.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])); i.prop = a.prop;
    if (a.wait <= 0 && C.cool <= 0) { i.act = 1; i.tap.act = 1; a.target = null; a.wait = rand(.5, 1.2); }
    return i;
  };
})(typeof window !== 'undefined' ? window : globalThis);
