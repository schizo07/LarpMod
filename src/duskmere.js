// Duskmere • the house of the falling star
(function(){
  'use strict';
  const {Art}=window.LM,pi=Math.PI,sides=[-1,1];
  const slate=0x474254, ash=0xa89183, lime=0xd1b897, iron=0x272130, gold=0xe3aa4c;
  const amber=0xff9944,fire=0xffdd88,oak=0x5b3024,red=0x9f2534,blue=0x344471;
  const roof=0x613544;
  Art.surfaces.push((name,def,[x,y,z,w,h,d,c,f])=>{
    if(name!=='castle')return;
    if(f&&[0xff8a2a,0x55703f,0x1f1a1a,0xb85a8a,0xe8e2d4,0x2c5a7a].includes(c))return null;
    if(c===0x8f877c)return [0x9e9193,'stone'];
    if(c===0x6f675e)return [0x71657a,'stone'];
    if(c===0x5a3a3a)return [roof,'wood'];
    if(c===0x7a6a52)return [0xa18668,'dirt'];
  });
  function pennant(k,x,y,z,w,h,a,col){
    k.at(x,y,z,a,()=>{
      k.box(0,h*.5,.041,w+.326,.101,.102,oak);
      k.box(0,0,.045,w,h,.053,col,'carpet');
      for(const s of sides){
        k.box(w*.43*s,0,.081,.039,h,.023,gold);
        k.box(.5*w*s,h*.5,.053,.137,.147,.148,gold);
        k.beam([0,-h*.417,.081],[s*w*.433,-h*.347,.081],.04,gold);
      }
      for(let i=0;i<4;i++)k.box(0,.04,.092,w*.117,w*(i%2?.51:.757),.028,gold,'paint',0,0,i*pi/4);
      k.box(0,.04,.118,w*.228,w*.228,.032,iron,'paint',0,0,pi/4);
      k.box(0,.04,.141,w*.138,w*.138,.033,fire,'lit',0,0,pi/4);
    });
  }
  function sconce(k,x,y,z,a=0){
    k.at(x,y,z,a,()=>{
      k.box(0,0,.055,.246,.588,.105,iron);
      k.beam([0,-.19,.063],[0,.19,.32],.091,oak);
      k.cyl(0,.213,.317,.112,.209,iron,'paint',7,.219);
      k.cyl(0,.44,.317,.13,.37,fire,'lit',6,.084);
      k.cyl(0,.687,.317,.211,.176,iron,'paint',7,.045);
      k.halo(0,.482,.35,amber,2.947,.692);
      k.spill(0,.424,.498,amber,1.08,2.562,2.842,2.227);
    });
  }
  function arch(k,x,y,z,w,a=0){
    k.at(x,y,z,a,()=>{
      for(const s of sides){
        k.box((w/2+.178)*s,-1.127,.044,.303,2.26,.171,lime,'stone');
        k.box((w/2+.195)*s,-.172,.111,.369,.245,.226,ash,'stone');
      }
      k.box(0,.089,.084,w+.699,.207,.246,lime,'stone');
      for(let j=-4;j<=4;j++){
        const u=j*.207;
        k.box(w*.719*Math.sin(u),w*(.722*Math.cos(u)-.466)+.133,.089,
          .147*w,.231,.248,j===0?gold:ash,'stone',0,0,-u);
      }
    });
  }
  function lancet(k,x,y,z,a,w,h,lit=false){
    k.at(x,y,z,a,()=>{
      k.box(0,0,.021,w+.196,h+.135,.084,slate,'stone');
      k.box(0,0,.079,w,h,.06,lit?fire:iron,lit?'lit':'paint');
      k.box(0,-h*.5,.123,w+.321,.133,.238,lime,'stone');
      k.box(0,.122,.124,w+.055,.055,.066,ash);
      for(const s of sides){
        k.beam([0,h*.5+.123,.086],[s*w*.664,h*.437,.086],.132,lime,'stone');
        k.box(s*w*.48,0,.113,.083,h,.114,ash);
      }
      if(lit)k.halo(0,0,.169,amber,1.843,.293);
    });
  }
  function ramparts(k){
    // Cap only the authored merlons, leaving every notch and stair exit.
    for(const b of k.def.boxes){
      const [x,y,z,w,h,d,c]=b;
      if(c===0x8f877c&&(y===13||y===9.4||y===7.8)){
        k.box(x,y+h-.032,z,w+.103,.117,d+.102,lime,'stone');
        k.box(x,y+h-.126,z,w+.061,.067,d+.071,slate);
      }else if(c===0x6f675e||c===0x6b4a33)Art.guardTrim(k,b,ash);
    }
    for(let j=0;j<4;j++)k.at(0,0,0,pi/2*j,()=>{
      k.box(0,7.18,22.052,33,.264,.214,slate,'stone');
      k.box(0,7.369,22.066,33,.132,.281,lime,'stone');
      for(let i=-5;i<=5;i++){
        if(j===0&&Math.abs(i)<2||j===2&&i===5)continue;
        k.box(i*2.927,6.809,22.045,.439,.62,.257,ash,'stone');
        k.box(i*2.927,6.981,22.112,.52,.28,.321,lime,'stone');
        if(i%2===0)lancet(k,i*2.927,4.63,22.013,0,.327,1.49);
      }
    });
    // North terrace grass used to bridge the postern stairwell.
    k.box(-20.4,1.21,-24,11.2,.021,3.96,0x55703f,'grass');
    k.box(6.4,1.21,-24,39.2,.021,3.96,0x55703f,'grass');
    arch(k,-14,4.8,-22,1.6,pi);
    arch(k,0,6,22,4);
    for(const s of sides){
      const x=3.5*s;
      pennant(k,x,6.712,24.512,1.631,4.37,0,red);
      sconce(k,x,3.158,24.509);
      k.box(x,9.207,23.266,3.213,.319,2.681,ash,'stone');
      k.box(x,2.32,24.53,3.068,.331,.173,slate,'stone');
      for(let j=0;j<4;j++)k.box(s*2.24,3+j*.708,24.558,.417,.583,.172,lime,'stone');
      k.cyl(s*5.8,1.123,26.4,.364,.321,iron,'paint',8,.544);
      for(let j=-2;j<=2;j++)k.cyl(s*5.8+j*.139,1.521,26.405,.16,.91-.203*Math.abs(j),j%2?amber:fire,'lit',5,.011);
      k.halo(s*5.8,1.65,26.4,amber,3.221,.734);
      k.spill(s*5.8,1.515,26.4,amber,1.35,3.7,3.879,3.824);
    }
    for(const sx of sides)for(const sz of sides){
      const x=sx*21,z=sz*21;
      for(const a of [0,pi/2,pi,-pi/2])k.at(x,0,z,a,()=>{
        k.box(0,12.091,4.559,9.27,.343,.307,slate,'stone');
        k.box(0,12.341,4.566,9.34,.147,.328,lime,'stone');
        for(let j=-3;j<=3;j++)k.box(j*1.347,11.679,4.571,.467,.562,.259,ash,'stone');
      });
      for(const a of [sx*pi/2,sz>0?0:pi])k.at(x,0,z,a,()=>{
        for(const y of [4.597,9.671]){
          lancet(k,0,y,4.512,0,.439,1.614,true);
          for(const t of sides)lancet(k,t*2.585,y,4.512,0,.407,1.612);
        }
        k.box(0,7.113,4.55,9.127,.216,.17,ash,'stone');
        for(const t of sides)for(let j=0;j<9;j++)
          k.box(t*4.241,1.979+j*1.094,4.547,j%2?.523:.91,1.028,.148,ash,'stone');
      });
      arch(k,x-sx*.5,9.4,z-sz*4.5,1.4,sz>0?pi:0);
      arch(k,x-sx*4.5,9.4,z-sz*.5,1.4,-sx*pi/2);
      for(const y of [3.56,8.56]){
        sconce(k,x-sx*4,y,z+sz*1.22,sx*pi/2);
        pennant(k,x+sx*.74,y+.914,z-sz*4,1.273,2.452,sz>0?0:pi,sz>0?red:blue);
      }
      const px=x+sx*4.24,pz=z+sz*4.24;
      k.cyl(px,15.076,pz,.076,4.376,oak);
      k.cyl(px,17.375,pz,.15,.451,gold,'paint',6,.01);
      for(let j=0;j<9;j++)k.box(px+sx*(.156+j*.318),16.385-.171*Math.sin(j*.54),
        pz+.177*Math.sin(j*.96),.389,1.282-j*.084,.083,j===1?gold:sz>0?red:blue,'paint',0,-sx*.424*Math.cos(j*.96));
    }
  }
  function court(k){
    arch(k,0,5.6,-4,2.4);
    arch(k,0,9.4,-16,1.6,pi);
    arch(k,9,5.4,10,1.8,-pi/2);
    // Only project cornices along the exterior, never across roof access.
    for(const s of sides){
      k.box(0,12.347,-10+s*6.049,20.416,.168,.291,lime,'stone');
      k.box(s*10.057,12.334,-10,.245,.175,12.32,lime,'stone');
      k.box(s*9.734,7.125,-3.988,.484,9.342,.213,ash,'stone');
      k.box(0,7.056,-10+s*6.019,20.193,.212,.143,lime,'stone');
      pennant(k,s*3.463,9.422,-3.98,1.753,4.17,0,red);
      sconce(k,s*2.12,4.471,-4);
      sconce(k,s*1.582,8.589,-16,pi);
      for(const y of [4.85,9.74]){
        lancet(k,s*6,y,-4,0,.575,1.751,true);
        lancet(k,s*8.028,y,-4,0,.575,1.751);
        lancet(k,s*6,y,-16,pi,.56,1.721,true);
        for(const z of [-6.5,-10,-13.5])lancet(k,s*10,y,z,s*pi/2,.57,1.763,z===-10);
      }
      for(const x of [-7,-3.6,0,3.6,7]){
        const cut=s===1&&x<0;
        k.box(x,s===1?11.269:6.492,cut?-9.23:-10,.254,.401,cut?9.227:10.768,oak,'wood');
      }
      pennant(k,s*3.153,4.673,-15.385,1.573,3.12,0,red);
      sconce(k,s*1.702,4.659,-15.395);
      sconce(k,s*4.901,8.921,-4.601,pi);
      k.box(s*1.32,2.473,-9.3,.061,.023,8.471,gold);
      for(const z of [6.349,13.651]){
        lancet(k,9,5.288,z,-pi/2,.9,2.587,true);
        lancet(k,16.688,5.177,z,-pi/2,.892,2.512,true);
        lancet(k,17,5.177,z,pi/2,.892,2.512,true);
      }
      sconce(k,9,4.547,10+s*1.854,-pi/2);
      if(s===1)for(const z of [5,15]){
        k.box(13,7.323,z,8.296,.218,.297,oak,'wood');
        lancet(k,13,5.199,z,z===5?pi:0,1.581,2.493,true);
      }
      k.box(-17,5.613,-6+s*7.797,4.109,.263,.326,oak,'wood');
      k.box(-4,4.998,6+s*.446,2.496,.118,1.024,roof,'wood',s*.41);
      k.box(-4,4.806,6+s*.916,2.526,.155,.139,oak);
    }
    k.box(0,2.454,-9.3,2.834,.021,8.58,red,'carpet');
    k.box(0,3.216,-11.699,6.077,.051,1.088,oak,'wood');
    k.box(0,3.239,-11.698,1.568,.028,1.106,red,'carpet');
    pennant(k,0,4.891,-15.383,1.963,2.945,0,blue);
    for(const y of [5.901,10.737]){
      k.cyl(0,y+.321,-9,.043,.793,iron);
      for(let j=0;j<8;j++){
        const a=j*pi/4,x=1.077*Math.sin(a),z=-9+1.077*Math.cos(a);
        k.beam([0,y,-9],[x,y-.102,z],.054,iron);
        k.cyl(x,y-.06,z,.111,.1,gold);
        k.cyl(x,y+.081,z,.064,.259,fire,'lit',7);
        k.halo(x,y+.191,z,amber,1.618,.46);
      }
      k.spill(0,y-.273,-9,amber,.846,6,3.94,5);
    }
    // Tracery above the altar.
    k.at(16.682,5.291,10,-pi/2,()=>{
      k.pipe([0,0,0],[0,0,.093],1.437,iron,'paint',24);
      for(let j=0;j<12;j++){
        const a=pi*j/6;
        k.pipe([.893*Math.sin(a),.893*Math.cos(a),.089],[.893*Math.sin(a),.893*Math.cos(a),.138],
          .271,j%2?0xee6583:0x66a9c9,'lit',8);
      }
      k.pipe([0,0,.091],[0,0,.176],.538,gold,'lit',12);
      k.box(0,0,.192,.614,.614,.05,fire,'lit',0,0,pi/4);
      k.halo(0,0,.329,amber,3.98,.448);
    });
    k.box(-15.06,5.437,-6,.239,.348,16.232,oak,'wood');
    for(const z of [-13.8,-8,-2,1.8]){
      k.beam([-15.1,4.491,z],[-16.328,5.579,z],.155,oak);
      k.box(-15.1,3.103,z,.264,.236,.263,iron);
      sconce(k,-14.982,4.145,z,pi/2);
    }
    for(const [x,z,c] of [[-9,14,red],[7,16,blue]]){
      for(let j=-4;j<=4;j++)k.box(x+j*.422,4.823,z,.42,.203,2.071,j%2?c:lime);
      k.box(x,2.925,z,3.318,.175,1.488,oak,'wood');
    }
    k.cyl(-4,3.237,6,.635,.047,0x255161,'works',16);
    k.cyl(-4,4.022,6,.025,1.573,iron);
    k.cyl(-4,3.465,6,.146,.354,oak,'wood',8,.226);
  }
  function bailey(k,root){
    Art.liquid(k,root,.024,0x163349,0x467a84,0xe5b890,0xb48175,false,[-34,-2,12,12]);
    for(let j=0;j<39;j++){
      const x=-34+k.r()*10.252,z=(j%2?3.37:-7.44)+k.r()*.52;
      k.cyl(x,.048,z,.126+k.r()*.174,.031,0x4e7244,'paint',8);
      if(j%3===0)k.cyl(x,.099,z,.099,.091,0xffc599,'paint',6,.033);
    }
    for(const [x,z,a] of [[-36,33,pi],[-36,-35,0],[-22.5,35,pi]])k.at(x,0,z,a,()=>{
      const d=x===-36?4:3.5;
      for(const s of sides){
        for(const t of sides)k.box((d-.067)*s,1.409,t*2.966,.224,2.859,.221,oak,'wood');
        k.window(s*2.251,1.589,3.01,1.279,1.263,0,'lit',oak,3);
        k.window(s*2.251,1.589,2.738,1.279,1.263,pi,'night',oak,3);
        k.window(s*d,1.55,0,2.157,1.291,s*pi/2,'lit',oak,3);
        k.box(s*.804,1.11,3.05,.147,2.232,.14,oak,'wood');
      }
      k.box(0,2.349,3.07,2.028,.234,.246,oak,'wood');
      k.box(0,2.752,0,d*2+.352,.155,6.35,oak,'wood');
      k.box(1.273,4.234,-1.09,.693,2.274,.64,0x954d37,'brick');
      k.box(1.273,5.37,-1.09,.792,.229,.759,ash,'stone');
    });
    for(const s of sides){
      k.box(36+1.637*s,1.455,-29.99,.247,2.91,.179,oak,'wood');
      k.box(36+4.031*s,2.69,-29.976,.19,5.428,.21,oak,'wood');
      k.beam([36+1.763*s,.127,-29.872],[36+3.986*s,2.938,-29.872],.143,oak);
      k.window(36+2.873*s,4.064,-29.981,2.321,1.408,0,'lit',oak,4);
      k.window(36+2.873*s,4.064,-30.267,2.321,1.408,pi,'night',oak,4);
      sconce(k,36+1.645*s,2.384,-30);
      k.box(36+1.94*s,5.01,30,.213,9.971,4.137,oak,'wood');
      for(const y of [2.683,6.114,9.738])k.box(36,y,30,4.322,.226,4.321,oak,'wood');
      k.window(36+2.018*s,4.433,30,1.183,1.587,s*pi/2,'lit',oak);
    }
    k.box(36,3.03,-29.913,12.22,.245,.252,oak,'wood');
    k.box(36,5.267,-29.986,12.29,.241,.296,oak,'wood');
    k.pipe([36,8,31.934],[36,8,32.812],.324,iron);
    k.pipe([36,8,32.787],[36,8,32.94],.252,gold);
    Art.rotor(k,root,36,8,32.581,0,.233,p=>{
      for(let i=0;i<4;i++)p.at(0,0,0,0,()=>{
        p.box(0,2.964,0,.162,6.111,.173,oak);
        p.box(.538,3.774,0,.984,4.322,.066,lime);
        p.box(1.011,3.776,0,.079,4.439,.088,oak);
        for(let j=0;j<8;j++)p.box(.518,1.607+j*.618,0,1.144,.073,.118,oak);
      },0,i*pi/2);
    },0,.362);
    for(let j=0;j<4;j++)k.at(0,0,0,j*pi/2,()=>{
      const d=j%2?48:46,w=j%2?92:96;
      k.box(0,2.553,d+.153,w,.161,.571,oak,'wood');
      for(let x=-w/2+1;x<w/2;x+=3){
        k.box(x,1.39,d,.232,2.778,.631,oak,'wood');
        k.cyl(x,2.997,d,.249,.477,oak,'wood',5,.01);
      }
    });
    k.backdrop(()=>{
      k.box(0,-.512,0,207,.582,208,0x444450,'grass');
      for(let j=0;j<48;j++){
        const a=j*pi/24,d=76+k.r()*14;
        Art.rock(k,Math.sin(a)*d,-4,Math.cos(a)*d,10+k.r()*9,7+k.r()*16,13,0x4a4156);
      }
    });
  }
  function build(k,w,root){
    ramparts(k);court(k);bailey(k,root);
  }
  Art.worlds.castle={sky:['steeples',0x423457,0x703d54,.43,2,1.387,.374,.869],
    light:{sun:[0xffbc81,.891,[-17,12,21]],hemi:[0xf7e5fc,0x877397,.797],fog:[0xb47c75,32,111]},build};
})();
