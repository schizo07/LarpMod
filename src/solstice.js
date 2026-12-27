// Mistletoe Village. Keep the storm, falling snow and interactive blue and
// purple drift rings in the snow client. Everything here belongs to the map.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,tau=pi*2,sides=[-1,1];
  const ink=0x202534,iron=0x334054,navy=0x183959,red=0xb12436,wine=0x802734,teal=0x246761;
  const pine=0x22563d,brass=0xbc8541,amber=0xffbb44,warm=0xffcd77,bone=0xffe7b9;
  const white=0xeaf7ff,snow=0xd5e6f9,ice=0x95beda,oak=0x895532,dark=0x553327;
  const bulb=[0xff5442,0xffdf78,0x7ce5ff,0xff78ae],orb=new T.SphereGeometry(1,9,6);
  const jewel=new T.IcosahedronGeometry(1,0),ring=new T.TorusGeometry(1,.127,5,14);
  // Hulls for shallow snow caps and distant ornaments don't need the
  // additional latitude rings used for the toys on the market counters.
  const cap=new T.SphereGeometry(1,7,4);
  const names=['CEDAR HOUSE','BLUE FINCH','HONEY BELL','RED ROBIN','NORTH STAR','PINE CONE','SILVER FOX','HOLLY INN','MOONRISE'];
  const stalls=[[33.5,-14,wine,'HOT COCOA'],[33.5,-9.5,teal,'LITTLE TOYS'],[39.5,-14,navy,'MITTENS'],[39.5,-9.5,red,'GINGERBREAD']];
  const star=(()=>{
    const path=new T.Shape();
    for(let j=0;j<10;j++){
      const a=pi*j/5,r=j%2?.427:1;
      path[j?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
    }
    path.closePath();
    return new T.ExtrudeGeometry(path,{depth:.15,bevelSegments:1,bevelSize:.035,bevelThickness:.04}).translate(0,0,-.075);
  })();
  Art.surfaces.push((name,def,b)=>{
    if(name!=='village')return;
    const [x,y,z,w,h,d,c,f,t]=b;
    if(Math.abs(x)<=4.6&&Math.abs(z)<=4.6&&f===1&&y>4)return null;
    if(c===0x8fc4e4||c===0xa9d6ef)return null;
    if(c===0xd3e0eb)return [0xc1d8f5,'snow'];
    if((c===0xe8f1f8||c===0xf1f7fc)&&y>=3.1&&w>6.5)return null;
    if(t==='snow'&&Math.max(Math.abs(x),Math.abs(z))>48)return null;
    if(c===0x6b4630||c===0x7a5238||x===-35&&y===1.35)return null;
    if(c===0xffe2a0||Math.abs(x)===7&&Math.abs(z)===7&&y>=3)return null;
    if(y===2.42&&c===0xf1f7fc)return null;
  });
  function bough(k,x,y,z,length,a) {
    for(let j=0;j<3;j++){
      const v=a+(j-1)*.66;
      Art.spray(k,1,x+.19*length*Math.sin(v),y,z+.19*length*Math.cos(v),length*1.24,length,v,-1.148,0xb3e0ce,.187*(j-1));
    }
  }
  function garland(k,x1,y,z,x2,sag,n,palette=bulb) {
    k.cable([x1,y,z],[x2,y,z],sag,.016,ink,'paint',n);
    for(let j=1;j<n;j++){
      const t=j/n,u=x1+t*(x2-x1),h=y-4*sag*t*(1-t),col=palette[(j+1)%palette.length];
      if(k.high)k.box(u,h-.029,z,.042,.068,.042,iron);
      k.mesh(jewel,u,h-.121,z,.077,.109,.077,col,'lit');
      if(j%3===0)k.halo(u,h-.121,z+.073,col,.673,.571);
    }
  }
  function fir(k){
    // The base and trunk stay unobstructed up to the original lower boughs.
    k.at(0,.323,0,0,()=>{
      for(let j=0;j<8;j++){
        const r=4.421-j*.467,y=4.21+j*1.193,n=19-j;
        k.cyl(0,y+1.139,0,r*.828,2.271,j%2?0x144b43:0x1a4535,'paint',15,r*.391);
        for(let i=0;i<n;i++){
          const a=i*tau/n+.522*j,rr=r*(.831+.154*k.r()),h=y+k.r()*.25;
          const pos=(d,v=0)=>[Math.sin(a)*d,h+v,Math.cos(a)*d];
          k.pipe(pos(.141,1.078),pos(rr,-.154),.099,0x52372e,'wood',6,.042);
          bough(k,...pos(rr*.77,.261),1.423-j*.065,a);
          if((i+j)%3!==0){
            k.mesh(cap,...pos(rr*.743,.637),.731-j*.046,.193,1.153-j*.097,0xb6d0e4,'snow',.279,a,.035);
          }
          if(i%2) {
            const c=bulb[(j*3+i)%4];
            k.cyl(...pos(rr,.045),.026,.299,brass,'paint',6);
            k.mesh(cap,...pos(rr,-.207),.151,.179,.15,c);
            k.mesh(jewel,...pos(rr+.088,-.182),.081,.079,.081,c,'lit');
          }
        }
      }
      // Seen from the presents, the underside needs real branching instead
      // of the flat base of a cone. Keep the lowest tips above eye level.
      for(let i=0;i<17;i++){
        k.at(0,0,0,i*tau/17,()=>{
          const r=3.47+.63*k.r();
          k.pipe([0,4.056,.371],[.037,3.766,r],.147,dark,'wood',7,.027);
          for(let j=0;j<4;j++){
            const d=.717+j*.697;
            for(const a of sides){
              k.pipe([0,4.063-d*.064,d],[a*.45,3.824,d+.496],.047,pine,'paint',5,.018);
              Art.spray(k,1,.251*a,3.911,d+.358,.799,1.464,a*.515,-1.481,0x89ac9e);
            }
          }
          k.mesh(jewel,.081,3.653,r,.097,.153,.095,bulb[i%4],'lit');
          k.halo(.081,3.561,r,bulb[i%4],.886,.629);
        });
      }
      const point=t=>{
        const a=5.561*t*tau,r=4.242-t*3.542;
        return [r*Math.sin(a),4.185+9.374*t+.16*Math.sin(5*a),r*Math.cos(a)];
      };
      for(let j=0;j<153;j++){
        const p=point(j/153),q=point((j+1)/153);
        k.pipe(p,q,.021,brass,'paint',5);
        k.mesh(jewel,...p,.088,.092,.085,bulb[j%4],'lit');
        if(!(j%3))k.halo(...p,bulb[j%4],1.172,.813);
      }
      k.cyl(0,13.442,0,.064,1.237,brass);
      for(const a of [0,pi/2])k.mesh(star,0,14.62,0,1.113,1.113,1.129,0xffce58,'lit',0,a);
      k.halo(0,14.665,0,0xffbf56,5.79,.88);
      for(let i=0;i<4;i++)k.at(0,0,0,i*pi/2,()=>{
        k.box(0,-.154,2.99,5.989,.23,.106,navy);
        k.box(0,-.041,3.04,6.011,.038,.065,amber,'lit');
        k.cyl(2.851,0,2.845,.179,.736,brass);
        k.mesh(orb,2.851,.441,2.845,.154,.146,.153,warm,'lit');
        k.halo(2.851,.479,2.845,warm,1.469,.752);
        k.spill(0,1.143,2.676,bulb[i],.848,4.19,4.684,3.69);
      });
    });
    for(const x of [-7,7])for(const z of [-7,7]){
      k.cyl(x,.371,z,.214,.729,navy,'paint',8,.129);
      k.cyl(x,2.887,z,.116,.31,brass);
      k.cyl(x,3.022,z,.273,.107,ink,'paint',8);
      k.cyl(x,3.286,z,.189,.463,warm,'lit',8,.23);
      k.cyl(x,3.595,z,.382,.239,navy,'paint',8,.124);
      k.cyl(x,3.692,z,.337,.188,white,'snow',8,.071);
      for(let i=0;i<4;i++)k.at(x,0,z,i*pi/2,()=>{
        k.beam([.111,3.039,.154],[.179,3.573,.192],.037,ink);
      });
      k.halo(x,3.254,z,warm,2.751,.978);
      k.spill(x,1.663,z,0xffb04d,1.121,4.963,4.819,4.96);
      k.at(x,2.562,z,x<0?pi/2:-pi/2,()=>{
        k.box(.469,0,0,1.269,.069,.074,brass);
        k.box(.563,-.655,0,.846,1.206,.056,Math.sign(x*z)===1?teal:wine,'carpet');
        for(const a of sides)k.mesh(star,.562,-.613,.053*a,.304,.304,.207,bone,'lit');
      });
    }
  }
  // The sill and lintel fit the physical aperture. No panes or crosspieces.
  function cabin(k,box,i){
    const [cx,,cz,rw,,rd]=box,w=rw-.9,d=rd-.9;
    const trim=[bone,0xb4e2d8,0x244a36,0xefc884,0xb6cbda][i%5];
    const primary=[red,teal,0xd68b35,wine,navy][i%5];
    k.at(cx,0,cz,0,()=>{
      k.roof(0,3.171,0,rd+.164,rw+.136,2.159,0xd5e4f6,'snow',pi/2,dark);
      k.box(0,5.317,0,rw+.356,.237,.303,snow,'snow');
      k.box(w*.5-1.19,5.671,1.3,1.057,.129,1.073,ink);
      k.box(w*.5-1.195,6.092,1.3,.528,.109,.541,iron);
      for(const s of sides){
        k.at(0,0,s*d*.5,s<0?pi:0,()=>{
          for(let j=0;j<8;j++){
            const u=j*.334+.165;
            for(const a of sides){
              k.box((w*.25+.5)*a,u,.021,w*.5-1,.035,.053,dark);
              k.pipe([(w*.49)*a,u,-.012],[(w*.49)*a,u,.139],.131,oak,'wood',8);
            }
          }
          k.box(0,2.842,.107,w+.31,.179,.317,dark,'wood');
          k.box(0,2.883,.259,w+.31,.059,.068,trim);
          for(const a of sides) {
            k.box((w/2-.105)*a,1.454,.048,.192,2.9,.169,trim,'wood');
            k.box(.993*a,1.191,.073,.157,2.39,.148,dark,'wood');
            k.box(1.063*a,1.191,.118,.047,2.393,.129,trim);
            k.box(1.009*a,.185,.113,.203,.368,.248,iron);
            const u=a*w*.337;
            k.window(u,1.615,.064,1.388,1.347,0,'lit',trim,2);
            k.box(u,.874,.188,1.612,.114,.396,trim,'wood');
            k.mesh(cap,u,.979,.24,.771,.089,.159,white,'snow');
            for(const b of sides){
              k.box(u+.903*b,1.604,.097,.287,1.411,.139,primary,'wood');
              k.detail(()=>{
                for(let j=0;j<6;j++)k.box(u+.901*b,1.173+j*.173,.181,.264,.057,.06,dark,'paint',-.276);
              });
            }
            k.spill(u,.778,.677,0xffaa3f,.705,2.863,2.657,2.717);
            k.beam([a*(w*.5-.112),2.347,.119],[a*(w*.5-.683),2.867,.196],.128,dark,'wood');
          }
          k.board(0,2.638,.141,2.183,.298,names[i],0,primary,bone,true);
          garland(k,-w*.52,3.251,.55,w*.52,.298,17,i%2?[warm,0xff5b4f]:bulb);
          k.detail(()=>{
            for(let j=0;j<14;j++){
              const h=.109+.31*k.r();
              k.cyl((j-6.5)*rw/14,3.138-h*.5,.464,.006,h,0xa7d7f6,'paint',5,.047);
            }
          });
          k.spill(0,1.515,.03,warm,.419,2.591,2.977,2.958);
          for(const a of sides) {
            const u=a*w*.329;
            if(a*s===1){
              k.bulletin(u,1.728,-.344,1.778,1.222,pi,i%2?'WINTER WALK':'FROST FAIR',i);
              continue;
            }
            k.box(u,1.712,-.279,1.561,1.556,.103,dark,'wood');
            k.travelPrint(u,1.721,-.338,1.366,[14,15,9,13][(i+(s>0?1:0)+(a>0?1:0))%4],pi);
            k.box(a*(w*.25+.49),.316,-.312,w*.5-.967,.473,.073,dark,'wood');
          }
        });
        k.at(s*w*.5,0,0,s*pi/2,()=>{
          for(const a of sides){
            k.box(1.165*a,1.527,.037,.116,1.349,.179,trim);
            k.box(1.165*a,1.521,-.253,.115,1.293,.13,trim);
            k.box(1.539*a,1.52,.074,.567,1.319,.114,primary,'wood');
            k.beam([1.306*a,.948,.166],[1.76*a,2.093,.166],.065,trim);
          }
          k.box(0,.867,.035,2.665,.143,.391,oak,'wood');
          k.box(0,2.151,.045,2.611,.159,.263,trim);
          k.box(0,2.192,-.249,2.444,.18,.161,trim);
          k.box(0,.858,-.244,2.442,.139,.147,oak);
          k.box(0,3.174,.507,d+.901,.121,.183,trim);
          k.mesh(ring,0,3.995,.591,.417,.417,.461,brass);
          k.mesh(star,0,3.995,.631,.317,.317,.152,warm,'lit');
          k.halo(0,4.033,.72,warm,1.324,.475);
        });
      }
      for(let j=-1;j<=1;j++){
        k.box(0,2.827,j*d*.332,w-.52,.147,.152,dark,'wood');
        for(const a of sides)k.beam([(w*.5-.268)*a,2.137,j*d*.332],[(w*.5-.901)*a,2.832,j*d*.332],.094,dark,'wood');
      }
      k.cyl(0,2.748,0,.026,.304,ink);
      k.cyl(0,2.591,0,.298,.195,brass,'paint',12,.145);
      k.cyl(0,2.453,0,.21,.116,warm,'lit',12);
      k.halo(0,2.379,0,warm,1.419,.559);
      k.spill(0,1.773,0,0xffc267,1.106,5.579,3.9,5.577);
      k.sunPatch(0,.058,0,1.787,2.37,0,0xffb151,2);
    });
  }
  function market(k){
    for(const [j,[x,z,col,title]] of stalls.entries())k.at(x,0,z,0,()=>{
      k.box(0,.986,0,2.755,.111,.988,oak,'wood');
      k.box(0,1.016,0,2.686,.071,.961,dark);
      k.box(0,2.46,0,3.246,.129,2.09,snow,'snow');
      for(const a of sides){
        k.at(0,0,.459*a,a<0?pi:0,()=>{
          k.box(0,.541,.02,2.582,.761,.073,col,'wood');
          k.board(0,.571,.086,2.223,.391,title,0,col,bone,true);
          k.box(0,.108,.036,2.721,.162,.112,ink);
          k.box(0,.931,.049,2.727,.061,.071,amber);
          for(let i=-4;i<=4;i++)k.box(.352*i,2.298,.571,.35,.32,.069,i%2?col:bone);
          garland(k,-1.46,2.199,.636,1.46,.219,9,[warm]);
          k.lamp(0,2.229,-.248,.937,0,warm,.917,1.564);
          k.box(1.196,1.679,-.456,.164,1.314,.168,dark,'wood');
        });
      }
      for(let i=-2;i<=2;i++) {
        const u=i*.414;
        if(j===0){
          k.cyl(u,1.196,0,.142,.278,i%2?white:red);
          k.cyl(u,1.335,0,.137,.019,0x4a2421);
          for(let n=-1;n<=1;n++)k.mesh(jewel,u+.039*n,1.366,.043*Math.sin(n),.048,.046,.048,bone);
          k.mesh(ring,u+.142,1.207,.003,.084,.094,.12,white);
        }else if(j===1){
          k.cyl(u,1.176,0,.138,.233,bulb[(i+2)%4],'paint',9);
          k.mesh(orb,u,1.426,0,.156,.153,.154,0xf3ca95);
          k.cyl(u,1.616,0,.16,.163,navy);
          k.cyl(u,1.549,0,.171,.057,brass);
          for(const s of sides) k.mesh(jewel,u+s*.061,1.445,.141,.026,.026,.028,ink);
        }else if(j===2){
          for(let n=0;n<2;n++) {
            k.mesh(orb,u,1.129+n*.11,0,.183,.088,.217,n%2?teal:wine);
            k.mesh(orb,u+.076,1.14+n*.11,.131,.136,.05,.084,bone);
          }
        }else{
          k.box(u,1.214,0,.331,.317,.372,0x9c5128,'wood');
          for(const a of sides){
            k.box(u+a*.087,1.433,0,.252,.063,.433,bone,'paint',0,0,-a*.671);
            k.box(u,1.211,a*.194,.129,.224,.044,bulb[(i+2)%4]);
          }
        }
      }
      k.spill(0,1.458,0,warm,1.219,2.643,3.251,3.626);
    });
    // Rack of cut pine with end grain and two bands binding each load.
    for(const z of [4,7.5])k.at(-35,0,z,0,()=>{
      for(let i=0;i<3;i++){
        const d=1.781-i*.169,y=.22+i*.445;
        for(const a of sides){
          k.pipe([-d,y,a*.247],[d,y,a*.247],.232,i%2?oak:dark,'wood',12);
          for(const b of sides){
            k.pipe([d*b,y,.247*a],[(d+.017)*b,y,.247*a],.189,0xc48d56,'paint',12);
            k.detail(()=>k.mesh(ring,(d+.037)*b,y,.247*a,.121,.121,.108,oak,'paint',0,pi/2));
          }
        }
      }
      k.mesh(orb,0,1.379,0,1.61,.192,.514,white,'snow');
      for(const s of sides)k.box(1.182*s,.711,0,.092,1.397,1.052,iron);
    });
  }
  function ponds(k,root){
    // Reflected sky and thin fissures under the frost. The two skating
    // surfaces use their physical footprints, including the raised ice rim.
    const mat=new T.ShaderMaterial({
      uniforms:k.horizon,
      vertexShader:`
        varying vec3 world;
        varying vec2 vUv;
        void main(){
          vUv=uv;
          world=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:Art.skySample+`
        varying vec3 world;
        varying vec2 vUv;
        vec2 hash(vec2 p){
          return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*4375.171);
        }
        void main(){
          vec2 p=world.xz*.389;
          vec2 F=fract(p),I=floor(p);
          float d=8.,h=8.;
          for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
            vec2 a=vec2(float(i),float(j));
            vec2 v=a+.789*hash(I+a)-F;
            float r=dot(v,v);
            h=min(h,max(r,d));d=min(d,r);
          }
          vec3 ray=normalize(world-cameraPosition);
          vec3 sky=paintSky(vec3(ray.x,abs(ray.y),ray.z));
          float scratches=.49+.27*sin(p.x*19.+6.*p.y)+.16*sin(21.*p.y-12.*p.x);
          float frost=smoothstep(.369,.51,max(abs(vUv.x-.5),abs(vUv.y-.5))+.032*scratches);
          float crack=1.-smoothstep(.001,.007+fwidth(h-d),h-d);
          vec3 base=mix(vec3(.128,.297,.529),vec3(.52,.783,.868),.24+.28*scratches+.32*d);
          base=mix(base,sky,.12+.48*pow(1.+ray.y,3.));
          base+=vec3(.29,.38,.431)*crack*.69*(.37+.63*scratches);
          gl_FragColor=vec4(mix(base,vec3(.748,.839,.981),frost*.791),1.);
        }`});
    for(const [x,z,w,d] of [[9,-23.25,9,7.5],[-1.5,32.75,21,6.5]]){
      const g=new T.PlaneGeometry(w,d);
      const sheet=new T.Mesh(g,mat);sheet.name='Skating pond';sheet.position.set(x,.037,z);
      sheet.rotation.x=-pi/2;root.add(sheet);
      for(const s of sides)for(let j=0;j<14;j++){
        const h=.031+k.r()*.041;
        k.mesh(cap,x+w*((j+.5)/14-.5),.011,z+s*(d/2-.016),w/23,h,.119+k.r()*.214,snow,'snow');
      }
    }
  }
  function boundary(k){
    for(const b of k.def.boxes){
      const [x,y,z,w,h,d,c,f]=b;
      if(f||c!==0xf1f7fc||Math.max(Math.abs(x),Math.abs(z))<48)continue;
      k.at(x,0,z,w>d?0:pi/2,()=>{
        k.box(0,h*.466,0,4.021,h*.934,2.957,0xadc6df,'snow');
        k.mesh(cap,0,h*.834,0,3.014,.81,2.151,snow,'snow');
        k.mesh(cap,-.746,h*.534,0,2.515,h*.566,1.821,0xd5e6f8,'snow');
      });
    }
    k.backdrop(()=>{
      // Warm high windows break up the deep tree line beyond the banks.
      for(let j=0;j<24;j++){
        const a=j*pi/12,r=(58+k.r()*14)/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)));
        const h=6.2+k.r()*8.62,w=8.436+k.r()*5.07;
        k.at(r*Math.sin(a),0,r*Math.cos(a),a+pi,()=>{
          k.box(0,h*.5,0,w,h,9.511,[0x693c35,0x44596b,0x753c42,0x995839][j%4],'wood');
          k.roof(0,h,0,w+1.022,10.724,3.333,snow,'snow',0,dark);
          k.box(2.394,h+2.13,1.73,.914,4.26,.94,0x824138,'brick');
          k.box(2.397,h+4.344,1.732,1.242,.161,1.217,white);
          for(let i=0;i<2;i++){
            k.box(0,h-3.411*i-.34,4.804,w+.31,.293,.49,oak);
            for(let q=-1;q<=1;q++){
              // Beyond the banks, keep mullions in silhouette. The cottage
              // is too far from the playfield to cast a pool of light.
              const x=q*w*.291,y=h-3.414*i-1.96;
              k.box(x,y,4.772,1.766,2.003,.068,dark);
              k.box(x,y,4.827,1.613,1.823,.055,(i+j+q)%4?warm:navy,'lit');
              k.box(x,y,4.874,.092,1.838,.056,dark);
              k.box(x,y+.28,4.878,1.615,.08,.053,dark);
            }
          }
        });
      }
      for(const [x,z,h] of [[-21,-68,24],[63.91,23.4,19.31],[-64.58,5.728,20.321]]){
        k.at(x,0,z,Math.atan2(-x,-z),()=>{
          k.box(0,h*.5,0,6.127,h,6.127,0x915043,'brick');
          k.box(0,h,0,7.111,.621,7.111,snow,'snow');
          k.box(0,h-5.26,0,6.766,.561,6.766,oak);
          for(let j=0;j<4;j++)k.clock(3.101*Math.sin(j*pi/2),h-2.794,3.101*Math.cos(j*pi/2),1.926,j*pi/2,ink,warm,7);
          k.cyl(0,h+3.421,0,5.359,6.79,0x29586b,'paint',4,.084);
          k.mesh(star,0,h+7.338,0,.851,.851,.844,amber,'lit');
        });
      }
    });
  }
  function cover(k){
    for(const b of k.def.boxes){
      const [x,y,z,w,h,d,c]=b;
      if(c!==0xb9d6ea||y!==0)continue;
      const n=Math.max(w,d);
      k.at(x,0,z,w>d?0:pi/2,()=>{
        for(const a of sides) {
          const j=a*.357;
          k.box(0,.38,j,n-.018,.017,.012,0x7d9bb9);
          k.box(0,.765,j,n-.018,.017,.012,0x7d9bb9);
          for(let i=0;i<3;i++)for(let u=-n/2+.672+(i%2)*.386;u<n/2-.106;u+=.886)
            k.box(u,.196+i*.381,j,.019,.365,.015,0x7999bd);
          if(n>2.91){
            k.mesh(star,0,.638,j*1.028,.276,.276,.097,0x6783aa,'paint',0,a<0?pi:0);
            for(const s of sides)k.box(s*.586,.626,j*1.023,.477,.072,.023,0x839fbd);
          }
        }
        k.mesh(cap,0,1.292,0,n*.519,.08,.371,snow,'snow');
      });
    }
  }
  Art.worlds.village={
    sky:['solstice',0x22274d,0x647d9e,.219,2,1.351,.389,1.033],
    light:{hemi:[0xbbbde6,0x989ab9,.731],sun:[0xb3cff8,.6,[-14,16,10]],fog:[0x7884ae,45,150]},
    build(k,w,root){
      fir(k);market(k);ponds(k,root);boundary(k);cover(k);
      let i=0;
      for(const b of k.def.boxes)if(b[1]===2.9&&b[6]===0x5d4030&&b[3]>6.4)cabin(k,b,i++);
    }
  };
})();
