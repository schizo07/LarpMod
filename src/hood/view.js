// Worst Neighbours Ever: how things look. Gear, props, lots and whatever events have done to them, the rising sea. Built
// in code like the rest of LarpMod: clear colour blocks, dark seams, thin highlights, and an ink line round anything
// small enough to be picked up. client.js decides what is on screen and where.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, J = LM.Jenga, N = LM.Hood, S = N.S, T = window.THREE, pi = Math.PI, INK = 0x171925;
  const keep = new Set(), geo = g => { keep.add(g); return g; };
  let key = '';
  const V = N.View = {};
  function part(g, geom, color, x, y, z, tex) { const m = new T.Mesh(geo(geom), tex ? E.texMat(color, tex) : E.mat(color)); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
  // A small set of drawing pens for hand-held things. Every piece gets a slightly bigger dark one behind it, drawn
  // inside out, which reads as an ink line from any side.
  const hullMat = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
  function pens(g, line) {
    const w = line || .022, hull = new T.Group(); hull.name = 'hull'; g.add(hull);
    const put = (geom, c, x, y, z, r) => {
      const m = part(g, geom, c, x, y, z); if (r) m.rotation.set(r[0] || 0, r[1] || 0, r[2] || 0);
      geom.computeBoundingBox(); const s = geom.boundingBox.getSize(new T.Vector3()), h = new T.Mesh(geom, hullMat);
      h.position.copy(m.position); h.rotation.copy(m.rotation); h.scale.set(1 + 2 * w / Math.max(.02, s.x), 1 + 2 * w / Math.max(.02, s.y), 1 + 2 * w / Math.max(.02, s.z)); hull.add(h); return m;
    };
    return {
      box: (a, b, c, x, y, z, col, r) => put(new T.BoxGeometry(a, b, c), col, x, y, z, r),
      rod: (r0, r1, h, x, y, z, col, r, n) => put(new T.CylinderGeometry(r0, r1, h, n || 10), col, x, y, z, r),
      ball: (r, x, y, z, col, s) => { const m = put(new T.SphereGeometry(r, 12, 9), col, x, y, z); if (s) { m.scale.set(...s); const h = hull.children[hull.children.length - 1]; h.scale.multiply(m.scale); } return m; },
      cone: (r, h, x, y, z, col, ro, n) => put(new T.ConeGeometry(r, h, n || 10), col, x, y, z, ro),
      ring: (r, t, x, y, z, col, ro) => put(new T.TorusGeometry(r, t, 6, 18), col, x, y, z, ro),
      raw: put,
    };
  }
  // Merges the ink pieces, so a prop is two or three draws however many parts it has.
  function seal(g) {
    const hull = g.children.find(o => o.name === 'hull');
    if (hull && hull.children.length) {
      const b = new LM.Art.Batch('paint', false); for (const o of hull.children) { o.updateMatrix(); b.add(o.geometry, o.matrix, 0xffffff); }
      const m = new T.Mesh(geo(b.geometry()), hullMat); m.name = 'ink'; g.remove(hull); g.add(m);
    }
    const batch = LM.Art.bakeParts(g); if (batch) { keep.add(batch.geometry); keep.add(batch.material); }
    return g;
  }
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
    flamingo(g) {
      const p = pens(g), pink = 0xff6fa8, deep = 0xd83f7f;
      p.ball(.3, 0, .2, .05, pink, [.8, .82, 1.35]); p.ball(.2, 0, .27, .33, deep, [.7, .6, 1.1]);
      for (const s of [-1, 1]) { p.ball(.2, s * .2, .24, .1, 0xff93bf, [.3, .72, 1.3]); p.rod(.024, .024, .74, s * .08, -.37, .05, 0x2b2e3a); p.box(.12, .035, .2, s * .08, -.72, .01, 0x2b2e3a); }
      p.rod(.055, .075, .5, 0, .55, -.3, pink, [.24, 0, 0]); p.ball(.13, 0, .86, -.37, pink, [.85, 1, 1.05]); p.cone(.066, .24, 0, .82, -.53, 0xffefcf, [-pi / 2 - .35, 0, 0]); p.cone(.045, .13, 0, .765, -.63, INK, [-pi / 2 - .8, 0, 0]);
      for (const s of [-1, 1]) p.ball(.028, s * .1, .9, -.42, INK);
    },
    bin(g) {
      const p = pens(g, .026), a = 0x3d8b4b, b = 0x2a5f37;
      p.box(.76, 1.06, .84, 0, -.03, 0, a); p.box(.86, .12, .96, 0, .56, -.01, b); p.box(.8, .07, .86, 0, .64, .02, 0x4ba45c); p.box(.62, .07, .1, 0, .62, .5, INK);
      for (const s of [-1, 1]) { p.rod(.15, .15, .1, s * .36, -.45, .4, INK, [0, 0, pi / 2], 12); p.rod(.06, .06, .12, s * .37, -.45, .4, 0xb9bfce, [0, 0, pi / 2], 8); p.box(.05, .9, .045, s * .26, -.03, -.435, 0x63bb73); }
      p.box(.34, .34, .03, 0, .08, -.44, 0xfff2d2); p.box(.2, .07, .03, 0, .08, -.46, b, [0, 0, .7]); p.box(.2, .07, .03, 0, .08, -.46, b, [0, 0, -.7]);
    },

    // ---------- gear, gripped at the origin and pointing along -z ----------
    bat(g) {
      const p = pens(g), wood = 0xe9bd76, hot = 0xe8473c;
      p.rod(.034, .034, .3, 0, 0, -.06, 0x2b3a63, [pi / 2, 0, 0], 8); for (let i = 0; i < 4; i++) p.rod(.041, .041, .022, 0, 0, .05 - i * .067, 0xfff2d2, [pi / 2, 0, 0], 8); p.ball(.052, 0, 0, .1, INK);
      p.box(.15, .075, .64, 0, 0, -.54, wood); p.box(.11, .055, .16, 0, 0, -.2, wood); p.box(.05, .036, .62, 0, .05, -.54, 0xf8dca6);
      p.box(.156, .02, .16, 0, .045, -.42, hot); p.box(.156, .02, .035, 0, .047, -.55, hot); p.box(.158, .082, .06, 0, 0, -.85, 0xb8864a);
    },
    gavel(g) {
      const p = pens(g), wood = 0x8a4628, gold = 0xffc534;
      p.rod(.036, .046, .62, 0, 0, -.24, wood, [pi / 2, 0, 0], 8); p.rod(.05, .05, .06, 0, 0, .06, gold, [pi / 2, 0, 0], 8);
      p.rod(.2, .2, .4, 0, 0, -.62, wood, null, 12); for (const s of [-1, 1]) { p.rod(.222, .222, .08, 0, s * .17, -.62, gold, null, 12); p.rod(.17, .19, .05, 0, s * .235, -.62, 0x5e2b18, null, 12); }
      p.rod(.206, .206, .05, 0, 0, -.62, 0xb8683c, null, 12); p.box(.1, .13, .03, 0, 0, -.83, 0xfff2d2);
    },
    rocket(g) {
      const p = pens(g), red = 0xe8473c, cream = 0xffefcf;
      p.rod(.115, .115, .86, 0, .04, -.22, red, [pi / 2, 0, 0], 12); for (const z of [-.6, -.24, .12]) p.rod(.13, .13, .05, 0, .04, z, cream, [pi / 2, 0, 0], 12); p.rod(.15, .118, .1, 0, .04, -.68, INK, [-pi / 2, 0, 0], 12); p.rod(.09, .15, .13, 0, .04, .26, INK, [-pi / 2, 0, 0], 12);
      p.box(.055, .2, .08, 0, -.12, -.02, 0x2b3a63); p.box(.05, .17, .06, 0, -.11, -.36, 0x2b3a63); p.box(.05, .11, .15, 0, .2, -.12, 0x2b3a63); p.box(.022, .05, .12, 0, .27, -.12, 0xffc534);
      p.cone(.085, .17, 0, .04, -.8, 0xffc534, [-pi / 2, 0, 0], 8); for (let i = 0; i < 3; i++) p.box(.026, .026, .1, .112, .09 - i * .05, .02, 0xffc534);
    },
    snow(g) { const p = pens(g); p.ball(.135, 0, 0, -.1, 0xf4faff); p.ball(.05, .07, .07, -.15, 0xcfe4f5); p.ball(.04, -.08, -.02, -.17, 0xcfe4f5); p.ball(.036, .01, -.08, -.18, 0xffffff); },
    rod(g) {
      const p = pens(g, .016);
      p.rod(.034, .04, .34, 0, 0, .02, 0x6b3f26, [pi / 2, 0, 0], 8); p.rod(.02, .03, .62, 0, .02, -.46, 0x2bb3a3, [pi / 2 - .07, 0, 0], 7); p.rod(.01, .018, .62, 0, .11, -1.05, 0xfff2d2, [pi / 2 - .22, 0, 0], 6);
      p.rod(.09, .09, .06, .07, -.03, -.13, 0xc9ccd6, [0, 0, pi / 2], 12); p.rod(.05, .05, .08, .075, -.03, -.13, 0xe8473c, [0, 0, pi / 2], 10); p.box(.02, .1, .02, .12, -.08, -.13, INK); p.ball(.024, .13, -.13, -.13, 0xffc534);
      for (const [y, z] of [[.02, -.28], [.05, -.6], [.1, -.9], [.18, -1.3]]) p.ring(.026, .008, 0, y + .035, z, 0xc9ccd6);
      p.rod(.004, .004, .34, 0, .02, -1.34, 0xfff2d2, null, 4); p.ball(.035, 0, -.16, -1.34, 0xe8473c);
    },
    peel(g) {
      const p = pens(g), y = 0xffd93b;
      p.rod(.028, .055, .16, 0, .15, 0, 0x8a6a2a, null, 7); p.cone(.1, .16, 0, .08, 0, y, null, 7);
      for (let i = 0; i < 4; i++) { const a = i * pi / 2 + .4, c = Math.cos(a), s = Math.sin(a); p.box(.3, .036, .12, c * .19, .035, s * .19, y, [0, -a, -.16]); p.box(.22, .02, .06, c * .2, .058, s * .2, 0xfff2b0, [0, -a, -.16]); p.box(.06, .05, .08, c * .345, .015, s * .345, 0x8a6a2a, [0, -a, 0]); }
    },
    potion(g) {
      const p = pens(g), v = 0xb05cff;
      p.ball(.15, 0, 0, -.1, v, [1, .92, 1]); p.rod(.055, .07, .14, 0, .17, -.1, 0xd9b8ff); p.rod(.075, .075, .035, 0, .25, -.1, 0xfff2d2); p.rod(.045, .05, .08, 0, .3, -.1, 0x9b6b3f);
      p.box(.12, .1, .02, 0, 0, -.25, 0xfff2d2); p.cone(.03, .06, -.028, .012, -.268, INK, [0, 0, pi / 2], 3); p.cone(.03, .06, .028, -.012, -.268, INK, [0, 0, -pi / 2], 3); p.ball(.03, -.07, .07, -.2, 0xf0dcff);
    },
    shield(g) { const p = pens(g); p.rod(.15, .15, .4, 0, 0, -.1, 0xbfe9ff, [0, 0, pi / 2], 14); for (const s of [-1, 1]) p.rod(.055, .055, .03, s * .2, 0, -.1, 0xb98a58, [0, 0, pi / 2], 10); for (let i = 0; i < 14; i++) { const a = i * 2.4; p.ball(.036, (i % 5 - 2) * .078, Math.cos(a) * .145, -.1 + Math.sin(a) * .145, 0xeaf8ff); } },
    food(g) {
      const p = pens(g);
      p.box(.46, .12, .32, 0, 0, -.14, 0xe8473c); p.box(.5, .045, .36, 0, .06, -.14, 0xfff2d2); p.box(.42, .06, .28, 0, .085, -.14, 0xf6c04e); for (const s of [-1, 1]) p.box(.08, .05, .16, s * .28, .03, -.14, 0xfff2d2);
      for (let i = 0; i < 7; i++) p.ball(.034, (i % 4 - 1.5) * .09, .12, -.2 + (i >> 2) * .12, [0xd98a2b, 0x6fae4e, 0xffe08a][i % 3], [1, .6, 1]);
    },
    brolly(g) {
      const p = pens(g, .018); p.rod(.018, .018, 1.25, 0, .45, 0, 0x2b2e3a, null, 6); p.rod(.034, .034, .16, 0, -.16, 0, 0x8a4628, null, 8);
      const n = 8; for (let i = 0; i < n; i++) { const m = p.raw(new T.ConeGeometry(.92, .36, 3, 1, true, i / n * 2 * pi, 2 * pi / n), i % 2 ? 0xfff2d2 : 0xe8473c, 0, 1, 0); m.material = E.mat(i % 2 ? 0xfff2d2 : 0xe8473c, { side: T.DoubleSide }); } p.cone(.03, .14, 0, 1.24, 0, 0xffc534);
    },
    shoes(g) { const p = pens(g, .014); for (const s of [-1, 1]) { p.box(.13, .07, .31, s * .11, .035, -.03, 0xfff2d2); p.box(.12, .1, .24, s * .11, .11, 0, 0x2f7bff); p.box(.125, .05, .1, s * .11, .1, -.12, 0x2f7bff); p.box(.135, .03, .12, s * .11, .12, .01, 0xffd93b, [.5, 0, 0]); p.box(.12, .1, .05, s * .11, .17, .1, 0xe8473c); } },
    boots(g) { const p = pens(g, .014); for (const s of [-1, 1]) { p.box(.17, .1, .34, s * .13, .05, -.03, 0x5a5f7c); p.box(.15, .2, .2, s * .13, .19, .02, 0xe8ecff); p.rod(.09, .09, .05, s * .13, .26, .02, 0xb28cff, null, 10); p.box(.16, .05, .1, s * .13, .11, -.14, 0xb28cff); for (const z of [-.12, .06]) p.box(.18, .03, .05, s * .13, .005, z, INK); } },

    // ---------- set pieces ----------
    crate(g) {
      const p = pens(g, .03), a = 0xd9a45a, b = 0x8a5a2c, t = 0xffcf3f;
      p.box(.86, .7, .86, 0, .36, 0, a); for (const y of [.06, .66]) p.box(.94, .1, .94, 0, y, 0, b); for (const x of [-1, 1]) for (const z of [-1, 1]) p.box(.12, .7, .12, x * .41, .36, z * .41, b);
      for (const s of [-1, 1]) { p.box(.26, .3, .04, 0, .36, s * .44, t); p.box(.05, .16, .05, 0, .39, s * .455, INK); p.box(.05, .045, .05, 0, .265, s * .455, INK); p.box(.04, .3, .26, s * .44, .36, 0, t); }
    },
    chute(g) {
      const p = pens(g, .03); const n = 8; for (let i = 0; i < n; i++) { const m = p.raw(new T.SphereGeometry(1.15, 3, 5, i / n * 2 * pi, 2 * pi / n, 0, pi * .42), i % 2 ? 0xfff2d2 : 0xe8473c, 0, 1.55, 0); m.material = E.mat(i % 2 ? 0xfff2d2 : 0xe8473c, { side: T.DoubleSide }); }
      for (let i = 0; i < 4; i++) { const a = i * pi / 2 + pi / 4; p.rod(.012, .012, 1.35, Math.cos(a) * .68, 1.3, Math.sin(a) * .68, INK, [Math.sin(a) * .52, 0, -Math.cos(a) * .52], 4); }
    },
    gnome(g) {
      const p = pens(g, .02);
      p.rod(.13, .2, .3, 0, .2, 0, 0x2f6fd0); p.box(.36, .06, .3, 0, .16, 0, 0x5e2b18); p.box(.08, .08, .03, 0, .16, -.17, 0xffc534); for (const s of [-1, 1]) { p.box(.13, .1, .2, s * .09, .04, -.03, INK); p.ball(.06, s * .2, .26, -.05, 0xf2b48c); }
      p.ball(.125, 0, .43, 0, 0xf2b48c); p.cone(.13, .3, 0, .33, -.075, 0xf4f0e6, [pi - .15, 0, 0], 8); p.ball(.038, 0, .44, -.13, 0xe88a6a); p.cone(.15, .4, 0, .69, 0, 0xe8473c, null, 9); p.rod(.155, .155, .035, 0, .5, 0, 0xb02a24, null, 10);
      for (const s of [-1, 1]) part(g, new T.SphereGeometry(.026, 6, 5), 0xff2a1e, s * .052, .475, -.108).name = 'light';
    },
    nuke(g) {
      const p = pens(g, .045), y = 0xf6c22e, w = 0x4b5566;
      p.rod(.62, .62, 2.1, 0, 1.9, 0, w, null, 16); p.ball(.62, 0, 2.95, 0, w, [1, 1.15, 1]); p.rod(.64, .64, .24, 0, 2.55, 0, y, null, 16); p.rod(.64, .64, .1, 0, 1.2, 0, 0xe8473c, null, 16); p.rod(.3, .56, .5, 0, .65, 0, 0x2f3644, null, 14);
      for (let i = 0; i < 4; i++) { const a = i * pi / 2; p.box(.62, .9, .09, Math.cos(a) * .72, .75, Math.sin(a) * .72, 0xe8473c, [0, -a, 0]); }
      const d = p.rod(.36, .36, .04, 0, 1.9, -.63, y, [pi / 2, 0, 0], 18); void d; for (let i = 0; i < 3; i++) { const a = i * 2 * pi / 3 + pi / 2; p.box(.2, .16, .05, Math.cos(a) * .19, 1.9 + Math.sin(a) * .19, -.66, INK, [0, 0, a]); } p.rod(.07, .07, .06, 0, 1.9, -.66, INK, [pi / 2, 0, 0], 10);
      p.box(1.9, .12, 1.9, 0, .06, 0, 0x5b4632); for (const s of [-1, 1]) p.box(2, .1, .2, 0, .14, s * .6, 0x8a5a2c);
      part(g, new T.SphereGeometry(.14, 10, 8), 0xff2a1e, 0, 3.75, 0).name = 'light';
    },
    satellite(g) {
      const p = pens(g, .05), pan = 0x2f5fb8;
      p.box(1.1, 1.1, 1.5, 0, 0, 0, 0xd8b25a); p.box(1.16, .2, 1.56, 0, .2, 0, 0xfff2d2); p.rod(.3, .5, .5, 0, 0, 1, 0x4b5566, [pi / 2, 0, 0]); p.rod(.75, .2, .35, 0, .85, -.2, 0xe8ecff, null, 16); p.rod(.03, .03, .5, 0, 1.15, -.2, INK);
      for (const s of [-1, 1]) { p.box(.5, .12, .12, s * .75, 0, 0, INK); p.box(1.9, .07, 1.1, s * 1.95, 0, 0, pan); for (let i = 0; i < 3; i++) p.box(.05, .09, 1.12, s * (1.45 + i * .5), 0, 0, 0xcfe0ff); p.box(1.92, .09, .05, s * 1.95, 0, 0, 0xcfe0ff); }
    },
    booster(g) { const p = pens(g, .05); p.rod(.55, .62, 1.9, 0, 0, 0, 0xe8ecff, null, 14); p.rod(.64, .64, .2, 0, .5, 0, 0xe8473c, null, 14); p.rod(.64, .64, .2, 0, -.35, 0, 0x2b3a63, null, 14); p.cone(.56, .7, 0, 1.3, 0, 0xe8473c, null, 14); p.rod(.34, .6, .5, 0, -1.2, 0, INK, null, 14); },
    flame(g) { const m = new T.Mesh(geo(new T.ConeGeometry(.45, 2.6, 10)), new T.MeshBasicMaterial({ color: 0xff8a2e, transparent: true, opacity: .85, depthWrite: false })); m.rotation.x = pi; m.position.y = -1.3; keep.add(m.material); g.add(m); const n = new T.Mesh(geo(new T.ConeGeometry(.24, 1.5, 8)), new T.MeshBasicMaterial({ color: 0xfff0a8 })); n.rotation.x = pi; n.position.y = -.75; keep.add(n.material); g.add(n); },
    shell(g) { const p = pens(g, .03); p.rod(.17, .17, .7, 0, 0, 0, 0xe8473c, null, 12); p.cone(.21, .34, 0, -.5, 0, 0xffc534, [pi, 0, 0], 12); for (const y of [-.12, .15]) p.rod(.18, .18, .07, 0, y, 0, 0xfff2d2, null, 12); p.rod(.03, .03, 1, .15, .7, 0, 0xc9995c, null, 5); },
    poster(g) { const p = pens(g, .025); p.box(.62, .78, .04, 0, 0, 0, 0xf2dcae); p.box(.44, .4, .045, 0, -.05, 0, 0xc9a15e); p.ball(.12, 0, .02, 0, 0x5e4326, [1, 1, .3]); p.box(.28, .13, .05, 0, -.17, 0, 0x5e4326); p.box(.48, .1, .05, 0, .28, 0, 0x8a2f22); p.box(.36, .055, .05, 0, -.32, 0, 0x8a2f22); },
    bang(g) { const p = pens(g, .03); p.rod(.13, .06, .42, 0, .16, 0, 0xff3b2f, null, 8); p.ball(.075, 0, -.17, 0, 0xff3b2f); },
    bag(g) { const p = pens(g, .025); p.box(.44, .46, .3, 0, 0, 0, 0xe8473c); p.box(.46, .1, .32, 0, .2, 0, 0xb02a24); p.box(.26, .2, .02, 0, -.02, .16, 0xfff2d2); p.box(.14, .05, .02, 0, .01, .175, 0xe8473c); p.box(.14, .05, .02, 0, -.06, .175, 0xffc534); },
    sweeper(g) {
      const p = pens(g, .06), y = 0xffc22e;
      p.rod(.9, 1.15, 1.1, 0, .55, 0, 0x3c4356, null, 16); p.rod(.95, .95, .16, 0, 1.12, 0, y, null, 16); p.rod(.5, .7, .4, 0, 1.4, 0, 0x565f76, null, 14); p.ball(.22, 0, 1.68, 0, 0xff3b2f);
      for (const s of [-1, 1]) {
        p.box(11.8, .34, .34, s * 6.6, .58, 0, 0xf4ecd8); for (let i = 0; i < 9; i++) p.box(.62, .36, .36, s * (1.5 + i * 1.3), .58, 0, i % 2 ? 0xe8473c : 0x2b3a63); p.ball(.34, s * 12.5, .58, 0, y);
        for (let i = 0; i < 12; i++) p.box(.7, .5, .22, s * (1.6 + i * .95), .27, 0, i % 2 ? 0x7f8aa6 : 0x9aa6c4);
      }
    },
  };
  Object.assign(V, { MODELS, pens, seal });   // props.js adds the rest
  const made = {};
  V.model = function (id) { if (!made[id]) { const g = made[id] = new T.Group(); MODELS[id](g); seal(g); } return made[id].clone(); };
  V.has = id => !!MODELS[id];
  V.prop = type => type < J.PROPS.length ? J.model(type) : V.model(N.PROPS[type].id);
  V.free = function () { for (const g of keep) g.dispose(); keep.clear(); for (const k in made) delete made[k]; for (const k in skins) { skins[k].map && skins[k].map.dispose(); skins[k].dispose(); delete skins[k]; } J.freeModels(); };
  V.use = k => { key = k; };
  V.geo = geo; V.part = part;
  V.crane = L => { const g = crane(L); return g; };
  V.timber = timber;
  function crane(L) {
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

  // Trim is part of each destructible piece, so it travels with debris.
  // Build one indexed mesh per shape, reused by the existing instanced renderer.
  function timber(kind, e, windows) {
    const b = new LM.Art.Batch('wood',false), block = new T.BoxGeometry(), m = new T.Matrix4();
    const [x,y,z] = e, shadow = 0x494353, edge = 0x282735, light = 0xfff4d3;
    const box = (w,h,d,px,py,pz,tint) => b.add(block,m.makeScale(w,h,d).setPosition(px,py,pz),tint);
    box(2*x+.02,2*y,2*z+.02,0,0,0,0xffffff);
    if(kind===5){
      const pot=new T.CylinderGeometry(.1,.14,.3,9); pot.deleteAttribute('uv');
      for(const s of [-1,1]){ b.add(pot,m.makeTranslation(s*.16,y+.14,0),0xd98a5a); box(.13,.03,.13,s*.16,y+.3,0,0x17181e); }
      pot.dispose();
      box(2*x+.15,.12,2*z+.15,0,y-.05,0,edge);
      box(2*x-.09,.02,2*z-.09,0,y+.018,0,0x17181e);
      for(const h of [-.32,-.06,.2])box(2*x+.032,.025,2*z+.032,0,h,0,shadow);
    } else if(kind===4){
      const n=Math.max(4,Math.round(x*2/.62));
      for(let i=0;i<4;i++)for(let j=0;j<n;j++){ const odd=(i+j)%2, w=2*x/n; box(w-.035,.05,.56,-x+(j+.5)*w,y+.012+(odd?.012:0),-z+.3+i*(2*z-.6)/3,odd?0xf3ece2:0xd2c7bf); }
      for(let i=1;i<4;i++)box(2*x,.03,.04,0,y+.02,-z+.3+(i-.5)*(2*z-.6)/3,shadow);
      for(const s of [-1,1]){
        box(.065,.34,z*2+.03,s*(x+.029),0,0,edge);
        box(2*x,.174,.049,0,-.046,s*(z+.03),shadow);
        box(2*x,.049,.058,0,.073,s*(z+.03),light);
      }
    } else if(kind===6){
      for(const h of [-1,1])for(const s of [-1,1]){
        box(2*x+.05,.13,.06,0,h*(y-.07),s*(z+.012),shadow); box(.06,.13,2*z+.05,s*(x+.012),h*(y-.07),0,shadow);
        box(.13,2*y,.06,h*(x-.06),0,s*(z+.016),0x827975); box(.06,2*y,.13,h*(x+.016),0,s*(z-.06),0x827975);
      }
      for(const s of [-1,1]){ box(2*x-.2,.022,.03,0,-.13,s*(z+.006),edge); box(2*x-.2,.022,.03,0,.16,s*(z+.006),edge); box(.36,.24,.03,0,.02,s*(z+.02),light); box(.03,.13,.04,0,.05,s*(z+.028),edge); box(.11,.03,.04,0,.12,s*(z+.028),edge); }
      box(2*x-.16,.02,.05,0,y+.012,-.2,edge); box(2*x-.16,.02,.05,0,y+.012,.2,edge); for(const s of [-1,1])box(.1,.03,2*z,s*(x-.1),y+.014,0,light);
    } else if(kind===7){
      for(const h of [-1,1])box(2*x+.16,.16,2*z+.16,0,h*(y-.1),0,h>0?light:shadow); box(2*x+.08,.05,2*z+.08,0,y-.24,0,edge); box(2*x+.08,.05,2*z+.08,0,-y+.24,0,edge);
      for(const s of [-1,1]){ box(.05,2*y-.6,.02,-.09,0,s*(z+.006),shadow); box(.03,2*y-.7,.02,.1,0,s*(z+.006),light); }
    } else {
      for(const s of [-1,1]){
        if(kind===3){ // a lamp beside the front door
          box(.05,.05,.2,0,.16,s*(z+.1),edge); box(.2,.06,.2,0,.2,s*(z+.2),edge); box(.14,.22,.14,0,.07,s*(z+.2),0xffe9a8); box(.18,.04,.18,0,-.06,s*(z+.2),edge);
        }
        // Clerestory windows and their frames travel with the wall block.
        if(windows){
          for(const side of [-1,1]){
            const mid=side*x*.48;
            box(1.58,.66,.085,mid,0,s*(z+.064),edge);
            box(1.4,.51,.04,mid,0,s*(z+.13),N.LOOK[key]?.pane||0x68bede);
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

  // ---------- surfaces ----------
  // Drawn once each. A skin covers its whole lot once, so borders follow the edges whatever the size.
  const skins = {};
  function canvas(draw) { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); draw(x, LM.rng(77)); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; }
  function crack(x, r, n, w, color) { x.strokeStyle = color; x.lineCap = 'round'; for (let i = 0; i < n; i++) { let a = r() * 512, b = r() * 512, d = r() * 6.3; x.lineWidth = w * (.5 + r()); x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 5; k++) { d += (r() - .5) * 1.5; a += Math.cos(d) * 42; b += Math.sin(d) * 42; x.lineTo(a, b); } x.stroke(); } }
  const SKIN = {
    ice(x, r) {
      const g = x.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, '#c9f1ff'); g.addColorStop(.5, '#8ed8f6'); g.addColorStop(1, '#b8ecff'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
      x.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 9; i++) { x.save(); x.translate(r() * 512, r() * 512); x.rotate(-.7); x.fillRect(-90, -8, 180 * r() + 40, 6 + r() * 16); x.restore(); }
      crack(x, r, 16, 5, '#5aa9cf'); crack(x, r, 12, 2, '#ffffff'); x.lineWidth = 20; x.strokeStyle = '#eefaff'; x.strokeRect(8, 8, 496, 496); x.lineWidth = 5; x.strokeStyle = '#3f86ab'; x.strokeRect(20, 20, 472, 472);
    },
    lava(x, r) {
      x.fillStyle = '#ffb02e'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#ff5a1c'; for (let i = 0; i < 60; i++) { x.beginPath(); x.arc(r() * 512, r() * 512, 10 + r() * 34, 0, 7); x.fill(); }
      for (let i = 0; i < 74; i++) { const a = r() * 512, b = r() * 512, R = 18 + r() * 34, n = 6; x.beginPath(); for (let k = 0; k < n; k++) { const t = k / n * 6.283 + r() * .6, q = R * (.7 + r() * .5); x[k ? 'lineTo' : 'moveTo'](a + Math.cos(t) * q, b + Math.sin(t) * q); } x.closePath(); x.fillStyle = r() < .5 ? '#3a1a1c' : '#54231d'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#1b0d12'; x.stroke(); }
    },
    bounce(x) {
      x.fillStyle = '#ff5fa2'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#ff8fc0' : '#e33f85'; x.fillRect(i * 32, 0, 32, 46); x.fillRect(i * 32, 466, 32, 46); x.fillRect(0, i * 32, 46, 32); x.fillRect(466, i * 32, 46, 32); }
      x.fillStyle = '#1f2747'; x.fillRect(46, 46, 420, 420); x.lineWidth = 6; x.strokeStyle = '#171925'; x.strokeRect(46, 46, 420, 420); x.strokeStyle = '#c9d3e6'; x.lineWidth = 5; for (let i = 0; i < 20; i++) { const k = 60 + i * 20.5; for (const [a, b, c, d] of [[k, 46, k, 70], [k, 442, k, 466], [46, k, 70, k], [442, k, 466, k]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); } }
      x.fillStyle = '#33407a'; x.fillRect(72, 72, 368, 368); x.strokeStyle = 'rgba(255,255,255,.1)'; x.lineWidth = 2; for (let i = 0; i < 24; i++) { x.beginPath(); x.moveTo(72 + i * 16, 72); x.lineTo(72 + i * 16, 440); x.moveTo(72, 72 + i * 16); x.lineTo(440, 72 + i * 16); x.stroke(); }
      x.fillStyle = '#ffd84a'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, R = i % 2 ? 44 : 106; x[i ? 'lineTo' : 'moveTo'](256 + Math.cos(a) * R, 256 + Math.sin(a) * R); } x.closePath(); x.fill(); x.lineWidth = 8; x.strokeStyle = '#171925'; x.stroke();
    },
    glue(x, r) {
      x.fillStyle = '#a7a39a'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { x.strokeStyle = i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(60,58,66,.26)'; x.lineWidth = 3 + r() * 5; x.beginPath(); x.arc(r() * 512, r() * 512, 40 + r() * 80, r() * 6, r() * 6 + 1.6); x.stroke(); }
      x.fillStyle = 'rgba(66,62,70,.62)'; for (let i = 0; i < 9; i++) { x.save(); x.translate(90 + i * 42, 380 - i * 34 + (i % 2) * 30); x.rotate(.9); x.beginPath(); x.ellipse(0, 0, 9, 17, 0, 0, 7); x.ellipse(0, 24, 7, 8, 0, 0, 7); x.fill(); x.restore(); }
      x.lineWidth = 26; x.strokeStyle = '#c98f4c'; x.strokeRect(10, 10, 492, 492); x.lineWidth = 5; x.strokeStyle = '#3a2a22'; x.strokeRect(24, 24, 464, 464); x.fillStyle = '#ffcf3f'; for (let i = 0; i < 8; i++) { x.fillRect(i * 66 + 10, 0, 26, 12); x.fillRect(i * 66 + 10, 500, 26, 12); }
    },
    slime(x, r) {
      const g = x.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, '#8cf05a'); g.addColorStop(1, '#4fc238'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 40; i++) { const a = r() * 512, b = r() * 512, R = 10 + r() * 34; x.fillStyle = i % 2 ? '#3fa62e' : '#b6ff86'; x.beginPath(); x.ellipse(a, b, R, R * .7, r() * 3, 0, 7); x.fill(); if (!(i % 3)) { x.lineWidth = 4; x.strokeStyle = '#256b22'; x.stroke(); } x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(a - R * .3, b - R * .25, R * .16, 0, 7); x.fill(); }
      x.lineWidth = 16; x.strokeStyle = '#2f8a2a'; x.strokeRect(6, 6, 500, 500);
    },
    scorch(x, r) {
      x.fillStyle = '#4a3330'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 60; i++) { x.fillStyle = ['rgba(20,14,18,.5)', 'rgba(122,72,48,.5)', 'rgba(222,122,52,.28)'][i % 3]; x.beginPath(); x.ellipse(r() * 512, r() * 512, 14 + r() * 46, 10 + r() * 30, r() * 3, 0, 7); x.fill(); }
      crack(x, r, 20, 8, '#1b1216'); crack(x, r, 16, 4, '#ff8a2e'); crack(x, r, 8, 2, '#ffe08a');
    },
    sealava(x, r) { SKIN.lava(x, r); },
    seaacid(x, r) { x.fillStyle = '#6b6420'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 46; i++) { x.strokeStyle = i % 3 ? '#938a2e' : '#3d3a1a'; x.lineWidth = 4 + r() * 9; x.beginPath(); x.arc(r() * 512, r() * 512, 14 + r() * 46, r() * 6, r() * 6 + 2.6); x.stroke(); } x.fillStyle = '#dfd66a'; for (let i = 0; i < 30; i++) { x.beginPath(); x.arc(r() * 512, r() * 512, 3 + r() * 8, 0, 7); x.fill(); } },
    seatide(x, r) { x.fillStyle = '#1f6f86'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 60; i++) { const a = r() * 512, b = r() * 512; x.strokeStyle = ['#123f57', '#3aa3b0', '#bfeef0'][i % 3]; x.lineWidth = 3 + r() * 7; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 34, b - 22, a + 68, b); x.quadraticCurveTo(a + 90, b + 14, a + 120, b - 4); x.stroke(); } },
  };
  function skin(k) {
    if (skins[k]) return skins[k];
    const map = canvas(SKIN[k]), glow = k === 'lava' || k.startsWith('sea'); if (k.startsWith('sea')) { map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(16, 16); }
    return skins[k] = glow ? new T.MeshBasicMaterial({ map, transparent: k === 'seaacid' || k === 'seatide', opacity: k === 'seaacid' || k === 'seatide' ? .9 : 1 }) : new T.MeshLambertMaterial({ map });
  }
  V.skin = skin;

  // ---------- what the lots of the grounded neighbourhoods stand on ----------
  // Each goes down past the water or the street, so it never shows an end, and it goes wherever its lot goes.
  // It tapers a little, so neighbours don't touch when a lot tips. Returns what shines in the dark, if anything does.
  let shine = null;
  const glowing = () => { if (!shine || !keep.has(shine)) { shine = new T.MeshBasicMaterial({ vertexColors: true }); keep.add(shine); } return shine; };
  const DEEP = 27, _bp = new T.Vector3(), _bq = new T.Quaternion(), _be = new T.Euler(), _bm = new T.Matrix4();
  const adder = b => {
    const box = new T.BoxGeometry(); box.deleteAttribute('uv'); const put = (g, x, y, z, sx, sy, sz, c, rx = 0, ry = 0, rz = 0) => b.add(g, _bm.compose(_bp.set(x, y, z), _bq.setFromEuler(_be.set(rx, ry, rz)), new T.Vector3(sx, sy, sz)), c);
    return { box: (w, h, d, x, y, z, c, ...r) => put(box, x, y, z, w, h, d, c, ...r), cyl: (a, c, h, x, y, z, col, n = 12, ...r) => { const g = new T.CylinderGeometry(a, c, h, n); g.deleteAttribute('uv'); put(g, x, y, z, 1, 1, 1, col, ...r); g.dispose(); }, ring: (R, t, x, y, z, col) => { const g = new T.TorusGeometry(R, t, 5, 20); put(g, x, y, z, 1, 1, 1, col, pi / 2); g.dispose(); }, done: () => box.dispose() };
  };
  const sidesOf = f => { for (let i = 0; i < 4; i++) f(i * pi / 2, Math.sin(i * pi / 2), Math.cos(i * pi / 2), i % 2); };
  const BASES = {
    tower(b, h, r, look) {   // a block of flats with the lights on
      const a = adder(b), l = new LM.Art.Batch('none', false), g = adder(l), w = h * 1.66, top = -1;
      a.box(h * 1.94, .42, h * 1.94, 0, top - .1, 0, look.trim2); a.box(w, DEEP, w, 0, top - DEEP / 2, 0, look.rock);
      const n = Math.max(2, Math.round(w / 1.5));
      sidesOf((ry, sx, sz) => {
        for (let y = 0; y < 9; y++) { const yy = top - 1.3 - y * 2.1; a.box(w + .12, .12, .12, sx * w / 2, yy + .84, sz * w / 2, look.trim2, 0, ry);
          for (let i = 0; i < n; i++) { const t = (i + .5) / n * w - w / 2, on = r() < .5; (on ? g : a).box(w / n * .58, 1.12, .08, sx * (w / 2 + .03) + sz * t, yy, sz * (w / 2 + .03) - sx * t, on ? look.lights[Math.floor(r() * look.lights.length)] : 0x17152a, 0, ry); } }
        g.box(h * 1.95, .09, .07, sx * h * .98, top - .1, sz * h * .98, look.neon[Math.abs(sx) > .5 ? 1 : 0], 0, ry);
      });
      a.done(); g.done(); return l.geometry();
    },
    deck(b, h, r, look) {   // a quay: beams, tarred piles and a bracing between them
      const a = adder(b), e = h * .8;
      for (const s of [-1, 0, 1]) { a.box(h * 1.9, .36, .34, 0, -1.1, s * e, look.rock); a.box(.34, .3, h * 1.9, s * e, -1.42, 0, 0x5a4433); }
      for (const x of [-1, 1]) for (const z of [-1, 1]) { a.cyl(.3, .36, DEEP, x * e, -1.2 - DEEP / 2, z * e, look.rock, 9); for (const y of [-3, -9.6]) a.cyl(.4, .4, .3, x * e, y, z * e, 0x2b2e3a, 9); }
      const L = Math.hypot(e * 2, 6), t = Math.atan2(6, e * 2); sidesOf((ry, sx, sz) => { for (const y of [-5.6, -12.4]) for (const d of [-1, 1]) a.box(L, .2, .16, sx * e, y, sz * e, 0x6b4e38, 0, ry, d * t); a.box(e * 2, .22, .2, sx * e, -9, sz * e, 0x6b4e38, 0, ry); });
      for (let i = 0; i < 4; i++) a.cyl(.34, .34, .7, (i % 2 ? 1 : -1) * h * .97, -1.1, (i < 2 ? 1 : -1) * h * .4, 0x23252e, 10, pi / 2); // tyres for the boats
      a.done();
    },
    drum(b, h, r, look) {   // a slag tank with its doors open
      const a = adder(b), l = new LM.Art.Batch('none', false), g = adder(l), R = h * .9;
      a.box(h * 1.92, .4, h * 1.92, 0, -1.1, 0, look.trim2); a.cyl(R, R * .92, 9, 0, -5.7, 0, look.rock, 18); a.cyl(R * .6, R * .7, DEEP, 0, -9 - DEEP / 2, 0, 0x4b3b3f, 14);
      for (const y of [-1.9, -4.4, -6.9, -9.7]) a.ring(R + .03, .11, 0, y, 0, look.trim2);
      for (let i = 0; i < 18; i++) { const t = i / 18 * pi * 2; a.box(.14, 8, .14, Math.sin(t) * R, -5.9, Math.cos(t) * R, 0x3c2f35, 0, t); }
      sidesOf((ry, sx, sz) => { a.box(1.5, 2, .3, sx * (R - .02), -5.7, sz * (R - .02), 0x2b2228, 0, ry); g.box(1.08, 1.5, .3, sx * (R + .05), -5.7, sz * (R + .05), 0xff7a26, 0, ry); g.box(.7, .7, .3, sx * (R + .09), -6, sz * (R + .09), 0xffd75e, 0, ry); });
      a.done(); g.done(); return l.geometry();
    },
    steps(b, h, r, look) {   // the top of a stepped pyramid
      const a = adder(b), l = new LM.Art.Batch('none', false), g = adder(l);
      for (let i = 0; i < 4; i++) { const w = h * (1.86 - i * .1), y = -2 - i * 2.2; a.box(w, 2.1, w, 0, y, 0, i % 2 ? look.trim2 : look.rock); a.box(w + .2, .3, w + .2, 0, y + 1, 0, 0xbcae78); }
      a.box(h * 1.5, DEEP, h * 1.5, 0, -9.6 - DEEP / 2, 0, look.rock);
      sidesOf((ry, sx, sz) => { const w = h * .93; a.box(1.5, 1.6, .24, sx * w, -2, sz * w, 0x55603c, 0, ry); for (const d of [-1, 1]) { g.box(.26, .26, .2, sx * (w + .1) + sz * d * .34, -1.75, sz * (w + .1) - sx * d * .34, 0x7effa3, 0, ry, pi / 4); } g.box(.7, .1, .2, sx * (w + .1), -2.4, sz * (w + .1), 0x7effa3, 0, ry);
        for (let i = 0; i < 5; i++) { const t = (r() - .5) * h * 1.7, d = 1 + r() * 2.6; a.box(.1, d, .07, sx * h + sz * t, -.6 - d / 2, sz * h - sx * t, i % 2 ? 0x4c6b35 : 0x5f8340, 0, ry); } });
      a.done(); g.done(); return l.geometry();
    },
    belfry(b, h, r, look) {   // a clock tower, with a clock on every side
      const a = adder(b), l = new LM.Art.Batch('none', false), g = adder(l), w = h * 1.62, y = -4.9, R = Math.min(2.3, w * .34);
      a.box(h * 1.94, .5, h * 1.94, 0, -1.05, 0, look.trim2); a.box(h * 1.8, .4, h * 1.8, 0, -1.5, 0, 0xc48746); a.box(w, DEEP, w, 0, -1.6 - DEEP / 2, 0, look.rock);
      for (const x of [-1, 1]) for (const z of [-1, 1]) a.box(.5, DEEP, .5, x * w / 2, -1.6 - DEEP / 2, z * w / 2, 0xc48746);
      a.box(w + .4, .4, w + .4, 0, -8.6, 0, look.trim2); a.box(w + .3, .24, w + .3, 0, -14.5, 0, 0xc48746);
      sidesOf((ry, sx, sz, side) => {
        const at = (u, v, out) => [sx * (w / 2 + out) + sz * u, y + v, sz * (w / 2 + out) - sx * u], face = (q, rad, out, col) => q.cyl(rad, rad, .14, ...at(0, 0, out), col, 26, side ? 0 : pi / 2, 0, side ? pi / 2 : 0);
        face(a, R + .24, .05, 0x2b2228); face(a, R + .12, .1, 0xd2883d); face(g, R, .14, 0xffe3a0);
        for (let i = 0; i < 12; i++) { const t = i * pi / 6; g.box(.11, i % 3 ? .24 : .46, .05, ...at(Math.sin(t) * R * .82, Math.cos(t) * R * .82, .23), 0x412731, 0, ry, 0); }
        g.box(.13, R * .72, .05, ...at(R * .2, R * .28, .25), 0x412731, 0, ry, -.62); g.box(.17, R * .5, .05, ...at(-R * .2, R * .1, .26), 0x412731, 0, ry, 1.1);
        for (const u of [-.3, 0, .3]) a.box(.5, 2.8, .1, ...at(u * w, -6.6, .03), 0x3b2c35, 0, ry);
      });
      a.done(); g.done(); return l.geometry();
    },
    mesa(b, h, r, look) {   // a pillar of layered sandstone
      const a = adder(b); let R = h * 1.02, y = -.9;
      for (let i = 0; i < 9; i++) { const d = 1.3 + r() * 1.6, R2 = h * (.78 + r() * .2) * (i > 5 ? 1.05 : 1); a.cyl(R, R2, d, (r() - .5) * .3, y - d / 2, (r() - .5) * .3, [look.rock, look.dirt, 0xb8683f][i % 3], 9, 0, r() * 3); R = R2 * (.98 + r() * .06); y -= d; }
      a.cyl(h * .84, h * 1, DEEP, 0, y - DEEP / 2, 0, look.rock, 9, 0, r()); a.done();
    },
  };

  // ---------- one lot ----------
  const _p = new T.Vector3();
  V.Lot = class {
    // P: from N.layout. look: N.LOOK of the map. text, color: the sign over the house
    constructor(P, look, text, color) {
      this.P = P; this.g = new T.Group(); this.strips = []; this.covers = []; this.shape = ''; this.sf = ''; this.hill = null; this.motes = null;
      this.top = E.texMat(look.grass[(P.i + Math.floor(P.i / 4)) % 2], look.surf || 'grass'); this.earth = E.texMat(look.dirt, look.side || 'dirt'); this.look = look;
      const g = this.g, top = S.slab / 2, f = P.face;
      // the underside: broken rock in three steps, so a lot has a silhouette from below
      const b = new LM.Art.Batch('stone', false), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), r = LM.rng(P.i * 31 + 5), h = P.h;
      const base = BASES[look.base]; if (base) { const lit = base(b, h, r, look, P); if (lit) { this.lit = new T.Mesh(geo(lit), glowing()); g.add(this.lit); } }
      else for (const [y, a, c, d, n] of [[-1.7, .98, .78, 1.7, 9], [-3.4, .74, .5, 2.2, 8], [-5.4, .46, .1, 2.6, 7]]) { const c0 = new T.CylinderGeometry(a * h, c * h, d, n); c0.deleteAttribute('uv'); b.add(c0, m.compose(_p.set((r() - .5) * .5, y, (r() - .5) * .5), q.setFromEuler(e.set(0, r() * 3, 0)), new T.Vector3(1, 1, 1)), look.rock); c0.dispose(); }
      if (!base) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + r(), s = .7 + r() * .9, c0 = new T.DodecahedronGeometry(s, 0); c0.deleteAttribute('uv'); b.add(c0, m.compose(_p.set(Math.cos(a) * h * .8, -1.9 - r() * 1.6, Math.sin(a) * h * .8), q.setFromEuler(e.set(r() * 3, r() * 3, 0)), new T.Vector3(1, .8, 1)), i % 2 ? look.rock : look.dirt); c0.dispose(); }
      this.rock = new T.Mesh(geo(b.geometry()), E.ink(new T.MeshLambertMaterial({ vertexColors: true, map: E.surfaceTexture(look.under || 'concrete') }))); keep.add(this.rock.material); this.rock.receiveShadow = true; g.add(this.rock);
      // the yard: a path to each door, a mailbox, planting. Each piece knows its spot, so it goes when its ground does
      this.yard = [];
      const add = (x, z, r0, draw) => { const o = new T.Group(); draw(o); o.position.set(x, top, z); g.add(o); this.yard.push({ o, x, z, r: r0 }); return o; };
      for (const H of P.homes) {
        const x = H[0] - P.x, front = H[1] - P.z + f * S.A, edge = f * h, len = Math.abs(edge - front), porch = 5;
        for (let j = 0; j < porch; j++) add(x, front + (edge - front) * (j + .5) / porch, .4, o => { part(o, new T.BoxGeometry(1.25 + (j % 2) * .12, .05, len / porch - .13), look.path, (j % 2 - .5) * .1, .02, 0, 'stone'); part(o, new T.BoxGeometry(1.36 + (j % 2) * .12, .03, len / porch - .04), 0x4b4038, (j % 2 - .5) * .1, .006, 0); });
      }
      if (P.homes.length) add(2.5, f * (h - .75), .3, o => {
        const p = pens(o, .025); p.box(.13, 1.05, .13, 0, .52, 0, 0x6b4a30); p.box(.42, .3, .6, 0, 1.18, 0, 0x2f5fb8); p.rod(.21, .21, .6, 0, 1.33, 0, 0x2f5fb8, [pi / 2, 0, 0], 12); p.box(.3, .24, .03, 0, 1.2, f * .31, 0xfff2d2); p.box(.05, .34, .05, .24, 1.45, -f * .1, 0xc9ccd6); p.box(.05, .16, .2, .24, 1.56, -f * .02, 0xe8473c); seal(o);
      });
      if (P.homes.length) for (const [x, z, n] of [[-3.9, 4.35, 0], [-2.1, 4.45, 1], [4.3, 4.35, 2]]) add(x, f * z * h / 5, .3, o => {
        const p = pens(o, .02), s = LM.rng(P.i * 9 + n); if (look.plant === 'palm') { p.rod(.06, .09, .7, 0, .35, 0, 0x7a5a36); for (let i = 0; i < 7; i++) { const a = i * .9 + s(); p.box(.1, .03, .62, Math.sin(a) * .28, .74 - (i % 2) * .07, Math.cos(a) * .28, i % 2 ? 0x4f9a3c : 0x77b04a, [.35, a, 0]); } }
        else if (look.plant === 'cactus') { p.rod(.13, .15, .8, 0, .4, 0, 0x4f8a4a, null, 9); p.ball(.13, 0, .8, 0, 0x4f8a4a); for (const d of [-1, 1]) { p.rod(.07, .07, .24, d * .2, .42 + d * .08, 0, 0x4f8a4a, [0, 0, pi / 2], 8); p.rod(.07, .07, .3, d * .3, .56 + d * .08, 0, 0x5c9a55, null, 8); } p.ball(.06, .02, .95, 0, [0xff6fa8, 0xffd93b, 0xfff2d2][n]); }
        else if (look.plant === 'vent') { p.box(.7, .5, .5, 0, .25, 0, 0x5e5973); p.box(.74, .06, .54, 0, .52, 0, INK); for (let i = 0; i < 4; i++) p.box(.56, .04, .02, 0, .14 + i * .09, .26, INK); p.ball(.05, .26, .58, 0, [0xff409b, 0x6aeefc, 0xffc36b][n]); }
        else if (look.plant === 'rope') { p.rod(.16, .2, .34, 0, .17, 0, 0x3a4356, null, 12); p.rod(.2, .2, .08, 0, .36, 0, 0x3a4356, null, 12); for (let i = 0; i < 3; i++) p.ring(.2, .045, 0, .08 + i * .08, 0, 0xcaa56c, [pi / 2, 0, 0]); }
        else if (look.plant === 'rock') { for (let i = 0; i < 4; i++) p.ball(.16 + s() * .16, (s() - .5) * .8, .1, (s() - .5) * .4, look.snow ? 0xffffff : 0x777a8c, [1, .7, 1]); }
        else { p.box(1.1, .12, .42, 0, .06, 0, 0x6b4a30); for (let i = 0; i < 6; i++) { const a = -.42 + i * .17; p.ball(.12, a, .2 + s() * .08, (s() - .5) * .2, i % 2 ? 0x4f9a3c : 0x6fb84e); if (i % 2) p.ball(.07, a, .38 + s() * .08, (s() - .5) * .16, [0xff6fa8, 0xffd93b, 0xfff2d2][n]); } } seal(o);
      });
      // something on every lawn that says who lives there
      if (P.homes.length) add(-h + .65, f * (h - 2.3), .3, o => {
        const p = pens(o, .02), n = P.i % 4;
        if (n === 0) { p.rod(.13, .19, .3, 0, .15, 0, [0x2f6fb8, 0xb8443a, 0x3f8a4f][P.i % 3], null, 10); p.ball(.13, 0, .36, 0, 0xf2c9a0); p.ball(.13, 0, .29, f * .06, 0xffffff, [1, 1.1, .7]); p.cone(.14, .34, 0, .58, 0, 0xd8342c); p.ball(.035, 0, .37, f * .14, 0xe89a7a); }
        else if (n === 1) { for (const d of [-1, 1]) p.rod(.014, .014, .5, d * .05, .25, 0, 0x6b4a30); p.ball(.19, 0, .6, 0, 0xff7fb0, [.8, .8, 1.25]); p.rod(.035, .045, .36, 0, .8, f * .2, 0xff7fb0, [f * .25, 0, 0]); p.ball(.075, 0, .98, f * .26, 0xff7fb0); p.cone(.035, .14, 0, .95, f * .35, 0x2b2e3a, [f * 1.9, 0, 0]); }
        else if (n === 2) { p.rod(.1, .17, .52, 0, .26, 0, 0xcfc8ba, null, 10); p.rod(.3, .2, .12, 0, .58, 0, 0xe2dccf, null, 14); p.rod(.25, .25, .02, 0, .645, 0, 0x6ec3dc, null, 14); p.ball(.06, .22, .7, 0, 0xe8a33a); p.cone(.02, .07, .22, .7, f * .07, 0x2b2e3a, [f * 1.57, 0, 0]); }
        else { p.rod(.17, .15, .5, 0, .27, 0, 0x8d97a6, null, 12); p.rod(.2, .2, .05, 0, .54, 0, 0xb9c2cf, null, 12); p.ball(.05, 0, .6, 0, 0x2b2e3a); for (const y of [.18, .36]) p.rod(.175, .175, .02, 0, y, 0, 0x4b5566, null, 12); }
        seal(o);
      });
      // the outline that warns about whatever is coming
      this.frame = new T.Group(); this.fm = new T.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: .9 }); keep.add(this.fm); for (let i = 0; i < 4; i++) this.frame.add(new T.Mesh(unit(), this.fm)); this.frame.visible = false; g.add(this.frame);
      this.fill = new T.Mesh(unit(), new T.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: .2, depthWrite: false })); keep.add(this.fill.material); this.fill.visible = false; g.add(this.fill);
      this.tag = text ? E.label(text, color) : null; if (this.tag) { this.tag.scale.set(3.6, .9, 1); g.add(this.tag); }
    }
    // o: N.poseAt, q: the record, warn: a colour while something is coming to this lot, t: seconds
    draw(o, q, warn, t, shake) {
      const g = this.g, c = N.fromPlot(o, 0, -S.slab / 2, 0), top = S.slab / 2; g.visible = q.st < 3 && c[1] > -70; if (!g.visible) return;
      g.position.set(c[0] + (shake ? Math.sin(t * 47 + this.P.i) * .055 : 0), c[1], c[2] + (shake ? Math.cos(t * 41 + this.P.i) * .04 : 0)); g.quaternion.set(o.q[0], o.q[1], o.q[2], o.q[3]);
      const k = o.h.toFixed(2) + '/' + o.ho.toFixed(2);
      if (k !== this.shape || q.sf !== this.sf) this.fit(o, q, k);
      if (q.mt) { if (!this.hill) this.hill = hillock(this.look, g); this.hill.position.y = top + S.hill.hh * 2 * (o.mt - 1); this.hill.visible = o.mt > .02; }
      if (q.lg) { if (!this.motes) { this.motes = []; for (let i = 0; i < 7; i++) { const m = part(g, new T.DodecahedronGeometry(.16 + i % 3 * .09, 0), i % 2 ? 0xb28cff : this.look.rock, 0, 0, 0); this.motes.push(m); } } this.motes.forEach((m, i) => { const a = i * .9 + t * .25; m.visible = true; m.position.set(Math.cos(a) * o.h * .86, top + .9 + i * .35 + Math.sin(t * 1.1 + i) * .4, Math.sin(a) * o.h * .86); m.rotation.set(t * .5 + i, t * .4, 0); }); } else if (this.motes) for (const m of this.motes) m.visible = false;
      const fit = q.xt ? q.xt[0] + '/' + q.xt[2] : '';
      if (fit !== (this.fitKey || '')) { this.fitKey = fit; if (this.built) { g.remove(this.built); this.built = null; } if (q.xt) { this.built = V.fit(q.xt, this.P.face); g.add(this.built); } }
      if (this.built) this.built.traverse(m => { if (m.name === 'lamp') m.visible = Math.sin(t * 5 + m.position.x * 3) > -.6; else if (m.name === 'field') m.material.opacity = .24 + .1 * Math.sin(t * 9 + m.position.x); else if (m.name === 'spin') m.rotation.y = t * 1.4; else if (m.name === 'tile') m.scale.y = 1 + .8 * Math.max(0, Math.sin(t * 6 + m.position.x * 2 + m.position.z * 3)); });
      this.frame.visible = !!warn; this.fill.visible = !!warn;
      if (warn) {
        this.fm.color.set(warn); this.fill.material.color.set(warn); const b = .55 + .45 * Math.sin(t * 13); this.fm.opacity = .5 + .5 * b; this.fill.material.opacity = .1 + .18 * b; this.fill.position.y = top + .07; this.fill.scale.set(o.h * 2, .02, o.h * 2);
        this.frame.children.forEach((m, i) => { const s = i % 2 ? 1 : -1; m.position.set(i < 2 ? 0 : s * (o.h - .11), top + .09, i < 2 ? s * (o.h - .11) : 0); m.scale.set(i < 2 ? o.h * 2 : .22, .1, i < 2 ? .22 : o.h * 2); });
      }
      if (this.tag) { this.tag.position.set(this.P.homes[0] ? this.P.homes[0][0] - this.P.x : 0, top + 5, this.P.homes[0] ? this.P.homes[0][1] - this.P.z : 0); this.tag.visible = q.st < 2; }
      if (q.sf === 'lava') { const m = skin('lava'), v = .86 + .16 * Math.sin(t * 2.2); m.color.setRGB(v, v, v); }
    }
    fit(o, q, k) {
      this.shape = k; this.sf = q.sf; const rects = N.rects(o.h, o.ho, q.ho), top = S.slab / 2;
      while (this.strips.length < rects.length) { const n = this.strips.length, a = new T.Mesh(unit(), this.top), b = new T.Mesh(unit(), this.earth), c = new T.Mesh(unit(), this.top); for (const m of [a, b, c]) { m.receiveShadow = true; this.g.add(m); } b.castShadow = true; this.strips.push([a, b, c]); void n; }
      this.strips.forEach((s, n) => {
        const r = rects[n]; for (const m of s) m.visible = !!r; if (!r) return; const [x, z, hx, hz] = r;
        cube(s[0], x, top - .22, z, hx, .22, hz, 5, 0, 0); cube(s[1], x, -.22, z, hx - .1, top - .22, hz - .1, 5, 0, 0);
        s[2].visible = !!q.sf; if (q.sf) { s[2].material = skin(q.sf); cube(s[2], x, top + .015, z, hx - .02, .03, hz - .02, o.h, o.h, 1); }
      });
      this.rock.scale.set(o.h / this.P.h, 1, o.h / this.P.h); if (this.lit) this.lit.scale.copy(this.rock.scale);
      for (const y of this.yard) y.show = y.o.visible = !q.sf && !q.mt && !(q.xt && N.FITS[q.xt[0]] !== 'gate' && N.FITS[q.xt[0]] !== 'boards' && N.FITS[q.xt[0]] !== 'net' && (N.FITS[q.xt[0]] === 'maze' || Math.hypot(y.x, y.z) < 4)) && N.onLawn(q, o, y.x, y.z, y.r);
    }
  };
  const unit = () => geo(new T.BoxGeometry(1, 1, 1));
  // Sizes a unit box and gives it texture coordinates in metres (or once over the lot), so nothing stretches.
  function cube(m, x, y, z, hx, hy, hz, per, off, once) {
    m.position.set(x, y, z); m.scale.set(hx * 2, hy * 2, hz * 2); const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, uv = m.geometry.attributes.uv, w = once ? per * 2 : per;
    for (let i = 0; i < p.count; i++) { const X = x + p.getX(i) * hx * 2 + off, Y = y + p.getY(i) * hy * 2, Z = z + p.getZ(i) * hz * 2 + off; uv.setXY(i, (Math.abs(n.getX(i)) > .5 ? Z : X) / w, (Math.abs(n.getY(i)) > .5 ? Z : once ? .02 : Y) / w); } uv.needsUpdate = true;
  }
  function hillock(look, g) {
    const o = new T.Group(), p = pens(o, .05), H = S.hill.hh * 2, R = S.hill.r;
    part(o, new T.ConeGeometry(R, H, 11), look.grass[0], 0, H / 2, 0, look.snow ? 'snow' : 'grass'); for (let i = 0; i < 9; i++) { const a = i * 2.4, k = .25 + (i % 4) * .19, s = .3 + (i % 3) * .14; p.raw(new T.DodecahedronGeometry(s, 0), i % 2 ? look.rock : look.dirt, Math.cos(a) * R * k * .98, H * (1 - k) - .05, Math.sin(a) * R * k * .98, [a, k, 0]); }
    p.rod(.035, .035, 1.2, 0, H + .5, 0, 0x6b4a30); p.box(.5, .3, .04, .27, H + .92, 0, 0xe8473c); seal(o); g.add(o); return o;
  }

  // The sea under the street. Two sheets drift over each other.
  V.sea = function () { const m = new T.Mesh(geo(new T.CircleGeometry(150, 48)), null); m.rotation.x = -pi / 2; m.visible = false; m.renderOrder = 1; return m; };
  V.drawSea = function (m, sea, t) { const y = N.seaAt(sea, t); m.visible = !!sea && y > -40; if (!m.visible) return y; const k = 'sea' + sea[0], s = skin(k); if (m.material !== s) m.material = s; s.map.offset.set(t * .012 + Math.sin(t * .4) * .01, t * .007); const v = sea[0] === 'lava' ? .9 + .1 * Math.sin(t * 1.7) : 1; s.color.setRGB(v, v, v); m.position.y = y + Math.sin(t * 1.3) * .05; return y; };
})();
