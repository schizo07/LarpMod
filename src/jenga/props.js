// Chaos Jenga: how the blocks, the ammunition and the launcher look. Built once per kind and shared by every copy.
// Every figure here is a LarpMod original.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, J = LM.Jenga, S = J.S, T = window.THREE, pi = Math.PI;
  const own = new Set();   // geometry made here, freed when the mode closes
  const keep = g => { own.add(g); return g; };
  // a small modelling kit: colour, then size, place and turn
  function kit(g) {
    const put = (geo, color, x, y, z, rx, ry, rz, tex) => { const m = new T.Mesh(keep(geo), tex ? E.texMat(color, tex) : E.mat(color)); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    return {
      box: (c, w, h, d, x, y, z, rx, ry, rz, tex) => put(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz, tex),
      ball: (c, r, x, y, z, sx, sy, sz) => { const m = put(new T.SphereGeometry(r, 18, 12), c, x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1); return m; },
      tube: (c, r, h, x, y, z, rx, ry, rz, top, n) => put(new T.CylinderGeometry(top === undefined ? r : top, r, h, n || 16), c, x, y, z, rx, ry, rz),
      eyes: (r, dx, y, z, look) => { for (const s of [-1, 1]) { put(new T.SphereGeometry(r, 12, 8), 0xffffff, s * dx, y, z); put(new T.SphereGeometry(r * .55, 10, 6), 0x15131c, s * dx + (look || 0), y, z - r * .62); } },
    };
  }
  // The front is -z, the way they fly.
  const MODELS = {
    bowl(k) { k.ball(0x2b3f8f, .85); for (const [x, y] of [[-.16, .72], [.16, .72], [0, .5]]) k.ball(0x080a16, .11, x, y * .86, -.62 + (y - .5) * .7); k.box(0xffc534, .5, .16, .04, 0, -.1, -.85); },
    dumpster(k) {
      k.box(0x2f8f5b, 3, 1.7, 1.9, 0, -.08, 0, 0, 0, 0, 'metal'); k.box(0x1f6a43, 3.1, .14, 2, 0, .8, 0);
      for (const s of [-1, 1]) { k.box(0x24303a, 1.45, .1, 1.95, s * .74, .92, 0, 0, 0, s * .05); k.box(0x1f6a43, .3, .35, 2.2, s * 1.5, .1, 0); for (const z of [-.7, .7]) k.tube(0x15181f, .16, .14, s * 1.2, -.95, z, pi / 2, 0, pi / 2); for (let i = 0; i < 2; i++) k.box(0x267a4d, .12, 1.6, 2.02, s * (.45 + i * .6), -.08, 0); }
      k.box(0xf2ead2, 1.3, .5, .02, 0, 0, -.97); k.box(0x2f8f5b, .9, .1, .03, 0, 0, -.98);
    },
    car(k) {
      k.box(0xe4483a, 1.9, .55, 4.2, 0, -.2, 0); k.box(0xf0604f, 1.62, .62, 2.1, 0, .38, .2); k.box(0xa9d8ee, 1.66, .42, 1.8, 0, .42, .2); k.box(0xa9d8ee, 1.45, .44, .08, 0, .38, -.9, -.35); k.box(0xf0604f, 1.5, .08, 1.9, 0, .72, .2);
      for (const s of [-1, 1]) { for (const z of [-1.3, 1.3]) { k.tube(0x15161c, .38, .3, s * .85, -.42, z, 0, 0, pi / 2); k.tube(0xcfd6de, .2, .32, s * .86, -.42, z, 0, 0, pi / 2); } k.ball(0xfff2b0, .16, s * .62, -.12, -2.08); k.box(0xb01f1a, .36, .16, .06, s * .66, -.1, 2.1); }
      k.box(0x22242e, 1.9, .16, .14, 0, -.42, -2.1); k.box(0xfff6df, .55, .16, .04, 0, -.4, -2.19);
    },
    train(k) {
      k.box(0x2a2c38, 2.5, .5, 9.1, 0, -.95, 0); k.tube(0x1f6f8b, 1.05, 5.4, 0, .35, -1.6, pi / 2); k.tube(0x15181f, 1.1, .25, 0, .35, -4.35, pi / 2); k.ball(0xffe8a0, .32, 0, 1.1, -4.4);
      for (const z of [-3.4, -1.6, .2]) k.tube(0xf2b33d, 1.09, .14, 0, .35, z, pi / 2); k.tube(0x15181f, .3, 1, 0, 1.75, -3.4, 0, 0, 0, .46); k.tube(0xf2b33d, .32, .5, 0, 1.5, -1.6, 0, 0, 0, .2);
      k.box(0xb8392e, 2.4, 2.4, 2.5, 0, .45, 3.1); k.box(0x26202c, 2.7, .18, 2.9, 0, 1.72, 3.1); for (const s of [-1, 1]) { k.box(0xbfe6f2, .05, .8, 1.2, s * 1.21, .8, 3.1); k.box(0xc9ccd6, .1, .14, 5.4, s * 1.36, -1.1, -1.2); for (let i = 0; i < 4; i++) k.tube(0xb8392e, .55, .22, s * 1.2, -1.1, -3.2 + i * 1.5, 0, 0, pi / 2); k.tube(0xb8392e, .7, .24, s * 1.2, -1, 3.2, 0, 0, pi / 2); }
      k.box(0xf2b33d, 2.2, .7, .9, 0, -1.2, -4.5, -.5); k.eyes(.28, .42, .6, -4.45); k.box(0x15131c, .8, .1, .06, 0, .02, -4.5);
    },
    fridge(k) { k.box(0xdff1f3, 1.3, 2.6, 1.2, 0, 0, 0); k.box(0xf7ffff, 1.24, .9, .08, 0, .8, -.62); k.box(0xf7ffff, 1.24, 1.55, .08, 0, -.48, -.62); for (const [y, h] of [[.75, .5], [-.2, .8]]) k.box(0x8f9aa6, .08, h, .1, .48, y, -.7); k.box(0xe4483a, .22, .22, .03, -.3, .85, -.67); k.box(0xffc534, .3, .36, .03, -.2, 0, -.67, 0, 0, .1); k.box(0x4fa3e0, .18, .18, .03, .15, -.5, -.67, 0, 0, -.2); },
    duck(k) {   // Admiral Quack: a rubber duck who outranks you
      k.ball(0xffd338, 1.15, 0, -.2, .1, 1, .86, 1.12); k.ball(0xffd338, .72, 0, .85, -.6); k.tube(0xff8a2a, .3, .5, 0, .72, -1.36, pi / 2, 0, 0, .16); k.ball(0xffd338, .4, 0, .25, 1.3, .8, 1, .8);
      for (const s of [-1, 1]) k.ball(0xf4bd1e, .6, s * .95, -.1, .3, .4, .7, 1.1); k.eyes(.17, .33, 1.05, -1.16);
      k.box(0x1f2f5c, 1.35, .14, .9, 0, 1.42, -.55); k.tube(0x1f2f5c, .5, .36, 0, 1.62, -.5); k.box(0xffe27a, .28, .22, .04, 0, 1.62, -1.01); k.box(0xffe27a, 1.02, .07, .92, 0, 1.5, -.55);
    },
    pickle(k) {   // Business Pickle: late for a meeting
      k.tube(0x5f9e3a, .58, 2.2, 0, 0, 0); k.ball(0x5f9e3a, .58, 0, 1.1, 0); k.ball(0x528b31, .58, 0, -1.1, 0);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, y = -1.1 + i * .14; k.ball(0x79b94e, .1, Math.cos(a) * .57, y, Math.sin(a) * .57); }
      k.eyes(.16, .22, .8, -.52); k.box(0x15131c, .4, .06, .05, 0, .42, -.58, 0, 0, .12); for (const s of [-1, 1]) k.box(0x2c4a1c, .3, .07, .06, s * .24, 1.04, -.55, 0, 0, s * .3);
      k.box(0xf7f7f2, .7, .2, .1, 0, .16, -.56); k.box(0xc22f3d, .17, .2, .08, 0, .1, -.62); k.box(0xc22f3d, .24, .62, .06, 0, -.28, -.6); k.box(0x6b4428, .62, .46, .2, .72, -.62, -.1); k.box(0x3d2616, .22, .1, .08, .72, -.35, -.1);
    },
    baguette(k) {   // Baron Baguette: old money, stale crust
      k.tube(0xd79a4c, .48, 5.4, 0, 0, 0, 0, 0, pi / 2); for (const s of [-1, 1]) k.ball(0xc98838, .48, s * 2.7, 0, 0, .9, 1, 1); for (let i = -4; i <= 4; i++) k.box(0xf0cf96, .14, .05, .7, i * .56 + .1, .46, 0, 0, .6, 0);
      k.eyes(.15, .22, .12, -.46); k.tube(0xf2c23d, .23, .04, .22, .12, -.62, pi / 2); for (const s of [-1, 1]) k.box(0x4a2c18, .34, .1, .08, s * .18, -.16, -.5, 0, 0, -s * .3); k.tube(0x1b1a24, .55, .07, 0, .5, 0); k.tube(0x1b1a24, .36, .62, 0, .82, 0); k.tube(0xb02a3a, .37, .13, 0, .6, 0);
    },
    toast(k) {   // Sir Toastalot: knighted at breakfast
      k.box(0xb9742f, 2.8, 2.3, .5, 0, -.2, 0); for (const s of [-1, 1]) k.tube(0xb9742f, .72, .5, s * .68, .85, 0, pi / 2); k.box(0xf5d79a, 2.4, 2, .56, 0, -.2, 0); for (const s of [-1, 1]) k.tube(0xf5d79a, .54, .56, s * .66, .8, 0, pi / 2); k.box(0xffe45c, .7, .6, .1, .62, .7, -.3, 0, 0, .3);
      k.eyes(.2, .4, .2, -.3); k.box(0x15131c, .7, .08, .05, 0, -.4, -.3); for (const s of [-1, 1]) k.box(0x7a4a22, .42, .09, .05, s * .42, .52, -.3, 0, 0, -s * .25);
      k.tube(0xc9ccd6, .5, .5, 0, 1.55, 0, 0, 0, 0, .34); k.box(0xd23b3b, .1, .6, .7, 0, 1.95, .1); k.box(0xdfe6ee, .12, 1.7, .08, -1.6, .2, -.1, 0, 0, .15); k.box(0xf2b33d, .5, .1, .12, -1.52, -.4, -.1, 0, 0, .15);
    },
    gnome(k) {   // Disco Gnome: never stops spinning
      k.tube(0x7a3fd0, .72, 1.5, 0, -.7, 0, 0, 0, 0, .5); k.tube(0xffd23f, .66, .16, 0, -.55, 0); k.ball(0xf0b48c, .45, 0, .35, 0); k.ball(0xffffff, .5, 0, .05, -.18, .95, 1, .6); k.tube(0xff4b8b, .52, 1.25, 0, 1.15, 0, 0, 0, 0, .02);
      k.box(0x15131c, .72, .2, .08, 0, .44, -.44); for (const s of [-1, 1]) { k.box(0x57e0ff, .26, .14, .04, s * .19, .44, -.49); k.tube(0x7a3fd0, .16, .8, s * .72, .1, 0, 0, 0, s * -.9); k.box(0x15131c, .36, .2, .6, s * .3, -1.45, -.12); } k.ball(0xf0b48c, .15, 0, .28, -.5); k.ball(0xe6ecff, .3, 1.05, .62, 0); for (let i = 0; i < 6; i++) k.box([0x57e0ff, 0xff4b8b, 0xffd23f][i % 3], .1, .1, .1, 1.05 + Math.cos(i) * .28, .62 + Math.sin(i * 1.7) * .2, Math.sin(i) * .28);
    },
    ned(k) {   // Blockhead Ned: first day, no idea what is going on
      k.box(0x3f7fd6, 1.24, 1.1, .64, 0, .15, 0); k.box(0xf4c79a, .84, .8, .8, 0, 1.1, 0); k.box(0x6a4327, .9, .22, .86, 0, 1.52, 0); for (const s of [-1, 1]) { k.box(0x6c7a58, .54, 1, .6, s * .33, -.95, 0); k.box(0x3f7fd6, .54, .4, .56, s * .95, .5, 0); k.box(0xf4c79a, .52, .75, .54, s * .95, -.05, 0); k.box(0x2a2433, .56, .18, .7, s * .33, -1.42, -.05); k.box(0x15131c, .12, .2, .04, s * .19, 1.15, -.41); }
      k.box(0x15131c, .3, .16, .04, .02, .88, -.41, 0, 0, .1); k.box(0xffffff, .5, .3, .03, -.2, .35, -.33); k.box(0xe4483a, .5, .09, .035, -.2, .47, -.33); k.tube(0xffd23f, .12, .4, 0, 1.8, 0, 0, 0, .3); k.ball(0xe4483a, .14, -.06, 2.02, 0);
    },
  };
  const made = {};
  J.model = type => { const d = J.PROPS[type]; if (!made[d.id]) { made[d.id] = new T.Group(); MODELS[d.id](kit(made[d.id])); } return made[d.id].clone(); };

  // ---------- blocks ----------
  // One illustrated atlas per world. The broad faces have long grain and
  // printed grading marks, the short ends have rings around a displaced pith.
  const timber=new Map();
  function stamp(look,tint){
    if(timber.has(tint))return timber.get(tint);
    let atlas=timber.get(look);
    if(!atlas){
      const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
      const q=canvas.getContext('2d'),rand=J.rng(441);
      const line=(x,y,w,h,c)=>{q.fillStyle=c;q.fillRect(x,y,w,h);};
      const panels=[[0,0,1016,336],[0,344,1016,232],[0,584,512,344]];
      for(const [x,y,w,h] of panels){
        q.save();q.translate(x,y);q.beginPath();q.rect(0,0,w,h);q.clip();
        line(0,0,w,h,'#fff5de');
        for(let i=0;i<135;i++){
          q.strokeStyle=i%4?'rgba(93,38,11,.13)':'rgba(255,255,248,.68)';
          q.lineWidth=.45+rand()*2.4;q.beginPath();
          if(y===584) q.ellipse(164,235,i*3.9+1,i*3+.5,-.27,0,Math.PI*2);
          else{
            const v=rand()*h,dx=rand()*250-210;
            q.moveTo(dx,v);
            for(let j=0;j<96;j++){
              const u=dx+j*14;
              q.lineTo(u,v+Math.sin(j*.16+i)*3+9*Math.exp(-((u-630)**2+(v-86)**2)/1700)+rand()*1.3);
            }
          }
          q.stroke();
        }
        for(const inset of [0,5,10]){
          q.strokeStyle=inset===0?'#653c34':inset===5?'#b78561':'#fff9d4';q.lineWidth=inset?4:12;
          q.strokeRect(inset,inset,w-2*inset,h-2*inset);
        }
        const ink='#493838';
        if(y===344){
          for(const u of [44,w-73]){
            line(u,0,24,h,ink);line(u+4,0,14,h,'#ffcc68');
            for(let i=0;i<5;i++)line(u+4,15+i*49,14,7,ink);
          }
          q.font='bold 36px monospace';q.fillStyle=ink;q.fillText('XL  //  09',108,158);
          line(108,167,221,5,ink);
          for(let i=0;i<19;i++)line(w-244+i*7,52,2+i%4,42,ink);
        }else if(y===584){
          q.strokeStyle=ink;q.lineWidth=7;q.strokeRect(137,101,238,140);
          q.font='bold 72px monospace';q.fillStyle=ink;q.fillText('LM',215,195);
          for(const u of [154,328])for(let i=0;i<3;i++)line(u,138+i*28,28,15,ink);
        }else{
          for(let i=0;i<18;i++)line(37+i*55,16,4,i%3?13:25,ink);
        }
        for(let i=0;i<660;i++)line(rand()*w,rand()*h,rand()*12+1,rand()*2+.3,i%3?'#80442933':'#fff5deaa');
        q.restore();
      }
      atlas=keep(new T.CanvasTexture(canvas));atlas.anisotropy=4;timber.set(look,atlas);
    }
    const mat=keep(E.ink(new T.MeshLambertMaterial({map:atlas,color:tint}),true));
    timber.set(tint,mat);return mat;
  }
  const shapes = {};
  function shape(half) {
    if (shapes[half]) return shapes[half];
    const e = J.ext(half ? J.HALF : 0), w = e[0] * 2, h = e[1] * 2 - .012, d = e[2] * 2, g = keep(new T.BoxGeometry(w, h, d)), uv = g.attributes.uv;
    for(let f=0;f<6;f++){
      const [y,w0,h0]=f<2?[584,512,344]:f<4?[0,1016,336]:[344,1016,232];
      for(let i=f*4;i<f*4+4;i++)uv.setXY(i,(2+uv.getX(i)*(w0-4))/1024,1-(y+2+(1-uv.getY(i))*(h0-4))/1024);
    }
    // cracks: jagged dark strips round the middle, on every face
    const p = [], r = J.rng(half ? 3 : 8), strip = (pts, o) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], t = .035 + .03 * r(); p.push(...o(a[0] - t, a[1]), ...o(b[0] - t, b[1]), ...o(b[0] + t, b[1]), ...o(a[0] - t, a[1]), ...o(b[0] + t, b[1]), ...o(a[0] + t, a[1])); } };
    const zig = (x, a, b) => Array.from({ length: 7 }, (_, i) => [x + (r() - .5) * .9, a + (b - a) * i / 6]);
    for (const x of half ? [0] : [-1.7, .1, 1.5]) for (const s of [-1, 1]) { strip(zig(x, -d / 2, d / 2), (u, v) => [u, s * (h / 2 + .012), v]); strip(zig(x, -h / 2, h / 2), (u, v) => [u, v, s * (d / 2 + .012)]); }
    const crack = keep(new T.BufferGeometry()); crack.setAttribute('position', new T.Float32BufferAttribute(p, 3)); crack.computeVertexNormals();
    const cap = keep(new T.BoxGeometry(w + .1, .07, d + .1));
    return shapes[half] = { g, crack, cap, h };
  }
  const crackMat = new T.MeshBasicMaterial({ color: 0x2a120c, side: T.DoubleSide });
  J.blockMesh = function (id, half, look) {
    const s = shape(half), g = new T.Group(), m = new T.Mesh(s.g, stamp(look,look.blocks[id % look.blocks.length]));
    m.castShadow = m.receiveShadow = true; g.add(m);
    const c = new T.Mesh(s.crack, crackMat); c.visible = false; g.add(c);
    // Winter: a bright lid that hangs over the edge, so it is hard to tell where the block stops
    if (look.snow) { const t = new T.Mesh(s.cap, E.mat(0xf6fbff)); t.position.y = s.h / 2 + .012; t.receiveShadow = true; g.add(t); }
    g.userData = { m, c, plain: m.material, half };
    return g;
  };

  // ---------- the launcher ----------
  J.launcher = function (look) {
    const g = new T.Group(), k = kit(g), z = 0;
    k.box(look.deck, 5, .3, 5.2, 0, -.15, z + .4, 0, 0, 0, 'metal'); k.box(look.trim, 5.1, .12, .14, 0, .06, -2.2);
    for (const s of [-1, 1]) { k.box(look.trim, .1, .1, 5, s * 2.45, 1, .4); for (const q of [-1.9, .4, 2.8]) k.box(0x2b2e3a, .1, 1, .1, s * 2.45, .5, q); k.box(0x2b2e3a, .5, 1.2, .5, s * 2.2, -.8, 2.6); }
    const ramp = new T.Group(), r = kit(ramp); ramp.position.set(0, .5, -1); g.add(ramp);
    for (const s of [-1, 1]) { r.box(0xc9ccd6, .22, .16, 5, s * .75, 0, -.6); r.box(look.trim, .1, .3, 5, s * 1.05, .06, -.6); } for (let i = 0; i < 6; i++) r.box(0x2b2e3a, 1.7, .08, .16, 0, -.08, 1.5 - i * .85); r.tube(0x2b2e3a, .3, 2.2, 0, -.05, 1.7, 0, 0, pi / 2);
    // Recessed feed rollers, hydraulic rams and enamel safety rails.
    for(const side of [-1,1]){
      r.tube(0x1d2332,.16,4.5,side*.59,0,-.62,pi/2);
      r.tube(0x8399a6,.115,1.18,side*.59,.04,-2.48,pi/2);
      r.tube(look.trim,.38,.22,side*1.17,-.05,1.7,0,0,pi/2);
      r.tube(0x192130,.19,.26,side*1.18,-.05,1.7,0,0,pi/2);
      for(let j=0;j<6;j++)r.box(0x271e29,.12,.018,.24,side*1.05,.219,-2.89+j*.44,0,.33*side);
    }
    for(let i=0;i<7;i++)r.tube(0x586170,.105,1.14,0,.01,-2.8+.52*i,0,0,pi/2);
    const sled = r.box(0xff5a3c, 1.8, .22, .5, 0, .14, 1.2);
    g.userData = { ramp, sled, load: null, type: -1 };
    return g;
  };
  J.freeModels = function () { for (const g of own) g.dispose(); own.clear(); timber.clear(); for (const k in made) delete made[k]; for (const k in shapes) delete shapes[k]; };
})();
