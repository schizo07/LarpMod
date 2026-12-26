// The Marigold at her berth. Coordinate zero is the engine-room floor.
// Cargo, hatches and gangway thresholds follow the original collision boxes.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,tau=2*pi,sides=[-1,1];
  const ink=0x1b2734,iron=0x3c5262,pale=0xb4c0c0,ivory=0xede2c9,brass=0xc9934d;
  const hull=0x285476,navy=0x1b3b52,ochre=0xe9a233,red=0xb23b29,oak=0x865839;
  const mint=0x38b1aa,orange=0xe9612c,warm=0xffce7c,cyan=0x80dce9;
  const circle=new T.TorusGeometry(1,.103,6,24),tyre=new T.TorusGeometry(1,.259,7,22);
  const lightOrange=0xff9946;
  Art.surfaces.push((name,def,b)=>{
    if(name!=='ship')return;
    const [x,y,z,w,h,d,c,f]=b;
    if(f===1&&(c===0x2c6a8f||c===0xf27a1a||c===0x6fa8c9||y===7.3))return null;
    if(c===0x2b4a6b)return [hull,'alloy'];
    if(c===0xe0c341)return [h<=1.4&&!f?navy:ochre,'works'];
    if(c===0x7d858c||c===0x6b6f75)return [h===2.7?0x84939a:0x687784,h===2.7?'alloy':'deck'];
    if(c===0xf0eee8||c===0xe8e2d4)return [ivory,'alloy'];
    if(c===0x8a6f55)return [0xaa8966,'wood'];
    if(c===0x3c6f8f)return [0x426a80,'works'];
    if(c===0xb3392f&&h===7)return [0xb64e38,'works'];
    if(c===0xa7a49c)return [0x9a9392,'concrete'];
    if(h===2.6&&Math.max(w,d)===6&&Math.min(w,d)===2.4)return [c,'works'];
  });
  // Broken enamel starts at a weld or a bolt. Keep the run-off local.
  function streaks(k,x,y,z,w,h,variant,ry=0){
    k.print(x,y-h*.5,z,w,h,'oxide/'+variant,c=>{
      const r=LM.rng(4598+variant*347);
      for(let j=0;j<11;j++){
        const u=r()*487+13,l=13+102*r(),wide=3+12*r();
        for(let i=0;i<7;i++){
          const xx=u+(r()-.5)*wide,hh=l*(.22+.78*r());
          c.fillStyle=['#673a32','#433538','#974e31','#795039','#444046'][i%5];
          c.globalAlpha=.398+r()*.293;
          c.beginPath();c.moveTo(xx,0);c.lineTo(xx+1.1+r()*1.96,1);
          c.lineTo(xx+.264,hh);c.lineTo(xx-.36,hh*.63);c.fill();
        }
        for(let i=0;i<26;i++){
          const px=u+(r()-.5)*27,py=r()*r()*18;
          c.fillStyle=i%3?'#532e26':'#c8874c';
          c.fillRect(px,py,r()*6+1,r()*3+1);
        }
      }
    },ry);
  }
  function compass(k,x,y,z,diameter){
    k.print(x,y,z,diameter,diameter,'compass-rose',c=>{
      c.scale(4,1);c.translate(64,64);c.strokeStyle='#daae65';c.lineWidth=.97;
      for(const r of [35,42,55,60]){c.beginPath();c.arc(0,0,r,0,tau);c.stroke();}
      for(let j=0;j<32;j++) {
        c.rotate(pi/16);
        c.fillStyle='#e0bd72';c.fillRect(-.5,-55,1,j%4?3:8);
        if(j%2)continue;
        const h=j%4?22:j%8?36:48;
        for(const a of sides){
          c.beginPath();c.moveTo(0,-h);c.lineTo(4*a,-7);c.lineTo(0,0);c.closePath();
          c.fillStyle=a<0?'#f8d995':j%8?'#94724f':'#c65b39';c.fill();
        }
      }
      c.fillStyle='#edcb8a';c.beginPath();c.arc(0,0,5,0,tau);c.fill();
    },0,-pi/2);
  }
  function porthole(k,x,y,z,r,angle,lit=false){
    k.at(x,y,z,angle,()=>{
      streaks(k,0,-r*.976,.009,r*1.186,r*.784,lit?1:0);
      k.pipe([0,0,0],[0,0,.054],r*1.108,ink,'paint',20);
      k.mesh(circle,0,0,.058,r,r,r,brass);
      k.print(0,0,.077,1.87*r,1.87*r,'port'+lit,c=>{
        c.scale(4,1);c.translate(64,64);
        c.beginPath();c.arc(0,0,61,0,tau);c.clip();
        const g=c.createLinearGradient(0,-62,0,62);
        g.addColorStop(0,lit?'#945934':'#142a3e');g.addColorStop(.64,lit?'#ffc35d':'#43819c');
        g.addColorStop(1,lit?'#fff3b8':'#163148');c.fillStyle=g;c.fillRect(-64,-64,128,128);
        c.rotate(-.492);
        c.fillStyle='rgba(255,253,224,.36)';c.fillRect(-49,-96,9,192);c.fillRect(-31,-96,25,192);
        c.fillStyle='rgba(241,255,238,.17)';c.fillRect(18,-96,4,192);
        c.strokeStyle='#122531';c.lineWidth=5;c.beginPath();c.arc(0,0,58,0,tau);c.stroke();
      },0,0,true);
      for(let i=0;i<8;i++){
        const a=i*pi/4;
        k.box(Math.sin(a)*r,Math.cos(a)*r,.093,.031,.031,.02,ivory);
      }
      if(lit){k.halo(0,0,.128,warm,r*3.34,.537);k.spill(0,0,.107,warm,.379,1.427,1.334,1.94);}
    });
  }
  function lifering(k,x,y,z,angle){
    k.at(x,y,z,angle,()=>{
      k.box(0,0,.021,.512,.588,.045,iron);
      k.mesh(tyre,0,0,.116,.321,.321,.317,orange);
      k.mesh(circle,0,0,.134,.421,.421,.412,ivory);
      for(let i=0;i<4;i++)k.at(0,0,0,0,()=>{
        k.box(0,.324,.135,.108,.154,.144,ivory);
        k.box(0,.324,.204,.026,.149,.016,ink);
      },0,i*pi/2+.391);
    });
  }
  function bulwark(k,b){
    const [x,y,z,w,h,d,col]=b,len=Math.max(w,d);
    const white=col===0xf0eee8;
    k.at(x,y,z,w>d?0:pi/2,()=>{
      const n=Math.ceil(len/2.977);
      const thick=Math.min(w,d);
      k.box(0,h-.036,0,len+.039,.132,thick+.048,white?navy:ochre,'paint');
      k.box(0,h+.035,0,len+.012,.028,thick+.036,white?brass:ivory);
      k.box(0,.074,0,len,.14,thick+.05,iron);
      k.box(0,h*.669,0,len-.102,.06,thick+.024,white?red:brass);
      for(let i=0;i<=n;i++){
        const u=(i/n-.5)*(len-.113);
        k.box(u,h*.478,0,.108,h-.058,thick+.075,white?iron:pale);
        k.box(u,.142,0,.171,.241,thick+.091,navy);
        if(white) k.box(u,h-.171,0,.062,.066,thick+.101,brass);
      }
    });
  }
  // Windlass wheels, scuppers, belting and the original open cargo hatch.
  function hullPlate(k){
    for(const b of k.def.boxes){
      const [x,y,z,w,h,d,c,f]=b;
      if(!f&&(c===0xe0c341&&h<=1.4||c===0xf0eee8&&y===3&&h===1.1))bulwark(k,b);
      if(!f&&h===2.6&&Math.min(w,d)===2.4&&Math.max(w,d)===6)
        Art.freightDetail(k,x,y,z,6,h,2.4,c,w<d?pi/2:0,['CALYPSO','GOLD LINE','REEF • 32','WESTPORT'][Math.abs(Math.round(x+7*y+z))%4]);
      if((c===0xf0eee8||c===0x7d858c)&&Math.min(w,d)===.38) {
        const head=w===.38?(z===-6.9||x<-20&&z!==-9.8?-1:1):0;
        const dir=w===.38?(head===1?-pi/2:pi/2):0;
        k.at(x,y+h,z,dir,()=>{
          k.box(0,-.038,.186,Math.max(w,d)-.029,.077,.051,ink);
          k.box(0,.004,.134,Math.max(w,d)-.031,.012,.072,ochre);
          for(const a of sides)k.box((Math.max(w,d)*.5-.108)*a,-.037,.216,.134,.051,.019,0xffecae,'lit');
        });
      }
    }
    for(const a of sides) k.at(0,0,9*a,a<0?pi:0,()=>{
      for(const [u,v] of a>0?[[-39.8,34]]:[[-39.8,10],[14,34]]){
        const w=v-u,x=a*(u+v)/2;
        k.box(x,.138,.025,w,.124,.101,ink);
        k.box(x,2.367,.023,w,.138,.086,ivory);
        k.box(x,2.545,.056,w,.092,.139,ochre);
        k.box(x,2.918,.041,w,.151,.132,navy);
        for(let xx=u+1.3;xx<v-.517;xx+=2.906) {
          k.box(a*xx,1.248,.018,.057,2.261,.037,iron);
          if(Math.abs(xx+29.191)>5.4)streaks(k,a*xx,2.322,.013,1.076,.711,Math.abs(Math.floor(xx))%4);
          for(const h of [.376,2.194])k.box(a*xx,h,.048,.123,.063,.042,brass);
        }
      }
      for(const x of [-38.25,-35.75,-22,-16,-4,-1.46,1.08,3.62,6.16,8.7,21,23.5,26,28.5,31]){
        const clear=a===1||x<-13||x>-7&&x<10||x>20;
        if(clear)porthole(k,x*a,1.436,.043,.374,0,x<0);
      }
      k.print(-29.191*a,1.277,.078,10.231,1.961,'marigold',c=>{
        c.textAlign='center';c.fillStyle='#efe1bd';c.font='bold 89px Georgia';c.fillText('MARIGOLD',256,84,472);
        c.font='700 22px Arial';c.fillStyle='#fbbc65';c.fillText('W E S T P O R T     •     1 9 6 8',256,116);
        for(const u of [23,414])c.fillRect(u,107,76,3);
      });
      for(const x of [-37,-23.1,-15,4.661,22.513,32]){
        k.box(x*a,2.701,.073,.521,.161,.121,iron);
        k.box(x*a,2.701,.148,.368,.084,.056,warm,'lit');
        k.halo(x*a,2.69,.209,warm,1.291,.69);
      }
    });
    k.jamb(12,.027,-8.903,4,2.371,.207,pi,iron,ochre);
    k.at(12,0,-9,pi,()=>{
      k.box(0,2.69,.087,4.336,.437,.181,ink);
      k.sign(0,2.691,.186,3.705,.383,'DECK  0   /   CAR HOLD',null,ivory);
      for(const a of sides) {
        k.hazard(2.131*a,1.177,.11,.197,2.311);
        k.lamp(1.574*a,2.963,.234,.819,0,warm,.953,.927);
      }
      for(let j=0;j<4;j++)k.hazard(0,.033,.878+j*.419,2.908,.147,0,-pi/2);
    });
    for(const x of [-20,0,22])lifering(k,x,3.591,-8.733,0);
    for(const x of [-30,-14,10,25])lifering(k,x,3.576,8.737,pi);
    for(const x of [-7,15])for(let j=0;j<4;j++){
      k.at(x,3,0,j*pi/2,()=>{
        k.box(0,.255,5.027,9.971,.292,.072,navy,'works');
        k.box(0,.556,5,10.013,.094,.11,brass);
        for(let i=-4;i<=4;i++) {
          k.box(i*1.04,.243,5.077,.219,.377,.077,iron);
          k.box(i*1.04,.298,5.117,.064,.091,.027,pale);
        }
        k.hazard(0,.234,5.107,2.389,.137);
      });
    }
    for(const a of sides){
      k.box(-1.24,3.011,a*5.533,50.25,.015,.054,ivory);
      for(const x of [-12,-2,10,20]) k.box(x,3.013,a*5.247,.058,.016,.612,ivory);
    }
    k.box(29.973,3.862,0,.069,1.597,7.323,iron,'alloy');
    k.sign(29.918,3.961,0,4.947,.543,'FORECASTLE',navy,ivory,-pi/2);
    for(const a of sides) k.hazard(29.926,4.502,2.824*a,1.546,.244,-pi/2);
    // The stepped collision bow is sealed on the seaward side. Close the
    // two triangular pockets visually without extending the usable deck.
    for(const a of sides){
      k.box(37.047,.733,7.688*a,6.575,4.643,.152,hull,'alloy',0,a*.402);
      k.at(37,0,6.51*a,a<0?pi:0,()=>{
        k.sign(0,4.038,.024,4.027,.585,'MARIGOLD',null,ivory);
        k.box(0,5.83,0,6.081,.172,.173,ivory);
        k.pipe([-2.916,4.844,0],[2.923,4.844,0],.052,ochre);
      });
      k.box(36.927,5.06,a*6.269,5.856,.258,.082,red);
      for(const x of [34.418,35.7,37.235,38.814,39.893])k.box(x,5.332,a*6.282,.073,1.124,.124,iron);
    }
    k.box(41.046,3.431,0,2.049,.204,6.138,ochre);
    k.box(41.047,4.742,0,2.117,.19,6.131,ivory);
    k.box(42.034,1.212,0,.141,.371,6.084,red);
    k.sign(42.055,2.564,0,5.237,.837,'M   0 6',null,ivory,pi/2);
    for(const a of sides) {
      k.box(40.19,1.873,4.691*a,.117,.297,3.303,red);
      k.box(40.239,3.094,4.683*a,.14,.144,3.379,brass);
      k.box(37.057,.323,7.794*a,6.441,.121,.109,ivory,'paint',0,a*.402);
      k.box(37.057,2.864,7.794*a,6.441,.217,.101,ochre,'paint',0,a*.402);
    }
    k.box(40.037,5.86,0,.194,.151,12.764,ivory);
    k.box(39.951,5.059,0,.11,.232,12.641,red);
    k.sign(39.877,5.394,0,3.659,.507,'BOW    01',null,ivory,-pi/2);
  }

  function lifeboat(k,a){
    k.at(-32,6,a*10.34,0,()=>{
      Art.boatHull(k,0,.204,0,0,6.29,1.713,1.049,orange,ivory);
      k.plate(-.24,1.151,0,4.71,.294,1.24,0xdd612e,'alloy',.222);
      k.plate(-.41,1.333,0,2.61,.28,1.039,orange,'works',.208);
      k.sign(-.231,.851,.865*a,2.056,.254,'M  /  02',null,ivory,a<0?pi:0);
      for(const t of sides) {
        const x=t*2.475;
        k.pipe([x,.051,-1.643*a],[x,1.781,-1.643*a],.106,ivory);
        k.beam([x,1.671,-1.643*a],[x,2.391,-.53*a],.179,ivory);
        k.beam([x,2.391,-.53*a],[x,2.391,.251*a],.177,ivory);
        k.pipe([x,2.371,0],[x,1.222,0],.027,iron,'paint',6);
        k.pipe([x-.107,2.277,0],[x+.107,2.277,0],.136,iron);
        k.box(x,1.428,-1.251*a,.204,.183,.934,iron);
        k.box(t*1.117,1.317,0,.103,.031,1.245,ivory);
      }
    });
  }
  function pennants(k,a,b,sag,count){
    k.cable(a,b,sag,.024,ink,'paint',20);
    for(let j=1;j<count;j++){
      const t=j/count,loc=a.map((x,i)=>x+(b[i]-x)*t-(i===1?4*t*(1-t)*sag:0));
      const color=[red,ivory,ochre,hull][j%4];
      k.at(...loc,.13*Math.cos(j),()=>{
        for(let i=0;i<5;i++)k.box(i*.077,-.108-i*.118,.028*Math.sin(i),.697-.121*i,.128,.033,i===2?brass:color);
      },.134*Math.sin(j),.062*Math.sin(3*j));
    }
  }
  function tower(k,root){
    for(const s of sides) {
      lifeboat(k,s);
      // Half deck, accommodation deck, wheelhouse. Align outer and inner
      // skins of each opening, and leave the actual glass opaque to shots.
      for(const [y,w,z,doors] of [[3,12,6,2],[6,10,5,null]]){
        k.at(-32,y,z*s,s<0?pi:0,()=>{
          k.box(0,2.556,.041,w,.238,.122,navy);
          k.box(0,2.382,.053,w,.063,.091,red);
          if(doors) {
            k.jamb(doors*s,.027,-.103,1.4,2.17,.212,0,iron,brass);
            k.sign(doors*s,2.517,.114,1.936,.232,'MESS DECK',null,ivory);
          }
          for(const x of doors?[-4.666,-2.63,-.519,4.253]:[-3.651,-1.201,1.201,3.651]) {
            porthole(k,s*x,1.544,.016,.394,0,true);
            porthole(k,s*x,1.544,-.212,.394,pi);
          }
          for(const [u,v] of doors?[[-5.99,1.187],[2.822,5.99]]:[[-5,5]]){
            k.box(s*(u+v)/2,.276,.032,v-u,.552,.087,hull,'alloy');
            k.box(s*(u+v)/2,.623,.059,v-u,.042,.072,red);
          }
        });
      }
      for(const y of [3,6]){
        const w=y===3?12:10,h=y===3?2.3:2.2;
        k.at(-32+s*w*.5,y,0,s*pi/2,()=>{
          if(s===1){
            k.jamb(0,.02,-.104,y===3?1.6:1.4,h-.021,.227,0,iron,ochre);
            k.sign(0,2.517,.089,3.683,.306,y===3?'MESS   /   DECK 01':'CABINS   /   02',navy,ivory);
            k.console(1.348,1.417,.043,.383,.52,'IN',0,mint);
          }
          for(const d of sides){
            k.box(d*w*.312,.33,.026,w*.336,.652,.068,navy,'alloy');
            k.box(d*w*.312,.654,.086,w*.336,.059,.04,red);
            porthole(k,d*w*.258,1.676,.028,.405,0,true);
            k.lamp(d*w*.398,2.316,.084,.814,0,warm,.651,.509);
          }
          k.box(0,2.643,.034,w-.241,.109,.193,iron);
        });
      }
      for(const [y,x,w] of [[6,-31.9,15.8],[9,-32,12]]) {
        k.box(x,y-.147,8.861*s,w,.303,.161,ivory);
        k.box(x,y-.134,8.954*s,w-.127,.083,.043,red);
        for(let j=-1;j<=1;j++)k.lamp(x+j*4.417,y-.411,8.328*s,.977,0,warm,.619,pi/2);
      }
      k.at(-32,9,5*s,s<0?pi:0,()=>{
        k.jamb(0,.017,-.103,1.2,2.284,.193,0,iron,ochre);
        for(const a of sides){
          k.window(2.281*a,1.655,.003,3.174,1.168,0,'street',iron,3);
          k.window(2.281*a,1.655,-.204,3.174,1.168,pi,'glazing',navy,3);
          k.box(2.298*a,.548,.049,3.24,.252,.068,red);
        }
        k.box(0,2.464,.061,7.997,.124,.082,navy);
        k.lamp(0,2.529,.152,.731,0,warm,.353,.439);
        k.sign(0,2.838,.262,4.883,.295,'MARIGOLD   •   BRIDGE',navy,ivory);
      });
      k.at(-32+4*s,9,0,s*pi/2,()=>{
        k.window(0,1.657,.009,9.441,1.194,0,'street',iron,8);
        k.window(0,1.657,-.217,9.467,1.211,pi,'glazing',iron,8);
        k.box(0,.581,.039,9.71,.334,.144,red);
        k.box(0,2.467,.042,9.71,.117,.118,navy);
        if(s===1) {
          k.sign(0,2.857,.223,5.073,.277,'WESTPORT MARINE',navy,ivory);
          k.lamp(0,2.482,.144,1.875,0,warm,.55,.384);
        }
      });
      k.box(-32,12.046,s*4.963,8.54,.146,.381,navy);
      k.box(-32,12.038,5.178*s,8.546,.044,.024,ochre);
      k.cyl(-28.473,12.369,4.777*s,.162,.608,iron);
      const nav=s===1?0x75ffc7:0xff514b;
      k.cyl(-28.473,12.741,4.777*s,.107,.222,nav,'lit');
      k.halo(-28.473,12.78,4.777*s,nav,1.672,1.381);
      k.cable([-31.487,17.491,3.479],[-35.936,12.084,4.677*s],.337,.026,ink);
    }
    // Marigold emblem, cowl and bells above the wheelhouse.
    k.at(-31.5,12,0,0,()=>{
      for(const y of [.16,2.505,3.411,3.956])k.box(0,y,0,3.166,.137,3.74,navy);
      for(const a of sides) {
        k.vent(0,1.489,1.836*a,2.27,1.621,a===1?0:pi,12);
        k.vent(1.539*a,1.489,0,2.81,1.685,a*pi/2,12);
        k.cyl(0,4.093,.843*a,.79,.397,ink,'alloy',20);
        k.cyl(0,4.324,.843*a,.84,.151,red,'paint',20);
        k.cyl(0,4.427,.843*a,.725,.09,ink,'paint',20);
      }
      k.box(0,4.776,3.534,5.67,.094,.151,ivory);
      k.box(0,5.794,3.534,2.337,.116,.155,brass);
      k.pipe([0,5.977,3.523],[0,8.181,3.523],.077,iron);
      k.cyl(0,8.243,3.523,.12,.159,lightOrange,'lit');
      k.halo(0,8.243,3.523,lightOrange,1.517,.831);
      k.cyl(-3.597,.723,-2.867,.134,1.51,iron);
      k.cyl(-3.597,1.468,-2.867,.321,.275,ivory);
    });
    Art.rotor(k,root,-35.097,13.714,-2.867,0,.68,p=>{
      p.plate(0,0,0,3.081,.373,.29,ivory);
      p.box(0,0,.158,2.874,.128,.033,red);
    },pi/2);
    pennants(k,[-31.491,17.707,3.512],[4,11.627,7.218],2.11,27);
    pennants(k,[4,11.627,7.218],[24,11.677,7.218],1.438,16);
  }

  function machinery(k,root){
    for(const s of sides){
      k.at(-33,0,s*3,s<0?pi:0,()=>{
        k.box(0,.193,.024,6.146,.33,.112,ink,'deck');
        for(let j=-2;j<=2;j++){
          const x=j*1.112;
          k.plate(x,.987,.046,1.061,1.154,.142,0x4a776d,'alloy',.12);
          k.pipe([x,.796,.074],[x,.796,.164],.386,iron,'paint',14);
          k.mesh(circle,x,.796,.167,.318,.318,.296,brass);
          k.pipe([x,.796,.159],[x,.796,.195],.236,navy,'paint',16);
          k.box(x,1.356,.131,.62,.059,.071,mint,'lit');
          for(const a of sides){
            k.pipe([x+a*.377,.454,.158],[x+a*.377,1.288,.158],.037,pale);
            k.cyl(x+a*.279,1.692,.173,.133,.209,ochre,'paint',8);
          }
        }
        k.pipe([-3.091,1.714,.177],[3.091,1.714,.177],.118,red,'works');
        k.spill(0,1.644,.572,mint,.821,4.113,2.573,3.417);
        k.hazard(0,.264,.117,5.847,.113);
      });
      k.at(-33+s*3,0,0,s*pi/2,()=>{
        k.box(0,.872,.051,5.886,1.631,.12,iron,'alloy');
        for(const a of sides) {
          k.vent(a*2.216,1.137,.149,1.106,.88,0,8);
          k.console(a*2.218,.551,.141,1.134,.32,'FLOW',0,cyan);
          k.pipe([a*1.314,.185,.141],[a*1.314,1.787,.141],.086,ochre);
        }
        k.pipe([0,.913,.119],[0,.913,.216],.812,ink,'paint',24);
        k.mesh(circle,0,.913,.203,.762,.762,.762,brass);
        k.board(0,2.064,-.476,3.128,.304,'TWIN DIESEL   /   06',0,navy,ivory,true);
        k.spill(0,.871,.794,warm,.571,2.413,2.214,3.117);
      });
      Art.rotor(k,root,-33+s*3.267,.913,0,s*pi/2,s*1.028,p=>{
        for(let j=0;j<8;j++)p.at(0,0,0,0,()=>{
          p.blade(0,.124,0,.283,.567,0,.127,pale);
          p.box(0,.463,.034,.038,.361,.058,red,'paint',0,0,.293);
        },0,j*pi/4);
        p.pipe([0,0,-.094],[0,0,.112],.211,red);
        p.pipe([0,0,.098],[0,0,.146],.098,brass,'paint',8);
      });
      for(const x of [-32.111,-34.136]) {
        k.cyl(x,2.237,s*1.476,.489,.399,ink);
        k.cyl(x,2.439,s*1.476,.573,.092,red);
      }
    }
  }
  function hold(k,root){
    machinery(k,root);
    for(const [x,left,right] of [[-23,'ENGINE ROOM','HOLD   01'],[4,'HOLD   01','CAR HOLD'],[30,'CAR HOLD','FOREPEAK']]){
      k.jamb(x,.026,0,1.6,2.176,.221,pi/2,navy,ochre);
      for(const a of sides) k.at(x+a*.101,0,0,a*pi/2,()=>{
        k.sign(0,2.453,.057,2.932,.323,a===1?left:right,navy,ivory);
        for(const s of sides){
          const t=3.876*s;
          k.box(4.802*s,.345,.024,7.902,.661,.066,iron,'alloy');
          k.box(4.861*s,.713,.036,7.742,.061,.069,ochre);
          k.hazard(1.048*s,1.074,.057,.202,2.018);
          k.lamp(1.761*s,2.239,.133,.853,0,warm,.712,.181);
          k.vent(t,1.553,.046,2.031,1.131);
          k.console(5.964*s,1.398,.071,.902,.553,'PRESSURE',0,mint);
          for(let i=0;i<3;i++){
            const u=(6.943+i*.263)*s;
            k.pipe([u,.083,.109],[u,2.634,.109],.082,i===1?red:iron,'works');
            for(const y of [.297,1.684,2.208])k.cyl(u,y,.109,.099,.062,brass,'paint',8);
          }
          k.box(4.783*s,2.608,.061,7.942,.172,.21,ink);
        }
      });
    }
    for(const s of sides){
      for(const [u,v] of s===1?[[-39.69,33.907]]:[[-39.69,9.953],[14.027,33.907]]){
        const len=v-u,mid=(u+v)/2;
        k.at(mid,0,s*8.8,s===1?pi:0,()=>{
          k.box(0,.288,.026,len,.559,.072,navy,'alloy');
          k.box(0,.579,.058,len,.086,.083,ivory);
          k.box(0,.686,.054,len,.081,.057,ochre);
          for(let j=0;j<2;j++) {
            k.pipe([-len/2,2.203+.263*j,.179],[len/2,2.203+.263*j,.179],.09,j?iron:red,'works');
          }
          const n=Math.ceil(len/3.4);
          for(let i=0;i<n;i++){
            const x=(i+.5-n/2)*len/n;
            k.box(x,1.347,.014,.123,2.642,.187,iron);
            k.box(x,2.353,.187,.168,.512,.294,ink);
            k.box(x,2.363,.341,.103,.356,.036,brass);
            if(i%2===0) k.lamp(x,1.902,.203,.765,0,cyan,.731,.341);
            if(i%3===1)k.vent(x+.879,1.474,.023,1.29,.573);
          }
        });
      }
      for(const [x,len] of [[-16,45.91],[17,25.69]]) {
        k.pipe([x-len*.5,2.556,s*2.567],[x+len*.5,2.556,s*2.567],.099,iron,'works');
        k.pipe([x-len*.5,2.534,s*2.211],[x+len*.5,2.534,s*2.211],.072,s<0?red:ochre,'works');
      }
      for(let i=0;i<14;i++){
        const x=-37+5*i;
        const short=s===1&&x>-19&&x<-14||s===-1&&x>22&&x<26;
        const len=short?5.768:8.477;
        k.box(x,2.636,s*len*.5,.123,.147,len,iron);
        k.box(x,2.442,s*2.379,.127,.089,.781,pale);
        k.lamp(x,2.446,s*4.521,1.527,pi/2,i%3===0?cyan:warm,.674,pi/2);
        k.spill(x,.38,s*4.776,i%3===0?cyan:warm,.401,3.624,2.788,3.857);
      }
      k.box(.319,.029,s*1.287,59.221,.011,.081,ivory);
      for(let j=0;j<10;j++)k.box(-19.574+j*5,.03,s*1.574,2.467,.017,.069,ochre);
      for(const u of [8.09,13.227,18.364,23.501,28.638]) {
        k.box(u,.032,s*3.987,.086,.012,4.993,ivory);
      }
    }
    for(const [x,s] of [[-14.181,1],[22.181,-1]])k.at(x,0,6.9*s,s*pi/2,()=>{
      k.box(0,1.329,.013,1.574,2.572,.063,iron,'alloy');
      k.sign(0,1.648,.053,1.413,.621,'DECK  01',navy,ivory,0,true);
      k.vent(0,.861,.06,1.193,.671);
      k.lamp(0,2.222,.131,.874,0,warm,.457);
    });
    for(const x of [-17,-6,18]) k.sign(x,.039,0,2.142,.632,x<0?'HOLD  01':'HOLD  02',null,ivory,x===-6?pi/2:-pi/2,false,-pi/2);
    k.spill(12,.537,-6.9,0xffb171,.962,4.723,3.611,5.135);
    k.sunPatch(12,.05,-8.71,3.8,4.767,0,0xffab69,2);
  }
  function accommodations(k){
    for(const a of sides) {
      for(const x of [-34.5,-29.5]) {
        k.jamb(x,6.025,a*1,1.2,2.073,.227,0,oak,brass);
        k.at(x,6,.893*a,a<0?0:pi,()=>{
          const n=(x<-32?1:2)+(a===1?2:0);
          k.sign(0,2.374,.065,1.772,.251,'CABIN   0'+n,navy,ivory);
          k.lamp(1.579,1.787,.051,.446,0,warm,.381,.543);
        });
        k.at(x,6,4.778*a,a===1?pi:0,()=>{
          k.dado(0,.023,0,4.588,0,hull,brass,.823);
          k.box(0,2.368,.117,4.626,.117,.262,oak);
          for(const s of sides)k.box(1.736*s,1.678,.053,.249,1.332,.139,red,'carpet');
          k.lamp(0,2.267,.136,1.448,0,warm,.731,pi/2);
          k.spill(0,.658,1.621,warm,.476,2.612,2.125,2.473);
        });
        k.frameArt(-32+a*.114,7.667,(x===-34.5?-1:1)*2.959,1.874,.892,x<-32?'shore':'seaport',a*pi/2,brass);
      }
      k.at(-32,3,5.782*a,a<0?0:pi,()=>{
        for(const [u,v] of [[-5.819,1.227],[2.792,5.817]])k.dado((u+v)*.5*-a,.027,0,v-u,0,navy,brass,.824);
        k.box(0,2.49,.048,11.539,.207,.144,oak,'wood');
      });
      k.at(-32+5.777*a,3,0,-a*pi/2,()=>{
        for(const s of sides){
          k.dado(3.329*s,.026,0,4.832,0,hull,brass,.818);
          k.frameArt(3.03*s,1.679,.029,3.29,1.325,s<0?'seaport':'shore',0,oak,true);
        }
        if(a<0)k.clock(0,1.575,.023,.608,0,brass);
      });
      k.at(-32+3.781*a,9,0,-a*pi/2,()=>{
        k.box(0,.423,.027,9.486,.807,.057,navy);
        k.box(0,.934,.049,9.449,.119,.128,brass);
        k.box(0,2.499,.073,9.411,.311,.154,ink);
        for(let i=-2;i<=2;i++)k.console(i*1.832,2.502,.172,1.389,.237,['WIND','DEPTH','HEADING','PORT','SPEED'][i+2],0,i%2?cyan:warm);
      });
    }
    for(const s of sides) {
      k.box(-32,11.549,s*4.609,7.279,.069,.102,iron);
      k.box(-32,11.516,s*4.589,7.238,.024,.097,warm,'lit');
      k.spill(-31.47,10.647,s*3.762,warm,.532,4.527,2.431,2.641);
      k.spill(-28.639,10.315,s*1.868,cyan,.451,2.528,1.773,2.441);
    }
    k.rug(-32,3.036,0,6.743,5.643,navy,0,brass);
    k.rug(-32,9.018,0,4.056,6.812,navy,0,brass);
    compass(k,-32,9.044,0,3.119);
    compass(k,-32,3.069,0,3.267);
    k.at(-28.934,9,0,-pi/2,()=>{
      k.box(0,.497,.021,6.082,.927,.127,navy,'alloy');
      k.box(0,.964,.046,6.099,.146,.222,oak,'wood');
      for(const a of sides){
        k.console(a*1.729,.748,.143,1.349,.266,'NAVIGATION',0,cyan);
        k.vent(a*1.723,.357,.13,1.219,.381,0,4);
        k.pipe([a*2.77,1.031,0],[a*2.77,1.357,.093],.043,brass);
        k.pipe([a*2.83,1.381,.112],[a*2.681,1.381,.112],.073,red);
        k.cyl(a*2.77,1.047,.025,.142,.09,iron);
        k.lamp(a*2.675,.773,.161,.384,0,warm,.59);
      }
      k.at(-.829,.643,.206,0,()=>{
        k.mesh(circle,0,0,.078,.266,.266,.26,brass);
        for(let i=0;i<8;i++)k.at(0,0,.078,0,()=>{
          k.box(0,.147,0,.026,.365,.031,oak);
          k.cyl(0,.318,0,.019,.059,brass,'paint',6);
        },0,i*pi/4);
        k.pipe([0,0,-.135],[0,0,.151],.072,brass);
      });
      k.pipe([.753,.634,.087],[.753,.634,.152],.161,brass);
      k.pipe([.753,.634,.151],[.753,.634,.166],.132,ivory);
      k.beam([.753,.634,.181],[.692,.703,.181],.019,red);
    });
  }

  function handling(k){
    for(const x of [4,24]){
      k.at(x,3,7.2,0,()=>{
        k.cyl(0,.266,0,.682,.504,navy,'works',16);
        k.cyl(0,.607,0,.611,.171,ochre,'paint',16);
        for(const h of [.918,2.439,4.287,6.398,7.864])k.box(0,h,0,.941,.157,.947,iron);
        k.box(0,1.687,0,1.239,1.406,1.249,navy,'works');
        k.console(0,1.721,-.663,.809,.413,x===4?'DERRICK 01':'DERRICK 02',pi,cyan);
        k.hazard(0,1.211,-.648,1.152,.129,pi);
        for(const s of sides){
          k.box(.244*s,5.123,.438,.071,5.334,.102,ink);
          k.truss(.317*s,7.613,-4.774,10.492,.884,.196,ochre,10,pi/2);
          k.beam([.297*s,7.811,.291],[.297*s,10.634,-.251],.147,ochre);
          k.pipe([.297*s,10.563,-.227],[.326*s,7.961,-9.871],.033,ink);
          k.pipe([.297*s,10.558,-.226],[.326*s,7.946,.471],.033,iron);
        }
        for(let j=0;j<13;j++) k.box(0,2.691+j*.396,.469,.496,.046,.076,ivory);
        k.box(0,10.683,-.251,.841,.172,.279,iron);
        k.cyl(0,10.862,-.242,.109,.217,0xff513a,'lit');
        k.halo(0,10.954,-.242,0xff5033,1.384,.837);
        // The hook stays stowed above the jump arcs.
        k.box(0,7.109,-8.919,.931,.247,1.112,iron);
        for(const s of sides)k.pipe([s*.224,7.104,-8.919],[s*.146,6.048,-8.919],.026,ink);
        k.box(0,5.989,-8.919,.438,.344,.414,ochre);
        k.mesh(circle,0,5.651,-8.919,.194,.194,.187,ink);
        k.lamp(0,7.069,-4.446,1.707,pi/2,warm,.651,pi/2);
        k.spill(0,1.738,-6.771,warm,.546,4.617,6.945,5.472);
      });
    }
    k.at(7,0,-17,0,()=>{
      for(const a of sides){
        for(const s of sides){
          k.at(a*5,0,s*5,0,()=>{
            k.box(0,.379,0,1.047,.758,1.043,iron,'works');
            for(const y of [1.647,5.523,10.182,11.832])k.box(0,y,0,.941,.176,.937,navy);
            for(let i=0;i<4;i++)k.at(0,0,0,i*pi/2,()=>{
              k.hazard(0,1.119,.421,.809,.573);
              k.box(.318,6.716,.394,.083,10.187,.099,brass);
              k.box(-.318,6.716,.394,.083,10.187,.099,brass);
              k.sign(0,4.7,.413,.478,.613,a>0?'B':'A',navy,ivory);
            });
          });
          k.beam([5*a,9.693,5*s],[5*a,12.24,2.584*s],.233,ochre);
          k.beam([5*a,10.019,5*s],[2.579*a,12.228,5*s],.192,iron);
          k.lamp(5*a,9.422,4.441*s,.768,s>0?pi:0,warm,.57,.377);
          k.spill(5*a,1.568,4.418*s,warm,.377,3.42,5.945,3.421);
        }
        k.truss(5*a,12.501,0,14.061,1.091,.883,ochre,13,pi/2);
        k.truss(0,12.548,5*a,10.877,1.167,.682,ochre,9);
        k.sign(0,12.484,5.397*a,5.483,.871,'PORT     06',navy,ivory,a<0?pi:0);
        k.box(0,12.337,1.571*a,10.553,.628,.48,navy,'works');
        k.box(0,10.773,1.497*a+.51,4.126,.274,.23,ochre);
        k.window(0,11.411,1.511*a+.51,3.632,.818,a<0?pi:0,'lit',iron,4);
      }
      k.hazard(0,10.583,.5,3.921,.741,0,pi/2);
      k.lamp(0,10.421,.514,2.031,0,warm,.617,pi/2);
    });
  }
  function shed(k){
    k.at(-22,0,-30,0,()=>{
      for(const a of sides){
        for(const s of sides) {
          k.box(11.957*s,3.509,6.956*a,.257,7.084,.269,navy,'works');
          k.box(11.967*s,.323,6.964*a,.36,.647,.344,ink);
        }
        k.at(0,0,7*a,a===1?0:pi,()=>{
          k.box(0,6.941,.074,24.652,.149,.341,navy);
          k.box(0,6.787,.031,24.55,.059,.228,brass);
          for(const i of [-2,-1,1,2]){
            const x=i*4.52;
            k.window(x,5.376,.014,4.197,1.719,0,i<0?'street':'lit',iron,4);
            k.box(x,4.399,.098,4.384,.104,.214,navy);
            k.window(x,5.376,-.213,4.197,1.697,pi,'out',iron,4);
          }
          for(const i of [-1,1]) {
            k.box(i*2.588,3.451,.021,.194,6.88,.278,iron);
            k.box(i*6.844,3.453,.021,.141,6.871,.136,navy);
            k.box(i*11.428,3.453,.031,.151,6.87,.142,navy);
          }
          for(const u of [-9.83,-7.073,7.26,10.377])streaks(k,u,4.361,.026,1.891,1.326,Math.floor(Math.abs(u))%4);
          const bays=a===1?[[-11.747,-2.498],[2.498,11.747]]:[[-11.747,-8.803],[-7.185,11.747]];
          for(const [u,v] of bays){
            k.box((u+v)/2,.46,.019,v-u,.898,.121,navy,'brick');
            k.box((u+v)/2,.943,.093,v-u,.085,.073,ivory);
          }
          k.sign(0,5.566,.071,4.576,1.749,'FREIGHT  06',navy,ivory);
        });
        k.at(12*a,0,0,a*pi/2,()=>{
          for(const s of sides) {
            k.window(3.465*s,5.226,.033,5.934,1.824,0,'street',navy,5);
            k.box(3.694*s,.466,.061,5.591,.934,.123,navy,'brick');
            k.vent(3.476*s,2.211,.059,3.631,1.493);
            k.lamp(3.472*s,3.236,.071,1.842,0,warm,.741,.495);
          }
          k.box(0,6.913,.093,14.387,.193,.274,navy);
          if(a<0) k.sign(0,3.659,.032,4.471,.672,'BAY   6',ink,ivory);
        });
        k.hazard(a*2.71,1.932,7.109,.266,3.674);
        k.lamp(1.687*a,4.448,7.297,1.144,0,warm,.667,1.127);
        for(let i=0;i<4;i++)k.box(a*(3.371+i*2.449),3.394,-6.771,.15,6.694,.142,iron);
        k.box(4.63*a,.033,0,.079,.021,13.553,ochre);
      }
      k.jamb(0,.024,6.917,5,4.481,.227,0,ink,ochre);
      k.jamb(8,.026,-6.901,1.6,2.273,.218,pi,navy,ochre);
      k.jamb(11.899,.027,0,1.6,2.273,.211,pi/2,navy,ochre);
      k.box(0,4.563,7.257,5.779,.232,.653,iron);
      for(let i=-2;i<=2;i++)k.box(0,.04,7.767+i*.434,4.843,.012,.163,ivory);
      for(const z of [-4.5,0,4.5]) {
        k.truss(0,6.484,z,23.516,.787,.221,iron,17);
        for(const x of [-8,-3,3,8]) {
          k.lamp(x,5.914,z,1.913,0,warm,.686,pi/2);
          k.spill(x,1.031,z,warm,.432,4.769,5.477,4.139);
        }
      }
      k.at(-8.91,3.6,-3.78,0,()=>{
        k.jamb(-.09,.018,-.12,1.2,2.067,.201,0,iron,ochre);
        k.window(-1.731,1.493,0,1.792,1.131,0,'lit',navy,2);
        k.window(1.671,1.493,0,1.813,1.131,0,'lit',navy,2);
        k.board(0,2.523,.092,4.718,.38,'HARBOUR MASTER',0,iron,ivory,true);
        k.lamp(0,2.365,-1.437,1.677,0,warm,.753,pi/2);
        k.bulletin(.683,1.667,-2.984,2.711,1.26,0,'SAILINGS',14);
      });
      k.sign(.247,2.572,-6.768,8.847,2.417,'WESTPORT   /   06',navy,ivory);
      k.box(0,7.429,0,24.689,.266,.227,navy);
      for(const x of [-9.167,-5.167,5.167,9.167]){
        k.box(x,7.563,1.987,2.319,.487,2.147,iron,'works');
        k.vent(x,7.59,3.096,1.972,.369,0,4);
      }
    });
  }

  function wharf(k){
    for(const b of k.def.boxes){
      const [x,y,z,,,d,c]=b;
      if(c!==0x2b2b2b||d!==.5)continue;
      k.cyl(x,y+.223,z,.384,.444,ink,'works',12,.243);
      k.cyl(x,y+.573,z,.356,.117,ochre,'paint',12);
      k.box(x,.032,z,.807,.05,.79,iron,'deck');
      for(const s of sides)k.box(x+s*.315,.079,z,.087,.051,.659,ivory);
    }
    for(const a of sides){
      k.at(54.654*a,0,-24.61,-a*pi/2,()=>{
        k.box(0,1.105,0,30.451,.123,.368,iron);
        k.box(0,.84,.088,30.366,.092,.074,ochre);
        for(let j=-2;j<=2;j++){
          k.box(j*6,.633,.073,.213,1.242,.179,navy);
          k.box(j*6,.937,.166,.139,.17,.076,warm,'lit');
        }
      });
    }
    for(let i=-5;i<=5;i++){
      const x=i*10.658;
      k.box(x,1.099,-39.857,10.651,.136,.398,navy);
      k.box(x,.857,-39.678,10.661,.083,.09,ochre);
      k.box(x,.574,-39.691,.163,1.158,.112,iron);
      k.lampPost(x,1.109,-39.857,5.26,warm);
    }
    for(let j=0;j<2;j++){
      const edge=j===0?-23.17:28.36;
      k.box(edge,.022,-15.584,43.519,.014,.088,ivory);
      for(let i=-5;i<=5;i++)k.box(edge+3.863*i,.021,-19.86,1.912,.015,.127,ochre);
    }
    for(let i=0;i<=4;i++)k.box(32.421+i*3.223,.021,-30,.099,.012,5.813,ivory);
    k.window(-4,1.448,-34.997,2.823,1.043,0,'lit',navy,3);
    k.sign(-4,2.309,-34.974,3.147,.294,'PORT CONTROL',navy,ivory);
    k.lamp(-4,2.549,-34.839,1.589,0,warm,.628,.754);
    for(const s of sides) k.window(-4+s*2.003,1.456,-36.479,2.338,1.059,s*pi/2,'street',iron);
    k.box(-4,2.847,-36.49,4.69,.103,3.733,navy);
    k.cyl(-4,3.117,-36.49,.109,.47,iron);
    k.cyl(-4,3.446,-36.49,.143,.237,0xff9651,'lit');
  }
  function harbor(k,root){
    Art.sea(k,root,-1.589,0x12384f,0x4f9cae);
    Art.gulls(k,root,-6,16,19,23.5,11);
    k.backdrop(()=>{
      for(let i=-5;i<=5;i++){
        const x=i*14.611,z=-57-k.r()*22;
        const w=10.631+k.r()*3.126,h=6.27+k.r()*6.231;
        k.box(x,h*.5-1,z,w,h,14.683,i%2?0x815148:0x718598,'works');
        k.roof(x,h-1,z,w+.42,15.047,2.669,iron,'works',0,navy);
        k.window(x,h-3.019,z+7.347,w-.794,1.977,0,i%2?'lit':'street',iron,7);
        if(!(i%3))Art.stack(k,x-3,-1,z-8.421,19+k.r()*9,1.311,red,false);
      }
      k.box(0,-.643,-64,164,1.172,48,0x76665a,'concrete');
      for(const a of sides) {
        k.box(72*a,-.867,-20.561,33.977,1.652,38,iron,'works');
        Art.crane(k,67*a,0,-14.35,a>0?-1.004:pi*.412,1.41,ochre);
        Art.crane(k,47*a,0,-49.157,a>0?.264:pi-.51,1.308,red);
        for(let j=0;j<4;j++) Art.tank(k,a*(61+4.618*j),0,-27.268-2.573*j,2.617,7.844+k.r()*4,ivory,red);
      }
      Art.tug(k,-17,-1.579,42,-.199,1.14,navy);
      Art.tug(k,55,-1.579,21,pi+.205,.818,red);
      Art.lighthouse(k,44,-1.59,72,.914);
      for(let j=0;j<9;j++)Art.rock(k,48+4.19*j,-1.316,70-j*1.27,3+k.r()*2,.86+1.91*k.r(),4.11,0x665a5b);
      for(let i=-2;i<=2;i++) Art.buoy(k,22.9*i,-1.588,21+Math.sin(i)*5.63,i>0?mint:red,.845);
    });
  }
  Art.worlds.ship={
    sky:['seaport',0x457ea6,0x49768a,.014,2,1.367,.326,1,'inland'],
    light:{hemi:[0xf1e5ed,0x838596,.892],sun:[0xffc07d,1.126,[13,19,24]],fog:[0xedb58e,29,119]},
    build(k,w,root){
      harbor(k,root);
      hullPlate(k);tower(k,root);handling(k);
      hold(k,root);accommodations(k);
      shed(k);wharf(k);
    }
  };
})();
