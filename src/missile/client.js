// Missile Mania on each player's screen: playback of the host's snapshots, your own missile drawn ahead of the
// host, the missile and gun cameras, the build panel, controls, effects, sounds and HUD text.
// The host draws its own match directly. Everyone else plays snapshots back a moment late, and their own missile
// is flown ahead from the newest snapshot with their current stick, so steering answers at once.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, X = LM.Missile, V = X.View, M = LM.missile, T = window.THREE, SND = LM.sfx;
  const clamp = X.clamp, wrap = X.wrap, hyp = Math.hypot;
  const text = c => '#' + ((c >>> 0) & 0xffffff).toString(16).padStart(6, '0');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, q => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[q]);
  const css = `#mm-build{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:7;width:min(600px,96vw);max-height:calc(100vh - 150px);overflow:auto;background:#12181e;color:#f4efe2;border:2px solid #f4efe2;border-radius:10px;padding:10px 12px;font:600 14px/1.25 var(--f-body,system-ui);pointer-events:auto}
#mm-build h3{margin:0 0 6px;font:700 20px/1 var(--f-cond,system-ui);letter-spacing:.02em}
#mm-build .mm-row{display:grid;grid-template-columns:78px 1fr;gap:6px;align-items:center;margin:5px 0}
#mm-build .mm-row>b{font:700 13px var(--f-cond,system-ui);text-transform:uppercase;opacity:.8}
#mm-build .mm-opts{display:flex;flex-wrap:wrap;gap:4px}
#mm-build button{font:600 13px var(--f-cond,system-ui);padding:6px 8px;border-radius:6px;border:1px solid #8a8f88;background:#2a333b;color:#f4efe2;cursor:pointer;min-height:34px}
#mm-build button.on{background:#ffd23f;color:#1d1722;border-color:#ffd23f}
#mm-build .mm-info{font-size:12px;opacity:.8;margin:2px 0 6px;min-height:15px}
#mm-build .mm-stats{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:8px 0 4px;font-size:11px;text-transform:uppercase}
#mm-build .mm-stats i{display:block;height:6px;background:#3d464e;border-radius:3px;margin-top:3px;overflow:hidden}
#mm-build .mm-stats i>u{display:block;height:100%;background:#7ed957}
#mm-build .mm-go{width:100%;margin-top:6px;font-size:17px;min-height:42px}
#mm-build.mm-small{left:10px;top:58px;transform:none;width:auto;max-width:min(330px,60vw);padding:6px 8px;background:rgba(18,24,30,.72);border-width:1px}
#mm-build.mm-small h3{font-size:14px;margin:0 0 4px}
#mm-build.mm-small .mm-chips{display:flex;flex-wrap:wrap;gap:4px}
#mm-build.mm-small button{min-height:28px;padding:4px 6px;font-size:12px}
#mm-warn{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:6;pointer-events:none;font:800 clamp(20px,4.4vw,34px)/1 var(--f-cond,system-ui);color:#ff5b3b;text-shadow:0 2px 0 #000;letter-spacing:.06em;text-align:center}
#mm-warn small{display:block;font-size:.5em;color:#ffe2a8;letter-spacing:.02em;margin-top:4px}
#mm-reticle{position:fixed;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border:2px solid rgba(255,255,255,.85);border-radius:50%;z-index:4;pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,.4)}
#mm-reticle.gun{width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:2px;border-color:#ffd23f}
#mm-nose{position:fixed;width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #7ed957;border-radius:50%;z-index:4;pointer-events:none}
#mm-map{position:fixed;right:10px;top:calc(max(8px,env(safe-area-inset-top)) + 46px);width:132px;height:132px;z-index:3;border:2px solid rgba(244,239,226,.85);border-radius:6px;pointer-events:none;background:#2f78a6}
body.touch #mm-map{width:104px;height:104px;top:calc(max(8px,env(safe-area-inset-top)) + 80px)}
body.mm-on:not(.touch) #hint{top:auto;bottom:12px;left:calc(50% + 110px);max-width:calc(100vw - 300px)}
@media(max-width:560px){#mm-build:not(.mm-small){top:96px;max-height:calc(100vh - 108px)}}
body.mm-on #feed{top:calc(max(8px,env(safe-area-inset-top)) + 186px)}
body.touch.mm-on #feed{top:calc(max(8px,env(safe-area-inset-top)) + 192px)}
.mm-bar{height:7px;background:rgba(0,0,0,.45);border-radius:4px;overflow:hidden;margin:2px 0 5px;width:180px;max-width:42vw}.mm-bar>i{display:block;height:100%}`;

  // ---------- state ----------
  let root = null, world = null, style = null, round = -1, panel = null, warnEl = null, reticle = null, nose = null, leadMark = null;
  let mini = null, miniBase = null, miniT = 0;
  const bunkers = new Map(), missiles = new Map(), seekers = new Map(), flares = new Map(), tracers = [], puffs = [], ghosts = [];
  let snaps = [], lastMm = null, offset = null, gap = .05, late = 0, delay = .06, playback = -Infinity, shown = null, pending = [], heard = -1;
  let fore = null, foreAt = 0, foreGap = { x: 0, y: 0, z: 0 }, drawnMe = null, lastStick = { turn: 0, pitch: 0, boost: 0 };
  let G = null, man = false, flying = false, gunAim = null, flyAim = null, seq = 0, lastA = null, sentAt = 0, shownAt = null;
  let gunRound = -1, zoom = 0, watchId = '', watchT = 0, warned = 0, lockBeep = 0, readyPre = false, panelKey = '', exitedLock = -1;
  const counts = [0, 0, 0, 0], digits = {};
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  let parts = (() => { const p = store.get('lm-missile-parts'); return Array.isArray(p) && p.length === 5 && p.every((v, i) => Number.isInteger(v) && v >= 0 && v < X.PARTS[X.SLOT_KEYS[i]].length) ? p : X.DEFAULT.slice(); })();
  let def = (() => { const d = store.get('lm-missile-def'); return Number.isInteger(d) && d >= 0 && d < X.DEFS.length ? d : 0; })();

  // ---------- frames ----------
  function decode(s) {
    const f = { t: (s.t || 0) / 1000, left: (s.l || 0) / 10, on: !!s.on, hm: s.hm || X.W.bunker, w: s.w, p: new Map(), m: new Map(), s: new Map(), f: new Map() };
    for (const a of s.p || []) f.p.set(a[0], { id: a[0], slot: a[1], state: a[2], cool: a[3] / 10, hp: a[4], def: a[5], dealt: a[6], kills: a[7], downs: a[8], ty: a[9] / 100, tp: a[10] / 100, firing: a[11] & 1, man: a[11] & 2, last: a[12], code: a[13] });
    for (const a of s.m || []) { const m = X.unpackMissile(a), q = X.forward(m.yaw, m.pitch); m.vx = q[0] * m.v; m.vy = q[1] * m.v; m.vz = q[2] * m.v; f.m.set(m.id, m); }
    for (const a of s.s || []) f.s.set(a[0], { n: a[0], own: a[1], x: a[2] / 10, y: a[3] / 10, z: a[4] / 10, yaw: a[5] / 100, pitch: a[6] / 100, tgt: a[7] });
    for (const a of s.f || []) f.f.set(a[0], { n: a[0], x: a[1] / 10, y: a[2] / 10, z: a[3] / 10 });
    return f;
  }
  const FAR = 25;
  function mix(a, b, k) {
    const f = Object.assign({}, k < .5 ? a : b, { t: a.t + (b.t - a.t) * k, left: a.left + (b.left - a.left) * k, p: new Map(), m: new Map(), s: new Map(), f: new Map() });
    for (const set of ['p', 'm', 's', 'f']) for (const [id, p] of a[set]) {
      const q = b[set].get(id); if (!q) { if (set === 'p' || k < .5) f[set].set(id, p); continue; }
      const o = Object.assign({}, k < .5 ? p : q); f[set].set(id, o);
      if (set === 'p') { o.ty = p.ty + wrap(q.ty - p.ty) * k; o.tp = p.tp + (q.tp - p.tp) * k; continue; }
      if (hyp(q.x - p.x, q.y - p.y, q.z - p.z) > FAR) continue;
      for (const v of ['x', 'y', 'z']) o[v] = p[v] + (q[v] - p[v]) * k;
      if (p.yaw !== undefined) { o.yaw = p.yaw + wrap(q.yaw - p.yaw) * k; o.pitch = p.pitch + (q.pitch - p.pitch) * k; }
      if (p.roll !== undefined) o.roll = p.roll + (q.roll - p.roll) * k;
    }
    for (const set of ['m', 's', 'f']) for (const [id, q] of b[set]) if (!a[set].has(id) && k >= .5) f[set].set(id, q);
    return f;
  }
  function at(t) {
    if (snaps.length) t = playback = Math.max(playback, Math.min(t, snaps[snaps.length - 1].t));
    for (let i = snaps.length - 1; i >= 0; i--) if (snaps[i].t <= t || !i) { const a = snaps[i], b = snaps[i + 1]; return b ? mix(a, b, clamp((t - a.t) / Math.max(.001, b.t - a.t), 0, 1)) : a; }
    return null;
  }
  function take(list) { for (const e of list || []) if (e[0] > heard) { heard = e[0]; pending.push(e); } }

  // ---------- your own missile, ahead of the host ----------
  // From the newest snapshot, fly on with the stick you are holding now for about as long as the round trip, so
  // what you see is where the host will have it once your input arrives. Corrections fade out instead of jumping.
  function ahead(c, newest, fresh) {
    const base = newest && newest.m.get(c.id);
    if (!base) { fore = null; drawnMe = null; return null; }
    if (fresh || !fore) {
      const p = Object.assign({}, base, { s: base.s, hist: [] }), ping = (G && G.net && G.net.ping && G.net.ping()) || 80;
      const lead = clamp(ping / 1000 + Math.max(0, performance.now() / 1000 - foreAt), 0, .35);
      for (let t = 0; t < lead; t += X.DT) X.fly(p, man ? null : lastStick, X.DT);
      if (fore && drawnMe) { foreGap.x = drawnMe.x - p.x; foreGap.y = drawnMe.y - p.y; foreGap.z = drawnMe.z - p.z; if (hyp(foreGap.x, foreGap.y, foreGap.z) > 30) foreGap.x = foreGap.y = foreGap.z = 0; }
      fore = p;
    } else X.fly(fore, man ? null : lastStick, c.dt);
    const k = Math.exp(-c.dt * 6); foreGap.x *= k; foreGap.y *= k; foreGap.z *= k;
    const o = Object.assign({}, fore, { x: fore.x + foreGap.x, y: fore.y + foreGap.y, z: fore.z + foreGap.z });
    drawnMe = o; return o;
  }

  // ---------- scene ----------
  function open() {
    close();
    if (!style) { style = document.createElement('style'); style.textContent = css; document.head.appendChild(style); }
    root = new T.Group(); root.name = 'Missile Mania'; world = V.world(); root.add(world); E.scene.add(root);
    leadMark = V.ring(0xffd23f); leadMark.visible = false; root.add(leadMark);
    if (document.body && document.body.classList) document.body.classList.add('mm-on');
    reset();
  }
  function reset() { gunRound = -1; snaps = []; lastMm = null; offset = null; playback = -Infinity; shown = null; pending = []; heard = -1; gap = .05; late = 0; delay = .06; fore = null; drawnMe = null; man = false; flying = false; watchId = ''; readyPre = false; panelKey = ''; gunAim = flyAim = null; camPos = null; }
  function dropMissile(o) { root.remove(o.g); V.dispose(o.g); if (o.glow) { root.remove(o.glow); o.glow.material.dispose(); } if (o.trail) { ghosts.push({ o: o.trail, t: 0 }); } }
  function clear() {
    for (const o of bunkers.values()) { root.remove(o.g); V.dispose(o.g); if (o.label) { root.remove(o.label); E.disposeLabel(o.label); } } bunkers.clear();
    for (const o of missiles.values()) dropMissile(o); missiles.clear();
    for (const o of seekers.values()) dropMissile(o); seekers.clear();
    for (const o of flares.values()) { root.remove(o); o.material.dispose(); } flares.clear();
    for (const t of tracers) { root.remove(t.o); } tracers.length = 0;
    for (const p of puffs) { root.remove(p.o); p.o.material.dispose(); } puffs.length = 0;
    for (const g of ghosts) { root.remove(g.o); g.o.geometry.dispose(); g.o.material.dispose(); } ghosts.length = 0;
  }
  function close() {
    if (mini) { mini.remove(); mini = null; } if (document.body && document.body.classList) document.body.classList.remove('mm-on');
    if (panel) { panel.remove(); panel = null; } if (warnEl) { warnEl.remove(); warnEl = null; } if (reticle) { reticle.remove(); reticle = null; } if (nose) { nose.remove(); nose = null; }
    if (!root) return;
    clear(); V.dispose(leadMark); E.scene.remove(root); V.dispose(world); V.freeAll(); root = world = leadMark = null; round = -1; reset();
    const cm = E.camera; if (cm) { cm.far = 400; cm.updateProjectionMatrix(); }
  }
  const tracerGeo = new T.BoxGeometry(.22, .22, 4.5), tracerMat = new T.MeshBasicMaterial({ color: 0xffe08a }), autoMat = new T.MeshBasicMaterial({ color: 0xff9d5c });
  function puff(x, y, z, color, size, life, add) {
    while (puffs.length > 60) { const p = puffs.shift(); root.remove(p.o); p.o.material.dispose(); }
    const o = V.glow(color, 0); o.material.depthTest = true; if (!add) o.material.blending = T.NormalBlending;
    o.position.set(x, y, z); root.add(o); puffs.push({ o, t: 0, life, size });
  }
  function boom(x, y, z, big, water) {
    if (water) { for (let k = 0; k < 6; k++) puff(x + (Math.random() - .5) * 3, .5 + k * 1.3, z + (Math.random() - .5) * 3, 0xeef7ff, 5 + k, 1.1, false); return; }
    puff(x, y, z, 0xffc266, big ? 18 : 10, .45, true); puff(x, y, z, 0xff6a2b, big ? 12 : 7, .6, true);
    for (let k = 0; k < (big ? 5 : 3); k++) puff(x + (Math.random() - .5) * 4, y + 1 + k, z + (Math.random() - .5) * 4, 0x4a4440, big ? 12 : 7, 1.6 + k * .2, false);
    if (E.effects && E.effects.blast) E.effects.blast([x, y, z]);
  }

  // ---------- events, at the time they happened on the host ----------
  function play(c, now) {
    const me = c.id, near = (x, y, z) => hyp(x - E.camera.position.x, y - E.camera.position.y, z - E.camera.position.z);
    // A nearby explosion, local damage and destruction can describe the same
    // impact. Share the local playback cooldown, keeping distant cues separate.
    const blastKey = (x, y, z, key) => near(x, y, z) < 30 ? 'global' : key;
    for (let i = 0; i < pending.length; i++) {
      const e = pending[i]; if (e[2] / 1000 > now + .02) continue;
      pending.splice(i--, 1);
      const k = M.KINDS[e[1]];
      if (k === 'fire') {
        const [, , t, n, own, auto, x, y, z, vx, vy, vz] = e, o = new T.Mesh(tracerGeo, auto ? autoMat : tracerMat);
        o.position.set(x, y, z); o.lookAt(x + vx, y + vy, z + vz); root.add(o); tracers.push({ o, n, x, y, z, vx, vy, vz, t0: t / 1000, life: auto ? X.W.auto.life : X.W.flak.life });
        if (own === me) SND.play(auto ? 'smg' : 'mm_flak', auto ? .18 : .3); else SND.at(auto ? 'smg' : 'mm_flak', x, y, z, .55, 'mmf' + own);
      } else if (k === 'burst') {
        const [, , , n, x, y, z, hit] = e, j = tracers.findIndex(q => q.n === n);
        if (j >= 0) { root.remove(tracers[j].o); tracers.splice(j, 1); }
        puff(x, y, z, hit ? 0xffb25a : 0x3d3a38, hit ? 7 : 5, hit ? .5 : .9, !!hit);
        if (hit) SND.at('mm_blast', x, y, z, .5, 'mmb');
      } else if (k === 'boom') {
        const [, , , id, x, y, z, how, by] = e;
        boom(x, y, z, how === 'bunker', how === 'water');
        if (how !== 'lost' && how !== 'range') SND.at(how === 'water' ? 'snow_splat' : 'mm_blast', x, y, z, how === 'bunker' ? 1 : .8, blastKey(x, y, z, 'mmx' + id));
        if (id === me) {
          G.shake = Math.max(G.shake || 0, .4);
          const why = { ground: 'Crashed', water: 'Into the water', bunker: by === me ? 'You hit your own bunker' : 'Direct hit!', shot: 'Shot down', fuel: 'Out of fuel', det: 'Detonated', range: 'Left the range' }[how];
          if (why) c.say(why, how === 'shot' && by && c.s.pl[by] ? 'by ' + c.name(by) : 'Building the next one', 1600);
        } else if (how === 'shot' && by === me) { c.feed('You shot down ' + c.name(id) + '’s missile'); c.mark(false); }
      } else if (k === 'hit') {
        const [, , , vic, dmg, by] = e, b = bunkers.get(vic);
        if (vic === me) { G.shake = Math.max(G.shake || 0, .9); SND.play('mm_blast', .8); if (by && by !== me) c.feed(c.name(by) + ' hit your bunker for ' + dmg); }
        if (by === me && vic !== me) { c.mark(false); c.feed('+' + dmg + ' on ' + c.name(vic) + '’s bunker'); }
        if (b) b.flash = .4;
      } else if (k === 'down') {
        const [, , , vic] = e, b = bunkers.get(vic);
        if (b) {
          const { x, y, z } = b.g.position;
          boom(x, y + 5, z, true);
          SND.at('mm_blast', x, y + 4, z, 1, blastKey(x, y + 4, z, 'mmd' + vic));
        }
      } else if (k === 'struck') {
        const [, , , id] = e;
        if (id === me) { G.shake = Math.max(G.shake || 0, .25); SND.play('impact_metal', .5); }
      } else if (k === 'seeker') {
        const [, , , , own, tgt] = e, b = bunkers.get(own);
        if (b) SND.at('mm_ignite', b.g.position.x, b.g.position.y + 10, b.g.position.z, .7, 'mms' + own);
        if (tgt === me) { c.say('Heat-seeker locked on!', X.DEFS && fore && fore.flares > 0 ? 'Drop a flare' : 'Turn hard', 1400); SND.play('mm_lock', .8); }
      } else if (k === 'pop') {
        const [, , , , x, y, z, hit] = e; boom(x, y, z, false); SND.at('mm_blast', x, y, z, hit ? .8 : .5, 'mmp');
      } else if (k === 'flare') {
        const [, , , id] = e, m = shown && shown.m.get(id); if (m) SND.at('bb_light', m.x, m.y, m.z, .6, 'mml' + id);
      } else if (k === 'boost') {
        const [, , , id] = e, m = shown && shown.m.get(id); if (m) SND.at('mm_boost', m.x, m.y, m.z, .8, 'mmo' + id);
      } else if (k === 'launch') {
        const [, , , id] = e, b = bunkers.get(id);
        if (b && id !== me) SND.at('mm_ignite', b.g.position.x, b.g.position.y + 9, b.g.position.z, .65, 'mml' + id);
        if (id === me) { man = false; SND.play('mm_ignite', .86); }
      }
      void near;
    }
    if (pending.length > 80) pending.splice(0, pending.length - 80);
  }

  // ---------- one drawn frame ----------
  function frame(c) {
    G = c.G; const s = c.s;
    if (!s || s.mode !== 'missile') { if (root) close(); return; }
    if (!root) open();
    if (E.camera.far !== 1500) { E.camera.far = 1500; E.camera.updateProjectionMatrix(); }
    if (!c.inPlay) { if (round !== -1) { clear(); reset(); round = -1; } buildPanel(c, null); warn(''); overlay(c, null); if (mini) mini.hidden = true; return; }
    if (round !== s.rd) { clear(); reset(); round = s.rd; }
    const W = c.host ? M.pump(c.hs, c.dt) : null, now = performance.now() / 1000;
    let newest = null, fresh = false;
    if (W) { shown = decode(X.pack(W.m)); shown.w = W.m.result ? W.m.result.winner : undefined; take(W.fx); newest = shown; playback = shown.t; }
    else {
      const s2 = s.mm;
      if (s2 && s2 !== lastMm && s2.r === s.rd && Array.isArray(s2.p)) {
        lastMm = s2; const f = decode(s2), prev = snaps[snaps.length - 1]; take(s2.e);
        if (prev && f.t < prev.t - 1) { snaps = []; offset = null; playback = -Infinity; }
        if (prev && f.t === prev.t) snaps[snaps.length - 1] = f; else if (!prev || f.t > prev.t) snaps.push(f);
        while (snaps.length > 30) snaps.shift();
        if (!prev || f.t > prev.t) {
          const o = f.t - now; if (prev) gap += (Math.min(.25, f.t - prev.t) - gap) * .08;
          late = Math.max(late * Math.pow(.92, prev ? Math.min(.25, f.t - prev.t) * 30 : 1), offset === null ? 0 : Math.min(.15, offset - o));
          delay += (clamp(gap * 1.25 + late * .6, .03, .12) - delay) * .08;
          offset = offset === null || Math.abs(o - offset) > .4 ? o : offset + (o - offset) * (o > offset ? .3 : .06);
          fresh = true; foreAt = now;
        }
      }
      if (snaps.length) { shown = at(now + (offset || 0) - delay); newest = snaps[snaps.length - 1]; }
    }
    if (!shown) { buildPanel(c, null); return; }
    const mine = W ? shown.m.get(c.id) : ahead(c, newest, fresh);
    if (mine) { shown = Object.assign({}, shown, { m: new Map(shown.m) }); shown.m.set(c.id, mine); }
    flying = !!mine; if (!flying) man = false;
    play(c, shown.t);
    draw(c, now);
    buildPanel(c, shown);
    overlay(c, shown);
    map(c, now);
  }

  function draw(c, now) {
    const s = c.s, dt = c.dt;
    // bunkers
    for (const [id, p] of shown.p) {
      let b = bunkers.get(id);
      const cl = c.color((s.pl[id] && s.pl[id].cl | 0) % 10);
      if (!b || b.def !== p.def || b.cl !== cl) { if (b) { root.remove(b.g); V.dispose(b.g); } b = Object.assign(b || {}, { g: V.bunker(p.slot, cl, p.def), def: p.def, cl, flash: 0 }); root.add(b.g); bunkers.set(id, b); }
      const u = b.g.userData, gunHere = id === c.id && (!flying || man) && gunAim;
      u.turn.rotation.y = gunHere ? gunAim.yaw : p.ty; u.tilt.rotation.x = gunHere ? gunAim.pitch : p.tp;
      const dead = p.state === 3;
      if (dead !== !!b.dead) { b.dead = dead; u.turn.visible = !dead; b.g.scale.y = dead ? .45 : 1; b.g.traverse(o => { if (o.material && o.material.color) o.material.color.multiplyScalar(dead ? .35 : 1 / .35); }); }
      b.flash = Math.max(0, (b.flash || 0) - dt);
      const key = (dead ? 'x' : Math.ceil(p.hp)) + '|' + c.name(id);
      if (id !== c.id && b.key !== key) { if (b.label) { root.remove(b.label); E.disposeLabel(b.label); } b.key = key; b.label = E.label(dead ? c.name(id) + ' · out' : c.name(id) + ' · ' + Math.ceil(p.hp), dead ? '#9aa0a6' : text(cl), true); b.label.material.depthTest = false; b.label.renderOrder = 8; root.add(b.label); }
      if (b.label) { const d = hyp(b.g.position.x - E.camera.position.x, b.g.position.z - E.camera.position.z); b.label.position.set(b.g.position.x, b.g.position.y + 16 + d * .02, b.g.position.z); const k = clamp(d * .045, 3, 22); b.label.scale.set(4 * k, k, 1); b.label.visible = !(flying && !man && d < 30); }
    }
    for (const [id, b] of bunkers) if (!shown.p.has(id)) { root.remove(b.g); V.dispose(b.g); if (b.label) { root.remove(b.label); E.disposeLabel(b.label); } bunkers.delete(id); }
    // missiles
    const cam = E.camera.position;
    for (const [id, m] of shown.m) {
      let o = missiles.get(id);
      const code = X.code(m.parts), cl = c.color((s.pl[id] && s.pl[id].cl | 0) % 10);
      if (!o || o.code !== code) { if (o) dropMissile(o); o = { g: V.missile(m.parts, cl), code, trail: V.trail(cl, 70), glow: V.glow(cl), tt: 0 }; o.glow.material.depthTest = true; root.add(o.g, o.trail, o.glow); missiles.set(id, o); }
      o.g.position.set(m.x, m.y, m.z); o.g.rotation.set(m.pitch, m.yaw, m.roll * .9);
      const fl = o.g.userData.flame, burn = m.fuel > 0;
      o.g.userData.core.visible = fl.visible = burn; if (burn) { const k = (m.boostT > 0 ? 1.8 : 1) * (.85 + Math.random() * .3); fl.scale.set(1, k, 1); fl.position.z = o.g.userData.L / 2 + .46 + 1.3 * k; }
      o.tt -= dt; if (o.tt <= 0) { o.tt = .05; V.pushTrail(o.trail, m.x, m.y, m.z); }
      const d = hyp(m.x - cam.x, m.y - cam.y, m.z - cam.z);
      o.glow.position.set(m.x, m.y, m.z); o.glow.visible = id !== c.id || man || !flying; o.glow.scale.setScalar(Math.max(1.2, d * .018));
    }
    for (const [id, o] of missiles) if (!shown.m.has(id)) { dropMissile(o); missiles.delete(id); }
    // interceptors
    for (const [n, q] of shown.s) {
      let o = seekers.get(n);
      if (!o) { o = { g: V.missile(null, 0xffffff, true), trail: V.trail(0xff6b5b, 50), glow: V.glow(0xff6b5b), tt: 0 }; o.g.scale.setScalar(1.3); root.add(o.g, o.trail, o.glow); seekers.set(n, o); }
      o.g.position.set(q.x, q.y, q.z); o.g.rotation.set(q.pitch, q.yaw, 0);
      o.tt -= dt; if (o.tt <= 0) { o.tt = .05; V.pushTrail(o.trail, q.x, q.y, q.z); }
      const d = hyp(q.x - cam.x, q.y - cam.y, q.z - cam.z); o.glow.position.set(q.x, q.y, q.z); o.glow.scale.setScalar(Math.max(.8, d * .012));
    }
    for (const [n, o] of seekers) if (!shown.s.has(n)) { dropMissile(o); seekers.delete(n); }
    for (const [n, q] of shown.f) {
      let o = flares.get(n);
      if (!o) { o = V.glow(0xffd8a0); o.material.depthTest = true; root.add(o); flares.set(n, o); }
      o.position.set(q.x, q.y, q.z); o.scale.setScalar(3 + Math.random() * 2);
    }
    for (const [n, o] of flares) if (!shown.f.has(n)) { root.remove(o); o.material.dispose(); flares.delete(n); }
    // shells fly straight; the host says where they burst
    for (let i = tracers.length - 1; i >= 0; i--) {
      const q = tracers[i], age = shown.t - q.t0;
      if (age > q.life + .1) { root.remove(q.o); tracers.splice(i, 1); continue; }
      q.o.position.set(q.x + q.vx * age, q.y + q.vy * age, q.z + q.vz * age);
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i]; p.t += dt; const u = p.t / p.life;
      if (u >= 1) { root.remove(p.o); p.o.material.dispose(); puffs.splice(i, 1); continue; }
      p.o.scale.setScalar(p.size * (.4 + u * .9)); p.o.material.opacity = 1 - u; p.o.position.y += dt * 1.2;
    }
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i]; g.t += dt; g.o.material.opacity = .75 * (1 - g.t / 2);
      if (g.t >= 2) { root.remove(g.o); g.o.geometry.dispose(); g.o.material.dispose(); ghosts.splice(i, 1); }
    }
  }

  // ---------- warnings, reticles and the lead marker ----------
  function warn(str, sub) {
    if (!str) { if (warnEl) warnEl.hidden = true; return; }
    if (!warnEl) { warnEl = document.createElement('div'); warnEl.id = 'mm-warn'; document.body.appendChild(warnEl); }
    const h = esc(str) + (sub ? '<small>' + esc(sub) + '</small>' : '');
    if (warnEl.innerHTML !== h) warnEl.innerHTML = h; warnEl.hidden = false;
  }
  const compass = (dx, dz) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((Math.atan2(dx, -dz) / (Math.PI * 2)) + 1) * 8) % 8];
  function incoming(c, f) {
    const me = f.p.get(c.id); if (!me || me.state === 3) return null;
    const [bx, by, bz] = X.bunkerAt(me.slot); let best = null, bd = 260;
    for (const m of f.m.values()) {
      if (m.id === c.id) continue;
      const d = hyp(m.x - bx, m.y - by, m.z - bz), close = (m.vx * (bx - m.x) + m.vz * (bz - m.z)) / Math.max(1, hyp(bx - m.x, bz - m.z));
      // only what the bunker can see, or something about to arrive: a low route over hidden ground is a surprise
      if (d < bd && close > m.v * .5 && (d < 90 || X.sight(bx, by + X.BUNKER.top + 1, bz, m.x, m.y, m.z))) { bd = d; best = m; }
    }
    return best && { m: best, d: bd, from: compass(best.x - bx, best.z - bz) };
  }
  function overlay(c, f) {
    const s = c.s, me = f && f.p.get(c.id), alive = me && me.state !== 3, mine = f && f.m.get(c.id);
    const gun = alive && (!mine || man);
    if (!reticle) { reticle = document.createElement('div'); reticle.id = 'mm-reticle'; document.body.appendChild(reticle); nose = document.createElement('div'); nose.id = 'mm-nose'; document.body.appendChild(nose); }
    const show = !!(f && alive && c.inPlay && s.ph === 'play' && !G.menu);
    reticle.hidden = !show || (gun && me && X.DEFS[me.def].key !== 'flak');
    reticle.className = gun ? 'gun' : '';
    nose.hidden = true; leadMark.visible = false;
    if (!f || !alive) { warn(''); return; }
    // where your missile's nose points, when you steer with the mouse
    if (show && mine && !man) {
      const q = X.forward(mine.yaw, mine.pitch), v = new T.Vector3(mine.x + q[0] * 80, mine.y + q[1] * 80, mine.z + q[2] * 80).project(E.camera);
      if (v.z < 1) { nose.hidden = false; nose.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; nose.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; }
    }
    const inc = s.ph === 'play' ? incoming(c, f) : null;
    if (gun && inc && X.DEFS[me.def].key === 'flak') {
      const [bx, by, bz] = X.bunkerAt(me.slot), [ay, ap] = X.lead({ x: bx, y: by, z: bz }, inc.m, X.W.flak.speed), d = 60, q = X.forward(ay, ap);
      leadMark.visible = true; leadMark.position.set(bx + q[0] * d, by + X.BUNKER.top + 1.2 + q[1] * d, bz + q[2] * d); leadMark.lookAt(E.camera.position); leadMark.scale.setScalar(1.1);
    }
    const lock = mine && f.s && [...f.s.values()].some(q => q.tgt === c.id);
    if (lock) { warn('Heat-seeker on you', mine.flares > 0 ? (c.touch ? 'Tap Flare' : 'F · Flare') : 'Turn hard'); lockBeep -= c.dt; if (lockBeep <= 0) { lockBeep = .45; SND.play('beep', .35); } }
    else if (inc && inc.d < 220) { warn('Incoming', 'from the ' + inc.from + ' · ' + Math.round(inc.d) + ' m' + (mine && !man && X.DEFS[me.def].key === 'flak' ? (c.touch ? ' · Tap Gun' : ' · Q · Man the gun') : '')); if (performance.now() - warned > 2500) { warned = performance.now(); SND.play('mm_lock', .5); } }
    else warn('');
  }

  // ---------- the map in the corner ----------
  // North is up. Bunkers are squares in their owner's colour (yours outlined), missiles are dots with a tail.
  const SPAN = 230, PX = 128, toPx = v => (v + SPAN) / (SPAN * 2) * PX;
  function base() {
    const c = document.createElement('canvas'); c.width = c.height = PX; const g = c.getContext('2d');
    if (!g || !g.createImageData) return c;
    const img = g.createImageData(PX, PX), col = new T.Color();
    for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) {
      const x = i / PX * SPAN * 2 - SPAN, z = j / PX * SPAN * 2 - SPAN, h = X.ground(x, z), k = (j * PX + i) * 4;
      if (h < 0) col.setRGB(.18, .45, .63).lerp(new T.Color(0x123a55), Math.min(1, -h / 12));
      else if (h < 2.2) col.set(0xd8c38c); else col.set(0x6f9a4a).lerp(new T.Color(0x8a7f72), Math.min(1, h / 70)).lerp(new T.Color(0xeef1f2), Math.max(0, (h - 80) / 15));
      const shade = .82 + .18 * Math.max(-1, Math.min(1, (X.ground(x - 2, z - 2) - h) * .15 + .3));
      img.data[k] = col.r * 255 * shade; img.data[k + 1] = col.g * 255 * shade; img.data[k + 2] = col.b * 255 * shade; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  function map(c, now) {
    const f = shown, s = c.s;
    if (!f || G.menu) { if (mini) mini.hidden = true; return; }
    if (!mini) { mini = document.createElement('canvas'); mini.id = 'mm-map'; mini.width = mini.height = PX; document.body.appendChild(mini); }
    mini.hidden = false;
    if (now - miniT < .08) return; miniT = now;
    const g = mini.getContext('2d'); if (!g) return;
    if (!miniBase) miniBase = base();
    g.drawImage(miniBase, 0, 0);
    for (const p of f.p.values()) {
      const [x, , z] = X.bunkerAt(p.slot), px = toPx(x), pz = toPx(z), cl = text(c.color((s.pl[p.id] && s.pl[p.id].cl | 0) % 10));
      if (p.state === 3) { g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(px - 4, pz - 4); g.lineTo(px + 4, pz + 4); g.moveTo(px + 4, pz - 4); g.lineTo(px - 4, pz + 4); g.stroke(); continue; }
      g.fillStyle = cl; g.fillRect(px - 4, pz - 4, 8, 8);
      if (p.id === c.id) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(px - 5.5, pz - 5.5, 11, 11); }
    }
    for (const m of f.m.values()) {
      const px = toPx(m.x), pz = toPx(m.z), q = X.forward(m.yaw, 0), cl = m.id === c.id ? '#ffffff' : text(c.color((s.pl[m.id] && s.pl[m.id].cl | 0) % 10));
      g.strokeStyle = cl; g.lineWidth = 2; g.beginPath(); g.moveTo(px - q[0] * 6, pz - q[2] * 6); g.lineTo(px, pz); g.stroke();
      g.fillStyle = cl; g.beginPath(); g.arc(px, pz, m.id === c.id ? 3.2 : 2.4, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#ff6b5b'; for (const q of f.s.values()) g.fillRect(toPx(q.x) - 1.5, toPx(q.z) - 1.5, 3, 3);
  }

  // ---------- the build panel ----------
  const SLOT_NAMES = ['Frame', 'Motor', 'Fins', 'Plating', 'Extra'];
  function bars(st) {
    const row = (name, v) => `<div>${name}<i><u style="width:${Math.round(clamp(v, .05, 1) * 100)}%"></u></i></div>`;
    return `<div class="mm-stats">${row('Speed', (st.top - 40) / 45)}${row('Turn', (st.turn - .5) / 1.8)}${row('Range', st.range / 1100)}${row('Hull', st.hp / 125)}${row('Damage', st.dmg / 70)}</div>`;
  }
  function buildPanel(c, f) {
    const s = c.s, me = f && f.p.get(c.id), pre = s.ph === 'pre';
    const want = !!(c.inPlay && me && me.state !== 3 && !G.menu && (pre || (me.state !== 1 && s.ph === 'play')));
    if (!want) { if (panel) panel.hidden = true; return; }
    if (!panel) {
      panel = document.createElement('div'); panel.id = 'mm-build'; document.body.appendChild(panel);
      const pick = e => {
        const b = e.target.closest && e.target.closest('button'); if (!b || !panel.contains(b)) return;
        e.preventDefault(); e.stopPropagation();
        if (b.dataset.s !== undefined) { const i = +b.dataset.s; setPart(i, b.dataset.v !== undefined ? +b.dataset.v : (parts[i] + 1) % X.PARTS[X.SLOT_KEYS[i]].length); }
        else if (b.dataset.d !== undefined) { def = +b.dataset.d; store.set('lm-missile-def', def); SND.play('ui_tick', .5); }
        else if (b.dataset.r !== undefined) { readyPre = !readyPre; SND.play('ui_confirm', .6); }
        panelKey = '';
      };
      panel.addEventListener('click', pick); panel.addEventListener('touchstart', pick, { passive: false });
    }
    panel.hidden = false;
    if (pre && exitedLock !== s.rd) { exitedLock = s.rd; if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); }
    const st = X.stats(parts), key = [pre, parts.join(), def, readyPre, c.touch, Math.ceil(c.rem), me.state].join('|');
    if (key === panelKey) return; panelKey = key;
    panel.classList.toggle('mm-small', !pre);
    if (pre) {
      const rows = X.SLOT_KEYS.map((k, i) => `<div class="mm-row"><b>${c.touch ? '' : (i + 1) + ' '}${SLOT_NAMES[i]}</b><div class="mm-opts">${X.PARTS[k].map((p, v) => `<button data-s="${i}" data-v="${v}" class="${parts[i] === v ? 'on' : ''}">${esc(p.short)}</button>`).join('')}</div></div>`).join('');
      const defs = `<div class="mm-row"><b>${c.touch ? '' : '6 '}Defence</b><div class="mm-opts">${X.DEFS.map((d, i) => `<button data-d="${i}" class="${def === i ? 'on' : ''}">${esc(d.name)}</button>`).join('')}</div></div>`;
      const info = X.SLOT_KEYS.map((k, i) => X.PARTS[k][parts[i]].short).join(' · ') + ' — ' + X.DEFS[def].info;
      panel.innerHTML = `<h3>Build your missile · ${Math.max(0, Math.ceil(c.rem))}s</h3>${rows}${defs}<div class="mm-info">${esc(info)}</div>${bars(st)}<button class="mm-go ${readyPre ? 'on' : ''}" data-r="1">${readyPre ? 'Ready! Waiting for the others' : 'Ready'}</button>`;
    } else {
      const chips = X.SLOT_KEYS.map((k, i) => `<button data-s="${i}" title="${esc(X.PARTS[k][parts[i]].info)}">${c.touch ? '' : (i + 1) + ' '}${esc(X.PARTS[k][parts[i]].short)}</button>`).join('');
      panel.innerHTML = `<h3>${me.state === 2 ? 'Rebuilding · next missile' : 'Next missile'} <small style="opacity:.7">${c.touch ? 'tap to change' : 'keys 1-5 or click'}</small></h3><div class="mm-chips">${chips}</div>`;
    }
  }
  function setPart(i, v) { if (flying) return; parts = parts.slice(); parts[i] = v; store.set('lm-missile-parts', parts); SND.play('ui_tick', .5); panelKey = ''; }

  // ---------- camera ----------
  const _v = new T.Vector3(), _l = new T.Vector3();
  let camPos = null, camLook = null, overview = 0;
  function camera(c, shake) {
    const cm = E.camera, s = c.s, f = shown;
    if (cm.far !== 1500) { cm.far = 1500; cm.updateProjectionMatrix(); }
    const fog = E.scene.fog; if (fog) { fog.near = 260; fog.far = 950; }
    if (!f) return;
    const me = f.p.get(c.id), alive = me && me.state !== 3, mine = f.m.get(c.id), dt = Math.min(.1, c.dt);
    zoom = clamp(zoom + (c.wheel || 0) * -.5, 0, 1);
    let fov = 66, pos, look;
    if (alive && mine && !man) {
      // behind your missile, looking where you aim
      const a = flyAim || { yaw: mine.yaw, pitch: mine.pitch }, q = X.forward(a.yaw, clamp(a.pitch, -1.2, 1.2));
      pos = _v.set(mine.x - q[0] * 11, mine.y - q[1] * 11 + 2.8, mine.z - q[2] * 11);
      look = _l.set(mine.x + q[0] * 30, mine.y + q[1] * 30 + 1.2, mine.z + q[2] * 30);
      fov = 70 + clamp((mine.v - 50) * .25, -4, 10);
      const g = X.floor(pos.x, pos.z) + 1.5; if (pos.y < g) pos.y = g;
    } else if (alive) {
      // at the gun on your bunker
      const [bx, by, bz] = X.bunkerAt(me.slot), a = gunAim || { yaw: me.ty, pitch: me.tp }, q = X.forward(a.yaw, a.pitch);
      pos = _v.set(bx - q[0] * 3.5, by + X.BUNKER.top + 3.2 - q[1] * 2, bz - q[2] * 3.5);
      look = _l.set(pos.x + q[0] * 50, pos.y + q[1] * 50, pos.z + q[2] * 50);
      fov = 62 - zoom * 34;
    } else {
      // watching: follow a missile in the air, or circle the bay
      watchT -= dt;
      if (c.next || !f.m.has(watchId) && watchT <= 0) { const ids = [...f.m.keys()]; watchId = ids.length ? ids[(ids.indexOf(watchId) + 1) % ids.length] : ''; watchT = 1.5; }
      const w = f.m.get(watchId);
      if (w) { const q = X.forward(w.yaw, w.pitch); pos = _v.set(w.x - q[0] * 16, w.y - q[1] * 16 + 5, w.z - q[2] * 16); look = _l.set(w.x + q[0] * 20, w.y + q[1] * 20, w.z + q[2] * 20); fov = 70; }
      else { overview += dt * .06; pos = _v.set(Math.sin(overview) * 260, 190, Math.cos(overview) * 260); look = _l.set(0, 10, 0); }
    }
    if (!camPos || camPos.distanceTo(pos) > 60) { camPos = pos.clone(); camLook = look.clone(); }
    const k = 1 - Math.exp(-dt * (alive && !mine ? 30 : man ? 30 : 12));
    camPos.lerp(pos, k); camLook.lerp(look, 1 - Math.exp(-dt * 16));
    cm.position.copy(camPos); cm.up.set(0, 1, 0); cm.lookAt(camLook);
    if (mine && !man && alive) cm.rotateZ(-mine.roll * .25);
    cm.rotateX(shake[1] * .5); cm.rotateZ(shake[2] * .5);
    if (Math.abs(cm.fov - fov) > .05) { cm.fov += (fov - cm.fov) * Math.min(1, dt * 6); cm.updateProjectionMatrix(); }
    G.me.x = cm.position.x; G.me.y = cm.position.y; G.me.z = cm.position.z;
  }

  // ---------- your controls ----------
  // Mouse (or a drag) aims; your missile turns towards where you aim. WASD or the stick steer it directly.
  function control({ IN, dt, m, s, id }) {
    const t = IN.touch, k = IN.keys, e = IN.edge, f = shown, me = f && f.p.get(id), mine = f && f.m.get(id);
    const i = X.blankInput();
    // digits change parts between flights, and the defence while building
    for (let d = 1; d <= 6; d++) { const on = !!k['Digit' + d]; if (on && !digits[d]) { if (d <= 5) setPart(d - 1, (parts[d - 1] + 1) % X.PARTS[X.SLOT_KEYS[d - 1]].length); else if (s.ph === 'pre') { def = (def + 1) % X.DEFS.length; store.set('lm-missile-def', def); panelKey = ''; } } digits[d] = on; }
    // The first input packet can overwrite the host turret angle before the
    // local player appears. Aim from the assigned pad toward the bay instead.
    if (me && gunRound !== s.rd) {
      gunRound = s.rd;
      const [x, , z] = X.bunkerAt(me.slot);
      m.yaw = Math.atan2(x, z); m.pitch = .35;
      gunAim = { yaw: m.yaw, pitch: m.pitch };
    }
    const flak = me && X.DEFS[me.def] && X.DEFS[me.def].key === 'flak';
    // switching between the missile and the gun
    const swap = flying && flak && (e.q || (t && e.j));
    if (swap) { man = !man; SND.play('ui_tick', .5); }
    const wasFly = !!flyAim;
    if (flying && !man) {
      if (!wasFly) { flyAim = { yaw: mine.yaw, pitch: mine.pitch }; m.yaw = mine.yaw; m.pitch = mine.pitch; }
      if (swap) { m.yaw = flyAim.yaw; m.pitch = flyAim.pitch; }
      flyAim.yaw = m.yaw; flyAim.pitch = m.pitch;
      const kx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + IN.jx, ky = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0) - IN.jy;
      if (Math.abs(kx) > .05 || Math.abs(ky) > .05) {
        i.turn = clamp(kx, -1, 1); i.pitch = clamp(ky, -1, 1);
        // the aim follows the nose, so letting go of the keys does not swing you back
        m.yaw = flyAim.yaw = mine.yaw - i.turn * .15; m.pitch = flyAim.pitch = mine.pitch + i.pitch * .15;
      } else {
        i.turn = clamp(-wrap(flyAim.yaw - mine.yaw) * 2.6, -1, 1);
        i.pitch = clamp((clamp(flyAim.pitch, -1.3, 1.3) - mine.pitch) * 2.6, -1, 1);
      }
      if (t) { if (e.a) i.boost = 1; if (e.b) i.flare = 1; if (e.c) i.det = 1; }
      else { if (e.j) i.boost = 1; if (e.b) i.flare = 1; if (e.e) i.det = 1; }
    } else {
      if (wasFly || swap) { flyAim = null; if (gunAim) { m.yaw = gunAim.yaw; m.pitch = gunAim.pitch; } }
      if (!flying) flyAim = null;
      m.pitch = clamp(m.pitch, -.25, 1.45);
      gunAim = { yaw: m.yaw, pitch: m.pitch };
      if (s.ph === 'play' && me && me.state === 0 && e.j) i.launch = 1;
      if (s.ph === 'pre' && e.j) { readyPre = !readyPre; panelKey = ''; SND.play('ui_confirm', .6); }
      i.fire = IN.fire ? 1 : 0;
    }
    if (gunAim) { i.ay = gunAim.yaw; i.ap = gunAim.pitch; }
    i.man = man ? 1 : 0; i.ready = s.ph === 'pre' && readyPre ? 1 : 0;
    lastStick = { turn: i.turn, pitch: i.pitch, boost: i.boost };
    if (fore && i.boost && !fore.boosted && fore.fuel > 0) { fore.boosted = 1; fore.boostT = fore.s.boost; }
    ['launch', 'boost', 'flare', 'det'].forEach((b, n) => { if (i[b]) counts[n] = (counts[n] + 1) & 7; });
    const a = M.pack(i, counts, M.loadout(parts, def)), now = performance.now();
    // buttons and parts go out at once; stick and aim changes about 30 times a second
    const big = !lastA || a[0] !== lastA[0] || a[3] !== lastA[3] || a[6] !== lastA[6], small = lastA && (Math.abs(a[1] - lastA[1]) > 4 || Math.abs(a[2] - lastA[2]) > 4 || Math.abs(wrap((a[4] - lastA[4]) / 1000)) > .004 || Math.abs(a[5] - lastA[5]) > 4);
    const changed = big || (small && now - sentAt > 33);
    if (changed) { lastA = a.slice(); sentAt = now; seq++; shownAt = Number.isFinite(playback) ? Math.round(playback * 1000) : null; }
    a.push(seq); if (shownAt !== null) a.push(shownAt);
    void dt;
    return { a, changed };
  }

  // ---------- words ----------
  const stateOf = () => shown;
  const bar = (v, c) => `<div class="mm-bar"><i style="width:${Math.round(clamp(v, 0, 1) * 100)}%;background:${c}"></i></div>`;
  Object.assign(M, {
    frame, camera, control, close,
    rest() { lastA = null; const i = X.blankInput(); i.ay = gunAim ? gunAim.yaw : 0; i.ap = gunAim ? gunAim.pitch : .3; const a = M.pack(i, counts, M.loadout(parts, def)); a.push(++seq); return a; },
    intro(s, id) { const p = s.pl[id]; return p && p.t ? ['Missile Mania · Gannet Bay', s.rd === 1 ? 'Build a missile, then fly it into the other bunkers' : 'Pick your parts. Last bunker standing wins'] : ['Missile Mania', 'You play next round']; },
    event(e, c) {
      const k = e[1];
      if (k === 'k') {
        const [, , vic, by, , , , how] = e;
        c.feed(how === 'left' ? c.name(vic) + ' left' : (by && by !== vic ? c.name(by) + ' destroyed ' + c.name(vic) + '’s bunker' : c.name(vic) + '’s bunker is gone'));
        if (vic === c.id) c.say('Your bunker is gone', 'Watch the rest of the round', 2600);
        else if (by === c.id) { c.mark(true); c.say('Bunker destroyed!', c.name(vic) + ' is out', 1800); }
        return true;
      }
      if (k === 'go') { SND.play('go', .66); c.say('Launch!', c.touch ? 'Tap Launch, then steer with the stick' : 'Space launches. Steer with the mouse or WASD', 2600); return true; }
      return false;
    },
    result(w, s, id) {
      const k = String(w).slice(2), me = s.pl[id];
      return !k ? ['Draw', 'No bunker left standing', false] : [k === id ? 'You win the round!' : (s.pl[k] ? s.pl[k].nm || 'Player' : 'Nobody') + ' wins', 'Last bunker standing', k === id && !!me];
    },
    top(s, id) {
      const f = stateOf(); if (!f) return '';
      const up = [...f.p.values()].filter(p => p.state !== 3).length, me = f.p.get(id);
      let h = `<span>Bunkers <b>${up}/${f.p.size}</b></span>`;
      if (me && me.state !== 3) h += `<span>Yours <b>${Math.ceil(me.hp)}</b></span>`;
      return h;
    },
    stats(s, id) {
      const f = stateOf(), me = f && f.p.get(id); if (!me || me.state === 3) return '';
      const mine = f.m.get(id), hm = f.hm || X.W.bunker;
      let h = `<div class="stat">Bunker <b>${Math.ceil(me.hp)}</b>/${hm}${mine && !man ? ' <span style="color:#ffb35c">exposed</span>' : ''}</div>` + bar(me.hp / hm, me.hp / hm < .3 ? '#ff5b5b' : '#7ed957');
      if (mine) h += `<div class="stat">Fuel</div>${bar(mine.fuel / mine.s.burn, '#ffd23f')}<div class="stat">Hull <b>${Math.max(0, Math.ceil(mine.hp))}</b>${mine.flares ? ' · Flares ' + mine.flares : ''}${mine.s.boost && !mine.boosted ? ' · Booster' : ''}</div>`;
      else if (me.state === 2) h += `<div class="stat">Rebuilding <b>${me.cool.toFixed(1)}</b></div>`;
      else if (s.ph === 'play') h += `<div class="stat" style="color:#7ed957">Missile ready</div>`;
      h += `<div class="stat" style="font-size:12px;opacity:.85">${esc(X.DEFS[me.def].name)}${man ? ' · manned' : ''} · dealt ${me.dealt} · shot down ${me.downs}</div>`;
      return h;
    },
    hint(s, id, touch) {
      const f = stateOf(), me = f && f.p.get(id); if (!me || me.state === 3 || s.ph !== 'play') return '';
      const mine = f.m.get(id), flak = X.DEFS[me.def].key === 'flak';
      if (mine && !man) return touch ? 'Stick or drag to steer' : 'Mouse or WASD steer · Space boost · F flare · E detonate' + (flak ? ' · Q gun' : '');
      if (mine && man) return touch ? 'Tap Missile to fly again' : 'Q · Back to your missile';
      if (me.state === 0) return (touch ? 'Tap Launch' : 'Space · Launch') + (flak ? (touch ? ' · Hold Fire to shoot' : ' · Hold LMB to fire') : '');
      return flak ? (touch ? 'Hold Fire to shoot' : 'Hold LMB to fire flak') : '';
    },
    // touch buttons [a, b, c] and the jump button's label
    buttons(s, id) {
      const f = stateOf(), me = f && f.p.get(id); if (!me || me.state === 3 || s.ph !== 'play') return ['', '', '', s.ph === 'pre' && me && me.state !== 3 ? (readyPre ? 'Not ready' : 'Ready') : ''];
      const mine = f.m.get(id), flak = X.DEFS[me.def].key === 'flak';
      if (mine && !man) return [mine.s.boost && !mine.boosted ? 'Boost' : '', mine.flares ? 'Flare' : '', 'Detonate', flak ? 'Gun' : ''];
      return [flak ? 'Fire' : '', '', '', mine ? 'Missile' : me.state === 0 ? 'Launch' : ''];
    },
    watching: () => watchId,
    debug: () => ({ root, mini, shown, snaps: snaps.length, delay, fore, man, flying, bunkers, missiles, seekers, tracers, puffs, parts: parts.slice(), def, panel, gunAim, flyAim }),
    setLoadout(p, d) { if (Array.isArray(p)) parts = p.slice(); if (Number.isInteger(d)) def = d; panelKey = ''; },
  });
})();
