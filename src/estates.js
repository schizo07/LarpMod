// The four residences and workplaces. These share measured joinery, but
// differ in their centrepieces, rooflines, surrounding districts and light.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,tau=2*pi,sides=[-1,1];
  const oak=0x905835,walnut=0x4c2d24,iron=0x303043,cream=0xe4d8b8,brass=0xc09450;
  const slate=0x556474,glass=0x73d6e7,ice=0xc4e0ec,warm=0xffb357,wine=0x962d38;
  const orb=new T.SphereGeometry(1,16,9);
  const ring=new T.TorusGeometry(1,.042,6,32);
  function medal(k,x,y,z,r,color,ry=0) {
    k.at(x,y,z,ry,()=>{
      k.pipe([0,0,.017],[0,0,.081],r,walnut,'paint',20);
      k.mesh(ring,0,0,.086,r,r,r,color);
      for(let j=0;j<8;j++)k.at(0,0,0,0,()=>{
        k.plate(0,.414*r,.102,r*.177,r*.651,.047,color,'paint',.39);
      },0,j*pi/4);
      k.pipe([0,0,.121],[0,0,.149],.241*r,wine,'paint',10);
    });
  }
  function chandelier(k,x,y,z,r,drop) {
    k.at(x,y-drop,z,0,()=>{
      k.pipe([0,r*.065,0],[0,drop,0],.038,brass);
      k.cyl(0,drop-.05,0,.297,.136,brass,'paint',10,.164);
      k.mesh(ring,0,0,0,r,r,r,brass,'paint',pi/2);
      for(let j=0;j<12;j++){
        const a=tau*j/12,u=r*Math.sin(a),v=r*Math.cos(a);
        if(j%3===0)k.pipe([0,drop*.724,0],[u,.075,v],.018,brass,'paint',6);
        k.cyl(u,.051,v,.109,.084,brass,'paint',9);
        k.cyl(u,.201,v,.046,.251,cream,'paint',8);
        k.mesh(orb,u,.396,v,.051,.127,.051,0xffda7c,'lit');
        k.halo(u,.421,v,warm,1.37,.913);
        k.pipe([u,-.03,v],[u,-.147,v],.015,brass);
        k.cyl(u,-.239,v,.012,.19,ice,'paint',5,.065);
      }
      k.mesh(orb,0,-.031,0,r*.32,.277,r*.32,0xffbb67,'lit');
      k.cyl(0,.09,0,r*.365,.09,brass);
      k.halo(0,-.282,0,warm,4.711,1.073);
      k.spill(0,-.153,0,warm,.893,r*3.2,3.9,r*3.2);
    });
  }
  function trees(k,extX,extZ,snow=false){
    k.backdrop(()=>{
      for(let i=0;i<60;i++){
        const a=i*tau/60,x=Math.cos(a),z=Math.sin(a);
        const r=Math.min(extX/Math.abs(x),extZ/Math.abs(z))+k.r()*8;
        Art.tree(k,x*r,z*r,1.234+k.r()*1.536,!snow&&i%3===1,0,true);
      }
    });
  }
  function fenceFinish(k) {
    for(const [x,y,z,w,h,d,c,f,kind] of k.def.boxes){
      const len=Math.max(w,d),thin=Math.min(w,d);
      if(f||h<.57||h>1.86||len<1.243||thin>1.05)continue;
      if(kind==='grass'){
        const steps=Math.ceil(len/1.241);
        k.at(x,y+h,z,w>d?0:pi/2,()=>{
          for(let j=0;j<steps;j++)Art.bush(k,(j+.5)*len/steps-len*.5,-.391,0,.782,0x9bc385);
        });
      }else if(thin<=.303 && (kind==='wood'||kind==='metal'||kind==='stone')){
        k.at(x,y,z,w>d?0:pi/2,()=>{
          k.box(0,h+.011,0,len,.072,thin+.073,kind==='wood'?oak:slate);
          const n=Math.ceil(len/2.432);
          for(let j=0;j<=n;j++){
            const x=(j/n-.5)*(len-.133);
            k.box(x,h*.505,0,.125,h+.115,thin+.061,c);
            k.box(x,h+.078,0,.153,.077,thin+.104,kind==='wood'?brass:cream);
          }
        });
      }
    }
  }
  Object.assign(Art,{chandelier,medal,treeRing:trees,fenceFinish});
  Art.surfaces.push((name,def,[x,y,z,w,h,d,c,f,kind])=>{
    if(name==='manor' && f===1 && ((c===0xd4af37 || c===0xffe2a8) && y>=6 || c===0x3a3236 && y>7.9))return null;
    if(name==='house' && f===1 && y>=9.45 && c===0x6b4034)return null;
    if(name==='lodge'){
      if(x===-12 && z===18 && c===0xffffff)return null;
      if(kind==='grass')return [0xd5e4ec,'snow'];
      if(f===1 && ((y>=6.85 && w>22) || y<1.18 && x===7.5 && z===4 || x===-12 && z>=17 && z<=19))return null;
    }
    if(name==='office' && y===9.9 && w>15 && d>6 && c===0x8fc4e0)return [0x567989,'alloy'];
  });

  function runner(k,x,y,z,w,d,rise,angle) {
    k.at(x,y,z,angle,()=>{
      k.box(0,.008,0,w,.017,d,wine,'carpet');
      k.box(0,-rise*.5,d*.5+.004,w,rise,.013,0x772535,'carpet');
      for(const s of sides){
        k.box(s*(w*.5-.071),.019,0,.037,.006,d,brass);
        k.box(s*(w*.5-.071),-.146,d*.5+.014,.037,rise,.008,brass);
      }
      k.pipe([-.53*w,.021,-d*.5+.022],[.53*w,.021,-d*.5+.022],.019,brass,'paint',7);
    });
  }
  function manor(k,w,root) {
    trees(k,43,35);
    fenceFinish(k);
    Art.weather(k,root,'dust',537);
    chandelier(k,0,7.556,1,1.221,1.604);
    for(let i=0;i<7;i++) runner(k,0,.32+i*.3,3.2-i*.4,1.801,.401,.299,0);
    k.rug(0,.023,4.629,1.801,2.453,wine);
    k.rug(0,2.103,-.299,10.32,1.438,wine);
    for(const s of sides) {
      for(let i=0;i<6;i++)runner(k,s*(5.4+i*.4),2.4+i*.3,-.3,1.439,.402,.299,-s*pi/2);
      k.at(s*3.312,0,.615,0,()=>{
        k.box(0,1.039,.015,3.546,1.971,.063,0x825238,'wood');
        for(let j=-1;j<=1;j++){
          k.box(j*1.092,1.031,.064,1.041,1.629,.043,walnut,'wood');
          k.box(j*1.092,1.031,.09,.918,1.468,.03,0x73422c,'wood');
          k.box(j*1.092,1.04,.12,.093,1.238,.056,0x552c21);
        }
        k.box(0,1.929,.069,3.579,.107,.134,brass);
        k.lantern(-1.41*s,1.62,.114,0,warm,brass);
        k.spill(0,.249,.481,warm,.446,2.28,1.894,1.294);
      });
      if(s===1) for(const z of [-1.501,3.501]){
        k.box(0,4.905,z,15.209,.084,.174,brass);
        k.box(0,4.086,z,15.234,.063,.168,oak);
        for(let j=-7;j<=7;j++){
          k.box(j,4.409,z,.099,.93,.165,oak);
          k.box(j,4.816,z,.138,.116,.198,brass);
        }
      }
      for(const z of [-1.238,.661])for(let j=0;j<6;j++){
        k.box(s*(5.404+.4*j),1.391+.151*j,z,.271,1.663+.3*j,.114,0x774932,'wood');
        k.box(s*(5.404+.4*j),2.271+.3*j,z,.39,.048,.131,brass);
      }
      k.spill(s*3.712,2.44,.531,warm,.576,3.162,2.643,2.589);
      k.frameArt(s<0?-3.53:2.966,2.081,-4.864,2.104,1.56,s<0?'steeples':'autumn',0,brass,true);
      k.frameArt(s<0?-2.518:3.252,5.933,-4.86,2.861,1.898,s<0?'autumn':'steeples',0,brass,true);
      k.frameArt(s<0?-2.602:3.238,5.949,5.862,2.847,1.952,s>0?'autumn':'steeples',pi,brass,true);
      k.lantern(s<0?-4.332:1.539,5.951,-4.845,0,warm,brass);
      k.lantern(s<0?-4.823:1.04,2.166,-4.855,0,warm,brass);
      k.board(s*3.039,4.491,-1.433,2.584,.479,s>0?'EAST  WING':'WEST  WING',0,walnut,bone,true);
      k.lantern(s*3.884,2.64,15.218,0,warm,brass);
      for(const dx of [4.011,11.337,19.891]) {
        k.box(s*dx,3.989,15.272,.493,7.865,.343,0x938374,'stone');
        for(const y of [.287,3.807,7.428])k.box(s*dx,y,15.326,.702,.382,.52,cream,'stone');
      }
      k.box(s*4.152,4.435,18.516,.284,1.127,.309,0xc7b9a2,'stone');
      k.mesh(orb,s*4.152,5.073,18.52,.169,.211,.169,brass);
      k.lampPost(s*6,0,25.634,2.754,warm);
      k.spill(s*3.551,.256,16.624,warm,.87,3.651,3.76,3.558);
      k.cyl(s*16.461,10.571,-5,.716,5.095,0x67453e,'brick',8);
      k.cyl(s*16.461,13.089,-5,.959,.343,iron,'stone',8);
    }
    // The gallery landing is only 2.1 m below this fascia. Keep it shallow.
    k.box(0,3.813,-1.532,15.233,.233,.265,oak,'wood');
    k.box(0,3.743,-1.383,15.223,.058,.043,brass);
    k.spill(0,1.066,2.156,0xf09a58,.683,3.4,3.073,3.413);
    k.spill(0,2.982,-1.636,0xffba72,.596,3.142,2.047,3.46);
    k.rug(-17.429,.023,10.523,5.277,5.61,0x643049);
    for(const a of sides)k.lantern(-17.5+a*1.837,2.059,14.939,pi,warm,brass);
    for(const x of [-7.407,-4.702,-1.977,1.977,4.702,7.407]){
      k.box(x,7.426,.418,.199,.244,10.793,walnut,'wood');
      k.box(x,7.289,.418,.223,.038,10.713,brass);
    }
    k.rug(0,.023,10.441,3.425,8.411,wine);
    k.roof(0,8.091,0,31.611,45.169,5.47,0x463849,'works',pi/2,0x74645a);
    k.roof(0,7.999,16.281,10.347,4.861,3.142,0x4c3740,'works',0,0x82664b);
    k.clock(0,9.3,18.835,.948,0,walnut,bone);
    k.board(0,4.395,18.532,6.241,.771,'RAVENHILL',0,walnut,0xffd084,true);
    for(const s of sides)k.lantern(s*3.56,4.486,18.546,0,warm,brass);
    k.lantern(0,6.265,15.235,0,warm,brass);
    k.roof(-29,3.465,24,8.94,8.93,2.672,iron,'works');
    k.cyl(0,.518,26,1.65,.069,0x456977,'paint',24);
    k.cyl(0,1.836,26,.312,.451,0x8f7b6c,'stone',16,.944);
    k.mesh(orb,0,2.171,26,.398,.511,.398,brass);
    for(const s of sides) k.lantern(25.712+s*3.227,8.594,-6.462,0,warm);
    k.truss(25.728,10.511,-10,7.328,.341,.358,iron,7);
    for(const s of sides)k.box(25.728+s*3.492,9.699,-10,.177,1.816,.178,iron);
  }

  const bone=0xf6e0ad;
  function office(k){
    // Central light well and the three-floor directory. Keep its rectangular
    // opening clear at every level, including the camera path on the roof.
    for(const s of sides) {
      for(const y of [3.3,6.6,9.9]){
        k.box(0,y-.147,s*3.491,16,.264,.117,0x283444);
        k.box(0,y-.086,s*3.423,15.981,.047,.036,0x94dddf,'lit');
        k.box(s*7.957,y-.144,0,.121,.255,6.923,iron);
        k.box(s*7.882,y-.093,0,.027,.048,6.871,0x71e2e0,'lit');
        if(y<9) {
          for(let j=-8;j<=8;j++)k.box(j*.983,y+.579,s*3.552,.064,1.039,.16,slate);
          k.box(0,y+1.01,s*3.55,15.98,.079,.187,iron);
          k.box(s*8.045,y+1.012,0,.187,.081,7.082,iron);
          k.board(0,y+.533,s*3.462,5.459,.748,y<4?'02     /     STUDIO':'03     /     ACCOUNTS',s>0?pi:0,0x122f3a,0x82e3d5,true);
        }
        k.spill(s*6,y-.437,0,glass,.462,4.924,2.615,4.124);
      }
      k.box(s*22.105,10.983,0,.223,.095,27.969,steel);
    }
    for(const [x,y,z,w,h,d] of k.def.boxes) {
      if(y!==0 || z!==-6 || d!==.25 || w<3.7 || h<3)continue;
      const size=w-.164;
      k.at(x,0,-5.865,0,()=>{
        k.box(0,1.527,.035,size,2.264,.083,0x4b6471,'alloy');
        k.board(0,1.812,.083,Math.min(size-.341,5.712),.749,x<0?'BRIGHTSIDE':'STUDIO    /    01',0,0x142c38,0xc6f3ef,true);
        k.lamp(0,2.511,.111,size*.512,0,glass,.566);
        k.spill(0,.221,.354,glass,.436,2.334,2.169,2.473);
      });
    }
    for(const level of [3.3,6.6]){
      for(const b of k.def.boxes){
        const [x,y,z,w,h,d]=b;
        if(y!==level || h!==3.05 || d!==.25 || Math.abs(z)!==6 || w<2.894 || Math.abs(x)>13)continue;
        k.at(x,y,z-z/40,z>0?pi:0,()=>{
          for(let i=0;i<4;i++)k.box((i-1.5)*(w-.214)/4,1.884,.012,(w-.279)/4,.856,.049,i%2?0x617680:0x829498,'alloy');
          k.box(0,1.406,.023,w-.137,.048,.078,glass,'lit');
        });
      }
    }
    // Lit polycarbonate roof well below the solid skylight. The upper roof
    // remains a level surface from the stair access to all four parapets.
    k.box(0,9.598,0,15.922,.053,6.853,0xa3ccda,'lit');
    for(let j=-6;j<=6;j++) {
      k.box(j*1.281,9.513,0,.109,.178,7.113,iron);
      k.box(j*1.281,10.017,0,.093,.028,6.831,steel);
    }
    for(let j=-2;j<=2;j++)k.box(0,9.46,j*1.632,15.974,.105,.072,iron);
    k.sunPatch(-1,.037,-3.322,8.162,6.074,0,0x48667d,6);
    k.spill(0,.091,0,glass,.174,7.342,7.341,4.962);
    for(let i=-3;i<=3;i++){
      const x=i*1.763,z=1.267*Math.cos(i*.683),h=6.347+1.034*Math.cos(i*1.16);
      k.pipe([x,9.519,z],[x,h,z],.017,iron,'paint',5);
      const r=.414+(i%2===0?.16:0);
      k.mesh(ring,x,h,z,r,r*1.1,r,0xc5fffb,'lit',.54,i*.174,-.2);
      k.halo(x,h,z,0x64cce9,1.836,.356);
    }
    // Lobby floor inlay and concierge wall
    for(let j=0;j<2;j++)k.mesh(ring,0,.026,-.413,1.93+j*.187,1.93+j*.187,.264,j?iron:0x469088,'paint',pi/2);
    k.sign(0,.044,-.572,3.112,.812,'BRIGHTSIDE',null,0x0b3341,0,false,-pi/2);
    k.board(-9,3.302,15.137,6.754,.485,'BRIGHTSIDE',0,0x21364a,0x8ce5db,true);
    for(let i=-2;i<=2;i++) k.box(-9+i*1.317,2.964,14.722,1.333,.115,1.083,iron);
    for(const s of sides) for(let j=-2;j<=2;j++){
      const x=j*10.7;
      k.box(x,5.574,14.31*s,.327,11.148,.294,slate,'works');
      k.box(x,5.674,14.468*s,.095,10.759,.027,glass,'lit');
    }
    for(let j=0;j<17;j++)Art.bush(k,-13.85+1.728*j,.613,18,.785,0xa6c6a2);
    for(let i=0;i<6;i++) Art.tuft(k,-15.32+i*.9,10.443,-8,.72);
    k.backdrop(()=>{
      for(const s of sides) {
        for(let n=0;n<7;n++)Art.tower(k,-50+n*16.5,s*(39+12*k.r()),9+k.r()*6,40+k.r()*28,2);
        for(let n=0;n<4;n++)Art.tower(k,s*(46+8*k.r()),-28+n*17.5,11+k.r()*6,41+k.r()*36,2);
      }
    });
  }
  const steel=0x879599;
  function house(k){
    trees(k,36,29);
    fenceFinish(k);
    k.roof(-8.31,6.801,0,18.601,25.454,3.69,0x6a4543,'wood',0,0xbb7355);
    k.roof(7,9.468,-3,13.283,15.316,2.67,0x684946,'wood',0,0xc28163);
    k.roof(9.33,6.787,8.531,17.152,8.02,2.31,0x674342,'wood',0,0xc28163);
    k.box(-10.47,9.717,-3,1.289,4.757,1.173,0xaa6044,'brick');
    k.box(-10.47,12.067,-3,1.499,.268,1.334,cream);
    for(const s of sides){
      k.box(0,3.239,s*12.298,34.794,.284,.215,cream);
      for(const x of [-16.875,-9,-3,4,10,16.877]){
        k.box(x,3.336,s*12.244,.223,6.603,.234,0xe7c6a5);
        k.box(x,.231,s*12.311,.326,.436,.311,0x675245,'stone');
      }
      k.lantern(-6+s*1.472,1.971,12.235,0,0xffc268,iron);
      k.box(-6+s*1.844,2.621,12.534,.131,.167,.832,cream);
      k.beam([-6+s*1.844,2.027,12.324],[-6+s*1.844,2.633,12.968],.092,cream);
      k.lantern(17.24,2.134,7.25+1.422*s,pi/2);
    }
    k.roof(-6,2.717,12.728,4.677,1.446,.83,0x734840,'wood',0,cream);
    k.board(-6,2.494,12.219,1.19,.207,'Nº  28',0,iron,bone);
    k.rug(-6,.024,9.634,1.782,4.349,0x4e6881,0,bone);
    k.rug(-6,.023,1.79,1.779,2.541,0x514c67);
    for(const [x,z,angle] of [[-8.87,-3.238,pi/2],[-3.13,.578,-pi/2]]) {
      k.at(x,0,z,angle,()=>{
        for(let i=-1;i<=1;i++) k.frameArt(i*.879,1.883-.174*i,0,.558,.691,i<0?'seaport':'autumn',0,brass);
      });
    }
    // Back of the staircase is a shallow, fitted hall bookcase.
    k.library(-6,.046,.198,1.274,1.28,3,0,walnut);
    k.clock(-6,1.972,.201,.405,0,walnut,bone);
    k.box(-6,1.448,.223,1.363,.11,.307,oak,'wood');
    k.box(-6,2.602,.215,1.381,.154,.226,walnut,'wood');
    k.lamp(-6,2.513,.281,.743,0,0xffd498,.68,pi/2);
    for(const s of sides)k.box(-6+.584*s,1.946,.215,.088,1.118,.143,oak);
    k.spill(-6,1.614,-1.925,0xffbb7a,.641,3,2.467,3.917);
    k.spill(-6,.341,4.811,0xffce88,.582,3,2.223,3.447);
    // Terraced garden. Use the actual box tops for the beds.
    for(const [x,y,z,w,h,d,c,f,t] of k.def.boxes){
      if(t==='dirt'&&x>7&&w<4&&d<5)for(let i=0;i<4;i++)Art.tuft(k,x+.12,y+h,z+d*(i/4-.375),.576);
      if(x===-6 && w===1.3 && d===.38){
        k.box(x,y+h+.006,z,.84,.013,.361,0x476563,'carpet');
        k.box(x,y+h-.147,z-.194,.84,.291,.014,0x394956);
        k.pipe([x-.487,y+h+.018,z+.167],[x+.487,y+h+.018,z+.167],.014,brass);
      }
    }
    for(let i=0;i<13;i++) {
      const x=17.49+i*.56;
      k.box(x,.305,3.544,.025,.013,13.461,0x623821);
    }
    k.cable([17.345,4.491,2.31],[17.323,4.462,10.375],1.064,.022,iron);
    for(let j=1;j<9;j++){
      const t=j/9,y=4.462-4.25*t*(1-t);
      k.cyl(17.33,y-.089,2.31+8.065*t,.074,.154,0xffcc79,'lit',8);
      k.halo(17.33,y-.109,2.31+8.065*t,warm,1.43,.656);
    }
  }

  function snowman(k,x,y,z,s=1){
    k.at(x,y,z,0,()=>{
      for(const [r,h] of [[.582,.454],[.441,1.212],[.306,1.78]])k.mesh(orb,0,h,0,r,r*.971,r,0xd9edf4,'snow');
      for(const a of sides){
        k.mesh(orb,a*.117,1.831,.282,.037,.044,.034,iron);
        k.pipe([a*.201,1.33,0],[a*.724,1.491,-.115],.039,walnut);
        k.pipe([a*.57,1.418,-.102],[a*.671,1.626,.051],.024,oak);
      }
      k.cyl(0,2.014,0,.379,.068,iron);
      k.cyl(0,2.183,0,.234,.287,iron);
      k.cyl(0,2.099,0,.239,.072,wine);
      k.pipe([0,1.764,.272],[0,1.754,.515],.046,0xed753a,'paint',8,.002);
      k.cyl(0,1.539,0,.317,.149,wine,'paint',15,.293);
      k.box(.149,1.413,.338,.148,.34,.089,wine,'paint',-.199,0,.116);
      for(const y of [1.129,1.31])k.mesh(orb,0,y,.434,.036,.036,.031,iron);
    },0,0,s);
  }
  Art.snowman=snowman;
  function lodge(k,w,root){
    trees(k,36.5,29,true);
    fenceFinish(k);
    Art.weather(k,root,'snow',2310);
    snowman(k,-12,.018,18);
    k.roof(0,6.891,0,27.295,34.592,4.114,0xe8f3f8,'snow',pi/2,0x634330);
    k.roof(3.5,6.812,13.644,10.371,5.811,2.929,0xe3edf7,'snow',0,walnut);
    for(const [x,z,w,d,side,label] of [[-27,-14,8.9,7.82,1,'SKI HIRE'],[27,13,7.9,7.92,-1,'SAUNA']]){
      k.roof(x,2.981,z,d,w,1.839,0xe0eefa,'snow',pi/2,walnut);
      k.board(x+side*w*.473,2.452,z,2.202,.291,label,side*pi/2,walnut,bone,true);
      for(const s of sides)k.window(x,1.447,z+s*(d*.5-.287),2.144,.982,s>0?0:pi,'lit',walnut,3);
    }
    for(const s of sides){
      if(s===1)for(const x of [0.481,2.633,4.768,6.784]){
        k.box(x,3.787,15.442,.201,1.057,.188,oak,'wood');
        k.box(x,4.315,15.455,.277,.063,.277,ice,'snow');
      }
      for(const x of [2.458,12.54]) {
        k.box(x,5.308,4+s*4.471,.249,2.246,.237,walnut,'wood');
        k.beam([x,5.154,4+s*4.471],[x+(x<6?1.081:-1.081),6.231,4+s*4.471],.174,oak);
      }
    }
    for(const z of [-.348,2.28,5.405,8.33])k.box(7.476,6.232,z,17.041,.207,.236,walnut,'wood');
    k.box(7.5,9.892,4,3.199,3.386,1.897,0x7d7168,'stone');
    k.box(7.5,11.631,4,3.416,.24,2.043,ice,'snow');
    k.cyl(7.5,11.887,4,.572,.392,iron);
    for(const s of sides){
      for(const y of [3.267,6.489]){
        k.box(0,y,s*12.428,33.51,.217,.241,walnut,'wood');
        k.box(0,y+.136,s*12.434,33.57,.067,.289,ice,'snow');
      }
      for(const x of [-16,-8,-1,8,16]){
        for(const t of sides)k.beam([x,5.568,s*12.506],[x+t*1.271,6.492,s*12.506],.132,walnut);
        k.lantern(x,2.448,s*12.511,s<0?pi:0,warm,walnut);
      }
      k.lantern(3.5+4.106*s,2.577,15.538,0,warm,walnut);
      k.box(3.5+4.106*s,5.586,15.345,.21,2.701,.226,0x523325,'wood');
      k.beam([3.5+4.106*s,5.684,15.358],[3.5+2.951*s,6.884,15.358],.174,walnut);
      for(let j=0;j<6;j++)k.cyl(3.5+s*(j+.5)*.827,6.762-.391*(j%2),16.51,.019,.462+k.r()*.351,ice,'paint',6,.11);
      // Heavy fireplace piers. Keep the walk around both sides clear.
      for(const px of [6.292,8.708]){
        k.box(px,.247,4+s*1.016,1.078,.393,.111,0x625348,'stone');
        for(const py of [.672,1.235,1.629]) k.box(px,py,4+s*1.018,.924,.069,.103,0xa48b72,'stone');
      }
      k.box(7.5,2.139,4+1.113*s,3.71,.378,.433,walnut,'wood');
      k.box(7.5,2.347,4+1.124*s,3.797,.068,.467,0xad7447);
      medal(k,7.5,3.197,4+1.03*s,.661,brass,s>0?0:pi);
      for(const t of sides)k.lantern(7.5+t*1.283,3.031,4+1.012*s,s>0?0:pi,warm,walnut);
      for(let i=0;i<4;i++)k.pipe([6.938,.247+i*.033,4+s*.22],[8.036,.33+i*.041,4+s*.254],.075,walnut,'wood',7);
      k.rug(7.5,.024,4+2.675*s,3.631,1.35,wine);
      k.spill(7.5,.57,4+s*1.194,0xff823c,1.168,3.674,2.947,3.791);
      k.halo(7.5,.65,4+s*.519,0xff8f39,4.922,1.385);
    }
    k.board(3.5,4.012,15.558,6.712,1.127,'FROSTPEAK   LODGE',0,0x342620,0xffda90,true);
    k.box(3.5,3.437,15.634,7.545,.166,.311,oak,'wood');
    k.box(3.5,4.686,15.624,7.644,.172,.322,ice,'snow');
    k.lamp(3.5,3.306,15.68,3.612,0,warm,.573,pi/2);
    k.spill(3.5,.291,15.953,warm,.756,4.794,3.303,3.732);
    medal(k,3.5,7.963,16.714,.979,brass);
    for(let j=0;j<18;j++){
      const a=j*2.399,b=7.5+Math.sin(a)*.476,z=4+Math.cos(a)*.29;
      k.pipe([b,.31,z],[b+.174*Math.sin(a),.476+k.r()*.817,z+.096*Math.cos(a)],.129,j%3===0?0xffecd5:0xff903d,'lit',7,.009);
    }
    k.lamp(7.5,1.66,4,1.55,0,warm,.772,pi/2);
    k.board(27,3.119,-16.89,6.432,.947,'NORTH  LIFT',0,0x9b3133,cream,true);
    k.roof(27,3.28,-20,8.638,6.539,1.426,0xd8ecf7,'snow',0,0xb33327);
    for(const x of [18,4,-10])for(const s of sides){
      const z=-20.5+1.3*s;
      k.pipe([x,6.26,z-.133],[x,6.26,z+.133],.22,iron,'paint',10);
      k.beam([x,4.859,-20.5],[x,6.183,z],.143,slate);
      k.box(x,2.115,-20.5,.543,.211,.548,wine);
    }
    for(const z of [-21.8,-19.2]) {
      k.cable([-32,6.461,z],[-62,21.43,z],2.14,.031,iron,'paint',18);
      for(let x=-25;x<22;x+=9)for(const a of sides){
        k.beam([x,5.511,z],[x+.78*a,5.153,z],.045,iron);
        k.box(x+.747*a,4.916,z,.047,.521,.452,iron);
        k.pipe([x+.745*a,4.847,z+.18],[x+.745*a,5.174,z+.18],.031,iron);
      }
    }
    k.spill(27,.685,-20.5,warm,.567,6.05,3.592,5.051);
  }

  Object.assign(Art.worlds,{
    manor:{sky:['autumn',0x493551,0x51343e,.66,2,1.19,.391,.729],
      light:{hemi:[0xffdeca,0x685369,.798],sun:[0xffae67,.733,[-25,15,18]],fog:[0x91606a,31,104]},build:manor},
    house:{sky:['borough',0x65a2c8,0x78856e,.62,2,1.36,.41,1.03],
      light:{hemi:[0xfff1d7,0xa6a6b1,.96],sun:[0xffce88,.851,[-21,19,5]]},build:house},
    office:{sky:['borough',0x7390b6,0x657996,.19,2,1.293,.429,.92],
      light:{hemi:[0xd6f0ff,0x75899b,1.06],sun:[0xffe4bd,.73,[11,21,13]],fog:[0xc3d3df,27,97]},build:office},
    lodge:{sky:['glacier',0x316f98,0xb6d4df,.519,2,1.23,.398,.932],
      light:{hemi:[0xe5f6ff,0x8096b7,.942],sun:[0xffddaa,.761,[-17,21,13]],fog:[0x9fbad5,35,122]},build:lodge}
  });
})();
