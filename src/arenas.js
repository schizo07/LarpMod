// Roof arcs and throw lanes keep their exact extents. All large landmarks
// stand beyond the perimeter. The ring reads by colour, lip and tread.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM;
  const pi=Math.PI,tau=2*pi, sides=[-1,1],ink=0x151c29,iron=0x394658,steel=0x78818a;
  const ivory=0xf4e7c8,amber=0xf3aa38,red=0xbf5233,warm=0xffbe6d;
  const teal=0x278881,ochre=0xc97343,cyan=0x68f6ff,pink=0xff4a8d,violet=0x493b6e;
  const sphere=new T.SphereGeometry(1,13,8);
  const edge={gym:pink,court:0x68e1be,switchyard:amber};
  const trim={gym:0xff5779,court:0x4edbc6,switchyard:0xffaa27};
  Art.surfaces.push((name,def,[x,y,z,w,h,d,c,f],kind)=>{
    if(name==='bakery' && f===1 && Math.abs(z)===12.5 && h===4)return null;
    if(!edge[name])return;
    if(f===1 && (y===-1 || h===3.2 || name==='switchyard' && h===1.9))return null;
    if(f===1 && c===trim[name])return [edge[name],'none'];
    if(name==='gym'){
      if(y<0)return [0x444259,'deck'];
      if(!f)return [h===3?0x33304e:c,'alloy'];
    }
    if(name==='court'){
      if(y<0)return [0xc0ae89,'stone'];
      if(h===3 && !f)return [0xb77051,'brick'];
      if(!f&&h<2.21&&kind==='metal')return [0xe7c092,'stone'];
    }
    if(name==='switchyard' && y<0) return [0xbbae98,'concrete'];
  });
  function courseEdges(k) {
    const color=edge[k.name],market=k.name==='court';
    for(const [x,y,z,w,h,d,c,f] of k.def.boxes){
      if(f||h>=3||y+h<=.1||w>14||d>14||w<.32||d<.32)continue;
      const top=y+h, step=w===.4||d===.4;
      if(step) {
        k.box(x,top+.007,z,w-.011,.011,d-.011,market?0xc29973:0x5a6172,market?'stone':'deck');
        for(const s of sides)k.box(x+(w===.4?s*.167:0),top+.016,z+(d===.4?s*.167:0),w===.4?.039:w-.012,.008,d===.4?.039:d-.012,color);
      }else{
        for(const a of sides) {
          k.box(x+a*(w/2-.048),top+.017,z,.084,.016,d-.033,color);
          k.box(x,top+.017,z+a*(d/2-.048),w-.103,.016,.084,color);
          if(!market) {
            k.box(x+a*(w/2+.018),top-.062,z,.048,.053,d+.03,color,'lit');
            k.box(x,top-.062,z+a*(d/2+.018),w+.031,.053,.048,color,'lit');
          }
        }
      }
    }
  }
  function quarters(k,draw){for(let j=0;j<4;j++)k.at(0,0,0,j*pi/2,()=>draw(j));}
  function floorRing(k,x,y,z,r,width,color,style='paint'){
    const g=new T.RingGeometry(r-width,r,64);
    k.mesh(g,x,y,z,1,1,1,color,style,-pi/2); g.dispose();
  }
  function freight(k,x,y,z,w,h,d,color,ry=0,code='R  /  09',wheels=true){
    k.at(x,y,z,ry,()=>{
      for(const s of sides) {
        k.at(0,0,0,s>0?0:pi,()=>{
          const side=d/2;
          k.box(0,.147,side+.011,w-.041,.266,.065,ink);
          k.box(0,h-.182,side+.029,w-.017,.151,.091,iron);
          const n=Math.max(4,Math.round(w/.336));
          for(let j=1;j<n;j++)k.box((j/n-.5)*w,h*.515,side+.023,.064,h-.524,.072,color,'works');
          k.box(0,h*.531,side+.061,w*.581,.821,.033,color,'works');
          k.sign(0,h*.517,side+.082,w*.516,.48,code,null,ivory,0,false);
          for(const t of sides) {
            k.box(t*(w*.5-.068),h*.49,side+.022,.125,h-.04,.083,iron);
            k.box(t*(w*.5-.1),.359,side+.066,.167,.085,.027,amber);
            if(wheels && h>1.347 && w>3){
              k.pipe([t*(w*.5-.692),.289,side+.029],[t*(w*.5-.692),.289,side+.097],.262,ink,'paint',12);
              k.pipe([t*(w*.5-.692),.289,side+.099],[t*(w*.5-.692),.289,side+.111],.131,steel,'paint',10);
            }
          }
          k.hazard(0,.238,side+.06,w*.397,.107);
        });
        k.at(w*.5*s,0,0,s*pi/2,()=>{
          for(const a of sides){
            k.box(a*(d*.242),h*.504,.016,d*.461,h-.376,.049,color,'works');
            k.pipe([a*d*.21,.24,.087],[a*d*.21,h-.242,.087],.039,steel,'paint',7);
            for(const dy of [.32,h-.41])k.box(a*d*.21,dy,.093,.181,.082,.079,ink);
            k.box(a*d*.186,h*.439,.153,d*.227,.052,.051,ivory);
          }
          k.box(0,h*.495,.043,.04,h-.216,.026,ink);
        });
      }
    });
  }
  Art.freightDetail=freight;
  Art.floorRing=floorRing;

  function freightYard(k,w,root){
    courseEdges(k);
    Art.weather(k,root,'dust',441);
    k.backdrop(()=>{
      k.box(0,-.319,0,163,.512,167,0xae7751,'stone');
      for(const s of sides){
        Art.crane(k,s*26,0,s*10,s<0?pi+.41:-.41,.911,0xe4a344);
        Art.stack(k,s*30,0,-s*16,21.98,1.331,red,false);
        Art.stack(k,s*34,0,-s*19,18.723,1.154,red,false);
        for(let j=-2;j<=2;j++) {
          const x=j*7.26;
          Art.tank(k,x,-.23,s*(27+3.453*k.r()),2.729,8.741+6.119*k.r(),j%2?0xb9b1a1:0x9baba6,j%2?red:0x50818b);
        }
        k.truss(0,8.31,s*24.28,34.723,.982,.737,iron,21);
        for(let j=-2;j<=2;j++)k.box(7.673*j,4.221,24.28*s,.383,8.49,.383,iron);
        Art.pipeRun(k,[[-16,.2,s*24.16],[-16,9.51,s*24.16],[13.18,9.51,s*24.16],[13.18,.2,s*24.16]],.371,0x724731);
        Art.locomotive(k,s*25,0,-s*6,s<0?pi:0,1.362);
      }
    });
    quarters(k,j=>{
      k.box(0,3.011,-18.17,36.14,.16,.64,steel,'works');
      for(let i=-4;i<=4;i++){
        const x=4*i;
        k.box(x,1.561,-17.963,.214,3.121,.196,iron);
        k.box(x,.505,-17.94,.259,1.012,.211,0x986440);
        k.box(x,2.542,-17.877,.177,.542,.074,amber);
        if(i%2===0)k.lamp(x,2.896,-17.832,.51,0,0xffcf86,.254);
      }
      for(const s of sides) {
        k.box(s*11.816,4.59,-18.415,.261,3.338,.302,iron);
        k.box(s*11.816,6.217,-18.411,1.564,.583,.391,ink);
        k.lamp(s*11.816,6.222,-18.164,1.257,0,0xffdc92,.683);
        k.board(12*s,1.724,-17.809,2.211,.489,'BAY   '+(j*2+(s<0?1:2)),0,ink,ivory);
      }
      for(const x of [-4.53,4.53]) k.box(x,4.082,-18.467,.148,2.417,.147,iron);
      k.board(0,4.307,-18.312,10.153,1.632,['SWITCHYARD','NORTH  FREIGHT','SWITCHYARD','RED  MESA'][j],0,0x394656,ivory,false);
      k.truss(0,5.509,-18.422,11.291,.563,.411,iron,11);
      k.cable([-11.816,5.872,-18.416],[11.816,5.872,-18.416],1.463,.05,ink,'paint',15);
    });
    for(const s of sides){
      for(const t of sides){
        freight(k,4.1*t,0,10.5*s,6,2.4,2.6,s*t>0?0x904531:0x316878,0,s*t>0?'F A S T    R A I L':'M E S A    0 7');
        const x=11.2*t,z=9*s;
        for(const a of sides) {
          k.pipe([x,1,z+1.599*a],[x,.998,z+1.667*a],.767,iron,'paint',14);
          k.pipe([x,1,z+1.671*a],[x,.998,z+1.686*a],.678,steel,'paint',14);
          k.pipe([x,1,z+1.691*a],[x,.998,z+1.732*a],.269,red,'paint',10);
          const face=z+1.744*a;
          for(let i=0;i<8;i++){
            const dx=.585*Math.cos(i*pi/4),dy=.585*Math.sin(i*pi/4);
            k.pipe([x+dx,1+dy,face-.066*a],[x+dx,1+dy,face],.037,ink,'paint',6);
          }
          k.pipe([x,1,face],[x,.998,face+.056*a],.156,iron,'paint',8);
          k.hazard(x,.13,face-.076*a,2.589,.151,a>0?0:pi);
          for(const dx of sides)k.box(x+dx*1.173,.93,face-.106*a,.085,1.587,.115,iron);
          k.vent(x+1.417*a,1.031,z,2.259,.758,a*pi/2);
          k.hazard(x+1.438*a,.44,z,2.225,.164,a*pi/2);
        }
      }
      for(const a of sides) {
        k.box(s*5.7,1.018,s*12.45+.668*a,2.721,1.899,.077,iron,'works');
        k.vent(s*5.7,1.293,s*12.45+.724*a,2.113,.743,a<0?pi:0,7);
        k.hazard(s*5.7,.428,s*12.45+.728*a,2.216,.161,a<0?pi:0);
      }
      k.box(s*7.103,1.045,s*12.45,.041,1.711,1.18,iron);
      k.sign(s*7.13,1.115,s*12.45,.986,.45,'2.1 m',null,ivory,s*pi/2,false);
      for(let j=-8;j<=8;j++) k.box(2*j,.004,14.8*s,.28,.005,2.11,oak,'wood');
      for(const a of sides)k.box(s*12.3,.848,4.237*a,2.507,.207,.074,iron);
      k.vent(12.3*s+1.342*s,.554,0,5.823,.582,s*pi/2);
      k.hazard(12.3*s-1.314*s,.701,2.676,1.7,.147,-s*pi/2);
    }
    for(const s of sides){
      for(const p of sides) {
        for(let j=0;j<6;j++) {
          const x=1.9+j*.4, h=2.12*(1+j)/7;
          k.box(s*(x+.198),h*.483,s*(12.45+p*.663),.354,h*.849,.032,0x5d4940,'works');
          k.box(s*(x+.198),h-.084,s*(12.45+p*.688),.352,.046,.017,amber);
        }
      }
    }
    floorRing(k,0,.026,0,2.621,.228,ink);
    floorRing(k,0,.027,0,2.341,.051,amber);
    k.sign(0,.028,.023,3.396,.898,'S W    /    0 9',null,ivory,0,false,-pi/2);
  }
  const oak=0x73482b;
  function bazaar(k,w,root){
    courseEdges(k);
    Art.weather(k,root,'dust',399);
    const sandstone=0xc98e61;
    quarters(k,j=>{
      const color=j%2?0xa94c37:0x317774;
      k.box(0,2.993,-18.099,36.192,.198,.492,0xe0be84,'stone');
      for(let i=0;i<8;i++) {
        const x=(i-3.5)*4.5;
        k.box(x,1.91,-17.977,.357,2.318,.241,sandstone,'stone');
        k.box(x,2.843,-17.929,.639,.291,.301,ivory,'stone');
        k.lantern(x,2.228,-17.849,0,warm,0x604528);
      }
      k.backdrop(()=>{
        for(let i=0;i<5;i++){
          const x=(i-2)*7.71,h=6.249+4.622*k.r(),z=-22.434-1.16*k.r();
          const wall=[0xdfb07d,0xda9064,0xe9ce98,0xc89c78,0xb67a60][(i+j)%5];
          k.box(x,h*.48,z,7.517,h,6.359,wall,'plaster');
          k.box(x,h-.192,z,7.677,.296,6.645,ivory,'stone');
          for(const a of sides) {
            k.window(x+1.776*a,4.663,z+3.206,1.76,2.182,0,'street',0x674333,2);
            k.box(x+1.776*a,5.943,z+3.269,2.389,.242,.386,color);
            if(h>8.681)k.window(x+1.776*a,7.466,z+3.22,1.479,1.624,0,'street',color,2);
          }
          if(i%2===0) {
            k.cyl(x,h+.374,z,2.633,1.206,ivory,'stone',14);
            k.mesh(newDome,x,h+.941,z,2.66,2.428,2.66,color);
            k.cyl(x,h+3.6,z,.067,.952,amber);
            k.mesh(sphere,x,h+4.091,z,.186,.19,.186,amber);
          } else {
            Art.palm(k,x,2,z+3.946,1.18);
          }
          if(i===2)k.board(x,4.579,z+3.373,5.324,.793,['CITRUS  COURT','NORTH  MARKET','SILK  LANE','SUN  BAZAAR'][j],0,color,ivory,false);
        }
      });
      // Corner brackets and a line of high bunting, outside the throw volume.
      for(const a of sides){
        k.box(a*15.762,5.227,-17.997,.142,4.412,.137,oak);
        k.pipe([a*15.762,3.368,-18.282],[a*15.762,5.327,-17.996],.087,iron);
      }
      k.cable([-15.766,7.405,-17.988],[15.766,7.405,-17.988],1.643,.019,ink,'paint',21);
      for(let i=0;i<28;i++){
        const t=(i+.5)/28;
        k.cyl(31.532*t-15.766,7.103-6.572*t*(1-t),-17.988,.005,.61,[color,ivory,amber,red][i%4],'paint',4,.316);
      }
    });
    for(const [x,y,z,w,h,d,c,f,t] of k.def.boxes){
      if(f || t!=='wood'||h!==.15) continue;
      const top=y+h;
      for(const s of sides){
        k.at(x,top,z+s*d/2,s>0?0:pi,()=>fringe(k,w,c));
        k.at(x+s*w/2,top,z,s*pi/2,()=>fringe(k,d,c));
        for(const a of sides){
          const px=x+s*(w/2-.14),pz=z+a*(d/2-.14);
          k.cyl(px,.131,pz,.135,.258,brass);
          k.cyl(px,top-.442,pz,.116,.151,brass);
        }
      }
      k.spill(x,1.257,z,warm,.176,2.561,2.266,2.587);
      k.cyl(x,top-.171,z,.196,.06,iron,'paint',9);
      k.cyl(x,top-.208,z,.157,.034,0xffe3ae,'lit',9);
    }
    for(const s of sides){
      for(const a of sides) {
        k.box(s*7.226,.032,a*11.881,8.636,.043,.118,teal);
        k.box(s*11.881,.036,a*7.226,.114,.044,8.636,teal);
      }
    }
    k.print(0,.024,0,6.707,6.707,'mosaic',c=>{
      c.scale(4,1);c.translate(64,64);
      for(let j=0;j<16;j++){
        c.rotate(pi/8);
        c.fillStyle=j%2?'#2b8e86':'#d7a952';
        c.beginPath();c.moveTo(0,1);c.lineTo(-10,29);c.lineTo(0,59);c.lineTo(10,29);c.closePath();c.fill();
        c.strokeStyle='#f7ddac';c.stroke();
        c.fillStyle='#b15634';c.fillRect(-2,32,4,4);
      }
      c.beginPath();c.arc(0,0,13,0,tau); c.fillStyle='#28606a';c.fill();c.stroke();
    },0,-pi/2);
  }
  const brass=0xb98948,newDome=new T.SphereGeometry(1,19,8,0,tau,0,pi/2);
  function fringe(k,len,col) {
    const n=Math.round(len/.68);
    k.box(0,-.079,0,len,.159,.057,0x8d4d2c);
    for(let j=0;j<n;j++) {
      const x=((j+.5)/n-.5)*len,sw=len/n, c=j%2?col:ivory;
      k.box(x,-.147,.046,sw-.013,.154,.046,c);
      k.mesh(pebble,x,-.224,.046,sw*.486,.113,.029,c);
    }
  }
  const pebble=new T.SphereGeometry(1,8,5);
  function skyline(k,w,root){
    courseEdges(k);
    Art.weather(k,root,'rain',612);
    k.backdrop(()=>{
      for(let j=0;j<25;j++){
        const a=j*tau/25,r=37+13*k.r();
        Art.tower(k,Math.sin(a)*r,Math.cos(a)*r,7.137+k.r()*5.328,37.914+k.r()*32.541,j%3?1:0);
      }
    });
    quarters(k,j=>{
      const color=j%2?cyan:pink;
      k.box(0,1.538,-17.938,35.992,.094,.114,color,'lit');
      k.box(0,3.068,-18.197,36.241,.158,.617,ink);
      k.box(0,3.079,-17.871,36.249,.073,.042,color,'lit');
      for(let i=-4;i<=4;i++) {
        const x=i*4;
        k.box(x,1.487,-17.943,.401,2.993,.243,ink);
        k.box(x,1.377,-17.782,.064,2.312,.09,color,'lit');
        k.box(x,.165,-17.89,.521,.374,.277,slate);
        k.spill(x,.463,-17.347,color,.752,3.042,2.645,2.674);
        k.halo(x,1.536,-17.673,color,2.15,.691);
      }
      k.truss(0,6.687,-18.482,28.06,.651,.477,iron,21);
      for(const s of sides){
        k.truss(s*13.643,3.433,-18.426,6.65,.647,.535,iron,6,0,pi/2);
        k.box(s*4.106,4.613,-18.388,.176,4.103,.277,ink);
        for(let n=0;n<4;n++) {
          const x=s*(8.681+n*1.13);
          k.box(x,6.089,-18.364,.956,.842,.318,ink);
          k.lamp(x,6.017,-18.151,.747,0,0xc8f6ff,.43,.24);
          k.spill(x,.41,-14.231,color,.526,4.47,4.864,4.951);
        }
        k.board(6*s,2.234,-17.892,2.857,.561,'COURT   '+(j+1),0,ink,ivory,true);
      }
      Art.marquee(k,0,4.911,-18.051,0,['SKYLINE GYM','NIGHT LEAGUE','OVERDRIVE','ROOFTOP CLUB'][j],color,11.473,1.847);
      // Panels follow the width of the standing piers. No cutout is filled.
      for(const s of sides){
        const x=s*2.6;
        k.at(x,0,-8.379,0,()=>{
          k.plate(0,.993,.027,1.566,1.817,.108,ink);
          k.plate(0,1.224,.1,1.409,1.231,.06,violet);
          k.sign(0,1.208,.141,1.058,.831,'0'+(j+1),null,color);
          k.vent(0,.399,.102,1.024,.274,0,3);
          for(const a of sides)k.box(a*.706,.898,.117,.033,1.563,.022,color,'lit');
        });
        for(const a of sides)k.box(x+a*.919,.894,-10,.062,1.739,2.956,slate);
        k.box(x,1.064,-11.64,1.613,1.786,.092,ink);
        k.vent(x,1.041,-11.711,1.313,1.187,pi,8);
      }
      k.lamp(0,2.036,-9.927,2.327,0,color,.767,pi/2);
      k.spill(0,.039,-9.667,color,.844,3.514,2.037,3.724);
      k.box(0,2.313,-10,6.713,.023,2.925,0x575076,'deck');
      for(let i=-3;i<=3;i++) k.box(i*.913,2.331,-10,.584,.017,.057,color,'lit');
      k.box(0,.026,-15.576,30.962,.018,.053,color,'lit');
      k.box(0,.018,-3.146,6.297,.017,.033,color,'lit');
    });
    for(const b of k.def.boxes) {
      const [x,y,z,w,h,d,col,f]=b;
      if(f||w!==d || (w!==1.8&&w!==2.6))continue;
      const c=h===.8?0xffdf62:x*z>0?pink:cyan;
      Art.faces(k,b,(len,h)=>{
        k.box(0,.083,.036,len-.161,.112,.085,ink);
        for(const s of sides){
          k.box(s*(len*.5-.133),h*.491,.026,.116,h-.116,.071,iron);
          k.box(s*(len*.5-.135),h*.478,.071,.033,h-.27,.027,c,'lit');
        }
        if(h>1) {
          k.plate(0,.871,.069,1.98,.932,.057,ink);
          for(let i=-1;i<=1;i++)for(const a of sides)
            k.box(i*.389,.889+a*.122,.118,.076,.321,.041,c,'lit',0,0,a*.74);
        }
      },true);
      k.box(x,h+.014,z,w-.196,.027,d-.197,h===.8?0xe6b748:col,'deck');
      k.spill(x,.307,z,c,.543,2.5,1.98,2.551);
    }
    floorRing(k,0,.024,0,2.357,.058,cyan,'lit');
    floorRing(k,0,.025,0,2.183,.034,pink,'lit');
    k.sign(0,.021,0,3.739,1.117,'SKYLINE',null,0xf7d9e8,0,true,-pi/2);
    k.spill(0,.461,0,0x9a57e9,.43,5.783,2.399,5.431);
  }
  const slate=0x556079;

  // Stalls and their interaction mats are still built by the game. All
  // spectators sit beyond the existing waist-high boundary on each side.
  function spectators(k,x,y,z,side,j){
    const h=.288+k.r()*.162;
    k.at(x,y,z,-side*pi/2,()=>{
      const jacket=[0x3276ab,0xfcce64,0xd9534a,0xe9e1c7,0x21626c,0x984550][j%6];
      const skin=[0xd49062,0x875339,0xf9c597,0xa1694b][j%4];
      k.cyl(0,h*.5,0,.139,h,jacket,'paint',7,.194);
      k.mesh(pebble,0,h+.146,0,.132,.159,.129,skin);
      k.mesh(pebble,0,h+.231,-.026,.141,.108,.143,j%3?oak:ink);
      for(const a of sides){
        k.box(a*.047,h+.158,.126,.021,.034,.01,ink);
        k.pipe([a*.139,h-.072,0],[a*.223,h-.203,.143],.061,jacket,'paint',6);
        k.pipe([a*.213,h-.194,.149],[a*.232,j%4===0?h+.145:h-.107,.238],.053,skin,'paint',6);
        k.box(a*.103,.072,.156,.133,.124,.291,ink);
      }
      if(j%3===1) {
        k.cyl(0,h+.301,0,.157,.081,jacket,'paint',8,.117);
        k.box(0,h+.277,.137,.229,.025,.176,jacket);
      }
    });
  }
  function tart(k,x,y,z,r) {
    k.at(x,y,z,0,()=>{
      k.pipe([0,0,0],[0,0,.17],1,0xb06c34,'paint',28,.966);
      k.pipe([0,0,.165],[0,0,.231],.861,0x9e313b,'paint',28);
      for(let j=0;j<16;j++){
        const a=j*pi/8;
        k.mesh(pebble,.887*Math.cos(a),.887*Math.sin(a),.208,.151,.154,.143,0xe8a14e);
      }
      for(const angle of [.68,-.68]) k.at(0,0,0,0,()=>{
        for(let i=-2;i<=2;i++) k.box(i*.282,0,.272+(angle>0?.041:0),.121,Math.sqrt(.86**2-(i*.282)**2)*2,.067,0xf4c871);
      },0,angle);
      k.mesh(sphere,0,.001,.394,.318,.24,.191,ivory);
      k.mesh(pebble,0,.223,.414,.143,.137,.144,red);
      k.beam([0,.236,.411],[.093,.53,.43],.037,0x3a6948);
    },0,0,r);
  }
  function pastry(k,w,root) {
    const red=0xdb4848,blue=0x215998;
    Art.treeRing(k,26,27);
    for(const s of sides) {
      const color=s>0?red:blue;
      k.at(0,0,0,s>0?pi:0,()=>{
        // A confectioner's proscenium: cream piping, scalloped pelmet and a
        // big lattice tart above the team-coloured service windows.
        k.box(0,2.322,-12.41,15.442,4.693,.273,color,'wood');
        k.box(0,1.211,-12.204,15.276,.112,.137,ivory);
        k.box(0,4.272,-11.745,15.824,.323,2.119,ivory);
        k.box(0,3.654,-10.779,15.537,.071,.067,amber,'lit');
        for(let i=-11;i<=11;i++) {
          k.mesh(pebble,i*.661,3.788,-10.817,.336,.309,.184,i%2?color:ivory);
          k.cyl(i*.661,3.526,-10.825,.043,.072,0xffda8b,'lit',7);
        }
        for(const a of sides){
          k.box(a*7.558,2.071,-11.752,.211,4.176,.221,color);
          k.cyl(a*7.554,4.39,-11.957,.376,.326,ivory,'paint',12);
          k.mesh(sphere,a*7.554,4.718,-11.957,.311,.313,.311,color);
          k.window(a*3.717,2.208,-12.251,3.741,2.016,0,'lit',color,4);
          k.box(a*3.697,3.422,-12.144,3.974,.061,.179,ivory);
          k.lamp(a*3.697,3.236,-12.106,2.214,0,0xffeab9,.51,pi/2);
          k.lamp(a*3.697,3.593,-11.923,1.83,0,warm,.617,pi/2);
          k.spill(a*3.684,.444,-9.588,warm,.448,2.693,2.939,2.924);
        }
        k.box(0,5.419,-11.989,7.62,2.442,.407,color,'wood');
        signboardBakery(k,color);
        tart(k,0,7.083,-11.982,1.326);
        k.sign(0,.581,-10.973,3.663,.549,s===1?'BERRY   RED':'BERRY   BLUE',ink,ivory,0,false);
      });
      k.at(s*8.469,0,0,-s*pi/2,()=>{
        k.box(0,1.043,.239,21.834,.187,.16,color);
        for(let j=-4;j<=4;j++){
          const x=j*2.313;
          k.box(x,.527,.461,2.248,.741,.096,j%2?ivory:color);
          k.sign(x,.491,.521,1.926,.393,['PIE  CUP','SUGAR RUSH','JAM!'][Math.abs(j)%3],null,j%2?color:ivory,0,false);
        }
      });
      for(let i=0;i<4;i++)for(let j=-9;j<=9;j++) {
        if(k.r()<.18)continue;
        spectators(k,s*(9+i),1.607+i*.65,j,s,(j+12+i*4)%12);
      }
      k.truss(12.826*s,6.718,0,22.54,.761,.54,iron,17,pi/2);
      for(const t of sides) {
        k.truss(s*12.83,3.513,t*10.837,6.943,.761,.593,iron,7,0,pi/2);
        for(let i=0;i<5;i++)k.lamp(s*12.748,6.817,t*(1.35+i*2.049),1.478,-s*pi/2,0xffefc0,.2);
        const x=s*14.333,z=t*13.066;
        for(let j=0;j<5;j++){
          const px=x+Math.sin(j*2.4)*1.271,h=8.361+2.834*k.r(),pz=z+Math.cos(j*2.4)*1.279;
          k.pipe([s*12.825,6.683,t*10.812],[px,h,pz],.011,ink,'paint',4);
          k.mesh(sphere,px,h,pz,.471,.581,.479,[color,ivory,amber,0x68c9b6][j%4]);
          k.cyl(px,h-.582,pz,.054,.075,color,'paint',6,.013);
        }
      }
      const px=19*s;
      k.cyl(px,3.22,3,.566,6.555,0xb64f3a);
      Art.rotor(k,root,px,8.442,3,-s*pi/2,.118,p=>{
        const rim=new T.TorusGeometry(6.465,.093,6,48);
        p.mesh(rim,0,0,0,1,1,1,color);rim.dispose();
        for(let j=0;j<14;j++){
          const a=tau*j/14,x=6.466*Math.sin(a),y=6.466*Math.cos(a);
          p.beam([0,0,0],[x,y,0],.081,ivory);
          p.mesh(sphere,x,y,0,.573,.563,.711,j%2?ivory:color);
        }
        p.pipe([0,0,-.381],[0,0,.39],1.013,amber);
      });
      k.beam([px-1.82,0,.179],[px,8.448,3],.291,iron);
      k.beam([px+1.82,0,5.882],[px,8.448,3],.291,iron);
      for(let j=0;j<4;j++){
        const x=(j-1.5)*3.956;
        for(const dy of [2.025,6.792]) k.box(x,.024,dy*s,2.754,.008,.033,ivory);
      }
    }
    floorRing(k,0,.042,0,1.765,.066,ivory);
    for(let j=-12;j<=12;j++)k.box(j*.592,.044,0,.297,.022,.192,ink);
  }
  function signboardBakery(k,color){
    Art.billboard(k,0,5.328,-11.671,8.647,1.817,0,'Pastry Park','THE   GREAT   PIE   CUP',color,0xffedb2,true);
  }
  function transfer(k,w,root){
    const [width,depth]=k.def.bin,night=k.name==='crusher';
    const color=night?0x41e4d5:amber, lamp=night?0x7ceaff:0xffb857, wall=night?0x293347:0x654536;
    Art.weather(k,root,night?'rain':'dust',497);
    k.backdrop(()=>{
      for(const side of sides) {
        const x=side*(width+6);
        // The whole suspended load stays behind the operator platform.
        Art.crane(k,x,-1,side>0?-16:-9.5,side>0?2.62:.591,1.127,night?0x5d8b94:0xd38439);
        Art.stack(k,x,-1,depth+6,night?24:15,1.253,night?0xba4635:0xce9b67);
        Art.stack(k,x+side*4,0,depth+8,night?21:19,1.419,night?0xaa3a29:0x97472e);
        Art.tank(k,x*1.09,-1,depth/2,3.126,night?14:11,steel,night?0x50b1b8:red);
        if(night)for(let i=-2;i<=2;i++)Art.tower(k,i*11.351,side*34+7,8.3,32+k.r()*18,1);
        else for(let j=0;j<9;j++) {
          const z=j*3-5,px=x+side*(k.r()*4.28+1.698);
          k.box(px,4.031,z,4.639,9.317,2.99,j%2?red:steel,'works',0,k.r()*.36,(k.r()-.5)*.37);
          Art.rock(k,px,8.465,z,3.125,2+k.r()*3,2.453,slate,'works');
        }
      }
    });
    // Finish the back of the deck too. Nothing crosses the playable
    // side of the -5 boundary or rises in front of the operator.
    k.box(0,3.054,-6.398,width*2+.341,5.897,2.787,wall,'works');
    k.box(0,6.039,-5.762,width*2+.353,.157,1.426,iron,'deck');
    k.truss(0,6.639,-5.46,width*2+.433,.674,.181,steel,16);
    for(const s of sides){
      if(s>0)k.box(0,6.793,-5.433,width*2,.054,.052,color,'lit');
      k.box(s*(width-1.46),7.815,-5.294,2.722,3.775,.423,wall,'works');
      k.console(s*(width-1.46),7.487,-5.062,1.931,.717,s>0?'CONVEYOR':'HYDRAULIC',0,lamp);
      k.vent(s*(width-1.46),8.653,-5.057,1.983,.62,0,6);
      k.box(s*(width-1.46),9.713,-5.353,2.841,.18,.823,steel);
      k.lamp(s*(width-1.46),9.58,-5.109,1.722,0,lamp,.718,pi/2);
      k.box(s*width*.473,6.503,-5.457,.102,1.172,.117,steel);
      k.spill(s*width*.627,6.343,-4.341,lamp,.593,3.131,2.081,3.253);
    }
    k.box(0,7.034,-5.455,width*2,.104,.218,amber);
    k.board(0,6.661,-5.286,3.681,.407,'OPERATOR   DECK',0,ink,ivory,true);
    // No overhead cross-member spans the throw arc. Compressors and
    // moving fans sit against the far wall, above the end of the lane.
    for(const s of sides) {
      k.at(s*width,0,depth*.5,-s*pi/2,()=>{
        for(const y of [1.11,5.475,8.872]){
          k.box(0,y,.042,depth,.196,.19,steel,'works');
          k.box(0,y+.094,.156,depth-.148,.043,.067,color,'lit');
        }
        for(let i=-1;i<=1;i++){
          const x=i*depth*.316;
          k.plate(x,3.295,.107,depth*.285,3.772,.145,wall,'works');
          k.vent(x,3.101,.233,3.662,1.316,0,7);
          k.hazard(x,1.872,.243,3.576,.214,0,0,color);
          k.sign(x,4.63,.211,3.062,.544,'B I N    0'+(i+2),null,ivory,0,false);
          k.lamp(x,5.557,.223,1.322,0,lamp,.784);
          k.spill(x,.16,.45,lamp,.561,3.741,2.25,2.752);
          for(const a of sides)k.pipe([x+a*1.722,6.041,.083],[x+a*1.722,9.261,.083],.163,iron,'works',9);
        }
        k.truss(0,9.389,-.137,depth,.639,.427,steel,14);
        k.lamp(0,11.924,.722,2.339,0,0xffd78a,.194,1.152);
        k.box(0,12.071,.463,2.641,.187,.524,iron);
      });
      k.pipe([s*(width-1.42),.062,.091],[s*(width-1.42),5.171,.091],.291,iron,'works',12);
      for(const y of [.516,2.437,4.716]){
        k.cyl(s*(width-1.42),y,.091,.354,.136,color,'paint',12);
        k.box(s*(width-1.418),y,.101,.818,.086,.114,steel);
      }
      k.box(s*(width-2.067),6.013,-2.536,.129,.021,4.796,color);
      k.lamp(s*4.914,5.144,.064,1.338,0,lamp,.841);
      k.spill(s*4.914,.517,1.283,lamp,.421,3.257,3.621,3.254);
      k.sign(s*(width-.89),.034,depth*.54,.783,2.307,'KEEP CLEAR',null,ivory,pi/2*s,false,-pi/2);
    }
    k.box(0,6.011,-.459,width*2-.192,.017,.844,0x777876,'deck');
    k.hazard(0,6.027,-.453,2*width-.341,.337,0,-pi/2,color);
    k.hazard(0,5.749,.084,2*width-.148,.459,0,0,color);
    k.hazard(0,.274,depth-.117,2*width-.136,.487,pi,0,color);
    k.box(0,2.652,.063,Math.min(width*1.51,12),4.698,.099,wall,'works');
    k.vent(0,1.441,.161,width*.947,1.289,0,7);
    Art.billboard(k,0,3.758,.131,width*1.123,1.933,0,night?'MIDNIGHT':'SCRAPWORKS','TRANSFER    /    '+(night?'02':'01'),ink,color);
    for(let i=-2;i<=2;i++){
      const x=3*i,z=depth-.32;
      k.box(x,4.347,z,2.746,4.637,.122,ink,'works');
      k.pipe([x,4.64,z],[x,4.64,z-.144],1.267,steel,'paint',22);
      k.pipe([x,4.64,z-.113],[x,4.64,z-.159],1.133,ink,'paint',22);
      Art.rotor(k,root,x,4.64,z-.233,0,(i%2?1:-1)*(night?1.634:.767),p=>{
        for(let j=0;j<6;j++)p.at(0,0,0,0,()=>p.plate(.078,.571,0,.358,.813,.096,night?0x47747b:0x996642,'paint',.21,.34),0,j*pi/3);
        p.pipe([0,0,-.158],[0,0,.155],.253,steel);
      });
      k.hazard(x,2.624,z-.088,2.511,.259,pi,0,color);
      k.lamp(x,6.342,z-.242,1.74,pi,lamp,.739);
      k.spill(x,.728,depth-.481,lamp,.57,2.791,3.621,3.319);
    }
    k.box(0,7.922,depth-.081,width*2,.182,.173,iron);
    Art.billboard(k,0,8.332,depth-.223,13.074,1.212,pi,night?'MIDNIGHT TRANSFER':'SORTING   DECK','MATERIAL   HANDLING',ink,color);
    for(let j=0;j<5;j++){
      const px=(j-2)*width*.333;
      k.box(px,.024,depth*.493,.051,.012,depth-.849,steel);
      for(const z of [1.436,depth-1.436]) k.box(px,.022,z,1.127,.011,.561,iron,'deck');
    }
  }
  Object.assign(Art.worlds,{
    switchyard:{sky:['canyon',0x628997,0xe3b388,.563,2,1.354,.414,1.04],light:{hemi:[0xffedca,0x918679,.893],sun:[0xffdaa1,.847,[-18,18,6]],fog:[0xe5c49e,23,103]},build:freightYard},
    court:{sky:['shore',0x55abe0,0x5e949b,.281,2,1.544,.39,.982],light:{hemi:[0xffedce,0xb0a58c,.94],sun:[0xffcf91,.874,[-16,23,9]],fog:[0xf6d7ad,26,86]},build:bazaar},
    gym:{sky:['midnight',0x1e153b,0x130d26,.542,2,1.38,.438,1.16],light:{hemi:[0xb1beff,0x783d7e,.716],sun:[0xffaae5,.618,[-15,21,11]],fog:[0x362655,20,92]},build:skyline},
    bakery:{sky:['borough',0x589eda,0x7ab794,.29,2,1.298,.371,1.035],light:{hemi:[0xfff2db,0x99a4cb,.939],sun:[0xffdf9b,.931,[7,19,13]],fog:[0xffe3bf,26,94]},build:pastry},
    scrapyard:{sky:['seaport',0x6894ba,0xa28374,.211,2,1.378,.271,1,'inland'],light:{hemi:[0xffe5c7,0x998768,.903],sun:[0xffc777,.935,[11,22,8]],fog:[0xf4c291,29,97]},build:transfer},
    crusher:{sky:['nightfall',0x07182d,0x14112c,.363,2,1.37,.259,1.094],light:{hemi:[0xb0c9fb,0x595079,.706],sun:[0x82b4ff,.583,[-7,16,13]],fog:[0x263752,28,106]},build:transfer}
  });
})();
