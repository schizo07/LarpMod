// Animated details use the map's existing clock. Wind, water and ash are
// visual only. In particular, they never register with the gameplay FX pool.
(function () {
  'use strict';
  const { Art }=window.LM, T=window.THREE;
  const PI=Math.PI;

  // One points buffer per weather system. At most one draw per effect, no
  // per-particle work on the CPU. Keep the centre of the aim cone unobscured.
  function weather(k,root,type,n) {
    const [x1,x2,z1,z2]=k.def.bounds;
    const snow=type==='snow', embers=type==='ash', rain=type==='rain';
    const vs=[], values=[], count=k.high?n:Math.round(n*.32);
    const speed=rain?-9.8:snow?-1.26:embers?1.64:.24;
    const tint = embers?0xffb45c:snow?0xd7efff:rain?0xa4b6fa:0xffedab;
    const r=window.LM.rng(1206);
    for(let i=0;i<count;i++) {
      const x=x1+(x2-x1)*r(), z=z1+(z2-z1)*r();
      // Do not snow or rain inside houses or the control gallery.
      if ((snow || rain) && (k.def.boxes.some(([px,y,pz,w,h,d,,flag])=>
          flag!==2 && w>1.5 && d>1.5 && y>2 && Math.abs(x-px)<w/2 && Math.abs(z-pz)<d/2)
        || k.def.ceilings?.some(([, ,l,u,a,b])=>x>l && x<u && z>a && z<b))) continue;
      vs.push(x,r()*17,z); values.push(r()*6.28,.52+r()*.74);
    }
    const g=new T.BufferGeometry(),time={value:0};
    g.setAttribute('position',new T.Float32BufferAttribute(vs,3));
    g.setAttribute('seed',new T.Float32BufferAttribute(values,2));
    const mat=new T.ShaderMaterial({
      uniforms:{time,tint:{value:new T.Color(tint)},speed:{value:speed},
        scale:{value:rain?93:snow?47:34},aspect:{value:rain?10:1}},
      transparent:true,depthWrite:false,blending:embers?T.AdditiveBlending:T.NormalBlending,
      vertexShader:`
        uniform float speed,time,scale;
        attribute vec2 seed;
        varying float weight;
        void main(){
          vec3 p=position;
          float phase=time*seed.y;
          p.y=mod(p.y+phase*speed,17.)-3.;
          p.x+=.51*sin(phase+seed.x);
          p.z+=.34*cos(phase*1.27+seed.x);
          vec4 v=modelViewMatrix*vec4(p,1.);
          weight=(1.-smoothstep(20.,46.,-v.z))*smoothstep(.96,3.4,-v.z)*
            (1.-smoothstep(9.,14.,p.y))*(.47+.36*sin(seed.x+phase));
          gl_PointSize=clamp(scale*seed.y/max(.2,-v.z),1.1,11.);
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        uniform vec3 tint;
        uniform float aspect;
        varying float weight;
        void main(){
          vec2 p=gl_PointCoord-.5;
          p.x=(p.x+.09*p.y)*aspect;
          gl_FragColor=vec4(tint,weight*(1.-smoothstep(.12,.5,length(p))));
        }`
    });
    const field=new T.Points(g,mat);
    field.name='Weather / '+type;
    field.frustumCulled=false;
    root.add(field);
    k.movers.push(t=>{time.value=t;});
  }

  // The procedural surface sits at the existing pit height. Blend the last
  // ripples into a reflected sky colour before the panorama takes over.
  // reach: how far you see ripples, in metres. Worlds looked at from high up need more than the old runs did.
  function liquid(k,root,y,deep,shoal,crest,fog,magma=false,patch,reach=99) {
    const [x1,x2,z1,z2] = k.def.bounds, time={value:0};
    const material=new T.ShaderMaterial({
      uniforms:{time,deep:{value:new T.Color(deep)},shoal:{value:new T.Color(shoal)},
        crest:{value:new T.Color(crest)},haze:{value:new T.Color(fog)}},
      defines:magma?{HOT:1}:{},
      vertexShader:`
        varying vec2 plane;
        varying float viewZ;
        void main() {
          plane=(modelMatrix*vec4(position,1.)).xz;
          vec4 view=modelViewMatrix*vec4(position,1.);
          viewZ=-view.z;
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:`
        varying vec2 plane;
        varying float viewZ;
        uniform float time;
        uniform vec3 deep,shoal,crest,haze;
        float hash(vec2 p){
          vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
          q+=dot(q,q.yzx+19.19);
          return fract((q.x+q.y)*q.z);
        }
        float noise(vec2 p) {
          vec2 i=floor(p),f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
            mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
        }
        void main() {
          float t=mod(time,6000.);
          vec2 p=plane*.58;
          #ifdef HOT
            float flow=noise(p*.56+vec2(t*.16,0.));
            float a=noise(p+flow*1.6-t*.044);
            float n=.67*a+.33*noise(p*3.8+flow+t*.045);
            vec3 c=mix(deep,shoal,smoothstep(.12,.47,n));
            c=mix(c,crest,1.-smoothstep(.006,.114,abs(n-.458)));
            c*=.68+.32*noise(p*11.+a);
          #else
            vec2 uv=vec2(p.x,p.y*3.8);
            float n=noise(uv*.6+t*.24);
            float a=noise(uv*1.7-n+t*.54);
            float b=noise(uv*3.31+a*.9-t*.7);
            vec3 c=mix(deep,shoal,n*.67+a*.25);
            c=mix(c,crest,smoothstep(.67,.795,a*.48+b*.29+n*.23)*.88);
          #endif
          gl_FragColor=vec4(mix(c,haze,smoothstep(${(reach*.19).toFixed(1)},${reach.toFixed(1)},viewZ)),1.);
        }`
    });
    const [x,z,w,d]=patch||[(x1+x2)/2,(z1+z2)/2,Math.max(480,reach*3.4),Math.max(480,reach*3.4)];
    const mesh=new T.Mesh(new T.PlaneGeometry(w,d),material);
    mesh.rotation.x=-PI/2;mesh.position.set(x,y,z);
    root.add(mesh);
    k.movers.push(t=>{time.value=t;});
  }

  // A rotor shares one indexed, coloured geometry. Only its group rotates.
  function rotor(k,root,x,y,z,ry,speed,build,rx=0,initial=0) {
    const part = new Art.SetBuilder(k.name,k.def,k.theme);
    const base = new T.Group(), hub = new T.Group();
    base.position.set(x,y,z); base.rotation.set(rx,ry,0,'YXZ');
    base.add(hub); root.add(base);
    build(part);
    part.finish(hub);
    k.movers.push(t=>{hub.rotation.z=initial+speed*t;});
  }

  Object.assign(Art,{weather,liquid,rotor});
})();
