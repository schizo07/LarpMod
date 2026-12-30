// One model per catalogue entry. Static instances and moving disguises use
// the same geometries and materials. The original, declashed triangles still
// decide all hits, including the little gaps between legs and shelf boards.
(function () {
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,sides=[-1,1];
  const ink=0x242531, dark=0x383a45, steel=0x788691, silver=0xb6c6c9, bone=0xeae0c9;
  const oak=0x74462b, brass=0xc59554, warm=0xf8bd67, red=0xb93327, green=0x36846e;
  const cache=new Map(),shared=Art.shared=new WeakSet(), identity=new T.Matrix4();
  const skipRay=()=>{};
  const sphere=new T.SphereGeometry(1,10,7);
  const rings=new Map();
  function ring(k,x,y,z,r,t,c,rx=0,ry=0,n=18) {
    const key=[r,t,n].join('/');
    if(!rings.has(key)) rings.set(key,new T.TorusGeometry(r,t,5,n));
    k.mesh(rings.get(key),x,y,z,1,1,1,c,'paint',rx,ry);
  }
  const wood=new Set(['table','chair','ctable','crate','piano','bench','shelf','log','stump','pallet','bookshelf','coatrack','desk','drawers']);
  const steelwork=new Set(['barrel','dumpster','acunit','toolbox','gascan','tractor','hydrant','mailbox','wheelbarrow','filecab']);
  const fabric=new Set(['sofa','bed','armchair','teddy','officechair']);
  function build(type,def,geos,oldTrim) {
    const k=new Art.SetBuilder(type,{},{}), hull=new Art.Batch('paint',false), parts=new T.Group();
    const base=wood.has(type)?'wood':steelwork.has(type)?'works':fabric.has(type)?'carpet':'paint';
    def.p.forEach((p,i)=>{
      const geo=geos[i];
      hull.add(geo,identity,p[7]);
      // Alternate shells are shaped inside the same rest and support planes.
      if(type==='plant'||type==='rock'||type==='lamp'&&i===2||type==='car'&&i>=1&&i<3) return;
      const style=p[9]==='glow'?'lit':p[9]||((i===0 || type==='chair' && i===5 || type==='bed'&&i>0)?base:'paint');
      k.mesh(geo,0,0,0,1,1,1,p[7],style);
    });
    if(oldTrim) {
      const trim=oldTrim();
      hull.add(trim,identity,0xffffff);
      k.mesh(trim,0,0,0,1,1,1,null,'paint');
    }
    if(Object.prototype.hasOwnProperty.call(detail,type)) detail[type](k);
    k.finish(parts);
    const hit=hull.geometry();
    hit.deleteAttribute('color');
    shared.add(hit);
    for(const o of parts.children) {
      shared.add(o.geometry);
      shared.add(o.material);
    }
    return {hit,parts:parts.children};
  }
  Art.prop=(key,tag,def,geos,oldTrim)=>{
    const type=Object.prototype.hasOwnProperty.call(LM.PROPS,key)?key:'smallbox';
    if(!cache.has(type))cache.set(type,build(type,def,geos,oldTrim));
    const {hit,parts}=cache.get(type),g=new T.Group();
    const target=new T.Mesh(hit,parts[0].material);
    target.name='Prop target / '+type; target.visible=false;
    target.userData={...tag};g.add(target);
    for(const o of parts) {
      const part=new T.Mesh(o.geometry,o.material);
      part.name='Prop / '+type;
      part.castShadow=o.castShadow;part.receiveShadow=o.receiveShadow;
      part.raycast=skipRay;
      part.userData={...tag,renderOnly:true};
      g.add(part);
    }
    g.userData={type,...tag};
    return g;
  };
  Art.instanceProps=(w,visibility)=>{
    const types=new Map();
    for(const {type,mesh} of w.props){
      if(!types.has(type))types.set(type,[]);
      types.get(type).push(mesh);
      mesh.updateMatrixWorld(true);
    }
    for(const [type,items] of types){
      if(items.length<2)continue;
      // Keep individually tagged targets in world space for the raycaster.
      // Instances are opaque and all transforms are rigid and map-local.
      const meshes=[];
      for(const g of items) g.visible=false;
      for(const src of items[0].children){
        if(!src.userData.renderOnly)continue;
        const o=new T.InstancedMesh(src.geometry,src.material,items.length);
        o.name='Instances / '+type;
        o.castShadow=src.castShadow;o.receiveShadow=src.receiveShadow;
        items.forEach((g,i)=>o.setMatrixAt(i,g.matrix));
        w.root.add(o);meshes.push(o);
      }
      visibility?.instances(meshes,items);
    }
  };

  function corner(k,x,y,z,side) {
    k.box(x,y,z,.06,.119,.027,steel);
    for (const d of sides) k.box(x,y+.032*d,z+.017*side,.018,.018,.008,ink);
  }
  function casework(k,x,y,z,w,h,n,col,knob=dark) {
    for(let j=0;j<n;j++) {
      const cy=y+(j+.5)*h/n;
      k.box(x,cy,z,w,h/n-.017,.022,col);
      k.box(x,cy+h/n*.5-.02,z+.011,w-.01,.009,.009,silver);
      k.box(x,cy+h/n*.194,z+.027,w*.334,.043,.044,knob);
      k.box(x,cy+h/n*.194+.017,z+.052,w*.323,.009,.01,silver);
    }
  }
  function deskFrame(k,w,h,d) {
    for(const s of sides) {
      k.box(0,h-.097,s*(d*.5-.055),w-.054,.061,.042,oak);
      k.box(0,h-.016,s*(d*.5+.002),w-.018,.017,.008,0xd7b379);
      for(const a of sides)k.box(a*(w*.5-.08),.045,s*(d*.5-.08),.074,.069,.074,ink);
    }
  }
  function wheel(k,x,y,z,r,thick,hub=steel) {
    const sign=Math.sign(x),face=x+sign*thick*.5;
    ring(k,face,y,z,r*.77,.014,dark,0,pi/2);
    k.pipe([face,y,z],[face+sign*.023,y,z],r*.553,hub,'paint',12);
    k.pipe([face+sign*.026,y,z],[face+sign*.039,y,z],r*.34,ink,'paint',10);
    k.pipe([face+sign*.04,y,z],[face+sign*.057,y,z],r*.188,silver,'paint',8);
    for(let j=0;j<6;j++) {
      const a=j*pi/3;
      k.box(face+sign*.026,y+Math.sin(a)*r*.405,z+Math.cos(a)*r*.405,.026,r*.096,r*.096,dark);
    }
  }
  function giftTrim(k,w,h,color,ribbon){
    k.box(0,h-.071,0,w+.016,.135,w+.016,color);
    for(const a of sides) {
      k.box(0,h-.135,w*.5*a,.998*w,.018,.025,ink);
      k.box(w*.5*a,h-.135,0,.026,.018,.998*w,ink);
      k.box(0,h-.07,(w*.5+.012)*a,.119,.138,.017,ribbon);
      k.box((w*.5+.012)*a,h-.07,0,.017,.138,.119,ribbon);
      k.at(.107*a,h+.063,0,0,()=>{
        ring(k,0,0,0,.067,.021,ribbon);
        k.box(0,0,-.033,.156,.046,.151,ribbon);
      },0,.517*a);
      for(let j=-1;j<=1;j++)if(j){
        k.box(.276*w*j,h*.42,(w*.5+.006)*a,.058,.057,.014,bone,'paint',0,0,pi/4);
        k.box((w*.5+.006)*a,h*.42,.276*w*j,.014,.057,.06,bone,'paint',pi/4);
      }
    }
    k.mesh(sphere,0,h+.078,0,.064,.054,.076,ribbon);
    k.box(w*.216,h+.017,w*.203,.129,.016,.086,bone,'paint',0,.268);
  }
  const detail={
    gift(k){giftTrim(k,.8,.75,0xbc2d32,0xffd45a);},
    gift2(k){giftTrim(k,1.05,1,0x296d48,0xf2f6fc);},
    gift3(k){giftTrim(k,.6,.5,0x2b58a5,0xffd45a);},
    snowman(k){
      // Wrap the red scarf all the way round. A hider keeps the same profile
      // and all the same decoration, regardless of which way they face.
      k.cyl(0,1.311,0,.282,.119,red,'paint',18,.243);
      k.cyl(0,1.285,0,.281,.024,bone,'paint',18,.276);
      k.cyl(0,1.763,0,.176,.021,brass,'paint',16);
      for(const a of sides){
        k.at(0,1.32,0,a>0?.532:pi+.421,()=>{
          k.box(.009,-.189,.294,.119,.399,.063,red,'paint',-.239,0,.032);
          for(let i=0;i<3;i++){
            k.box(0,-.279-i*.041,.357+i*.009,.127,.019,.026,bone,'paint',-.21);
            k.box(-.053+.052*i,-.42,.353,.021,.086,.028,red);
          }
        });
        k.pipe([a*.286,1.119,0],[a*.512,1.287,.019],.027,oak,'wood',7,.016);
        k.pipe([a*.433,1.22,.008],[a*.442,1.339,.044],.018,oak,'wood',6,.011);
        k.mesh(sphere,a*.117,1.516,.204,.029,.016,.011,0xe8816a);
      }
      k.pipe([0,1.517,.187],[0,1.5,.428],.045,0xf8871d,'paint',9,.009);
      for(let i=-2;i<=2;i++)k.mesh(sphere,i*.041,1.434+.009*i*i,.223,.015,.015,.012,ink);
      k.mesh(sphere,-.116,1.81,.141,.043,.044,.039,red);
      k.blade(-.121,1.801,.141,.099,.156,1.1,.733,green,.226);
    },
    smallbox(k) {
      // Gummed tape, label and up arrows stay inside the existing pickup hull.
      for(const s of sides){
        k.box(0,.17,s*.201,.079,.338,.004,0xddb880,'wood');
        k.box(s*.145,.185,s*.204,.126,.101,.004,bone);
        for(let j=0;j<4;j++)k.box(s*(.103+j*.017),.188,s*.207,.008,.058,.002,ink);
        for(const x of [-.15,-.09]){
          k.box(x*s,.18,s*.203,.012,.062,.003,ink);
          for(const d of sides)k.box(x*s+d*.01,.202,s*.203,.011,.037,.003,ink,'paint',0,0,d*.61);
        }
      }
      k.box(0,.356,0,.082,.009,.404,0xe0bd8b,'wood');
    },
    chair(k) {
      for(const a of sides) {
        k.box(0,.202,.19*a,.36,.034,.037,oak);
        k.box(.19*a,.171,0,.034,.034,.353,oak);
        k.box(.172*a,.445,.235,.031,.016,.012,brass);
        k.box(.194*a,.794,-.171,.045,.336,.018,0xb47c44);
        for(const s of sides) k.box(.193*a,.037,s*.19,.053,.058,.054,ink);
      }
      for(const y of [.547,.91]) k.box(0,y,-.171,.45,.029,.017,oak);
      k.box(0,.96,-.202,.472,.038,.059,0xc98c51);
      k.box(0,.417,.221,.44,.029,.03,0x583523);
    },
    desk(k) {
      casework(k,.43,.087,.304,.392,.584,3,0xb2a998);
      k.box(0,.722,.35,1.39,.024,.014,oak);
      k.box(-.24,.674,.28,.727,.072,.059,steel);
    },
    table:k=>deskFrame(k,1.4,.765,.8),
    ctable:k=>deskFrame(k,1.1,.45,.6),
    officechair(k) {
      for(let i=0;i<5;i++) k.at(0,0,0,i*pi*.4,()=>{
        k.box(0,.079,.126,.056,.053,.239,dark);
        k.pipe([-.036,.048,.22],[.036,.048,.22],.035,ink,'paint',7);
      });
      k.cyl(0,.321,0,.048,.234,steel);
      for(const s of sides) {
        k.box(.215*s,.577,-.073,.03,.229,.045,dark);
        k.box(.217*s,.704,-.024,.066,.047,.289,0x15161f);
        k.box(.195*s,.816,-.18,.007,.477,.011,steel);
      }
      for(let i=0;i<3;i++) k.box(0,.718+i*.098,-.179,.335,.012,.016,ink);
    },
    plant(k) {
      k.cyl(0,.188,0,.146,.376,0xb45839,'paint',12,.194);
      k.cyl(0,.356,0,.203,.083,0xc6734b,'paint',12);
      k.cyl(0,.402,0,.181,.014,0x433128);
      k.cyl(0,.091,0,.159,.029,0x75301e);
      for(let j=0;j<19;j++){
        const a=2.4*j,h=.595+.467*k.r(),r=.062+.116*k.r();
        const x=r*Math.sin(a),z=r*Math.cos(a);
        k.pipe([0,.394,0],[x,h,z],.012,0x49603c,'paint',5,.007);
        k.blade(x,h-.034,z,.147+k.r()*.073,.214+k.r()*.154,a,.477+k.r()*.932,[0x679843,0x418053,0xa2ba48,0x356d43][j%4],k.r()*.42);
      }
    },
    lamp(k) {
      k.cyl(0,1.497,0,.232,.354,0xeac387,'paint',14,.113);
      for(const [y,r] of [[1.332,.234],[1.661,.128]]) k.cyl(0,y,0,r,.026,brass,'paint',14);
      k.cyl(0,1.314,0,.202,.007,0xffcf76,'lit');
      k.cyl(0,.267,0,.046,.424,brass);
      k.cyl(0,1.224,0,.063,.16,brass);
      k.pipe([.136,1.328,0],[.136,1.108,0],.004,ink,'paint',5);
    },
    whiteboard(k) {
      for(const s of sides) {
        k.box(s*.781,1.51,.031,.042,1,.023,steel);
        k.box(0,1.984,.03,1.6,.036,.026,steel);
        k.box(s*.71,.032,0,.118,.055,.091,dark);
      }
      for(let j=0;j<3;j++) k.box(.257+j*.139,1.018,.055,.113,.023,.028,[green,red,ink][j]);
      for(let j=0;j<7;j++){
        const y=1.276+j*.071;
        k.box(-.38,y,.028,.39+k.r()*.134,.012,.005,j===6?red:0x345985);
        k.box(.064+j*.081,1.153+.022*j,.029,.046,.074+.046*j,.006,j%3?green:0x3a4b6a);
      }
      k.box(.329,1.148,.03,.672,.021,.007,ink);
      k.box(.309,1.639,.03,.545,.014,.007,red,'paint',0,0,.472);
    },
    shelf(k) {
      for(const y of [.389,.991,1.597]) {
        k.box(0,y,.23,1.202,.071,.018,steel);
        k.box(-.408,y,.242,.226,.059,.019,bone);
      }
      for(const s of sides) k.beam([-.554*s,.051,-.224],[.554*s,1.744,-.224],.028,dark,'paint',.027);
      k.box(-.295,.562,.178,.078,.284,.02,brass);
      k.box(.21,1.143,.177,.185,.074,.03,bone);
    },
    bench(k) {
      for(let j=-1;j<=1;j++){
        k.box(0,.48,j*.127,1.59,.01,.009,oak);
        k.box(0,.75+j*.101,-.15,1.59,.01,.01,oak);
      }
      for(const s of sides) {
        k.box(s*.7,.622,-.211,.044,.61,.036,ink);
        for(const y of [.624,.84])k.box(s*.695,y,-.144,.027,.028,.023,steel);
      }
    },
    car(k) {
      k.plate(0,1.104,.172,1.545,.549,1.837,0x224058,'paint',.175);
      k.box(0,1.368,.164,1.466,.067,1.818,0x447abd);
      for(const s of sides){
        k.box(0,.377,s*1.978,1.79,.152,.091,dark);
        k.box(0,.492,s*2.006,.543,.135,.019,bone);
        k.box(0,.5,s*2.021,.286,.056,.019,dark);
        k.box(s*.876,.523,0,.083,.069,3.434,0x324971);
        k.box(s*.815,.963,.927,.241,.124,.152,0x233859);
        k.box(s*.776,1.136,.231,.046,.487,.081,ink);
        for(const t of sides){
          k.beam([s*.743,1.366,.172+.79*t],[s*.784,.842,.172+1.135*t],.089,0x325fa1);
          k.box(s*.908,.742,.252+.85*t,.035,.048,.215,silver);
          wheel(k,.85*s,.31,1.3*t,.31,.24);
        }
        k.box(s*.624,.688,-2.014,.411,.173,.028,0x9d232e);
      }
      k.vent(0,.677,2.018,.796,.228,0,4);
    },
    tractor(k) {
      k.box(0,2.454,-.5,1.162,.08,1.074,red);
      k.box(0,1.958,.012,.957,.792,.03,0x4a6b7b);
      k.vent(0,.928,1.217,.848,.614);
      k.cyl(.41,1.792,.61,.069,.812,dark);
      k.cyl(.41,2.181,.61,.083,.095,steel);
      for(const s of sides) {
        k.box(s*.554,1.943,-.518,.027,.823,.844,0x42596c);
        k.box(s*.699,1.412,-.6,.461,.075,1.295,red);
        k.pipe([s*.46,1.23,1.175],[s*.46,1.23,1.24],.089,bone);
        wheel(k,s*.75,.7,-.6,.7,.35,red);wheel(k,s*.65,.4,.9,.4,.25,red);
        for(let j=0;j<14;j++){
          const a=j*pi/7;
          k.box(.753*s,.7+.692*Math.cos(a),-.6+.692*Math.sin(a),.326,.042,.083,dark,'paint',a,.3*s);
        }
      }
    },
    tire(k) {
      for(const s of sides) {
        ring(k,0,.35,s*.134,.178,.017,steel);
        k.pipe([0,.35,s*.131],[0,.35,s*.145],.085,ink);
        for(let i=0;i<6;i++)k.pipe([.123*Math.sin(i*pi/3),.35+.123*Math.cos(i*pi/3),s*.129],[.123*Math.sin(i*pi/3),.35+.123*Math.cos(i*pi/3),s*.139],.024,dark,'paint',6);
      }
      for(let j=0;j<13;j++){
        const a=j*2*pi/13;
        k.box(.345*Math.sin(a),.35+.345*Math.cos(a),0,.034,.016,.234,dark,'paint',0,.257,-a);
      }
    },
    acunit(k) {
      ring(k,0,.42,.378,.279,.021,ink);
      for(let j=0;j<7;j++)k.at(0,.42,.377,0,()=>k.box(0,.139,0,.09,.209,.02,steel,'paint',0,.278,.222),0,j*2*pi/7);
      for(let j=-3;j<=3;j++) k.box(0,.42+j*.063,.416,Math.sqrt(.277**2-(j*.063)**2)*2,.012,.02,dark);
      k.pipe([0,.42,.377],[0,.42,.424],.065,ink);
      k.vent(-.39,.472,.361,.116,.514);
      k.box(.383,.661,.36,.142,.069,.019,warm);
    },
    vending(k) {
      k.box(-.093,1.147,.407,.686,1.384,.033,ink);
      k.box(-.093,1.147,.426,.612,1.306,.014,0x253443);
      for(let y=0;y<5;y++) {
        for(let j=0;j<6;j++){
          const x=-.339+.098*j,c=[0xe65631,0x58ad9b,0x4376b5,0xe5b842,0xbcd6da][(j+y*3)%5];
          k.cyl(x,.623+y*.247,.438,.037,.143,c,'paint',7);
          k.box(x,.641+y*.247,.475,.064,.027,.006,bone);
        }
        k.box(-.093,.534+y*.247,.451,.614,.037,.045,steel);
      }
      k.box(-.1,1.852,.42,.681,.055,.026,0xffd797,'lit');
      k.box(-.071,.27,.403,.596,.174,.039,ink);
      k.box(-.071,.309,.427,.522,.049,.015,dark);
      k.box(.35,1.321,.416,.127,.072,.014,0x71d7bc,'lit');
      for(let j=0;j<3;j++) for(let i=0;i<3;i++) k.box(.303+i*.047,1.083+j*.055,.418,.031,.034,.018,bone);
      for(const a of sides) {
        k.box(.504*a,.938,0,.018,1.668,.499,0x91252c);
        for(let j=0;j<3;j++)k.box(.521*a,.734+.179*j,0,.021,.128,.472,bone,'paint',-.383);
      }
    },
    fridge(k) {
      k.box(0,.133,.356,.751,.164,.024,steel);
      k.vent(0,.133,.378,.699,.102,0,3);
      k.box(0,1.203,.361,.807,.016,.016,ink);
      k.box(-.163,1.499,.359,.181,.223,.013,0xedcb77,'paint',0,0,-.14);
      k.pipe([-.193,1.573,.366],[-.193,1.573,.39],.024,red);
      for(let i=0;i<4;i++)k.box(-.164,1.421+.037*i,.369,.103,.007,.006,oak,'paint',0,0,-.14);
      k.box(.294,.899,.373,.036,.269,.047,steel);
    },
    microwave(k) {
      k.box(-.051,.151,.194,.248,.164,.015,0x35414e);
      k.box(.172,.219,.191,.118,.049,.016,ink);
      for(let i=0;i<3;i++)k.box(.135+.035*i,.219,.203,.021,.022,.012,0x54ffc1,'lit');
      for(let j=0;j<3;j++)for(let i=0;i<3;i++)k.box(.136+.034*i,.063+.043*j,.191,.026,.022,.013,dark);
      k.box(.083,.15,.199,.017,.192,.028,silver);
    },
    stove(k) {
      k.box(0,.427,.312,.392,.187,.024,0x484752);
      k.box(0,.427,.327,.361,.152,.012,0x292633);
      k.box(0,.625,.337,.577,.04,.056,dark);
      for(let j=-2;j<=2;j++)k.pipe([.122*j,.74,.302],[.122*j,.74,.329],.041,j===0?red:dark);
      for(const s of sides)for(const t of sides)ring(k,s*.15,.913,t*.126,.103,.011,steel,pi/2,0,12);
    },
    sink(k) {
      k.box(0,.923,.04,.446,.017,.269,steel);
      k.box(0,.933,.04,.416,.007,.225,0x68869a);
      k.pipe([0,1.057,-.15],[0,1.057,-.011],.021,silver);
      k.pipe([0,1.057,-.011],[0,1.026,-.011],.022,steel);
      for(const s of sides) k.cyl(.153*s,.955,-.148,.034,.062,s<0?red:0x4c72ac);
    },
    toilet(k) {
      k.cyl(0,.469,.053,.175,.015,0x7f99a5);
      k.cyl(0,.479,.053,.152,.01,0xcee0e0);
      k.box(0,.763,-.22,.471,.043,.223,bone);
      k.box(-.142,.68,-.109,.093,.034,.027,steel);
    },
    bathtub(k) {
      k.box(0,.559,0,1.471,.009,.496,0x91becc);
      for(const s of sides) {
        k.box(0,.549,.312*s,1.717,.035,.129,bone);
        k.box(.801*s,.549,0,.123,.035,.611,bone);
        k.cyl(.792,.59,s*.113,.033,.04,s===1?0x4c72ac:red);
      }
    },
    counter(k) {
      casework(k,-.235,.079,.303,.449,.761,3,0xd1c6ad);
      casework(k,.236,.079,.303,.441,.761,1,0xd1c6ad);
      k.box(0,.067,.31,1.009,.092,.021,oak);
    },
    washer(k) {
      ring(k,0,.45,.332,.205,.027,dark);
      ring(k,0,.45,.36,.181,.012,silver);
      k.pipe([0,.45,.328],[0,.45,.344],.16,0x34546b);
      k.box(0,.771,.309,.589,.099,.026,steel);
      k.pipe([.197,.769,.322],[.197,.769,.351],.04,ink);
      k.box(-.084,.768,.326,.244,.052,.012,bone);
    },
    wardrobe(k) {
      for(const s of sides) {
        k.box(s*.264,1,.304,.479,1.874,.021,0x734527);
        k.box(s*.264,1,.318,.404,1.792,.026,0xad7a49,'wood');
        k.box(s*.085,1.047,.344,.032,.199,.043,brass);
      }
    },
    bed(k) {
      for(const s of sides) {
        k.box(s*.666,.671,.359,.048,.021,1.144,0xa1bbed);
        k.box(s*.683,.571,-.94,.109,.696,.099,oak);
        k.box(0,.356,s*.997,1.463,.038,.018,0xb78154);
        k.box(s*.724,.463,0,.038,.078,1.991,0xab7647);
      }
      k.box(0,.675,-.191,1.423,.028,.126,bone);
      for(let j=0;j<3;j++) k.box(0,.668,.614+j*.071,1.407,.012,.025,0x304bb9);
    },
    armchair(k) {
      k.plate(0,.448,.072,.533,.111,.676,0xad4850);
      k.plate(0,.678,-.192,.53,.366,.095,0x9d4850);
      for(const s of sides) {
        k.plate(s*.347,.703,0,.179,.073,.809,0xba6561);
        k.box(s*.348,.42,.403,.164,.021,.016,0x502c3a);
      }
      k.box(0,.144,.401,.791,.057,.014,0x4d2631);
    },
    piano(k) {
      for(let j=0;j<26;j++){
        const x=(j-12.5)*.053;
        k.box(x,.773,.456,.004,.009,.171,ink);
        if(j%7!==2&&j%7!==6) k.box(x,.789,.37,.029,.043,.129,ink);
      }
      k.box(0,1.155,.304,1.462,.014,.018,brass);
      k.box(0,.929,.309,.273,.044,.043,brass);
      for(const s of sides) k.box(.695*s,.378,.52,.073,.716,.078,0x34222b);
      for(let j=-1;j<=1;j++)k.box(.078*j,.041,.551,.058,.041,.179,brass);
    },
    globe(k) {
      ring(k,0,.95,0,.242,.015,brass);
      ring(k,0,.95,0,.227,.005,0x7fb7b3,pi/2);
      k.cyl(0,.696,0,.066,.076,brass);
      for(let j=0;j<16;j++)k.at(0,.95,0,j*2.399,()=>{
        k.mesh(sphere,0,0,.214,.059+.05*k.r(),.047+.042*k.r(),.016,j%3?0x829b55:0xceb875);
      },(k.r()-.5)*2.1);
    },
    grandclock(k) {
      ring(k,0,1.75,.223,.184,.021,brass);
      for(let j=0;j<12;j++) k.at(0,1.75,.226,0,()=>k.box(0,.149,0,.012,.035,.012,ink),0,pi*j/6);
      k.beam([0,1.75,.234],[-.091,1.816,.234],.014,ink);
      k.beam([0,1.75,.235],[.094,1.843,.235],.011,dark);
      k.box(0,.934,.202,.281,1.071,.005,0x432922);
      k.box(0,1.205,.218,.022,.541,.012,brass);
      k.pipe([0,.902,.226],[0,.902,.238],.082,brass);
      for(const s of sides) k.box(.183*s,.972,.207,.036,1.1,.034,0xa17137);
    },
    filecab(k) {casework(k,0,.052,.312,.467,1.213,3,0x687781);},
    watercooler(k) {
      for(let j=0;j<4;j++)k.cyl(0,1.017+j*.112,0,.154,.026,0x5886b9);
      k.box(0,.668,.174,.298,.357,.014,dark);
      for(const s of sides)k.box(s*.077,.74,.19,.054,.084,.064,s>0?red:0x4c79b5);
      k.box(0,.509,.193,.307,.025,.074,steel);
    },
    copier(k) {
      casework(k,0,.044,.337,.793,.582,2,0xb3bbbf);
      k.box(0,.782,.336,.778,.174,.023,ink);
      k.box(0,.742,.36,.448,.028,.044,bone);
      k.box(.251,.949,.222,.298,.061,.023,0x427385);
    },
    tv(k) {
      k.box(0,.782,.061,.844,.451,.016,0x20324c);
      for(let i=0;i<12;i++){
        const h=.037+.16*k.r();
        k.box((i-5.5)*.069,.559+h*.5,.074,.067,h,.012,0x456888);
      }
      k.pipe([.226,.843,.081],[.226,.843,.088],.083,warm);
      k.box(0,.275,.202,.864,.216,.029,ink);
      k.box(-.142,.272,.227,.467,.098,.054,steel);
      k.box(.393,.266,.222,.027,.016,.01,green,'lit');
    },
    teddy(k) {
      k.mesh(sphere,0,.337,.079,.061,.045,.037,0xc58c52);
      k.mesh(sphere,0,.354,.11,.021,.017,.017,ink);
      for(const s of sides) {
        k.mesh(sphere,s*.047,.395,.088,.011,.014,.011,ink);
        k.mesh(sphere,s*.12,.178,.068,.054,.086,.061,0xb88458,'paint',0,0,s*.48);
        k.mesh(sphere,s*.073,.062,.098,.067,.057,.091,0xcf9a66);
      }
      k.cyl(0,.266,0,.101,.043,red);
    },
    can(k) {
      k.cyl(0,.181,0,.05,.004,steel);
      k.box(0,.185,.012,.022,.005,.044,silver);
      for(const s of sides) k.box(0,.095,s*.06,.072,.022,.003,bone,'paint',0,0,.52);
    },
    kettle(k) {
      k.cyl(0,.242,0,.093,.022,dark);
      k.cyl(0,.033,0,.113,.024,ink);
      k.pipe([0,.113,.136],[0,.199,.23],.031,steel,'paint',8,.021);
      k.pipe([0,.196,.227],[0,.2,.231],.016,ink);
    },
    bucket(k) {
      k.cyl(0,.346,0,.138,.005,0x123449);
      for(const s of sides)k.beam([s*.163,.286,0],[s*.111,.323,.137],.015,steel);
      k.box(0,.322,.137,.234,.021,.021,ink);
    },
    cone(k) {
      k.cyl(0,.438,0,.097,.062,bone,'paint',12,.076);
      k.cyl(0,.083,0,.168,.062,0xa54324,'paint',12,.146);
      k.box(0,.021,0,.413,.036,.412,dark);
    },
    ball(k) {
      for(let i=0;i<3;i++)ring(k,0,.15,0,.148,.005,ink,i===0?pi/2:0,i===2?pi/2:0,24);
    },
    melon(k) {
      for(let j=0;j<5;j++)ring(k,0,.19,0,.186,.008,0x205333,0,j*pi/5,20);
      k.cyl(0,.378,0,.014,.014,oak);
    },
    bin(k) {
      k.cyl(0,.596,0,.162,.006,ink);
      k.cyl(0,.056,0,.207,.064,0x465d55);
      for(let j=0;j<8;j++)k.at(0,0,0,j*pi/4,()=>k.box(0,.306,.199,.024,.389,.015,0x576953));
    },
    pallet(k) {
      for(let j=-3;j<=3;j++)k.box(j*.151,.14,0,.011,.007,1.006,0x57342c);
      for(const s of sides) for(const a of sides) k.box(a*.233,.071,s*.502,.369,.072,.012,0x382829);
    },
    log(k) {
      for(const s of sides){
        k.pipe([0,.225,s*.799],[0,.225,s*.809],.199,0xb08255);
        for(let j=1;j<=3;j++)ring(k,.008,.229,s*.811,.049*j,.005,oak,0,0,11);
      }
      for(let j=0;j<7;j++)k.at(0,.225,0,0,()=>k.box(.001,.221,.02,.039,.02,1.541,0x47302b),0,j*pi*2/7);
    },
    stump(k) {
      k.cyl(0,.499,0,.273,.01,0xc79053);
      for(let i=1;i<=4;i++)ring(k,.011,.505,0,.057*i,.006,oak,pi/2,0,12);
      for(let j=0;j<9;j++)k.at(0,0,0,j*2*pi/9,()=>k.box(0,.252,.298,.044,.461,.026,0x4e332a));
    },
    candelabra(k) {
      for(const x of [-.18,0,.18]) {
        k.cyl(x,.95,0,.05,.079,brass,'paint',8,.031);
        k.cyl(x,1.089,0,.026,.078,0xffdd81,'lit',7,.004);
      }
      for(const y of [.179,.673,.851])k.cyl(0,y,0,.053,.048,brass);
    },
    coatrack(k) {
      for(const s of sides){
        k.beam([0,1.568,0],[.184*s,1.744,0],.034,brass);
        k.box(.148*s,1.257,.156,.033,.461,.017,0x883d39,'paint',0,0,.081*s);
      }
      for(let j=0;j<3;j++) k.box(0,1.153+j*.124,.158,.023,.023,.014,brass);
    },
    toolbox(k) {
      for(const s of sides){
        k.box(.132*s,.294,0,.037,.063,.039,ink);
        k.box(0,.183,.129*s,.552,.022,.013,dark);
        for(const a of sides)corner(k,a*.18,.185,s*.137,s);
      }
    },
    gascan(k) {
      k.box(-.037,.392,0,.155,.026,.062,ink);
      for(const a of sides){
        k.box(-.037+.069*a,.371,0,.026,.062,.063,dark);
        for(const s of sides)k.box(0,.174,a*.092,.026,.305,.012,0x8c271c,'paint',0,0,s*.631);
      }
      k.cyl(.1,.439,0,.041,.037,ink);
    },
    hydrant(k) {
      for(const y of [.078,.559])k.cyl(0,y,0,.173,.056,0xa52226);
      for(const s of sides)k.pipe([s*.188,.42,0],[s*.208,.42,0],.092,brass,'paint',7);
      k.cyl(0,.769,0,.056,.043,brass,'paint',6);
    },
    mailbox(k) {
      k.box(0,1.091,.236,.214,.189,.026,0x223754);
      k.box(0,1.137,.252,.147,.029,.015,ink);
      k.box(.139,1.157,.087,.018,.161,.018,red);
      k.box(.14,1.216,.142,.024,.052,.096,red);
    },
    barrier(k) {
      for(const s of sides){
        for(let i=-4;i<=4;i++) k.box(i*.169,.624,s*.218,.077,.184,.013,bone,'paint',0,0,-.392);
        k.box(0,.116,s*.204,1.572,.053,.012,steel);
      }
    },
    umbrella(k) {
      for(let j=0;j<12;j++) k.at(0,0,0,j*pi/6,()=>{
        k.beam([0,2.474,0],[0,2.019,1],.029,bone);
        k.box(0,1.998,.955,.509,.073,.046,j%2?0xad3729:bone);
      });
      ring(k,0,.736,0,.401,.013,steel,pi/2);
    },
    fruitcrate(k) {
      for(const s of sides){
        for(const a of sides) k.box(.249*s,.152,.202*a,.081,.293,.019,oak);
        for(const y of [.103,.2]) k.box(0,y,.201*s,.57,.014,.01,0x563425);
      }
      for(const x of [-.15,0,.15])k.blade(x,.392,0,.041,.069,.28,.837,0x4a883f);
    },
    haybale(k) {
      for(const s of sides){
        k.box(s*.324,.302,0,.038,.608,.615,0x773f2c);
        for(let j=0;j<8;j++)k.box(k.r()-.5,.043+j*.067,.302*s,.144+k.r()*.15,.014,.011,0xf2ca6f,'paint',0,0,k.r()*.225);
      }
    },
    pumpkin(k) {
      for(let j=0;j<9;j++) k.at(0,0,0,j*2*pi/9,()=>k.mesh(sphere,0,.223,.157,.098,.222,.134,0xe88821));
      k.blade(0,.496,0,.091,.151,.92,1.34,0x749348);
    },
    wheelbarrow(k) {
      for(const s of sides){
        k.box(s*.283,.407,-.273,.049,.056,1.113,steel,'paint',.23);
        k.box(s*.346,.666,0,.049,.06,1.032,0x306754);
        k.box(s*.28,.536,-.772,.056,.059,.215,dark,'paint',.23);
      }
      k.pipe([-.09,.15,.5],[.09,.15,.5],.063,brass);
    },
    dumpster(k) {
      for(const s of sides){
        k.box(.449*s,1.323,0,.023,.011,1.042,ink);
        k.box(0,1.14,.509*s,1.833,.112,.039,0x16493a);
        for(let j=-2;j<=2;j++) k.box(.308*j,.582,.5*s,.048,.888,.034,0x286143);
        for(const a of sides)k.pipe([.84*a,.082,.427*s],[.84*a,.082,.483*s],.081,dark,'paint',9);
      }
    },
    trashbag(k) {
      k.cyl(0,.494,0,.057,.025,brass);
      k.cyl(0,.527,0,.042,.044,ink,'paint',6,.081);
      for(let j=0;j<7;j++) k.at(0,0,0,j*2*pi/7,()=>k.mesh(sphere,0,.21,.16,.067,.207,.099,0x272433));
    },
    spool(k) {
      for(let j=-5;j<=5;j++) ring(k,0,.5,j*.047,.252,.023,dark,0,0,12);
      for(const s of sides){
        k.pipe([0,.5,.337*s],[0,.5,.357*s],.128,ink);
        ring(k,0,.5,.344*s,.378,.012,oak,0,0,14);
        for(let j=0;j<6;j++) k.box(.329*Math.sin(j*pi/3),.5+.329*Math.cos(j*pi/3),.354*s,.042,.042,.029,steel);
      }
    },
    radio(k) {
      for(let j=-2;j<=2;j++)k.box(-.08,.13+j*.022,.092,.109,.01,.011,steel);
      k.box(.086,.172,.081,.156,.052,.019,ink);
      k.box(.097,.172,.092,.007,.039,.006,warm);
      for(let j=0;j<3;j++) k.pipe([.028+j*.059,.079,.078],[.028+j*.059,.079,.098],.019,silver);
    },
    rock(k) {Art.rock(k,0,.295,0,.435,.436,.433,0x959088);},
  };
})();
