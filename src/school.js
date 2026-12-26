// Pinecrest. The blue lower corridor, green upper hall and red gym share a
// pine crest. All room furniture below is fitted to existing solid boxes.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM;
  const sides=[-1,1],pi=Math.PI,tau=pi*2,ink=0x162534,slate=0x374653,steel=0x778590;
  const ivory=0xeadfbf,white=0xf8f0da,teal=0x236058,navy=0x244269,blue=0x346b9d;
  const gold=0xe8ac3d,red=0xa83f34,oak=0x785033;
  const isDesk=([,,,w,h,d])=>w===.6 && h===.74 && d===1.2;
  Art.surfaces.push((name,def,b,kind)=>{
    if(name!=='school')return;
    const [x,y,z,w,h,d,c,f]=b;
    if(isDesk(b) || w===3.2 && (h===.76||h===.42) && x< -26) return null;
    if(f===1 && (c===0x9cc9e8 && d===.06 || c===0xff6a00 || w===7.3 && d===.64))return null;
    if(f===1 && c===0x2c4a66 && w>10)return null;
    if(c===0xb5654a)return [0xc97955,'brick'];
    if(x===-14 && y===0 && w===12 && h===.6 && z===-29)return null;
    if(w===.2 && h===3.9 && !f) return [0xe1dac4,'plaster'];
    if(y===0 && c===0x8a6240 && d===3.5)return [0xc8915c,'wood'];
    if(h===1.9 && z===-9.8)return [slate,'works'];
  });
  function crest(c,body='#19433e',fg='#ffd686') {
    c.save();c.scale(4,1);
    c.fillStyle=body;c.strokeStyle=fg;c.lineWidth=3;
    c.beginPath();c.moveTo(8,11);c.lineTo(64,4);c.lineTo(120,11);
    c.lineTo(112,82);c.quadraticCurveTo(100,105,64,124);
    c.quadraticCurveTo(28,105,16,82);c.closePath();c.fill();c.stroke();
    c.fillStyle=fg;
    for(let j=0;j<3;j++){
      c.beginPath(); c.moveTo(64,14+16*j);c.lineTo(40-j*5,45+19*j);c.lineTo(88+j*5,45+19*j);c.fill();
    }
    c.fillRect(60,79,8,16);c.fillRect(38,92,52,3);
    c.restore();
  }
  function patch(k,x,y,z,w,ry=0) {
    k.print(x,y,z,w,w,'pinecrest',c=>crest(c),ry);
  }
  function tables(k,b,index) {
    const [x,y,z,w,h,d,col]=b, small=isDesk(b), stool=h===.42;
    const top=small?0xe3c695:stool?blue:col;
    k.at(x,y,z,small?-pi/2:0,()=>{
      const width=small?d:w,depth=small?w:d;
      k.box(0,h-.035,0,width,.067,depth,top,stool?'paint':'wood');
      if(small) {
        k.box(0,h-.003,0,width-.027,.009,depth-.027,0xd0aa76);
        for(let j=0;j<5;j++){
          k.box((k.r()-.5)*.844,h+.002,(k.r()-.5)*.493,k.r()*.058+.011,.002,.004,j%2?0xa07758:0xe0be91,'paint',0,k.r()-.42);
        }
      }
      k.box(0,h-.074,0,width-.014,.023,depth-.013,slate);
      k.box(0,h-.047,0,width+.007,.013,depth+.008,stool?navy:0xb88b56);
      // The opaque modesty panel fills the seated sight line, and a
      // recessed cubby replaces the solid timber under each work surface.
      k.box(0,h*.487,-depth*.34,width-.144,h*.759,.046,stool?navy:0x566577);
      k.box(0,h-.152,0,width-.131,.134,depth*.637,ink);
      k.box(0,h-.215,.046,width-.112,.026,depth*.801,steel);
      for(const s of sides) {
        const lx=s*(width*.5-.068);
        k.box(lx,h*.514,0,.052,h-.094,depth*.744,steel);
        k.box(lx,.077,0,.081,.065,depth*.923,ink);
        k.box(lx,.125,0,.063,.036,depth*.835,steel);
        k.box(lx,h*.507,depth*.376,.033,h-.172,.023,0xb5c8d0);
        k.box(lx,h-.114,depth*.408,.022,.021,.023,ink);
      }
      if(!small)return;
      if(index%4!==1){
        const n=index%4+1;
        for(let i=0;i<n;i++) {
          const c=[0x345577,0xc45242,0xbb914a,0x3d846c][(index+i)%4];
          k.box(-.23,h-.184+i*.026,.178,.311,.022,.159,c);
          k.box(-.196,h-.181+i*.026,.258,.22,.012,.009,ivory);
        }
      }
      if(index%3===1)return;
      k.detail(()=>k.at(.184*k.r()-.28,h+.006,.039,.24*k.r()-.12,()=>{
        k.box(0,.006,0,.31,.013,.217,[teal,red,navy][index%3]);
        k.box(.004,.017,0,.296,.011,.207,white);
        for(let j=-3;j<=3;j++)k.box(j*.034,.024,0,.003,.003,.162,0x9baabc);
        k.box(.206,.011,-.029,.016,.016,.162,gold,'paint',0,.132);
        k.box(.217,.011,.052,.017,.017,.018,red);
      }));
    });
  }
  function lockers(k,b,n){
    const [x,y,z,w,h,d]=b, upper=y>1,face=z+d*.5,count=Math.round(w/.524),pitch=w/count;
    k.at(x,y,face,0,()=>{
      k.box(0,h*.5,.004,w,h,.025,ink);
      k.box(0,.079,.025,w,.143,.082,slate);
      k.box(0,h+.015,-.165,w+.054,.051,.465,steel);
      for(let i=0;i<count;i++){
        const id=i+n, variant=id%7;
        const col=(upper?[0x418474,0x398264,0x508d76,0x3a8069]:[0x3c77a3,0x3576a8,0x477caa,0x32638a])[id%4];
        const dx=(i+.5-count*.5)*pitch;
        k.at(dx,0,0,0,()=>{
          k.box(0,1,.029,pitch-.018,1.754,.037,col,'works');
          k.box(-pitch*.474,.999,.053,.012,1.738,.01,upper?0x609d88:0x7cabc7);
          k.box(0,1.851,.051,pitch-.06,.014,.019,0x8eb4c1);
          for(const y of [1.657,.309]){
            k.box(0,y,.05,pitch*.575,.114,.014,ink);
            for(let j=-1;j<=1;j++) k.box(0,y+j*.039+.012,.064,pitch*.6,.019,.025,col,'paint',-.28);
          }
          k.box(pitch*.299,.984,.054,.077,.231,.019,ink);
          k.box(pitch*.307,1.005,.078,.027,.155,.04,steel);
          k.box(pitch*.295,1.066,.099,.051,.054,.012,silverColor(id));
          k.print(-.035,1.413,.056,.224,.078,'locker'+id,c=>{
            c.fillStyle='#cdccb8';c.fillRect(0,0,512,128);
            c.fillStyle='#283c4e';c.font='bold 99px monospace';c.textAlign='center';
            c.fillText((upper?'B':'A')+' '+String(id).padStart(2,'0'),250,99,451);
          });
          k.detail(()=>{
            for(const a of [.42,1.55])k.box(-pitch*.466,a,.072,.025,.086,.037,steel);
            for(let j=0;j<4;j++){
              const y=.169+k.r()*.096;
              k.box(-pitch*.41+k.r()*.201,y,.054,.013+k.r()*.04,.008,.006,j%2?0xb7804c:steel,'paint',0,0,k.r()*.67);
            }
            if(variant===3)patch(k,-.073,1.208,.057,.121);
            if(variant===2||variant===6){
              k.box(-.054,1.123,.06,.137,.181,.009,variant===2?0xffd578:0xe3e5d6,'paint',0,0,.122);
              k.box(-.067,1.197,.071,.051,.017,.014,red);
              for(let j=-1;j<=1;j++)k.box(-.052,1.124+j*.028,.069,.087,.008,.006,slate,'paint',0,0,.122);
            }
          });
        });
      }
    });
    return n+count;
  }
  function silverColor(id){return id%6?0xb8b9ae:gold;}
  function teaching(k,x,y,z,angle,topic,variant){
    k.at(x,y,z,angle,()=>{
      k.box(0,0,.042,4.231,1.756,.074,oak,'wood');
      k.box(0,-.824,.149,4.286,.066,.199,ivory);
      for(const s of sides)k.box(.734*s,-.777,.165,.143,.019,.034,s<0?gold:white);
      k.print(0,0,.089,4.112,1.593,'lesson'+topic,c=>{
        const r=LM.rng(311+variant*47);
        c.fillStyle=variant===1?'#234a4b':variant===2?'#283c5a':'#204742';c.fillRect(0,0,512,128);
        for(let j=0;j<1200;j++) {
          c.fillStyle='rgba(245,238,211,.037)'; c.fillRect(r()*512,r()*128,r()*12,1);
        }
        c.fillStyle='#ffdb87';c.font='bold italic 19px Georgia';c.fillText(topic,18,29,284);
        c.fillRect(16,35,206,1.3);c.fillStyle='#e6efe2'; c.font='italic 14px Georgia';
        const lines=[
          ['A = π r²','V = 4/3 π r³','C = 2 π r'],
          ['01   Find the horizon','02   Block in the shapes','03   Light and shadow'],
          ['Mercury    Venus    Earth    Mars','Jupiter    Saturn    Uranus    Neptune','One trip around the sun = one year'],
          ['H₂O     2 : 1','Measure the volume','Record the temperature'],
          ['Allegro  ♩ = 128','First rehearsal     3.30','Bring your sheet music'],
          ['1   Sketch the flow','2   Write the loop','3   Test your work']
        ];
        lines[variant].forEach((s,i)=>c.fillText(s,20,57+24*i,225));
        c.strokeStyle='#f3e9d2';c.lineWidth=1.63;
        if(variant===2){
          c.translate(372,68);
          for(let j=1;j<=5;j++){c.beginPath(); c.ellipse(0,0,j*23,j*9,-.16,0,tau);c.stroke();}
          for(let j=0;j<6;j++){c.fillStyle=['#eab652','#eaa06c','#97beed'][j%3];c.beginPath();c.arc(j*23*Math.cos(j),j*9*Math.sin(j)-.15*j*23*Math.cos(j),j===0?8:3+j*.33,0,tau);c.fill();}
        }else if(variant===4){
          for(let j=0;j<5;j++)c.fillRect(281,40+j*10,207,1.2);
          for(let j=0;j<10;j++){
            const px=291+j*19,py=46+Math.round(r()*7)*5;
            c.beginPath();c.ellipse(px,py,5,3,-.3,0,tau);c.fill();c.fillRect(px+4,py-27,1.62,27);
          }
        }else if(variant===3){
          for(let j=0;j<5;j++){
            const x=307+j*37;
            c.strokeRect(x,24,21,72);c.fillStyle=paperShade(j);c.fillRect(x+3,91-j*11,15,4+j*11);
          }
          c.fillStyle='#d2d9d1';c.fillRect(294,72,197,3);
        }else{
          c.beginPath();c.moveTo(281,99);c.lineTo(370,18);c.lineTo(486,99);c.closePath();c.stroke();
          c.beginPath();c.ellipse(376,68,55,44,0,0,tau);c.stroke();
          c.strokeStyle='#ffd48a';c.beginPath();c.moveTo(376,16);c.lineTo(376,111);c.moveTo(285,68);c.lineTo(480,68);c.stroke();
        }
      });
    });
  }
  const paperShade=i=>['#e79163','#89c3aa','#ebc659','#898ddd','#f3dad6'][i%5];
  function corridors(k) {
    let n=1,desk=0;
    for(const b of k.def.boxes){
      const [x,y,z,w,h,d,c,f,kind]=b;
      if(isDesk(b)||w===3.2 && (h===.76||h===.42) && x< -26) tables(k,b,++desk);
      if(z===-9.8&&h===1.9&&kind==='metal')n=lockers(k,b,n);
      if(c===0x7a5230 && w===7.5){
        for(const s of sides) k.library(x,y+.061,z+s*.312,w,1.795,4,s<0?pi:0);
      }
      if(!f && h===3.9 && kind==='plaster'){
        Art.faces(k,b,(len,_,s,axis)=>{
          const hall=!axis && (z===-10.05&&s===1||z===-5.95&&s===-1);
          k.dado(0,0,0,len,0,hall?(y>1?teal:blue):0x8eaaa6,ivory,hall?1.237:.974);
          k.box(0,3.775,.035,len,.221,.073,ivory);
          if(hall){
            k.box(0,3.089,.014,len,.127,.023,y>1?teal:navy);
            k.box(0,2.979,.011,len,.039,.025,gold);
          }
        });
      }
      if(!f && ((w===1.5 && d===.38) || (w===.38 && d===1.5))){
        const sw=w<d;
        k.box(x,y+h+.007,z,sw?.354:1.492,.014,sw?1.492:.354,0x727b82,'deck');
        k.box(x-(sw?.159:0),y+h+.017,z+(sw?0:.159),sw?.042:1.485,.006,sw?1.485:.042,gold);
      }
      if(c===0x2f6f9f && h===1 && y===4.2){
        k.box(x,5.226,z,w+.072,.058,d+.067,ivory);
        k.box(x,4.351,z,w+.037,.073,d+.039,navy);
      }
      if(x===-3.5&&w===5&&d===1.6&&y===2.8){
        for(const s of sides)k.beam([-3.5+2.29*s,3.846,4.004],[-3.5+2.29*s,3,5.5],.046,slate);
      }
      if(w===5.6 && h===.92){
        k.box(x,y+h-.047,z,w+.038,.107,d+.043,0x637780,'deck');
        for(const s of sides)for(let j=-3;j<=3;j++){
          k.box(x+j*.781,y+.444,z+.46*s,.738,.737,.033,0x517174);
          k.box(x+j*.781,y+.656,z+.49*s,.18,.033,.058,ink);
        }
        for(const px of [x+1.3,x-1.9]) {
          k.cyl(px,y+1.181,z,.021,.524,steel);
          k.pipe([px,y+1.409,z],[px+.171,y+1.409,z],.028,steel);
        }
      }
    }
    for(const [x,y,z,f,code,text,w] of k.def.signs.slice(1)){
      const upper=y>4, floor=upper?4.2:0;
      const width=text==='LOBBY'?5:1.4;
      k.jamb(x,floor+.023,z-f*.101,width,2.17,.218,0,slate,upper?teal:blue);
      k.box(x,y,z-f*.037,w+.107,.533,.057,slate);
      k.box(x,y+.301,z-f*.014,w+.173,.022,.059,upper?gold:teal);
    }
    // All teaching surfaces are wall-mounted so changing the Prop Hunt
    // seed cannot leave a chalk drawing hanging where a whiteboard used to be.
    for(const y of [0,4.2]) {
      const upper=y>1;
      const topics=upper?[['SOLID GEOMETRY',0],['OUR SOLAR SYSTEM',2],['THE LAB',3],['RHYTHM',4]]:
        [['OUR SOLAR SYSTEM',2],['SOLID GEOMETRY',0],null,null];
      for(let j=0;j<4;j++) {
        const x=[-17.1,-8.1,.9,13.8][j];
        if(topics[j])teaching(k,x-.013,y+1.958,-14.493,-pi/2,...topics[j]);
      }
      teaching(k,-17.12,y+1.974,-1.06,-pi/2,'ORBITAL MOTION',2);
      teaching(k,-8.12,y+1.98,-1.08,-pi/2,upper?'COMPUTING':'PERSPECTIVE',upper?5:1);
      if(upper) teaching(k,.88,y+1.972,-.72,-pi/2,'SOLID GEOMETRY',0);
      for(const x of [-21.27,-14.82,2.904])k.bulletin(x,y+1.986,-10.127,2.62,1.029,pi,'NEWS',Math.abs(x|0));
      k.bulletin(4.625,y+1.789,-6.008,3.476,1.24,pi,upper?'SCIENCE':'SPORTS',upper?1:2);
      k.bulletin(-16.9,y+1.856,-6.011,3.13,1.203,pi,upper?'CLUBS':'ART CLUB',upper?3:1);
      k.clock(-9.238,y+2.45,-9.989,.343,0,slate);
      k.clock(-16.885,y+2.947,-15.35,.341,pi/2,teal);
      k.clock(-28.54,y+2.862,-19.783,.426,0,ink);
      // Long conduit and suspended twin tubes trace both floors of the spine.
      for(let i=0;i<6;i++){
        const x=-24.715+6.649*i;
        k.box(x,y+3.733,-8,2.543,.091,.47,slate);
        for(const s of sides){
          k.box(x+s*1.083,y+3.84,-8,.022,.153,.029,steel);
          k.lamp(x,y+3.65,-8+s*.119,2.26,0,0xffefcb,.112,pi/2);
        }
        k.spill(x,y+.36,-8,0xffdaaa,.245,2.909,3.941,1.946);
      }
      for(const s of sides) {
        k.box(-11.97,y+.035,-8+s*1.336,51.509,.009,.081,upper?teal:blue);
        k.box(-11.97,y+.035,-8+s*1.221,51.509,.009,.027,gold);
        k.pipe([-37.722,y+3.778,-8+s*1.772],[13.771,y+3.778,-8+s*1.772],.046,steel);
      }
      for(const x of [-30.3,-12.5,7.33]) {
        for(const z of [-12.477,-3.56]) {
          k.box(x,y+3.831,z,5.164,.077,.363,steel);
          k.lamp(x,y+3.75,z,4.91,0,0xfff5dc,.12,pi/2);
        }
      }
    }
    // Lobby trophy case, recessed inside the original glass-fronted cabinet.
    k.at(-7.071,0,-1.05,pi/2,()=>{
      k.box(0,1.402,.013,3.006,1.006,.044,0x21454a);
      for(let j=-2;j<=2;j++){
        const x=j*.565,h=.262+.089*(2-Math.abs(j));
        k.box(x,.98,.063,.333,.089,.168,oak);
        k.cyl(x,1.112,.098,.046,.224,brassTone(j));
        k.cyl(x,1.188+h/2,.093,.058,h,brassTone(j),'paint',10,.17);
        for(const s of sides)k.beam([x+s*.097,1.216,.091],[x+s*.224,1.159+h,.091],.032,gold);
      }
      for(const s of sides)k.box(1.51*s,1.41,.107,.062,1.034,.068,ivory);
      k.lamp(0,1.904,.123,2.863,0,0xffe5b9,.365,pi/2);
      k.board(0,.666,.015,2.137,.29,'PINECREST   /   HONOURS',0,teal,ivory);
    });
    k.board(-37.771,2.672,-14.838,4.737,.84,'THE   LUNCH   LINE',pi/2,red,white);
    k.board(-37.773,6.813,-8,3.476,.691,'READING ROOM',pi/2,teal,ivory);
    k.spill(-34,4.844,-8,0xffb368,.478,5.113,2.713,3.766);
    for(const y of [0,4.2]){
      for(const s of sides) {
        const z=s<0?-19.8:3.8;
        const cells=s<0?[[-12,51.5]]:y>0?[[-12,51.5]]:[[-35.399,4.79],[-18,25.9],[5.88,15.68]];
        for(const [x,w] of cells)k.dado(x,y,z-s*.012,w,s<0?0:pi,0x738c87,ivory,.861);
      }
    }
  }
  const brassTone=j=>j%2?0xcad3d2:0xecba5b;

  function facade(k) {
    for(const s of sides) {
      const z=s>0?4:-20,ry=s>0?0:pi,face=z+s*.013;
      const cols=[-35.012,-30.261,-23.76,-19.201,-14.71,-10.332,-5.816,-1.116,4.28,9.708];
      for(const y of [0,4.2]){
        for(const x of cols){
          if(z===4 && (y===0 && x===-30.261 || x===-5.816 || x===-1.116))continue;
          const w=x===-35.012?2.735:x===-30.261?2.864:x===4.28||x===9.708?3.945:3.251;
          k.window(x,y+1.891,face,w,1.827,ry,'street',0xe4d7b8,3);
          k.window(x,y+1.891,z-s*.217,w,1.827,ry+pi,'out',0xd6ccba,3,true);
          k.sunPatch(x,y+.056,z-s*.361,w,3.523,ry+pi,0xffce86);
          for(const side of sides) k.box(x+side*(w*.5+.126),y+1.931,z+.051*s,.088,2.09,.164,0x6a4c43);
          k.box(x,y+2.967,z+s*.088,w+.511,.216,.267,0xccb993,'stone');
        }
      }
      for(const x of [-37.661,-26,-17,-8,1,13.644]){
        k.box(x,4.521,z+s*.057,.519,9.065,.376,0xc87550,'brick');
        for(const y of [.281,3.886,8.213]) k.box(x,y,z+s*.067,.689,.429,.497,ivory,'stone');
      }
      for(const y of [4.135,8.692,9.01]) k.box(-12,y,z+s*.154,52.417,.132,.347,ivory);
      k.box(-12,8.924,face,52.154,.114,.389,slate);
      for(const x of [-32.87,12.667]){
        if(x<0 && s>0) continue;
        k.pipe([x,.033,z+s*.283],[x,9.042,z+s*.283],.067,steel);
        for(let j=0;j<5;j++)k.box(x,.62+j*1.96,z+s*.242,.179,.052,.237,slate);
      }
    }
    k.window(-3.5,6.129,4.018,4.224,2.146,0,'street',ivory,4);
    k.window(-3.5,6.129,3.781,4.224,2.146,pi,'out',ivory,4,true);
    k.sunPatch(-3.5,4.255,3.668,4.218,3.741,pi,0xffdeab,4);
    k.jamb(-3.5,.024,3.9,3,2.569,.2,0,navy,ivory);
    k.jamb(-32,.024,3.9,2,2.28,.2,0,navy,ivory);
    for(const [x,z,y,h] of [[-37.9,-8,0,2.3],[13.9,-8,0,2.4],[13.9,-8,4.2,2.2],[20.125,-8,0,2.4],[20.125,-8,4.2,2.2]]) k.jamb(x,y+.02,z,2,h-.02,.24,pi/2,navy,ivory);
    // The original school plaque sits directly under the band course.
    for(const s of sides){
      const x=-3.5+2.592*s;
      k.box(x,1.971,4.122,.38,3.975,.487,ivory,'stone');
      k.box(x,.468,4.169,.467,.947,.531,0x605857,'stone');
      k.lamp(x,2.259,4.4,.232,0,0xffe291,.671);
      k.box(x,5.914,4.198,.308,3.928,.431,ivory,'stone');
      k.box(x,7.855,4.218,.516,.266,.503,ivory);
    }
    k.box(-3.5,2.939,5.63,5.429,.321,.133,navy);
    k.box(-3.5,2.809,5.629,5.447,.062,.166,gold);
    k.lamp(-3.5,2.751,4.951,2.584,0,0xffca7b,.561,pi/2);
    k.box(-3.5,3.655,4.01,4.938,1.226,.044,navy);
    k.box(-3.5,9.448,2.442,5.044,3.342,3.7,0xc17858,'brick');
    k.box(-3.5,10.941,2.461,5.458,.272,4.079,ivory);
    k.clock(-3.5,9.539,4.294,1.283,0,navy,white);
    k.roof(-3.5,11.157,2.45,5.79,4.36,1.221,0x495867,'works',0,ivory);
    k.box(-3.5,7.947,4.31,5.669,.234,.474,ivory);
    k.box(-3.5,8.244,4.32,5.783,.347,.512,navy);
    for(const x of [-9.434,2.446]){
      k.box(x,5.838,4.275,1.218,3.835,.062,teal);
      for(const a of sides)k.box(x+a*.548,5.921,4.316,.052,3.674,.024,gold);
      k.pipe([x-.763,7.759,4.255],[x+.763,7.759,4.255],.043,slate);
      for(const a of sides) k.box(x+a*.688,7.759,4.133,.072,.069,.287,slate);
      patch(k,x,6.451,4.321,1.023);
      k.sign(x,5.339,4.329,.816,.326,'P C',null,ivory,0,false);
    }
    for(let j=0;j<6;j++) for(const a of sides){
      const x=-3.5+a*(2.834+j*.645);
      Art.tuft(k,x,.021,4.381+.217*k.r(),.485+k.r()*.216,0xbadb90);
    }
    for(const s of sides){
      for(let i=0;i<3;i++) {
        const x=-35.1+i*12.581;
        k.box(x,8.775,-10.612+s*3.8,3.92,.851,1.635,steel,'works');
        k.vent(x,8.772,-9.73+s*3.8,3.281,.557);
      }
      k.box(17,6.521,-8+s*1.081,6,.137,.148,slate);
      for(let j=0;j<6;j++)k.box(14.29+j*1.071,5.843,-8+s*1.12,.102,1.335,.113,slate);
    }
  }
  function banners(k) {
    for(const y of [0,4.2]){
      for(const [x,z,mode] of [[-16.88,-12.441,0],[-25.88,-17.962,1],[-16.88,1.74,1],[-25.88,1.74,0],[1.12,-16,0]]) {
        k.at(x,y+2.046,z,pi/2,()=>{
          k.box(0,0,.027,1.718,1.818,.061,oak,'wood');
          k.print(0,0,.064,1.639,1.735,'wallchart'+mode,c=>{
            c.save();c.scale(4,1);
            c.fillStyle=mode?'#18394c':'#f6dfaf';c.fillRect(0,0,128,128);
            c.fillStyle=mode?'#f2c070':'#264e49';
            c.font='900 11px Arial';c.fillText(mode?'MOON PHASES':'THE COLOUR WHEEL',7,16,114);
            c.fillRect(7,21,114,1.46);
            if(mode){
              for(let j=0;j<8;j++){
                const x=20+j%4*29,y=j<4?49:89;
                c.fillStyle='#fae5a6';c.beginPath();c.arc(x,y,11,0,tau);c.fill();
                if(j!==4){c.fillStyle='#0f2738';c.beginPath();c.arc(x+(j>4?-1:1)*Math.min(j,8-j)*3.45,y,10.64,0,tau);c.fill();}
                c.fillStyle='#caddd5';c.fillRect(x-7,y+15,14,1.7);
              }
            } else {
              c.translate(64,72);
              for(let j=0;j<12;j++){
                c.fillStyle=['#ca4730','#de6b25','#eba827','#ead937','#bed04f','#81a745','#318259','#408f95','#466eaa','#444286','#80518e','#bd4963'][j];
                c.beginPath();c.moveTo(0,0);c.arc(0,0,41,0,pi/6);c.fill();c.rotate(pi/6);
              }
              c.fillStyle='#f8edce';c.beginPath();c.arc(0,0,17,0,tau);c.fill();
            }
            c.restore();
          });
        });
      }
      k.bulletin(-16.888,y+1.764,-17.579,2.558,1.115,pi/2,'CLUBS',2);
      k.board(-8.35,y+2.049,-6.004,3.697,.462,y?'LIBRARY    ›':'LUNCH HALL    ›',pi,navy,ivory);
      for(const x of [-21.5,-12.5,7.5]){
        k.box(x,y+3.436,-19.753,5.16,.219,.107,slate);
        for(let j=0;j<11;j++) k.box(x+(j-5)*.427,y+3.434,-19.679,.323,.025,.103,steel);
      }
      for(const s of sides) {
        const z=-8+1.857*s;
        k.box(13.762,y+2.99,z,.074,.696,1.265,navy);
        k.sign(13.717,y+2.99,z,1.179,.363,'GYM',navy,ivory,-pi/2);
      }
      k.board(-37.788,y+2.684,-2.89,3.787,.612,y?'REFERENCE':'TODAY’S SPECIALS',pi/2,teal,ivory);
    }
  }

  function hoop(k,x,z,s){
    k.at(x,0,z,s*pi/2,()=>{
      k.box(0,1.213,0,.357,2.39,.364,navy);
      k.box(0,1.712,0,.367,.104,.374,gold);
      patch(k,0,1.038,.186,.316);
      for(const a of sides){
        k.box(a*.822,3.348,.264,.07,.841,.027,slate);
        k.box(0,3.356+a*.384,.264,1.663,.06,.023,slate);
        k.box(.312*a,3.257,.269,.035,.397,.018,red);
        k.box(0,3.257+.181*a,.269,.651,.035,.019,red);
        k.beam([0,2.732,0],[.667*a,3.317,.147],.049,slate);
      }
      const ring=new T.TorusGeometry(.249,.018,6,24);
      k.mesh(ring,0,3.042,.514,1,1,1,0xe85828,'paint',pi/2);
      ring.dispose();
      k.box(0,3.025,.319,.127,.058,.137,red);
      for(let i=0;i<12;i++){
        const t=i*pi/6;
        for(const a of sides) k.pipe([.248*Math.cos(t),3.035,.514+.248*Math.sin(t)],
          [.151*Math.cos(t+a*.777),2.733,.514+.151*Math.sin(t+a*.777)],.008,white,'paint',4);
      }
    });
  }
  function sports(k){
    for(const [x,z,s] of [[24.6,-8,1],[44.9,-8,-1],[19,20,1],[43,20,-1]]) hoop(k,x,z,s);
    k.print(33,.045,-8,4.447,4.447,'pinecrest',c=>crest(c),0,-pi/2);
    k.print(31,.044,20,3.741,3.741,'pinecrest',c=>crest(c),0,-pi/2);
    for(const [x,z,r] of [[33,-8,2.652],[31,20,2.371],[28.521,-8,1.782],[40.816,-8,1.782],[23.5,20,1.624],[38.5,20,1.624]]){
      const geo=new T.RingGeometry(r-.075,r,48);
      k.mesh(geo,x,.041,z,1,1,1,white,'paint',-pi/2);
      geo.dispose();
    }
    for(let j=0;j<5;j++){
      const z=1.25+j*.9,y=(j+1)*.38;
      k.box(34,y-.058,z-.009,15.97,.049,.025,white);
      for(let n=-5;n<=5;n++) k.box(34+n*1.373,y+.006,z+.435,.062,.01,.824,n%3?navy:gold);
    }
    for(const s of sides) {
      const z=s<0?-21.75:5.75,angle=s<0?0:pi;
      for(let i=0;i<4;i++) {
        const x=24+i*5;
        k.window(x,6.786,z,3.978,1.88,angle,'out',slate,4);
        k.window(x,6.786,z+s*.258,3.978,1.88,angle+pi,'street',slate,4);
        k.sunPatch(x,s<0?4.218:1.924,s<0?-21.5:5.491,3.829,s<0?3.1:1.393,angle,0xffe5b9);
        k.spill(x,.379,z-s*5.298,0xffde9e,.581,3.613,4.411,5.183);
      }
      for(const y of [4.891,5.177,8.719]) {
        k.box(33,y,z-.019*s,25.424,y===4.891?.421:.117,.049,y===5.177?gold:navy);
        k.box(33,y,z+.266*s,25.45,y===4.891?.427:.128,.062,y===5.177?gold:navy);
      }
      k.at(s>0?45.74:20.26,0,-8,-s*pi/2,()=>{
        k.box(0,5.61,.063,27.403,.271,.081,navy);
        k.box(0,5.813,.064,27.403,.067,.083,gold);
        for(let j=-3;j<=3;j++){
          if(j===0)continue;
          const x=j*3.035;
          k.box(x,6.689,.071,1.583,3.003,.096,j%2?teal:navy);
          k.box(x,5.312,.132,1.536,.139,.048,gold);
          patch(k,x,7.274,.124,1.181);
          k.sign(x,6.167,.134,1.211,.433,'20'+(17+j*2+s),null,white,0,false);
        }
        k.box(0,7.027,.101,3.829,1.976,.226,ink);
        k.print(0,7.027,.231,3.609,1.826,'score',c=>{
          c.fillStyle='#101925';c.fillRect(0,0,512,128);
          c.fillStyle='#e8dfc7';c.font='bold 21px Arial';c.textAlign='center';
          c.fillText('HOME',73,26);c.fillText('VISITORS',434,26,133);c.fillText('PERIOD  3',254,105);
          c.fillStyle='#f36e4d';c.font='bold 56px monospace';c.fillText('04:32',255,68,175);
          c.fillStyle='#f5c35c';c.fillText('42',72,93);c.fillText('38',441,93);
        },0,0,true);
        if(s>0)k.dado(0,0,0,27.487,0,teal,gold,2.131);
      });
      k.box(33,9.524,z+s*.311,26.541,.275,.351,slate);
    }
    for(let j=0;j<6;j++){
      const z=-19.88+j*4.756;
      k.truss(33,8.688,z,25.524,.875,.334,slate,15);
      k.pipe([20.32,9.22,z+.376],[45.71,9.22,z+.376],.094,0xa54432);
      for(const x of [26.5,39.5]) {
        k.cyl(x,8.258,z,.473,.356,slate,'paint',10,.119);
        k.cyl(x,8.061,z,.431,.041,0xffefd2,'lit',10);
        k.halo(x,8.019,z,0xffcf89,2.439,.64);
        k.spill(x,.291,z,0xffdcab,.32,5.293,4.351,4.91);
      }
    }
    k.board(34,3.744,6.017,12.711,1.45,'PINECREST   ATHLETICS',0,navy,ivory);
    k.jamb(22.6,.018,5.875,2.4,2.573,.25,0,slate,gold);
    for(let j=0;j<4;j++){
      const x=27.548+4.355*j;
      k.box(x,1.374,6.063,3.736,2.716,.155,teal);
      k.box(x,1.482,6.151,3.604,2.444,.026,navy);
      patch(k,x,1.67,6.19,1.711);
    }
  }

  function bus(k) {
    k.at(-14,0,-29,0,()=>{
      k.box(0,.325,0,11.821,.554,1.857,ink);
      k.box(0,.472,0,12.103,.282,2.427,0x343842);
      for(const a of sides) {
        k.at(0,0,a*1.205,a<0?pi:0,()=>{
          k.box(0,.413,.007,6.434,.423,.084,0xd29027);
          k.box(0,.541,.061,6.442,.068,.037,ink);
          k.box(0,1.237,0,11.976,.128,.047,ink);
          k.box(0,1.691,.018,11.924,.117,.046,ink);
          k.box(0,2.981,.016,11.969,.074,.066,0xffdc77);
          for(let i=0;i<10;i++) {
            k.window(-5.28+1.173*i,2.301,0,.973,.865,0,'street',ink,1);
          }
          for(const s of sides) {
            const x=s*3.799;
            k.pipe([x,.647,-.144],[x,.647,.11],.631,ink,'paint',20);
            k.pipe([x,.647,.11],[x,.647,.142],.354,steel,'paint',16);
            k.pipe([x,.647,.142],[x,.647,.173],.189,darkHub,'paint',12);
            for(let j=0;j<8;j++) k.pipe([x+.265*Math.cos(pi*j/4),.647+.265*Math.sin(pi*j/4),.144],[x+.265*Math.cos(pi*j/4),.647+.265*Math.sin(pi*j/4),.169],.034,ivory,'paint',6);
            k.box(s*5.395,.872,.023,.523,.1,.051,red);
          }
          k.sign(0,1.451,.059,5.372,.31,'PINECREST   PUBLIC   SCHOOLS',null,ink,0,false);
          k.sign(0,.898,.049,1.234,.341,'N°  17',null,ink,0,false);
        });
        k.at(a*6.01,0,0,a*pi/2,()=>{
          k.window(0,2.26,0,2.064,.894,0,'street',ink,2);
          k.sign(0,2.983,.041,1.692,.307,'SCHOOL  BUS',gold,ink,0,false);
          k.box(0,.45,0,2.473,.237,.281,slate);
          k.box(0,.894,.032,1.214,.442,.149,ink);
          for(let j=-3;j<=3;j++)k.box(j*.146,.914,.122,.052,.386,.028,steel);
          for(const s of sides){
            k.pipe([.827*s,1.061,.047],[.827*s,1.061,.106],.166,a>0?white:red);
            k.pipe([.981*s,3,.037],[.981*s,3,.069],.085,red);
          }
        });
      }
    });
    for(let x=-43;x<49;x+=3.517) k.box(x,.033,-25,.87,.015,.094,ivory);
    for(let x=-5;x<48;x+=5.84) k.box(x,.034,-31.731,.119,.016,6.787,ivory);
    k.board(-31,2.219,-24.53,3.114,.346,'CYCLE   PARKING',0,teal,ivory);
  }
  const darkHub=0x30313a;
  function stage(k) {
    k.at(-26,.6,11.52,0,()=>{
      k.box(0,1.28,.021,8.327,2.582,.061,navy);
      k.truss(0,2.935,0,8.688,.473,.372,slate,12);
      k.print(0,1.289,.068,6.51,2.454,'showtime',c=>{
        c.fillStyle='#192740';c.fillRect(0,0,512,128);
        for(let j=0;j<198;j++){
          c.fillStyle=j%2?'#e3a147':'#dbc49a';c.fillRect(k.r()*512,k.r()*128,2,1.4);
        }
        c.fillStyle='#fff1cc';c.textAlign='center';c.font='bold 16px Arial';c.fillText('P I N E C R E S T   •   P R E S E N T S',256,28,341);
        c.fillStyle='#fbc36e';c.font='900 italic 54px Georgia';c.fillText('Spring Follies',256,79,432);
        c.fillStyle='#ffebdd';c.font='bold 14px Arial';c.fillText('ONE NIGHT ONLY     /     7 PM',256,109);
      });
      for(const s of sides) {
        k.box(4.034*s,1.481,.002,.217,2.971,.281,slate);
        for(let j=0;j<7;j++)k.cyl(s*(3.039+.14*j),1.324,.074,.132,2.622,j%2?0x7d2940:0xa7443a,'paint',9,.173);
        k.box(s*3.449,1.297,.219,1.095,.111,.052,gold);
        for(let j=0;j<3;j++) {
          const x=s*(.617+j*1.147);
          k.box(x,2.639,.122,.259,.324,.263,ink);
          k.lamp(x,2.508,.257,.196,0,0xffce81,.631,.731);
          k.spill(x,.322,.873,0xffbd73,.677,1.541,2.571,2.398);
        }
      }
    });
    for(let i=0;i<5;i++) k.box(-26,.38*(i+1)+.007,17.586+i,15.987,.012,.112,oak);
    for(const s of sides){
      k.box(-6+s*1.995,1.602,17,.081,.121,4.023,red);
      k.box(-6+s*1.995,2.515,17,.131,.07,4.098,red);
      k.box(-6+s*1.62,1.887,15.008,.633,.698,.153,navy);
      patch(k,-6+s*1.62,1.887,14.926,.569,pi);
    }
  }

  function neighbours(k) {
    k.backdrop(()=>{
      for(const s of sides) {
        for(let j=0;j<9;j++) {
          const x=-56+j*13.54,z=s*(47+5*k.r()),h=4.83+k.r()*3.606;
          k.at(x,0,z,s>0?pi:0,()=>{
            k.box(0,h*.5,0,10.123,h,8.89,[0xbd9671,0x986054,0xa9a997,0x779899][j%4],'brick');
            k.roof(0,h,0,10.655,9.266,2.147,0x685554,'wood',0,ivory);
            for(let n=-1;n<=1;n++)k.window(3.12*n,h-1.622,4.451,1.513,1.589,0,'street',ivory);
            k.box(3.278,h+1.012,1.123,.972,3.676,1.14,0x91674d,'brick');
          });
          Art.tree(k,x+3.69,s*(38.7+k.r()*2.6),1.57+k.r()*.68,true,0,true);
        }
        for(let j=0;j<13;j++)Art.tree(k,3+s*(54.72+k.r()*8),-37+j*6.21,1.128+k.r()*.901,j%4!==0,0,true);
      }
    });
    for(const [x,y,z,w,h,d,c] of k.def.boxes){
      if(h!==1.2||c!==0x3a3f44)continue;
      const side=w<d;
      k.at(x,0,z,side?pi/2:0,()=>{
        const l=side?d:w;
        k.box(0,1.193,0,l,.119,.361,ivory,'stone');
        for(let i=-l*.5+.28;i<l*.5;i+=5.47){
          k.box(i,.724,0,.525,1.448,.528,0xbb7558,'brick');
          k.box(i,1.429,0,.62,.138,.619,ivory);
        }
      });
    }
  }


  Art.worlds.school={
    sky:['borough',0x5789b9,0x899f92,.521,2,1.18,.432,1.036],
    light:{hemi:[0xfff6ee,0x959cb0,.963],sun:[0xffe4bc,.847,[-12,19,13]],fog:[0xe2e5d8,50,127]},
    build(k,w,root){facade(k);corridors(k);banners(k);sports(k);bus(k);stage(k);neighbours(k);}
  };
})();
