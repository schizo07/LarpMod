// Westport • Pier 12. The loading gantry spans the full length of the lane.
// All of the dock machinery below the deck and shipping beyond it is scenery.
(function(){
  'use strict';
  const {Art}=window.LM,pi=Math.PI,sides=[-1,1];
  const ink=0x1e2a3b,navy=0x224765,steel=0x586c76,rust=0xb54c32;
  const gold=0xe49b33,ivory=0xe7dfc6,red=0xc3342a,teal=0x34847c;
  const marks=['WESTPORT','BLUE FIN','KITE   /   04','PELAGIC','LINE   708','D  /  16'];
  const freight=[navy,red,teal,0xd57329,0x873e49,0x968377];
  Art.surfaces.push((name,def,[x,y,z,w,h,d,c,f])=>{
    if(name!=='yard')return;
    if(c===0x2c6a8f)return null;
    if(c===0x8a8a84)return [0x998d80,'concrete'];
    if(c===0x8a96a3)return [y>2?ivory:0x4d7783,'alloy'];
    if(c===0xd9a22b)return [h>=10||f?gold:0xa56b28,'works'];
    if(c===0xe0c341)return [0x506472,'works'];
    if(c===0x5d6a77||c===0x333333&&h===.08)return [steel,'deck'];
    if(c===0x3a3a3a)return [navy,'works'];
    if(h===2.62)return [c,'works'];
  });
  function container(k,b){
    const [x,y,z,w,h,d,c]=b,angle=w<d?pi/2:0;
    const id=Math.abs(Math.round(x*7+z*3+y*9))%6;
    Art.freightDetail(k,x,y,z,6,h,2.4,c,angle,marks[id],false);
    k.at(x,y,z,angle,()=>{
      for(const s of sides){
        k.box(0,2.703,s*1.123,5.918,.029,.087,ivory);
        k.box(s*2.926,2.701,0,.079,.024,2.141,ink);
        k.at(s*3,0,0,s*pi/2,()=>{
          k.hazard(-.791,2.095,.076,.423,.172);
          k.sign(.795,1.966,.083,.432,.18,'PT  '+(id+3),ink,ivory,0,false);
          for(const t of sides){
            k.box(1.13*t,1.33,.036,.139,2.632,.104,ink);
            for(const v of [.188,2.487])k.box(1.131*t,v,.078,.146,.126,.087,gold);
          }
          k.detail(()=>{
            for(const t of sides)for(let i=0;i<3;i++)k.box(t*1.041,.566+i*.759,.088,.127,.187,.077,steel);
          });
        });
      }
    });
  }
  function gantry(k){
    for(const s of sides){
      const x=1+5*s;
      k.truss(x,15.432,0,72.93,1.123,.409,gold,38,pi/2);
      k.box(x,13.989,0,1.04,.156,73.1,ink);
      k.box(x,15.956,0,.664,.162,73.1,steel);
      for(const z of [-36,36]){
        k.box(x,1.14,z,.911,2.28,.926,navy,'works');
        k.box(x,2.392,z,.972,.22,.966,ivory);
        for(const y of [.16,4.7,9.4,13.91])k.box(x,y,z,1.039,.267,1.076,ink);
        k.box(x,16.2,z,.25,.326,.244,red,'lit');
        k.halo(x,16.36,z,0xff4e32,2.312);
        k.beam([x,10.48,z],[x,14.001,z*.896],.351,gold);
        k.beam([x,10.72,z],[x-3.36*s,14.832,z],.312,gold);
        k.hazard(x,1.752,z-Math.sign(z)*.478,.861,.239,z>0?pi:0);
        k.lamp(x,5.254,z-Math.sign(z)*.485,.65,z>0?pi:0);
        k.spill(x,1.1,z*.986,0xffc470,.43,2.367,4.223,3.22);
      }
      for(const z of [-30,-20,-10,10,20,30]){
        k.box(x,14.46,z,1.089,.932,.218,navy);
        k.lamp(x,13.856,z,1.24,pi/2,0xffffca,0,pi/2);
      }
      const z=36*s;
      k.truss(1,14.697,z,10,1.272,.466,gold,9);
      k.board(1,14.754,z-.285*s,5.518,1.06,'WESTPORT   /   12',s>0?pi:0,navy,ivory);
      k.box(1,15.703,s*1.911,10.995,.528,.561,gold,'works');
      for(const t of sides) {
        k.box(1+t*5,15.98,s*1.911,1.641,.691,1.438,navy,'works');
        k.pipe([1+t*5,15.931,s*1.173],[1+t*5,15.931,s*2.711],.372,ink);
        k.pipe([1+t*5,15.931,s*1.131],[1+t*5,15.931,s*2.754],.173,steel);
      }
      k.box(1,13.512,s*3.126,2.43,1.242,.102,ink);
      k.window(1,13.497,s*3.177,2.246,1.123,s>0?0:pi,'street',gold,3);
      k.vent(1,12.548,3.178*s,1.899,.438,s>0?0:pi);
      k.box(1+s*1.336,13.26,0,.176,2.611,6.268,gold,'works');
      k.window(1+s*1.43,13.53,0,5.7,1.144,s*pi/2,'street',ink,6);
      for(const t of sides){
        k.pipe([1+.959*s,12,2.45*t],[1+.934*s,9.335,2.461*t],.046,ironCable);
        k.box(1+.957*s,9.36,2.46*t,.353,.414,.356,steel);
        k.box(1+.972*s,8.931,2.468*t,.199,.464,.199,ink);
      }
      k.hazard(1,9.192,s*2.997,2.184,.271,s>0?0:pi);
      k.box(1+s*.918,9.13,0,.339,.271,5.569,gold);
      k.box(1,9.177,s*2.801,2.412,.387,.361,gold);
    }
    k.box(1,12.01,0,3.034,.306,6.44,ink);
    k.box(1,14.546,0,3.076,.266,6.496,ink);
    k.truss(1,9.313,0,5.473,.432,.267,steel,7,pi/2);
  }
  const ironCable=0x20232c;

  function office(k){
    k.box(-27,6.65,-31,18.89,.225,10.823,navy,'works');
    k.box(-27,6.476,-31,18.782,.116,10.811,gold);
    for(const [x,y,z,ry,label] of [[-33,0,-25.768,0,'OFFICE'],[-33,3.3,-25.768,0,'DISPATCH'],
        [-17.763,0,-33.5,pi/2,'DATA'],[-17.763,3.3,-28.5,pi/2,'NORTH   WALK']]){
      k.board(x,y+2.648,z,1.77,.422,label,ry,ink,ivory,true);
      k.lamp(x,y+2.98,z,.54,ry);
    }
    k.board(-23.1,5.998,-25.782,7.673,.612,'W E S T P O R T     /     H A R B O U R    O F F I C E',0,navy,ivory);
    k.board(-17.745,4.932,-31.072,2.391,.681,'PIER  12',pi/2,navy,ivory);
    k.truss(-32,2.815,-24.429,7.966,.35,.132,steel,12);
    for(const x of [-35.8,-30.5]){
      k.box(x,.186,-24.607,.337,.371,.325,navy);
      k.box(x,1.391,-24.608,.235,.216,.248,gold);
    }
    for(const s of sides) {
      k.box(-27+s*9.077,3.251,-25.724,.182,6.59,.218,navy);
      k.box(-27+s*9.146,3.213,-31,.204,.194,10.604,navy);
      k.pipe([-27+s*8.807,0,-25.714],[-27+s*8.807,6.54,-25.714],.068,steel);
      k.box(s*6,2.477,7,.447,.177,.553,navy);
      k.truss(0,2.358,7+.519*s,23.984,.247,.104,steel,28);
      k.box(0,2.718,7+s*.458,23.813,.026,.041,ivory);
      k.box(0,2.52,7+s*.61,24,.089,.082,gold);
      for(const x of [-6,0,6])k.hazard(x,2.602,7+s*.669,2.44,.136,s>0?0:pi);
    }
    Art.dish(k,-32,6.787,-32,.975,.679);
    for(const z of [-28.44,-32.36]) {
      k.plate(-22,7.291,z,4.128,1.072,2.168,steel,'works');
      k.vent(-22,7.293,z+1.093,3.698,.744);
      k.box(-22,7.881,z,4.184,.121,2.218,navy);
    }
  }
  function port(k,root){
    Art.sea(k,root,-1.006,0x103d56,0x3198a1);
    Art.gulls(k,root,19,17,30,29,13);
    k.backdrop(()=>{
      k.box(0,-.713,0,78,1.119,78,steel,'concrete');
      for(const a of [0,pi/2]){
        k.at(0,0,0,a,()=>{
          for(let j=-4;j<=4;j++){
            const x=j*8.55;
            k.box(x,-.619,39.25,.438,1.016,.589,ink);
            k.cyl(x,.17,39.379,.23,.682,navy);
            k.cyl(x,.534,39.379,.33,.116,gold);
          }
          k.box(-2,-.742,-57,91,1.37,36,steel,'concrete');
          for(let j=-2;j<=2;j++){
            const w=12.925,h=5+k.r()*4.774,x=j*15;
            k.box(x,h/2,-57,w,h,17.67,j%2?rust:steel,'works');
            k.roof(x,h,-57,w+.67,18.344,2.031,navy,'works',0,ironCable);
            k.box(x,h-.97,-48.141,w-.25,1.121,.13,ink);
            for(let n=-5;n<=5;n++)k.box(x+1.113*n,h-.986,-48.019,.923,.83,.116,n%4===0?0xffc686:0x578094,'lit');
            k.box(x,1.876,-48.086,6.227,3.748,.353,ink);
            for(let i=0;i<11;i++)k.box(x,.245+i*.319,-47.877,5.778,.288,.181,steel);
            k.hazard(x,3.756,-47.867,6.12,.237);
            k.board(x,h+.615,-48.092,4.876,1.011,marks[j+2],0,navy,ivory);
            if(j%2===0)Art.stack(k,x-3.2,0,-62,16.84+k.r()*14,1.384,red,false);
          }
          for(let i=0;i<4;i++)Art.tank(k,29.27-i*5.082,-.31,-69,2.264,9.9+k.r()*7,ivory,rust);
          Art.crane(k,19,0,-43.606,-.196,1.292,gold);
          Art.crane(k,-14,0,-45.168,2.984,1.073,red);
          Art.tug(k,-17,-1.006,48.667,.089,1.212,a?red:navy);
          for(let i=0;i<5;i++)Art.buoy(k,-32+17.811*i,-1,56.171+Math.cos(i)*4.311,i%2?red:teal,.809);
        });
      }
      k.at(52,-1.018,56,.54,()=>{
        Art.boatHull(k,0,-2,0,0,52,11,6.5,navy,red);
        // Level cargo deck over the sheer of the hull. Even the outer
        // containers have a continuous support under their corner posts.
        k.box(.12,3.563,0,38.551,1.722,8.117,navy,'works');
        k.box(.12,4.337,0,38.731,.183,8.29,red);
        k.box(-15,6.341,0,8.451,4.319,8.124,ivory,'alloy');
        k.box(-15,8.239,0,9.04,1.173,9.003,ink);
        k.box(-15,9.002,0,9.365,.471,9.326,ivory);
        k.cyl(-20,7.123,0,1.256,6.773,rust,'works',16);
        k.cyl(-20,10.521,0,1.324,.816,ink);
        for(const x of [-8,-2,4,10,16])for(const s of [-1,0,1]){
          const n=1+Math.floor(3*k.r());
          for(let j=0;j<n;j++){
            const y=5.725+j*2.637,z=s*2.571;
            k.box(x,y,z,5.931,2.601,2.533,freight[Math.floor(k.r()*6)],'works');
            if(s!==0)for(const t of sides)k.box(x+t*2.778,y,z+1.294*s,.113,2.641,.092,ink);
          }
        }
        for(const x of [-15,20])k.cyl(x,9.697,0,.112,11.446,steel);
        k.cable([-15,14.903,0],[20,14.903,0],1.747,.052,ink);
      });
    });
  }
  function lane(k){
    for(let j=0;j<4;j++) k.at(0,0,0,j*pi/2,()=>{
      k.box(0,1.002,38.29,76.388,.115,.496,ink);
      k.box(0,.852,38.085,76.186,.142,.081,gold);
      for(let i=-6;i<=6;i++){
        k.box(i*6,.511,38.066,.192,.953,.132,navy);
        if(i%2===0)k.hazard(i*6,.574,37.991,2.683,.276,pi);
        else k.box(i*6,.416,37.973,.281,.083,.093,ivory,'lit');
      }
    });
    for(const x of [-3.955,5.956]){
      k.box(x,.008,0,.178,.018,70.282,ink);
      for(let j=-11;j<=11;j++)k.box(x,.023,3*j,.132,.014,1.989,gold);
    }
    for(const [z,n] of [[-23,'01'],[-7,'02'],[15,'03'],[33,'04']]){
      k.sign(1,.023,z,3.453,1.118,'BAY   '+n,null,ivory,0,false,-pi/2);
      for(const s of sides) k.box(1+3.338*s,.014,z,2.937,.019,.115,ivory);
    }
    for(const s of sides){
      k.box(6*s,.166,7,.52,.331,.53,navy);
      k.box(6*s,1.337,7,.45,.133,.45,gold);
      for(const x of [14,22,31]){
        k.box(s*x,.012,16,.087,.018,4.019,ivory);
        k.box(s*x,.012,-20,.087,.018,5.196,ivory);
      }
      for(const z of [-17.42,13.99,18.04,-22.56])k.box(22.5*s,.014,z,17.073,.021,.093,ivory);
    }
  }
  function build(k,w,root){
    port(k,root);gantry(k);office(k);lane(k);
    for(const b of k.def.boxes){
      if(b[4]===2.62)container(k,b);
      else if(b[4]===1.45&&b[6]===0xe0c341){
        // The playable boundary is inset from the actual waterfront.
        const [x,,z,width,,depth]=b,span=Math.max(width,depth);
        k.at(x,0,z,width>depth?0:pi/2,()=>{
          k.box(0,1.418,0,span,.088,.339,navy);
          k.box(0,1.312,0,span,.123,.305,gold);
          const n=Math.ceil(span/4.31);
          for(let j=0;j<n;j++){
            const u=((j+.5)/n-.5)*span;
            k.box(u,.732,0,.139,1.39,.342,ink);
            k.box(u,1.011,0,.162,.096,.366,ivory,'lit');
            if(j%2===0)for(const s of sides)k.hazard(u+1,.598,.153*s,1.473,.231,s===1?0:pi);
          }
        });
      }
      else Art.guardTrim(k,b,b[6]===0xd9a22b?ivory:gold);
    }
  }
  Art.worlds.yard={sky:['seaport',0x4075ac,0x5a8490,-.068,2,1.465,.336,1,'inland'],
    light:{sun:[0xffdd9e,.914,[15,18,10]],hemi:[0xfff2d8,0x8398b3,.873],fog:[0xf2c99f,40,138]},build};
})();
