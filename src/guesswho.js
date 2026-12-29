// Guess Who rules. Runs in the server worker or local practice host, except for the constants and helpers on LM.GW that the client shares.
// Player state lives in pl[id].g and round state in hs.gw. Every timer is stored as the value of hs.rem at which it
// runs out, so a running timer costs no network traffic and survives a host change.
(function () {
  'use strict';
  const LM = window.LM = window.LM || {};
  const GW = LM.GW = {
    WALK: 2.6, SPRINT: 5.6, HUNT: 4.9, RANGE: 45, COOL: 1.5, DRAW: .3, BLIND: 10, STRIKES: 3,
    SWAPS: 2, REVEAL: 4, RED_CD: 45, JAIL: 6, NOTICE: 6, SHIRTS: 300, REACH: 2,
    TIME: { white: 4.5, red: 6, purple: 2, green: .8, color: 5.2 },
    EFFECT: { crowd: 8, jail: 6, deposit: 4, blackout: 8 },
  };
  const r2 = v => Math.round(v * 100) / 100;
  // 300 distinct shirts: 30 hues, each in 10 shades. Everyone else about a villager is identical.
  GW.shirt = function (sk) {
    sk = ((sk | 0) % GW.SHIRTS + GW.SHIRTS) % GW.SHIRTS;
    const h = (sk % 30) / 30, shade = Math.floor(sk / 30), s = shade % 2 ? .78 : .42, l = .24 + Math.floor(shade / 2) * .125;
    const f = n => { const k = (n + h * 12) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return (f(0) << 16) | (f(8) << 8) | f(4);
  };
  GW.active = (until, rem) => until !== undefined && rem > until;
  // seconds left on a timer
  GW.left = (until, rem) => GW.active(until, rem) ? rem - until : 0;
  GW.hunters = n => n >= 10 ? 3 : n >= 6 ? 2 : 1;
  // the chance each player has of being drawn as a Hunter, k drawn without replacement by weight
  GW.odds = function (ids, weights, k) {
    const out = {}, w = ids.map(id => weights && weights[id] > 0 ? weights[id] : 1), used = [];
    ids.forEach(id => { out[id] = 0; });
    (function draw(left, total, p) {
      if (!left || total <= 0) return;
      ids.forEach((id, i) => {
        if (used.includes(i)) return;
        const q = p * w[i] / total;
        out[id] += q;
        used.push(i); draw(left - 1, total - w[i], q); used.pop();
      });
    })(Math.min(k, ids.length), w.reduce((a, b) => a + b, 0), 1);
    for (const id of ids) out[id] = Math.round(out[id] * 100);
    return out;
  };
  // which of these standing bodies a bullet meets first: [{key, p:[x,y,z]}] -> {key, d, at} or null
  GW.firstBody = function (eye, yaw, pitch, list, claim) {
    const c = Math.cos(pitch), dx = -Math.sin(yaw) * c, dy = Math.sin(pitch), dz = -Math.cos(yaw) * c, a = dx * dx + dz * dz;
    if (a < 1e-4) return null;
    let best = null;
    for (const b of list) {
      // the body the shooter had in their sights gets a little slack for network delay
      const slack = b.key === claim, r = slack ? .8 : .36, ox = eye[0] - b.p[0], oz = eye[2] - b.p[2];
      const h = ox * dx + oz * dz, q = h * h - a * (ox * ox + oz * oz - r * r);
      if (q < 0) continue;
      const near = (-h - Math.sqrt(q)) / a, t = slack ? near + .44 : near;
      if (t < 0 || t > GW.RANGE || (best && best.d <= t)) continue;
      const y = eye[1] + dy * -h / a, foot = b.p[1] - (slack ? .3 : 0);
      if (y < foot || y > foot + (slack ? 2.4 : 1.85)) continue;
      best = { key: b.key, d: t, at: [b.p[0], y, b.p[2]] };
    }
    return best;
  };

  // ---------- the map: tasks, the walking loop and the hideout, each with the floor under it ----------
  // Where a body can stand at or beside a point: [x, z, y]. Search up from the ground: towns are hollow underneath.
  function stand(E, x, z) {
    if (!E.navOk) return [x, z, 0];
    for (let r = 0; r <= 2.5; r += .5) {
      const n = r ? 12 : 1;
      for (let i = 0; i < n; i++) {
        const px = x + Math.cos(i / n * 6.2832) * r, pz = z + Math.sin(i / n * 6.2832) * r;
        for (let y = 0; y < 24; y += .4) if (E.navOk(px, pz, y)) return [r2(px), r2(pz), r2(Math.max(-50, E.groundBelow(px, pz, y + .33)))];
      }
    }
    return [x, z, 0];
  }
  GW.layout = function () {
    const E = LM.E, W = E.world();
    if (!W) return null;
    if (W.gwl) return W.gwl;
    const src = W.gw || (W.def && W.def.gw) || improvise(E);
    const at = t => { const s = Number.isFinite(t.y) ? [t.x, t.z, t.y] : stand(E, t.x, t.z); return { x: t.x, z: t.z, y: s[2], sx: s[0], sz: s[1] }; };
    const tasks = src.tasks.map(t => Object.assign({}, t, at(t), t.to ? { to: at(t.to) } : {}));
    const kind = k => tasks.map((t, i) => i).filter(i => tasks[i].kind === k);
    return (W.gwl = { tasks, paths: src.paths.map(at), hideout: src.hideout || null,
      white: kind('white'), red: kind('red'), purple: kind('purple'), green: kind('green').filter(i => tasks[i].to) });
  };
  // a map without Guess Who data still plays: scatter some jobs over its ground floor
  function improvise(E) {
    const rng = LM.rng ? LM.rng(41) : Math.random, tasks = [], names = ['Sort mail', 'Stock shelves', 'Scan tickets', 'Water plants', 'Sweep up', 'Read notices', 'Check meter', 'Fold laundry', 'Count change', 'Wipe windows'];
    const spot = gap => { let s; for (let i = 0; i < 40; i++) { s = E.freeSpot(rng, .6, null, { ground: true }); if (tasks.every(t => Math.hypot(t.x - s[0], t.z - s[1]) > gap)) break; } return { x: s[0], z: s[1] }; };
    names.forEach((name, i) => tasks.push(Object.assign(spot(6), { name, zone: 'Zone ' + (1 + i % 5), kind: 'white' })));
    ['crowd', 'blackout'].forEach((effect, i) => tasks.push(Object.assign(spot(6), { name: i ? 'Cut the power' : 'Start a rumour', zone: 'Zone ' + (i + 1), kind: 'red', effect })));
    for (let i = 0; i < 2; i++) tasks.push(Object.assign(spot(6), { name: 'Drop box', zone: 'Zone ' + (i + 1), kind: 'purple' }));
    // the loop: spots ordered by their angle around the middle of the map
    const b = E.world().bounds || [-10, 10, -10, 10], cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2;
    const paths = Array.from({ length: 12 }, () => { const s = E.freeSpot(rng, .6, null, { ground: true }); return { x: s[0], z: s[1] }; })
      .sort((p, q) => Math.atan2(p.z - cz, p.x - cx) - Math.atan2(q.z - cz, q.x - cx));
    return { tasks, paths };
  }
  GW.inHideout = function (x, z, pad) {
    const L = GW.layout(), h = L && L.hideout;
    return !!h && Math.abs(x - h.x) <= h.w / 2 + (pad || 0) && Math.abs(z - h.z) <= h.d / 2 + (pad || 0);
  };
  // Hideout doors: Hunters never get through, and nobody walks in while a sabotage has them locked.
  // Puts body b, which was at ox, oz, back outside and returns true when it is stopped.
  GW.barrier = function (b, ox, oz, shut) {
    if (!shut || !GW.inHideout(b.x, b.z, .3) || GW.inHideout(ox, oz, .3)) return false;
    if (!GW.inHideout(ox, b.z, .3)) b.x = ox; else if (!GW.inHideout(b.x, oz, .3)) b.z = oz; else { b.x = ox; b.z = oz; }
    return true;
  };
  // Why player state p can't start task i right now, or '' when they can. The client uses it for hints and outlines.
  GW.refuse = function (s, p, i, rem, inside) {
    const L = GW.layout(), t = L && L.tasks[i], g = p && p.g, R = s.gw;
    if (!t || !g || !R || p.t !== 'h' || p.al !== 1 || s.ph !== 'play') return 'Not now';
    if (t.kind === 'white') {
      if (R.v === 'refresh') return g.last === i ? 'Do a different job first' : '';
      if (g.carry >= 0) return 'Take what you carry to a purple drop';
      return !g.list.includes(i) ? 'Not on your list' : g.done.includes(i) ? 'Already delivered' : '';
    }
    if (t.kind === 'red') {
      if (R.activeRed && !R.activeRed.includes(i)) return 'Offline this round';
      return GW.active(R.red[i], rem) ? 'Ready in ' + Math.ceil(GW.left(R.red[i], rem)) + ' s' : '';
    }
    if (t.kind === 'purple') return R.v === 'deposit' && g.carry >= 0 ? '' : 'Nothing to deliver';
    if (t.kind === 'green') return !t.to ? 'Closed' : !inside && GW.active(g.rv, rem) ? 'Hideouts locked for ' + Math.ceil(GW.left(g.rv, rem)) + ' s' : '';
    if (t.kind === 'color') return GW.active(g.rv, rem) ? 'Hideouts locked for ' + Math.ceil(GW.left(g.rv, rem)) + ' s' : g.sw > 0 ? '' : 'No shirt swaps left';
    return 'Not now';
  };

  // ---------- the host's rules. kit: helpers private to modes.js ----------
  GW.host = function (kit) {
    const { ev, end, spawnAll, where, rand, shuffle } = kit, E = () => LM.E;
    const isLive = p => p && p.al === 1;
    const team = (hs, t) => Object.keys(hs.pl).filter(id => hs.pl[id].t === t && isLive(hs.pl[id]));
    const key = n => typeof n.i === 'number' ? 'n' + n.i : n.id;

    // ---- walking ----
    // One step along a route, turning on the spot at each corner. Returns 'there', 'stuck' or ''.
    function walk(b, ai, x, z, y, speed, dt) {
      const e = E(), to = x + ',' + z;
      if (ai.to !== to || !ai.path) { ai.path = e.path(b.x, b.z, x, z, b.y || 0, y) || []; ai.to = to; ai.pi = 0; ai.sx = b.x; ai.sz = b.z; ai.st = 0; }
      const flat = Math.hypot(x - b.x, z - b.z);
      if (flat < .35 && Math.abs((b.y || 0) - y) < 1.2) { ai.path = null; ai.bad = 0; still(b, dt); return 'there'; }
      let gx = x, gz = z;
      if (ai.path.length) { ai.pi = e.pathNext(b, ai.path, ai.pi); if (ai.pi < ai.path.length - 1) { gx = ai.path[ai.pi][0]; gz = ai.path[ai.pi][1]; } }
      const dx = gx - b.x, dz = gz - b.z, l = Math.hypot(dx, dz);
      b.vy = b.vy || 0; b.mv = 1;
      if (l > .01) { const v = Math.min(speed, l / dt); b.yaw = Math.atan2(-dx, -dz); e.move(b, dx / l * v, dz / l * v, dt, .35, 1.8); }
      ai.st += dt;
      if (ai.st > 1) {
        const far = Math.hypot(b.x - ai.sx, b.z - ai.sz);
        ai.sx = b.x; ai.sz = b.z; ai.st = 0;
        if (far < speed * .25) { ai.path = null; ai.bad = (ai.bad || 0) + 1; if (ai.bad > 2) { ai.bad = 0; return 'stuck'; } } else ai.bad = 0;
      }
      return '';
    }
    function still(b, dt) { b.mv = 0; b.vy = b.vy || 0; if (b.og && !b.vy) return; E().move(b, 0, 0, dt, .35, 1.8); }

    // ---- townsfolk ----
    function drop(hs, me, ai) { const U = hs._.gwUse; if (ai.task >= 0 && U[ai.task] === me) delete U[ai.task]; ai.task = -1; ai.at = 0; }
    function nearestPath(b) { const P = GW.layout().paths; let k = 0, d = 1e9; P.forEach((p, i) => { const q = Math.hypot(p.x - b.x, p.z - b.z); if (q < d) { d = q; k = i; } }); return k; }
    // pick the next errand: a white job in another zone that nobody has claimed, or the next stretch of the loop
    function errand(hs, n, ai) {
      const L = GW.layout(), U = hs._.gwUse;
      drop(hs, key(n), ai);
      n.po = 0; ai.quit = 0; ai.path = null;
      if (Math.random() < (ai.walked ? .6 : .25)) {
        const free = L.white.filter(i => U[i] === undefined && L.tasks[i].zone !== ai.zone)
          .sort((a, b) => Math.hypot(L.tasks[a].x - n.x, L.tasks[a].z - n.z) - Math.hypot(L.tasks[b].x - n.x, L.tasks[b].z - n.z)).slice(0, 5);
        if (free.length) {
          ai.task = free[Math.floor(Math.random() * free.length)]; U[ai.task] = key(n); ai.walked = 0;
          const t = L.tasks[ai.task]; ai.goal = [t.sx, t.sz, t.y]; return;
        }
      }
      if (!L.paths.length) { ai.goal = [n.x, n.z, n.y || 0]; ai.wait = 2; return; }
      if (ai.wp === undefined || !ai.walked) ai.wp = nearestPath(n);
      ai.wp = (ai.wp + ai.dir + L.paths.length) % L.paths.length; ai.walked = 1;
      const p = L.paths[ai.wp], jx = p.sx + rand(-.7, .7), jz = p.sz + rand(-.7, .7);
      const ok = !E().navOk || E().navOk(jx, jz, p.y);
      ai.goal = [ok ? jx : p.sx, ok ? jz : p.sz, p.y];
    }
    function villager(hs, n, dt) {
      const ai = n.ai, me = key(n);
      if (ai.dir === undefined) { ai.dir = Math.random() < .5 ? 1 : -1; ai.wait = rand(0, 5); ai.task = -1; }
      if (ai.rush) {
        // a crowd sabotage: run to the scene and mill about
        if (hs.rem <= ai.rush[3]) { ai.rush = null; ai.goal = null; ai.wait = rand(0, 1.5); }
        else { if (!ai.rush[4] && walk(n, ai, ai.rush[0], ai.rush[1], ai.rush[2], GW.WALK, dt)) ai.rush[4] = 1; if (ai.rush[4]) still(n, dt); return; }
      }
      if (ai.quit > 0 && (ai.quit -= dt) <= 0) { ai.wait=0; errand(hs, n, ai); return; }
      if (ai.wait > 0) {
        ai.wait -= dt; still(n, dt);
        if (ai.wait <= 0) {
          if (n.po===3) { drop(hs,me,ai); ai.wait=rand(4,5); }
          ai.goal = null; n.po = 0;
        }
        return;
      }
      if (!ai.goal) { errand(hs, n, ai); return; }
      const t = ai.task >= 0 ? GW.layout().tasks[ai.task] : null;
      if (t && hs._.gwUse[ai.task] !== me) { ai.task = -1; errand(hs, n, ai); return; }
      const r = walk(n, ai, ai.goal[0], ai.goal[1], ai.goal[2], GW.WALK, dt);
      if (r === 'stuck') { ai.walked = 0; errand(hs, n, ai); }
      else if (r) {
        if (t) {
          face(n,t); ai.at=1; ai.zone=t.zone; n.po=3; ai.wait=GW.TIME.white;
          // Decide at arrival so a long walk never consumes the quit timer.
          ai.quit = Math.random()<.16 ? rand(1,3.4) : 0;
        }
        else if (Math.random() < .12) ai.wait = rand(.6, 2.5);
        else ai.goal = null;
      }
    }
    function face(b, t) { if (Math.hypot(t.x - b.x, t.z - b.z) > .15) b.yaw = Math.atan2(-(t.x - b.x), -(t.z - b.z)); }

    // ---- hider jobs ----
    function stop(hs, id) {
      const g = hs.pl[id] && hs.pl[id].g;
      if (!g || g.job < 0) return;
      if (hs._.gwUse[g.job] === id) delete hs._.gwUse[g.job];
      g.job = -1; g.at = 0;
    }
    function begin(hs, ros, id, i) {
      const p = hs.pl[id], w = where(hs, ros, id), t = GW.layout().tasks[i];
      if (!t || !w || !p.g || p.g.job >= 0 || Math.hypot(t.x - w[0], t.z - w[2]) > GW.REACH + .4 || Math.abs(t.y - w[1]) > 2) return false;
      let no = GW.refuse(hs, p, i, hs.rem, GW.inHideout(w[0], w[2], .5));
      if (!no && t.kind === 'white') {
        const U = hs._.gwUse, o = U[i];
        // an errand still on its way gives up the spot; someone already standing there keeps it
        const n = o && o[0] === 'n' && hs._.npc.find(q => 'n' + q.i === o);
        const bot = o && hs.bots[o] && hs._.ai[o];
        if (o && o !== id && (n ? n.ai.at : bot ? hs.pl[o].g.job === i : hs.pl[o] && hs.pl[o].g && hs.pl[o].g.job === i)) no = 'Someone is using that';
        else U[i] = id;
      }
      if (no) { ev(hs, ['gno', id, no]); return false; }
      p.g.job = i; p.g.at = r2(hs.rem); hs._.gwPos[id] = [w[0], w[2]];
      return true;
    }
    const remaining = g => g.list.filter(i => !g.done.includes(i));
    function finish(hs, ros, id, i) {
      const p = hs.pl[id], g = p.g, R = hs.gw, t = GW.layout().tasks[i];
      stop(hs, id);
      const notice = n => R.notes.push([r2(hs.rem - GW.NOTICE), n]);
      if (t.kind === 'white') {
        if (R.v === 'refresh') { R.n++; g.last = i; } else g.carry = i;
        notice(i);
      } else if (t.kind === 'purple') { g.done.push(g.carry); g.carry = -1; R.n++; notice(i); }
      else if (t.kind === 'red') sabotage(hs, ros, id, i, t);
      else if (t.kind === 'green') {
        const b = hs.bots[id], yaw = r2((where(hs, ros, id) || [0, 0, 0, 0])[3]);
        if (b) { b.x = t.to.sx; b.z = t.to.sz; b.y = t.to.y; b.vy = 0; }
        ev(hs, ['tp', id, t.to.sx, t.to.sz, t.to.y, yaw]);
      } else if (t.kind === 'color') {
        let sk = p.sk; while (sk === p.sk) sk = Math.floor(Math.random() * GW.SHIRTS);
        p.sk = sk; g.sw--;
      }
      ev(hs, ['gd', id, i]);
    }
    function sabotage(hs, ros, id, i, t) {
      const R = hs.gw, g = hs.pl[id].g, fx = GW.EFFECT[t.effect] ? t.effect : 'crowd', until = r2(hs.rem - GW.EFFECT[fx]);
      let who = '';
      if (R.v === 'refresh') R.n += fx === 'deposit' ? 5 : 4;
      else { const k = remaining(g).find(q => q !== g.carry); if (k !== undefined) { g.done.push(k); R.n++; } }
      R.notes.push([r2(hs.rem - 2), i]);
      if (fx === 'deposit' && R.v === 'deposit') {
        for (const h of team(hs,'h')) {
          const other=hs.pl[h].g;
          if (other.carry < 0) continue;
          if (other.job >= 0 && GW.layout().tasks[other.job].kind === 'purple') stop(hs,h);
          other.done.push(other.carry); other.carry=-1; R.n++;
        }
      }
      if (fx === 'crowd' || fx === 'jail') {
        // Release a small wave at the sabotage point, bounded for the relay.
        const crowd=hs._.npc;
        let next=crowd.reduce((m,n)=>Math.max(m,n.i+1),0);
        for(let j=0;j<4 && crowd.length<42;j++) {
          const x=t.sx+Math.cos(j*1.57), z=t.sz+Math.sin(j*1.57);
          const ok=!E().navOk || E().navOk(x,z,t.y);
          crowd.push({i:next++,x:ok?x:t.sx,z:ok?z:t.sz,y:t.y,vy:0,yaw:j*1.57,
            sk:fx==='jail'?j+2:Math.floor(Math.random()*GW.SHIRTS),po:0,ai:{}});
        }
      }
      R.red[i] = r2(hs.rem - GW.RED_CD); g.rv = r2(hs.rem - GW.REVEAL);
      if (fx === 'crowd') for (const n of hs._.npc) {
        if (Math.hypot(n.x - t.x, n.z - t.z) > 45) continue;
        drop(hs, key(n), n.ai);
        const a = Math.random() * 6.2832, r = rand(1, 5), x = t.sx + Math.cos(a) * r, z = t.sz + Math.sin(a) * r, ok = !E().navOk || E().navOk(x, z, t.y);
        n.po = 0; n.ai.quit = 0; n.ai.wait = 0; n.ai.path = null; n.ai.rush = [ok ? x : t.sx, ok ? z : t.sz, t.y, until];
      }
      if (fx === 'jail') {
        let bd = 1e9;
        for (const h of team(hs, 's')) { const w = where(hs, ros, h), d = w ? Math.hypot(w[0] - t.x, w[2] - t.z) : 1e9; if (d < bd) { bd = d; who = h; } }
        if (who) { hs.pl[who].g.jail = until; hs.pl[who].g.aim = 0; }
      }
      R.fx = [fx, until, i, who];
      ev(hs, ['gs', id, i, fx, who]);
    }

    // ---- the revolver ----
    function aim(hs, ros, id, on) {
      const g = hs.pl[id].g, w = where(hs, ros, id);
      if (GW.active(g.blind, hs.rem) || GW.active(g.jail, hs.rem)) on = 0;
      if (!w || !!g.aim === !!on) return;
      g.aim = on ? 1 : 0; hs._.gwAim[id] = { t: 0, x: w[0], z: w[2] };
      ev(hs, ['ga', id, g.aim]);
    }
    function shoot(hs, ros, id, yaw, pitch, claim) {
      const p = hs.pl[id], g = p.g, w = where(hs, ros, id), A = hs._.gwAim[id];
      if (!w || !g.aim || !A || A.t < GW.DRAW || (hs._.gcd[id] || 0) > 0 || !Number.isFinite(yaw) || !Number.isFinite(pitch) || GW.inHideout(w[0], w[2], -.4)) return;
      if (GW.active(g.blind, hs.rem) || GW.active(g.jail, hs.rem)) return;
      hs._.gcd[id] = GW.COOL;
      const eye = [w[0], w[1] + 1.6, w[2]], list = hs._.npc.map(n => ({ key: 'n' + n.i, p: [n.x, n.y || 0, n.z] }));
      for (const h in hs.pl) {
        if (h===id || !isLive(hs.pl[h])) continue;
        const q=where(hs,ros,h);
        if(q) list.push({key:h,p:q});
      }
      const hit = GW.firstBody(eye, yaw, pitch, list, claim);
      if (!hit || hs.pl[hit.key]?.t==='s' || !E().los(eye, hit.at)) {
        ev(hs,['gwMiss',id]);
        return;
      }
      const q = hs.pl[hit.key];
      if (q) {
        const at = where(hs, ros, hit.key);
        stop(hs, hit.key); q.al = 0; p.sc++;
        ev(hs, ['k', hit.key, id, r2(at[0]), r2(at[1]), r2(at[2]), 'g']);
        return;
      }
      const k = hs._.npc.findIndex(n => 'n' + n.i === hit.key), n = hs._.npc[k];
      drop(hs, hit.key, n.ai); hs._.npc.splice(k, 1);
      ev(hs, ['nk', n.i, id, r2(n.x), r2(n.z), r2(n.y || 0), n.sk, r2(n.yaw)]);
      g.miss++; g.aim = 0;
      if (g.miss < GW.STRIKES) { g.blind = r2(hs.rem - GW.BLIND); return; }
      // third strike: fired on the spot, leaving a sobbing double behind
      g.fired = 1; p.al = 0;
      hs.gw.sob.push([id, r2(w[0]), r2(w[1]), r2(w[2]), r2(w[3])]);
      ev(hs, ['gf', id]);
    }

    // ---- bots ----
    function hiderBot(hs, ros, id, dt) {
      const b = hs.bots[id], p = hs.pl[id], g = p.g, L = GW.layout(), ai = hs._.ai[id];
      if (!g) return;
      b.id = id;
      if (hs.ph !== 'play' || ai.stroll > 0) { ai.stroll = (ai.stroll || 0) - dt; b.ai = ai.town = ai.town || {}; villager(hs, b, dt); return; }
      if (ai.town) { drop(hs, id, ai.town); ai.town = null; ai.goal = -1; b.po = 0; }
      if (g.job >= 0) { still(b, dt); return; }
      if (ai.goal === undefined || ai.goal < 0 || GW.refuse(hs, p, ai.goal, hs.rem, false)) {
        let want = hs.gw.v === 'refresh' ? L.white.filter(i => i !== g.last) : g.carry >= 0 ? L.purple : remaining(g);
        want = want.filter(i => hs._.gwUse[i] === undefined || L.tasks[i].kind !== 'white');
        const reds = L.red.filter(i => !GW.refuse(hs, p, i, hs.rem, false));
        if (reds.length && g.carry < 0 && Math.random() < .12) want = reds;
        if (!want.length) { ai.stroll = rand(3, 6); return; }
        want = want.slice().sort((m, n) => Math.hypot(L.tasks[m].x - b.x, L.tasks[m].z - b.z) - Math.hypot(L.tasks[n].x - b.x, L.tasks[n].z - b.z)).slice(0, 3);
        ai.goal = want[Math.floor(Math.random() * want.length)]; ai.path = null;
      }
      const t = L.tasks[ai.goal], r = walk(b, ai, t.sx, t.sz, t.y, GW.WALK, dt);
      if (r === 'there') {
        face(b, t);
        if (!begin(hs, ros, id, ai.goal)) ai.stroll = rand(2, 4);
        ai.goal = -1;
        if (Math.random() < .3) ai.stroll = rand(4, 9);
      } else if (r) { ai.goal = -1; ai.stroll = rand(2, 4); }
    }
    function hunterBot(hs, ros, id, dt) {
      const b = hs.bots[id], g = hs.pl[id].g, ai = hs._.ai[id], L = GW.layout();
      if (!g || hs.ph !== 'play' || GW.active(g.blind, hs.rem) || GW.active(g.jail, hs.rem)) { still(b, dt); return; }
      if (g.aim) {
        still(b, dt); ai.draw -= dt;
        if (ai.draw > 0) return;
        const n = ai.mark[0] === 'n' && hs._.npc.find(q => 'n' + q.i === ai.mark), w = n ? [n.x, n.y || 0, n.z] : isLive(hs.pl[ai.mark]) && where(hs, ros, ai.mark);
        if (w) {
          const dx = w[0] - b.x, dz = w[2] - b.z, pitch = Math.atan2(w[1] + 1.1 - b.y - 1.6, Math.hypot(dx, dz));
          b.yaw = Math.atan2(-dx, -dz);
          ev(hs, ['s', id, r2(w[0]), r2(w[1] + 1.1), r2(w[2])]);
          shoot(hs, ros, id, b.yaw, pitch, ai.mark);
        }
        aim(hs, ros, id, 0); ai.shoot = rand(7, 15); return;
      }
      ai.shoot = (ai.shoot === undefined ? rand(8, 16) : ai.shoot) - dt;
      if (ai.shoot <= 0) {
        ai.shoot = rand(1.5, 3);
        // sight tests against a whole town are slow, so choose first and look second
        const near = w => w && Math.hypot(w[0] - b.x, w[2] - b.z) < 22, hid = shuffle(team(hs, 'h').filter(h => near(where(hs, ros, h))));
        const known = hid.find(h => GW.active(hs.pl[h].g.rv, hs.rem) || (L.tasks[hs.pl[h].g.job] || {}).kind === 'red');
        // A delayed tip identifies a place, never a player. Apply the same
        // suspicion radius to everyone, then ray-test just the chosen body.
        const tip=hs._.gwTip, investigate=w=>near(w) && (!tip || Math.hypot(w[0]-tip.sx,w[2]-tip.sz)<9);
        const suspects=hid.filter(h=>investigate(where(hs,ros,h)));
        for(const n of hs._.npc) if(investigate([n.x,n.y,n.z])) suspects.push('n'+n.i);
        const risk=g.miss===GW.STRIKES-1 ? .014 : tip ? .13 : .045;
        let mark=known || (suspects.length && Math.random()<risk ? shuffle(suspects)[0] : '');
        const n = mark[0] === 'n' && hs._.npc.find(q => 'n' + q.i === mark), w = n ? [n.x, n.y || 0, n.z] : mark && where(hs, ros, mark);
        if (mark && !E().los([b.x, b.y + 1.6, b.z], [w[0], w[1] + 1.2, w[2]])) mark = '';
        if (mark) { ai.mark = mark; ai.draw = rand(.6, 1.1); aim(hs, ros, id, 1); return; }
      }
      // follow the latest notice, else patrol the loop
      const tip = hs._.gwTip;
      if (tip && tip !== ai.tip) { ai.tip = tip; ai.path = null; ai.goal = [tip.sx, tip.sz, tip.y]; }
      if (!ai.goal) { const P = L.paths.length ? L.paths[Math.floor(Math.random() * L.paths.length)] : L.tasks[0]; ai.goal = [P.sx, P.sz, P.y]; }
      const ox = b.x, oz = b.z, r = walk(b, ai, ai.goal[0], ai.goal[1], ai.goal[2], GW.HUNT * .8, dt);
      if (GW.barrier(b, ox, oz, true) || r) ai.goal = ai.path = null;
    }

    // ---- the round ----
    return {
      pre: hs => hs.cfg.gw.blind,
      play: hs => hs.cfg.gw.time,
      rounds: hs => hs.cfg.gw.rounds,
      assign(hs, ids) {
        const L = GW.layout(), k = GW.hunters(ids.length), W = hs.gww = hs.gww || {};
        const pool = ids.slice(), hunt = new Set();
        while (hunt.size < Math.min(k, ids.length - 1)) {
          const w = pool.map(id => W[id] > 0 ? W[id] : 1);
          let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
          while (i < pool.length - 1 && (r -= w[i]) >= 0) i++;
          hunt.add(pool.splice(i, 1)[0]);
        }
        // a turn as Hunter drops your odds, and every round as a Hider raises them
        for (const id of ids) W[id] = hunt.has(id) ? .2 : Math.min(9, (W[id] > 0 ? W[id] : 1) + 1);
        for (const id in W) if (!ids.includes(id)) delete W[id];
        const hiders = ids.filter(id => !hunt.has(id));
        const deposit = L.purple.length && L.white.length > 2 && Math.random() < .5, each = Math.min(L.white.length, hiders.length >= 5 ? 3 : 4);
        hs.gw = { v: deposit ? 'deposit' : 'refresh', n: 0, goal: deposit ? each * hiders.length : Math.min(60, 4 + 7 * hiders.length), red: {}, notes: [], sob: [] };
        // The host chooses the working terminals once. Keep task indices stable
        // for every client, including players joining a round in progress.
        hs.gw.activeRed=shuffle(L.red.slice()).slice(0,(deposit?0:2)+Math.floor(Math.random()*3));
        Object.assign(hs._, { npc: [], gwUse: {}, gwPos: {}, gwAim: {}, gwTip: null });
        // each Hider's shirt is unlike any other Hider's
        const shirts = shuffle([...Array(GW.SHIRTS).keys()]);
        ids.forEach((id, i) => {
          const p = hs.pl[id];
          p.t = hunt.has(id) ? 's' : 'h';
          p.g = p.t === 's' ? { miss: 0, aim: 0 } : { job: -1, at: 0, last: -1, sw: GW.SWAPS, carry: -1, list: deposit ? shuffle(L.white).slice(0, each) : [], done: [] };
          if (p.t === 'h') p.sk = shirts[i];
          hs._.ai[id] = {};
        });
        const spot = () => { const P = L.paths.length ? L.paths : L.tasks, q = P[Math.floor(Math.random() * P.length)], x = q.sx + rand(-2, 2), z = q.sz + rand(-2, 2); return !E().navOk || E().navOk(x, z, q.y) ? [x, z, q.y] : [q.sx, q.sz, q.y]; };
        spawnAll(hs, hiders, hiders.map(spot), false);
        spawnAll(hs, ids.filter(id => hunt.has(id)), E().world().spawns, true);
        const count = Math.max(22, Math.min(34, 18 + hiders.length * 3));
        for (let i = 0; i < count; i++) { const q = spot(); hs._.npc.push({ i, x: q[0], z: q[1], y: q[2], vy: 0, yaw: rand(-3, 3), sk: shirts[ids.length + i], po: 0, ai: {} }); }
      },
      act(hs, id, a, ros) {
        const p = hs.pl[id];
        if (!isLive(p) || !p.g || hs.ph !== 'play') return;
        if (p.t === 'h') { if (a[1] === 'use') begin(hs, ros, id, a[2] | 0); else if (a[1] === 'stop') stop(hs, id); }
        else if (a[1] === 'aim') aim(hs, ros, id, a[2]);
        else if (a[1] === 's') shoot(hs, ros, id, +a[7], +a[8], typeof a[2] === 'string' ? a[2] : '');
      },
      tick(hs, ros, dt) {
        // a new host rebuilds the private part from what was published
        for (const k of ['gwUse', 'gwPos', 'gwAim', 'ai']) if (!hs._[k]) hs._[k] = {};
        const R = hs.gw, tasks = GW.layout().tasks;
        for (const id in hs._.gcd) hs._.gcd[id] -= dt;
        for (const id in hs.pl) {
          const p = hs.pl[id], g = p.g;
          if (!g) continue;
          if (!isLive(p)) { if (g.job >= 0) stop(hs, id); g.aim = 0; continue; }
          const w = where(hs, ros, id);
          if (!w) continue;
          if (g.aim) {
            const A = hs._.gwAim[id] = hs._.gwAim[id] || { t: 0, x: w[0], z: w[2] };
            A.t += dt;
            // aiming roots you: walking away puts the gun back
            if (Math.hypot(w[0] - A.x, w[2] - A.z) > 1.4) aim(hs, ros, id, 0);
          }
          if (!(g.job >= 0)) continue;
          const at = hs._.gwPos[id] = hs._.gwPos[id] || [w[0], w[2]];
          if (Math.hypot(w[0] - at[0], w[2] - at[1]) > .7) stop(hs, id);
          else if (g.at - hs.rem >= GW.TIME[tasks[g.job].kind]) finish(hs, ros, id, g.job);
        }
        if (hs.ph === 'play' && R) {
          const due = R.notes.filter(n => hs.rem <= n[0]);
          if (due.length) { R.notes = R.notes.filter(n => hs.rem > n[0]); for (const n of due) { hs._.gwTip = tasks[n[1]]; ev(hs, ['gn', n[1]]); } }
          if (R.fx && !GW.active(R.fx[1], hs.rem)) delete R.fx;
        }
        for (const n of hs._.npc) villager(hs, n, dt);
      },
      check(hs) {
        const R = hs.gw, h = team(hs, 'h');
        // jobs left on a caught Hider's list no longer count
        if (R.v === 'deposit') R.goal = R.n + h.reduce((a, id) => a + remaining(hs.pl[id].g).length, 0);
        if (!h.length || hs.rem <= 0) {
          if (!h.length || R.n < R.goal) { end(hs, 's'); return; }
        }
        if (R.n >= R.goal || !team(hs, 's').length) { for (const id of h) hs.pl[id].sc++; end(hs, 'h'); }
      },
      bots(hs, ros, dt) {
        for (const id in hs.bots) {
          const p = hs.pl[id], b = hs.bots[id];
          if (!isLive(p) || hs.ph === 'end') { b.po = 0; continue; }
          hs._.ai[id] = hs._.ai[id] || {};
          if (p.t === 'h') { hiderBot(hs, ros, id, dt); if (p.g && p.g.job >= 0) b.po = 3; else if (!hs._.ai[id].town) b.po = 0; } else hunterBot(hs, ros, id, dt);
        }
      },
      // the chance of drawing Hunter next round, for the lobby and the scoreboard
      odds(hs) {
        const ids = Object.keys(hs.pl).filter(id => hs.pl[id].on !== 0), sig = JSON.stringify([ids, hs.gww]);
        // The first lobby snapshot precedes creation of private round state.
        const cache = hs._ || {};
        if (cache.oddsKey !== sig) {
          cache.oddsKey = sig;
          cache.odds = GW.odds(ids, hs.gww, Math.min(GW.hunters(ids.length), Math.max(1, ids.length - 1)));
        }
        return cache.odds;
      },
    };
  };
})();
