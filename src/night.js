// Slasher. The map's original fog distances are the visibility budget. Most
// of the light comes from contained work lamps and small patches of bounce.
(function () {
  'use strict';
  const { LM,THREE:T }=window, {Art,E}=LM, PI=Math.PI, sides=[-1,1];
  const ink=0x141b25, iron=0x465467, gold=0xd58d36, cream=0xe6d4b6, rust=0x965332;
  const warm=0xffaa54, blue=0x75bfff, pine=0x557861, oak=0x694630;
  function night(name,sky,hemi,sun,fog,build) {
    Art.worlds[name]={sky,light:{hemi,sun,phong:true,fog},build(k,w,root){
      exits(k,w);
      huts(k);
      corners(k);
      yards(k);
      halls(k);
      build(k,w,root);
    }};
  }
  night('shift',['nightfall',0x081629,0x06121f,.118,2,1.237,.396,.87],
    [0x95c4e7,0x4e3954,.687],[0x90bfee,.396,[8,18,9]],[0x102335,3,21],steelworks);
  night('camp',['wildwood',0x070f23,0x091423,.431,2,1.36,.416,.764],
    [0x8fb2e6,0x374468,.742],[0xaccbff,.393,[-13,21,7]],[0x0e1c2a,3,26],camp);
  night('farm',['wildwood',0x101827,0x14161b,.152,2,1.37,.362,.691],
    [0xa1b5d4,0x655042,.695],[0xaabcef,.396,[13,19,-6]],[0x191e27,3,25],farm);
  night('timber',['nightfall',0x051a24,0x09171b,.196,2,1.23,.323,.926],
    [0x9dcdde,0x21383f,.741],[0x79b3df,.428,[-9,22,6]],[0x0c252b,4,26],mill);
  night('abbey',['wildwood',0x0e102f,0x0c0e29,.437,2,1.69,.374,.86],
    [0xb9b5ff,0x51446c,.673],[0xbab9ff,.393,[-10,20,7]],[0x171932,4,26],abbey);

  Art.surfaces.push((name,def,[,y,,w,h,d,c,f])=>{
    if(!def.vaults) return;
    if(f===1 && c===0x31261f && name!=='shift') return null; // old top step inside the cabin gable
    if(name==='farm' && f===1 && c===0x5a1f1a && y>=7.2) return null;
    if(name==='shift' && y===3 && h===.3 && Math.min(w,d)===3) return [0x838791,'deck'];
    if(name==='farm' && c===0x2c3520) return [0x555843,'grass'];
  });

  // No layer crosses the vault aperture, the pallet hinge sweep, the gate
  // travel, or either lane. A finger of yellow on both sides marks the sill.
  function exits(k,w) {
    for(const [x,z,turned] of k.def.vaults) k.at(x,0,z,turned?PI/2:0,()=>{
      for (const s of sides) {
        k.box(0,2.486,s*.267,2.146,.136,.094,iron);
        k.box(0,.821,s*.27,1.56,.121,.065,ink);
        k.hazard(0,.807,s*.308,1.446,.126,s<0?PI:0);
        k.box(s*.871,1.593,0,.116,1.9,.567,iron);
        for(const y of [1.11,2.098]) k.box(s*.87,y,0,.127,.151,.579,0xe4a63f);
        k.box(s*.721,.966,0,.106,.038,.602,0xeec65a,'lit');
      }
      k.spill(0,.849,0,0xffac40,.537,1.88,1.497,1.636);
    });
    for(const [x,z,turned] of k.def.pallets) k.at(x,0,z,turned?PI/2:0,()=>{
      for(const s of sides) {
        k.box(1.252*s,1.365,0,.196,2.63,.663,iron);
        k.box(1.252*s,2.482,0,.241,.104,.716,0xcc8a2b,'lit');
      }
      k.spill(0,1.645,0,warm,.396,2.64,2.16,2.62);
    });
    for(const [i,g] of w.gates.entries()) {
      const [x,,z,width]=k.def.gates[i];
      k.at(x,0,z,z<0?0:PI,()=>{
        for(const s of sides) {
          k.box(s*2.814,2.091,0,.493,4.182,.696,iron,'works');
          k.box(s*2.814,1.351,.381,.331,2.541,.094,ink);
          k.box(s*2.814,1.315,.449,.081,2.315,.064,0xb5d4cc,'lit');
          k.lamp(s*2.814,3.167,.368,.471,0,0xff8651,.59);
          k.cyl(s*2.814,4.227,0,.127,.241,0xff5c47,'lit');
          k.halo(s*2.814,4.47,0,0xff4d39,1.91,.65);
        }
        k.truss(0,3.914,0,5.697,.552,.38,iron,9);
        k.board(0,3.852,.231,3.511,.682,i?'SOUTH  EXIT':'NORTH  EXIT',0,0x162a2f,0xffeccc,true);
        k.spill(0,.143,.8,0xe49b63,.732,4.7,3.4,3.5);
        k.box(0,.03,-3.977,width-.361,.019,.067,0x99917a);
        k.sign(0,1.953,-9.681,3.728,.646,'SAFE ZONE',0x17392d,0x9effc7);
        k.lamp(0,2.484,-9.625,1.268,0,0x7dfdd4);
      });
      for (const s of sides) {
        const hinge=s<0?g.hr:g.hl;
        const brace=new Art.SetBuilder(k.name,k.def,k.theme);
        for(const t of sides) {
          brace.beam([s*.12,.667,t*.181],[s*(width/2-.15),2.15,t*.181],.103,iron);
          for (const y of [.535,2.207]) brace.box(.147*s,y,t*.185,.323,.242,.084,0x8f7055);
          brace.box(s*(width/2-.093),1.473,t*.18,.112,2.91,.092,ink);
          brace.box(s*(width/2-.093),1.381,t*.24,.174,.261,.089,0xb0975e);
        }
        brace.finish(hinge);
      }
    }
    for(const [x,y,z,w,h,d,,flag] of k.def.boxes) {
      if(flag || y!==0 || h!==3 || Math.max(w,d)<19 || Math.min(w,d)>.32)continue;
      const across=w>d,l=Math.max(w,d),steel=k.name==='shift';
      k.at(x,0,z,across?0:PI/2,()=>{
        k.box(0,2.959,0,l,.147,.402,steel?iron:oak);
        for(let u=-l/2+.156;u<l/2;u+=3.85) {
          k.box(u,1.607,0,.171,3.214,.466,steel?iron:oak);
          if(k.r()<.29) {
            k.box(u,2.899,0,.193,.036,.497,0x9b6954,'lit');
            Art.tuft(k,u,.032,.264,.68);
          }
        }
      });
    }
  }

  // Chase huts and generator cabins have different plans. Dress only the
  // full-length walls, leaving the entire threshold and vault rectangle clear.
  // Give each return wall its own landmark on both approaches to the vault.
  // The trim stays shallow so the end of a chase wall still reads accurately.
  function corners(k) {
    let n=0;
    for(const [x,y,z,w,h,d] of k.def.boxes){
      if(y!==0 || h!==2.36 || Math.min(w,d)!==.48) continue;
      const half=Math.max(w,d)/2, dir=++n%2?1:-1;
      k.at(x,0,z,w<d?PI/2:0,()=>{
        for(const side of sides) k.at(0,0,side*.24,side<0?PI:0,()=>{
          if(k.name==='shift'){
            k.box(0,1.21,.012,1.37,1.13,.045,iron,'works');
            k.box(0,1.21,.04,1.21,.96,.026,ink);
            for(let i=0;i<6;i++) k.box(0,.84+i*.15,.068,1.14,.077,.052,i%2?iron:0x556676,'works',-.32);
            k.box(.39,1.93,.038,.54,.155,.087,ink);
            k.box(.39,1.93,.085,.426,.074,.02,0xff6e37);
            k.halo(.39,1.93,.11,0xff5522,.54,.36);
            for(const s of sides) for(const y of [.43,1.94]) k.box((half-.28)*s,y,.03,.098,.16,.06,gold);
          }else if(k.name==='abbey'){
            const rock=0x807985;
            for(const s of sides){
              k.box(.52*s,1.03,.034,.112,1.28,.09,rock,'stone');
              k.beam([.52*s,1.66,.04],[0,2.12,.04],.11,rock,'stone');
              k.box(s*.52,.36,.04,.27,.18,.115,rock,'stone');
            }
            k.box(0,1.36,.025,.38,.38,.063,ink,'stone',0,0,PI/4);
            k.box(0,1.36,.063,.18,.18,.027,0xc49552,'paint',0,0,PI/4);
            k.box(0,.6,.052,.57,.09,.11,iron);
            for(const s of sides){
              const top=.83+s*.049;
              k.pipe([s*.118,.64,.076],[s*.118,top,.076],.044,cream,'paint',6);
              k.pipe([s*.118,top,.076],[s*.118,top+.109,.076],.034,warm,'paint',5,.002);
            }
            k.halo(0,.9,.138,warm,.76,.45);
          }else{
            const camp=k.name==='camp', saw=k.name==='timber';
            const stain=camp?0x30796b:saw?0xd87a2e:0x9f4132;
            k.beam([dir*(.19-half),.45,.039],[dir*(half-.19),1.94,.039],.13,oak,'wood',.068);
            for(const s of sides) for(const y of [.44,2.01])
              k.pipe([s*(half-.33),y,.026],[s*(half-.33),y,.086],.047,iron,'works',6);
            k.box(0,1.25,.084,.69,.69,.044,cream,'paint',0,0,PI/4);
            k.box(0,1.25,.109,.607,.607,.018,stain,'paint',0,0,PI/4);
            if(camp){
              for(let i=0;i<3;i++) k.pipe([0,1.11+i*.108,.125],[0,1.31+i*.108,.125],.16-.033*i,cream,'paint',4,0);
              k.box(0,1.07,.134,.056,.128,.022,cream);
            }else if(saw){
              for(const i of [-1,0,1]) k.box(i*.12,1.25,.133,.055,.312,.022,ink,'paint',0,0,-.33);
            }else{
              for(const s of sides) k.beam([-.15*s,1.1,.135],[.15*s,1.4,.135],.064,cream);
            }
          }
        });
      });
    }
  }
  // The free-standing pieces between the landmarks (LM yards in maps.js), each in its map's own material. Detail
  // stays within a hand's width of the real box, so what you see is what you bump into.
  function yards(k) {
    for(const [piece,x,z,w,h,d] of k.def.yards||[]) {
      const turned=w<d, len=turned?d:w, thick=turned?w:d;
      k.at(x,0,z,turned?PI/2:0,()=>{
        const bulk=piece==='stack'||piece==='block'||piece==='low';
        if(k.name==='camp') (bulk?timbers:bramble)(k,len,h,thick,piece);
        else if(k.name==='farm') (piece==='block'?shed:piece==='low'?drystone:bales)(k,len,h,thick);
        else if(k.name==='timber') (bulk&&piece!=='low'?timbers:planks)(k,len,h,thick,piece);
        else if(k.name==='abbey') (bulk?tomb:ruin)(k,len,h,thick);
        else if(!bulk) pipes(k,len,h,thick);
        else if(piece==='low') crate(k,len,h,thick);
      });
    }
  }
  const ends=(k,half,draw)=>{ for(const s of sides) k.at(0,0,0,s>0?0:PI,()=>draw(half,s)); };
  // A hedge of brambles: a dark core with leaves breaking its outline.
  function bramble(k,len,h,t) {
    const n=Math.max(2,Math.round(len/1.05));
    for(let i=0;i<n;i++) {
      const u=(i+.5)*len/n-len/2;
      Art.bush(k,u,h-.62,0,.92+k.r()*.24,i%3?0x86a878:0xa9b779);
      for(const s of sides) {
        Art.bush(k,u+k.r()*.3-.15,.12+k.r()*.2,s*(t*.5-.2),.86+k.r()*.2,i%2?0x6d9168:0x87a06c);
        Art.bush(k,u+k.r()*.4-.2,1.02+k.r()*.25,s*(t*.5-.24),.82+k.r()*.2,0x7c9e70);
      }
    }
    for(const s of sides) for(const y of [.14,.95,1.7]) for(const u of [-.24,.24]) Art.bush(k,s*(len/2-.12),y+k.r()*.15,u*t,.8+k.r()*.2,y>1?0x86a878:0x6d9168);
    k.detail(()=>{ for(let i=0;i<n*3;i++) { const s=i%2?1:-1; k.box((k.r()-.5)*len*.92,.5+k.r()*1.7,s*(t*.5+.1),.06,.06,.06,0xb8394a); } });
  }
  // Cut trunks laid lengthways between posts.
  function timbers(k,len,h,t,piece) {
    const r=piece==='low'?.24:.29, rows=Math.max(1,Math.floor(h/(r*1.84)));
    for(let j=0;j<rows;j++) for(const s of sides) {
      const y=r+j*(h-2*r)/Math.max(1,rows-1), c=(j+s)%3?0x7f5b3d:0x6a4a33;
      k.pipe([-len/2-.05,y,s*(t/2-r*.78)],[len/2+.05,y,s*(t/2-r*.78)],r,c,'wood',9);
    }
    const cols=Math.max(2,Math.floor(t/(r*1.9)));
    ends(k,len/2,half=>k.at(half,0,0,PI/2,()=>{
      for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
        const y=r+j*(h-2*r)/Math.max(1,rows-1), u=(i-(cols-1)/2)*(t-2*r)/Math.max(1,cols-1);
        k.pipe([u,y,-.02],[u,y,.075],r*.94,(i+j)%3?0xc79a63:0xb0814c,'wood',9);
        k.pipe([u,y,.07],[u,y,.084],r*.42,0x946538,'paint',8);
      }
    }));
    if(piece!=='low') for(const s of sides) for(const u of sides) {
      k.box(u*len*.34,h*.52,s*(t/2+.1),.15,h*1.04,.12,0x4b3527,'wood');
      k.box(u*len*.34,h*.97,s*(t/2+.1),.19,.1,.16,iron);
    }
    for(let i=0;i<3;i++) Art.tuft(k,(k.r()-.5)*len,0,(i%2?1:-1)*(t/2+.1),.6);
  }
  // Two courses of straw bales with twine, the upper one laid across the joints.
  function bales(k,len,h,t) {
    for(let j=0;j<3;j++) {
      const high=h/3, n=Math.max(1,Math.round(len/1.5)), shift=j%2?.5:0;
      for(let i=0;i<=n;i++) {
        const a=Math.max(0,i-shift)*len/n, b=Math.min(len,(i+1-shift)*len/n); if(b-a<.08) continue;
        const u=(a+b)/2-len/2, puff=.02+k.r()*.05;
        k.box(u,high*(j+.5),0,b-a-.05+(a===0||b===len?.1:0),high-.04,t+puff*2,[0xb58a45,0xa67b38,0xc09a55][(i+j)%3],'wood');
        for(let q=0;q<3;q++) for(const s of sides) k.beam([u+(k.r()-.5)*(b-a)*.8,high*(j+k.r()),s*(t/2+puff+.012)],[u+(k.r()-.5)*(b-a)*.8,high*(j+k.r()),s*(t/2+puff+.012)],.022,k.r()<.5?0xe3c27a:0x8a6430);
        if(b-a>.7) for(const q of sides) for(const s of sides) k.box(u+q*(b-a)*.27,high*(j+.5),s*(t/2+puff+.008),.035,high-.05,.02,0x8a4a35);
      }
    }
    for(let i=0;i<Math.ceil(len);i++) for(const s of sides) Art.tuft(k,(k.r()-.5)*len,-.02,s*(t/2+.07),.44+k.r()*.2,0xe3c06f);
  }
  function drystone(k,len,h,t) {
    for(let j=0;j<3;j++) for(let i=0;i<7;i++) for(const s of sides)
      Art.rock(k,((i+.5+(j%2)*.3)/7-.5)*len*.96,h*(j+.5)/3,s*(t/2-.09),len/7.2,h/3+.03,.34,[0x8a857a,0x747067,0x9b9484][(i+j)%3]);
    for(let i=0;i<6;i++) Art.rock(k,((i+.5)/6-.5)*len,h+.02,0,len/6.4,.2,t*.86,0x9a9385);
    Art.tuft(k,len*.3,0,t/2+.05,.7); Art.tuft(k,-len*.34,0,-t/2-.05,.7);
  }
  // A lean-to with a tin roof, doors chained shut.
  function shed(k,len,h,t) {
    k.box(0,h+.1,0,len+.5,.1,t+.5,0x59606a,'works',.05);
    for(const s of sides) k.at(0,0,s*t/2,s>0?0:PI,()=>{
      for(let i=0;i<7;i++) k.box(((i+.5)/7-.5)*len,h/2,.02,len/7-.05,h,.05,i%2?0x8c4433:0x7d3a2c,'wood');
      for(const q of sides) { k.box(q*len*.19,1.03,.06,len*.36,2.02,.05,0x9b5240,'wood'); k.beam([q*.06,.14,.1],[q*len*.35,1.9,.1],.1,0xd3c19a); }
      k.box(0,1.12,.11,.4,.07,.05,iron); k.box(0,1,.13,.14,.18,.06,gold,'works');
    });
    ends(k,len/2,half=>k.at(half,0,0,PI/2,()=>{ for(let i=0;i<6;i++) k.box(((i+.5)/6-.5)*t,h/2,.02,t/6-.05,h,.05,0x7d3a2c,'wood'); }));
  }
  function planks(k,len,h,t) {
    const rows=Math.round(h/.25);
    for(let j=0;j<rows;j++) for(const s of sides) {
      const o=(k.r()-.5)*.1;
      k.box(o,h*(j+.5)/rows,s*(t/2+.01),len-.06,h/rows-.045,.07,[0xb98a55,0xa67a48,0xc89c64][j%3],'wood');
      k.box(s*(len/2+.01),h*(j+.5)/rows,0,.07,h/rows-.045,t-.06,j%2?0xd8b27a:0xc79c63,'wood');
    }
    for(const u of sides) for(const s of sides) k.box(u*len*.32,h/2,s*(t/2+.055),.09,h+.04,.05,iron);
    for(let i=0;i<4;i++) k.box(((i+.5)/4-.5)*len*.9,h+.05,0,.13,.1,t+.16,0x6d4b31,'wood');
  }
  // A broken wall: courses of block, a ragged top and ivy.
  function ruin(k,len,h,t) {
    const n=Math.max(2,Math.round(len/1.1));
    for(let i=0;i<n;i++) {
      const u=((i+.5)/n-.5)*len, up=.06+k.r()*.5;
      k.box(u,h+up/2,(k.r()-.5)*.1,len/n-.06,up,t*.86,i%2?0x7f7b86:0x6a6672,'stone');
      for(const s of sides) for(let j=0;j<4;j++) if(k.r()<.55)
        k.box(u+(k.r()-.5)*.3,h*(j+.5)/4,s*(t/2+.012),.5+k.r()*.34,h/4-.1,.05,[0x85818d,0x77737f,0x94909a][(i+j)%3],'stone');
    }
    for(const s of sides) { k.box(0,.14,s*(t/2+.05),len+.06,.28,.12,0x5d5965,'stone'); }
    for(let i=0;i<Math.ceil(len/1.6);i++) {
      const s=i%2?1:-1, u=(k.r()-.5)*len*.86;
      for(let j=0;j<3;j++) Art.spray(k,0,u+(k.r()-.5)*.4,h-.2-j*.55,s*(t/2+.09),1.05-j*.2,.95,s>0?0:PI,-.12,0x6f9277);
      Art.tuft(k,u,0,s*(t/2+.12),.66);
    }
  }
  function tomb(k,len,h,t) {
    k.box(0,.16,0,len+.24,.32,t+.24,0x5d5965,'stone');
    k.box(0,h+.07,0,len+.26,.16,t+.26,0x8e8a95,'stone');
    k.box(0,h+.22,0,len-.1,.16,t-.1,0x77737f,'stone');
    for(const s of sides) k.at(0,0,s*t/2,s>0?0:PI,()=>{
      for(const u of [-.42,0,.42]) k.box(u*len,h*.53,.04,.2,h-.4,.1,0x918d98,'stone');
      for(const u of [-.21,.21]) { k.box(u*len,h*.5,.015,len*.3,h*.56,.05,0x3c3945,'stone'); k.box(u*len,h*.52,.05,.07,h*.34,.04,0xb5a697); k.box(u*len,h*.6,.05,.25,.07,.04,0xb5a697); }
      if(h>2) { k.cyl(0,h*.5+.3,.17,.05,.2,cream); k.cyl(0,h*.5+.45,.17,.03,.08,warm,'lit',6,.004); k.halo(0,h*.5+.45,.18,warm,.9,.5); }
      Art.tuft(k,len*.36,0,.16,.7);
    });
  }
  // A long tool chest: lids, clasps and a striped kick plate.
  function crate(k,len,h,t) {
    k.box(0,h+.03,0,len+.08,.09,t+.1,iron,'works');
    for(const s of sides) k.at(0,0,s*t/2,s>0?0:PI,()=>{
      k.hazard(0,.14,.03,len-.1,.2);
      for(let i=0;i<4;i++) { const u=((i+.5)/4-.5)*len; k.box(u,h*.56,.03,len/4-.14,h*.56,.06,0x8f4f2e,'works'); k.box(u,h*.8,.08,.2,.12,.06,gold); }
    });
    ends(k,len/2,half=>k.box(half+.03,h*.52,0,.07,h*.86,t-.12,iron,'works'));
  }
  // A rack of ducts between uprights.
  function pipes(k,len,h,t) {
    for(const [j,y] of [.34,.98,1.62,2.2].entries()) for(const s of sides) {
      k.pipe([-len/2+.04,y,s*(t/2-.16)],[len/2-.04,y,s*(t/2-.16)],.235,[0x9a5233,0x4f6673,0xb8813a,0x3f525e][j],'works',10);
      for(const u of sides) k.pipe([u*len*.22-.07,y,s*(t/2-.16)],[u*len*.22+.07,y,s*(t/2-.16)],.275,iron,'works',10);
    }
    for(let i=0;i<=2;i++) k.box((i/2-.5)*(len-.16),h/2,0,.16,h+.06,t+.12,iron,'works');
    for(const s of sides) { k.box(len*.27,1.3,s*(t/2+.1),.34,.34,.05,gold); k.halo(len*.27,1.3,s*(t/2+.16),0xffae4a,.9,.35); }
  }
  // The hall's roof, door frames and lights.
  function halls(k) {
    const steel=k.name==='shift', stone=k.name==='abbey';
    const skin=steel?'works':stone?'stone':'wood', trim=steel?gold:stone?0x9a95a0:0xc79a62;
    const title={camp:'MESS  HALL',farm:'MILKING  SHED',shift:'PRESS  HALL',timber:'DRYING  SHED',abbey:'CHAPTER  HOUSE'}[k.name];
    for(const [x,z,turns] of k.def.halls||[]) k.at(x,0,z,-turns*PI/2,()=>{
      if(!steel) k.roof(0,3.24,0,11.9,13.9,2.3,stone?0x3b3944:k.name==='farm'?0x61271e:0x473a36,skin,PI/2,trim);
      else for(const u of [-4,0,4]) { k.box(u,3.52,0,1.5,.56,5.4,iron,'works'); k.vent(u,3.52,2.72,1.2,.36,0,4); k.vent(u,3.52,-2.72,1.2,.36,PI,4); }
      for(const s of sides) k.at(0,0,0,s>0?PI:0,()=>{ // the door is at x -3.9 on the -z face, turned to face +z here
        const face=5.5+.25;
        for(const u of [2.9,4.9]) k.box(u,1.15,face+.02,.16,2.3,.1,trim,skin);
        k.box(3.9,2.36,face+.02,2.16,.15,.1,trim,skin);
        k.board(3.9,2.68,face+.05,2.2,.36,title,0,ink,cream);
        k.lamp(5.4,2.3,face+.08,.4,0,warm,.9);
        k.spill(3.9,.2,face+.8,0xff9f51,.7,3.2,2.4,3);
        for(const u of [-4.9,-1.2]) k.window(u,1.6,face,1.5,1.05,0,u<-3?'lit':'night',trim,2);
        k.box(0,.12,face+.03,13.1,.24,.1,iron);
      });
      // tables along the partitions and a low light in each bay
      for(const s of sides) {
        k.lamp(s*3.4,2.5,s*-3.7,.7,0,warm,.5,PI/2); k.spill(s*3.4,1,s*-3.7,warm,.95,3.4,2.4,2.4);
        k.box(s*-.5,2.64,s*-1.9,7.06,.08,.38,trim,skin);
      }
      k.spill(0,.5,0,warm,.85,3.6,2.4,2.2);
    });
  }
  function huts(k) {
    let i=0;
    const steel=k.name==='shift',stone=k.name==='abbey',mill=k.name==='timber';
    const frame=steel?iron:stone?0x928a83:0x98644a,skin=steel?'works':stone?'stone':'wood';
    const titles={camp:'RANGER',farm:'TOOLS',shift:'BAY',timber:'KILN',abbey:'CRYPT'};
    for(const b of k.def.boxes) {
      const [x,y,z,w,h,d,c,flag]=b;
      if(y===2.72 && h===.22 && Math.max(w,d)===8.9) {
        // The chase hut has a walkable roof. Use a shallow rim, not a gable.
        const turned=w<d;
        k.at(x,y,z,turned?PI/2:0,()=>{
          for(const s of sides){
            k.box(0,.126,s*3.531,8.956,.246,.123,frame,skin);
            k.box(s*4.447,.121,0,.099,.24,7.022,frame,skin);
            for(const t of sides) {
              k.box(3.815*s,-1.371,t*3.277,.195,2.73,.138,frame,skin);
              k.box(3.815*s,-.423,t*3.337,.228,.156,.066,iron);
            }
            k.lamp(s*2.35,-.562,3.326*s,.357,s>0?0:PI,steel?blue:warm,.47);
          }
          k.lamp(0,-.097,0,.765,0,warm,.38,PI/2);
          k.spill(0,-2.374,0,warm,.316,3.2,2.091,2.7);
        });
      }
      if (flag!==1 || c!==0x3a2d24 || h!==.3 || y!==2.6) continue;
      i++;
      if(!steel) k.roof(x,2.934,z,w+.24,d+.34,1.44,stone?iron:0x513737,skin,0,frame);
      const openZ=k.def.boxes.some(v=>v[0]===x && v[1]===2.2 && Math.abs(v[2]-z+(d-.6)/2)<.01 && v[3]===1.6);
      k.at(x,0,z,openZ?0:PI/2,()=>{
        const width=(openZ?w:d)-.6, depth=(openZ?d:w)-.6;
        k.spill(0,.428,0,warm,.57,3.576,2.276,3.338);
        k.lamp(0,2.51,0,.611,0,warm,.533,PI/2);
        for(const s of sides) {
          const face=depth/2+.128;
          k.at(0,0,0,s>0?0:PI,()=>{
            for(const t of sides) {
              k.box(t*(width/2-.01),1.31,face,.206,2.618,.144,frame,skin);
              k.box(t*.864,1.111,face,.118,2.222,.144,frame,skin);
              k.box(t*.856,.174,face+.015,.152,.313,.175,iron);
            }
            k.box(0,2.248,face,2.011,.14,.149,frame);
            k.box(0,.029,face,1.623,.051,.267,iron);
            k.board(0,2.456,face+.034,1.581,.248,titles[k.name]+'   '+String(i).padStart(2,'0'),0,ink,cream);
            const margin=(width/2+.8)*.5;
            k.window(-margin,1.425,face,Math.min(width*.25,1.45),.95,0,i%3?'lit':'night',frame,2);
            k.lamp(1.161,2.11,face+.06,.38,0,warm,.77);
            k.spill(.157,.184,face+.371,0xff9f51,.583,2.75,2.461,2.84);
            k.box(0,.124,depth/2-.241,width,.16,.069,frame,skin);

          });
          k.window(s*(width/2-.139),1.415,0,1.657,1.148,-s*PI/2,'night',frame,2);
          k.window(s*(width/2+.139),1.415,0,1.657,1.148,s*PI/2,stone?'lit':'night',frame,2);
          if(!steel) Art.tuft(k,width*.45*s,.024,face+.087,.723);
        }
      });
    }
    // Each existing point source gets a pendant or a wall bracket. Anchor
    // the wire to the nearest actual ceiling, beam or post in the map.
    const hooks={
      shift:[[-10,3,0],[10,3,0],[0,9.18,-11],[0,9.18,11]],
      timber:[[-13,8.05,0],null,[13,8.05,0],null],
      abbey:[[0,8.23,-12],[-16,3.22,-18],[0,8.23,12],[16,3.22,18]],
      farm:[[-18,4.963,-31],[-35,6.57,-31],[16,2.92,23],[0,5.153,6.5],[-38,4.291,17],[40,8.45,36]]
    };
    if(mill) for(const s of sides) k.box(s*13,8.125,0,.168,.19,12.18,iron);
    if(stone) for(const s of sides) {
      k.box(s*16,2.9,s*18,.144,.792,.192,iron);
      k.pipe([s*16,3.249,s*18],[s*18,3.249,s*20],.041,iron);
    }
    if(k.name==='farm') k.cable([-19,7.06,15],[19,8.07,-2],2.412,.029,ink,'paint',19);
    for (const [j,[x,z,h=2.2,top]] of (k.def.lamps||[]).entries()) {
      const hy=h+.247;
      const hook=top ? [x,top,z] : hooks[k.name]?.[j] || (k.name==='camp'&&x===-40?[x,8.45,z]:
        k.name==='camp'&&x===22?[x,3.05,z]:k.name==='camp'&&x===17?[17,3,22]:[x,2.61,z]);
      k.cyl(x,hy,z,.207,.152,iron,'paint',10,.084);
      k.cyl(x,hy-.073,z,.206,.029,0xffcd84,'lit',10);
      k.pipe([x,hy+.056,z],hook,.022,iron,'paint',5);
      k.spill(x,h-.75,z,0xffbe81,.423,2.918,2.87,2.939);
    }
  }

  // Live repair stations share one shell across the six possible machines.
  // Progress, status, vibration and exhaust remain driven by updateFuses.
  let station;
  Art.generator=()=>{
    if(!station) {
      const k=new Art.SetBuilder('generator',{},{}), shell=station=new T.Group();
      k.plate(0,.139,0,1.197,.197,.818,ink);
      k.plate(0,.584,0,.99,.723,.695,0xb85428,'works');
      k.plate(0,.955,0,1.045,.084,.747,0xdd8330);
      for(const s of sides) {
        k.box(0,.261,s*.373,1,.087,.049,0xbd9555);
        k.box(0,.843,s*.372,.927,.041,.056,0xebac58);
        k.vent(.155*s,.586,.389*s,.533,.368,s<0?PI:0,7);
        k.box(-.309*s,.587,.392*s,.293,.408,.06,iron);
        k.pipe([-.309*s,.646,.415*s],[-.309*s,.646,.449*s],.103,ink,'paint',12);
        k.pipe([-.309*s,.646,.448*s],[-.309*s,.646,.458*s],.078,cream,'paint',12);
        k.beam([-.328*s,.619,.465*s],[-.281*s,.697,.465*s],.012,0xb52a20);
        for(let i=-1;i<=1;i++) k.box(-s*(.309+i*.069),.472,.429*s,.045,.061,.03,i?0x232633:0xd95c28);
        for(const t of sides) {
          k.box(.49*s,.047,.336*t,.177,.094,.148,iron);
          k.pipe([s*.552,.209,t*.366],[s*.552,.953,t*.366],.042,iron);
          k.pipe([s*.552,.776,t*.366],[s*.552,.86,t*.366],.046,0xc89649);
        }
        k.pipe([s*.552,.947,-.366],[s*.552,.947,.366],.045,iron);
        k.pipe([s*.535,.564,0],[s*.584,.564,0],.234,ink,'paint',14);
        for(let j=-2;j<=2;j++) k.box(.592*s,.564+.07*j,0,.027,.031,.379-.027*j*j,iron);
      }
      k.cyl(.38,1.11,0,.082,.332,0x30303b);
      k.cyl(.38,1.152,0,.096,.062,0x817967);
      k.cyl(.38,1.27,0,.091,.035,iron);
      k.cyl(.38,1.289,0,.069,.004,ink);
      k.cyl(-.28,1.014,0,.159,.082,ink);
      k.cyl(-.28,1.229,0,.143,.045,iron);
      k.cyl(.013,1.044,.188,.093,.065,iron);
      k.finish(shell);
    }
    const model=station.clone();
    const lens=new T.Mesh(new T.CylinderGeometry(.112,.128,.164,12),E.mat(0xffb030,{emissive:0xbb5300}));
    lens.position.set(-.28,1.133,0);
    const bar=new T.Mesh(new T.BoxGeometry(1,.054,.091),E.mat(0x60ffd0,{emissive:0x219b7b}));
    bar.position.y=1.343;
    model.add(lens,bar);
    model.userData={light:lens,bar};
    return model;
  };


  function steelworks(k,w,root) {
    Art.weather(k,root,'ash',1470);
    const gray=0x37485b, heat=0xff7035;
    k.backdrop(()=>{
      for(const s of sides) {
        for (const z of [-40,-22,-4,11,26,42]){
          const x=s*(50+9*k.r());
          Art.stack(k,x,-1,z,18+k.r()*16,1.268,0x973c36);
          Art.tank(k,x,0,z+6,3.457,8.339+8*k.r(),gray,rust);
        }
        for(const x of [-33,-15,13,36])Art.stack(k,x,0,52*s,20+k.r()*11,1.40,0xbc4b37);
      }
    });
    // Overhead travelling cranes, tethered to existing gallery columns
    for(const s of sides) {
      const z=s*11;
      k.truss(0,9.877,z,29.651,1.166,.75,0x965532,24);
      k.box(0,9.293,z,30.752,.151,.976,iron,'works');
      k.box(s*3.31,9.922,z,5.331,.893,1.161,gray,'works');
      k.sign(s*3.31,9.972,z-.598*s,4.724,.68,'HOIST   0'+(s+3),ink,cream,s===1?PI:0);
      for(const dx of [-1,1]) {
        const x=dx*14;
        k.box(x,6.738,z,.897,6.879,.786,gray,'works');
        k.box(x,4.072,z,.959,.218,.879,0xc17e31);
        k.box(x,8.313,z,.967,.168,.879,0xffb350,'lit');
        k.beam([x,6.483,z],[x-dx*3.82,9.552,z],.288,gray);
        k.pipe([s*3.31+dx*.291,9.264,z],[s*3.31+dx*.291,7.221,z],.032,ink);
        k.beam([dx*10,9.332,z],[dx*10,8.48,z-.879*s],.071,ink);
        k.box(dx*10,8.365,z-.879*s,1.464,.379,.672,gray);
        k.lamp(dx*10,8.166,z-.891*s,1.11,0,warm,1.02,PI/2);
        k.spill(dx*10,3.82,z-.853*s,0xffa563,.539,4.084,5.058,4.521);
      }
      k.plate(3.31*s,7.024,z,.998,.674,.421,0xcd7d32);
      k.hazard(3.31*s,7.048,z-.248*s,.839,.236,s>0?PI:0);
      k.cable([-13.74,9.276,z],[13.609,9.267,z],1.743,.044,ink,'paint',19);
      k.cable([s*14,8.934,-11],[s*14,8.914,11],1.631,.069,ink,'paint',17);
      k.truss(s*14,9.34,0,26,.681,.737,gray,19,PI/2);
      for(const d of sides) {
        const x=10*d;
        // Low exhaust ducts in the outside depots and edge stripes
        k.box(x,3.369,s*19.656,10.237,.353,.248,gray,'works');
        k.hazard(x,3.372,s*19.486,5.324,.271,s>0?PI:0);
        k.lamp(x,2.521,s*19.667,.937,s>0?PI:0,heat,.789);
        k.spill(x,.318,s*18.102,heat,.437,3,1.442,3.292);
        k.box(x,3.135,s*5.182,6.124,.194,.332,gray);
        k.box(x,3.185,s*5.382,5.917,.038,.068,0xffbe6a,'lit');
        k.vent(x,1.833,s*4.782,3.422,.691,s>0?PI:0);
        k.lamp(d*10,2.833,s*4.758,.741,s>0?PI:0,warm,.53);
      }
      for(const a of sides) {
        const z=s*8+1.405*a;
        k.box(0,3.31,z,14.067,.018,.095,0xd8ab59);
        for(let n=-3;n<=3;n++)k.box(n*2,3.319,z,.632,.016,.099,iron);
        k.box(0,3.31,z-.092*a,13.947,.018,.027,ink);
      }
      // Hot pipework on the crane frame. At no point does it cross the
      // playable volume, even at the ends of the elevated gangways.
      for(const h of [7.271,7.84]){
        k.pipe([s*13.602,h,-11],[s*13.602,h,11],.212,0x643b30,'works');
        for(let j=-5;j<=5;j++){
          k.pipe([s*13.602,h,2*j-.051],[s*13.602,h,2*j+.051],.262,iron);
          if(h<7.5 && j%2===0)k.pipe([s*13.602,h,2*j+.056],[s*13.602,h,2*j+.104],.23,0xff8b42,'lit');
        }
      }
      for(const t of sides) {
        k.box(13.481*s,7.57,10.61*t,.712,1.412,.191,iron);
        k.lamp(13.092*s,7.425,10.61*t,.811,-s*PI/2,0xff783c,.915);
      }
      k.spill(s*12.43,5.083,0,0xff8c4d,.621,4.127,4.3,7.4);
      // Thin lights under the walk. Nothing projects beyond the steel lip.
      k.truss(0,7.437,s*11,27.67,.535,.351,iron,20);
      k.box(s*14,7.423,0,.521,.412,21.832,iron,'works');
      for(const a of sides) {
        k.box(a*13,5.796,s*5,.504,.236,5.28,iron);
        k.box(a*12.803,5.408,s*5,.045,.257,4.822,a<0?0xff8841:0x65cfe3,'lit');
        k.vent(a*12.785,4.416,s*5,3.348,.811,-a*PI/2);
        k.spill(a*11.932,3.94,s*5,a<0?heat:blue,.841,3.4,3.411,3.2);
        k.lamp(a*6.843,3.023,s*9.503,1.647,-a*PI/2,0xff9755,.728);
      }
      k.box(s*6.938,3.118,0,.144,.307,26.059,gray,'works');
      k.box(s*6.853,3.164,0,.031,.041,25.961,0xffb66b,'lit');
      k.box(0,3.145,s*6.463,13.811,.262,.139,ink);
      k.box(0,3.17,s*6.368,13.727,.046,.041,0x88deef,'lit');
      k.spill(0,2.478,s*5.883,blue,.531,5.449,2.8,2.631);
      k.spill(s*5,1.821,-s*1.012,heat,.487,3.21,3.334,4.237);
      k.spill(0,0,s*2.425,0xd5aa7a,.314,2.416,2.831,3.144);
      k.spill(s*10,3.431,0,0xff8b44,.557,3.417,3.1,3.274);
      k.lamp(0,2.036,s*4.277,1.012,s>0?PI:0,blue,.39);
      k.board(0,1.387,s*4.329,2.454,.548,s===1?'SOUTH  /  02':'NORTH  /  01',s>0?PI:0,ink,0xd1e6e6,true);
    }
    for(const b of k.def.boxes) {
      const [x,y,z,w,h,d,c,f,kind]=b;
      if(f || kind!=='metal' || y>0 || h<2.09 || Math.max(w,d)<1.41 || Math.min(w,d)<.979)continue;
      Art.faces(k,b,(len,high,side,axis)=>{
        // Fired annealing vents. All slats fit the face of the actual
        // container, including the narrow end seen from the survivor spawn.
        if(Math.abs(x)===4 && len<2){
          k.box(0,1.242,.018,len-.208,1.602,.097,ink,'works');
          k.box(0,1.18,.071,len-.432,1.219,.019,0xdd4825,'lit');
          for(let n=0;n<9;n++) {
            const y=.62+n*.143;
            k.box(0,y,.102,len-.397,.097,.058,0x402326,'paint',-.29);
            k.box(0,y-.057,.096,len-.461,.011,.024,0xffcc71,'lit');
          }
          for(const s of sides) k.box(s*.353,1.218,.135,.058,1.372,.055,ink);
          k.halo(0,1.194,.174,0xff6729,2.87,.85);
          k.hazard(0,2.09,.029,len-.254,.153);
          k.spill(0,.617,.578,0xff5627,1.18,2.312,2.104,3.558);
          return;
        }
        k.box(0,.144,.014,len-.083,.253,.092,ink);
        k.box(0,high-.124,.021,len-.044,.186,.105,gray);
        for(const dx of sides) {
          k.box((len*.5-.087)*dx,high*.5,.028,.136,high,.08,gray);
          k.box((len*.5-.084)*dx,high*.5,.078,.062,high-.461,.031,c===0xad572d?0xec8753:0x5ca1a0);
        }
        if(len>3){
          const code=Math.abs(Math.round(x*5+z));
          k.sign(0,high*.588,.052,Math.min(2.46,len*.46),.511,'L M    /    '+String(code).padStart(3,'0'),null,0xe4d8ad,0,false);
          k.lamp(0,high-.247,.098,.559,0,c===0xad572d?warm:blue,.73);
          k.hazard(len*.19,.387,.011,len*.402,.098);
          k.vent(-len*.347,high*.489,.051,len*.174,.591,0,6);
          k.box(len*.337,high*.437,.054,.083,high*.571,.072,gray);
          k.spill(0,.013,.556,c===0xad572d?heat:blue,.378,2.33,2.8,2.22);
        } else {
          k.vent(0,1.39,.032,len*.7,.723,0,7);
          k.box(0,1.94,.038,len*.742,.042,.066,0xd5733e,'lit');
        }
      },true);
    }
    // Service trenches and yellow line ends lie flush with the concrete.
    for(const s of sides) {
      k.box(s*2.641,.009,0,.067,.014,26,0xc28f49);
      for(let i=-3;i<=3;i++) {
        k.box(s*2.443,.008,i*3.68,.145,.012,2.067,0xc28f49);
        k.box(s*6.48,.018,i*3.68,.517,.021,2.795,0x393c43,'deck');
      }
    }
  }


  function clearing(k,root) {
    Art.weather(k,root,'fireflies',1090);
    const [x,z]=k.def.gen;
    k.box(x,1.213,z,1.273,.086,.681,0xa56436,'works');
    k.cyl(x+.6,1.695,z,.097,.052,ink);
    k.pipe([x-.467,1.253,z],[x-.467,1.292,z],.12,iron);
    k.pipe([x-.467,1.294,z],[x-.467,1.306,z],.084,0x9e5243);
    for(let i=0;i<4;i++)k.box(x-.5+i*.33,.62,z+.508,.247,.242,.054,ink);
    k.board(x,.272,z+.501,1.131,.198,'GRID  OUTPUT',0,0x1e252b,0xe5dece);
    k.vent(x,.474,z-.547,1.265,.468,PI,6);
    k.box(x,.054,z,3.077,.023,2.255,0x636578,'deck');
    for (const s of sides) {
      k.hazard(x,.071,z+s*.974,2.916,.172,0,-PI/2);
      k.box(x+s*.993,.13,z-.418,.273,.149,.34,iron);
      k.box(x+s*.993,.216,z-.418,.213,.044,.294,0xffd778,'lit');
      k.halo(x+s*.993,.289,z-.418,0xffbb52,1.81,.981);
      k.spill(x+s*.777,.473,z,0xffab56,.897,2.91,2.62,2.32);
    }
    for(let j=0;j<10;j++) {
      for(const s of sides)k.box(x+(j-4.5)*.136,.938,z+s*.515,.089,.127,.041,0x1d232e);
    }
    for(const s of sides){
      k.vent(x+s*.821,.588,z,.78,.51,s*PI/2,6);
      k.pipe([x+s*.719,1.018,z-.441],[x+s*.719,1.018,z+.441],.051,0x9c6e35);
      for (const t of sides)k.pipe([x+s*.722,.167,z+t*.448],[x+s*.721,1.04,z+t*.441],.044,iron);
    }
    // Trailhead stringers sit well above the jump apex. Endpoints are posts
    // on the field perimeter, never along the escape path.
    for(const v of [-2,15]) {
      const a=[-19,8.07,v],b=[19,7.03,v+3];
      k.cable(a,b,1.516,.029,ink,'paint',19);
      for(let i=0;i<19;i++) {
        const t=i/19,x=a[0]+(b[0]-a[0])*t,y=a[1]-1.038*t-6.064*t*(1-t),z=v+3*t;
        k.cyl(x,y-.088,z,.04,.19,ink);
        k.cyl(x,y-.246,z,.081,.132,i%5?0xffd089:0xe77a4a,'lit');
        k.halo(x,y-.257,z,warm,1.33,.711);
        if(i%3===0) k.spill(x,.46,z,0xffb76a,.207,3.87,4.93,3.862);
      }
      for (const p of [a,b]) {
        let nearest, best=Infinity;
        for(const [x,z,s] of k.def.trees) {
          const d=Math.hypot(x-p[0],z-p[2]);
          if (d<best) { best=d; nearest=[x,3.91*s,z]; }
        }
        if(nearest) k.cable(p,nearest,.271,.03,ink);
      }
    }
  }

  function camp(k,w,root) {
    clearing(k,root);
    k.roof(22,6.852,16,17.42,13.44,2.38,0x524242,'wood',0,oak);
    k.board(22,2.572,22.161,4.316,.589,'HOLLOW PINES',0,0x243a32,cream,true);
    k.lamp(22,2.963,22.443,.98,0,warm,.814);
    k.lamp(22,2.784,9.653,.786,PI,warm,.782);
    for(const s of sides) k.cable([22+s*7.88,6.429,22.31],[22,5.84,22.31],1.396,.047,ink);
    const [fx,fz]=k.def.campfire;
    k.halo(fx,.72,fz,0xff7c2e,4.846,1.331);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      k.pipe([fx+.294*Math.cos(a),.164,fz+.294*Math.sin(a)],[fx+.158*Math.sin(a),.43+k.r()*.741,fz+.198*Math.cos(a)],.157,i%2?0xffda72:0xff7c35,'lit',6,.008);
      Art.rock(k,fx+Math.cos(a)*.761,.175,fz+Math.sin(a)*.761,.267,.194,.255,0x6d6659);
    }
    k.spill(fx,.15,fz,warm,.971,4.07,2.52,4.231);
    // Lookout and lake have a distinctive cool rim across the yard.
    k.roof(-40,8.682,34,4.8,4.815,1.141,0x392f2a,'wood',0,oak);
    k.lamp(-40,8.345,34,.448,0,warm,.756,PI/2);
    k.spill(18,.192,-42,blue,.549,9.45,4,6.44);
    k.box(18,.033,-42,15.81,.022,9.81,0x436986);
    for(let i=0;i<78;i++){
      const px=10.7+14.216*k.r(), pz=-46.675+k.r()*8.96;
      k.box(px,.056,pz,k.r()*.981+.051,.006,.025,0x7095b9);
    }
    for (const s of sides) {
      for (let j=0;j<9;j++)Art.tuft(k,18+s*7.861,.044,-46+j,1.151);
    }
  }

  function farm(k,w,root) {
    clearing(k,root);
    k.roof(-29,7.191,-31,15.631,23.317,4.32,0x61271e,'wood',PI/2,0x7e4128);
    k.roof(24,3.436,26,17.44,13.428,2.93,0x534442,'wood');
    k.board(-29,4.735,-23.769,5.76,1.148,'BLACKWOOD',0,0x572a25,cream,true);
    k.lamp(-29,3.927,-23.65,1.45,0,warm,1.076);
    k.spill(-29,.169,-22.183,warm,.891,4.468,2.76,4.8);
    for (const x of [-36,-22]){
      k.box(x,3.241,-23.814,.161,6.331,.191,0xd3af82);
      for (const s of sides) k.beam([x+s*2.231,.216,-23.806],[x-s*2.231,5.931,-23.806],.151,0xc2ae87);
    }
    // A crown around the existing square silo and a working windmill.
    k.cyl(-38,13.36,14,4.351,1.94,iron,'works',16,.483);
    for (const y of [1,5,10,11.936])k.box(-38,y,14,6.132,.183,6.132,iron);
    k.box(-38,14.531,14,.239,.337,.238,0xff7154,'lit');
    k.halo(-38,14.794,14,0xff5b39,3.233,1);
    k.cyl(40,9.963,36,2.23,2.13,0x83858b,'works',18);
    k.cyl(40,11.414,36,2.41,.739,iron,'paint',16,.08);
    Art.rotor(k,root,-38,9.82,17.41,0,.16,p=>{
      for (let j=0;j<14;j++) p.at(0,0,0,0,()=>{
        p.box(0,2.36,0,.776,1.314,.103,j%3?0xcdaca2:rust);
        p.beam([0,0,.017],[0,2.424,.017],.087,iron);
      },0,j*PI/7);
      p.pipe([0,0,-.445],[0,0,.28],.34,iron);
    });
    cornRows(k);
    // The lower fence rail and iron clips stand out from the solid boards.
    for(const b of k.def.boxes) if(b[6]===0x6b4b2a && b[4]===1) {
      Art.faces(k,b,len=>{
        for(const y of [.166,.93])k.box(0,y,.017,len,.121,.079,0x936849,'wood');
        const n=Math.ceil(len/2.6);
        for(let j=0;j<=n;j++)k.box((j/n-.5)*(len-.12),.544,.059,.116,1.1,.109,oak);
      });
    }
  }

  // Dry stalks rendered in narrow rows. The dense base is as opaque as the
  // original hedge. The tips bend over it without filling the spaces between.
  function maize(c,seed) {
    const r=LM.rng(1671+seed);
    const blade=(x,y,s,v)=>{
      const len=22+r()*54;
      c.beginPath(); c.moveTo(x,y);
      c.quadraticCurveTo(x+s*len*.45,y-v*1.55,x+len*s,y-v*.41+9);
      c.quadraticCurveTo(x+s*len*.53,y-v*1.03,x,y+8);
      c.fillStyle=['#627138','#918240','#c8a653','#736638','#a5a34d'][r()*5|0];c.fill();
      c.strokeStyle='#353424'; c.lineWidth=.96;c.stroke();
      c.beginPath(); c.moveTo(x,y+2);
      c.quadraticCurveTo(x+s*len*.41,y-v*1.29,x+len*s*.81,y-v*.81+4);
      c.strokeStyle='#d5bc63';c.lineWidth=.81;c.stroke();
    };
    for(let j=-1;j<18;j++) {
      const x=j*32+r()*24,y=6+r()*13;
      c.fillStyle='#40371e'; c.fillRect(x-2,y,8,128);
      c.fillStyle='#c19f5c'; c.fillRect(x,y,3.5,128);
      for(let i=0;i<7;i++) blade(x+2,y+12+i*15,i%2===0?-1:1,9+r()*19);
      c.strokeStyle='#ecd58d'; c.lineWidth=1.6;
      for(let n=-2;n<=2;n++){
        c.beginPath(); c.moveTo(x+1.5,y+9); c.lineTo(x+1.5+n*3.84,y-5+r()*8); c.stroke();
      }
    }
  }
  function cornRows(k) {
    for(const [x,y,z,w,h,d,c] of k.def.boxes) {
      if(c!==0x8e8a3c || d!==.45)continue;
      const count=Math.ceil(w/4.2);
      for(let j=0;j<count;j++){
        const pitch=w/count,px=x-w/2+(j+.5)*pitch,dy=2.591+k.r()*.34;
        for(const s of sides){
          const v=j%3+s;
          k.print(px,dy/2,z+s*.234,pitch+.009,dy,'maize'+v,c=>maize(c,v),s>0?0:PI);
        }
      }
      for (const s of sides) {
        k.print(x+s*(w/2+.012),1.309,z,.471,2.614,'maizeEnd',c=>{
          c.scale(6,1);maize(c,4);
        },s*PI/2);
      }
      k.detail(()=>{
        const n=Math.ceil(w/.47);
        for(let j=0;j<n;j++){
          const px=x-w/2+(j+.5)*w/n,dy=1.986+k.r()*.64;
          const s=j%2?-1:1;
          k.box(px,dy*.5,z+s*.244,.026,dy,.033,0xd0ad67);
          for(let a=0;a<3;a++)k.blade(px,dy-.19-a*.574,z+s*.251,.13,.46+k.r()*.23,k.r()*1.1-.55+(s>0?0:PI),.67+k.r()*.83,a===0?0xd1b25c:0xa5a048,j%3-.84);
        }
      });
    }
  }


  function mill(k,w,root) {
    Art.weather(k,root,'dust',1039);
    for(const s of sides) {
      Art.stack(k,s*53,0,-9,27,1.946,0xa24f34);
      Art.stack(k,s*53,0,8,23,1.769,0x873a28);
      // Transfer gantries, mounted high on the existing gallery columns.
      for(const z of [-6,6]) {
        k.truss(s*14,8.242,z,12.47,.762,.541,oak,10);
        for (const x of [9,19])k.box(s*x,5.829,z,.36,5.44,.367,oak,'wood');
        k.lamp(s*13.5,7.722,z,.8,0,warm,.41,PI/2);
      }
      k.truss(0,8.263,s*1.573,18.387,.733,.44,iron,13);
      k.pipe([s*9,8.318,-6],[s*9,8.318,6],.223,iron);
      k.box(s*9,8.234,0,.374,.642,12.443,oak,'wood');
      k.box(s*17,4.928,-s*7.359,4.783,.133,.13,iron);
      for(const dx of [-2,2])k.box(s*17+dx,4.551,-s*7.366,.181,2.563,.128,oak);
      for(const t of sides) {
        k.box(s*14,3.12,t*7.549,12.155,.192,.16,iron);
        k.box(s*14,3.165,t*7.639,12.118,.033,.033,0xefa351,'lit');
        k.lamp(s*9,2.576,t*6.337,.598,t<0?PI:0,warm,.977);
        k.spill(s*9,.341,t*6.341,0xeab06b,.596,3.453,3.485,3.563);
      }
      k.box(0,4.103,s*1.702,11.91,.055,.137,0xe2b978);
      k.box(0,3.119,s*1.746,15.887,.176,.226,0x59483d,'works');
      k.box(0,3.052,s*1.878,15.87,.052,.026,0xffbf6d,'lit');
      k.spill(0,.73,s*1.775,warm,.457,4.131,3.441,3.42);
      k.spill(s*11,3.542,0,warm,.534,4.62,2.571,4.97);
      k.truss(s*8.88,6.99,0,12.06,.736,.497,iron,9,PI/2);
      k.lamp(s*9.282,6.302,0,.722,-s*PI/2,warm,.975);
      k.box(s*9.282,7.225,0,.17,1.941,.155,iron);
      k.board(s*9.282,7.017,0,5.539,.937,s<0?'INFEED   01':'LAST CUT MILL',-s*PI/2,0x36221a,0xffd799,true);
      k.spill(s*8,3.483,0,warm,.715,3.35,3.437,3.613);
      k.board(s*15,1.356,s*.246,3.36,.721,'LAST CUT MILL',s<0?PI:0,0x283330,cream);
      Art.gear(k,root,s*14,6.31,s*6.474,1.78,s*.28);
      k.pipe([s*14,6.31,s*5.838],[s*14,6.31,s*6.594],.231,iron);
      k.box(s*14,6.979,s*5.96,.36,2.526,.473,iron);
    }
    // End grain, stacking straps and weathered skids on every log rack.
    for(const [x,,z,w,h,d,c] of k.def.boxes) if(c===0x67452e && w===7){
      for(let i=0;i<13;i++)for(let j=0;j<4;j++){
        const px=x-3.189+i*.529,py=.232+j*(h-.482)/3;
        for(const s of sides)k.pipe([px,py,z+s*d*.5],[px,py,z+s*(d*.5+.082)],.219,(j+i)%3?0xad804e:0x8e623e,'wood',8);
      }
      for(const dx of sides) k.box(x+dx*2.395,h*.5,z,.179,h+.034,d+.204,iron);
      k.spill(x,.74,z+d*.7,warm,.318,3.91,2.3,2.61);
    }
  }


  function rose(k,x,y,z,angle) {
    k.at(x,y,z,angle,()=>{
      k.pipe([0,0,-.421],[0,0,.049],1.937,0x585467,'stone',28);
      k.print(0,0,.08,3.54,3.54,'rose',c=>{
        c.scale(4,1);c.translate(64,64);
        c.fillStyle='#131224';c.beginPath();c.arc(0,0,64,0,PI*2);c.fill();
        c.lineWidth=2.118;c.strokeStyle='#2a1c39';
        for(let n=0;n<16;n++){
          c.rotate(PI/8);
          c.beginPath();c.moveTo(0,8);c.quadraticCurveTo(-14,33,0,51);c.quadraticCurveTo(14,33,0,8);
          c.fillStyle=n%2?'#e77040':'#9284ff';c.fill();c.stroke();
          c.beginPath();c.arc(0,55,5.82,0,2*PI);c.fillStyle='#ffda89';c.fill();c.stroke();
        }
        c.fillStyle='#ffcb75';c.beginPath();c.arc(0,0,10,0,PI*2);c.fill();
      },0,0,true);
      k.halo(0,0,.094,0xff835a,5.74,.678);
    });
  }
  function abbey(k,w,root) {
    Art.weather(k,root,'dust',1611);
    for(const s of sides) {
      const z=s*14.644;
      k.box(0,7.141,s*15,7.7,2.413,.616,0x716e78,'stone');
      rose(k,0,6.122,z,s<0?0:PI);
      k.spill(0,4.521,s*13,0xff894d,.719,3.623,3.591,4.468);
      for(const x of [-5,5]) {
        k.box(x,5.241,z,.947,10.479,.998,0x696576,'stone');
        k.cyl(x,12.44,z,1.113,4.59,0x353344,'works',8,.031);
        k.cyl(x,10.21,z,1.27,.483,0x696576,'stone',8);
        for (const dy of [5.856,8.469]) k.box(x,dy,z,1.302,.336,1.24,0x8d8a89,'stone');
      }
      for(const pz of [-12,-4,4,12]) {
        const x=s*5;
        k.cyl(x,3.343,pz,.66,5.584,0x8a8582,'stone',12,.533);
        for(const y of [.308,.773,5.573,6.021]) k.box(x,y,pz,1.392,.264,1.397,0x746c69,'stone');
        k.beam([x,5.924,pz],[0,8.81,pz],.591,0x7f786a,'stone',.627);
        k.beam([x,5.883,pz],[s*10.557,6.612,pz],.41,0x766865,'stone');
        if(Math.abs(pz)===4) {
          k.box(x-s*.668,1.923,pz,.559,.207,.358,iron);
          Art.sconce(k,x-s*.794,2.143,pz);
        }
        k.box(s*11,6.962,pz,1.889,.327,4.572,0x716d6a,'stone');
        for (const t of sides) k.box(s*11,7.572,pz+t*1.133,1.253,1.031,1.113,0x675f63,'stone');
      }
      k.cable([5,5.981,s*4],[-5,5.981,s*4],1.663,.022,ink);
      const anchor=s*4;
      k.pipe([0,4.365,anchor],[0,3.818,anchor],.049,iron);
      const ring=new T.TorusGeometry(1.145,.073,6,24);
      k.mesh(ring,0,3.83,anchor,1,1,1,0x78542c,'paint',PI/2);
      ring.dispose();
      for(let j=0;j<8;j++){
        const a=j*PI/4,x=Math.sin(a)*1.143,z=anchor+Math.cos(a)*1.143;
        if(j%2===0) k.beam([0,3.974,anchor],[x,3.846,z],.046,iron);
        k.cyl(x,3.971,z,.067,.321,cream);
        k.cyl(x,4.188,z,.049,.129,0xffdd77,'lit',6,.006);
        k.halo(x,4.194,z,warm,.922,.79);
      }
      k.spill(0,1.73,anchor,warm,.35,3.146,3.824,3.149);
    }
    for(const [x,y,z,w,h,d,c] of k.def.boxes) {
      if (c!==0x817e78 || d!==.5)continue;
      k.box(x,y+h+.126,z,w*.852,.29,d*.886,0x706d73,'stone');
      k.box(x,y+h*.61,z,.117,h*.586,d+.08,0xb5a697);
      k.box(x,y+h*.702,z,w*.43,.115,d+.091,0xb5a697);
      if(k.r()>.3) Art.tuft(k,x+w*.46,y,z+.217,.582);
    }
  }
})();
