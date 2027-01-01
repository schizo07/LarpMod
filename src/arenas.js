// Pastry Park, and the freight and floor-ring pieces other maps borrow.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM;
  const pi=Math.PI,tau=2*pi, sides=[-1,1],ink=0x151c29,iron=0x394658,steel=0x78818a;
  const ivory=0xf4e7c8,amber=0xf3aa38,red=0xbf5233,warm=0xffbe6d;
  const sphere=new T.SphereGeometry(1,13,8);
  Art.surfaces.push((name,def,[x,y,z,w,h,d,c,f],kind)=>{
    if(name==='bakery' && f===1 && Math.abs(z)===12.5 && h===4)return null;
  });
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
  Art.spectators=spectators;

  const oak=0x73482b;
  const pebble=new T.SphereGeometry(1,8,5);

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
  Object.assign(Art.worlds,{
    bakery:{sky:['borough',0x589eda,0x7ab794,.29,2,1.298,.371,1.035],light:{hemi:[0xfff2db,0x99a4cb,.939],sun:[0xffdf9b,.931,[7,19,13]],fog:[0xffe3bf,26,94]},build:pastry}
  });
})();
