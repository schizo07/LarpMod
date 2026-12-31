// Worst Neighbours Ever: the second half of what can happen. More gear, things that lie about on lawns waiting for
// somebody (N.LOOT), things that fall out of the sky (N.falling) and more events. Same rules as events.js, whose first
// comment explains the fields. Two more here:
//   quiet        no banner: something a player or another event set off
//   at, struck   something that can be hit: where it is, and what a hit of n does
// No DOM and no three.js.
(function (root) {
  'use strict';
  const LM = root.LM, J = LM.Jenga, N = LM.Hood, S = N.S, DT = N.DT, clamp = J.clamp, ITEMS = N.ITEMS;
  const { lot, one, two, man, at, build, ANY, BIG } = N.make;
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const night = W => W.ev.some(e => e.k === 'dark' && e.done);

  // ---------- more gear ----------
  // hide: not drawn in anybody's hand until it is used
  Object.assign(ITEMS, {
    blade: { n: 'Rockery sword', u: 10, cool: .55, tip: 'Swing', w: 1, use(W, m, K) { return K.swing(W, m, { reach: 3, cos: .3, v: 10, up: 4, block: 500, hurt: 24 }); } },
    dagger: { n: 'Letter opener', u: 6, cool: .8, hide: 1, tip: 'Stab. From behind it is far worse', w: 1, use(W, m, K) {
      const o = W.sim.ahead(m, m.in.yaw, 2.4, .3), p = W.sim.feet(m); m.swung = W.sim.t; W.sim.cue('swing', p, .5); K.struck(W, p, 2.2, 1, m.id); if (!o) return;
      const back = Math.cos(o.yaw - m.in.yaw) > .3; K.hurt(W, o, back ? 65 : 20, m.id); W.sim.cue('bonk', W.sim.feet(o), 1); } },
    coco: { n: 'Coconuts', u: 8, cool: .5, aim: 1, tip: 'Throw', w: 2, use(W, m, K) { K.throw(W, m, 'coco', .06); } },
    coal: { n: 'Lumps of coal', u: 5, cool: .4, aim: 1, tip: 'Throw. The eye hates it', w: 0, use(W, m, K) { K.throw(W, m, 'coal', .04); } },
    camera: { n: 'Flash camera', u: 4, cool: 1.2, tip: 'Blind whoever is looking', w: 2, use(W, m, K) {
      const sim = W.sim, p = sim.feet(m); sim.cue('flash', [p[0], p[1] + 1.4, p[2]], 1); m.swung = sim.t;
      for (const o of K.living(W)) { if (o === m || !!o.duel !== !!m.duel) continue; const q = sim.feet(o), v = [q[0] - p[0], q[2] - p[2]], L = Math.hypot(...v) || 1; if (L > 13 || Math.abs(q[1] - p[1]) > 5 || (v[0] * -Math.sin(m.in.yaw) + v[1] * -Math.cos(m.in.yaw)) / L < .6) continue; K.fx(W, o, 'blind', 3.2); o.by = m.id; o.byT = sim.t; } } },
    letter: { n: 'Strongly worded letter', u: 2, cool: 1.5, aim: 1, tip: 'Send it to somebody. It arrives in 8 seconds', w: 1, use(W, m, K) { const o = W.sim.ahead(m, m.in.yaw, 26, .93); if (!o || o.fx && o.fx.letter > W.sim.t) return false; K.fx(W, o, 'letter', 8); o.mail = m.id; m.hook = [o.id, r2(W.sim.t)]; W.sim.cue('bad', W.sim.feet(o), .8); } },
    phone: { n: 'Satellite phone', u: 2, cool: 2, aim: 1, tip: 'Call something down where you aim', w: 1, use(W, m, K) {
      const H = K.look(W, m, 45); if (!H.hit) return false; const i = W.sim.plotUnder([H.p[0], H.p[1] + .4, H.p[2]]); if (i < 0) return false;
      const e = N.start(W, 'orbital'); if (!e) return false; e.d.m = [[r1(H.p[0]), r1(W.sim.plots[i].pose.y), r1(H.p[2]), r2(W.sim.t + 2.3), 5, m.id]]; W.sim.cue('beep', W.sim.feet(m), 1); } },
    mine: { n: 'Doormat mines', u: 3, cool: .7, tip: 'Leave one on a lawn', w: 2, use(W, m, K) { return K.lay(W, m, 'mine'); } },
    foam: { n: 'Fire extinguisher', u: 8, cool: 0, hold: 1, tip: 'Hold to spray. Mind the recoil', w: 1, use(W, m, K) {
      const sim = W.sim, p = sim.feet(m), y = m.in.yaw, d = [-Math.sin(y), -Math.cos(y)], u = m.body.linvel(), a = (m.og ? 9 : 15) * DT; sim.blow(m, y); m.using = true; if (m.fx) m.fx.burn = 0;
      m.body.setLinvel({ x: u.x - d[0] * a, y: u.y, z: u.z - d[1] * a }, true); m.hit = Math.max(m.hit, m.og ? 0 : .05);
      if (sim.t - (m.blew || -9) > .5) { m.blew = sim.t; sim.cue('blow', p, .9); for (const o of K.living(W)) { const q = sim.feet(o); if (o !== m && o.fx && dist(p, q) < 7) o.fx.burn = 0; } for (const l of [...W.loot.values()]) if (l.k === 'fire') { const q = K.lootAt(W, l); if (dist(p, q) < 6) W.loot.delete(l.id); } }
    } },
    envelope: { n: 'Lucky envelope', u: 1, cool: .5, tip: 'Open it and hope', w: 2, use(W, m, K) {
      const sim = W.sim, p = sim.feet(m), r = Math.random(); m.it = '';
      if (r < .4) { K.give(W, m, K.pick(N.FINE)); if (N.ITEMS[m.it].u) m.n++; sim.cue('good', p, 1); } else if (r < .6) { K.heal(W, m, 60); K.give(W, m, N.item(Math.random())); if (N.ITEMS[m.it].u) m.n++; sim.cue('good', p, 1); }
      else if (r < .75) { K.score(W, m.id, 2); sim.cue('good', p, 1); } else if (r < .87) { K.fx(W, m, 'star', 12); sim.cue('grow', p, 1); } else { sim.cue('bad', p, 1); K.boom(W, [p[0], p[1] + .3, p[2]], { r: 3.5, v: 12, hurt: 14 }); } } },
    freezer: { n: 'Freezer spray', u: 4, cool: 1.1, aim: 1, tip: 'Freeze somebody solid', w: 2, use(W, m, K) { const o = W.sim.ahead(m, m.in.yaw, 15, .92); m.swung = W.sim.t; W.sim.cue('freeze', W.sim.feet(m), .4); if (!o) return; m.hook = [o.id, r2(W.sim.t)]; K.fx(W, o, 'frozen', 2.6); K.hurt(W, o, 4, m.id, 1); W.sim.cue('freeze', W.sim.feet(o), .9); } },
    grapple: { n: 'Grappling hook', u: 8, cool: .9, aim: 1, tip: 'Pulls you to whatever you hit', w: 3, use(W, m, K) {
      const H = K.look(W, m, 30); if (!H.hit) return false; const p = W.sim.feet(m), v = [H.p[0] - p[0], H.p[1] + 1 - p[1], H.p[2] - p[2]], L = Math.hypot(...v), g = W.sim.K.g, T = clamp(L / 15, .3, 1.2); m.swung = W.sim.t; m.line = [r1(H.p[0]), r1(H.p[1]), r1(H.p[2]), r2(W.sim.t)]; W.sim.cue('reel', p, 1);
      m.body.setLinvel({ x: v[0] / T, y: clamp(v[1] / T + g * T / 2, 3, 17), z: v[2] / T }, true); m.ground = .1; m.og = false; } },
    cane: { n: 'Magician’s cane', u: 4, cool: 1.2, aim: 1, tip: 'Appear behind somebody and hit them', w: 1, use(W, m, K) {
      const sim = W.sim, o = sim.ahead(m, m.in.yaw, 16, .9); if (!o || o.at < 0) return false; const q = sim.feet(o), y = o.yaw, b = [q[0] + Math.sin(y) * 1.2, q[1] + .1, q[2] + Math.cos(y) * 1.2], P = sim.plots[o.at], v = N.toPlot(P.pose, ...b), h = P.pose.h - .4, s = N.fromPlot(P.pose, clamp(v[0], -h, h), v[1], clamp(v[2], -h, h));
      sim.events.push({ t: 'poof', x: q[0], y: q[1], z: q[2] }); sim.place(m, s, y); m.swung = sim.t; sim.cue('swap', s, 1); sim.push(o, [-Math.sin(y) * 7, 3.5, -Math.cos(y) * 7], .4, m.id); K.hurt(W, o, 26, m.id); } },
    long: { n: 'Long-distance complaint', u: 4, cool: 1.5, aim: 1, tip: 'Fire. It goes a very long way', w: 1, use(W, m, K) { const H = K.look(W, m, 70); m.swung = W.sim.t; m.line = [r1(H.p[0]), r1(H.p[1]), r1(H.p[2]), r2(W.sim.t)]; W.sim.cue('shot', W.sim.feet(m), 1); K.struck(W, H.p, 1.5, 3, m.id); if (H.man) { const v = J.dir(m.in.yaw, 0); W.sim.push(H.man, [v[0] * 7, 3, v[2] * 7], .35, m.id); K.hurt(W, H.man, 38, m.id); } else if (H.block) W.sim.harm(H.block); } },
    staff: { n: 'Weather vane', u: 4, cool: 1.4, aim: 1, tip: 'Lightning on whoever is in front', w: 1, use(W, m, K) { const o = W.sim.ahead(m, m.in.yaw, 20, .88); if (!o) return false; const q = W.sim.feet(o); m.swung = W.sim.t; m.hook = [o.id, r2(W.sim.t)]; o.zapT = W.sim.t; W.sim.cue('thunder', q, 1); W.sim.events.push({ t: 'bolt', x: q[0], y: q[1], z: q[2] }); W.sim.push(o, [0, 4, 0], .8, m.id); K.hurt(W, o, 26, m.id); } },
    golem: { n: 'Snowman kit', u: 1, cool: 1, tip: 'Builds a snowman that is on your side', w: 1, use(W, m, K) { const q = W.sim.plots[m.at]; if (!q || m.under !== 'lawn') return false; const p = W.sim.feet(m), v = N.toPlot(q.pose, p[0] - Math.sin(m.yaw) * 1.3, p[1], p[2] - Math.cos(m.yaw) * 1.3), h = q.pose.h - .6; return !!N.start(W, 'golem', { p: m.at, a: m.id, n: [r1(clamp(v[0], -h, h)), r1(clamp(v[2], -h, h)), 0] }); } },
    totem: { n: 'Guardian gnome', u: 0, tip: 'Cheats death for you, once', w: 1 },
    cloud: { n: 'Cloud in a jar', u: 0, tip: 'Jump again in mid-air', w: 3 },
    goggles: { n: 'Nosy neighbour goggles', u: 0, tip: 'You see everybody through the walls', w: 1 },
    tea: { n: 'Herbal tea', u: 0, tip: 'You slowly feel better', w: 1 },
    jet: { n: 'Jetpack', u: 7, cool: 0, hold: 1, tip: 'Hold to fly', w: 2, use(W, m, K) { m.using = true; if (W.sim.t - (m.blew || -9) > .4) { m.blew = W.sim.t; W.sim.cue('blow', W.sim.feet(m), 1); } } },
    cola: { n: 'Warm cola', u: 2, cool: .8, tip: 'Drink. Faster, higher', w: 2, use(W, m, K) { K.fx(W, m, 'cola', 11); W.sim.cue('eat', W.sim.feet(m), 1); } },
    chili: { n: 'Ghost chili', u: 1, cool: .8, tip: 'Eat. Very fast, and slightly on fire', w: 1, use(W, m, K) { K.fx(W, m, 'chili', 12); W.sim.cue('sizzle', W.sim.feet(m), 1); } },
  });
  N.FINE = ['gavel', 'rocket', 'blade', 'staff', 'long', 'cane', 'jet', 'totem', 'phone', 'letter', 'grapple', 'freezer'];

  // ---------- things on lawns ----------
  // r how close  hold seconds to stand there first  keep: stays, and works again for the same person after `cool`
  // life seconds until it goes  trap: not something anybody wants  touch(W, m, l, K, at): true takes it away
  N.LOOT = {
    present: { r: 1.15, touch(W, m, l, K, p) { const have = ITEMS[m.it]; if (have && have.u) return false; W.sim.events.push({ t: 'poof', x: p[0], y: p[1], z: p[2] }); K.give(W, m, Math.random() < .3 ? K.pick(N.FINE) : N.item(Math.random())); return true; } },
    bowl: { r: 1.2, touch(W, m, l, K, p) {
      const sim = W.sim, r = Math.random(), F = [() => K.heal(W, m, 45), () => K.fx(W, m, 'cola', 12), () => K.give(W, m, N.item(Math.random())), () => K.score(W, m.id, 1)], B = [() => K.fx(W, m, 'frozen', 3), () => K.boom(W, p, { r: 3.5, v: 13, hurt: 16 }), () => K.become(W, m, 'mini'), () => K.fx(W, m, 'burn', 4)];
      sim.cue(r < .62 ? 'good' : 'bad', p, 1); K.pick(r < .62 ? F : B)(); return true; } },
    portal: { r: 1.05, keep: 1, cool: 2.5, touch(W, m, l, K, p) {
      const sim = W.sim, o = K.living(W).filter(o => o !== m && !o.duel && o.at >= 0 && sim.plots[o.at].st < 2), t = o.length && K.pick(o), q = t && sim.feet(t); sim.cue('swap', p, 1);
      if (t) { const P = sim.plots[t.at], v = N.toPlot(P.pose, ...q), h = P.pose.h - .6, a = K.rand(0, 6.28), s = N.fromPlot(P.pose, clamp(v[0] + Math.cos(a) * 1.5, -h, h), Math.max(.1, v[1]), clamp(v[2] + Math.sin(a) * 1.5, -h, h)); sim.place(m, s); } else sim.place(m, K.home(W, m.id, 1)); const s = sim.feet(m); sim.cue('swap', s, 1); sim.events.push({ t: 'poof', x: s[0], y: s[1], z: s[2] }); } },
    star0: { r: 1.2, life: 20, touch(W, m, l, K, p) { K.fx(W, m, 'star', 15); W.sim.cue('good', p, 1); return true; } },
    star1: { r: 1.2, life: 20, touch(W, m, l, K, p) { m.mend = W.sim.t + 15; W.sim.cue('good', p, 1); return true; } },
    mine: { r: .95, trap: 1, touch(W, m, l, K, p) { if (l.by === m.id) return false; W.sim.cue('beep', p, 1); K.boom(W, [p[0], p[1] + .1, p[2]], { r: 4.2, v: 14, hurt: 28, wreck: 2.4, by: l.by }); return true; } },
    glass: { r: .7, keep: 1, cool: 1, trap: 1, touch(W, m, l, K, p) { if (!m.og) return; W.sim.cue('slip', p, .5); K.hurt(W, m, 7); } },
    fire: { r: 1.05, keep: 1, cool: .5, trap: 1, life: 7, touch(W, m, l, K, p) { K.fx(W, m, 'burn', 2); W.sim.cue('sizzle', p, .6); K.hurt(W, m, 4, l.by, 1); } },
    cash: { r: 1.1, touch(W, m, l, K, p) { K.score(W, m.id, 1); K.heal(W, m, 10); W.sim.cue('good', p, .8); return true; } },
    switch: { r: .8, keep: 1, cool: 1.4, touch(W, m, l, K, p) { const q = W.sim.plots[l.p]; if (!q.xt || N.FITS[q.xt[0]] !== 'gate') return true; W.sim.alter(l.p, { xt: [q.xt[0], q.xt[1], q.xt[2] ? 0 : 1] }); W.sim.cue('zap', p, .7); } },
    button: { r: 1.7, hold: .9, touch(W, m, l, K, p) {
      const sim = W.sim, men = K.living(W), all = K.lots(W).filter(i => i !== l.p); if (!all.length) return true;
      const to = all.sort((a, b) => men.filter(o => o.at === b && o !== m).length - men.filter(o => o.at === a && o !== m).length + (Math.random() - .5) * .5)[0], e = N.start(W, 'salvo', { p: to, a: m.id }); sim.cue('rocket', p, 1); void e; return true; } },
    alarm: { r: 1.5, touch(W, m, l, K, p) { const e = W.ev.find(e => e.k === 'climb'); if (!e) return true; e._.won = 1; e.t1 = W.sim.t; K.score(W, m.id, 2); K.give(W, m, K.pick(N.FINE)); for (const o of K.living(W)) K.heal(W, o, 20); W.sim.cue('good', p, 1); return true; } },
    server: { r: 1.5, hold: 3.5, touch(W, m, l, K, p) {
      const sim = W.sim; K.score(W, m.id, 2); K.give(W, m, K.pick(N.FINE)); for (const o of K.living(W)) if (o !== m && !o.duel) { o.zapT = sim.t; K.hurt(W, o, 10, m.id); } sim.cue('zap', p, 1); sim.cue('good', p, 1); if (!W.ev.some(e => e.k === 'dark')) N.start(W, 'dark'); return true; } },
    hilt: { r: 1.9, hold: 2.2, touch(W, m, l, K, p) { m.shield = Math.max(m.shield, W.sim.t + 4); m.it = ''; K.give(W, m, 'blade'); W.sim.cue('shield', p, 1); K.boom(W, p, { r: 6, v: 14, hurt: 12, by: m.id, skip: m }); return true; } },
    trade: { r: 2.1, keep: 1, cool: 4, touch(W, m, l, K, p) { if (m.it) { const was = m.it; let k = was; while (k === was) k = Math.random() < .6 ? K.pick(N.FINE) : N.item(Math.random()); K.give(W, m, k); W.sim.cue('swap', p, .7); } else { K.heal(W, m, 15); K.give(W, m, K.pick(['food', 'cola', 'envelope', 'tea'])); } } },
    xmark: { r: 1.2, hold: 1.8, only: 1, touch(W, m, l, K, p) { const e = W.ev.find(e => e.k === 'treasure' && e.d.a === m.id); if (e) { e._.won = 1; e.t1 = W.sim.t; } K.score(W, m.id, 2); m.it = ''; K.give(W, m, K.pick(N.FINE)); K.heal(W, m, 30); W.sim.cue('good', p, 1); W.sim.events.push({ t: 'poof', x: p[0], y: p[1], z: p[2] }); return true; } },
  };
  N.wanted = l => !!ITEMS[l.k] || ['crate', 'present', 'bowl', 'star0', 'star1', 'cash', 'button', 'server', 'hilt', 'alarm'].includes(l.k);

  // ---------- things from the sky ----------
  // An event keeps them in e.d.m: [x, y, z, when it lands, kind, whose]. Kinds: 0 firework, 1 freezes, 2 kettle, 3 follows
  // somebody, 4 lightning, 5 from orbit, 6 icicle, 7 meteor, 8 takes a bite out of the lot.
  const FALL = [
    { r: 4.6, v: 11, hurt: 22, wreck: 3 }, { r: 4.2, v: 4, hurt: 6, ice: 2.6 }, { r: 3.4, v: 8, hurt: 12, wreck: 2, fire: 3 }, { r: 4.6, v: 13, hurt: 26, wreck: 3 }, { bolt: 1 },
    { r: 6.5, v: 17, hurt: 48, wreck: 4.5, big: 1 }, { r: 2.6, v: 5, hurt: 16, ice: 1.4 }, { r: 3.6, v: 10, hurt: 18, wreck: 3, fire: 1 }, { r: 5.2, v: 13, hurt: 26, wreck: 4, bite: 1 },
  ];
  N.FALL = FALL;
  N.falling = function (W, e, K) {
    const sim = W.sim; if (!Array.isArray(e.d.m)) return;
    for (const b of e.d.m) if ((b[4] === 3 || b[4] === 4) && b[3] - sim.t > .75) { const m = man(W, b[5]); if (m && !m.duel) { const p = sim.feet(m); b[0] = r1(p[0]); b[1] = r1(p[1]); b[2] = r1(p[2]); } }
    for (const b of e.d.m.filter(b => sim.t >= b[3])) {
      e.d.m = e.d.m.filter(o => o !== b); const F = FALL[b[4] || 0], p = [b[0], b[1] + .3, b[2]], by = b[4] === 5 ? b[5] || '' : '';
      if (F.bolt) {
        sim.cue('thunder', p, 1); sim.events.push({ t: 'bolt', x: b[0], y: b[1], z: b[2] });
        for (const m of K.living(W)) if (!m.duel && dist(sim.feet(m), [b[0], b[1], b[2]]) < 1.7) { m.zapT = sim.t; m.hit = Math.max(m.hit, 1); K.fx(W, m, 'burn', 2); K.hurt(W, m, 34); }
        for (const k of sim.blocks.values()) { const t = k.body.translation(); if (dist([t.x, t.y, t.z], p) < 1.9) sim.harm(k); }
        continue;
      }
      if (F.ice) { sim.cue('freeze', p, 1); sim.blast(p, F.r, F.v, by, null, 0); for (const m of K.living(W)) if (!m.duel && dist(sim.feet(m), p) < F.r) { K.fx(W, m, 'frozen', F.ice); K.hurt(W, m, F.hurt, by, 1); } continue; }
      K.boom(W, p, Object.assign({ by }, F)); const i = sim.plotUnder([p[0], p[1] + .3, p[2]]); if (i < 0) continue; const q = sim.plots[i], v = N.toPlot(q.pose, ...p);
      for (let n = 0; n < (F.fire || 0); n++) { const a = K.rand(0, 6.28), r = n * .9, x = v[0] + Math.cos(a) * r, z = v[2] + Math.sin(a) * r; if (N.onLawn(q, q.pose, x, z, .2)) K.put(W, 'fire', i, x, z, by); }
      if (F.bite && q.pose.h > 2.8 && q.P.h < 9) sim.key_(i, 'h', Math.max(2.4, q.pose.h * .86), 0, 1);
    }
  };
  // A place to aim something at: at somebody half the time, else anywhere on a lot. only: keep to this lot
  function spot(W, K, only) {
    const sim = W.sim, men = K.living(W).filter(m => !m.duel && (only === undefined || m.at === only)), l = only === undefined ? K.lots(W) : [only], m = men.length && Math.random() < .55 ? K.pick(men) : null, q = sim.plots[m && m.at >= 0 ? m.at : K.pick(l)]; if (!q || q.st >= 2) return null;
    const h = q.pose.h - .4, p = m ? N.toPlot(q.pose, ...sim.feet(m)) : null, c = N.fromPlot(q.pose, clamp(p ? p[0] + K.rand(-1, 1) : K.rand(-h, h), -h, h), 0, clamp(p ? p[2] + K.rand(-1, 1) : K.rand(-h, h), -h, h)); return [r1(c[0]), r1(q.pose.y), r1(c[2])];
  }
  // Rains them for as long as the event lasts. kinds: which, every: seconds, n: how many at once
  const shower = (kinds, every, n, only) => (W, e, K) => {
    N.falling(W, e, K); const s = e._, t = W.sim.t; if (t < (s.at || 0) || t > e.t1 - 2.2) return; s.at = t + every;
    for (let i = 0; i < n(K.living(W).length); i++) { const k = K.pick(kinds), m = k === 3 ? K.pick(K.living(W).filter(m => !m.duel)) : null, p = spot(W, K, only ? e.d.p : undefined); if (p) e.d.m.push([...p, r2(t + 1.9 + i * .12), k, m ? m.id : '']); }
  };

  // ---------- shorthand ----------
  // A lot with a house (or the room for one) that something can be built on instead.
  const free = need => q => !q.xt && !q.mt && !q.ho && q.pose.h > need && q.P.h < 7;
  // Clears the lot and builds one of N.FIT on it. more(W, i, q, K, e): once it stands
  const erect = (name, more) => lot(free(N.FIT[name].need || 4.6), (W, i, q, K, e) => { K.raze(W, i); K.fit(W, i, name); W.sim.cue('spawn', at(q), 1); W.sim.events.push({ t: 'poof', x: q.pose.x, y: q.pose.y + 1.5, z: q.pose.z }); if (more) more(W, i, q, K, e); });
  const strike = (W, i) => { const q = W.sim.plots[i]; if (q.xt) { W.sim.alter(i, { xt: null }); W.sim.events.push({ t: 'poof', x: q.pose.x, y: q.pose.y + 1, z: q.pose.z }); } for (const l of [...W.loot.values()]) if (l.p === i && ['trade', 'alarm', 'switch'].includes(l.k)) W.loot.delete(l.id); };
  // Somebody on a lot who is not a player. e.d.n: [x, z, yaw] on the lot, e.d.h: hits left
  const npc = (W, e) => { const q = W.sim.plots[e.d.p]; return q && q.st < 2 && e.d.n ? N.fromPlot(q.pose, e.d.n[0], N.hillAt(q, e.d.n[0], e.d.n[1]), e.d.n[1]) : null; };
  const beaten = (W, e, n, K, by) => { const p = npc(W, e); e.d.h -= n; if (p) W.sim.cue('bonk', p, 1); if (e.d.h > 0) return; e.t1 = W.sim.t; if (p) { W.sim.cue('break', p, 1); W.sim.events.push({ t: 'snap', x: p[0], y: p[1] + 1, z: p[2] }); } if (by) { K.score(W, by, 1); const m = man(W, by); if (m) K.heal(W, m, 15); } };

  N.addEvents({
    // ---------- one lot, for good ----------
    slime: { n: 'Slime Delivery', c: '#7fe04a', w: 2, say: '{p} is covered in it. Sticky, and rather bouncy', on: BIG, ...lot(q => q.sf !== 'slime', (W, i, q) => { W.sim.alter(i, { sf: 'slime' }); W.sim.cue('splash', at(q), 1); }) },
    scorch: { n: 'Solar Flare', c: '#ff9a2e', w: 2, say: '{p} is scorched. It hurts to stand on', ...lot(q => !['scorch', 'lava'].includes(q.sf), (W, i, q) => { W.sim.alter(i, { sf: 'scorch' }); W.sim.cue('sizzle', at(q), 1); }) },
    homeless: { n: 'Daylight Robbery', c: '#a98bff', w: 2, say: 'Somebody stole the house on {p}. All of it', ...lot((q, W, K) => !q.xt && K.housed(W, q.i) > 8, (W, i, q, K) => { K.raze(W, i); W.sim.cue('swap', at(q), 1); W.sim.events.push({ t: 'poof', x: q.pose.x, y: q.pose.y + 1.5, z: q.pose.z }); }) },
    cheap: { n: 'Cheap Materials', c: '#d9a066', w: 2, say: 'The house on {p} is made of biscuits', ...lot((q, W, K) => K.housed(W, q.i) > 8, (W, i, q) => { for (const k of W.sim.blocks.values()) if (k.plot === i) k.st |= 1; W.sim.cue('crack', at(q), 1); W.sim.rouse(i); }) },
    loft: { n: 'Loft Conversion', c: '#6fd0c0', w: 2, say: 'The house on {p} is twice as tall', ...lot((q, W, K) => q.P.homes.length === 1 && !q.xt && !q.ho && !q.mt && !q.tl && q.pose.h > 4.7, (W, i, q) => { build(W, i, { tall: 1 }); W.sim.cue('grow', at(q), 1); W.sim.events.push({ t: 'poof', x: q.pose.x, y: q.pose.y + 3, z: q.pose.z }); }) },
    over: { hard: 1, n: 'Upside Down', c: '#ff5fa2', w: 2, say: '{p} is about to roll over', ...lot(q => !q.xt && !q.fl && !q.P.orb && q.P.h < 7, (W, i, q, K, e) => { K.raze(W, i); W.sim.alter(i, { fl: [r2(W.sim.t), r2(K.rand(0, 6.28))] }); W.sim.cue('grind', at(q), 1); e._.i = i; }), warn: 3, d: N.ROLL + .1,
      stop(W, e, K) { const q = W.sim.plots[e.d.p]; if (q.st >= 2) return; W.sim.alter(e.d.p, { fl: null }); if (q.P.homes.length === 1 && !q.ho && !q.mt && q.pose.h > 4.7) { build(W, e.d.p, { over: 1 }); W.sim.cue('spawn', at(q), 1); } } },
    boards: { n: 'Boarded Up', c: '#c08a4a', w: 2, say: '{p} has been abandoned. Mind the glass', s: 'lot', warn: 2, d: 26,
      start(W, e, K) { const i = K.lot(W, (q, W) => free(4.6)(q) && K.housed(W, q.i) > 8); if (i < 0) return false; e.d.p = i; },
      go(W, e, K) { const i = e.d.p; if (W.sim.plots[i].st >= 2) return; K.fit(W, i, 'boards'); for (let n = 0; n < 5; n++) K.scatter(W, 'glass', i); W.sim.cue('wood', at(W.sim.plots[i]), 1); },
      stop(W, e) { const q = W.sim.plots[e.d.p]; if (q.st < 2 && q.xt && N.FITS[q.xt[0]] === 'boards') strike(W, e.d.p); } },
    net: { n: 'Beach Umbrella', c: '#ff7ad1', w: 2, say: 'There is a giant one under {p}. Falling off is almost safe', s: 'lot', warn: 1.5, d: 45, start(W, e, K) { const i = K.lot(W, q => free(4)(q) && !q.y && !q.fl && q.pose.y > -2); if (i < 0) return false; e.d.p = i; }, go(W, e, K) { K.fit(W, e.d.p, 'net'); W.sim.cue('spawn', at(W.sim.plots[e.d.p]), 1); }, stop(W, e) { const q = W.sim.plots[e.d.p]; if (q.st < 2 && q.xt && N.FITS[q.xt[0]] === 'net') strike(W, e.d.p); } },
    skyway: { n: 'Footbridge', c: '#c08a48', w: 2, warn: 1, d: 0, s: 'lot', say: 'Two lots are joined at {p}. It is only wood',
      start(W, e, K) {
        const sim = W.sim, still = q => q.st === 0 && !q.P.orb && !q.sp && !q.tl && !q.y && !q.fl, pairs = [];
        for (const a of sim.plots) for (const b of sim.plots) if (a.i < b.i && still(a) && still(b) && Math.abs(a.pose.y - b.pose.y) < .3) { const dx = b.pose.x - a.pose.x, dz = b.pose.z - a.pose.z, x = Math.abs(dx) > Math.abs(dz), g = (x ? Math.abs(dx) : Math.abs(dz)) - a.pose.h - b.pose.h; if (g > 1.5 && g < 6 && Math.abs(x ? dz : dx) < 2) pairs.push([a.i, b.i]); }
        if (!pairs.length) return false; const p = K.pick(pairs); e.d.p = p[0]; e._.to = p[1]; },
      go(W, e, K) { const sim = W.sim, a = sim.plots[e.d.p], b = sim.plots[e._.to]; if (!b || a.st >= 2 || b.st >= 2) return; const A = a.pose, B = b.pose, x = Math.abs(B.x - A.x) > Math.abs(B.z - A.z), s = Math.sign(x ? B.x - A.x : B.z - A.z), mid = ((x ? A.x : A.z) + s * A.h + (x ? B.x : B.z) - s * B.h) / 2, o = x ? (A.z + B.z) / 2 + a.P.face * 3.4 : (A.x + B.x) / 2 - 2.2; for (const d of [-1, 1]) sim.addBlock(N.st(4, a.i), x ? [mid, A.y + .2, o + d * 1.22] : [o + d * 1.22, A.y + .2, mid], x ? [0, 0, 0, 1] : [0, Math.SQRT1_2, 0, Math.SQRT1_2]); sim.cue('wood', [x ? mid : o, A.y, x ? o : mid], 1); } },
    tree: { n: 'Tree House', c: '#6fb84e', w: 2, say: 'One has grown on {p}. Something is up there', ...erect('tree', (W, i, q, K) => { for (const x of [-.8, .9]) K.put(W, N.item(Math.random()), i, x, 0, '', N.FIT.tree.top); }) },
    maze: { n: 'Hedge Maze', c: '#4f9a3c', w: 1, say: '{p} is a maze now. Good things in the middle', ...lot(free(4.6), (W, i, q, K) => { K.raze(W, i); K.fit(W, i, 'maze', Math.floor(K.rand(1, 99))); K.put(W, 'crate', i, 0, 0, ''); K.put(W, 'cash', i, .1, 1.8 * q.P.face, ''); W.sim.cue('spawn', at(q), 1); W.sim.events.push({ t: 'poof', x: q.pose.x, y: q.pose.y + 1.5, z: q.pose.z }); }) },
    gate: { n: 'Gated Community', c: '#35d9ff', w: 2, say: '{p} has an electric fence round the house. Step on a pad to switch it', ...lot((q, W, K) => free(4.7)(q) && K.housed(W, q.i) > 6, (W, i, q, K) => { K.fit(W, i, 'gate', 1); K.put(W, 'switch', i, -2, 3.6 * q.P.face, ''); K.put(W, 'switch', i, 0, -1.2 * q.P.face, ''); W.sim.cue('zap', at(q), 1); }) },
    portal: { n: 'Unstable Portal', c: '#b05cff', w: 2, say: 'One has opened on {p}. It goes to whoever it likes', ...lot(q => !q.mt && q.pose.h > 2.6, (W, i, q, K) => { K.scatter(W, 'portal', i); W.sim.cue('swap', at(q), 1); }) },
    vault: { n: 'Bank Job', c: '#57c98a', w: 2, say: '{p} is a bank. The vent round the back is open', ...erect('vault', (W, i, q, K) => { for (const [x, z] of [[-1.8, 1.8], [1.8, 1.8], [-1.8, 0], [1.8, 0]]) K.put(W, 'cash', i, x, z * q.P.face, ''); K.put(W, K.pick(N.FINE), i, 0, 1.2 * q.P.face, ''); }) },
    office: { n: 'Break-in at the Office', c: '#4fb0ff', w: 2, say: 'Stand at the computer on {p} to hack everybody else', ...erect('office', (W, i, q, K) => K.put(W, 'server', i, 0, -.2 * q.P.face, '')) },
    sword: { n: 'Sword in the Rockery', c: '#c9d3e6', w: 2, say: 'It is stuck in a rock on {p}. Hold on and pull', ...erect('rock', (W, i, q, K) => K.put(W, 'hilt', i, 0, 0, '', .75)) },
    launch: { hard: 1, n: 'Big Red Button', c: '#ff3b2f', w: 1, say: '{p} can launch something at somebody else', on: ['lots'], ...erect('console', (W, i, q, K) => K.put(W, 'button', i, 0, 0, '', .3)) },
    salvo: { hard: 1, n: 'Incoming', c: '#ffe14a', w: 0, warn: 5, d: .1, s: 'lot', snd: 'siren', say: '{a} pressed it. Get off {p}',
      start(W, e, K) { const q = W.sim.plots[e.d.p] || W.sim.plots[e.d.p = K.pick(K.lots(W))]; if (!q) return false; e.d.m = [[r1(q.pose.x), r1(q.pose.y), r1(q.pose.z), r2(W.sim.t + 5), 5, e.d.a || '']]; },
      go(W, e, K) { const i = e.d.p, q = W.sim.plots[i]; e.d.m = []; if (q.st >= 2) return; for (const m of K.living(W)) if (m.at === i && !m.duel) K.hurt(W, m, Math.max(0, W.hs.pl[m.id].hp - 5), e.d.a); W.sim.cue('blast', at(q), 1); W.sim.events.push({ t: 'big', x: q.pose.x, y: q.pose.y, z: q.pose.z }); W.sim.blast([q.pose.x, q.pose.y + .4, q.pose.z], 10, 9, e.d.a, null, 0); if (K.housed(W, i) > 3) N.wreck(W, i, 11); } },
    eye: { n: 'The Evil Eye', c: '#b04ad9', w: 2, warn: 2.5, d: 42, s: 'lot', snd: 'siren', say: 'It ate the house on {p}. It hates coal',
      start(W, e, K) { const i = K.lot(W, free(2.4)); if (i < 0) return false; e.d.p = i; e.d.h = 8; e.d.z = []; e.d.m = ''; },
      go(W, e, K) { const i = e.d.p; if (W.sim.plots[i].st >= 2) return; K.raze(W, i); K.fit(W, i, 'eye'); W.sim.cue('grow', at(W.sim.plots[i]), 1); const near = K.shuffle(K.lots(W)).slice(0, 3); for (const j of [i, i, ...near]) K.scatter(W, 'coal', j); },
      at(W, e) { const q = W.sim.plots[e.d.p]; return e.done && q.st < 2 ? [...N.fromPlot(q.pose, 0, 3, 0), 1.5] : null; },
      struck(W, e, n, K, by) { beaten(W, e, n, K, by); if (e.d.h <= 0) { const i = e.d.p; for (let k = 0; k < 2; k++) K.crate(W, i); } },
      tick(W, e, K) {
        const sim = W.sim, q = sim.plots[e.d.p], n = e._; if (q.st >= 2 || !q.xt) { e.t1 = sim.t; return; } if (!n.at) n.at = sim.t + 1; if (sim.t < n.at) return; const c = N.fromPlot(q.pose, 0, 3, 0);
        if (!e.d.m) { let best = null, bd = 21; for (const m of K.living(W)) { const D = dist(sim.feet(m), c); if (D < bd && !m.duel) { bd = D; best = m; } } if (!best) { n.at = sim.t + 1; return; } e.d.m = best.id; n.at = sim.t + 1.1; sim.cue('beep', sim.feet(best), 1); return; }
        const m = man(W, e.d.m); e.d.m = ''; n.at = sim.t + 1.5; if (!m) return; const p = sim.feet(m), v = [p[0] - c[0], p[1] + 1 - c[1], p[2] - c[2]], L = Math.hypot(...v), d = v.map(x => x / L), h = sim.world.castRay(new sim.R.Ray({ x: c[0] + d[0] * 1.35, y: c[1] + d[1] * 1.35, z: c[2] + d[2] * 1.35 }, { x: d[0], y: d[1], z: d[2] }), L, true), w = h && sim.owner.get(h.collider.handle);
        e.d.z = [m.id, r2(sim.t)]; sim.cue('zap', p, 1); if (w && w.man === m) { sim.push(m, [d[0] * 9, 4, d[2] * 9], .5); K.hurt(W, m, 15); } else if (w && w.block) sim.harm(w.block);
      },
      stop(W, e) { if (W.sim.plots[e.d.p].st < 2) strike(W, e.d.p); } },
    star: { n: 'Shooting Star', c: '#ffe14a', w: 2, warn: 2.6, d: 0, s: 'lot', say: 'One is coming down on {p}. Pick it up', on: BIG,
      start(W, e, K) { const i = K.lot(W, () => true); if (i < 0) return false; const q = W.sim.plots[i], h = (q.pose.h - 1.4) * .7; e.d.p = i; e.d.x = r1(K.rand(-h, h)); e.d.z = r1(K.rand(-h, h)); const p = N.fromPlot(q.pose, e.d.x, 0, e.d.z); e.d.m = [[r1(p[0]), r1(p[1]), r1(p[2]), r2(W.sim.t + 2.6), 9]]; },
      go(W, e, K) { const q = W.sim.plots[e.d.p]; e.d.m = []; if (q.st >= 2) return; const p = N.fromPlot(q.pose, e.d.x, .3, e.d.z); K.boom(W, p, { r: 4, v: 11, hurt: 14, wreck: 3 }); if (N.onLawn(q, q.pose, e.d.x, e.d.z, .3)) K.put(W, Math.random() < .5 ? 'star0' : 'star1', e.d.p, e.d.x, e.d.z, ''); } },
    disco: { n: 'Street Disco', c: '#e04fb5', w: 2, warn: 1.5, d: 24, s: 'lot', say: 'Dance on {p} and feel better',
      start(W, e, K) { const i = K.lot(W, free(2.8)); if (i < 0) return false; e.d.p = i; }, go(W, e, K) { if (W.sim.plots[e.d.p].st >= 2) return; K.raze(W, e.d.p); K.fit(W, e.d.p, 'disco'); W.sim.cue('good', at(W.sim.plots[e.d.p]), 1); },
      tick(W, e, K) { const n = e._, t = W.sim.t, q = W.sim.plots[e.d.p]; if (q.st >= 2) { e.t1 = t; return; } if (t < (n.at || 0)) return; n.at = t + .5; if ((n.k = (n.k || 0) + 1) % 2) W.sim.cue('thump', at(q), .35); for (const m of K.living(W)) if (m.at === e.d.p && !m.duel) K.heal(W, m, 3); }, stop(W, e) { if (W.sim.plots[e.d.p].st < 2) strike(W, e.d.p); } },
    cake: { n: 'Birthday Cake', c: '#ffb3cf', w: 2, warn: 1.5, d: 40, s: 'lot', say: 'There is a very large one on {p}. Climb it and eat',
      start(W, e, K) { const i = K.lot(W, free(3.8)); if (i < 0) return false; e.d.p = i; }, go(W, e, K) { if (W.sim.plots[e.d.p].st >= 2) return; K.raze(W, e.d.p); K.fit(W, e.d.p, 'cake'); e._.left = 170; W.sim.cue('spawn', at(W.sim.plots[e.d.p]), 1); },
      tick(W, e, K) { const n = e._, t = W.sim.t; if (W.sim.plots[e.d.p].st >= 2 || !(n.left > 0 || n.left === undefined)) { e.t1 = t; return; } if (t < (n.at || 0)) return; n.at = t + .6; for (const m of K.living(W)) if (m.at === e.d.p && m.under === 'fit' && !m.duel && K.heal(W, m, 7)) { n.left = (n.left === undefined ? 100 : n.left) - 7; W.sim.cue('eat', W.sim.feet(m), .6); } }, stop(W, e) { if (W.sim.plots[e.d.p].st < 2) strike(W, e.d.p); } },
    stall: { n: 'Door-to-Door Salesman', c: '#ffcf3f', w: 2, warn: 1, d: 32, s: 'lot', say: 'He has set up on {p}, and will swap what you hold for something better',
      start(W, e, K) { const i = K.lot(W, free(2.4)); if (i < 0) return false; e.d.p = i; }, go(W, e, K) { if (W.sim.plots[e.d.p].st >= 2) return; K.raze(W, e.d.p); K.fit(W, e.d.p, 'stall'); K.put(W, 'trade', e.d.p, 0, 0, ''); W.sim.cue('spawn', at(W.sim.plots[e.d.p]), 1); }, stop(W, e) { if (W.sim.plots[e.d.p].st < 2) strike(W, e.d.p); } },
    skeleton: { n: 'Skeleton in the Closet', c: '#cfd3e6', w: 2, warn: 1.5, d: 34, s: 'lot', say: 'It got out, on {p}. Hit it', on: BIG,
      start(W, e, K) { const i = K.lot(W, q => q.pose.h > 2.6 && !q.xt); if (i < 0) return false; e.d.p = i; e.d.h = 4; const q = W.sim.plots[i]; e.d.n = [0, r1(q.P.homes.length ? q.P.face * 2.6 : 0), 0]; },
      at(W, e) { const p = e.done && npc(W, e); return p ? [p[0], p[1] + 1, p[2], 1] : null; }, struck: beaten,
      tick(W, e, K) {
        const sim = W.sim, q = sim.plots[e.d.p], n = e._; if (q.st >= 2) { e.t1 = sim.t; return; } n.x = n.x ?? e.d.n[0]; n.z = n.z ?? e.d.n[1]; let best = null, bd = 9; const c = npc(W, e);
        for (const m of K.living(W)) if (m.at === e.d.p && !m.duel) { const D = dist(sim.feet(m), c); if (D < bd) { bd = D; best = m; } }
        if (best) { const v = N.toPlot(q.pose, ...sim.feet(best)), dx = v[0] - n.x, dz = v[2] - n.z, L = Math.hypot(dx, dz) || 1, s = 3.9 * DT; if (L > .9 && N.onLawn(q, q.pose, n.x + dx / L * s, n.z + dz / L * s, .3)) { n.x += dx / L * s; n.z += dz / L * s; } n.y = Math.atan2(-dx, -dz); if (bd < 1.6 && sim.t > (n.hit || 0)) { n.hit = sim.t + 1.1; const p = sim.feet(best), D = Math.hypot(p[0] - c[0], p[2] - c[2]) || 1; sim.cue('bonk', p, 1); sim.push(best, [(p[0] - c[0]) / D * 9, 4, (p[2] - c[2]) / D * 9], .4); K.hurt(W, best, 13); } } else n.y = sim.t * 2 % 6.28;
        if (sim.t > (n.say || 0)) { n.say = sim.t + .09; e.d.n = [r2(n.x), r2(n.z), r1(n.y || 0)]; }
      } },
    meteor: { hard: 1, n: 'Meteor Shower', c: '#ff7a2e', w: 2, warn: 1, d: 9, s: 'lot', snd: 'siren', say: 'All of it on {p}', on: BIG, start(W, e, K) { const i = K.lot(W, () => true); if (i < 0) return false; e.d.p = i; e.d.m = []; }, tick(W, e, K) { if (W.sim.plots[e.d.p].st >= 2) { e.d.m = []; e.t1 = W.sim.t; return; } shower([7], .8, () => 1, 1)(W, e, K); } },
    icicles: { hard: 1, n: 'Icicle Weather', c: '#a8e6ff', w: 2, warn: 1, d: 10, s: 'lot', say: 'They are falling on {p}. They freeze', on: BIG, start(W, e, K) { const i = K.lot(W, () => true); if (i < 0) return false; e.d.p = i; e.d.m = []; }, tick(W, e, K) { if (W.sim.plots[e.d.p].st >= 2) { e.d.m = []; e.t1 = W.sim.t; return; } shower([6], .5, () => 1, 1)(W, e, K); } },
    fire: { n: 'House Fire', c: '#ff5a26', w: 2, warn: 1.5, d: 16, s: 'lot', snd: 'siren', say: 'The house on {p} is burning. Get out of it',
      start(W, e, K) { const i = K.lot(W, (q, W) => K.housed(W, q.i) > 8); if (i < 0) return false; e.d.p = i; },
      tick(W, e, K) { const sim = W.sim, n = e._; if (sim.t < (n.at || 0)) return; n.at = sim.t + .5; const all = [...sim.blocks.values()].filter(k => k.plot === e.d.p); if (all.length < 3 || sim.plots[e.d.p].st >= 2) { e.t1 = sim.t; return; } const k = K.pick(all), t = k.body.translation(); if (Math.random() < .6) sim.harm(k); sim.cue('sizzle', [t.x, t.y, t.z], .8); for (const m of K.living(W)) if (m.at === e.d.p && !m.duel && sim.roofed(m, sim.feet(m))) { K.fx(W, m, 'burn', 2); K.hurt(W, m, 5, '', 1); } } },

    // ---------- one or two people ----------
    notice: { ...one(2), hard: 1, n: 'Final Notice', c: '#ff3b3b', w: 2, warn: 0, d: 40, snd: 'siren', say: '{a} goes off in 40 seconds, unless they find some bubble wrap',
      start(W, e, K) { const m = K.pick(K.living(W)), l = K.lots(W).filter(i => i !== m.at); e.d.a = m.id; e.d.p = K.pick(l.length ? l : K.lots(W)); if (e.d.p === undefined) return false; K.scatter(W, 'shield', e.d.p); },
      tick(W, e, K) { const sim = W.sim, m = man(W, e.d.a), n = e._, left = e.t1 - sim.t; if (!m) { e.t1 = sim.t; return; } if (left < 9 && sim.t > (n.beep || 0)) { n.beep = sim.t + clamp(left / 8, .15, 1); sim.cue('tick', sim.feet(m), 1); } if (left > DT) return; const p = sim.feet(m), ok = m.shield > sim.t; K.boom(W, [p[0], p[1] + .5, p[2]], { r: 6, v: 15, hurt: 30, wreck: 3, skip: m }); if (ok) { K.score(W, m.id, 2); sim.cue('good', p, 1); } else K.hurt(W, m, 200); } },
    link: { ...two(), n: 'Joint Mortgage', c: '#4fe08a', w: 2, d: 30, say: '{a} and {b} are in this together. If one goes, both go', on: ANY, ok: (W, K) => K.living(W).length > 3, tick(W, e) { if (!man(W, e.d.a) || !man(W, e.d.b)) e.t1 = W.sim.t; }, stop(W, e, K) { for (const id of [e.d.a, e.d.b]) { const m = man(W, id); if (m) K.heal(W, m, 25); } } },
    warp: { ...one(2), n: 'Wrong Address', c: '#b05cff', w: 2, warn: 1, say: '{a} is being moved somewhere else', go(W, e, K) { const m = man(W, e.d.a), l = K.lots(W).filter(i => m && i !== m.at); if (!m || m.duel || !l.length) return; const q = W.sim.plots[K.pick(l)], [x, z] = N.lawn(q.P, 2), s = q.pose.h / q.P.h, p = W.sim.feet(m); W.sim.events.push({ t: 'poof', x: p[0], y: p[1], z: p[2] }); W.sim.place(m, N.fromPlot(q.pose, x * s, q.mt ? 1.6 : .2, z * s)); W.sim.cue('swap', W.sim.feet(m), 1); } },
    chill: { ...one(2), n: 'Cold Shoulder', c: '#8fe3ff', w: 2, warn: 1, say: '{a} is about to be frozen solid', on: ANY, go(W, e, K) { const m = man(W, e.d.a); if (m) { K.fx(W, m, 'frozen', 4.5); W.sim.cue('freeze', W.sim.feet(m), 1); } } },
    nap: { ...one(2), n: 'Afternoon Nap', c: '#8f9be0', w: 1, warn: 1.2, say: '{a} is very, very sleepy', on: ANY, go(W, e, K) { const m = man(W, e.d.a); if (m) { K.fx(W, m, 'nap', 4); K.heal(W, m, 30); } } },
    thief: { ...two(), n: 'Light Fingers', c: '#7d86b8', w: 2, warn: 1, say: '{a} just stole from {b}', on: ANY, ok: (W, K) => K.living(W).filter(m => m.it).length > 0 && K.living(W).length > 1, start(W, e, K) { const all = K.living(W), b = K.pick(all.filter(m => m.it && !m.duel)), a = b && K.pick(all.filter(m => m !== b && !m.duel)); if (!a) return false; e.d.a = a.id; e.d.b = b.id; }, go(W, e, K) { const a = man(W, e.d.a), b = man(W, e.d.b); if (!a || !b || a.duel || b.duel || !b.it) return; const [k, n] = [b.it, b.n]; b.it = a.it; b.n = a.n; a.it = k; a.n = n; W.sim.cue('swap', W.sim.feet(b), 1); W.sim.cue('pick', W.sim.feet(a), 1); } },
    leech: { ...one(2), n: 'Energy Vampire', c: '#c2304a', w: 2, warn: .6, d: 15, say: '{a} drains everybody close to them', on: ANY,
      go(W, e, K) { const m = man(W, e.d.a); if (m) K.fx(W, m, 'leech', 15); }, tick(W, e, K) { const sim = W.sim, m = man(W, e.d.a), n = e._; if (!m) { e.t1 = sim.t; return; } if (sim.t < (n.at || 0)) return; n.at = sim.t + .5; const p = sim.feet(m); for (const o of K.living(W)) if (o !== m && !!o.duel === !!m.duel && dist(sim.feet(o), p) < 4.6) { K.hurt(W, o, 3, m.id, 1); K.heal(W, m, 4); } } },
    fence: { ...two(), n: 'Fencing Lesson', c: '#ffd84a', w: 2, warn: 1, say: '{a} and {b} get a sword each', on: ANY, go(W, e, K) { for (const id of [e.d.a, e.d.b]) { const m = man(W, id); if (m && !m.duel) K.give(W, m, 'blade'); } } },
    treasure: { ...one(2), n: 'Buried Treasure', c: '#ffcf3f', w: 2, warn: 0, d: 28, say: '{a} found a map. The X is on {p}',
      start(W, e, K) { const m = K.pick(K.living(W).filter(m => m.at >= 0)); if (!m) return false; const P = W.sim.plots[m.at].pose, l = K.lots(W).filter(i => { const q = W.sim.plots[i].pose, D = Math.hypot(q.x - P.x, q.z - P.z); return i !== m.at && D < 32 && q.y - P.y < 2.4; }); if (!l.length) return false; e.d.a = m.id; e.d.p = K.pick(l); const id = K.scatter(W, 'xmark', e.d.p); if (id === undefined) return false; W.loot.get(id).by = m.id; e._.l = id; },
      tick(W, e) { if (!man(W, e.d.a) || W.sim.plots[e.d.p].st >= 2) e.t1 = W.sim.t; }, stop(W, e) { for (const l of [...W.loot.values()]) if (l.k === 'xmark' && l.p === e.d.p) W.loot.delete(l.id); } },
    golem: { n: 'Snowman', c: '#cfe9ff', w: 0, quiet: 1, warn: 0, d: 20, s: 'man', on: ANY, start(W, e) { e.d.h = 3; if (!e.d.n) { e.d.n = [0, 0, 0]; e.d.p = e.d.p || 0; e.d.a = e.d.a || ''; } W.sim.cue('spawn', npc(W, e) || [0, 0, 0], 1); },
      at(W, e) { const p = npc(W, e); return p ? [p[0], p[1] + 1, p[2], 1.1] : null; }, struck(W, e, n, K, by) { if (by !== e.d.a) beaten(W, e, n, K, ''); },
      tick(W, e, K) { const sim = W.sim, n = e._, c = npc(W, e); if (!c) { e.t1 = sim.t; return; } if (sim.t < (n.at || 0)) return; n.at = sim.t + 1; let best = null, bd = 17; for (const m of K.living(W)) if (m.id !== e.d.a && !m.duel) { const D = dist(sim.feet(m), c); if (D < bd) { bd = D; best = m; } } if (!best) return; const q = sim.feet(best), T = bd / 24, y = Math.atan2(-(q[0] - c[0]), -(q[2] - c[2])), a = [c[0] - Math.sin(y) * 1, c[1] + 1.5, c[2] - Math.cos(y) * 1]; e.d.n = [e.d.n[0], e.d.n[1], r1(y)]; sim.launch('snow', a, [(q[0] - a[0]) / T, (q[1] + 1 - a[1]) / T + N.FLY.snow.g * sim.G0 * T / 2, (q[2] - a[2]) / T], e.d.a); sim.cue('throw', a, .8); } },
    orbital: { n: 'Orbital Delivery', c: '#ff8a3c', w: 0, quiet: 1, warn: 0, d: 2.5, s: 'all', on: ANY, start(W, e) { e.d.m = e.d.m || []; }, tick(W, e, K) { N.falling(W, e, K); } },

    // ---------- everybody ----------
    doom: { hard: 1, n: 'Compulsory Purchase', c: '#ff2a1e', w: 1, warn: 9, d: 9, s: 'all', snd: 'siren', say: 'Half the lots are coming down. The red half', ok: (W, K) => K.lots(W).length > 4 && W.clock > 30 && W.L.gm !== 'share',
      start(W, e, K) { const l = K.shuffle(K.lots(W)); e.d.s = l.slice(0, Math.floor(l.length / 2)); }, tick(W, e, K, a) { const n = e._, i = e.d.s[n.i = n.i === undefined ? Math.max(0, Math.floor((a - .1) / .5)) : n.i]; if (i === undefined || a < n.i * .5) return; n.i++; const q = W.sim.plots[i]; if (q.st >= 2) return; K.boom(W, [q.pose.x, q.pose.y + .4, q.pose.z], { r: 11, v: 20, hurt: 40, wreck: 7, big: 1 }); W.sim.drop(i); } },
    beacon: { hard: 1, n: 'Assembly Point', c: '#ff5141', w: 1, warn: 24, d: .1, s: 'all', snd: 'siren', say: 'Be on {p} when the light goes out. Everybody else is gone', ok: (W, K) => K.lots(W).length > 3 && W.clock > 35 && K.living(W).length > 2 && W.L.gm !== 'share',
      start(W, e, K) { const c = W.sim.plots.filter(q => free(3)(q) && q.st === 0 && !q.y).sort((a, b) => Math.hypot(a.pose.x, a.pose.z) - Math.hypot(b.pose.x, b.pose.z)).slice(0, 4); if (!c.length) return false; e.d.p = K.pick(c).i; K.raze(W, e.d.p); K.fit(W, e.d.p, 'beacon'); W.sim.cue('spawn', at(W.sim.plots[e.d.p]), 1); },
      go(W, e, K) { const q = W.sim.plots[e.d.p]; if (q.st < 2) for (const m of K.living(W)) { if (m.duel || m.at === e.d.p) continue; const p = W.sim.feet(m); m.zapT = W.sim.t; W.sim.events.push({ t: 'bolt', x: p[0], y: p[1], z: p[2] }); W.sim.cue('thunder', p, 1); K.hurt(W, m, 300); } W.sim.cue('good', at(q), 1); }, stop(W, e) { if (W.sim.plots[e.d.p].st < 2) strike(W, e.d.p); } },
    burnwall: { hard: 1, n: 'Controlled Burn', c: '#ff6a26', w: 2, warn: 3.5, d: 12, s: 'all', snd: 'siren', say: 'A wall of fire is crossing the street. Stand where the gaps are', ok: W => W.L.kind === 'lots',
      // w: [axis it moves along, from, to, gaps...]
      start(W, e, K) { const ax = Math.random() < .5 ? 0 : 1, s = Math.random() < .5 ? -1 : 1, R = (ax ? W.L.hz : W.L.hx) + 4, g = []; for (const q of W.sim.plots) { if (q.st >= 2) continue; const c = (ax ? q.pose.x : q.pose.z) + K.rand(-.55, .55) * q.pose.h; if (!g.some(v => Math.abs(v - c) < 4)) g.push(r1(c)); } e.d.w = [ax, r1(-s * R), r1(s * R), ...g]; },
      tick(W, e, K, a) { const sim = W.sim, w = e.d.w, k = a / 12, p = w[1] + (w[2] - w[1]) * k, n = e._; if (sim.t > (n.at || 0)) { n.at = sim.t + 1; sim.cue('sizzle', w[0] ? [0, 2, p] : [p, 2, 0], 1); } for (const m of K.living(W)) { if (m.duel || sim.t < (m.wall || 0)) continue; const f = sim.feet(m), x = w[0] ? f[2] : f[0], z = w[0] ? f[0] : f[2]; if (Math.abs(x - p) > .7 || w.slice(3).some(g => Math.abs(g - z) < 1.75)) continue; m.wall = sim.t + 1.2; const s = Math.sign(w[2] - w[1]); sim.push(m, w[0] ? [0, 5, s * 7] : [s * 7, 5, 0], .4); K.fx(W, m, 'burn', 2.5); K.hurt(W, m, 30); } } },
    santa: { n: 'Secret Santa', c: '#e8473c', w: 2, warn: .6, d: 0, s: 'all', snd: 'good', say: 'A present on every lot', ok: W => W.L.kind === 'lots', go(W, e, K) { for (const i of K.shuffle(K.lots(W)).slice(0, 14)) K.scatter(W, 'present', i); } },
    trick: { n: 'Trick or Treat', c: '#ff8a26', w: 2, warn: .8, d: 0, s: 'all', say: 'There is a bowl at every door. Most of them are fine', ok: W => W.L.kind === 'lots', go(W, e, K) { for (const i of K.shuffle(K.lots(W)).slice(0, 12)) { const q = W.sim.plots[i]; if (q.P.homes.length === 1 && !q.xt && N.onLawn(q, q.pose, 1.6, q.P.face * 2.4, .4)) K.put(W, 'bowl', i, 1.6, q.P.face * 2.4, ''); else K.scatter(W, 'bowl', i); } } },
    roofs: { n: 'Pigeon Post', c: '#c9d3e6', w: 2, warn: .6, d: 0, s: 'all', say: 'It left everything on the roofs', ok: (W, K) => K.lots(W).filter(i => K.housed(W, i) > 8).length > 1, go(W, e, K) { for (const i of K.shuffle(K.lots(W).filter(i => K.housed(W, i) > 8)).slice(0, 6)) { const q = W.sim.plots[i], h = q.P.homes[0], x = h[0] - q.P.x + K.rand(-1.5, 1.5), z = h[1] - q.P.z + K.rand(-1.5, 1.5), p = N.fromPlot(q.pose, x, 12, z), y = W.sim.floor(p[0], p[1], p[2], 13); if (y !== null && y - q.pose.y > 1) K.put(W, Math.random() < .5 ? K.pick(N.FINE) : N.item(Math.random()), i, x, z, '', y - q.pose.y); } } },
    superb: { hard: 1, n: 'Fireworks Factory', c: '#ff4060', w: 2, warn: .8, d: 16, s: 'all', snd: 'siren', say: 'All four kinds. Some follow you, some freeze, some burn, some take the lawn with them', on: ANY, start(W, e) { e.d.m = []; }, tick(W, e, K) { shower(W.L.kind === 'tiles' ? [1, 2, 3] : [8, 1, 2, 3], 1.15, n => 1 + Math.ceil(n / 4))(W, e, K); } },
    bolt: { hard: 1, n: 'Lightning Storm', c: '#ffe63c', w: 2, warn: 1.5, d: 15, s: 'all', say: 'It goes for whoever is highest', on: ANY, start(W, e) { e.d.m = []; }, tick(W, e, K) { N.falling(W, e, K); const n = e._, sim = W.sim; if (sim.t < (n.at || 0) || sim.t > e.t1 - 2) return; n.at = sim.t + 2.6; const m = K.living(W).filter(m => !m.duel && (m.og || m.vy < 3)).sort((a, b) => sim.feet(b)[1] - sim.feet(a)[1]).slice(0, 1 + Math.floor(K.living(W).length / 6)); for (const o of m) e.d.m.push([...sim.feet(o).map(r1), r2(sim.t + 1.5), 4, o.id]); } },
    snowfight: { n: 'Snowball Fight', c: '#cfe9ff', w: 2, warn: 1, d: 18, s: 'all', say: 'Everybody has snowballs, and the ground is slippery', on: ANY, mods: [1, .55], go(W, e, K) { for (const m of K.living(W)) if (!m.duel) { K.give(W, m, 'snow'); m.n = 20; } } },
    flash: { hard: 1, n: 'Flash Flood', c: '#3aa3b0', w: 2, warn: 0, d: 25, s: 'all', snd: 'siren', say: 'Climb, and defend it. Everybody gets coconuts', ok: W => !W.sea, start(W, e, K) { N.EVENTS.flood.start(W, e, K); for (const m of K.living(W)) if (!m.duel) K.give(W, m, 'coco'); }, stop(W) { N.EVENTS.flood.stop(W); } },
    tax: { n: 'Council Tax', c: '#9aa3b8', w: 1, warn: 1.5, d: 0, s: 'all', say: 'Everybody pays half their health', on: ANY, ok: W => W.clock > 25, go(W, e, K) { for (const m of K.living(W)) { const p = W.hs.pl[m.id]; if (p.hp > 10) K.hurt(W, m, Math.floor(p.hp / 2)); } W.sim.cue('bad', [0, 4, 0], 1); } },
    outbreak: { n: 'Outbreak', c: '#7fae3a', w: 1, warn: 1.2, d: 30, s: 'all', snd: 'siren', say: '{a} is undead. It spreads by touch', on: ANY, ok: (W, K) => K.living(W).length > 2, start(W, e, K) { e.d.a = K.pick(K.living(W)).id; }, go(W, e, K) { const m = man(W, e.d.a); if (m) K.become(W, m, 'ghoul'); },
      tick(W, e, K) { const sim = W.sim, men = K.living(W), g = men.filter(m => m.mo === 'ghoul'); if (!g.length) { e.t1 = sim.t; return; } for (const m of g) { if (m.duel) continue; const p = sim.feet(m); for (const o of men) if (o.mo !== 'ghoul' && !o.duel && dist(sim.feet(o), p) < 1.35 && o.shield <= sim.t) { K.become(W, o, 'ghoul'); o.by = m.id; o.byT = sim.t; K.hurt(W, o, 12, m.id); sim.cue('bad', sim.feet(o), 1); } } }, stop(W, e, K) { for (const m of K.living(W)) if (m.mo === 'ghoul') K.become(W, m, ''); } },
    mystery: { hard: 1, n: 'One of Us', c: '#8c2f3a', w: 1, warn: 2.5, d: 34, s: 'all', say: 'Somebody has a letter opener. Somebody else has a badge. Nobody says who', on: ANY, ok: (W, K) => K.living(W).length > 3, start(W, e, K) { const m = K.shuffle(K.living(W).filter(m => !m.duel)); if (m.length < 3) return false; e.d.a = m[0].id; e.d.b = m[1].id; },
      go(W, e, K) { const a = man(W, e.d.a), b = man(W, e.d.b); if (!a || !b) { e.t1 = W.sim.t; return; } K.give(W, a, 'dagger'); a.n = 12; K.give(W, b, 'long'); b.n = 3; }, tick(W, e) { if (!man(W, e.d.a)) { e.t1 = W.sim.t; e._.won = 1; } }, stop(W, e, K) { const a = man(W, e.d.a), b = man(W, e.d.b); if (a && a.it === 'dagger') { a.it = ''; a.n = 0; } if (b && e._.won) { K.score(W, b.id, 2); K.heal(W, b, 30); W.sim.cue('good', W.sim.feet(b), 1); } } },
    climb: { n: 'Fire Drill', c: '#e8473c', w: 2, warn: 1, d: 28, s: 'all', snd: 'siren', say: 'Somebody has to press the button on top of the tower on {p}, or the sprinklers come on', ok: (W, K) => W.L.kind === 'lots' && !W.sea,
      start(W, e, K) { const i = K.lot(W, free(3.4)); if (i < 0) return false; e.d.p = i; K.raze(W, i); K.fit(W, i, 'climb'); K.put(W, 'alarm', i, 0, 0, '', N.FIT.climb.top); }, stop(W, e, K) { if (W.sim.plots[e.d.p].st < 2) strike(W, e.d.p); if (!e._.won && W.hs.ph === 'play' && !W.sea) N.start(W, 'flood'); } },
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = N;
})(typeof window !== 'undefined' ? window : globalThis);
