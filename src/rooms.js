// A floor plan comes from the existing building kit. Decoration reads door
// widths, room purposes and storey heights from it, without replaying its RNG.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,{css}=Art;
  const plans=new WeakMap(),pi=Math.PI,sides=[-1,1],ink=0x202634,wood=0x72432b;
  const bone=0xf5e2b7, brass=0xcd9a52,iron=0x506070,warm=0xffc472;
  Art.recordBuilding=(boxes,rooms,edges,floor,h)=>{
    if(!plans.has(boxes))plans.set(boxes,[]);
    plans.get(boxes).push({rooms,edges,floor,h});
  };
  const themes={
    yard:[0x203f54,0xe3ae4d,0x447783,'inland','seaport'],
    plaza:[0x47453c,0xf2d89d,0x709990,'borough','autumn'],
    house:[0x86502f,0xf2dfba,0x8baba0,'autumn','seaport'],
    manor:[0x4c2920,0xbd9156,0x63402f,'autumn','steeples'],
    lodge:[0x573327,0xb78344,0x834932,'glacier','solstice'],
    office:[0x24374a,0x61b6bb,0x547080,'borough','seaport'],
    museum:[0x604e44,0xc4974d,0x56756e,'temple','canyon'],
    stopover:[0x344e50,0x65aca7,0xad5546,'canyon','seaport'],
    toyworks:[0x273b56,0xeaa242,0x40718a,'steeples','stratus'],
    camp:[0x442e2a,0xb97c49,0x664337,'wildwood','autumn'],
    farm:[0x5e3825,0xab936b,0x704839,'autumn','borough']
  };
  const labels={server:'SERVER ROOM',meeting:'MEETING',kitchen:'KITCHEN',bath:'BATH',garage:'GARAGE',office:'ADMIN',
    breakroom:'BREAK ROOM',storage:'STORES',washing:'LAUNDRY',bunk:'BUNKS',laundry:'LAUNDRY',fireside:'GREAT ROOM',
    skiroom:'SKI ROOM',dining:'DINING',assembly:'ASSEMBLY',archive:'ARCHIVE',antiquity:'ANTIQUITIES',natural:'NATURAL HISTORY',
    paintings:'PAINTINGS',giftshop:'MUSEUM SHOP',library:'LIBRARY',music:'MUSIC',ballroom:'BALLROOM',playroom:'PLAY ROOM',
    packing:'PACKING',design:'DESIGN',paint:'PAINT',mart:'MARKET',workshop:'WORKSHOP'};
  const stockWindow=([,,,w,h,d,,f])=> f===1 &&
    ((Math.min(w,d)===.34 && Math.max(w,d)===1.4 && h===1.1) ||
     (Math.min(w,d)===.4 && Math.max(w,d)===1.6 && h===.07));
  Art.surfaces.push((name,def,b)=>{
    if(themes[name] && plans.has(def.boxes) && stockWindow(b))return null;
  });

  // Keep ceiling pools from the original lighting bake. Replacing hundreds
  // of individual housing meshes and translucent sprites with a few batches
  // also keeps densely furnished buildings within reach of phone GPUs.
  Art.ceilingLights=k=>{
    const period=['manor','house','camp','farm','lodge'].includes(k.name);
    const gallery=k.name==='museum', office=k.name==='office';
    for(const [x,y,z] of k.def.lights||[]){
      k.at(x,y,z,0,()=>{
        if(period) {
          k.cyl(0,-.044,0,.321,.092,wood,'paint',12);
          k.cyl(0,-.114,0,.21,.088,0xffda90,'lit',12,.29);
          k.cyl(0,-.168,0,.219,.024,brass,'paint',12);
          k.cyl(0,-.194,0,.055,.071,wood);
          for(const s of sides) k.box(.224*s,-.119,0,.038,.122,.041,brass);
        }else if(gallery){
          k.box(0,-.046,0,2.962,.084,.129,ink);
          for(let j=-1;j<=1;j++){
            k.cyl(j*1.274,-.212,0,.132,.266,iron);
            k.cyl(j*1.274,-.352,0,.116,.019,0xffecbf,'lit');
          }
        }else{
          const w=office?1.56:1.14;
          k.box(0,-.019,0,w,.052,.674,0x484d55);
          k.box(0,-.056,0,w-.076,.021,.593,0xfff0d9,'lit');
          for(let i=-2;i<=2;i++)k.box(w*.139*i,-.073,0,.018,.026,.591,steel);
        }
        k.halo(0,period?-.245:-.149,0,period?warm:0xffe5c4,period?2.451:1.842,.39);
        if(period || gallery) k.spill(0,-.47,0,warm,k.name==='manor'?.62:.354,2.75,2.45,2.75);
      });
    }
  };
  const steel=0x767579;
  Art.dress.push(Art.ceilingLights);

  Object.assign(Art.SetBuilder.prototype,{
    frameArt(x,y,z,w,h,key,ry=0,finish=brass,light=false){
      this.at(x,y,z,ry,()=>{
        this.box(0,0,.036,w+.18,h+.18,.088,0x4e3026,'wood');
        this.box(0,0,.091,w+.134,h+.134,.068,finish);
        this.box(0,0,.124,w+.044,h+.044,.033,ink);
        this.picture(0,0,.143,w,h,key,0,.13+.74*this.r());
        if(light){
          this.box(0,h*.5+.187,.14,.1,.204,.339,finish);
          this.lamp(0,h*.5+.178,.313,w*.5,0,0xffe2a9,.329,pi/2);
          this.spill(0,.073,.345,0xffd898,.547,w*.863,h*.913,1.083);
        }
      });
    },
    lantern(x,y,z,ry=0,col=warm,style=iron){
      this.at(x,y,z,ry,()=>{
        this.box(0,0,.046,.132,.421,.099,style);
        this.box(0,.131,.144,.057,.051,.283,style);
        this.cyl(0,-.031,.262,.119,.273,col,'lit',8,.135);
        this.cyl(0,.158,.262,.176,.122,style,'paint',8,.054);
        this.cyl(0,-.194,.262,.089,.086,style,'paint',8,.149);
        for(const a of sides)for(const b of sides)this.box(a*.094,-.039,.262+b*.094,.016,.279,.016,style);
        this.halo(0,0,.39,col,2.185,.812);
        this.spill(0,-.065,.196,col,.721,2.117,2.224,1.997);
      });
    },
    rug(x,y,z,w,d,col,ry=0,edge=brass) {
      this.at(x,y,z,ry,()=>{
        this.box(0,.007,0,w,.014,d,col,'carpet');
        for(const s of sides){
          for(const v of [.089,.136]){
            this.box((w/2-v)*s,.016,0,.017,.005,d-.151,edge);
            this.box(0,.016,(d/2-v)*s,w-.151,.005,.017,edge);
          }
          for(const t of sides) this.box(s*(w/2-.192),.018,t*(d/2-.192),.128,.005,.128,edge,'paint',0,pi*.25);
        }
      });
    }
  });

  function thresholds(k,plan,base,trim,panels) {
    const {floor:y,edges:[x1,x2,z1,z2],rooms,h}=plan;
    const period=k.name==='manor'||k.name==='lodge';
    for(const b of k.def.boxes) {
      const [x,py,z,w,high,d,c,f,kind]=b,len=Math.max(w,d),thick=Math.min(w,d),along=w>d;
      if(x<x1-.155 || x>x2+.155 || z<z1-.155 || z>z2+.155 || f===2)continue;
      if(thick===.25&&kind==='plaster' && !f && py===y && high===h){
        Art.faces(k,b,span=>{
          k.dado(0,0,0,span,0,panels,trim,period?1.103:.863);
          k.box(0,h-.105,.012,span,.157,.108,base);
          k.box(0,h-.193,.015,span,.031,.064,trim);
          if(period&&span>1.335) {
            const n=Math.max(1,Math.round(span/1.214));
            for(let j=0;j<n;j++) {
              const width=span/n,px=(j+.5)*width-span*.5;
              k.box(px,.602,.029,width-.136,.696,.022,base,'wood');
              k.box(px,.604,.046,width-.197,.637,.017,panels,'wood');
            }
          }
        });
      }
      if(!f && thick===.2 && Math.abs(py-y)<.01 && high>h-.1 && len>1.02) {
        const dir=along?(z<z1?-1:1):(x<x1?-1:1);
        const angle=along?(dir>0?0:pi):dir*pi/2;
        k.at(x,y,z,angle,()=>{
          k.box(0,.138,.122,len,.259,.067,base);
          k.box(0,h-.063,.132,len,.093,.096,trim);
          k.box(0,.092,-.148,len,.159,.093,base);
          if(len>6)for(const s of sides)k.box(s*(len/2-.135),h*.506,.144,.152,h,.088,base);
        });
      }
      if(!f && (thick===.25||thick===.2) && (Math.abs(py-y-2.2)<.002 || Math.abs(py-y-2.8)<.002) && len<=3.2) {
        const dy=y===0?.021:0;
        k.jamb(x,y+dy,z,len,py-y-dy,thick,along?0:pi/2,base,trim);
        if(rooms && high>.509 && thick===.25 && k.name!=='house'){
          Art.faces(k,b,(_,__,s)=>{
            const a=x-(along?0:s*.53),v=z-(along?s*.53:0);
            const room=rooms.find(q=>a>q.x1 && a<q.x2 && v>q.z1 && v<q.z2);
            const label=room&&(room.type==='motel'?String((y?200:100)+rooms.indexOf(room)+1):labels[room.type]);
            if(label)k.board(0,.323,.01,1.279,.222,label,0,base,bone,period);
          });
        }
      }
      if(!stockWindow(b) || high!==1.1 || Math.abs(py-y-1)>.001) continue;
      const s=along?(z<z1?-1:1):(x<x1?-1:1);
      const angle=along?(s>0?0:pi):s*pi/2,win=k.name==='office'?2.814:period?1.93:1.77;
      const name=k.name,night=period||name==='camp'||name==='farm'||name==='toyworks';
      k.at(x,y,z,angle,()=>{
        k.window(0,1.601,.157,win,1.374,0,night?'lit':'street',base,win>2?3:2);
        k.window(0,1.601,-.084,win,1.374,pi,night?'night':'out',trim,win>2?3:2,!period);
        if(!night)k.sunPatch(0,y?.012:.034,-.172,win,2.392,pi,0xffda97,2);
        if(period||name==='house'){
          for(const a of sides){
            k.box((win*.5+.222)*a,1.612,.167,.278,1.548,.124,panels,'wood');
            for(const yy of [1.12,2.07])k.box((win*.5+.222)*a,yy,.241,.246,.096,.031,base);
            for(let j=0;j<3;j++) k.cyl((win*.5+.033+j*.086)*a,1.431,-.291,.089,1.966,period?0x8d342f:0x486678,'paint',7,.062);
          }
          k.box(0,2.428,-.28,win+.693,.107,.114,base);
        }
      });
    }
  }
  // Only wall intervals long enough for a complete frame get artwork.
  // Pick a side of the room that faces a real (unmerged) interior wall.
  function walls(k,plan,scheme) {
    const {floor,rooms,h}=plan;
    const arts=scheme.slice(3);
    for(const [n,q] of rooms.entries()){
      const {x1,x2,z1,z2,type}=q;
      if(h<2.6||['fireside','lobby','assembly','rotunda','natural','hall','open','paintings'].includes(type))continue;
      let best=null;
      for(const b of k.def.boxes){
        const [x,y,z,w,high,d,,,kind]=b;
        if(kind!=='plaster'||Math.min(w,d)!==.25 || y!==floor||high!==h)continue;
        const ax=w>d,s=ax?(z===z1?1:z===z2?-1:0):(x===x1?1:x===x2?-1:0);
        if(!s||x<x1||x>x2||z<z1||z>z2)continue;
        const len=Math.max(w,d);
        if(len<2.268||best&&len<best.len)continue;
        best={x:x+(ax?0:.14*s),z:z+(ax?.14*s:0),ry:ax?(s>0?0:pi):s*pi/2,len};
      }
      if(!best)continue;
      const {x,z,ry,len}=best;
      const width=Math.min(len-.473,2.479);
      if(type==='bath'||type==='toilets') {
        k.window(x,floor+1.771,z,1.612,.913,ry,'street',scheme[1],1);
      } else if(['storage','workshop','packing','office','meeting','design','breakroom','kitchen','paint','skiroom'].includes(type)){
        const title=({kitchen:'MENU',packing:'DISPATCH',skiroom:'TRAILS',design:'SKETCHES'})[type]||'NOTICES';
        // Leave the shelf on the office partition clear of the notice board.
        const dx=k.name==='yard'&&type==='office'&&floor===0?-.836:0;
        k.bulletin(x+dx,floor+1.916,z,dx?1.987:width,1.037,ry,title,n%3);
      } else if(type==='server') k.console(x,floor+1.849,z,width,.833,'SYSTEMS',ry);
      else k.frameArt(x,floor+1.965,z,width,1.146,arts[n%arts.length],ry,scheme[1],k.name==='manor'||k.name==='museum');
    }
  }
  Art.dress.push(k=>{
    const scheme=themes[k.name];
    if(!scheme)return;
    for(const plan of plans.get(k.def.boxes)||[]) {
      thresholds(k,plan,...scheme);
      walls(k,plan,scheme);
    }
  });
})();
