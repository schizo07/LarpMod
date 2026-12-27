// Whiteout Station. Follow the original level geometry so a lower tunnel
// stays distinct from a snow-covered wall even at the same map coordinates.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,sides=[-1,1];
  const white=0xeff7fc,snow=0xdceafa,ice=0x9cc5df,navy=0x25394d,ink=0x16202f;
  const steel=0x586f88,teal=0x40ffdd,amber=0xffab3c,orange=0xc46131,cyan=0x96e9ff;
  const silver=0xa9bed2,red=0xee4228,warm=0xffdd97;
  const stairs=[[-24,-17,0],[25,-22,-pi/2],[5,27,pi]],breaks=[[-12,-10],[13.5,5.5]];
  const crystal=new T.IcosahedronGeometry(1,0),sphere=new T.SphereGeometry(1,12,8);
  Art.surfaces.push((name,def,b)=>{
    if(name!=='station')return;
    const [x,y,z,w,h,d,c,flag]=b;
    if(flag===1&&Math.max(Math.abs(x),Math.abs(z))>42.7&&y>=4.4)return null;
    if(c===0xbccad8||c===0xa9bed2)return [c===0xbccad8?0x8296ad:0x577393,'alloy'];
    if(c===0x77838f)return [0x687992,'deck'];
    if(c===0x8b97a3&&y===4)return [0x7b8b9f,'works'];
    if(c===0x8b97a3||c===0x7b8895)return [c===0x8b97a3?0x8191a4:0x526c8a,'alloy'];
    if(c===0x3d4a5a)return [0x404f67,'works'];
    if(c===0xdff3ff||c===0xffe4b0)return null;
    if(c===0xd3e0eb&&y>4)return [0xb7cde5,'snow'];
    if(c===0xaebccb||c===0x9dacbc)return [0x889bae,'deck'];
    if(flag===1&&c===0xffb648&&y>=6.8)return null;
  });
  function lab(k,x,z,ry,w,h,title,dish){
    k.at(x,4.375,z,ry,()=>{
      k.box(0,h/2,0,w,h,8.1,0x7085a0,'alloy');
      k.box(0,h-1.321,.218,w+.41,2.5,8.35,navy,'works');
      k.box(0,h-.26,.316,w+.68,.261,8.4,orange);
      k.box(0,h+.211,.296,w+.881,.679,8.66,white,'snow');
      k.box(0,h-3.017,.387,w+.332,.374,8.716,ink);
      const n=Math.floor(w/2.167),span=w/n;
      for(let i=0;i<n;i++){
        const u=(i+.5)*span-w*.5;
        k.window(u,h-1.46,4.405,span-.271,1.647,0,i%3===0?'night':'lit',ink,2);
        k.box(u-span*.5,h-1.576,4.492,.128,2.701,.281,silver);
        if(i%3===1)k.halo(u,h-1.46,4.597,warm,2.757,.353);
        k.box(u,h-3.351,4.123,span-.171,.41,.136,steel);
      }
      for(const s of sides){
        k.window(s*(w/2+.218),h-1.492,.337,6.942,1.619,s*pi/2,'lit',ink,5);
        k.pipe([s*(w*.5-.419),.068,4.181],[s*(w*.5-.419),h-3.113,4.181],.236,0x687987,'works');
        k.box(s*(w*.5-.421),h+.793,3.985,.112,.846,.111,navy);
        k.cyl(s*(w*.5-.421),h+1.249,3.985,.126,.209,red,'lit',8);
      }
      k.board(0,h-4.492,4.196,Math.min(w-.74,10.42),1.632,title,0,navy,white,true);
      k.lamp(0,h-3.581,4.48,3.551,0,warm,.91,1.28);
      k.cyl(-w*.282,h+2.041,-1.643,.094,3.712,navy);
      k.cyl(-w*.282,h+3.931,-1.643,.201,.343,red,'lit');
      if(dish)Art.dish(k,0,h+.487,.07,.536,2.069);
      else{
        const dome=new T.IcosahedronGeometry(1,2);
        k.cyl(0,h+1.407,.077,3.939,1.754,steel,'works',24);
        k.mesh(dome,0,h+2.181,.071,3.824,3.553,3.824,snow,'alloy');
        k.cyl(0,h+2.217,.072,3.933,.261,orange,'paint',24);
        dome.dispose();
      }
    });
  }
  function turbine(k,root,x,z,h,ry){
    k.cyl(x,4.4+h*.499,z,.839,h,white,'alloy',14,.348);
    k.cyl(x,4.4+h*.732,z,.523,.906,orange,'paint',14,.509);
    k.at(x,h+4.4,z,ry,()=>{
      k.plate(0,0,-.137,1.473,1.551,3.661,white,'alloy');
      k.box(0,.836,-1.744,.104,.439,.124,ink);
      k.mesh(sphere,0,1.059,-1.744,.136,.128,.138,red,'lit');
    });
    Art.rotor(k,root,x+Math.sin(ry)*2.028,h+4.4,z+Math.cos(ry)*2.028,ry,.62,p=>{
      for(let j=0;j<3;j++)p.at(0,0,0,0,()=>{
        p.beam([0,.4,0],[.219,2.48,0],.517,silver,'paint',.383);
        p.beam([.22,2.442,0],[-.527,9.661,0],.848,white,'paint',.185);
        p.beam([-.526,9.61,0],[-.672,10.78,0],.818,orange,'paint',.181);
        p.beam([-.657,10.74,0],[-1.051,12.553,0],.423,white,'paint',.149);
      },0,j*2*pi/3);
      p.mesh(sphere,0,0,0,1.038,1.038,1.284,snow);
    },0,x*1.43);
  }
  function perimeter(k,root){
    k.backdrop(()=>{
      lab(k,4,-51,.006,23,9.4,'WHITEOUT   /   01',true);
      lab(k,-50,-17,pi/2,18.4,12.26,'RADOME    B',false);
      lab(k,51,19,-pi/2,16.5,10.12,'TELEMETRY',true);
      lab(k,-16,51,pi,19.641,8.617,'SOUTH    03',false);
      for(const a of sides){
        for(let j=0;j<4;j++){
          const x=(34+j*5.122)*a,z=(49.2-j*1.391)*a;
          Art.rock(k,x,4.41,z,6.2,5.6+k.r()*8.71,5.553,0x8eaccb,'snow');
          Art.rock(k,x+.315,8.551,z-.057,5.356,4+k.r()*5.41,5.225,0xdce8fa,'snow');
        }
        for(let j=0;j<21;j++){
          const u=-42+j*4.127;
          for(const [x,z] of [[u,a*45.31],[a*45.371,u]]) {
            k.mesh(crystal,x,5.851,z,2.335,2.519+k.r()*3.756,2.49,j%3?0x92b8d7:0xa9cce4,'snow',.168,k.r()*pi,.247*k.r()-.142);
            k.mesh(sphere,x,4.283,z,4.42,3.097,4.17,snow,'snow');
          }
        }
      }
      for(let j=0;j<35;j++){
        const a=j*2*pi/35,r=63.7+13*k.r();
        Art.tree(k,Math.cos(a)*r,Math.sin(a)*r,1.316+k.r()*1.255,false,4.4,true);
      }
    });
    for(const p of [[-62,22,25.371,1.079],[-42,-57,24.962,.765],[41,-53,18.7,-.527],[59,-26,26,-1.24],[43,55,26.7,3.912],[-52,59,21,2.671]])
      turbine(k,root,...p);
    for(const [x,y,z,w,h,d,c,flag] of k.def.boxes){
      if(flag||y!==4.4||c!==0xf1f7fc||Math.max(Math.abs(x),Math.abs(z))<41)continue;
      const a=w>d,dir=a?Math.sign(z):Math.sign(x);
      k.at(x,4.371,z,a?(dir>0?pi:0):(-dir*pi/2),()=>{
        k.box(0,h-.48,1.246,4.016,.889,.154,0xadcce6,'snow');
        k.mesh(sphere,0,h-.142,.157,2.85,.563,1.809,0xd1e5f8,'snow');
        if((x+z)%3<.8)k.mesh(crystal,.859,h-.417,1.044,1.011,.821,.376,ice,'snow');
      });
    }
  }
  function breach(k,x,z){
    for(let i=0;i<16;i++) {
      const a=pi*i/8,sx=Math.sin(a),sz=Math.cos(a);
      const d=Math.max(Math.abs(sx),Math.abs(sz));
      const xx=x+4.217*sx/d,zz=z+4.217*sz/d;
      k.mesh(crystal,xx,4.41,zz,.517,.183+k.r()*.172,.463,0x9abbd4,'snow',0,a,.109);
    }
    for(const a of sides) {
      k.box(x+3.499*a,4.126,z,.081,.172,4.58,navy,'works');
      k.box(x+3.45*a,4.214,z,.046,.038,4.57,amber,'lit');
      k.box(x,4.19,z+3.599*a,3.99,.104,.086,navy);
      k.hazard(x,4.429,z+3.758*a,3.42,.231,a>0?pi:0,-pi/2,0xf39925);
      k.box(x,4.412,z+3.781*a,3.981,.014,.342,ink);
      for(let j=0;j<15;j++){
        const len=.121+k.r()*.624,u=(j-7)*.282;
        k.cyl(x+3.521*a,4.117-len*.5,z+u,.008,len,0xbce1f2,'paint',5,.047+k.r()*.069);
      }
    }
    k.spill(x,1.676,z,0x84cffe,.845,5.17,4.36,5.192);
  }
  function flight(k,x,z,yaw,i){
    k.at(x,0,z,yaw,()=>{
      k.board(0,3.641,-.046,3.043,.456,'ASCENT    0'+(i+1),pi,navy,amber,true);
      k.box(0,3.653,-.042,3.158,.591,.161,navy,'works');
      k.pipe([0,3.444,-1.5],[0,4.006,-1.5],.021,ink);
      k.cyl(0,3.522,-1.5,.154,.147,navy,'paint',9,.062);
      k.cyl(0,3.188,-1.5,.137,.039,navy);
      for(const a of sides)k.box(a*.114,3.321,-1.5,.014,.253,.018,steel);
      k.lamp(0,3.844,-.536,1.947,pi,warm,.88,pi/2);
      for(let j=0;j<15;j++){
        const t=4.4*(j+1)/15;
        k.box(0,t-.033,j*.38-.002,3.144,.068,.053,steel);
        for(const a of sides)k.box(1.243*a,t+.009,j*.38+.019,.531,.019,.061,j%3?0xf1bf73:amber,'lit');
      }
      for(const a of sides){
        k.beam([1.565*a,.31,.01],[1.565*a,4.449,5.551],.071,amber,'lit',.069);
        k.beam([1.674*a,1.436,.021],[1.674*a,5.445,5.586],.119,navy);
        k.box(1.612*a,4.814,2.855,.058,.153,5.656,orange);
        k.box(1.79*a,5.416,2.852,.417,.128,5.734,steel,'works');
        k.cyl(1.78*a,6.948,5.699,.243,.167,navy);
        k.cyl(1.78*a,7.166,5.699,.18,.316,amber,'lit');
        k.cyl(1.78*a,7.377,5.699,.229,.108,steel);
        k.halo(1.78*a,7.199,5.699,amber,1.916,.92);
        k.spill(1.78*a,6.471,5.699,amber,.76,2.433,2.834,2.418);
      }
      k.hazard(0,4.427,5.97,3.057,.212,0,-pi/2);
      k.board(0,4.968,.023,2.795,.619,'STAIR    0'+(i+1),0,navy,amber,true);
      k.spill(0,2.831,2.961,warm,.616,3.189,3.017,3.319);
    });
  }
  function shaft(k,x,z,w,label) {
    const a=w*.5;
    k.at(x,0,z,0,()=>{
      k.cyl(0,3.616,2.6,.027,.779,ink);
      k.cyl(0,3.257,2.6,.197,.12,steel,'paint',9,.083);
      k.cyl(0,3.001,2.6,.137,.042,steel);
      for(const side of sides){
        k.at(0,0,side*(a+.2),side<0?pi:0,()=>{
          for(const y of [3.423,7.259]) {
            k.box(0,y,0,w+.31,.411,.177,navy,'works');
            k.box(0,y-.163,.113,w-.141,.048,.065,teal,'lit');
            k.sign(0,y+.041,.097,2.466,.293,'LIFT    /    '+label,navy,teal);
            k.spill(0,y-.644,.247,teal,.6,2.739,2.112,2.875);
            for(const s of sides)k.box(1.455*s,y+.024,.119,.338,.156,.06,teal,'lit');
          }
          for(const y of [0,4.4]){
            k.box(0,y+.012,.049,w-.042,.016,.301,ink);
            k.hazard(0,y+.026,.051,w-.109,.211,0,-pi/2,0x40decb);
            for(const s of sides) {
              k.box(1.859*s,y+.541,.103,.231,.984,.145,orange);
              k.box(1.852*s,y+1.685,.119,.077,.91,.07,teal,'lit');
              k.halo(1.852*s,y+2.09,.136,teal,.747,.497);
              k.box(1.852*s,y+2.48,.115,.323,.157,.179,steel);
            }
          }
        });
        for(const q of sides) {
          const u=(a+.152)*side,v=(a+.152)*q;
          k.pipe([u-.076*side,.013,v],[u-.076*side,7.49,v],.046,steel,'paint',8);
          k.pipe([u+.094*side,.013,v],[u+.094*side,7.49,v],.058,silver,'paint',8);
          k.box(u,7.399,v,.381,.259,.384,ink);
        }
        k.at((a+.239)*side,0,0,side*pi/2,()=>{
          k.box(0,5.457,0,3.421,.107,.131,steel);
          k.box(0,5.316,.015,3.421,.113,.117,teal,'lit');
          k.vent(0,4.981,.046,1.724,.356,0,4);
          for(const s of sides)k.box(1.329*s,4.921,.041,.208,1.003,.109,navy,'works');
          k.truss(0,7.264,.024,3.654,.368,.254,steel,12);
        });
      }
      k.box(0,7.437,0,3.081,.113,2.799,ink);
      for(const s of sides)k.box(s*1.262,7.347,0,.127,.048,2.617,teal,'lit');
      k.spill(0,6.528,0,teal,.584,2.396,3.328,2.198);
    });
  }

  // This is mounted on the live platform by the snow client. Its button
  // and original deck remain responsible for collision and state changes.
  Art.liftTrim=(parent,width)=>{
    const k=new Art.SetBuilder('station',{},{}),edge=width*.5-.116;
    for(const a of sides) {
      k.box(a*edge,.022,0,.083,.025,width-.24,ink);
      k.box(0,.022,a*edge,width-.28,.025,.086,ink);
      for(let j=-3;j<=3;j++){
        k.box(a*edge,.041,j*.39,.076,.022,.173,teal,'lit');
        k.box(j*.39,.041,a*edge,.171,.022,.083,teal,'lit');
      }
      k.box(a*.878,.027,0,.039,.013,2.348,silver);
      for(const b of sides)k.box(a*1.118,.027,b*1.11,.211,.017,.212,navy);
    }
    const px=width/2-.3;
    k.plate(px,.123,px,.34,.22,.321,steel);
    k.box(px,.941,px,.221,.193,.226,ink);
    k.box(px,.756,px,.195,.086,.195,amber);
    k.box(px,.489,px,.184,.213,.188,steel);
    k.cyl(px,1.121,px,.153,.053,ink,'paint',16);
    const g=new T.Group();g.name='Hoist / trim';k.finish(g);parent.add(g);
    return g;
  };
  function tunnels(k){
    let n=0;
    for(const b of k.def.boxes){
      const [x,y,z,w,h,d,c,f]=b;
      if(c===0xdff3ff||c===0xffe4b0){
        const color=c===0xffe4b0?warm:0xafdfff;
        k.box(x,3.926,z,2.013,.142,.389,navy);
        k.box(x,3.841,z,1.633,.045,.213,color,'lit');
        for(const a of sides)k.box(x+.836*a,3.854,z,.144,.123,.288,steel);
        k.spill(x,2.212,z,color,.653,4.391,4.127,4.291);
        if((x+z)%17===0)k.halo(x,3.766,z,color,1.5,.307);
      }
      if(f||y!==0||h!==4||Math.max(w,d)<1.9||!(c===0x8b97a3||c===0x7b8895))continue;
      const i=n++,u=(x>=0?'E':'W')+(z>0?'S':'N'),tint=i%3?cyan:amber;
      Art.faces(k,b,(len,h,s)=>{
        k.box(0,.188,.016,len-.019,.319,.075,navy);
        k.box(0,.33,.047,len-.027,.043,.066,steel);
        k.box(0,3.761,.063,len-.032,.381,.184,steel,'works');
        k.box(0,1.061,.017,len-.027,.036,.051,navy);
        for(const a of sides){
          k.box(a*(len*.5-.093),1.93,.038,.095,3.839,.09,navy);
          k.box(a*(len*.5-.093),1.933,.09,.042,3.766,.033,steel);
        }
        if((i+(s===1?1:0))%5===0) {
          k.box(0,2.171,.073,len*.597,1.173,.071,ink);
          k.vent(0,2.166,.128,len*.549,.986,0,6);
          k.box(0,2.871,.117,len*.538,.064,.042,tint,'lit');
        }else if((i+2*s)%7===0){
          k.console(0,2.283,.083,1.183,.818,'VENT  '+(i%9+1),0,tint);
        }else if(i%3===0){
          k.sign(0,2.535,.056,1.529,.743,u+'   '+String(1+i%8).padStart(2,'0'),null,0xe6f3ff,0,false);
          k.box(0,2.063,.041,1.39,.062,.052,tint,'lit');
        }
        if(i%4===1) {
          for(const a of sides) k.pipe([-len*.5,3.411+.116*a,.122],[len*.5,3.411+.116*a,.122],.074,a>0?orange:steel,'paint',7);
          k.box(.338,3.393,.143,.108,.592,.23,navy);
        }
      });
    }
    for(let i=0;i<4;i++)k.at(0,0,0,i*pi/2,()=>{
      for(let j=-4;j<=4;j++){
        const u=8.437*j;
        k.at(u,0,-39.979,0,()=>{
          k.box(0,.21,0,8.415,.416,.179,ink,'works');
          k.box(-4.149,1.971,0,.248,3.917,.321,steel,'alloy');
          k.box(0,3.662,.1,8.414,.256,.325,navy);
          k.box(0,1.101,.03,8.391,.161,.093,i%2?orange:teal);
          if(j%3===0){
            k.vent(.066,2.231,.061,3.272,1.037,0,7);
            k.console(-2.668,2.026,.1,1.262,.843,'PUMP   0'+(i+1));
          }else k.board(0,2.294,.073,3.515,.754,['NORTH','WEST','SOUTH','EAST'][i]+'   •   '+(j+5),0,navy,i%2?amber:cyan,true);
          k.lamp(.037,3.308,.231,2.166,0,i%2?warm:cyan,.722,1.156);
        });
      }
    });
  }
  function ruins(k){
    // Original wall lengths vary by seed. Leave their tops, end gaps and
    // low silhouettes intact, including the pieces used as crouching cover.
    let n=0;
    for(const b of k.def.boxes){
      const [x,y,z,w,h,d,c,f]=b;
      if(f||y!==4.4||h<1.19||Math.max(w,d)<1.921||!(c===0xbccad8||c===0xa9bed2))continue;
      const i=n++,paint=i%4?navy:orange;
      Art.faces(k,b,(len,h,s)=>{
        k.box(0,.181,.022,len-.064,.302,.099,navy,'works');
        k.box(0,h-.167,.032,len-.028,.117,.115,steel);
        k.box(0,h-.271,.046,len-.031,.069,.069,paint);
        for(const a of sides) {
          k.box(a*(len/2-.113),h*.499,.025,.117,h-.038,.084,paint);
          k.box(a*(len/2-.113),h*.49,.074,.055,h-.232,.038,silver);
        }
        if(h<1.61){
          k.box(0,.592,.035,len-.329,.153,.08,paint);
          k.box(0,.585,.095,len*.289,.053,.061,i%3?white:amber,'lit');
        }else if((i+s)%4===0){
          k.vent(0,h*.593,.062,len*.609,.77,0,5);
          k.box(0,h*.59+.466,.087,len*.703,.083,.151,white,'snow');
        }else if(i%3===0){
          const name=(x>0?'E':'W')+(z>0?'S':'N');
          k.box(0,h*.532,.045,len*.648,.643,.082,paint);
          k.sign(0,h*.534,.092,len*.582,.476,name+'   '+(i%8+1),null,white,0,false);
        }else{
          k.box(0,.59,.051,len*.813,.094,.075,i%2?orange:steel);
        }
      });
    }
  }
  Art.worlds.station={
    sky:['glacier',0x21457b,0x96b3d2,.179,2,1.28,.341,.926],
    light:{hemi:[0xc4dff8,0x8596ab,.733],sun:[0xffead4,.63,[14,18,9]]},
    build(k,w,root){
      perimeter(k,root);tunnels(k);ruins(k);
      for(const [i,s] of stairs.entries())flight(k,...s,i);
      for(const p of breaks)breach(k,...p);
      for(const [i,l] of k.def.lifts.entries())shaft(k,...l,i?'B':'A');
    }
  };
})();
