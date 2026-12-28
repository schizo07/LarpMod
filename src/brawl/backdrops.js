// Cinderworks and Aurora Array. The set is purely visual. Leave the centre
// clear for the chase camera, including its orbit during the knockout replay.
(function () {
  'use strict';
  const { Art } = window.LM;
  const pi = Math.PI, ink = 0x191b29, steel = 0x465368, rust = 0x983f2b;
  const amber = 0xffab45, snow = 0xedf9ff, ice = 0x88faff;

  // Point local +Z towards the arena, so the lit faces read from any spawn.
  function bay(k, angle, radius, draw) {
    k.at(-radius*Math.sin(angle), 0, -radius*Math.cos(angle), angle, draw);
  }

  function foundry(k, world, root) {
    Art.weather(k,root,'ash',1350);
    Art.liquid(k,root,-4,0x461020,0xf24b16,0xffdf77,0x8d2311,true);
    k.backdrop(() => {
      for (let i=0;i<7;i++) bay(k,i*2*pi/7,23+k.r()*7,()=>{
        const h=9+k.r()*12;
        Art.tank(k,0,-5,0,3.2,h,0x734f49,rust,true);
        Art.stack(k,6,-5,-4,h+10,1.38,rust);
        Art.pipeRun(k,[[0,h-4,0],[0,h,0],[6,h,0],[6,h,-4]],.79,steel);
      });
      Art.crane(k,16,-5,14,-1.7,.94,amber);
    });
    for (let i=0;i<4;i++) bay(k,i*pi/2,i%2?15:13,()=>{
      const h=i%2?7.3:4.9;
      k.box(0,h/2-2.5,-1,13,h+5,3,0x563939,'works');
      for(const s of [-1,1]) {
        const x=s*5.72;
        k.truss(x,h/2-1,1.6,h+7,.95,.72,steel,10,0,pi/2);
        k.pipe([x,-4,2.17],[x,h+2,2.17],.32,rust,'works');
        for(let y=-3;y<h+2;y+=2) k.cyl(x,y,2.17,.414,.18,ink);
        // Recessed hot doors, separate lintels and teeth on the rolling shutters.
        k.box(s*2.56,-.48,.64,4.46,5.1,.36,ink,'deck');
        k.box(s*2.56,-.72,.846,3.95,4.03,.05,0xff6823,'lit');
        for(let j=0;j<7;j++) k.box(s*2.56,1.6-j*.32,.98,4.15,.29,.22,0x633f39,'works');
        for(let j=-2;j<=2;j++) k.box(s*2.56+j*.74,-1.43,1,.084,2.47,.19,ink);
        k.halo(s*2.56,-1.23,1.15,0xff521a,5.6,.89);
        k.spill(s*2.56,-1,1.52,0xff6125,1.16,4,3,4);
      }
      k.truss(0,2.39,1.42,13.67,.88,.95,steel,12);
      k.cable([-5.7,h,2],[5.7,h,2],1.17,.054,ink);
      if(i%2) k.sign(0,3.85,.61,7.22,1.47,i===1?'CINDERWORKS':'CASTING  07',ink,amber);
      else for(let j=-4;j<=4;j++)
        k.box(j,3.66,.62,.88,1.14,.17,j%3?0xe48d43:0x684443,j%3?'lit':'alloy');
      k.lamp(0,1.75,1.97,2.45,0,amber,.85,pi/2);
    });
    for(const s of [-1,1]) {
      k.pipe([-7,-2.25,s*5.8],[7,-2.25,s*5.8],.36,steel,'works');
      for(const x of [-5,0,5]) {
        k.cyl(x,-3,s*5.8,.55,2,ink,'works');
        k.cyl(x,-1.98,s*5.8,.61,.19,amber,'lit');
        k.halo(x,-1.83,s*5.8,0xff6324,2.3,.66);
      }
    }
  }

  function array(k, world, root) {
    Art.weather(k,root,'snow',2200);
    Art.liquid(k,root,-11,0x123054,0x336887,0xa6ecff,0x6383a1);
    k.backdrop(()=>{
      for(let i=0;i<42;i++) {
        const a=2*pi*i/42, r=19+k.r()*17, h=5+k.r()*15, w=3+k.r()*6;
        const x=r*Math.cos(a), z=r*Math.sin(a);
        Art.rock(k,x,-12,z,w,h,w,0x517397,'stone');
        Art.rock(k,x,-12+h*.39,z,w*.84,h*.69,w*.83,snow,'snow');
      }
    });
    // The control building, its satellite stations and the maintenance cableway.
    for(const [i,angle,r,y] of [[0,0,16,1],[1,2.15,18,-1],[2,4.36,20,3]]) {
      bay(k,angle,r,()=>{
        k.cyl(0,(y-12)/2,0,4.32,y+12,steel,'works',16);
        k.cyl(0,y-.39,0,4.45,.53,0xcc592a,'paint',16);
        k.cyl(0,y,0,4.54,.31,snow,'snow',16);
        k.box(0,y+1.62,0,6.52,3.13,4.66,0x819cb0,'alloy');
        k.box(0,y+3.23,0,6.96,.38,5.13,snow,'snow');
        k.box(0,y+1.94,2.36,6.16,1.32,.18,ink);
        for(let j=-3;j<=3;j++) {
          const c=j%3?0xffca83:ice;
          k.box(j*.86,y+1.95,2.47,.75,1.03,.074,c,'lit');
          k.halo(j*.86,y+1.95,2.58,c,1.62,.33);
        }
        k.sign(0,y+.72,2.35,3.7,.76,['AURORA','RELAY  02','NORTH  03'][i],ink,ice);
        Art.dish(k,-.58,y+3.44,0,(i-1)*.63,1.08+i*.18);
        k.truss(3.5,y+3.83,0,7.6,.41,.41,steel,9,0,pi/2);
        k.cyl(3.5,y+7.69,0,.13,.29,0xff4221,'lit');
        k.halo(3.5,y+7.79,0,0xff5424,1.76,.78);
        for(let j=0;j<19;j++){
          const h=.12+k.r()*.46;
          k.cyl(-3+j/3,y+3.06-h/2,2.54,.01,h,0xbcdeec,'paint',5,.063);
        }
      });
    }
    for(const s of [-1,1]) {
      k.truss(11*s,-3,8,16,.83,.83,steel,14,0,pi/2);
      k.box(11*s,5,8,2.32,.34,1.8,snow,'snow');
      k.lamp(11*s,4.62,8,1.31,pi,amber,.75,pi/2);
      k.cable([11*s,4.7,8],[9*s,6,-12],2.1,.05,ink);
    }
    for(const z of [7.5,8.5]) k.cable([-11,4.79,z],[11,4.79,z],1.44,.053,ink);
  }

  for(const [id,source,build] of [['kiln','lava',foundry],['observatory','glacier',array]]) {
    const { sky, light } = Art.worlds[source];
    Art.worlds[id] = { sky, light, pit:true, build };
  }
})();
