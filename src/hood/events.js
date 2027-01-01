// Worst Neighbours Ever: everything that can happen, and everything you can be handed. No DOM and no three.js.
//
// One entry per event. The page reads the words and colours, the host runs the functions:
//   n name  c colour  s who it is about: 'lot', 'man', 'all' or 'end' (never rolled)  w how likely within its group
//   warn  seconds between the banner and it happening  d how long it lasts after that  say  the banner's second line,
//         with {p} a lot, {a} {b} people, {i} an item, {m} a body, {r} a rule filled in from the event's data
//   snd   the sound with the banner (see client.js)
//   hard  can put somebody out by itself, so not in a round's first moments
//   on    kinds of street it works on ('lots' unless it says otherwise)
//   ok(W, K)        may it be rolled now?
//   start(W, e, K)  the moment it is announced. Fills e.d; returning false calls it off
//   go(W, e, K)     once, after `warn`
//   tick(W, e, K, a)  every step after that. a: seconds since go
//   stop(W, e, K)   when it is over
// e.d holds everything other pages need to draw it and a new host needs to carry it on, as plain numbers, strings and
// lists. e._ is for the host's own notes. K is the toolbox at the top of mode.js.
//
// To add an event, add an entry here. It is announced, scheduled, sent and cleaned up like the rest.
(function (root) {
  'use strict';
  const LM = root.LM, J = LM.Jenga, N = LM.Hood, S = N.S, DT = N.DT, clamp = J.clamp;
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const ANY = ['lots', 'disc', 'tiles'], BIG = ['lots', 'disc'];

  // ---------- gear ----------
  // n name  u uses (0: lasts)  cool seconds between uses  aim: shows a crosshair  tip: how to use it
  const ITEMS = N.ITEMS = {
    bat: { n: 'Cricket bat', u: 14, cool: .6, tip: 'Swing', w: 4, use(W, m, K) { return K.swing(W, m, { reach: 2.7, cos: .35, v: 13, up: 5, block: 420, hurt: 12 }); } },
    gavel: { n: 'HOA gavel', u: 3, cool: 1.3, tip: 'Order!', w: 1, use(W, m, K) { return K.swing(W, m, { reach: 3.1, cos: .2, v: 23, up: 10, block: 1500, hurt: 30, wreck: 1 }); } },
    rocket: { n: 'Firework launcher', u: 5, cool: 1.1, aim: 1, tip: 'Fire', w: 2, use(W, m, K) { K.throw(W, m, 'rocket', 0); W.sim.cue('rocket', W.sim.feet(m), 1); } },
    snow: { n: 'Snowballs', u: 14, cool: .32, aim: 1, tip: 'Throw', w: 3, use(W, m, K) { K.throw(W, m, 'snow', .05); } },
    blower: { n: 'Leaf blower', u: 9, cool: 0, hold: 1, tip: 'Hold to blow', w: 2, use(W, m) { W.sim.blow(m, m.in.yaw); m.using = true; if (W.sim.t - (m.blew || -9) > .6) { m.blew = W.sim.t; W.sim.cue('blow', W.sim.feet(m), .8); } } },
    rod: { n: 'Fishing rod', u: 5, cool: 1.2, aim: 1, tip: 'Reel somebody in', w: 3, use(W, m, K) { return K.reel(W, m); } },
    peel: { n: 'Banana peels', u: 4, cool: .5, tip: 'Drop one', w: 2, use(W, m, K) { return K.lay(W, m, 'peel'); } },
    potion: { n: 'Swap potion', u: 3, cool: .9, aim: 1, tip: 'Throw to trade places', w: 2, use(W, m, K) { K.throw(W, m, 'potion', .1); } },
    shield: { n: 'Bubble wrap', u: 1, cool: .5, tip: 'Wrap up', w: 2, use(W, m) { m.shield = W.sim.t + 9; W.sim.cue('shield', W.sim.feet(m), 1); } },
    food: { n: 'Peace casserole', u: 3, cool: .8, tip: 'Eat', w: 3, use(W, m, K) { if (!K.heal(W, m, 35)) return false; W.sim.cue('eat', W.sim.feet(m), 1); } },
    brolly: { n: 'Golf umbrella', u: 0, tip: 'Keeps the rain off and lets you glide', w: 2 },
    shoes: { n: 'Running shoes', u: 0, tip: 'You are fast', w: 2 },
    boots: { n: 'Moon boots', u: 0, tip: 'You jump twice as high', w: 2 },
  };
  N.item = r => { const k = Object.keys(ITEMS); let n = r * k.reduce((s, i) => s + ITEMS[i].w, 0); for (const i of k) if ((n -= ITEMS[i].w) <= 0) return i; return 'bat'; };

  // Knocks a house outwards. how: how hard.
  function wreck(W, i, how) {
    const sim = W.sim, o = sim.plots[i].pose;
    for (const k of [...sim.blocks.values()]) {
      if (k.plot !== i) continue;
      const roof = (k.st >> 2 & 7) === 4;
      if (!(k.st & N.HALF) && (k.st >> 2 & 7) < 5 && Math.random() < .35) { k.st |= 1; sim.snap(k); continue; }
      const t = k.body.translation(), dx = t.x - o.x, dz = t.z - o.z, L = Math.hypot(dx, dz) || 1, f = how * (.6 + Math.random() * .6);
      if (!(k.st & N.HALF)) k.st |= 1;
      sim.kick(k, roof ? [dx / L * f * .4, how * .6, dz / L * f * .4] : [dx / L * f, how * .25, dz / L * f]);
      k.body.setAngvel({ x: Math.random() * 3 - 1.5, y: Math.random() * 2 - 1, z: Math.random() * 3 - 1.5 }, true);
    }
  }
  // Puts a new house on a lot, wherever the lot is and however it is turned.
  // o.tall: twice the height. o.over: the wrong way up.
  function build(W, i, o_) {
    const sim = W.sim, q = sim.plots[i], P = q.P, o = q.pose, style = Math.floor(Math.random() * 3);
    for (const k of [...sim.blocks.values()]) if (k.plot === i) sim.dropBlock(k);
    for (const [k, x, y, z, t] of N.house(P, P.homes[0] || [P.x, P.z], o_ ? 0 : style, o_ && o_.tall, o_ && o_.over)) sim.addBlock(N.st(k, i), N.fromPlot(o, x - P.x, y - P.y + .02, z - P.z), N.mul(o.q, t ? [0, Math.SQRT1_2, 0, Math.SQRT1_2] : [0, 0, 0, 1]));
  }
  N.wreck = wreck;
  // Shorthand for events that change one lot for good. test: which lots it suits.
  const lot = (test, go) => ({ s: 'lot', warn: 2.2, d: 0, start(W, e, K) { const i = K.lot(W, test); if (i < 0) return false; e.d.p = i; }, go(W, e, K) { const q = W.sim.plots[e.d.p]; if (q.st < 2) go(W, e.d.p, q, K, e); } });
  const at = q => [q.pose.x, q.pose.y, q.pose.z];
  // Shorthand for events about one person. ok: at least `min` people left. These go first in an event, so that its own
  // warn and d win.
  const one = min => ({ s: 'man', warn: 1.2, d: 0, ok: (W, K) => K.living(W).length >= min, start(W, e, K) { e.d.a = K.pick(K.living(W)).id; } });
  const two = () => ({ s: 'man', warn: 1.8, d: 0, ok: (W, K) => K.living(W).length > 1, start(W, e, K) { const m = K.shuffle(K.living(W)); e.d.a = m[0].id; e.d.b = m[1].id; } });
  const man = (W, id) => { const m = W.sim.men.get(id); return m && !m.out && !m.isle ? m : null; };

  N.make = { lot, one, two, man, at, build, ANY, BIG };   // for antics.js
  const EVENTS = N.EVENTS = {
    // ---------- one lot, for good ----------
    ice: { n: 'Ice Rink Permit', c: '#8fe3ff', w: 3, say: '{p} is freezing over', on: BIG, ...lot(q => q.sf !== 'ice', (W, i, q) => { W.sim.alter(i, { sf: 'ice' }); if (q.P.h < 7 && !q.h) W.sim.key_(i, 'h', Math.min(6.35, q.pose.h * 1.08), 0, 2); W.sim.cue('freeze', at(q), 1); }) },
    lava: { hard: 1, n: 'Underfloor Heating', c: '#ff5a26', w: 3, say: '{p} is about to be lava. Stand on something wooden', ...lot(q => q.sf !== 'lava', (W, i, q) => { W.sim.alter(i, { sf: 'lava' }); W.sim.cue('sizzle', at(q), 1); }), warn: 3 },
    bounce: { n: 'Trampoline Lawn', c: '#ff7ad1', w: 3, say: '{p} is now a trampoline', on: BIG, ...lot(q => q.sf !== 'bounce', (W, i, q) => { W.sim.alter(i, { sf: 'bounce' }); W.sim.cue('boing', at(q), 1); }) },
    glue: { n: 'Wet Cement', c: '#b9b4a8', w: 2, say: 'Somebody re-laid {p} and it has not set', on: BIG, ...lot(q => q.sf !== 'glue', (W, i, q) => { W.sim.alter(i, { sf: 'glue' }); W.sim.cue('splash', at(q), 1); }) },
    shrink: { n: 'Boundary Dispute', c: '#ffb13d', w: 3, say: '{p} lost. It is getting smaller', on: BIG, ...lot(q => q.pose.h > 2.6, (W, i, q) => { W.sim.key_(i, 'h', Math.max(2.2, q.pose.h * .64), 0, 4); W.sim.cue('shrink', at(q), 1); }) },
    expand: { n: 'Extension Approved', c: '#5fd35f', w: 2, say: '{p} is getting bigger', ...lot(q => q.pose.h < 6 && q.P.h < 7, (W, i, q) => { W.sim.key_(i, 'h', Math.min(6.35, q.pose.h * 1.32), 0, 4); W.sim.cue('grow', at(q), 1); }) },
    raise: { n: 'Moving Up in the World', c: '#ffd84a', w: 2, say: '{p} is going up', ...lot(q => q.pose.y < 6, (W, i, q) => { W.sim.key_(i, 'y', q.pose.y - q.P.y + 3, 0, 5); W.sim.cue('grind', at(q), 1); }) },
    lower: { n: 'Property Slump', c: '#a98bff', w: 2, say: '{p} is going down', ...lot(q => q.pose.y > -4, (W, i, q) => { W.sim.key_(i, 'y', q.pose.y - q.P.y - 3.2, 0, 5); W.sim.cue('grind', at(q), 1); }) },
    hole: { n: 'Sinkhole', c: '#8c6a4c', w: 3, say: 'A hole is opening under {p}', on: BIG, ...lot(q => !q.ho && !q.mt && q.pose.h > 3.4, (W, i, q, K) => { const b = q.pose.h - 3; W.sim.alter(i, { ho: [W.sim.t, r1(K.rand(-b, b) * .8), r1(K.rand(-b, b) * .8), r1(Math.min(2.1, q.pose.h * .42))] }); W.sim.cue('rumble', at(q), 1); }) },
    demolish: { n: 'Demolition Order', c: '#ff7a2e', w: 3, say: 'The house on {p} is coming down', ...lot((q, W, K) => K.housed(W, q.i) > 8, (W, i, q) => { wreck(W, i, 6); W.sim.cue('boom', at(q), .8); W.sim.cue('rumble', at(q), 1); }) },
    rock: { n: 'Subsidence', c: '#d9a066', w: 3, say: '{p} is not level any more', ...lot(q => !q.tl, (W, i, q, K) => { W.sim.alter(i, { tl: [W.sim.t, r2(K.rand(0, 6.28)), q.P.h > 7 ? .16 : .24] }); W.sim.cue('creak', at(q), 1); }) },
    spin: { n: 'Revolving Lot', c: '#ff5fa2', w: 3, say: '{p} has started to turn', ...lot(q => !q.sp && q.P.h < 7, (W, i, q, K) => { W.sim.alter(i, { sp: [W.sim.t, r2((Math.random() < .5 ? -1 : 1) * K.rand(.55, 1))] }); W.sim.cue('grind', at(q), 1); }) },
    hill: { n: 'Surprise Hill', c: '#7bbf4f', w: 2, say: 'Something is coming up under {p}', ...lot(q => !q.mt && !q.ho && q.pose.h > 3.8, (W, i, q) => { W.sim.alter(i, { mt: W.sim.t }); W.sim.cue('rumble', at(q), 1); }) },
    lowg: { n: 'Private Moon', c: '#b28cff', w: 2, say: '{p} has its own gravity now. Not much of it', ...lot(q => !q.lg, (W, i, q) => { W.sim.alter(i, { lg: 1 }); W.sim.cue('grow', at(q), 1); }) },
    rocket: { n: 'Loft in Space', c: '#6f8cff', w: 2, warn: 5, d: 46, say: '{p} takes off in five seconds. All aboard', s: 'lot', snd: 'siren',
      start(W, e, K) { const i = K.lot(W, q => !q.y && !q.sp && q.P.h < 7); if (i < 0) return false; e.d.p = i; },
      go(W, e, K) { const t = W.sim.t, i = e.d.p; if (!W.sim.alter(i, { y: [t, 0, t + 7, 15, t + 36, 15, t + 46, 0], lg: 1 })) { e.t1 = t; return; } W.sim.cue('rocket', at(W.sim.plots[i]), 1); for (let n = 0; n < 2; n++) K.crate(W, i); },
      stop(W, e) { W.sim.alter(e.d.p, { lg: 0 }); } },
    drone: { n: 'Neighbourhood Watch', c: '#ff4d5e', w: 2, warn: 2.5, d: 34, say: 'A security drone guards {p}. It shoots whoever is nearest', s: 'lot', on: BIG,
      start(W, e, K) { const i = K.lot(W, () => true); if (i < 0) return false; e.d.p = i; e.d.z = []; },
      tick(W, e, K, a) {
        const sim = W.sim, q = sim.plots[e.d.p], n = e._; if (q.st >= 2) { e.t1 = sim.t; return; }
        const from = [q.pose.x, q.pose.y + 7, q.pose.z];
        if (!n.at) n.at = sim.t + .4;
        if (sim.t < n.at) return;
        if (!e.d.m) {   // pick somebody and light them up first
          let best = null, bd = 18; for (const m of K.living(W)) { const p = sim.feet(m), D = Math.hypot(p[0] - from[0], p[2] - from[2]); if (D < bd && !m.duel) { bd = D; best = m; } }
          if (!best) { n.at = sim.t + 1; return; }
          e.d.m = best.id; n.at = sim.t + 1.2; sim.cue('beep', sim.feet(best), 1); return;
        }
        const m = man(W, e.d.m); e.d.m = ''; n.at = sim.t + 2;
        if (!m) return;
        const p = sim.feet(m), v = [p[0] - from[0], p[1] + 1 - from[1], p[2] - from[2]], L = Math.hypot(...v), h = sim.world.castRay(new sim.R.Ray({ x: from[0], y: from[1], z: from[2] }, { x: v[0] / L, y: v[1] / L, z: v[2] / L }), L, true), w = h && sim.owner.get(h.collider.handle);
        e.d.z = [m.id, r2(sim.t)]; sim.cue('zap', p, 1);
        if (w && w.man === m) { const H = Math.hypot(v[0], v[2]) || 1; sim.push(m, [v[0] / H * 8, 4, v[2] / H * 8], .5); K.hurt(W, m, 13); } else if (w && w.block) sim.harm(w.block);
      } },
    nuke: { hard: 1, n: 'Backyard Warhead', c: '#ffe14a', w: 1, warn: 14, d: .1, say: 'Something large is ticking on {p}. Get away from it', s: 'lot', snd: 'siren', on: ['lots'],
      ok: (W, K) => K.lots(W).length > 3 && W.clock > 25,
      start(W, e, K) { const i = K.lot(W, q => !q.mt); if (i < 0) return false; e.d.p = i; },
      go(W, e, K) { const q = W.sim.plots[e.d.p]; if (q.st >= 2) return; K.boom(W, [q.pose.x, q.pose.y + .5, q.pose.z], { r: 17, v: 21, hurt: 95, wreck: 9, big: 1 }); W.sim.drop(e.d.p); } },
    gnomes: { n: 'Gnome Infestation', c: '#e2493b', w: 2, say: 'The gnomes on {p} explode. Tread carefully', on: BIG, ...lot(() => true, (W, i, q, K) => { for (let n = 0; n < 4; n++) K.scatter(W, 'gnome', i); W.sim.cue('spawn', at(q), 1); }) },
    repo: { hard: 1, n: 'Repossession', c: '#ff3b3b', w: 2, warn: 4, d: 0, say: 'The bank is taking {p} back', s: 'lot', snd: 'siren',
      ok: (W, K) => K.lots(W).length > Math.max(2, K.living(W).length * .7),
      start(W, e, K) { const i = K.lot(W, () => true); if (i < 0) return false; e.d.p = i; W.sim.warn(i); W.sim.cue('creak', at(W.sim.plots[i]), 1); },
      go(W, e) { W.sim.drop(e.d.p); } },
    strike: { hard: 1, n: 'Falling Satellite', c: '#ff8a3c', w: 2, warn: 3.4, d: .1, say: 'It is coming down on {p}', s: 'lot', snd: 'siren', on: BIG,
      start(W, e, K) { const i = K.lot(W, () => true); if (i < 0) return false; const h = W.sim.plots[i].pose.h - 2; e.d.p = i; e.d.x = r1(K.rand(-h, h) * .6); e.d.z = r1(K.rand(-h, h) * .6); },
      go(W, e, K) {
        const sim = W.sim, q = sim.plots[e.d.p]; if (q.st >= 2) return;
        const p = N.fromPlot(q.pose, e.d.x, .3, e.d.z); K.boom(W, p, { r: 7.5, v: 17, hurt: 48, wreck: 5, big: 1 });
        if (!q.ho && !q.mt && q.pose.h > 3.2) sim.alter(e.d.p, { ho: [sim.t - 1.4, e.d.x, e.d.z, 1.6] });
      } },
    prefab: { n: 'Flat-pack House', c: '#6fd0c0', w: 2, say: 'A new house for {p}, some screws missing', ...lot((q, W, K) => q.P.homes.length === 1 && !q.ho && !q.mt && q.pose.h > 4.7 && K.housed(W, q.i) < 10, (W, i, q) => { build(W, i); W.sim.cue('spawn', at(q), 1); W.sim.events.push({ t: 'poof', x: q.pose.x, y: q.pose.y + 1.5, z: q.pose.z }); }) },
    termites: { n: 'Termites', c: '#c08a4a', w: 2, warn: 1.5, d: 9, say: 'Something is eating the house on {p}', s: 'lot',
      start(W, e, K) { const i = K.lot(W, (q, W) => K.housed(W, q.i) > 8); if (i < 0) return false; e.d.p = i; },
      tick(W, e, K) { const n = e._; if ((n.w = (n.w || 0) - DT) > 0) return; n.w = .4; const all = [...W.sim.blocks.values()].filter(k => k.plot === e.d.p && !(k.st & N.HALF)); if (all.length) W.sim.harm(K.pick(all)); else e.t1 = W.sim.t; } },

    // ---------- one or two people ----------
    gear: { ...one(1), n: 'Special Offer', c: '#ffcf3f', w: 7, say: '{a} got {i}', on: ANY, warn: .4,
      start(W, e, K) { const all = K.living(W), some = all.filter(m => !m.it); e.d.a = K.pick(some.length ? some : all).id; e.d.i = N.item(Math.random()); }, go(W, e, K) { const m = man(W, e.d.a); if (m) K.give(W, m, e.d.i); } },
    grow: { ...one(2), n: 'Growth Spurt', c: '#79c93b', w: 2, say: '{a} is now {m}', on: ANY,
      start(W, e, K) { const m = K.living(W).filter(m => !m.mo); if (!m.length) return false; e.d.a = K.pick(m).id; e.d.m = K.pick(N.BODIES); }, go(W, e, K) { const m = man(W, e.d.a); if (m) K.become(W, m, e.d.m); } },
    flu: { ...one(3), n: 'Neighbourhood Flu', c: '#9adf3a', w: 2, d: 24, say: '{a} is patient zero. Keep your distance', on: ANY,
      go(W, e) { const m = man(W, e.d.a); if (m) { m.flu = W.sim.t + 13; m.had = e.t0; } },
      tick(W, e, K) {
        const sim = W.sim, men = K.living(W);
        for (const m of men) if (m.flu > sim.t) {
          if (Math.random() < DT * .7) sim.cue('cough', sim.feet(m), .8);
          m.sick = (m.sick || 0) + DT; if (m.sick > 1) { m.sick -= 1; K.hurt(W, m, 3, '', 1); }
          const p = sim.feet(m); for (const o of men) if (o !== m && o.had !== e.t0) { const q = sim.feet(o); if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1.9) { o.flu = sim.t + 13; o.had = e.t0; sim.cue('cough', q, 1); } }
        }
      },
      stop(W) { for (const m of W.sim.men.values()) m.flu = 0; } },
    parcel: { ...one(2), hard: 1, n: 'Suspicious Parcel', c: '#f2c230', w: 3, warn: 0, d: 13, say: '{a} has it. Touch or hit somebody to pass it on', on: ANY, snd: 'siren',
      go(W, e) { e.d.f = 0; },
      tick(W, e, K, a) {
        const sim = W.sim, n = e._; let m = man(W, e.d.a);
        if (!m) { const all = K.living(W); if (all.length < 2) { e.t1 = sim.t; return; } m = K.pick(all); e.d.a = m.id; e.d.f = 0; n.t = sim.t; }
        const p = sim.feet(m), left = e.t1 - sim.t;
        if (sim.t > (n.beep || 0)) { n.beep = sim.t + clamp(left / 9, .12, 1); sim.cue('tick', p, 1); }
        if (left <= DT) { K.boom(W, [p[0], p[1] + .8, p[2]], { r: 6, v: 15, hurt: 30, wreck: 3.2, skip: m }); K.hurt(W, m, 100, m.parcelBy || ''); return; }
        if (sim.t - (n.t || -9) < .9) return;
        for (const o of K.living(W)) { if (o === m || !!o.duel !== !!m.duel) continue; const q = sim.feet(o); if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1.25) { pass(W, e, m, o); break; } }
      } },
    run: { ...one(2), n: 'Takeaway Run', c: '#ff9d3b', w: 2, warn: .8, d: 20, say: '{a} has 20 seconds to deliver to {p}',
      start(W, e, K) {
        const sim = W.sim, m = K.shuffle(K.living(W).filter(m => m.at >= 0)); for (const o of m) { const p = sim.plots[o.at].pose, far = K.lots(W).filter(i => { const q = sim.plots[i].pose, D = Math.hypot(q.x - p.x, q.z - p.z); return i !== o.at && D > 11 && D < 30 && q.y - p.y < 2.4; }); if (far.length) { e.d.a = o.id; e.d.p = K.pick(far); return; } }
        return false;
      },
      tick(W, e, K) { const m = man(W, e.d.a), q = W.sim.plots[e.d.p]; if (!m) { e.t1 = W.sim.t; return; } if (q.st >= 2) { e._.won = true; e.t1 = W.sim.t; return; } if (m.at === e.d.p && m.og) { e._.won = true; e.t1 = W.sim.t; K.heal(W, m, 40); K.give(W, m, N.item(Math.random())); W.sim.cue('good', W.sim.feet(m), 1); } },
      stop(W, e, K) { const m = man(W, e.d.a); if (m && !e._.won) { W.sim.cue('bad', W.sim.feet(m), 1); W.sim.push(m, [0, 8, 0], .4); K.hurt(W, m, 55); } } },
    fuse: { ...one(2), hard: 1, n: 'Short Fuse', c: '#ff5141', w: 2, warn: 0, d: 9, say: '{a} is about to lose their temper', on: ANY,
      tick(W, e, K) {
        const sim = W.sim, m = man(W, e.d.a), n = e._; if (!m) { e.t1 = sim.t; return; }
        const left = e.t1 - sim.t; if (sim.t > (n.beep || 0)) { n.beep = sim.t + clamp(left / 7, .15, 1); sim.cue('tick', sim.feet(m), .8); }
        if (left <= DT) { const p = sim.feet(m); K.boom(W, [p[0], p[1] + .4, p[2]], { r: 8, v: 17, hurt: 30, wreck: 3.5, by: m.id, skip: m }); sim.push(m, [0, 11, 0], .3); K.hurt(W, m, 20); }
      } },
    swap: { ...two(), n: 'House Swap', c: '#3f8de0', w: 2, say: '{a} and {b} trade places', on: ANY, go(W, e, K) { const a = man(W, e.d.a), b = man(W, e.d.b); if (a && b) {K.deeds(W,a,b);K.trade(W, a, b);} } },
    feud: { ...two(), n: 'Neighbour Feud', c: '#e8473c', w: 2, d: 18, say: '{a} and {b} are tied together', on: ANY, ok: (W, K) => K.living(W).length > 1 && !W.sim.rope,
      go(W, e) { const a = man(W, e.d.a), b = man(W, e.d.b); if (!a || !b || a.duel || b.duel) { e.t1 = W.sim.t; return; } const p = W.sim.feet(a), q = W.sim.feet(b); W.sim.tie(a, b, Math.max(5, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))); e.d.l = 1; },
      // the rope winds in, wherever the two of them were
      tick(W, e) { const R = W.sim.rope, a = man(W, e.d.a), b = man(W, e.d.b); if (!a || !b || !R) { e.t1 = W.sim.t; return; } const p = a.body.translation(), q = b.body.translation(), v = [q.x - p.x, q.y - p.y, q.z - p.z], L = Math.hypot(...v); if (L > 6) for (const [m, s] of [[a, 1], [b, -1]]) { const u = m.body.linvel(), k = 14 * DT * s / L; m.body.setLinvel({ x: u.x + v[0] * k, y: u.y + v[1] * k * .5, z: u.z + v[2] * k }, true); } },
      stop(W) { W.sim.untie(); } },
    bounty: { ...one(3), n: 'Most Wanted', c: '#ffb400', w: 2, warn: .5, d: 26, say: 'Two points for knocking out {a}', on: ANY, stop(W, e, K) { const m = man(W, e.d.a); if (m) { K.heal(W, m, 40); K.score(W, m.id, 1); W.sim.cue('good', W.sim.feet(m), 1); } } },
    noisy: { ...one(2), n: 'Noisy Neighbour', c: '#e04fb5', w: 2, warn: 1, d: 13, say: '{a} bought a subwoofer', on: ANY,
      tick(W, e) { const sim = W.sim, m = man(W, e.d.a), n = e._; if (!m) { e.t1 = sim.t; return; } if (sim.t < (n.at || 0)) return; n.at = sim.t + 1.5; const p = sim.feet(m); sim.blast([p[0], p[1] + .5, p[2]], 9, 11, m.id, m, 0); sim.cue('thump', p, 1); e.d.l = r2(sim.t); } },
    eject: { ...one(1), n: 'Ejector Sofa', c: '#4fb0ff', w: 2, warn: 2, d: 0, say: '{a} sat down on the wrong one', go(W, e, K) { const m = man(W, e.d.a); if (!m) return; const a = K.rand(0, 6.28); W.sim.push(m, [Math.cos(a) * 4.5, W.sim.K.jump * 2.3, Math.sin(a) * 4.5], .35); W.sim.cue('boing', W.sim.feet(m), 1); } },
    lottery: { ...one(1), n: 'Lottery Win', c: '#57e7a0', w: 1, warn: .4, d: 0, say: '{a} is healed and gets {i}', on: ANY, start(W, e, K) { const m = K.living(W).sort((a, b) => W.hs.pl[a.id].hp - W.hs.pl[b.id].hp)[0]; e.d.a = m.id; e.d.i = N.item(Math.random()); }, go(W, e, K) { const m = man(W, e.d.a); if (!m) return; K.heal(W, m, 200); K.give(W, m, e.d.i); W.sim.cue('good', W.sim.feet(m), 1); } },
    permit: { n: 'Crane Licence', c: '#ff7a2e', w: 1, warn: 0, d: 16, say: '{a} is on the crane with three shots', s: 'man', ok: (W, K) => !W.crane && W.L.gm !== 'hill' && K.living(W).filter(m => !m.duel).length > 2,
      start(W, e, K) {
        const sim = W.sim, tied = sim.rope ? [sim.rope.a, sim.rope.b] : [], m = K.pick(K.living(W).filter(m => !m.duel && !tied.includes(m))); if (!m) return false;
        const held = [m.it, m.n, m.mo]; sim.dropMan(m); W.crane = { id: m.id, shots: 3, cool: 1, prop: 0, yaw: 0, pitch: -.45, held }; e.d.a = m.id;
      },
      tick(W, e, K) {
        const sim = W.sim, C = W.crane, pl = C && W.hs.pl[C.id];
        if (!C || !pl || pl.al !== 1 || pl.on === 0) { e.t1 = sim.t; return; }
        const i = C.in || N.blank();
        C.yaw = clamp(Math.atan2(Math.sin(i.yaw), Math.cos(i.yaw)), -1, 1); C.pitch = clamp(i.pitch, -1, .15); C.prop = clamp(i.prop | 0, 0, N.CRANE.length - 1);
        C.cool = Math.max(0, C.cool - DT);
        if (i.tap && i.tap.act && C.cool <= 0 && C.shots > 0 && W.hs.ph === 'play') {
          const type = N.CRANE[C.prop], d = N.PROPS[type], to = N.aim(sim.list(), W.L, C.yaw, C.pitch), a = [W.L.crane.x, W.L.crane.y - .5, W.L.crane.z - 2.4];
          const s = sim.addShot(type, a, J.lob(a, to.p, d.v * .8, sim.K.g), null, undefined, .5);
          s.by = C.id; s.body.setAngvel({ x: K.rand(-2, 2), y: K.rand(-2, 2), z: K.rand(-2, 2) }, true);
          C.shots--; C.cool = 1.4; sim.cue('launch', a, 1);
          if (!C.shots) e.t1 = Math.min(e.t1, sim.t + 2.5);
        }
      },
      stop(W, e, K) { const C = W.crane; W.crane = null; if (C) K.back(W, C.id, C.held); } },

    // ---------- everybody ----------
    crates: { n: 'Supply Drop', c: '#4fbf52', w: 4, warn: .3, d: 0, s: 'all', say: 'Crates on the lawns. First come, first served', on: ANY, snd: 'good', go(W, e, K) { const n = Math.min(8, Math.ceil(K.living(W).length * .7) + 1), l = K.shuffle(K.lots(W)); for (let i = 0; i < n && l.length; i++) K.crate(W, l[i % l.length]); } },
    gift: { n: 'Same-Day Delivery', c: '#ffcf3f', w: 3, warn: .4, d: 0, s: 'all', say: 'Everybody gets {i}', on: ANY, snd: 'good', start(W, e, K) { e.d.i = K.pick(['bat', 'bat', 'snow', 'rocket', 'peel', 'rod', 'blower', 'boots', 'potion', 'brolly']); }, go(W, e, K) { for (const m of K.living(W)) K.give(W, m, e.d.i); } },
    rain: { hard: 1, n: 'Acid Rain', c: '#a8f52f', w: 3, warn: 3.5, d: 13, s: 'all', say: 'Get under a roof. The roofs won’t last', snd: 'siren', ok: W => W.L.kind === 'lots',
      tick(W, e, K) {
        const sim = W.sim, n = e._; if (sim.t < (n.at || 0)) return; n.at = sim.t + .5; n.k = (n.k || 0) + 1;
        const roofs = [...sim.blocks.values()].filter(k => (k.st >> 2 & 7) === 4 && !(k.st & N.HALF)); for (let i = 0; i < 1 + roofs.length / 14 && roofs.length; i++) sim.harm(K.pick(roofs));
        if (n.k % 2) for (const m of K.living(W)) if (!m.duel && m.it !== 'brolly' && !sim.roofed(m, sim.feet(m))) K.hurt(W, m, 6, '', 1);
      } },
    flood: { hard: 1, n: 'Burst Main', c: '#c9bb3a', w: 3, warn: 0, d: 25, s: 'all', say: 'The drains are coming up. Climb something', snd: 'siren', ok: W => !W.sea,
      start(W, e, K) { const sim = W.sim, y = K.living(W).map(m => m.at >= 0 ? sim.plots[m.at].pose.y : 0).sort((a, b) => a - b), top = (y[y.length >> 1] || 0) + 1.35, t = sim.t; W.sea = ['acid', t, -11, t + 6, top - 1.6, t + 10, top, t + 17, top, t + 24, -12].map(v => typeof v === 'number' ? r2(v) : v); e.d.y = r2(top); },
      stop(W) { if (W.sea && W.sea[0] === 'acid') W.sea = null; } },
    snow: { n: 'Freak Blizzard', c: '#cfe9ff', w: 2, warn: 2.5, d: 16, s: 'all', say: 'The wind will have you off the edge. Get indoors', on: BIG, mods: [1, .28],
      start(W, e, K) { const a = K.rand(0, 6.28); e.d.wind = [r1(Math.cos(a) * 9), r1(Math.sin(a) * 9)]; W.sim.cue('wind', [0, 4, 0], 1); },
      tick(W, e, K) { const sim = W.sim, n = e._; if (sim.t < (n.at || 0)) return; n.at = sim.t + 1; for (const m of K.living(W)) if (!m.duel && !sim.roofed(m, sim.feet(m))) K.hurt(W, m, 3, '', 1); } },
    dark: { n: 'Power Cut', c: '#7d86b8', w: 2, warn: 1, d: 15, s: 'all', say: 'Mind the gap', on: ANY },
    bombs: { hard: 1, n: 'Fireworks Accident', c: '#ff6040', w: 3, warn: .6, d: 13, s: 'all', say: 'Get out of the red circles', on: ANY, snd: 'siren', start(W, e) { e.d.m = []; },
      tick(W, e, K, a) {
        const sim = W.sim, n = e._; N.falling(W, e, K);
        if (sim.t < (n.at || 0) || sim.t > e.t1 - 2.2) return; n.at = sim.t + 1.05;
        const men = K.living(W).filter(m => !m.duel), l = K.lots(W);
        for (let i = 0; i < 1 + Math.ceil(men.length / 3); i++) {
          const p = i % 2 || !men.length ? null : sim.feet(K.pick(men)), q = sim.plots[K.pick(l)]; if (!p && !q) continue;
          const x = p ? p[0] + K.rand(-1, 1) : q.pose.x + K.rand(-1, 1) * q.pose.h, z = p ? p[2] + K.rand(-1, 1) : q.pose.z + K.rand(-1, 1) * q.pose.h, u = sim.plotUnder([x, p ? p[1] + .5 : q.pose.y + .5, z]); if (u < 0) continue;
          e.d.m.push([r1(x), r1(sim.plots[u].pose.y), r1(z), r2(sim.t + 1.9)]);
        }
      } },
    auction: {n:'Property Auction',c:'#d2ad28',w:2,warn:3,d:10,s:'all',snd:'good',on:['lots'],
      say:'Tap action to bid 5 HP on {p}. Highest bidder swaps deeds.',
      start(W,e,K){const pool=K.living(W).filter(m=>W.L.own.includes(m.id));if(pool.length<2)return false;
        e.d.p=W.hs.pl[K.pick(pool).id].pt;e.d.bid=0;},
      tick(W,e,K){for(const m of K.living(W)){
        const p=W.hs.pl[m.id];if(m.in.tap?.act && m.id!==e.d.leader && p.pt!==e.d.p && p.hp>e.d.bid+5){e.d.bid+=5;e.d.leader=m.id;W.sim.cue('good',W.sim.feet(m),.7);}
      }},
      stop(W,e,K){const m=man(W,e.d.leader),other=man(W,W.L.own[e.d.p]);
        if(m&&other&&W.hs.pl[m.id].hp>e.d.bid){W.hs.pl[m.id].hp-=e.d.bid;K.deeds(W,m,other);K.trade(W,m,other);}}},
    fraud:{n:'Insurance Fraud',c:'#e49032',w:2,warn:3,d:16,s:'all',snd:'siren',on:['lots'],
      say:'Wreck half your house with rockets for 30 HP and a shield',
      go(W,e,K){e.d.counts={};for(const m of K.living(W)){const pt=W.hs.pl[m.id].pt;e.d.counts[m.id]=K.housed(W,pt);K.give(W,m,'rocket');}},
      stop(W,e,K){for(const m of K.living(W)){const old=e.d.counts?.[m.id];if(old&&K.housed(W,W.hs.pl[m.id].pt)<=old/2){
        K.heal(W,m,30);m.shield=W.sim.t+6;W.sim.cue('good',W.sim.feet(m),1);
      }}}},
    siege:{n:'Home Invasion',c:'#ab4374',w:2,warn:5,d:15,s:'all',snd:'siren',on:['lots'],
      say:'Get under your roof and hold action to barricade against the swarm',
      tick(W,e,K,a){if(a<(e._.next||0))return;e._.next=a+2;
        for(const m of K.living(W)){const p=W.sim.feet(m),safe=W.sim.roofed(m,p)&&m.in.act;
          if(!safe){K.hurt(W,m,8,'',true);W.sim.cue('break',p,.6);}
          else W.sim.cue('good',p,.35);
        }}},
    sale: { n: 'Garage Sale', c: '#4fbf52', w: 2, warn: 1.5, d: 11, s: 'all', say: 'Everything must go. From a great height', on: ANY,
      tick(W, e, K) { const n = e._, sim = W.sim; if ((n.w = (n.w || 0) - DT) > 0) return; n.w = .42; const men = K.living(W).filter(m => !m.duel), q = sim.plots[K.pick(K.lots(W))]; let x, z; if (men.length && Math.random() < .6) { const p = sim.feet(K.pick(men)); x = p[0] + K.rand(-2.5, 2.5); z = p[2] + K.rand(-2.5, 2.5); } else if (q) { x = q.pose.x + K.rand(-4, 4); z = q.pose.z + K.rand(-4, 4); } else return; const s = sim.addShot(K.pick(N.SALE), [x, K.rand(20, 27), z], [K.rand(-1, 1), -5, K.rand(-1, 1)], null, undefined, .4); s.body.setAngvel({ x: K.rand(-3, 3), y: K.rand(-3, 3), z: K.rand(-3, 3) }, true); } },
    tornado: { hard: 1, n: 'Twister Warning', c: '#7b6fd6', w: 2, warn: 1.5, d: 13, s: 'all', say: 'It takes houses, and people', snd: 'siren', on: BIG,
      start(W, e, K) { const L = W.L, a = K.rand(0, 6.28), R = Math.hypot(L.hx, L.hz) + 5, turn = K.rand(-.7, .7); e.d.w = [7, r1(Math.cos(a) * R), r1(Math.sin(a) * R), r1(-Math.cos(a + turn) * R), r1(-Math.sin(a + turn) * R), r1(K.rand(2, 5))]; W.sim.cue('wind', [0, 4, 0], 1); },
      tick(W, e, K, a) { const k = a / 13, [x, z] = N.twisterAt(e.d.w, k); W.sim.twist(x, z, 7 * (k < .1 ? k * 10 : k > .9 ? Math.max(0, 1 - k) * 10 : 1)); } },
    surge: { n: 'Live Wires', c: '#ffe63c', w: 2, warn: 0, d: 12.3, s: 'all', say: 'The lawns are electric. Jump on the beat, or stand on wood', on: ANY,
      tick(W, e, K, a) { const n = Math.floor(a / 3); if (n <= (e._.n || 0)) return; e._.n = n; W.sim.cue('zap', [0, 1, 0], 1); W.sim.cue('thump', [0, 1, 0], 1); for (const m of K.living(W)) if (m.og && m.under === 'lawn' && !m.duel) { W.sim.push(m, [0, 8, 0], .25); K.hurt(W, m, 14); } } },
    hoa: { n: 'HOA Notice', c: '#2bb3a3', w: 2, warn: 3, d: 11, s: 'all', say: '{r}. The drone is watching', on: ANY,
      start(W, e, K) { e.d.r = K.pick(Object.keys(N.RULES).filter(r => r !== W.lastRule && (r !== 'indoors' || W.L.kind === 'lots' && !W.ev.some(o => o.k === 'flood')))); W.lastRule = e.d.r; e.d.z = []; },
      tick(W, e, K, a) {
        const sim = W.sim, r = e.d.r;
        for (const m of K.living(W)) {
          if (m.duel) continue; const p = sim.feet(m), i = m.in || N.blank(); m.still = m.spd < .6 && m.og ? (m.still || 0) + DT : 0;
          const bad = r === 'nojump' ? m.ground > .13 : r === 'move' ? m.still > 1.6 : r === 'nosprint' ? i.run && m.og && m.spd > J.S.walk + .4 : a > 2.5 && m.og && !sim.roofed(m, p);
          if (!bad || sim.t - (m.zapT || -9) < 2.4) continue;
          const v = K.rand(0, 6.28); m.zapT = sim.t; m.still = 0; sim.push(m, [Math.cos(v) * 7, 6, Math.sin(v) * 7], .6); sim.cue('zap', [p[0], p[1] + 1, p[2]], 1); e.d.z = [m.id, r2(sim.t)]; K.hurt(W, m, 15);
        }
      } },
    chairs: { hard: 1, n: 'Open House', c: '#3ddc84', w: 2, warn: 13, d: .1, s: 'all', say: 'Get to a green lot before the bell', snd: 'siren', ok: (W, K) => W.L.kind === 'lots' && W.L.gm !== 'share' && K.lots(W).length > 3 && K.living(W).length > 1,
      start(W, e, K) { const n = K.living(W).length, l = K.shuffle(K.lots(W).filter(i => { const q = W.sim.plots[i]; return q.pose.y - q.P.y < 1 && !q.y; })); if (!l.length) return false; e.d.s = l.slice(0, Math.max(1, Math.ceil(n / 4))); },
      go(W, e, K) { for (const m of K.living(W)) { if (m.duel || e.d.s.includes(m.at)) continue; const p = W.sim.feet(m); m.zapT = W.sim.t; W.sim.cue('zap', p, 1); W.sim.push(m, [K.rand(-5, 5), 9, K.rand(-5, 5)], .5); K.hurt(W, m, 45); } W.sim.cue('good', [0, 4, 0], 1); } },
    duel: { hard: 1, n: 'Take It Upstairs', c: '#ff3f6c', w: 2, warn: 2.2, d: 22, s: 'all', say: '{a} and {b} settle it on the roof. The loser is out', on: ANY, ok: (W, K) => K.living(W).length > 2 && !W.sim.rope && !W.ev.some(e => e.k === 'permit'),
      start(W, e, K) { const m = K.shuffle(K.living(W)); e.d.a = m[0].id; e.d.b = m[1].id; },
      go(W, e, K) { const I = S.duel, n = e._, a = man(W, e.d.a), b = man(W, e.d.b); if (!a || !b) { e.t1 = W.sim.t; return; } n.on = 1; for (const [m, s] of [[a, -1], [b, 1]]) { n[m.id] = [m.it, m.n]; m.duel = true; W.sim.place(m, [I.x + s * 3.4, I.y + .05, I.z], s * Math.PI / 2); W.sim.cue('swap', [I.x, I.y, I.z], 1); m.it = 'bat'; m.n = 40; m.cool = 1; m.by = ''; } },
      tick(W, e, K) {
        const sim = W.sim, a = sim.men.get(e.d.a), b = sim.men.get(e.d.b), lost = m => !m || m.isle || m.out || !m.duel || sim.feet(m)[1] < S.duel.y - 3;
        if (!lost(a) && !lost(b)) return;
        e.t1 = sim.t;
        for (const [m, o] of [[a, b], [b, a]]) if (m && lost(m) && m.duel && !m.isle) { if (o) { m.by = o.id; m.byT = sim.t; } K.kill(W, m, 'duel'); }
      },
      stop(W, e, K) { for (const id of [e.d.a, e.d.b]) { const m = man(W, id); if (!m || !m.duel) continue; const o = W.sim.men.get(id === e.d.a ? e.d.b : e.d.a), tie = o && o.duel; [m.it, m.n] = e._[id] || ['', 0]; m.duel = false; W.sim.place(m, K.home(W, id, 1), 0); W.sim.cue('swap', W.sim.feet(m), 1); if (tie && W.hs.ph === 'play') { K.hurt(W, m, Math.min(30, W.hs.pl[id].hp - 1)); e._.tie = 1; } } } },
    moon: { n: 'Zero-G Zoning', c: '#b28cff', w: 2, warn: 1.2, d: 13, s: 'all', say: 'Gravity is now optional', on: ANY, mods: [.34, 1] },
    quake: { n: 'Earthquake', c: '#c98f5a', w: 2, warn: 1.2, d: 8, s: 'all', say: 'Hold on to something', on: BIG,
      tick(W, e, K) {
        const sim = W.sim, n = e._; if (sim.t < (n.at || 0)) return; n.at = sim.t + .5; sim.cue('rumble', [0, 0, 0], .8);
        const all = [...sim.blocks.values()], a = K.rand(0, 6.28); for (const k of all) sim.kick(k, [Math.cos(a) * 1.7, .9, Math.sin(a) * 1.7]);
        for (let i = 0; i < 1 + all.length / 60 && all.length; i++) sim.harm(K.pick(all));
        for (const m of K.living(W)) if (m.og && !m.duel) sim.push(m, [Math.cos(a) * 3.4, 2, Math.sin(a) * 3.4], .16);
      } },
    king: { n: 'King of the Lawn', c: '#ffc534', w: 1, warn: 0, d: 18, s: 'all', say: 'Stand on {p} for points and health', ok: (W, K) => W.L.kind === 'lots' && K.living(W).length > 1,
      start(W, e, K) { const i = K.lot(W, q => q.pose.y - q.P.y < 1.2 && q.sf !== 'lava'); if (i < 0) return false; e.d.p = i; e._.s = {}; },
      tick(W, e, K) { if (W.sim.plots[e.d.p].st >= 2) { e.t1 = W.sim.t; return; } const s = e._.s = e._.s || {}; for (const m of K.living(W)) { m.crown = m.at === e.d.p && !m.duel; if (!m.crown) continue; s[m.id] = (s[m.id] || 0) + DT; if (s[m.id] >= 4) { s[m.id] -= 4; K.score(W, m.id, 1); K.heal(W, m, 12); W.sim.cue('good', W.sim.feet(m), .6); } } },
      stop(W) { for (const m of W.sim.men.values()) m.crown = false; } },
    moveday: { n: 'Moving Day', c: '#3f8de0', w: 2, warn: 2, d: 0, s: 'all', say: 'Everybody trades places', on: ANY, ok: (W, K) => K.living(W).length > 2,
      go(W, e, K) { const m = K.shuffle(K.living(W).filter(m => !m.duel)), p = m.map(o => W.sim.feet(o)), at = m.map(o => o.og ? null : o.at); m.forEach((o, i) => { const j = (i + 1) % m.length, q = p[j]; W.sim.place(o, q[1] < -3 || at[j] === -1 ? K.home(W, o.id, 1) : [q[0], q[1] + .1, q[2]]); W.sim.cue('swap', q, .8); }); } },
    bigfew: { n: 'Something in the Water', c: '#8ce04a', w: 1, warn: 1.5, d: 0, s: 'all', say: 'Everybody is {m}', on: ANY, start(W, e, K) { e.d.m = K.pick(N.BODIES); }, go(W, e, K) { for (const m of K.living(W)) K.become(W, m, e.d.m); } },

    // ---------- how a round ends if nobody else ends it ----------
    tide: { n: 'Rising Damp', c: '#ff3b3b', warn: 0, d: 999, s: 'end', say: 'It is coming up and it is not stopping. Get high, or get even', snd: 'siren' },
  };
  function pass(W, e, m, o) { e.d.a = o.id; e.d.f = r2(W.sim.t); e._.t = W.sim.t; o.parcelBy = m ? m.id : ''; W.sim.cue('pick', W.sim.feet(o), 1); }
  N.pass = pass;
  N.addEvents = more => { Object.assign(EVENTS, more); for (const k in EVENTS) { const D = EVENTS[k]; D.k = k; D.on = D.on || ['lots']; } }; N.addEvents({});
  if (typeof module !== 'undefined' && module.exports) module.exports = N;
})(typeof window !== 'undefined' ? window : globalThis);
