// Client-side joint simulation. Never add remains to movement or hit-test lists.
(function () {
  'use strict';
  const E=window.LM.E, T=window.THREE, V=T.Vector3;
  const step=1/90, dolls=new Map();
  const delta=new V(), right=new V(), up=new V(), back=new V(), basis=new T.Matrix4();
  const local=new T.Quaternion(), down=new V(0,-1,0);

  function remove(id) {
    E.scene.remove(dolls.get(id).model);
    dolls.delete(id);
  }
  function clear() {
    for (const id of dolls.keys()) remove(id);
  }

  function spawn(id,look,origin,yaw,source,kind,keep=false,live=null) {
    if (dolls.has(id) || !origin.every(Number.isFinite)) return;
    const model=E.makeChar(look.color,look.opts), u=model.userData;
    if (look.size) u.body.scale.multiplyScalar(look.size); // a shrunk or giant player
    const scale=u.body.scale.x;
    const nodes=[], links=[], bones=[];
    // Sample the last animation frame before detaching the render bones.
    // Use a fresh model so weapons, hit meshes and name tags stay behind.
    if (live) {
      u.body.position.copy(live.userData.body.position);
      for (const k of ['legL','legR','kneeL','kneeR','waist','armL','armR','elbL','elbR'])
        u[k].quaternion.copy(live.userData[k].quaternion);
    }
    model.position.set(...origin); model.rotation.y=yaw; model.updateMatrixWorld(true);
    const point=(joint,y,r)=>{
      const p=new V(0,y,0).applyMatrix4(joint.matrixWorld);
      const node={p,prev:p.clone(),r:r*scale};
      nodes.push(node);
      return node;
    };
    function link(a,b,min=0) {
      links.push({a,b,length:min || a.p.distanceTo(b.p),limit:!!min});
    }
    function bone(group,a,b) {
      bones.push({group,a,b});
      link(a,b);
    }
    // Triangulate the pelvis and rib cage so they can tumble without folding.
    const pelvis=point(u.waist,0,.17), chest=point(u.waist,.63,.18);
    const head=point(u.neck,0,.21), frame=[pelvis,chest], sides=[];
    for (const sign of [-1,1]) {
      const key=sign<0?'L':'R';
      const hip=point(u['leg'+key],0,.105), shoulder=point(u['arm'+key],0,.115);
      const knee=point(u['knee'+key],0,.1), foot=point(u['knee'+key],-.31,.11);
      const elbow=point(u['elb'+key],0,.09), hand=point(u['elb'+key],-.31,.085);
      frame.push(hip,shoulder);
      sides.push({shoulder,knee,foot,hand});
      bone(u['leg'+key],hip,knee); bone(u['knee'+key],knee,foot);
      bone(u['arm'+key],shoulder,elbow); bone(u['elb'+key],elbow,hand);
      link(hip,foot,.42*scale); link(shoulder,hand,.22*scale);
      link(hand,pelvis,.29*scale); link(hand,chest,.25*scale);
      link(head,shoulder); link(head,hand,.29*scale);
    }
    for (let i=0;i<frame.length;i++) for (let j=0;j<i;j++) link(frame[i],frame[j]);
    link(head,chest); link(head,pelvis,.9*scale);
    link(sides[0].knee,sides[1].knee,.19*scale);
    link(sides[0].foot,sides[1].foot,.21*scale);
    const angle=source && Math.hypot(origin[0]-source[0],origin[2]-source[2])>.01
      ? Math.atan2(origin[0]-source[0],origin[2]-source[2]) : yaw+.65;
    model.position.set(0,0,0); model.rotation.set(0,0,0);
    for (const group of [u.waist,u.neck,...bones.map(b=>b.group)]) {
      model.add(group); group.scale.setScalar(scale);
    }
    const force=keep ? .85 : kind==='junk'?6:kind==='fall'?0:2.6;
    for (const n of nodes) {
      const kick=force*(n.p.y-origin[1]-.35);
      n.prev.x-=step*kick*Math.sin(angle);
      n.prev.z-=step*kick*Math.cos(angle);
      n.prev.y-=step*(kind==='fall' ? -5 : keep ? .25 : 1.1);
    }
    // Break the symmetry of a standing pose. Knees flex forward and arms
    // swing outward as the feet catch on the floor.
    sides.forEach(({knee,hand},i)=>{
      const swing=(i?1:-1)*.8;
      knee.prev.x+=step*.55*Math.sin(yaw);
      knee.prev.z+=step*.55*Math.cos(yaw);
      hand.prev.x-=step*swing*Math.cos(yaw);
      hand.prev.z+=step*swing*Math.sin(yaw);
    });
    const d={model,nodes,links,bones,pelvis,chest,head,sides,keep,age:0,time:0,
      quiet:0,near:[],center:new V(Infinity,0,0),sink:kind==='water'};
    dolls.set(id,d); E.scene.add(model); pose(d);
  }

  function blast(x,y,z,victims) {
    for (const [id,d] of dolls) {
      const p=d.pelvis.p, distance=Math.hypot(p.x-x,p.y-y,p.z-z);
      // The host has already checked visibility for newly killed players.
      if (!victims?.has(id) && (distance>6 || !E.los([x,y,z],[p.x,p.y,p.z]))) continue;
      d.quiet=0;
      const angle=Math.hypot(p.x-x,p.z-z)<.1?Math.random()*Math.PI*2:Math.atan2(p.x-x,p.z-z);
      const force=15-distance*1.65;
      for (const n of d.nodes) {
        // More force above the waist produces torque as well as translation.
        const kick=force*(1+.38*(n.p.y-p.y));
        n.prev.x-=step*(Math.sin(angle)*kick+3*(n.p.x-p.x));
        n.prev.z-=step*(Math.cos(angle)*kick+3*(n.p.z-p.z));
        n.prev.y-=step*(4+force*.35+Math.random()*2);
      }
    }
  }

  // Resolve each joint against nearby map boxes, including stairs and furniture.
  function contact(n,d) {
    const {p,prev,r}=n;
    for (const c of d.near) {
      if (c.off || (p.x<=c.minx-r && prev.x<=c.minx-r) || (p.x>=c.maxx+r && prev.x>=c.maxx+r) ||
          (p.z<=c.minz-r && prev.z<=c.minz-r) || (p.z>=c.maxz+r && prev.z>=c.maxz+r) ||
          (p.y<=c.miny-r && prev.y<=c.miny-r) || (p.y>=c.maxy+r && prev.y>=c.maxy+r)) continue;
      // Sweep from the previous position. Fast wrists can cross the entire
      // thickness of a barrier in a step, so the nearest face can be wrong.
      let axis='y', push=c.maxy+r-p.y, enter=-1, exit=1;
      for (const a of ['y','x','z']) {
        const lo=c['min'+a]-r, hi=c['max'+a]+r, speed=p[a]-prev[a];
        if (speed) {
          const face=speed>0?lo:hi, t=(face-prev[a])/speed;
          if (t>=0 && t>enter) { enter=t; axis=a; push=face-p[a]; }
          exit=Math.min(exit,((speed>0?hi:lo)-prev[a])/speed);
        }
        if (enter<0) {
          if (p[a]-lo<Math.abs(push)) { axis=a; push=lo-p[a]; }
          if (hi-p[a]<Math.abs(push)) { axis=a; push=hi-p[a]; }
        }
      }
      if (enter>exit || (enter<0 && exit<1)) continue;
      const v=p[axis]-prev[axis];
      p[axis]+=push;
      if (!d.landed && !d.sink && n===d.pelvis && v*push<0 && Math.abs(v)>step*3) {
        d.landed=true;
        window.LM.sfx?.at('thud',p.x,p.y,p.z,.8,'body'+d.model.id);
      }
      prev[axis]=p[axis]-(v*push<0?-.18*v:v);
      if (axis==='y' && push>0) {
        prev.x+=(p.x-prev.x)*.22; prev.z+=(p.z-prev.z)*.22;
      }
    }
  }
  function simulate(d) {
    const p=d.pelvis.p;
    if (d.center.distanceToSquared(p)>1) {
      d.center.copy(p);
      d.near=E.world().col.filter(c=>c.minx<p.x+3 && c.maxx>p.x-3 &&
        c.minz<p.z+3 && c.maxz>p.z-3 && c.miny<p.y+3 && c.maxy>p.y-3);
    }
    for (const n of d.nodes) {
      delta.subVectors(n.p,n.prev).multiplyScalar(d.sink ? .94 : .995);
      n.prev.copy(n.p); n.p.add(delta); n.p.y-=(d.sink?5:21)*step*step;
    }
    for (let i=0;i<5;i++) {
      for (const {a,b,length,limit} of d.links) {
        delta.subVectors(b.p,a.p);
        const dist=delta.length();
        if (dist<1e-6 || (limit && dist>=length)) continue;
        delta.multiplyScalar(.5*(dist-length)/dist);
        a.p.add(delta); b.p.sub(delta);
      }
      for (const n of d.nodes) contact(n,d);
    }
    d.quiet=d.nodes.every(n=>n.prev.distanceToSquared(n.p)<.000002)?d.quiet+1:0;
  }

  function pose(d) {
    const {waist,neck}=d.model.userData;
    up.subVectors(d.chest.p,d.pelvis.p).normalize();
    right.subVectors(d.sides[1].shoulder.p,d.sides[0].shoulder.p).normalize();
    back.crossVectors(right,up).normalize(); right.crossVectors(up,back);
    waist.position.copy(d.pelvis.p);
    waist.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,back));
    neck.position.copy(d.head.p);
    up.subVectors(d.head.p,d.chest.p).normalize();
    back.crossVectors(right,up).normalize(); right.crossVectors(up,back);
    neck.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,back));
    local.copy(waist.quaternion).invert();
    for (const {group,a,b} of d.bones) {
      group.position.copy(a.p);
      delta.subVectors(b.p,a.p).normalize().applyQuaternion(local);
      group.quaternion.setFromUnitVectors(down,delta).premultiply(waist.quaternion);
    }
  }
  function update(dt) {
    for (const [id,d] of dolls) {
      d.age+=dt;
      if ((!d.keep && d.age>8) || d.pelvis.p.y< -35) { remove(id); continue; }
      if (d.quiet>=24) continue;
      d.time+=Math.min(.06,dt);
      while (d.time>=step) { simulate(d); d.time-=step; }
      pose(d);
    }
  }
  // Set a whole body moving, a little faster at the top so it tips over.
  function push(id,vx,vy,vz) {
    const d=dolls.get(id);
    if (!d) return;
    d.quiet=0;
    for (const n of d.nodes) {
      const k=1+.45*(n.p.y-d.pelvis.p.y);
      n.prev.set(n.p.x-step*vx*k,n.p.y-step*vy,n.p.z-step*vz*k);
    }
  }
  // Slide a body without changing its speed.
  function shift(id,x,z) {
    const d=dolls.get(id);
    if (d) for (const n of d.nodes) { n.p.x+=x; n.prev.x+=x; n.p.z+=z; n.prev.z+=z; }
  }
  E.ragdolls={spawn,blast,update,clear,push,shift,has:id=>dolls.has(id),remove:id=>{ if (dolls.has(id)) remove(id); },
    at:id=>dolls.get(id)?.pelvis.p || null, model:id=>dolls.get(id)?.model};
})();
