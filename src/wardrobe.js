// Street crew. The only shared dimensions with the old cast are the sockets
// used by the animation, two-handed aiming and ragdoll solvers. Forward is -Z.
(function(){
  'use strict';
  const {LM,THREE:T}=window;
  const ink=0x141322, night=0x252639, denim=0x393f59, bone=0xffefcf, paper=0xfffcef;
  const orange=0xff812c, brass=0xffba47, grape=0x4c3758, sides=[-1,1], pi=Math.PI;
  const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t).getHex();

  // Hand-cut sections. Broad planar cheeks and short diagonals give the faces,
  // jackets and shoes the same characteristic clipped corners. Each section
  // is [height, half width, half depth, forward offset, sideways offset].
  const cut=[[-.64,-1],[.64,-1],[1,-.63],[1,.52],[.62,1],[-.62,1],[-1,.52],[-1,-.63]];
  function loft(rows,outline=false) {
    const pts=[], idx=[];
    for(const [j,[y,w,d,z=0,x=0]] of rows.entries()){
      for(const [i,[a,b]] of cut.entries()){
        pts.push(x+a*w,y,z+b*d);
        const p=j*8+i,q=j*8+(i+1)%8;
        if(j)idx.push(p-8,p,q,q,q-8,p-8);
      }
    }
    const last=pts.length/3-8;
    for(let i=1;i<7;i++)idx.push(0,i,i+1,last,last+i+1,last+i);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    g.setIndex(outline?idx.reverse():idx);
    const flat=g.toNonIndexed(); flat.computeVertexNormals();
    return flat;
  }
  function pen(box,tube,add){
    function form(color,rows,line=.009){
      if(line){
        const mid=(rows[0][0]+rows[rows.length-1][0])/2;
        add(loft(rows.map(([y,w,d,z,x])=>[y+(y<mid?-line:line),w+line,d+line,z,x]),true),ink,0,0,0);
      }
      add(loft(rows),color,0,0,0);
    }
    // Tapered slashes, seams and glints on a front or rear panel.
    function slash(x,y,z,w,h,c,r=0,ry=0){
      const g=new T.BoxGeometry(w,h,.012);
      const v=g.attributes.position;
      for(let i=0;i<v.count;i++) if(v.getX(i)>0) v.setY(i,v.getY(i)*.43);
      add(g,c,x,y,z,0,ry,r);
    }
    function oval(x,y,z,w,h,d,c,r=0){
      add(new T.SphereGeometry(1,10,7).scale(w,h,d),c,x,y,z,0,0,r);
    }
    return {form,slash,oval,box,tube,add};
  }

  function face(p,style,skin,hair,cutId,accent){
    const {form,box,oval,slash,tube,add}=p;
    const pilot=style==='pilot', warden=style==='warden', winter=style==='winter';
    const shadow=mix(skin,0x6a3028,.34);
    if(pilot || warden){
      const enamel=warden?0xd4bb8d:bone;
      form(warden?0x34263b:night,[[-.215,.148,.161],[-.11,.234,.221],[.123,.254,.244],[.235,.186,.193],[.26,.11,.129]],.015);
      if(pilot){
        // Asymmetric courier helmet with a single continuous smoked lens.
        form(enamel,[[.075,.262,.258],[.157,.255,.236],[.244,.192,.179],[.28,.097,.1]],.012);
        form(ink,[[-.114,.173,.11,-.163],[-.033,.25,.139,-.146],[.087,.25,.136,-.14],[.115,.217,.095,-.162]]);
        form(accent,[[-.083,.167,.09,-.181],[.038,.231,.12,-.18],[.066,.214,.123,-.17]],0);
        slash(0,.004,-.301,.278,.019,paper,.047);
        slash(-.087,.028,-.307,.078,.02,paper,.117);
        form(enamel,[[-.222,.109,.119,-.087],[-.158,.173,.149,-.105],[-.097,.152,.105,-.141]],.009);
        for(const s of sides){
          add(new T.CylinderGeometry(.113,.113,.065,10),ink,s*.255,.012,.007,0,0,pi/2);
          add(new T.CylinderGeometry(.085,.085,.072,10),accent,s*.263,.012,.007,0,0,pi/2);
          box(.017,.087,.027,paper,s*.303,.018,.003,.49);
          for(let j=0;j<3;j++)box(.012,.035,.014,night,s*(.018+j*.023),-.152,-.253,0,0,-s*.24);
          slash(.065*s,.182,-.229,.096,.029,accent,s*.27);
        }
        box(.066,.028,.191,accent,0,.274,0);
        box(.022,.21,.027,ink,-.274,.185,.077,-.29);
        oval(-.274,.283,.047,.021,.034,.023,orange);
        return;
      }
      // Cracked porcelain face recessed into a pointed hood.
      form(enamel,[[-.226,.067,.057,-.143],[-.163,.145,.087,-.161],[.037,.214,.092,-.175],[.145,.186,.081,-.147]],.013);
      form(0x42314b,[[.104,.242,.238],[.18,.227,.237],[.281,.134,.133,.04,-.047],[.337,.034,.051,.085,-.133]],.012);
      for(const s of sides){
        oval(s*.092,.002,-.261,.087,.057,.022,ink,.31*s);
        slash(s*.088,.001,-.286,.09,.024,0xff461e,.32*s);
        slash(s*.088,.003,-.294,.033,.013,0xffeb93,.32*s);
        slash(s*.127,-.074,-.265,.07,.012,0x654536,.67*s);
        for(let j=0;j<3;j++)slash(s*(.016+.028*j),-.123+j*.008,-.254,.065-j*.008,.014,ink,pi/2+s*.16);
      }
      slash(-.066,.085,-.26,.081,.014,night,-.94);
      slash(-.057,.049,-.269,.032,.009,night,.23);
      return;
    }

    form(skin,[[-.213,.098,.117,-.039],[-.153,.18,.172,-.027],[-.04,.222,.205,-.017],[.129,.213,.202],[.211,.155,.144]],.011);
    for(const s of sides){
      oval(s*.226,-.036,0,.045,.067,.061,shadow,.18*s);
      oval(s*.225,-.025,-.031,.037,.053,.041,skin);
      // Thick upper ink, offset pupils, asymmetric catch lights and cheek hatch.
      oval(.088*s,.002,-.221,.066,.078,.015,ink,s*.15);
      oval(.088*s,-.004,-.23,.055,.064,.011,paper,s*.15);
      oval(.077*s,-.008,-.24,.03,.051,.01,night);
      oval(.077*s-.008,.013,-.249,.012,.016,.005,paper);
      slash(.09*s,.078,-.239,.134,.032,ink,s*.19);
      for(let j=0;j<2;j++)slash(s*(.115+j*.023),-.087,-.219,.036,.009,shadow,.93);
    }
    oval(0,-.062,-.222,.027,.018,.023,shadow);
    slash(.011,-.13,-.211,.1,.019,ink,.097);
    slash(.065,-.119,-.21,.034,.012,ink,.49);
    if(winter){
      form(0xc43139,[[.129,.243,.226],[.192,.23,.209],[.3,.147,.14,.022,.056],[.324,.055,.063,.017,.201]],.012);
      form(bone,[[.099,.23,.22],[.139,.252,.243],[.184,.242,.229]]);
      oval(.239,.253,.01,.073,.082,.072,paper);
      for(const s of sides)for(let j=0;j<3;j++)oval(s*(.031+j*.052),-.222+j*.028,-.157,.059,.062,.065,bone);
    }else if(style==='street'){
      form(hair,[[.093,.224,.221],[.181,.24,.231],[.266,.164,.161,.01],[.279,.099,.111,.015]],.009);
      for(let i=-2;i<=2;i++){
        const x=i*.073, high=[.059,.098,.116-.023*Math.abs(i),.105+i*.019,.068+(i%2)*.019][cutId];
        const rake=[-.026,.067,0,-.069,.032][cutId], z=-.174+.013*i*i;
        form(hair,[[.095+.01*i,.012,.032,z-.026,x-rake],[.179,.068,.072,z,x],[.224+high,.029,.038,z+.067,x+rake]],.005);
        slash(x,.192,z-.077,.058,.014,mix(hair,bone,.34),.92+rake*7);
      }
      for(const s of sides)box(.048,.157,.222,hair,s*.201,.054,.048,.28);
    }else{
      form(accent,[[.118,.233,.22],[.18,.242,.238],[.275,.166,.167],[.299,.091,.092]],.012);
      form(night,[[.098,.234,.212],[.135,.242,.225]],.005);
      form(accent,[[.112,.198,.102,-.222],[.14,.186,.098,-.214]],.008);
      oval(0,.209,-.217,.053,.052,.023,ink);
      slash(0,.211,-.244,.069,.028,bone,.81);
      for(const s of sides){
        add(new T.CylinderGeometry(.086,.086,.068,10),ink,.242*s,-.008,.003,0,0,pi/2);
        add(new T.CylinderGeometry(.058,.058,.072,10),brass,.248*s,-.008,.003,0,0,pi/2);
      }
    }
  }

  function jacket(p,style,accent){
    const {form,box,slash,tube}=p;
    const pilot=style==='pilot', warden=style==='warden', winter=style==='winter';
    form(night,[[-.084,.19,.146],[.04,.219,.159],[.089,.192,.157]]);
    form(ink,[[.037,.24,.18],[.111,.25,.179]],.006);
    box(.127,.079,.029,brass,0,.077,-.185);
    box(.077,.042,.031,ink,0,.077,-.19);
    form(warden?0x643444:winter?bone:night,[[.637,.19,.161],[.692,.266,.214],[.757,.233,.192]],.011);
    if(warden){
      form(0x472739,[[-.29,.344,.238],[-.17,.319,.221],[.088,.237,.19]],.012);
      for(let j=-2;j<=2;j++){
        slash(j*.08,-.189,-.24,.17,.021,night,pi/2+.09*j);
        tube(.014,.023,brass,j*.08,-.112,-.227);
      }
      box(.089,.621,.03,0x764037,0,.387,-.224,0,0,-.58);
      for(let j=-2;j<=2;j++)box(.104,.019,.03,brass,j*.056,.387+j*.086,-.242,0,0,-.58);
    }else if(pilot){
      form(bone,[[.376,.175,.181],[.506,.29,.219],[.604,.299,.197],[.651,.199,.164]]);
      for(const s of sides){
        slash(s*.095,.503,-.229,.217,.069,night,s*.41);
        slash(s*.095,.513,-.24,.173,.026,accent,s*.41);
        box(.052,.149,.061,night,s*.214,.295,-.092,-.19);
      }
      for(let i=0;i<3;i++)box(.241,.037,.036,denim,0,.195+i*.064,-.17);
    }else{
      box(.018,.494,.026,ink,0,.377,-.191);
      box(.024,.063,.019,brass,0,.561,-.213);
      for(const s of sides){
        slash(s*.106,.563,-.204,.19,.051,bone,s*.33);
        slash(s*.104,.502,-.208,.189,.019,night,s*.33);
        slash(s*.119,.281,-.199,.119,.033,night,s*.51);
        slash(s*.119,.295,-.206,.108,.01,bone,s*.51);
      }
    }
    // Back silhouette, clasp and twin raised straps.
    for(const s of sides){
      box(.047,.444,.043,ink,s*.155,.42,.16,0,s*.43,-s*.107);
      box(.053,.07,.051,brass,s*.159,.461,.171,0,s*.43);
    }
    form(warden?0x5f3c3b:denim,[[.245,.103,.047,.208],[.305,.147,.064,.206],[.521,.147,.061,.2],[.59,.097,.041,.191]],.011);
    box(.251,.073,.026,ink,0,.485,.262);
    for(let j=-1;j<=1;j++)slash(.057*j,.485,.283,.058,.023,j?bone:accent,.99);
    box(.162,.013,.017,night,0,.346,.273);
  }

  function limb(p,part,s,style,accent,pants){
    const {form,box,slash,oval}=p;
    const pilot=style==='pilot', warden=style==='warden', winter=style==='winter';
    const shell=pilot?bone:warden?0x643b3c:denim;
    if(part==='arm'){
      form(night,[[-.365,.078,.085],[-.249,.101,.107],[-.082,.119,.121],[.06,.11,.109]]);
      form(pilot?accent:shell,[[-.194,.114,.126],[-.13,.142,.142],[.024,.151,.149],[.103,.103,.111],[.118,.058,.066]],.012);
      form(warden?ink:bone,[[-.17,.127,.137],[-.139,.145,.147]],.004);
      box(.024,.116,.105,ink,s*.142,-.06,0,.21);
      box(.026,.066,.057,brass,s*.149,-.06,0,.21);
      slash(0,-.058,-.15,.101,.033,ink,-s*.47);
    }else if(part==='elb'){
      form(night,[[-.261,.079,.092],[-.181,.108,.112],[-.072,.108,.109],[.055,.072,.085]]);
      form(shell,[[-.222,.103,.11],[-.114,.119,.13],[-.061,.112,.116]]);
      form(accent,[[-.249,.103,.101],[-.214,.104,.11]],.005);
      form(ink,[[-.393,.056,.074],[-.333,.086,.1],[-.247,.073,.077]],.006);
      for(let j=0;j<4;j++){
        const z=(j-1.5)*.043;
        box(.117,.057,.038,warden?0x734537:denim,0,-.37,z);
        box(.019,.033,.031,pilot?bone:0x82879a,s*.061,-.367,z);
      }
      oval(-s*.062,-.307,-.063,.041,.061,.042,night,-s*.32);
      box(.02,.063,.081,shell,s*.084,-.305,.004,.12);
    }else if(part==='leg'){
      form(pants,[[-.478,.081,.102],[-.35,.108,.126],[-.237,.12,.149],[-.086,.118,.151],[.04,.092,.12]],.01);
      form(ink,[[-.327,.116,.136],[-.288,.119,.143]],.004);
      box(.047,.151,.16,shell,s*.104,-.188,.002,.15);
      box(.05,.042,.173,night,s*.114,-.144,.012,.15);
      box(.052,.026,.052,brass,s*.118,-.165,.004);
    }else{
      form(night,[[-.34,.079,.084],[-.215,.099,.116],[-.077,.104,.115],[.047,.082,.092]]);
      form(shell,[[-.147,.089,.048,-.092],[-.063,.105,.061,-.094],[.006,.083,.057,-.083]],.008);
      slash(0,-.073,-.162,.113,.021,accent,s*.21);
      form(winter?bone:accent,[[-.28,.11,.114],[-.21,.116,.122]],.006);
      form(warden?0x503131:denim,[[-.389,.12,.203,-.061],[-.315,.119,.19,-.055],[-.243,.103,.122]],.009);
      form(ink,[[-.416,.116,.192,-.067],[-.37,.125,.207,-.067]],.005);
      form(warden?night:bone,[[-.403,.119,.198,-.068],[-.381,.125,.21,-.068]],0);
      form(warden?night:bone,[[-.367,.118,.086,-.191],[-.32,.105,.078,-.182],[-.305,.071,.056,-.169]],.005);
      for(let j=0;j<3;j++)box(.119,.012,.026,bone,0,-.315+j*.023,-.209+j*.028,-.68);
    }
  }
  // ---------- the Slasher cast ----------
  // Each character has a palette, a build and one large piece of gear that reads as a silhouette in the dark.
  // Survivors keep the crew's face; the monsters other than the Warden wear their own heads.
  const CAST=LM.castLooks={
    runner:{fabric:0xe5483c,pants:0x26314f,skin:0xa86b45,hair:0x1d1820,cut:3,size:.88},
    tech:{fabric:0xf0b32c,pants:0xd99a1e,skin:0xf0c7a0,hair:0x7a3dc4,cut:1,size:.86},
    medic:{fabric:0xf4f1e6,pants:0x4c8f94,skin:0x6f452f,hair:0x2a2226,cut:0,size:.89},
    scout:{fabric:0x5f8046,pants:0x6b5236,skin:0xe2ab7c,hair:0x9c4a22,cut:4,size:.87},
    bruiser:{fabric:0x9a3b2c,pants:0x33415c,skin:0xd59a74,hair:0x4a2c1c,cut:0,size:.95},
    acrobat:{fabric:0x47307a,pants:0x1d1a2c,skin:0xdba07f,hair:0xe8e2d4,cut:2,size:.83},
    warden:{size:.97},
    butcher:{fabric:0x7d5a4b,pants:0x3a2c2a,size:1.07},
    hollow:{fabric:0x2a3d4d,pants:0x141c26,size:1.02},
    stag:{fabric:0x4b4a2c,pants:0x33291d,size:1}
  };
  function castHead(p,id,accent){
    const {form,box,oval,slash,add}=p;
    if(id==='runner'){
      form(accent,[[.075,.23,.222],[.118,.24,.232],[.15,.236,.228]],.005);
      form(0x1d1820,[[-.2,.03,.035,.3],[-.05,.07,.068,.31],[.11,.075,.08,.27],[.19,.04,.05,.22]]); // ponytail
      box(.075,.034,.05,accent,0,.13,.27);
    }else if(id==='tech'){
      box(.47,.05,.03,ink,0,.17,-.2); // goggles pushed up
      for(const s of sides){
        add(new T.CylinderGeometry(.1,.1,.075,12),ink,s*.105,.185,-.25,pi/2);
        add(new T.CylinderGeometry(.076,.076,.085,12),0x5fe6ff,s*.105,.185,-.255,pi/2);
        slash(s*.105-.02,.2,-.302,.05,.018,paper,.6);
      }
      box(.05,.12,.13,0x39414f,-.255,-.02,.01); box(.016,.3,.016,0x9fb0be,-.26,.18,.05);
    }else if(id==='medic'){
      form(0xf4f1e6,[[.15,.23,.22],[.2,.25,.235],[.31,.235,.22],[.335,.18,.17]]);
      box(.13,.042,.02,0xe02c35,0,.255,-.237); box(.042,.13,.022,0xe02c35,0,.255,-.237);
      form(0x9fdcd6,[[-.2,.11,.05,-.17],[-.12,.17,.06,-.2],[-.07,.16,.05,-.2]],.005); // surgical mask
    }else if(id==='scout'){
      add(new T.CylinderGeometry(.43,.45,.03,18),0x7b5b36,0,.16,0); // broad ranger hat
      add(new T.CylinderGeometry(.445,.455,.014,18),ink,0,.142,0);
      form(0x8a6840,[[.17,.225,.22],[.29,.2,.19],[.39,.12,.14],[.4,.07,.1]]);
      form(accent,[[.175,.235,.23],[.225,.225,.22]],0);
    }else if(id==='bruiser'){
      form(0x35424f,[[.1,.235,.228],[.17,.252,.245],[.27,.2,.195],[.31,.1,.1]]); // beanie
      form(accent,[[.09,.245,.238],[.15,.256,.248]],.006);
      form(0x4a2c1c,[[-.31,.09,.07,-.13],[-.22,.18,.12,-.12],[-.13,.21,.15,-.08],[-.08,.2,.12,-.05]]); // beard
      box(.13,.02,.03,0x2b160e,0,-.13,-.232);
    }else if(id==='acrobat'){
      form(ink,[[-.1,.205,.05,-.185],[.0,.225,.07,-.175],[.05,.22,.06,-.17]],0); // domino mask
      for(const s of sides) oval(s*.088,-.02,-.236,.052,.036,.02,0xf4ecff,s*.25);
      form(0x47307a,[[-.24,.2,.19,.05],[-.08,.262,.2,.07],[.14,.262,.21,.06],[.27,.17,.16,.05],[.34,.05,.06,.12]]); // hood
      form(accent,[[-.27,.17,.17],[-.2,.2,.2],[-.16,.19,.18]]);
    }else if(id==='butcher'){
      // stitched boar mask with tusks
      form(0xb9786a,[[-.24,.13,.13,-.06],[-.14,.24,.2,-.03],[.06,.27,.24],[.2,.21,.2],[.26,.12,.13]],.014);
      form(0x9a5a50,[[-.16,.1,.1,-.27],[-.08,.12,.12,-.27],[-.01,.09,.09,-.24]],.01);
      for(const s of sides){
        oval(s*.045,-.085,-.4,.024,.032,.012,ink);
        oval(s*.12,.055,-.232,.05,.04,.02,ink,-s*.3); oval(s*.115,.055,-.25,.019,.019,.01,0xffd040);
        add(new T.ConeGeometry(.035,.2,7),bone,s*.15,-.09,-.3,-.35,0,-s*.35);
        add(new T.ConeGeometry(.09,.2,4),0x9a5a50,s*.24,.24,.02,0,0,-s*.75);
      }
      for(let i=0;i<4;i++) box(.012,.05,.012,ink,.03+i*.045,.16-i*.012,-.238,0,0,.3);
      box(.2,.012,.012,ink,.1,.14,-.238,0,0,-.25);
    }else if(id==='hollow'){
      // an empty cowl: a long pale jaw and two cold lights in the dark
      form(0x1c2a38,[[-.3,.19,.17,.03],[-.1,.27,.25,.02],[.14,.275,.26,.03],[.3,.17,.18,.06],[.47,.04,.05,.17]],.014);
      form(0x05070c,[[-.2,.13,.05,-.215],[.02,.2,.05,-.235],[.16,.15,.05,-.215]],0);
      form(0xc9d6d6,[[-.36,.05,.045,-.2],[-.25,.095,.05,-.235],[-.14,.12,.04,-.25]],.008);
      for(let i=-2;i<=2;i++) box(.012,.07,.012,ink,i*.035,-.2,-.292);
      for(const s of sides){ oval(s*.085,.03,-.292,.046,.028,.012,0x3fe6ff,-s*.35); oval(s*.085,.03,-.302,.018,.014,.008,0xffffff); }
    }else if(id==='stag'){
      // deer skull and antlers
      form(0x3b3320,[[-.2,.18,.17,.05],[.05,.25,.22,.05],[.22,.18,.18,.05]],.012);
      form(0xe3d6b8,[[-.31,.06,.06,-.27],[-.2,.09,.1,-.24],[-.02,.17,.15,-.13],[.13,.2,.15,-.1],[.21,.13,.11,-.08]],.012);
      for(const s of sides){
        oval(s*.115,.03,-.25,.05,.062,.03,ink,s*.25); oval(s*.112,.03,-.277,.017,.02,.01,0xff9a2e);
        oval(s*.03,-.27,-.325,.018,.03,.012,ink,s*.2);
        const horn=(x,y,z,l,r,a,b=0)=>add(new T.CylinderGeometry(r*.55,r,l,6),0xb79a6c,s*x,y,z,b,0,-s*a);
        horn(.2,.3,0,.3,.032,.75); horn(.335,.5,.0,.32,.026,.2); horn(.36,.74,-.01,.22,.018,-.25);
        horn(.24,.47,-.07,.2,.018,-.1,-.5); horn(.43,.55,-.05,.2,.016,1,-.35); horn(.4,.7,.04,.16,.013,.9,.3);
      }
    }
  }
  function castBody(p,id,accent){
    const {form,box,oval,slash,tube,add}=p;
    if(id==='runner'){
      form(paper,[[.2,.15,.02,-.205],[.47,.16,.02,-.225]],.006); // race bib
      box(.03,.17,.012,ink,.065,.335,-.246); box(.09,.03,.012,ink,-.045,.405,-.246); box(.03,.17,.012,ink,-.05,.33,-.246,0,0,.35);
      for(const s of sides) box(.03,.4,.02,paper,s*.27,.35,-.13);
    }else if(id==='tech'){
      form(0x4d5a68,[[-.05,.255,.19],[.03,.265,.2]],.008); // tool belt
      for(const s of sides){ box(.1,.16,.09,0x6e4a2c,s*.24,-.1,-.05); box(.035,.17,.03,0xc4ced6,s*.24,.02,-.07,0,0,s*.15); }
      box(.4,.5,.16,0x39505f,0,.42,.31); box(.3,.1,.02,0x5fe6ff,0,.54,.4); // battery pack
      add(new T.CylinderGeometry(.012,.016,.62,6),0xc4ced6,.15,.92,.33); oval(.15,1.24,.33,.035,.035,.035,0xff4a3a);
      for(const s of sides) box(.05,.5,.03,0x4d5a68,s*.13,.42,-.215);
    }else if(id==='medic'){
      form(0xf4f1e6,[[-.42,.31,.24],[-.2,.29,.225],[.06,.245,.19]],.01); // coat tails
      box(.03,.5,.02,ink,0,-.17,-.245);
      box(.2,.06,.02,0xe02c35,0,.42,.29); box(.06,.2,.022,0xe02c35,0,.42,.29);
      box(.14,.045,.02,0xe02c35,-.14,.4,-.215); box(.045,.14,.022,0xe02c35,-.14,.4,-.215);
      box(.2,.2,.13,0xd23a3a,.33,-.1,.04); box(.11,.03,.14,paper,.33,-.1,.04); box(.03,.11,.14,paper,.33,-.1,.04);
    }else if(id==='scout'){
      add(new T.CylinderGeometry(.09,.09,.62,10),0xc9b27c,0,.7,.32,0,0,pi/2); // bedroll
      for(const s of sides){ add(new T.CylinderGeometry(.098,.098,.05,10),0x6b4a2a,s*.18,.7,.32,0,0,pi/2);
        add(new T.CylinderGeometry(.045,.055,.13,10),ink,s*.055,.33,-.26,pi/2); add(new T.CylinderGeometry(.035,.035,.135,10),0x9fdcff,s*.055,.33,-.262,pi/2); }
      form(accent,[[.56,.2,.2],[.64,.17,.18]],.006);
    }else if(id==='bruiser'){
      form(0x9a3b2c,[[.02,.29,.22],[.28,.36,.26],[.56,.4,.26],[.68,.3,.22]],.012); // barrel chest
      for(let i=0;i<3;i++) box(.74-.06*Math.abs(1-i),.03,.535,ink,0,.2+i*.15,0);
      for(const s of sides) box(.04,.55,.54,0x5a1f18,s*.17,.36,0);
      add(new T.CylinderGeometry(.035,.035,.56,8),0x8a5a30,.08,.45,.34,0,0,.7); box(.24,.13,.1,0x8d98a3,.27,.62,.34,0,0,.7); // sledge
    }else if(id==='acrobat'){
      for(const s of sides){ box(.05,.5,.02,accent,s*.12,.36,-.21,0,0,s*.35); }
      form(accent,[[-.03,.235,.18],[.03,.245,.185]],.006);
      box(.11,.72,.03,accent,-.09,.36,.33,.32,0,.12); box(.09,.56,.03,0xb35cff,.08,.42,.32,.42,0,-.14); // scarf tails
      add(new T.TorusGeometry(.13,.022,6,14),0xd8c08a,.27,-.06,.02,0,pi/2); // coiled rope
    }else if(id==='butcher'){
      form(0x7d5a4b,[[-.02,.34,.27],[.3,.42,.31],[.58,.45,.27],[.72,.32,.22]],.014); // bulk
      form(0xd9cdb4,[[-.48,.27,.04,-.3],[-.1,.3,.04,-.31],[.3,.28,.04,-.33],[.55,.17,.04,-.28]],.012); // apron
      for(const [x,y,w,h,r] of [[-.09,.12,.2,.16,.4],[.1,-.16,.24,.12,-.3],[.02,.36,.12,.1,.2],[-.12,-.32,.14,.2,.1]]) box(w,h,.012,0x8f1414,x,y,-.375,0,0,r);
      for(const s of sides) oval(s*.42,.68,0,.16,.13,.17,0x5b4038);
      for(let i=0;i<5;i++) add(new T.TorusGeometry(.045,.014,5,8),0x8f98a0,.36-.18*i,-.02,-.33,0,i%2?pi/2:0); // chain
    }else if(id==='hollow'){
      form(0x1c2a38,[[-.78,.4,.32],[-.29,.37,.27],[.08,.28,.215],[.5,.33,.22],[.68,.24,.19]],.014); // shroud to the shins
      for(let i=0;i<8;i++){ const a=i*pi/4; box(.12,.2+.06*(i%3),.02,0x2a3d4d,Math.sin(a)*.34,-.83,Math.cos(a)*.29,0,a); }
      for(let i=0;i<4;i++) box(.3-.04*i,.022,.02,0xc9d6d6,0,.52-i*.09,-.235); // ribs
      box(.03,.36,.022,0xc9d6d6,0,.38,-.237); oval(0,.41,-.25,.05,.06,.02,0x3fe6ff);
    }else if(id==='stag'){
      form(0x5f4a30,[[.4,.41,.3],[.58,.43,.3],[.7,.34,.26],[.8,.21,.2]],.014); // fur mantle
      for(let i=0;i<14;i++){ const a=i*pi/7; add(new T.ConeGeometry(.07,.24,4),i%2?0x7c6340:0x4a3822,Math.sin(a)*.4,.38,Math.cos(a)*.28,pi); }
      form(0x3a4326,[[-.55,.3,.05,.27],[.0,.3,.05,.25],[.5,.34,.05,.24]],.01); // cloak
      for(const s of sides) add(new T.CylinderGeometry(.03,.03,.34,6),bone,s*.09,.2,-.23,0,0,s*.6);
      box(.06,.5,.03,0x6e4a2c,0,.25,-.21,0,0,.7);
    }
  }
  LM.wardrobe=function(u,color,opts,skin,hair,assembly){
    const role=CAST[opts.cast], own=opts.cast!=='warden' && role;
    if(role){ skin=role.skin||skin; hair=role.hair||hair; }
    const style=opts.killer?'warden':opts.armor?'pilot':opts.santa?'winter':
      opts.hat===-1 || opts.outfit==='npc' || role?'street':'crew';
    const pilot=style==='pilot', warden=style==='warden';
    const accent=own && !warden?color:pilot?color:warden?orange:style==='winter'?0xdb3041:style==='street'?brass:opts.hat||orange;
    const fabric=own?own.fabric:warden?0x332538:color, pants=own?own.pants:opts.pants||night;
    const attach=(bone,key,fn)=>{
      const m=assembly('crew/'+key,(...a)=>fn(pen(...a)));
      bone.add(m);return m;
    };
    const cut=role?role.cut:(opts.hair||0)%5;
    if(!(own && warden)) attach(u.neck,[style,skin,hair,accent,own?opts.cast:''].join('/'),p=>face(p,style,skin,hair,cut,accent));
    if(own){
      attach(u.neck,'cast-head/'+opts.cast+accent,p=>castHead(p,opts.cast,accent));
      attach(u.waist,'cast-body/'+opts.cast+accent,p=>castBody(p,opts.cast,accent));
    }
    // Share jacket geometry even between hundreds of townsfolk shirt colours.
    u.torso=attach(u.waist,'jacket',p=>p.form(0xffffff,[[.057,.216,.153],[.206,.258,.179],[.511,.293,.197],[.604,.277,.188],[.696,.166,.141]],0));
    u.torso.material=LM.E.mat(fabric);
    attach(u.waist,'trim/'+style+accent,p=>jacket(p,style,accent));
    for(const part of ['arm','elb','leg','knee']) for(const s of sides)
      attach(u[part+(s<0?'L':'R')],[part,style,s,accent,pants].join('/'),p=>limb(p,part,s,style,accent,pants));
  };
})();
