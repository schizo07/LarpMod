// Classic Wild West. The old boxes still determine clearance, line of sight,
// footsteps and tasks. Each replacement below follows an individual fixture.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,tau=pi*2,sides=[-1,1];
  const iron=0x353537,ink=0x291e24,brass=0xd79947,ivory=0xffe4b6,bone=0xf4ce92;
  const oak=0x8e522f,bark=0x583223,rust=0x973d25,red=0x992f23,blue=0x264659,sage=0x396251;
  const warm=0xffbd54,rope=0xbf9061,steel=0x687075;
  const ring=new T.TorusGeometry(1,.065,5,22),oval=new T.SphereGeometry(1,9,6);
  const horses=[[-22,26,0x7a4b2d,1],[-18,28,0xe5d9c3,-1],[-9,26.4,0x3d2c22,1],[-7,28.6,0xa56a3c,-1],[5.2,-4.8,0x7a4b2d,1],[-12,5,0xe5d9c3,-1]];
  const wagons=[[16,-4.4,true],[-20.5,4.8,false],[-4,-26,true],[26,26.6,false]];
  const succulents=new Set([0x4f7d45,0x5b8b4e,0xf08aa8]);
  Art.surfaces.push((name,def,b)=>{
    if(name!=='gwwest')return;
    const [x,y,z,w,h,d,c,f]=b;
    if(c===0xc99a63||c===0xb5834f)return [c===0xb5834f?0xac7757:0xb88a68,'strand'];
    if(c===0x9d6f42||c===0x2b2b2b||succulents.has(c))return null;
    if(c===0xa7512f||c===0xc06a3c||c===0xb25a34||c===0xd0824c)return null;
    if(x<-32.69&&x>-36.02&&z>=-13&&z<11.7&&y>=.1)return null;
    if(x===-28&&z===-26&&y>=4.6)return null;
    if(horses.some(([u,v])=>Math.abs(x-u)<1.09&&Math.abs(z-v)<.25&&w<=1.4&&b[8]==='none'))return null;
    if(wagons.some(([u,v])=>Math.abs(x-u)<=1.12&&Math.abs(z-v)<1.01&&(w===1||w===.6||y>=1.3)))return null;
    if(x===10&&z===0&&(y>=1.1||w===2.2||w===1.6))return null;
    if(c===0xa59c8e&&z< -21)return null;
    if(f===1&&x>=8.8&&x<12.4&&z>=-9&&z< -8.9&&y>1)return null;
    if(f===1&&x===-23.615&&y===1.7)return null;
    if(x===-4.45&&z> -18.6&&z< -18.4&&f===1)return null;
    if(f===1&&z>21.54&&z<21.72&&y===1.8)return null;
    if(x===29&&z>=8.8&&z<=12.2&&y>=5.2)return null;
    if(x===-3&&z===15.8&&y>=.6)return null;
    if(c===0xff6a1f||c===0xffc04a)return null;
  });

  // Eroded caprock. Keep the same fracture lines through each stratum,
  // with short ledges of pale sandstone breaking up the red flanks.
  function mesa(k,x,z,w,h,d,seed) {
    const n=13,offset=seed*2.23,crease=[];
    for(let i=0;i<n;i++)crease.push(.804+.282*k.r());
    const layers=[[0,1.44],[.283,.973],[.339,1.004],[.417,.891],[.436,.933],[.615,.87],[.64,.77],[.916,.716],[.941,.766],[1,.713]];
    const colors=[0xae6544,0xbf7450,0x944a35,0xce8053,0xb45d40,0xdd8d5d,0xb36648,0x8f4432,0xe1935c];
    for(let j=0;j<layers.length-1;j++){
      const g=new T.CylinderGeometry(1,1,1,n,1,j<layers.length-2);
      const v=g.attributes.position;
      for(let m=0;m<v.count;m++){
        const a=Math.round(Math.atan2(v.getX(m),v.getZ(m))/tau*n);
        const i=(a+n)%n,[y,r]=layers[j+(v.getY(m)>0?1:0)];
        const bump=crease[i]*r;
        v.setXYZ(m,v.getX(m)*bump+.082*Math.sin(y+offset),
          y-.011+.017*Math.sin(3*i+offset)*y+.018*Math.sin(i*.51+offset),v.getZ(m)*bump);
      }
      g.computeVertexNormals();
      k.mesh(g,x,0,z,w*.515,h,d*.517,colors[j],'stone',0,.114*Math.sin(seed));
      g.dispose();
    }
  }
  function cactus(k,x,z,h,close){
    k.at(x,0,z,k.r()*.686,()=>{
      const green=0x538250,shade=0x34533d,tip=0x76904e;
      k.cyl(0,h*.5,0,.197,h,green,'paint',10,.182);
      k.mesh(oval,0,h-.016,0,.184,.187,.182,green);
      for(const s of sides){
        const y=(s<0?.45:.55)*h,top=h*(s<0?.82:.947),u=.603*s;
        k.pipe([.114*s,y,0],[u*.755,y+.151,0],.149,green,'paint',8);
        k.pipe([u*.755,y+.151,0],[u,y+.347,0],.143,green,'paint',8);
        k.cyl(u,(top+y+.305)*.5,0,.134,top-y-.296,green,'paint',9,.124);
        k.mesh(oval,u,top,0,.125,.124,.125,green);
      }
      if(close){
        for(let i=0;i<8;i++)k.at(0,0,0,i*tau/8,()=>{
          k.pipe([0,.046,.189],[0,h-.023,.171],.019,i%2?tip:shade,'paint',4);
          if(k.high)for(let j=0;j<8;j++){
            const y=(j+.35+i%2*.41)*h/9;
            k.pipe([0,y,.191],[.012,y+.072,.232],.013,bone,'paint',4,.002);
          }
        });
        for(let j=0;j<4;j++)k.at(0,0,0,j*pi/2,()=>{
          k.mesh(oval,0,h+.17,.068,.078,.107,.061,0xd64a56,'paint',.57);
          Art.tuft(k,.323,.019,.317,.671,0xdbc184);
        });
      }
    });
  }
  function windpump(k,root,x,z,s,angle){
    k.at(x,0,z,angle,()=>{
      for(let i=0;i<4;i++)k.at(0,0,0,i*pi/2,()=>{
        k.beam([-1.56,0,1.56],[-.453,10,.453],.187,bark,'wood');
        for(let j=0;j<4;j++){
          const a=1.55-.26*j,b=a-.26;
          k.beam([-a,j*2.35,a],[b,(j+1)*2.35,b],.085,iron);
          k.beam([a,j*2.35,a],[-b,(j+1)*2.35,b],.085,iron);
          k.box(0,j*2.35,a,a*2,.125,.116,bark);
        }
      });
      k.box(0,9.846,0,1.742,.189,1.748,iron);
      k.box(0,10.593,0,.441,1.648,.451,steel);
      k.pipe([0,11,-3.573],[0,11,1.313],.102,iron);
      k.plate(0,11,-3.227,1.844,1.362,.09,rust,'works',.178,pi/2);
    },0,0,s);
    Art.rotor(k,root,x+Math.sin(angle)*1.322*s,11*s,z+Math.cos(angle)*1.322*s,angle,.757,p=>{
      p.mesh(ring,0,0,0,1.823*s,1.823*s,1,iron);
      p.mesh(ring,0,0,0,2.778*s,2.778*s,1,steel);
      p.pipe([0,0,-.16],[0,0,.289],.376*s,rust);
      for(let i=0;i<18;i++)p.at(0,0,0,0,()=>{
        p.box(0,1.493,.003,.063,2.937,.062,iron);
        p.box(.043,2.543,.092,.658,1.442,.079,0xada697,'alloy',0,.471);
        p.box(.043,3.073,.096,.667,.207,.084,rust,'paint',0,.471);
      },0,tau*i/18,s);
    });
  }
  function landscape(k,root){
    k.backdrop(()=>{
      let seed=0;
      for(const [x,y,z,w,h,d,c] of k.def.boxes){
        if(c===0xa7512f&&w>10&&y===0)mesa(k,x,z,w,h*4,d,seed++);
      }
      for(let j=0;j<29;j++){
        const a=tau*j/29,r=54.2+12.5*k.r();
        const x=r*Math.sin(a),z=r*Math.cos(a);
        if(Math.abs(x+34.3)<5.6)continue;
        Art.rock(k,x,.053,z,7.71+k.r()*7,4+6*k.r(),9.46,0xbf704a);
        if(j%3===0)mesa(k,x,z,5.21+k.r()*5,10+10*k.r(),6.8,seed++);
      }
      for(let j=0;j<96;j++){
        const a=tau*j/96,r=1.1+.334*k.r(),v=Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)));
        const x=39*r*Math.sin(a)/v,z=31*r*Math.cos(a)/v;
        if(Math.abs(x+34.3)<2.6)continue;
        if(j%6===2)cactus(k,x,z,1.74+k.r()*2.1,false);
        Art.rock(k,x,-.1,z,1.099+k.r()*1.41,.416+k.r()*1.268,1.62,0xab6b4a);
        Art.tuft(k,x+1.33,.013,z+1,1.48,0xd1b570);
      }
      // A line of poles and the actual rails continue out to the cut.
      for(const a of sides){
        for(const x of [-35.6,-33])k.box(x,.125,a*61,.126,.124,62,iron);
        for(let j=0;j<48;j++)k.box(-34.3,.038,a*(30.43+1.241*j),4.46,.066,.377,bark,'wood');
        for(let j=0;j<5;j++){
          const z=a*(27.1+12.891*j);
          k.box(-40.931,3.55,z,.195,7.1,.197,bark);
          k.box(-40.931,6.781,z,2.646,.167,.16,oak);
          for(const s of sides)k.cable([-40.93+s,6.941,z],[-40.93+s,6.941,z+a*12.891],.946,.031,iron,'paint',7);
        }
      }
    });
    windpump(k,root,46.121,-2.941,1.143,-1.331);
    windpump(k,root,-42.521,20.32,.821,1.791);
    for(const [x,y,z,w,h,d,c] of k.def.boxes){
      if(c===0x4f7d45&&w===.4&&y===0)cactus(k,x,z,h,true);
    }
    // Fine wheel ruts and loose shale along the sides leave the white
    // task plates and the narrow crosswalk planks clearly separated.
    for(const a of sides){
      for(let i=0;i<68;i++){
        const x=-26+i*.926,z=a*(5.789+k.r()*1.196);
        for(let j=0;j<3;j++)k.mesh(oval,x+k.r()*.25,.022,z+k.r()*.2,.109*k.r()+.026,.044,.077,[0xab7953,0x835736,bone][j],'paint',0,k.r()*pi);
        if(i%5===0)Art.tuft(k,x,.006,z,.371+k.r()*.332,0xcfbd85);
        for(const u of [1.239,2.698]){
          const f=t=>[t,.02,a*u+.37*Math.sin(t*.126+u)+.033*Math.sin(t*1.57)];
          k.beam(f(x),f(x+.943),.009,0x9e704b,'paint',.106);
        }
      }
    }
    Art.weather(k,root,'dust',428);
  }
  function railway(k){
    const cx=-34.3;
    Art.locomotive(k,cx,.153,-8.794,0,.984);
    for(const a of sides){
      k.box(cx+a*1.233,1.384,-8.8,.155,.239,8.241,rust,'works');
      k.pipe([cx+a*1.123,1.883,-12.181],[cx+a*1.123,1.883,-8.367],.067,brass);
      k.window(cx+1.336*a,3.319,-5.91,1.822,.754,pi/2*a,'night',brass,2);
      for(let j=0;j<16;j++)k.mesh(oval,cx+a*1.318,1.395,-12.584+j*.478,.035,.041,.038,bone);
    }
    for(const [z,c] of [[-.3,0x78402b],[7.9,0x395945]]){
      k.at(cx,0,z,0,()=>{
        k.box(0,.716,0,2.776,.264,7.014,iron,'works');
        k.box(0,2.122,0,2.748,2.609,6.994,c,'wood');
        k.box(0,3.484,0,3.15,.212,7.198,bark,'works');
        k.plate(0,3.654,0,1.316,7.102,.176,bark,'works',.098,0,pi/2);
        for(const a of sides) {
          k.at(1.381*a,0,0,a*pi/2,()=>{
            k.box(0,3.293,.02,7.047,.183,.091,bark);
            k.box(0,1.773,.027,6.964,.077,.069,brass);
            k.box(0,.995,.032,6.976,.084,.112,ivory);
            k.board(0,1.41,.085,4.42,.44,'MESA   &   RIO',0,c,bone,false);
            for(let j=0;j<4;j++) {
              const u=j*1.62-2.43;
              k.window(u,2.446,.033,1.183,1.019,0,'lit',bark,2);
              k.box(u,1.862,.098,1.32,.075,.156,ivory);
            }
          });
          for(const center of [-2.013,1.987]) {
            k.box(a*1.242,.548,center,.18,.272,1.857,iron);
            for(const u of sides) {
              const t=center+u*.437;
              k.pipe([a*1.133,.553,t],[a*1.449,.553,t],.386,ink,'paint',14);
              k.pipe([a*1.446,.553,t],[a*1.487,.553,t],.283,steel,'paint',14);
              k.pipe([a*1.481,.553,t],[a*1.52,.553,t],.109,iron,'paint',9);
            }
          }
          k.at(0,0,3.505*a,a<0?pi:0,()=>{
            k.box(0,1.913,.019,1.053,2.317,.093,bark,'wood');
            k.window(0,2.467,.082,.713,.852,0,'night',brass,1);
            k.box(0,.741,.121,.969,.142,.351,iron);
            k.box(.347,1.746,.127,.207,.048,.048,brass);
            k.box(0,.538,.17,.38,.169,.426,iron);
          });
        }
      });
    }
    k.at(-28.9,0,0,0,()=>{
      k.roof(0,3.577,0,4.955,16.413,1.087,rust,'works',0,bark);
      for(const z of [-7,-2.4,2.4,7]){
        k.truss(0,3.015,z,4.2,.414,.117,oak,9);
        for(const a of sides){
          k.beam([-1.593,2.38,z],[-1.593,3.297,z+a*.695],.115,bark,'wood');
          k.box(-1.589,.574,z,.341,.539,.343,iron);
        }
        k.lamp(0,3.14,z+.48,1.374,0,warm,.583,pi/2);
      }
      k.clock(-1.459,2.409,.034,.521,pi/2,iron,ivory,7);
      k.box(-1.488,2.98,.028,.122,.659,.075,iron);
      k.board(1.199,.918,-4.39,1.951,.537,'TICKETS',-pi/2,blue,ivory);
      for(const z of [-5.51,-3.296]) k.box(1.134,2.089,z,.082,1.476,.083,brass);
      k.box(1.134,2.825,-4.402,.183,.193,2.457,bark);
      k.sign(1.035,2.832,-4.41,2.062,.216,'WESTBOUND   •   07:30',blue,ivory,-pi/2,false);
      k.box(-2.061,.319,0,.129,.041,33.79,0xe6b05e);
      for(let j=0;j<39;j++)k.box(-1.864,.311,-16.55+j*.861,.236,.014,.074,ivory);
    });
    for(const z of [-7,7]) {

      k.cyl(-30.5,.746,z,.168,.892,iron);
      k.lantern(-30.399,2.43,z,pi/2,warm,iron);
      k.halo(-30.133,2.45,z,warm,1.148,.528);
    }
    k.at(-28,0,-26,0,()=>{
      k.cyl(0,6.116,0,1.677,3.066,oak,'wood',20,1.593);
      for(let j=0;j<20;j++)k.at(0,0,0,j*pi/10,()=>{
        k.box(0,6.099,1.629,.062,3.007,.081,bark,'wood',-.026);
      });
      for(let j=0;j<5;j++)k.cyl(0,4.745+j*.673,0,1.728-j*.019,.088,iron,'paint',20);
      for(let i=0;i<4;i++)k.at(0,0,0,i*pi/2,()=>{
        for(const a of sides)k.beam([a*1.4,.437,1.409],[-a*1.4,4.289,1.401],.14,oak,'wood');
        k.box(0,4.426,1.96,4,.297,.163,bark);
        k.board(0,6.134,1.697,2.013,.65,'RIO   Nº 7',0,red,ivory);
      });
      k.cyl(0,8.127,0,2,1.116,rust,'works',18,.176);
      k.cyl(0,8.739,0,.188,.211,iron);
      for(const a of sides)k.box(.32*a,3.785,1.931,.058,7.547,.057,iron);
      for(let j=0;j<21;j++)k.box(0,.33+j*.345,1.937,.69,.046,.058,iron);
      k.pipe([1.791,5.069,0],[2.941,5.069,0],.131,iron);
      k.pipe([2.941,5.069,0],[2.94,3.69,0],.129,iron);
    });
  }
  function wagon(k,x,z,covered){
    k.at(x,0,z,0,()=>{
      for(const u of [-1.1,1]){
        k.pipe([u,.528,-.983],[u,.528,.989],.102,iron);
        for(const a of sides) {
          const v=.906*a;
          k.mesh(ring,u,.528,v,.491,.491,1.578,bark);
          k.mesh(ring,u,.528,v,.515,.515,1.418,iron);
          for(let i=0;i<10;i++){
            const angle=tau*i/10;
            k.beam([u,.528,v],[u+.489*Math.cos(angle),.528+.489*Math.sin(angle),v],.052,oak);
          }
          k.pipe([u,.528,.816*a],[u,.528,1.038*a],.127,bark);
          k.pipe([u,.528,1.026*a],[u,.528,1.059*a],.086,brass);
        }
      }
      for(const a of sides){
        k.box(0,.738,.825*a,3.22,.107,.102,iron);
        k.box(0,1.273,.816*a,3.244,.091,.102,bark);
        for(let j=0;j<4;j++){
          const u=-1.434+j*.951;
          k.box(u,1.038,.856*a,.118,.612,.059,bark);
          for(const v of [.798,1.257])k.mesh(oval,u,v,.89*a,.038,.037,.02,brass);
        }
      }
      if(!covered)return;
      const canvas=new T.CylinderGeometry(.843,.843,3.077,18,1,true,0,pi);
      k.mesh(canvas,0,1.917,0,1,1,1,0xe6cda4,'paint',0,0,pi/2);
      const lining=canvas.clone(),idx=lining.index.array;
      for(let j=0;j<idx.length;j+=3)[idx[j],idx[j+2]]=[idx[j+2],idx[j]];
      lining.computeVertexNormals();
      k.mesh(lining,0,1.917,0,.985,1,.985,0x997758,'paint',0,0,pi/2);
      canvas.dispose();lining.dispose();
      for(const a of sides)k.box(0,1.616,.823*a,3.087,.643,.047,0xe6cda4);
      for(let j=0;j<5;j++){
        const x=-1.522+.761*j;
        const arc=i=>[x,1.917+Math.sin(i*pi/12)*.863,Math.cos(i*pi/12)*.863];
        for(let i=0;i<12;i++)k.pipe(arc(i),arc(i+1),.024,bark,'paint',5);
        for(const a of sides)k.box(x,1.612,.86*a,.059,.617,.066,oak);
      }
      for(const a of sides){
        k.box(a*1.439,1.573,0,.091,.529,1.581,oak,'wood');
        k.box(a*1.548,1.307,0,.09,.073,1.615,bark);
      }
    });
  }
  function well(k){
    k.at(10,0,0,0,()=>{
      k.cyl(0,.393,0,1.135,.784,0x9c8566,'stone',12);
      k.cyl(0,.791,0,.913,.032,0x3b737b,'paint',18);
      for(let i=0;i<12;i++)k.at(0,0,0,pi*i/6,()=>{
        k.box(0,.793,1.019,.526,.143,.294,i%3?0xc8a785:0xb89877,'stone');
      });
      k.roof(0,2.525,0,2.971,2.169,.737,rust,'wood',0,bark);
      k.pipe([-1.221,2.137,0],[1.229,2.137,0],.09,oak,'wood');
      for(let i=-4;i<=4;i++)k.pipe([i*.061,2.137,0],[i*.061+.05,2.137,0],.124,rope,'paint',11);
      k.cyl(0,1.944,.095,.022,.441,rope,'paint',6);
      k.cyl(0,1.362,.095,.151,.331,oak,'wood',12,.203);
      k.mesh(ring,0,1.574,.094,.205,.23,.231,iron);
      for(const y of [1.264,1.475])k.cyl(0,y,.095,.203,.039,iron);
      k.box(1.194,1.986,0,.077,.357,.108,iron);
      k.pipe([1.178,1.814,0],[1.484,1.814,0],.061,bark);
    });
  }
  function porches(k){
    for(const [x1,x2,s,top,hue,deck] of [
      [-24,-10,-1,8.5,red,3.05],[-6,4,-1,6.4,sage,3.1],[8,17,-1,5.9,blue,3],
      [21,33,-1,6.4,sage,3.1],[-24,-12,1,8.3,blue,3.1]
    ]){
      const width=x2-x1;
      k.at((x1+x2)*.5,0,s*9,s===1?pi:0,()=>{
        k.box(0,top+.251,.263,width+.397,.082,.522,hue);
        k.box(0,top+.389,.234,width+.761,.224,.693,bark,'wood');
        for(const a of sides){
          k.box((width*.5-.218)*a,top-.84,.296,.237,1.967,.157,ivory);
          k.box((width*.5-.218)*a,top+.557,.25,.396,.297,.41,hue);
          k.mesh(oval,(width*.5-.229)*a,top+.831,.25,.146,.178,.144,brass);
          k.box((width*.5-.307)*a,deck-.116,1.098,.132,.152,2.13,bark);
        }
        for(let j=0;j<Math.floor(width/.533);j++)
          k.box(-width/2+.314+j*.535,top+.111,.564,.172,.18,.164,hue);
        k.box(0,deck+.071,2.161,width+.131,.257,.141,bark,'wood');
        k.box(0,deck-.053,2.176,width+.236,.052,.136,bone);
        for(let i=0;i<width/1.055;i++)
          k.box(-width*.5+.122+i*1.033,deck-.074,1.149,.134,.151,2.323,oak,'wood');
        if(top<7)for(let j=0;j<2;j++){
          const u=(j-.5)*width*.6;
          k.at(u,0,0,0,()=>{
            k.plate(0,3.883,.118,1.027,.493,.186,hue,'wood');
            k.vent(0,3.882,.256,.956,.383,0,4);
          });
        }
      });
    }
    for(const [x,y,z,w,h,d,c] of k.def.boxes){
      if(!(c===bark||c===0x5a3a24||c===0xf0dfbd)||w>.239||d>.283||Math.abs(z)>7.3||Math.abs(z)<6.81||h<2.63)continue;
      for(const a of sides)k.beam([x,y+h-.647,z],[x+a*.65,y+h-.111,z],.106,oak,'wood');
      k.box(x,y+h-.209,z,.264,.114,.266,bone);
      k.box(x,y+.279,z,.256,.537,.261,bark,'wood');
      k.box(x,y+.555,z,.276,.064,.277,iron);
    }
    for(let i=0;i<17;i++){
      const x=-23.78+.93*i;
      k.box(x,3.762,-6.992,.061,.937,.061,ivory);
    }
    k.box(-15.687,4.326,-6.992,16.574,.079,.182,oak);
    const telegraph=[-24.6,-8,5.6,19.4,35.4];
    for(const [i,x] of telegraph.entries()){
      k.box(x,.496,6.5,.318,.991,.31,bark,'wood');
      for(const z of [6,7]){
        k.cyl(x,5.821,z,.087,.217,0x688579,'paint',8);
        k.cyl(x,5.852,z,.121,.047,0x9abab0,'paint',10);
        if(i)k.cable([telegraph[i-1],5.881,z],[x,5.881,z],.566,.022,ink,'paint',12);
      }
    }
  }
  function bounty(ctx,n){
    const label=['THE   BANDIT','OLD  BOOTS','ONE  EYED  JOE','EL   POLLO'][n];
    const r=LM.rng(n+971);
    ctx.scale(4,1);
    ctx.fillStyle=['#edcb8b','#ecd7a6','#d5ac6e','#efcc93'][n];
    ctx.fillRect(0,0,128,128);
    ctx.fillStyle='#4d2d22';ctx.strokeStyle='#573221';ctx.lineWidth=2;
    ctx.strokeRect(6,4,116,120);
    ctx.textAlign='center';
    ctx.font='bold 24px Georgia';ctx.fillText('WANTED',64,26,105);
    ctx.fillRect(12,30,104,2);
    ctx.save();ctx.translate(64,62);
    ctx.beginPath();ctx.ellipse(0,1,22,21,0,0,tau);ctx.fill();
    if(n===3){
      for(const x of [-13,-3,7]){ctx.beginPath();ctx.arc(x,-19,8,0,tau);ctx.fill();}
      ctx.fillStyle='#d4984f';
      ctx.beginPath();ctx.moveTo(6,-1);ctx.lineTo(31,3);ctx.lineTo(9,9);ctx.fill();
    }else{
      ctx.fillRect(-34,-16,68,5);ctx.fillRect(-18,-25,36,11);
      ctx.beginPath();ctx.ellipse(0,23,29,8,0,0,tau);ctx.fill();
      ctx.fillStyle=['#9f3826','#352537','#9b6129'][n];ctx.fillRect(-20,6,40,9);
    }
    ctx.fillStyle='#e6c48e';
    for(const a of sides)if(a===1||n!==2)ctx.fillRect(7*a-2,-6,5,5);
    ctx.restore();
    ctx.fillStyle='#512f23';ctx.font='bold 12px Arial';ctx.fillText(label,64,105,98);
    ctx.font='bold 14px Georgia';ctx.fillText('$ '+[375,80,500,12][n]+' REWARD',64,119,94);
    for(let j=0;j<90;j++){
      ctx.fillStyle=j%2?'rgba(255,250,212,.19)':'rgba(69,32,18,.13)';
      ctx.fillRect(r()*128,r()*128,r()*4,1.1);
    }
  }
  function town(k){
    k.at(10.48,0,-8.87,0,()=>{
      k.box(0,1.736,.017,3.891,1.681,.172,bark,'wood');
      k.box(0,2.591,.191,4.033,.135,.564,oak,'wood');
      for(let i=0;i<4;i++){
        const u=-1.272+i*.853;
        k.print(u,1.735,.121,.789,1.167,'reward'+i,c=>bounty(c,i),0,0,false,(i%2?1:-1)*.049);
        k.mesh(oval,u,2.238,.13,.026,.026,.018,iron);
      }
      k.lamp(0,2.537,.307,1.073,0,warm,.678,1.45);
    });
    k.at(-4.45,0,-18.593,0,()=>{
      k.plate(0,1.417,.064,2.119,2.281,.18,iron,'works');
      k.plate(0,1.417,.161,1.891,2.114,.133,steel,'alloy');
      k.mesh(ring,0,1.41,.261,.721,.721,.941,brass);
      for(let j=0;j<16;j++){
        const a=j*pi/8;
        k.mesh(oval,.798*Math.sin(a),1.41+.798*Math.cos(a),.253,.043,.043,.034,iron);
        if(!(j%4))k.beam([0,1.41,.369],[.432*Math.sin(a),1.41+.432*Math.cos(a),.369],.06,brass);
      }
      k.mesh(ring,0,1.41,.369,.428,.428,.733,iron);
      k.pipe([0,1.41,.221],[0,1.41,.443],.121,brass);
      for(const y of [.684,1.924])k.cyl(-.927,y,.209,.101,.34,brass);
    });
    k.board(-2.933,2.797,-15.294,3.443,.359,'COUNTY   TRUST',0,sage,ivory);
    k.clock(2.7,2.04,-15.167,.373,0,iron,ivory,4);
    k.at(-23.683,0,-15.378,pi/2,()=>{
      for(let i=0;i<2;i++){
        const y=1.629+i*.666;
        k.box(0,y,.062,6.778,.107,.348,bark,'wood');
        for(let j=0;j<16;j++){
          const u=-3.041+.403*j,c=[sage,0xb36b28,red,blue][(i+j*3)%4];
          k.cyl(u,y+.227,.106,.098,.32,c,'paint',9);
          k.cyl(u,y+.414,.106,.102,.083,c,'paint',9,.041);
          k.cyl(u,y+.493,.106,.036,.097,c,'paint',8);
          k.cyl(u,y+.244,.106,.102,.127,ivory,'paint',9);
        }
      }
      k.board(0,2.984,.184,4.273,.446,'THE   TUMBLEWEED',0,red,ivory);
      k.box(0,.591,2.019,7.508,.067,.09,brass);
      for(let j=0;j<7;j++)k.box(-3.59+j*1.181,.568,1.892,.061,.074,.282,iron);
    });
    for(const [x,z] of [[-15.6,-14.4],[-19,-16.4],[-12.4,-17]]){
      for(let j=0;j<3;j++){
        const u=x-.158+j*.13;
        k.box(u,.931+j*.009,z,.147,.013,.213,ivory,'paint',0,.26-.25*j);
        k.box(u,.941+j*.009,z,.052,.008,.052,j===1?red:ink,'paint',0,.77);
        k.cyl(x+.327,.969,z+.194,.051,.106,brass,'paint',9);
      }
      k.cyl(x,2.966,z,.017,.79,iron);
      k.cyl(x,2.536,z,.451,.258,sage,'paint',14,.101);
      k.cyl(x,2.39,z,.416,.048,warm,'lit',14);
      k.spill(x,1.692,z,0xffa23c,.876,2.573,2.391,2.572);
    }
    k.at(-19.21,0,16.081,pi,()=>{
      for(let i=-2;i<=2;i++){
        k.box(i*.807,.651,.039,.722,.811,.057,oak,'wood');
        k.box(i*.807,.674,.079,.636,.719,.034,bark,'wood');
      }
      k.board(0,.821,.131,2.81,.339,'ROOMS   •   50¢',0,blue,bone);
      k.cyl(.284,1.279,.216,.137,.081,ink);
      k.mesh(oval,.284,1.353,.216,.115,.112,.115,brass);
      k.cyl(.284,1.483,.216,.047,.058,brass);
    });
    k.at(-19.238,0,19.667,pi,()=>{
      k.box(0,1.984,.02,4.86,1.623,.147,oak,'wood');
      for(let j=0;j<15;j++){
        const u=(j%5-2)*.893,y=1.517+Math.floor(j/5)*.482;
        k.box(u,y,.109,.794,.389,.044,bark);
        k.mesh(ring,u,y+.024,.155,.063,.069,.088,brass);
        k.box(u,y-.067,.155,.028,.108,.041,brass);
        k.sign(u+.21,y,.147,.219,.164,String(j+1),ivory,iron,0,false);
      }
    });
    k.board(26.3,.738,-15.281,4.181,.528,'FLOUR    •    SEED    •    SUGAR',0,sage,ivory);
    for(let j=0;j<5;j++){
      const x=25.28+.731*j;
      k.cyl(x,1.312,-15.672,.194,.399,0xe0b77c,'paint',10,.241);
      k.cyl(x,1.565,-15.672,.239,.133,0xdfb687,'paint',10,.071);
      k.cyl(x,1.627,-15.672,.092,.055,bark);
    }
  }
  function chapel(k) {
    k.at(29,0,10.6,pi,()=>{
      k.box(0,6.241,0,3.182,2.076,3.177,ivory,'wood');
      k.box(0,7.25,0,3.46,.159,3.46,bark);
      k.box(0,9.851,0,3.713,.278,3.713,ivory);
      k.box(0,10.041,0,3.78,.137,3.78,blue);
      for(let j=0;j<4;j++)k.at(0,0,0,j*pi/2,()=>{
        k.box(1.378,8.55,1.378,.447,2.467,.448,ivory,'wood');
        k.box(1.38,8.546,1.614,.156,2.262,.082,bone);
        k.beam([-1.195,9.143,1.348],[-.57,9.784,1.348],.187,ivory);
        k.beam([1.195,9.143,1.348],[.57,9.784,1.348],.187,ivory);
        k.box(0,7.674,1.396,2.741,.177,.236,oak);
        k.vent(0,6.355,1.617,1.378,.994,0,7);
      });
      k.cyl(0,8.837,0,.739,1.216,brass,'paint',18,.347);
      k.cyl(0,8.236,0,.824,.168,0xbf763a,'paint',18);
      k.mesh(oval,0,8.061,0,.186,.275,.185,ink);
      k.box(0,9.6,0,.113,.657,.113,iron);
      k.cyl(0,11.826,0,2.733,3.541,0x504346,'wood',4,.123);
      k.box(0,14.361,0,.138,1.678,.138,ivory);
      k.box(0,14.552,0,.826,.134,.137,ivory);
      for(const a of sides) {
        k.window(3.046*a,2.431,1.624,1.126,2.468,0,'lit',bark,2);
        k.box(3.046*a,1.103,1.721,1.47,.134,.34,blue);
        k.plate(3.046*a,3.829,1.702,1.433,.214,.211,bark);
        k.lantern(1.663*a,2.182,1.717,0,warm,bark);
        k.beam([0,4.346,1.871],[a*2.162,3.323,1.871],.093,blue);
        k.box(1.747*a,1.609,1.877,.146,3.142,.117,blue);
      }
      k.clock(0,4.332,1.911,.878,0,bark,ivory,5);
    });
    k.at(29,0,21.646,pi,()=>{
      for(let i=0;i<5;i++){
        const x=(i-2)*1.23;
        k.box(x,2.88,.049,1.209,2.945,.117,bark);
        for(let j=0;j<5;j++) {
          k.box(x,1.791+j*.537,.121,1.069,.489,.049,[0xe99342,0x307da3,0xd85848,0xf5c162][(j+i)%4],'lit');
          k.box(x,1.791+j*.537,.167,.296,.296,.027,j%2?bone:sage,'paint',0,0,pi/4);
        }
        k.spill(x,2.218,.373,0xffb854,.616,2.441,3.033,3.77);
      }
      k.box(0,4.377,.139,6.477,.198,.316,oak,'wood');
      k.box(0,1.399,.139,6.477,.181,.266,oak,'wood');
    });
    for(let j=0;j<6;j++){
      const x=25+(j%3)*2.2,z=-26.6+Math.floor(j/3)*2.6;
      k.plate(x,.539,z,.712,1.071,.178,0xab9989,'stone',.199);
      k.box(x,.092,z,.828,.159,.39,0x887968,'stone');
      k.sign(x,.453,z+.105,.521,.164,'18'+(56+j*4),null,iron,0,false);
      k.mesh(ring,x,.821,z+.113,.118,.118,.148,bark);
      Art.tuft(k,x+.471,.016,z+.173,.474,0xe0c387);
    }
  }
  function smith(k){
    k.at(-6.2,0,18.398,pi,()=>{
      k.cyl(0,1.053,.01,.871,.104,0xe55518,'lit',12);
      for(let j=0;j<26;j++){
        const x=k.r()*1.558-.776,z=k.r()*1.262-.61;
        k.mesh(oval,x,1.089+k.r()*.128,z,.143,.138,.151,j%2?iron:0xff9134,j%2?'paint':'lit');
      }
      for(let j=0;j<9;j++)k.mesh(oval,.527*Math.sin(j*2),1.365,k.r()*.478-.199,.138,.209+k.r()*.246,.137,j%2?0xffce54:0xff8025,'lit',.17,0,.365*Math.cos(j));
      for(const s of sides)k.box(s*1.087,1.776,-.343,.218,1.566,1.44,iron,'works');
      k.box(0,2.47,.331,2.445,.305,.279,iron,'works');
      k.box(0,2.346,.348,2.371,.036,.268,0xff732a,'lit');
      k.spill(0,1.629,.767,0xff6f18,2.285,4.84,3.56,4.38);
      k.halo(0,1.311,.258,0xff6218,2.411,.969);
    });
    k.at(-3,0,15.8,0,()=>{
      k.plate(0,.661,0,.79,.14,.534,iron,'works');
      k.box(0,.812,0,.497,.275,.319,iron);
      k.plate(-.069,.976,0,.912,.194,.492,iron,'alloy');
      k.pipe([.323,.964,0],[.706,.992,0],.132,steel,'paint',10,.034);
      k.pipe([-.212,1.091,.016],[.088,1.107,.207],.031,oak,'wood');
      k.box(-.241,1.119,.025,.104,.121,.282,iron,'alloy',0,.858);
    });
    k.at(-3,0,19.632,pi,()=>{
      k.box(0,2.093,.012,2.844,1.287,.091,bark,'wood');
      for(let j=0;j<4;j++){
        const x=-.98+j*.624;
        k.box(x,2.069,.104,.069,.878,.074,oak);
        k.plate(x,2.396,.118,.391,.147,.161,steel,'alloy');
        k.box(x,2.78,.073,.091,.452,.108,iron);
      }
    });
    k.board(-3,3.073,19.635,2.656,.527,'IRONWORKS',pi,iron,bone);
    for(let j=0;j<4;j++){
      const x=-4.25+j*.71;
      k.mesh(ring,x,2.261,19.351,.194,.227,.266,iron);
      k.box(x,2.556,19.38,.051,.183,.091,brass);
    }
  }
  function outskirts(k){
    for(const [x,z,col,s] of horses)Art.horse(k,x,.011,z,s<0?pi:0,.982,col,s<0?red:sage);
    for(const w of wagons)wagon(k,...w);
    for(const [x,z] of [[6,-6.4],[-12.4,6.4],[-11,28.6]]){
      k.box(x,.566,z,1.599,.026,.411,0x57818f);
      for(const s of sides){
        k.box(x,.542,z+s*.279,1.865,.072,.077,bark);
        k.box(x+.792*s,.311,z,.074,.587,.649,iron);
      }
    }
    for(const x of [-20,-15.5])k.at(x,0,-22.276,0,()=>{
      k.box(0,1.038,.049,.853,1.935,.069,bark,'wood');
      k.vent(0,1.623,.105,.516,.276,0,4);
      for(const y of [.438,1.318])k.box(-.358,y,.101,.213,.098,.078,iron);
      k.box(.263,1.03,.115,.171,.061,.091,brass);
      k.box(0,2.154,.034,1.346,.121,.117,bone);
    });
    for(const a of sides)k.at(12.5+3.805*a,0,9.978,pi,()=>{
      k.window(0,2.659,0,2.613,1.923,0,'night',bone,3);
      for(let j=-2;j<=2;j++)k.box(.502*j,2.651,.147,.115,1.963,.058,oak,'wood');
      k.box(0,1.608,.085,2.946,.151,.273,bark);
      k.mesh(ring,0,3.963,.144,.276,.276,.376,brass);
    });
    // A broken opening in the ridge frames, but never obstructs, the portal.
    for(const s of sides) {
      for(let j=0;j<7;j++)Art.rock(k,15+s*(2.3+1.36*j),-.063,-33.514-k.r()*2,2.021,4.15+k.r()*3.71,2.58,0xa5563c);
      k.box(15+1.541*s,1.578,-30.046,.331,3.233,.429,bark,'wood');
      k.beam([15+1.574*s,2.032,-29.861],[15+.47*s,3.037,-29.861],.197,oak,'wood');
      k.lantern(15+1.528*s,2.29,-29.761,0,warm);
    }
    k.box(15,3.201,-30.111,4.099,.347,.578,bark,'wood');
    k.box(15,1.682,-30.294,3.235,3.397,.263,ink);
    k.board(15,3.368,-29.712,2.851,.482,'MINE   Nº 4',0,oak,ivory);
  }
  Art.worlds.gwwest={
    streets:true,sky:['canyon',0x4183ad,0xeab078,.126,2,1.271,.389,1.039],
    light:{hemi:[0xffedc9,0xa79993,.876],sun:[0xffe6b2,.942,[16,25,-9]],fog:[0xe8be93,29,97]},
    build(k,w,root){
      Art.streets(k);landscape(k,root);railway(k);porches(k);
      outskirts(k);town(k);well(k);chapel(k);smith(k);
    }
  };
})();
