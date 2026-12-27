// Cliffside. The north wall carries the upper village and incline railway.
// The three public bridges retain their original decks and parapets.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,tau=2*pi,sides=[-1,1];
  const navy=0x163858,blue=0x175c9c,sky=0x54c6dc,teal=0x247f82,iron=0x363748;
  const lime=0xf6edd7,cream=0xfde0a3,brick=0xc06547,red=0xcf4028,amber=0xe7a846;
  const oak=0x8c5536,ink=0x212336,brass=0xcc883e,sand=0xd8b483,white=0xfff9e6;
  const orb=new T.SphereGeometry(1,10,7),ring=new T.TorusGeometry(1,.078,6,22);
  const bloom=new T.IcosahedronGeometry(1,0),pollen=new T.OctahedronGeometry(1);
  const greens=[0x365b47,0x60833f,0x39694b,0x699258],petals=[0xd92f78,0xee528b,0xcc2669,0xff87a6];
  const waveColors=new Set([0x2a83ad,0xcdf3fb,0xe6fbff,0x5fb9cf,0xa9dcea]);
  Art.surfaces.push((name,def,b)=>{
    if(name!=='gwcliff')return;
    const [x,y,z,w,h,d,c,f]=b;
    if(waveColors.has(c)||(x===0&&z===-29.65&&y<0))return null;
    if(f===1&&((z<=-29.53&&y>=-18)||c===0xe0c793||b[8]==='grass'&&y>4.5))return null;
    if(y<0&&h>4&&w<4&&z>=28)return null;
    if(x===-31&&z===-13.5&&y>5.8||x===31.5&&z===12&&y>5)return null;
    if(x===-31&&z===-7.3&&y>=6.8&&w<=1||c===0xfff4cf)return null;
    if(f===1&&x===31.5&&y>=1.49&&(z>13.9&&z<16||z===8.85))return null;
    if(x===33.5&&z===21.6&&y>=0)return null;
    if(x===-8&&z===-10&&y>=.55)return null;
    if(f===1&&x>10&&x<22&&z<-7&&z>=-18.1&&w===d&&w<.8)return null;
    if(f===1&&z>=-15.4&&z<=-14.4&&x>-19&&x<-15&&y>=1&&h<.31)return null;
    if(f===1&&(z===14.7&&x<-28||z>=16.56&&z<16.71&&x>=-19&&x<-13))return null;
    if(z===12.3&&x>-14.9&&x<-14&&y>=1)return null;
    if(f===1&&c===0xa8703f&&x>10&&x<23)return null;
    if(x>20.4&&x<21&&z>26.16&&z<27.05)return null;
    if(f===1&&x===-16&&z>24.71&&z<24.9)return null;
    if(f===1&&c===0xbfe3ee)return null;
    if(c===0xe2d6bd)return [0xd9c6aa,'concrete'];
  });
  function vine(k,x,y,z,w,h,flower=true){
    k.cable([x-w*.5,y,z],[x+w*.5,y+.035,z],h*.44,.034,0x573d2d,'paint',8);
    for(let j=0;j<Math.ceil(w*(k.far?1.14:2.2));j++){
      const t=(j+.41)/Math.ceil(w*(k.far?1.14:2.2)),v=x+w*(t-.5),u=y-h*1.76*t*(1-t);
      const len=h*(.21+k.r()*.736);
      Art.spray(k,0,v,u-.16,z,.96,1.058,0,-.131,0x7fbd62,k.r()-.5);
      for(let m=0;m<4;m++){
        const a=v+Math.sin(j*2.1+m)*.137,b=u-len*m*.24,d=z+.112+.12*k.r();
        k.blade(a,b,d,.091+.118*k.r(),.216+.261*k.r(),j,1.811,greens[(m+j)%4],m%2?1:-1);
        if(flower && (j%3||m===0)){
          const s=.111+k.r()*.085;
          k.mesh(bloom,a,b-.082,d+.113,s,s*.781,s*.812,petals[(j+m)%4]);
          if(k.high&&!k.far&&m%2===0)k.mesh(pollen,a+.059,b-.097,d+.213,.043,.05,.032,cream);
        }
      }
    }
  }
  function cypress(k,x,y,z,h){
    k.cyl(x,y+h*.42,z,.109,h*.84,oak,'wood',7,.047);
    for(let i=0;i<3;i++){
      const w=h*(.108-.021*i);
      k.mesh(orb,x+.037*i,y+h*(.381+i*.204),z,w,h*(.334-.035*i),w,greens[i]);
    }
    Art.bush(k,x,y,z,h*.227);
  }
  function cottages(k){
    // Parallax tiers above the promenade. Give the buildings faces on all
    // exposed sides and leave a cut in the rock for the moving cable car.
    k.backdrop(()=>{
      for(let level=0;level<4;level++){
        const y=4+6*level,z=-30-level*7;
        for(let j=-10;j<=10;j++){
          const x=j*5.491+.417*level+Math.sin(j*4.7)*.46;
          if(Math.abs(x)<3||Math.abs(x-33.7)<3.261)continue;
          const h=2.848+(level+j+13)%3*.879,w=3.825+k.r()*1.457;
          const hue=[lime,0xf1c496,0xfff2d8,0xf6d88c,0xf5a081][(j+level*3+15)%5];
          const shutter=[blue,teal,navy,0x557146][(j+level+12)%4];
          k.at(x,y,z-1.736,k.r()*.17-.095,()=>{
            k.box(0,h*.5-.16,-2.042,w,h+.33,4.151,hue,'concrete');
            k.box(0,h-.099,-2.071,w+.29,.227,4.442,white);
            if(j%3){
              k.roof(0,h+.051,-2.007,w+.338,4.456,1.081,brick,'paint',0,white);
              k.box(w*.259,h+.981,-2.621,.617,1.573,.625,hue,'concrete');
            }else {
              k.box(0,h+.13,-2.051,w+.08,.244,4.36,hue);
              k.cyl(.1,h+.562,-2.26,1.357,.79,shutter,'paint',12,.88);
            }
            for(const a of sides){
              const u=w*.249*a;
              k.box(u,h*.553,.064,.914,1.432,.09,navy);
              k.box(u,h*.557,.122,.722,1.269,.036,j%2?sky:0x91aeb6);
              k.box(u,h*.556,.145,.057,1.394,.056,white);
              k.box(u,h*.548,.145,.902,.067,.06,white);
              k.box(u,h*.551-.823,.144,1.571,.134,.324,white);
              for(const s of sides)k.box(u+.611*s,h*.556,.09,.29,1.436,.113,shutter);
              k.box(w*.5*a,h*.514,-1.91,.093,1.294,1.093,navy);
              k.box((w*.5+.042)*a,h*.514,-1.921,.071,1.177,.879,shutter);
            }
            if(j%2===0)k.box(0,h*.437+.252,.424,w-.354,.083,.733,lime);
          });
          if((j+level)%2===0)cypress(k,x+w*.506,y,z-.728,3.623+k.r()*3.052);
          if(level<3&&j%2===0)vine(k,x,y+.111,z+.147,2.98,1.56,true);
          else Art.bush(k,x,y,z-.287,1.37);
          k.box(x,y-.111,z+.133,5.592,.315,.418,0xd6b48a,'stone');
        }
      }
      for(const s of sides)for(let j=0;j<6;j++){
        const x=s*(46+j*2.478),z=-24+7.272*j;
        Art.rock(k,x,-13,z,6+j*1.6,10+k.r()*10,6+j*1.686,0xbe9673);
        if(j<3)cypress(k,x,-.216,z,6.22);
      }
    });
  }
  function falls(k,root){
    // A continuous sheet with fast threads of water at the crest, spray at
    // the lower ledges and a rolling lip. Downhill speed grows with the drop.
    const time={value:0};
    const geo=new T.PlaneGeometry(1,1,28,36);
    const material=new T.ShaderMaterial({uniforms:{time},side:T.DoubleSide,
      vertexShader:`
        varying vec2 vUv;
        uniform float time;
        void main(){
          vUv=uv;
          float h=1.-uv.y;
          float z=.61*sqrt(h)+.321*h+.106*sin(uv.x*37.+3.*h+time);
          vec3 p=vec3(position.x*(3.811+1.625*h)+.071*sin(uv.y*15.-time),16.34-h*34.28,z);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec2 vUv;
        uniform float time;
        float hash(vec2 p){
          vec3 a=fract(p.xyx*vec3(.139,.172,.128));
          a+=dot(a,a.yzx+19.38);
          return fract((a.x+a.y)*a.z);
        }
        float n(vec2 p){
          vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
            mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
        }
        void main(){
          float t=mod(time,2000.);
          vec2 uv=vUv;
          float v=sqrt(1.11-uv.y)-.272*t;
          float x=uv.x+.023*n(vec2(v,uv.x)*12.)+.009*sin(uv.y*35.+uv.x*19.+t*2.);
          float foam=n(vec2(uv.x*10.,v*86.));
          float a=n(vec2(x*18.,v*7.)),b=n(vec2(x*48.,v*11.)),c=n(vec2(x*85.,v*29.));
          float f=abs(x-.5)+.107*(a-.58)+.071*(b-.46);
          if(f>.499)discard;
          float wash=.33*a+.26*b+.158*c+.15*foam+.118*cos(x*31.)+.19*smoothstep(.29,.51,f);
          wash+=.27*(1.-smoothstep(0.,.18,uv.y));
          vec3 col=mix(vec3(.04,.417,.603),vec3(.657,.923,.946),smoothstep(.049,.62,wash));
          col=mix(col,vec3(.974,1.,1.),smoothstep(.57,.79,wash));
          gl_FragColor=vec4(col*(.733+.282*smoothstep(.137,.598,uv.y)),1.);
        }`});
    const water=new T.Mesh(geo,material);
    water.position.set(0,0,-29.711);water.name='Ravine / cascade';
    geo.boundingSphere=new T.Sphere(new T.Vector3(),18.6);
    root.add(water);k.movers.push(t=>{time.value=t;});
    k.box(0,4.974,-32.221,6.061,22.729,4.872,0x9d8b78,'stone');
    k.box(0,16.111,-37.344,3.657,.407,15.321,0x65b5c0);
    for(const s of sides){
      for(let j=0;j<7;j++){
        Art.rock(k,s*(3.292+.589*k.r()),-15.5+j*4.75,-30.752,1.876,4.761,2.638,0x887969);
        if(j>=4)Art.bush(k,3.553*s,-14.714+j*4.768,-29.886,1.942);
      }
      for(let j=0;j<8;j++){
        const x=s*(2.18+k.r()*.741),y=2.11+1.83*j;
        Art.rock(k,x,y,-29.109,1.024,.447+k.r()*.669,.861,0x726d5d);
        Art.bush(k,x,y+.379,-28.987,.977);
        Art.spray(k,0,x,y,-28.385,1.667,1.59,0,.07,0x85b86b,j*.231);
      }
      for(let j=0;j<9;j++)Art.rock(k,s*3.921,-10.9-3*k.r(),-25+j*6.69,1.52,4.62+k.r()*2.2,3.91,0x877965);
      for(let j=0;j<10;j++){
        const x=s*(6.186+3.697*j);
        Art.rock(k,x,-8.111-k.r()*5.25,28.191,3.716,6.613,3.985,0xb99671);
        Art.rock(k,x+1.426,-17.852,32+6*k.r(),3.119,1.46+k.r()*3.365,3.644,0x9a806e);
      }
    }
    for(const a of sides)for(const z of [-24,-11,8,17,26]){
      k.at(a*3.975,0,z,-a*pi/2,()=>{
        k.box(0,-.08,-.054,3.727,.317,.287,sand,'stone');
        vine(k,0,-.265,.048,3.216,1.676);
        k.box(0,-5.343,-.043,.756,10.512,.443,0xb69974,'stone');
      });
    }
    for(let j=0;j<18;j++)k.mesh(orb,(k.r()-.5)*5,-17.641,-28+k.r()*1.811,1.377,k.r()*1.023+.339,1.371,0xd4f9ff,'lit');
  }
  function strait(k,root){
    Art.sea(k,root,-17.875,0x075c8e,0x45cfca,[0,1,-29.61]);
    Art.gulls(k,root,8.5,2.71,41.21,16,11);
    falls(k,root);
    k.backdrop(()=>{
      for(const a of sides){
        for(let j=0;j<8;j++){
          const z=58+2.25*j,x=a*(57.2+j*3.2);
          Art.rock(k,x,-17.88,z,7.171,6+k.r()*12,7.3,0xb09a83);
          if(j===4)Art.lighthouse(k,x,-5.378,z,.58,blue);
        }
        Art.sailboat(k,a*32.17,-17.893,73.3,-.3*a,1.5,a===1?teal:brick);
        Art.sailboat(k,a*7.21,-17.89,52.7,1.09*a,1.18,a===1?amber:blue);
        Art.tug(k,a*72,-17.89,21,1.981,.92,red);
        for(let j=0;j<6;j++)Art.buoy(k,a*(j*6.4+6),-17.87,46.03+Math.cos(j*.46)*2.771,j%2?amber:red,.88);
      }
    });
    // Anchor each rope to the four existing end posts.
    for(const z of [-15.2,-12.8]){
      k.cable([-4,1.503,z],[4,1.503,z],.582,.047,0xc08f51,'paint',24);
      k.cable([-4,.856,z],[4,.856,z],.312,.03,0xc08f51,'paint',24);
      for(let i=-3;i<=3;i++){
        const h=.921+.582*i*i/16;
        k.cyl(i,h*.5,z,.027,h,sand,'paint',7);
        k.cyl(i,h,z,.068,.106,oak,'paint',7);
      }
      for(const a of sides)for(let j=0;j<3;j++)k.cyl(4*a,1.372+.069*j,z,.185,.054,sand,'paint',9);
    }
    for(const [z,width,h] of [[-6.19,8.4,1.1],[6.19,8.4,1.1],[20.012,8.4,1.05],[23.392,8.4,1.05]]){
      k.box(0,h+.023,z,width,.095,.314,lime,'stone');
      k.box(0,h-.062,z,width,.05,.331,blue);
      for(const a of sides){
        k.box(3.986*a,.683,z,.351,1.256,.356,lime,'stone');
        k.cyl(3.986*a,1.356,z,.261,.104,brass,'paint',10);
        k.mesh(orb,3.986*a,1.511,z,.124,.146,.124,cream,'lit');
      }
      for(let j=0;j<16;j++)
        k.box((j-7.5)*.5,.677,z,.216,.219,.288,j%2?teal:blue,'paint',0,0,pi/4);
    }
  }
  function coach(p,len,color){
    p.box(0,.249,0,3.313,.478,len,navy,'works');
    p.plate(0,1.561,0,3.362,2.443,len-.131,color,'alloy',.063);
    p.box(0,2.836,0,3.51,.166,len+.073,cream);
    p.box(0,2.964,0,3.143,.112,len-.252,navy);
    for(const a of sides) {
      p.at(0,0,a*(len/2+.049),a<0?pi:0,()=>{
        p.window(0,1.871,.042,2.846,1.116,0,'night',cream,3);
        p.box(0,1.176,.057,3.236,.096,.076,cream);
        p.sign(0,.859,.132,1.569,.379,'ALTO   02',navy,white);
        for(const s of sides){
          p.pipe([1.284*s,.827,.049],[1.284*s,.827,.17],.157,navy);
          p.pipe([1.284*s,.827,.165],[1.284*s,.827,.194],.115,cream,'lit');
        }
      });
      p.at(1.678*a,0,0,pi/2*a,()=>{
        p.window(0,1.894,.064,len-.484,1.107,0,'night',white,3);
        p.box(0,1.153,.07,len,.086,.113,cream);
        for(const s of sides){
          p.box(s*len*.394,.719,.092,.037,.643,.033,navy);
          p.box(s*len*.341,.627,.103,.153,.052,.064,brass);
        }
      });
    }
  }
  function railway(k,root){
    k.at(33.7,.319,-16.81,0,()=>coach(k,4.347,red));
    for(const s of sides)for(const z of [-18.38,-15.426])
      k.pipe([33.7+s*.991,.417,z],[33.7+s*1.331,.417,z],.233,iron,'paint',12);
    k.board(28.621,3.577,-19.531,5.105,.664,'LAST   CAR    21:45',0,navy,cream,true);
    k.clock(30.293,2.384,-19.531,.63,0,brass,white,8);
    k.truss(30.5,4.662,-14.56,10.492,.449,.225,teal,17);
    // Incline and moving car are on the far side of the collision boundary.
    const x=33.7,z0=-29.687,grade=.873;
    const at=d=>[x,4.957+d*grade,z0-d];
    for(const s of sides){
      const path=(d,h=0)=>[x+s*1.186,4.957+d*grade+h,z0-d];
      k.beam(path(0),path(26),.298,iron,'works',.27);
      k.beam(path(0,.246),path(26,.246),.145,0xabb7bc,'paint',.146);
      for(let j=0;j<4;j++){
        const d=6.98*j,[u,v,w]=path(d);
        k.box(u,v-3.832,w,.281,7.561,.341,iron);
        k.box(u,v+.636,w,.149,1.74,.169,brass);
        k.beam([u,v+1.491,w],path(d+6.98,1.491),.088,navy);
      }
    }
    for(let j=0;j<32;j++){
      const [u,v,w]=at(j*.788);
      k.box(u,v-.082,w,3.21,.212,.517,oak,'wood',.715);
    }
    k.box(x,3.452,z0-.357,4.983,3.189,1.071,navy,'stone');
    k.vent(x,3.584,z0+.206,3.167,1.818,0,11);
    k.board(x,4.704,z0+.269,3.341,.413,'ALTO   •   02',0,teal,cream);
    const car=new T.Group(),p=new Art.SetBuilder(k.name,k.def,k.theme);
    coach(p,3.178,0xc53422);
    for(const s of sides){
      p.beam([s*1.19,.1,-1.18],[s*1.19,-2.019,1.187],.194,iron);
      p.beam([s*1.19,.1,1.17],[s*1.19,-2.019,1.187],.171,navy);
      for(const d of [-1,1])p.pipe([.94*s,-.951-d*.865,d],[1.418*s,-.951-d*.865,d],.251,iron,'paint',12);
    }
    p.finish(car);root.add(car);car.name='Alto / ascending car';
    k.movers.push(t=>{
      const d=10.137+8.421*Math.sin(t*.19);
      car.position.set(x,6.439+d*grade,z0-d);
    });
    k.at(x,25.867,-55.512,0,()=>{
      k.roof(0,4.364,0,7.623,7.814,1.542,brick);
      for(const a of sides){
        k.box(a*2.911,-.383,0,.724,9.456,5.373,lime,'concrete');
        k.box(a*2.911,4.072,0,.771,.559,6.34,teal);
      }
      k.truss(0,4.125,2.538,6.104,.664,.194,teal,10);
    });
  }
  function dome(k,x,y,z,r,color,chapel){
    const shell=new T.SphereGeometry(1,32,14,0,tau,0,pi/2);
    k.at(x,y,z,0,()=>{
      k.cyl(0,.35,0,r,.706,lime,'concrete',28);
      k.cyl(0,.68,0,r+.118,.176,navy,'paint',32);
      k.mesh(shell,0,.701,0,r,r*.892,r,color,chapel?'paint':'alloy');
      for(let j=0;j<12;j++)k.at(0,.701,0,j*pi/6,()=>{
        const at=i=>[0,Math.sin(i*pi/20)*(r*.892+.037),Math.cos(i*pi/20)*(r+.041)];
        for(let i=0;i<10;i++)k.pipe(at(i),at(i+1),.042,chapel?0x578aba:navy,'paint',6);
      });
      if(chapel){
        k.cyl(0,3.743,0,.287,.392,white);
        k.box(0,4.327,0,.127,1.388,.129,brass);
        k.box(0,4.618,0,.967,.119,.118,brass);
      }else{
        const at=i=>[0,.688+Math.sin(i*pi/20)*(r*.892+.047),-Math.cos(i*pi/20)*(r+.04)];
        for(let i=0;i<9;i++){
          k.beam(at(i),at(i+1),1.04,ink,'paint',.143);
          for(const a of sides)k.beam(at(i).map((v,j)=>j?v:.519*a),at(i+1).map((v,j)=>j?v:.519*a),.089,brass);
        }
        for(const [a,b,d,c] of [[2.5,4.658,.369,navy],[4.251,4.912,.407,brass],[4.907,4.936,.313,sky]])
          k.pipe([0,.713+a*.52,-a*.87],[0,.713+b*.52,-b*.87],d,c,'paint',18);
      }
    });
    shell.dispose();
  }
  function instruments(k){
    dome(k,-31,5.828,-13.5,3.297,blue,true);
    dome(k,31.5,5.052,12,3.662,0x7197b2,false);
    k.at(-31,0,-7.3,0,()=>{
      k.box(0,7.971,0,.143,.589,.117,oak);
      k.cyl(0,7.39,0,.432,.774,brass,'paint',16,.234);
      k.cyl(0,7.034,0,.546,.107,amber,'paint',16);
      k.mesh(orb,0,6.877,0,.114,.192,.122,iron);
      k.box(0,8.756,0,3.733,.157,.871,blue);
      k.box(0,6.432,0,3.507,.126,.738,blue);
      for(const a of sides){
        k.window(a*3.212,3.03,.318,1.339,2.928,0,'lit',teal,2);
        k.plate(a*3.212,4.56,.422,1.778,.192,.246,blue);
        k.box(a*3.212,1.473,.422,1.794,.191,.37,blue);
      }
    });
    k.at(-31,0,-16.897,0,()=>{
      for(let i=0;i<6;i++){
        const x=-.947+.38*i,h=.25+(i%2)/10;
        k.cyl(x,1.05+h/2,0,.064,h,white);
        k.mesh(orb,x,1.111+h,0,.037,.09,.038,0xffb535,'lit');
        k.halo(x,1.117+h,.051,0xffc255,.49,.444);
      }
      k.spill(0,1.475,0,amber,.97,3.066,2.307,3.064);
      // Starburst tilework on the solid apse.
      k.at(0,2.914,-1.726,0,()=>{
        k.box(0,0,0,4.014,3.069,.141,navy,'stone');
        k.mesh(ring,0,0,.102,1.251,1.251,.673,brass);
        for(let i=0;i<16;i++)k.at(0,0,0,0,()=>{
          k.mesh(orb,0,.754,.134,.112,.393,.049,i%2?sky:amber,'lit');
        },0,i*pi/8);
        k.mesh(orb,0,0,.173,.328,.328,.107,cream,'lit');
      });
    });
    k.at(31.5,0,15.1,0,()=>{
      k.cyl(0,.936,0,.613,.125,navy,'paint',20);
      k.cyl(0,1.455,0,.257,1.067,brass);
      k.mesh(ring,0,1.778,.033,.332,.449,.399,navy,'paint',0,pi/2);
      const pt=t=>[0,1.945+t*.577,-.173-t*.816];
      for(const [a,b,r,c] of [[-.638,1.184,.207,blue],[-.693,-.321,.161,iron],[.672,1.191,.244,brass],[1.175,1.24,.192,sky],[-.193,-.099,.231,amber]])
        k.pipe(pt(a),pt(b),r,c,'paint',16);
      k.mesh(orb,.312,1.699,-.023,.062,.085,.085,brass);
      k.board(0,.576,-.729,1.495,.364,'KEPLER   •   08',pi,navy,cream);
    });
    k.at(27.371,0,10.514,pi/2,()=>{
      k.box(0,2.928,.023,5.178,2.811,.126,ink);
      k.print(0,2.928,.106,5.023,2.674,'star-chart',c=>{
        const r=LM.rng(174);
        c.fillStyle='#0f274b';c.fillRect(0,0,512,128);
        c.strokeStyle='#32547a';c.lineWidth=.61;
        for(let i=0;i<8;i++){c.beginPath();c.ellipse(248,65,i*34,i*13,-.059,0,tau);c.stroke();}
        for(let j=0;j<147;j++){
          c.fillStyle=j%7?'#a1c7e3':'#ffe1a8';
          c.beginPath();c.arc(r()*510,125*r(),.5+1.167*r(),0,tau);c.fill();
        }
        for(let j=0;j<4;j++){
          c.beginPath();c.moveTo(49+j*119,67);
          for(let i=0;i<6;i++)c.lineTo(47+j*117+i*12,35+r()*63);
          c.lineWidth=1.4;c.strokeStyle='#e5b568';c.stroke();
        }
      },0,0,true);
    });
    // The lookout stand points out to sea.
    k.at(20.75,0,26.638,pi,()=>{
      k.cyl(0,.141,0,.318,.243,navy,'paint',12,.169);
      k.cyl(0,.781,0,.087,1.139,iron);
      k.plate(0,1.34,0,.644,.361,.508,teal);
      for(const a of sides){
        const x=.162*a;
        k.pipe([x,1.412,-.437],[x,1.412,.357],.137,navy,'paint',14,.098);
        k.mesh(orb,x,1.417,.364,.08,.08,.026,sky);
        k.mesh(ring,x,1.414,.366,.091,.091,.146,brass);
      }
    });
    k.travelPrint(-16,1.412,24.731,.954,8,pi);
    k.box(-16,.887,24.77,1.596,.079,.296,oak);
  }
  function beacon(k){
    k.at(33.5,0,21.6,0,()=>{
      for(let j=0;j<6;j++){
        const r=1.96-j*.163;
        k.cyl(0,.85+j*1.7,0,r,1.704,j%2?blue:lime,'concrete',24,r-.148);
        k.cyl(0,.053+j*1.7,0,r+.044,.112,j%2?navy:white,'paint',24);
        for(const a of sides)k.at(0,j*1.7,0,(a*(j%2?pi/2:pi)+(a<0&&j%2===0?pi:0)),()=>{
          k.window(0,.886,r-.024,.576,.89,0,'lit',navy,1);
        });
      }
      k.cyl(0,10.121,0,1.193,.393,navy,'paint',18,1.874);
      k.cyl(0,10.369,0,1.905,.139,white,'paint',18);
      k.cyl(0,11.174,0,.887,1.498,cream,'lit',18);
      for(let j=0;j<12;j++)k.at(0,0,0,j*pi/6,()=>{
        k.box(0,10.839,1.761,.053,.86,.058,iron);
        k.box(0,11.238,1.756,.971,.067,.068,blue);
        k.box(0,11.166,.922,.079,1.573,.078,navy);
        if(j%3===0)k.halo(0,11.24,.972,cream,4.625,.892);
      });
      k.cyl(0,11.909,0,1.207,.128,brass,'paint',20);
      k.cyl(0,12.422,0,1.251,.967,blue,'paint',20,.168);
      k.cyl(0,13.116,0,.039,1.112,iron);
      k.mesh(orb,0,13.688,0,.139,.129,.134,red,'lit');
      k.at(0,0,-1.919,pi,()=>{
        k.plate(0,1.173,.023,1.108,2.244,.136,blue,'wood',.138);
        k.mesh(ring,0,1.703,.136,.213,.213,.25,brass);
        k.box(.296,.976,.118,.179,.046,.106,amber);
        k.vent(0,.46,.124,.619,.251,0,4);
        k.lamp(0,2.491,.173,.7,0,cream,.83);
      });
    });
    k.window(7.491,1.236,11.969,1.941,.706,pi,'night',white,3);
    k.window(6.175,1.472,13.298,1.464,1.265,-pi/2,'night',white,3);
    k.box(7.511,2.869,13.227,3.172,.164,2.967,navy);
    k.cyl(7.521,3.436,13.275,.039,1.28,brass);
    k.box(7.822,3.79,13.269,.588,.323,.053,red);
  }
  function pottery(k,x,y,z,s,c){
    k.at(x,y,z,0,()=>{
      const levels=[[.169,0],[.186,.107],[.276,.349],[.272,.457],[.139,.589],[.14,.701],[.184,.748]];
      for(let j=1;j<levels.length;j++){
        const [a,b]=levels[j-1],[d,e]=levels[j];
        k.cyl(0,(e+b)*.5,0,a,e-b,c,'paint',14,d);
      }
      k.cyl(0,.754,0,.187,.041,brass,'paint',14);
      k.cyl(0,.776,0,.127,.012,ink,'paint',14);
      k.cyl(0,.392,0,.281,.093,c===white?blue:lime,'paint',14);
      for(const a of sides){
        k.mesh(ring,.213*a,.512,0,.12,.143,.136,c);
        k.cyl(0,.39+.065*a,0,.276,.026,navy,'paint',14);
      }
    },0,0,s);
  }
  function market(k){
    for(let i=0;i<6;i++)pottery(k,12.6+1.05*i,.95,-18.1,.8,[brick,blue,white,teal][i%4]);
    pottery(k,17.3,.872,-13.4,.8,brick);
    for(const [x,z,s] of [[10.4,-7.6,1.3],[21.7,-7.6,1.1],[10.3,-18,1.2]])pottery(k,x,0,z,s,brick);
    k.cyl(17.3,.86,-13.4,.497,.062,iron,'paint',18);
    k.board(16.108,.632,-17.658,4.747,.446,'CERÁMICA    •    1932',0,lime,blue);
    for(let i=0;i<5;i++){
      const x=-18.384+i*.757;
      k.cyl(x,1.02,-14.893,.337,.038,brick,'paint',12);
      k.mesh(orb,x,1.123,-14.893,.309,.127,.162,0xc57833,'paint',0,.296);
      for(const a of sides)k.mesh(orb,x+.098*a,1.234,-14.904-.033*a,.024,.022,.073,cream,'paint',0,-.27);
    }
    k.plate(-17,.636,-14.365,3.762,.662,.077,oak,'wood');
    k.sign(-17,.632,-14.301,3.503,.498,'FRESH   AT   DAWN',blue,white);
    for(const a of sides)k.box(-17+1.795*a,1.308,-15.321,.083,.623,.085,brass);
    k.box(-17,1.635,-15.02,3.763,.069,.796,oak,'wood');
    for(let i=0;i<4;i++){
      const x=-32.813+i*.71;
      k.cyl(x,1.234,14.705,.181,.12,blue,'paint',12,.224);
      k.cyl(x,1.306,14.705,.235,.056,lime,'paint',12);
      for(let j=0;j<7;j++){
        const a=j*pi/3;
        k.mesh(orb,x+Math.sin(a)*.112,1.346+(j===6?.047:0),14.707+Math.cos(a)*.112,.061,.069,.062,[0x81923b,0x493348,red,amber][i]);
      }
    }
    k.board(-31,.741,14.353,3.299,.572,'OLIVES   /   LEMON',pi,teal,white);
    for(const [i,x] of [-18.4,-16.4,-14.4].entries()){
      k.box(x,1.828,16.629,1.677,1.688,.113,oak,'wood');
      k.box(x,1.826,16.544,1.617,1.617,.073,white);
      k.travelPrint(x,1.829,16.496,1.405,[8,11,9][i],pi);
      k.lamp(x,2.857,16.519,.798,pi,cream,.483,1.015);
    }
    k.cyl(-14.5,1.067,12.3,.343,.154,navy);
    for(let j=0;j<3;j++)k.mesh(ring,-14.5+j*.072,1.53+j*.303,12.3,.374,.474,.84,brass,'paint',.37,j*1.07);
    k.mesh(orb,-14.5,1.969,12.3,.156,.156,.156,blue);
    for(const x0 of [10.4,18.8])for(const z of [8.2,16.8]){
      const s=z===8.2?1:-1;
      for(let j=0;j<5;j++)for(let u=0;u<3;u++){
        const x=x0+.391+.72*j,y=.62+.7*u;
        k.pipe([x,y,z],[x,y,z+.119*s],.304,oak,'wood',14);
        k.mesh(ring,x,y,z+.12*s,.273,.273,.419,iron);
        k.sign(x,y,z+.128*s,.369,.181,String(1983+j+u),null,cream,s<0?pi:0,false);
      }
    }
    // A shallow tiered basin keeps the original central column's silhouette.
    k.at(-8,0,-10,0,()=>{
      k.cyl(0,.573,0,1.28,.063,0x469cb9,'paint',24);
      k.cyl(0,.702,0,.421,.219,blue,'paint',16,.319);
      k.cyl(0,1.294,0,.297,1.077,sand,'stone',12,.203);
      k.cyl(0,1.879,0,.229,.38,lime,'stone',16,.814);
      k.cyl(0,2.052,0,.809,.087,blue,'paint',16);
      k.cyl(0,2.106,0,.731,.049,sky,'lit',18);
      for(let i=0;i<8;i++)k.at(0,0,0,i*pi/4,()=>{
        const at=t=>[0,2.142+.177*t-1.72*t*t,.781+.34*t];
        for(let m=0;m<7;m++)k.pipe(at(m/7),at((m+1)/7),.023,0x94e9ff,'lit',5);
        k.mesh(orb,0,.633,1.13,.121,.072,.126,0xcdedff);
      });
    });
    for(const x of [-28,-23.6,-19.2,-14.8]){
      k.box(x,4.73,-23.628,.445,.211,.439,teal);
      k.box(x,2.684,-23.629,.416,.556,.431,blue);
      if(x<-15)vine(k,x+2.165,5.298,-23.393,4.156,1.031);
    }
    for(const [x,y,z,w,a] of [[-31,5.797,-6.892,8,0],[-17,4.3,-6.84,7.1,0],[16,4.67,-6.861,8,0],[-30,4.338,6.924,8.63,pi],[-14.471,4.926,6.886,7.651,pi],[16.5,4.331,6.864,9,pi]]){
      k.at(x,y,z,a,()=>{
        for(const s of sides)vine(k,w*.388*s,.291,.032,w*.301,.764);
      });
    }
  }
  Art.worlds.gwcliff={
    streets:true,sky:['shore',0x4399d5,0x51abbd,.054,2,1.273,.358,1.016],
    light:{hemi:[0xfff4d9,0x9e9bb9,.839],sun:[0xffdfb3,.873,[-14,27,11]],fog:[0xb2d8e5,32,119]},
    build(k,w,root){
      Art.streets(k);strait(k,root);cottages(k);railway(k,root);
      instruments(k);market(k);beacon(k);
    }
  };
})();
