// Guess Who on screen: the crowd, ghosts, job outlines, sabotage effects, the revolver, controls and HUD.
// ui.js creates it once with LM.GW.client(kit) and calls in at each stage of a frame.
(function () {
  'use strict';
  const LM = window.LM, GW = LM.GW;
  const COLOR = { white: 0xf5f7ff, red: 0xff4338, purple: 0xb45cff, green: 0x3df08a, color: 0x43d5ff };
  const FX_NAME = { crowd: 'The crowd is rushing over!', jail: 'A Hunter is locked up!', deposit: 'The vault burst open!', blackout: 'Lights out!' };

  GW.client = function (kit) {
    const { G, IN, E, H, SND, pid, meP, inPlay, remLeft, plName, bearing, esc, views, entities, charLook, hitGeo, hitMat, feet, snd3, lerpAng, pushAct, netStep, say, toast, toastNo, feed, press, gun } = kit;
    const T = window.THREE, crowd = new Map(), ghosts = new Map(), sobs = new Map(), rings = [];
    let hits = [], clock = 0, pins = [], mark = null, markAt = 0, jobSent = 0, useAt = 0, doorAt = -9, cage = null, coins = null, wave = null, dark = null, padDown = {}, padOn = false;
    const on = () => G.st && G.st.mode === 'gw' && inPlay();
    const mine = () => { const p = meP(); return p && p.g ? p : null; };
    const alive = () => { const p = meP(); return !!p && p.al === 1; };
    const hunter = () => alive() && meP().t === 's', hider = () => alive() && meP().t === 'h';
    const live = (until) => G.st.ph === 'play' && GW.active(until, remLeft());
    const look = sk => ({ color: GW.shirt(sk), opts: { outfit: 'npc', skinColor: 0x9a9da3, hair: 0, pants: 0x2d3142 } });

    // ---------- outlines: each part of a body gets a slightly swollen shell drawn from the inside ----------
    function outline(char, color, xray) {
      const u = char.userData;
      if (color === null) { if (u.shell) for (const m of u.shell.list) m.visible = false; return; }
      if (!u.shell) {
        const mat = new T.ShaderMaterial({ side: T.BackSide, transparent: true, uniforms: { c: { value: new T.Color() }, a: { value: 1 } },
          vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.028,1.);}',
          fragmentShader: 'uniform vec3 c;uniform float a;void main(){gl_FragColor=vec4(c,a);}' });
        const list = [], parts = [];
        char.traverse(o => { if (o.isMesh && !o.userData.shellPart) parts.push(o); });
        for (const o of parts) { const m = new T.Mesh(o.geometry, mat); m.userData.shellPart = 1; m.raycast = () => { }; m.renderOrder = 8; o.add(m); list.push(m); }
        u.shell = { mat, list };
      }
      const S = u.shell; S.mat.uniforms.c.value.setHex(color); S.mat.uniforms.a.value = xray ? .6 : .95; S.mat.depthTest = !xray; S.mat.depthWrite = false;
      for (const m of S.list) m.visible = true;
    }
    function dropChar(root) { E.scene.remove(root); root.traverse(o => { if (o.userData && o.userData.shell) o.userData.shell.mat.dispose(); }); }
    // hands busy at a job. Townsfolk and Hiders share it, so it gives nobody away.
    function work(char) { const u = char.userData, t = clock * 5; u.armR.rotation.set(1.05 + Math.sin(t) * .14, 0, -.12); u.armL.rotation.set(1.05 - Math.sin(t) * .14, 0, .12); u.elbL.rotation.x = u.elbR.rotation.x = .55; }

    // ---------- the crowd ----------
    function drawCrowd(dt, k) {
      const list = on() && Array.isArray(G.st.np) ? G.st.np : [], seen = new Set();
      for (const a of list) {
        if (!Array.isArray(a) || a.length < 6 || !a.slice(1, 5).every(Number.isFinite)) continue;
        const id = a[0] | 0; seen.add(id);
        let n = crowd.get(id);
        if (!n) {
          const L = look(a[5]);
          n = { root: new T.Group(), cur: { x: a[1], y: a[2], z: a[3], yaw: a[4] }, spd: 0, char: E.makeChar(L.color, L.opts) };
          n.root.add(n.char); n.hit = new T.Mesh(hitGeo, hitMat); n.hit.userData.np = id; n.root.add(n.hit);
          E.scene.add(n.root); crowd.set(id, n);
        }
        const c = n.cur, ox = c.x, oz = c.z;
        if (Math.hypot(a[1] - c.x, a[3] - c.z) > 5) { c.x = a[1]; c.z = a[3]; }
        c.x += (a[1] - c.x) * k; c.y += (a[2] - c.y) * k; c.z += (a[3] - c.z) * k; c.yaw = a[4];
        n.spd = n.spd * .8 + Math.hypot(c.x - ox, c.z - oz) / Math.max(dt, .001) * .2;
        n.root.position.set(c.x, c.y, c.z); n.char.rotation.y = c.yaw;
        E.animChar(n.char, n.spd, dt, 0, false, {});
        if (a[7] === 3 && n.spd < .5) work(n.char);
        feet(G.feet['n' + id] || (G.feet['n' + id] = {}), dt, c.x, c.y, c.z, n.spd, true, { key: 'fn' + id, vy: 0 });
        hits.push(n.hit);
      }
      for (const [id, n] of crowd) if (!seen.has(id)) { dropChar(n.root); crowd.delete(id); }
    }

    // ---------- players ----------
    function holster(v, show) {
      if (show && !v.gwHolster && v.char) {
        const h = new T.Group(), g = E.makeGun(.85), pouch = new T.Mesh(new T.BoxGeometry(.075, .2, .13), E.mat(0x59361f));
        g.rotation.x = -1.35; g.position.set(0, .07, 0); pouch.position.y = -.04; h.add(g, pouch); h.position.set(.235, -.02, .02);
        (v.char.userData.waist || v.char).add(h); v.gwHolster = h; v.gwHolsterOn = v.char;
      }
      if (v.gwHolster && v.gwHolsterOn !== v.char) { v.gwHolster = null; if (show) holster(v, true); return; }
      if (v.gwHolster) v.gwHolster.visible = show;
    }
    function parcel(v, show) {
      if (show && !v.gwBox) { v.gwBox = E.makeProp('smallbox'); v.gwBox.scale.setScalar(.6); v.gwBox.position.set(0, 2.05, 0); v.root.add(v.gwBox); }
      if (v.gwBox) v.gwBox.visible = show;
    }
    function drawPlayers() {
      const hunting = hunter();
      for (const v of views.values()) {
        const p = v.pl, c = v.char;
        if (!on()) { if (v.gwHolster) v.gwHolster.visible = false; if (v.gwBox) v.gwBox.visible = false; if (c && c.userData.shell) outline(c, null); continue; }
        if (!v.vis || !p || !p.g || !c) continue;
        holster(v, p.t === 's' && !p.g.aim);
        if (p.t === 'h' && p.g.job >= 0 && v.spd < .5) {
          work(c);
          if (GW.layout().tasks[p.g.job]?.kind==='red') {
            const u=c.userData, pull=.5+.5*Math.sin(clock*6);
            u.armR.rotation.x=1.15+pull*1.24; u.elbR.rotation.x=.47+pull*.5;
            u.armL.rotation.x=1.45; u.waist.rotation.x=-.11-.23*pull;
          }
        }
        parcel(v, p.t === 'h' && p.g.carry >= 0 && !hunting);
        const revealed = p.t === 'h' && live(p.g.rv);
        outline(c, hunting ? (revealed ? COLOR.red : null) : p.t === 'h' ? (revealed ? COLOR.red : COLOR.green) : (p.g.aim ? COLOR.red : null), hunting && revealed);
      }
      // whoever is in the sights while aiming
      if (hunting && G.me.aim) {
        if (clock - markAt > .08) {
          markAt = clock;
          const cam = E.camera, dir = cam.getWorldDirection(new T.Vector3()), h = E.ray(cam.position, dir, GW.RANGE, hits.concat(kit.hitMeshes())), u = h && h.object.userData;
          mark = h && E.los(cam.position.toArray(), h.point.toArray()) ? (u.np !== undefined ? 'n' + u.np : u.pp) : null;
        }
        const n = mark && (mark[0] === 'n' && crowd.get(+mark.slice(1)) || views.get(mark));
        for (const [, q] of crowd) if (q !== n && q.char.userData.shell) outline(q.char, null);
        if (n && n.char) outline(n.char, 0xffd84a, false);
      } else if (mark !== null || !hunting) { mark = null; for (const [, q] of crowd) if (q.char.userData.shell) outline(q.char, null); }
    }

    // ---------- ghosts: anyone not playing. Red ghosts are fired Hunters; blue ones stay hidden from living Hunters ----------
    function face() {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d'); x.font = '900 74px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#101725'; x.fillText(':3', 64, 62);
      return new T.CanvasTexture(c);
    }
    let faceMap = null;
    function makeGhost(red, name) {
      const g = new T.Group(), m = new T.MeshBasicMaterial({ color: red ? 0xff5a50 : 0x66b8ff, transparent: true, opacity: .62, depthWrite: false });
      const pts = [[.001, 1.25], [.2, 1.2], [.34, 1.05], [.4, .82], [.42, .4], [.47, .1], [.4, 0]].map(p => new T.Vector2(p[0], p[1]));
      g.add(new T.Mesh(new T.LatheGeometry(pts, 18), m));
      for (let i = 0; i < 6; i++) { const f = new T.Mesh(new T.SphereGeometry(.12, 8, 6), m); f.position.set(Math.cos(i * 1.047) * .32, 0, Math.sin(i * 1.047) * .32); g.add(f); }
      faceMap = faceMap || face();
      const p = new T.Mesh(new T.PlaneGeometry(.5, .5), new T.MeshBasicMaterial({ map: faceMap, transparent: true, depthWrite: false })); p.position.set(0, .86, -.44); p.rotation.y = Math.PI; g.add(p);
      const tag = E.label(name, red ? '#ff8a80' : '#9fd4ff'); tag.position.y = 1.55; g.add(tag);
      g.userData = { m, p, tag };
      return g;
    }
    function dropGhost(q) { E.scene.remove(q.g); const u = q.g.userData; u.m.dispose(); u.p.material.dispose(); u.p.geometry.dispose(); E.disposeLabel(u.tag); }
    function drawGhosts(k) {
      const seen = new Set(), s = G.st;
      if (on()) for (const e of entities()) {
        const p = s.pl && s.pl[e.id];
        if (!e.human || !p || p.al === 1 || !e.p) continue;
        const red = !!(p.g && p.g.fired), key = (red ? 'r' : 'b') + e.name;
        if ((hunter() && !red) || (hider() && red)) continue;
        seen.add(e.id);
        let q = ghosts.get(e.id);
        if (q && q.key !== key) { dropGhost(q); q = null; }
        if (!q) { q = { key, g: makeGhost(red, e.name), x: e.p[0], y: e.p[1], z: e.p[2], yaw: e.p[3] }; E.scene.add(q.g); ghosts.set(e.id, q); }
        q.x += (e.p[0] - q.x) * k; q.y += (e.p[1] - q.y) * k; q.z += (e.p[2] - q.z) * k; q.yaw = lerpAng(q.yaw, e.p[3], k);
        q.g.position.set(q.x, q.y + .3 + Math.sin(clock * 2.2 + q.x) * .1, q.z); q.g.rotation.set(0, q.yaw, Math.sin(clock * 1.7) * .06);
      }
      for (const [id, q] of ghosts) if (!seen.has(id)) { dropGhost(q); ghosts.delete(id); }
    }
    // your own ghost: fly where you look, through walls, a little beyond the map
    function ghostCam(dt, cam) {
      const m = G.me, W = E.world(), b = W.bounds;
      if (G.gwGhost !== G.st.rd + ':' + (meP()?.al ?? '')) { G.gwGhost = G.st.rd + ':' + (meP()?.al ?? ''); m.y = Math.max(m.y, 0) + 1.6; }
      const cp = Math.cos(m.pitch), sy = Math.sin(m.yaw), cy = Math.cos(m.yaw);
      const ax = (IN.keys.KeyD ? 1 : 0) - (IN.keys.KeyA ? 1 : 0) + IN.jx, az = (IN.keys.KeyW ? 1 : 0) - (IN.keys.KeyS ? 1 : 0) - IN.jy;
      const up = (IN.keys.Space || IN.jhold ? 1 : 0) - (IN.keys.KeyC || IN.keys.ControlLeft ? 1 : 0), sp = (IN.keys.ShiftLeft || IN.keys.ShiftRight || IN.run || IN.outer ? 15 : 7) * dt;
      m.x = Math.max(b[0] - 12, Math.min(b[1] + 12, m.x + (-sy * cp * az + cy * ax) * sp));
      m.y = Math.max(-2, Math.min(45, m.y + (Math.sin(m.pitch) * az + up) * sp));
      m.z = Math.max(b[2] - 12, Math.min(b[3] + 12, m.z + (-cy * cp * az - sy * ax) * sp));
      cam.position.set(m.x, m.y + .9 + Math.sin(clock * 2.2) * .05, m.z); cam.rotation.set(m.pitch, m.yaw, 0, 'YXZ');
      G.camSnap = true; G.specId = '';
    }

    // ---------- fired Hunters' sobbing doubles ----------
    function drawSobs(dt) {
      const list = on() && G.st.gw ? G.st.gw.sob || [] : [], seen = new Set();
      for (const [id, x, y, z, yaw] of list) {
        const key = G.st.rd + id; seen.add(key);
        let q = sobs.get(key);
        if (!q) {
          const p = G.st.pl[id] || {}, L = charLook({ id, cl: p.cl | 0 }, { t: 's', cl: p.cl }, G.st), root = new T.Group();
          q = { root, char: E.makeChar(L.color, L.opts), drops: [] }; root.add(q.char);
          for (let i = 0; i < 6; i++) { const d = new T.Mesh(new T.SphereGeometry(.028, 6, 5), new T.MeshBasicMaterial({ color: 0x7fd0ff })); root.add(d); q.drops.push(d); }
          const tag = E.label('FIRED', '#ff6a5e'); tag.position.y = 1.95; root.add(tag);
          root.position.set(x, y, z); root.rotation.y = yaw; E.scene.add(root); sobs.set(key, q);
        }
        E.animChar(q.char, 0, dt, 0, false, { crouch: true });
        const u = q.char.userData, heave = Math.abs(Math.sin(clock * 5.2)) * Math.max(0, Math.sin(clock * 1.1) + .5);
        u.armL.rotation.set(1.75, 0, .42); u.armR.rotation.set(1.75, 0, -.42); u.elbL.rotation.x = u.elbR.rotation.x = 1.55;
        u.waist.rotation.x = -.4 - heave * .07; u.neck.rotation.x = -.45 - heave * .1;
        q.drops.forEach((d, i) => { const f = (clock * .9 + i / 6) % 1; d.position.set((i % 2 ? .08 : -.08) * (1 + f), 1.2 - f * f * 1.15, -.42 - f * .12); });
      }
      for (const [k, q] of sobs) if (!seen.has(k)) { E.scene.remove(q.root); q.root.traverse(o => { if (o.isSprite) E.disposeLabel(o); }); sobs.delete(k); }
    }

    // ---------- wavy job outlines ----------
    let ringGeo = null;
    function makeRing() {
      if (!ringGeo) {
        // three thin bands; the shader ripples them. y holds the band, z the edge of the ribbon.
        const N = 72, pos = [], idx = [];
        for (let b = 0; b < 3; b++) for (let i = 0; i <= N; i++) for (let e = 0; e < 2; e++) pos.push(i / N * Math.PI * 2, b, e);
        for (let b = 0; b < 3; b++) for (let i = 0; i < N; i++) { const a = b * (N + 1) * 2 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        ringGeo = new T.BufferGeometry(); ringGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ringGeo.setIndex(idx);
      }
      const m = new T.Mesh(ringGeo, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new T.Color() }, a: { value: 1 }, f: { value: 0 } },
        vertexShader: `uniform float t,f;varying float q;void main(){float a=position.x,b=position.y,e=position.z;
          float r=.82+.055*sin(a*6.+t*2.6+b*2.)+.03*sin(a*11.-t*3.4);
          float y=.07+b*.52+.075*sin(a*4.-t*3.+b*1.7)+(e-.5)*(.055+.05*f);
          q=(a/6.2832);gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(a)*r,y,sin(a)*r,1.);}`,
        fragmentShader: 'uniform vec3 c;uniform float a,f;varying float q;void main(){gl_FragColor=vec4(mix(c,vec3(1.,.95,.45),f>0.&&q<f?.85:0.),a);}' }));
      m.frustumCulled = false; m.renderOrder = 6; m.raycast = () => { };
      return m;
    }
    function drawJobs() {
      const s = G.st, p = meP(), show = on() && s.gw && s.ph !== 'end' && !hunter(), L = show ? GW.layout() : null, n = L ? L.tasks.length : 0, rem = remLeft(), m = G.me;
      for (let i = 0; i < Math.max(n, rings.length); i++) {
        let r = rings[i];
        if (i >= n) { r.visible = false; continue; }
        if (!r) { r = rings[i] = makeRing(); E.scene.add(r); }
        const t = L.tasks[i], u = r.material.uniforms, g = p && p.g, near = Math.hypot(t.x - m.x, t.z - m.z);
        const no = hider() && s.ph === 'play' ? GW.refuse(s, p, i, rem, GW.inHideout(m.x, m.z, .5)) : '';
        // hide what can never be used: other people's list items, drops while playing Refreshed, spent swaps
        r.visible = !(t.kind === 'purple' && s.gw.v !== 'deposit') && !(t.kind === 'white' && no && !(g && g.last === i)) && !(t.kind === 'color' && no);
        if(t.kind==='red' && s.gw.activeRed && !s.gw.activeRed.includes(i)) r.visible=false;
        if (!r.visible) continue;
        const busy = Object.values(s.pl).some(q => q.g && q.g.job === i), mineNow = g && g.job === i;
        r.position.set(t.x, t.y, t.z); r.scale.setScalar(t.kind === 'red' && busy ? 1 + .14 * Math.abs(Math.sin(clock * 9)) : 1);
        u.t.value = clock * (busy ? 2.4 : 1); u.c.value.setHex(COLOR[t.kind] || COLOR.white);
        u.f.value = mineNow ? Math.min(1, (g.at - rem) / GW.TIME[t.kind]) : 0;
        u.a.value = (no ? .16 : .85) * Math.max(.28, 1 - near / 70) * (i === track() ? 1 : .8);
      }
    }

    // a shimmering curtain across the hideout's doorways: green when open to you, red when not
    let curtain = null, curtainFor = null;
    const barred = () => on() && !!G.st.gw && (hunter() || (hider() && live(mine()?.g.rv)));
    function drawCurtain() {
      const L = on() && G.st.gw ? GW.layout() : null, h = L && L.hideout;
      if (curtain && curtainFor !== h) { E.scene.remove(curtain); curtain.geometry.dispose(); curtain.material.dispose(); curtain = null; }
      if (!h) return;
      if (!curtain) {
        const g = new T.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 2.7, 4, 1, true); g.rotateY(Math.PI / 4); g.scale(h.w + .1, 1, h.d + .1);
        curtain = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false })); curtain.position.set(h.x, 1.35, h.z); curtain.raycast = () => { };
        E.scene.add(curtain); curtainFor = h;
      }
      const shut = barred(); curtain.material.color.setHex(shut ? COLOR.red : COLOR.green); curtain.material.opacity = (shut ? .34 : .13) + Math.sin(clock * 3) * .04;
    }

    // ---------- sabotage ----------
    let burst = null, dimmed = null;
    function drawSabotage() {
      const s = G.st, R = on() && s.gw, fx = R && R.fx && live(R.fx[1]) ? R.fx : null, t = fx && GW.layout().tasks[fx[2]], age = fx ? GW.EFFECT[fx[0]] - (remLeft() - fx[1]) : 0;
      // a red job in progress: a siren spins over it
      const L = R && s.ph === 'play' ? GW.layout() : null, hot = L && Object.values(s.pl).map(p => p.g && p.al === 1 && p.g.job >= 0 ? L.tasks[p.g.job] : null).find(q => q && q.kind === 'red');
      if (hot && !burst) {
        burst = new T.Group();
        for (const a of [0, Math.PI]) { const c = new T.Mesh(new T.ConeGeometry(.5, 1.7, 14, 1, true), new T.MeshBasicMaterial({ color: 0xff2a20, transparent: true, opacity: .33, side: T.DoubleSide, depthWrite: false })); c.rotation.z = a ? Math.PI / 2 : -Math.PI / 2; c.position.x = a ? -.85 : .85; burst.add(c); }
        burst.add(new T.Mesh(new T.SphereGeometry(.13, 12, 8), new T.MeshBasicMaterial({ color: 0xff5046 }))); E.scene.add(burst);
      }
      if (burst) { burst.visible = !!hot; if (hot) { burst.position.set(hot.x, hot.y + 2.25, hot.z); burst.rotation.y = clock * 7; } }
      // a shock wave from every sabotage
      if (fx && !wave) { wave = new T.Mesh(new T.RingGeometry(.86, 1, 48), new T.MeshBasicMaterial({ color: 0xff4338, transparent: true, side: T.DoubleSide, depthWrite: false })); wave.rotation.x = -Math.PI / 2; E.scene.add(wave); }
      if (wave) {
        const f = fx ? fx[0] === 'crowd' ? age / 1.2 % 1 : age / 1.2 : 2; wave.visible = f < 1;
        if (wave.visible) { wave.position.set(t.x, t.y + .09, t.z); wave.scale.setScalar(.5 + f * 13); wave.material.opacity = .8 * (1 - f); }
      }
      // jail: bars slam down around the caught Hunter
      const held = fx && fx[0] === 'jail' && fx[3];
      if (held && !cage) {
        cage = new T.Group(); const bar = new T.CylinderGeometry(.035, .035, 2.5, 7), steel = E.mat(0x59626b);
        for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, b = new T.Mesh(bar, steel); b.position.set(Math.cos(a) * .95, 1.25, Math.sin(a) * .95); cage.add(b); }
        for (const y of [.06, 1.3, 2.5]) { const r = new T.Mesh(new T.TorusGeometry(.95, .05, 7, 28), steel); r.rotation.x = Math.PI / 2; r.position.y = y; cage.add(r); }
        E.scene.add(cage);
      }
      if (cage) { cage.visible = !!held; const v = held && views.get(held), c = held === pid ? G.me : v && v.cur; if (held && c) cage.position.set(c.x, (c.y || 0) + Math.max(0, 1 - age * 3.4) ** 2 * 7, c.z); else cage.visible = false; }
      // deposit: coins fountain out of the vault
      const rich = fx && fx[0] === 'deposit';
      if (rich && !coins) { coins = new T.InstancedMesh(new T.CylinderGeometry(.09, .09, .022, 12), E.mat(0xffcf45, { emissive: 0x6b4700 }), 40); coins.frustumCulled = false; E.scene.add(coins); }
      if (coins) {
        coins.visible = !!rich;
        if (rich) { const o = new T.Object3D(); for (let i = 0; i < 40; i++) { const a = i * 2.4, q = (age * .8 + i / 40) % 1, r = q * (.8 + i % 5 * .45); o.position.set(t.x + Math.cos(a) * r, t.y + .7 + 5 * q * (1 - q) * (1 + i % 3 * .4), t.z + Math.sin(a) * r); o.rotation.set(age * 8 + i, a, 0); o.updateMatrix(); coins.setMatrixAt(i, o.matrix); } coins.instanceMatrix.needsUpdate = true; }
      }
      // blackout: every light in the world drops, and Hunters lose the edges of their view too
      const out = !!fx && fx[0] === 'blackout', W = E.world();
      if (dimmed && (!out || dimmed.W !== W)) { for (const [l, i] of dimmed.list) l.intensity = i; dimmed = null; }
      if (out && !dimmed && W.root) { dimmed = { W, list: [] }; W.root.traverse(o => { if (o.isLight) dimmed.list.push([o, o.intensity]); }); }
      if (dimmed) for (const [l, i] of dimmed.list) l.intensity = i * (.13 + (age < .7 && Math.sin(age * 60) > 0 ? .5 : 0));
      if (!dark) { dark = document.createElement('div'); dark.id = 'gwdark'; document.body.appendChild(dark); }
      dark.style.opacity = out && hunter() ? '1' : '0';
    }

    // ---------- notices Hunters receive, pinned where the job was done ----------
    function drawPins() {
      const now = clock;
      if (!on() || !hunter()) { for (const p of pins) p.until = 0; }
      pins = pins.filter(p => { if (now < p.until) { p.s.material.opacity = Math.min(1, p.until - now); return true; } E.scene.remove(p.s); E.disposeLabel(p.s); return false; });
    }
    function pin(t, color) {
      const s = E.label('! ' + t.zone, color, true); s.material.depthTest = false; s.renderOrder = 9; s.scale.set(4, 1, 1); s.position.set(t.x, t.y + 3, t.z); E.scene.add(s); pins.push({ s, until: clock + 7 });
    }

    // ---------- controls ----------
    // Gamepads: sticks move and look, L2 aims, R2 shoots, X uses, B tracks the next job, A jumps, LB sprints.
    function pad(dt) {
      if (!on() || !navigator.getGamepads) return;
      const q = [...navigator.getGamepads()].find(Boolean);
      if (!q) { if (padOn) { padOn = false; IN.jx = IN.jy = 0; IN.run = false; padDown = {}; } return; }
      const dz = v => Math.abs(v || 0) < .16 ? 0 : v, x = dz(q.axes[0]), y = dz(q.axes[1]), b = i => q.buttons[i] ? q.buttons[i].value > .4 || q.buttons[i].pressed : false;
      const any = x || y || dz(q.axes[2]) || dz(q.axes[3]) || q.buttons.some(k => k.pressed);
      if (any) padOn = true;
      if (!padOn || IN.joy) return;
      IN.jx = x; IN.jy = y; IN.lx += dz(q.axes[2]) * dt * 1100; IN.ly += dz(q.axes[3]) * dt * 750; IN.run = b(4) || b(10); IN.jhold = b(0);
      const edge = (i, ...keys) => { if (b(i) && !padDown[i]) keys.forEach(press); padDown[i] = b(i); };
      edge(7, 'a'); edge(2, 'e', 'a'); edge(1, 'q'); edge(0, 'j');
      IN.padAim = b(6);
    }
    // the job in reach that the player would start now
    function reach() {
      const L = GW.layout(), m = G.me; let best = -1, bd = GW.REACH;
      if (!L) return -1;
      L.tasks.forEach((t, i) => {
        const d = Math.hypot(t.x - m.x, t.z - m.z);
        if (d < bd && Math.abs(t.y - m.y) < 1.8 && !(t.kind === 'purple' && G.st.gw.v !== 'deposit')) { bd = d; best = i; }
      });
      return best;
    }
    // jobs worth walking to, nearest first
    function wants() {
      const p = mine(), L = GW.layout(), R = G.st.gw, m = G.me;
      if (!p || !L || !R || p.t !== 'h') return [];
      const g = p.g, far = i => Math.hypot(L.tasks[i].x - m.x, L.tasks[i].z - m.z), sort = a => a.sort((x, y) => far(x) - far(y));
      if (R.v === 'deposit') return g.carry >= 0 ? sort(L.purple.slice()) : g.list.filter(i => !g.done.includes(i));
      return sort(L.white.filter(i => i !== g.last)).slice(0, 4);
    }
    function track() { const w = hider() ? wants() : []; return w.includes(G.gwTrack) ? G.gwTrack : w.length ? w[0] : -1; }
    function actions(dt) {
      const s = G.st, m = G.me, p = mine();
      if (!p) return;
      const playing = s.ph === 'play', g = p.g;
      if (p.t === 's') {
        const no = !playing || live(g.blind) || live(g.jail);
        if (IN.touch && IN.edge.b) m.aimTap = !m.aimTap;
        const want = !no && !!(IN.keys.ShiftLeft || IN.keys.ShiftRight || IN.padAim || (IN.touch && m.aimTap));
        if (no) m.aimTap = false;
        if (want !== !!m.aim) { m.aim = want; m.aimT = 0; pushAct(['aim', want ? 1 : 0]); SND.play(want ? 'revolver_reload' : 'swap', .55); G.swapT = .3; if (G.host) netStep(true); }
        if (m.aim) m.aimT += dt;
        if (IN.edge.a && !IN.edge.e && playing && !no) {
          if (!m.aim) toastNo(IN.touch ? 'Tap Aim first' : LM.bindings.hint('gw','Hold Shift to aim first'));
          else if (m.aimT < GW.DRAW + .05 || m.cool > 0) SND.play('dryfire', .5);
          else { m.cool = GW.COOL + .05; fire(); }
        }
        return;
      }
      m.aim = false;
      if (!playing) return;
      const w = wants();
      if (IN.edge.q || (IN.touch && IN.edge.c)) { if (w.length) { G.gwTrack = w[(w.indexOf(track()) + 1) % w.length]; SND.play('ui_tick', .5); kit.renderHud(); } }
      const moving = Math.hypot(m.hvx, m.hvz) > 1.2;
      if (g.job >= 0 && moving && clock - jobSent > .4) { jobSent = clock; pushAct(['stop']); }
      if (IN.edge.e || IN.edge.a) {
        if (g.job >= 0) { if (clock - useAt > .4) { pushAct(['stop']); useAt = clock; } return; }
        const i = reach();
        if (i < 0 || clock - useAt < .3) return;
        const no = GW.refuse(s, p, i, remLeft(), GW.inHideout(m.x, m.z, .5));
        if (no) toastNo(no); else { useAt = clock; m.hvx = m.hvz = 0; pushAct(['use', i]); SND.play('ui_tick', .5); if (G.host) netStep(true); }
      }
    }
    function fire() {
      const cam = E.camera, m = G.me, dir = cam.getWorldDirection(new T.Vector3()), W = E.world(), h = E.ray(cam.position, dir, GW.RANGE, hits.concat(kit.hitMeshes(), W.solid));
      const end = h ? h.point : cam.position.clone().addScaledVector(dir, GW.RANGE), u = h ? h.object.userData : {}, r = v => Math.round(v * 1000) / 1000;
      E.fireWeapon(gun);
      const from = gun.localToWorld(gun.userData.muzzle.clone());
      E.fx('tracer', from.toArray(), end.toArray()); SND.play('revolver', .75);
      if (h) E.effects.impact(h, u.pp || u.np !== undefined ? 'flesh' : u.mk);
      pushAct(['s', u.pp || (u.np !== undefined ? 'n' + u.np : ''), -1, r(end.x), r(end.y), r(end.z), r(m.yaw), r(m.pitch)]);
      m.pitch += .045; G.kick = 1.6;
      if (G.host) netStep(true);
    }

    // ---------- events ----------
    function event(e) {
      const k = e[1], s = G.st, L = s.mode === 'gw' && GW.layout(), t = L && L.tasks[e[3]];
      if (k === 'go' && s.mode === 'gw') {
        SND.play('go', .66);
        if (hunter()) say('Find the Hiders', (IN.touch ? 'Aim, then Shoot. ' : LM.bindings.hint('gw','Hold Shift to aim, LMB to shoot. ')) + 'Three wrong shots and you are fired.');
        else if (hider()) say(s.gw.v === 'deposit' ? 'Deposit' : 'Refreshed', s.gw.v === 'deposit' ? 'Collect everything on your list and take each to either purple drop' : 'Everyone shares one goal. White jobs score 1, red jobs 4 or 5.');
        return true;
      }
      if (k === 'gn') { if (hunter() && L) { const q = L.tasks[e[2]]; SND.play('sense', .7); feed('Activity a moment ago · ' + q.name + ' · ' + q.zone); pin(q, '#ffd23f'); } }
      else if (k === 'gs') {
        if (!t) return true;
        const text = FX_NAME[e[4]] || 'Sabotage!';
        SND.at('boom', t.x, t.y + 1, t.z, .8, 'gs'); if (e[4] === 'jail' && e[5]) setTimeout(() => SND.play('gate', .7), 260);
        if (e[4] === 'blackout') SND.play('flashlight_flicker', .9);
        G.shake = Math.max(G.shake || 0, Math.max(0, .6 - Math.hypot(G.me.x - t.x, G.me.z - t.z) / 40));
        if (hunter()) { say(e[5] === pid ? 'You are locked up' : text, 'The Hider is revealed for ' + GW.REVEAL + ' seconds.', 3000); }
        else feed(text + (e[2] === pid ? ' Revealed and locked out of hideouts for ' + GW.REVEAL + ' s.' : ''));
      }
      else if (k === 'gd') { if (e[2] === pid && t) { SND.play(t.kind === 'color' ? 'disguise' : t.kind === 'green' ? 'dash' : 'clue_done', .75); if (t.kind === 'white' && s.gw.v === 'deposit') toast(t.name + ' collected. Take it to either purple drop.'); else if (t.kind === 'purple') toast('Delivered'); else if (t.kind === 'color') toast('New shirt'); } }
      else if (k === 'gwMiss') { if (e[2]===pid) SND.play('ui_error',.55); }
      else if (k === 'gno') { if (e[2] === pid) toastNo(e[3]); }
      else if (k === 'ga') { const v = views.get(e[2]); if (e[2] !== pid && v) snd3(e[3] ? 'revolver_reload' : 'swap', [v.cur.x, v.cur.y + 1.2, v.cur.z], 1, 'ga' + e[2]); }
      else if (k === 'gf') {
        feed(plName(e[2]) + ' shot three innocent people and was fired');
        if (e[2] === pid) { G.me.aim = false; say('You are fired!', 'You are a red ghost until the next round'); SND.play('flatline', .7); }
      }
      else return false;
      return true;
    }

    // ---------- HUD ----------
    let panel = null, panelHtml = '';
    function renderPanel() {
      if (!panel) {
        panel = document.createElement('div'); panel.id = 'gwpanel'; document.querySelector('#hud').appendChild(panel);
        const pick = e => { const b = e.target.closest('[data-gw]'); if (b) { G.gwTrack = +b.dataset.gw; if (e.type === 'touchstart') e.preventDefault(); } };
        for (const n of ['mouseover', 'click', 'touchstart']) panel.addEventListener(n, pick, n === 'touchstart' ? { passive: false } : undefined);
      }
      let h = '';
      const s = G.st, R = on() && s.gw, p = R && meP(), L = R && GW.layout();
      if (R && p && L) {
        const m = G.me, dir = i => { const t = L.tasks[i], d = Math.hypot(t.x - m.x, t.z - m.z); return bearing(t.x - m.x, t.z - m.z) + ' ' + Math.round(d) + ' m' + (t.y > m.y + 1.5 ? ' up' : t.y < m.y - 1.5 ? ' down' : ''); };
        h = `<b>${R.v === 'deposit' ? 'Deposit' : 'Refreshed'}</b><div class="gwbar"><i style="width:${Math.min(100, R.n / Math.max(1, R.goal) * 100)}%"></i><span>${R.n} / ${R.goal}</span></div>`;
        if (hider() && s.ph !== 'end') {
          const cur = track(), g = p.g, row = (i, done) => `<button data-gw="${i}" class="${done ? 'done' : i === cur ? 'on' : ''}"><span>${esc(L.tasks[i].name)}</span><em>${done ? '✓' : i === cur ? dir(i) : esc(L.tasks[i].zone)}</em></button>`;
          if (R.v === 'deposit' && g.carry >= 0) h += `<p>Carrying · ${esc(L.tasks[g.carry].name)}</p>` + wants().map(i => row(i)).join('');
          else if (R.v === 'deposit') h += g.list.map(i => row(i, g.done.includes(i))).join('');
          else h += wants().map(i => row(i)).join('');
          if (live(mine()?.g.rv)) h += `<p style="color:#ff8a80">Hideouts locked · ${Math.ceil(GW.left(mine()?.g.rv, remLeft()))} s</p>`;
        }
        if (s.odds && s.odds[pid] !== undefined) h += `<p>Next round Hunter odds · ${s.odds[pid]}%</p>`;
      }
      if (h !== panelHtml) { panelHtml = h; panel.innerHTML = h; }
      panel.classList.toggle('hide', !h);
    }
    function stats(m) {
      const p = mine(), g = p && p.g;
      if (!g) return '';
      if (p.t === 's') return `<div class="stat">Hunter · Strikes <b>${g.miss}</b> / ${GW.STRIKES}</div><div class="stat">${live(g.jail) ? 'Locked up · ' + Math.ceil(GW.left(g.jail, remLeft())) + ' s' : m.aim ? 'Aiming · rooted' : IN.touch ? 'Tap Aim to draw' : LM.bindings.hint('gw','Hold Shift to draw')}</div>`;
      const t = g.job >= 0 && GW.layout().tasks[g.job], f = t ? Math.min(1, (g.at - remLeft()) / GW.TIME[t.kind]) : 0;
      return `<div class="stat">Hider · Shirt swaps <b>${g.sw}</b>${live(g.rv) ? ' · <span style="color:#ff6b6b">Revealed</span>' : ''}</div><div class="bar"><i style="width:${m.stam * 100}%;background:#3fd0e0"></i></div>` +
        (t ? `<div class="stat">${esc(t.name)}</div><div class="bar"><i style="width:${f * 100}%;background:#ffd23f"></i></div>` : '');
    }
    function hint() {
      if (!hider() || G.st.ph !== 'play') return '';
      const p = mine(); if (!p) return '';
      if (p.g.job >= 0) return 'Stay still';
      const i = reach(); if (i < 0) return '';
      const t = GW.layout().tasks[i], no = GW.refuse(G.st, p, i, remLeft(), GW.inHideout(G.me.x, G.me.z, .5));
      return no ? t.name + ' · ' + no : (IN.touch ? 'Tap Use · ' : 'E · ') + t.name;
    }
    function blind() {
      if (!on() || !hunter() || !mine()) return null;
      if (G.st.ph === 'pre') return { t: remLeft(), text: 'The Hiders have a head start' };
      const g = mine().g;
      return live(g.blind) ? { t: GW.left(g.blind, remLeft()), text: 'That was an innocent villager. Strike ' + g.miss + ' of ' + GW.STRIKES } : null;
    }
    function buttons() {
      const p = mine();
      if (!alive()) return ['', '', ''];
      if (!p) return ['', '', ''];
      return p.t === 's' ? ['Shoot', G.me.aim ? 'Lower' : 'Aim', ''] : [p.g.job >= 0 ? 'Cancel' : 'Use', '', 'Next'];
    }

    return {
      crowd, look, pad, actions, event, ghostCam, hint, blind, stats, buttons, renderPanel,
      barrier(m, ox, oz) { if (GW.barrier(m, ox, oz, barred()) && clock - doorAt > 2) { doorAt = clock; toastNo(hunter() ? 'Hiders only' : 'Hideouts are locked'); } },
      rooted: () => on() && hunter() && !!mine() && (!!G.me.aim || live(mine().g.jail)),
      speed: (t, run) => t === 's' ? GW.HUNT : run ? GW.SPRINT : GW.WALK,
      // names float over other Hiders only for Hiders and ghosts
      tag: p => p.t !== 'h' || !hunter(),
      frame(dt, k) { clock += dt; hits = []; drawCrowd(dt, k); drawPlayers(); drawGhosts(k); drawSobs(dt); drawJobs(); drawCurtain(); drawSabotage(); drawPins(); },
      hits: () => hits,
      clear() { for (const n of crowd.values()) dropChar(n.root); crowd.clear(); for (const q of ghosts.values()) dropGhost(q); ghosts.clear(); for (const r of rings) r.visible = false; G.me.aim = G.me.aimTap = false; IN.padAim = false; mark = null; if (panel) panel.classList.add('hide'); if (dark) dark.style.opacity = '0'; for (const o of [burst, wave, cage, coins]) if (o) o.visible = false; for (const q of sobs.values()) E.scene.remove(q.root); sobs.clear(); for (const p of pins) p.until = 0; drawPins(); },
    };
  };
})();
