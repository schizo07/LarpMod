// The stepped roofs of the Sundial. The masonry and metal guards stay solid,
// including between uprights. Position trim from the existing walking surfaces.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,sides=[-1,1];
  const ink=0x201e32,iron=0x434256,bronze=0xad6340,ivory=0xffe0ae;
  const mint=0x77e3dd,rose=0xff536e,honey=0xffaf53,ocean=0x27556a;

  function edges(k,b,accent,glow=false) {
    const [x,y,z,w,h,d]=b,len=Math.max(w,d),depth=Math.min(w,d);
    if((depth===.38||depth===.5)&&len>=1.1&&h<=4){
      k.at(x,y+h,z,w>d?0:pi/2,()=>{
        for(const s of sides) {
          k.box(0,.008,s*(depth/2-.04),len-.04,.015,.057,accent);
          k.box(s*(len/2-.056),-.092,0,.066,.128,depth+.017,ink);
        }
      });
    }else if(h===1&&depth<=.12&&len>.5){
      k.at(x,y,z,w>d?0:pi/2,()=>{
        const n=Math.ceil(len/1.62);
        k.box(0,.972,0,len,.078,depth+.086,ink);
        k.box(0,1.013,0,len,.028,depth+.074,accent,glow?'lit':'paint');
        k.box(0,.12,0,len,.134,depth+.036,iron);
        for(let i=0;i<=n;i++){
          const a=(i/n-.5)*(len-.089);
          k.box(a,.532,0,.074,.854,depth+.064,ink);
          k.box(a,.821,0,.092,.086,depth+.078,accent);
        }
        if(glow) k.spill(0,.811,0,accent,.38,len/2+1,1.2,1.1);
      });
    }
  }
  Art.guardTrim=edges;

  Art.surfaces.push((name,def,[x,y,z,w,h,d,c,f],kind)=>{
    if(name!=='roof')return;
    if(y===-40||f===1&&(y>=4.8||c===0x5a4636))return null;
    if(c===0x8f8f8f||c===0x9a9a94)return [0xaba3ab,'concrete'];
    if(c===0x7f8c99||c===0x8fd3ff)return [0x39455c,'works'];
    if(c===0x3a3f46)return [0x495065,'works'];
    if(c===0x6c7884)return [0x636479,'deck'];
    if(c===0xb9b0a3)return [0xb36959,'brick'];
    if(c===0xb5a48f)return [0xdd9a74,'brick'];
    if(c===0xc94f3d)return [0x913e4d,'deck'];
    if(c===0x5d6a77)return [0x52566a,kind==='metal'?'deck':kind];
    if(c===0x6fc3e0)return [0x17627b,'tile'];
  });

  // A cut-paper skyline and an orange slice on a painted enamel light box.
  function sundial(c) {
    const g=c.createLinearGradient(0,0,0,128);
    g.addColorStop(0,'#e95455');g.addColorStop(1,'#ffb449');
    c.fillStyle=g;c.fillRect(0,0,512,128);
    c.fillStyle='#fff1b2';c.beginPath();c.arc(82,63,49,0,pi*2);c.fill();
    for(let j=0;j<7;j++){
      c.fillStyle='#ff9155';c.fillRect(27,66+j*6,106,1+j*.45);
    }
    const r=LM.rng(839);
    for(let i=0;i<43;i++){
      const y=(i<12?74:104)+r()*23;
      c.fillStyle='#3b2944';c.fillRect(12*i,y,13,72);
      if(i%3===0)c.fillRect(12*i+5,y-9,2,14);
      c.fillStyle='#ffd484';for(let j=0;j<3;j++)if(r()>.3)c.fillRect(12*i+3,y+4+j*7,5,3);
    }
    c.textAlign='center'; c.font='italic 900 78px "Arial Black", sans-serif';
    c.fillStyle='#452543';c.fillText('Sundial',319,77,341);
    c.fillStyle='#fff4cc';c.fillText('Sundial',315,73,341);
    c.fillStyle='#452543';c.font='bold 17px Arial';c.fillText('R O O F   C L U B    /    2 7 F',314,99);
    c.strokeStyle='#ffe8aa';c.lineWidth=3;c.strokeRect(6,6,500,116);
  }
  function billboard(k){
    k.at(0,6.59,23.7,pi,()=>{
      k.box(0,0,0,14,3.6,.19,iron,'works');
      k.print(0,0,.11,13.7,3.39,'sundial',sundial,0,0,true);
      for(const s of sides){
        k.box(0,s*1.765,0,14.16,.125,.35,ink);
        k.box(s*6.959,0,0,.126,3.6,.36,ink);
        k.box(0,s*1.719,.19,13.861,.05,.05,ivory,'lit');
      }
      for(let i=-3;i<=3;i++){
        k.box(i*2,0,-.17,.13,3.58,.19,ink);
        if(i<3)k.beam([i*2,-1.72,-.18],[i*2+2,1.72,-.18],.082,iron);
        k.box(i*2,-1.878,.397,.076,.1,1.13,ink);
        k.lamp(i*2,-1.86,.902,.492,pi,ivory,.13,.71);
      }
      for(const i of [-1,1]){
        k.beam([i*6,-4.7,.126],[0,-1.88,.126],.079,iron);
        k.cable([i*6,-2,.074],[0,-2.1,.074],.677,.025,ink);
      }
      k.spill(0,-3,.549,rose,.69,8,4,4);
    });
  }
  function waterTower(k){
    k.at(24,6,-20,0,()=>{
      for(let j=0;j<4;j++)k.at(0,0,0,j*pi/2,()=>{
        k.box(1,.138,1,.504,.264,.502,iron,'works');
        k.box(1,3.71,1,.384,.417,.384,ink);
        k.box(0,3.87,1,3.11,.227,.203,bronze,'wood');
        for(const s of sides)k.beam([s,2.113,1.121],[-s,3.747,1.121],.101,iron);
        if(j) k.board(0,5.67,1.71,1.19,.43,'SD   27',0,ocean,ivory);
      });
      k.cyl(0,5.52,0,1.741,3.049,0xaf6541,'wood',24);
      for(let j=0;j<28;j++)k.at(0,0,0,j*pi/14,()=>{
        k.box(0,5.508,1.727,.028,2.986,.041,0x553239);
        k.box(0,5.509,1.741,.026,2.721,.03,0xd99d62);
        k.beam([0,7.09,1.909],[0,7.908,.239],.032,0xad7d67);
      });
      for(const y of [4.038,4.244,4.942,6.299,6.968])k.cyl(0,y,0,1.79,.101,iron,'paint',32);
      k.cyl(0,7.46,0,1.941,.884,0x45606b,'works',28,.232);
      k.cyl(0,7.048,0,1.997,.094,ink,'paint',28);
      k.cyl(0,7.936,0,.244,.161,bronze);
      k.cyl(0,8.15,0,.079,.29,rose,'lit');
      k.halo(0,8.32,0,rose,1.86,.91);
      for(const s of sides) k.pipe([s*.245,2.32,1.854],[s*.245,7.358,1.854],.036,ink);
      for(let i=0;i<16;i++) k.box(0,2.468+i*.302,1.86,.524,.041,.069,ivory);
      Art.pipeRun(k,[[-1,0,-.748],[-1,3.464,-.748],[0,3.464,0],[0,4.15,0]],.117,0x78999a);
    });
  }
  function hut(k,x,z,angle,title){
    k.at(x,0,z,angle,()=>{
      k.hatch(0,.012,1.721,1.47,1.965,0,0x85a2a3,title,rose);
      k.box(0,2.77,0,4.23,.132,3.58,ink);
      k.box(0,2.859,0,4.27,.061,3.607,0xb09881);
      k.box(0,.156,0,4.087,.312,3.493,iron,'works');
      k.box(0,.356,0,4.072,.071,3.47,ivory);
      k.window(0,1.62,-1.702,2.923,1.259,pi,'lit',iron,5);
      for(const s of sides){
        k.at(s*2,0,0,s*pi/2,()=>{
          k.vent(0,1.416,.036,1.762,1.284,0,12);
          k.lamp(0,2.369,.066,.777,0,mint);
          k.pipe([1.387,.013,.05],[1.387,2.733,.05],.066,iron);
          for(const y of [.392,1.102,2.404])k.box(1.387,y,.08,.21,.092,.121,bronze);
        });
        k.box(s*1.891,1.45,1.7,.17,2.6,.127,iron,'works');
      }
      k.detail(()=>k.bulletin(-1.386,1.479,1.738,.74,.806,0,'SUNDIAL',57));
    });
  }
  // Sealed deck glass and foil reflectors under one walkable steel grid.
  function skylight(k,x,y,z,w,d,accent){
    const a=Math.floor(w),b=Math.floor(d);
    k.at(x,y,z,0,()=>{
      for(let i=0;i<a;i++)for(let j=0;j<b;j++){
        k.print((i+.5)*w/a-w/2,.012,(j+.5)*d/b-d/2,w/a,d/b,'skylight'+accent,c=>{
          const g=c.createLinearGradient(0,0,266,128);
          g.addColorStop(0,'#192741');g.addColorStop(1,'#336584');
          c.fillStyle=g;c.fillRect(0,0,512,128);
          c.fillStyle=Art.css(accent);c.fillRect(21,12,478,5);
          c.fillStyle='#18203c';for(let r=1;r<8;r++)c.fillRect(r*64,0,8,128);
          c.fillStyle='rgba(166,231,251,.27)';
          for(const [u,v] of [[10,76],[101,122],[386,445]]){
            c.beginPath();c.moveTo(u,0);c.lineTo(v,0);c.lineTo(v-183,128);c.lineTo(u-183,128);c.fill();
          }
          c.strokeStyle='#90e5f1';c.strokeRect(7,3,497,121);
        },0,-pi/2,true);
      }
      for(let i=0;i<=a;i++)k.box(w*(i/a-.5),.019,0,.058,.037,d+.067,iron);
      for(let i=0;i<=b;i++)k.box(0,.021,d*(i/b-.5),w+.096,.051,.064,ink);
      for(const s of sides){
        k.box(0,-.095,s*(d/2+.019),w,.132,.063,ink);
        k.box(0,-.106,s*(d/2+.069),w-.091,.037,.047,accent,'lit');
        k.box(s*(w/2+.026),-.095,0,.061,.14,d,iron);
        k.box(s*(w/2+.057),-.104,0,.043,.034,d-.036,accent,'lit');
      }
      k.spill(0,.045,0,accent,.472,w*.87,1.611,d*.87);
    });
  }
  function lounge(k,root){
    // The water is contained inside the original tiled lip and has no physics.
    const t={value:0},mat=new T.ShaderMaterial({uniforms:{t},vertexShader:`
      varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
      varying vec2 p;uniform float t;
      void main(){
        vec2 q=p+.139*vec2(sin(4.*p.y+t),cos(3.*p.x-.86*t));
        float c=abs(sin(5.*q.x+t)+cos(q.y*8.-t*.77)+.32*sin(14.*q.y+q.x*9.));
        vec3 deep=vec3(.064,.466,.56),sky=vec3(.42,.92,.917);
        float f=.38+.19*cos(2.*q.x+q.y)+.47*pow(max(1.-c,0.),5.);
        gl_FragColor=vec4(mix(deep,sky,f),1.);
      }`});
    const pool=new T.Mesh(new T.PlaneGeometry(3.39,5.39),mat);
    pool.rotation.x=-pi/2;pool.position.set(24,-2.361,17);root.add(pool);
    k.movers.push(time=>{t.value=time;});
    k.spill(24,-.6,17,mint,.565,3,3,4);
    for(const s of sides){
      k.box(24,-2.672,17+3.011*s,4,.263,.054,ocean,'tile');
      k.box(24+2.01*s,-2.671,17,.063,.257,6,ocean,'tile');
      k.box(24,-2.387,17+2.885*s,3.95,.033,.094,ocean);
      k.box(24+1.881*s,-2.386,17,.078,.036,5.72,ocean);
      for(const dz of [-2,0,2]) k.lamp(24+2*s,-2.672,17+dz,.34,pi/2*s,mint,.1);
    }
    for(let i=0;i<9;i++) Art.bush(k,15.434+i*.393,-2.46,22.766,.595,0x81bd88);
    for(const [x,z,a,w,num] of [[14.257,10.74,pi/2,12.62,3],[18.892,4.258,0,9.06,2],
        [27.99,14,-pi/2,18.17,5],[21,23.99,pi,13.71,3]]){
      k.at(x,-3,z,a,()=>{
        k.box(0,.23,.027,w,.457,.098,ocean,'tile');
        k.box(0,2.813,.038,w,.196,.112,iron);
        k.box(0,2.684,.058,w,.047,.091,rose,'lit');
        for(let i=0;i<num;i++){
          const u=((i+.5)/num-.5)*w;
          k.window(u,1.537,.017,w/num-.888,1.523,0,i%2?'night':'lit',ocean,3);
          k.lamp(u,2.526,.081,.626,0,ivory,.26);
        }
      });
    }
    for(const [u,v] of [[-25.94,21.96],[-25.94,8.03],[-12.08,21.96]]){
      k.cyl(u,2.885,v,.05,2.756,iron);
      k.cyl(u,4.249,v,.112,.139,honey,'lit');
    }
    for(const [dx,dz] of [[13.86,0],[0,-13.93]]){
      const pos=f=>[-25.94+dx*f,4.189-2.24*f*(1-f),21.96+dz*f];
      k.cable(pos(0),pos(1),.56,.023,ink,'paint',16);
      for(let i=1;i<15;i++){
        const [x,y,z]=pos(i/15);
        k.cyl(x,y-.055,z,.044,.126,ink,'paint',6);
        k.cyl(x,y-.182,z,.076,.151,i%3?ivory:rose,'lit',8,.043);
        k.halo(x,y-.147,z,i%3?honey:rose,.91,.644);
      }
    }
    k.box(-22,1.512,19.67,4.688,.022,3.067,0x923c47,'deck');
    for(const s of sides)k.box(-22+2.167*s,1.531,19.67,.109,.021,3.022,0xe69f62);
  }
  function skyline(k){
    k.backdrop(()=>{
      for(let i=0;i<28;i++){
        const a=i*pi/14+.039,x=Math.sin(a),z=Math.cos(a),d=55+24*k.r();
        const low=x<-.63&&z<.15;
        const top=low?-5+9*k.r():4+26*k.r()+(i%7===1?18:0);
        Art.tower(k,x*d,z*d,6.7+5.18*k.r(),25+top,i%4===0?0:1);
      }
      // The street canyon closes under a high camera without enclosing the sun.
      k.box(0,-24,0,232,.971,222,0x372844);
      k.box(0,-13.6,0,56.6,20.7,48.61,0x57415b,'brick');
      for(let i=0;i<37;i++){
        const a=i*2*pi/37,d=94+23*k.r();
        const h=23+13*k.r();
        k.at(Math.sin(a)*d,-25,Math.cos(a)*d,a+pi,()=>{
          k.box(0,h/2,0,11,h,11,0x533f58);
          k.box(0,h,0,11.2,.53,11.2,iron);
          k.box(0,h+.72,0,6.1,1.41,7.5,iron);
          for(let j=0;j<3;j++)k.box(0,h-1.6-1.6*j,5.526,10.4,.72,.081,j===1?0xc68266:ink,'lit');
        });
      }
    });
  }
  function build(k,w,root){
    skyline(k);billboard(k);waterTower(k);lounge(k,root);
    hut(k,4,14,pi,'CLUB LIFT');hut(k,-4,-14,pi/2,'SERVICE');
    for(const b of k.def.boxes){
      const [x,y,z,width,h,d,c]=b;
      edges(k,b,c===0x3a3f46?rose:honey,c===0x3a3f46);
      if(c===0x7f8c99||c===0x8fd3ff)skylight(k,x,y+h,z,width,d,mint);
      if(c===0xa0a7ad){
        Art.faces(k,b,()=>k.vent(0,.61,.012,.985,.86,0,8),true);
        k.box(x,y+1.174,z,1.27,.112,1.27,iron,'works');
        k.cyl(x,y+1.242,z,.507,.03,ink,'paint',20);
        k.cyl(x,y+1.264,z,.124,.057,iron);
        for(let j=0;j<6;j++)k.at(x,y+1.27,z,j*pi/3,()=>k.box(0,0,.272,.124,.031,.394,0x4d5267,'paint',0,.221,.262));
        k.detail(()=>{
          for(let j=-5;j<=5;j++)k.box(x+j*.093,y+1.307,z,.018,.024,Math.sqrt(1.07-.0346*j*j),iron);
          for(const s of sides)k.box(x,y+1.322,z+s*.242,.98,.022,.024,ink);
        });
      }
      if(c===0xd8d0c3){
        k.box(x,2.561,z,.772,.141,.774,ink);
        k.box(x,2.41,z,.742,.151,.746,ivory,'lit');
        k.box(x,.262,z,.761,.512,.765,iron,'works');
        k.box(x,2.276,z,.736,.117,.736,bronze);
        k.spill(x,2.33,z,honey,.73,2.6,2.94,2.6);
        Art.faces(k,b,()=>k.vent(0,1.527,.018,.44,.817,0,8),true);
      }
      if(c===0x6f8090&&h===.5)k.at(x,0,z,width>d?0:pi/2,()=>{
        for(let i=-5;i<=5;i+=2)k.box(i,.248,0,.127,.552,.551,iron);
        k.box(0,.438,.265,Math.max(width,d),.054,.063,honey);
      });
      if(c===0xb9b0a3&&h===4.3)k.box(x,1.117,z,width+.084,.109,d+.093,iron,'works');
    }
    for(const s of sides){
      k.truss(-2,5.399,-20+s*.616,24,.669,.125,iron,24);
      k.box(-2,5.791,-20+s*.723,24,.071,.058,mint,'lit');
      k.box(-2,6.013,-20+s*.542,23.82,.023,.057,ivory);
      for(let i=-13;i<10;i+=4)k.lamp(i,5.102,-20+s*.64,.676,s>0?0:pi,mint,.45);
    }
    for(const x of [-2,5]){
      k.box(x,.181,-20,.588,.36,.58,iron);
      k.hazard(x,1.616,-19.789,.384,.129);
      k.beam([x,3.773,-20],[x-2.378,5.76,-20],.163,iron);
      k.beam([x,3.773,-20],[x+2.378,5.76,-20],.163,iron);
    }
    for(const x of [-25.61,-21.6,-17.62])k.window(x,1.563,-7.99,3.134,1.658,0,'lit',iron,4);
    for(const z of [-15.94,-20.44])for(const y of [1.421,4.234])k.window(9.998,y,z,3.526,1.739,-pi/2,'night',iron,4);
    for(const y of [1.49,4.422]){
      k.window(24,y,-11.99,5.92,1.632,0,'lit',iron,6);
      k.box(24,y-1.06,-11.914,7.622,.112,.161,bronze);
    }
    k.board(-10,1.838,-11.913,3.28,.816,'SUN DECK',pi/2,ink,honey,true);
    k.board(16.1,1.749,-10.387,2.87,.713,'TOWER  ↑',0,ink,mint,true);
    k.board(-16,1.01,7.984,3.649,.614,'SUNDIAL  •  27',pi,ink,ivory,true);
    for(const a of [0,pi/2,pi,pi*1.5])k.at(0,0,0,a,()=>{
      for(const s of sides){
        k.box(s*2.012,.149,3.02,1.811,.226,.079,ink);
        k.vent(2.015*s,.55,3.019,1.284,.433,0,4);
        k.halo(s*2.86,.9,3.103,mint,.943,.477);
      }
    });
  }
  Art.worlds.roof={sky:['pacific',0x504077,0x664365,.407,2,1.435,.298,1,'inland',.015],
    light:{hemi:[0xffd9ca,0x9686c2,.812],sun:[0xffaf72,.975,[-20,13,-10]],fog:[0xd38a8a,28,131]},build};
})();
