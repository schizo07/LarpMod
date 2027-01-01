// Short-lived render effects. No colliders or changes to shot resolution.
(function () {
  'use strict';
  const T = window.THREE, E = window.LM.E, V = T.Vector3;
  const rand = (lo,hi) => lo + Math.random()*(hi-lo);
  const pool = [], active = [], textures = {};
  const up = new V(0,1,0), forward = new V(0,0,1), direction = new V();
  const plane = new T.PlaneGeometry(1,1);
  let light, energy = 0;

  // Build shared irregular masks from five octaves of periodic value noise.
  function texture(type) {
    if (textures[type]) return textures[type];
    const c=document.createElement('canvas'), n=128;
    c.width=c.height=n;
    const ctx=c.getContext('2d'), pixels=ctx.createImageData(n,n);
    const rng=window.LM.rng(5402), field=Array.from({length:4096},rng);
    const drops=type==='splat' ? Array.from({length:35},()=>{
      const angle=rng()*Math.PI*2, d=.25+rng()*.63;
      return [Math.cos(angle)*d,Math.sin(angle)*d,(1-d)*(.04+rng()*.11)];
    }) : null;
    const at=(x,y)=>field[(x&63)+64*(y&63)];
    function noise(x,y) {
      const a=Math.floor(x), b=Math.floor(y), u=x-a, v=y-b;
      return ((1-u)*at(a,b)+u*at(a+1,b))*(1-v)+((1-u)*at(a,b+1)+u*at(a+1,b+1))*v;
    }
    for(let i=0;i<n*n;i++) {
      const x=(i%n-63.5)/64, y=(Math.floor(i/n)-63.5)/64, r=Math.hypot(x,y);
      let f=0;
      for(let k=2;k<=32;k*=2) f+=(noise(7+x*k,11+y*k)-.5)*Math.pow(2/k,.72);
      const a=Math.atan2(y,x);
      let alpha=0, tone=255;
      if(type==='fireball'){
        alpha=(.83-r+.14*f)*8;
        tone=208+f*72-y*39;
      }else if(type==='vapor') {
        alpha=(.78-r+f*.52)*2.1;
        tone=196+f*115-y*42;
      } else if(type==='jet') {
        const h=(1-y)*.5, edge=Math.abs(x+f*.35+Math.sin(h*9)*.07);
        alpha=(.56*(1-h)+f*.31-edge)*8*Math.min(1,h*16);
        const heat=Math.min(1,Math.max(0,1.23-1.45*h-edge+f*.36));
        const j=i*4;
        pixels.data[j]=255;
        pixels.data[j+1]=48+heat*191;
        pixels.data[j+2]=heat**4*154;
        pixels.data[j+3]=255*alpha;
        continue;
      } else if(type==='flare') {
        const rays=Math.pow(Math.abs(Math.cos(3*a+f*.8)),12);
        alpha=(.18+.58*rays+.13*f-r)*6;
      } else if(type==='splat') {
        alpha=(.35-r+.25*f+.13*Math.sin(15*a+f*4))*18;
        for (const [dx,dy,radius] of drops)
          if ((x-dx)**2+(y-dy)**2<radius*radius) alpha=1;
        tone=207+f*65;
      } else if(type==='mark') {
        alpha=(.46-r+.24*f+.105*Math.sin(13*a))*7;
        tone=r<.24+f*.09 ? 29 : 154+f*120;
      } else alpha=Math.exp(-r*r*7);
      const j=i*4;
      pixels.data[j]=pixels.data[j+1]=pixels.data[j+2]=tone;
      pixels.data[j+3]=255*Math.min(1,alpha)*Math.max(0,Math.min(1,(1-r)*6));
    }
    ctx.putImageData(pixels,0,0);
    return textures[type]=new T.CanvasTexture(c);
  }

  function release(i) {
    const p=active[i];
    E.scene.remove(p.o);
    active.splice(i,1); pool.push(p);
  }
  function spawn(type,pos,velocity,size,life,color,opacity,add=false) {
    const flat=type==='mark'||type==='streak'||type==='splat';
    if(active.length >= (E.mobile?80:166)) release(0);
    const i=pool.findIndex(p=>p.flat===flat);
    let p=i>=0 ? pool.splice(i,1)[0] : null;
    if(!p) {
      const m=flat ? new T.MeshBasicMaterial({side:T.DoubleSide}) : new T.SpriteMaterial();
      m.transparent=true; m.depthWrite=false;
      const o=flat ? new T.Mesh(plane,m) : new T.Sprite(m);
      p={o,m,flat,v:new V()};
    }
    const {o,m}=p;
    Object.assign(p,{type,size,life,opacity,t:0,spin:rand(-1.2,1.2),gravity:0,drag:2,delay:0,flame:false,length:0});
    p.v.copy(velocity);
    m.map=texture(type==='streak'?'halo':type);
    m.blending=add ? T.AdditiveBlending : T.NormalBlending;
    m.color.setHex(color); m.opacity=opacity;
    m.rotation=rand(0,6.28);
    o.rotation.set(0,0,0); o.scale.setScalar(size); o.position.copy(pos);
    o.visible=true; o.renderOrder=add?3:1;
    E.scene.add(o); active.push(p);
    return p;
  }
  const zero=new V();
  const jetMaterial=new T.SpriteMaterial({transparent:true,depthWrite:false});
  function jet(x,z) {
    if(!jetMaterial.map) jetMaterial.map=texture('jet');
    const o=new T.Sprite(jetMaterial);
    o.center.set(.5,0); o.position.set(x,.04,z);
    o.userData.phase=rand(0,6.28);
    return o;
  }
  function trap(kind,x,z) {
    const p=new V(x,.13,z);
    if(kind==='spike'||kind==='drop') fragments(p,up,12,6,0xffaa57,true);
    if(kind==='crush'||kind==='drop'||kind==='push') cloud(p,up,9,1.75,0xb7b1a7);
    if(kind==='fire') fragments(p,up,16,7,0xffac37,true);
  }
  function blood(a,{from,minor=false}={}) {
    const p=new V(...a), dir=new V();
    if (from) dir.set(p.x-from[0],0,p.z-from[2]).normalize();
    const size=minor ? .62 : 1;
    const count=E.mobile?7:13;
    for(let i=0;i<count*size;i++) {
      const v=new V(rand(-1.9,1.9),rand(-.8,3.1),rand(-1.9,1.9));
      v.addScaledVector(dir,rand(.9,4)).multiplyScalar(size);
      const drop=spawn('streak',p,v,rand(.045,.105)*size,rand(.28,.58),i%2?0x980c16:0xd51c20,1);
      drop.gravity=15; drop.drag=1.6;
    }
    spawn('vapor',p,dir.clone().multiplyScalar(1.5),.87*size,.32,0xac0f19,.87);
    // Cast only at impact time. Decals stay on the first solid surface.
    function stain(ray,range,diameter,delay) {
      const hit=E.ray(p,ray,range,E.world().solid);
      if (!hit?.face) return;
      const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      const mark=spawn('splat',hit.point,zero,diameter,minor?6:14,0x970d14,.94);
      mark.o.quaternion.setFromUnitVectors(forward,normal);
      mark.o.rotateZ(rand(0,Math.PI*2));
      mark.o.position.addScaledVector(normal,.012);
      mark.delay=delay; mark.o.visible=false;
    }
    if (dir.lengthSq()) stain(dir,2.3*size,.86*size,.09);
    stain(new V(dir.x*.24,-1,dir.z*.24).normalize(),3,1.24*size,.28);
  }
  function flash(pos,size,strength,cold=false) {
    spawn('halo',pos,zero,size,.119,cold?0x409bff:0xff9c41,.68,true);
    spawn('flare',pos,zero,size*.78,.078,cold?0xd3ffff:0xffe5a2,1,true);
    if(!E.high) return;
    if(!light) {
      light=new T.PointLight(0xffb05c,0,5,2);
      E.scene.add(light);
    }
    if(strength>energy) {
      light.color.setHex(cold?0x78dfff:0xffb05c);
      light.position.copy(pos); light.distance=strength>2?11:3;
      energy=strength;
    }
  }

  function fragments(pos,normal,count,speed,color,hot) {
    for(let i=0;i<count;i++) {
      const v=new V(rand(-1,1),rand(-1,1),rand(-1,1)).normalize();
      if(v.dot(normal)<0) v.reflect(normal);
      v.addScaledVector(normal,.25).multiplyScalar(rand(.26,1)*speed);
      const p=spawn('streak',pos,v,hot ? .034:.052,rand(.19,.48),color,1,hot);
      p.gravity=13; p.drag=1.75;
    }
  }
  function cloud(pos,normal,count,size,color) {
    for(let i=0;i<count;i++) {
      const v=new V(rand(-1,1),rand(.1,1.3),rand(-1,1)).addScaledVector(normal,rand(.45,1.6));
      const p=spawn('vapor',pos,v,size*rand(.64,1.35),rand(.39,.83),color,.52);
      p.drag=3.9;
    }
  }
  function mark(pos,n,size,life) {
    const p=spawn('mark',pos,zero,size,life,0xa59a88,.93);
    p.o.quaternion.setFromUnitVectors(forward,n);
    p.o.rotateZ(rand(0,6.28)); p.o.position.addScaledVector(n,.006);
  }
  function impact(hit,kind) {
    if(!hit || kind==='flesh' || !hit.face) return;
    const n=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const pos=hit.point.clone().addScaledVector(n,.01);
    const metal=kind==='metal', wood=kind==='wood', dirt=kind==='grass'||kind==='dirt';
    cloud(pos,n,metal?1:3,metal ? .29:.56,wood?0xd0ab7b:dirt?0x908161:0xbcb8b1);
    fragments(pos,n,metal?7:3,metal?7:3,metal?0xffb344:wood?0x855027:0x625d55,metal);
    if(!dirt && hit.object.userData.solid) mark(pos,n,rand(.096,.16),8);
  }
  // Spent brass tumbles independently of the camera. Reuse a bounded pool
  // so sustained automatic fire doesn't allocate new meshes every frame.
  const cases=[];
  function eject(gun){
    if(!E.scene || gun.userData.kind===3)return;
    let item=cases.find(c=>c.life<=0);
    if(!item && cases.length<(E.mobile?6:15)){
      item={v:new V(), life:0}; cases.push(item);
    }
    if(!item) return;
    const shell=gun.userData.kind===2;
    if(!item.mesh || shell!==item.shell){
      item.mesh=E.cartridge(shell);
      item.shell=shell;
    }
    const o=item.mesh;
    o.position.set(.076,.044,-.046);
    gun.localToWorld(o.position);
    gun.getWorldQuaternion(o.quaternion);
    item.v.set(rand(1.15,1.94),rand(1.17,2.31),rand(.06,.51)).applyQuaternion(o.quaternion);
    item.spin=rand(14,31);
    item.life=.84; item.bounced=false;
    item.floor=E.world()?.def ? E.groundBelow(o.position.x,o.position.z,o.position.y) : o.position.y-1.4;
    E.scene.add(o);
  }
  function moveCases(dt){
    for(const c of cases){
      if(c.life<=0) continue;
      const o=c.mesh;
      if((c.life-=dt)<=0){ E.scene.remove(o); continue; }
      c.v.y-=10.7*dt;
      o.position.addScaledVector(c.v,dt);
      o.rotateX(c.spin*dt);o.rotateZ(-c.spin*.47*dt);
      if(o.position.y<c.floor+.017 && c.v.y<0){
        if(c.bounced){E.scene.remove(o);c.life=0;continue;}
        o.position.y=c.floor+.017;c.v.y*=-.32;c.spin*=.38;c.bounced=true;
      }
    }
  }
  function trail(a,b,pellet=false){
    const from=new V(...a), delta=new V(...b).sub(from), d=delta.length();
    if(d<1.2)return;
    const duration=Math.min(.104,.052+d*.0009);
    const velocity=delta.multiplyScalar(1/duration);
    const core=spawn('streak',from,velocity,pellet ? .018 : .037,duration,0xffefb0,pellet ? .52 : 1,true);
    core.drag=0; core.length=Math.min(d*.24,pellet?1.27:3.1);
    if(!pellet && !E.mobile){
      const wake=spawn('streak',from,velocity,.094,duration,0xff7527,.54,true);
      wake.drag=0;wake.length=core.length*1.28;
    }
  }
  function shot(a,b,heavy=false){
    const from=new V(...a), dir=new V(...b).sub(from).normalize();
    flash(from,heavy ? .72:.46,heavy?1.85:1.2);
    const gas=spawn('vapor',from,new V(0,.45,0),.29,.38,0xbcb4a8,.21);
    gas.v.addScaledVector(dir,.72);
    const count=E.mobile?2:heavy?9:5;
    for(let i=0;i<count;i++){
      const v=new V(rand(-1,1),rand(-1,1),rand(-1,1)).addScaledVector(dir,2.6).multiplyScalar(rand(.8,2.1));
      const p=spawn('streak',from,v,rand(.012,.028),rand(.063,.157),i%2?0xffbc41:0xfff3bb,1,true);
      p.gravity=4.4;p.drag=4;
    }
    trail(a,b);
  }
  function blast(a,arenaType,light=false) {
    const pos=new V(...a), ground=pos.clone().addScaledVector(up,-.982);
    if(arenaType==='ice'){
      flash(pos,light?4:9,light?2:5,true);
      fragments(pos,up,light?5:E.mobile?12:24,15,0xa5edff,true);
      // A low frost front spreads first. The fine crystals hang in the air.
      const n=light?4:E.mobile?7:13;
      for(let i=0;i<n;i++){
        const angle=i*6.283/n;
        const v=new V(Math.cos(angle)*8,.6,Math.sin(angle)*8);
        const mist=spawn('vapor',pos,v,2.25,.86,0xbae7ff,.58);
        mist.drag=2.45;
        v.multiplyScalar(.42);v.y=rand(1.5,5);
        const fleck=spawn('flare',pos,v,rand(.13,.36),rand(.6,1.22),0xd6ffff,.94,true);
        fleck.delay=.07;fleck.gravity=5;fleck.drag=1.6;
      }
      return;
    }
    flash(pos,light?4:10,light?2:6);
    const floor=E.groundBelow(pos.x,pos.z,pos.y);
    if(Math.abs(floor-ground.y)<.55) {
      ground.y=floor+.012;
      mark(ground,up,5.4,11);
    }
    fragments(pos,up,light?6:E.mobile?15:29,16,0xffad3f,true);
    if(arenaType){
      const core=spawn('fireball',pos,new V(0,1.8,0),light?2.15:3.65,.31,0xffd660,.94);
      core.flame=true;
    }
    for(let i=0;i<(light?4:arenaType?(E.mobile?6:9):12);i++) {
      const angle=i*2.4;
      const radial=new V(Math.cos(angle),0,Math.sin(angle));
      const dust=spawn('vapor',ground,radial.clone().multiplyScalar(10),2.6,1.02,0xbdae96,.48);
      dust.v.y=.58; dust.drag=1.84;
      const v=radial.multiplyScalar(rand(2,8)); v.y=rand(.6,6);
      const fire=spawn(arenaType?'fireball':'vapor',pos,v,rand(2.1,4.1),arenaType?rand(.29,.51):rand(.38,.82),0xffcc57,.99);
      fire.drag=rand(2.7,5); fire.flame=true;
      if(i%2===0) {
        const core=spawn('vapor',pos,v,rand(1.6,2.75),rand(.26,.47),0xffcb67,.98,true);
        core.drag=3.8;
      }
      const smoke=arenaType
        ? spawn('vapor',pos,v,rand(2.2,3.6),rand(.34,.67),0x564842,light?.15:.34)
        : spawn('vapor',pos,v,rand(3.4,5),rand(1.45,2.8),0x494440,.88);
      smoke.delay=rand(.06,.24); smoke.drag=2.75; smoke.gravity=-1.52;
    }
  }
  // A failed repair: two bursts of sparks, an arc flash and a gulp of black smoke.
  function fault(a) {
    const pos=new V(...a);
    flash(pos,1.5,1.7);
    for(let burst=0;burst<2;burst++) for(let i=0;i<(E.mobile?7:14);i++) {
      const v=new V(rand(-1,1),rand(.1,1.5),rand(-1,1)).normalize().multiplyScalar(rand(2.2,burst?4.6:7));
      const p=spawn('streak',pos,v,rand(.028,.045),rand(.3,.75),burst&&i%2?0xbfe6ff:0xffc257,1,true);
      p.gravity=12; p.drag=1.2;
      if(burst) { p.delay=rand(.14,.3); p.o.visible=false; }
    }
    for(let i=0;i<(E.mobile?5:9);i++) {
      const p=spawn('vapor',pos,new V(rand(-.7,.7),rand(.7,1.9),rand(-.7,.7)),rand(.9,1.7),rand(1.1,2.1),0x17161a,.86);
      p.delay=i*.055; p.drag=1.7; p.gravity=-.9; p.o.visible=false;
    }
  }
  // One puff from a running generator. Decoration only, so it never pushes out sparks or blood.
  function exhaust(a) {
    if(active.length>(E.mobile?34:100)) return;
    const p=spawn('vapor',new V(...a),new V(rand(.1,.4),rand(.8,1.15),rand(-.14,.14)),rand(.5,.8),rand(1.3,1.9),0xc6cacd,.3);
    p.drag=.55; p.gravity=-.25;
  }
  const inverse=new T.Quaternion();
  function update(dt) {
    moveCases(dt);
    inverse.copy(E.camera.quaternion).invert();
    if(light) { energy*=Math.exp(-dt*15); light.intensity=energy; }
    for(let i=active.length-1;i>=0;i--) {
      const p=active[i], {o,m,v}=p;
      const step=Math.min(dt,p.life*.44);
      if(p.delay>0) { p.delay-=dt; o.visible=false; continue; }
      o.visible=true;
      p.t+=step;
      const k=p.t/p.life;
      if(k>=1) {release(i);continue;}
      o.position.addScaledVector(v,step);
      v.multiplyScalar(Math.exp(-p.drag*step)); v.y-=p.gravity*step;
      m.opacity=p.opacity*(1-k);
      if(p.type==='vapor'||p.type==='fireball') {
        m.rotation+=step*p.spin;
        o.scale.setScalar(p.size*(.33+Math.sqrt(k)));
        if(p.flame) {
          m.color.setRGB(1-k*k,.97*(1-k)**2,.35*(1-k)**3);
          m.opacity=Math.min(p.opacity,(1-k)*2);
        }
      } else if(p.type==='splat') {
        o.scale.setScalar(p.size*(.6+.4*Math.min(1,p.t*4)));
        m.opacity=p.opacity*Math.min(1,5*(1-k));
      } else if(p.type==='mark') m.opacity=p.opacity*Math.min(1,4*(1-k));
      else if(p.type==='streak') {
        // Orient in the camera plane along the projected velocity.
        o.quaternion.copy(E.camera.quaternion);
        direction.copy(v).applyQuaternion(inverse);
        o.rotateZ(Math.atan2(direction.y,direction.x));
        const projected=Math.hypot(direction.x,direction.y);
        o.scale.set(p.length ? Math.max(p.size,p.length*projected/Math.max(.001,v.length())) : Math.max(.05,projected*.053),p.size,1);
      }
    }
  }
  function clear() {
    for(const c of cases){E.scene.remove(c.mesh);c.life=0;}
    while(active.length) release(active.length-1);
    if(light) light.intensity=energy=0;
  }
  // Building blocks for a mode's own effects. a is [x, y, z], v a velocity in the same form.
  const sparks=(a,n,speed,color=0xffad3f,hot=true)=>fragments(new V(...a),up,E.mobile?Math.ceil(n/2):n,speed,color,hot);
  const glint=(a,size,strength=1,cold=false)=>flash(new V(...a),size,strength,cold);
  function puff(a,v,size,life,color,opacity=.5,{type='vapor',drag=2,rise=0,delay=0,flame=false,add=false}={}) {
    const p=spawn(type,new V(...a),new V(...v),size,life,color,opacity,add);
    p.drag=drag;p.gravity=-rise;p.delay=delay;p.flame=flame;if(delay)p.o.visible=false;
    return p;
  }
  // A ring of dust running out along the floor, for anything heavy that lands.
  function slam(a,size=1,color=0xcdbb9f) {
    const n=E.mobile?8:16;
    for(let i=0;i<n;i++){const k=i*6.283/n;puff([a[0]+Math.cos(k)*.3*size,a[1]+.12,a[2]+Math.sin(k)*.3*size],[Math.cos(k)*6*size,.5,Math.sin(k)*6*size],.9*size,rand(.45,.75),color,.55,{drag:3.4});}
  }
  E.effects={mask:texture,sparks,glint,puff,slam,update,clear,shot,trail,eject,impact,blast,jet,trap,blood,fault,exhaust,snow:(a,n)=>{ const p=new V(a[0],a[1],a[2]); cloud(p,up,3+n,.45+n*.17,0xf4faff); fragments(p,up,5+n*3,3.5+n*.6,0xffffff,false); },
    crumbs:(a,n)=>{ const p=new V(a[0],a[1],a[2]); fragments(p,up,n,1.5,0xffffff,false); if(n>5) cloud(p,up,2,.35,0xf4faff); },
    poof:a=>cloud(new V(...a),up,8,1.19,0xe0dcd1)};
})();
