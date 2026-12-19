// Wobble Brawl 3D view (three.js r128). Draws graybox fighters and arena pieces from the physics state,
// smoothing between physics steps, and swaps in external .glb models the moment they appear.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const B = LM.Brawl = LM.Brawl || {};
  const T = root.THREE;
  const LOADERS = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';

  // r128 has no CapsuleGeometry, so build one by spinning a pill outline.
  function capsule(hh, r) {
    const pts = [], n = 8;
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * r, -hh + Math.sin(a) * r)); }
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; pts.push(new T.Vector2(Math.cos(a) * r, hh + Math.sin(a) * r)); }
    return new T.LatheGeometry(pts, 14);
  }
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); });
  }
  let loaderP = null;
  function gltfLoader() {
    if (!loaderP) loaderP = (async () => {
      if (!T.GLTFLoader) await loadScript(LOADERS + 'loaders/GLTFLoader.js');
      if (!T.SkeletonUtils) await loadScript(LOADERS + 'utils/SkeletonUtils.js');
      return new T.GLTFLoader();
    })();
    return loaderP;
  }

  // Watches asset URLs and calls back when one appears or changes. With the LarpMod server it asks
  // /__files for each folder (one quiet request per check). On other hosts it probes each URL with a
  // HEAD request, backing off from every few seconds to every 30 s so a missing file doesn't flood the console.
  class Watcher {
    constructor(ms) { this.ms = ms; this.items = new Map(); this.timer = null; this.listing = null; this.wait = 0; this.gap = 1; }
    watch(url, cb) { this.items.set(url, { cb, sig: null }); }
    folder(url) { return url.split('/').slice(0, 2).join('/'); }
    async tick() {
      if (this.wait-- > 0) return;
      if (this.listing !== false) {
        const dirs = [...new Set([...this.items.keys()].map(u => this.folder(u)))];
        try {
          const all = {};
          for (const d of dirs) {
            const r = await fetch('__files?dir=' + encodeURIComponent(d), { cache: 'no-store' });
            if (!r.ok) throw new Error('no listing');
            Object.assign(all, (await r.json()).files || {});
          }
          this.listing = true;
          for (const [u, it] of this.items) { const sig = all[u]; if (sig && sig !== it.sig) { it.sig = sig; it.cb(u); } }
          return;
        } catch (e) { if (this.listing === true) return; this.listing = false; }
      }
      let changed = false;
      for (const [u, it] of this.items) {
        try {
          const r = await fetch(u, { method: 'HEAD', cache: 'no-store' });
          if (!r.ok) continue;
          const sig = [r.headers.get('etag'), r.headers.get('last-modified'), r.headers.get('content-length')].join('|');
          if (sig !== it.sig) { it.sig = sig; changed = true; it.cb(u); }
        } catch (e) { }
      }
      this.gap = changed ? 1 : Math.min(this.gap * 2, Math.max(1, Math.round(30000 / Math.max(1, this.ms))));
      this.wait = this.gap - 1;
    }
    start() {
      this.tick();
      if (!this.timer && this.ms > 0) this.timer = setInterval(() => this.tick(), this.ms);
    }
    stop() { clearInterval(this.timer); this.timer = null; }
  }
  B.Watcher = Watcher;

  const mat4 = (p, q) => new T.Matrix4().compose(new T.Vector3(p[0], p[1], p[2]), q || new T.Quaternion(), new T.Vector3(1, 1, 1));

  class View {
    constructor(scene, sim, opt) {
      opt = opt || {};
      this.scene = scene; this.sim = sim; this.A = B.ASSETS;
      this.fv = new Map(); this.bv = [];
      this.debug = null; this.showDebug = false; this.showGraybox = true;
      this.model = null; this.modelKind = '';
      this.watcher = new Watcher(opt.poll === false ? 0 : (opt.pollMs || this.A.pollMs));
      this.status = { fighter: 'graybox', arena: 'graybox', sfx: 0 };
      this.tmpQ = new T.Quaternion(); this.tmpQ2 = new T.Quaternion(); this.tmpV = new T.Vector3();
      for (const b of sim.boxes) this.addBox(b);
      for (const f of sim.fighters) this.addFighter(f);
      if (opt.watch !== false) this.watchAssets();
    }

    // ---------- arena pieces ----------
    addBox(b) {
      const m = new T.Mesh(new T.BoxGeometry(b.hx * 2, b.hy * 2, b.hz * 2),
        new T.MeshStandardMaterial({ color: b.color || (b.dynamic ? '#c08a4a' : '#8f98a3'), roughness: .85 }));
      m.castShadow = true; m.receiveShadow = true; m.userData.box = b;
      this.scene.add(m); this.bv.push(m);
      this.placeBox(m);
      return m;
    }
    placeBox(m) { const b = m.userData.box, t = b.body.translation(), q = b.body.rotation(); m.position.set(t.x, t.y, t.z); m.quaternion.set(q.x, q.y, q.z, q.w); }

    // ---------- fighters ----------
    addFighter(f) {
      const g = new T.Group(); g.name = 'fighter_' + f.id;
      const col = new T.Color(f.color), dark = col.clone().multiplyScalar(.62);
      const body = new T.MeshStandardMaterial({ color: col, roughness: .7 }), limb = new T.MeshStandardMaterial({ color: dark, roughness: .75 });
      const parts = B.PARTS.map((p, i) => {
        const o = new T.Group(); o.matrixAutoUpdate = false; o.name = p.name;
        const geo = p.shape[0] === 'ball' ? new T.SphereGeometry(p.shape[1], 18, 12) : capsule(p.shape[1], p.shape[2]);
        const mesh = new T.Mesh(geo, i < 3 ? body : limb);
        mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.graybox = true;
        o.add(mesh); g.add(o);
        return o;
      });
      // eyes on the front of the head, and dizzy stars for knockouts
      const head = parts[2], eyeM = new T.MeshBasicMaterial({ color: '#111' }), eyes = new T.Group();
      for (const x of [-.075, .075]) { const e = new T.Mesh(new T.SphereGeometry(.035, 8, 6), eyeM); e.position.set(x, .04, .175); e.scale.set(1, 1.4, .6); eyes.add(e); }
      eyes.userData.graybox = true; head.add(eyes);
      const stars = new T.Group(), starM = new T.MeshBasicMaterial({ color: '#ffd23f' });
      for (let k = 0; k < 4; k++) { const s = new T.Mesh(new T.OctahedronGeometry(.06), starM); s.userData.a = k / 4 * Math.PI * 2; stars.add(s); }
      stars.visible = false; g.add(stars);
      this.scene.add(g);
      const fv = { f, g, parts, eyes, stars, body, limb, model: null, hat: f.hat || '' };
      this.fv.set(f, fv);
      if (this.model) this.mountModel(fv);
      return fv;
    }
    removeFighter(f) { const fv = this.fv.get(f); if (!fv) return; this.scene.remove(fv.g); if (fv.model && fv.model.root) this.scene.remove(fv.model.root); this.fv.delete(f); }

    // Draw with alpha in [0,1] between the previous and the latest physics step.
    update(alpha, t) {
      const q0 = this.tmpQ, q1 = this.tmpQ2;
      for (const fv of this.fv.values()) {
        const f = fv.f, a = f.xfPrev, b = f.xf;
        fv.g.visible = f.s.alive;
        if (fv.model && fv.model.root) fv.model.root.visible = f.s.alive;
        fv.parts.forEach((o, i) => {
          const k = i * 7;
          q0.set(a[k + 3], a[k + 4], a[k + 5], a[k + 6]); q1.set(b[k + 3], b[k + 4], b[k + 5], b[k + 6]);
          q0.slerp(q1, alpha);
          o.position.set(a[k] + (b[k] - a[k]) * alpha, a[k + 1] + (b[k + 1] - a[k + 1]) * alpha, a[k + 2] + (b[k + 2] - a[k + 2]) * alpha);
          o.quaternion.copy(q0);
          o.updateMatrix(); o.matrixWorldNeedsUpdate = true;
        });
        const ko = f.s.ko > 0;
        fv.eyes.visible = !ko && this.showGraybox && !fv.model;
        fv.stars.visible = ko;
        if (ko) {
          const h = fv.parts[2].position;
          fv.stars.children.forEach(s => { const an = s.userData.a + t * 4; s.position.set(h.x + Math.cos(an) * .26, h.y + .3 + Math.sin(an * 2) * .03, h.z + Math.sin(an) * .26); s.rotation.y = an * 2; });
        }
        if (fv.model) this.poseModel(fv);
      }
      for (const m of this.bv) if (m.userData.box.dynamic || m.userData.box.kinematic) this.placeBox(m);
      this.poseArena();
      if (this.showDebug) this.drawDebug();
    }

    // ---------- collider wireframe ----------
    setDebug(on) {
      this.showDebug = !!on;
      if (!on && this.debug) { this.scene.remove(this.debug); this.debug.geometry.dispose(); this.debug = null; }
    }
    drawDebug() {
      const r = this.sim.world.debugRender();
      if (!this.debug) {
        this.debug = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: .85 }));
        this.debug.renderOrder = 999; this.debug.frustumCulled = false;
        this.scene.add(this.debug);
      }
      const g = this.debug.geometry;
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(r.vertices), 3));
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(r.colors), 4));
      g.computeBoundingSphere();
    }
    setGraybox(on) {
      this.showGraybox = !!on;
      for (const fv of this.fv.values()) fv.parts.forEach(o => o.children.forEach(c => { if (c.userData.graybox) c.visible = on && !fv.model; }));
    }

    // ---------- external assets ----------
    watchAssets() {
      this.watcher.watch(this.A.fighter, url => this.loadFighter(url));
      this.watcher.start();
    }
    async loadFighter(url) {
      try {
        const loader = await gltfLoader();
        const gltf = await new Promise((res, rej) => loader.load(url + '?v=' + Date.now(), res, undefined, rej));
        this.setModel(gltf.scene);
      } catch (e) { this.status.fighter = 'failed: ' + (e && e.message || e); }
    }
    // Accepts a loaded scene. Segmented if part names are meshes or groups, skinned if they're bones.
    setModel(scene) {
      let bones = 0, nodes = 0;
      for (const n of this.A.parts) { const o = scene.getObjectByName(n); if (o) { if (o.isBone) bones++; else nodes++; } }
      if (!bones && !nodes) { this.status.fighter = 'fighter.glb has no nodes named after the body parts'; return; }
      for (const fv of this.fv.values()) this.unmountModel(fv);
      this.model = scene; this.modelKind = bones > nodes ? 'skinned' : 'segmented';
      for (const fv of this.fv.values()) this.mountModel(fv);
      this.status.fighter = this.modelKind + ' model (' + (bones || nodes) + ' of 11 parts)';
    }
    unmountModel(fv) {
      if (fv.model && fv.model.root) this.scene.remove(fv.model.root);
      fv.model = null;
      fv.parts.forEach(o => o.children.forEach(c => { if (c.userData.graybox) c.visible = this.showGraybox; }));
    }
    mountModel(fv) {
      const A = this.A, skinned = this.modelKind === 'skinned';
      const inst = skinned && T.SkeletonUtils ? T.SkeletonUtils.clone(this.model) : this.model.clone(true);
      // costume colour
      const col = new T.Color(fv.f.color);
      inst.traverse(o => {
        if (!o.material) return;
        const fix = m => { if (m && m.name === A.primaryMaterial) { m = m.clone(); m.color && m.color.copy(col); } return m; };
        o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material);
        o.castShadow = true; o.receiveShadow = true;
      });
      const holder = new T.Group(); holder.name = 'model_' + fv.f.id;
      holder.add(inst); inst.updateMatrixWorld(true);
      // offset from each body's rest transform (standing at the origin facing +Z) to its node or bone
      const links = [];
      B.PARTS.forEach((p, i) => {
        const node = inst.getObjectByName(p.name);
        if (!node) return;
        const rest = mat4(p.center), off = rest.clone().invert().multiply(node.matrixWorld);
        links.push({ i, node, off, depth: 0 });
      });
      links.forEach(l => { let d = 0, o = l.node; while (o.parent) { d++; o = o.parent; } l.depth = d; });
      links.sort((a, b) => a.depth - b.depth);
      if (!skinned) {
        // rigid parts: pull every part node out to the holder so each follows its own body
        for (const l of links) { holder.attach(l.node); l.node.matrixAutoUpdate = false; }
      }
      fv.model = { root: holder, inst, links, skinned };
      this.scene.add(holder);
      fv.parts.forEach(o => o.children.forEach(c => { if (c.userData.graybox) c.visible = false; }));
      if (fv.hat) this.loadHat(fv, fv.hat);
    }
    poseModel(fv) {
      const m = fv.model, world = new Map();
      for (const l of m.links) {
        const w = fv.parts[l.i].matrix.clone().multiply(l.off);
        if (!m.skinned) { l.node.matrix.copy(w); l.node.matrixWorldNeedsUpdate = true; continue; }
        // bones: turn the wanted world transform into a local one under the (already posed) parent
        const par = l.node.parent, pw = world.get(par) || (par.updateMatrixWorld(), par.matrixWorld);
        const local = pw.clone().invert().multiply(w);
        local.decompose(l.node.position, l.node.quaternion, l.node.scale);
        world.set(l.node, w);
      }
    }
    async loadHat(fv, id) {
      fv.hat = id;
      if (!fv.model) return;
      try {
        const loader = await gltfLoader(), url = this.A.hat(id);
        const gltf = await new Promise((res, rej) => loader.load(url, res, undefined, rej));
        const sock = fv.model.inst.getObjectByName(this.A.hatSocket) || fv.model.root.getObjectByName('head');
        if (sock) sock.add(gltf.scene);
      } catch (e) { }
    }

    // Arena visuals: static meshes stay put; hazard nodes follow the body of the same name.
    async loadArena(id, hazards) {
      try {
        const loader = await gltfLoader();
        const gltf = await new Promise((res, rej) => loader.load(this.A.arena(id) + '?v=' + Date.now(), res, undefined, rej));
        if (this.arena) this.scene.remove(this.arena.root);
        const root = gltf.scene; root.updateMatrixWorld(true);
        const links = [];
        for (const [name, body] of Object.entries(hazards || {})) {
          const node = root.getObjectByName(name);
          if (!node) continue;
          const t = body.translation(), q = body.rotation();
          const rest = mat4([t.x, t.y, t.z], new T.Quaternion(q.x, q.y, q.z, q.w));
          links.push({ node, body, off: rest.clone().invert().multiply(node.matrixWorld) });
        }
        for (const l of links) { root.attach(l.node); l.node.matrixAutoUpdate = false; }
        this.arena = { id, root, links };
        this.scene.add(root);
        this.status.arena = id + ' model';
        for (const m of this.bv) m.visible = false;
      } catch (e) { this.status.arena = 'graybox'; }
    }
    poseArena() {
      if (!this.arena) return;
      for (const l of this.arena.links) {
        const t = l.body.translation(), q = l.body.rotation();
        l.node.matrix.copy(mat4([t.x, t.y, t.z], new T.Quaternion(q.x, q.y, q.z, q.w)).multiply(l.off));
        l.node.matrixWorldNeedsUpdate = true;
      }
    }
  }
  B.View = View;
  B.capsuleGeometry = capsule;
})(window);
