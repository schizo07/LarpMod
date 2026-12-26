// The eight terrestrial runs. Shared physics and signs, different architecture,
// ground treatments, scale cues, weather, night palettes and silhouettes.
(function () {
  'use strict';
  const { Art }=window.LM, T=window.THREE;
  const PI=Math.PI, sides=[-1,1], ink=0x181927, steel=0x485160, brass=0xd2883d;
  const warm=0xffc36b, ivory=0xeae1cb, pink=0xff409b, cyan=0x6aeefc, snow=0xe8f7ff;
  function course(id,tag,skin,tread,colors,sky,hemi,sun,fog,build) {
    const [wall,path,beam,walk,iron,edge,rail,lens,glow]=colors;
    Art.courses[id]={tag,skin,tread,wall,path,beam,walk,iron,edge,rail,lens,glow};
    Art.worlds[id]={sky,light:{hemi,sun,fog},pit:true,build};
  }
  course('lava','MELT SHOP','works','deck',
    [0x865444,0x786262,0x594950,0x676070,0x46363b,0xe6933e,0xffb539,0xff8142,0xffd380],
    ['furnace',0x210c19,0x471114,.13,2,1.26,.422,.78],
    [0xc4938c,0xff6126,.59],[0xffb384,.72,[-12,14,12]],[0x5a2321,18,99],furnace);
  course('relay','NIGHT LINE','alloy','tile',
    [0x382f5d,0x756483,0x55758f,0x5d5276,0x28203d,pink,cyan,0xff52b8,0xffaf75],
    ['midnight',0x0c0926,0x130721,.11,2,1.4,.54,.69],
    [0xb7bbff,0x884cbe,.62],[0xc9dcff,.48,[-8,15,-12]],[0x392048,17,109],neon);
  course('glacier','ICE LAB','alloy','snow',
    [0x90b9ce,0xafc8dc,0x9adcfe,0xaeccd8,0x405975,0xe2f9ff,0xff8837,0x74eaff,0xffc069],
    ['glacier',0x124569,0x476f9f,.154,2,1.42,.346,.88],
    [0xceefff,0x738bbf,.85],[0xfff5dd,.46,[12,15,-1]],[0x8caecc,15,99],polar);
  course('harbor','QUAY  03','works','wood',
    [0x415e75,0xecbd89,0xd59a5e,0x9d8666,0x354856,0xe9cc88,0xf88e34,0xffdd92,0xffd695],
    ['seaport',0x4377a2,0x365b76,.19,2,1.25,.328,1,'inland'],
    [0xffe9cb,0x6d7d9e,.81],[0xffc788,.77,[-17,10,8]],[0xcea98d,26,132],quay);
  course('sky','AIR POST','alloy','tile',
    [0xeeeeeb,0xbcb8b3,0x91a6cf,0x95a4b6,0x50607c,0xe89433,0xbe4535,0x8dd9ff,0xffbe62],
    ['stratus',0x2363ac,0xc9d8f3,.127,2,1.62,.478,.99],
    [0xfffaff,0x91aac7,.81],[0xfff6d6,.62,[8,19,6]],[0xcbdaf6,27,139],airfield);
  course('temple','CITADEL','stone','stone',
    [0x87855b,0xb7ac7c,0xab975a,0x918355,0x626248,0xc6ae68,0xffba42,0x76efbd,0xffba52],
    ['temple',0x3b7f77,0x376352,.092,2,1.32,.417,.91],
    [0xfff6dc,0x405d4a,.76],[0xffe78d,.84,[-21,13,8]],[0x8ba77a,14,92],citadel);
  course('clockwork','WEST BELFRY','stone','wood',
    [0x9a785c,0xa47f56,0xb98449,0x9e6740,0x473641,0xd39c53,0xffb851,0xffc27e,0xffcf84],
    ['steeples',0x262438,0x76495b,.134,2,1.43,.434],
    [0xffd9bd,0x755782,.75],[0xffbd7e,.92,[-13,12,4]],[0x9a6672,24,126],belfry);
  course('canyon','RED MESA','wood','wood',
    [0xb88253,0xd6a673,0xb5814a,0xaa6f41,0x673c31,0xecbd68,0xce5a32,0xffdd9b,0xffd17e],
    ['canyon',0x69b4cd,0xda9468,.085,2,1.213,.368,.973],
    [0xfff5dd,0xbd8560,.84],[0xffdfac,.67,[21,17,9]],[0xe5b795,24,120],express);

  function beamBridge(k,z,y=6.4,c=steel,bulb=warm) {
    const x=-5.31;
    k.truss(x,(y-6)*.5,z,y+6,1.032,.514,c,12,0,PI/2);
    k.truss(-.013,y,z,11.62,.746,.598,c,11);
    for(const a of [x,4.587]) {
      k.box(a,y-.519,z,1.34,.371,.866,c,'works');
      k.beam([a,4.37,z],[a-Math.sign(a)*1.88,y-.397,z],.198,c);
    }
    k.cable([-4.246,y-.34,z+.22],[3.515,y-.34,z+.22],.78,.036,ink);
    k.lamp(-.591,y-.954,z+.185,1.542,0,bulb,.74,PI/2);
  }

  function furnace(k,w,root) {
    const end=k.def.courseEnd;
    Art.liquid(k,root,-6,0x3d0f17,0xff5319,0xffde75,0x8c1e0a,true);
    Art.weather(k,root,'ash',2150);
    k.backdrop(()=>{
      for(let z=-12;z<end+33;z+=20.61) {
        for(const s of sides) {
          const x=s===1?17+k.r()*6:-12.81-k.r()*2, h=11+k.r()*8;
          Art.tank(k,x,-6,z,3.18,h,0x6d4944,0x9a4936,true);
          Art.stack(k,x+6*s,-6,z+5,22+k.r()*15,1.296,0xa64c37);
          Art.pipeRun(k,[[x,h-4,z],[x,h-2,z],[x+s*2,h-.52,z],[x+s*6,h-.52,z],[x+s*6,h-3,z]],1.094,steel);
          k.box(x,-2.4,z+7.41,8.23,7.31,7.107,0x563f41,'works');
          for (const v of [-1,1]) k.box(x+v*3.811,-1.021,z+7.42,.72,2.101,5.471,0xff6423,'lit');
          k.halo(x-s*4.222,0,z+7.4,0xff5521,8.34,1);
        }
      }
    });
    for(let z=-6,i=0;z<end+5;z+=14.774,i++) {
      if(i%2===1 || i===0)beamBridge(k,z+6,6.79,0x713e37);
      const h=i%2?4.561:7.62;
      k.truss(-7.51,h-1.86,z,14.78,.771,.421,steel,13,PI/2);
      k.pipe([-7.51,h-1.109,z-7.396],[-7.51,h-1.109,z+7.395],.426,0x814535,'works');
      // Hot mouths of the slag pots along the drop.
      k.cyl(-6.92,-3.14,z,1.341,5.82,0x44313a,'works',16,1.773);
      k.cyl(-6.92,-.51,z,1.893,.67,ink,'paint',16);
      k.cyl(-6.92,-.16,z,1.671,.068,0xffdc75,'lit',20);
      k.halo(-6.92,.15,z,0xff6621,7.24,1.07);
      k.spill(-3.64,0,z,0xff6525,1.24,5.43,4.88,6.02);
      k.spill(4.238,2.2,z+4,0xff8144,.82,3.776,3.645,5.84);
      k.box(4.747,.25,z, .566,3.69,.496,steel,'works');
      k.box(4.424,.266,z,.078,1.96,.111,0xff7937,'lit');
      k.cable([4.642,1.919,z],[4.642,1.919,z+14.774],1.416,.038,ink);
    }
    for(const x of [-3.326,3.326]) {
      k.pipe([x,-1.21,-9.2],[x,-1.21,end],.242,0x874f36,'works');
      for(let z=-7;z<end;z+=5.43){
        k.pipe([x,-1.21,z],[x,-1.21,z+.181],.327,ink);
        k.box(x,-.695,z,.167,1.217,.213,0xef903e);
      }
    }
  }

  function marquee(k,x,y,z,ry,text,col,w=7,h=1.52) {
    k.at(x,y,z,ry,()=>{
      k.box(0,0,0,w+.34,h+.42,.28,ink,'works');
      for (const s of sides) {
        k.box(0,s*(h/2+.08),.164,w+.19,.055,.068,col,'lit');
        k.box(s*(w/2+.071),0,.164,.057,h+.181,.068,col,'lit');
        k.halo(s*w*.36,0,.28,col,2.672,.48);
      }
      k.print(0,0,.151,w,h,'neon'+text+col,c=>{
        c.fillStyle='#181324';c.fillRect(0,0,512,128);
        c.font='900 84px Arial';c.textAlign='center';c.textBaseline='middle';
        c.strokeStyle=Art.css(col);c.lineJoin='round';c.shadowColor=Art.css(col);c.shadowBlur=13;
        c.lineWidth=9;c.strokeText(text,256,68,472);
        c.lineWidth=3.7;c.strokeStyle='#fff8d9';c.shadowBlur=5;c.strokeText(text,256,68,472);
      },0,0,true);
      k.spill(0,0,.575,col,.915,w*.75,h*1.839,3.478);
    });
  }
  Art.marquee=marquee;
  function neon(k,w,root) {
    Art.weather(k,root,'rain',1340);
    const end=k.def.courseEnd;
    k.backdrop(()=>{
      for(const s of sides) {
        for(let z=-19,i=0;z<end+39;z+=16,i++){
          const x=(s<0?-16:19)+k.r()*6*s;
          const top=Art.tower(k,x,z,9.2+k.r()*3.418,31+k.r()*22,i%2);
          if(s<0 && i%2) {
            const names=['ROOFTOP BAR','AFTER DARK','HI-FI','ECLIPSE','STUDIO 99','NIGHT OWL'];
            marquee(k,x+6.82,Math.min(top-1.5,5.691),z,PI/2,names[(i-1)/2%names.length],i%4===1?0xff9149:cyan,8.717,1.826);
          }
        }
      }
      for(const z of [-19.2,end+17])Art.tower(k,1.636,z,11.26,47,0);
    });
    // Glowing guide tubes, roof access ventilation and wet purple skylight.
    for(let z=-8,i=0;z<end;z+=11.723,i++) {
      const col=i%2?pink:cyan;
      k.box(-5.794,-2.936,z,3.17,4.912,11.722,0x39304f,'works');
      k.box(-5.794,-.506,z,3.24,.324,11.702,ink);
      k.box(-4.19,-.252,z,.09,.131,11.71,pink,'lit');
      k.halo(-4.084,-.165,z,pink,3.91,.81);
      k.spill(-2.976,.12,z,pink,.91,3.274,2,8.024);
      k.spill(3.913,1.146,z,cyan,.78,2.94,4.32,7.681);
      k.box(4.532,1.99,z,.135,.146,11.706,cyan,'lit');
      if (i%2===0) {
        k.box(-5.57,.426,z,2.118,1.52,3.635,0x5e5973,'works');
        k.vent(-4.48,.452,z,3.111,.934,PI/2,10);
        k.pipe([-5.517,1.036,z],[-5.517,1.82,z],.384,steel);
        k.cyl(-5.517,1.912,z,.561,.241,ink);
      } else {
        k.truss(-.275,6.371,z,10.239,.584,.374,0x423955,14);
        k.truss(-5.12,3.03,z,6.632,.596,.342,0x423955,9,0,PI/2);
        k.box(-.152,6.064,z-.267,9.748,.048,.112,col,'lit');
        k.cable([-4.934,6.549,z-.34],[4.619,6.485,z-.313],1.28,.029,ink);
        k.lamp(-.288,5.341,z-.38,1.26,0,col,1,PI/2);
      }
    }
    marquee(k,4.626,3.938,-.516,-PI/2,'NIGHT LINE',pink,5.17,1.132);
    for (let z=3;z<end;z+=6.14) {
      k.box(0,-6.58,z,23,.138,.095,z%2>1?0xe82a88:0x58318d,'lit');
    }
    k.box(0,-6.83,end*.5,88,.21,end+36,0x1f1136);
  }

  function polar(k,w,root) {
    const end=k.def.courseEnd;
    Art.weather(k,root,'snow',3900);
    Art.liquid(k,root,-6,0x143c62,0x448ca9,0xd4f7ff,0x759dc1);
    k.backdrop(()=>{
      for(let i=0;i<106;i++) {
        const x=i%2?-7-k.r()*23:14+k.r()*14,z=k.r()*(end+37)-20;
        if (Math.abs(z-end/2)<18 && x<-15)continue;
        const r=1.3+3.74*k.r(),h=1+6*k.r();
        Art.rock(k,x,-6.46,z,r,h,r*1.02,0x93cfec,'snow');
        Art.rock(k,x,-6.17+h*.317,z,r*.83,h*.742,r*.826,0xecf6fc,'snow');
      }
      for (const [x,z,h] of [[-13.9,13.56,2.67],[-14.31,48,6.74],[22,72,5.74],[-12.57,108,6.38],[-12.2,144,4.17]]) {
        k.cyl(x,-2.1,z,4.75,8.55,0x98adbf,'works',18);
        k.cyl(x,1.838,z,4.858,.514,0xdd7a35,'paint',18);
        k.cyl(x,2.304,z,4.903,.514,snow,'snow',18);
        k.box(x,2.44+h*.5,z,5.59,h,7.83,0x7389a3,'alloy');
        k.box(x,2.601+h,z,6.15,.604,8.41,snow,'snow');
        k.box(x,1.463+h,z,5.69,1.021,6.93,ink);
        for (let i=-2;i<=2;i++) {
          k.box(x,1.486+h,z+i*1.376,5.737,.731,1.217,i%3?0xffc774:0x92e9ef,'lit');
          k.halo(x+2.962,1.484+h,z+i*1.376,warm,1.941,.38);
        }
        Art.dish(k,x,h+2.904,z,PI*.68,1.277);
      }
    });
    for (let z=-3;z<end;z+=26.3) {
      k.box(5.023,5.721,z+5,.926,.274,9.84,ivory,'snow');
      k.box(4.69,2.486,z+5,.436,.146,8.98,snow,'snow');
      for(let i=0;i<18;i++) {
        const h=k.r()*.91+.396;
        k.cyl(4.61,2.255-h/2,z+1+k.r()*8,.009,h,0xbbeaf8,'paint',6,.069+k.r()*.107);
      }
      const x=-4.83;
      k.pipe([x,-6,z],[x,3.528,z],.115,steel);
      k.pipe([x,2.915,z],[x,3.247,z],.167,brass);
      k.pipe([x,3.331,z],[x,3.611,z],.124,warm,'lit');
      k.halo(x,3.514,z,warm,2.315,.77);
      k.box(x,1.714,z,.132,.721,1.177,0xcd602d,'works');
      k.sign(x+.138,1.73,z,1.059,.516,'ICE',0xb54427,ivory,PI/2);
      if(z+26.3<end) k.cable([x,3.138,z],[x,3.138,z+26.3],1.585,.034,ink);
    }
    for(let z=13;z<end;z+=33) {
      beamBridge(k,z,7.145,0x6a8299,0xb6e9ff);
      k.box(-.1,7.69,z,11.418,.361,.879,0xf0ffff,'snow');
      for(let j=0;j<14;j++){
        const h=.25+k.r()*.91;
        k.cyl(-4+k.r()*8.213,6.91-h/2,z-.359,.011,h,0xd1f4ff,'paint',6,.134);
      }
    }
    // Wind farm. Each turbine is one moving mesh.
    for (const [x,z,h] of [[-27,11,18],[-36,37,20],[-23,128,18],[-20,159,22],[31,99,19],[16,-16,17]]) {
      k.cyl(x,h/2-3,z,.632,h+6,0xcccfd7,'paint',12,.273);
      k.box(x,h,z,.93,.924,1.484,snow);
      Art.rotor(k,root,x,h,z+.87,.21,.396,p=>{
        for(let j=0;j<3;j++)p.at(0,0,0,0,()=>{
          p.pipe([0,0,0],[.257,2.057,0],.192,ivory,'paint',7,.561);
          p.pipe([.257,2.057,0],[-.181,9,0],.561,ivory,'paint',7,.035);
          p.box(-.108,8.246,0,.218,.419,.181,0xf87530);
        },0,j*PI*2/3);
      });
    }
  }

  function quay(k,w,root) {
    const end=k.def.courseEnd;
    Art.liquid(k,root,-6,0x194158,0x437485,0xffdb94,0x758aa2);
    k.backdrop(()=>{
      for(let z=-6,i=0;z<=end+18;i++,z+=31.03) {
        const x=i%2?-17:22;
        Art.crane(k,x,-6,z,i%2?-.234:PI+.244,.967,0xd88b36);
        k.box(x,-4.14,z,7.28,4.621,14.58,0x8d9292,'works');
        for (let n=0;n<3;n++) {
          const c=[0xa74834,0x2e6d77,0xc3af89][n];
          k.box(x,-.533+2.42*n,z+9.762,5.78,2.403,2.576,c,'works');
          for(const s of sides) k.box(x+2.712*s,-.551+2.42*n,z+9.739,.135,2.423,2.683,steel);
        }
      }
      // A lighthouse at the mouth of the harbour
      for(const z of [-21,end+18]){
        k.cyl(-9,2.34,z,2.714,16.68,ivory,'works',20,1.36);
        for (let i=0;i<3;i++) k.cyl(-9,-1+4.49*i,z,2.41-.363*i,1.68,0x973938,'paint',20,2.28-.361*i);
        k.cyl(-9,10.715,z,2.281,.523,ink,'paint',20);
        k.cyl(-9,11.781,z,1.19,1.612,0xffedbc,'lit',16);
        k.cyl(-9,13.014,z,1.873,1.133,0x92402e,'paint',16,.157);
        k.halo(-9,11.872,z+(z<0?1.203:-1.203),warm,9.7,.939);
      }
    });
    for(let z=-8;z<end;z+=6.745) {
      for (const s of sides) {
        const x=3.55*s;
        k.cyl(x,-3.047,z,.259,6.769,0x624536,'wood',10);
        k.cyl(x,.091,z,.302,.135,0xdac09a);
        k.cyl(x,.374,z,.298,.143,ink);
        k.beam([x,-1.3,z],[x,-4.811,z+6.745],.217,0x674737,'wood');
        k.beam([x*.63,-1,z],[x,-2.893,z],.26,0x755843,'wood');
      }
      k.box(0,-1.18,z,7.68,.338,.446,0x7c5740,'wood');
      if (z+6.745<end) k.cable([-3.55,.248,z],[-3.55,.248,z+6.745],.461,.039,0xa58963);
    }
    for(let z=3;z<end;z+=26.984){
      k.pipe([-3.94,-5.99,z],[-3.94,4.62,z],.106,steel);
      k.box(-3.94,4.265,z,1.039,.131,.132,slate);
      k.lamp(-3.53,4.09,z,.461,0,warm,.63,PI/2);
      k.halo(-3.531,3.884,z,0xffbd65,2.623);
      k.spill(-2.762,0,z,warm,.798,3,2.237,4.217);
    }
  }

  const slate=0x3b4355;
  function airship(k,x,y,z,ry,s) {
    k.at(x,y,z,ry,()=>{
      const rings=[[-6.9,.093],[-5,.988],[-3.6,1.622],[-1.48,1.938],[1.826,1.981],[3.97,1.69],[5.284,1.16],[5.912,.711],[6.22,.089]];
      for(let j=1;j<rings.length;j++) {
        const [a,r]=rings[j-1],[b,v]=rings[j];
        k.pipe([a,0,0],[b,0,0],r,j===2||j===6?0xb1483a:ivory,'paint',22,v);
        k.pipe([a,0,0],[a+.067,0,0],r+.052,brass,'paint',22,r+.057);
        for(let l=0;l<12;l++){
          const m=l*PI/6,pt=(x,r)=>[x,r*Math.sin(m),r*Math.cos(m)];
          k.beam(pt(a,r),pt(b,v),.037,0x957754);
        }
      }
      for(let i=0;i<4;i++) k.at(-5.386,0,0,0,()=>{
        k.box(.157,1.294,0,2.217,1.713,.156,0xb34d3c,'paint',0,0,.362);
        k.box(0,1.512,0,2.191,.264,.168,ivory,'paint',0,0,.362);
      },i*PI/2);
      for(const d of sides) {
        k.beam([d*2.95,0,.05],[d*1.591,-2.669,.05],.068,ink);
        k.box(.083,-2.916,.696*d,3.046,.448,.171,0x254561);
        for(const x of [-1,0,1])k.box(x,-2.87,.795*d,.071,.526,.047,ivory);
      }
      k.plate(.044,-3.01,0,3.92,1.111,1.356,0x9a613e,'wood');
      k.box(.161,-3.573,0,3.962,.187,1.437,ink);
    },0,.06,s);
  }
  Art.airship=airship;

  function airfield(k,w,root) {
    const end=k.def.courseEnd;
    k.backdrop(()=>{
      for(const [x,y,z,ry,s] of [[-18,8,9,-.67,1.391],[-30,-5.24,28,-.414,1.88],[22,10,39,.312,1.618],
        [-16,3.2,83,-1.22,1.653],[-23,10.41,end+7,.334,2.117],[3,12,-24,-.036,1.021]]) airship(k,x,y,z,ry,s);
    });
    // Brass cable car pylons and aerial signal bunting
    for(let z=0,i=0;z<end+2;z+=17.285,i++) {
      beamBridge(k,z,6.721,0x934838);
      for(let j=0;j<12;j++) {
        const t=(j+.5)/12, x=-4.246+t*7.761;
        k.cyl(x,6.112-3.12*t*(1-t),z+.22,.002,.532,[0xe74735,0xffb928,0x4f99be,ivory][j%4],'paint',4,.294);
      }
      k.box(-5.31,-4.062,z,2.677,.694,3.411,slate,'alloy');
      k.cyl(-5.31,-4.92,z,1.827,1.046,steel,'alloy',20,1.237);
      k.cyl(-5.31,-5.481,z,1.419,.106,cyan,'lit',24);
      k.halo(-4.73,-5.636,z,cyan,4.234,.95);
      const x=-5.47;
      Art.rotor(k,root,x,2.339,z-.53,-.343,2.23,p=>{
        p.pipe([0,0,-.231],[0,0,.237],.338,brass);
        for(let n=0;n<4;n++) p.at(0,0,0,0,()=>{
          p.plate(.038,1.012,0,.439,1.585,.126,0x704733,'wood',.21,.213);
          p.box(.038,1.63,.087,.401,.173,.068,ivory);
        },0,n*PI/2);
      });
    }
  }

  function sconce(k,x,y,z) {
    k.cyl(x,y-.272,z,.119,.658,0x5c3a26);
    k.cyl(x,y+.017,z,.117,.232,0x63462f,'paint',8,.291);
    k.cyl(x,y+.13,z,.309,.084,ink);
    for (let n=0;n<6;n++) {
      const a=n*1.047,h=.312+.359*k.r();
      k.pipe([x+.114*Math.cos(a),y+.179,z+.111*Math.sin(a)],[x+.118*Math.sin(a),y+h,z+.13*Math.cos(a)],.134,n%2?0xff9b29:0xffed91,'lit',6,.006);
    }
    k.halo(x,y+.399,z,0xffaa36,3.16,1.3);
    k.spill(x,y+.331,z,0xffae38,1.19,3.4,3.3,3.4);
  }
  Art.sconce=sconce;
  function shrine(k,x,y,z,s,ry) {
    const c=0xb0a471, p=0x878659, dark=0x4e5840;
    k.at(x,y,z,ry,()=>{
      for(let j=0;j<5;j++){
        const w=12-j*1.672;
        k.box(0,1.065*j+.513,0,w,1.107,w,p,'stone');
        k.box(0,1.065*j+.994,0,w+.315,.217,w+.315,c,'stone');
        for(let n=0;n<9;n++)
          Art.tuft(k,(k.r()-.5)*w,1.065*j+1.104,w*.5-.34,k.r()*.865+.382);
      }
      k.box(0,7.019,0,4.419,3.47,4.617,0x867645,'stone');
      k.box(0,6.94,2.336,1.887,3.151,.132,0x142a24);
      k.box(0,8.785,0,5.064,.414,5.231,p,'stone');
      k.box(0,9.142,0,4.616,.433,4.776,c,'stone');
      for(let i=0;i<18;i++) {
        k.box(0,.148+i*.294,6.004-i*.207,2.221,.307,.754,c,'stone');
      }
      for(const a of sides) {
        k.box(a*1.61,6.856,2.37,.558,3.481,.782,c,'stone');
        k.beam([1.296*a,.416,6.234],[1.296*a,5.66,2.506],.377,p,'stone');
        k.box(1.336*a,5.996,2.753,.532,.977,.618,p,'stone');
        sconce(k,1.336*a,6.634,2.754);
        Art.bush(k,a*1.477,9.186,0,2.377);
      }
      for(let j=0;j<17;j++){
        const x=(k.r()-.5)*4.5,d=k.r()*1.876;
        k.cable([x,9.246,2.481],[x+.45,8.419-d,2.897],.23,.061,dark,'paint',5);
        Art.spray(k,0,x,8.41-d,2.85,.693,1.093,0,0,0x97a578);
      }
      // Branching buttress roots crawl over the stepped facade.
      for(const a of sides)for(let n=0;n<7;n++) {
        let ox=1.494*a,oz=1.836;
        for(let j=0;j<7;j++){
          const nx=ox+a*(.31+.37*k.r()),nz=oz+.865*k.r();
          k.pipe([ox,9.79-j*1.409,oz],[nx,8.32-j*1.409,nz],.274-j*.031,0x60543a,'wood',7,.261-j*.031);
          ox=nx;oz=nz;
        }
      }
    },0,0,s);
  }
  Art.shrine=shrine;
  function citadel(k,w,root) {
    const end=k.def.courseEnd;
    Art.liquid(k,root,-6,0x123c3b,0x3f7967,0xf0e8a5,0x67a48a);
    Art.weather(k,root,'pollen',1190);
    k.backdrop(()=>{
      for(const [x,z,s] of [[-15,8,1.276],[-15,44,1.69],[22,67,1.536],[-12.82,85,1.184],
        [-15,131,1.914],[-13.521,157,.998],[3,end+27,1.71]]) shrine(k,x,-5.872,z,s,x<0?1.954:-1.82);
      for(let i=0;i<41;i++) {
        const x=i%2?14+k.r()*12:-8.83-k.r()*8.512, z=k.r()*(end+33)-19;
        const s=1+k.r()*1.87;
        Art.rock(k,x,-4.226,z,s*1.631,s*1.837,s*1.473,0x6b7653);
        Art.palm(k,x,-2.934,z,s*.95,.08);
        Art.bush(k,x,-1.414,z,s*1.27);
      }
    });
    for(let z=2;z<end;z+=23.52) {
      for(const x of [-4.77,4.34]){
        k.box(x,.124,z,1.02,12.642,1.365,0x94895c,'stone');
        for(const y of [-1.1,.432,3.91,5.717,6.134]){
          k.box(x,y,z,1.337,.303,1.657,0x84794c,'stone');
          k.box(x,y+.098,z,1.414,.083,1.733,0xcfad60);
        }
        k.box(x,2.263,z-.731,.627,2.736,.113,0x415f42,'stone');
        for(let n=0;n<5;n++)k.box(x,1.142+n*.548,z-.823,.19,.19,.098,0x72d592,'lit',0,0,PI*.25);
        sconce(k,x,1.62,z-1.072);
        k.box(x,1.299,z-.921,.531,.401,.65,0x76633c,'stone');
        for(let n=0;n<6;n++) {
          const pt=x-.484+k.r()*.91;
          k.cable([pt,6.542,z+.337],[pt+.11,2.626+k.r()*2,z-.846],.12,.036,0x474b25);
        }
        Art.bush(k,x,6.75,z,2.18);
      }
      k.box(-.245,6.345,z,10.674,.934,1.857,0xa59b6e,'stone');
      k.box(-.245,6.899,z,11.129,.223,2.246,0x686641,'stone');
      k.plate(-.17,6.601,z-1.076,2.785,2.272,.416,0x857749,'stone');
      k.plate(-.17,6.618,z-1.337,1.478,1.185,.316,0x42472b);
      for(const s of sides) {
        k.box(-.17+s*.421,6.793,z-1.51,.318,.157,.103,0x7effa3,'lit',0,0,.238*s);
        k.box(-.17+s*.64,6.373,z-1.476,.179,.746,.117,0xc5ad69);
        k.pipe([-.171+s*.584,6.18,z-1.46],[-.171+s*.571,5.61,z-1.521],.115,ivory,'paint',7,.016);
      }
      k.cable([-3.975,6.354,z-1.156],[-.883,6.334,z-1.179],1.711,.043,0x574123);
      for(let n=0;n<8;n++)Art.bush(k,k.r()*8-4,6.91,z,1.1+k.r());
    }
    for(let z=-7;z<end;z+=3.88) {
      Art.tuft(k,4.598,2.53,z,k.r()*.736+.43);
      k.box(4.654,2.343,z,.45,.289,3.927,0x7e7a44,'stone');
      Art.bush(k,4.911,5.583,z,1.481);
      if(k.r()<.6) {
        const x=-4.946;
        k.box(x,-2.566,z,.969,6.889,.978,0x62744d,'stone');
        k.box(x,.951,z,1.246,.31,1.255,0x9c9767,'stone');
        Art.tuft(k,x,1.104,z,1.136);
      }
    }
  }

  function clock(k,x,y,z,ry,r) {
    k.at(x,y,z,ry,()=>{
      k.pipe([0,0,-.451],[0,0,.063],1.073,ink,'paint',28);
      k.pipe([0,0,.034],[0,0,.115],1.015,brass,'paint',36);
      k.print(0,0,.131,2,2,'chapter',c=>{
        c.scale(4,1); c.translate(64,64);
        const g=c.createRadialGradient(0,0,1,0,0,64);
        g.addColorStop(0,'#fff6c2');g.addColorStop(.8,'#ffda85');g.addColorStop(1,'#aa6d41');
        c.beginPath();c.arc(0,0,62,0,PI*2);c.fillStyle=g;c.fill();
        c.strokeStyle='#412731';c.fillStyle='#412731';c.font='bold 10px Georgia';
        c.textAlign='center';c.textBaseline='middle';
        for(let n=0;n<60;n++) {
          c.rotate(PI/30);c.fillRect(-.638,-60,1.276,n%5===4?5.221:2.255);
          if(n%5===4)c.fillText(['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][Math.floor(n/5)],0,-46);
        }
        for(const r of [35,39,53,61]){c.beginPath();c.arc(0,0,r,0,2*PI);c.lineWidth=.72;c.stroke();}
      },0,0,true);
      k.beam([0,0,.147],[.519,.5,.147],.054,ink);
      k.beam([0,0,.154],[-.429,.237,.154],.077,ink);
      k.pipe([0,0,.155],[0,0,.2],.084,ink);
      k.halo(0,0,.216,warm,3.102,.359);
    },0,0,r);
  }
  Art.clockFace=clock;

  function gear(k,root,x,y,z,r,speed,ry=0) {
    const count=Math.max(11,Math.floor(8*r));
    Art.rotor(k,root,x,y,z,ry,speed,p=>{
      const rim=new T.TorusGeometry(r*.781,r*.108,6,count*2);
      p.mesh(rim,0,0,0,1,1,1.43,0xd7933b);
      rim.dispose();
      for(let j=0;j<count;j++) p.at(0,0,0,0,()=>{
        p.box(0,r*.923,0,r*2.516/count,r*.184,r*.206,0xc38535);
        if (j%2===0)p.box(0,r*.411,0,.089*r,r*.715,.082*r,0x835334);
      },0,j*PI*2/count);
      p.pipe([0,0,-r*.146],[0,0,r*.177],r*.206,brass,'paint',12);
      p.pipe([0,0,-r*.205],[0,0,r*.223],r*.101,ink,'paint',6);
    });
  }
  Art.gear=gear;

  function belfry(k,w,root) {
    const end=k.def.courseEnd;
    for(let z=-1;z<end;z+=26.74) {
      k.box(-9.38,-1.12,z,1.339,12.73,.797,0x634537,'wood');
      k.truss(-9.38,-3.313,z,27,1.131,.625,0x603c31,17,PI/2);
      gear(k,root,-8.81,2.189,z,3.269,.33,PI/2);
      gear(k,root,-8.818,-.269,z+4.044,1.735,-.66,PI/2);
      k.pipe([-10.22,2.189,z],[-7.687,2.189,z],.336,steel);
      k.pipe([-10.22,-.269,z+4.044],[-7.979,-.269,z+4.044],.171,steel);
      k.cable([-9.38,4.76,z],[-9.38,4.76,z+26.74],5.336,.058,brass);
      k.truss(-.364,6.445,z+7,11.475,.526,.536,0x835331,17);
      k.truss(-5.477,-.531,z+7,14,.821,.575,0x644333,13,0,PI/2);
      gear(k,root,-2.885,6.684,z+6.491,1.205,-.559,PI);
      gear(k,root,-.533,6.644,z+6.494,1.277,.51,PI);
      gear(k,root,1.788,6.668,z+6.49,1.167,-.559,PI);
      for(const s of sides) k.lamp(3.928*s,6.022,z+6.667,.689,0,warm,.513,PI/2);
    }
    k.backdrop(()=>{
      for(const [x,z,h] of [[-15,18,11],[-14.5,58,17.21],[18.61,76,13.831],[-16,97,10],[-16,141,15],[0,end+20,18]]) {
        k.box(x,h*.5-9,z,6.981,h+18,6.981,0x775145,'stone');
        k.box(x,h+.128,z,7.776,.621,7.776,0x443444,'works');
        k.box(x,h-6.741,z,7.416,.331,7.416,brass);
        for (const s of sides){
          for(const a of sides) k.box(x+s*3.442,h*.5-8.826,z+a*3.442,.411,h+18,.411,0xc48746);
          clock(k,x,h-3.368,z+s*3.54,s>0?0:PI,2.76);
          clock(k,x+s*3.54,h-3.368,z,s*PI/2,2.76);
        }
        k.cyl(x,h+3.761,z,5.503,6.686,0x36505a,'works',4,.416);
        k.cyl(x,h+7.933,z,.517,2.69,brass,'paint',8,.037);
      }
    });
  }

  function locomotive(k,x,y,z,ry,s=1) {
    k.at(x,y,z,ry,()=>{
      const black=0x2b2629, crimson=0x913b28;
      k.box(0,1.4,0,2.341,.431,8.42,black,'works');
      k.pipe([0,2.38,-3.932],[0,2.38,1.89],1.054,0x3d393b,'works',18);
      for(let i=0;i<5;i++) k.pipe([0,2.38,-3.811+i*1.216],[0,2.38,-3.701+i*1.216],1.096,brass,'paint',18);
      k.pipe([0,2.38,-3.901],[0,2.38,-4.091],.929,ink,'paint',22);
      k.pipe([0,2.38,-4.067],[0,2.38,-4.173],.659,0x4d4644);
      k.pipe([0,2.54,-4.175],[0,2.54,-4.293],.34,brass);
      k.pipe([0,2.54,-4.254],[0,2.54,-4.317],.246,0xfff4b2,'lit');
      k.halo(0,2.54,-4.481,warm,3.8,1.21);
      k.cyl(0,3.95,-2.641,.278,1.231,black,'paint',14,.463);
      k.cyl(0,4.547,-2.641,.584,.227,brass);
      k.cyl(0,3.528,-.371,.33,.692,brass);
      k.box(0,2.875,2.918,2.614,2.688,2.316,crimson,'wood');
      k.box(0,3.31,2.918,2.676,1.048,2.376,0x342d2b);
      k.box(0,4.282,2.918,2.981,.305,2.816,black,'works');
      for(const v of sides) {
        for (const dz of [1.782,2.785,4.036]) k.box(1.337*v,3.266,dz,.127,1.518,.106,brass);
        k.sign(1.326*v,2.064,2.98,1.761,.77,'Nº   84',0x7c3122,ivory,PI/2*v,false);
        k.pipe([v*1.131,1.93,-3.655],[v*1.131,1.93,1.882],.083,brass);
        for (const dz of [-3.214,-1.719,-.137,1.436,3.072]) {
          const r=dz===-3.214?.481:.738;
          k.pipe([v*.68,r,dz],[v*1.281,r,dz],r,black,'paint',18);
          k.pipe([v*1.277,r,dz],[v*1.329,r,dz],r*.851,crimson,'paint',18);
          k.pipe([v*1.316,r,dz],[v*1.366,r,dz],r*.634,ink,'paint',18);
          for (let i=0;i<6;i++){
            const a=i*PI/3;
            k.beam([v*1.376,r,dz],[v*1.376,r+r*.778*Math.sin(a),dz+r*.778*Math.cos(a)],.076,brass);
          }
        }
        k.box(v*1.43,.656,.041,.108,.129,6.481,ivory);
      }
      for (let n=-5;n<=5;n++) k.beam([n*.231,.422,-4.83],[n*.197,1.31,-4.093],.108,crimson);
    },0,0,s);
  }
  Art.locomotive=locomotive;
  function express(k) {
    const end=k.def.courseEnd;
    for(let z=-8;z<end+4;z+=6.082) {
      for (const x of [-7.868,-6.411]) {
        k.box(x,-.143,z,.148,.265,6.081,steel);
        k.box(x,-.02,z,.191,.062,6.077,0xb1aa96);
      }
      for(let j=0;j<8;j++) k.box(-7.14,-.386,z-2.77+j*.76,3.476,.211,.296,0x67402d,'wood');
      k.box(-7.14,-.791,z,2.713,.571,6.079,0x80563d,'wood');
      for(const x of [-8.118,-6.07,-2.514,2.514]) {
        k.box(x,-6.711,z,.343,11.611,.417,0x62443d,'wood');
        k.beam([x,-1.18,z],[x,-7.026,z+6.082],.218,0x704231,'wood');
      }
      k.box(0,-1.072,z,6.32,.341,.422,0x865331,'wood');
    }
    for(let z=1;z<end;z+=19.201) {
      k.box(-4.662,1.524,z,.267,8.232,.259,0x69402e,'wood');
      k.box(-4.662,5.141,z,1.693,.171,.222,0x5e3726,'wood');
      for (const dx of [-.636,0,.639]) {
        k.cyl(-4.662+dx,5.369,z,.102,.264,0x3a3843);
        if(z+19.201<end) k.cable([-4.662+dx,5.483,z],[-4.662+dx,5.483,z+19.201],1.269,.026,0x29232a);
      }
      k.lamp(-4.62,3.684,z,.54,0,0xffdd95,.267,PI/2);
    }
    for(const z of [6.864,77.1,142.92]) {
      locomotive(k,-7.14,.02,z,0);
      for (let i=0;i<3;i++) {
        const p=z+8.773+i*8.062;
        k.box(-7.14,.922,p,2.49,.32,7.843,ink);
        k.box(-7.14,2.405,p,2.443,2.736,7.576,[0xad4f30,0x4a6a63,0xb3854a][i],'wood');
        k.box(-7.14,3.82,p,2.643,.259,7.836,0x433737,'works');
        for(const s of sides) {
          k.box(-7.14+1.239*s,2.116,p,.092,2.286,2.471,0x694532,'wood');
          k.beam([-7.14+1.328*s,1.166,p-1.16],[-7.14+1.328*s,3.08,p+1.16],.147,brass);
          for (const a of sides) k.pipe([-7.14,.45,p+a*2.8],[-7.14+s*1.14,.45,p+a*2.8],.435,ink);
        }
      }
    }
    k.backdrop(()=>{
      for (const [x,z,r] of [[-19.81,17,3.16],[19,41,2.96],[-16.132,50,2.891],[-15.321,121,3.641]]) {
        Art.tank(k,x,-4,z,r,12,0xb4a181,0x8c3f32);
        Art.tank(k,x-6.12,-4,z+6,r*.88,14.738,0xa39781,0x9d5139);
        Art.stack(k,x-4.65,-6,z-3,22,1.023,0xa04d3a,false);
        Art.pipeRun(k,[[x,8,z],[x,13.11,z],[x-6.12,13.11,z],[x-6.12,9.3,z+6]],.56,0x9c8764);
      }
      for (let i=0;i<58;i++) {
        const x=i%2?-18-k.r()*18:22+k.r()*16,z=k.r()*(end+27)-12;
        if(Math.abs(z-end/2)<21 && x<0)continue;
        Art.rock(k,x,-8.53,z,4.5+k.r()*5.41,3.1+k.r()*10,4.5+k.r()*4.19,0xc0784d);
      }
      k.box(0,-11,end*.5,150,1.61,end+153,0x8d4a32,'stone');
    });
  }
})();
