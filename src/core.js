// LarpMod 3D engine: renderer, map building, props, characters, movement, bot paths and effects.
(function () {
  'use strict';
  const LM = window.LM;
  const T = window.THREE;
  const E = LM.E = {};
  const STEP = 0.42;
  let renderer, scene, camera, world = null, phong = false, sky = null;
  const geoCache = new Map(), matCache = new Map(), infoCache = new Map(), texCache = new Map();
  const fx = [];

  E.init = function (canvas) {
    const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    E.mobile = mobile;
    let q = null;
    try { q = localStorage.getItem('lm-q'); } catch (e) { }
    E.high = q ? q === 'high' : !mobile;
    renderer = new T.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.75));
    renderer.shadowMap.enabled = E.high;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(75, 1, 0.1, 400);
    camera.rotation.order = 'YXZ';
    scene.add(camera);
    E.renderer = renderer; E.scene = scene; E.camera = camera;
    E.resize();
    addEventListener('resize', E.resize);
  };
  E.setQuality = function (high) {
    E.high = !!high;
    try { localStorage.setItem('lm-q', high ? 'high' : 'low'); } catch (e) { }
    renderer.shadowMap.enabled = E.high;
    if (world) E.loadMap(world.name, true, world.seed);
    matCache.forEach(m => { m.needsUpdate = true; });
  };
  E.resize = function () {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  E.render = function () {
    if (sky) sky.position.copy(camera.position);
    if (world?.animateSet) world.animateSet(camera,performance.now()*.001);
    if (E.drawFrame) E.drawFrame(renderer,scene,camera);
    else renderer.render(scene, camera);
  };

  // ---------- textures drawn in code: soft patterns that the colour tints ----------
  function tex(kind) {
    if (!kind || kind === 'none') return null;
    let t = texCache.get(kind);
    if (t) return t;
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    const r = LM.rng(kind.length * 977 + kind.charCodeAt(0));
    const noise = (lo, hi, n, size) => { for (let i = 0; i < n; i++) { const v = lo + r() * (hi - lo) | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(r() * S, r() * S, size, size); } };
    x.fillStyle = '#fff'; x.fillRect(0, 0, S, S);
    if (kind === 'plaster') noise(243, 255, 700, 2);
    else if (kind === 'concrete') { noise(228, 252, 400, 5); noise(215, 245, 1200, 1); }
    else if (kind === 'carpet') noise(200, 255, 3000, 1);
    else if (kind === 'grass') { noise(170, 255, 2600, 2); noise(150, 210, 300, 3); }
    else if (kind === 'dirt') noise(180, 250, 1400, 3);
    else if (kind === 'wood') {
      for (let i = 0; i < 8; i++) {
        const y0 = i * 16, v = 215 + r() * 40 | 0;
        x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(0, y0, S, 16);
        for (let k = 0; k < 7; k++) { const g = v - 15 - r() * 25 | 0; x.fillStyle = `rgba(${g},${g},${g},.55)`; x.fillRect(0, y0 + 1 + r() * 14, S, 1); }
        x.fillStyle = 'rgba(90,90,90,.7)'; x.fillRect(0, y0, S, 1.5);
        x.fillRect(r() * S, y0, 1.5, 16);
      }
    } else if (kind === 'tile') {
      noise(236, 255, 600, 2);
      x.fillStyle = 'rgba(120,120,120,.75)';
      for (let i = 0; i <= 4; i++) { x.fillRect(i * 32 - 1, 0, 2, S); x.fillRect(0, i * 32 - 1, S, 2); }
    } else if (kind === 'brick') {
      x.fillStyle = 'rgb(150,150,150)'; x.fillRect(0, 0, S, S);
      for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) {
        const v = 205 + r() * 50 | 0, off = row % 2 ? 16 : 0;
        x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(col * 32 + off + 1, row * 16 + 1, 30, 14);
      }
    } else if (kind === 'metal') {
      for (let i = 0; i < 16; i++) { const v = i % 2 ? 235 : 205; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * 8, 0, 8, S); }
      noise(190, 255, 300, 1);
    } else if (kind === 'stone') {
      x.fillStyle = 'rgb(140,140,140)'; x.fillRect(0, 0, S, S);
      for (let i = 0; i < 26; i++) { const v = 195 + r() * 55 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(r() * S, r() * S, 18 + r() * 26, 14 + r() * 18); }
    } else if (kind === 'panel') {
      noise(225, 255, 500, 2);
      x.fillStyle = 'rgba(110,110,110,.6)'; x.fillRect(0, 0, S, 2); x.fillRect(0, 0, 2, S);
    }
    // Broken ink and small fasteners, at a fixed world scale.
    if (['concrete','panel','metal'].includes(kind)) {
      for (const u of [5,123]) for (const v of [5,123]) {
        x.fillStyle = '#888'; x.fillRect(u-1,v-1,3,3);
        x.fillStyle = '#ddd'; x.fillRect(u-1,v-1,2,1);
      }
      if (kind === 'concrete') {
        x.fillStyle = '#aaa'; x.fillRect(0,0,S,1); x.fillRect(0,0,1,S);
        for (let j=0;j<15;j++) {
          x.fillStyle = 'rgba(40,30,23,.09)';
          x.fillRect(r()*S,r()*S,r()*17,1);
        }
      }
    }
    if (kind === 'grass') {
      x.fillStyle = 'rgba(42,60,36,.31)';
      for (let j=0;j<105;j++) {
        const u=r()*S,v=r()*S;
        x.beginPath(); x.moveTo(u,v); x.lineTo(u-3,v-5); x.lineTo(u+1,v-2);
        x.lineTo(u+3,v-6); x.lineTo(u+2,v); x.fill();
      }
    }
    // Broad, broken dry-brush marks instead of high contrast pixel noise.
    if (kind === 'plaster' || kind === 'tile') {
      x.fillStyle='rgba(255,252,245,.28)'; x.fillRect(0,0,S,S);
    }
    if (kind === 'brick' || kind === 'tile' || kind === 'wood') {
      const step = kind === 'tile' ? 32 : 16;
      for(let y=0;y<S;y+=step) {
        x.fillStyle='rgba(46,30,40,.28)'; x.fillRect(0,y+1,S,1);
        x.fillStyle='rgba(255,246,210,.58)'; x.fillRect(0,y+step-2,S,1);
      }
    }
    for(let j=0;j<57;j++) {
      const u=r()*S, v=r()*S, w=3+r()*18, slope=kind==='wood'?0:-w*.38;
      x.fillStyle=j%3?'rgba(30,23,47,.053)':'rgba(255,232,190,.24)';
      x.beginPath(); x.moveTo(u,v); x.lineTo(u+w,v+slope);
      x.lineTo(u+w*.23,v+1.6+slope*.23); x.fill();
    }
    if (kind === 'snow') { noise(236,255,900,3); noise(222,244,160,2); } else noise(185,243,300,1);
    if (kind==='botany') x.clearRect(0,0,S,S);
    t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    LM.Art?.texture(t,kind);
    texCache.set(kind, t);
    return t;
  }
  const TEX_SCALE = { wood: 2, tile: 2, brick: 2.4, metal: 2, plaster: 3, concrete: 4, carpet: 2, grass: 3, dirt: 3, stone: 3, panel: 2, snow: 5 };

  // Bake ceiling pools and wall contact shading into one overhead texture.
  // Separate ground and upper-storey channels keep upstairs lights off the street.
  const wash={value:null}, washBounds={value:null};
  function bakeLighting(def) {
    if(wash.value) wash.value.dispose();
    const [x0,x1,z0,z1]=def.bounds, size=E.high?512:256;
    const sx=size/(x1-x0), sz=size/(z1-z0);
    const pixels=new Uint8Array(size*size*4);
    function stamp(x,z,w,d,r,channel,amount) {
      const left=Math.max(0,Math.floor((x-x0-w-r)*sx)), right=Math.min(size,Math.ceil((x-x0+w+r)*sx));
      const top=Math.max(0,Math.floor((z-z0-d-r)*sz)), bottom=Math.min(size,Math.ceil((z-z0+d+r)*sz));
      for(let j=top;j<bottom;j++) for(let i=left;i<right;i++) {
        const u=Math.max(0,Math.abs(x0+(i+.5)/sx-x)-w)/r;
        const v=Math.max(0,Math.abs(z0+(j+.5)/sz-z)-d)/r;
        const t=Math.max(0,1-u*u-v*v), at=(j*size+i)*4+channel;
        pixels[at]=Math.max(pixels[at],Math.round(amount*t*t));
      }
    }
    for(const [x,y,z] of def.lights||[]) stamp(x,z,0,0,4.9,y>5?1:0,255);
    for(const [x,y,z,w,h,d,,flag] of def.boxes) {
      if(flag || h<.45 || y<-.4 || y>5 || w*d>85) continue;
      stamp(x,z,w/2,d/2,.56,y>2.6?3:2,210);
    }
    const map=new T.DataTexture(pixels,size,size,T.RGBAFormat);
    map.magFilter=T.LinearFilter; map.minFilter=T.LinearFilter; map.needsUpdate=true;
    wash.value=map; washBounds.value=new T.Vector4(x0,z0,1/(x1-x0),1/(z1-z0));
  }

  // Keep Three's shadow maps, flashlights, fog and emissive lights. Shape the
  // existing light into painted bands before fog. No extra scene render.
  function ink(material, panels=false) {
    material.customProgramCacheKey = () => panels ? 'lm-panels' : 'lm-figures';
    material.onBeforeCompile = shader => {
      if(panels) {
        shader.uniforms.lmWash=wash;
        shader.uniforms.lmBounds=washBounds;
      }
      const vary = panels ? 'varying vec4 lmBorder; varying vec4 lmSurface; uniform sampler2D lmWash; uniform vec4 lmBounds;' : 'varying vec3 lmNormal; varying vec3 lmEye;';
      shader.vertexShader = vary + (panels ? 'attribute vec4 border;\n' : '\n') +
        shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' +
          (panels ? 'lmBorder = border; lmSurface = vec4(position, normal.y);' : 'lmNormal = transformedNormal; lmEye = -mvPosition.xyz;'));
      shader.fragmentShader = vary + '\n' + shader.fragmentShader.replace('#include <envmap_fragment>', `
        float lmKey = dot(outgoingLight, vec3(.25,.62,.13));
        float lmTone = lmKey / (.055 + dot(diffuseColor.rgb, vec3(.25,.62,.13)));
        float lmBand = smoothstep(.32,.4,lmTone) + smoothstep(.72,.81,lmTone);
        outgoingLight *= mix(vec3(.78,.84,.98), vec3(1.09,1.045,.98), lmBand*.5);
        ${panels ? `
          // Edge coordinates are in metres, so long walls never stretch a bevel.
          vec2 lmEnds = min(lmBorder.xy, lmBorder.zw);
          float lmEdge = min(lmEnds.x, lmEnds.y);
          float lmWidth = clamp(.0017 / gl_FragCoord.w, .003, .026);
          float lmStroke = 1. - smoothstep(.002, .002 + lmWidth, lmEdge);
          float lmLip = 1. - smoothstep(.009, .022 + lmWidth, min(lmBorder.x,lmBorder.w));
          outgoingLight *= 1. - .24 * (1. - smoothstep(.0,.24,lmBorder.y));
          outgoingLight += lmLip * vec3(.14,.113,.075) * min(1.,lmTone);
          outgoingLight *= 1. - .53 * lmStroke;
          vec4 lmBake = texture2D(lmWash,(lmSurface.xz-lmBounds.xy)*lmBounds.zw);
          vec2 lmPool = mix(lmBake.rb,lmBake.ga,smoothstep(2.85,3.12,lmSurface.y));
          outgoingLight *= 1. - .39 * lmPool.y * max(lmSurface.w,0.);
          outgoingLight += diffuseColor.rgb * lmPool.x * vec3(.29,.18,.08);
        ` : `
          float lmFacing = abs(dot(normalize(lmNormal),normalize(lmEye)));
          float lmRim = smoothstep(.10,.22,lmFacing) * (1.-smoothstep(.22,.38,lmFacing));
          outgoingLight += lmRim * vec3(.105,.134,.15) * min(1.,lmTone);
          outgoingLight *= .48 + .52 * smoothstep(.025,.135,lmFacing);
        `}
        #include <envmap_fragment>
      `);
      LM.Art?.lightShader(shader);
    };
    return material;
  }
  function mat(color, extra) {
    const key = color + '|' + (phong ? 1 : 0) + '|' + (extra ? JSON.stringify(extra) : '');
    let m = matCache.get(key);
    if (!m) {
      m = phong ? new T.MeshPhongMaterial(Object.assign({ color, shininess: 4 }, extra || {})) : new T.MeshLambertMaterial(Object.assign({ color }, extra || {}));
      matCache.set(key, ink(m));
    }
    return m;
  }
  function texMat(color, kind) {
    const key = color + '|' + (phong ? 1 : 0) + '|t' + kind;
    let m = matCache.get(key);
    if (!m) {
      const map = tex(kind);
      m = phong ? new T.MeshPhongMaterial({ color, shininess: 4, map }) : new T.MeshLambertMaterial({ color, map });
      matCache.set(key, ink(m));
    }
    return m;
  }
  E.ink = ink;
  E.surfaceTexture = tex;
  E.mat = mat;
  E.texMat = texMat;
  function panelMaterial(color,kind) {
    const base = kind === 'none' ? mat(color) : texMat(color,kind);
    const key = 'panel|' + base.uuid;
    if (!matCache.has(key)) {
      const m=ink(base.clone(),true);
      // In the dark, the yellow lip identifies a vaultable opening even
      // with the flashlight off. Fog still limits its range.
      if(color===0xd6a93b) m.emissive.setHex(0x885408);
      matCache.set(key,m);
    }
    return matCache.get(key);
  }

  function partGeo(p) {
    const key = p.join(',');
    let g = geoCache.get(key);
    if (g) return g;
    const [s, sx, sy, sz, px, py, pz, , rx] = p;
    if (s === 'b') g = new T.BoxGeometry(sx, sy, sz);
    else if (s === 'c') g = new T.CylinderGeometry(sx / 2, sx / 2, sy, 16);
    else if (s === 't') g = new T.CylinderGeometry(sz / 2, sx / 2, sy, 16); // tapered: sx at the bottom, sz at the top
    else if (s === 'k') g = new T.ConeGeometry(sx / 2, sy, 16);
    else g = new T.SphereGeometry(sx / 2, 16, 12);
    if (rx === 'x') g.rotateX(Math.PI / 2);
    if (rx === 'z') g.rotateZ(Math.PI / 2);
    g.translate(px, py, pz);
    geoCache.set(key, g);
    return g;
  }

  // size, health and collision size of a prop type
  E.propInfo = function (type) {
    let i = infoCache.get(type);
    if (i) return i;
    const def = LM.PROPS[type] || LM.PROPS.smallbox;
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, minz = 1e9, maxz = -1e9;
    for (const p of def.p) {
      const [s, sx, sy, sz, px, py, pz, , rx] = p;
      const r = s === 't' ? Math.max(sx, sz) / 2 : sx / 2;
      let hx, hy, hz;
      if (s === 'b') { hx = sx / 2; hy = sy / 2; hz = sz / 2; }
      else if (s === 's') { hx = hy = hz = sx / 2; }
      else if (rx === 'x') { hx = r; hy = r; hz = sy / 2; }
      else if (rx === 'z') { hx = sy / 2; hy = r; hz = r; }
      else { hx = r; hy = sy / 2; hz = r; }
      minx = Math.min(minx, px - hx); maxx = Math.max(maxx, px + hx);
      miny = Math.min(miny, py - hy); maxy = Math.max(maxy, py + hy);
      minz = Math.min(minz, pz - hz); maxz = Math.max(maxz, pz + hz);
    }
    const w = maxx - minx, h = maxy - Math.min(0, miny), d = maxz - minz;
    const vol = w * h * d;
    i = {
      type, name: def.n, minx, maxx, miny, maxy, minz, maxz, w, h, d,
      hp: Math.max(35, Math.min(200, Math.round(35 + vol * 110))),
      rad: Math.max(.16, Math.min(.85, Math.max(w, d) / 2 * .85)),
    };
    infoCache.set(type, i);
    return i;
  };
  E.propHp = (t) => E.propInfo(t).hp;

  // the shapes of one prop type, with parts whose faces meet in one plane pulled a few mm apart
  const propGeoCache = new Map();
  function propGeos(type, def) {
    let out = propGeoCache.get(type);
    if (out) return out;
    const items = [];
    def.p.forEach((p, i) => {
      const [sh, sx, sy, sz, px, py, pz, col, rx, tk] = p;
      let h;
      if (sh === 'b') h = [sx / 2, sy / 2, sz / 2];
      else if (sh === 'c' || sh === 't') { const r = sh === 't' ? Math.max(sx, sz) / 2 : sx / 2; h = rx === 'x' ? [r, r, sy / 2] : rx === 'z' ? [sy / 2, r, r] : [r, sy / 2, r]; }
      else return; // spheres and cones have no flat faces worth moving
      const axes = sh === 'b' ? 7 : rx === 'x' ? 4 : rx === 'z' ? 1 : 2;
      items.push({ i, p, axes, k: col + '|' + (tk || ''), lo: [px - h[0], py - h[1], pz - h[2]], hi: [px + h[0], py + h[1], pz + h[2]] });
    });
    declash(items, [.003, .003, .003]);
    out = def.p.map(p => partGeo(p));
    for (const v of items) {
      if (v.lo.every((x, a) => x === v.vlo[a]) && v.hi.every((x, a) => x === v.vhi[a])) continue;
      const g = partGeo(v.p).clone(), m = new T.Matrix4(), sc = [0, 1, 2].map(a => (v.vhi[a] - v.vlo[a]) / (v.hi[a] - v.lo[a]));
      m.makeTranslation(-(v.lo[0] + v.hi[0]) / 2, -(v.lo[1] + v.hi[1]) / 2, -(v.lo[2] + v.hi[2]) / 2); g.applyMatrix4(m);
      m.makeScale(sc[0], sc[1], sc[2]); g.applyMatrix4(m);
      m.makeTranslation((v.vlo[0] + v.vhi[0]) / 2, (v.vlo[1] + v.vhi[1]) / 2, (v.vlo[2] + v.vhi[2]) / 2); g.applyMatrix4(m);
      out[v.i] = g;
    }
    out.parts = items;
    propGeoCache.set(type, out);
    return out;
  }

  // One shared detail mesh per prop design. Render the same trim on disguises
  // and scenery without changing the support surfaces used by movement.
  const trim = {
    smallbox(box) {
      for (const s of [-1,1]) {
        box(.006,.35,.115,0xdeb780,s*.226,.175,0);
        box(.173,.096,.004,0xffeaca,s*.083,.231,s*.201);
        for(let i=0;i<9;i++) box(.003+i%3*.002,.048,.006,0x49322c,s*(.026+i*.011),.238,s*.204);
        box(.45,.012,.006,0x885536,0,.02,s*.2);
      }
      box(.446,.003,.006,0x886146,0,.366,0);
    },
    crate(box,tube) {
      for (const s of [-1,1]) {
        box(.092,.665,.84,0x774025,s*.347,.4,0);
        box(.825,.068,.017,0xd09a56,0,.4,s*.41,0,0,s*.68);
        box(.016,.071,.815,0xc58946,s*.41,.4,0,s*.68);
        for(const x of [-.347,.347]) for(const y of [.12,.68]) {
          box(.12,.096,.016,0x3a3b40,x,y,s*.424);
          tube(.016,.018,0xc1b396,x,y,s*.428);
        }
        for (let j=-1;j<=1;j++) box(.011,.46,.006,0x683f26,j*.173,.4,s*.4);
      }
    },
    bookshelf(box) {
      const books=[0xd0ac6a,0x92443e,0x235361,0x648078,0x4a3849,0xbc6a36,0x365071];
      for (const s of [-1,1]) {
        box(.057,1.88,.04,0xae7641,.47*s,.95,.178);
        box(.013,1.85,.01,0x522f22,.435*s,.95,.191);
      }
      for(let j=0;j<3;j++) {
        const y=.21+j*.55;
        box(.89,.484,.012,0x32262a,0,y+.22,.19);
        box(.927,.053,.067,0xc08750,0,y-.02,.193);
        for(let i=0;i<10;i++) {
          const x=-.387+.086*i,h=.316+.032*((i*7+j*3)%5);
          box(.08,h,.018,books[(i+j*4)%7],x,y+h/2,.204);
          box(.069,.017,.004,0xe6c895,x,y+h-.055,.215);
          if(i%2) box(.072,.008,.004,0x262434,x,y+.035,.215);
        }
      }
    },
    barrel(box,tube,add) {
      for (const y of [.026,.87]) add(new T.CylinderGeometry(.311,.311,.037,16),0x243d53,0,y,0);
      add(new T.CylinderGeometry(.046,.05,.012,10),0x193040,.15,.905,0);
      box(.23,.166,.016,0xf4c858,0,.462,.302);
      for (const s of [-1,1]) box(.039,.141,.012,0x262a32,s*.042,.462,.316,0,0,s*.55);
    },
    computer(box) {
      box(.456,.041,.004,0x142c48,0,.475,.028);
      box(.159,.231,.005,0x213b51,-.144,.338,.028);
      for(let j=0;j<6;j++) {
        const w=.057+.019*(j*7%5);
        box(w,.008,.005,j%3?0x72cbbe:0xffc361,-.21+w/2,.42-.031*j,.034);
        box(.022,.025+j*.02,.004,0x7edcdb,-.015+j*.039,.273+j*.01,.029);
      }
      box(.012,.007,.005,0x54eabe,.219,.209,.023);
    },
    mug(box,tube,add) {
      add(new T.CylinderGeometry(.047,.047,.002,16),0x583523,0,.121,0);
      add(new T.CylinderGeometry(.056,.056,.015,16),0x287b8d,0,.037,0);
    },
    drawers(box) {
      for(const y of [.15,.45,.75]) {
        box(.84,.251,.016,0xbc8958,0,y,.231);
        box(.209,.043,.034,0x3a2b28,0,y,.25);
        box(.18,.013,.01,0xd0aa6d,0,y+.01,.269);
      }
    },
    sofa(box) {
      for(const x of [-.35,.35]) {
        box(.681,.078,.59,0x7186ae,x,.436,.082);
        box(.68,.352,.066,0x627eae,x,.662,-.193,-.09);
        box(.667,.012,.015,0x344661,x,.43,.383);
      }
    }
  };
  E.makeProp = function (type, tag) {
    const def = LM.PROPS[type] || LM.PROPS.smallbox;
    const g = new T.Group(), geos = propGeos(LM.PROPS[type] ? type : 'smallbox', def);
    if (LM.Art?.prop) {
      const oldTrim = Object.prototype.hasOwnProperty.call(trim,type) ? () => assembly('trim:'+type,trim[type]).geometry : null;
      return LM.Art.prop(type,tag,def,geos,oldTrim);
    }
    for (let pi = 0; pi < def.p.length; pi++) {
      const p = def.p[pi];
      const m = new T.Mesh(geos[pi], p[9] === 'glow' ? new T.MeshBasicMaterial({ color: p[7] }) : p[9] ? texMat(p[7], p[9]) : mat(p[7]));
      if (tag) m.userData = tag;
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
    }
    if (Object.prototype.hasOwnProperty.call(trim,type)) {
      const detail=assembly('trim:'+type,trim[type]);
      if(tag) detail.userData=tag;
      g.add(detail);
    }
    g.userData = Object.assign({ type }, tag || {});
    return g;
  };

  // merge many static shapes of one look into one mesh, so phones draw them fast
  function mergeGeos(list, scale, panels=false) {
    let n = 0;
    for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const border = panels && new Float32Array(n * 4);
    let o = 0;
    for (const g of list) {
      if (panels && g.userData.panel) g.computeBoundingBox();
      const bounds = panels && g.userData.panel && g.boundingBox;
      const p = g.attributes.position.array, q = g.attributes.normal.array, c = g.attributes.position.count;
      pos.set(p, o * 3); nor.set(q, o * 3);
      for (let i = 0; i < c; i++) {
        const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], nx = Math.abs(q[i * 3]), ny = Math.abs(q[i * 3 + 1]);
        let u, v;
        if (ny > .5) { u = x; v = z; } else if (nx > .5) { u = z; v = y; } else { u = x; v = y; }
        uv[(o + i) * 2] = u / scale; uv[(o + i) * 2 + 1] = v / scale;
        if (bounds) {
          const a=ny>.5 || nx<=.5?'x':'z', b=ny>.5?'z':'y', at=(o+i)*4;
          border[at]=u-bounds.min[a]; border[at+1]=v-bounds.min[b];
          border[at+2]=bounds.max[a]-u; border[at+3]=bounds.max[b]-v;
        } else if (panels) border.fill(1,(o+i)*4,(o+i+1)*4);
      }
      o += c; g.dispose();
    }
    const m = new T.BufferGeometry();
    m.setAttribute('position', new T.BufferAttribute(pos, 3));
    m.setAttribute('normal', new T.BufferAttribute(nor, 3));
    m.setAttribute('uv', new T.BufferAttribute(uv, 2));
    if (panels) m.setAttribute('border', new T.BufferAttribute(border,4));
    m.computeBoundingSphere(); m.computeBoundingBox();
    return m;
  }

  // A single cut-paper panorama outside the play space. The camera carries
  // it with the sky so even the rooftop and spectator cameras see a horizon.
  function horizon(g, th, name) {
    if (LM.MAP_MODES.dr.includes(name)) return;
    const city = ['office','mall','school','roof','plaza','depot','yard','ship'].includes(name);
    const c = document.createElement('canvas');
    c.width = 2048; c.height = 256;
    const x = c.getContext('2d'), r = LM.rng(name.charCodeAt(0)*73 + name.length);
    const tint = new T.Color(th.sky ? th.sky[1] : th.bg);
    const ink = new T.Color(th.night ? 0x010407 : th.stars || name === 'roof' ? 0x392a50 : 0x244554);
    for (let layer=0;layer<2;layer++) {
      const color = tint.clone().lerp(ink, th.night ? .55+layer*.24 : .29+layer*.22).getStyle();
      for (let u=0;u<c.width;) {
        const w = city ? 13+Math.floor(r()*36) : 5+Math.floor(r()*11);
        const base = 132+layer*24-13*Math.sin(u*Math.PI/128);
        const y = Math.floor(base-r()*(city ? 65 : 32));
        x.fillStyle = color;
        if (city) {
          x.fillRect(u,y,w,256-y);
          if (r()<.4) {
            x.fillRect(u+3,y-6,w/2,6);
            x.fillRect(u+6,y-19,1,16);
          }
          x.fillStyle = name === 'roof' ? '#ffd19b' : 'rgba(255,249,210,.38)';
          for (let j=y+5;j<156;j+=7) for (let i=u+3;i<u+w-3;i+=6)
            if (r()<.28) x.fillRect(i,j,3,2);
        } else {
          x.beginPath(); x.moveTo(u-5,base+8); x.lineTo(u+w/2,y-12);
          x.lineTo(u+w+5,base+8); x.fill(); x.fillRect(u,base+5,w,256);
        }
        u+=w;
      }
    }
    // Blend the base of the silhouette back into the sky below eye level.
    const fade = x.createLinearGradient(0,175,0,256);
    fade.addColorStop(0,'rgba(0,0,0,0)'); fade.addColorStop(1,'#000');
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = fade; x.fillRect(0,175,c.width,81);
    const map = new T.CanvasTexture(c);
    const strip = new T.Mesh(new T.CylinderGeometry(215,215,168,96,1,true),
      new T.MeshBasicMaterial({map, side:T.BackSide, transparent:true, depthWrite:false, fog:false}));
    strip.renderOrder = -1;
    strip.position.y = 7;
    g.add(strip);
  }

  function makeSky(th, name) {

    const top = new T.Color(th.sky ? th.sky[0] : th.bg), mid = new T.Color(th.sky ? th.sky[1] : th.bg), low = new T.Color(th.sky ? (th.sky[2] || th.sky[1]) : th.bg);
    const geo = new T.SphereGeometry(300, 24, 16);
    const cols = [], p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 300, c = y > 0 ? mid.clone().lerp(top, Math.pow(y, .6)) : mid.clone().lerp(low, Math.min(1, -y * 3));
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    const g = new T.Group();
    g.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })));
    horizon(g, th, name);
    if (th.night || th.stars) {
      const r = LM.rng(99), sp = [];
      for (let i = 0; i < 500; i++) { const a = r() * Math.PI * 2, e = .1 + r() * 1.3, R = 280; sp.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); }
      const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
      g.add(new T.Points(sg, new T.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, fog: false })));
    }
    if (th.moon) {
      const m = new T.Mesh(new T.SphereGeometry(9, 16, 12), new T.MeshBasicMaterial({ color: 0xf4f1de, fog: false }));
      m.position.set(-120, 150, -180); g.add(m);
    }
    if (th.clouds) {
      const r = LM.rng(5), cm = new T.MeshBasicMaterial({ color: th.cloudColor || 0xffffff, transparent: true, opacity: .85, fog: false });
      for (let i = 0; i < 18; i++) {
        const a = r() * Math.PI * 2, d = 160 + r() * 90, y = th.clouds === 'low' ? -40 - r() * 30 : 40 + r() * 50;
        const cl = new T.Group();
        for (let k = 0; k < 5; k++) { const s = new T.Mesh(new T.SphereGeometry(8 + r() * 8, 8, 6), cm); s.position.set(k * 9 - 18, r() * 4, r() * 6); s.scale.y = .45; cl.add(s); }
        cl.position.set(Math.cos(a) * d, y, Math.sin(a) * d); cl.lookAt(0, y, 0); g.add(cl);
      }
    }
    return g;
  }

  // ---------- keeping touching faces apart (z-fighting) ----------
  // Two faces that lie in one plane, face the same way and overlap flicker, because the depth test can't
  // tell which is in front. Every such face is moved a few millimetres, in the drawn shapes only (never the
  // colliders): faces are taken biggest first, and a smaller face that meets one already placed goes out in
  // front of it when its box is a layer on that box (a floor slab on the ground, a stripe on a wall, two
  // boxes the same height), otherwise back behind it (a wall end buried in another wall, a post through a slab).
  // v: {lo:[x,y,z], hi:[x,y,z], k: look key, face: only face of a flat plane (-1 down, 1 up),
  //     axes: bit mask of the axes whose faces are flat (cylinders: only their ends)}; sets v.vlo, v.vhi
  const ZF_STEP = [.006, .01, .006];
  function declash(list, step) {
    step = step || ZF_STEP;
    for (const v of list) { v.vlo = v.lo.slice(); v.vhi = v.hi.slice(); }
    for (let round = 0; round < 2; round++) for (let ax = 0; ax < 3; ax++) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, D = step[ax], tol = D * .6;
      for (const s of [1, -1]) {
        const faces = [];
        for (const v of list) {
          if (v.face && (ax !== 1 || v.face !== s)) continue;
          if (v.axes !== undefined && !(v.axes & (1 << ax))) continue;
          const area = (v.vhi[a1] - v.vlo[a1]) * (v.vhi[a2] - v.vlo[a2]);
          if (area > 0) faces.push({ v, area, c: s > 0 ? v.vhi[ax] : v.vlo[ax] });
        }
        faces.sort((p, q) => q.area - p.area || p.v.i - q.v.i);
        const placed = new Map(), bk = c => Math.floor(c * 20);
        for (const f of faces) {
          const v = f.v;
          let c = f.c, dir = 0;
          for (let n = 0; n < 8; n++) {
            let hit = null;
            const b0 = bk(c);
            for (let b = b0 - 1; b <= b0 + 1 && !hit; b++) {
              const L = placed.get(b);
              if (L) for (const g of L) {
                const u = g.v;
                if (u.k === v.k || Math.abs(g.c - c) >= tol) continue;
                if (Math.min(v.vhi[a1], u.vhi[a1]) - Math.max(v.vlo[a1], u.vlo[a1]) <= .001) continue;
                if (Math.min(v.vhi[a2], u.vhi[a2]) - Math.max(v.vlo[a2], u.vlo[a2]) <= .001) continue;
                hit = g; break;
              }
            }
            if (!hit) break;
            if (!dir) { // decided once, so a face never bounces between two others
              const u = hit.v, layer = v.lo[ax] >= u.lo[ax] - .002 && v.hi[ax] <= u.hi[ax] + .002;
              dir = layer || v.hi[ax] - v.lo[ax] < 5 * D ? s : -s;
            }
            c = dir * (hit.c - c) > 0 ? hit.c + dir * D : c + dir * D;
          }
          f.c = c;
          if (s > 0) v.vhi[ax] = c; else v.vlo[ax] = c;
          const b = bk(c);
          (placed.get(b) || placed.set(b, []).get(b)).push(f);
        }
      }
    }
    for (const v of list) for (let ax = 0; ax < 3; ax++) if (!v.face && v.vhi[ax] - v.vlo[ax] < .002) { v.vlo[ax] = v.lo[ax]; v.vhi[ax] = v.hi[ax]; }
  }

  E.world = () => world;

  // All room plates share one atlas and a single draw. The label and door
  // coordinates come from the same floor plan, including the upper storey.
  function wayfinding(root,signs) {
    const c=document.createElement('canvas'), rows=Math.ceil(signs.length/2);
    c.width=1024; c.height=128*rows;
    const ctx=c.getContext('2d'), xyz=[], uv=[], indices=[];
    signs.forEach(([x,y,z,facing,code,text,width],i)=>{
      const col=i%2, row=Math.floor(i/2), u=col*512, v=row*128;
      ctx.fillStyle='#101c2d'; ctx.fillRect(u,v,512,128);
      ctx.fillStyle=y>4?'#f4b344':'#49d3ba'; ctx.fillRect(u+6,v+6,114,116);
      ctx.fillRect(u+120,v+113,386,6);
      ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font='900 53px Arial';
      ctx.fillStyle='#111a2a'; ctx.fillText(code,u+63,v+65,101);
      ctx.fillStyle='#fff4d9'; ctx.fillText(text,u+312,v+61,357);
      const w=facing*width/2, h=width/8, j=i*4;
      xyz.push(x-w,y-h,z,x+w,y-h,z,x+w,y+h,z,x-w,y+h,z);
      for(const [du,dv] of [[1,127],[511,127],[511,1],[1,1]]) uv.push((u+du)/c.width,1-(v+dv)/c.height);
      indices.push(j,j+1,j+2,j,j+2,j+3);
    });
    const geo=new T.BufferGeometry(), map=new T.CanvasTexture(c);
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); geo.setIndex(indices);
    map.anisotropy=4;
    const plates=new T.Mesh(geo,new T.MeshBasicMaterial({map}));
    plates.userData={merged:true,atlas:true}; root.add(plates);
  }

  // Dispose world-owned geometry, materials, shadow targets and atlases exactly
  // once. Parts from the character/prop and surface caches live across rounds.
  function releaseMap(root) {
    const sharedGeo = new Set(Object.values(GEO));
    for (const parts of propGeoCache.values()) for (const geo of parts) sharedGeo.add(geo);
    const sharedMats = new Set([enamel,lampFace,...matCache.values()]);
    const sharedMaps = new Set(texCache.values()), owned = new Set();
    root.traverse(o => {
      if (o.isInstancedMesh) owned.add(o); // per-map instance buffers
      if (o.customDepthMaterial) owned.add(o.customDepthMaterial);
      if (o.shadow?.map) owned.add(o.shadow.map);
      if (o.isSprite) return; // ceiling halos and fire jets use shared sprites
      if (o.geometry && !sharedGeo.has(o.geometry) && !LM.Art?.shared?.has(o.geometry)) owned.add(o.geometry);
      if (o.material && !sharedMats.has(o.material) && !LM.Art?.shared?.has(o.material)) {
        if (o.material.map && !sharedMaps.has(o.material.map)) owned.add(o.material.map);
        owned.add(o.material);
      }
    });
    for (const resource of owned) resource.dispose();
  }

  // seed: Prop Hunt's prop layout for this round (0: the map's own)
  E.loadMap = function (name, force, seed = 0) {
    if (!LM.MAPS[name]) name = Object.keys(LM.MAPS)[0];
    if (world && world.name === name && world.seed === seed && !force) return world;
    if (world) {
      E.effects.clear();
      for (const f of fx) f.t = f.life;
      E.updateFx(0);
      scene.remove(world.root);
      releaseMap(world.root);
    }
    if (sky) { scene.remove(sky); releaseMap(sky); sky = null; }
    const def = LM.MAPS[name]();
    if (seed) LM.PH.layout(def, seed);
    bakeLighting(def);
    const set = LM.Art?.prepare(name,def);
    const th = set?.theme || def.theme;
    phong = !!th.phong;
    const root = new T.Group();
    scene.add(root);
    if (def.signs?.length) wayfinding(root,def.signs);
    scene.background = new T.Color(th.bg);
    scene.fog = new T.Fog(th.fog[0], th.fog[1], th.fog[2]);
    sky = set?.sky || makeSky(th, name); scene.add(sky);
    root.add(new T.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]));
    const sun = new T.DirectionalLight(th.sun[0], th.sun[1]);
    const b = def.bounds, cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2, ext = Math.max(b[1] - b[0], b[3] - b[2]) / 2 + 6;
    const sd = new T.Vector3(...th.sun[2]).normalize();
    sun.position.set(cx + sd.x * 90, sd.y * 90, cz + sd.z * 90);
    sun.target.position.set(cx, 0, cz); root.add(sun.target);
    if (E.high && th.shadow !== false) {
      sun.castShadow = true;
      const sc = sun.shadow.camera;
      sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 260;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = .03;
    }
    root.add(sun);
    const W = { name, seed, def, root, col: [], solid: [], props: [], propMeshes: [], bounds: def.bounds, spawns: def.spawns, gates: [], night: !!th.night, traps: [], nav: null };
    const groups = {};
    const add = (geo, color, kind, hit=kind) => { const k = color + '|' + (kind || 'none') + '|' + (hit || 'none'); (groups[k] = groups[k] || []).push(geo); };
    const m4 = new T.Matrix4();
    // boxes and ceilings first become plain extents, so faces that would flicker can be pulled apart
    const vis = [];
    for (const bx of def.boxes) {
      const [x, y, z, w, h, d, color, flag] = bx;
      let kind = bx[8];
      // thin floor covers (rugs, boards, tiles laid on a floor) are walked on too, so feet and props rest on what you see
      const cover = flag === 1 && h > 0 && h <= .05 && w >= .4 && d >= .4;
      if (kind === undefined && flag !== 2) {
        if (h <= .31 && y <= .05 && w * d > 2) kind = th.floor || 'concrete';
        else if (flag === 1 && (w < .1 || d < .1 || h < .05)) kind = 'none';
        else if (h >= 1.5) kind = th.wall || 'plaster';
        else kind = th.trim || 'plaster';
      }
      // k: the surface kind, for footsteps and bullet impacts
      if (flag !== 1 || cover) W.col.push({ minx: x - w / 2, maxx: x + w / 2, miny: y, maxy: y + h, minz: z - d / 2, maxz: z + d / 2, k: kind && kind !== 'none' ? kind : (th.floor || 'concrete') });
      if (flag === 2 || w <= 0 || h <= 0 || d <= 0) continue;
      vis.push({ i: vis.length, lo: [x - w / 2, y, z - d / 2], hi: [x + w / 2, y + h, z + d / 2], k: color + '|' + kind, color, kind, bx });
    }
    (def.ceilings || []).forEach((cl, n) => {
      const [cy, cc, x1, x2, z1, z2] = cl;
      vis.push({ i: vis.length, lo: [x1, cy, z1], hi: [x2, cy, z2], k: 'ceil' + n, ceil: cl, face: -1 });
    });
    declash(vis);
    W.visTop = (x1, x2, z1, z2, y) => { // highest drawn top near height y over a rectangle
      let t = y;
      for (const v of vis) if (!v.ceil && Math.abs(v.hi[1] - y) < .06 && v.lo[0] < x2 && v.hi[0] > x1 && v.lo[2] < z2 && v.hi[2] > z1) t = Math.max(t, v.vhi[1]);
      return t;
    };
    for (const v of vis) {
      if (v.ceil) continue;
      const a = v.vlo, c = v.vhi;
      const g = new T.BoxGeometry(c[0] - a[0], c[1] - a[1], c[2] - a[2]).toNonIndexed();
      m4.makeTranslation((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2); g.applyMatrix4(m4);
      g.userData.panel = true;
      const finish = set ? set.panel(v.bx,v.kind) : [v.color,v.kind];
      // Keep the original ray surface when a stock shape gets a fitted shell.
      if (finish && !v.bx[7]) set?.visibility?.wall(a,c);
      if (finish) add(g, finish[0], finish[1], v.kind);
      else add(g, 0, 'proxy', v.kind);
    }
    for (const t of def.trees || []) {
      const [x, z, s, leaf] = t;
      // Crown proxies retain the old sightline tests independently of the
      // crossed foliage and branching canopy in the presentation layer.
      const crown = LM.Art?.tree ? ((g,c) => add(g,c,'proxy','grass')) : add;
      const trunk = new T.CylinderGeometry(.18 * s, .26 * s, 2.6 * s, 8).toNonIndexed();
      trunk.translate(x, 1.3 * s, z); add(trunk, th.trunk || 0x4a3426, 'wood');
      if (leaf === 'round') {
        // Clustered crowns with a darker underside. Batched with the map.
        const green = th.leaf || 0x3f8a3c;
        for(let j=0;j<5;j++) {
          const angle = j*Math.PI/2+x+z;
          const cluster = new T.IcosahedronGeometry((j===4 ? 1.16 : .89)*s, 0);
          cluster.rotateY(angle); cluster.scale(1,.89,1);
          const offset = j===4 ? 0 : .67*s;
          cluster.translate(x+Math.sin(angle)*offset, (j===4 ? 3.94 : 3.01+.17*(j%2))*s, z+Math.cos(angle)*offset);
          crown(cluster, new T.Color(green).multiplyScalar([.73,.92,.84,.98,1.15][j]).getHex(), 'grass');
        }
      } else {
        const c1 = new T.ConeGeometry(1.6 * s, 2.8 * s, 9).toNonIndexed(); c1.translate(x, 3.0 * s, z); crown(c1, th.leaf || 0x1d3a22, 'grass');
        const c2 = new T.ConeGeometry(1.15 * s, 2.3 * s, 9).toNonIndexed(); c2.translate(x, 4.4 * s, z); crown(c2, th.leaf2 || 0x24472a, 'grass');
      }
      W.col.push({ minx: x - .25 * s, maxx: x + .25 * s, miny: 0, maxy: 4 * s, minz: z - .25 * s, maxz: z + .25 * s, k: 'wood' });
    }
    for (const k in groups) {
      const [color, kind, hit] = k.split('|');
      const mesh = new T.Mesh(mergeGeos(groups[k], LM.Art?.scales[kind] || TEX_SCALE[kind] || 2,true), kind==='proxy' ? mat(0) : panelMaterial(+color,kind));
      mesh.visible = kind!=='proxy';
      mesh.userData = { solid: 1, merged: 1, mk: hit === 'none' ? (th.floor || 'concrete') : hit };
      mesh.castShadow = true; mesh.receiveShadow = true;
      root.add(mesh); W.solid.push(mesh);
    }
    // ceilings, seen only from below
    for (const v of vis) {
      if (!v.ceil) continue;
      const [cy, cc, x1, x2, z1, z2] = v.ceil;
      const cg = new T.PlaneGeometry(x2 - x1, z2 - z1); cg.rotateX(Math.PI / 2);
      // Room-scale UVs keep panel joints equally spaced over stair cutouts
      // and broad open halls. The light bake supplies the warm pools.
      const uv=cg.attributes.uv;
      for(let i=0;i<uv.count;i++) uv.setXY(i,(x1+(x2-x1)*uv.getX(i))/2.62,(z1+(z2-z1)*uv.getY(i))/2.62);
      const timber=['house','manor','camp','lodge','farm'].includes(name);
      const cm = new T.Mesh(cg,ink(new T.MeshLambertMaterial({
        color:new T.Color(cc).multiplyScalar(timber?.871:.732),map:tex(timber?'wood':'panel'),
        emissive:new T.Color(cc).multiplyScalar(timber?.158:.141)
      })));
      cm.position.set((x1 + x2) / 2, v.vlo[1], (z1 + z2) / 2); root.add(cm); cm.userData = { solid: 1, mk: 'concrete' }; W.solid.push(cm);
      W.col.push({ minx: x1, maxx: x2, miny: cy, maxy: cy + .3, minz: z1, maxz: z2, ceil: 1, k: th.upper || 'wood' });
    }
    if (!LM.Art?.ceilingLights) for (const [x, y, z] of def.lights || []) {
      const fixture = assembly('ceiling-grid',box=>{
        box(.97,.036,.97,0x32313a,0,-.021,0);
        for(let i=-2;i<=2;i++) box(.013,.016,.9,0x756f6b,i*.15,-.071,0);
        for(const s of [-1,1]) box(.92,.023,.026,0xb2a997,0,-.056,s*.45);
      });
      fixture.position.set(x,y,z); fixture.castShadow=false; root.add(fixture);
      const m = new T.Mesh(cg('diffuser',()=>new T.BoxGeometry(.9,.02,.9)),lampFace);
      m.position.set(x,y-.051,z); root.add(m);
      lampHalo(root,x,y-.104,z,2.55);
    }
    // a prop side or top in the same plane as a map face would flicker too: the drawn prop moves back a few mm
    const propNudge = (type, x, y, z, rot) => {
      const off = [0, 0, 0], odd = ((rot % 2) + 2) % 2;
      for (const q of propGeos(LM.PROPS[type] ? type : 'smallbox', LM.PROPS[type] || LM.PROPS.smallbox).parts) {
        const bb = rotBox({ minx: q.vlo[0], maxx: q.vhi[0], minz: q.vlo[2], maxz: q.vhi[2] }, rot);
        const lo = [x + bb[0], y + q.vlo[1], z + bb[2]], hi = [x + bb[1], y + q.vhi[1], z + bb[3]];
        const axes = odd ? (q.axes & 2) | ((q.axes & 1) << 2) | ((q.axes & 4) >> 2) : q.axes;
        for (const v of vis) {
          if (v.ceil || v.vlo[0] > hi[0] + .01 || v.vhi[0] < lo[0] - .01 || v.vlo[1] > hi[1] + .01 || v.vhi[1] < lo[1] - .01 || v.vlo[2] > hi[2] + .01 || v.vhi[2] < lo[2] - .01) continue;
          for (let ax = 0; ax < 3; ax++) {
            if (off[ax] || !(axes & (1 << ax))) continue;
            const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
            if (Math.min(hi[a1], v.vhi[a1]) - Math.max(lo[a1], v.vlo[a1]) <= .001 || Math.min(hi[a2], v.vhi[a2]) - Math.max(lo[a2], v.vlo[a2]) <= .001) continue;
            if (Math.abs(hi[ax] - v.vhi[ax]) < .004) off[ax] = -.006; // the underside rests on things and is never seen
            else if (ax !== 1 && Math.abs(lo[ax] - v.vlo[ax]) < .004) off[ax] = .006;
          }
        }
      }
      return off;
    };
    // rest every prop on whatever is under it (the floor, a table, another prop), the same way a player's feet find the ground,
    // so a prop never floats or sinks and a disguised player sits at exactly the same height as the real thing.
    // On another prop it rests on that prop's real top surface (a shelf board, a table top), not its bounding box.
    const partTop = (type, rot, wx, wz) => {
      const def2 = LM.PROPS[type] || LM.PROPS.smallbox, a = (rot || 0) * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
      const lx = wx * c - wz * sn, lz = wx * sn + wz * c;
      let top = -1e9;
      for (const q of def2.p) {
        const [sh, sx, sy, sz, px, py, pz, , rx] = q;
        let hx, hz, t;
        if (sh === 'b') { hx = sx / 2; hz = sz / 2; t = py + sy / 2; }
        else if (sh === 'c' || sh === 't' || sh === 'k') {
          const r = sh === 't' ? Math.max(sx, sz) / 2 : sx / 2;
          if (rx === 'x') { hx = r; hz = sy / 2; t = py + r; } else if (rx === 'z') { hx = sy / 2; hz = r; t = py + r; } else { hx = r; hz = r; t = py + sy / 2; }
        } else { hx = hz = sx / 2; t = py + sx / 2; }
        if (Math.abs(lx - px) <= hx && Math.abs(lz - pz) <= hz && t > top) top = t;
      }
      return top;
    };
    const restY = [];
    {
      const placed = [], order = def.props.map((_, i) => i).sort((a, b) => (def.props[a][4] || 0) - (def.props[b][4] || 0));
      for (const i of order) {
        const [type, x, z, rot, y0] = def.props[i], info = E.propInfo(type), y = y0 || 0;
        const bot = y + Math.max(0, info.miny), r = Math.min(.2, info.rad * .45);
        let sup = null;
        for (const c of W.col) {
          if (c.off || c.gate || c.maxy > bot + .15) continue;
          if (x + r < c.minx || x - r > c.maxx || z + r < c.minz || z - r > c.maxz) continue;
          if (sup === null || c.maxy > sup) sup = c.maxy;
        }
        for (const q of placed) {
          if (x + r < q.minx || x - r > q.maxx || z + r < q.minz || z - r > q.maxz || q.y > bot + .15) continue;
          for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
            const t = q.y + partTop(q.type, q.rot, x + dx - q.x, z + dz - q.z);
            if (t <= bot + .15 && (sup === null || t > sup)) sup = t;
          }
        }
        const ny = sup === null ? y : y + (sup - bot);
        restY[i] = Math.round(ny * 1000) / 1000;
        const bb = rotBox(info, rot || 0);
        placed.push({ type, x, z, rot: rot || 0, y: restY[i], minx: x + bb[0], maxx: x + bb[1], minz: z + bb[2], maxz: z + bb[3] });
      }
    }
    def.props.forEach((p, id) => {
      const [type, x, z, rot] = p, y = restY[id];
      const info = E.propInfo(type);
      const g = E.makeProp(type, { wp: id });
      const bb = rotBox(info, rot || 0);
      const off = propNudge(type, x, y || 0, z, rot || 0);
      g.position.set(x + off[0], (y || 0) + off[1], z + off[2]); g.rotation.y = (rot || 0) * Math.PI / 2;
      root.add(g);
      W.col.push({ minx: x + bb[0], maxx: x + bb[1], miny: (y || 0) + Math.max(0, info.miny), maxy: (y || 0) + info.maxy, minz: z + bb[2], maxz: z + bb[3], wp: id, k: 'wood' });
      W.props.push({ id, type, x, y: y || 0, z, rot: rot || 0, mesh: g });
      g.children.forEach(c => {
        if (!c.userData.renderOnly) { W.propMeshes.push(c); W.solid.push(c); }
      });
    });
    LM.Art?.instanceProps?.(W,set?.visibility);
    for (const [x,z,,,team] of def.pieTables || []) {
      const stall=pieStall(team);
      stall.position.set(x,0,z); stall.rotation.y=z>0?0:Math.PI;
      stall.receiveShadow=true; root.add(stall);
    }
    for (const [x,y,z,w,h,d,color] of def.gates || []) {
      const c = { minx: x - w / 2, maxx: x + w / 2, miny: y, maxy: y + h, minz: z - d / 2, maxz: z + d / 2, gate: 1, k: 'wood' };
      W.col.push(c);
      const gm = new T.Group();
      const left = new T.Mesh(new T.BoxGeometry(w / 2, h, d), texMat(color, 'wood')); left.position.set(w / 4, h / 2, 0);
      const right = new T.Mesh(new T.BoxGeometry(w / 2, h, d), texMat(color, 'wood')); right.position.set(-w / 4, h / 2, 0);
      const hl = new T.Group(); hl.position.set(x - w / 2, y, z); hl.add(left);
      const hr = new T.Group(); hr.position.set(x + w / 2, y, z); hr.add(right);
      for (const bar of [.6, 2.2]) {
        const b1 = new T.Mesh(new T.BoxGeometry(w / 2 + .012, .15, d + .06), mat(0x2b2b2b)); b1.position.set(w / 4, bar, 0); hl.add(b1);
        const b2 = new T.Mesh(new T.BoxGeometry(w / 2 + .012, .15, d + .06), mat(0x2b2b2b)); b2.position.set(-w / 4, bar, 0); hr.add(b2);
      }
      gm.add(hl, hr); root.add(gm);
      left.userData = right.userData = { solid: 1, mk: 'wood' };
      W.solid.push(left, right);
      W.gates.push({ col:c, hl, hr, open:0, t:0, side:Math.sign(z) });
    }
    // Slasher pallets: [x, z, turned, y]. Standing ones lean beside the gap; a dropped one fills it.
    W.pallets = (def.pallets || []).map(([x, z, turned, y = 0]) => {
      const a = turned ? .3 : 1.2, b = turned ? 1.2 : .3;
      // 'gate' keeps it out of the walking grid, like any barrier that moves
      const col = { minx: x - a, maxx: x + a, miny: y, maxy: y + 2.9, minz: z - b, maxz: z + b, gate: 1, off: true, k: 'wood' };
      W.col.push(col);
      const hinge = new T.Group(), body = new T.Group(), g = new T.Group();
      g.position.set(x, y, z); g.rotation.y = turned ? Math.PI / 2 : 0;
      hinge.position.x = -1.1; body.position.x = 0; hinge.add(body); g.add(hinge); root.add(g);
      body.add(assembly('barricade',(box,tube)=>{
        for (const py of [.1,.42,.74]) {
          box(2.1,.2,.1,py===.42?0x93512c:0xb98a4e,1.1,py,0);
          box(2.09,.019,.103,0x592f25,1.1,py-.087,0);
          box(1.97,.012,.105,0xe5b775,1.1,py+.083,0);
        }
        for(const px of [.2,1.1,2]) {
          box(.16,.86,.2,0xe0b23c,px,.43,0);
          for (const py of [.1,.42,.74]) tube(.029,.216,0x2c2422,px,py,0);
        }
        for(const side of [-1,1]) for(const px of [.64,1.55]) {
          box(.69,.17,.016,0xffc642,px,.42,.059*side);
          for(let j=-2;j<=2;j++) box(.067,.175,.014,0x252125,px+j*.13,.42,.073*side,0,0,-.44);
        }
      }));
      const tape=new T.Mesh(cg('barricadeTape',()=>new T.BoxGeometry(2.1,.035,.106)),
        mat(0xffc034,{emissive:0x8c5009}));
      tape.position.set(1.1,.804,0); body.add(tape);
      return { col, g, hinge, state: 0, t: 0 };
    });
    if (def.campfire) {
      const [x, z] = def.campfire;
      const fl = new T.PointLight(0xff8a3d, 1.6, 14, 1.6); fl.position.set(x, 1, z); root.add(fl);
      const fire = new T.Mesh(new T.ConeGeometry(.4, .9, 7), new T.MeshBasicMaterial({ color: 0xffa040 }));
      fire.position.set(x, .45, z); root.add(fire);
      for (let i = 0; i < 6; i++) { const lg = new T.Mesh(new T.CylinderGeometry(.08, .08, .9, 6), mat(0x4a3020)); lg.rotation.z = Math.PI / 2; lg.rotation.y = i * Math.PI / 3; lg.position.set(x, .1, z); root.add(lg); }
      W.fire = { light: fl, mesh: fire };
    }
    for (const [x, z, y] of def.lamps || []) {
      const l = new T.PointLight(0xffc27a, .9, 9, 2); l.position.set(x, y || 2.2, z); root.add(l);
      const bulb = new T.Mesh(new T.SphereGeometry(.09, 6, 5), new T.MeshBasicMaterial({ color: 0xffe2a8 })); bulb.position.set(x, (y || 2.2) + .1, z); root.add(bulb);
      lampHalo(root,x,(y||2.2)+.1,z,1.72);
    }
    if (def.gen) {
      const [x, z] = def.gen;
      const gg = new T.Group(); gg.position.set(x, 0, z);
      const body = new T.Mesh(new T.BoxGeometry(1.6, 1.0, 1.0), texMat(0x4f5b66, 'metal')); body.position.y = .5; gg.add(body);
      const top = new T.Mesh(new T.BoxGeometry(1.2, .25, .6), mat(0x37414a)); top.position.y = 1.12; gg.add(top);
      const pipe = new T.Mesh(new T.CylinderGeometry(.06, .06, .7, 6), mat(0x2b2b2b)); pipe.position.set(.6, 1.35, 0); gg.add(pipe);
      W.slots = [];
      for (let i = 0; i < 4; i++) {
        const s = new T.Mesh(new T.BoxGeometry(.18, .18, .05), new T.MeshBasicMaterial({ color: 0x661111 }));
        s.position.set(-.5 + i * .33, .62, .52); gg.add(s); W.slots.push(s);
      }
      root.add(gg);
      body.userData = { solid: 1, mk: 'metal' }; W.solid.push(body);
      W.col.push({ minx: x - .8, maxx: x + .8, miny: 0, maxy: 1.25, minz: z - .5, maxz: z + .5, k: 'metal' });
      W.genMesh = gg;
    }
    if (def.pit && !set?.pit) {
      const [py, pc, glow] = def.pit;
      const pm = new T.Mesh(new T.PlaneGeometry(b[1] - b[0] + 200, b[3] - b[2] + 200), glow ? new T.MeshBasicMaterial({ color: pc }) : mat(pc));
      pm.rotation.x = -Math.PI / 2; pm.position.set(cx, py, cz); root.add(pm);
    }
    (def.traps || []).forEach((tr, i) => W.traps.push(buildTrap(tr, i, root, W)));
    if (set) W.animateSet = set.mount(W);
    world = W;
    W.spawnsGiven = !!(def.spawns && def.spawns.length);
    if (!W.spawnsGiven) {
      const r = LM.rng(77);
      def.spawns = [];
      for (let i = 0; i < 16; i++) { const p = E.freeSpot(r, .45, def.spawnArea); def.spawns.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(p[2] * 100) / 100]); }
      W.spawns = def.spawns;
    }
    return W;
  };

  function rotBox(i, rot) {
    const pts = [[i.minx, i.minz], [i.maxx, i.minz], [i.minx, i.maxz], [i.maxx, i.maxz]];
    const a = rot * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of pts) {
      const rx = x * c + z * s, rz = -x * s + z * c;
      x0 = Math.min(x0, rx); x1 = Math.max(x1, rx); z0 = Math.min(z0, rz); z1 = Math.max(z1, rz);
    }
    return [x0, x1, z0, z1];
  }

  // ---------- deathrun traps: {kind, zone:[x1,x2,z1,z2], btn:[x,z]} ----------
  function buildTrap(tr, i, root, W) {
    const [x1, x2, z1, z2] = tr.zone, w = x2 - x1, d = z2 - z1, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const t = { def: tr, i, g: new T.Group(), col: null };
    root.add(t.g);
    const top = W.visTop ? W.visTop(x1, x2, z1, z2, 0) : 0; // drawn floor height here, so the trap shows above it
    t.top = top;
    if (tr.kind === 'drop') {
      const m = new T.Mesh(new T.BoxGeometry(w, .2 + top + .006, d), texMat(0xb3423a, 'metal')); m.position.set(cx, (top + .006 - .2) / 2, cz); m.receiveShadow = true; t.g.add(m);
      const s1 = new T.Mesh(new T.BoxGeometry(w + .012, .224 + top, .15), mat(0xffd23f)); s1.position.set(cx, (top + .012 - .212) / 2, z1 + .08); t.g.add(s1);
      const s2 = s1.clone(); s2.position.z = z2 - .08; t.g.add(s2);
      t.col = { minx: x1, maxx: x2, miny: -.2, maxy: 0, minz: z1, maxz: z2, trap: 1, k: 'metal' };
      W.col.push(t.col); t.slab = m; t.stripes = [s1, s2];
    } else if (tr.kind === 'spike') {
      const geo = new T.ConeGeometry(.12, .9, 6), m = mat(0xc9ced6);
      const spikes = [];
      for (let x = x1 + .3; x < x2; x += .6) for (let z = z1 + .3; z < z2; z += .6)
        spikes.push(geo.toNonIndexed().translate(x, .45, z));
      const sp = new T.Mesh(mergeGeos(spikes,1),m);
      sp.position.y = -.985; t.g.add(sp); t.sp = sp;
      const grate = new T.Mesh(new T.BoxGeometry(w, .01, d), mat(0x3a3a3a)); grate.position.set(cx, top + .005, cz); t.g.add(grate);
    } else if (tr.kind === 'fire') {
      const fl = new T.Group(), nozzles=[];
      for (let x = x1 + .4; x < x2; x += .8) for (let z = z1 + .4; z < z2; z += .8) {
        fl.add(E.effects.jet(x,z));
        nozzles.push(new T.CylinderGeometry(.12, .12, .06, 8).toNonIndexed().translate(x,.03,z));
      }
      t.g.add(new T.Mesh(mergeGeos(nozzles,1),mat(0x222222)));
      fl.visible = false; t.g.add(fl); t.fl = fl;
    } else if (tr.kind === 'crush') {
      const blk = new T.Mesh(new T.BoxGeometry(w - .1, 1.2, d - .1), texMat(0x5d6670, 'metal')); blk.position.set(cx, 5, cz); blk.castShadow = true; t.g.add(blk); t.blk = blk;
      for (const [sx, sz] of [[x1, z1], [x2, z1], [x1, z2], [x2, z2]]) { const p = new T.Mesh(new T.BoxGeometry(.2, 5.62, .2), mat(0x333333)); p.position.set(sx, 2.81, sz); t.g.add(p); }
    } else if (tr.kind === 'push') {
      const bar = new T.Mesh(new T.BoxGeometry(w, 1.4, .5), texMat(0xd9d9d9, 'metal')); bar.position.set(cx, .7, z1); t.g.add(bar); t.bar = bar;
      const st = new T.Mesh(new T.BoxGeometry(w + .02, .2, .52), mat(0xd62c2c)); st.position.set(cx, 1.0, z1); t.g.add(st); t.barStripe = st;
    }
    if (tr.btn) {
      const [bx, bz] = tr.btn, by = tr.btn[2] || 0; // by: the floor the button stands on (Death's corridor)
      const base = new T.Mesh(new T.BoxGeometry(.5, 1.1, .5), mat(0x333840)); base.position.set(bx, by + .55, bz); t.g.add(base);
      const btn = new T.Mesh(new T.CylinderGeometry(.16, .16, .08, 12), new T.MeshBasicMaterial({ color: 0x31d05c })); btn.position.set(bx, by + 1.14, bz); t.g.add(btn);
      t.btn = btn;
      W.col.push({ minx: bx - .25, maxx: bx + .25, miny: by, maxy: by + 1.1, minz: bz - .25, maxz: bz + .25, k: 'metal' });
    }
    return t;
  }
  E.TRAP_TIME = 4.5;
  // does trap tr kill someone at x,y,z, a seconds after it was set off?
  E.trapKills = function (tr, a, x, y, z) {
    // Judge the runner's centre, slightly inside both ends, so a cleared trap can't catch a trailing edge.
    const [x1, x2, z1, z2] = tr.zone;
    if (x < x1 - .3 || x > x2 + .3 || z < z1 + .1 || z > z2 - .1) return false;
    if (tr.kind === 'spike') return a > .25 && a < 2.4 && y < 1;
    if (tr.kind === 'fire') return a > .15 && a < 2.8 && y < 2;
    if (tr.kind === 'crush') return a > .45 && a < 1.6 && y < 2;
    if (tr.kind === 'push') { const k = Math.max(0, Math.min(1, (a - .2) / 1.4)), bz = z1 + (z2 - z1) * k; return a > .2 && a < 1.65 && Math.abs(z - bz) < .5 && y < 1.4; }
    return false;
  };
  // active: {index: seconds since set off}; used: indices already used
  E.updateTraps = function (active, used) {
    if (!world) return;
    for (const t of world.traps) {
      const a = active && active[t.i] !== undefined ? active[t.i] : -1, kind = t.def.kind;
      if (t.btn) t.btn.material.color.setHex(a >= 0 && a < E.TRAP_TIME ? 0xffd23f : used && used.indexOf(t.i) >= 0 ? 0xb32020 : 0x31d05c);
      if (kind === 'drop') { const open = a > .3 && a < 4; t.col.off = open; t.slab.visible = !open; t.stripes.forEach(s => { s.visible = !open; }); const y0 = (t.top + .006 - .2) / 2; t.slab.position.y = a > 0 && a <= .3 ? y0 + Math.sin(a * 80) * .03 : y0; }
      else if (kind === 'spike') t.sp.position.y = a > 0 && a < 2.6 ? (a < .25 ? -.985 + a * 3.94 : 0) : -.985;
      else if (kind === 'fire') {
        t.fl.visible = a > .1 && a < 2.8;
        if (t.fl.visible) {
          const now=performance.now()*.001;
          for(const o of t.fl.children) {
            const q=o.userData.phase;
            o.scale.set(1.24+.19*Math.sin(now*19+q),1.7+.43*Math.sin(now*14+q)+.24*Math.cos(now*23-q),1);
          }
        }
      }
      else if (kind === 'crush') { let y = 4.4; if (a > 0 && a < .45) y = 4.4 - (a / .45) * 4.4; else if (a >= .45 && a < 1.6) y = 0; else if (a >= 1.6 && a < 3) y = (a - 1.6) / 1.4 * 4.4; t.blk.position.y = y + .6; }
      else if (kind === 'push') { const [, , z1, z2] = t.def.zone, k = a > 0 ? Math.max(0, Math.min(1, (a - .2) / 1.4)) * (a < 3 ? 1 : Math.max(0, 1 - (a - 3) / 1.5)) : 0; t.bar.position.z = t.barStripe.position.z = z1 + (z2 - z1) * k; }
    }
  };

  E.setGate = function (open) {
    for (const g of world?.gates || []) {
      const on = Array.isArray(open) ? open[world.gates.indexOf(g)] : open; // one flag for all, or one per gate
      g.open = on ? 1 : 0;
      g.col.off = !!on;
    }
  };
  // states: 0 standing, 1 dropped, 2 broken
  E.setPallets = function (states) {
    (world?.pallets || []).forEach((p, i) => { p.state = states?.[i] | 0; p.col.off = p.state !== 1; p.g.visible = p.state !== 2; });
  };
  E.updateGate = function (dt) {
    for (const p of world?.pallets || []) {
      p.t += ((p.state ? 1 : 0) - p.t) * Math.min(1, dt * 14);
      p.hinge.rotation.z = (1 - p.t) * 1.5; p.hinge.position.x = -1.1 + (1 - p.t) * .9;
    }
    for (const g of world?.gates || []) {
      g.t += (g.open - g.t) * Math.min(1, dt * 2.5);
      g.hl.rotation.y = -g.side*g.t*1.75; g.hr.rotation.y = -g.hl.rotation.y;
    }
  };
  E.setSlots = function (n) {
    if (!world || !world.slots) return;
    world.slots.forEach((s, i) => s.material.color.setHex(i < n ? 0x33ff66 : 0x661111));
  };

  // ---------- movement ----------
  // A body is a circle (rad is a number) or, for a disguised prop, the prop's real rotated footprint:
  // rad = {a, b, ox, oz, c, s}: half length and half depth, centre offset in the prop's own frame, cos/sin of its turn.
  function shape(e, rad) {
    if (typeof rad === 'number') return null;
    const c = rad.c, s = rad.s;
    const px = e.x + rad.ox * c + rad.oz * s, pz = e.z - rad.ox * s + rad.oz * c;
    const ux = c, uz = -s, vx = s, vz = c;
    return { px, pz, ux, uz, vx, vz, a: rad.a, b: rad.b, ex: rad.a * Math.abs(ux) + rad.b * Math.abs(vx), ez: rad.a * Math.abs(uz) + rad.b * Math.abs(vz) };
  }
  function push(e, rad, hgt) {
    const sh = shape(e, rad);
    for (const c of world.col) {
      if (c.off) continue;
      if (c.maxy <= e.y + STEP || c.miny >= e.y + hgt) continue;
      if (sh) {
        // oriented box against a level box: push out along the axis that overlaps least
        const w = (c.maxx - c.minx) / 2, h = (c.maxz - c.minz) / 2, dx = sh.px - (c.minx + w), dz = sh.pz - (c.minz + h);
        let best = sh.ex + w - Math.abs(dx); if (best <= 0) continue;
        let ax = Math.sign(dx) || 1, az = 0;
        const oz = sh.ez + h - Math.abs(dz); if (oz <= 0) continue;
        if (oz < best) { best = oz; ax = 0; az = Math.sign(dz) || 1; }
        for (const [nx, nz, half] of [[sh.ux, sh.uz, sh.a], [sh.vx, sh.vz, sh.b]]) {
          const dp = dx * nx + dz * nz, o = half + w * Math.abs(nx) + h * Math.abs(nz) - Math.abs(dp);
          if (o <= 0) { best = -1; break; }
          if (o < best) { best = o; const sg = Math.sign(dp) || 1; ax = nx * sg; az = nz * sg; }
        }
        if (best <= 0) continue;
        e.x += ax * best; e.z += az * best; sh.px += ax * best; sh.pz += az * best;
        continue;
      }
      const cx = Math.max(c.minx, Math.min(e.x, c.maxx)), cz = Math.max(c.minz, Math.min(e.z, c.maxz));
      const dx = e.x - cx, dz = e.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rad * rad) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2), k = (rad - d) / d;
        e.x += dx * k; e.z += dz * k;
      } else {
        const l = e.x - c.minx, r = c.maxx - e.x, b = e.z - c.minz, f = c.maxz - e.z, m = Math.min(l, r, b, f);
        if (m === l) e.x = c.minx - rad; else if (m === r) e.x = c.maxx + rad; else if (m === b) e.z = c.minz - rad; else e.z = c.maxz + rad;
      }
    }
  }
  function groundAt(x, z, rad, y) {
    let g = -1e9;
    let rx, rz;
    if (typeof rad === 'number') rx = rz = rad * .7;
    else { const sh = shape({ x, z }, rad); x = sh.px; z = sh.pz; rx = sh.ex * .7; rz = sh.ez * .7; }
    for (const c of world.col) {
      if (c.off || c.maxy > y + STEP) continue;
      if (x + rx < c.minx || x - rx > c.maxx || z + rz < c.minz || z - rz > c.maxz) continue;
      if (c.maxy > g) g = c.maxy;
    }
    if (g === -1e9) g = world.def.pit ? -1e9 : 0;
    return g;
  }
  E.groundAt = (x, z, rad, y) => world ? groundAt(x, z, rad || .35, y === undefined ? 0 : y) : 0;
  function ceilAt(e, rad, hgt, ny) {
    let best = null;
    let x = e.x, z = e.z, rx, rz;
    if (typeof rad === 'number') rx = rz = rad * .7;
    else { const sh = shape(e, rad); x = sh.px; z = sh.pz; rx = sh.ex * .7; rz = sh.ez * .7; }
    for (const c of world.col) {
      if (c.off) continue;
      if (c.miny < e.y + hgt - .05 || c.miny > ny + hgt) continue;
      if (x + rx < c.minx || x - rx > c.maxx || z + rz < c.minz || z - rz > c.maxz) continue;
      if (best === null || c.miny < best) best = c.miny;
    }
    return best;
  }
  // e: {x,y,z,vy,og}; vx,vz in metres per second
  E.move = function (e, vx, vz, dt, rad, hgt) {
    if (!world) return;
    const dist = Math.hypot(vx, vz) * dt;
    const n = Math.max(1, Math.min(8, Math.ceil(dist / ((typeof rad === 'number' ? rad : Math.max(.12, Math.min(rad.a, rad.b))) * .5))));
    for (let i = 0; i < n; i++) { e.x += vx * dt / n; e.z += vz * dt / n; push(e, rad, hgt); }
    e.vy = Math.max(-30, (e.vy || 0) - 22 * dt);
    const oy = e.y, ny = e.y + e.vy * dt;
    if (e.vy > 0) {
      const c = ceilAt(e, rad, hgt, ny);
      if (c !== null) { e.y = c - hgt; e.vy = 0; } else e.y = ny;
    } else e.y = ny;
    // look for ground from where we started this step, so a slow frame can't drop a body through a floor
    const g = groundAt(e.x, e.z, rad, Math.max(e.y, oy));
    if (e.y <= g) { e.y = g; e.vy = 0; e.og = true; } else e.og = e.y - g < .03;
    const b = world.bounds;
    e.x = Math.max(b[0], Math.min(b[1], e.x));
    e.z = Math.max(b[2], Math.min(b[3], e.z));
    if (world.def.pit) { if (e.y < world.def.pit[0]) { e.y = world.def.pit[0]; e.vy = 0; } }
    else if (e.y < -5) e.y = 0;
  };

  // Source-style player movement for the local player (bots keep E.move with a plain velocity).
  // e.hvx/e.hvz hold the horizontal velocity between frames. On the ground: friction, then acceleration toward
  // the wish direction. In the air: air acceleration that only limits the speed projected onto the wish direction,
  // so turning while strafing gains a little speed (air strafing). A held jump that lands jumps again on the same
  // frame without friction (bunny hop). o: {jump: up speed or 0, cap: top horizontal speed}
  const PM = { fric: 8, stop: 2, gacc: 12, aacc: 10, acap: 2.4 };
  E.PM = PM;
  E.pmove = function (e, wx, wz, wishSpeed, dt, rad, hgt, o) {
    if (!world) return;
    o = o || {};
    let vx = e.hvx || 0, vz = e.hvz || 0;
    const wl = Math.hypot(wx, wz), dx = wl > 1e-4 ? wx / wl : 0, dz = wl > 1e-4 ? wz / wl : 0;
    const ws = wishSpeed * Math.min(1, wl);
    // Remember early taps and allow a short grace period after leaving an edge.
    e.grace = e.og ? .095 : Math.max(0,(e.grace||0)-dt);
    e.buffer = o.jump ? .12 : Math.max(0,(e.buffer||0)-dt);
    if (o.jump) e.jumpSpeed=o.jump;
    const jump = e.buffer>0 && e.grace>0;
    if (e.og && !jump) {
      const sp = Math.hypot(vx, vz);
      if (sp > 1e-4) { const ns = Math.max(0, sp - Math.max(sp, PM.stop) * PM.fric * dt); vx *= ns / sp; vz *= ns / sp; }
      const add = ws - (vx * dx + vz * dz);
      if (add > 0) { const a = Math.min(add, PM.gacc * ws * dt); vx += a * dx; vz += a * dz; }
    } else {
      const add = Math.min(ws, PM.acap) - (vx * dx + vz * dz);
      if (add > 0) { const a = Math.min(add, PM.aacc * ws * dt); vx += a * dx; vz += a * dz; }
    }
    const cap = o.cap || 1e9, hs = Math.hypot(vx, vz);
    if (hs > cap) { vx *= cap / hs; vz *= cap / hs; }
    if (jump) { e.vy = e.jumpSpeed; e.og = false; e.buffer=e.grace=0; }
    const ox = e.x, oz = e.z;
    E.move(e, vx, vz, dt, rad, hgt);
    // walls take away the part of the velocity that runs into them
    if (dt > 0) {
      const ax = (e.x - ox) / dt, az = (e.z - oz) / dt;
      if (Math.hypot(ax, az) < Math.hypot(vx, vz) - .01) { vx = ax; vz = az; }
    }
    e.hvx = vx; e.hvz = vz;
  };
  // can a body standing at e (circle rad) be hgt tall here? (used to stand up from a crouch)
  E.canStand = function (e, rad, hgt) {
    if (!world) return true;
    const r = (typeof rad === 'number' ? rad : .35) - .02;
    for (const c of world.col) {
      if (c.off || c.maxy <= e.y + STEP || c.miny >= e.y + hgt) continue;
      const cx = Math.max(c.minx, Math.min(e.x, c.maxx)), cz = Math.max(c.minz, Math.min(e.z, c.maxz));
      if ((e.x - cx) ** 2 + (e.z - cz) ** 2 < r * r) return false;
    }
    return true;
  };
  // the surface kind (wood, tile, metal, grass, dirt, concrete, stone, carpet...) of the floor a body stands on
  E.surfaceAt = function (x, z, y) {
    if (!world) return 'concrete';
    let g = -1e9, k = null, ceil = false;
    for (const c of world.col) {
      if (c.off || c.maxy > y + .15) continue;
      if (x + .2 < c.minx || x - .2 > c.maxx || z + .2 < c.minz || z - .2 > c.maxz) continue;
      if (c.maxy > g + .02 || (c.maxy > g - .02 && ceil && !c.ceil)) { g = Math.max(g, c.maxy); k = c.k; ceil = !!c.ceil; }
    }
    if (g < y - .5 || !k) return world.def.theme.floor || 'concrete';
    return k;
  };
  // the surface kind of whatever solid thing contains a point (a bullet hit), or null in the open
  E.matAt = function (x, y, z) {
    if (!world) return null;
    const m = .08;
    let best = null, bv = 1e9;
    for (const c of world.col) {
      if (c.off || x < c.minx - m || x > c.maxx + m || y < c.miny - m || y > c.maxy + m || z < c.minz - m || z > c.maxz + m) continue;
      const v = (c.maxx - c.minx) * (c.maxy - c.miny) * (c.maxz - c.minz);
      if (v < bv) { bv = v; best = c.k || 'concrete'; }
    }
    return best;
  };
  // is there a roof or ceiling over this point (for indoor reverb)?
  E.roofAbove = function (x, y, z) {
    if (!world) return false;
    for (const c of world.col) {
      if (c.off || c.miny < y + .3 || c.miny > y + 12 || x < c.minx || x > c.maxx || z < c.minz || z > c.maxz) continue;
      if (c.ceil || (c.maxx - c.minx) * (c.maxz - c.minz) > 6) return true;
    }
    return false;
  };

  // a free spot on a floor, for bots, props and spawns: [x, z, y] with y the height of the floor there.
  // Spots spread over every floor a body can walk to (more on bigger floors); area: [x1, x2, z1, z2];
  // opts: {ground: true} only the ground level, {minY, maxY} only floors in that height range.
  E.freeSpot = function (rand, rad, area, opts) {
    rand = rand || Math.random; rad = rad || .4; opts = opts || {};
    const n = navReady(), b = area || world.def.roam || world.bounds, ex = world.def.exitZ;
    for (let i = 0; i < 400; i++) {
      const x = b[0] + 1 + rand() * (b[1] - b[0] - 2), z = b[2] + 1 + rand() * (b[3] - b[2] - 2);
      if (ex !== undefined && Math.abs(z) > -ex - 3) continue;
      const ci = Math.floor((x - n.x0) / CS), ck = Math.floor((z - n.z0) / CS);
      if (ci < 0 || ck < 0 || ci >= n.nx || ck >= n.nz) continue;
      const j = ci * n.nz + ck, cnt = n.ecs[j + 1] - n.ecs[j];
      if (!cnt) continue;
      // one level of the column, each with the same chance, so each floor gets spots by its size
      const L = n.lmax > 1 ? Math.floor(rand() * n.lmax) : 0;
      if (L >= cnt) continue;
      const y = n.Y[n.elist[n.ecs[j] + L]];
      if (opts.ground && y > STEP + .1) continue;
      if ((opts.minY !== undefined && y < opts.minY) || (opts.maxY !== undefined && y > opts.maxY)) continue;
      if (Math.abs(groundAt(x, z, rad, y) - y) > .06) continue;
      let ok = true;
      for (const c of world.col) {
        if (c.maxy <= y + .05 || c.miny > y + 2.2) continue;
        if (x + rad > c.minx && x - rad < c.maxx && z + rad > c.minz && z - rad < c.maxz) { ok = false; break; }
      }
      if (ok) return [x, z, y];
    }
    return [0, 0, 0];
  };

  const ray = new T.Raycaster();
  E.ray = function (origin, dir, far, list) {
    ray.set(origin, dir); ray.far = far || 100;
    const hits = ray.intersectObjects(list, false);
    return hits.length ? hits[0] : null;
  };
  E.los = function (a, b) {
    const o = new T.Vector3(a[0], a[1], a[2]), t = new T.Vector3(b[0], b[1], b[2]);
    const d = t.clone().sub(o), len = d.length();
    if (len < .01) return true;
    const h = E.ray(o, d.normalize(), len, world.solid);
    return !h || h.distance > len - .3;
  };

  // ---------- walking paths for bots: a layered grid over every floor, and A* ----------
  // Each 0.5 m column of the map holds one node for every surface a body can stand on there (the ground, a
  // floor, a stair step, a roof), found the way E.move finds ground. A node is walkable when nothing too tall
  // to step onto stands within a body's width of it between step height and head height (HEAD) above it.
  // Neighbours link when their heights differ by at most STEP, or by up to two steps when the ground halfway
  // between them climbs that in two (stairs whose steps are shorter than a cell).
  const CS = .5, HEAD = 1.9, PAD = .32, FOOT = .245, BIN = .65, BR = .35, BH = 1.8, FLAT = .6; // FOOT: groundAt's reach for a body of radius BR
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function navBuild() {
    const b = world.def.roam || world.bounds, pit = !!world.def.pit;
    const x0 = b[0], z0 = b[2], nx = Math.max(1, Math.ceil((b[1] - b[0]) / CS)), nz = Math.max(1, Math.ceil((b[3] - b[2]) / CS)), NC = nx * nz;
    const C = world.col.filter(c => !c.gate); // a gate moves, so it is neither floor nor wall to the bots
    // which colliders reach near each column centre (compressed lists)
    const span = (c) => [Math.max(0, Math.floor((c.minx - BIN - x0) / CS - .5) + 1), Math.min(nx - 1, Math.ceil((c.maxx + BIN - x0) / CS - .5) - 1),
      Math.max(0, Math.floor((c.minz - BIN - z0) / CS - .5) + 1), Math.min(nz - 1, Math.ceil((c.maxz + BIN - z0) / CS - .5) - 1)];
    const bs = new Int32Array(NC + 1);
    for (const c of C) { const [i0, i1, k0, k1] = span(c); for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) bs[i * nz + k + 1]++; }
    for (let j = 0; j < NC; j++) bs[j + 1] += bs[j];
    const bl = new Int32Array(bs[NC]), fill = bs.slice(0, NC);
    C.forEach((c, ci) => { const [i0, i1, k0, k1] = span(c); for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) bl[fill[i * nz + k]++] = ci; });
    // walk a body from a to b the way E.move does (pushed off walls, stepping up at most STEP at a time, falling
    // freely) using the colliders near columns js; true when it gets to b at height by without being pushed
    const sim = (js, ax, az, ay, bx, bz, by) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / .05)), r2 = (BR - .01) * (BR - .01);
      let h = ay;
      for (let s = 1; s <= n; s++) {
        const x = ax + (bx - ax) * s / n, z = az + (bz - az) * s / n;
        let g = -1e9;
        for (const j of js) for (let q = bs[j]; q < bs[j + 1]; q++) {
          const c = C[bl[q]];
          if (c.trap) continue;
          if (c.maxy > h + STEP + 1e-6) {
            if (c.miny >= h + BH) continue;
            const dx = x - Math.max(c.minx, Math.min(x, c.maxx)), dz = z - Math.max(c.minz, Math.min(z, c.maxz));
            if (dx * dx + dz * dz < r2) return false;
          } else if (c.maxy > g && x + FOOT >= c.minx && x - FOOT <= c.maxx && z + FOOT >= c.minz && z - FOOT <= c.maxz) g = c.maxy;
        }
        if (g === -1e9) { if (pit) return false; g = 0; }
        h = g;
      }
      return Math.abs(h - by) < .03;
    };
    const ny = [], ncell = [], nwalk = [], cs = new Int32Array(NC + 1), tops = [];
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const j = i * nz + k, x = x0 + (i + .5) * CS, z = z0 + (k + .5) * CS;
      cs[j] = ny.length;
      tops.length = 0;
      let low = false;
      for (let q = bs[j]; q < bs[j + 1]; q++) {
        const c = C[bl[q]];
        if (x + FOOT <= c.minx || x - FOOT >= c.maxx || z + FOOT <= c.minz || z - FOOT >= c.maxz) continue;
        tops.push(c.maxy);
        if (c.maxy <= STEP) low = true;
      }
      if (!pit && !low) tops.push(0);
      tops.sort((p, q) => p - q);
      for (let t = 0; t < tops.length; t++) {
        const s = tops[t];
        if (t + 1 < tops.length && tops[t + 1] <= s + STEP + 1e-6) continue; // a body here stands on the higher one
        let ok = true, flat = 1, sup = !pit && Math.abs(s) < .05;
        for (let q = bs[j]; q < bs[j + 1] && ok; q++) {
          const c = C[bl[q]];
          if (c.trap || c.ceil) continue;
          // open also needs one floor under the whole of a wider square, so a straight line can't cut off a corner
          if (Math.abs(c.maxy - s) < .05 && c.minx <= x - .3 && c.maxx >= x + .3 && c.minz <= z - .3 && c.maxz >= z + .3) sup = true;
          if (c.maxy <= s + .05 || c.miny >= s + HEAD) continue;
          // open: nothing to step onto or bump into within FLAT, so a body cutting across here on a straight
          // line won't climb onto something or catch a door frame by mistake
          if (x > c.minx - FLAT && x < c.maxx + FLAT && z > c.minz - FLAT && z < c.maxz + FLAT) flat = 0;
          if (c.maxy <= s + STEP + 1e-6) continue; // as E.move: taller than a step is a wall
          if (x > c.minx - PAD && x < c.maxx + PAD && z > c.minz - PAD && z < c.maxz + PAD) ok = false;
        }
        ny.push(s); ncell.push(j); nwalk.push(ok ? (flat && sup ? 2 : 1) : 0);
      }
    }
    cs[NC] = ny.length;
    const N = ny.length, Y = Float32Array.from(ny), cell = Int32Array.from(ncell), walk = Uint8Array.from(nwalk); // 2: walkable and open
    const adj = new Int32Array(N * 8).fill(-1);
    for (let v = 0; v < N; v++) {
      if (!walk[v]) continue;
      const j = cell[v], i = Math.floor(j / nz), k = j % nz, y = Y[v], x = x0 + (i + .5) * CS, z = z0 + (k + .5) * CS;
      for (let d = 0; d < 8; d++) {
        const ni = i + DIRS[d][0], nk = k + DIRS[d][1];
        if (ni < 0 || nk < 0 || ni >= nx || nk >= nz) continue;
        if (d >= 4 && (adj[v * 8 + (DIRS[d][0] > 0 ? 0 : 1)] < 0 || adj[v * 8 + (DIRS[d][1] > 0 ? 2 : 3)] < 0)) continue; // no corner cutting
        const nj = ni * nz + nk;
        let best = -1, bd = 1e9;
        for (let u = cs[nj]; u < cs[nj + 1]; u++) {
          if (!walk[u]) continue;
          const dy = Math.abs(Y[u] - y);
          if (dy > 2 * STEP || dy >= bd) continue;
          if (dy > 1e-3) { // a change of height: a body must really get up from the lower end to the higher one
            const js = d < 4 ? [j, nj] : [j, nj, ni * nz + k, i * nz + nk], ux = x0 + (ni + .5) * CS, uz = z0 + (nk + .5) * CS;
            if (!(Y[u] > y ? sim(js, x, z, y, ux, uz, Y[u]) : sim(js, ux, uz, Y[u], x, z, y))) continue;
          } else if (pit || y > STEP + .1) { // off the ground: something must hold a body up halfway (no gaps)
            const mx = x + DIRS[d][0] * CS / 2, mz = z + DIRS[d][1] * CS / 2;
            let held = false;
            for (let q = bs[j]; q < bs[j + 1] && !held; q++) {
              const c = C[bl[q]];
              if (Math.abs(c.maxy - y) < .01 && mx + FOOT >= c.minx && mx - FOOT <= c.maxx && mz + FOOT >= c.minz && mz - FOOT <= c.maxz) held = true;
            }
            if (!held) continue;
          }
          best = u; bd = dy;
        }
        adj[v * 8 + d] = best;
      }
    }
    // pieces that connect, so spots and paths stay where a body can walk to
    const comp = new Int32Array(N).fill(-1), sizes = [], stack = [];
    for (let v = 0; v < N; v++) {
      if (!walk[v] || comp[v] >= 0) continue;
      const id = sizes.length; let n = 0;
      comp[v] = id; stack.push(v);
      while (stack.length) {
        const u = stack.pop(); n++;
        for (let d = 0; d < 8; d++) { const w = adj[u * 8 + d]; if (w >= 0 && comp[w] < 0) { comp[w] = id; stack.push(w); } }
      }
      sizes.push(n);
    }
    world.nav = { x0, z0, nx, nz, N, Y, cell, walk, adj, cs, comp, sizes };
    // where free spots may go: the ground as before, and any floor joined to the largest piece or to a set spawn
    const main = new Set();
    let big = -1; sizes.forEach((n, id) => { if (big < 0 || n > sizes[big]) big = id; });
    if (big >= 0) main.add(big);
    if (world.spawnsGiven) for (const s of world.def.spawns) { const v = nodeAt(s[0], s[1], s[2] || 0, -1, .6); if (v >= 0) main.add(comp[v]); }
    const el = new Uint8Array(N), ecs = new Int32Array(NC + 1), elist = [];
    let lmax = 0;
    for (let j = 0; j < NC; j++) {
      ecs[j] = elist.length;
      for (let v = cs[j]; v < cs[j + 1]; v++) if (walk[v] && (main.has(comp[v]) || (Y[v] <= STEP + .1 && Y[v] >= -1))) { el[v] = 1; elist.push(v); }
      lmax = Math.max(lmax, elist.length - ecs[j]);
    }
    ecs[NC] = elist.length;
    Object.assign(world.nav, { el, ecs, elist: Int32Array.from(elist), lmax });
  }
  function navReady() { if (!world.nav) navBuild(); return world.nav; }
  function cellIdx(x, z) { const n = world.nav, i = Math.floor((x - n.x0) / CS), k = Math.floor((z - n.z0) / CS); return [Math.max(0, Math.min(n.nx - 1, i)), Math.max(0, Math.min(n.nz - 1, k))]; }
  // the node a body at height y stands on in column j (the highest surface within a step), or -1
  function standNode(j, y) { const n = world.nav; let r = -1; for (let v = n.cs[j]; v < n.cs[j + 1]; v++) if (n.Y[v] <= y + STEP + .01) r = v; return r; }
  // a walkable node near x,z at about height y: the one under it, else the closest within 4 m whose height is
  // within tol of the floor there; comp >= 0 keeps to one connected piece
  function nodeAt(x, z, y, comp, tol) {
    const n = navReady(), [ci, ck] = cellIdx(x, z);
    const v0 = standNode(ci * n.nz + ck, y);
    const ref = v0 >= 0 ? n.Y[v0] : y;
    if (v0 >= 0 && n.walk[v0] && (comp < 0 || n.comp[v0] === comp)) return v0;
    for (let r = 0; r < 9; r++) {
      let best = -1, bd = 1e9;
      for (let di = -r; di <= r; di++) for (let dk = -r; dk <= r; dk++) {
        if (Math.max(Math.abs(di), Math.abs(dk)) !== r) continue;
        const i = ci + di, k = ck + dk;
        if (i < 0 || k < 0 || i >= n.nx || k >= n.nz) continue;
        const j = i * n.nz + k;
        for (let v = n.cs[j]; v < n.cs[j + 1]; v++) {
          if (!n.walk[v] || (comp >= 0 && n.comp[v] !== comp)) continue;
          const dy = Math.abs(n.Y[v] - ref);
          if (dy > tol) continue;
          const d = di * di + dk * dk + dy * dy * 16;
          if (d < bd) { bd = d; best = v; }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  E.navOk = function (x, z, y) {
    if (!world) return true;
    const n = navReady(), [i, k] = cellIdx(x, z), v = standNode(i * n.nz + k, y || 0);
    return v >= 0 && !!n.walk[v];
  };
  // the highest surface at or below y + 0.1 under the point x,z (0 when nothing on a map without a pit)
  E.groundBelow = function (x, z, y) {
    if (!world) return 0;
    let g = -1e9;
    for (const c of world.col) {
      if (c.off || c.maxy > y + .1 || x < c.minx || x > c.maxx || z < c.minz || z > c.maxz) continue;
      if (c.maxy > g) g = c.maxy;
    }
    return g > -1e9 ? g : world.def.pit ? -1e9 : 0;
  };
  // which waypoint of a path P a body e (x, z, y) should head for next, from index i on: it passes a waypoint
  // when within .35 m of it (.25 m where the path climbs or drops there, or squeezes past something) and on its level
  E.pathNext = function (e, P, i) {
    i = i || 0;
    while (P && i < P.length - 1) {
      const p = P[i], q = P[i + 1], o = i > 0 ? P[i - 1] : p, y = p[2] || 0;
      const r = p[3] || Math.abs((q[2] || 0) - y) > .05 || Math.abs((o[2] || 0) - y) > .05 ? .25 : .35;
      const dy = (e.y || 0) - y; // on that level: not below it, and not above it by more than a step (still falling)
      if (Math.hypot(p[0] - e.x, p[1] - e.z) < r && dy > -.15 && dy < .5) i++; else break;
    }
    return i;
  };
  // can a body walk straight from node a to node b, cell by cell along the line, on one level? (where the height
  // changes, every node stays a waypoint, so a body climbs stairs the way the grid found it can)
  function lineClear(a, b) {
    const n = world.nav, adj = n.adj, y0 = n.Y[a];
    let i0 = Math.floor(n.cell[a] / n.nz), k0 = n.cell[a] % n.nz, cur = a;
    const i1 = Math.floor(n.cell[b] / n.nz), k1 = n.cell[b] % n.nz;
    const di = Math.abs(i1 - i0), dk = Math.abs(k1 - k0), si = i0 < i1 ? 1 : -1, sk = k0 < k1 ? 1 : -1, ds = si > 0 ? 0 : 1, dz = sk > 0 ? 2 : 3;
    let err = di - dk;
    for (let s = 0; s < 600; s++) {
      if (i0 === i1 && k0 === k1) return cur === b;
      const e2 = 2 * err;
      if (e2 > -dk) { err -= dk; i0 += si; cur = adj[cur * 8 + ds]; if (cur < 0 || (cur !== b && n.walk[cur] < 2) || Math.abs(n.Y[cur] - y0) > .05) return false; }
      if (e2 < di) { err += di; k0 += sk; cur = adj[cur * 8 + dz]; if (cur < 0 || (cur !== b && n.walk[cur] < 2) || Math.abs(n.Y[cur] - y0) > .05) return false; }
    }
    return false;
  }
  let gen = 0, stamp = null, gs = null, from = null, closed = null, hf = new Float64Array(1024), hv = new Int32Array(1024);
  // a list of [x, z, y, tight] points from a to b (y: height of the floor there; tight: 1 where the point is
  // close to a wall, a step or an edge, so a body should pass close to it; see E.pathNext), or null. ay, by: heights of the two
  // ends (default 0, the ground floor); without them the start is the floor nearest the ground.
  E.path = function (ax, az, bx, bz, ay, by) {
    if (!world) return null;
    const n = navReady();
    const s = nodeAt(ax, az, ay || 0, -1, .6);
    if (s < 0) return null;
    let g = nodeAt(bx, bz, by || 0, n.comp[s], .6);
    if (g < 0) g = nodeAt(bx, bz, by || 0, n.comp[s], 2.5);
    if (g < 0) return null;
    const N = n.N, Y = n.Y, adj = n.adj, nz = n.nz;
    if (!stamp || stamp.length !== N) { stamp = new Uint32Array(N); gs = new Float32Array(N); from = new Int32Array(N); closed = new Uint32Array(N); gen = 0; }
    gen++;
    const gi = Math.floor(n.cell[g] / nz), gk = n.cell[g] % nz;
    const h = (v) => { const di = Math.abs(Math.floor(n.cell[v] / nz) - gi), dk = Math.abs(n.cell[v] % nz - gk); return Math.max(di, dk) + .414 * Math.min(di, dk); };
    let hn = 0;
    const push = (f, v) => {
      if (hn === hf.length) { const a = new Float64Array(hn * 2); a.set(hf); hf = a; const c = new Int32Array(hn * 2); c.set(hv); hv = c; }
      let i = hn++;
      while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hf[i] = hf[p]; hv[i] = hv[p]; i = p; }
      hf[i] = f; hv[i] = v;
    };
    const pop = () => {
      const top = hv[0], lf = hf[--hn], lv = hv[hn];
      let i = 0;
      for (; ;) { const l = 2 * i + 1; if (l >= hn) break; const m = l + 1 < hn && hf[l + 1] < hf[l] ? l + 1 : l; if (hf[m] >= lf) break; hf[i] = hf[m]; hv[i] = hv[m]; i = m; }
      hf[i] = lf; hv[i] = lv;
      return top;
    };
    stamp[s] = gen; gs[s] = 0; from[s] = -1; push(h(s), s);
    let found = false, it = 0;
    while (hn && it++ < 60000) {
      const v = pop();
      if (closed[v] === gen) continue;
      closed[v] = gen;
      if (v === g) { found = true; break; }
      for (let d = 0; d < 8; d++) {
        const u = adj[v * 8 + d];
        if (u < 0 || closed[u] === gen) continue;
        const w = gs[v] + (d < 4 ? 1 : 1.414) + Math.abs(Y[u] - Y[v]) + (n.walk[u] < 2 ? .2 : 0); // keep off walls where there's room
        if (stamp[u] !== gen || w < gs[u]) { stamp[u] = gen; gs[u] = w; from[u] = v; push(w + h(u), u); }
      }
    }
    if (!found) return null;
    const nodes = [];
    for (let v = g; v !== -1; v = from[v]) nodes.push(v);
    nodes.reverse();
    const out = [];
    let a = nodes[0];
    for (let j = 2; j < nodes.length; j++) if (!lineClear(a, nodes[j])) { a = nodes[j - 1]; out.push(a); }
    out.push(nodes[nodes.length - 1]);
    const pts = out.map(v => [n.x0 + (Math.floor(n.cell[v] / nz) + .5) * CS, n.z0 + (n.cell[v] % nz + .5) * CS, Y[v], n.walk[v] < 2 ? 1 : 0]);
    const [bi, bk] = cellIdx(bx, bz); // end exactly at b when b is in the goal's own column (not when b was out of reach)
    if (n.cell[g] === bi * nz + bk) pts[pts.length - 1] = [bx, bz, Y[g], pts[pts.length - 1][3]];
    return pts;
  };

  // ---------- characters ----------
  const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const HAIR = [0x2b1d14, 0x5a3a22, 0x111111, 0xc9a15a, 0x7a2e1c];
  const GEO = {};
  function cg(key, make) { return GEO[key] || (GEO[key] = make()); }
  // opts: killer, skin, hat (colour, or -1 for hair), pants, outfit ('cop'|'npc'), hair
  // Elliptical cross sections from heel to crown. Offset the rings along
  // Z for toes, chins and folded fabric, retaining the original animation pivots.
  function profile(key, rings, sides=10) {
    return cg(key, () => {
      const positions=[], indices=[];
      rings.forEach(([y,w,d,z=0],j) => {
        for(let i=0;i<sides;i++) {
          const a=(i+.5)*2*Math.PI/sides;
          positions.push(Math.sin(a)*w,y,z-Math.cos(a)*d);
          if(j) {
            const p=j*sides+i, q=j*sides+(i+1)%sides;
            indices.push(p-sides,p,q,q,q-sides,p-sides);
          }
        }
      });
      const top=(rings.length-1)*sides;
      for(let i=1;i<sides-1;i++) indices.push(0,i,i+1,top,top+i+1,top+i);
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setIndex(indices);
      const flat=g.toNonIndexed(); flat.computeVertexNormals();
      return flat;
    });
  }

  // Bake rigid details into one shared mesh per design, including their colours.
  const enamel = ink(new T.MeshLambertMaterial({vertexColors:true}));
  const lampFace = new T.MeshBasicMaterial({color:0xfff3cf});
  let halo;
  function lampHalo(root,x,y,z,size) {
    if (!E.high) return;
    if (!halo) halo=new T.SpriteMaterial({map:softTex(),color:0xffbc69,opacity:.21,
      blending:T.AdditiveBlending,transparent:true,depthWrite:false});
    const flare=new T.Sprite(halo);
    flare.position.set(x,y,z); flare.scale.setScalar(size); root.add(flare);
  }
  function assembly(key, build) {
    const geometry=cg('assembly:'+key, () => {
      const parts=[], colors=[];
      function add(g,color,x,y,z,rx=0,ry=0,rz=0) {
        g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x,y,z);
        const c=new T.Color(color), p=g.index ? g.toNonIndexed() : g;
        if(p.attributes.color){
          const a=p.attributes.color.array;
          for(let i=0;i<a.length;i++) colors.push(a[i]);
        }else for(let i=0;i<p.attributes.position.count;i++) colors.push(c.r,c.g,c.b);
        parts.push(p);
      }
      const box=(w,h,d,...args)=>add(new T.BoxGeometry(w,h,d),...args);
      const tube=(r,l,c,x,y,z)=>add(new T.CylinderGeometry(r,r,l,12),c,x,y,z,Math.PI/2);
      build(box,tube,add);
      const merged=mergeGeos(parts,1);
      merged.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      return merged;
    });
    const mesh=new T.Mesh(geometry,enamel);
    mesh.castShadow=true;
    return mesh;
  }

  // Pastry Park stall, 3.4 x .9 m. The front faces -z. The solid part is an invisible box in the map.
  const pieStall = team => assembly('pie-stall:'+team,(box,tube,add)=>{
    const red=team==='red', color=red?0xd93f3d:0x2a74cf, deep=red?0x9c2a30:0x1d4f97;
    const cream=0xfff0d6, wood=0xa8693a, dark=0x6e4024, tin=0xb9c0c6;
    const pie=(x,y,z,s,top)=>{
      add(new T.CylinderGeometry(.215*s,.155*s,.07*s,14),tin,x,y+.035*s,z);
      add(new T.CylinderGeometry(.225*s,.215*s,.035*s,14),0xd98f3c,x,y+.085*s,z);
      for(let i=0;i<10;i++) {
        const a=i*Math.PI/5;
        box(.05*s,.035*s,.05*s,i%2?0xf0ad55:0xe59d45,x+Math.sin(a)*.2*s,y+.108*s,z+Math.cos(a)*.2*s,0,a);
      }
      add(new T.SphereGeometry(.185*s,12,5,0,Math.PI*2,0,Math.PI/2).scale(1,.55,1),0xfff8e4,x,y+.098*s,z);
      add(new T.SphereGeometry(.085*s,8,4,0,Math.PI*2,0,Math.PI/2),0xffffff,x,y+.185*s,z);
      add(new T.SphereGeometry(.045*s,8,5),top,x,y+.285*s,z);
    };
    // oak top on turned legs, with a slatted shelf for the spare pies
    box(3.4,.06,.9,wood,0,.87,0);
    box(3.2,.1,.74,dark,0,.79,0);
    for(const x of [-1.54,1.54]) for(const z of [-.34,.34]) {
      add(new T.CylinderGeometry(.052,.04,.78,10),dark,x,.39,z);
      for(const y of [.14,.6]) add(new T.CylinderGeometry(.07,.07,.05,10),wood,x,y,z);
    }
    for(let i=0;i<4;i++) box(3.1,.035,.15,wood,0,.25,-.27+i*.18);
    for(let i=0;i<7;i++) pie(-1.26+i*.42,.268,i%2?.12:-.1,.8,0xde1d36);
    // checked runner hanging over the front edge
    box(3.24,.012,.92,cream,0,.906,0);
    for(let i=0;i<18;i++) for(let j=0;j<2;j++)
      box(.18,.105,.014,(i+j)%2?color:cream,-1.53+i*.18,.853-j*.105,-.464);
    for(let i=0;i<18;i++) box(.127,.127,.012,i%2?cream:color,-1.53+i*.18,.697,-.463,0,0,Math.PI/4);
    // front row on the cloth, back row on a raised step
    box(3.1,.2,.36,wood,0,1.01,.23); box(3.14,.022,.4,cream,0,1.12,.23);
    for(let i=0;i<7;i++) {
      pie(-1.32+i*.44,.912,-.2,1,0xde1d36);
      pie(-1.32+i*.44,1.131,.23,1,i%2?0xde1d36:0x4b2a86);
    }
    // striped awning on two rear posts, with a giant pie for a sign
    for(const x of [-1.62,1.62]) {
      add(new T.CylinderGeometry(.045,.045,2.62,10),cream,x,1.31,.38);
      for(let i=0;i<4;i++) box(.098,.09,.098,color,x,.55+i*.6,.38);
      box(.05,.05,1.0,dark,x,2.36,-.09,-.29);
    }
    for(let i=0;i<12;i++) {
      const x=-1.65+i*.3, c=i%2?cream:color;
      box(.3,.035,1.2,c,x,2.42,-.1,-.29);
      add(new T.CylinderGeometry(.15,.15,.03,12,1,false,Math.PI/2,Math.PI),c,x,2.25,-.68,-Math.PI/2);
    }
    box(1.5,.42,.07,deep,0,2.78,.4); box(1.4,.32,.02,cream,0,2.78,.36);
    // "PIES" in blocks, read from the court
    ['75744','72227','74647','34216'].forEach((rows,n)=>[...rows].forEach((bits,j)=>{
      for(let i=0;i<3;i++) if(+bits>>(2-i)&1) box(.053,.053,.02,color,.365-(n*4+i)*.052,2.884-j*.052,.342);
    }));
    pie(0,2.99,.4,1.5,0xde1d36);
  });

  // Collapse opaque rigid pieces at the bone, never across a joint. Cache
  // shared assemblies without a copy per town shirt or animation frame.
  function batchJoints(u,shirt){
    for(const bone of [u.waist,u.neck,u.armL,u.armR,u.elbL,u.elbR,u.legL,u.legR,u.kneeL,u.kneeR]){
      const meshes=bone.children.filter(m=>m.isMesh && m!==u.torso && !m.userData.blade &&
        !m.material.emissive.getHex() && m.material.color.getHex()!==shirt);
      if(meshes.length<2)continue;
      const key=meshes.map(m=>{
        m.updateMatrix();
        return [m.geometry.id,m.material.color.getHex(),...m.matrix.elements].join(',');
      }).join('/');
      bone.add(assembly('bone/'+key,(_,__,add)=>{
        for(const m of meshes)add(m.geometry.clone().applyMatrix4(m.matrix),m.material.color,0,0,0);
      }));
      bone.remove(...meshes);
    }
  }

  // Work in waist space so crouches, breathing, running and high pitches
  // cannot detach either hand. Both arm segments are .31 m long.
  let poseGun;
  function makeWeaponPose(){
    const downArm=new T.Vector3(0,-1,0),upper=new T.Vector3(),lower=new T.Vector3();
    const aimRot=new T.Quaternion(),armRot=new T.Quaternion(),pitchAxis=new T.Vector3(1,0,0);
    const origin=new T.Vector3(),left=new T.Vector3(),right=new T.Vector3(),reach=new T.Vector3();
    function grip(arm,elbow,target,side){
      lower.subVectors(target,arm.position);
      const half=lower.length()*.5;
      lower.normalize();
      upper.set(side*.64,-1,.2);
      upper.addScaledVector(lower,-upper.dot(lower)).normalize()
        .multiplyScalar(Math.sqrt(Math.max(0,.31*.31-half*half))).addScaledVector(lower,half);
      lower.multiplyScalar(2*half).sub(upper).normalize();
      arm.quaternion.setFromUnitVectors(downArm,upper.normalize());
      armRot.copy(arm.quaternion).invert();
      elbow.quaternion.setFromUnitVectors(downArm,lower).premultiply(armRot);
    }
    function shoulderWeapon(u,gun,pitch,kick){
      const pistol=gun.userData.kind===3;
      u.waist.rotation.y=-.48+u.waist.rotation.y*.22;
      aimRot.copy(u.waist.quaternion).invert().multiply(armRot.setFromAxisAngle(pitchAxis,pitch+kick*.069));
      const scale=gun.scale.x;
      right.set(0,-.102,.071).multiplyScalar(scale).applyQuaternion(aimRot);
      left.copy(gun.userData.support).multiplyScalar(scale).applyQuaternion(aimRot);
      origin.set(.117,-.039,-(pistol?.461:.344)+kick*.034).applyQuaternion(aimRot);
      origin.y+=.63;
      // Project the desired grip into the overlap of the arms' reach spheres.
      for(let i=0;i<4;i++){
        for(const offset of [left,right]){
          const joint=offset===left?u.armL:u.armR;
          reach.copy(origin).add(offset).sub(joint.position);
          const length=reach.length();
          if(length>.608)origin.addScaledVector(reach,.608/length-1);
        }
      }
      grip(u.armL,u.elbL,left.add(origin),-1);
      grip(u.armR,u.elbR,right.add(origin),1);
      // Keep the attachment on handR, with the same local muzzle and scale.
      armRot.multiplyQuaternions(u.armR.quaternion,u.elbR.quaternion).invert();
      gun.quaternion.multiplyQuaternions(armRot,aimRot);
      gun.position.set(0,-.102,.071).multiplyScalar(-scale).applyQuaternion(gun.quaternion);
      gun.position.y-=.31;
    }
    return shoulderWeapon;
  }

  E.makeChar = function (color, opts) {
    opts = opts || {};
    const g = new T.Group();
    const killer = opts.killer, armor = !!opts.armor && !killer;
    const civilian = opts.hat === -1 || opts.outfit === 'npc';
    const shirt = killer ? 0x1c1c1e : armor ? 0x293041 : color, pants = killer ? 0x141414 : (opts.pants || 0x2d3142), skin = killer ? 0xe8e4da : opts.skinColor || SKIN[(opts.skin || 0) % SKIN.length];
    const body = new T.Group(); g.add(body);
    body.scale.setScalar(killer ? .97 : .88);
    const part = (geo, c, x, y, z, parent) => { const m = new T.Mesh(geo, mat(c)); m.position.set(x, y, z); m.castShadow = true; (parent || body).add(m); return m; };
    const joint = (x, y, parent) => { const p = new T.Group(); p.position.set(x, y, 0); (parent || body).add(p); return p; };
    const thighGeo = profile('thigh',[[-.24,.083,.09],[-.18,.099,.102],[-.15,.092,.094],[.12,.114,.123],[.22,.106,.106]]);
    const shinGeo = profile('shin',[[-.18,.086,.086],[-.14,.095,.098],[-.1,.078,.086],[.085,.092,.104,.012],[.2,.08,.086]]);
    const kneeGeo = cg('knee', () => new T.SphereGeometry(.085,8,5));
    const shoeGeo = profile('shoe',[[-.04,.096,.159,-.017],[.002,.098,.159,-.017],[.039,.093,.142,-.009],[.077,.086,.09,.036],[.14,.083,.08,.04]]);
    const torsoGeo = profile('jacket',[[-.32,.217,.22],[-.28,.248,.25],[-.23,.232,.224],[-.11,.229,.23],[.146,.279,.269],[.239,.273,.23],[.304,.148,.173],[.336,.135,.153]]);
    const hipGeo = profile('hips',[[-.088,.19,.124],[0,.218,.15],[.1,.211,.154]]);
    const uarmGeo = profile('sleeve',[[-.19,.083,.09],[-.15,.096,.103],[-.07,.084,.09],[.11,.106,.114],[.167,.088,.092]]);
    const farmGeo = profile('cuff',[[-.143,.063,.065],[-.09,.066,.068],[-.078,.079,.081],[.06,.092,.095],[.145,.078,.08]]);
    const elbowGeo = cg('elbow', () => new T.SphereGeometry(.078,8,5));
    const handGeo = profile('hand',[[-.085,.046,.057],[-.044,.066,.079],[.039,.059,.072],[.077,.048,.05]]);
    const headGeo = profile('head',[[-.177,.083,.096,-.047],[-.126,.127,.135,-.024],[-.04,.152,.166],[.073,.156,.171,.01],[.149,.142,.147,.016],[.198,.082,.09,.016]],12);
    const neckGeo = cg('neck', () => new T.CylinderGeometry(.088,.093,.174,8));
    const shoulderGeo = cg('shoulder', () => new T.SphereGeometry(.101,8,5));
    // legs: hip joint, thigh, knee joint, shin, shoe
    const legL = joint(-.1, .86), legR = joint(.1, .86);
    const kneeL = joint(0, -.44, legL), kneeR = joint(0, -.44, legR);
    for (const [hip, knee] of [[legL, kneeL], [legR, kneeR]]) {
      part(thighGeo, pants, 0, -.22, 0, hip); part(kneeGeo, pants, 0, 0, 0, knee);
      part(shinGeo, pants, 0, -.2, 0, knee); part(shoeGeo, 0x232323, 0, -.38, -.04, knee);
      if (!armor) knee.add(assembly('boot-guards',(box,tube,add)=>{
        // Scuffed toe cap, heel, double sole and strapped knee pad.
        add(new T.CylinderGeometry(.098,.094,.029,10).scale(1,1,1.63),0x161920,0,-.403,-.056);
        box(.128,.04,.053,0x464950,0,-.369,-.182,.18);
        for(let j=0;j<3;j++) box(.114,.011,.021,0x857869,0,-.335+j*.02,-.139+j*.018,-.57);
        add(new T.CylinderGeometry(.095,.094,.049,10),0x222633,0,-.095,0);
        box(.136,.123,.049,0x20212a,0,-.041,-.083,-.08);
        box(.107,.084,.018,0x494f58,0,-.036,-.111,-.08);
        box(.082,.01,.01,0x858489,0,-.011,-.12);
      }));
    }
    // the upper body bends at the waist, so it can lean into a run
    const waist = joint(0, .92);
    part(hipGeo, pants, 0, 0, 0, waist);
    const torso = part(torsoGeo, shirt, 0, .38, 0, waist); torso.scale.z = .68;
    part(neckGeo, armor ? 0x232437 : skin, 0, .74, 0, waist);
    if (!armor && !civilian) waist.add(assembly('workwear', (box,tube,add) => {
      add(new T.CylinderGeometry(.221,.226,.067,12).scale(1,1,.74),0x302c28,0,.043,0);
      box(.084,.05,.016,0x908578,0,.043,-.167);
      box(.014,.527,.022,0x38393b,0,.373,-.167);
      box(.11,.093,.028,0x34383b,-.126,.466,-.154);
      box(.115,.024,.033,0x484e50,-.126,.507,-.157);
      box(.077,.018,.009,0xc1b295,-.126,.505,-.178);
      // Offset radio, lapel mike and webbing continuing across the back.
      box(.085,.128,.047,0x1d242b,.131,.453,-.16);
      box(.009,.095,.009,0x343841,.153,.55,-.165,-.19);
      box(.044,.019,.008,0x4ccaba,.128,.482,-.185);
      for(let j=0;j<3;j++) box(.058,.006,.01,0x636665,.13,.412+j*.014,-.183);
      box(.233,.163,.046,0x292f36,0,.46,.17);
      box(.19,.049,.012,0x4a5156,0,.495,.2);
      for(let i=0;i<3;i++) box(.022,.044,.009,0xffb445,(i-1)*.04,.494,.21,0,0,-.38);
      for(const sign of [-1,1]) {
        box(.044,.399,.044,0x313235,sign*.106,.419,.146,0,0,sign*.23);
        box(.089,.055,.024,0x282e32,sign*.149,.155,-.119,0,-sign*.46);
        box(.075,.013,.018,0xa98e66,sign*.152,.156,-.131,0,-sign*.46);
        box(.078,.142,.047,0x373b3b,sign*.08,.61,-.145,.22,0,sign*.49);
        box(.104,.114,.067,0x353331,sign*.167,.046,.113);
      }
    }));
    // arms: shoulder joint, upper arm, elbow joint, forearm, hand
    const armL = joint(-.29, .63, waist), armR = joint(.29, .63, waist);
    const elbL = joint(0, -.31, armL), elbR = joint(0, -.31, armR);
    for (const [sh, el] of [[armL, elbL], [armR, elbR]]) {
      part(shoulderGeo, shirt, 0, 0, 0, sh); part(uarmGeo, shirt, 0, -.155, 0, sh);
      part(elbowGeo, shirt, 0, 0, 0, el); part(farmGeo, shirt, 0, -.145, 0, el); part(handGeo, 0x302d2b, 0, -.31, 0, el);
      el.add(assembly('wrist-wraps',(box,tube,add)=>{
        add(new T.CylinderGeometry(.084,.08,.07,10),0x212933,0,-.219,0);
        add(new T.CylinderGeometry(.083,.082,.011,10),0xa07546,0,-.239,0);
        for(let j=0;j<3;j++) box(.097,.012,.029,0x463a33,0,-.3-j*.022,-.059);
      }));
    }
    // the head turns and nods on its own joint
    const neck = joint(0, .94, waist), H = (y) => y - 1.86;
    const head = part(headGeo, killer || armor ? 0x211f20 : skin, 0, 0, 0, neck); head.scale.set(1, 1.08, 1);
    if (killer) {
      // Worn leather hood and a riveted, vented faceplate.
      part(profile('hood',[[-.196,.165,.17,.025],[-.1,.187,.182,.024],[.069,.193,.185,.013],[.174,.165,.163,.017],[.228,.096,.115,.019]]),0x252124,0,0,0,neck);
      neck.add(assembly('visor',(box,tube,add)=>{
        const plate = new T.DodecahedronGeometry(.17,0);
        plate.scale(.93,1.14,.49);
        add(plate,0xbeb7a4,0,-.015,-.148);
        for (const sign of [-1,1]) {
          box(.027,.14,.047,0x4a3933,sign*.133,-.017,-.155,0,-sign*.55,sign*-.18);
          box(.106,.014,.019,0x574335,sign*.059,.089,-.206,0,-sign*.26,sign*.37);
          for(const y of [-.051,.054]) tube(.012,.03,0xcc9045,sign*.124,y,-.177);
          box(.104,.047,.043,0x17191a,.061*sign,.007,-.215,0,-sign*.23,sign*.21);
          tube(.011,.034,0x686057,.103*sign,.083,-.185);
          for(let j=0;j<3;j++) box(.012,.04,.022,0x302e2b,sign*(.013+j*.022),-.094,-.211+.005*j);
        }
      }));
      for(const sign of [-1,1]) {
        const eye = new T.Mesh(cg('slit',()=>new T.BoxGeometry(.047,.011,.01)),mat(0x9c3015,{emissive:0xeb2c0c}));
        eye.position.set(.057*sign,.005,-.241); eye.rotation.z=sign*.21; neck.add(eye);
      }
      part(profile('coat',[[-.38,.306,.211],[-.19,.265,.197],[-.04,.252,.172],[.084,.217,.164]]),0x292829,0,0,0,waist);
      const blade=E.makeKnife(1.31);
      blade.position.set(0,-.33,-.099); blade.userData.blade=1; elbR.add(blade);
    } else if (!armor) {
      // Brows, narrow sockets, ears and a wedge-shaped nose.
      neck.add(assembly('features'+skin, (box,tube,add) => {
        const shade = new T.Color(skin).multiplyScalar(.68).getHex();
        for(const side of [-1,1]) {
          box(.034,.064,.046,skin,side*.15,-.026,.006);
          box(.064,.034,.014,shade,side*.061,-.014,-.154,0,-side*.36);
          box(.052,.024,.015,0xffefda,side*.06,-.013,-.16,0,-side*.36);
          box(.022,.025,.012,0x21212a,side*.055,-.013,-.171);
          box(.007,.008,.005,0xfff9e9,side*.055-.004,-.007,-.179);
          box(.065,.016,.022,0x392e27,side*.062,.013,-.158,0,-side*.35,side*.11);
        }
        add(new T.CylinderGeometry(.013,.033,.074,5),skin,0,-.038,-.175,.25);
        box(.069,.009,.012,0x663e34,0,-.106,-.156);
        box(.079,.013,.013,shade,0,-.119,-.151);
      }));
      if (opts.outfit === 'cop') {
        part(cg('copcap', () => new T.CylinderGeometry(.188, .174, .152, 12)), 0x16213e, 0, H(2.03), 0, neck);
        part(cg('copbrim', () => new T.BoxGeometry(.3, .03, .16)), 0x16213e, 0, H(1.99), -.16, neck);
        part(cg('badge', () => new T.BoxGeometry(.06, .06, .02)), 0xffd23f, -.11, .5, -.16, waist);
      } else if (opts.santa) {
        // red felt that flops to one side, a fluffy white band and a bobble
        const red=0xd0202c, fluff=0xf8fbff;
        part(cg('santa1', () => new T.CylinderGeometry(.128,.186,.15,12)), red, 0, H(2.03), .01, neck);
        const mid=part(cg('santa2', () => new T.CylinderGeometry(.075,.13,.15,12)), red, .035, H(2.15), .035, neck); mid.rotation.set(.3,0,-.42);
        const tip=part(cg('santa3', () => new T.ConeGeometry(.078,.22,12)), red, .135, H(2.17), .09, neck); tip.rotation.set(.45,0,-1.85);
        const band=part(cg('santaBand', () => new T.TorusGeometry(.172,.042,8,18)), fluff, 0, H(1.965), .005, neck); band.rotation.x=Math.PI/2;
        part(cg('santaBob', () => new T.IcosahedronGeometry(.058,1)), fluff, .25, H(2.12), .135, neck);
      } else if (opts.hat === -1 || opts.outfit === 'npc') {
        const hairColor=HAIR[(opts.hair||0)%HAIR.length];
        part(profile('hair',[[.038,.166,.18,.01],[.096,.179,.187,.008],[.17,.163,.173,.014],[.206,.118,.119,.014],[.22,.067,.086,.012]],12),hairColor,0,0,0,neck);
        part(cg('nape',()=>new T.BoxGeometry(.21,.157,.066)),hairColor,0,-.016,.13,neck);
      } else {
        part(cg('cap', () => new T.CylinderGeometry(.153,.183,.146,10)), opts.hat || 0x333333, 0, H(2.0), 0, neck);
        part(cg('brim', () => new T.BoxGeometry(.259,.018,.144)), opts.hat || 0x333333, 0, H(1.95), -.17, neck);
        neck.add(assembly('field-cap',(box,tube,add)=>{
          add(new T.CylinderGeometry(.184,.185,.024,10),0x262929,0,.077,0);
          box(.105,.065,.021,0x282c35,0,.14,-.158);
          for (const s of [-1,1]) box(.019,.047,.008,0xffbf53,s*.018,.14,-.173,0,0,-.43);
          for (const s of [-1,1]) {
            box(.054,.112,.1,0x202631,s*.167,-.016,.008);
            box(.021,.071,.074,0x575963,s*.192,-.016,.008);
          }
        }));
      }
    }
    g.userData = { legL, legR, kneeL, kneeR, armL, armR, elbL, elbR, handR: elbR, waist, neck, torso, body, ph: Math.random() * 6, mv: 0, air: 0, run: 0 };
    if (LM.wardrobe) LM.wardrobe(g.userData, color, {armor, killer, civilian, santa:opts.santa}, assembly, profile);
    batchJoints(g.userData, civilian ? shirt : -1);
    return g;
  };
  // walk, run, jump and fall, idle breathing, looking up and down, stabbing, throwing and aiming.
  // st: {air: in the air, vy: up speed, pitch: where they look, crouch: crouching, sit: 1 on a seat, 2 on the floor}
  E.animChar = function (g, speed, dt, swing, aim, st) {
    const u = g.userData;
    if (!u.waist) return;
    st = st || {};
    const ease = (cur, want, k) => cur + (want - cur) * Math.min(1, dt * k);
    u.mv = ease(u.mv, Math.min(1, speed / 1.4), 10);
    u.run = ease(u.run, Math.max(0, Math.min(1, (speed - 3.4) / 2.6)), 6);
    u.air = ease(u.air, st.air ? 1 : 0, st.air ? 9 : 14);
    u.t = (u.t || 0) + dt;
    if (speed > .25) u.ph += dt * Math.min(13.5, 3 + speed * 1.5);
    const ph = u.ph, k = u.mv * (1 - u.air), run = u.run, air = u.air;
    const stride = (.5 + run * .45) * k;
    const sw = Math.sin(ph), cw = Math.cos(ph);
    // legs swing; the knee folds while a leg comes forward, and is nearly straight as it plants
    let hL = sw * stride, hR = -sw * stride;
    let kL = -(Math.max(0, cw) * (.75 + run * .85) + .06) * k, kR = -(Math.max(0, -cw) * (.75 + run * .85) + .06) * k;
    // in the air: one knee up, the other trailing (rising), both bent (falling)
    const up = st.vy > 0 ? 1 : 0;
    hL = hL * (1 - air) + air * (up ? .9 : .45); hR = hR * (1 - air) + air * (up ? -.15 : .25);
    kL = kL * (1 - air) + air * (up ? -1.4 : -.7); kR = kR * (1 - air) + air * (up ? -.5 : -.9);
    // crouching: hips forward, knees folded, the whole body lower and leaning in
    u.cr = ease(u.cr || 0, st.crouch ? 1 : 0, 12);
    const cr = u.cr * (1 - air);
    hL += 1.15 * cr; hR += 1.15 * cr; kL -= 1.95 * cr; kR -= 1.95 * cr;
    // sitting: on a seat the hips sit at seat height (about 0.48 m) with the shins straight down;
    // on the floor the legs lie out in front and the hands rest behind
    u.s1 = ease(u.s1 || 0, st.sit === 1 ? 1 : 0, 7); u.s2 = ease(u.s2 || 0, st.sit === 2 ? 1 : 0, 6);
    const s1 = u.s1, s2 = u.s2, sit = Math.min(1, s1 + s2);
    if (sit > .001) {
      const lerp = (a, b, t) => a + (b - a) * t;
      hL = lerp(hL, 1.5 * s1 / sit + 1.42 * s2 / sit - .06, sit); hR = lerp(hR, 1.5 * s1 / sit + 1.42 * s2 / sit + .06, sit);
      kL = lerp(kL, -1.5 * s1 / sit - .12 * s2 / sit, sit); kR = lerp(kR, -1.45 * s1 / sit - .3 * s2 / sit, sit);
    }
    const stance=(1-sit)*(.115-.066*k+.043*cr);
    u.legL.rotation.set(hL,stance,-stance); u.legR.rotation.set(hR,-stance,stance); u.kneeL.rotation.x = kL; u.kneeR.rotation.x = kR;
    // the body dips as each foot lands, leans into a run and breathes when still
    const bounce = Math.abs(sw) * (.035 + run * .05) * k;
    u.body.position.y = (bounce * (1 - cr) - (Math.max(0, -kL) + Math.max(0, -kR)) * .015 * k * (1 - cr) - .35 * cr) * (1 - sit) - .28 * s1 - .63 * s2;
    u.waist.rotation.x = (-(.06 + run * .2) * k - air * .08 + (st.pitch || 0) * .15 - .35 * cr) * (1 - sit) + .06 * s1 + .22 * s2;
    u.waist.rotation.y = sw * .12 * k * (1 - run * .3);
    u.waist.rotation.z = 0;
    const breathe = Math.sin(u.t * 2.1) * .012 * (1 - k);
    u.torso.scale.set(1 + breathe, 1 + breathe, .68 + breathe);
    // arms swing against the legs, and pump with bent elbows when running
    const armSw = sw * stride * (1.05 + run * .3);
    let aL = -armSw, aR = armSw, eL = .2 + run * 1.15 + Math.max(0, -sw) * .25 * k, eR = .2 + run * 1.15 + Math.max(0, sw) * .25 * k;
    let zL = -.08 - air * .5, zR = .08 + air * .5;
    aL = aL * (1 - air) + air * -.4; aR = aR * (1 - air) + air * -.4;
    if (k < .05 && !air) { aL += Math.sin(u.t * 2.1) * .03; aR -= Math.sin(u.t * 2.1) * .03; }
    if (swing > 0) {
      // a strike or throw: the arm winds up high, then comes down hard in front
      const p = 1 - swing, wind = p < .25 ? p / .25 : 1;
      aR = p < .25 ? 2.6 * wind : 2.6 - (p - .25) / .75 * 2.4; eR = p < .25 ? .9 : .2; zR = .15;
      u.waist.rotation.y += p < .25 ? -.35 * wind : -.35 + (p - .25) / .75 * .7;
    } else if (aim) {
      aR = 1.5 + (st.pitch || 0) * .8; eR = .05; zR = .05; aL = 1.25 + (st.pitch || 0) * .8; eL = .5; zL = -.45;
    }
    if (sit > .001 && swing <= 0 && !aim) {
      // hands on the knees on a seat, propped behind on the floor
      const wl = s1 / sit, wf = s2 / sit;
      aL = aL * (1 - sit) + (.45 * wl - .55 * wf) * sit; aR = aR * (1 - sit) + (.45 * wl - .55 * wf) * sit;
      eL = eL * (1 - sit) + (.85 * wl + .05 * wf) * sit; eR = eR * (1 - sit) + (.85 * wl + .05 * wf) * sit;
      zL = zL * (1 - sit) + (-.12 - .25 * wf) * sit; zR = zR * (1 - sit) + (.12 + .25 * wf) * sit;
    }
    u.armL.rotation.set(aL, 0, zL); u.armR.rotation.set(aR, 0, zR);
    u.elbL.rotation.set(eL,0,0); u.elbR.rotation.set(eR,0,0);
    if(aim && st.gun){
      if(!poseGun)poseGun=makeWeaponPose();
      poseGun(u,st.gun,st.pitch||0,st.kick||0);
    }
    // the head looks where they aim, and steadies against the waist turn
    u.neck.rotation.x = (st.pitch || 0) * .6 - u.waist.rotation.x * .5;
    u.neck.rotation.y = -u.waist.rotation.y * .8;
  };

  // a text label that faces the camera
  E.label = function (text, color, big) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    x.font = (big ? 'bold 40px ' : 'bold 30px ') + '"Barlow Condensed", system-ui, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(text, 128, 34);
    x.fillStyle = color || '#fff'; x.fillText(text, 128, 34);
    const tx = new T.CanvasTexture(c);
    const s = new T.Sprite(new T.SpriteMaterial({ map: tx, depthWrite: false, transparent: true }));
    s.scale.set(1.5, .375, 1);
    s.userData.tex = tx;
    return s;
  };
  E.disposeLabel = function (s) { if (!s) return; s.material.map.dispose(); s.material.dispose(); };

  E.makeBomb = function () {
    const g = new T.Group();
    // its own material, so its red glow can pulse
    const b = new T.Mesh(new T.SphereGeometry(.22, 16, 12), new T.MeshLambertMaterial({ color: 0x1b1b1b, emissive: 0x000000 })); b.castShadow = true; g.add(b);
    const glow = new T.Mesh(new T.SphereGeometry(.34, 14, 10), new T.MeshBasicMaterial({ color: 0xff2a10, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); g.add(glow);
    const cap = new T.Mesh(new T.CylinderGeometry(.07, .07, .1, 8), mat(0x555555)); cap.position.y = .24; g.add(cap);
    const spark = new T.Mesh(new T.SphereGeometry(.07, 8, 6), new T.MeshBasicMaterial({ color: 0xffd23f })); spark.position.y = .34; g.add(spark);
    const led = new T.Mesh(new T.SphereGeometry(.05, 8, 6), new T.MeshBasicMaterial({ color: 0xff2020 })); led.position.set(0, .05, -.21); g.add(led);
    g.add(assembly('bombTrim',(box,tube,add)=>{
      for(const y of [-.068,.068]) add(new T.CylinderGeometry(.216,.216,.023,24),0xb68032,0,y,0);
      add(new T.CylinderGeometry(.087,.095,.035,10),0x383b3c,0,.213,0);
      for(let j=0;j<10;j++) {
        const a=j*Math.PI/5;
        box(.027,.019,.02,0x8d9392,.22*Math.sin(a),0,.22*Math.cos(a),0,a);
      }
      const fuse = new T.CatmullRomCurve3([new T.Vector3(0,.28,0), new T.Vector3(-.032,.365,0), new T.Vector3(-.132,.39,.021)]);
      add(new T.TubeGeometry(fuse,9,.015,6,false),0xb89666,0,0,0);
    }));
    spark.position.set(-.132,.39,.021); spark.geometry.scale(.43,.43,.43);
    led.position.z=.217;
    g.userData = { spark, led, body: b, glow };
    return g;
  };
  // a Murder clue: a small glowing green gem with a soft halo
  E.makeClue = function () {
    const g = new T.Group();
    const m = new T.Mesh(cg('clue', () => new T.OctahedronGeometry(.13, 0)), new T.MeshBasicMaterial({ color: 0x5dff8a }));
    m.position.y = .32; g.add(m);
    const h = new T.Mesh(cg('clueh', () => new T.SphereGeometry(.21, 12, 8)), new T.MeshBasicMaterial({ color: 0x2bff66, transparent: true, opacity: .22, depthWrite: false, blending: T.AdditiveBlending }));
    h.position.y = .32; g.add(h);
    const r = new T.Mesh(cg('cluer', () => new T.RingGeometry(.14, .23, 20)), new T.MeshBasicMaterial({ color: 0x2bff66, transparent: true, opacity: .35, depthWrite: false, side: T.DoubleSide }));
    r.rotation.x = -Math.PI / 2; r.position.y = .02; g.add(r);
    g.userData = { gem: m, halo: h };
    return g;
  };
  // the murderer's knife on its own (thrown or lying somewhere); it points along -z
  // One rigid view-model assembly per glove. The support palm is authored
  // around the same grip point as the left hand on the world model.
  E.makeGlove = function(left=false,closed=false){
    return assembly('glove/'+left+'/'+closed,(box,tube,add)=>{
      const ink=0x121523,cloth=0x394051,leather=0x59463f,metal=0x96979c;
      const s=left?-1:1;
      add(new T.DodecahedronGeometry(.098,0).scale(.86,.99,1.17),ink,0,0,0);
      for(let i=0;i<4;i++){
        const z=(i-1.5)*.044;
        if(closed){
          box(.042,.073,.071,cloth,z,-.029,-.086,.14);
          box(.035,.037,.052,leather,z,.006,-.109,.23);
        }else if(left){
          box(.049,.091,.041,cloth,-.043,.046,z,-.05,0,-.23);
          box(.044,.052,.038,leather,-.047,.093,z,-.16,0,.35);
          box(.009,.026,.024,metal,-.07,.079,z);
        }else{
          box(.081,.034,.051,leather,-.041,.052-z,-.047,0,.28);
          box(.036,.032,.053,cloth,-.067,.049-z,-.024,0,.31);
        }
      }
      box(.043,.099,.061,leather,-s*.049,.025,.035,.59,0,s*.35);
      // Sleeve axis leads back past the camera, away from the crosshair.
      const a=new T.Vector3(0,-.023,.032);
      const b=new T.Vector3(s*(left?.42:.089),left?-.34:-.204,left?.804:.69);
      const axis=b.clone().sub(a),len=axis.length();axis.normalize();
      const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis);
      function ring(t,r,end,h,color){
        const p=a.clone().addScaledVector(axis,t);
        add(new T.CylinderGeometry(end,r,h,10).applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(rot)),color,p.x,p.y,p.z);
      }
      ring(len/2,.069,.119,len,cloth);
      ring(.113,.091,.097,.102,ink);
      ring(.087,.093,.094,.017,metal);
      ring(.147,.098,.098,.014,0xe5a43d);
      ring(.276,.097,.109,.201,ink);
      ring(.271,.099,.111,.159,0xbfc3bd);
      ring(.239,.105,.106,.015,0x676e7e);
      ring(.341,.112,.112,.021,0x5f6674);
    });
  };

  E.makeKnife = function (scale) {
    const g = assembly('knife',(box,tube,add)=>{
      const outline=new T.Shape();
      outline.moveTo(-.03,-.035); outline.lineTo(-.38,-.035);
      outline.lineTo(-.486,.027); outline.lineTo(-.03,.035); outline.closePath();
      add(new T.ExtrudeGeometry(outline,{depth:.009,bevelSize:.004,bevelThickness:.003,bevelSegments:1}),0xb4bdbe,.0045,0,0,0,-Math.PI/2);
      box(.018,.013,.29,0x677073,0,.009,-.192);
      box(.048,.116,.022,0x393a39,0,0,-.016);
      tube(.034,.182,0x553727,0,0,.082);
      for(let i=0;i<6;i++) tube(.036,.009,0x251f1b,0,0,.012+i*.03);
      tube(.038,.021,0x88827a,0,0,.176);
      for(const side of [-1,1]){
        box(.006,.012,.322,0xffefd9,.012*side,-.028,-.202);
        box(.005,.008,.237,0x343947,.013*side,.015,-.173);
        for(let i=0;i<3;i++)box(.007,.014,.011,0xcd883d,.014*side,-.004,-.059-i*.023,.33);
      }
      box(.057,.096,.027,0xba7d3b,0,0,-.033);
      tube(.039,.026,0x292838,0,0,.18);
    });
    g.scale.setScalar(scale || 1);
    return g;
  };
  E.makeFuse = function () {
    const g = new T.Group();
    const m = new T.Mesh(new T.CylinderGeometry(.09, .09, .34, 10), mat(0xffc400, { emissive: 0x7a5a00 })); m.rotation.z = Math.PI / 2; g.add(m);
    for (const x of [-.19, .19]) { const c = new T.Mesh(new T.CylinderGeometry(.06, .06, .05, 8), mat(0xbfbfbf)); c.rotation.z = Math.PI / 2; c.position.x = x; g.add(c); }
    return g;
  };
  // Common grip origin for world and view models. Forward is -Z.
  E.makeWeapon = function(kind,scale) {
    const g = new T.Group();
    g.userData.kind=kind;
    g.userData.support=new T.Vector3(...[[-.038,-.048,-.267],[-.039,-.047,-.214],
      [-.038,-.081,-.298],[-.068,-.118,.041]][kind]);
    g.userData.muzzle = new T.Vector3(0,.028,[-.63,-.37,-.73,-.32][kind]-.025);
    g.add(assembly('arm'+kind,(box,tube,add)=>{
      const blue=0x38434b, black=0x181f24, steel=0x788187, rubber=0x24282a;
      const wood=0x915536, walnut=0x593325, brass=0xc08e4a;
      const smg=kind===1, pump=kind===2, wheel=kind===3;
      const muzzle=g.userData.muzzle.z+.025;
      const grip=wheel || pump ? walnut : rubber;
      box(.058,.167,.077,grip,0,-.103,.069,-.23);
      box(.061,.021,.08,black,0,-.181,.087,-.23);
      box(.022,.014,.091,black,0,-.089,-.016);
      box(.019,.058,.013,black,0,-.064,-.057);
      box(.012,.043,.014,steel,0,-.053,-.009,-.31);
      box(.074,.098,wheel ? .15 : .293,blue,0,0,wheel ? .024 : -.032);
      tube(pump ? .028 : .021,-muzzle,blue,0,.028,muzzle/2);
      box(.014,.032,.027,black,0,.069,muzzle+.057);
      box(.009,.012,.012,0xff7e39,0,.082,muzzle+.072);
      for(const sign of [-1,1]) {
        box(.012,.036,.035,black,sign*.025,.069,.071);
        box(.008,.008,.005,0xe3d8ac,sign*.024,.078,.091);
        for(const z of [.076,.017]) add(new T.CylinderGeometry(.007,.007,.08,8),steel,0,-.018,z,0,0,Math.PI/2);
      }
      // Pins, cutouts, worn edges and enamel follow the same receiver in
      // first person, on a moving actor and when the revolver is dropped.
      const enamel=wheel?0xb49367:pump?0xc5683c:smg?0x63bdbe:0xe9dfbc;
      const accent=wheel?0x704338:pump?0xffa048:smg?0x9bebe7:0xffb032;
      const ink=0x101322,lip=0xe5e7df;
      const tip=wheel?.041:pump?.042:.038;
      tube(tip,.059,ink,0,.028,muzzle+.014);
      tube(tip+.002,.014,enamel,0,.028,muzzle+.032);
      tube(tip-.006,.012,steel,0,.028,muzzle-.014);
      tube(.022,.008,0x080711,0,.028,muzzle-.021);
      for(const s of [-1,1]){
        const screw=(x,y,z,r)=>add(new T.CylinderGeometry(r,r,.008,6),steel,x*s,y,z,0,0,Math.PI/2);
        box(.016,.119,.056,ink,.028*s,-.105,.071,-.23);
        box(.017,.104,.041,grip,.031*s,-.104,.071,-.23);
        for(let j=0;j<4;j++)box(.014,.008,.044,steel,.034*s,-.149+j*.021,.079-j*.005,-.23);
        if(wheel){
          box(.013,.052,.122,enamel,.035*s,-.001,.05);
          screw(.043,.003,.072,.012);
          box(.011,.066,.159,enamel,.027*s,.014,-.201);
          box(.011,.018,.136,ink,.03*s,.017,-.203);
          for(let j=0;j<3;j++)box(.012,.017,.019,steel,.033*s,.019,-.157-j*.038,.21);
        }else{
          box(.015,.073,.224,ink,.039*s,-.003,-.024);
          box(.014,.058,.213,enamel,.045*s,-.002,-.022);
          box(.012,.026,.117,ink,.052*s,.004,-.052);
          box(.013,.013,.065,steel,.055*s,.006,-.042);
          box(.015,.006,.062,lip,.052*s,.024,.038);
          screw(.054,-.013,.053,.009);
          box(.012,.044,.033,ink,.047*s,-.022,-.142);
          box(.015,.02,.024,accent,.051*s,-.024,-.141);
          box(.015,.06,.101,enamel,.039*s,-.029,.291,.16);
          box(.018,.029,.07,ink,.044*s,-.032,.291,.16);
        }
      }
      if(wheel){
        box(.048,.023,.225,steel,0,.061,-.163);
        box(.026,.013,.195,ink,0,.075,-.159);
        tube(.066,.014,brass,0,.002,-.089);
      }else if(pump){
        box(.067,.039,.281,walnut,0,.068,.228,.159);
        box(.061,.018,.203,wood,0,.089,.205,.159);
        for(const z of [-.493,-.261])tube(.056,.019,steel,0,-.035,z);
        for(const z of [-.569,-.637])box(.061,.083,.02,steel,0,.001,z);
      }else{
        const size=smg?.124:.236,mid=-.174-size*.5;
        box(.086,.044,size,ink,0,.049,mid);
        box(.073,.029,size-.008,enamel,0,.063,mid);
        for(const s of [-1,1]){
          box(.022,.081,size,ink,s*.053,.01,mid);
          box(.023,.058,size-.009,enamel,s*.057,.017,mid);
          for(let j=0;j<(smg?3:6);j++)
            box(.009,.042,.017,ink,s*.069,.016,-.2-j*.037,.39);
          box(.012,.126,.044,steel,s*.028,-.149,-.128,smg?0:.19);
          box(.013,.099,.022,ink,s*.033,-.149,-.128,smg?0:.19);
        }
        tube(.063,.023,accent,0,.006,mid-size*.5);
        box(.071,.038,.097,accent,0,smg?-.231:-.252,smg?-.119:-.162,smg?0:.31);
        box(.091,.051,.176,steel,0,.021,.277,.139);
        box(.078,.036,.162,enamel,0,.042,.274,.139);
        box(.057,.013,.114,ink,0,.061,.261,.139);
        for(let i=0;i<4;i++)box(.038,.009,.011,steel,0,.072-i*.004,.217+i*.028,.139);
        if(!smg){
          for(const z of [-.128,-.007]){
            tube(.056,.031,steel,0,.125,z);
            tube(.057,.013,enamel,0,.125,z+.004);
          }
          tube(.051,.015,ink,0,.125,.021);
          tube(.044,.009,accent,0,.125,.029);
          tube(.039,.006,0x224263,0,.125,.036);
          tube(.032,.004,0x358599,0,.125,.041);
          tube(.027,.004,0x16304a,0,.123,.044);
          box(.029,.005,.004,0x99f9f7,-.008,.14,.048,0,0,-.433);
          box(.007,.007,.004,0xfcfaba,.014,.136,.048);
        }
      }
      if(wheel) {
        tube(.064,.115,0x515c63,0,.002,-.043);
        for(let j=0;j<6;j++){
          const x=Math.sin(j*Math.PI/3)*.043, y=Math.cos(j*Math.PI/3)*.043;
          tube(.013,.119,black,x,y,-.043);
          tube(.01,.009,brass,x,y,.015);
        }
        box(.042,.034,.157,blue,0,-.008,-.189);
        box(.017,.057,.026,steel,0,.048,.109,.49);
        return;
      }
      box(.08,.019,.24,black,0,.046,-.018);
      box(.01,.029,.09,steel,-.058,.018,-.069);
      box(.021,.024,.041,black,-.065,.017,-.034);
      if(pump) {
        tube(.023,.55,black,0,-.034,-.326);
        tube(.052,.223,wood,0,-.035,-.368);
        for(let j=0;j<10;j++) tube(.054,.008,walnut,0,-.035,-.452+.019*j);
        box(.081,.116,.301,wood,0,-.046,.246,.19);
        box(.084,.135,.027,rubber,0,-.073,.399,.12);
        for(let j=0;j<3;j++){
          add(new T.CylinderGeometry(.017,.017,.1,8),0x913326,-.053,0,.054-j*.04);
          add(new T.CylinderGeometry(.018,.018,.023,8),brass,-.053,.042,.054-j*.04);
        }
      } else {
        box(.057,smg ? .231:.163,smg ? .069:.096,black,0,-.131,-.119,smg?0:.18);
        if(!smg) box(.06,.095,.095,rubber,0,-.226,-.15,.34);
        const length=smg ? .126:.25;
        tube(.057,length,smg?rubber:0x565c48,0,.006,-.17-length/2);
        for(let j=0;j<(smg?5:10);j++) tube(.059,.009,black,0,.006,-.188-j*.023);
        for(let j=0;j<11;j++) box(.069,.013,.011,blue,0,.061,.046-j*.018);
        tube(.024,.115,steel,0,-.006,.161);
        box(.077,.091,.157,black,0,-.024,.287,.14);
        box(.078,.137,.029,rubber,0,-.047,.363);
        if(!smg) {
          box(.06,.034,.115,black,0,.074,-.065);
          tube(.049,.158,black,0,.125,-.065);
          tube(.042,.008,0x356269,0,.125,.016);
          tube(.035,.009,0x182e35,0,.125,.017);
          add(new T.CylinderGeometry(.022,.022,.026,10),blue,0,.175,-.062);
        }
      }
    }));
    g.scale.setScalar(scale||1);
    return g;
  };
  E.makeGun = scale => E.makeWeapon(3,scale);
  E.makeLoot = function () {
    const g = new T.Group();
    const m = new T.Mesh(new T.OctahedronGeometry(.16, 0), mat(0x7fd3ff, { emissive: 0x1d5a7a }));
    m.position.y = .35; g.add(m);
    return g;
  };
  E.makeBeam = function () {
    // Put the tip at the torch and expand along camera-forward (-Z).
    const geo = new T.ConeGeometry(1.3, 7, 14, 1, true); geo.translate(0, -3.5, 0); geo.rotateX(Math.PI / 2);
    return new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xfff1c2, transparent: true, opacity: .09, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
  };

  // a faint red glow around a character (the slasher, when they spot you): a slightly bigger red shell on every
  // part, so it moves with the joints. k: 0 (off) to 1
  const glowMat = new T.MeshBasicMaterial({ color: 0xff2418, transparent: true, opacity: 0, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, fog: false });
  E.glow = function (g, k) {
    const u = g.userData;
    if (k > 0 && !u.glow) {
      u.glow = [];
      g.traverse(o => { if (o.isMesh && !o.userData.glowShell && o.material !== glowMat) u.glow.push(o); });
      u.glow = u.glow.map(o => { const s = new T.Mesh(o.geometry, glowMat); s.userData.glowShell = 1; s.scale.setScalar(1.22); o.add(s); return s; });
    }
    if (u.glow) for (const s of u.glow) s.visible = k > 0;
    if (k > 0) glowMat.opacity = .5 * k;
  };
  // a smoke cloud about 4 m wide: soft grey puffs that billow out, drift and thin away at the end
  let smokeTex = null;
  function softTex() {
    if (smokeTex) return smokeTex;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    smokeTex = new T.CanvasTexture(c);
    return smokeTex;
  }
  E.makeSmoke = function (x, y, z) {
    const g = new T.Group(); g.position.set(x, y, z);
    const puffs = [];
    for (let i = 0; i < 64; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 1.6, sh = .6 + Math.random() * .2;
      const m = new T.SpriteMaterial({ map: softTex(), color: new T.Color(sh, sh, sh * 1.02), transparent: true, opacity: 0, depthWrite: false });
      const s = new T.Sprite(m);
      const p = { s, x: Math.cos(a) * r, z: Math.sin(a) * r, y: .2 + Math.random() * 2.4, sz: 1.9 + Math.random() * 1.5, ph: Math.random() * 6.283, sp: .2 + Math.random() * .3 };
      s.position.set(p.x * .2, .4, p.z * .2); s.scale.setScalar(.5);
      g.add(s); puffs.push(p);
    }
    g.userData = { puffs };
    return g;
  };
  // age in seconds, life in seconds
  E.updateSmoke = function (g, age, life) {
    const P = g.userData.puffs, grow = Math.min(1, age / .9), fade = Math.min(1, (life - age) / 1.6);
    for (const p of P) {
      const t = age * p.sp + p.ph;
      const out = .2 + .8 * (1 - Math.pow(1 - grow, 3));
      p.s.position.set(p.x * out + Math.sin(t) * .25, p.y * (.35 + .65 * grow) + age * .04, p.z * out + Math.cos(t * .8) * .25);
      p.s.scale.setScalar(p.sz * (.4 + .6 * grow) * (1 + age * .03));
      p.s.material.opacity = .86 * Math.max(0, fade) * Math.min(1, age * 3);
      p.s.material.rotation = t * .3;
    }
  };
  E.disposeSmoke = function (g) { for (const p of g.userData.puffs) p.s.material.dispose(); };

  // ---------- effects ----------
  E.fx = function (kind, a, b) {
    if (kind === 'tracer') E.effects.shot(a,b);
    else if (kind === 'blast' || kind === 'boom') E.effects.blast(a);
    else if (kind === 'poof') E.effects.poof(a);
    else if (kind === 'note') {
      const s = E.label('♪', '#ffe066', true); s.position.set(a[0], a[1], a[2]); s.scale.set(1.2, .3, 1);
      scene.add(s); fx.push({ o: s, t: 0, life: 1.6, kind });
    } else if (kind === 'blood') E.effects.blood(a,b);
    else if (kind === 'fault') E.effects.fault(a);
    else if (kind === 'exhaust') E.effects.exhaust(a);
  };
  E.updateFx = function (dt) {
    E.effects.update(dt);
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) {
        scene.remove(f.o);
        E.disposeLabel(f.o);
        fx.splice(i, 1); continue;
      }
      f.o.position.y += dt * .9; f.o.material.opacity = 1 - k;
    }
  };
})();
