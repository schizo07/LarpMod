// Morning at the pier. The boardwalk runs east along X, ocean to the south.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,sides=[-1,1];
  const navy=0x18334e,blue=0x246d93,teal=0x2b918a,ice=0x80eada,light=0xffde9f;
  const berry=0xc14563,pink=0xff7fab,orange=0xf17843,gold=0xffbf56,coral=0xe55943;
  const wood=0x986441,oak=0x714630,brass=0xc78d52,bone=0xf4eddb,ink=0x211d3c;
  const orb=new T.SphereGeometry(1,12,8);
  Art.surfaces.push((name,def,b)=>{
    if(name!=='gwbeach')return;
    const [x,y,z,w,h,d,c,f]=b;
    if(c===0x1f7793||c===0xf4ffff||c===0xa9e3ea||c===0xbfeaf0)return null;
    if(c===0xf0d79c)return [0xcaad89,'strand'];
    if(c===0xd3b67b)return [0xb79267,'strand'];
    if(c===0x565c62)return [0x655e66,'concrete'];
    if(c===0xb98a58&&w>=6)return [0xc79866,'wood'];
    if(f===1&&z<-26.93&&z>-27.1)return null;
    if(x>-20&&x<-16&&z< -19.31&&z>-19.5&&w<=.5&&d<=.103)return null;
    if(f===1&&x===-13&&z===-14&&y>=.88)return null;
    if(f===1&&x< -24&&x> -36&&z<=-11&&z>=-16.52&&[.68,.84,.8].includes(w)&&h<.58)return null;
    if(f===1&&(c===0x8fd3e6||c===0x6ea7b8||w===1.24&&z>13&&z<13.1))return null;
  });

  // Tapered surfboard with a slightly lifted nose, rounded rails, stringer
  // and painted chevrons. The same shape sits in a rack or flat on a bench.
  function board(k,x,y,z,color,angle=0,flat=false){
    const g=new T.Shape();
    g.moveTo(0,0);g.lineTo(-.139,.017);g.bezierCurveTo(-.294,.539,-.302,1.911,0,2.217);
    g.bezierCurveTo(.302,1.911,.294,.539,.139,.017);g.closePath();
    const shell=new T.ExtrudeGeometry(g,{depth:.052,bevelSize:.019,bevelThickness:.019,bevelSegments:2,curveSegments:8});
    k.at(x,y,z,angle,()=>{
      k.mesh(shell,0,0,-.023,1,1,1,color);
      for(const a of sides){
        k.box(0,1.059,.053*a,.029,2.106,.008,color===bone?coral:bone);
        for(let j=0;j<2;j++)for(const sign of sides)
          k.box(.093*sign,1.47+.15*j,.061*a,.227,.078,.008,j===0?navy:gold,'paint',0,0,.449*sign);
        k.box(0,.246,.056*a,.264,.11,.018,ink);
      }
    },flat?-pi/2:0,0,flat?.868:1);
    shell.dispose();
  }
  Art.surfboard=board;
  function screen(c,j){
    const r=LM.rng(335+j),colors=['#fd5b94','#55d6de','#f5b342'],fg=colors[j];
    c.scale(3.2,1);c.fillStyle='#140f2a';c.fillRect(0,0,160,128);
    for(let n=0;n<48;n++){c.fillStyle=colors[n%3];c.fillRect(r()*160,r()*94,1.42,1.42);}
    c.fillStyle=fg;c.font='bold 9px monospace';c.fillText('01   00385'+j,6,12);
    c.fillStyle='#fdf5af';c.fillText('× 03',129,12);
    if(j===0){
      for(let i=0;i<6;i++)for(let u=0;u<5;u++){
        c.fillStyle=colors[(5-i)%3];c.fillRect(45+i*8,32+u*9,6,7);
      }
      c.fillStyle='#fff3bf';c.fillRect(54,103,35,4);c.fillRect(65,94,14,12);c.fillRect(68,71,4,9);
    }else if(j===1){
      c.fillStyle='#ffc06b';c.beginPath();c.arc(80,59,27,pi,2*pi);c.fill();
      for(let n=0;n<9;n++){c.fillStyle='#311441';c.fillRect(0,36+n*4,160,1.6);}
      for(let n=0;n<56;n++){
        const w=n*1.13+8;c.fillStyle='#553470';c.fillRect(80-w,58+n,w*2,1.15);
        c.fillStyle=n%6<3?fg:'#e249a4';c.fillRect(80-w,58+n,3,1.1);c.fillRect(80+w,58+n,3,1.1);
      }
      c.fillStyle='#ef5c43';c.fillRect(57,98,41,14);c.fillStyle='#721e38';c.fillRect(63,93,29,8);
      c.fillStyle='#fff0dc';c.fillRect(60,102,9,5);c.fillRect(85,102,9,5);
    }else{
      for(let i=0;i<6;i++){
        c.fillStyle=colors[i%3];c.fillRect(3+i*27,76-18*Math.sin(i*1.341),26,6);
        c.fillStyle='#664566';c.fillRect(3+i*27,82-18*Math.sin(i*1.341),24,40);
      }
      c.fillStyle='#ffde96';c.fillRect(71,34,12,15);c.fillStyle=fg;c.fillRect(67,44,17,14);
    }
    c.fillStyle='rgba(0,0,0,.24)';for(let i=0;i<128;i+=4)c.fillRect(0,i,160,1.5);
  }
  function arcade(k){
    const games=['STAR STORM','SUNSET GT','GOLD RUSH'];
    for(const [j,x] of [-34.7,-33.3,-31.9,-26.2,-24.8].entries()) for(const z of [-12,-16.5]){
      const id=(j+(z<-13?1:0))%3,color=[pink,ice,gold][id];
      k.at(x,0,z+.304,0,()=>{
        k.box(0,1.423,0,.769,.699,.124,ink);
        k.print(0,1.423,.069,.681,.56,'play/'+id,c=>screen(c,id),0,0,true);
        k.box(0,1.906,.039,.862,.222,.188,color);
        k.sign(0,1.91,.141,.785,.163,games[id],ink,color);
        k.box(0,.949,.103,.826,.117,.292,color,'paint',.147);
        k.box(0,.687,.057,.239,.248,.081,ink);
        k.box(0,.691,.103,.112,.061,.023,orange,'lit');
        k.cyl(-.181,1.079,.163,.022,.14,bone);
        k.mesh(orb,-.181,1.146,.161,.049,.049,.049,coral);
        for(let i=0;i<3;i++) k.cyl(.05+i*.087,1.032,.146,.033,.034,i===1?orange:bone);
        for(const a of sides){
          k.box(a*.4,1.283,.038,.039,1.131,.104,color);
          k.box(a*.421,1.281,-.334,.022,1.084,.44,color,'paint',.084);
          k.box(a*.436,1.232,-.33,.023,.328,.32,ink,'paint',0,0,.234);
        }
        k.box(0,.239,.061,.839,.13,.138,navy);
        k.halo(0,1.453,.088,color,1.127,.221);
        k.spill(0,1.259,.473,color,.71,1.413,2.034,1.571);
      });
    }
    k.at(-27.55,0,-14.45,0,()=>{
      k.sign(0,2.291,.671,1.18,.251,'LUCKY CLAW',ink,gold);
      k.cyl(0,2.029,0,.027,.237,navy);
      for(const a of sides)k.beam([0,1.918,0],[.163*a,1.761,0],.033,bone);
      for(const a of sides)k.box(.577*a,1.098,0,.057,.038,1.14,ice,'lit');
      k.spill(0,1.497,0,pink,.624,2.202,2.237,2.499);
    });
    for(let j=0;j<5;j++) {
      const x=-34.97+2.717*j;
      k.box(x,4.687,-14,.617,.123,11.423,ink);
      for(const a of sides)k.box(x+a*.233,4.618,-14,.046,.047,11.292,j%2?pink:ice,'lit');
    }
    k.rug(-29.142,.148,-14,1.91,10.86,0x3a214e,0,pink);
  }
  function shops(k){
    arcade(k);
    for(const [j,col] of [coral,gold,blue,bone,pink].entries())board(k,-19.2+j*.65,.13,-19.4,col);
    k.box(-17.936,.317,-19.292,3.181,.124,.193,wood);
    k.box(-17.936,1.327,-19.514,3.187,.131,.126,oak);
    board(k,-13.939,.916,-14,gold,pi/2,true);
    k.board(-13,.481,-13.484,1.718,.269,'WAX + REPAIR',0,teal,bone);
    k.board(-17.904,2.763,-19.491,3.377,.534,'CUSTOM BOARDS',0,navy,bone);
    // The east wall has an open window already.
    k.box(-10.367,2.657,-14.013,.263,.122,2.489,wood);
    k.sunPatch(-10.357,.15,-15.441,3.487,4.699,-pi/2,light,3);
    k.at(-2.6,0,-14.697,0,()=>{
      k.box(0,.716,.011,6.361,.902,.069,berry);
      for(let j=0;j<16;j++)k.box((j-7.5)*.391,.702,.061,.184,.824,.054,j%2===0?pink:bone);
      k.board(0,.753,.087,2.717,.552,'MELT   •   ICES',0,berry,bone,true);
      for(const [i,color] of [pink,0x89b989,0x87513d,gold,coral,blue].entries()){
        const x=(i-2.57)*.95;
        k.box(x,1.275,-.562,.816,.081,.631,bone);
        for(let j=0;j<4;j++)k.mesh(orb,x+(j%2-.5)*.392,1.321,-.552+(j<2?-.117:.117),.189,.114,.174,color);
        k.sign(x,1.17,.016,.784,.164,['BERRY','MINT','COCOA','LEMON','CHERRY','SKY'][i],navy,bone);
      }
      k.box(0,3.663,-.519,6.491,.792,.149,berry);
      k.sign(0,3.663,-.431,5.941,.633,'ONE SCOOP   2.50      /      TWO   3.95',null,bone);
      for(const a of sides)k.box(a*2.933,4.211,-.471,.041,.514,.048,oak);
      for(let i=-2;i<=2;i++){
        k.cyl(i*1.137,3.181,-.518,.114,.28,brass,'paint',10,.068);
        k.cyl(i*1.137,3.011,-.518,.193,.097,light,'lit');
        k.halo(i*1.137,2.957,-.518,light,1.477,.636);
      }
    });
    k.rug(13.317,.146,-11.572,3.756,6.277,teal,0,brass);
    k.at(11.193,0,-15.481,0,()=>{
      k.box(0,.629,.026,3.544,.743,.083,wood,'wood');
      k.sign(0,.659,.086,3.127,.399,'RECEPTION',null,bone);
      k.cyl(1.32,1.288,-.376,.117,.047,ink);
      k.mesh(orb,1.32,1.335,-.376,.094,.071,.09,brass);
      k.cyl(1.32,1.414,-.376,.022,.027,ink);
      k.box(-.893,1.391,-.393,.207,.218,.219,oak);
      k.console(-.886,1.681,-.286,.816,.427,'REGISTRY',0,ice);
    });
    k.at(11.338,1.994,-19.494,0,()=>{
      k.box(0,0,.031,3.879,1.856,.179,oak,'wood');
      for(let i=0;i<7;i++)for(let j=0;j<3;j++){
        const x=(i-3)*.509,y=(j-1)*.523;
        k.box(x,y,.127,.447,.426,.03,ink);
        k.box(x,y+.047,.169,.021,.205,.036,brass);
        if((i+2*j)%4) k.box(x,y-.077,.167,.104,.106,.042,bone,'paint',0,0,.685);
      }
    });
    for(const x of [11.414,15.238,17.933])k.clock(x,2.868,-19.382,.29,0,navy,bone,x>16?3:9);
    k.board(13.5,3.779,-7.817,6.237,.464,'THE CORAL   /   SEAFRONT',0,teal,bone,true);
    // Locker doors stay on their original blocks behind the portal stations.
    for(const u of [23.6,31.4])for(let i=0;i<7;i++) {
      const x=u+.35+.6*i;
      k.vent(x,1.871,-18.921,.377,.244,0,4);
      k.box(x+.16,1.106,-18.908,.057,.166,.049,navy);
      k.sign(x,1.519,-18.907,.28,.133,'0'+(i+1),navy,bone);
    }
  }

  function shack(k,x,y,z,angle){
    k.at(x,y,z,angle,()=>{
      k.window(0,.911,.067,1.874,.906,0,'street',bone,3);
      for(const a of sides){
        k.box(a*1.245,.958,.028,.107,1.873,.076,bone);
        k.box(0,.901+a*.826,.057,2.561,.076,.061,bone);
        k.box(a*1.299,.861,-.846,.049,.991,1.124,bone);
        k.window(a*1.313,.92,-.856,1.126,.953,a*pi/2,'street',bone,2);
      }
    });
  }
  const loop=new T.TorusGeometry(1,.187,7,22);
  function rescue(k,x,y,z,ry){
    k.at(x,y,z,ry,()=>{
      k.mesh(loop,0,0,.034,.361,.361,.361,orange);
      for(let j=0;j<4;j++)k.at(0,0,0,0,()=>{
        k.box(0,.363,.03,.171,.126,.123,bone);
        k.box(0,.36,.096,.036,.123,.028,coral);
      },0,j*pi/2+.607);
    });
  }
  Art.rescueRing=rescue;
  function swimmers(k){
    k.at(6.5,0,13.2,0,()=>{
      shack(k,0,2.409,1.3,0);
      k.board(0,3.437,-.441,2.146,.633,'LIFEGUARD',pi,bone,coral,true);
      rescue(k,0,2.833,-.739,pi);
      for(const a of sides){
        k.box(1.231*a,3.295,-.414,.117,1.897,.121,bone);
        k.box(1.64*a,4.481,0,.122,.147,3.396,teal);
        k.box(0,4.481,1.64*a,3.396,.146,.119,teal);
        k.box(0,2.287,a*1.608,3.279,.151,.068,bone);
        k.box(1.608*a,2.289,0,.067,.144,3.25,bone);
        for(const j of sides){
          k.box(1.2*a,.271,j*1.2,.247,.409,.243,coral);
          k.box(1.2*a,2.039,j*1.2,.266,.259,.264,navy);
          k.beam([1.2*a,1.643,1.2*j],[.674*a,2.182,1.2*j],.122,oak);
        }
      }
      k.print(.653,5.948,-.153,1.33,.735,'swimflag',c=>{
        c.fillStyle='#ed422b';c.fillRect(0,0,512,128);c.fillStyle='#ffd753';c.fillRect(0,67,512,61);
      },0,0,true);
    });
    k.print(7.153,5.948,13.047,1.33,.735,'swimflag',null,pi,0,true);
    k.window(35.58,1.451,9.79,1.78,1.058,pi/2,'street',teal,2);
    k.window(31.473,1.456,9.79,1.817,1.083,-pi/2,'street',teal,2);
    k.board(33.499,1.927,8.194,2.699,.469,'FIRST AID',pi,bone,coral,true);
    k.box(33.516,.209,9.808,4.135,.402,3.287,teal,'wood');
    k.box(33.501,2.971,9.8,4.738,.143,3.953,bone);
    for(const a of sides)k.box(33.512+a*1.967,1.511,11.418,.11,2.379,.087,teal);
    // Thin fabric never spans the clear running space under the net.
    k.print(16,1.991,15.044,8.481,.77,'net',c=>{
      c.fillStyle='#39394b';
      for(let j=0;j<54;j++)c.fillRect(j*9.64,0,1.2,128);
      for(let i=0;i<7;i++)c.fillRect(0,i*20+2,512,1.81);
      c.fillStyle='#ece5d1';c.fillRect(0,0,512,9);
    });
    k.print(16,1.991,14.958,8.481,.77,'net',null,pi);
    for(const a of sides){
      const x=16+4.313*a;
      k.cyl(x,.492,15,.133,.964,teal);
      k.cyl(x,2.578,15,.109,.169,gold);
      k.box(x,.732,15,.28,.12,.28,bone);
    }
    // A sand fort. The four colliders cap at the same height as its turrets.
    for(const x of [-2,-.2])for(const z of [18.9,20.1]){
      k.cyl(x,.553,z,.363,.594,0xe8b076,'strand',10,.296);
      k.cyl(x,.819,z,.332,.094,0xf4cb89,'strand',10);
      for(let i=0;i<5;i++)k.box(x+.253*Math.sin(i*1.257),.899,z+.253*Math.cos(i*1.257),.117,.126,.131,0xffcd86);
      k.cyl(x,1.004,z,.021,.412,wood);
      k.box(x+.108,1.16,z,.202,.142,.018,coral);
    }
    k.cyl(-1.1,.783,19.51,.772,.76,0xd2aa6e,'strand',12,.633);
    k.cyl(-1.1,1.191,19.51,.696,.081,0xf5cb8b,'strand',12);
    for(const a of sides) k.box(-1.1,.55,19.508+.738*a,.343,.47,.067,oak);
  }

  function pier(k){
    const wood=0x7b4a32;
    for(const a of sides){
      const x=29.5+2.923*a;
      for(let i=0;i<=4;i++){
        const z=23.5+2.755*i;
        k.cyl(x,.522,z,.126,1.559,wood,'wood',10);
        k.cyl(x,1.323,z,.152,.109,teal);
        k.cyl(x,1.414,z,.121,.104,bone);
        for(let j=0;j<3;j++)k.cyl(x,.929+j*.061,z,.159,.044,0xb89560);
        if(i<4)k.cable([x,1.196,z],[x,1.196,z+2.755],.211,.032,0xc9995a,'paint',7);
        if(i===4)k.lampPost(x,1.422,z,2.411,light,a*pi/2);
      }
      k.box(x,.182,28.168,.194,.23,13.384,wood,'wood');
      k.box(x,.298,28.164,.201,.041,13.383,bone);
      k.box(x-a*.321,.312,28.092,.065,.017,13.186,gold);
      rescue(k,x-a*.151,.921,29.01,-a*pi/2);
    }
    k.window(28.221,1.638,29.982,1.602,1.079,pi,'street',bone,2);
    k.board(28.221,2.523,29.946,2.017,.459,'PIER   07',pi,bone,blue,true);
    k.window(26.982,1.657,31.751,2.293,1.117,-pi/2,'street',bone,3);
    k.cable([31.63,2.314,36.382],[31.907,.098,37.317],.14,.012,navy);
    k.cyl(31.907,.093,37.317,.067,.153,coral);
    k.cyl(31.907,.181,37.317,.056,.066,bone);
    for(let i=0;i<3;i++){
      const x=28.012+.572*i;
      k.box(x,1.721,30.323,.457,2.387,.051,teal);
      for(let j=0;j<5;j++) {
        k.box(x,.811+j*.414,30.396,.464,.046,.172,wood);
        k.cyl(x,.938+j*.414,30.37,.122,.212,j%2?bone:coral);
      }
    }
  }
  function boulevard(k){
    for(const z of [-5.5,2.5]){
      k.box(0,.076,z,72.09,.134,.101,bone);
      for(let j=-11;j<=11;j++){
        k.box(j*3.121,.097,z,.034,.1,.116,0x968476);
        k.box(j*3.096,.033,z-Math.sign(z)*.334,2.966,.012,.081,bone);
      }
    }
    for(let i=0;i<8;i++) {
      const x=-32.35+9.4*i,h=7+(i*5%4)*2.4;
      k.at(x,0,-27,0,()=>{
        for(const a of sides) {
          k.box(a*4.584,h*.5,.038,.196,h,.174,bone);
          k.box(a*4.555,1.5,.109,.276,3.03,.216,teal);
          k.box(a*3.388,h+.654,-.913,.637,1.513,.684,0xe4b584,'brick');
        }
        for(let y=3.5;y<h-1;y+=2.5){
          k.box(0,y-.496,.114,9.29,.14,.326,bone);
          for(let u=1;u<8;u+=2.4) k.window(u-4.049,y+.616,.077,1.401,1.349,0,'street',wood,2);
        }
        k.box(0,h,.144,9.629,.279,.493,bone);
        k.box(0,h+.378,-.46,9.622,.256,1.439,0xa44731,'wood',.427);
        k.box(0,.384,.061,9.295,.731,.133,0x977457,'brick');
        k.vent(-1.511,1.719,.117,3.116,2.467,0,19);
        k.window(2.149,1.867,.031,2.783,1.633,0,'street',teal,2);
        k.lamp(-1.444,3.038,.122,1.581,0,light,.442,.776);
      });
    }
    k.cable([-33.891,4.226,5.607],[-26.07,4.226,5.607],.627,.016,ink);
    for(let i=0;i<8;i++){
      const x=-34+i*8;
      const a=[x,4.164,5.61],b=[x+8,4.164,5.61];
      if(i)k.cable(a,b,.623,.018,ink,'paint',18);
      for(let j=1;j<9;j++){
        const f=j/9,col=[coral,bone,teal,gold][j%4],h=4.16-2.492*f*(1-f);
        k.at(x+8*f,h,5.6,0,()=>{
          k.box(0,-.076,0,.34,.15,.024,col);
          k.box(0,-.216,0,.223,.151,.022,col);
          k.box(0,-.339,0,.122,.102,.02,col);
        },.391*Math.sin(x+j),.392*Math.cos(x+j));
      }
    }
    for(const x of [-18.15,-12.06,-2.904,1.802]) {
      const z=x< -7?-8.091:-8.021;
      k.lantern(x,2.81,z+.224,0,light,navy);
    }
    k.at(-23.4,0,3.51,0,()=>{
      k.box(0,.574,.512,1.973,.642,.049,teal,'wood');
      k.board(0,.651,.567,1.743,.317,'COOLERS',0,bone,coral);
      for(let j=0;j<7;j++){
        k.box((j-3)*.343,2.688,.143,.339,.061,1.893,j%2?bone:coral);
        k.box((j-3)*.343,2.553,1.078,.335,.255,.091,j%2?bone:coral);
      }
      for(let j=-2;j<=2;j++){
        k.cyl(j*.302,1.227,.011,.117,.262,j%2?bone:orange,'paint',12,.14);
        k.cyl(j*.301,1.369,.011,.149,.034,bone);
        k.cyl(j*.301,1.45,.011,.012,.184,coral);
      }
    });
    for(let i=0;i<72;i++) {
      const x=k.r()*71-35.5,z=6.25+k.r()*.69;
      Art.tuft(k,x,.01,z,.158+k.r()*.396,0xd7c47c);
    }
  }
  function distance(k,root){
    Art.sea(k,root,.035,0x087096,0x64dbd4,[0,1,-23],[-380,380,21.538,380]);
    Art.gulls(k,root,0,8.31,34,19.91,9);
    k.backdrop(()=>{
      for(const s of sides){
        const t=s===1?.207:2.827;
        for(let i=0;i<12;i++){
          const x=s*(40+k.r()*17),z=-25+i*4.275;
          Art.palm(k,x,0,z,1+k.r()*.8);
          Art.bush(k,x,0,z,1.563);
          if(i%2===1)Art.rock(k,x,k.r()*.578,z,2.991,1+k.r()*2.235,3.34,0xa87e5c);
        }
        for(let j=0;j<9;j++) {
          const z=-41.618+j*6.712,x=s*(55+3.72*k.r()),h=7.69+k.r()*12;
          k.box(x,h*.5-.04,z,11.08,h,6.513,[0xf9ce97,0xdd907e,0x91b9c1,0xe6d4b6][j%4],'concrete');
          k.roof(x,h,z,11.613,6.928,1.68,0xbb5336,'wood',0,bone);
          for(let n=0;n<(h-2.137)/2.921;n++) k.window(x-5.58*s,1.433+n*2.921,z,5.193,1.921,-s*pi/2,'street',bone,5);
        }
        for(let i=0;i<7;i++) {
          const x=s*(42.278+i*2.73),z=20.57+i*1.712;
          Art.rock(k,x,0,z,4.328,1.991+k.r()*3.761,4.733,0xc0a18a);
        }
        Art.sailboat(k,28.19*s,.034,63.66+12*s,t,1.391,s===1?coral:teal);
        Art.sailboat(k,47.967*s,.034,98.331,pi-t,.962,gold);
      }
      for(let i=-3;i<=3;i++)Art.buoy(k,8.41*i,.043,30.31+Math.sin(i)*1.71,i%2?teal:coral,.51);
      Art.lighthouse(k,-49.171,0,83.417,.83);
    });
  }
  Art.worlds.gwbeach={
    streets:true,sky:['shore',0x4d9dd8,0x6dbdc6,.112,2,1.284,.452,1.02],
    light:{hemi:[0xfff3db,0x9595aa,.908],sun:[0xffefd9,.875,[-13,24,10]],fog:[0xaddce8,35,119]},
    build(k,w,root){Art.streets(k);distance(k,root);boulevard(k);shops(k);pier(k);swimmers(k);}
  };
})();
