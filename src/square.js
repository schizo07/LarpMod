// Market Square • Sunday fair around the four brass fountain spouts.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,sides=[-1,1];
  const ink=0x282535,stone=0xd7c49c,cream=0xffecc8,pine=0x296661;
  const brass=0xd49443,oak=0x70432c,rose=0xc4433a,green=0x628238,blue=0x304d6b;
  const roofs=[0xa64832,0x635268,0x547172],bay=[pine,rose,blue,0xb76937,0x713e5c];
  const fruit=new T.IcosahedronGeometry(1,0);
  const awning=b=>b[1]===2.5&&b[4]===.12&&b[7]===1;
  Art.surfaces.push((name,def,b)=>{
    if(name!=='plaza')return;
    const [x,y,z,w,h,d,c,f]=b;
    if(c===0x4f8fb5||f&&(c===0x8a2c24||c===0xf2c14e||c===0x555555||c===0xfff1c2))return null;
    if(awning(b))return [oak,'wood'];
    if(c===0xc9bca6)return [0xcbbca4,'stone'];
    if(c===0xa89e8e)return [stone,'stone'];
    if(c===0x3a3330)return [pine,'works'];
    if(c===0xe0d6c4)return [0xe2cb9f,'stone'];
    if(h>7&&Math.abs(x)+Math.abs(z)>=40)return [c,'plaster'];
  });
  function fountain(k,root){
    // The original blue inset was entirely below the stone. Keep the walking
    // surface and put the rippling mosaic just inside its rim.
    const time={value:0};
    const water=new T.Mesh(new T.PlaneGeometry(8.185,8.185),new T.ShaderMaterial({
      uniforms:{time},vertexShader:`
      varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        varying vec2 p;uniform float time;
        void main(){
          vec2 a=abs(p);
          float r=length(vec2(max(a.x,a.y)-2.77,min(a.x,a.y)));
          float t=mod(time,4000.),v=sin(16.*r-6.*t);
          vec2 q=p+.035*vec2(sin(5.*p.x+2.*p.y+t),cos(6.*p.y-t))+.018*v;
          vec2 f=abs(fract(q*4.)-.5);
          float tile=smoothstep(.44,.5,max(f.x,f.y));
          float d=abs(sin(q.x*7.+cos(q.y*9.-t))+cos(q.y*7.+sin(q.x*8.+t)));
          float froth=(1.-smoothstep(.14,.39,r))*(.46+.32*v);
          float glow=.154*tile+.13*(.5+.5*sin(q.y*2.+q.x*2.))+.26*pow(max(0.,1.-d),6.)+
            .41*pow(.5+.5*v,8.)/(1.+2.*r)+froth;
          gl_FragColor=vec4(mix(vec3(.035,.407,.489),vec3(.82,.993,.935),glow),1.);
        }`
    }));
    water.position.y=.614;water.rotation.x=-pi/2;root.add(water);
    k.movers.push(t=>{time.value=t;});
    const stream=new T.CatmullRomCurve3(Array.from({length:14},(_,i)=>{
      const u=i/13;return new T.Vector3(0,1.922+.744*u-2.102*u*u,.999+1.771*u);
    }));
    const jet=new T.TubeGeometry(stream,22,.037,5,false);
    const spray=new T.ShaderMaterial({
      uniforms:{time},vertexShader:`
        varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        varying vec2 v;uniform float time;
        void main(){
          float s=.5+.5*sin(41.*v.x-11.*time+cos(6.28*v.y));
          gl_FragColor=vec4(mix(vec3(.23,.72,.86),vec3(.99,1.,.98),s*s),1.);
        }`
    });
    k.box(0,.188,0,9.08,.23,9.08,0x92786b,'stone');
    k.box(0,.797,0,1.929,.375,1.929,0xb4a385,'stone');
    k.box(0,1.033,0,1.731,.141,1.731,pine);
    k.box(0,2.314,0,2.156,.213,2.156,0xa08054,'stone');
    k.box(0,2.618,0,2.87,.108,2.87,pine);
    k.cyl(0,2.706,0,1.271,.049,brass,'paint',24);
    k.cyl(0,2.736,0,1.164,.042,pine,'paint',24);
    Art.floorRing(k,0,2.763,0,.913,.057,cream);
    for(let i=0;i<4;i++){
      const a=i*pi/2,o=new T.Mesh(jet,spray);o.rotation.y=a;root.add(o);
      k.at(0,0,0,a,()=>{
        k.box(0,.609,4.295,8.992,.044,.389,cream,'stone');
        k.box(0,.436,4.517,8.989,.158,.052,pine,'tile');
        k.box(0,.441,4.553,8.902,.047,.027,brass);
        k.plate(0,1.655,.718,1.079,.958,.085,pine,'paint',.187);
        k.pipe([0,1.821,.763],[0,1.821,.857],.357,brass,'paint',12,.301);
        k.pipe([0,1.838,.859],[0,1.838,.88],.267,ink);
        k.pipe([0,1.886,.875],[0,1.927,1.042],.121,brass);
        k.pipe([0,1.927,1.04],[0,1.927,1.055],.083,ink);
        for(const s of sides){
          k.box(.661*s,1.658,.716,.111,1.172,.086,brass);
          k.box(1.71*s,.644,4.287,2.683,.022,.052,brass);
        }
        for(let j=0;j<12;j++){
          const u=j*pi/6;
          k.mesh(fruit,.23*Math.cos(u),.657,2.771+.23*Math.sin(u),.053,.046+k.r()*.171,.064,0xd2fcf2,'lit');
        }
        k.box(0,.014,4.865,9.857,.024,.243,0x9f7260,'stone');
        k.beam([0,2.772,.1],[0,2.772,1.095],.074,brass);
      });
    }
    Art.floorRing(k,0,.012,0,6.134,.113,0x9f7260);
  }
  function display(k,i,j){
    const col=[rose,0x7b963a,0xee8f26,0xf5d64b,0x683856][(i+j)%5];
    k.box(0,.998,0,.932,.099,1.326,oak,'wood');
    for(const s of sides){
      k.box(s*.436,1.098,0,.061,.175,1.323,0xc58a51,'wood');
      k.box(0,1.082,s*.655,.898,.141,.062,0xe0b074,'wood');
      k.sign(0,1.087,.691*s,.35,.114,'$ '+(i+j+2),ink,cream,s>0?0:pi,false);
    }
    k.detail(()=>{
      for(let a=-1;a<=1;a++)for(let n=-2;n<=2;n++){
        const x=a*.253+.035*k.r(),z=n*.224+.027*k.r(),y=1.154+.028*k.r();
        if(i%4===1){
          k.cyl(x,y+.057,z,.086,.344,j===0?0x79352f:0x3f5e32,'paint',6,.069);
          k.cyl(x,y+.249,z,.046,.12,oak,'paint',6);
          k.cyl(x,y+.025,z,.09,.119,cream,'paint',6);
        }else if(i%4===2){
          k.mesh(fruit,x,y+.029,z,.127,.179,.119,0xcf7d3f,'paint',.447);
          k.box(x,y+.153,z,.138,.037,.024,0xf7c478);
        }else {
          k.mesh(fruit,x,y,z,.131,.141,.143,col);
          if((n+a)%2===0)k.blade(x,y+.119,z,.067,.116,j,1.2,green);
        }
      }
    });
  }
  function stall(k,b,i){
    const [x,,z,w,,d,c]=b;
    const name=['ORCHARD','PRESERVES','BAKERY','CITRUS'][i%4];
    k.at(x,0,z,w>d?0:pi/2,()=>{
      k.box(0,.934,0,3.737,.083,2.298,0xb27846,'wood');
      k.box(0,.122,0,3.635,.171,2.242,oak);
      for(let j=0;j<3;j++)k.at(j-1,0,0,0,()=>display(k,i,j));
      for(const s of sides)k.at(0,0,0,s>0?0:pi,()=>{
        k.box(0,.533,1.108,3.471,.581,.051,c);
        k.board(0,.533,1.15,2.12,.428,name,0,c,cream);
        k.box(0,2.433,1.066,3.513,.123,.153,oak);
        for(const a of sides) {
          k.box(a*1.69,.504,1.122,.13,.874,.123,oak);
          k.beam([a*1.69,1.956,1.026],[a*1.201,2.427,1.026],.072,oak);
        }
        for(let n=-5;n<=5;n++){
          const u=n*.382,tint=n%2?cream:c;
          k.box(u,2.821,.718,.384,.067,1.531,tint,'paint',.26);
          k.box(u,2.502,1.456,.385,.234,.061,tint);
          k.plate(u,2.396,1.461,.373,.144,.058,tint,'paint',.243);
        }
        k.lamp(0,2.344,1.093,.34,0,0xffefbd,.261,pi/2);
      });
      k.box(0,3.024,0,4.24,.078,.113,c);
      for(const s of sides) {
        k.box(2.072*s,2.72,0,.069,.264,1.568,c);
        k.box(2.074*s,2.933,0,.074,.218,.718,c);
      }
    });
  }
  function townhouse(k,b,j){
    const [x,,z,w,h,d]=b;
    const along=w>d,side=Math.sign(along?z:x),angle=along?(side>0?pi:0):-side*pi/2;
    const col=bay[j%5],u=along?x:z;
    k.at(x,0,z,angle,()=>{
      const hidden=!along&&(u>=-25&&u<=28)||along&&side<0&&Math.abs(u)<14;
      const floor=hidden?(along?5.47:6.77):0;
      k.box(0,h-.281,2.063,7.586,.155,.213,ink);
      k.box(0,h-.101,2.091,7.621,.171,.322,cream);
      k.box(0,h+.117,0,7.669,.322,4.494,roofs[j%3],'wood');
      for(const s of sides)k.box(0,h+.58,s*1.086,7.634,.139,2.499,roofs[j%3],'wood',s*.381);
      k.box(0,h+1.073,0,7.67,.144,.195,oak);
      if(j%2){
        k.box(2.3,h+1.025,-.7,.684,1.972,.745,0x986451,'brick');
        k.box(2.3,h+2.011,-.7,.788,.166,.833,ink);
      }
      if(Math.abs(u)>36)return;
      if(!hidden){
        k.box(0,.284,2.04,7.611,.553,.117,0x867365,'stone');
        k.box(0,3.156,2.043,7.631,.322,.215,stone);
        k.window(-1.49,1.588,2.012,3.214,1.816,0,j%3===0?'lit':'street',col,4);
        k.box(1.97,1.241,2.047,1.67,2.479,.12,oak,'wood');
        k.window(1.97,1.718,2.118,1.312,1.191,0,'night',col,2);
        k.box(1.478,.927,2.153,.084,.281,.097,brass);
        k.box(-1.49,2.741,2.261,3.783,.103,.626,col,'paint',.25);
      }
      for(let y=h-1.728;y>Math.max(3.91,floor+.699);y-=2.527){
        for(const t of [-2.344,0,2.344]){
          if(Math.abs(u+t)>37)continue;
          k.window(t,y,2.01,1.168,1.577,0,k.r()<.212?'lit':'street',cream,2);
          for(const s of sides)k.box(t+.764*s,y,2.071,.246,1.681,.115,col);
          if(!hidden&&j%3===1){
            k.box(t,y-.711,2.223,1.47,.189,.318,oak);
            k.box(t,y-.566,2.223,1.461,.167,.291,green);
            for(let a=-1;a<=1;a++)k.mesh(fruit,t+a*.431,y-.43,2.24,.233,.179,.188,a===0?cream:rose);
          }
        }
      }
    });
  }
  function arcades(k){
    const names=['RUE DES ROSES','CITRON','LE FOUR','CAFÉ BELLA','LA POSTE','LES OLIVES'];
    for(const s of sides){
      for(const [i,z] of [-22,-14,-6,8,16,24].entries()){
        const col=bay[(i+(s>0?1:0))%5];
        k.at(27.79*s,0,z,-s*pi/2,()=>{
          k.board(0,2.841,2.209,4.441,.512,names[(i+(s>0?3:0))%6],0,col,cream);
          for(const a of sides){
            k.box(a*2.063,2.981,1.119,.107,.123,2.276,ink);
            k.lamp(1.904*a,2.716,.123,.421,0,0xffcd7a,.429);
            k.window(2.103*a,4.813,.023,1.457,1.617,0,(a+i)%2?'lit':'street',col,2);
          }
        });
      }
      k.box(25.526*s,4.301,1,.16,.134,54.112,brass);
      for(let i=0;i<8;i++){
        k.at(25.71*s,0,-25.35+i*6.7,-s*pi/2,()=>{
          k.box(0,.236,0,.428,.472,.416,oak);
          k.box(0,2.884,0,.634,.278,.567,stone,'stone');
          for(const a of sides)k.beam([0,2.199,0],[a*.829,2.977,0],.132,oak);
        });
      }
      for(const z of [-14,16]){
        k.box(s*33,6.588,z,10.688,.267,24.407,roofs[s>0?0:2],'wood');
        k.box(s*27.632,6.431,z,.159,.192,24.319,cream);
        for(let i=-2;i<=2;i++){
          k.box(s*29.522,6.949,z+i*4.517,1.624,.469,1.738,0x58616c,'works');
          k.box(s*29.522,7.209,z+i*4.517,1.756,.104,1.863,blue);
        }
      }
    }
    for(const [x,y,z,w,,d,c] of k.def.boxes){
      if(y!==5.8||w!==2.2||d!==3.2)continue;
      k.at(x,y,z,-Math.sign(x)*pi/2,()=>{
        for(let i=-4;i<=4;i++){
          const col=i%2?cream:c;
          k.box(i*.363,.202,0,.364,.066,2.318,col,'paint',.106);
          k.box(i*.363,.003,1.146,.365,.228,.052,col);
        }
        for(const s of sides) k.beam([1.534*s,-.361,-1.08],[1.534*s,.012,.989],.064,ink);
      });
    }
  }
  function townHall(k){
    k.box(0,4.744,-29.811,24.725,.278,.485,stone,'stone');
    k.box(0,4.919,-29.859,24.832,.103,.642,cream);
    for(const x of [-11.773,-6.635,-1.751,1.751,6.635,11.773]){
      k.box(x,3.111,-29.727,.416,3.191,.369,cream,'stone');
      k.box(x,1.736,-29.713,.592,.481,.459,stone,'stone');
      k.box(x,4.353,-29.734,.733,.235,.492,stone,'stone');
      k.box(x,4.203,-29.711,.564,.093,.461,brass);
    }
    for(const s of sides){
      k.window(4.174*s,3.067,-29.782,3.141,1.955,0,'lit',pine,4);
      k.window(4.174*s,3.067,-30.02,3.141,1.955,pi,'out',pine,4);
      k.board(8*s,4.191,-29.777,2.091,.414,s>0?'COUNCIL':'LIBRARY',0,pine,cream);
      k.lamp(8*s,3.863,-29.712,.627);
      k.box(7.17*s,5.797,-30.098,10.203,.171,.371,cream,'stone');
      for(let j=0;j<8;j++){
        const x=(2.641+j*1.283)*s;
        k.box(x,5.367,-29.958,1.049,.53,.105,0xbca581,'stone');
      }
    }
    k.plate(0,6.041,-30.404,4.023,2.433,.369,pine,'works',.096);
    for(const a of [0,pi])k.at(0,6.11,-30.401,a,()=>{
      k.clock(0,.357,.222,.673,0,brass,cream,9);
      k.board(0,-.617,.339,3.45,.619,'TOWN HALL',0,pine,cream);
      for(const s of sides)for(let j=0;j<3;j++)
        k.box(s*1.329,.321+j*.164,.225,.672,.054,.074,brass);
    });
    k.cyl(0,7.901,-30.391,.071,1.619,oak);
    k.cyl(0,8.746,-30.391,.118,.209,brass);
    for(let j=0;j<8;j++)k.box(.137+j*.253,8.196,-30.39+.107*Math.sin(j*.87),.296,.812,.051,j<3?rose:j<5?cream:pine,'paint',0,-.34*Math.cos(j*.87));
    k.box(0,1.526,-27.914,3.277,.021,3.736,0x904444,'deck');
    for(const s of sides)k.box(1.498*s,1.546,-27.914,.078,.019,3.695,brass);
    k.bulletin(-2.292,3.118,-37.795,2.395,1.28,0,'SUNDAY MARKET',7);
  }
  function bandstand(k){
    k.at(0,1.2,32,pi,()=>{
      k.box(0,1.937,.039,15.096,3.797,.085,0x651e30,'wood');
      for(let j=-24;j<=24;j++){
        const x=j*.297;
        k.cyl(x,1.893,.099,.176,3.791,j%2?0x8f2933:0x7d2234,'paint',7);
      }
      k.plate(0,2.175,.276,8.863,2.434,.209,ink);
      Art.billboard(k,0,2.193,.391,8.491,2.091,0,'Sunday Swing','THE  MARKET  SQUARE  ORCHESTRA',0x6d2230,0xffd382,true);
      k.truss(0,4.281,5.721,15.774,.584,.226,ink,23);
      for(const s of sides){
        k.truss(s*7.768,3.929,2.868,5.892,.436,.162,oak,10,pi/2);
        k.box(s*7.769,.381,5.736,.427,.743,.429,ink);
        for(let i=0;i<3;i++){
          k.cyl(s*(7.234-.38*i),1.903,.318,.278,3.812,rose,'paint',8,.213);
          k.cyl(s*(7.234-.38*i),1.394,.318,.28,.184,brass,'paint',8);
        }
      }
      for(let j=-4;j<=4;j++){
        const x=j*1.585,col=j%3?0xffcd79:0xff7770;
        k.box(x,3.733,5.719,.142,.571,.134,ink);
        k.pipe([x,3.717,5.756],[x,3.382,5.463],.161,ink,'paint',10,.243);
        k.pipe([x,3.376,5.462],[x,3.347,5.439],.209,col,'lit');
        k.halo(x,3.294,5.358,col,1.53,.686);
        k.spill(x,.561,2.759,col,.557,1.943,3.274,2.876);
        k.box(x,4.159,6.022,.827,.116,.076,cream,'lit');
      }
      k.box(0,3.817,0,16.211,.154,.575,oak);
      for(const s of sides) {
        k.box(5.041*s,-.562,6.038,5.871,.741,.113,pine,'wood');
        for(let i=0;i<5;i++)k.box((2.772+i*1.12)*s,-.558,6.106,.894,.527,.06,oak,'wood');
      }
    });
    for(const s of sides){
      const a=[7.8*s,5.697,26.279],b=[25.693*s,6.314,17.917];
      k.cyl(b[0],5.315,b[2],.045,2.08,ink);
      k.cyl(b[0],6.392,b[2],.084,.143,brass);
      k.cable(a,b,1.319,.022,ink,'paint',22);
      for(let j=1;j<23;j++){
        const u=j/23,x=7.8*s+17.893*u*s,y=5.697+.617*u-5.276*u*(1-u),z=26.279-8.362*u;
        k.cyl(x,y-.271,z,.043,.547,bay[j%5],'paint',3,.341);
      }
    }
  }
  function build(k,w,root){
    let houses=0,stands=0;
    for(const b of k.def.boxes){
      const [x,y,z,width,h,d,c]=b;
      if(h>7&&(Math.abs(x)===40||Math.abs(z)===40)) townhouse(k,b,houses++);
      else if(awning(b))stall(k,b,stands++);
      else if(c===0x2b2b2b&&h===3.2){
        k.cyl(x,.264,z,.207,.537,ink,'paint',8,.136);
        k.cyl(x,2.951,z,.119,.397,ink,'paint',8,.207);
        k.cyl(x,3.331,z,.227,.403,0xffedb7,'lit',6,.262);
        k.cyl(x,3.643,z,.337,.237,ink,'paint',6,.062);
        k.cyl(x,3.787,z,.069,.139,brass);
        for(const s of sides)for(const t of sides)k.box(x+.161*s,3.343,z+.143*t,.033,.467,.033,ink);
        k.halo(x,3.358,z,0xffc570,1.873,.431);
        k.spill(x,1.127,z,0xffc771,.422,2.812,3.11,2.812);
      }else if(h<=3.3&&y>=0&&(!b[7]||c===0x3a3330))Art.guardTrim(k,b,c===0x3a3330?brass:0xa48457);
    }
    fountain(k,root);arcades(k);townHall(k);bandstand(k);
    k.backdrop(()=>{
      for(const [x,z,h] of [[22,-51,19],[-49,-18,15],[-22,47,17],[55,9,15]]){
        k.box(x,h/2,z,6.4,h,6.4,stone,'stone');
        k.box(x,h-.061,z,7.061,.341,7.041,oak);
        k.cyl(x,h+3.285,z,5.12,6.722,pine,'works',4,.114);
        k.cyl(x,h+7.327,z,.088,1.509,brass);
        for(let j=0;j<4;j++)k.at(x,h,z,j*pi/2,()=>{
          k.window(0,-2.237,3.206,2.867,3.015,0,'night',cream,3);
        });
      }
    });
  }
  Art.worlds.plaza={sky:['borough',0x4087ce,0x769280,.12,2,1.36,.34,1.026],
    light:{hemi:[0xfff4e5,0xa0a9c3,.892],sun:[0xffdb9c,.887,[12,20,-8]],fog:[0xffe1bf,43,121]},build};
})();
