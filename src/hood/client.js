// Worst Neighbours Ever on each player's screen: the island, houses, people and props, event banners and their
// effects, camera, controls, HUD text and sounds. The host draws its own physics. Everyone else plays snapshots back
// a little late, so there is always a next one to blend towards, and walks their own neighbour ahead of the host.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, J = LM.Jenga, N = LM.Hood, X = LM.hood, S = N.S, F = N.FLAGS, T = window.THREE, clamp = J.clamp, pi = Math.PI;
  let root = null, key = '', G = null, L = null, base = [], baseFor = '', plots = [], men = new Map(), shots = new Map(), inst = [], fx = null;
  let snaps = [], lastWire = null, lastBlocks = '', decoded = new Map(), offset = null, delay = .09, heard = -1, round = -1, shown = null, cam = null, dist = 7.5;
  let banner = null, said = new Set(), queue = [], showing = 0;
  const counts = [0, 0, 0], held = [0, 0, 0]; let last = null, sent = null, sentAt = 0, prop = 0;
  let own = null, led = false, drawn = null;
  const style = `#hood-banner{position:fixed;left:50%;top:15%;transform:translateX(-50%) skewX(-6deg);z-index:7;min-width:min(520px,90vw);max-width:94vw;padding:10px 22px 12px;color:#fffdf5;text-align:center;pointer-events:none;box-shadow:0 6px 0 #0006;transition:opacity .25s,transform .25s}
#hood-banner.hide{opacity:0;transform:translateX(-50%) skewX(-6deg) translateY(-14px)}#hood-banner b{display:block;font:800 clamp(28px,5.4vw,54px)/1 var(--f-cond);text-transform:uppercase;letter-spacing:.02em;text-shadow:none}
#hood-banner span{display:block;margin-top:5px;font:600 clamp(14px,2.2vw,19px)/1.2 var(--f-body)}.hood-ev{display:inline-block;margin:2px 4px 0 0;padding:1px 7px;font:700 13px/1.5 var(--f-cond);text-transform:uppercase;color:#fff;border-radius:2px}
body.touch #hood-banner{top:max(11%,98px)}`;

  // ---------- snapshots ----------
  const mapOf = list => new Map(list.map(k => [k[0], k]));
  function layout(s) {
    const k = JSON.stringify(s.hl && s.hl.own);
    if (k !== baseFor) { baseFor = k; L = N.layoutOf(s.hl); base = L ? N.baseBlocks(L) : []; lastBlocks = ''; }
    return L;
  }
  function decode(s) {
    const w = s.hw;
    if (s.hb !== lastBlocks) { lastBlocks = s.hb; decoded = mapOf(N.unpackHood(base, s.hb)); }
    let blocks = decoded;
    if (typeof w[10] === 'string' && w[10]) { blocks = new Map(decoded); for (const k of N.unpackBlocks(w[10])) if (N.KIND[k[1] >> 2 & 7]) blocks.set(k[0], k); }
    const people = new Map();
    for (const id in w[1] || {}) { const m = J.unpackMan(w[1][id]); if (m) people.set(id, m); }
    return { t: +w[0] || 0, blocks, shots: mapOf(N.unpackShots(w[2])), men: people, plots: new Map((Array.isArray(w[3]) ? w[3] : []).map(p => [p[0], { st: p[1], t0: +p[2] || 0, ax: +p[3] || 0 }])), ev: Array.isArray(w[4]) ? w[4] : [], clock: +w[7] || 0, mods: Array.isArray(w[8]) ? w[8] : [1, 1], crane: Array.isArray(w[9]) ? w[9] : null };
  }
  const arc = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function mix(p, q, k) {
    if (!q || Math.hypot(q[2] - p[2], q[3] - p[3], q[4] - p[4]) > 9) return p;
    const o = p.slice(); for (let i = 2; i < 5; i++) o[i] += (q[i] - p[i]) * k;
    const s = p[5] * q[5] + p[6] * q[6] + p[7] * q[7] + p[8] * q[8] < 0 ? -k : k; let n = 0;
    for (let i = 5; i < 9; i++) { o[i] = p[i] * (1 - k) + q[i] * s; n += o[i] * o[i]; } n = Math.sqrt(n) || 1; for (let i = 5; i < 9; i++) o[i] /= n;
    o[1] = q[1];
    return o;
  }
  function blend(a, b, k) {
    const all = (p, q) => { if (p === q) return p; const o = new Map(); for (const [id, v] of p) if (q.has(id)) o.set(id, mix(v, q.get(id), k)); for (const [id, v] of q) if (!p.has(id)) o.set(id, v); return o; };
    const people = new Map();
    for (const [id, p] of a.men) { const q = b.men.get(id); if (!q) continue; people.set(id, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 5 ? q : [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k, arc(p[3], q[3], k), q[4], q[5], q[6]]); }
    for (const [id, q] of b.men) if (!people.has(id)) people.set(id, q);
    const crane = a.crane && b.crane && a.crane[0] === b.crane[0] ? b.crane.slice(0, 4).concat([arc(a.crane[4], b.crane[4], k), a.crane[5] + (b.crane[5] - a.crane[5]) * k]) : b.crane;
    return Object.assign({}, b, { t: a.t + (b.t - a.t) * k, blocks: all(a.blocks, b.blocks), shots: all(a.shots, b.shots), men: people, crane });
  }
  function at(t) {
    if (!snaps.length) return null;
    for (let i = snaps.length - 1; i >= 0; i--) if (snaps[i].t <= t) return snaps[i + 1] ? blend(snaps[i], snaps[i + 1], clamp((t - snaps[i].t) / Math.max(.001, snaps[i + 1].t - snaps[i].t), 0, 1)) : snaps[i];
    return snaps[0];
  }
  function hostFrame(W) {   // the last step, carried forward by the part of a step that hasn't run yet
    const s = W.sim, a = W.acc, go = (k, v) => { k[2] += v.x * a; k[3] += v.y * a; k[4] += v.z * a; return k; }, people = new Map(), parcel = W.ev.find(e => e.k === 'parcel'), rope = s.rope;
    for (const [id, m] of s.men) { const p = s.feet(m), v = m.body.linvel(); people.set(id, [p[0] + v.x * a, p[1] + v.y * a, p[2] + v.z * a, m.yaw, (m.og ? 0 : F.AIR) | (m.hit > 0 ? F.HIT : 0) | (m.isle ? F.ISLE : 0) | (m.blowing ? F.BLOW : 0) | (m.crown ? F.CROWN : 0) | (parcel && parcel.holder === id ? F.PARCEL : 0) | (rope && (rope.a === m || rope.b === m) ? F.TIED : 0) | (s.t - m.zapT < .5 ? F.ZAP : 0), m.spd, m.vy]); }
    const o = {}; LM.hood.pubFrame(W, o);
    return { t: s.t, blocks: mapOf([...s.blocks.values()].map(k => go(s.xf(k), k.body.linvel()))), shots: mapOf(s.shotList().map(k => go(k, { x: k[9], y: k[10], z: k[11] }))), men: people,
      plots: new Map(s.plots.filter(p => p.st > 0).map(p => [p.i, { st: p.st, t0: p.t0, ax: p.ax }])), ev: o.ev, clock: W.clock, mods: W.mods, crane: o.crane };
  }

  // ---------- you, ahead of the host ----------
  // Chaos Jenga's Climber, walking in a small world of plots with the houses as the last snapshot had them.
  const Walker = J.Climber && class extends J.Climber {
    constructor(R, map, id, Lay) { super(R, 'jclassic', id); this.sim.free(); this.sim = new N.Sim(R, map, Lay, { blocks: [] }); this.mods = [1, 1]; }
    snapshot(f, ack) {
      for (const [i, p] of f.plots) { const q = this.sim.plots[i]; if (q && p.st >= 2 && q.st < 2) { q.st = 2; q.body.setTranslation({ x: 0, y: -500 - i * 20, z: 0 }, false); } }
      if (f.mods[0] !== this.mods[0] || f.mods[1] !== this.mods[1]) { this.mods = f.mods.slice(); this.sim.tune(+f.mods[0] || 1, +f.mods[1] || 1); }
      super.snapshot(f, ack, false);
    }
  };

  // ---------- models ----------
  const keep = new Set(), geo = g => { keep.add(g); return g; };
  function part(g, geom, color, x, y, z, tex) { const m = new T.Mesh(geo(geom), tex ? E.texMat(color, tex) : E.mat(color)); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
  const MODELS = {
    parcel(g) {
      const slab=(w,h,d,x,y,z,c)=>part(g,new T.BoxGeometry(w,h,d),c,x,y,z);
      part(g,new T.BoxGeometry(.9,.7,.9),0xc9995c,0,0,0,'wood');
      for(const side of [-1,1]){
        slab(.115,.72,.914,side*.277,0,0,0x342837);
        slab(.064,.73,.92,side*.277,0,0,0xf7c64d);
        slab(.914,.087,.051,0,.173,side*.439,0xf4daab);
        slab(.34,.16,.024,0,-.036,side*.456,0xfdf2d6);
        for(let i=-2;i<=2;i++)slab(.02,.112,.029,i*.048,-.036,side*.458,0x302532);
      }
      slab(.41,.092,.29,0,.397,0,0x242b3e);
      slab(.22,.018,.112,-.059,.448,0,0x761f25);
      part(g,new T.SphereGeometry(.067,8,6),0xff3b2f,.13,.45,0).name='light';
    },
    sofa(g) {
      const pad=(x,y,z,w,h,d,c)=>part(g,new T.BoxGeometry(w,h,d),c,x,y,z);
      pad(0,-.315,0,2.35,.29,.95,0x243855);
      pad(0,-.205,0,2.39,.067,.987,0x80b6cb);
      for(const side of [-1,1]){
        pad(side*1.096,.036,0,.237,.514,.995,0x38658a);
        pad(side*1.096,.3,0,.265,.066,1.018,0x659db7);
        pad(side*.492,-.045,-.11,.962,.21,.74,0x7daac8);
        pad(side*.492,.321,.33,.964,.649,.286,0x427fa6).rotation.x=.13;
        for(const z of [-.365,.365])pad(side*.98,-.5,z,.129,.175,.115,0x543528);
        for(const dx of [-.19,.19])pad(side*.492+dx,.33,.179,.048,.048,.026,0xd6dee0);
      }
      pad(-.69,.264,-.043,.47,.42,.183,0xf8b531).rotation.z=.34;
    },
    flamingo(g) { part(g, new T.SphereGeometry(.3, 12, 8), 0xff6fa8, 0, .2, 0).scale.set(1, .8, 1.5); part(g, new T.CylinderGeometry(.04, .04, .7, 6), 0xff6fa8, 0, .6, -.3); part(g, new T.SphereGeometry(.12, 10, 8), 0xff6fa8, 0, .95, -.32); part(g, new T.ConeGeometry(.05, .2, 6), 0x222222, 0, .9, -.48).rotation.x = -pi / 2; part(g, new T.CylinderGeometry(.025, .025, .7, 5), 0x333333, 0, -.35, 0); },
    bin(g) { part(g, new T.BoxGeometry(.8, 1.15, .9), 0x3a7d44, 0, -.02, 0); part(g, new T.BoxGeometry(.86, .1, .96), 0x2c6236, 0, .6, 0); for (const s of [-1, 1]) part(g, new T.CylinderGeometry(.14, .14, .1, 10), 0x15161c, s * .34, -.55, .42).rotation.z = pi / 2; },
    crown(g) { part(g, new T.CylinderGeometry(.42, .38, .3, 10, 1, true), 0xffc534, 0, 0, 0, 'metal'); for (let i = 0; i < 5; i++) { const a = i / 5 * pi * 2; part(g, new T.ConeGeometry(.1, .32, 5), 0xffc534, Math.cos(a) * .38, .3, Math.sin(a) * .38); part(g, new T.SphereGeometry(.05, 6, 4), [0xe8473c, 0x3f8de0, 0x4fbf52][i % 3], Math.cos(a) * .4, .05, Math.sin(a) * .4); } },
    blower(g) {
      for(const side of [-1,1]){
        for(let i=0;i<4;i++)part(g,new T.BoxGeometry(.021,.12,.027),0x202738,side*.162,0,.023+i*.059);
        part(g,new T.CylinderGeometry(.143,.143,.053,12),0x293242,side*.16,0,.256).rotation.z=pi/2;
      }
      part(g,new T.CylinderGeometry(.091,.086,.077,10),0xfbb93c,0,-.05,-.89).rotation.x=pi/2;
      part(g, new T.BoxGeometry(.32, .3, .5), 0xe8b52a, 0, 0, .1); part(g, new T.CylinderGeometry(.07, .1, .9, 8), 0x2b2e3a, 0, -.05, -.5).rotation.x = pi / 2; part(g, new T.BoxGeometry(.06, .2, .2), 0x2b2e3a, 0, .2, .15); },
    drone(g) {
      const ink=0x171925, shell=0x454853, brass=0xd89843, ivory=0xffefcf;
      const box=(w,h,d,x,y,z,c)=>part(g,new T.BoxGeometry(w,h,d),c,x,y,z);
      const disc=(r,d,z,c)=>{const o=part(g,new T.CylinderGeometry(r,r,d,24),c,0,0,z);o.rotation.x=pi/2;};
      // Chamfered inspection pod with wraparound racing stripes.
      for(const [z,len,color] of [[-.59,.13,ink],[-.47,.12,ivory],[0,.82,shell],[.47,.12,ivory],[.6,.14,ink]]){
        const shape=new T.Shape();
        shape.moveTo(-.39,-.26);shape.lineTo(-.39,.26);shape.quadraticCurveTo(-.39,.4,-.25,.4);
        shape.lineTo(.25,.4);shape.quadraticCurveTo(.39,.4,.39,.26);shape.lineTo(.39,-.26);
        shape.lineTo(.24,-.4);shape.lineTo(-.24,-.4);shape.closePath();
        part(g,new T.ExtrudeGeometry(shape,{depth:len,bevelEnabled:false,curveSegments:4}),color,0,0,z-len/2);
      }
      disc(.377,.12,.694,ink);disc(.33,.088,.778,brass);disc(.29,.085,.83,shell);
      for(let i=0;i<4;i++)disc(.248-i*.037,.055,.88+i*.04,i%2?ink:0x60606c);
      disc(.093,.06,1.04,0xff3529);
      for(let i=0;i<8;i++)part(g,new T.SphereGeometry(.027,8,6),i%2?ivory:ink,.31*Math.cos(i*pi/4),.31*Math.sin(i*pi/4),.831);
      box(.17,.1,.21,0,.44,-.22,ink);box(.023,.58,.023,0,.73,-.22,ink);
      part(g,new T.SphereGeometry(.063,10,8),0xff3026,0,1.04,-.22).name='light';
      const cv=document.createElement('canvas');cv.width=256;cv.height=128;
      const ctx=cv.getContext('2d');ctx.fillStyle='#343745';ctx.fillRect(0,0,256,128);
      ctx.font='900 97px Arial';ctx.fillStyle='#ffefcf';ctx.textAlign='center';ctx.fillText('HOA',128,100);
      const badge=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv)});
      for(const s of [-1,1]){
        const label=new T.Mesh(geo(new T.PlaneGeometry(.68,.34)),badge);
        label.position.set(s*.398,-.035,.04); label.rotation.y=s*pi/2;g.add(label);
        box(.83,.11,.15,s*.76,.21,-.19,ink);
        const x=s*1.37;
        for(const [r,t,y,c] of [[.64,.093,.24,shell],[.62,.036,.326,ivory],[.55,.025,.24,ink]])
          part(g,new T.TorusGeometry(r,t,6,32),c,x,y,-.19).rotation.x=pi/2;
        const fan=new T.Group();fan.name='rotor';fan.position.set(x,.25,-.19);g.add(fan);
        for(let i=0;i<5;i++)part(fan,new T.BoxGeometry(1.11,.027,.082),ink,0,0,0).rotation.y=i*pi/5;
        LM.Art.bakeParts(fan);
        part(g,new T.CylinderGeometry(.105,.15,.18,12),brass,x,.27,-.19);
        box(.29,.11,.13,x,.24,.46,ink);
        for(const dx of [-.08,.08])box(.048,.05,.04,x+dx,.24,.534,0xffae25);
      }
      const gun=new T.Group();gun.name='turret';gun.position.y=-.48;g.add(gun);
      part(gun,new T.SphereGeometry(.205,12,8),shell,0,0,0);
      for(let i=0;i<3;i++){
        const x=.074*Math.cos(2*pi*i/3), y=.074*Math.sin(2*pi*i/3);
        part(gun,new T.CylinderGeometry(.048,.048,.93,10),ink,x,y,.52).rotation.x=pi/2;
        part(gun,new T.CylinderGeometry(.035,.035,.085,10),brass,x,y,.97).rotation.x=pi/2;
      }
      for(const z of [.21,.31,.82,.89])part(gun,new T.CylinderGeometry(.138,.138,.054,12),z===.31?brass:shell,0,0,z).rotation.x=pi/2;
      LM.Art.bakeParts(gun);
    },
    speaker(g) { part(g, new T.BoxGeometry(.7, .9, .55), 0x22242e, 0, 0, 0); part(g, new T.CylinderGeometry(.25, .25, .05, 14), 0x5b5f70, 0, .05, -.28).rotation.x = pi / 2; part(g, new T.CylinderGeometry(.09, .09, .06, 10), 0xe04fb5, 0, .05, -.31).rotation.x = pi / 2; },
  };
  const made = {};
  function model(id) {
    if (!made[id]) {
      const g = made[id] = new T.Group();
      MODELS[id](g);
      const batch = LM.Art.bakeParts(g);
      if (batch) { keep.add(batch.geometry); keep.add(batch.material); }
    }
    return made[id].clone();
  }
  const propModel = type => type < J.PROPS.length ? J.model(type) : model(N.PROPS[type].id);
  function crane(look) {
    const g = new T.Group(), C = L.crane, steel = 0xffb21e, dark = 0x2b2e3a;
    part(g, new T.BoxGeometry(1.4, C.y + 22, 1.4), steel, 0, -(C.y + 22) / 2 + C.y - 1, 2, 'metal');
    for (let y = -18; y < C.y - 2; y += 3) part(g, new T.BoxGeometry(1.6, .14, 1.6), dark, 0, y, 2);
    part(g, new T.BoxGeometry(3.4, 2.2, 3), steel, 0, C.y - .2, .6, 'metal');
    part(g, new T.BoxGeometry(2.6, 1.2, .1), 0xa9d8ee, 0, C.y + .1, -.92);
    part(g, new T.BoxGeometry(.8, .8, 16), steel, 0, C.y + 1.6, -5.5, 'metal');
    part(g, new T.BoxGeometry(1.2, 1.2, 2), dark, 0, C.y + 1.6, 4.2);
    part(g, new T.CylinderGeometry(.04, .04, 8, 4), dark, 0, C.y - 2.4, -12);
    part(g, new T.BoxGeometry(2.2, .5, .4), steel, 0, C.y - .6, -2.1);
    // Trussed jib, cab safety cage and hoist drums.
    const plate = (w,h,d,x,y,z,c,rx=0) => {
      const o=part(g,new T.BoxGeometry(w,h,d),c,x,C.y+y,z,'metal');o.rotation.x=rx;return o;
    };
    for(const side of [-1,1]){
      plate(.14,.15,15.8,side*.55,2.36,-5.5,dark);
      for(let i=0;i<12;i++)plate(.1,.1,1.58,side*.55,1.86,1.6-i*1.29,steel,i%2?.68:-.68);
      plate(.12,1.27,2.24,side*1.705,.06,.59,0x355571);
      plate(.14,1.45,.13,side*1.724,.05,.65,dark);
      plate(.14,.94,.13,side*1.724,.26,-.46,dark);
      plate(.2,.23,.2,side*1.44,.91,-.83,0xffecac);
      part(g,new T.CylinderGeometry(.49,.49,.19,12),dark,side*.45,C.y+1.7,-12).rotation.z=pi/2;
    }
    for(const x of [-1.32,0,1.32])plate(.098,1.42,.124,x,.1,-.99,dark);
    plate(3.73,.18,3.35,0,.972,.55,dark);
    plate(3.46,.35,.18,0,-.94,-.964,dark);
    for(let i=-3;i<=3;i++)plate(.192,.354,.05,i*.419,-.94,-1.075,steel).rotation.z=-.44;
    g.position.set(C.x, 0, C.z);
    return g;
  }

  // ---------- setting up and clearing ----------
  const KINDS = N.KIND.length;
  function open(map, s) {
    close();
    if (!document.getElementById('hood-css')) { const st = document.createElement('style'); st.id = 'hood-css'; st.textContent = style; document.head.appendChild(st); }
    key = map; root = new T.Group(); root.name = 'Worst Neighbours Ever'; E.scene.add(root);
    reset();
  }
  // Builds the plots, houses and the rest once the layout is known.
  // Trim is part of each destructible piece, so it travels with debris.
  // Build one indexed mesh per shape, reused by the existing instanced renderer.
  function timber(kind, e, windows) {
    const b = new LM.Art.Batch('wood',false), block = new T.BoxGeometry(), m = new T.Matrix4();
    const [x,y,z] = e, shadow = 0x494353, edge = 0x282735, light = 0xfff4d3;
    const box = (w,h,d,px,py,pz,tint) => b.add(block,m.makeScale(w,h,d).setPosition(px,py,pz),tint);
    box(2*x+.02,2*y,2*z+.02,0,0,0,0xffffff);
    if(kind===5){
      box(2*x+.15,.12,2*z+.15,0,y-.05,0,edge);
      box(2*x-.09,.02,2*z-.09,0,y+.018,0,0x17181e);
      for(const h of [-.32,-.06,.2])box(2*x+.032,.025,2*z+.032,0,h,0,shadow);
    } else if(kind===4){
      for(let i=-3;i<=3;i++)box(2*x,.045,.048,0,y+.018,i*.323,light);
      for(const s of [-1,1]){
        box(.065,.34,z*2+.03,s*(x+.029),0,0,edge);
        box(2*x,.174,.049,0,-.046,s*(z+.03),shadow);
        box(2*x,.049,.058,0,.073,s*(z+.03),light);
      }
    } else {
      for(const s of [-1,1]){
        // Clerestory windows and their frames travel with the wall block.
        if(windows){
          for(const side of [-1,1]){
            const mid=side*x*.48;
            box(1.58,.66,.085,mid,0,s*(z+.064),edge);
            box(1.4,.51,.04,mid,0,s*(z+.13),key==='hfrost'?0xffc34a:0x68bede);
            for(const offset of [-.34,.34]) box(.053,.54,.046,mid+offset,0,s*(z+.16),edge);
            box(1.72,.09,.19,mid,-.312,s*(z+.16),light);
            box(1.71,.095,.18,mid,.317,s*(z+.16),shadow);
          }
        }
        box(2*x,.046,.035,0,y-.024,s*(z+.019),shadow);
        box(2*x,.026,.04,0,y-.058,s*(z+.019),light);
        box(2*x,.022,.025,0,-.026,s*(z+.017),0x88828a);
        for(const end of [-1,1]){
          const px=end*(x-.133);
          box(.145,2*y-.035,.04,px,0,s*(z+.037),shadow);
          box(.087,2*y-.04,.04,px,0,s*(z+.044),0x827975);
          for(const h of [-.219,.219])box(.058,.058,.035,px,h,s*(z+.073),light);
        }
        box(.052,2*y-.018,2*z-.07,s*(x+.028),0,0,0xc69b71);
        box(.056,.38,2*z-.22,s*(x+.033),0,0,0x886647);
      }
    }
    block.dispose();
    return geo(b.geometry());
  }
  function furnish(s) {
    if (!L || fx) return;
    const look = N.LOOK[key];
    for (const P of L.plots) {
      const g = new T.Group(), top = S.slab / 2, kind = look.snow ? 'snow' : key === 'hcrater' ? 'concrete' : 'grass';
      part(g, new T.BoxGeometry(S.P - .02, S.slab, S.P - .02), look.grass[P.i % 2], 0, 0, 0, kind);
      part(g, new T.CylinderGeometry(S.P * .55, S.P * .12, 9, 7), look.rock, 0, -top - 4.5, 0, 'stone').rotation.y = P.i;
      const front = P.home[1] - P.z + P.face * S.A, edge = P.face * S.P / 2;
      part(g, new T.BoxGeometry(1.4, .03, Math.abs(edge - front)), look.path, P.home[0] - P.x, top + .015, (front + edge) / 2, 'concrete');
      const post = part(g, new T.BoxGeometry(.12, 1.1, .12), 0x4b4038, 2.4, top + .55, edge - P.face * .7, 'wood'); post.name = 'post';
      const box = part(g, new T.BoxGeometry(.4, .32, .55), 0x2b2e3a, 2.4, top + 1.2, edge - P.face * .7, 'metal'); box.name = 'mailbox';
      // Letter flap, raised flag and caps on the posts.
      const mz=edge-P.face*.7;
      part(g,new T.BoxGeometry(.436,.076,.59),0xe6d5b0,2.4,top+1.37,mz);
      part(g,new T.BoxGeometry(.27,.055,.034),0xf5c243,2.4,top+1.24,mz+P.face*.28);
      part(g,new T.BoxGeometry(.047,.44,.058),0xc94037,2.62,top+1.41,mz);
      part(g,new T.BoxGeometry(.05,.15,.21),0xee4935,2.62,top+1.56,mz+P.face*.08);
      for(const side of [-1,1])for(let j=0;j<4;j++){
        const pz=front+(edge-front)*(j+.5)/4;
        part(g,new T.BoxGeometry(.082,.045,Math.abs(edge-front)/4-.042),0xe2d6bc,side*.758,top+.017,pz,'stone');
      }
      const frame = new T.Group(); frame.name = 'frame';
      for (const [w, d, x, z] of [[S.P, .25, 0, S.P / 2 - .13], [S.P, .25, 0, -S.P / 2 + .13], [.25, S.P, S.P / 2 - .13, 0], [.25, S.P, -S.P / 2 + .13, 0]]) { const m = new T.Mesh(geo(new T.BoxGeometry(w, .05, d)), new T.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: .85 })); m.position.set(x, top + .03, z); frame.add(m); }
      frame.visible = false; g.add(frame);
      const owner = L.own[P.i], pl = owner && s.pl[owner], tag = E.label(owner ? (pl && pl.nm || 'Neighbour') + '’s' : 'For sale', owner && pl ? '#' + G.colorOf((pl.cl | 0) % 10).toString(16).padStart(6, '0') : '#c9ccd6');
      tag.position.set(P.home[0] - P.x, top + 4.6, P.home[1] - P.z); g.add(tag);
      g.position.set(P.x, -top, P.z); root.add(g);
      plots.push({ g, frame, tag, owner, top });
    }
    // houses: one instanced mesh per kind of block, whole and half, coloured per house
    const wood = E.ink(geo(new T.MeshLambertMaterial({ vertexColors: true, map: E.surfaceTexture('wood') })));
    for (let k = 0; k < KINDS * 2; k++) {
      const st = (k % KINDS) << 2 | (k >= KINDS ? N.HALF : 0), e = N.ext(st), cap = 12 * 8 * (k >= KINDS ? 2 : 1) + 8;
      const m = new T.InstancedMesh(timber(k % KINDS,e), wood, cap);
      for (let i = 0; i < cap; i++) { m.setMatrixAt(i, _m.makeScale(0, 0, 0)); m.setColorAt(i, _c.set(0xffffff)); }   // colours exist before the first draw, so the shader has them
      m.castShadow = m.receiveShadow = true; m.count = 0; m.frustumCulled = false; root.add(m); inst.push(m);
    }
    for(const kind of [0,1]){
      const m=new T.InstancedMesh(timber(kind,N.ext(kind<<2),true),wood,64);
      m.castShadow=m.receiveShadow=true; m.frustumCulled=false; m.count=0;
      root.add(m);inst.push(m);
    }
    fx = { crane: crane(look), drone: model('drone'), crown: model('crown'), twister: new T.Group(), rope: null, beam: null, rings: [], ring: null, chips: null, speaker: model('speaker') };
    root.add(fx.crane, fx.drone, fx.crown, fx.twister, fx.speaker); fx.drone.visible = fx.crown.visible = fx.twister.visible = fx.speaker.visible = false; fx.drone.position.set(0, 12, 0);
    const mist = new T.MeshLambertMaterial({ color: key === 'hfrost' ? 0xdfe9f2 : 0x8d8a9e, transparent: true, opacity: .45, side: T.DoubleSide, depthWrite: false });
    for (let i = 0; i < 6; i++) { const m = new T.Mesh(geo(new T.CylinderGeometry(1.3 + i * 1.15, .7 + i * 1.1, 3.4, 16, 1, true)), mist); m.position.y = 1.7 + i * 3.2; fx.twister.add(m); }
    for (let i = 0; i < 12; i++) { const m = part(fx.twister, new T.BoxGeometry(.5, .3, .3), [0x8a6a4a, 0x7fbf5a, 0xc9995c][i % 3], 0, 0, 0); m.name = 'debris'; m.userData.a = i * 2.1; m.userData.r = 2 + (i % 4) * 1.4; m.userData.y = 1 + i * 1.3; }
    const lineMat = new T.LineBasicMaterial({ color: 0x8a5a2a }), rope = new T.BufferGeometry(); rope.setAttribute('position', new T.BufferAttribute(new Float32Array(13 * 3), 3));
    fx.rope = new T.Line(geo(rope), lineMat); fx.rope.frustumCulled = false; fx.rope.visible = false; root.add(fx.rope);
    const beam = new T.BufferGeometry(); beam.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3));
    fx.beam = new T.Line(geo(beam), new T.LineBasicMaterial({ color: 0xffb526 })); fx.beam.frustumCulled = false; fx.beam.visible = false; root.add(fx.beam);
    for (let i = 0; i < 4; i++) { const r = new T.Mesh(geo(new T.RingGeometry(.8, 1, 40)), new T.MeshBasicMaterial({ color: 0xe04fb5, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })); r.rotation.x = -pi / 2; r.visible = false; root.add(r); fx.rings.push({ m: r, t: -9 }); }
    fx.target = new T.Mesh(geo(new T.RingGeometry(3.18,3.5,48)), new T.MeshBasicMaterial({color:0xff2424,side:T.DoubleSide,transparent:true,depthTest:false,depthWrite:false}));
    fx.target.rotation.x=-pi/2; fx.target.visible=false; root.add(fx.target);
    fx.rain=new T.InstancedMesh(geo(new T.BoxGeometry(.045,.74,.045)),new T.MeshBasicMaterial({color:0xaaff32}),360);
    fx.rain.frustumCulled=false; fx.rain.visible=false; root.add(fx.rain);
    fx.ring = new T.Mesh(geo(new T.RingGeometry(.55, .8, 32)), new T.MeshBasicMaterial({ color: 0xffda55, side: T.DoubleSide, transparent: true, opacity: .9, depthTest: false })); fx.ring.renderOrder = 5; fx.ring.visible = false; root.add(fx.ring);
  }
  function reset() { if (own) own.free(); own = null; led = false; drawn = null; snaps = []; lastWire = null; lastBlocks = ''; decoded = new Map(); offset = null; heard = -1; shown = null; cam = null; said = new Set(); queue = []; showing = 0; if(banner)banner.classList.add('hide'); }
  function dropMan(id) { const v = men.get(id); if (!v) return; root.remove(v.g); E.disposeLabel(v.tag); men.delete(id); }
  function unfurnish() {
    for (const p of plots) { E.disposeLabel(p.tag); root.remove(p.g); } plots = [];
    for (const m of inst) { root.remove(m); m.dispose(); } inst = [];
    for (const [, g] of shots) root.remove(g); shots.clear();
    if (fx) { fx.rain.dispose(); fx.rain.material.dispose(); fx.target.material.dispose(); for (const o of [fx.rain, fx.target, fx.crane, fx.drone, fx.crown, fx.twister, fx.rope, fx.beam, fx.ring, fx.speaker, ...fx.rings.map(r => r.m)]) root.remove(o); if (fx.chips) { root.remove(fx.chips.mesh); fx.chips.mesh.material.dispose(); } fx = null; }
  }
  function close() {
    if (banner) { banner.remove(); banner = null; }
    if (!root) return;
    for (const id of [...men.keys()]) dropMan(id);
    unfurnish();
    E.scene.remove(root);
    for (const g of keep) g.dispose(); keep.clear(); for (const k in made) delete made[k]; J.freeModels();
    root = null; key = ''; L = null; baseFor = ''; base = []; reset(); round = -1;
  }

  // ---------- splinters and puffs ----------
  const NCH = 160, _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color(), _c2 = new T.Color(0x6a2a1a);
  function burst(p, colors, n, speed, size) {
    if (!fx) return;
    if (!fx.chips) { const mesh = new T.InstancedMesh(geo(new T.BoxGeometry(1, .3, .35)), new T.MeshLambertMaterial({ color: 0xffffff }), NCH); mesh.frustumCulled = false; for (let i = 0; i < NCH; i++) { mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); mesh.setColorAt(i, _c.set(0xffffff)); } root.add(mesh); fx.chips = { mesh, i: 0, live: Array(NCH).fill(null) }; }
    if (E.mobile || G.reduce) n = Math.ceil(n / 2);
    const ch = fx.chips;
    for (let k = 0; k < n; k++) { const i = ch.i; ch.i = (i + 1) % NCH; const r = () => (Math.random() - .5) * 2; ch.live[i] = { x: p[0] + r() * .6, y: p[1] + r() * .4, z: p[2] + r() * .6, vx: r() * speed, vy: Math.random() * speed, vz: r() * speed, r: r() * 3, s: size * (.5 + Math.random()), t: 0 }; ch.mesh.setColorAt(i, _c.set(colors[k % colors.length])); }
    ch.mesh.instanceColor.needsUpdate = true;
  }
  function drawChips(dt, g) {
    if (!fx || !fx.chips) return;
    const ch = fx.chips; let any = false;
    ch.live.forEach((c, i) => { if (!c) return; any = true; c.t += dt; if (c.t > 1.5) { ch.live[i] = null; ch.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); return; } c.vy -= g * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += dt * 7; const sc = c.s * Math.min(1, (1.5 - c.t) * 2); ch.mesh.setMatrixAt(i, _m.compose(_v.set(c.x, c.y, c.z), _q.setFromEuler(_e.set(c.r, c.r * .6, c.r * 1.3)), _s.set(sc, sc, sc))); });
    if (any) ch.mesh.instanceMatrix.needsUpdate = true;
  }
  function wave(p, color, size) { if (!fx) return; const r = fx.rings.reduce((a, b) => a.t < b.t ? a : b); r.t = performance.now() / 1000; r.p = p; r.size = size; r.m.material.color.setHex(color); }

  // ---------- sounds ----------
  const SOUND = { wood: [['impact_wood', 1], ['thud', .8]], crack: [['wn_split', .92]], break: [['wn_fall', 1]], launch: [['wn_crane', 1]], bonk: [['impact_flesh', .8], ['shove', 1]], metal: [['impact_metal', 1], ['gate', .45]], quack: [['bounce', 1]], rumble: [['blast', .6], ['gate', .6]],
    shove: [['shove', 1], ['swing', .5]], zap: [['smg', 1], ['impact_metal', .5]], boom: [['boom', 1], ['bb_blast', .8]], thump: [['bb_thud', 1], ['thud', .9]], wind: [['bb_steam', .9], ['smoke', .6]], creak: [['gate', .8], ['trap_crush', .3]], blow: [['bb_steam', .45]], pick: [['pick', .9]] };
  function playCues(list) {
    if (!Array.isArray(list)) return;
    const top = list.reduce((m, s) => Math.max(m, s[0] | 0), 0);
    if (heard < 0 || top < heard - 200) { heard = top; return; }
    const wood = [0xe0b273, 0xcf9a58, 0xa8743a];
    for (const [n, k, x, y, z, v] of list) {
      if (!(n > heard) || ![x, y, z, v].every(Number.isFinite)) continue;
      if (k === 99) { burst([x, y, z], wood, 22, 5.5, .45); shake([x, y, z], .5); continue; }
      if (k === 98) { burst([x, y, z], [0xc9995c, 0xff7a2e, 0x2b2e3a], 30, 9, .4); E.fx('poof', [x, y + .5, z]); wave([x, y + .1, z], 0xffa040, 6.5); shake([x, y, z], 1); continue; }
      if (k === 97) { E.fx('poof', [x, y + .8, z]); continue; }
      const name = N.CUES[k]; if (!name || !SOUND[name]) continue;
      for (const [cue, vol] of SOUND[name]) LM.sfx.at(cue, x, y, z, vol * v, 'h' + name);
      if (name === 'crack') burst([x, y, z], wood, 8, 3.5, .3);
      else if (name === 'thump') wave([x, y + .1, z], 0xe04fb5, 9);
      else if ((name === 'metal' || name === 'wood') && v > .6) { E.fx('poof', [x, y, z]); shake([x, y, z], .4 * v); }
      else if (name === 'rumble') G.shake = Math.max(G.shake || 0, .45 * v);
    }
    heard = Math.max(heard, top);
  }
  function shake(p, k) { const d = E.camera.position.distanceTo(_v.set(p[0], p[1], p[2])); if (d < 24) G.shake = Math.max(G.shake || 0, k * (1 - d / 24)); }

  // ---------- banners ----------
  // Every event gets its name across the screen once, in its own colour. Ones that start together wait their turn.
  // Choose dark lettering on bright event colours, including the gold crown.
  function lettering(hex) {
    const [r,g,b] = hex.slice(1).match(/../g).map(v => (parseInt(v,16)/255) ** 2.2);
    return .2126*r + .7152*g + .0722*b > .18 ? '#141923' : '#fff';
  }
  function banners(f, c) {
    for (const d of f.ev) {
      const id = d[0] + '@' + d[1];
      if (said.has(id) || f.t - d[1] > 4) { said.add(id); continue; }
      said.add(id); queue.push(d);
      LM.sfx.play(d[0] === 'evict' ? 'bb_horn' : 'wn_notice', .7);
    }
    const now = performance.now();
    if (showing && now < showing) return;
    if (banner && !banner.classList.contains('hide') && now >= showing) banner.classList.add('hide');
    const d = queue.shift(); if (!d) return;
    if (!banner) { banner = document.createElement('div'); banner.id = 'hood-banner'; banner.setAttribute('role', 'status'); banner.setAttribute('aria-live', 'polite'); document.body.appendChild(banner); }
    const D = N.EVENTS[d[0]];
    banner.style.background = D.c; banner.style.color = lettering(D.c); banner.innerHTML = `<b></b><span></span>`; banner.firstChild.textContent = D.n; banner.lastChild.textContent = line(d, c);
    banner.classList.remove('hide'); showing = now + (queue.length ? 2200 : 3200);
  }
  // The sentence under an event's name, with people's names filled in.
  function line(d, c) {
    const D = N.EVENTS[d[0]], nm = id => c.name(id) || 'Somebody';
    if (d[0] === 'hoa') return N.RULES[d[3]] || '';
    if (d[0] === 'reno') { const o = L && L.own[d[3]]; return o ? D.say.replace('{a}', nm(o)) : 'The empty house was built on the cheap'; }
    if (d[0] === 'noisy' || d[0] === 'permit') return D.say.replace('{a}', nm(d[3]));
    if (d[0] === 'parcel') return D.say.replace('{a}', nm(d[3] || d[5]));
    if (d[0] === 'feud') return D.say.replace('{a}', nm(d[3])).replace('{b}', nm(d[4]));
    return D.say || '';
  }

  // ---------- one drawn frame ----------
  function frame(c) {
    G = c.G; const s = c.s;
    if (!s || s.mode !== 'hood' || !N.WORLDS[s.map]) { if (root) close(); X.dispose(); return; }
    X.prepare();
    if (key !== s.map) open(s.map, s);
    G.colorOf = c.color;
    if (!c.inPlay || !s.hl) {   // the lobby shows a quiet street of four
      if (L === null || baseFor !== 'idle') { unfurnish(); baseFor = 'idle'; L = N.layout(4, ['', '', '', '']); base = N.baseBlocks(L); }
      if (!fx) furnish(s);
      shown = { t: 0, blocks: mapOf(base), shots: new Map(), men: new Map(), plots: new Map(), ev: [], clock: 0, mods: [1, 1], crane: null };
      round = -1; draw(c, shown); G.machines = []; return;
    }
    if (round !== s.rd || baseFor === 'idle') { round = s.rd; unfurnish(); baseFor = ''; reset(); prop = 0; }
    layout(s); if (!L) return;
    if (!fx) furnish(s);
    const now = performance.now() / 1000, W = c.host ? X.pump(c.hs, c.dt) : null;
    if (Array.isArray(s.hw) && s.hw !== lastWire) {
      lastWire = s.hw;
      const f = decode(s), prev = snaps[snaps.length - 1];
      if (prev && f.t < prev.t - 1) { snaps = []; offset = null; }
      if (!prev || f.t > prev.t || !snaps.length) snaps.push(f);
      while (snaps.length > 30) snaps.shift();
      const o = f.t - now;
      if (prev && f.t > prev.t) delay += (clamp((f.t - prev.t) * 1.3 + .025, .045, .28) - delay) * .1;
      offset = offset === null || Math.abs(o - offset) > .4 ? o : offset + (o - offset) * (o > offset ? .3 : .06);
      playCues(s.hw[5]);
      if (!W && c.id && N.engine.R && Walker) { if (!own) own = new Walker(N.engine.R, key, c.id, N.layout(L.own.length, L.own.slice())); own.snapshot(f, s.hw[6] && s.hw[6][c.id]); }
    }
    if (W && W.sounds.length) playCues(W.sounds.map(x => x.cue));
    shown = W && W.sim ? hostFrame(W) : lead(at(now + (offset || 0) - delay), c, now);
    G.machines = [];
    if (!shown) return;
    banners(shown, c);
    draw(c, shown); drawChips(c.dt, N.WORLDS[key].g * (shown.mods[0] || 1));
  }
  function lead(f, c, now) {
    if (!f || !own) return f;
    const p = own.now(now), old = f.men.get(c.id), g = own.glide;
    const to = p && p.man ? p.man : old && old.slice(); if (!to) { led = false; drawn = null; return f; }
    if (drawn && led !== !!p) { g.clear(); g.add({ x: drawn[0], y: drawn[1], z: drawn[2] }, { x: to[0], y: to[1], z: to[2] }); }
    led = !!p; g.fade(c.dt); to[0] += g.x; to[1] += g.y; to[2] += g.z; drawn = to;
    if (old && p) to[4] = (to[4] & F.AIR) | (old[4] & ~F.AIR);
    return Object.assign({}, f, { men: new Map(f.men).set(c.id, to) });
  }
  const pastel = (hex, k) => { _c.setHex(hex); const r = _c.r, g = _c.g, b = _c.b; return _c.setRGB(r + (1 - r) * k, g + (1 - g) * k, b + (1 - b) * k).getHex(); };
  function draw(c, f) {
    const look = N.LOOK[key], t = performance.now() / 1000, g0 = N.WORLDS[key].g;
    const ev = k => f.ev.find(d => d[0] === k);
    const reno = ev('reno'), king = ev('king');
    const health=c.s.pl[c.id]?.hp;
    if(health!==undefined && health<fx.health && c.s.ph==='play'){
      G.shake=Math.max(G.shake||0,.32);
      LM.sfx.play('impact_flesh',.5);
    }
    fx.health=health;
    // plots: shaking before they go, then down along the shared path
    for (let i = 0; i < plots.length; i++) {
      const P = L.plots[i], v = plots[i], st = f.plots.get(i) || { st: 0 }, warn = st.st === 1;
      if (st.st >= 2) { const a = N.fallAt(st, f.t - st.t0, g0), q = N.quatXZ(a.rx, a.rz); v.g.position.set(P.x, a.y, P.z); v.g.quaternion.set(q[0], q[1], q[2], q[3]); v.g.visible = a.y > -120; }
      else { v.g.position.set(P.x + (warn ? Math.sin(t * 47 + i) * .05 : 0), -v.top, P.z); v.g.quaternion.set(0, 0, 0, 1); v.g.visible = true; }
      const surge=f.ev.find(d=>d[0]==='surge');
      const charged=surge && (f.t-surge[1])%3>2;
      v.frame.visible = charged || warn || !!(king && king[3] === i);
      for (const m of v.frame.children) { m.material.color.setHex(warn ? 0xff3b3b : charged ? 0x27ffff : 0xffc534); m.material.opacity = warn ? .5 + .45 * Math.sin(t * 14) : .9; }
      if (v.owner !== L.own[i]) {
        const old=v.tag, id=L.own[i], p=c.s.pl[id];
        v.owner=id;
        v.tag=E.label(p ? p.nm+'’s' : 'For sale', p ? '#'+G.colorOf((p.cl|0)%10).toString(16).padStart(6,'0') : '#ccc');
        v.tag.position.copy(old.position); v.g.remove(old); E.disposeLabel(old); v.g.add(v.tag);
      }
      v.tag.scale.set(3.6,.9,1); v.tag.position.y=v.top+5;
      v.tag.visible = st.st < 2 && !!v.owner;
    }
    // houses
    for (const m of inst) m.count = 0;
    const owners = L.own;
    for (const [, k] of f.blocks) {
      const kd = k[1] >> 2 & 7, half = k[1] & N.HALF ? 1 : 0, windows = !half && kd<2 && base[k[0]] && Math.abs(base[k[0]][3]-S.LH*2.5)<.01, m = inst[windows?2*KINDS+kd:kd + half * KINDS]; if (!m || m.count >= m.instanceMatrix.count) continue;
      const pl = k[1] >> 5 & 15, owner = owners[pl], who = owner && c.s.pl[owner];
      const wall = who ? pastel(c.color((who.cl | 0) % 10), .5) : [0xf2d8a8, 0xd9e6f2, 0xf0c9c0, 0xdde8c8][pl % 4];
      let col = kd === 4 ? look.roofs[pl % look.roofs.length] : kd === 5 ? look.chimney : wall;
      if (k[1] & 1) col = _c.setHex(col).lerp(_c2, .45).getHex();
      let x = k[2], y = k[3], z = k[4];
      if (k[1] & 1 && !half) x += Math.sin(t * 41 + k[0]) * .01;
      if (reno && reno[3] === pl && f.t < reno[4]) { x += Math.sin(t * 53 + k[0]) * .05; z += Math.cos(t * 49 + k[0]) * .05; }
      const st = f.plots.get(pl); if (st && st.st === 1) x += Math.sin(t * 47 + pl) * .05;
      _m.compose(_v.set(x, y, z), _q.set(k[5], k[6], k[7], k[8]), _s.set(1, 1, 1)); m.setMatrixAt(m.count, _m); m.setColorAt(m.count, _c.setHex(col)); m.count++;
    }
    for (const m of inst) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // props
    for (const [id, k] of f.shots) {
      let g = shots.get(id);
      if (g && g.userData.type !== k[1]) { root.remove(g); shots.delete(id); g = null; }
      if (!g) { g = propModel(k[1]); g.userData.type = k[1]; root.add(g); shots.set(id, g); }
      g.position.set(k[2], k[3], k[4]); g.quaternion.set(k[5], k[6], k[7], k[8]);
      if (N.PROPS[k[1]].id === 'parcel') { const l = g.getObjectByName('light'); if (l) l.visible = Math.sin(t * 18) > 0; }
    }
    for (const [id, g] of shots) if (!f.shots.has(id)) { E.fx('poof', [g.position.x, g.position.y, g.position.z]); root.remove(g); shots.delete(id); }
    // people, with whatever the events gave them
    const people = new Map(f.men), C = f.crane, Cp = L.crane;
    if (C && c.s.pl[C[0]]) people.set(C[0], [Cp.x - 1, Cp.y - 1.3, Cp.z + .6, C[4], 0, 0, 0]);
    for (const [id, m] of people) {
      const pl = c.s.pl[id]; if (!pl) continue;
      let v = men.get(id); const Lk = c.look(id);
      if (v && v.key !== Lk.key) { dropMan(id); v = null; }
      if (!v) { v = { g: new T.Group(), key: Lk.key, ch: E.makeChar(Lk.color, Lk.opts), tag: E.label(c.name(id), '#' + c.color((pl.cl | 0) % 10).toString(16).padStart(6, '0')), step: 0, kit: {} }; v.tag.position.y = 2.15; v.g.add(v.ch, v.tag); root.add(v.g); men.set(id, v); }
      v.g.position.set(m[0], m[1], m[2]); v.ch.rotation.y = m[3]; const air = !!(m[4] & F.AIR);
      E.animChar(v.ch, m[5], c.dt, 0, false, { air, vy: m[6], pitch: 0 }); // Plant the feet, throw the arms out, then recover through a crouch.
      const hit=!!(m[4]&F.HIT);
      if(hit && !v.wasHit){ v.age=0; v.side=Math.cos(m[3])>=0?1:-1; }
      v.wasHit=hit; v.age=(v.age??1)+c.dt;
      if(v.age<.82){
        const u=v.ch.userData, a=v.age/.82, brace=Math.sin(Math.PI*Math.sqrt(a)), dip=Math.sin(Math.PI*a)**2;
        u.waist.rotation.z=v.side*.38*brace;
        u.waist.rotation.x=.44*brace-.7*dip;
        u.armL.rotation.z=-1.3*brace; u.armR.rotation.z=1.3*brace;
        u.armL.rotation.x=.86*brace; u.armR.rotation.x=.58*brace;
        u.neck.rotation.x=-.25*brace;
      }
      v.tag.visible = id !== c.id; v.ch.visible = !(id === c.id && cam && cam.d < .9);
      for (const [flag, name, y] of [[F.PARCEL, 'parcel', 2.35], [F.CROWN, 'crown', 2.05], [F.BLOW, 'blower', 1.1]]) {
        const on = !!(m[4] & flag) || name === 'blower' && !!ev('blower') && !(m[4] & F.ISLE) && pl.al === 1;
        let o = v.kit[name]; if (on && !o) { o = v.kit[name] = model(name); o.scale.setScalar(name === 'parcel' ? .7 : 1); v.g.add(o); }
        if (o) { o.visible = on; o.position.set(name === 'blower' ? Math.cos(m[3]) * .35 : 0, y, name === 'blower' ? -Math.sin(m[3]) * .35 : 0); o.rotation.y = m[3]; if (name === 'parcel') { const l = o.getObjectByName('light'); if (l) l.visible = Math.sin(t * 18) > 0; } }
      }
      if (m[4] & F.BLOW && Math.random() < c.dt * 14) { const d = J.dir(m[3], 0); burst([m[0] - d[0] * 1.2, m[1] + 1, m[2] - d[2] * 1.2], [0xc98b2a, 0x9fbf3a, 0xd9a441], 2, 5, .22); }
      if (m[4] & F.ZAP && Math.random() < c.dt * 20) burst([m[0], m[1] + 1, m[2]], [0xffb526, 0xffffff], 2, 4, .15);
      if (!air) { if (v.air > .35) LM.sfx.at('land', m[0], m[1], m[2], .8, 'hl' + id); v.air = 0; v.step += m[5] * c.dt; if (v.step > 2.1) { v.step = 0; LM.sfx.at(key === 'hcrater' ? 'step_concrete' : 'step_grass', m[0], m[1], m[2], id === c.id ? .45 : .75, 'hs' + id); } } else v.air = (v.air || 0) + c.dt;
    }
    for (const id of [...men.keys()]) if (!people.has(id)) dropMan(id);
    effects(c, f, people, t);
  }
  // The twister, the HOA drone, the crown, the rope, the subwoofer and the crane's aim.
  function effects(c, f, people, t) {
    if (!fx) return;
    const ev = k => f.ev.find(d => d[0] === k), tw = ev('tornado'), hoa = ev('hoa'), king = ev('king'), feud = ev('feud'), noisy = ev('noisy'), C = f.crane;
    fx.twister.visible = !!tw;
    if (tw) {
      const k = (f.t - tw[1]) / Math.max(.1, tw[2] - tw[1]), [x, z] = N.twisterAt(tw.slice(3), k), sc = clamp(Math.min(k * 10, (1 - k) * 10), .05, 1);
      fx.twister.position.set(x, 0, z); fx.twister.scale.set(sc, 1, sc); fx.twister.rotation.y = t * 5;
      for (const m of fx.twister.children) if (m.name === 'debris') { const a = m.userData.a + t * 3; m.position.set(Math.cos(a) * m.userData.r, m.userData.y + Math.sin(t * 2 + a) * .5, Math.sin(a) * m.userData.r); m.rotation.set(a, a * .7, 0); }
    }
    const shell=ev('mortar'), mark=shell && shell[4];
    fx.target.visible=!!(mark && mark.length);
    if(fx.target.visible){
      fx.target.position.set(mark[0],.1,mark[1]);
      fx.target.material.opacity=.7+.3*Math.sin(t*19);
    }
    fx.rain.visible=!!ev('acid');
    if(fx.rain.visible){
      const mat=new T.Matrix4();
      for(let i=0;i<360;i++) fx.rain.setMatrixAt(i,mat.makeTranslation(
        ((i*.61803399)%1-.5)*2*L.hx,16-(i*5.71+t*18)%16,((i*.41157)%1-.5)*2*L.hz));
      fx.rain.instanceMatrix.needsUpdate=true;
    }
    // the drone hovers over the street and darts at whoever breaks the rule
    fx.drone.visible = !!hoa; fx.beam.visible = false;
    if (hoa) {
      const zap = (hoa[4] || []).filter(z => f.t - z[1] < 1.1).pop(), who = zap && people.get(zap[0]), to = who ? [who[0]+3, who[1] + 4.5, who[2]+3] : [Math.sin(t * .4) * 6, 9, Math.cos(t * .3) * 4];
      const d = fx.drone.position, k = 1 - Math.exp(-c.dt * (who ? 6 : 1.5)); d.set(d.x + (to[0] - d.x) * k, d.y + (to[1] - d.y) * k, d.z + (to[2] - d.z) * k);
      fx.drone.rotation.y = who ? Math.atan2(who[0]-d.x,who[2]-d.z) : t*.6;
      const turret=fx.drone.getObjectByName('turret');
      if(who) turret.lookAt(who[0],who[1]+1.2,who[2]); else turret.rotation.set(.5,0,0);
       for (const r of fx.drone.children) if (r.name === 'rotor') r.rotation.y = t * 40; const l = fx.drone.getObjectByName('light'); if (l) l.visible = Math.sin(t * 9) > 0;
      if (who && f.t - zap[1] < .35) { const a = fx.beam.geometry.attributes.position; const tip=turret.localToWorld(_v.set(0,0,1)); a.setXYZ(0,tip.x,tip.y,tip.z); a.setXYZ(1, who[0], who[1] + 1.2, who[2]); a.needsUpdate = true; fx.beam.visible = true; }
    }
    fx.crown.visible = !!king;
    if (king && L.plots[king[3]]) { const P = L.plots[king[3]], st = f.plots.get(king[3]); fx.crown.position.set(P.x + 3, (st && st.st >= 2 ? -50 : 4.5) + Math.sin(t * 2) * .3, P.z + P.face * 3); fx.crown.rotation.y = t * 1.5; fx.crown.scale.setScalar(2.2); }
    // a sagging rope between the two who fell out
    const a = feud && people.get(feud[3]), b = feud && people.get(feud[4]);
    fx.rope.visible = !!(a && b);
    if (a && b) { const pos = fx.rope.geometry.attributes.position, d = Math.hypot(a[0] - b[0], a[2] - b[2]); for (let i = 0; i <= 12; i++) { const k = i / 12, sag = Math.max(0, 4.5 - d) * .35 * Math.sin(k * pi); pos.setXYZ(i, a[0] + (b[0] - a[0]) * k, a[1] + 1 + (b[1] - a[1]) * k - sag, a[2] + (b[2] - a[2]) * k); } pos.needsUpdate = true; }
    const n = noisy && people.get(noisy[3]); fx.speaker.visible = !!n;
    if (n) { fx.speaker.position.set(n[0] + Math.cos(n[3]) * .5, n[1] + 1.2, n[2] - Math.sin(n[3]) * .5); fx.speaker.rotation.y = n[3]; fx.speaker.scale.setScalar(1 + Math.max(0, .25 - (f.t - noisy[4])) * 1.5); }
    const now = performance.now() / 1000;
    for (const r of fx.rings) { const k = (now - r.t) / .7; r.m.visible = k >= 0 && k < 1; if (r.m.visible) { r.m.position.set(r.p[0], r.p[1], r.p[2]); r.m.scale.setScalar(.5 + k * r.size); r.m.material.opacity = .8 * (1 - k); } }
    // the crane's aiming mark, for whoever has the permit
    const me = C && C[0] === c.id && c.s.ph === 'play';
    fx.ring.visible = !!me;
    if (me) { const at = N.aim(f.blocks.values(), L, c.G.me.yaw, c.G.me.pitch); fx.ring.position.set(at.p[0] + at.n[0] * .05, at.p[1] + at.n[1] * .05, at.p[2] + at.n[2] * .05); fx.ring.quaternion.setFromUnitVectors(_v.set(0, 0, 1), _s.set(...at.n)); fx.ring.scale.setScalar(1.3); fx.ring.material.color.setHex(C[2] > 0 || !C[1] ? 0xff6152 : at.id < 0 ? 0xc9ccd6 : 0xffda55); }
  }

  // ---------- camera ----------
  function solid(from, dir, want) {
    // Looking up at the drone must not pull the camera underneath the lawn.
    let d = dir[1]<0 && from[1]>.3 ? Math.min(want,(from[1]-.3)/-dir[1]) : want;
    const hit = shown && N.rayBlocks(shown.blocks.values(), from, dir, want + .3); if (hit) d = Math.min(d,hit.t-.3);
    // Keep the chase camera from looking through a narrow doorway from across the room.
    for(const side of [-1,1]){
      const w=side*(S.gap+.14);
      const edge=N.rayBlocks(shown.blocks.values(),[from[0]+dir[2]*w,from[1],from[2]-dir[0]*w],dir,d);
      if(edge && edge.t>1.2)d=Math.min(d,edge.t-.24);
    }
    return Math.max(.4, d);
  }
  const onCrane = (s, id) => !!(shown && shown.crane && shown.crane[0] === id && s.ph !== 'end');
  function camera(c, sh) {
    const cm = E.camera, m = c.G.me, dt = c.dt, s = c.s, me = s.pl[c.id];
    if (Math.abs(cm.fov - 68) > .05) { cm.fov = 68; cm.updateProjectionMatrix(); }
    if (!shown || !L) { cm.position.set(26, 20, 30); cm.lookAt(0, 0, 0); return; }
    if (onCrane(s, c.id)) {   // the permit: you sit in the crane's cab and can only aim
      const C = L.crane; m.yaw = clamp(Math.atan2(Math.sin(m.yaw), Math.cos(m.yaw)), -1, 1); m.pitch = clamp(m.pitch, -1, .15);
      cm.position.set(...C.eye); cm.rotation.set(m.pitch + sh[1], m.yaw + sh[0], sh[2], 'YXZ'); cam = null; return;
    }
    if (c.wheel) dist = clamp(dist + c.wheel * .8, 2, 13);
    const playing = me && me.al === 1, mine = shown.men.get(c.id);
    if (!playing && s.ph === 'play') {
      const list = Object.keys(s.pl).filter(id => s.pl[id].al === 1 && shown.men.has(id) && !(shown.men.get(id)[4] & F.ISLE));
      if (c.next && list.length) { c.G.specId = list[(list.indexOf(c.G.specId) + 1) % list.length]; cam = null; }
      if (c.back || !list.includes(c.G.specId)) { if (c.G.specId) cam = null; c.G.specId = ''; }
    } else c.G.specId = '';
    const spec = c.G.specId, f = spec ? shown.men.get(spec) : mine;
    if (!f) { cm.position.set(26, 20, 30); cm.lookAt(0, 0, 0); return; }
    m.x = f[0]; m.y = f[1]; m.z = f[2];
    if (!cam || Math.hypot(f[0] - cam.x, f[1] + 1.7 - cam.y, f[2] - cam.z) > 8) { cam = { x: f[0], y: f[1] + 1.7, z: f[2], d: dist }; }
    const k = 1 - Math.exp(-dt * 16); cam.x += (f[0] - cam.x) * k; cam.y += (f[1] + 1.7 + clamp(m.pitch*1.5,0,.84) - cam.y) * k; cam.z += (f[2] - cam.z) * k;
    const yaw = m.yaw + sh[0], pitch = clamp(m.pitch, -1.35, 1.1) + sh[1], d = J.dir(yaw, pitch).map(v => -v), room = solid([cam.x, cam.y, cam.z], d, dist);
    cam.d = room < cam.d ? room : cam.d + (Math.min(room, dist) - cam.d) * (1 - Math.exp(-dt * 6));
    cm.position.set(cam.x + d[0] * cam.d, cam.y + d[1] * cam.d, cam.z + d[2] * cam.d); cm.rotation.set(pitch, yaw, sh[2], 'YXZ');
  }

  // ---------- your controls ----------
  function control(c) {
    const { IN, m, s, me } = c, K = IN.keys, i = N.blank(), edge = [0, 0, 0], crane = onCrane(s, c.id);
    let x = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + IN.jx, z = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) - IN.jy; const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; }
    if (crane) {   // the crane: aim, choose what to throw, fire
      const by = IN.edge.b ? 1 : IN.edge.q ? -1 : IN.wheel ? (IN.wheel > 0 ? 1 : -1) : 0;
      if (by) { prop = (prop + by + N.CRANE.length) % N.CRANE.length; LM.sfx.play('swap', .5); } IN.wheel = 0;
      if (IN.pick >= 0 && IN.pick < N.CRANE.length) prop = IN.pick;
      i.act = IN.fire ? 1 : 0; if (IN.edge.a) edge[1] = 1;
    } else if (!c.spec && me && me.al === 1) {
      const sy = Math.sin(m.yaw), cy = Math.cos(m.yaw); i.mx = cy * x - sy * z; i.mz = -sy * x - cy * z;
      i.jump = K.Space || IN.jhold ? 1 : 0; if (IN.edge.j) edge[0] = 1;
      i.run = K.ShiftLeft || K.ShiftRight || IN.run || IN.outer ? 1 : 0;
      i.act = IN.fire || K.KeyE ? 1 : 0; if (IN.edge.a) edge[1] = 1;
    } else if (me && me.al !== 1 && shown && shown.men.get(c.id) && shown.men.get(c.id)[4] & F.ISLE) {   // walking about the Motel
      const sy = Math.sin(m.yaw), cy = Math.cos(m.yaw); i.mx = cy * x - sy * z; i.mz = -sy * x - cy * z; i.jump = K.Space || IN.jhold ? 1 : 0; if (IN.edge.j) edge[0] = 1;
    }
    i.yaw = m.yaw; i.pitch = m.pitch; i.prop = prop;
    let changed = false;
    X.BTN.forEach((k, b) => { const on = i[k] ? 1 : 0; if (edge[b] || (on && !held[b])) { counts[b] = (counts[b] + 1) & 7; changed = true; } if (on !== held[b]) changed = true; held[b] = on; });
    const a = X.packInput(i, counts), o = sent, now = performance.now(); let aim = false; last = a;
    if (!o || Math.hypot(o[1] - a[1], o[2] - a[2]) > .3 || (o[1] || o[2]) && !(a[1] || a[2]) || o[6] !== a[6]) changed = true;
    else if (now - sentAt > 33 && a.some((v, k) => v !== o[k])) aim = true;
    if (changed || aim) { sent = a; sentAt = now; }
    return { a: own ? a.concat(own.input(a, now / 1000)) : a, changed, aim };
  }

  // ---------- words ----------
  const left = s => Object.values(s.pl).filter(p => p.t === 'v');
  const evList = () => shown ? shown.ev.filter(d => N.EVENTS[d[0]]) : [];
  Object.assign(X, {
    frame, camera, control, close,
    rest() { held.fill(0); last = last ? [0, 0, 0, last[3], last[4], last[5], last[6]] : X.packInput(N.blank(), counts); return own ? last.concat(own.input(last, performance.now() / 1000)) : last; },
    event(e, c) {
      const k = e[1], s = c.s;
      if (k === 'jx') { c.toast('Couldn’t load the physics engine. Check the connection and try again.'); return true; }
      if (k !== 'k') return false;
      const [, , vic, by, x, y, z] = e, me = vic === c.id;
      c.feed(by ? c.name(by) + ' knocked out ' + c.name(vic) : c.name(vic) + (e[7]==='fall'?' fell off the map':' ran out of HP'));
      if (key) E.fx('poof', [x, y, z]);
      if (me) { c.say(e[7]==='fall'?'Over the edge':'Out of HP', 'You are at the Motel. ' + (c.touch ? 'Tap Watch to follow the others' : 'Click to watch the others')); if (G) G.shake = .5; }
      else if (by === c.id) c.mark(true);
      return true;
    },
    go: t => t === 'v' ? ['Welcome to the neighbourhood!', '100 HP · Over the edge means instant elimination'] : ['Watch from the Motel', 'You move in next round'],
    role: (t, touch) => t === 'v' ? ['You have a house', 'Something goes wrong every few seconds. Don’t fall off'] : ['You move in next round', 'Wait at the Motel'],
    over(s, name) {
      const o = Array.isArray(s.ho) ? s.ho : ['none'], nm = id => (s.pl[id] && s.pl[id].nm) || 'Somebody';
      return o[0] === 'last' ? [nm(o[1]) + ' is the last one standing', 'Worst neighbour of the round'] : o[0] === 'time' ? [o[1] + (o[1] === 1 ? ' neighbour made it' : ' neighbours made it'), 'They held on until the end'] : ['Nobody made it', 'The neighbourhood won'];
    },
    top(s) {
      if (s.ph === 'pre' && !N.engine.R) return '<span>Loading physics…</span>';
      const n = left(s), plotsLeft = shown && L ? L.plots.length - shown.plots.size + [...shown.plots.values()].filter(p => p.st === 1).length : 0;
      return `<span>${n.filter(p => p.al === 1).length}/${n.length} neighbours left</span>` + (evList().some(d => d[0] === 'evict') ? `<span>${plotsLeft} plots left</span>` : '');
    },
    stats(me, id, touch) {
      if (!shown || !L) return '';
      const esc = v => String(v).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
      const chips = evList().map(d => { const D = N.EVENTS[d[0]], s = d[0] === 'evict' ? '' : ' ' + Math.max(0, Math.ceil(d[2] - shown.t)) + 's'; return `<span class="hood-ev" style="background:${D.c};color:${lettering(D.c)}">${esc(D.n + (d[0] === 'hoa' ? ': ' + (N.RULES[d[3]] || '') : '') + s)}</span>`; }).join('');
      const C = shown.crane;
      if (C && C[0] === id) { const d = N.PROPS[N.CRANE[prop]]; return `<div class="stat"><b>Demolition permit</b> · ${C[1]} shot${C[1] === 1 ? '' : 's'} left</div><div class="stat">${esc(d.n)} · ${C[2] > 0 ? 'Loading ' + C[2].toFixed(1) + ' s' : C[1] ? 'Ready' : 'Done'}</div><div class="stat" style="font-size:13px">${touch ? 'Next changes prop' : 'F, Q or scroll changes prop'}</div>` + chips; }
      const m = shown.men.get(id); if (!m) return chips;
      const i = N.plotAt(L, m[0], m[2]), mine = me.pt === i, owner = i >= 0 && L.own[i], st = i >= 0 && shown.plots.get(i);
      const where = m[4] & F.ISLE ? 'At the Motel' : i < 0 ? 'Over the edge!' : mine ? 'On your own lawn' : owner ? 'On ' + esc((G && G.st && G.st.pl[owner] && G.st.pl[owner].nm) || 'a neighbour') + '’s lawn' : 'On an empty lot';
      const hp=Math.max(0,me.hp??100);
      return `<div class="stat"><b>${hp} HP</b> · ${where}<div style="height:6px;background:#171a26"><div style="height:100%;width:${hp}%;background:${hp>30?'#57e7bd':'#ff5141'}"></div></div></div>` + (st && st.st === 1 ? '<div class="stat" style="color:#ff9d8a">This plot is about to drop. Move!</div>' : m[4] & F.HIT ? '<div class="stat" style="color:#ff9d8a">Knocked off balance</div>' : '') + (chips ? `<div class="stat">${chips}</div>` : '');
    },
    hint(me, id, s) {
      if (!shown || s.ph !== 'play') return '';
      const m = shown.men.get(id), C = shown.crane;
      if (C && C[0] === id) return C[1] ? 'Aim at a house and click to fire' : '';
      if (!m || m[4] & F.ISLE) return '';
      const surge=evList().find(d=>d[0]==='surge');
      if(surge && surge[2]-shown.t>.3) {
        const left=3-(shown.t-surge[1])%3;
        return left<.48?'JUMP NOW!':'Jump in '+left.toFixed(1)+'s';
      }
      if (m[4] & F.PARCEL) return 'It’s ticking! Click to throw it away';
      if (evList().some(d => d[0] === 'blower')) return 'Hold click to blow people away';
      if (m[4] & F.TIED) return 'You are tied to somebody. Pull together, or drag them off';
      if (m[4] & F.CROWN) return 'You are on the crowned lawn: points and healing';
      return '';
    },
    buttons(id, s, alive) { if (!alive) return s.ph === 'play' ? ['Watch', G && G.specId ? 'Island' : ''] : ['', '']; if (s.ph === 'end') return ['', '']; if (onCrane(s, id)) return ['Fire', 'Next prop']; const m = shown && shown.men.get(id); return [m && m[4] & F.PARCEL ? 'Throw' : evList().some(d => d[0] === 'blower') ? 'Blow' : '', '']; },
    crane: (s, id) => onCrane(s, id),
    island: id => !!(shown && shown.men.get(id) && shown.men.get(id)[4] & F.ISLE),
    debug: () => ({ root, key, shown, snaps: snaps.length, blocks: inst.reduce((n, m) => n + m.count, 0), shots: shots.size, men: men.size, plots: plots.length, fx, cam, prop, banner, L, own }),
  });
  LM.hood.pubFrame = function (W, o) {   // the host's own events and crane, in the wire's form, for its own screen
    const C = W.crane; o.crane = C ? [C.id, C.shots, C.cool, C.prop, C.yaw, C.pitch] : null;
    o.ev = W.ev.map(e => { const d = [e.k, e.t0, Math.min(e.t1, 9999)]; return d.concat(X.EV[e.k].wire ? X.EV[e.k].wire(e) : []); });
  };
})();
