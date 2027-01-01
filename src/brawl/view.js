// Wobble Royale 3D view (three.js r128). Draws articulated fighters and arena pieces from the physics state,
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

  // Two tapered brush strokes following the glove in 3D. Measure speed relative
  // to the torso so running across the screen cannot leave a pair of streaks.
  const streakMaterial = new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    opacity:.74,side:T.DoubleSide,depthWrite:false});
  function brush(color) {
    const n=8, geo=new T.BufferGeometry(), vertices=new T.BufferAttribute(new Float32Array(n*6),3);
    const colors=[], indices=[], tint=new T.Color(color);
    for(let j=0;j<n;j++) {
      const c=tint.clone().lerp(new T.Color(0xfff8dc),1-j/n);
      colors.push(c.r,c.g,c.b,c.r,c.g,c.b);
      const i=j*2;
      if(j) indices.push(i-2,i-1,i,i,i-1,i+1);
    }
    geo.setIndex(indices); geo.setAttribute('position',vertices);
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const mesh=new T.Mesh(geo,streakMaterial);
    mesh.visible=false; mesh.frustumCulled=false;
    const path=Array.from({length:n},()=>new T.Vector3()), rel=new T.Vector3(), tip=new T.Vector3();
    let last=-1, until=-1;
    function update(arm,torso,t,enabled) {
      tip.set(0,-.126,0).applyMatrix4(arm.matrix);
      const dt=t-last, speed=dt>0 ? rel.add(torso.position).distanceTo(tip)/dt : 0;
      rel.copy(tip).sub(torso.position); last=t;
      if(!enabled || dt<=0 || dt>.09 || speed>22) {
        until=-1; mesh.visible=false;
        path.forEach(p=>p.copy(tip));
        return;
      }
      if(speed>4.7 && rel.length()>.47) {
        if(t>=until) for(let i=1;i<n;i++) path[i].copy(path[0]);
        until=t+.075;
      }
      mesh.visible=t<until;
      if(!mesh.visible) { path[0].copy(tip); return; }
      if(path[0].distanceTo(tip)>.62) { until=-1; mesh.visible=false; path[0].copy(tip); return; }
      path.unshift(path.pop().copy(tip));   // after the check above, or the trail gets shorter every time it is cut
      const span=Math.min(n-1,Math.ceil(.08/dt));
      for(let j=0;j<n;j++) {
        const p=path[j], width=.048*Math.max(0,1-j/span)*Math.min(1,(until-t)/.045);
        vertices.setXYZ(2*j,p.x,p.y-width,p.z-width*.35);
        vertices.setXYZ(2*j+1,p.x,p.y+width,p.z+width*.35);
      }
      vertices.needsUpdate=true;
    }
    return {mesh,update};
  }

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
      const look = B.look(f), parts = look.parts;
      parts.forEach((o, i) => { o.matrixAutoUpdate = false; o.name = B.PART_NAMES[i]; g.add(o); });
      const stars = new T.Group(), starM = new T.MeshBasicMaterial({ color: '#ffd23f' });
      for (let k = 0; k < 5; k++) { const s = new T.Mesh(new T.OctahedronGeometry(.055), starM); s.userData.a = k / 5 * Math.PI * 2; stars.add(s); }
      stars.visible = false; g.add(stars);
      this.scene.add(g);
      const fv = { f, g, parts, eyes: look.eyes, out: look.out, stars, model: null, hat: f.hat || '' };
      fv.hands = look.hands;
      fv.brushes = [brush(f.color), brush(f.color)];
      fv.brushes.forEach(b => g.add(b.mesh));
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
        // they blink now and then, and get crosses for eyes when knocked out
        const face = this.showGraybox && !fv.model, wink = (t * .31 + f.id.length * .37 + f.id.charCodeAt(1) * .13) % 1 < .025;
        fv.eyes.visible = !ko && face; fv.eyes.scale.y = wink ? .12 : 1;
        fv.out.visible = ko && face;
        fv.stars.visible = ko;
        fv.brushes.forEach((b,i) => b.update(fv.parts[4+i*2],fv.parts[1],t,!ko && f.s.alive));
        if (ko) {
          const h = fv.parts[2].position;
          fv.stars.children.forEach(s => { const an = s.userData.a + t * 4; s.position.set(h.x + Math.cos(an) * .26, h.y + .3 + Math.sin(an * 2) * .03, h.z + Math.sin(an) * .26); s.rotation.y = an * 2; });
        }
        const blend=1-Math.exp(-22*Math.abs(t-(fv.lastPoseTime ?? t-.016)));
        fv.lastPoseTime=t;
        fv.hands.forEach((hand,i)=>{
          const holding=f.s.arms ? f.s.arms[i?'r':'l'].mode==='held' :
            f.s.flags & (i?B.FLAGS.HOLD_R:B.FLAGS.HOLD_L);
          const reaching=fv.parts[4+i*2].position.y > fv.parts[1].position.y-.16;
          const curl=ko ? .32 : holding || fv.brushes[i].mesh.visible ? 1 : reaching ? 0 : .52;
          hand.morphTargetInfluences[0]+=(curl-hand.morphTargetInfluences[0])*blend;
        });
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
  // The decks follow the host clock. Static scenery lives in backdrops.js.
  const beacon = new T.MeshBasicMaterial({color:0xff3825});
  // A translucent curtain above the peaks. Keep the bottom edge clear of the playing field.
  const veil = new T.MeshBasicMaterial({vertexColors:true, blending:T.AdditiveBlending,
    transparent:true, opacity:.53, depthWrite:false, side:T.DoubleSide, fog:false});
  function aurora() {
    const vertices=[], colors=[], indices=[];
    for(let i=0;i<=180;i++) {
      const a=i*Math.PI/90, r=29+3*Math.sin(6*a), low=7+3*Math.sin(4*a)+Math.sin(11*a);
      const light=.6+.25*Math.sin(13*a)+.14*Math.sin(74*a);
      for(const [height,red,green,blue] of [[-1,0,0,0],[0,.15,1,.67],[3,.06,.63,.85],[12,.27,.08,.6],[16,0,0,0]]) {
        vertices.push(r*Math.cos(a),low+height,r*Math.sin(a));
        colors.push(red*light,green*light,blue*light);
      }
      if(i>0) for(let j=i*5;j<i*5+4;j++) indices.push(j-5,j,j+1,j-5,j+1,j-4);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    return new T.Mesh(geo,veil);
  }
  function mechanicalStage(group,arena,{box}) {
    const curtain=arena.cold && aurora();
    if(curtain) group.add(curtain);
    const {cold,decks} = arena;
    const ink=0x191929, trim=cold?0x5afae5:0xffbc29;
    const platforms=decks.map(([, ,w,d],i)=>{
      const g=new T.Group(), detail=new B.Clay();
      group.add(g);
      box(g,w-.018,.398,d-.018,cold?(i===4?0x526e9e:0x8199bb):i%2?0x865447:0x995e48,0,0,0,cold?'alloy':'deck');
      const lights=new B.Clay();
      for(const s of [-1,1]) {
        detail.box(w,.12,.048,ink,0,-.112,s*(d/2-.018));
        lights.box(w-.12,.047,.02,trim,0,-.1,s*d/2);
        for(const x of [-w/2+.12,w/2-.12]) {
          detail.box(.194,.019,.194,ink,x,.202,s*(d/2-.12));
          lights.box(.116,.024,.116,trim,x,.204,s*(d/2-.12));
        }
        if(cold) {
          detail.box(.058,.014,d-.4,ink,s*(w/2-.12),.2,0);
          lights.box(w-.52,.014,.055,trim,0,.2,s*(d/2-.12));
          // Broad docking arrows point to the last safe platform.
          if(i<4) detail.box(.69,.016,.137,0xe9faff,s*.23,.201,0,0,s*.67);
        } else {
          detail.box(w-.46,.01,.17,ink,0,.2,s*(d/2-.12));
          for(let x=-w/2+.4;x<w/2-.29;x+=.36)
            lights.box(.145,.013,.183,trim,x,.205,s*(d/2-.12),0,.53);
        }
      }
      if(cold) {
        detail.ring(1.17,.037,0xd6faff,0,.18,0,Math.PI/2);
        if(i<4) {
          // Rotate only the arrow artwork. All four outer decks are square.
          g.rotation.y=Math.atan2(-decks[i][0],-decks[i][1]);
        } else for(const r of [.56,.78]) detail.ring(r,.04,trim,0,.18,0,Math.PI/2);
      } else {
        for(let x=-w/2+.58;x<w/2-.1;x+=.64) detail.box(.026,.009,d-.45,ink,x,.201,0);
        for(const s of [-1,1]) detail.tube(.19,.19,2.6,ink,s*w*.34,-1.5,0).tube(.21,.21,.24,trim,s*w*.34,-.59,0);
      }
      const stripes=lights.mesh();
      g.add(detail.mesh(),stripes);
      return {g,stripes,normal:stripes.material};
    });
    return {update(frame,time,seed,t) {
      if(curtain) curtain.rotation.y=t*.019;
      const at=arena.plan(time,seed);
      platforms.forEach(({g,stripes,normal},i)=>{
        const p=arena.position(i,frame.A,at[i]), left=at[i]-frame.A;
        g.position.copy(p); g.visible=p.y>=arena.killY-1;
        stripes.material=left<B.WARN && (left<=0 || Math.sin(t*15)>0) ? beacon : normal;
      });

    }};
  }
  B.SCENES = {kiln:mechanicalStage, observatory:mechanicalStage};
  B.View = View;
  B.capsuleGeometry = capsule;
})(window);
