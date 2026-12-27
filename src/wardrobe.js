// Rigid layers on the existing ten articulated joints. A reversed outer
// surface draws the silhouette in the same pass as the enamel. It follows
// the bone through ragdolls and never needs a screen-space post-process.
(function(){
  'use strict';
  const {LM,THREE:T}=window,pi=Math.PI, sides=[-1,1];
  const ink=0x100f1d,carbon=0x252438,steel=0x51556b,silver=0x9598a6;
  const bone=0xe3ddcd,white=0xfff6df,amber=0xffaa36,hide=0x6e4436;

  function reverse(g){
    const p=g.attributes.position;
    for(let i=0;i<p.count;i+=3){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      p.setXYZ(i,p.getX(i+1),p.getY(i+1),p.getZ(i+1));
      p.setXYZ(i+1,x,y,z);
    }
    g.computeVertexNormals();return g;
  }
  // Each ring is a half-width, half-depth and optional fore/aft offset at y.
  // Expand around the local bounds, keeping shared edges welded in the ink.
  function layers(add,profile){
    return (key,rings,c,x,y,z,stroke=.009,n=8,rx=0,ry=0,rz=0)=>{
      const g=profile('costume/'+key,rings,n);
      if(stroke){
        g.computeBoundingBox();
        const mid=g.boundingBox.getCenter(new T.Vector3()),size=g.boundingBox.getSize(new T.Vector3());
        const hull=g.clone().translate(-mid.x,-mid.y,-mid.z)
          .scale(1+2*stroke/size.x,1+2*stroke/size.y,1+2*stroke/size.z).translate(mid.x,mid.y,mid.z);
        add(reverse(hull),ink,x,y,z,rx,ry,rz);
      }
      add(g.clone(),c,x,y,z,rx,ry,rz);
    };
  }
  function helmet(color,box,tube,add,plate){
    const hot=new T.Color(color).lerp(new T.Color(white),.51).getHex();
    plate('shell',[[-.153,.132,.142],[-.083,.191,.197],[.076,.211,.212],[.166,.171,.182],[.222,.096,.121]],bone,0,.004,.012,.012,10);
    plate('visor',[[-.086,.124,.099,-.04],[-.025,.19,.151],[.073,.196,.159],[.104,.148,.116]],ink,0,.01,-.094,.006,10);
    plate('lens',[[-.044,.102,.089,-.027],[-.014,.168,.119],[.037,.173,.122],[.056,.126,.096]],color,0,.028,-.146,.004,10);
    plate('peak',[[-.013,.197,.18],[.029,.216,.201],[.084,.134,.143]],bone,0,.1,-.08,.008,10,.094);
    plate('chin',[[-.069,.078,.061],[-.014,.125,.081],[.036,.107,.069]],bone,0,-.119,-.123,.008);
    box(.137,.034,.022,carbon,0,-.113,-.202,.23);
    box(.099,.009,.014,silver,0,-.107,-.216);
    box(.09,.018,.207,color,0,.227,.012,-.013);
    box(.076,.078,.109,color,0,.188,-.142,.46);
    box(.132,.023,.019,hot,.019,.058,-.264,0,.047,-.072);
    box(.057,.011,.016,white,.042,.059,-.276,0,.039,-.081);
    box(.018,.041,.019,white,-.062,.046,-.26,0,-.34,.47);
    box(.046,.009,.011,white,.094,.047,-.252,0,.41,-.08);
    for(const s of sides){
      const disc=(r,d,c,x)=>add(new T.CylinderGeometry(r,r,d,8),c,x*s,-.015,.018,0,0,pi/2);
      disc(.107,.06,ink,.192);disc(.086,.029,silver,.222);
      disc(.064,.034,carbon,.231);disc(.035,.018,color,.253);
      box(.032,.191,.047,ink,s*.17,.132,.097,.37,0,-s*.115);
      box(.017,.097,.024,color,s*.181,.186,.121,.37);
      box(.056,.091,.107,steel,s*.128,-.093,-.106,-.43,s*.29,s*.28);
      box(.022,.067,.089,bone,s*.155,-.084,-.124,-.43,s*.29,s*.28);
      box(.049,.09,.04,carbon,s*.085,.092,.189,-.22);
      for(let i=0;i<3;i++)box(.036,.008,.018,silver,s*.085,.072+i*.021,.213,-.22);
    }
    box(.127,.054,.041,ink,0,-.028,.207);
    box(.089,.012,.01,color,0,-.026,.232);
  }
  function harness(color,box,tube,add,plate){
    plate('belt',[[-.044,.241,.19],[.043,.251,.19]],carbon,0,.055,0,.008,10);
    plate('collar',[[-.034,.185,.172],[.032,.22,.192],[.067,.194,.162]],color,0,.699,.018,.009,10);
    plate('vest',[[-.23,.188,.171],[-.078,.244,.195],[.114,.288,.224],[.189,.242,.18]],steel,0,.438,0,.012,10);
    plate('breast',[[-.091,.153,.042],[-.024,.249,.074],[.071,.249,.062],[.121,.139,.041]],bone,0,.497,-.174,.01);
    for(let i=0;i<3;i++){
      const y=.171+i*.083;
      box(.291,.09,.076,ink,0,y,-.164,.16);
      box(.257,.06,.051,i===2?bone:silver,0,y+.004,-.189,.16);
      box(.132,.011,.012,white,-.031,y+.021,-.217);
    }
    box(.144,.094,.039,ink,0,.047,-.193);
    box(.114,.068,.023,silver,0,.047,-.223);
    box(.074,.041,.011,hide,0,.047,-.239);
    box(.039,.014,.012,white,0,.046,-.246);
    // Twin folded tails kick up behind the collar.
    for(const s of sides){
      box(.107,.084,.286,ink,s*.074,.718,.284,-.196,s*.334,s*.219);
      box(.09,.096,.274,color,s*.074,.722,.284,-.196,s*.334,s*.219);
      box(.069,.071,.226,color,s*.126,.793,.466,-.592,s*.175,s*.164);
      box(.029,.014,.177,white,s*.109,.836,.455,-.593,s*.175);
    }
    // Raised spine with a recessed radiator and offset side canisters.
    plate('pack',[[-.19,.13,.048],[-.129,.16,.086],[.126,.164,.097],[.183,.113,.066]],carbon,0,.428,.207,.011);
    box(.179,.275,.057,silver,0,.429,.292);
    box(.139,.22,.04,ink,0,.421,.313);
    for(let i=0;i<5;i++)box(.113,.018,.035,i===4?color:steel,0,.339+i*.041,.334,-.31);
    for(const s of sides){
      box(.081,.129,.118,hide,s*.177,.047,-.123,0,-s*.393);
      box(.079,.052,.035,carbon,s*.194,.069,-.183,0,-s*.393);
      box(.021,.024,.011,amber,s*.203,.066,-.203,0,-s*.393);
      box(.132,.035,.037,ink,s*.063,.501,-.25,0,-s*.24,s*.49);
      box(.097,.021,.043,color,s*.068,.513,-.255,0,-s*.24,s*.49);
      box(.037,.231,.053,ink,s*.167,.418,.241);
      box(.023,.163,.043,color,s*.171,.418,.263);
      box(.044,.169,.133,bone,s*.152,.54,.158,0,s*.2,s*.31);
      box(.062,.103,.114,carbon,s*.134,.607,-.133,.26,0,s*.31);
      box(.051,.024,.051,silver,s*.134,.619,-.197,0,0,s*.31);
      for(let j=0;j<2;j++)box(.043,.008,.018,silver,s*(.127+j*.029),.46+j*.021,-.231,0,-s*.36,s*.31);
    }
  }
  function limb(shin,arm,c,box,tube,add,plate){
    if(arm){
      plate('pauldron',[[-.146,.107,.121],[-.083,.151,.148],[.052,.164,.16],[.124,.12,.126],[.151,.072,.079]],c,0,-.021,0,.012);
      plate('cap',[[-.014,.168,.163],[.028,.148,.144],[.059,.111,.105]],bone,0,.066,0,.008);
      plate('upper',[[-.074,.094,.109],[.036,.099,.116],[.067,.075,.095]],steel,0,-.225,0);
      for(const s of sides){
        box(.124,.124,.038,ink,0,-.047,.143*s,0,0,.785);
        box(.093,.093,.039,bone,0,-.047,.155*s,0,0,.785);
        box(.038,.081,.042,c,0,-.047,.161*s,0,0,-.32);
        box(.151,.012,.027,white,0,.094,.119*s);
        box(.029,.091,.095,ink,s*.143,-.048,0,0,0,-.13*s);
        box(.035,.059,.068,bone,s*.149,-.048,0,0,0,-.13*s);
      }
    }else if(shin){
      plate('greave',[[-.096,.092,.093],[-.018,.1,.11],[.073,.112,.119],[.107,.093,.106]],bone,0,-.203,0,.008);
      plate('kneepad',[[-.083,.061,.037],[-.034,.099,.068],[.052,.097,.061],[.095,.061,.047]],steel,0,-.029,-.082,.011);
      box(.102,.042,.03,ink,0,-.029,-.146);
      box(.077,.013,.012,silver,0,-.025,-.165);
      box(.046,.139,.032,c,0,-.213,-.099,0,0,-.18);
      plate('sole',[[-.025,.105,.174],[.014,.114,.184],[.036,.11,.171]],carbon,0,-.389,-.057,.006);
      plate('toecap',[[-.025,.11,.105],[.016,.103,.111],[.05,.074,.067]],bone,0,-.342,-.129,.007);
      box(.147,.021,.061,silver,0,-.396,-.199);
      for(const s of sides){
        box(.064,.055,.038,c,0,-.176,.106*s);
        box(.038,.072,.091,steel,s*.089,-.281,.016);
        box(.043,.032,.04,amber,s*.092,-.286,.016);
      }
    }else{
      plate('cuisses',[[-.109,.096,.117],[.051,.115,.138],[.108,.115,.126]],silver,0,-.185,0);
      box(.154,.147,.037,ink,0,-.197,-.121,-.084);
      box(.129,.111,.034,bone,0,-.183,-.138,-.084);
      box(.081,.029,.019,c,0,-.194,-.155,0,0,-.258);
      plate('strap',[[-.027,.108,.117],[.027,.109,.117]],hide,0,-.33,0,.005);
    }
  }
  LM.wardrobe=function(u,color,look,assembly,profile){
    const {armor,civilian,killer,santa}=look;
    const c=killer?0x852e26:color;
    function fit(joint,key,draw){
      joint.add(assembly('dress/'+key,(box,tube,add)=>draw(box,tube,add,layers(add,profile))));
    }
    if(armor){
      fit(u.neck,'helm'+c,(...a)=>helmet(c,...a));
      fit(u.waist,'harness'+c,(...a)=>harness(c,...a));
    }else if(civilian){
      fit(u.waist,'canvas',(box,tube,add,plate)=>{
        plate('trouser-belt',[[-.033,.225,.167],[.033,.229,.177]],hide,0,.053,0,.006,12);
        box(.081,.054,.028,silver,0,.053,-.173);
        box(.013,.481,.025,carbon,0,.351,-.161);
        for(let j=0;j<5;j++)tube(.009,.034,white,0,.18+j*.084,-.166);
        for(const s of sides){
          box(.078,.133,.039,carbon,.061*s,.596,-.143,.23,0,-s*.521);
          box(.064,.101,.047,bone,.068*s,.608,-.149,.23,0,-s*.521);
          box(.131,.012,.025,steel,.122*s,.441,.146,0,s*.29,-s*.082);
        }
        box(.107,.099,.026,carbon,-.13,.405,-.144,0,-.32);
        box(.119,.024,.025,bone,-.13,.447,-.163,0,-.32);
      });
    }else{
      fit(u.waist,killer?'mantle':santa?'wool':'strap',(box,tube,add,plate)=>{
        plate('scarf',[[-.045,.175,.167],[.012,.21,.191],[.059,.19,.17]],killer?hide:santa?white:carbon,0,.711,.009,.009,10);
        for(const s of sides){
          box(.059,.32,.051,killer?hide:steel,s*.175,.374,.121,0,s*.33,-s*.217);
          box(.064,.047,.053,killer?amber:silver,s*.175,.364,.144,0,s*.33,-s*.217);
          if(killer){
            box(.071,.396,.042,hide,s*.117,.388,-.172,.02,0,s*.41);
            box(.087,.066,.05,steel,s*.142,.429,-.177,0,0,s*.41);
            for(let j=0;j<4;j++)box(.037,.007,.024,0xc99369,s*.154,-.121-j*.032,-.164,0,-s*.431,s*.34);
          }
        }
      });
    }
    for(const s of ['L','R']){
      if(armor){
        fit(u['arm'+s],'shoulder'+c,(...a)=>limb(false,true,c,...a));
        fit(u['leg'+s],'thigh'+c,(...a)=>limb(false,false,c,...a));
        fit(u['knee'+s],'shin'+c,(...a)=>limb(true,false,c,...a));
      }else{
        fit(u['arm'+s],killer?'hide':civilian?'linen':'jersey',(box,tube,add,plate)=>{
          plate('roll',[[-.042,.099,.113],[.009,.11,.12],[.041,.106,.116]],killer?hide:civilian?bone:carbon,0,-.22,0,.005);
          if(killer)plate('leather',[[-.137,.115,.132],[.042,.153,.157],[.101,.086,.119]],0x513535,0,.009,0,.011);
        });
      }
      fit(u['elb'+s],armor?'bracer'+c:'glove',(box,tube,add,plate)=>{
        plate('gauntlet',[[-.081,.081,.091],[.043,.107,.117],[.083,.094,.099]],armor?bone:carbon,0,-.124,0,.007);
        for(const side of sides){
          box(.046,.077,.026,armor?c:steel,0,-.137,.098*side,0,0,.264);
          box(.028,.043,.081,steel,side*.077,-.208,0);
          for(let j=0;j<3;j++)box(.032,.021,.077,carbon,side*.051,-.296-j*.028,-.021);
        }
        box(.092,.045,.021,steel,0,-.299,-.069);
        box(.068,.009,.012,silver,0,-.287,-.081);
      });
    }
  };
})();
