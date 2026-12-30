// World-space set dressing. This module never writes to the authored map, hit
// lists, physics, navigation, or layout RNG. A set is owned by one loaded world.
(function () {
  'use strict';
  const { LM, THREE: T } = window, { E } = LM;
  const Art = LM.Art = { worlds: {}, dress: [], surfaces: [], scales: {
    alloy: 4, deck: 2.8, metal: 3, works: 4, stone: 3.6, wood: 3.6, brick: 3.2, grass: 4.6, strand: 5.74, concrete: 4.7
  }};
  const css = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
  const packed = { concrete:'concrete', grass:'meadow', strand:'strand', brick:'mortar', botany:'botany', metal:'works', alloy:'alloy', works:'works', wood:'timber', stone:'stone', deck:'deck' };
  const pending = new Set();
  let local;
  function source(key) {
    if (location.protocol !== 'file:') return Promise.resolve('assets/world/' + key + '.webp');
    if (!local) local = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = resolve; script.onerror = reject;
      script.src = 'assets/world/local-bank.js';
      document.head.appendChild(script);
    });
    return local.then(() => LM.localArt[key]);
  }

  // Keep the procedural map as a placeholder. An HTTP error still leaves a
  // usable texture. A late sky decode cannot resurrect a disposed world.
  function paint(texture, key, size) {
    if (typeof Image === 'undefined') return;
    let live = true;
    texture.addEventListener('dispose', () => { live = false; });
    const p = source(key).then(async url => {
      if (!url || !live) return;
      const img = new Image();
      img.src = url;
      await img.decode();
      if (!live) return;
      if (size && img.width > size) {
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = Math.round(size * img.height / img.width);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        texture.image = canvas;
      } else texture.image = img;
      texture.needsUpdate = true;
    }).catch(() => console.warn('Using fallback texture for ' + key)).finally(() => pending.delete(p));
    pending.add(p);
  }
  E.sceneryReady = () => Promise.all([...pending]);
  Art.texture = (map, kind) => {
    if (packed[kind]) paint(map, packed[kind], E.mobile ? 512 : 1024);
  };

  // Each panorama overlaps itself by 7%. Sample both ends through that strip
  // and fade vertically into solid zenith/nadir colours before reaching a pole.
  Art.skySample=`
        uniform sampler2D skyMap;
        #ifdef SECOND_SKY
          uniform sampler2D skyBack;
          uniform float rearOffset;
        #endif
        uniform vec3 pole, base;
        uniform vec4 shape;
        uniform float exposure;
        vec3 paintSky(vec3 d) {
          float a=atan(-d.x,d.z)/6.2831853;
          float turn=(a-shape.x)*shape.y+.5;
          float u=fract(turn);
          float v=asin(clamp(d.y,-1.,1.))/shape.z+shape.w;
          vec2 uv=vec2(.93*u,v),prev=uv+vec2(.93,0.);
          vec3 sky;
          #ifdef SECOND_SKY
            bool back=mod(turn,2.)>=1.;
            sky=back?texture2D(skyBack,uv+vec2(0.,rearOffset)).rgb:texture2D(skyMap,uv).rgb;
            if(u<.076){
              vec3 seam=back?texture2D(skyMap,prev).rgb:texture2D(skyBack,prev+vec2(0.,rearOffset)).rgb;
              sky=mix(seam,sky,smoothstep(0.,.075,u));
            }
          #else
            sky=texture2D(skyMap,uv).rgb;
            if(u<.076) sky=mix(texture2D(skyMap,prev).rgb, sky, smoothstep(0.,.075,u));
          #endif
          sky=mix(base,sky*exposure,smoothstep(0.,.2,v));
          sky=mix(sky,pole,smoothstep(.76,1.,v));
          return sky;
        }
  `;
  function panorama(plan) {
    const [key, top, bottom, yaw=.18, across=2, height=1.19, line=.44, gain=1, rear, rearOffset=-.071] = plan;
    const c = document.createElement('canvas'); c.width = c.height = 4;
    const ctx = c.getContext('2d'), gradient = ctx.createLinearGradient(0,0,0,4);
    gradient.addColorStop(0, css(top)); gradient.addColorStop(1, css(bottom));
    ctx.fillStyle = gradient; ctx.fillRect(0,0,4,4);
    const map = new T.CanvasTexture(c);
    map.generateMipmaps = false; map.minFilter = T.LinearFilter;
    paint(map, key, E.mobile ? 1536 : 2048);
    const back=rear&&map.clone();
    if(back)paint(back,rear,E.mobile?1536:2048);
    const mat = new T.ShaderMaterial({
      side:T.BackSide, depthWrite:false, fog:false,
      defines:back?{SECOND_SKY:1}:{},
      uniforms: { skyMap:{value:map}, ...(back?{skyBack:{value:back},rearOffset:{value:rearOffset}}:{}), pole:{value:new T.Color(top)}, base:{value:new T.Color(bottom)},
        shape:{value:new T.Vector4(yaw,across,height,line)}, exposure:{value:gain} },
      vertexShader:`
        varying vec3 ray;
        void main() {
          ray=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_Position.z=gl_Position.w;
        }`,
      fragmentShader:Art.skySample+`
        varying vec3 ray;
        void main(){gl_FragColor=vec4(paintSky(normalize(ray)),1.);}`
    });
    mat.addEventListener('dispose', () => {map.dispose();if(back)back.dispose();});
    const mesh = new T.Mesh(new T.SphereGeometry(290,48,32),mat);
    mesh.renderOrder = 1000;
    return mesh;
  }

  // Paint coloured practical lights into height slices of a single atlas.
  // Interpolation keeps the light stable while climbing or jumping. This costs
  // two lookups regardless of the number of windows, lanterns and neon tubes.
  const light = { value:null }, bounds = { value:null };
  function bake(def, spots) {
    const [x1,x2,z1,z2] = def.bounds;
    const nx = E.high ? 320 : 160, nz = nx, sx = nx / (x2-x1+8), sz = nz / (z2-z1+8);
    const pixels = new Uint8Array(nx*nz*8*4);
    bounds.value = new T.Vector4(x1-4,z1-4,1/(x2-x1+8),1/(z2-z1+8));
    for (const [x,y,z,col,power,rx,ry,rz] of spots) {
      const px = (x-x1+4)*sx, pz = (z-z1+4)*sz, w = rx*sx, d = rz*sz;
      const l=Math.max(0,Math.floor(px-w)), r=Math.min(nx,Math.ceil(px+w));
      const t=Math.max(0,Math.floor(pz-d)), b=Math.min(nz,Math.ceil(pz+d));
      const cr = (col >> 16) * power, cg = (col >> 8 & 255) * power, cb = (col & 255) * power;
      for (let layer=0;layer<8;layer++) {
        const h = (layer*1.5-y)/ry;
        if (Math.abs(h)>=1) continue;
        for (let j=t;j<b;j++) {
          const v = (j+.5-pz)/d, q = 1-v*v-h*h;
          if (q<=0) continue;
          let offset = ((j+(layer>>1)*nz)*nx*2 + (layer%2)*nx + l)*4;
          for (let i=l;i<r;i++,offset+=4) {
            const u = (i+.5-px)/w, f = q-u*u;
            if (f<=0) continue;
            const a = f*f;
            pixels[offset] = Math.min(255,pixels[offset]+cr*a);
            pixels[offset+1] = Math.min(255,pixels[offset+1]+cg*a);
            pixels[offset+2] = Math.min(255,pixels[offset+2]+cb*a);
          }
        }
      }
    }
    const map = new T.DataTexture(pixels,nx*2,nz*4,T.RGBAFormat);
    map.magFilter = map.minFilter = T.LinearFilter;
    map.needsUpdate = true;
    if (light.value) light.value.dispose();
    light.value = map;
  }
  Art.lightShader = shader => {
    shader.uniforms.lmPractical = light;
    shader.uniforms.lmRegion = bounds;
    shader.vertexShader = 'varying vec3 lmPlace;\n' + shader.vertexShader.replace('#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vec4 lmWorld = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        lmWorld = instanceMatrix * lmWorld;
      #endif
      lmPlace = (modelMatrix * lmWorld).xyz;`);
    shader.fragmentShader = `
      varying vec3 lmPlace;
      uniform sampler2D lmPractical;
      uniform vec4 lmRegion;
      vec3 lmRead(vec2 p,float slice) {
        return texture2D(lmPractical, (p+vec2(mod(slice,2.),floor(slice*.5))) * vec2(.5,.25)).rgb;
      }
    ` + shader.fragmentShader.replace('#include <envmap_fragment>',`
      vec2 lmPos = (lmPlace.xz-lmRegion.xy)*lmRegion.zw;
      float lmY = clamp(lmPlace.y/1.5,0.,6.999);
      if (min(lmPos.x,lmPos.y)>.004 && max(lmPos.x,lmPos.y)<.996) {
        vec3 spill = mix(lmRead(lmPos,floor(lmY)), lmRead(lmPos,floor(lmY)+1.),fract(lmY));
        outgoingLight += spill*(diffuseColor.rgb*.93+vec3(.09));
      }
      // Retain snow and pale enamel detail in full sun. Compress highlights
      // before the browser resolves the frame to an eight-bit colour target.
      vec3 lmHigh = max(outgoingLight-.72, vec3(0.));
      outgoingLight = min(outgoingLight,vec3(.72)) + .28*lmHigh/(.28+lmHigh);
      #include <envmap_fragment>
    `);
  };

  // A batch is indexed, spatially clustered and tinted per vertex. Hardware,
  // cables, signs and entire buildings share draw calls, even when colours vary.
  const unit = new T.BoxGeometry(1,1,1), plane = new T.PlaneGeometry(1,1);
  const cylinders = new Map();
  const up = new T.Vector3(0,1,0);
  const q = new T.Quaternion(), euler = new T.Euler(), tmp = new T.Vector3(), normal = new T.Matrix3();
  const m = new T.Matrix4(), pos = new T.Vector3(), size = new T.Vector3(), tint = new T.Color();
  function matrix(x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    return m.compose(pos.set(x,y,z),q.setFromEuler(euler.set(rx,ry,rz,'YXZ')),size.set(w,h,d));
  }
  function cylinder(n) {
    if (!cylinders.has(n)) cylinders.set(n,new T.CylinderGeometry(1,1,1,n));
    return cylinders.get(n);
  }
  class Batch {
    constructor(style, detail) {
      this.style = style; this.detail = detail;
      this.p=[]; this.n=[]; this.uv=[]; this.color=[]; this.indices=[];
    }
    add(geo, transform, color, rect, taper) {
      const {position:p,normal:n,uv} = geo.attributes, index = geo.index;
      const start = this.p.length/3, dir = p === unit.attributes.position;
      normal.getNormalMatrix(transform);
      const colors=color===null && geo.attributes.color;
      if(!colors) tint.set(color);
      for (let i=0;i<p.count;i++) {
        if(colors) tint.fromBufferAttribute(colors,i);
        tmp.fromBufferAttribute(p,i);
        if (taper!==undefined && tmp.y>0) { tmp.x*=taper; tmp.z*=taper; }
        tmp.applyMatrix4(transform);
        const x=tmp.x,y=tmp.y,z=tmp.z;
        this.p.push(x,y,z);
        tmp.fromBufferAttribute(n,i);
        if (taper!==undefined && !tmp.y) tmp.y=1-taper;
        tmp.applyNormalMatrix(normal);
        this.n.push(tmp.x,tmp.y,tmp.z);
        this.color.push(tint.r,tint.g,tint.b);
        if (rect) {
          this.uv.push(rect[0]+uv.getX(i)*rect[2],rect[1]+uv.getY(i)*rect[3]);
        } else if (dir || !uv) {
          const s=Art.scales[this.style]||2.5;
          this.uv.push((Math.abs(tmp.x)>.7?z:x)/s,(Math.abs(tmp.y)>.7?z:y)/s);
        } else this.uv.push(uv.getX(i),uv.getY(i));
      }
      if (index) for (const i of index.array) this.indices.push(start+i);
      else for (let i=0;i<p.count;i++) this.indices.push(start+i);
    }
    geometry() {
      const g = new T.BufferGeometry();
      for (const [key,arr,k] of [['position',this.p,3],['normal',this.n,3],['color',this.color,3],['uv',this.uv,2]])
        g.setAttribute(key,new T.Float32BufferAttribute(arr,k));
      g.setIndex(this.indices);
      g.computeBoundingSphere();
      return g;
    }
  }
  Art.Batch = Batch;
  // Bake rigid coloured pieces together locally, leaving animated pivots intact.
  Art.bakeParts = function(group) {
    const batch = new Batch('paint', false), pieces = [];
    for(const child of group.children) {
      if (!child.isMesh || !(child.material.isMeshLambertMaterial || child.material.isMeshPhongMaterial) || child.material.map ||
          child.material.transparent || child.name || child.children.length) continue;
      child.updateMatrix();
      batch.add(child.geometry, child.matrix, child.material.color);
      pieces.push(child);
    }
    if(pieces.length < 2) return;
    for(const o of pieces) group.remove(o);
    const mesh = new T.Mesh(batch.geometry(),E.ink(new T.MeshLambertMaterial({vertexColors:true})));
    mesh.castShadow = pieces.some(o=>o.castShadow);
    mesh.receiveShadow = pieces.some(o=>o.receiveShadow);
    group.add(mesh);
    return mesh;
  };

  // Four columns of instrument faces, posters, painted numbers and store
  // fascias. Each distinct design occupies one slot, irrespective of uses.
  class Printer {
    constructor() {
      this.cells = new Map();
      this.page = document.createElement('canvas');
      this.page.width = this.page.height = E.high ? 2048 : 1024;
      this.ctx = this.page.getContext('2d');
      const s = this.page.width/2048;
      this.ctx.scale(s,s);
    }
    cell(key,draw) {
      if (this.cells.has(key)) return this.cells.get(key);
      const i=this.cells.size,u=i%4*512,v=(i>>2)*128, c=this.ctx;
      c.save(); c.translate(u,v);
      c.beginPath(); c.rect(0,0,512,128); c.clip();
      draw(c,512,128);
      c.restore();
      const rect = [(u+2)/2048,1-(v+126)/2048,508/2048,124/2048];
      this.cells.set(key,rect);
      return rect;
    }
  }

  class SetBuilder {
    constructor(name, def, theme) {
      this.name=name; this.def=def; this.theme=theme;
      this.high=E.high; this.batches=new Map(); this.glints=[];
      this.spots=[]; this.frame=new T.Matrix4(); this.worldMatrix=new T.Matrix4();
      this.atlases=[]; this.designs=new Map(); this.movers=[];
      this.close=false;
      this.r=LM.rng([...name].reduce((a,b)=>a*31+b.charCodeAt(0)|0,1091));
    }
    // Local +z points out of a facade. The same assembly works on all sides.
    at(x,y,z,yaw,draw,rx=0,rz=0,scale=1) {
      const old = this.frame;
      this.frame = new T.Matrix4().multiplyMatrices(old,matrix(x,y,z,scale,scale,scale,rx,yaw,rz));
      draw(this);
      this.frame = old;
    }
    backdrop(draw) {
      const old=this.far;
      this.far=true;
      draw(this);
      this.far=old;
    }
    detail(draw) {
      const old = this.close;
      this.close=true;
      draw(this);
      this.close=old;
    }
    add(g, transform, color, style='paint', rect, taper) {
      if (typeof style!=='string') throw new TypeError('Invalid scenery style in '+this.name+' / '+style);
      const world = this.worldMatrix.multiplyMatrices(this.frame,transform);
      const v=world.elements;
      if(!Number.isFinite(v[0]+v[5]+v[10]+v[12]+v[13]+v[14])) throw new RangeError('Non-finite scenery transform in '+this.name+' / '+style);
      let key = this.far ? style+'|far' : style;
      if (this.close) key += '|' + Math.floor(v[12]/16) + '/' + Math.floor(v[14]/16);
      else if (this.def.courseEnd && style==='paint') key += '|' + Math.floor((v[14]+10)/38);
      let batch=this.batches.get(key);
      if (!batch) {
        this.batches.set(key,batch=new Batch(style,this.close));
        batch.far=this.far;
      }
      if(this.visibility && !this.close && (!rect || style==='botany')) {
        // Record whole pieces before merging. Never split a face or a prop
        // across visibility cells, even where it spans a cell boundary.
        const key=Math.floor(v[12]/7)+'/'+Math.floor(v[13]/4)+'/'+Math.floor(v[14]/7);
        const cells=batch.cells||(batch.cells=new Map());
        let runs=cells.get(key);
        if(!runs)cells.set(key,runs=[]);
        const start=batch.indices.length,vert=batch.p.length/3;
        const end=start+(g.index?.count??g.attributes.position.count),to=vert+g.attributes.position.count;
        const n=runs.length;
        if(n&&runs[n-3]===start){
          runs[n-3]=end;
          runs[n-1]=to;
        }else runs.push(start,end,vert,to);
      }
      batch.add(g,world,color,rect,taper);
    }
    box(x,y,z,w,h,d,c,style,rx=0,ry=0,rz=0) {
      if (w>0 && h>0 && d>0) this.add(unit,matrix(x,y,z,w,h,d,rx,ry,rz),c,style);
    }
    mesh(g,x,y,z,w,h,d,c,style,rx=0,ry=0,rz=0) {
      this.add(g,matrix(x,y,z,w,h,d,rx,ry,rz),c,style);
    }
    card(g,x,y,z,w,h,rx,ry,rz,c,rect) {
      this.add(g,matrix(x,y,z,w,h,h,rx,ry,rz),c,'botany',rect);
    }
    cyl(x,y,z,r,h,c,style,n=12,rt=r) {
      this.add(cylinder(n),matrix(x,y,z,r,h,r),c,style,null,rt/r);
    }
    span(a,b,w,d,c,style,segments,tip) {
      const v = tmp.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]), len=v.length();
      if (len<.0001) return;
      q.setFromUnitVectors(up,v.normalize());
      m.compose(pos.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),q,size.set(w,len,d));
      this.add(segments?cylinder(segments):unit,m,c,style,null,tip);
    }
    beam(a,b,w,c,style,d=w) { this.span(a,b,w,d,c,style); }
    pipe(a,b,r,c,style,n=10,tip=r) { this.span(a,b,r,r,c,style,n,tip/r); }
    cable(a,b,sag,r,c,style,n=10) {
      let p=a;
      for (let i=1;i<=n;i++) {
        const t=i/n,v=a.map((x,j)=>x+(b[j]-x)*t-(j===1?4*sag*t*(1-t):0));
        this.pipe(p,v,r,c,style,5); p=v;
      }
    }
    // Flat decals facing +z. Rotate -PI/2 about x for floor markings.
    print(x,y,z,w,h,id,draw,ry=0,rx=0,lit=false,rz=0) {
      let slot=this.designs.get(id);
      if (!slot) {
        let p=this.atlases.length-1;
        if (p<0 || this.atlases[p].cells.size===64) { this.atlases.push(new Printer()); p++; }
        slot = [p,this.atlases[p].cell(id,draw)]; this.designs.set(id,slot);
      }
      this.add(plane,matrix(x,y,z,w,h,1,rx,ry,rz),0xffffff,(lit==='pool'?'pool':lit?'screen':'print')+slot[0],slot[1]);
    }
    picture(x,y,z,w,h,key,ry=0,offset=.5,rx=0) {
      const frac=Math.min(1,w/h*.36);
      this.add(plane,matrix(x,y,z,w,h,1,rx,ry,0),0xffffff,'picture/'+key,[offset*(1-frac),.035,frac,.93]);
    }
    travelPrint(x,y,z,side,id,ry=0) {
      const u=id%4,v=3-Math.floor(id/4);
      this.illustration(x,y,z,side,side,'prints',[u*.25+.009,v*.25+.009,.232,.232],ry);
    }
    glazing(x,y,z,w,h) {
      this.add(plane,matrix(x,y,z,w,h,1),0xffffff,'glazing',[0,0,1,1]);
    }
    illustration(x,y,z,w,h,key,rect,ry=0,rx=0) {
      this.add(plane,matrix(x,y,z,w,h,1,rx,ry,0),0xffffff,'picture/'+key,rect);
    }
    sign(x,y,z,w,h,text,bg,fg=0xfff1d0,ry=0,lit=true,rx=0) {
      const key = 's'+[text,bg,fg,lit].join('/');
      this.print(x,y,z,w,h,key,ctx=>{
        if (bg!=null) { ctx.fillStyle=css(bg);ctx.fillRect(0,0,512,128); }
        ctx.fillStyle=css(fg);
        ctx.font='900 91px "Arial Black", Arial, sans-serif';
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,68,470);
      },ry,rx,lit);
    }
    spill(x,y,z,col,power=.65,rx=2,ry=rx,rz=rx) {
      const p=tmp.set(x,y,z).applyMatrix4(this.frame);
      const f=this.frame.elements, s=this.frame.getMaxScaleOnAxis();
      const dx=Math.abs(f[0])*rx+Math.abs(f[8])*rz, dz=Math.abs(f[2])*rx+Math.abs(f[10])*rz;
      this.spots.push([p.x,p.y,p.z,col,power,dx||rx*s,ry*s,dz||rz*s]);
    }
    halo(x,y,z,c,r=1,intensity=.65) {
      const p=tmp.set(x,y,z).applyMatrix4(this.frame);
      tint.set(c).multiplyScalar(intensity);
      this.glints.push([p.x,p.y,p.z,tint.r,tint.g,tint.b,r*this.frame.getMaxScaleOnAxis()]);
    }
    material(style) {
      if(style==='glazing'){
        // Frosted view in a sealed opening. Glass is still opaque to players,
        // incoming fire and shafts of sunlight. The horizon follows the eye.
        return new T.ShaderMaterial({
          uniforms:this.horizon,defines:this.horizon.skyBack?{SECOND_SKY:1}:{},
          vertexShader:`
            varying vec2 coord;
            varying vec3 pos;
            void main(){
              coord=uv;pos=(modelMatrix*vec4(position,1.)).xyz;
              gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
            }`,
          fragmentShader:Art.skySample+`
            varying vec2 coord;
            varying vec3 pos;
            void main(){
              vec3 d=pos-cameraPosition;
              d.y*=.686;
              vec3 sky=paintSky(normalize(d));
              float u=fract(pos.x*.57+pos.z*.57-pos.y*.314);
              float shine=.108*(1.-smoothstep(.126,.174,abs(u-.34)))+.072*(1.-smoothstep(.011,.019,abs(u-.66)));
              float lip=smoothstep(.017,.095,min(coord.y,1.-coord.y));
              gl_FragColor=vec4((mix(vec3(.116,.277,.355),sky,.753)+shine)*(.72+.28*lip),1.);
            }`
        });
      }
      if(style.startsWith('picture/')){
        const blank=document.createElement('canvas');
        blank.width=blank.height=4;
        const ctx=blank.getContext('2d');
        ctx.fillStyle='#536577';ctx.fillRect(0,0,4,4);
        const map=new T.CanvasTexture(blank);
        const atlas=style==='picture/shops'||style==='picture/prints';
        paint(map,style.slice(8),(E.mobile?512:1024)*(atlas?2:1));
        return E.ink(new T.MeshLambertMaterial({map,emissive:0x161117}));
      }
      if (style==='botany') {
        const mat=E.ink(new T.MeshLambertMaterial({map:E.surfaceTexture('botany'),vertexColors:true,
          alphaTest:.69,side:T.DoubleSide}));
        const base=mat.onBeforeCompile;
        mat.customProgramCacheKey=()=>'lm-botany';
        mat.onBeforeCompile = shader=>{
          base(shader);
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
            '#include <map_fragment>\nif (min(diffuseColor.r,diffuseColor.b)>.56) discard;');
        };
        return mat;
      }
      if (style==='lit' || style==='distant') return new T.MeshBasicMaterial({vertexColors:true,fog:style==='lit'});
      if (/^(screen|print|pool)/.test(style)) {
        const atlas=this.atlases[parseInt(style.match(/\d+$/)[0],10)];
        if (!atlas.map) {
          atlas.map=new T.CanvasTexture(atlas.page); atlas.map.anisotropy=4;
        }
        if (style.startsWith('pool')) return new T.MeshBasicMaterial({map:atlas.map,
          transparent:true,depthWrite:false,blending:T.AdditiveBlending});
        const opts={map:atlas.map,alphaTest:.37};
        return style.startsWith('screen') ? new T.MeshBasicMaterial(opts) : E.ink(new T.MeshLambertMaterial(opts));
      }
      const map = style==='paint' ? null : E.surfaceTexture(style);
      return E.ink(new T.MeshLambertMaterial({vertexColors:true,map}));
    }
    finish(root) {
      const mats = new Map(), details = [];
      for (const b of this.batches.values()) {
        if (!mats.has(b.style)) mats.set(b.style,this.material(b.style));
        const o = new T.Mesh(b.geometry(),mats.get(b.style));
        o.name='Set / '+b.style;
        o.receiveShadow=!o.material.isMeshBasicMaterial && !b.far;
        o.castShadow=o.receiveShadow && !b.detail && !b.style.startsWith('print');
        if (b.style==='botany' && o.castShadow && E.high) {
          o.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,
            side:T.DoubleSide, map:o.material.map, alphaTest:.72});
        }
        if(b.cells)this.visibility.batch(o,b.cells);
        root.add(o);
        if (b.detail) details.push(o);
      }
      if (this.glints.length) root.add(glows(this.glints,this.theme.fog));
      this.batches.clear();
      const maxDistance = E.high?36:18;
      const movers = this.movers, visible=this.visibility?.finish();
      return (camera,t) => {
        if(visible)visible(camera);
        for (const o of details) {
          const sphere = o.geometry.boundingSphere;
          o.visible = sphere.center.distanceToSquared(camera.position) < (maxDistance+sphere.radius)**2;
        }
        for (const move of movers) move(t);
      };
    }
  }
  Art.SetBuilder=SetBuilder;
  Art.css=css;

  // One depth-tested additive draw. A lamp behind a bulkhead cannot bloom
  // through it. No full-screen blur, and no per-lamp point-light shader loops.
  function glows(points,fog) {
    const g=new T.BufferGeometry(),p=[],color=[],r=[];
    for (const [x,y,z,a,b,c,size] of points) { p.push(x,y,z); color.push(a,b,c); r.push(size); }
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('tint',new T.Float32BufferAttribute(color,3));
    g.setAttribute('diameter',new T.Float32BufferAttribute(r,1));
    const height = { value:540 };
    const material = new T.ShaderMaterial({
      depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      uniforms:{height,limits:{value:new T.Vector2(fog[1],fog[2])}},
      vertexShader:`
        attribute vec3 tint;
        attribute float diameter;
        uniform vec2 limits;
        uniform float height;
        varying vec3 vColor;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(diameter*height*projectionMatrix[1][1]/max(-2.*p.z,.2),1.,320.);
          vColor=tint*(1.-smoothstep(limits.x,limits.y,-p.z))*smoothstep(.04,.48,-p.z);
        }`,
      fragmentShader:`
        varying vec3 vColor;
        void main(){
          vec2 p=gl_PointCoord*2.-1.;
          float d=length(p);
          float k=pow(max(0.,1.-d),3.);
          gl_FragColor=vec4(vColor,k);
        }`
    });
    const obj=new T.Points(g,material);
    obj.onBeforeRender = renderer => { height.value = renderer.domElement.height; };
    return obj;
  }

  Art.prepare = (name,def) => {
    const plan=Art.worlds[name] || {};
    const th = Object.assign({},def.theme,plan.light);
    // With shadow maps disabled the sun reaches floors under roofs. Keep
    // the warmth of the fixtures without washing out the indoor paint.
    if(!E.high && def.lights?.length && !th.night) th.sun=[th.sun[0],th.sun[1]*.59,th.sun[2]];
    const kit = new SetBuilder(name,def,th),sky=plan.sky&&panorama(plan.sky);
    kit.horizon=sky?.material.uniforms;
    if(Art.visibility && def.props.length>=32)kit.visibility=Art.visibility(def,th);
    return {
      visibility:kit.visibility,
      theme:th, sky, pit:plan.pit,
      panel(bx,kind) {
        for (const fn of Art.surfaces) {
          const paint=fn(name,def,bx,kind);
          if (paint!==undefined) return paint;
        }
        return [bx[6],kind];
      },
      mount(world) {
        const set=new T.Group();
        set.name='Scenery / '+name;
        world.root.add(set);
        for (const fn of Art.dress) fn(kit,world,set);
        if (plan.build) plan.build(kit,world,set);
        bake(def,kit.spots);
        return kit.finish(set);
      }
    };
  };
})();
