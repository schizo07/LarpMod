// Wobble Royale on each player's screen: smooth motion from the host's snapshots, the moving arena parts,
// name tags, camera, the replay of the winning throw, HUD text and sounds.
//
// The host draws the physics world directly. Guests predict local motion and
// buffer a fraction of a snapshot for remote poses. Replays use unmodified poses.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, H = LM.H, B = LM.Brawl, T = window.THREE;
  const X = LM.brawl, F = B.FLAGS, N = B.PARTS.length * 7;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const KEEP = 9, SLOW = .42;                  // seconds of history, replay speed
  const css = `#brawl-cine{position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;transition:opacity .25s}
#brawl-cine.on{opacity:1}#brawl-cine:before,#brawl-cine:after{content:"";position:absolute;left:0;right:0;height:9vh;background:#0b0a12}#brawl-cine:before{top:0}#brawl-cine:after{bottom:0}
#brawl-cine b{position:absolute;left:50%;bottom:11vh;transform:translateX(-50%) rotate(-1deg);font:900 clamp(24px,4vw,42px)/1.1 var(--f-cond);color:#241a18;--hue:var(--c-butter);background:linear-gradient(var(--hue),var(--hue)) center/calc(100% - 6px) calc(100% - 6px) no-repeat;border:3px solid transparent;border-image:var(--cut-butter) var(--sheet);padding:4px 22px 8px;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis}
#brawl-cine i{position:absolute;left:18px;top:11vh;font:900 22px/1 var(--f-cond);color:#fff;font-style:normal}#brawl-cine i:before{content:"";display:inline-block;width:11px;height:11px;border-radius:50%;background:#ff4b3e;margin-right:8px;vertical-align:-1px}
body.brawl-replay #msg,body.brawl-replay #spec,body.brawl-replay #stats,body.brawl-replay #touch{visibility:hidden}
#brawl-count{position:fixed;left:50%;top:62%;transform:translate(-50%,-50%) rotate(-3deg);font:900 clamp(84px,18vw,180px)/1 var(--f-cond);color:#f3c34f;-webkit-text-stroke:.12em #241a18;paint-order:stroke fill;pointer-events:none;z-index:4}
.wins{display:inline-flex;gap:4px;margin-left:6px;vertical-align:-1px}.wins i{width:11px;height:11px;border-radius:50%;box-shadow:inset 0 0 0 2px #ffffff70}.wins i.on{background:#f3c34f;box-shadow:none}`;

  let style = null, root = null, view = null, scenery = null, key = '', tags = new Map(), bits = null, cine = null, count = null;
  let gap = .05, late = 0, delay = .025;       // how far apart snapshots are, how late they get, and how far behind we play
  let playback=-Infinity;
  let snaps = [], history = [], lastWb = null, offset = null, heard = -1, shown = null, live = null;
  let replay = null, lastOut = null, cam = null, dist = 4.3, steps = new Map(), countWas = '';
  const counts = [0, 0, 0, 0, 0], held = [0, 0, 0, 0, 0], touch = { kick: 0 };
  const arms = { sw: new B.Swing(), yaw: 0, pitch: 0, l: 0, r: 0 }; let last = null, sent = 0;   // your own hands, ahead of the host

  // ---------- frames ----------
  // A frame is { A, t, men: Map(id -> { xf, flags, stam }), loose: Map(id -> [id, x, y, z, qx, qy, qz, qw]) }.
  function decode(wb) {
    const men = new Map();
    for (const id in wb[2] || {}) { const p = typeof wb[2][id] === 'string' && B.unpackPose(wb[2][id]); if (p) men.set(id, p); }
    return { A: +wb[0] || 0, t: +wb[1] || 0, men, loose: new Map(B.unpackBodies(wb[3]).map(b => [b[0], b])) };
  }
  function blendQ(a, b, o, k, out) {
    const d = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3], s = d < 0 ? -k : k;
    let x = a[o] * (1 - k) + b[o] * s, y = a[o + 1] * (1 - k) + b[o + 1] * s, z = a[o + 2] * (1 - k) + b[o + 2] * s, w = a[o + 3] * (1 - k) + b[o + 3] * s;
    const L = Math.hypot(x, y, z, w) || 1;
    out[o] = x / L; out[o + 1] = y / L; out[o + 2] = z / L; out[o + 3] = w / L;
  }
  function blend(a, b, k) {
    const men = new Map(), loose = new Map();
    for (const [id, p] of a.men) {
      const q = b.men.get(id), xf = new Float32Array(N);
      if (!q) { men.set(id, p); continue; }
      for (let i = 0; i < N; i += 7) { for (let j = 0; j < 3; j++) xf[i + j] = p.xf[i + j] + (q.xf[i + j] - p.xf[i + j]) * k; blendQ(p.xf, q.xf, i + 3, k, xf); }
      men.set(id, { xf, flags: k < .5 ? p.flags : q.flags, stam: q.stam });
    }
    for (const [id, p] of a.loose) {
      const q = b.loose.get(id), o = [id, 0, 0, 0, 0, 0, 0, 1];
      if (!q || Math.hypot(q[1] - p[1], q[2] - p[2], q[3] - p[3]) > 4) { loose.set(id, p); continue; }
      for (let j = 1; j < 4; j++) o[j] = p[j] + (q[j] - p[j]) * k;
      blendQ(p, q, 4, k, o); loose.set(id, o);
    }
    return { A: a.A + (b.A - a.A) * k, t: a.t + (b.t - a.t) * k, men, loose };
  }
  function at(list, t) {
    if (!list.length) return null;
    if (t <= list[0].t) return list[0];
    for (let i = list.length - 1; i >= 0; i--) if (list[i].t <= t) {
      const b = list[i + 1];
      return b ? blend(list[i], b, clamp((t - list[i].t) / Math.max(.001, b.t - list[i].t), 0, 1)) : list[i];
    }
    return list[0];
  }
  // Only live playback coasts through a late packet. Move the entire rig
  // together, never extrapolate joint angles, grabs or replay history.
  function livePose(t) {
    // Increasing the jitter buffer can pause playback, never rewind a fight.
    if(snaps.length)t=playback=Math.max(playback,Math.min(t,snaps.at(-1).t+.045));
    const b=snaps.at(-1), a=snaps.at(-2);
    if(!a || t<=b.t)return at(snaps,t);
    const dt=b.t-a.t, extra=Math.min(.045,t-b.t);
    if(dt<.012 || dt>.12)return b;
    const men=new Map(b.men);
    for(const [id,m] of b.men){
      const prev=a.men.get(id);
      if(!prev || (m.flags|prev.flags)&(F.KO|F.DAZE|F.CLIMB|F.HOLD_L|F.HOLD_R|F.LIFT))continue;
      const dx=m.xf[0]-prev.xf[0],dz=m.xf[2]-prev.xf[2];
      if(Math.hypot(dx,dz)>dt*5)continue;
      const xf=m.xf.slice();
      for(let j=0;j<N;j+=7){xf[j]+=dx*extra/dt;xf[j+2]+=dz*extra/dt;}
      men.set(id,{...m,xf});
    }
    return {...b,men};
  }
  function hostFrame(W) {
    const k = clamp(W.acc / B.DT, 0, 1), men = new Map(), prev = new Map((W.last || []).map(b => [b[0], b]));
    for (const [id, f] of W.who) {
      if (!f.s.alive) continue;
      const xf = new Float32Array(N), a = f.xfPrev, b = f.xf;
      for (let i = 0; i < N; i += 7) { for (let j = 0; j < 3; j++) xf[i + j] = a[i + j] + (b[i + j] - a[i + j]) * k; blendQ(a, b, i + 3, k, xf); }
      men.set(id, { xf, flags: W.sim.flagsOf(f), stam: f.s.stam, grip: f.s.grip });
    }
    const loose = new Map();
    for (const b of W.bodies || []) { const a = prev.get(b[0]) || b, o = [b[0], 0, 0, 0, 0, 0, 0, 1]; for (let j = 1; j < 4; j++) o[j] = a[j] + (b[j] - a[j]) * k; blendQ(a, b, 4, k, o); loose.set(b[0], o); }
    return { A: W.A, t: W.t, men, loose };
  }

  // Your own free arms answer the mouse at once instead of after a trip to the host. Only the drawing: hits are
  // still the host's to call. Arms that hold something, or a body that isn't in control, are left as they are.
  function ahead(f, id) {
    const m = f && f.men.get(id);
    if (!m || (arms.l < .03 && arms.r < .03) || m.flags & (F.KO | F.DAZE | F.LIFT | F.CLIMB)) return f;
    const xf = m.xf.slice(), men = new Map(f.men);
    for (const [k, i, hold] of [['l', 3, F.HOLD_L], ['r', 5, F.HOLD_R]]) {
      if (m.flags & hold || arms[k] < .03) continue;
      const q = B.armQuat(B.armAim(arms.yaw, arms.pitch, arms.sw, k, .03)), to = [q.x, q.y, q.z, q.w], a = new Float32Array(4);
      for (const j of [i, i + 1]) {
        const o = j * 7 + 3, from = xf.subarray(o, o + 4);
        blendQ(from, to, 0, arms[k] * .85, a); xf.set(a, o);
      }
    }
    men.set(id, Object.assign({}, m, { xf: B.solve(xf) }));
    return Object.assign({}, f, { men });
  }

  // Predict only the local pelvis. Move all eleven body parts together so the
  // host's joint pose stays intact. Never edit the snapshots used by replays.
  let lead=null;
  function runner(){
    const clock=new LM.Ahead(B.DT), glide=new LM.Glide(), dt=B.DT;
    let pos=null, received=0, lastDraw=null, predicting=false;
    const sim={
      ready:true,save(){return null;},
      step(i){
        if(!pos || !i) return;
        const p=pos, tune=B.DEFAULTS;
        if(i.jump && !p.jump && p.ground){
          p.vy+=tune.jumpSpeed; p.ground=false;
        }
        p.jump=i.jump;
        const k=dt*(p.ground?1:.25);
        p.vx+=clamp((tune.moveSpeed*i.mx+p.gx-p.vx)*7,-16,16)*k;
        p.vz+=clamp((tune.moveSpeed*i.mz+p.gz-p.vz)*7,-16,16)*k;
        if(!p.ground){p.vy-=tune.gravity*dt;p.y+=p.vy*dt;}
        p.x+=p.vx*dt;p.z+=p.vz*dt;
      }
    };
    return {
      input(a,now){
        clock.advance(now,sim);
        const i=B.unpackInput(a);
        a.push(clock.send([a[1],a[2],i.jump].join(),i,now));
        return a;
      },
      sync(f,id,ack,now){
        const m=f.men.get(id);
        clock.advance(now,sim);
        if(!m || !Array.isArray(ack) || m.flags&(F.KO|F.DAZE|F.LIFT|F.CLIMB|F.HOLD_L|F.HOLD_R)){
          pos=null; return;
        }
        const before=pos;
        sim.load=()=>{pos={x:m.xf[0],y:m.xf[1],z:m.xf[2],vx:ack[2],vy:ack[3],vz:ack[4],
          gx:ack[5],gz:ack[6],ground:ack[7],jump:ack[8]};};
        if(!clock.rewind(ack,sim)){pos=null;return;}
        if(before) glide.add(before,pos);
        received=now;
      },
      draw(f,id,now,elapsed){
        clock.advance(now,sim);
        const m=f?.men.get(id);
        if(!m){lastDraw=null;glide.clear();return f;}
        const active=!!pos && now-received<=.3 && !(m.flags&(F.KO|F.DAZE|F.LIFT|F.CLIMB|F.HOLD_L|F.HOLD_R));
        const xf=m.xf.slice(), target=active?pos:{x:xf[0],y:xf[1],z:xf[2]};
        // Keep the visible pelvis continuous when entering or leaving a grab.
        if(active!==predicting){
          glide.clear();
          if(lastDraw)glide.add(lastDraw,target);
          predicting=active;
        }
        glide.fade(elapsed);
        const dx=target.x+glide.x-xf[0],dy=target.y+glide.y-xf[1],dz=target.z+glide.z-xf[2];
        const weight=Math.min(1,1.25/(Math.hypot(dx,dy,dz)||1));
        for(let j=0;j<xf.length;j+=7){xf[j]+=dx*weight;xf[j+1]+=dy*weight;xf[j+2]+=dz*weight;}
        lastDraw={x:xf[0],y:xf[1],z:xf[2]};
        const men=new Map(f.men);men.set(id,{...m,xf});
        return {...f,men};
      }
    };
  }

  // ---------- small effects ----------
  // One shared pool of tumbling chips: stuffing, sparks, splinters and confetti.
  const CHIPS = 260;
  function chips() {
    if (bits) return bits;
    const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), CHIPS);
    mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const zero = new T.Matrix4().makeScale(0, 0, 0), white = new T.Color(1, 1, 1);
    for (let i = 0; i < CHIPS; i++) { mesh.setMatrixAt(i, zero); mesh.setColorAt(i, white); }
    E.scene.add(mesh);
    return (bits = { mesh, i: 0, live: Array.from({ length: CHIPS }, () => null) });
  }
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color(), UP = new T.Vector3(0, 1, 0);
  function burst(p, colors, n, speed, size, o) {
    const P = chips(); o = o || {};
    if (E.mobile) n = Math.ceil(n / 2);
    for (let k = 0; k < n; k++) {
      const i = P.i; P.i = (i + 1) % CHIPS;
      const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), v = speed * (.4 + Math.random() * .8);
      P.live[i] = { x: p[0], y: p[1], z: p[2], vx: Math.cos(a) * r * v, vy: u * v * .7 + (o.up === undefined ? speed * .5 : o.up), vz: Math.sin(a) * r * v, r: Math.random() * 6, w: (Math.random() - .5) * 16, s: size * (.6 + Math.random() * .8), flat: o.flat ? .25 : 1, t: 0, life: (o.life || .9) * (.7 + Math.random() * .6), g: o.g === undefined ? 9 : o.g };
      if (o.spark) {
        const spark=P.live[i]; spark.spark=true;
        spark.vx+=o.dir[0]*speed; spark.vy+=o.dir[1]*speed; spark.vz+=o.dir[2]*speed;
      }
      P.mesh.setColorAt(i, _c.set(colors[Math.floor(Math.random() * colors.length)]));
    }
    P.mesh.instanceColor.needsUpdate = true;
  }
  // Ink burst, warm centre and tapered radial marks. Each strike reuses one
  // billboard from a small pool. Depth testing keeps impacts behind cover.
  const flashes = [];
  const flashPaint = new T.MeshBasicMaterial({vertexColors:true, side:T.DoubleSide, depthWrite:false});
  function contact(p, strength, dir) {
    let f=flashes.find(m=>!m.visible);
    if(!f && flashes.length<8) {
      const vertices=[], colors=[];
      for(const [scale,color,z] of [[1,0x29172c,0],[.85,0xff9421,.008],[.6,0xfff8d3,.016]]) {
        for(let i=0;i<13;i++) {
          const a=i*Math.PI*2/13, radius=scale*(i%2 ? .69 : 1);
          for(const [r,t] of [[scale*.23,a-.25],[radius,a+.11],[scale*.23,a+.25]]) {
            vertices.push(r*Math.cos(t),r*Math.sin(t),z);
            colors.push(...new T.Color(color).toArray());
          }
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      f=new T.Mesh(geo,flashPaint);
      root.add(f); flashes.push(f);
    }
    if(f) {
      f.position.fromArray(p);
      f.position.addScaledVector(_v.copy(E.camera.position).sub(f.position).normalize(),.18);
      f.visible=true; f.userData.age=0; f.userData.radius=.24+strength*.34;
      f.userData.angle=Math.random()*Math.PI;
    }
    burst(p,[0xff802d,0xffdf54,0xfffcef],8+Math.round(12*strength),3+strength*3,.046,
      {life:.28,g:6,spark:true,dir});
  }
  function drawChips(dt) {
    for(const m of flashes) if(m.visible) {
      const t=(m.userData.age+=dt)/.18;
      m.visible=t<1;
      m.quaternion.copy(E.camera.quaternion);
      m.rotateZ(m.userData.angle+t*.24);
      m.scale.setScalar(m.userData.radius*Math.max(0,1-t*t));
    }
    if (!bits) return;
    let any = false;
    bits.live.forEach((c, i) => {
      if (!c) return;
      any = true; c.t += dt;
      if (c.t >= c.life) { bits.live[i] = null; bits.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; }
      c.vy -= c.g * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.w * dt;
      const s = c.s * Math.min(1, (1 - c.t / c.life) * 2.5);
      if (c.spark) {
        _q.setFromUnitVectors(UP,_v.set(c.vx,c.vy,c.vz).normalize());
        bits.mesh.setMatrixAt(i,_m.compose(_v.set(c.x,c.y,c.z),_q,_s.set(s*.43,s*4.3,s*.43)));
        return;
      }
      bits.mesh.setMatrixAt(i, _m.compose(_v.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(c.r, c.r * .7, c.r * 1.3)), _s.set(s, s * c.flat, s)));
    });
    if (any) bits.mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- moving scenery ----------
  const box = (g, w, h, d, color, x, y, z, tex) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), tex ? E.texMat(color, tex) : E.mat(color)); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const rod = (g, r, color) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 7), E.mat(color)); m.castShadow = true; g.add(m); return m; };
  function between(m, a, b) { _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _v.length() || .001; m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(UP, _v.divideScalar(L)); }
  function crateMesh() {
    const g = new T.Group(), s = .64; box(g, s - .05, s - .05, s - .05, 0xc58b4e, 0, 0, 0, 'wood');
    const C = new B.Clay(), e = s / 2 - .03;
    for (const a of [-1, 1]) for (const b of [-1, 1]) C.box(.07, s, .07, 0x8a5a30, a * e, 0, b * e).box(s, .07, .07, 0x8a5a30, 0, a * e, b * e).box(.07, .07, s, 0x8a5a30, a * e, b * e, 0);
    for (const a of [-1, 1]) C.box(.06, s * 1.15, .03, 0x9c6a3a, 0, 0, a * (e + .015), 0, 0, .785);
    g.add(C.mesh()); return g;
  }
  function lamp(g, x, y, z) { const m = new T.Mesh(new T.SphereGeometry(.09, 10, 7), new T.MeshBasicMaterial({ color: 0x5a1c18 })); m.position.set(x, y, z); g.add(m); return m; }
  const blink = (m, on, t) => m.material.color.setHex(on ? (Math.sin(t * 16) > 0 ? 0xff3b2a : 0x7a1a14) : 0x58302a);

  const SCENES = {
    gondola(g, a) {
      const G = a.GON, YEL = 0xf2b33d, pods = [0, 1].map(i => {
        const p = new T.Group(), out = i ? 1 : -1; g.add(p);
        box(p, G.hx * 2, G.th * 2, G.hz * 2, i ? 0x3f8fa3 : 0xc8553d, 0, 0, 0, 'metal'); box(p, G.hx * 2 + .06, .07, G.hz * 2 + .06, 0x2c3440, 0, -G.th - .02, 0);
        for (let k = -4; k <= 4; k++) box(p, .05, .012, G.hz * 2 - .2, 0x20303a, k * .58, G.th + .004, 0);
        const rail = (x, z, w, d) => { box(p, w, .07, d, YEL, x, G.th + G.rail - .035, z); box(p, w, .05, d * .8, YEL, x, G.th + G.rail * .5, z); };
        rail(-1.65, G.hz - .05, 1.9, .1); rail(1.65, G.hz - .05, 1.9, .1); rail(out * (G.hx - .05), 0, .1, G.hz * 2);
        for (const x of [-2.55, -1.6, -.72, .72, 1.6, 2.55]) box(p, .08, G.rail, .08, 0x2c3440, x, G.th + G.rail / 2, G.hz - .05);
        // a winch box at each end, a bucket and a mop
        for (const s of [-1, 1]) box(p, .42, .22, .34, 0x2c3440, s * (G.hx - .3), -G.th - .16, 0);
        const C = new B.Clay().tube(.13, .1, .2, i ? 0xffd45a : 0x5ad0e8, out * 2.25, G.th + .1, -.95).box(.04, .75, .04, 0xd9b27a, out * 2.32, G.th + .4, -1.1, .2, 0, .2); p.add(C.mesh());
        return p;
      });
      const cables = [], lamps = [], stubs = [];
      for (let i = 0; i < 8; i++) { cables.push(rod(g, .028, 0x20242c)); const s = rod(g, .028, 0x20242c); s.visible = false; stubs.push(s); const [lx, lz] = a.corner(i & 3); lamps.push(lamp(pods[i >> 2], lx, G.th + .5, lz)); box(pods[i >> 2], .07, .45, .07, 0x2c3440, lx, G.th + .22, lz); }
      const cut = [];
      return { pods, update(f, T0, seed, t) {
        const plan = a.plan(T0, seed);
        for (const i of [0, 1]) { const b = f.loose.get(i) || [i, (i ? 1 : -1) * G.x, -G.th, 0, 0, 0, 0, 1]; { pods[i].position.set(b[1], b[2], b[3]); pods[i].quaternion.set(b[4], b[5], b[6], b[7]); } pods[i].updateMatrixWorld(true); }
        for (let i = 0; i < 8; i++) {
          const [lx, lz] = a.corner(i & 3), top = [(i >> 2 ? 1 : -1) * G.x + lx, G.top, lz], on = f.A < plan.cut[i], soon = on && f.A > plan.cut[i] - B.WARN;
          cables[i].visible = on;
          if (on) { _v.set(lx, G.th, lz).applyMatrix4(pods[i >> 2].matrixWorld); const e = [_v.x, _v.y, _v.z]; if (soon) { e[0] += Math.sin(t * 60 + i) * .012; } between(cables[i], top, e); cut[i] = 0; }
          stubs[i].visible = !on;
          if (!on) { cut[i] = f.A - plan.cut[i]; const w = Math.exp(-cut[i] * .8) * Math.sin(cut[i] * 5) * 1.1, L = 3.2; between(stubs[i], top, [top[0] + Math.sin(w) * L, top[1] - Math.cos(w) * L, top[2] + Math.sin(w * .7) * L * .4]); }
          blink(lamps[i], soon, t);
        }
      } };
    },
    grinder(g, a) {
      const G = a.GRI, len = G.bx2 - G.bx1, mid = (G.bx1 + G.bx2) / 2;
      box(g, len, .5, G.bz * 2, 0x2e363c, mid, -.262, 0);
      const PITCH = .47, n = Math.floor(len / PITCH), slats = new T.InstancedMesh(new T.BoxGeometry(.1, .022, G.bz * 2 - .24), E.mat(0x59666e), n);
      slats.frustumCulled = false; slats.receiveShadow = true; g.add(slats);
      const arrows = new T.InstancedMesh(new T.ConeGeometry(.2, .34, 3).rotateZ(Math.PI / 2).scale(1, .04, 1), E.mat(0xf2b632), 5); arrows.frustumCulled = false; g.add(arrows);
      for (const q of [-1, 1]) box(g, len, .06, .12, 0xf2b632, mid, .0, q * (G.bz - .06));
      const decks = [-1, 1].map(q => { const d = new T.Group(); g.add(d); box(d, len, .4, G.dz - G.bz, 0x7d8f95, mid, 0, 0, 'metal'); const w = (G.dz - G.bz) / 2; for (let x = G.bx1 + .3; x < G.bx2 - .2; x += .6) box(d, .3, .014, .16, 0xf2b632, x, .2, -q * (w - .1)); for (let x = G.bx1 + 1; x < G.bx2; x += 1.8) box(d, .03, .01, w * 2 - .4, 0x55666c, x, .2, 0); return d; });
      const lamps = [-1, 1].map(q => [-4, 0, 4].map(x => lamp(g, x + 1, 1.75, q * (G.dz - .1))));
      const C = i => { const c = new B.Clay(); c.tube(G.r - .1, G.r - .1, G.bz * 2 + .2, 0x8e3b2e, 0, 0, 0, Math.PI / 2); for (let k = 0; k < 9; k++) for (let r = 0; r < 7; r++) { const an = (r + (k % 2) * .5 + i * .25) / 7 * 6.283; c.add(new T.ConeGeometry(.085, .24, 4), 0xd8dfe3, Math.cos(an) * (G.r - .02), Math.sin(an) * (G.r - .02), (k - 4) * .47, 0, 0, an - Math.PI / 2); } for (const s of [-1, 1]) c.tube(.2, .2, .14, 0x39454d, 0, 0, s * (G.bz + .16), Math.PI / 2); const m = c.mesh(); m.position.set(G.roll[i], G.ry, 0); g.add(m); return m; };
      const rolls = [C(0), C(1)], paint = (text, color, w, y, big) => { const l = E.label(text, color, big), m = new T.Mesh(new T.PlaneGeometry(w, w / 4), new T.MeshBasicMaterial({ map: l.material.map, transparent: true, depthWrite: false })); m.userData.map = l.material.map; m.rotation.y = Math.PI / 2; m.position.set(G.wall + .13, y, 0); g.add(m); };
      paint('GRISTLE & SONS', '#ffe9c4', 4.7, 3.4, true); paint('mind the gap', '#ffb199', 2.6, 2.6);
      let roll = 0, turn = 0, was = 0;
      return { update(f, T0, seed, t, dt) {
        const plan = a.plan(T0, seed), v = a.beltSpeed(f.A, T0);
        dt = clamp(f.t - was, 0, .1); was = f.t;
        roll = (roll + v * dt) % PITCH; turn += dt * 5;
        for (let i = 0; i < n; i++) slats.setMatrixAt(i, _m.makeTranslation(G.bx2 - i * PITCH - roll, 0, 0));
        slats.instanceMatrix.needsUpdate = true;
        g.userData.arrow = ((g.userData.arrow || 0) + v * dt) % 2.8;
        for (let i = 0; i < 5; i++) { const x = G.bx2 - .4 - i * 2.8 - g.userData.arrow; arrows.setMatrixAt(i, x < G.bx1 + .2 ? _m.makeScale(0, 0, 0) : _m.makeTranslation(x, .012, 0)); }
        arrows.instanceMatrix.needsUpdate = true;
        decks.forEach((d, i) => { const q = i ? 1 : -1, soon = f.A > plan.deck[i] - B.WARN && f.A < plan.deck[i] + 5; d.position.set(0, G.deck - .2 + (soon && f.A < plan.deck[i] ? Math.sin(t * 50) * .008 : 0), q * ((G.bz + G.dz) / 2 + a.deckOut(f.A, plan.deck[i]))); d.visible = a.deckOut(f.A, plan.deck[i]) < G.dz - G.bz; lamps[i].forEach(l => blink(l, soon, t)); });
        rolls[0].rotation.z = turn; rolls[1].rotation.z = -turn;
      } };
    },
    ring(g, a) {
      const R = a.RING, tiles = [], ropes = [], MAT = [0xf3eee2, 0xe2d9c8];
      for (let i = 0; i < R.n * R.n; i++) {
        const [x, z] = a.tileAt(i), t = new T.Group(); g.add(t); t.position.set(x, -R.th, z);
        const edge = Math.max(Math.abs(x), Math.abs(z)) > 3, col = i % R.n, row = Math.floor(i / R.n);
        t.userData.top = box(t, R.s - .02, R.th * 2, R.s - .02, edge ? 0xd8374b : (col + row) % 2 ? MAT[0] : MAT[1]); t.userData.color = t.userData.top.material;
        box(t, R.s - .1, .1, R.s - .1, 0x3b3263, 0, -R.th - .05, 0);
        tiles.push(t);
      }
      const hot = E.mat(0xff7a3c);
      const posts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z], i) => { const p = new T.Group(); g.add(p); const m = new T.Mesh(new T.CylinderGeometry(.09, .11, 1.12, 10), E.mat(0x2b2450)); m.position.y = .56; m.castShadow = true; p.add(m); for (const y of R.ropes) { const c = new T.Mesh(new T.BoxGeometry(.24, .17, .24), E.mat(i % 2 ? 0x4fc3e8 : 0xff4f7b)); c.position.y = y; p.add(c); } const cap = new T.Mesh(new T.SphereGeometry(.12, 10, 8), E.mat(0xffc534)); cap.position.y = 1.16; p.add(cap); p.position.set(x * R.post, 0, z * R.post); p.userData.out = [x, z]; return p; });
      for (const [k, y] of R.ropes.entries()) for (let s = 0; s < 4; s++) { const r = rod(g, .042, k ? 0xffffff : 0xff4f7b); r.userData = { s, y }; ropes.push(r); }
      const mark = new T.Mesh(new T.RingGeometry(.28, .42, 24), new T.MeshBasicMaterial({ color: 0xff4b3e, transparent: true, opacity: .85, depthWrite: false })); mark.rotation.x = -Math.PI / 2; g.add(mark);
      return { update(f, T0, seed, t) {
        const plan = a.plan(T0, seed), gone = f.A - plan.ropes;
        tiles.forEach((m, i) => {
          const at = plan.drop[i], d = a.fell(f.A, at), soon = at && f.A > at - B.WARN && !d, [x, z] = a.tileAt(i), k = soon ? clamp((f.A - at + B.WARN) / B.WARN, 0, 1) * .03 : 0;
          m.visible = d < 16; m.position.set(x + Math.sin(t * 47 + i) * k, -R.th - d, z + Math.cos(t * 53 + i) * k); m.rotation.set(d * .03 * (i % 3 - 1), 0, d * .03 * (i % 2 ? 1 : -1));
          m.userData.top.material = d || (soon && Math.sin(t * 14) > -.2) ? hot : m.userData.color;
        });
        for (const p of posts) { const [x, z] = p.userData.out; p.visible = gone < 3; const g2 = Math.max(0, gone); p.position.set(x * (R.post + g2 * 2.2), -g2 * g2 * 5, z * (R.post + g2 * 2.2)); p.rotation.set(z * g2 * 1.6, 0, -x * g2 * 1.6); }
        for (const r of ropes) {
          const { s, y } = r.userData, q = s < 2 ? -1 : 1, p = R.post; r.visible = gone < 1.6;
          const g2 = Math.max(0, gone), dip = g2 * g2 * 6, o = p + g2 * 1.5, w = gone < 0 && gone > -B.WARN ? Math.sin(t * 60 + s) * .02 : 0;
          between(r, s % 2 ? [q * o, y - dip + w, -p] : [-p, y - dip + w, q * o], s % 2 ? [q * o, y - dip * .6 + w, p] : [p, y - dip * .6 + w, q * o]);
        }
        const c = plan.crates.find(c => c.at > f.A && c.at < f.A + 1.6) || plan.crates.find(c => f.A - c.at >= 0 && f.A - c.at < 1.1);
        mark.visible = !!c && !a.fell(f.A, plan.drop[Math.floor(c.z / R.s + R.n / 2) * R.n + Math.floor(c.x / R.s + R.n / 2)]); if (c) { mark.position.set(c.x, .02, c.z); mark.scale.setScalar(1 + .25 * Math.sin(t * 12)); }
      } };
    },
  };

  // ---------- setting up and clearing ----------
  function open(map) {
    close();
    if (!style) { style = document.createElement('style'); style.textContent = css; document.head.appendChild(style); }
    key = map; root = new T.Group(); E.scene.add(root);
    scenery = (SCENES[map] || B.SCENES[map])(root, B.ARENAS[map], { box });
    scenery.crates = new Map();
    // the shared view draws fighters from a stand-in world, and takes real models if any are ever added
    view = new B.View(root, { boxes: [], fighters: [] }, { poll: false, watch: online });
    lead=null; snaps = []; history = []; lastWb = null; offset = null; playback=-Infinity; heard = -1; shown = live = null; replay = null; lastOut = null; cam = null; gap = .05; late = 0; delay = .025; arms.l = arms.r = 0;
  }
  function close() {
    lead=null;
    if (!root) return;
    for (const t of tags.values()) { root.remove(t); E.disposeLabel(t); }
    tags.clear(); steps.clear();
    if (view) view.watcher.stop();
    E.scene.remove(root);
    root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.userData.map) { o.userData.map.dispose(); o.material.dispose(); } });
    flashes.length=0;
    root = view = scenery = null; key = '';
    if (bits) bits.live.forEach((c, i) => { if (c) { bits.live[i] = null; bits.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); bits.mesh.instanceMatrix.needsUpdate = true; } });
    hideCine();
    if (count) { count.remove(); count = null; }
  }
  // added models and sounds are only looked for on a normal web page
  const online = !window.claude && /^https?:$/.test(location.protocol);
  let audioOn = false;
  function audio() { if (audioOn || !LM.sfx.define) return; audioOn = true; B.audio.init({ poll: false, probe: online }); }

  // ---------- sounds ----------
  function playSounds(list) {
    if (!Array.isArray(list)) return;
    const top = list.reduce((m, s) => Math.max(m, s[0] | 0), 0);
    if (heard < 0 || top < heard - 200) { heard = top; return; }
    for (const [n, i, x, y, z, v, dx=0, dy=0, dz=0] of list) {
      if (!(n > heard) || !X.SOUNDS[i] || ![x, y, z, v].every(Number.isFinite)) continue;
      const id = X.SOUNDS[i], p = [x, y, z];
      B.audio.play({ id, x, y, z, v }, id + Math.round(x * 2) + ',' + Math.round(z * 2));
      if (id === 'brawl_hit_heavy' || id === 'brawl_hit_light') {
        contact(p,v,[dx,dy,dz].every(Number.isFinite)?[dx,dy,dz]:[0,0,0]);
        if(id==='brawl_hit_heavy') shakeNear(p,.34);
      }
      else if (id === 'brawl_grab_attach') burst(p,[0x70ffe2,0xffffff],5,1.3,.032,{life:.19,g:2});
      else if (id === 'brawl_ko_bell') burst(p,[0xffcb42,0xfffa91,0xfffefd],19,2.7,.074,{life:.58,up:2.8,g:7,flat:true});
      else if (id === 'brawl_headbutt_crack') { burst(p, [0xffd23f, 0xffffff], 11, 3.8, .08, { life: .45, g: 2 }); shakeNear(p, .4); }
      else if (id === 'brawl_cable_snap') { burst(p, [0xffd45a, 0xffffff, 0xff8a3c], 22, 6, .06, { life: .6 }); shakeNear(p, .7); }
      else if (id === 'brawl_grinder_loop') { burst(p, [0xc58b4e, 0x8a5a30, 0xe0b070], 26, 5, .13, { life: 1 }); }
      else if (id === 'brawl_body_thud' && v > .55) burst([x, y - .2, z], [0xe9e2d4], 5, 1.6, .06, { life: .4, g: 1 });
    }
    heard = Math.max(heard, top);
  }
  let G = null;
  const IDLE = { A: 0, t: 0, men: new Map(), loose: new Map() };
  function shakeNear(p, k) { if (!G) return; const d = E.camera.position.distanceTo(_v.set(p[0], p[1], p[2])); if (d < 11) G.shake = Math.max(G.shake || 0, k * (1 - d / 11)); }

  // ---------- one drawn frame ----------
  // c: { G, s, id, dt, host, hs, rem, inPlay, color(cl), name(id), sound(name, pos, vol) }
  function frame(c) {
    G = c.G;
    const s = c.s;
    if (!s || s.mode !== 'brawl' || !B.ARENAS[s.map]) { if (root) close(); return; }
    X.prepare(); audio();
    if (key !== s.map) open(s.map);
    if (!c.inPlay) {   // the lobby shows the arena before anything has broken
      if (shown !== IDLE || !root.userData.idle) { for (const q of [...view.fv.keys()]) { q.s.alive = false; } for (const t of tags.values()) t.visible = false; view.update(1, 0); root.userData.idle = true; }
      lead=null; shown = IDLE; live = null; replay = null; G.brawlRd = -1; G.machines = [];
      hideCine();
      scenery.update(IDLE, 90, 1, performance.now() / 1000, c.dt); drawCrates(IDLE); countdown(c);
      return;
    }
    root.userData.idle = false;
    if (G.brawlRd !== s.rd) { G.brawlRd = s.rd; snaps = []; history = []; offset = null; playback=-Infinity; replay = null; lastOut = null; cam = null; shown = live = null; hideCine(); }
    const now = performance.now() / 1000;
    const W = c.host ? X.pump(c.hs, c.dt) : null;
    if(c.host || s.ph!=='play' || lead?.round!==s.rd || lead?.map!==key) lead=null;
    if(!lead && !c.host && s.ph==='play') lead={...runner(),round:s.rd,map:key};
    if (s.wb && s.wb !== lastWb && Array.isArray(s.wb)) {
      lastWb = s.wb;
      const f = decode(s.wb), prev = snaps[snaps.length - 1];
      if (prev && f.t < prev.t - 1) { lead=null; snaps = []; history = []; offset = null; playback=-Infinity; }
      if (!prev || f.t > prev.t || !snaps.length) { snaps.push(f); history.push(f); }
      while (snaps.length > 40) snaps.shift();
      while (history.length && history[0].t < f.t - KEEP) history.shift();
      const o = f.t - now;
      if (prev && f.t > prev.t) gap += (Math.min(.25, f.t - prev.t) - gap) * .08;
      late = Math.max(late * Math.pow(.88, prev && f.t > prev.t ? Math.min(.25, f.t - prev.t) * 30 : 1), offset === null ? 0 : Math.min(.15, offset - o));   // fades by the second, whatever the snapshot rate
      delay += (clamp(gap * .4 + late * .55, .016, .065) - delay) * .08;
      offset = offset === null || Math.abs(o - offset) > .4 ? o : offset + (o - offset) * (o > offset ? .3 : .06);
      lead?.sync(f,c.id,s.wb[5]?.[c.id],now);
      playSounds(s.wb[4]);
    }
    // Use a small jitter buffer and bounded movement between updates.
    live = W && W.sim ? hostFrame(W) : ahead(livePose(now + (offset || 0) - delay), c.id);
    if(lead && !replay) live=lead.draw(live,c.id,now,c.dt);
    shown = live;
    if (replay) {
      const k = now - replay.t0;
      if (k > 0) {
        const t = replay.from + k * SLOW;
        if (t < replay.to) shown = at(replay.frames, t) || live;
        else { replay = null; cam = null; hideCine(); }
        if (replay && !replay.on) { replay.on = true; cam = null; showCine(c); }
      }
    }
    if (!shown) return;
    drawMen(c, shown);
    scenery.update(shown, s.cfg.brawl.time, s.ws | 0, now, c.dt);
    drawCrates(shown);
    footsteps(c.dt);
    drawChips(c.dt);
    countdown(c);
    machines(c);
  }
  function drawMen(c, f) {
    for (const id of new Set([...f.men.keys(), ...[...view.fv.keys()].map(q => q.id)])) {
      let q = [...view.fv.keys()].find(k => k.id === id);
      const m = f.men.get(id), pl = c.s.pl[id];
      if (!q && m) { const cl = ((pl ? pl.cl : 0) | 0) % 10; q = { id, costume: cl, color: '#' + c.color(cl).toString(16).padStart(6, '0'), xf: new Float32Array(N), xfPrev: new Float32Array(N), s: { alive: true, ko: 0 } }; view.addFighter(q); }
      if (!q) continue;
      q.s.alive = !!m;
      if (m) { q.xf = q.xfPrev = m.xf; q.s.flags = m.flags; q.s.ko = m.flags & F.KO ? 1 : 0; }
      let t = tags.get(id);
      if (!t && pl) { t = E.label(c.name(id), '#' + c.color((pl.cl | 0) % 10).toString(16).padStart(6, '0')); t.scale.set(1.2, .3, 1); root.add(t); tags.set(id, t); }
      if (t) { t.visible = !!m && (id !== c.id || !!replay); if (m) t.position.set(m.xf[14], m.xf[15] + .72, m.xf[16]); }
    }
    view.update(1, performance.now() / 1000);
  }
  function drawCrates(f) {
    for (const [id, b] of f.loose) {
      if (id < 10) continue;
      let m = scenery.crates.get(id);
      if (!m) { m = crateMesh(); root.add(m); scenery.crates.set(id, m); }
      m.visible = true; m.position.set(b[1], b[2], b[3]); m.quaternion.set(b[4], b[5], b[6], b[7]);
    }
    for (const [id, m] of scenery.crates) if (!f.loose.has(id)) { root.remove(m); scenery.crates.delete(id); }
  }
  // Waddling feet, made here from how far everyone has walked over the ground they stand on.
  function footsteps(dt) {
    for (const [id, m] of shown.men) {
      const x = m.xf, st = steps.get(id) || { x: x[0], z: x[2], d: 0 };
      const belt = key === 'grinder' && Math.abs(x[2]) < 2.1 ? B.ARENAS.grinder.beltSpeed(shown.A, (G.st && G.st.cfg.brawl.time) || 90) * dt : 0;
      if (!(m.flags & (F.AIR | F.KO))) st.d += Math.min(.3, Math.hypot(x[0] - st.x + belt, x[2] - st.z));
      st.x = x[0]; st.z = x[2];
      if (st.d > .55) { st.d = 0; B.audio.play({ id: 'brawl_footstep_squish', x: x[0], y: x[1] - .6, z: x[2], v: .5 }, 'bf' + id); }
      steps.set(id, st);
    }
  }
  function machines(c) {
    G.machines = key === 'grinder' ? [{ key: 'grinder', name: 'brawl_rollers', pos: [-7.7, 0, 0], rate: .85 + .4 * clamp(shown.A / c.s.cfg.brawl.time, 0, 1) }] : [];
  }
  function countdown(c) {
    const s = c.s, n = s.ph === 'pre' ? Math.ceil(c.rem) : 0, text = s.ph === 'pre' && B.engine.R && n > 0 && n <= 3 ? String(n) : '';
    if (text === countWas) return;
    countWas = text;
    if (!text) { if (count) { count.remove(); count = null; } return; }
    if (!count) { count = document.createElement('div'); count.id = 'brawl-count'; document.body.appendChild(count); }
    count.textContent = text; LM.sfx.play('ui_tick', 1);
  }

  // ---------- the replay ----------
  function showCine(c) {
    if (!cine) { cine = document.createElement('div'); cine.id = 'brawl-cine'; cine.innerHTML = '<i>Replay</i><b></b>'; document.body.appendChild(cine); }
    cine.querySelector('b').textContent = replay.text(c); cine.classList.add('on'); document.body.classList.add('brawl-replay');
  }
  function hideCine() { if (cine) cine.classList.remove('on'); document.body.classList.remove('brawl-replay'); }
  const VERB = { grind: 'fed', fall: 'threw' };
  function roundOver() {
    if (!lastOut || G.reduce || !history.length) return;
    // a fall is only counted far below, so stop before that and start before the shove
    const end = lastOut.t - (lastOut.how === 'fall' ? .55 : -.1), from = Math.max(history[0].t, end - (lastOut.how === 'fall' ? 2.5 : 2.1));
    if (end - from < 1) return;
    const o = lastOut;
    replay = { t0: performance.now() / 1000 + .9, from, to: end, frames: history.slice(), vic: o.vic, by: o.by, side: Math.random() < .5 ? 1 : -1,
      text: c => o.by ? c.name(o.by) + ' ' + (VERB[o.how] || 'threw') + ' ' + c.name(o.vic) + (o.how === 'grind' ? ' to the grinder' : ' out') : c.name(o.vic) + (o.how === 'grind' ? ' met the grinder' : ' fell') };
  }

  // ---------- camera ----------
  const _t = new T.Vector3(), _d = new T.Vector3(), _p = new T.Vector3();
  function room(from, dir, want) {
    const W = E.world(), hit = W && E.ray(from, dir, want + .3, W.solid);
    return hit ? Math.max(.8, hit.distance - .3) : want;
  }
  // Behind your fighter, or whoever you are watching. shake: [x, y, roll]
  function camera(c, shake) {
    const cm = E.camera, m = c.G.me, dt = c.dt;
    if (Math.abs(cm.fov - 62) > .05) { cm.fov = 62; cm.updateProjectionMatrix(); }
    if (c.wheel) dist = clamp(dist + c.wheel * .5, 2.6, 7.5);
    if (!shown) { cm.position.set(0, 7, 10); cm.lookAt(0, 0, 0); return; }
    if (replay && replay.on) {
      const v = shown.men.get(replay.vic) || shown.men.get(replay.by);
      if (v) {
        _t.set(v.xf[7], v.xf[8], v.xf[9]);
        if (!cam) { const a = key === 'gondola' ? .55 * replay.side : key === 'grinder' ? 1.35 * replay.side + Math.PI / 2 : Math.atan2(_t.x, _t.z) + .5 * replay.side; cam = { x: _t.x, y: _t.y, z: _t.z, a }; }
        const k = 1 - Math.exp(-dt * 7); cam.x += (_t.x - cam.x) * k; cam.y += (Math.max(_t.y, -5) - cam.y) * k; cam.z += (_t.z - cam.z) * k; cam.a += dt * .12 * replay.side;
        _t.set(cam.x, cam.y + .2, cam.z); _d.set(Math.sin(cam.a), .34, Math.cos(cam.a)).normalize();
        cm.position.copy(_t).addScaledVector(_d, room(_t, _d, 3.7)); cm.lookAt(_t);
      }
      return;
    }
    const mine = shown.men.get(c.id), win = c.s.ph === 'end' ? String(c.s.win).slice(2) : '';
    let id = mine ? c.id : c.G.specId;
    if (!mine) {
      const list = [...shown.men.keys()];
      let i = list.indexOf(id), step = c.next ? 1 : c.prev ? -1 : 0;
      if (step && list.length) i = (Math.max(0, i) + step + list.length) % list.length;
      if (i < 0) i = 0;
      id = list[i] || '';
      c.G.specId = id;
    }
    if (win && shown.men.has(win)) id = win;
    const f = shown.men.get(id);
    if (f) { m.x = f.xf[0]; m.y = f.xf[1] - .6; m.z = f.xf[2]; _t.set(f.xf[7], f.xf[8] + .42, f.xf[9]); if (_t.y > -3 && f.flags & (F.HOLD_L | F.HOLD_R | F.CLIMB)) _t.y = Math.max(_t.y, .75); } else if (cam) _t.set(cam.x, cam.y, cam.z); else _t.set(0, 1, 0);
    if (win && f) m.yaw += dt * .5;
    if (!cam) cam = { x: _t.x, y: _t.y, z: _t.z, d: dist };
    const k = 1 - Math.exp(-dt * 13); cam.x += (_t.x - cam.x) * k; cam.y += (Math.max(_t.y, -3) - cam.y) * k; cam.z += (_t.z - cam.z) * k;
    const yaw = m.yaw + shake[0], pitch = clamp(m.pitch, -1.3, .75) + shake[1], cp = Math.cos(pitch);
    _t.set(cam.x, cam.y, cam.z); _d.set(Math.sin(yaw) * cp, -Math.sin(pitch), Math.cos(yaw) * cp);
    const want = dist * (c.touch ? 1.12 : 1) * (f && c.s.ph !== 'end' ? 1 : 1.15), d = room(_t, _d, want);
    cam.d = d < cam.d ? d : (cam.d || want) + (d - (cam.d || want)) * (1 - Math.exp(-dt * 5));
    cm.position.copy(_t).addScaledVector(_d, cam.d);
    cm.position.y += .75 * Math.max(0, 1 - cam.d / want);   // a wall behind you: look over your shoulder instead
    if (cam.y > .2) cm.position.y = Math.max(cm.position.y, .45);
    cm.rotation.set(pitch, yaw, shake[2], 'YXZ');
  }

  // ---------- your controls ----------
  // Turns keys, mouse and touch into the same input a bot makes. Returns the packed form for the host.
  function control(c) {
    const { IN, m, dt } = c, keys = IN.keys, sy = Math.sin(m.yaw), cy = Math.cos(m.yaw);
    let x = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + IN.jx, z = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - IN.jy;
    const L = Math.hypot(x, z); if (L > 1) { x /= L; z /= L; }
    const i = B.blankInput();
    i.mx = cy * x - sy * z; i.mz = -sy * x - cy * z; i.yaw = m.yaw + Math.PI; i.pitch = clamp(m.pitch * 1.1 + .34, -1.25, 1.3);
    const edge = [0, 0, 0, 0, 0];
    if (IN.touch) {   // three arm buttons: both, left and right. Dragging on them turns the aim, which swings.
      if (IN.edge.a) edge[0] = edge[1] = 1;
      i.gl = IN.fire || IN.crouch ? 1 : 0; i.gr = IN.fire || IN.run ? 1 : 0;
      i.jump = IN.jhold ? 1 : 0; if (IN.edge.j) edge[2] = 1; if (IN.edge.b) edge[3] = 1;
      if (IN.edge.c) { edge[2] = 1; touch.kick = .5; }
      if (touch.kick > 0) { touch.kick -= dt; if (touch.kick < .32) i.kick = 1; }
    } else {
      i.gl = IN.fire ? 1 : 0; i.gr = IN.alt ? 1 : 0; i.jump = keys.Space ? 1 : 0; i.head = keys.KeyE || keys.KeyF ? 1 : 0; i.kick = keys.ShiftLeft || keys.ShiftRight ? 1 : 0;
      if (IN.edge.a && !IN.edge.e) edge[0] = 1; if (IN.edge.alt) edge[1] = 1; if (IN.edge.j) edge[2] = 1; if (IN.edge.e || (IN.edge.b && !IN.edge.alt)) edge[3] = 1;
    }
    let changed = false;
    X.BUTTONS.forEach((k, b) => { const on = i[k] ? 1 : 0; if (edge[b] || (on && !held[b])) { counts[b] = (counts[b] + 1) & 7; changed = true; } if (on !== held[b]) changed = true; held[b] = on; });
    const a = X.packInput(i, counts), k = 1 - Math.exp(-dt * 13);
    arms.sw.update(i.yaw, i.pitch, Math.max(.001, dt), !!(i.gl || i.gr));
    arms.yaw = i.yaw; arms.pitch = i.pitch; arms.l += (i.gl - arms.l) * k; arms.r += (i.gr - arms.r) * k;
    // a swing is a moving aim, so with a hand out it is sent about 30 times a second rather than 20
    const now = performance.now(), aim = !!(i.gl || i.gr) && now - sent > 30 && !!last && (last[3] !== a[3] || last[4] !== a[4]);
    if(lead){
      lead.input(a,now/1000);
      if(!last || (last[1]===0 && last[2]===0)!==(a[1]===0 && a[2]===0) ||
          Math.hypot(a[1]-last[1],a[2]-last[2])>45) changed=true;
    }
    if (changed || aim) sent = now;
    last = a;
    return { a, changed, aim };
  }

  // ---------- words ----------
  const wins = (n, of) => `<span class="wins">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  Object.assign(X, {
    frame, camera, control, close,
    // everything let go, for when the page loses focus
    rest() { held.fill(0); touch.kick = 0; arms.l = arms.r = 0; last = last ? [0, 0, 0, last[3], last[4], last[5]] : X.packInput(B.blankInput(), counts); return lead?lead.input(last,performance.now()/1000):last; },
    replaying: () => !!(replay && replay.on),
    watching: id => !!(shown && shown.men.has(id)),
    // events from the host. Returns true when handled here.
    event(e, c) {
      const k = e[1], s = c.s;
      if (k === 'wk') {
        const [, , who, by] = e, m = shown && shown.men.get(who);
        c.feed(by && by !== who ? c.name(by) + ' knocked out ' + c.name(who) : c.name(who) + ' is out cold');
        if (m) burst([m.xf[14], m.xf[15] + .2, m.xf[16]], [0xffd23f, 0xffffff], 14, 3, .08, { life: .7, g: 4 });
        if (who === c.id) c.say('Knocked out', c.touch ? 'Tap Both arms and Jump to wake up faster' : 'Mash the mouse buttons and Space to wake up faster', 1800);
        else if (by === c.id) c.mark(false);
        return true;
      }
      if (k === 'wx') { c.toast('Couldn’t load the physics engine. Check the connection and try again.'); return true; }
      if (k === 'k') {
        const [, , vic, by, x, y, z, how, t] = e, pl = s.pl[vic];
        lastOut = { vic, by, how, t: +t || 0 };
        const col = c.color(((pl && pl.cl) | 0) % 10);
        if (how === 'grind') { burst([x, Math.max(y, .2), z], [col, col, 0xffffff, 0xffe9c4], 60, 6.5, .15, { life: 1.4, up: 5 }); c.sound('brawl_grinder_loop', [x, y, z], 1); shakeNear([x, y, z], .8); }
        c.feed(how === 'left' ? c.name(vic) + ' left' : by ? c.name(by) + (how === 'grind' ? ' fed ' + c.name(vic) + ' to the grinder' : ' threw ' + c.name(vic) + ' out') : c.name(vic) + (how === 'grind' ? ' met the grinder' : ' fell'));
        if (vic === c.id) { G.specId = by || ''; G.shake = .6; LM.sfx.play('flatline', .5); c.say(how === 'grind' ? 'Ground up' : 'You’re out', 'You can watch the others now'); }
        else if (by === c.id) c.mark(true);
        return true;
      }
      if (k === 'w') { roundOver(); return false; }
      return false;
    },
    top(s, rem) {
      const n = Object.values(s.pl).filter(p => p.al === 1).length, a = B.ARENAS[s.map], T0 = s.cfg.brawl.time, A = shown ? shown.A : 0;
      if (s.ph === 'pre' && !B.engine.R) return '<span>Loading physics…</span>';
      if (s.ph !== 'play' || !a) return `<span>${n} left</span>`;
      const next = a.next(A, T0, s.ws | 0), left = next ? next.at - A : 0;
      return `<span>${n} left</span>` + (rem <= 0 ? '<span style="color:#ff9d8a">Sudden death</span>' : next && left < 12 ? `<span style="color:${left < B.WARN ? '#ff9d8a' : '#ffd98a'}">${next.text} ${next.verb || (next.text === 'Ropes' ? 'snap' : next.text === 'Cable' ? 'snaps' : next.text === 'Floor' ? 'falls' : 'opens')} in ${Math.ceil(left)}</span>` : '');
    },
    stats(me, id, s) {
      const m = live && live.men.get(id), v = m ? Math.round(m.stam) : 0, f = m ? m.flags : 0;
      const word = !m ? '' : f & F.KO ? 'Out cold' : f & F.LIFT ? 'Lifting' : f & F.CLIMB ? 'Climbing' : f & (F.HOLD_L | F.HOLD_R) ? 'Holding on' : f & F.DAZE ? 'Dazed' : '';
      return `<div class="stat">Balance <b>${v}</b></div><div class="bar"><i style="width:${v}%;background:${v > 50 ? '#7ed957' : v > 25 ? '#ffc534' : '#ff5b5b'}"></i></div>` +
        `<div class="stat">Wins ${wins(me.sc | 0, s.cfg.brawl.rounds)}</div>` + (word ? `<div class="stat" style="color:${f & F.KO ? '#ff9d8a' : '#9fdcff'}">${word}</div>` : '');
    },
    hint(id, touchOn) {
      const m = live && live.men.get(id), f = m ? m.flags : 0;
      if (!m) return '';
      if (f & F.KO) return touchOn ? 'Tap Both arms and Jump to wake up' : 'Mash the buttons to wake up';
      if (f & F.LIFT) return touchOn ? 'Let go of the arm button to throw' : 'Let go of the mouse to throw';
      if ((f & F.HOLD_L) && (f & F.HOLD_R) && !(f & F.AIR)) return touchOn ? 'Hold Jump to lift' : 'Hold Space to lift';
      if ((f & (F.HOLD_L | F.HOLD_R)) && (f & F.AIR)) return touchOn ? 'Hold Jump to climb' : 'Hold Space to climb';
      if (!(f & (F.HOLD_L | F.HOLD_R)) && Math.max(arms.l, arms.r) > .9 && arms.sw.speed < B.SWING.rate) return touchOn ? 'Drag fast to swing · Hold still on someone to grab' : 'Flick the mouse to swing · Hold still on someone to grab';
      return '';
    },
    // names and numbers for tests
    debug: () => ({ arms, delay, shown, live, snaps: snaps.length, history: history.length, replay, view, scenery, key, offset }),
  });
})();
