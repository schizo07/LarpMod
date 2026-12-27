// Ground-floor windows in the four Guess Who towns are open. Read the town
// builder's openings before the box list loses those distinctions. The raw
// definition, floor plates, tasks, paths and layout RNG are left unchanged.
(function(){
  'use strict';
  const {LM}=window,{Art}=LM,pi=Math.PI,sides=[-1,1];
  const districts=new WeakMap(),cover=new WeakSet();
  const ink=0x233145,iron=0x414455,brass=0xce914c,cream=0xffebc4,bone=0xefe5cf;
  const wood=0x764527,gold=0xffbc48;
  const yaw={n:pi,s:0,e:pi/2,w:-pi/2};
  Art.recordTown=(kit,stations)=>{
    const blocks=kit.B,records=[];
    districts.set(blocks,{records,stations});
    for(const key of ['sign','house','awning','palm','planter','post','boat','fence']){
      const original=kit[key];
      kit[key]=(...args)=>{
        const from=blocks.length,value=original(...args);
        records.push({key,args});
        for(let i=from;i<blocks.length;i++){
          const b=blocks[i];
          if(key==='palm'&&b[1]+b[4]>.16||key==='sign'||key==='awning'||key==='boat'
            ||key==='planter'&&b[7]===1||key==='post'&&b[7]===1
            ||key==='house'&&(b[7]===1||args[5].roof==='gable'&&b[1]>=args[4]))cover.add(b);
        }
        return value;
      };
    }
  };
  Art.surfaces.push((name,def,b)=>{
    if(Art.worlds[name]?.streets&&cover.has(b))return null;
  });
  function onFace(k,s,f,u,y,draw){
    const x=s==='n'||s==='s';
    k.at(x?u:f,y,x?f:u,yaw[s],draw);
  }

  // Keep the familiar names on the real businesses. Each district gets
  // its own engraving, neon, enamel, or ceramic-letter sign treatment.
  const oceanInk=0x16516a;
  function shopSign(k,title,side,face,mid,y,px,bg,fg){
    const western=k.name==='gwwest',cliff=k.name==='gwcliff',neon=k.name==='gwredux';
    const count=[...title].reduce((sum,v)=>sum+('MW'.includes(v)?6:v==='N'?5:4),3);
    let w=count*px,h=7.4*px;
    if(title==='STATION')w=5.2;
    if(title==='HOTEL'&&!western){y=12.973;h=1.73;w=8.01;}
    if(title==='BAIT')w=1.938;
    if(title==='AQUARIUM')w=8.161;
    const tiny=['GUARD','TACOS','PATROL','BAIT'].includes(title);
    onFace(k,side,face,mid,y+px*2.5,()=>{
      if(!tiny&&(neon||title==='ARCADE')){
        Art.marquee(k,0,0,.084,0,title,fg,w,h*.807);
        for(const a of sides){
          k.box(a*(w/2+.31),0,.112,.267,.117,.127,fg,'lit');
          k.halo(a*(w/2+.282),0,.192,fg,1.582,.282);
        }
        return;
      }
      const oak=western?0x503527:cliff?0xae7248:oceanInk;
      k.plate(0,0,.112,w+.23,h+.187,.184,oak,'wood',western?.061:.119);
      k.plate(0,0,.223,w+.054,h+.042,.077,western?brass:bg,'paint',.087);
      k.print(0,0,.281,w-.138,h-.078,'shop-'+k.name+title,c=>{
        c.fillStyle=Art.css(bg);c.fillRect(0,0,512,128);
        c.textAlign='center';c.textBaseline='middle';c.fillStyle=Art.css(fg);c.strokeStyle=c.fillStyle;
        c.lineWidth=2;c.strokeRect(6,6,500,116);
        if(western){
          c.lineWidth=1.5;c.strokeRect(11,11,490,106);c.font='900 76px Georgia';
          for(const a of sides) {
            c.save();c.translate(256+a*213,64);c.rotate(pi/4);c.fillRect(-9,-9,18,18);c.restore();
          }
          c.fillStyle='#78533a';c.globalAlpha=.19;
          for(let j=0;j<8;j++)c.fillRect(14,17+j*14,484,1.09);
          c.globalAlpha=1;c.fillStyle=Art.css(fg);
        }else if(cliff){
          c.font='bold 76px Georgia';
          for(let i=0;i<15;i++)for(const y of [16,112]) c.fillRect(28+i*32,y,9,3);
        }else{
          c.font='900 italic 81px Arial';
          for(let i=0;i<3;i++)for(const a of sides)c.fillRect(256+a*220-16+i*4,48+i*13,32-8*i,5);
        }
        c.fillText(title,256,68,384);
      },0,0,!western&&!cliff);
      for(const a of sides){
        k.box(w*.398*a,-.012,.017,.111,h+.231,.197,oak);
        if(!tiny&&western)k.box(.459*w*a,.072,.022,.097,h+.424,.233,oak);
      }
      if(w>2.24) k.lamp(0,h*.5+.103,.298,w*.218,0,0xffd095,.325,1.087);
    });
  }
  function canopy(k,x1,x2,z,out,color,y=2.95){
    const width=x2-x1,n=Math.max(3,Math.round(width/.718)),rise=.32;
    k.at((x1+x2)*.5,y,z,out<0?pi:0,()=>{
      for(let j=0;j<n;j++){
        const u=((j+.5)/n-.5)*width,col=j%2?bone:color;
        k.box(u,-rise/2+.074,.746,width/n-.004,.049,1.551,col,'paint',.211);
        k.box(u,-rise-.041,1.492,width/n-.003,.239,.045,col);
        k.box(u,-rise-.133,1.495,width/n*.72,.147,.033,col);
      }
      k.box(0,.103,.063,width+.158,.094,.201,iron);
      k.box(0,-rise+.029,1.423,width+.093,.056,.069,iron);
      for(const a of sides)k.beam([a*(width/2-.064),.573,.062],[a*(width/2-.064),-.236,1.423],.031,iron);
      k.spill(0,-.316,.532,0xffd79a,.331,width*.723,2.517,1.427);
    });
  }
  // Open casements. The central muntin follows the original thin bar.
  function casement(k,x,w,trim,shutter,accent){
    k.at(x,0,0,0,()=>{
      for(const a of sides) {
        k.box(a*(w*.5+.054),1.713,-.129,.097,1.489,.482,trim);
        k.box(a*(w*.5-.01),1.709,-.158,.031,1.49,.151,iron);
        if(shutter){
          const u=(w*.5+.387)*a;
          k.box(u,1.676,.043,.514,1.596,.094,shutter,'wood');
          k.box(u,1.699,.098,.402,1.444,.034,ink);
          for(let j=0;j<9;j++)k.box(u,1.077+.156*j,.124,.381,.126,.033,shutter,'paint',-.236);
          for(const y of [1.236,2.187])k.box(u-.179*a,y,.132,.176,.07,.048,brass);
        }
      }
      k.box(0,.957,-.09,w+.371,.109,.616,trim);
      k.box(0,2.47,-.107,w+.33,.158,.488,trim);
      k.box(0,2.521,.101,w+.439,.067,.146,accent);
      k.box(0,1.696,-.149,.067,1.445,.073,trim);
      k.box(0,1.711,-.147,w,.041,.069,trim);
      k.box(0,.895,.036,w+.191,.052,.139,accent);
    });
  }
  function door(k,x,w,h,trim,accent,western){
    k.jamb(x,.131,-.15,w,h-.132,.323,0,accent,trim);
    for(const a of sides){
      k.box(x+a*(w*.5+.12),h*.53,.066,.147,h-.33,.136,trim,'wood');
      k.box(x+a*(w*.5+.121),.277,.082,.247,.362,.188,accent);
      k.box(x+a*(w*.5+.116),h+.074,.097,.266,.181,.241,accent);
    }
    k.box(x,h+.181,.036,w+.577,.088,.31,trim);
    k.box(x,h+.111,-.348,w+.277,.077,.168,accent);
    k.spill(x,.347,-.672,western?0xffb563:0xffeac4,.357,w*1.281,3.118,2.937);
  }
  function sealed(k,x,w,h,trim,accent,western){
    k.at(x,0,0,0,()=>{
      k.box(0,h*.5,.056,w+.314,h+.219,.152,trim);
      k.box(0,h*.5,.128,w+.06,h+.033,.085,ink);
      for(let i=0;i<8;i++) k.box((i-3.5)*w*.125,h*.5,.178,w/8-.012,h-.091,.072,western?0x805336:accent,'wood');
      for(const a of sides) {
        k.beam([.067*a,.348,.231],[a*(w*.5-.239),h-.338,.231],.092,trim);
        for(const y of [.377,h-.343]) k.box(w*.25*a,y,.253,w*.49,.133,.09,iron,'works');
        k.pipe([.152*a,h*.46,.207],[.152*a,h*.46,.318],.056,brass);
      }
      k.box(0,h*.482,.284,.024,h-.183,.061,ink);
      k.box(0,h*.461,.312,.412,.137,.036,iron);
      k.box(0,h*.42,.351,.144,.137,.078,brass);
    });
  }

  function gable(k,x1,x2,z1,z2,h,o){
    const deep=o.along==='z',w=(deep?x2-x1:z2-z1)+.626,d=(deep?z2-z1:x2-x1)+.62;
    const rise=2.53,angle=Math.atan2(2*rise,w),len=Math.hypot(w/2,rise);
    k.at((x1+x2)/2,h,(z1+z2)/2,deep?0:pi/2,()=>{
      k.roof(0,.011,0,w,d,rise,o.rc,'wood',0,o.trim||cream);
      for(const a of sides)for(let j=0;j<9;j++){
        const f=(j+.34)/9;
        k.box(a*w*.5*f,rise*(1-f)+.113,0,.129,.052,d-.04,j%3===0?o.rc:0x854f37,'wood',0,0,-a*angle);
      }
      k.box(0,-.036,0,w-.48,.097,d-.41,0x81573b,'wood');
      for(const a of sides)k.box(a*w*.252,rise*.49+.108,.001,len+.027,.032,.182,0x664f40,'paint',0,0,-a*angle);
    });
  }

  // Wall art is selected by the room, so a player can recognise an
  // interior even when facing away from the high street.
  const exhibitions={
    gwbeach:[[3,7,3],[0,2,5],[1,10,1],[2,4,8],[5,6],[4]],
    gwredux:[[6,5,6],[7,3],[2,1],[7,3],[0,12]],
    gwwest:[[12,13],[13],[12],[10,13],[13,12],[13],[12],[8]],
    gwcliff:[[8],[10],[9],[11],[5,10],[9,8,11,4],[9],[3,15]]
  };
  function wallDisplay(k,x,width,style,variant,frame){
    const side=Math.min(1.615,width*.431);
    const id=style[variant%style.length];
    k.at(x,1.817,-.365,pi,()=>{
      k.box(0,0,0,width-.112,1.833,.094,frame,'wood');
      const pair=width>3.189&&style.length>1;
      const posters=pair?[id,style[(variant+1)%style.length]]:[id];
      for(const [j,n] of posters.entries()) {
        const at=pair?(j-.5)*side*1.058:0;
        k.box(at,0,.051,side+.048,side+.046,.038,brass);
        k.travelPrint(at,0,.076,side,n);
      }
      if(!pair)for(const a of sides) k.box((side+.273)*.5*a,0,.074,.04,1.561,.039,brass);
    });
  }
  function house(k,number,x1,x2,z1,z2,h,o){
    const western=k.name==='gwwest',cliff=k.name==='gwcliff',dusk=k.name==='gwredux';
    const trim=o.trim||bone,accent=western?0x69412d:cliff?o.shut||0x245f92:dusk?0x362c55:0x22546a;
    const top=o.ceil||h,cx=(x1+x2)/2,cz=(z1+z2)/2;
    for(const side of 'nswe'){
      const ax=side==='s'||side==='n',face=side==='s'?z2:side==='n'?z1:side==='e'?x2:x1;
      const mid=ax?cx:cz,w=ax?x2-x1:z2-z1,sign=side==='s'||side==='w'?1:-1;
      onFace(k,side,face,mid,0,()=>{
        const used=[];
        for(const [key,draw] of [['doors',door],['wins',casement],['shutDoors',sealed]]){
          for(const [edge,u,width,height] of o[key]||[]){
            if(side!==edge)continue;
            const x=(u-mid)*sign;
            used.push([x-width/2-.156,x+width/2+.156]);
            if(key==='wins')draw(k,x,width,trim,o.shut,accent);
            else draw(k,x,width,height||(key==='doors'?2.6:2.4),trim,accent,western);
          }
        }
        k.box(0,h-.035,.029,w+.218,.161,.346,accent);
        k.box(0,h-.183,.078,w+.136,.093,.199,trim);
        k.box(0,top-.297,-.342,w-.542,.123,.117,accent);
        k.box(0,top-.216,-.369,w-.563,.052,.067,trim);
        if(o.roof!=='gable'){
          k.box(0,h+.738,.133,w+.263,.147,.298,trim);
          k.box(0,h+.585,.102,w+.088,.029,.238,accent);
        }
        const edge=w*.5;
        for(const a of sides) {
          k.box(a*(edge-.084),h*.488,.033,.182,h-.12,.142,trim,'wood');
          k.box(a*(edge-.111),.338,.062,.259,.676,.203,accent);
        }
        if(o.ceil){
          for(let y=top+.9;y+1.5<h;y+=3.1) {
            k.box(0,y-.489,.058,w-.163,.137,.286,trim);
            for(let u=1.5;u<w-1;u+=2.6) {
              const x=(u-w/2)*sign;
              k.window(x,y+.703,.027,1.103,1.49,0,western?'lit':'street',trim,2);
              if(western)k.box(x,y+1.565,.123,1.547,.141,.284,0x553b31);
              else {
                k.box(x,y-.117,.274,1.686,.14,.832,bone);
                k.box(x,y+.437,.668,1.66,.071,.075,accent);
                for(let j=-3;j<=3;j++)k.box(x+j*.247,y+.14,.662,.042,.574,.056,accent);
              }
            }
          }
        }
        used.sort((a,b)=>a[0]-b[0]);
        let start=-edge+.161;
        for(const [u,v] of [...used,[edge-.161,edge]]){
          const len=u-start,x=(u+start)*.5;
          if(len>.226){
            k.box(x,.343,.021,len,.658,.057,western?accent:trim,western?'wood':'paint');
            k.box(x,.643,.054,len,.115,.081,accent);
            k.box(x,.163,-.311,len,.29,.094,accent);
            k.box(x,.867,-.314,len,.113,.083,western?wood:trim);
          }
          if(len>2.968 && top>3.233){
            const n=Math.ceil(len/5.93);
            for(let j=0;j<n;j++){
              const m=start+(j+.5)*len/n;
              const style=exhibitions[k.name][number],variant='senw'.indexOf(side)+j;
              const active=western?(j===0&&side===['e','w','s','e','w','e','n','n'][number]):
                side==='n'||side==='s'&&j===0||!ax&&(j+number)%2===0;
              if(active && style && !o.shutDoors) {
                if(side==='n'&&j===0&&number%3===2) {
                  k.bulletin(m,1.811,-.339,Math.min(3.341,len/n-.537),1.314,pi,western?'NOTICE':cliff?'REGATTA':'BOARDWALK',number);
                }else if(k.name!=='gwbeach'||number!==3||side!=='n'){
                  wallDisplay(k,m,Math.min(4.228,len/n-.357),style,variant,accent);
                }
              }else {
                k.box(m,top-.809,-.34,len/n-.174,.056,.079,trim);
                if(!o.shutDoors)k.lantern(m,2.412,-.347,pi,dusk?0xffac75:0xffda94,accent);
              }
              if(!ax||len>6.37) {
                k.box(m,top*.498,.029,.144,top-.074,.148,accent);
                if(len>3.713)k.lantern(m,Math.min(2.73,top-.622),.139,0,0xffbf66,iron);
              }
            }
          }
          start=Math.max(start,v);
        }
      });
    }
    if(o.roof==='gable')gable(k,x1,x2,z1,z2,h,o);
    for(let x=x1+1.392;x<x2-.8;x+=2.668){
      k.box(x,top-.111,cz,.159,.189,z2-z1-.564,western?0x765034:accent,'wood');
      k.box(x,top-.149,cz,.202,.063,z2-z1-.56,trim);
    }
    if(top>3.2)k.spill(cx,top-.631,cz,dusk?0xffb08c:0xffdea2,.572,(x2-x1)*.54,top,(z2-z1)*.54);
  }

  function post(k,x,z,c,col=0xffe9ac){
    k.at(x,0,z,0,()=>{
      k.cyl(0,.168,0,.293,.341,iron,'paint',10,.247);
      k.cyl(0,.537,0,.171,.51,c,'paint',10,.124);
      k.cyl(0,2.181,0,.124,3.017,c,'paint',10,.101);
      for(const y of [.293,.804,3.347,3.603])k.cyl(0,y,0,.154,.064,brass);
      k.cyl(0,3.722,0,.246,.191,c,'paint',8,.383);
      k.cyl(0,4.069,0,.258,.514,col,'lit',8,.317);
      k.cyl(0,4.392,0,.439,.189,c,'paint',8,.219);
      k.cyl(0,4.554,0,.118,.213,brass,'paint',8,.041);
      for(let j=0;j<4;j++) k.at(0,0,0,j*pi/2,()=>{
        k.beam([.248,3.769,0],[.34,4.365,0],.049,c);
      });
      k.spill(0,2.061,0,col,.568,3.618,4.18,3.618);
      k.halo(0,4.031,0,col,2.58,.819);
    });
  }
  function planter(k,x1,x2,z1,z2,c,col=0xea714e) {
    const w=x2-x1,d=z2-z1,x=(x1+x2)/2,z=(z1+z2)/2;
    k.box(x,.539,z,w+.032,.099,d+.042,c,'stone');
    k.box(x,.609,z,w-.142,.071,d-.138,wood);
    const len=Math.max(w,d);
    k.at(x,.616,z,d>w?pi/2:0,()=>{
      const n=Math.max(3,Math.floor(len/.447));
      for(let i=0;i<n;i++){
        const u=(i+.5-n*.5)*len/n;
        Art.bush(k,u,.041,0,.448+k.r()*.197,0xc4d888);
        for(let j=0;j<3;j++){
          const p=[u+.351*k.r()-.173,.436+k.r()*.117,k.r()*.334-.142];
          k.cyl(...p,.102,.138,j===1?cream:col,'paint',7,.047);
          k.cyl(p[0],p[1]+.065,p[2],.042,.043,gold,'paint',6);
        }
      }
    });
  }
  function fence(k,x1,x2,z1,z2,h,c,step=1.6) {
    const ax=x2-x1>z2-z1,w=ax?x2-x1:z2-z1,n=Math.max(1,Math.round(w/step));
    k.at((x1+x2)/2,0,(z1+z2)/2,ax?0:pi/2,()=>{
      k.box(0,h*.82+.102,0,w,.047,.143,c);
      for(let i=0;i<=n;i++){
        const x=w*(i/n-.5);
        k.box(x,h-.012,0,.182,.074,.186,wood);
        k.box(x,h-.161,0,.162,.079,.164,brass);
        k.box(x,h*.4+.061,0,.171,.061,.18,iron);
      }
    });
  }
  function palm(k,x,z,h=5,lean=.14){
    const s=h/6.33;
    Art.palm(k,x,.111,z,s,lean/(s*1.55),0);
    for(let i=0;i<4;i++)Art.tuft(k,x+.409*Math.sin(i*pi/2),.152,z+.409*Math.cos(i*pi/2),.637);
    k.cyl(x,.134,z,.545,.084,0x785637,'wood',12);
  }
  function boat(k,x,z,w,d,y,c){
    const ax=w>d,len=Math.max(w,d)+1.4,beam=Math.min(w,d);
    k.at(x,y,z,ax?0:-pi/2,()=>{
      Art.boatHull(k,0,-.048,0,0,len,beam,.914,c,cream);
      const wood=0xae7d51;
      for(let i=-2;i<=2;i++)k.box(i*len*.131,.751,0,.203,.096,beam*(.708-.075*Math.abs(i)),wood,'wood');
      k.cyl(0,2.619,0,.044,3.847,0x673d22,'paint',8,.027);
      for(const a of sides) {
        k.pipe([a*len*.414,.774,0],[0,4.442,0],.012,iron,'paint',5);
        k.pipe([0,3.021,0],[0,.731,a*beam*.428],.014,iron,'paint',5);
      }
      // Both faces of the original rig. The punt on the sand also has
      // its whole deck exposed below the boom for the nearby task plate.
      for(const a of sides)k.print(.848,2.835,.021*a,1.592,3.414,'sail'+a+c,ctx=>{
        ctx.save();if(a<0){ctx.translate(512,0);ctx.scale(-1,1);}
        ctx.beginPath();ctx.moveTo(3,1);ctx.bezierCurveTo(105,33,347,77,509,126);ctx.lineTo(3,126);ctx.closePath();ctx.clip();
        ctx.fillStyle='#ffefcf';ctx.fillRect(0,0,512,128);
        ctx.fillStyle=Art.css(c);ctx.fillRect(0,27,512,13);ctx.fillRect(0,87,512,24);
        ctx.fillStyle='#cf8343';ctx.fillRect(0,76,512,5);
        ctx.fillStyle='#846b53';ctx.fillRect(0,0,11,128);ctx.fillRect(0,123,512,5);
        ctx.restore();
      },a>0?0:pi);
      k.box(.837,1.151,0,1.781,.062,.066,wood);
    });
  }
  // Permanent hardware follows the original silhouettes and colours. Job
  // progress, portal access, cooldowns and all role-specific effects stay in UI.
  function station(k,t,face,y){
    const col={green:0x51d884,red:0xf04336,purple:0xbe6afb,color:0xff9943}[t.kind];
    k.at(t.x,y,t.z,yaw[face]+pi,()=>{
      if(t.kind==='green'){
        for(const s of sides){
          k.box(.933*s,1.239,-.731,.237,2.49,.097,ink,'alloy');
          k.box(.873*s,1.339,-.666,.057,2.112,.051,col,'lit');
          k.box(.947*s,.147,-.971,.384,.282,.614,iron,'stone');
          k.box(.951*s,2.439,-.911,.406,.194,.571,brass);
          for(let j=0;j<5;j++)k.box(1.008*s,.468+.399*j,-.658,.073,.053,.038,brass);
          k.halo(.865*s,1.383,-.628,col,.947,.368);
        }
        k.box(0,2.681,-.731,2.329,.284,.077,0x155649);
        k.sign(0,2.691,-.673,1.771,.239,t.zone==='Hideout'?'EXIT':'PASSAGE',null,0xc6ffd4);
        k.box(0,2.861,-.972,2.446,.085,.613,brass);
      }else if(t.kind==='purple'){
        k.box(0,.543,-.796,1.035,1.049,.059,0x552b82,'alloy');
        k.sign(0,.925,-.742,.813,.224,'DEPOSIT',null,cream);
        k.box(0,.769,-.728,.631,.097,.092,ink);
        k.box(0,.714,-.677,.649,.031,.071,brass);
        k.box(0,.42,-.753,.44,.367,.092,ink);
        for(let j=0;j<3;j++)k.box(0,.309+j*.102,-.701,.362,.037,.03,j===0?col:brass,'lit');
        k.box(0,1.178,-.764,1.156,.069,.067,col,'lit');
        for(const a of sides)k.box(a*.444,.53,-.732,.033,.918,.052,col,'lit');
      }else if(t.kind==='red'){
        k.box(0,.247,-.803,.827,.422,.122,ink,'works');
        k.hazard(0,.613,-.74,.712,.172);
        k.box(0,1.536,-.846,.883,.083,.251,ink);
        k.box(0,1.565,-.701,.772,.048,.062,col,'lit');
        for(const a of sides)k.box(a*.36,1.029,-.794,.071,1.014,.13,iron);
        k.lamp(0,1.477,-.756,.523,0,0xff6043,.252,.423);
        k.sign(0,.306,-.723,.684,.16,'CONTROL',null,cream);
      }else{
        k.window(0,1.575,-1.207,1.064,.911,0,'street',brass,1);
        k.sign(0,.499,-.831,1.234,.281,'WARDROBE',0x523142,bone);
        for(const a of sides)for(let i=0;i<4;i++)
          k.pipe([a*.613,1.117+.31*i,-1.194],[a*.613,1.117+.31*i,-1.097],.072,0xffdd8a,'lit',8);
        k.halo(0,1.612,-1.069,gold,1.84,.366);
      }
      k.spill(0,.793,-.616,col,.563,1.735,1.648,1.966);
    });
  }
  const draw={sign:shopSign,awning:canopy,palm,post,boat,planter,fence};
  Art.streets=k=>{
    const {records,stations}=districts.get(k.def.boxes);
    let number=0;
    for(const {key,args} of records) {
      if(key==='house')house(k,number++,...args);
      else draw[key](k,...args);
    }
    // Plates are appended last by the map builder in task order. Their
    // low white and colored faces have to remain visible above floor trim.
    const plates=k.def.boxes.slice(-k.def.gw.tasks.length);
    const hardware=new Map(stations);
    for(const [i,t] of k.def.gw.tasks.entries()){
      const [x,y,z,,,,color]=plates[i],face=hardware.get(t);
      if(face)station(k,t,face,y);
      k.box(x,y+.042,z,.847,.011,.847,color);
      for(const a of sides){
        k.box(x+.432*a,y+.039,z,.025,.017,.88,brass);
        k.box(x,y+.039,z+.432*a,.884,.017,.024,brass);
      }
    }
  };
  Art.canopy=canopy;
})();
