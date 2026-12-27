// Landmarks for Halloway, Route 9 and Tinkerwick. The original boxes keep
// their ray, navigation and support roles underneath the sculpted shells.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,tau=2*pi,sides=[-1,1];
  const ink=0x182434,iron=0x3d4857,tin=0x87939d,silver=0xb8c6cc,white=0xffedc9;
  const oak=0x73422d,blue=0x305882,red=0xc34334,teal=0x286c6d,lime=0x68b89c;
  const warm=0xffc270,brass=0xc89345,gold=0xe3af38,ivory=0xf1e6cf;
  const sphere=new T.SphereGeometry(1,20,13),pebble=new T.SphereGeometry(1,9,6);
  const torus=new T.TorusGeometry(1,.023,6,40);
  const dome=new T.SphereGeometry(1,32,11,0,tau,0,pi/2);
  const azure=0x528db0;
  Art.surfaces.push((name,def,[x,y,z,w,h,d,c,f,t])=>{
    if(name==='museum'){
      if(c===0xbfe3ef && w===.72 && d===.72 || f===1 && w===.34 && y===1.57)return null;
      if(c===0xf3ead2 && x>16 && z<1)return null;
      if(f===1 && y>=8 && x===0 && z===0)return null;
      if(f===1 && y>=7.69 && x===0 && z>14)return null;
      if(Math.abs(x)<.4 && Math.abs(z)<.5 && y>=1.37 && y<2.41 && (c===0x4a86b8 || c===0x5f9a58))return null;
      if(h===6.9 && z===17.6)return null;
      if(f===1 && Math.abs(Math.abs(z)-5.19)<.08 && y>1.32 && [7,12].some(v=>Math.abs(Math.abs(x)-v)<.4))return null;
    }
    if(name==='toyworks'){
      if(y>=.5 && Math.abs(z-21)<1.6 && (Math.abs(x+11)<1.6 || Math.abs(x-11)<1.6))return null;
      if(y===0 && Math.abs(x-11)<1.6 && Math.abs(z-21)<1.6 && h===1.6)return null;
      if(f===1 && (y>=5.2 && z>15.71 || y>=8 && z===0 && w<=6)) return null;
      if(f===1 && c===0xfaf6e8 && x!==0)return null;
    }
    if(name==='stopover'&&c===0x4f8a52)return null;
    if(name==='stopover'&&f===1 && z>=-6.61 && z<=-6.1 && y>3.4)return null;
  });

  function fossil(k) {
    const bone=0xedd8b4,shade=0xc5aa84,socket=0x443b34;
    k.at(18.5,0,0,0,()=>{
      // Connected vertebrae, a tapering tail, rib arches and four braced
      // legs on the exact centre lines used by the old skeleton.
      function link(a,b,r,color=bone,tip=r*.79){
        k.pipe(a,b,r,color,'paint',8,tip);
        k.mesh(pebble,...a,r*1.202,r*1.129,r*1.127,color);
      }
      const spine=z=>[0,1.88+.132*Math.cos((z+4.744)*.931),z];
      for(let j=0;j<22;j++){
        const z=-7.583+j*.247;
        link(spine(z),spine(z+.249),.117,j%4?bone:shade);
        link(spine(z),[0,spine(z)[1]+.203,z-.107],.047,shade,.018);
      }
      for(let j=0;j<11;j++){
        const z=-6.614+.365*j,r=.42+.357*Math.sin(j*pi/10);
        for(const s of sides) {
          const arc=[[0,spine(z)[1],z],[.69*r*s,1.874,z-.069],[r*s,1.579,z-.111],[r*.84*s,1.172,z-.141],[.404*r*s,1.004,z-.093]];
          for(let i=0;i<4;i++)link(arc[i],arc[i+1],.043-i*.004,bone,.038-i*.004);
        }
      }
      for(const z of [-6.6,-3.2])for(const s of sides) {
        const h=s*.55,leg=[[h,.41,z],[h,.729,z-.091],[h,1.208,z+.067],[h,1.732,z],[0,1.901,z-.161]];
        for(let i=0;i<4;i++)link(leg[i],leg[i+1],i>1?.143:.098);
        for(let j=-1;j<=1;j++)link([h,.413,z],[h+.132*j,.36,z+.307-.041*Math.abs(j)],.056,bone,.029);
        k.mesh(pebble,h,1.695,z,.211,.347,.311,shade);
      }
      let p=spine(-2.164);
      for(let j=1;j<=9;j++){
        const t=j/9,q=[.092*Math.sin(t*pi),1.793+t*1.067,-2.164+1.372*t];
        link(p,q,.109-.024*t);p=q;
      }
      p=spine(-7.583);
      for(let j=1;j<=10;j++){
        const t=j/10,q=[.184*t*t,1.761-.94*t,-7.583-1.33*t];
        link(p,q,.092-.054*t);p=q;
      }
      k.mesh(sphere,0,2.816,-.669,.324,.278,.462,bone);
      k.mesh(pebble,0,2.762,-.219,.253,.216,.347,bone);
      k.mesh(pebble,0,2.524,-.386,.226,.086,.484,shade,'paint',-.104);
      for(const s of sides){
        k.mesh(pebble,.26*s,2.871,-.548,.071,.139,.134,socket);
        k.mesh(pebble,.16*s,2.824,.01,.051,.051,.082,socket);
        k.beam([.207*s,2.541,-.573],[.287*s,2.713,-.823],.076,bone);
        for(let j=0;j<8;j++)k.cyl(.188*s,2.614,-.515+j*.068,.004,.113,white,'paint',6,.033);
        k.box(s*1.294,.242,-4.596,.044,.037,9.02,brass);
        k.box(s*1.306,.195,-4.61,.039,.024,9.021,0xffd396,'lit');
        k.board(1.311*s,.17,-4.436,2.837,.177,'THE   JURASSIC   HALL',s*pi/2,ink,white);
      }
      for(const z of [-1.112,-4.1,-7.02]) {
        k.lamp(0,3.459,z,1.447,0,0xffdb91,.851,pi/2);
        k.box(0,3.579,z,.082,.143,.083,iron);
        k.spill(0,1.27,z,warm,.561,2.241,2.738,2.53);
      }
    });
  }

  function museum(k,w,root) {
    Art.treeRing(k,35,33);
    Art.fenceFinish(k);
    fossil(k);
    const patina=0x468a81,marble=0xddcca6;
    // Rotunda. A brass armillary and a spangled ceiling are visible from
    // both landings. The heavy base keeps the old globe's collision volume.
    k.at(0,1.916,0,0,()=>{
      k.mesh(sphere,0,0,0,.659,.659,.659,0x417b95);
      for(let j=0;j<31;j++) k.at(0,0,0,j*2.397,()=>{
        k.mesh(pebble,0,0,.63,.062+.14*k.r(),.094+k.r()*.118,.038,j%3?0x9f9c61:0x799568);
      },(k.r()-.5)*2.74);
      for(let j=0;j<4;j++)k.mesh(torus,0,0,0,.671,.671,.67,brass,'paint',0,j*pi/4);
      k.mesh(torus,0,0,0,.803,.803,.784,brass,'paint',.124,.392,.31);
      k.mesh(torus,0,0,0,.851,.851,.85,brass,'paint',pi/2,.235,.29);
      k.cyl(0,.773,0,.062,.213,brass);
    });
    k.cyl(0,1.364,0,.647,.123,brass,'paint',16,.466);
    k.cyl(0,.499,0,1.127,.179,patina,'stone',24,.832);
    for(const b of k.def.boxes) {
      const [x,y,z,width,h,d]=b;
      if(Math.abs(z)!==5||d!==.25||h!==3.65||width<3.6||Math.abs(x)>13) continue;
      const inward=z<0?1:-1;
      k.at(x,y,z+inward*.144,inward<0?pi:0,()=>{
        if(Math.abs(x)<4){
          k.frameArt(0,1.996,0,2.39,1.483,x<0?'temple':'canyon',0,brass,true);
        } else {
          k.box(0,1.961,.033,1.332,2.839,.073,x<0?teal:wine);
          Art.medal(k,0,2.42,.095,.47,brass);
          k.sign(0,1.481,.091,.957,.371,x<0?'ART':'SCIENCE',null,ivory,0,false);
        }
      });
    }
    k.cyl(0,7.524,0,3.312,.053,0x1a3f5d,'paint',32);
    for(let j=0;j<18;j++){
      const a=j*tau/18;
      k.pipe([0,7.457,0],[3.24*Math.sin(a),7.458,3.24*Math.cos(a)],.022,brass,'paint',6);
    }
    for(let j=0;j<77;j++){
      const a=j*2.4,r=.279+k.r()*2.971;
      k.cyl(r*Math.cos(a),7.436,r*Math.sin(a),.048,.027,0xffe0a5,'lit',5);
    }
    for(const r of [.87,1.921,3.24])k.mesh(torus,0,7.413,0,r,r,r,brass,'paint',pi/2);
    Art.chandelier(k,0,7.421,0,1.152,1.18);
    const titles=['BLUE SUMMIT','COPPER HOUR','LAGOON','STAR HARBOUR','SOLSTICE','BLUE HOUR','OLD CAPITAL','THE PASS'];
    const prints=['glacier','canyon','temple','seaport'];
    let n=0;
    for(const y of [.02,3.9])for(const s of sides)for(const x of [-12,-7,7,12]){
      const z=s*5.139,ry=s<0?pi:0;
      k.frameArt(x,y+1.924,z,1.837,1.297,prints[n%4],ry,brass,true);
      k.board(x,y+1.039,z,.937,.133,titles[n%8],ry,ink,bone);
      n++;
    }
    for(const x of [-20.8,-16.2]) {
      k.mesh(sphere,x,1.112,-12.455,.264,.195,.278,brass);
      for(const s of sides){
        k.box(x+.102*s,1.271,-12.382,.091,.013,.031,ink);
        k.box(x+.348*s,.713,-11.789,.038,.49,2.04,teal);
      }
      for(let j=0;j<6;j++) k.box(x,.978,-12.11+j*.192,.684,.031,.073,j%2?teal:0x297ab1);
      k.spill(x,.716,-11.833,warm,.537,2.007,2.716,2.161);
    }
    for(const [x,z] of [[-11.4,-11],[-7.6,-7.6],[7.4,-11],[11.6,-7.6],[-11.6,7.4],[11.6,11]]){
      const color=k.def.boxes.find(b=>b[0]===x && b[2]===z && b[1]===1.57)[6];
      k.cyl(x,1.221,z,.211,.708,0x1e3950,'paint',8);
      for(let i=0;i<4;i++)k.at(x,1.251,z,i*pi/2,()=>{
        k.box(0,0,.2,.526,.691,.076,0x16394a);
        k.cyl(0,-.096,.257,.006,.241,color,'paint',6,.148);
        k.cyl(0,.072,.257,.146,.097,color,'paint',6,.071);
        k.beam([-.107,.03,.341],[-.031,.101,.341],.021,white);
        k.box(0,-.246,.24,.431,.04,.118,brass);
        k.box(-.241,.03,.324,.015,.631,.017,0xaadcdd);
      });
      k.spill(x,1.263,z,color,.722,1.424,1.631,1.429);
      for(const s of sides)for(const t of sides)k.box(x+.373*s,1.225,z+.373*t,.037,.754,.037,brass);
      k.box(x,1.59,z,.793,.037,.791,brass);
      k.box(x,.859,z,.817,.043,.818,ink);
      k.spill(x,1.54,z,0x93d6ff,.391,1.584,1.741,1.681);
    }
    // A ribbed copper dome, fluted portico and embossed pediment.
    k.cyl(0,8.356,0,6.154,.786,marble,'stone',32);
    k.mesh(dome,0,8.677,0,5.932,4.795,5.932,patina,'works');
    k.cyl(0,13.691,0,.832,.922,marble,'stone',12);
    k.cyl(0,14.391,0,1.021,.563,patina,'paint',12,.129);
    k.mesh(sphere,0,14.76,0,.24,.247,.24,brass);
    for(let n=0;n<16;n++){
      k.at(0,8.677,0,n*pi/8,()=>{
        let p=[5.948,0,0];
        for(let j=1;j<=8;j++){
          const a=j*pi/16,q=[Math.cos(a)*5.948,Math.sin(a)*4.823,0];
          k.pipe(p,q,.059,0x94b791,'paint',6);p=q;
        }
      });
    }
    for(const x of [-7,-4.2,4.2,7]){
      k.cyl(x,3.941,17.6,.486,6.712,marble,'stone',18,.416);
      for(const h of [.675,.841,6.869,7.127]){
        k.cyl(x,h,17.6,.587,.116,h<1?ivory:brass,'paint',16);
      }
      for(let j=0;j<12;j++){
        const a=j*pi/6;
        k.pipe([x+.482*Math.cos(a),.876,17.6+.482*Math.sin(a)],[x+.414*Math.cos(a),6.868,17.6+.414*Math.sin(a)],.036,ivory,'paint',6);
      }
    }
    k.roof(0,7.833,16.5,17.596,4.847,3.078,0x45786f,'stone',0,marble);
    Art.medal(k,0,9.139,19.016,1.077,brass);
    k.board(0,5.292,18.595,11.07,1.019,'HALLOWAY   MUSEUM',0,0x223f47,0xffe09e,true);
    k.board(0,4.337,18.621,7.233,.428,'ART   •   SCIENCE   •   HISTORY',0,0x7b462e,white);
    for(const s of sides){
      k.lantern(s*2.176,2.483,14.21,0,warm,brass);
      k.lantern(s*5.694,2.45,14.228,0,warm,brass);
      k.box(s*12,4.721,14.345,1.58,4.627,.064,s>0?teal:wine);
      Art.medal(k,s*12,5.642,14.389,.634,brass);
      k.sign(s*12,3.722,14.393,1.17,.777,'HM',null,white,0,false);
      for(const y of [3.852,7.715])k.box(s*15.73,y,14.321,14.918,.199,.247,ivory,'stone');
      k.spill(s*4.179,.534,17.5,warm,.531,3.732,3.92,3.517);
      k.box(0,4.925,s*1.556,8.04,.064,.161,brass);
      for(let j=-4;j<=4;j++)k.box(.962*j,4.445,s*1.55,.049,.962,.148,brass);
    }
    k.board(10.5,2.513,26.123,2.754,.464,'TICKETS',pi,teal,white);
    k.rug(0,.023,10.021,2.786,7.252,0x295453,0,brass);
    k.spill(0,2.173,0,0xffda82,.553,4.761,2.771,4.911);
  }
  const wine=0x943943,bone=0xe0d6bb;
  function signboard(k,x,y,z,w,h,angle,title,sub,body,col,script=false) {
    k.at(x,y,z,angle,()=>{
      k.plate(0,0,.061,w+.184,h+.175,.153,ink,'paint',.098);
      k.print(0,0,.153,w,h,'marquee/'+title+sub,c=>{
        c.fillStyle=Art.css(body);c.fillRect(0,0,512,128);
        c.lineWidth=2;c.strokeStyle=Art.css(col);c.strokeRect(6,5,500,118);
        for(let i=0;i<31;i++){
          c.fillStyle='#ffe6a4';
          for(const y of [11,117]){c.beginPath();c.arc(14+i*16.11,y,1.561,0,tau);c.fill();}
        }
        c.textAlign='center';c.shadowColor=Art.css(col);c.shadowBlur=11;
        c.fillStyle=Art.css(col);c.font=script?'bold italic 75px Georgia':'900 66px Arial';c.fillText(title,256,79,462);
        c.shadowBlur=0;c.fillStyle='#ffedc7';c.font='900 17px Arial';c.fillText(sub,256,104,437);
      },0,0,true);
      k.halo(0,.008,.18,col,w*.77,.247);
      k.spill(0,-.357,.617,col,.493,w*.647,2.626,3.217);
    });
  }
  Art.billboard=signboard;
  function cactus(k,x,y,z,s){
    k.at(x,y,z,0,()=>{
      k.cyl(0,1.323,0,.292,2.667,0x467b5b,'paint',9,.273);
      k.mesh(pebble,0,2.632,0,.274,.222,.275,0x558a62);
      for(const side of sides){
        const h=1.006+.342*side;
        k.pipe([side*.181,h,0],[side*.649,h+.156,0],.155,0x467b5b);
        k.cyl(side*.616,h+.442,0,.158,.613,0x467b5b,'paint',7,.128);
        k.mesh(pebble,side*.616,h+.759,0,.129,.127,.129,0xb65c49);
        for(const a of sides) k.box(.107*a,1.328,.251*side,.021,2.542,.031,0x87996a);
      }
    },0,0,s);
  }
  Art.cactus=cactus;
  function pump(k,x,z){
    k.at(x,.18,z,0,()=>{
      for(const s of sides){
        k.at(s*.414,0,0,s*pi/2,()=>{
          k.box(0,1.19,.011,.494,.561,.047,ink);
          k.print(0,1.221,.041,.436,.397,'gas dial',c=>{
            c.fillStyle='#f3e7cb';c.fillRect(0,0,512,128);
            c.fillStyle='#ba3a28';c.fillRect(0,0,512,19);
            c.fillStyle='#382c26';c.fillRect(37,34,440,38);
            c.font='bold 36px monospace';c.fillStyle='#f4dfb0';c.textAlign='center';
            c.fillText('0 0 . 0 0',256,64);
            c.font='900 23px Arial';c.fillStyle='#20262d';c.fillText('REGULAR',256,106);
          });
          k.sign(0,.627,.029,.457,.264,'87',red,white,0,false);
          k.vent(0,.241,.031,.441,.229,0,4);
        });
        k.box(0,1.096,s*.311,.351,.421,.045,iron);
        k.pipe([.036,1.201,s*.389],[-.114,1.484,s*.361],.043,ink);
        k.cable([.031,1.199,s*.381],[.22,1.587,s*.34],1.137,.021,ink,'paint',15);
      }
      k.box(0,.094,0,.836,.165,.638,iron);
      k.box(0,1.694,0,.84,.05,.634,silver);
      k.box(0,1.776,0,.846,.046,.646,0xffde87,'lit');
      k.spill(0,.371,0,warm,.613,2.077,2.271,2.337);
    });
  }
  function stopover(k,w,root){
    Art.weather(k,root,'dust',690);
    Art.fenceFinish(k);
    k.backdrop(()=>{
      for(let j=0;j<46;j++){
        const a=j*tau/46,r=1/Math.max(Math.abs(Math.sin(a)/41),Math.abs(Math.cos(a)/34));
        const x=Math.sin(a)*r,z=Math.cos(a)*r;
        if(j%4!==1){
          const h=1.036+5.1*k.r();
          Art.rock(k,x+2*k.r(),-.918,z,2.31+k.r()*2.43,h,2.21+k.r()*3.124,j%3?0xc47043:0xc99061);
        }
        if(j%3===0)cactus(k,x,-.231,z,1+k.r()*1.54);
      }
      for(const s of sides) {
        for(let j=-3;j<=3;j++) {
          const x=j*13,z=30.8*s;
          k.cyl(x,4.77,z,.147,10.111,oak,'wood',8,.118);
          k.box(x,9.381,z,.129,.141,2.957,oak);
          for(const t of sides){
            k.cyl(x,9.667,z+t*1.159,.127,.277,iron);
            if(j<3)k.cable([x,9.661,z+t*1.159],[x+13,9.661,z+t*1.159],1.215,.034,ink,'paint',10);
          }
        }
      }
      k.box(0,-.152,0,194,.251,166,0xa56349,'stone');
    });
    for(const [x,z] of [[-32,0],[1.5,-8],[33,-22],[-6,24.6],[23,24]])cactus(k,x,0,z,.926);
    for(const s of sides){
      for(const x of [-24,-15]){
        pump(k,x,10.5+1.7*s);
        k.lamp(x,4.037,10.5+s*2.031,2.34,0,0xffe3a4,.71,pi/2);
        k.spill(x,.212,10.5+2.132*s,0xffbd78,.458,4.085,3.617,4.433);
        k.box(x,2.128,10.5,.447,.163,.447,red);
        k.box(x,3.927,10.5,1.724,.214,.75,iron);
        k.beam([x,3.156,10.5],[x+s*1.372,4.182,10.5],.182,iron);
      }
      k.box(-19.5,4.164,10.5+s*4.553,15.15,.091,.141,0xffc671,'lit');
      k.board(-19.5,4.707,10.5+s*4.621,4.847,.811,'NOVA   FUEL',s>0?0:pi,red,white,true);
      signboard(k,-31,8.717,20+s*.436,4.407,2.506,s>0?0:pi,'ROUTE 9','FUEL   •   MOTEL   •   DINER',teal,0xffdf84);
      k.pipe([-31+1.416*s,4.45,20],[-31+1.416*s,7.61,20],.11,teal);
    }
    // Enamel, stainless bands and a blue-hour neon canopy above the diner.
    signboard(k,-18.509,4.438,-6.123,7.266,1.787,0,'Moonrise','DINER    •    OPEN 24 HOURS',0x4b2332,0xffb687,true);
    for(const x of [-21.303,-15.709])k.box(x,3.382,-6.25,.117,1.384,.116,iron);
    for(let j=0;j<3;j++)k.box(-18.5,2.728+j*.121,-5.297,19.946,.078,.066,j===1?red:0x79efe4,'lit');
    for(const [x,w] of [[-26.138,3.539],[-18.5,7.199],[-10.871,3.529]]){
      k.window(x,1.589,-6.787,w,1.523,0,'street',teal,w>4?6:3);
      k.window(x,1.591,-7.039,w,1.481,pi,'out',teal,w>4?6:3);
      k.box(x,.512,-6.746,w+.218,.241,.127,red);
      for(let j=0;j<Math.floor(w/.219);j++)k.box(x-w*.5+.108+j*.219,.51,-6.671,.107,.239,.028,white);
    }
    k.box(-18.5,.014,-5.492,20.761,.026,2.538,0xc79267,'concrete');
    k.box(0,.007,1.066,68,.011,3.911,0x776667,'concrete');
    for(const a of sides){
      k.box(0,.017,1.108+1.651*a,67.982,.007,.086,ivory);
      k.box(-18.5+9.763*a,1.427,-6.769,.264,2.777,.24,teal);
      k.box(-18.5+9.763*a,1.105,-6.615,.119,1.73,.07,0xff8457,'lit');
    }
    for(const x of [-23.25,-13.75]){
      k.lamp(x,2.608,-6.688,1.471,0,0xffbd6b,.79);
      k.spill(x,.163,-6.075,0xffab62,.614,2.836,2.371,2.41);
    }
    for(const x of [-26.4,-20.6,-17,-10.9]){
      k.at(x,.02,-8,pi/2,()=>{
        k.box(0,.687,0,1.235,.073,.852,tin);
        k.box(0,.627,0,1.237,.043,.849,teal);
        for(const s of sides){
          k.plate(0,.466,s*1.052,1.163,.061,.531,red);
          k.plate(0,.732,s*1.296,1.138,.573,.097,0xc54532);
          k.box(0,.826,s*1.239,1.121,.036,.015,white);
          k.box(0,.162,s*1.067,1.217,.119,.591,ink);
          for(let j=-2;j<=2;j++)k.box(j*.188,.783,s*1.236,.016,.478,.019,0x972829);
        }
        k.pipe([0,3.169,0],[0,2.529,0],.019,iron);
        k.cyl(0,2.448,0,.288,.232,teal,'paint',12,.081);
        k.cyl(0,2.333,0,.275,.023,0xffe6a4,'lit',12);
        k.halo(0,2.287,0,warm,1.342,.823);
        k.spill(0,1.051,0,0xffc081,.452,1.836,2.244,1.622);
      });
    }
    for(let i=0;i<10;i++) k.box(-25.248+i*.551,.606,-12.089,.074,.947,.039,silver);
    k.pipe([-25.512,.31,-12.022],[-19.951,.31,-12.022],.044,tin);
    k.board(-22.952,2.623,-14.361,4.214,.429,'SHAKES   /   FRIES   /   PIES',0,teal,white,true);
    // Motel: all south-facing trims stop above the balcony access.
    for(const x of [5.7,11.926,17.981,24.143,29.504]){
      k.box(x,6.897,-8.217,.162,.823,.179,iron);
      k.box(x,6.652,-8.632,.159,.129,.978,iron);
    }
    signboard(k,18.076,8.287,-8.196,15.017,2.24,0,'M O T E L','POOL    •    VACANCY    •    A/C',0x462538,0xfa9575);
    for(const s of sides)k.box(18.076+6.411*s,7.306,-8.252,.216,1.592,.202,slate);
    for(const x of [8.612,15.099,21.139,27.514]){
      k.lamp(x,2.746,-8.084,1.49,0,0x64f0e4,.657);
      k.spill(x,.339,-7.61,0x41ebd6,.354,3.454,3.096,3.362);
    }
    for(let j=0;j<3;j++)k.box(17.547,6.489+.129*j,-8.158,25.46,.072,.192,j===1?red:0xffdeb1,'lit');
    k.board(3.452,3.047,7.712,7.351,.578,'MART   +   SERVICE',pi,red,white);
    k.cyl(0,6.291,-16.6,2.211,2.595,oak,'wood',20);
    for(const y of [5.119,5.686,6.889,7.573])k.cyl(0,y,-16.6,2.259,.123,iron,'paint',20);
    k.cyl(0,8.404,-16.6,2.477,1.33,red,'works',20,.056);
    k.sign(0,6.314,-14.326,2.863,.831,'Nº 9',teal,white);
    for(let j=0;j<15;j++) k.box(-32+j*4.196,.038,1.171,2.325,.012,.115,0xe3ad58);
    for(let j=0;j<6;j++)k.box(1.52+2.484*j,.041,21.45,.094,.013,5.441,white);
    for(let j=0;j<87;j++)k.box(20.439+k.r()*7.139,.072,5.136+k.r()*5.72,.146+k.r()*.584,.008,.021,j%3?0x94e2e2:0x3188aa);
    for(const s of sides) {
      const x=25.468+s*.448;
      k.pipe([x,.063,5.491],[x,.851,5.491],.037,tin);
      k.pipe([x,.851,5.491],[x,.837,4.751],.036,tin);
      k.pipe([x,.832,4.761],[x,.117,4.761],.038,tin);
    }
  }
  const slate=0x43526c;
  // Visible stage shafts fade out before reaching the floor. They do not
  // add shadow-casting lights or contribute a particle system per lamp.
  function shaft(root,x,y,z,r,h,col){
    const m=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{tint:{value:new T.Color(col)}},
      vertexShader:`varying float a;
        void main(){
          vec4 q=modelViewMatrix*vec4(position,1.);
          a=pow(uv.y,1.45)*smoothstep(.23,2.,-q.z);
          gl_Position=projectionMatrix*q;
        }`,
      fragmentShader:`varying float a;uniform vec3 tint;
        void main(){gl_FragColor=vec4(tint,.127*a);}`
    });
    const l=new T.Mesh(new T.CylinderGeometry(.134,r,h,18,1,true),m);
    l.position.set(x,y-h/2,z);root.add(l);
  }
  Art.shaft=shaft;
  function bear(k,x,y,z,s) {
    k.at(x,y,z,0,()=>{
      const brown=0xad7142,biscuit=0xe1ac70;
      k.mesh(sphere,0,.827,0,.849,.897,.834,brown,'carpet');
      k.mesh(sphere,0,.771,.603,.602,.591,.243,biscuit);
      k.mesh(sphere,0,2.019,0,.751,.707,.679,brown,'carpet');
      for(const a of sides) {
        k.mesh(pebble,a*.549,2.572,0,.239,.252,.213,brown);
        k.mesh(pebble,a*.548,2.576,.126,.167,.178,.096,biscuit);
        k.mesh(sphere,a*.287,2.103,.617,.067,.081,.071,ink);
        k.mesh(pebble,a*.298,2.129,.678,.021,.027,.016,white,'lit');
        k.mesh(sphere,a*.892,1.045,.109,.293,.514,.312,brown,'carpet',0,0,a*.511);
        k.mesh(sphere,a*.59,.312,.418,.361,.313,.462,brown);
        k.mesh(sphere,a*.59,.312,.811,.228,.209,.087,biscuit);
        k.plate(.149*a,1.484,.591,.276,.186,.131,red,'paint',.186);
      }
      k.mesh(sphere,0,1.859,.597,.337,.218,.226,biscuit);
      k.mesh(pebble,0,1.962,.798,.129,.076,.083,ink);
      k.mesh(pebble,0,1.49,.678,.09,.084,.073,wine);
      k.pipe([0,1.962,.818],[0,1.814,.824],.017,walnut);
      for(let j=0;j<7;j++)k.box(.131,.574+j*.063,.847,.071,.015,.013,oak,'paint',0,0,.582);
    },0,0,s);
  }
  const walnut=0x4e2b21;
  Art.bear=bear;
  function toyworks(k,w,root){
    Art.weather(k,root,'dust',551);
    Art.treeRing(k,34,30);
    Art.fenceFinish(k);
    for(const b of k.def.boxes){
      const [x,y,z,width,h,d]=b;
      if(Math.abs(z)!==6.5 || d!==.25 || h!==3.65 || width<3.321)continue;
      const side=z>0?-1:1;
      k.at(x,y,z+side*.171,side===1?0:pi,()=>{
        k.box(0,2.211,.031,width-.296,1.853,.062,0x382637);
        k.box(0,3.158,.078,width-.214,.17,.135,brass);
        for(const a of sides)for(let j=0;j<3;j++) {
          k.cyl(a*(width/2-.321-.165*j),2.16,.097,.104,1.97,j%2?0x792235:0x9f373c,'paint',7,.133);
          k.box(a*(width/2-.487),1.867,.218,.514,.091,.027,brass);
        }
        k.frameArt(0,2.147,.094,width-1.874,1.397,x>0?'stratus':'steeples',0,brass);
        k.lamp(0,3.079,.28,width*.378,0,0xffc172,.812,pi/2);
      });
    }
    for(const s of sides){
      for(const x of [-10.5,10.5]){
        k.box(x,2.917,s*6.285,1.994,.677,.091,red);
        k.board(x,2.936,s*6.208,1.59,.314,s===1?'DISPATCH':'WORKSHOPS',s===1?pi:0,blue,ivory,true);
      }
      for(let j=-3;j<=3;j++) k.box(j*1.782,.034,2.053*s,1.231,.018,.077,gold);
      k.box(s*10.64,4.217,15.773,7.463,.561,.176,blue);
      k.sign(s*10.64,4.251,15.877,5.837,.424,s<0?'GAMES  &  PUPPETS':'TRAINS  &  ROCKETS',blue,ivory);
      k.board(-16.423,4.817,s*3.993,3.761,.877,s>0?'DISPATCH':'RECEIVING',-pi/2,red,ivory,true);
      k.lamp(-16.339,3.021,s*4.218,1.169,-pi/2,warm);
      k.box(-17.397,3.084,s*3.952,2.299,.132,1.226,blue,'works');
      k.beam([-16.274,3.764,s*3.952],[-18.442,3.084,s*3.952],.048,iron);
    }
    // Two gantries over the open double-height volume, with working
    // flywheels and a line of crossed-strap theatre lamps.
    for(const s of sides){
      const z=1.798*s;
      k.truss(0,6.628,z,16.165,.741,.376,iron,17);
      k.cable([-7.847,6.447,z],[7.847,6.447,z],.933,.037,ink,'paint',18);
      for(const x of [-7.41,-4.74,-2.37,0,2.37,4.74,7.41]){
        k.pipe([x,6.624,z],[x,7.593,z],.066,iron);
        k.box(x,6.062,z,.279,.438,.169,ink);
        k.cyl(x,5.823,z,.284,.473,iron,'paint',9,.164);
        k.cyl(x,5.578,z,.258,.045,0xffe1a6,'lit',9);
        k.halo(x,5.507,z,warm,3.752,.831);
        if(x===0 || Math.abs(x)===4.74){
          k.spill(x,.996,z,warm,.924,2.649,3.19,2.456);
          if(k.high)shaft(root,x,5.571,z,1.542,5.333,warm);
        }
      }
      // Flywheels sit over the belts. Their axles meet ceiling hangers
      // rather than placing extra machinery on the walkable gallery.
      for(const a of sides){
        const x=6.457*a;
        k.box(x,5.417,z,.184,2.417,.134,iron);
        k.pipe([x,4.491,z-.35],[x,4.491,z+.35],.111,tin);
        Art.gear(k,root,x,4.491,z-s*.231,1.164,a*s*.516);
      }
      k.box(0,4.371,s*2.563,16.161,1.034,.112,blue,'works');
      k.box(0,4.893,s*2.553,16.239,.071,.189,brass);
      k.box(0,3.751,s*2.54,16.05,.111,.133,0xffbc62,'lit');
      signboard(k,0,4.411,s*2.5,7.086,1.197,s>0?pi:0,'Tinkerwick','ASSEMBLY HALL    /    LINE 0'+(s>0?1:2),wine,0xffc464,true);
      k.console(s*11.8,.618,-2.931,1.446,.511,'PRESS   0'+(s>0?2:1),0,0xffbf48);
      k.hazard(s*11.8,2.781,-3.178,1.517,.228);
      k.lamp(s*11.8,2.34,-3.083,.784,0,warm,.994);
      k.plate(s*11.8,1.852,-3.906,1.044,.122,1.106,red);
      k.spill(s*11.8,.852,-3.12,0xffa349,.676,2.214,2.126,2.528);
      for(const side of sides) {
        const face=s*1.3+.45*side;
        k.box(0,.154,face,15.071,.131,.064,blue,'works');
        for(let j=-9;j<=9;j++){
          const x=j*.788;
          k.pipe([x,.496,face],[x,.496,face+.077*side],.206,ink,'paint',12);
          k.pipe([x,.496,face+.074*side],[x,.496,face+.102*side],.157,tin,'paint',10);
          k.pipe([x,.496,face+.091*side],[x,.496,face+.117*side],.069,brass,'paint',8);
        }
        k.box(0,.739,face+.053*side,15.181,.071,.038,gold);
      }
      for(let j=0;j<35;j++)k.box(-7.391+j*.434,.807,s*1.3,.031,.012,.792,0x515867);
      k.hazard(0,.611,s*1.867,2.953,.158,s>0?0:pi);
    }
    // The factory clock and the entry canopy look out over the toy garden.
    for(const s of sides){
      for(const x of [-15.719,-5.106,5.106,15.719]){
        k.box(x,3.948,15.789*s,.628,7.946,.451,blue,'works');
        k.box(x,3.954,16.025*s,.113,7.774,.039,0xe7af43);
        k.box(x,.44,15.786*s,.779,.869,.569,slate,'stone');
      }
      k.box(0,3.742,15.854*s,32.338,.286,.377,blue);
      k.box(0,7.645,15.854*s,32.338,.192,.415,blue);
      k.box(0,7.489,15.928*s,32.281,.064,.329,gold);
      for(let j=-14;j<=14;j++){
        const x=j*1.053;
        if(s>0 && Math.abs(x)<4.721)continue;
        k.pipe([x,3.784,16.046*s],[x,3.784,16.091*s],.078,0xffcf70,'lit',8);
      }
      k.lantern(s*1.996,2.372,15.728,0,warm,blue);
      k.box(s*3.994,3.24,16.169,.216,.292,1.175,iron);
      k.beam([s*3.964,2.441,15.787],[s*3.964,3.229,16.718],.124,blue);
      k.truss(s*2.293,3.301,16.656,4.523,.443,.381,blue,7);
    }
    k.box(0,3.166,16.647,9.754,.216,1.844,gold,'works');
    signboard(k,0,4.044,17.429,9.276,1.483,0,'TOYWORKS','T I N K E R W I C K      /      E S T .   1 9 0 7',0x73322a,0xffdf7f);
    k.clock(0,6.513,15.889,1.264,0,red,white);
    for(const s of sides){
      Art.gear(k,root,s*2.133,6.442,16.054,.821,s*.358);
      k.pipe([s*2.133,6.442,15.694],[s*2.133,6.442,16.119],.108,iron);
    }
    for(let j=0;j<4;j++){
      const x=-11+j*7;
      k.box(x,8.697,0,6.429,.192,28.134,blue,'works',0,0,-.261);
      k.box(x-3.053,8.889,0,.17,1.765,28.111,tin);
      k.box(x-3.154,8.911,0,.07,1.228,27.496,0xffd797,'lit');
      k.beam([x-3.079,9.511,14.027],[x+3.133,7.858,14.027],.182,gold);
    }
    bear(k,-11,.504,21,1);
    k.board(-11,.252,22.416,2.295,.282,'THE FIRST BEAR',0,red,white,true);
    k.at(11,0,21,0,()=>{
      k.cyl(0,2.137,0,1.12,3.097,0xebe6d5,'alloy',22,.922);
      k.cyl(0,1.822,0,1.103,.369,red,'paint',22);
      k.cyl(0,4.326,0,.949,1.411,red,'works',22,.078);
      k.cyl(0,5.117,0,.064,.311,brass);
      k.mesh(pebble,0,5.337,0,.122,.124,.122,warm,'lit');
      for(let j=0;j<4;j++)k.at(0,0,0,j*pi/2,()=>{
        k.plate(0,.81,1.264,.329,1.62,.827,blue,'paint',.192);
        k.pipe([0,2.744,.936],[0,2.744,1.057],.351,brass,'paint',16);
        k.pipe([0,2.744,1.057],[0,2.744,1.073],.282,ink,'paint',16);
        k.pipe([0,2.744,1.071],[0,2.744,1.094],.225,0x6dbed1,'lit',16);
        k.halo(0,2.744,1.151,0x7ce8ff,1.467,.46);
      });
    });
    for(const [i,b] of k.def.boxes.filter(b=>b[3]===b[4] && b[4]===b[5] && b[3]>1.25 && b[2]>=14 && Math.abs(b[0])>20).entries()){
      const [x,y,z,size]=b;
      for(let j=0;j<4;j++)k.at(x,y+size*.5,z,j*pi/2,()=>k.sign(0,0,size/2+.034,size*.742,size*.742,String.fromCharCode(65+i),0xffedca,blue,0,false));
    }
    for(const s of sides){
      for(const z of [-11.052,-8.926,-6.146,-3.853,-1.255,.038,1.626]){
        k.pipe([23+.772*s,.359,z],[23+.991*s,.359,z],.352,iron,'paint',14);
        k.pipe([23+.994*s,.359,z],[23+1.025*s,.359,z],.259,red,'paint',14);
        k.pipe([23+1.025*s,.359,z],[23+1.046*s,.359,z],.112,brass,'paint',10);
      }
      k.window(23+s*.911,2.123,-1.103,1.178,.931,s*pi/2,'lit',blue,2);
      k.pipe([23+s*.658,1.412,2.24],[23+s*.658,1.412,2.42],.173,0xffdb85,'lit');
      k.halo(23+s*.658,1.412,2.441,warm,1.813,.942);
    }
    k.pipe([23,1.475,2.217],[23,1.475,2.465],.602,iron,'paint',20);
    k.pipe([23,1.475,2.469],[23,1.475,2.523],.479,0x2967a2,'paint',20);
    k.pipe([23,1.475,2.526],[23,1.475,2.581],.314,brass,'paint',12);
    k.sign(23,1.478,2.591,.379,.338,'07',red,ivory);
    for(const x of [22.53,23.47]){
      k.box(x,1.673,-.146,.676,1.061,.207,red);
      k.window(x,2.251,-.136,.722,.782,0,'lit',red,1);
    }
    for(let j=0;j<9;j++)k.box(22.203+j*.197,.452,2.426,.083,.483,.131,red,'paint',-.429);
    k.cyl(23,2.411,1.651,.326,.956,ink,'works',12,.411);
    k.cyl(23,2.903,1.651,.463,.181,brass);
    k.board(23,.713,2.414,1.594,.297,'LITTLE   COMET',0,red,ivory,true);
    k.roof(25.5,2.969,-19,6.823,6.877,1.39,blue,'works');
    k.board(25.5,2.47,-15.834,2.461,.286,'DELIVERIES',0,blue,ivory,true);
  }
  Object.assign(Art.worlds,{
    museum:{sky:['borough',0x75aacc,0x829b89,.453,2,1.391,.441,.939],
      light:{hemi:[0xfff4da,0x8f909f,.932],sun:[0xffe4b1,.707,[19,21,16]]},build:museum},
    toyworks:{sky:['steeples',0x412343,0x563342,.23,2,1.234,.473,.904],
      light:{hemi:[0xffecd1,0x73607b,.709],sun:[0xffbb71,.625,[-15,21,7]],fog:[0x9f7173,34,95]},build:toyworks},
    stopover:{sky:['canyon',0x5996a9,0xc7966a,.193,2,1.338,.412,1.027],
      light:{hemi:[0xffe6c2,0x7b6154,.894],sun:[0xffbc80,.875,[-16,12,-8]],fog:[0xe3ad85,31,113]},build:stopover}
  });
})();
