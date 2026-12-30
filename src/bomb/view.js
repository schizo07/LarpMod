// Bomb Brawl scenery and models: toy-block arenas over soft rocks, bombs, boxes, flags and ice cubes.
// Arena blocks are drawn from the same list the physics uses, cut into chunky pieces, so what you see is what you hit.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, X = LM.Bomb, T = window.THREE, BaseClay = LM.Brawl.Clay;
  // Small sculpted pieces occupy only a few pixels in the match camera.
  class Clay extends BaseClay {
    ball(r,color,x,y,z,sx,sy,sz){
      const fine=r>=.3;
      return this.add(new T.SphereGeometry(r,fine?14:9,fine?10:6),color,x,y,z,0,0,0,sx,sy,sz);
    }
    tube(a,b,h,color,x,y,z,rx,ry,rz){
      return this.add(new T.CylinderGeometry(a,b,h,Math.max(a,b)<.2?9:13),color,x,y,z,rx,ry,rz);
    }
  }
  const V = X.View = {};
  const TEAM = V.TEAM = { red: 0xf0604d, blue: 0x4f9bf0, us: 0x6fd08c, foe: 0xffa23a, '': 0xfff1cf };
  const col = new T.Color(), tone = (c, k) => { col.set(c); col.r = Math.min(1, col.r * k); col.g = Math.min(1, col.g * k); col.b = Math.min(1, col.b * k); return [col.r, col.g, col.b]; };

  // ---------- building with blocks ----------
  // Collects chamfered boxes into one mesh per texture. Corners are shaved, so every block catches the light.
  // Tileable pressed ridges and grain. Texture coordinates follow each
  // block's local axes, including sloping and mirrored surfaces.
  const grainMaps={};
  function grain(wood){
    const key=wood===2?'end':wood?'pine':'clay';
    if(grainMaps[key])return grainMaps[key];
    const size=256,bytes=new Uint8Array(size*size*4),r=X.rng(647);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const u=i*Math.PI/128,v=j*Math.PI/128,idx=4*(j*size+i);
      const bend=Math.sin(u+Math.sin(v*2))+.45*Math.cos(3*u-v);
      const phase=wood===2?30*Math.hypot(u-3.14,v-3.14)+bend:13*v+2.3*bend+.6*Math.sin(6*v+u)+.24*Math.sin(12*v);
      const line=wood?Math.sin(phase)+.54*Math.cos(phase*3)+.3*Math.sin(phase*5):Math.sin(43*Math.sqrt(2.5+Math.cos(u)+.96*Math.cos(v)+.22*Math.sin(u+v))+3*bend);
      const crease=Math.max(0,Math.cos(2*u+3*v+bend*2))**16;
      // Broken fibres follow the growth rings. On clay, press fine thumb ridges
      // into isolated patches, with a soft lip on one side of the impression.
      const patch=Math.max(0,Math.cos(u*2+Math.sin(v))*.54+Math.sin(v*3)*.46);
      const ridge=54*Math.sqrt(2.6+Math.cos(u*2)+Math.sin(v*3)+.3*Math.sin(u-v))+bend;
      const detail=wood ? -22*Math.max(0,Math.cos(phase*4+.8*Math.sin(8*u)))**14*patch
        : patch*patch*(10*Math.sin(ridge)-7*Math.cos(2*ridge)-8);
      const l=Math.floor((wood?214:231)+bend*(wood?9:8)+line*(wood?8:6)+r()*9-crease*(wood?4:17)+detail);
      bytes[idx]=Math.min(255,l+4);bytes[idx+1]=Math.min(255,l);
      bytes[idx+2]=Math.min(255,l-(wood?12:2));bytes[idx+3]=255;
    }
    const map=new T.DataTexture(bytes,size,size,T.RGBAFormat);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
    map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
    return grainMaps[key]=map;
  }
  // ---------- baked shade ----------
  // BombSquad keeps its maps shaded on the lowest setting: the lighting is painted into the map textures and a
  // low resolution top-down light and shadow buffer is drawn at every quality (renderer.cc ShadowResForQuality).
  // Here one top-down height map of the solids is baked when an arena opens. It holds ambient occlusion and the
  // sun's shadow, and the block, floor and rock shaders read it back with one texture lookup.
  // R: occlusion of the top surface, G: top height, B: sun (1 lit). Faster also gets the sun's shadow, a
  // little saturation and contrast, since it draws no shadow map and no finishing pass (finish.js).
  const blank=new T.DataTexture(new Uint8Array([255,0,255,255]),1,1,T.RGBAFormat);blank.needsUpdate=true;
  const SHADE={bbShade:{value:blank},bbArea:{value:new T.Vector4(0,0,1,1)},bbRange:{value:new T.Vector2(-1e4,0)},
    bbSun:{value:0},bbFinish:{value:0}};
  V.SHADE=SHADE;
  V.bake=function(a,sun){
    const CELL=E.mobile ? .14 : .1;   // phones bake about half the cells
    const [vx0,vx1,,,vz0,vz1]=a.view, margin=5, x0=vx0-margin, z0=vz0-margin;
    const nx=Math.ceil((vx1-vx0+2*margin)/CELL), nz=Math.ceil((vz1-vz0+2*margin)/CELL);
    const solids=a.solids.filter(s=>!s.hide && s.k!=='net');
    const floor=a.lowerFloor ?? a.killY-1, top=Math.max(floor,...solids.map(s=>s.hi[1]))+1;
    const H=new Float32Array(nx*nz).fill(floor);
    for(const s of solids){
      const i0=Math.max(0,Math.floor((s.lo[0]-x0)/CELL)), i1=Math.min(nx-1,Math.ceil((s.hi[0]-x0)/CELL));
      const j0=Math.max(0,Math.floor((s.lo[2]-z0)/CELL)), j1=Math.min(nz-1,Math.ceil((s.hi[2]-z0)/CELL));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const x=x0+(i+.5)*CELL, z=z0+(j+.5)*CELL;
        if(s.straight){   // an upright box: its top, wherever the cell's centre lies inside it
          const k=j*nx+i;
          if(x>=s.lo[0] && x<=s.hi[0] && z>=s.lo[2] && z<=s.hi[2] && s.hi[1]>H[k])H[k]=s.hi[1];
          continue;
        }
        const t=X.cut(s,[x,top,z],[x,floor,z]);
        if(t===null)continue;
        const y=top+(floor-top)*t, k=j*nx+i;
        if(y>H[k])H[k]=y;
      }
    }
    // Horizon occlusion: per direction, the steepest rise within two and a half metres, averaged over the circle.
    // Offsets are whole cells, worked out once, so the bake stays well under a frame's budget on a phone.
    const DIRS=12, RADII=[.2,.45,.9,1.6,2.4], taps=[], ao=new Float32Array(nx*nz), lit=new Float32Array(nx*nz);
    for(let d=0;d<DIRS;d++)for(const r of RADII){
      const t=d*Math.PI*2/DIRS;
      taps.push(Math.round(Math.cos(t)*r/CELL),Math.round(Math.sin(t)*r/CELL),1/r);
    }
    const len=Math.hypot(sun[0],sun[2])||1, sx=sun[0]/len, sz=sun[2]/len, rise=sun[1]/len, STEP=CELL*1.5, REACH=8;
    const ray=[];
    for(let t=STEP;t<REACH;t+=STEP)ray.push(Math.round(sx*t/CELL),Math.round(sz*t/CELL),t*rise+.03);
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const k=j*nx+i, h=H[k];
      let sum=0;
      for(let q=0;q<taps.length;q+=3*RADII.length){
        let e=0;
        for(let w=q;w<q+3*RADII.length;w+=3){
          const a=i+taps[w], b=j+taps[w+1];
          const n=H[(b<0?0:b>=nz?nz-1:b)*nx+(a<0?0:a>=nx?nx-1:a)];
          const v=(n-h)*taps[w+2];
          if(v>e)e=v;
        }
        sum+=e/Math.sqrt(1+e*e);
      }
      ao[k]=1-sum/DIRS;
      let shade=1;
      for(let w=0;w<ray.length;w+=3){
        const a=i+ray[w], b=j+ray[w+1];
        if(a<0||b<0||a>=nx||b>=nz)break;
        if(H[b*nx+a]>h+ray[w+2]){shade=0;break;}
      }
      lit[k]=shade;
    }
    // Soften the shadow's edge, as a 256 pixel light buffer would.
    for(let pass=0;pass<2;pass++){
      const src=lit.slice();
      for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){
        let s=0;
        for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++)s+=src[(j+b)*nx+i+c];
        lit[j*nx+i]=s/9;
      }
    }
    const low=floor-1, span=top-low, bytes=new Uint8Array(nx*nz*4);
    for(let k=0;k<nx*nz;k++){
      bytes[4*k]=255*Math.max(0,Math.min(1,ao[k]));
      bytes[4*k+1]=255*Math.max(0,Math.min(1,(H[k]-low)/span));
      bytes[4*k+2]=255*lit[k];bytes[4*k+3]=255;
    }
    const map=new T.DataTexture(bytes,nx,nz,T.RGBAFormat);
    map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
    SHADE.bbShade.value=map;
    SHADE.bbArea.value.set(x0,z0,1/(nx*CELL),1/(nz*CELL));
    SHADE.bbRange.value.set(low,span);
    return map;
  };
  // Read the bake in a lit material. Tops take the baked occlusion, sides darken toward the ground below them,
  // and anything tucked under a solid is in shade.
  function shaded(material){
    const before=material.onBeforeCompile;
    material.onBeforeCompile=(shader,renderer)=>{
      if(before)before.call(material,shader,renderer);
      Object.assign(shader.uniforms,SHADE);
      shader.vertexShader='varying vec3 bbP;\nvarying vec3 bbN;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 bbW=vec4(transformed,1.);vec3 bbO=objectNormal;
        #ifdef USE_INSTANCING
          bbW=instanceMatrix*bbW;bbO=mat3(instanceMatrix)*bbO;
        #endif
        bbP=(modelMatrix*bbW).xyz;bbN=mat3(modelMatrix)*bbO;`);
      shader.fragmentShader='varying vec3 bbP;\nvarying vec3 bbN;\nuniform sampler2D bbShade;\nuniform vec4 bbArea;\nuniform vec2 bbRange;\nuniform float bbSun;\nuniform float bbFinish;\n'+
        shader.fragmentShader.replace('#include <envmap_fragment>',`#include <envmap_fragment>
        {
          vec3 bbn=normalize(bbN);
          float bbTop=smoothstep(.55,.8,bbn.y);
          vec2 bbSide=length(bbn.xz)>.3?normalize(bbn.xz)*.16:vec2(0.);
          vec4 bbT=texture2D(bbShade,(bbP.xz+bbSide*(1.-bbTop)-bbArea.xy)*bbArea.zw);
          float bbAbove=bbP.y-(bbRange.x+bbT.g*bbRange.y);
          float bbAo=mix(mix(.6,1.,smoothstep(0.,1.4,bbAbove)),bbT.r,bbTop);
          bbAo=mix(bbAo,.62,(1.-smoothstep(-.3,-.14,bbAbove))*(1.-bbTop*.5));
          float bbLit=mix(1.,bbT.b,bbTop*bbSun*(1.-smoothstep(.2,.6,abs(bbAbove))));
          outgoingLight*=mix(1.,bbAo,mix(.5,.85,bbSun))*mix(1.,.6,1.-bbLit);
          float bbL=dot(outgoingLight,vec3(.299,.587,.114));
          outgoingLight=mix(vec3(bbL),outgoingLight,1.+.14*bbFinish);
          outgoingLight=mix(outgoingLight,(outgoingLight-.42)*1.06+.42,bbFinish);
        }`);
    };
    const key=material.customProgramCacheKey;
    material.customProgramCacheKey=()=>(key?key.call(material):'')+'|bb-shaded';
    return material;
  }
  // Faster draws no shadow map (core.js) and, like phones, no finishing pass (finish.js).
  V.quality=function(){
    SHADE.bbSun.value=E.high?0:1;
    SHADE.bbFinish.value=E.finishing?0:1;
  };

  class Blocks {
    constructor() { this.sets = {}; }
    add(kind, color, c, h, ax, r) {
      const batch=k=>this.sets[k] || (this.sets[k]={p:[],n:[],u:[],c:[]});
      const b = Math.min(kind==="wood"?.045:.18, h[0] * .3, h[1] * .3, h[2] * .3), rgb = tone(color, 1), lit = tone(color, 1.09+.075*Math.sin(c[0]*3+c[2])), ou = r() * 3, ov = r() * 3;
      const at = (x, y, z) => [c[0] + ax[0][0] * x + ax[1][0] * y + ax[2][0] * z, c[1] + ax[0][1] * x + ax[1][1] * y + ax[2][1] * z, c[2] + ax[0][2] * x + ax[1][2] * y + ax[2][2] * z], dir = (x, y, z) => { const L = Math.hypot(x, y, z); x /= L; y /= L; z /= L; return [ax[0][0] * x + ax[1][0] * y + ax[2][0] * z, ax[0][1] * x + ax[1][1] * y + ax[2][1] * z, ax[0][2] * x + ax[1][2] * y + ax[2][2] * z]; };
      // Wind each face after transforming it, including mirrored ramp bases.
      const [u,v,w]=ax,hand=u[0]*(v[1]*w[2]-v[2]*w[1])+u[1]*(v[2]*w[0]-v[0]*w[2])+u[2]*(v[0]*w[1]-v[1]*w[0]);
      const face = (pts, n, k, uv) => {   // a flat convex outline, wound to face n
        const [p, q, s] = pts, cx = (q[1] - p[1]) * (s[2] - p[2]) - (q[2] - p[2]) * (s[1] - p[1]), cy = (q[2] - p[2]) * (s[0] - p[0]) - (q[0] - p[0]) * (s[2] - p[2]), cz = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
        if ((cx * n[0] + cy * n[1] + cz * n[2]) * hand < 0) pts = pts.slice().reverse();
        const N = dir(...n);
        const along=h[1]>Math.max(h[0],h[2])?1:h[0]>=h[2]?0:2;
        const end=kind==='wood' && Math.abs(n[along])===1 && n.filter(Boolean).length===1;
        const S=batch(end?'end':kind);
        for (let i = 1; i < pts.length - 1; i++) for (const v of [pts[0], pts[i], pts[i + 1]]) { const point=at(...v);
          // Identical displacement at shared edges keeps each little slab watertight.
          const clay=kind!=='wood' && kind!=='plain';
          if(clay && b>.035) point[1]+=.016*Math.sin(point[0]*3.1+point[2])*Math.cos(point[2]*2.7);
          S.p.push(...point);
          const normal=v.map((x,j)=>Math.sign(x)*Math.max(0,Math.abs(x)-h[j]+b));
          S.n.push(...(b>.025?dir(...normal):N)); const along=h[1]>Math.max(h[0],h[2])?1:h[0]>=h[2]?0:2;
          const across=uv[0]===along?uv[1]:uv[0];
          if(end) S.u.push(.42+v[uv[0]]*.43/h[uv[0]],.22+v[uv[1]]*.39/h[uv[1]]);
          else if(kind==='wood' && uv.includes(along)) S.u.push(v[along]*(.12+.024*ov)+ou,v[across]*(.18+.045*ou)+ov);
          else S.u.push(v[uv[0]]*.39+ou,v[uv[1]]*.39+ov);
          // Keep the pale deck grain below clipping under the overhead light.
          const exposure=kind==='wood' ? 1-.37*Math.max(0,N[1]) : 1;
          const shade=exposure*(.89+.11*Math.min(1,Math.abs(v[1]/h[1])))*(.65+.35*(v[1]/h[1]+1)*.5)*Math.max(.36,1+Math.min(0,point[1])*.14);
          S.c.push(k[0]*shade,k[1]*shade,k[2]*shade); }
      };
      const [X1, Y1, Z1] = h, a = X1 - b, d = Y1 - b, e = Z1 - b;
      for (const s of [-1, 1]) {
        face([[-a, s * Y1, -e], [a, s * Y1, -e], [a, s * Y1, e], [-a, s * Y1, e]], [0, s, 0], rgb, [0, 2]);
        face([[s * X1, -d, -e], [s * X1, d, -e], [s * X1, d, e], [s * X1, -d, e]], [s, 0, 0], rgb, [2, 1]);
        face([[-a, -d, s * Z1], [a, -d, s * Z1], [a, d, s * Z1], [-a, d, s * Z1]], [0, 0, s], rgb, [0, 1]);
        for (const q of [-1, 1]) {
          const k = s > 0 ? lit : rgb;
          face([[-a, s * Y1, q * e], [a, s * Y1, q * e], [a, s * d, q * Z1], [-a, s * d, q * Z1]], [0, s, q], k, [0, 2]);
          face([[q * a, s * Y1, -e], [q * a, s * Y1, e], [q * X1, s * d, e], [q * X1, s * d, -e]], [q, s, 0], k, [2, 0]);
          face([[s * a, -d, q * Z1], [s * a, d, q * Z1], [s * X1, d, q * e], [s * X1, -d, q * e]], [s, 0, q], rgb, [0, 1]);
          for (const w of [-1, 1]) face([[s * a, w * Y1, q * e], [s * X1, w * d, q * e], [s * a, w * d, q * Z1]], [s, w, q], w > 0 ? lit : rgb, [0, 2]);
        }
      }
      return this;
    }
    // One solid cut into pieces no longer than `piece`, laid like bricks. The outline and top stay exactly where they are.
    solid(s, r, piece) {
      const n = [1,1,1], g = .006;
      if(piece<90 && !s.ramp){
        const wide=s.h[0]>s.h[2]?0:2;
        n[wide]=Math.max(1,Math.round(s.h[wide]*2/piece));
        if(s.h[1]>s.h[wide])n[wide]=1;
      }
      for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) {
        const cuts = [0]; for (let i = 1; i < n[0]; i++) cuts.push((i + ((j + k) % 2 ? .22 : -.22) * (n[0] > 1 ? 1 : 0)) / n[0]); cuts.push(1);
        for (let i = 0; i < n[0]; i++) {
          const w = (cuts[i + 1] - cuts[i]) * s.h[0], x = (cuts[i] + cuts[i + 1] - 1) * s.h[0], y = ((j + .5) / n[1] * 2 - 1) * s.h[1], z = ((k + .5) / n[2] * 2 - 1) * s.h[2], A = s.ax;
          const c = [0, 1, 2].map(v => s.c[v] + A[0][v] * x + A[1][v] * y + A[2][v] * z);
          const exposure=s.k==='ice' ? .62 : s.k==='snow' ? .61 : 1;
          this.add(TEX[s.k] || 'wood', tone2(s.tint, (.9 + r() * .2)*exposure), c, [w - g, s.h[1] / n[1] - (j < n[1] - 1 ? g : 0), s.h[2] / n[2] - g], A, r);
        }
      }
    }
    meshes(own) {
      return Object.keys(this.sets).map(k => {
        const S = this.sets[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(S.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(S.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(S.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(S.c, 3));
        const m = new T.Mesh(g, shaded(new T.MeshPhongMaterial({vertexColors:true,map:k==='end'?grain(2):k==='wood'||k==='stone'?grain(k==='wood'):k==='plain'?null:E.surfaceTexture(k),bumpMap:k==='wood'||k==='stone'?grain(k==='wood'):null,bumpScale:k==='wood'?.014:.025,shininess:k==='plain'?32:9,specular:0x231c22}))); own.push(m.material); m.castShadow = m.receiveShadow = true; return m;
      });
    }
  }
  const STRAIGHT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], TEX = { wood: 'wood', stone: 'stone', snow: 'snow', ice: 'plain', sugar: 'plain', felt: 'carpet', trim: 'wood', net: 'plain' };
  const tone2 = (c, k) => { tone(c, k); return col.getHex(); };

  // ---------- what lies below and around ----------
  const LAND = {
    timber: { rock: [], floor: 0x887463, y: -8, mist: 0xe9d3bb },
    yard: { rock: [0x9a7450, 0xb89468, 0x7a8a48, 0xc7a676, 0x8f9c56], floor: 0x9a7a4c, y: -5.5 },
    mist: { rock: [0x677747, 0x828452, 0x4b552c, 0x778349], floor: 0x28404d, y: -9, mist: 0x8fd4cc },
    rink: { rock: [0x7a6c8c, 0x8e7c98, 0x655a7a], floor: 0x46405a, y: -3.4 },
    quilt: { rock: [0xc78aa0, 0x8f7fc0, 0xe0b48c, 0x7fa6b8], floor: 0x513222, y: -3.2, soft: 1 },
    frost: { rock: [0xc6dbe6, 0xdcebf2, 0xa9c8d8], floor: 0x103854, y: -2.1, sea: 1 },
    table: { rock: [0xb07080, 0xcc8f8c, 0x9a6278, 0xd9a98f], floor: 0x7a4c5a, y: -4.6 },
  };
  function around(g, a, r, own) {
    const L = LAND[a.scene], [x0, x1, , , z0, z1] = a.view, W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const base = new T.Mesh(new T.PlaneGeometry(110,110,12,12).rotateX(-Math.PI / 2), shaded(new T.MeshPhongMaterial({color:L.floor,map:grain(false),bumpMap:grain(false),bumpScale:.17,shininess:3,specular:0x1d1914}))); base.position.set(cx, a.lowerFloor, cz); base.receiveShadow = true; base.onBeforeRender = V.quality; own.push(base.material); g.add(base);
    // rounded boulders: a lumpy ball, squashed and turned
    const geo = new T.IcosahedronGeometry(1, 1), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = L.soft ? 1 : 1 + .13 * Math.sin(x * 4.1 + z * 2.3) * Math.cos(y * 3.7 + x); P.setXYZ(i, x * k, y * k, z * k); } geo.computeVertexNormals();
    const spots = []; const n = L.mist || a.scene==='quilt' || a.scene==='rink' ? 0 : E.mobile ? 90 : 170;
    for (let i = 0; i < n * 3 && spots.length < n; i++) {
      const t = r() * 6.283, k = .15 + Math.sqrt(r()) * 1.35, x = cx + Math.cos(t) * W * .72 * k, z = cz + Math.sin(t) * D * .95 * k - 1.5, s = .7 + r() * 1.7;
      if(a.scene==='yard' && Math.abs(x)<11 && z>-9 && z<8)continue;
      const top = L.y - .7 + s * .7, over = a.solids.some(q => !q.hide && q.lo[1] < top + .5 && x > q.lo[0] - s && x < q.hi[0] + s && z > q.lo[2] - s && z < q.hi[2] + s && top > q.lo[1] - .1);
      if (over || (L.sea && (r() < .5 || (Math.abs(x)<5.2+2*s && Math.abs(z)<2.3+2*s)))) continue;
      spots.push([x, L.y - .75, z, s]);
    }
    const m = new T.InstancedMesh(geo, shaded(new T.MeshPhongMaterial({map:grain(false),bumpMap:grain(false),bumpScale:.055,shininess:6,specular:0x211814})), spots.length), o = new T.Object3D(); own.push(m.material);
    spots.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.set(r() * .5, r() * 6, r() * .5); o.scale.set(s * (1 + r() * .5), s * (L.sea ? .35 : .72), s * (1 + r() * .3)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.set(L.rock[Math.floor(r() * L.rock.length)]).multiplyScalar(.85 + r() * .3)); });
    m.receiveShadow = true; m.castShadow = false; g.add(m);
    const drift = [];
    if (L.mist) {   // glowing banks of mist between the islets
      const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(.5, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
      const map = new T.CanvasTexture(c), mat = new T.MeshBasicMaterial({ map, color: L.mist, transparent: true, opacity: .27, depthWrite: false, fog: false }); own.push(map, mat); const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      const banks=g.userData.banks=new T.InstancedMesh(plane,mat,26);
      banks.frustumCulled=false;g.add(banks);
      for (let i = 0; i < 26; i++) { const p = new T.Object3D(), s = 7 + r() * 9; p.scale.set(s * 1.6, 1, s); p.position.set(cx + (r() - .5) * W * 1.7, -5.3 + r() * 1.2, cz + (r() - .5) * D * 1.6); p.userData = { x: p.position.x, k: r() * 6, v: .2 + r() * .3 }; p.updateMatrix(); banks.setMatrixAt(i,p.matrix); drift.push(p); }
    }
    return drift;
  }

  // ---------- painted floors ----------
  // Flat shapes a hair above the floor. y is the floor height.
  function painter(g, own) {
    const mats = {}; const mat = (c, o) => { const k = c + '|' + o; if (!mats[k]) { mats[k] = new T.MeshLambertMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }); own.push(mats[k]); } return mats[k]; };
    let lift = .006; const put = (geo, c, o, x, y, z, ry) => { const m = new T.Mesh(geo, mat(c, o === undefined ? 1 : o)); m.position.set(x, y + (lift += .0004), z); m.rotation.y = ry || 0; m.receiveShadow = true; m.renderOrder = 1; g.add(m); return m; };
    return {
      rect: (x, y, z, w, d, c, o, ry) => put(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), c, o, x, y, z, ry),
      ring: (x, y, z, r1, r2, c, o, from, len) => put(new T.RingGeometry(r1, r2, 44, 1, from || 0, len || 6.2832).rotateX(-Math.PI / 2), c, o, x, y, z),
      arrow: (x, y, z, s, ry, c, o) => put(new T.CircleGeometry(s, 3).rotateX(-Math.PI / 2), c, o, x, y, z, ry),
    };
  }
  const SCENE = {
    bbtrestle(g,a,P){
      for(const s of [-1,1]){
        P.rect(0,0,s*.95,10,.075,0x654223);
        for(let x=-4;x<=4;x++)P.rect(x,0,s*.95,.19,.46,0xffc551);
        P.rect(0,1.6,-4.6+s*1.24,4.42,.09,0xffcf65);
        P.rect(0,0,4.8+s*.72,9.98,.06,0xffeac5);
      }
    },
    bbsundae(g,a,P){
      P.ring(0,1.65,0,1.93,2.07,0xffedcb);
      for(let i=0;i<24;i++){
        const t=i*Math.PI/12;
        P.rect(2.29*Math.cos(t),1.65,2.29*Math.sin(t),i%2?.14:.29,i%2?.29:.14,[0xffefc4,0xfec649,0x83f0c9][i%3]);
      }
    },
    bbfort(g,a,P){
      P.ring(0,0,0,2.04,2.12,0xffefc5,.75);
      for(const s of [-1,1]){
        P.ring(s*7.7,0,0,.72,.92,s<0?0xf86b49:0x58b3ff);
        for(let z=-5;z<=5;z++)P.rect(s*6,0,z,.08,.55,0xffefc5,.62);
      }
    },
    bbrink(g, a, P) {
      const red = 0xd2524a, blue = 0x3e78c8; P.rect(0, 0, 0, .16, 10.6, red); P.ring(0, 0, 0, 1.72, 1.86, blue); P.ring(0, 0, 0, 0, .17, blue);
      for (const s of [-1, 1]) { P.rect(s * 3.3, 0, 0, .2, 10.6, blue); P.rect(s * 8.28, 0, 0, .09, 9.6, red); P.ring(s * 8.28, 0, 0, 0, 1.75, s < 0 ? 0xf3b3a6 : 0xa9cbf2, .8, s < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI); P.ring(s * 8.28, 0, 0, 1.72, 1.8, red, 1, s < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI); for (const q of [-1, 1]) { P.ring(s * 5.7, 0, q * 3, .92, 1.02, red); P.ring(s * 5.7, 0, q * 3, 0, .13, red); } }
      const r = X.rng(4); for (let i = 0; i < 34; i++) { const k = 1.2 + r() * 2.6; P.ring((r() - .5) * 15, 0, (r() - .5) * 6, k, k + .025, 0xffffff, .55, r() * 6, .4 + r() * .7); }   // skate marks
    },
    bbquilt(g,a,P) {
      for(const side of [-1,1]){
        P.rect(side*10.8,0,0,2.36,10.6,side<0?0xae3526:0x293c87);
        P.rect(side*9.6,0,0,.14,10.6,0xfff6cc);
      }
      for(let i=-4;i<=4;i++) P.rect(i*1.92,0,0,i?.042:.15,10.6,0xfffcd2,i?.53:1);
    },
    bbtable(g, a, P) {
      P.ring(0, 0, 0, 2.4, 2.5, 0xf2d7a8, .8); P.ring(0, 0, 0, 4.9, 5, 0xf2d7a8, .5); P.ring(3.9, 0, 4.6, .55, .7, 0x6b3a22, .55); P.ring(-6.6, 0, -4, .6, .72, 0x6b3a22, .5);
      const c = new Clay(), pot = 0x6fa8a0;   // a tea set, out of reach behind the table
      c.ball(2.1, pot, 0, 0, 0, 1, .85, 1).tube(.75, .95, .3, 0xf3e6cf, 0, 1.75, 0).ball(.3, 0xe58d62, 0, 2.1, 0).ring(1.1, .22, pot, 2.4, .1, 0).add(new T.CylinderGeometry(.22, .5, 2.2, 10), pot, -2.4, .5, 0, 0, 0, .75);
      for (const [x, z] of [[6, .6], [-6.4, -.4]]) c.tube(1.3, .8, 1.6, 0xf3e6cf, x, -.6, z).tube(1.16, 1.16, .05, 0x8a5030, x, .2, z).ring(.5, .13, 0xf3e6cf, x + 1.45, -.5, z);
      const m = c.mesh(); m.position.set(0, -1.4, -9.8); g.add(m);
    },
    bbloop(g, a, P) {
      const stripe=g.userData.racePaint=new T.Group();
      g.add(stripe);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) stripe.add(P.rect(-.2 + i * .36, 0, 3.75 + j * .36, .36, .36, (i + j) % 2 ? 0x2a2227 : 0xfff3df));
    },
    bbfrost(g, a, P) {
      // Leave the lethal opening visibly below the track, even at a shallow viewing angle.
      for(const [x,z] of [[-3,-1.2],[.35,-.85],[3.1,-1.35]]){
        for(const radius of [.45,.78])P.ring(x,LAND.frost.y,z,radius-.04,radius,0x77b4ca,.43,x,4.1);
      }
      const r=X.rng(91);
      for(const side of [-1,1])for(let i=0;i<12;i++){
        const radius=.32+r()*.89;
        P.ring((r()-.5)*16,0,side*(4+r()*.8),radius-.021,radius,0xb4ecff,.27,r()*6,.75+r()*1.8);
      }
      const stripe=g.userData.racePaint=new T.Group();
      g.add(stripe);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 11; j++) stripe.add(P.rect(-.2 + i * .36, 0, 2.55 + j * .36, .36, .36, (i + j) % 2 ? 0x2c4a63 : 0xffffff));
      stripe.add(P.arrow(1,0,4.1,.48,0,0x494198,.78));
    },
    bbcross(g, a, P) { P.ring(0, .7, 0, 1.05, 1.2, 0xffe3b0, .85); },
    bbswitch(g, a, P) { const p = a.path; for (let i = 0; i < p.length - 1; i++) { const [x, z, y] = p[i], [u, w, v] = p[i + 1], L = Math.hypot(u - x, w - z); if (Math.abs(y - v) > .2) continue; for (let k = 1.6; k < L - 1; k += 2.4) P.arrow(x + (u - x) * k / L, y, z + (w - z) * k / L, .3, Math.atan2(-(w - z), u - x), 0xfff0c8, .5); } const c = new Clay(); c.box(.3, 1.9, .3, 0x4a86c5, 10.85, .95, 3.7).box(.3, 1.9, .3, 0x4a86c5, 10.85, .95, 6.1).box(.34, .36, 2.9, 0xf0c04f, 10.85, 1.95, 4.9); g.add(c.mesh()); },
  };
  // All scenery is below or outside the playable ledges. Batch the clay
  // pieces by shape so the tree line and cliff faces cost two draws.
  function landscape(g,a,r,own){
    const blocks=new Blocks(), lumps=[], tips=[];
    const lump=(x,y,z,w,h,d,c)=>lumps.push([x,y,z,w,h,d,c]);
    const board=(x,y,z,w,h,d,c)=>blocks.add('wood',c,[x,y,z],[w/2,h/2,d/2],STRAIGHT,r);
    const snow=a.scene==='frost', stadium=a.scene==='rink'||a.scene==='quilt';
    if(stadium){
      const width=a.scene==='rink'?11:12.3, depth=a.scene==='rink'?6:5.7;
      const pine=a.scene==='rink'?0xffda9f:0xe3a154;
      for(const side of [-1,1]){
        for(let j=0;j<4;j++){
          const y=-.7+j*1.05;
          for(let i=-5;i<=5;i++){
            const x=(i+(j%2)*.47)*3.65;
            board(x,side===1?y-2.25:y,side*(depth+1+j*.23),3.64,1.04,2,tone2(pine,.79+.27*r()));
          }
          for(let i=-2;i<=2;i++)board(side*(width+1+j*.23),y-.5,i*3.16,2,1.04,3.15,tone2(pine,.84+.24*r()));
        }
      }
    }
    if(a.scene==='timber'){
      // Freestanding sawn pillars disappear into the fog below the track.
      for(let i=0;i<25;i++){
        const x=(i%13-6)*3.1+r(),z=-11.5-r()*5-(i>=13?4:0);
        const h=4.7+r()*5.3,w=.76+r()*.95;
        board(x,-9+h/2,z,w,h,w,tone2(0x927961,.62+r()*.55));
        if(i%2===0)board(x,-9+h-.51,z,w+.1,.19,w+.1,0x423542);
        if(i%3===0)board(x,-8.6+h,z,3.35,.8,1.81,0xc2a383);
      }
      for(const side of [-1,1])for(let i=0;i<6;i++){
        const h=4.2+r()*3.5;
        board(side*(13+r()*3),-9+h/2,i*3-8,1.56,h,1.67,0x9a7856);
      }
    }
    if(a.scene==='mist'){
      // Tapered islands with compressed seams of green clay.
      for(const side of [-1,1]){
        for(let j=0;j<10;j++){
          const w=4.28-j*.27+.15*Math.sin(j*2+side);
          lump(side*6.55,-2.62-j*.62,1.1,w,1.1,w*1.19,tone2(0x385044,1-j*.073));
        }
        for(let j=0;j<3;j++) for(let i=0;i<11;i++){
          const x=side*(2.82+i*.71);
          lump(x,-.48-j*.79,6.43,.51+r()*.2,.49,.26+r()*.19,tone2(0x647532,1-j*.17+r()*.29));
        }
        for(let i=0;i<10;i++)lump(side*(4.55+i*.61),2.04,-6.49,.44,.19+r()*.24,.25,0x969342);
      }
      for(let j=0;j<3;j++)for(let i=-6;i<=6;i++)
        lump(i*4,-7.7+j*.35,-12-j*5,6.2,1+r()*2.1,4.3,[0x90803b,0xb69a47,0xd8ad4b][j]);
    }
    if(a.scene==='yard'){
      // Flattened sheets of marbled clay under the trestles.
      for(let i=0;i<48;i++){
        const x=r()*28-14,z=r()*18-9;
        lump(x,-6.62+r()*.23,z,1+r()*2.3,.24+r()*.22,.65+r()*1.66,
          [0x745236,0x946d48,0xa88663,0x593c29][i%4]);
      }
    }
    // A second, cool ridge below the far edge leaves the playable silhouette intact.
    if(!stadium)for(let i=-10;i<=10;i++){
      const h=2.5+1.45*Math.sin(i*1.83)+.42*Math.cos(i*4);
      lump(i*2.9,-6.5,-16-Math.cos(i)*2,3.5,h,3.6,snow?0x8398b1:a.scene==='mist'?0x396977:0x493847);
    }
    if(snow || a.scene==='yard'){
      // A bank of soft, irregular stones and hand-pinched trees.
      for(let i=0;i<65;i++){
        const x=(r()-.5)*43,z=(snow?-11:-8)-r()*6,k=.57+r()*1.29;
        lump(x,snow?-1.1:-5.2,z,k,k*(snow?.69:1.45),k,snow?0xabbdda:0x695038);
      }
      if(snow){
        for(let i=0;i<50;i++){
          const side=i%2?1:-1;
          lump(side*(13.4+r()*.55),-1.28,-7+i*.32,1.23+r()*.4,1.15+r()*.46,1.5,0xa5b4d1);
          lump(-13+i*.52,-1.21,side*((side<0?11:9.3)+r()*.5),1.45,1+r()*.64,1.68,0x9fb6cf);
        }
      }
      for(let i=0;i<(snow?34:18);i++){
        const x=(i%17-8)*2+r(), z=-10.2-(i>=17?3:0)-r()*1.5;
        const k=.75+r()*.68,y=snow?-.35:-4.7;
        for(let j=0;j<3;j++){
          const w=k*(1.02-j*.19),h=k*(1-j*.13);
          const cy=y+k*(.64+j*.85);
          tips.push([x,cy,z,w,h,w,tone2(snow?0x164731:0x123822,.67+r()*.62)]);
          if(snow)tips.push([x,cy+.34*k,z,w*.75,h*.78,w*.74,0xe2ebff]);
        }
      }
    }
    const crowdStart=lumps.length;
    // Miniatures beyond the back rail. Keep the near edge clear at the playing angle.
    const lights=[];
    if(stadium){
      // Two banks of clay spectators with knitted team caps and pom-poms.
      for(let row=0;row<2;row++)for(let i=-15;i<=15;i++){
        if(Math.abs(i)<2 || r()<.13)continue;
        const x=i*.93+row*.39,z=-(a.scene==='rink'?6:5.7)-1.35-row*.87;
        const y=3.64+row*.23+r()*.12,team=x<0?0xab3a35:0x345fa1;
        lump(x,y-.34,z,.41,.48,.38,team);
        lump(x,y,z,.34,.32,.32,[0xbf8366,0xeebd83,0x86513f][Math.floor(r()*3)]);
        lump(x,y+.19,z,.38,.22,.37,team);
        lump(x,y+.43,z,.11,.12,.11,0xffe5b5);
        for(const side of [-1,1])lump(x+side*.12,y+.01,z+.3,.035,.06,.04,0x231825);
      }
      for(let i=-12;i<=12;i++)lights.push([i,2.64,a.scene==='rink'?-5.83:-5.53]);
    }else if(a.scene==='table'){
      // Oversized sandwich biscuits sitting on the cloth below the table.
      for(let i=0;i<21;i++){
        const x=i<11?(i-5)*2.6:(i%2?1:-1)*(11+r()*3),z=i<11?-11-r()*3:i*1.42-22;
        const c=[0xb46a55,0xd0a365,0x744135,0x849c63][i%4];
        for(let j=-1;j<=1;j++)lump(x,-4.55+j*.25,z,1.15,j?.3:.24,1.15,j?c:0xffdfb2);
      }
    }else if(a.scene==='mist'){
      for(let i=0;i<19;i++){
        const x=(i-9)*1.66,z=-10-r()*4,y=-5+r()*4;
        board(x,y,z,.09,1.7,.09,0x583421);
        lump(x,y+.87,z,.32,.46,.32,0xd45222);
        for(const dy of [.47,1.27])board(x,y+dy,z,.5,.1,.5,0x452b23);
        lights.push([x,y+.96,z+.32]);
      }
    }else{
      // Tiered timber cabins with lit panes and deep eaves between the pines.
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const x=side*(3.4+i*4.8),z=-12.2-r()*2,y=(snow?-2.6:-5.4)+r()*1.4;
        for(let j=0;j<5;j++)board(x,y+j*.42,z,3.35,.43,2.45,j%2?0x78462f:0x653c2e);
        for(let j=0;j<4;j++)board(x,y+2+j*.32,z,4-j*.78,.36,3,snow?0xcddcf0:0x483134);
        board(x+.92,y+2.73,z-.3,.46,1.63,.5,0x643128);
        for(const dx of [-.88,.88]){
          board(x+dx,y+1.08,z+1.24,.91,.9,.14,0x301c19);
          for(const sx of [-.18,.18])for(const sy of [-.17,.17])
            lights.push([x+dx+sx,y+1.08+sy,z+1.35]);
        }
      }
    }
    if(lights.length){
      g.userData.bulbs=lights;
      const mat=new T.MeshBasicMaterial({color:stadium?0xffefc2:0xffb552});
      const bulbs=new T.InstancedMesh(new T.BoxGeometry(.26,.26,.12),mat,lights.length);
      const m=new T.Matrix4();
      lights.forEach(([x,y,z],i)=>bulbs.setMatrixAt(i,m.makeTranslation(x,y,z)));
      own.push(mat);g.add(bulbs);
    }
    function batch(parts,cone){
      if(!parts.length)return;
      const geo=new T.SphereGeometry(1,9,6), p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const k=(cone?(.83-y*.59):1)*(1+.089*Math.sin(x*6+z*4)*Math.cos(5*y+x));
        p.setXYZ(i,x*k,y,z*k);
      }
      geo.computeVertexNormals();
      press(geo,.43);
      const mat=shaded(new T.MeshPhongMaterial({map:grain(false),bumpMap:grain(false),bumpScale:.047,specular:0x292018,shininess:8})), mesh=new T.InstancedMesh(geo,mat,parts.length), obj=new T.Object3D();
      own.push(mat);
      parts.forEach(([x,y,z,w,h,d,c],i)=>{
        obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(0,r()*.36,(r()-.5)*.18);
        obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,col.set(c));
      });
      if(stadium && !cone){
        const original=mesh.instanceMatrix.array.slice();
        let active=false;
        g.userData.cheer=(now,energy)=>{
          if(!active&&!energy)return;
          active=energy>0;
          const data=mesh.instanceMatrix.array;
          for(let i=crowdStart;i<parts.length;i++){
            const j=16*i+13;
            data[j]=original[j]+Math.min(1,energy*2)*.46*Math.abs(Math.sin(now*8+original[j-1]*.36));
          }
          mesh.instanceMatrix.needsUpdate=true;
        };
      }
      mesh.receiveShadow=true;g.add(mesh);
    }
    batch(lumps,false);batch(tips,true);
    for(const mesh of blocks.meshes(own))g.add(mesh);

    // Soft baked footprints anchor the platforms even without GPU shadows.
    if(!stadium && !snow){
      const count=128, pixels=new Uint8Array(count*count*4);
      const solids=a.solids.filter(s=>!s.hide && !s.wall);
      for(let j=0;j<count;j++)for(let i=0;i<count;i++){
        const x=(i/count-.5)*38,z=(j/count-.5)*38;
        let d=99;
        for(const s of solids){
          const dx=Math.max(0,s.lo[0]-x,x-s.hi[0]),dz=Math.max(0,s.lo[2]-z,z-s.hi[2]);
          d=Math.min(d,dx*dx+dz*dz);
        }
        pixels[(j*count+i)*4+3]=(a.scene==='mist'?83:185)*Math.exp(-d*.31);
      }
      const map=new T.DataTexture(pixels,count,count,T.RGBAFormat);
      map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
      const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
      const shadow=new T.Mesh(new T.PlaneGeometry(38,38).rotateX(-Math.PI/2),mat);
      shadow.position.y=LAND[a.scene].y-(a.scene==='yard'?.48:1.06);
      map.repeat.y=-1;map.offset.y=1;
      own.push(mat,map);g.add(shadow);
    }
    // A soft photographic falloff tied to the viewport, below HUD text.
    const edge=new T.ShaderMaterial({
      depthWrite:false,depthTest:false,transparent:true,
      uniforms:{strength:{value:stadium?.34:snow?.43:a.scene==='mist'?.29:a.scene==='timber'?.51:.68}},
      vertexShader:'varying vec2 xy; void main(){xy=position.xy;gl_Position=vec4(xy,0.,1.);}',
      fragmentShader:'varying vec2 xy;uniform float strength;void main(){float d=dot(xy,xy);gl_FragColor=vec4(.035,.016,.012,strength*smoothstep(.35,1.75,d));}'
    });
    own.push(edge);
    const veil=new T.Mesh(new T.PlaneGeometry(2,2),edge);
    veil.frustumCulled=false;veil.renderOrder=999;g.add(veil);
  }

  // Tiny mechanical and wind-driven details outside the collision deck.
  function scenery(g,a,own){
    const moves=[],r=X.rng(a.key.charCodeAt(2)*41+a.key.length);
    function prop(clay,x,y,z,animate){
      const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:12});
      own.push(mat);
      const mesh=clay.mesh(mat);mesh.position.set(x,y,z);g.add(mesh);
      moves.push((t,k)=>animate(mesh,t,k));return mesh;
    }
    if(a.key==='bbswitch'){
      const train=new Clay();
      for(let i=0;i<3;i++){
        const x=i*2.65;
        train.box(2.4,1.25,1,i===0?0xc34123:0x226c74,x,0,0).box(2.52,.18,1.16,0x432838,x,.7,0);
        for(const side of [-1,1])train.box(.6,.56,.1,0xffdd79,x+side*.52,.1,.53).ball(.32,0x372938,x+.76*side,-.61,.4);
      }
      train.tube(.26,.18,.75,0x382c40,-.7,1,0);
      prop(train,0,1,-10,(o,t,k)=>{o.position.x=21-t*3%48;o.rotation.z=k*.035;});
      prop(new Clay().box(44,.25,1.5,0x624538,0,0,0),0,0,-10,()=>{});
    }else if(a.key==='bbcross'||a.key==='bbtrestle'){
      const crane=new Clay().box(.36,7,.4,0xca7a30,0,-3,0).box(5,.36,.5,0xf9b743,1,0,0);
      for(let i=0;i<6;i++)crane.box(.13,1,.18,0x93542d,i*.75-1,-.5,0,0,0,i%2?.82:-.82);
      prop(crane,-8,3,-10,()=>{});
      prop(new Clay().tube(.04,.04,2,0x30232c,0,-1,0).box(1.3,1.1,1,0x884d2b,0,-2.45,0)
        .box(.18,1.14,1.04,0xfed166,0,-2.45,0),-5,3,-10,(o,t,k)=>o.rotation.z=.12*Math.sin(t)+k*.3);
    }else if(a.key==='bbtable'||a.key==='bbsundae'||a.key==='bbloop'||a.key==='bbisles'){
      for(let i=0;i<5;i++){
        const x=(i-2)*4,clay=new Clay();
        if(a.key==='bbtable')clay.tube(.71,.46,1.13,0xffecce,0,0,0).ring(.36,.105,0xffecce,.72,0,0).tube(.63,.63,.06,0x64301d,0,.57,0);
        if(a.key==='bbsundae')clay.ball(.62,0xd12543,0,0,0).tube(.05,.07,.88,0x4d7935,.17,.82,0,0,0,-.38);
        if(a.key==='bbisles')clay.ball(.46,0xff9a31,0,0,0,1,1.36,1).tube(.3,.3,.14,0x522630,0,.57,0).tube(.3,.3,.14,0x522630,0,-.57,0);
        if(a.key==='bbloop')clay.box(.1,2,.1,0x543322,0,-1,0).box(1.5,.86,.18,0xe35e21,0,0,0)
          .box(.52,.14,.21,0xffedaa,.05,.14,0,0,0,-.55).box(.52,.14,.21,0xffedaa,.05,-.14,0,0,0,.55);
        const y=a.key==='bbloop'?1.4:-.4;
        prop(clay,x,y,-9.5,(o,t,k)=>{
          o.rotation.z=.055*Math.sin(t+i)+.32*k*Math.cos(i+t*21);
          if(a.key==='bbisles')o.position.y=y+.54*Math.sin(t+i);
          if(a.key==='bbsundae')o.position.y=y+Math.abs(Math.sin(t*3+i))*(.28+k);
        });
      }
    }else if(a.key==='bbfort'||a.key==='bbyard'){
      for(let i=0;i<4;i++){
        const b=new Clay();
        for(let j=0;j<7;j++)b.ball(.17,a.key==='bbfort'?0x995331:j%2?0xd9ac37:0x7eac41,r()*5,2+r()*3,0,.74,a.key==='bbfort'?1.6:.33,1);
        prop(b,-11+i*5,0,-9.5,(o,t,k)=>{o.position.y=-((t*.64+i*2)%7);o.rotation.z=.13*Math.sin(t+i)+k*.18;});
      }
    }
    // Fragile clay ornaments hang behind the far lip, clear of the playable surface.
    const ornaments=[];
    if(!['rink','quilt'].includes(a.scene)){
      for(const x of [-6,0,6]){
        const z=a.view[4]-.34;
        const ornament=prop(new Clay().ball(.26,0xf4b338,0,0,0,1,.92,1)
          .tube(.14,.14,.12,0x6e4023,0,.25,0).ball(.066,0xfff0b4,.1,.09,.2),
          x,1.55,z,(o,t,k)=>o.rotation.z=.13*Math.sin(t*2+x)+k*.35);
        ornaments.push(ornament);
      }
    }
    g.userData.breakNear=(p,burst)=>{
      for(const o of ornaments){
        const {x,y,z}=o.position;
        if(!o.visible||Math.hypot(x-p[0],y-p[1],z-p[2])>3.6)continue;
        o.visible=false;
        burst([x,y,z],[0xffda62,0xcd6e21,0xffedb5],9,3,.11,.65,2);
      }
    };
    g.userData.restoreProps=()=>{for(const o of ornaments)o.visible=true;};
    g.userData.react=(t,roar,shock,reduce)=>{
      g.userData.cheer?.(t,roar);
      for(const move of moves)move(reduce?0:t,shock);
    };
  }

  V.stage = function (a) {
    const g = new T.Group(), own = g.userData.own = [], r = X.rng(a.key.length * 977 + a.key.charCodeAt(2) * 31 + a.key.charCodeAt(3)), B = new Blocks();
    own.push(V.bake(a, LM.MAPS[a.key]?.().theme?.sun?.[2] || [-9, 22, 12]));
    for (const s of a.solids) if (!s.hide && s.k !== 'net') B.solid(s, r, s.k==='wood'||s.k==='trim' ? 3.1 : 99);
    const more = (SCENE[a.key] || (() => { }))(g, a, painter(g, own));
    for (const b of [B, more]) if (b) for (const m of b.meshes(own)) g.add(m);
    if (a.goals) for (const [x1, x2, z1, z2, t] of a.goals) g.add(V.net(x1, x2, z1, z2, TEAM[t], own));
    scenery(g,a,own);
    // Broad softbox over the centre, with a cooler grazing light from behind.
    const cold=a.scene==='rink'||a.scene==='frost';
    const pool=new T.PointLight(cold?0xd5e4ff:0xffe4ac,.85,24,1.7);
    pool.position.set(-2,10,1);g.add(pool);
    const fuse=g.userData.fuseLight=new T.PointLight(0xff822a,0,3.7,1.75);
    fuse.visible=!!E.high;g.add(fuse);
    const rim=new T.DirectionalLight(cold?0xaedbff:a.scene==='mist'?0xffcf76:0xffcf94,.44);
    rim.position.set(5,4,-9);g.add(rim);
    g.userData.drift = around(g, a, r, own);
    landscape(g,a,r,own);
    return g;
  };
  V.net = function (x1, x2, z1, z2, color, own) {
    const g = new T.Group(), c = new Clay(), mouth = x1 < 0 ? x2 : x1, back = x1 < 0 ? x1 : x2, h = 1.35, t = .07; z1 -= .08; z2 += .08;
    for (const z of [z1, z2]) c.tube(t, t, h, color, mouth, h / 2, z).tube(.045, .045, h * .8, color, back, h * .4, z).box(Math.hypot(back - mouth, h * .2), .08, .08, color, (mouth + back) / 2, h * .9, z, 0, 0, Math.atan2(h * .2, mouth - back) + (mouth < back ? Math.PI : 0));
    for (const z of [z1, z2]) {
      c.ball(.101,color,mouth,h,z).tube(.094,.126,.16,0x302735,mouth,.08,z);
      for (const y of [.25,1.14]) c.tube(.077,.077,.085,0xffefca,mouth,y,z);
    }
    c.box(.13, .13, z2 - z1 + .13, color, mouth, h, (z1 + z2) / 2).box(.08, .08, z2 - z1, color, back, h * .8, (z1 + z2) / 2); g.add(c.mesh());
    const p = [], line = (a, b) => p.push(...a, ...b), n = 11; for (let i = 0; i <= n; i++) { const z = z1 + (z2 - z1) * i / n; line([mouth, h, z], [back, h * .8, z]); line([back, h * .8, z], [back, 0, z]); } for (let i = 1; i < 5; i++) { const y = h * .8 * i / 5, x = mouth + (back - mouth) * i / 5; line([back, y, z1], [back, y, z2]); line([x, h - h * .2 * i / 5, z1], [x, h - h * .2 * i / 5, z2]); for (const z of [z1, z2]) { line([mouth, y, z], [back, y, z]); line([x, 0, z], [x, h - h * .2 * i / 5, z]); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const m = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 }); own.push(m); g.add(new T.LineSegments(geo, m)); return g;
  };
  V.dispose = function (g) { if (g.userData.own?.includes(SHADE.bbShade.value)) SHADE.bbShade.value = blank; g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); for (const m of g.userData.own || []) m.dispose(); };

  // ---------- small things ----------
  // Geometry is built once per kind and shared. Only the glowing tip is a separate mesh.
  const cache = {}, shared = (k, f) => cache[k] || (cache[k] = f()), copy = (k, f) => { const m = shared(k, f), n = new T.Mesh(m.geometry, m.material); n.castShadow = true; return n; };
  const lampOn=new T.MeshBasicMaterial({color:0xfff3a6}),lampRed=new T.MeshBasicMaterial({color:0xff3629}),lampOff=new T.MeshBasicMaterial({color:0x63131e});
  V.lamps={lampOn,lampRed,lampOff,lampAmber:new T.MeshBasicMaterial({color:0xff8c1c})};
  const enamel=new T.MeshPhongMaterial({vertexColors:true,shininess:44,specular:0xe7dde0});
  V.bomb=function(type){
    const g=new T.Group(),mine=type==='mine',impact=type==='impact';
    if(type==='tnt'){
      const box=V.box('tnt');box.scale.setScalar(1.24);g.add(box);
      g.add(copy('crateRails',()=>{
        const c=new Clay();
        for(const i of [-1,1]) for(const j of [-1,1]){
          c.box(.07,.834,.07,0x926039,.38*i,0,.38*j);
          c.box(.84,.064,.068,0xbb854a,0,.38*i,.38*j);
          c.box(.068,.064,.84,0xb48048,.38*j,.38*i,0);
        }
        return knead(c.mesh(putty),.009);
      }));
      g.scale.setScalar((X.BOMB_R.tnt||.41)/.41);   // the crate is 0.82 across; match its collision size
      return g;
    }
    g.add(copy('wick'+type,()=>{
      const c=new Clay();
      if(mine){
        c.tube(.234,.321,.112,0x225739,0,-.012,0).tube(.292,.267,.037,0xb8934a,0,-.077,0)
          .ring(.195,.042,0x184735,0,.052,0,Math.PI/2);
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2;
          c.box(.14,.08,.121,0x27805c,.279*Math.cos(a),-.037,.279*Math.sin(a),0,-a,.22);
        }
      }else{
        const sticky=type==='sticky',ice=type==='ice';
        c.ball(.305,sticky?0x91d11a:ice?0x4136df:impact?0x58525c:0x2b231e,0,0,0);
        if(impact){
          for(let i=0;i<8;i++){
            const a=i*Math.PI/4, tilt=i%2?.77:2.37;
            for(const [radius,r,len,color] of [[.323,.074,.117,0x6b2321],[.389,.103,.052,0xaf181e],[.422,.046,.018,0xff4933]]){
              const w=radius*Math.sin(tilt);
              c.add(new T.CylinderGeometry(r,r,len,6),color,w*Math.cos(a),radius*Math.cos(tilt),w*Math.sin(a),0,-a,-tilt);
            }
          }
        }else{
          c.tube(.068,.09,.089,sticky?0x434832:0xb77737,0,.31,0);
          if(ice)for(let j=0;j<9;j++){
            const a=j*6.283/9;
            c.add(new T.ConeGeometry(.056,.29+.07*Math.sin(j),6),0xd1faff,.219*Math.cos(a),.166,.219*Math.sin(a),0,-a,2.51);
          }
          if(sticky)for(let j=0;j<12;j++){
            const y=1-(j+.5)/6,r=.243*Math.sqrt(1-y*y);
            c.ball(.103,j%2?0xb2ec25:0x80b529,r*Math.sin(j*2.4),.245*y,r*Math.cos(j*2.4));
          }
        }
      }
      return knead(c.mesh(enamel),type==='sticky'?.11:.016);
    }));
    const lamp=new T.Mesh(shared(mine?'sensor':'wickSpark',()=>mine?new T.SphereGeometry(.18,16,8).scale(1,.28,1):new T.OctahedronGeometry(.057)),lampOn);
    lamp.position.set(mine||impact?0:.127,mine?.064:impact?.302:.619,0);
    if(!mine && !impact){
      const wick=copy('cord',()=>{
        const cord=new Clay();
        for(let i=0;i<6;i++)cord.tube(.024,.024,.061,i%2?0x926443:0xeac182,.005*i*i,.017+i*.045,0,0,0,-.18*i);
        return cord.mesh(enamel);
      });
      wick.position.y=.34;
      g.add(wick);g.userData.wick=wick;
    }
    g.add(lamp);g.userData.lamp=lamp;
    // The ball models are drawn 0.305 across the middle; grow them to the collision ball (BombSquad's 0.3 sphere).
    if(!mine)g.scale.setScalar((X.BOMB_R.ball||.305)/.305);
    return g;
  };
  // powerup cubes: a chunky block with a picture on every side
  const BOX = V.BOX = { triple: ['Triple bombs', 0xf0a53c], ice: ['Ice bombs', 0x5cc3ea], gloves: ['Boxing gloves', 0xe2503f], impact: ['Trigger bombs', 0xf4d143], sticky: ['Sticky bombs', 0x69bb4d], mine: ['Land mines', 0x6f7f69], shield: ['Shield', 0x5583e8], med: ['Med pack', 0xf6f1e6], curse: ['Curse!', 0x8a4fd0] };
  function icon(k){
    const c=document.createElement('canvas');c.width=c.height=128;
    const q=c.getContext('2d'),map=new T.CanvasTexture(c);
    q.fillStyle='#'+(BOX[k]?.[1]||0xbb9151).toString(16).padStart(6,'0');q.fillRect(0,0,128,128);
    const img=document.createElement('img');
    img.onload=()=>{q.drawImage(img,0,0,128,128);map.needsUpdate=true;};
    img.src=X.art[k];
    return map;
  }
  function softCube(){
    const g=new T.BoxGeometry(.66,.66,.66,5,5,5),p=g.attributes.position,n=g.attributes.normal;
    const v=new T.Vector3(),h=new T.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i); h.copy(v).clampScalar(-.234,.234);
      v.sub(h).normalize(); n.setXYZ(i,v.x,v.y,v.z);
      h.addScaledVector(v,.096); p.setXYZ(i,h.x,h.y,h.z);
    }
    return g;
  }
  V.box = k => { const m = shared('box' + k, () => new T.Mesh(softCube(), new T.MeshPhongMaterial({map:icon(k),shininess:18,emissive:k==="tnt"?0:0x222222}))), n = new T.Mesh(m.geometry, m.material); n.castShadow = true; return n; };
  V.thing = function (kind, team) {
    const g = new T.Group();
    if(kind==='parcel')g.add(copy('parcel',()=>new Clay().box(.56,.52,.56,0xe55329,0,0,0)
      .box(.12,.54,.58,0xffdc49,0,0,0).box(.58,.54,.12,0xffdc49,0,0,0)
      .ball(.105,0xffec85,0,.31,0).mesh(putty)));
    else if (kind === 'puck') g.add(copy('puck', () => knead(new Clay().tube(.4, .4, .2, 0x1f1b26, 0, 0, 0).tube(.34,.34,.03,0x4a4456,0,.1,0).ring(.266,.02,0xe6bc67,0,.12,0,Math.PI/2).tube(.1,.1,.025,0xfff3db,0,.119,0).mesh(putty),.004)));
    else if (kind === 'ball') g.add(copy('ball', () => { const c = new Clay(); c.ball(.36, 0x883c20, 0, 0, 0, 1.35, .86, .86).box(.36, .03, .05, 0xfff3df, 0, .31, 0); for (const x of [-.16,-.08,0,.08,.16]) c.box(.03, .035, .15, 0xfff3df, x, .315, 0); for (const x of [-.3, .3]) c.ring(.245, .02, 0xfff3df, x, 0, 0, 0, Math.PI / 2, 0); return knead(c.mesh(putty),.012); }));
    else {
      g.add(copy('pole', () => new Clay().tube(.045, .045, 1.7, 0xf0d3a0, 0, .55, 0).ball(.102,0xffc952,0,1.43,0).tube(.08,.08,.14,0x654128,0,1.31,0).tube(.24, .3, .1, 0x7d4f34, 0, -.33, 0).mesh())); const geo = shared('cloth', () => { const q = new T.PlaneGeometry(.95, .6, 6, 1), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .475; p.setXYZ(i, u, p.getY(i) * (1 - u * .25), Math.sin(u * 9) * .112 * (u + .2)); } q.computeVertexNormals(); return q; });
      const cloth = new T.Mesh(geo, new T.MeshLambertMaterial({ color: TEAM[team] || TEAM[''], side: T.DoubleSide })); cloth.position.set(.03, 1.06, 0); cloth.castShadow = true; g.add(cloth); g.userData.cloth = cloth;
    }
    return g;
  };
  const cube = new T.MeshPhongMaterial({ color: 0x9fe2ff, transparent: true, opacity: .5, shininess: 60, depthWrite: false }), bubble = new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{charge:{value:1},flash:{value:0}},
    vertexShader:`
      varying vec3 n,eye;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=-pos.xyz;
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      uniform float charge,flash;
      varying vec3 n,eye;
      void main(){
        vec3 normal=normalize(n);
        float rim=pow(1.-max(0.,dot(normal,normalize(eye))),2.);
        float glint=pow(max(0.,dot(normal,normalize(vec3(-.48,.68,.55)))),32.);
        vec3 tint=mix(vec3(.92,.82,1.),vec3(.43,.06,1.),charge);
        tint=mix(tint,vec3(1.,.85,1.),min(1.,rim*.55+glint+flash*.7));
        float alpha=(.29+rim*.75+glint*.46)*sqrt(charge)+flash*.36;
        gl_FragColor=vec4(tint,min(.94,alpha));
      }`
  }), hex = new T.MeshBasicMaterial({ color: 0xa45cff, transparent: true, opacity: .35, depthWrite: false, blending: T.AdditiveBlending });
  // One runner: a big-headed figure with a team ring, and the props for whatever state they are in.
  V.heroes=X.FIGHTERS;
  // Project into each joint's own coordinates so pressed ridges travel
  // with the limb. Use relief rather than a painted highlight.
  const putty=new T.MeshPhongMaterial({vertexColors:true,shininess:10,specular:0x473733,
    map:grain(false),bumpMap:grain(false),bumpScale:.032});
  // Soft light through the thin edges of the clay. Operate on the perturbed
  // view-space normals so the thumb ridges interrupt the rim as the pose changes.
  function clayFinish(shader){
    // Without the finishing pass (Faster and phones) the depth edges go unlinked, so ink the silhouette here:
    // darken where the smooth surface turns away from the camera.
    (shader.uniforms ||= {}).bbFinish=SHADE.bbFinish;
    shader.fragmentShader='uniform float bbFinish;\n'+shader.fragmentShader.replace('#include <envmap_fragment>',`
      #include <envmap_fragment>
      // Cooler hard glints on silver trim, broad diffuse shading on fabric.
      float silver=smoothstep(.38,.68,diffuseColor.b)*smoothstep(.01,.095,diffuseColor.b-diffuseColor.r);
      outgoingLight+=silver*vec3(.23,.32,.41)*pow(max(0.,dot(normal,normalize(vec3(-.45,.6,.7)))),12.);
      float bbTurn = 1.0 - abs(dot(normalize(vNormal),normalize(vViewPosition)));
      outgoingLight *= 1.0 - bbFinish*.62*smoothstep(.74,.95,bbTurn);
      float grazing = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
      float edge = grazing*grazing*(0.55+0.45*normal.y);
      vec3 bounce = mix(vec3(0.47,0.61,0.89),vec3(1.0,0.72,0.43),normal.x*.5+.5);
      outgoingLight += edge * bounce * (.06+.31*diffuseColor.rgb);
      outgoingLight = mix(outgoingLight,vec3(.048,.029,.069),(.78-.31*bbFinish)*smoothstep(.52,.91,grazing));
      // Compress hot spots without flattening the actor's injury or spawn glow.
      vec3 hot = max(outgoingLight - totalEmissiveRadiance - .65, vec3(0.0));
      outgoingLight += hot/(1.0+2.4*hot)-hot;
    `);
  }
  function press(geo,scale){
    const {position:p,normal:n}=geo.attributes;
    const uv=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      uv[2*i]=(x+.54*z+.04*Math.sin(9*y))*scale;
      uv[2*i+1]=(y-.61*z+.09*x)*scale;
      const a=Math.sin(13*x+7*z-5*y),b=Math.cos(11*y+9*z+3*x);
      const dent=Math.max(0,a*b)**3;
      const k=1+.027*a*b-.057*dent;
      p.setXYZ(i,x*k,y*(1+.019*b),z*k);
      n.setXYZ(i,n.getX(i)+.116*b,n.getY(i)-.14*dent,n.getZ(i)+.089*a);
    }
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    return geo;
  }
  // Disturb the surface in object space so creases stay put during animation.
  function knead(mesh,amount){
    const {position:p,normal:n,color:c}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const a=Math.sin(27*x+13*z+5*y), b=Math.cos(17*y-11*x+8*z);
      const v=1+amount*(a*b+.32*Math.sin(65*z+36*y));
      p.setXYZ(i,x*v,y*v,z*v);
      const r=.96+.04*b+.035*a+.025*Math.sin(169*x+30*b+140*z);
      if(c)c.setXYZ(i,c.getX(i)*r,c.getY(i)*r,c.getZ(i)*r);
      n.setXYZ(i,n.getX(i)+.074*a,n.getY(i)+.068*b,n.getZ(i)+.061*a*b);
    }
    if(mesh.material===putty)press(mesh.geometry,1.48);
    return mesh;
  }
  function mascot(color,hero,armor){
    const c=new T.Group(),u=c.userData={mv:0,air:0,run:0,ph:0};
    const coat=V.heroes[hero][1],dark=0x252039,cream=0xffecd3,gold=0xffc239;
    function joint(parent,name,x,y,z){
      const o=u[name]=new T.Group();parent.add(o);o.position.set(x,y,z);return o;
    }
    function sculpt(parent,name,make){
      parent.add(copy(name,()=>knead(make(new Clay()).mesh(putty),.019)));
    }
    const body=joint(c,'body',0,0,0), waist=joint(body,'waist',0,.78,0);
    const chest=joint(waist,'torso',0,.29,0), head=joint(waist,'neck',0,.63,0);
    const skin=[0xd9a57d,0xbe815d,0xa39786,0x929bb5,0xb97752,0xa86043,0xf2b88c,0xec6a1b][hero];
    const suit=[0x25232a,0x655958,0x918377,0x434659,0xd5c6ae,0x19888c,0xf5eee3,0x55326b][hero],ink=0x17151b;
    const silver=0xa5acbf, hair=0x433535, sides=[-1,1];
    sculpt(chest,'jacket'+hero+color+armor,b=>{
      b.ball(.345,suit,0,-.035,0,1,1.21,.84).tube(.32,.30,.094,color,0,-.18,0)
       .box(.12,.09,.04,armor?gold:silver,0,-.18,-.304);
      if(hero===5){
        b.tube(.339,.32,.12,0xd8392a,0,.218,0).box(.15,.38,.08,0xdb3825,.18,.088,.325,0,0,.48)
         .box(.045,.34,.04,cream,0,.024,-.288);
        for(const s of sides)b.box(.14,.11,.05,0x115f68,s*.155,.013,-.264);
      }else if(hero===6){
        b.tube(.33,.29,.119,0xd23733,0,.201,0).ball(.079,0xc73126,0,.159,-.292);
        for(const s of sides)for(let i=0;i<3;i++)b.ball(.031,ink,s*.11,.109-i*.101,-.275);
      }else if(hero===7){
        for(let i=-3;i<=3;i++)b.box(.081,.19,.05,i%2?gold:0xd79038,i*.071,.172,-.278+.015*i*i,0,0,-i*.22);
        b.box(.15,.119,.027,0xb34c38,-.155,-.057,-.263,0,0,.23);
      }else if(hero===0||hero===2){
        b.add(new T.ConeGeometry(.17,.43,5),cream,0,.086,-.242,0,0,Math.PI,1,1,.38);
        for(const s of sides)b.box(.094,.384,.051,hero===0?0x454350:0x857864,s*.119,.083,-.271,0,0,-s*.45);
        b.ball(.063,color,0,.214,-.312).tube(.031,.069,.294,color,0,.047,-.311);
      }else if(hero===4){
        b.tube(.327,.39,.32,coat,0,-.256,0).tube(.35,.35,.068,color,0,-.139,0);
      }else for(const s of sides){
        b.ball(.19,hero===1?cream:coat,s*.146,.099,-.17,1,.84,.75);
        b.ball(.188,silver,s*.342,.164,0,1.16,.73,1.13);
        b.box(.084,.27,.061,color,s*.155,.108,-.304,.1,0,-s*.34);
      }
      b.tube(.275,.31,.085,color,0,.254,0);
      // Rolled collar, pressed buttons and the seam down the back.
      b.ring(.278,.028,color,0,.25,0,Math.PI/2);
      for(let i=0;i<3;i++)b.ball(.027,hero===3?0x98ffff:gold,.075,.035-i*.072,-.29,1,1,.58);
      b.ball(.026,coat,0,.024,.282,.64,7,.63);
      return b;
    });
    sculpt(head,'mask'+hero,b=>{
      b.ball(.347,skin,0,.133,0,hero===2?1.16:.96,1.16,1);
      if(hero===0||hero===1||hero===5||hero===6){
        b.ball(.069,skin,0,.075,-.33,.94,.84,1.28);
        for(const side of sides){
          b.ball(.047,0xbd7250,.197*side,.054,-.26,1.28,.57,.53);
          b.ball(.03,ink,side*.045,-.03,-.319,1.95,.42,.59);
        }
      }
      if(hero===0){
        for(let i=-2;i<=2;i++)b.ball(.086,hair,.084*i,.455-.014*i*i,.038,.97,1.07,2.22);
        b.ball(.326,hair,0,.223,.061,1,1.1,.97);
        b.ball(.115,hair,0,.482,-.109,1,1,1.63);
        b.box(.21,.052,.06,ink,0,.188,-.349);
        for(const s of sides)b.ball(.166,ink,s*.141,.184,-.32,1,.74,.45)
          .ball(.071,skin,s*.318,.142,0,.82,1.33,.9).box(.104,.013,.014,0x726c73,s*.145,.238,-.391,0,0,.21);
      }else if(hero===1){
        b.ball(.37,silver,0,.242,.095,1,1,.86);
        for(let j=-2;j<=2;j++) b.add(new T.SphereGeometry(.12,12,9),j%2?0xe6e3dc:silver,j*.122,.402,-.176,0,0,.72,.95,1.91,.89);
        b.ball(.128,silver,-.296,.155,-.163,.71,1.8,1);
      }else if(hero===2){
        for(const side of sides)b.ball(.129,cream,side*.107,.016,-.392,1,.72,.58);
        b.ball(.213,coat,0,.028,-.314,1,.9,.94).ball(.088,ink,0,.066,-.492,1,.85,.63);
      }else if(hero===3){
        b.ball(.356,ink,0,.164,-.045,1,.82,1.06)
         .ball(.301,0x8cffff,0,.221,-.224,1,.185,.635);
        for(const s of sides)b.ball(.138,coat,.294*s,.127,0,.61,1.3,1)
          .ball(.082,0x53cbe2,.364*s,.135,0,.29,1,1);
        for(let j=-2;j<=2;j++)b.ball(.019,0x727485,j*.041,.015,-.361,.64,1.8,.78);
      }else if(hero===5){
        b.ball(.369,0x613827,0,.225,.057,1.02,.97,1);
        for(const s of sides)b.ball(.145,0x432620,.316*s,.129,.01,.62,1.15,1)
          .ball(.091,gold,.384*s,.125,.01,.38,1,1);
      }else if(hero===6){
        for(const s of sides)b.ball(.12,hair,.103*s,.012,-.339,1.04,.5,.65)
          .ball(.071,hair,.205*s,.048,-.307);
      }else if(hero===7){
        for(let i=0;i<9;i++){
          const a=i*2*Math.PI/9;
          b.ball(.159,i%2?0xe96b17:0xf8831a,.234*Math.sin(a),.138,.221*Math.cos(a),1,2.25,1);
        }
        b.ball(.14,ink,0,.026,-.352,1.13,.46,.36);
        for(const s of sides)b.box(.047,.048,.038,cream,s*.064,.052,-.395);
      }else{
        b.ball(.065,skin,0,.091,-.386,1,.83,1.2);
        b.ball(.28,cream,0,-.09,-.196,1,1.14,.87);
        for(let j=-3;j<=3;j++)b.add(new T.ConeGeometry(.081,.28,8),j%2?cream:0xe0d1bd,j*.065,-.228+.032*Math.abs(j),-.342,0,0,Math.PI+j*.08);
        for(const s of sides)b.ball(.121,cream,s*.098,.013,-.387,1.14,.55,.54);
      }
      return b;
    });
    const eyes=joint(head,'eyes',0,.19,-.32);
    if(hero!==0 && hero!==3) sculpt(eyes,'pupils'+hero,b=>{
      for(const side of sides)b.ball(.114,0xe7dfd4,side*.113,0,0,1,hero===1?.83:1,.68)
        .ball(.077,ink,side*.109,-.007,-.063,1,1,.6)
        .ball(.019,0xffffff,side*.113-.02,.022,-.104)
        ;
      return b;
    });
    const mouth=joint(head,'mouth',0,-.036,hero===2?-.486:hero===7?-.404:-.32);
    sculpt(mouth,'smile'+hero,b=>b.ball(.066,hero===3?0x73f5ed:0x421c26,0,0,0,1.21,.36,.39));
    const brows=joint(head,'brows',0,.3,-.374);
    if(hero!==0 && hero!==3)sculpt(brows,'brow'+hero,b=>{
      for(const s of sides)b.box(.151,.038,.042,hero===4?cream:ink,s*.125,0,0,0,0,.18*s);
      return b;
    });
    const flap=joint(chest,'flap',.17,.19,.28);
    sculpt(flap,'ribbon'+color,b=>b.box(.155,.305,.044,color,0,-.126,.037).box(.158,.047,.052,cream,0,-.212,.037));
    const ears=joint(head,'ears',0,.37,.04);
    if(hero>=5)sculpt(ears,'crest'+hero,b=>{
      if(hero===5){
        b.box(.32,.065,.08,gold,0,.05,-.338);
        for(const s of sides)b.ball(.14,gold,s*.157,.066,-.32,1,.93,.68)
          .ball(.107,0x16435d,s*.157,.066,-.373,1,.94,.53)
          .ball(.038,0x99ebff,s*.157-.025,.097,-.423,1,.66,.25);
      }else if(hero===6){
        b.tube(.323,.34,.183,cream,0,.056,-.035).tube(.346,.348,.057,0xc63531,0,.012,-.035);
        for(let i=-1;i<=1;i++)b.ball(.214,0xfff6e9,i*.21,.259-.064*Math.abs(i),-.043,1,1,1.35);
      }else{
        b.tube(.056,.098,.244,0x54733e,.031,.197,-.04,0,0,-.34)
         .ball(.131,0x82ab38,-.106,.197,-.052,1.26,.43,.8);
      }
      return b;
    });
    if(hero===1||hero===2||hero===4)sculpt(ears,'crest'+hero,b=>{
      if(hero===2)for(const s of sides)b.ball(.12,coat,s*.292,.04,0).ball(.087,0x534a48,s*.292,.04,-.045);
      if(hero===1)b.ball(.17,silver,0,.217,.166,1,1.38,1).ball(.163,cream,0,.129,.344,.84,1,1.38);
      if(hero===4)b.ball(.49,cream,0,.002,0,1,.147,.96).tube(.099,.305,.41,coat,0,.205,0,0,0,.21)
        .tube(.029,.129,.22,cream,-.106,.475,0,0,0,.72).tube(.294,.308,.067,0x684737,0,.1,0).ball(.061,gold,0,.113,-.298,1,1,.52);
      return b;
    });
    for(const side of sides){
      const k=side<0?'L':'R',arm=joint(waist,'arm'+k,side*.36,.37,0);
      const elbow=joint(arm,'elb'+k,0,-.32,0), thigh=joint(body,'leg'+k,side*.17,.77,0);
      const knee=joint(thigh,'knee'+k,0,-.36,0);
      sculpt(arm,'sleeve'+hero+color,b=>b.ball(.146,suit,0,-.123,0,1,1.68,1).tube(.153,.15,.107,color,0,-.106,0));
      sculpt(elbow,'paw'+side+hero,b=>b.ball(.106,dark,0,-.092,0,1,1.8,1)
        .tube(.139,.151,.094,cream,0,-.192,0).ball(.177,skin,0,-.318,0)
        .ball(.086,skin,-side*.137,-.27,-.097));
      sculpt(thigh,'pants'+hero,b=>b.ball(.153,suit,0,-.149,0,1,1.75,1));
      sculpt(knee,'boots'+hero+color,b=>b.tube(.123,.134,.29,suit,0,-.121,0)
        .tube(.142,.134,.058,cream,0,-.113,0)
        .ball(.198,dark,0,-.282,-.079,1,.72,1.5).ball(.179,color,0,-.26,-.138,1,.72,1.34));
    }
    return c;
  }
  V.man = function(color,opts,team,size){
    const g=new T.Group(), tilt=new T.Group(), c=mascot(color,opts.hero||0,!!opts.armor),u=c.userData;
    g.add(tilt); tilt.add(c); c.scale.setScalar(.98*size);
    const put = (geo, mat, x, y, z, to) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.visible = false; (to || g).add(m); return m; };
    const ring = put(shared('ring', () => new T.RingGeometry(.4, .52, 26).rotateX(-Math.PI / 2)), new T.MeshBasicMaterial({ color: team === undefined ? color : TEAM[team], transparent: true, opacity: .85, depthWrite: false }), 0, .03, 0); ring.visible = true;
    const blob = shared('blob', () => new T.SphereGeometry(1, 14, 10)), sore = shared('sore', () => new T.MeshLambertMaterial({ color: 0x9a3f74 }));
    const gloves=['elbL','elbR'].map((k,i)=>{
      const side=i?1:-1;
      const mitt=copy('mitt'+side,()=>{
        const b=new Clay();
        b.ball(.205,0x391e2e,0,-.05,0,1,1.14,1.04);
        b.ball(.198,0xd53139,0,-.062,-.012,1,1.1,1.05);
        b.ball(.1,0xb12535,-side*.134,-.018,-.102,.94,1.35,.92);
        b.tube(.149,.171,.136,0x231b2c,0,.13,0);
        b.tube(.154,.17,.071,0xffda86,0,.131,0);
        b.box(.127,.054,.022,0xff9570,0,-.074,-.219);
        return knead(b.mesh(putty),.014);
      });
      mitt.position.set(0,-.327,0);mitt.visible=false;u[k].add(mitt);return mitt;
    });
    const bruise = [[-.23,.16,-.352],[.22,.24,-.34],[.06,.43,-.285]].map(p => { const m = put(blob, sore, ...p, u.neck); m.scale.set(.05, .045, .025); return m; });
    const ice = put(shared('icecube', () => softCube().scale(1.23/.66, 2.1/.66, 1.12/.66)), cube, 0, .98, 0, tilt), dome = put(blob, bubble.clone(), 0, .85, 0), hexed = put(blob, hex, 0, .85, 0); dome.scale.setScalar(1.05); hexed.scale.setScalar(.95);
    ice.scale.setScalar(size); ice.position.y*=size;
    // The rig shares geometry; injury tint belongs only to this player.
    const skin=putty.clone();
    skin.onBeforeCompile=clayFinish;
    c.traverse(part=>{if(part.material===putty)part.material=skin;});
    g.userData = { char: c, u, tilt, ring, gloves, bruise, ice, dome, hexed, size, skin };
    return g;
  };
})();
