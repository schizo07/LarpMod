// Conservative visibility for static sets and repeated furnishings. In r128
// a single instance inside the camera's field submits every copy of that prop.
// Keep the tagged ray meshes intact and pack only the visible transforms.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art,E}=LM;
  const V=T.Vector3;

  // Rectangular occluders come from the *drawn*, declashed, opaque walls.
  // Test the projection of the entire box. Each pair of inequalities checks
  // all eight corners, including the far corners when the eye is to one side.
  function behind(p,lo,hi){
    const {i,j,k,d,side,u,v,nearU,farU,nearV,farV}=p;
    const a=(side>0?lo[i]:hi[i])-p.eye,b=(side>0?hi[i]:lo[i])-p.eye;
    const near=side*a,far=side*b;
    return near>d && (lo[j]-u)*d>=Math.max(nearU*near,nearU*far)
      && (hi[j]-u)*d<=Math.min(farU*near,farU*far)
      && (lo[k]-v)*d>=Math.max(nearV*near,nearV*far)
      && (hi[k]-v)*d<=Math.min(farV*near,farV*far);
  }
  const axes=['x','y','z'];
  function wall(lo,hi,planes){
    const size=hi.map((x,i)=>x-lo[i]);
    const a=size.indexOf(Math.min(...size)),b=(a+1)%3,c=(a+2)%3;
    if(size[a]<.068||size[a]>.86||size[b]<1.74||size[c]<1.74||size[b]*size[c]<6.7)return;
    const m=.049; // inset the four edges, including trim at a doorway
    planes.push({i:axes[a],j:axes[b],k:axes[c],x:(lo[a]+hi[a])*.5,
      u0:lo[b]+m,u1:hi[b]-m,v0:lo[c]+m,v1:hi[c]-m,area:size[b]*size[c]});
  }

  // A caster outside the view can still shade a visible surface. Include
  // the extent of the shadow projected to the lowest floor on the map.
  function expand(box,light,base){
    box.expandByScalar(.054);
    if(!light)return box;
    const {min,max}=box,h=Math.max(0,max.y-base),x=-light[0]*h/light[1],z=-light[2]*h/light[1];
    min.y=Math.min(min.y,base);
    min.x+=Math.min(0,x);max.x+=Math.max(0,x);
    min.z+=Math.min(0,z);max.z+=Math.max(0,z);
    return box;
  }

  // All material and detail passes use the very same set of active copies.
  // Upload the changed part of each instance buffer only on a visibility change.
  function instanced(meshes,items,pad){
    const boxes=items.map(g=>pad(new T.Box3().setFromObject(g)));
    const visible=new Uint8Array(items.length).fill(1);
    for(const mesh of meshes)mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return test=>{
      let changed=false,count=0;
      for(let i=0;i<items.length;i++){
        const show=+test(boxes[i]);
        changed=changed||show!==visible[i];visible[i]=show;
        if(!show)continue;
        if(changed)for(const mesh of meshes)mesh.setMatrixAt(count,items[i].matrix);
        count++;
      }
      if(changed)for(const mesh of meshes){
        mesh.visible=count>0;
        mesh.count=count;
        if(count){
          mesh.instanceMatrix.updateRange.count=count*16;
          mesh.instanceMatrix.needsUpdate=true;
        }
      }
    };
  }

  // Keep one draw per material, even for hundreds of areas. Slice the
  // existing index once at load. Positions, normals and textures never move.
  function clusters(mesh,cells,pad){
    const g=mesh.geometry,idx=g.index;
    if(idx.count<24000||cells.size<4)return;
    const parts=[],runs=[],source=idx.array.slice(),point=new V(),attr=g.attributes.position;
    for(const ranges of cells.values()){
      const box=new T.Box3(),part={box,visible:true};
      for(let i=0;i<ranges.length;i+=4){
        const end=ranges[i+3];
        for(let j=ranges[i+2];j<end;j++)box.expandByPoint(point.fromBufferAttribute(attr,j));
        runs.push({part,start:ranges[i],indices:source.subarray(ranges[i],ranges[i+1])});
      }
      pad(box);
      parts.push(part);
    }
    // Preserve the original draw order even at a shared edge or seam.
    runs.sort((a,b)=>a.start-b.start);
    idx.setUsage(T.DynamicDrawUsage);
    return test=>{
      let changed=false;
      for(const p of parts){
        const show=test(p.box);
        if(show!==p.visible){p.visible=show;changed=true;}
      }
      if(!changed)return;
      let offset=0;
      for(const run of runs)if(run.part.visible){
        idx.array.set(run.indices,offset);
        offset+=run.indices.length;
      }
      mesh.visible=offset>0;
      g.setDrawRange(0,offset);
      if(offset){
        idx.updateRange.count=offset;
        idx.needsUpdate=true;
      }
    };
  }

  Art.visibility=(def,theme)=>{
    const planes=[],groups=[],frustum=new T.Frustum(),view=new T.Matrix4(),last=new T.Matrix4();
    const base=def.boxes.reduce((v,b)=>b[7]?v:Math.min(v,b[1]),0);
    const sun=E.high&&theme.shadow!==false&&theme.sun[2][1]>.01?theme.sun[2]:null;
    const pad=box=>expand(box,sun,base),padOnly=box=>expand(box,null,base);
    const test=box=>{
      if(!frustum.intersectsBox(box))return false;
      for(const p of planes)if(p.d>.18&&behind(p,box.min,box.max))return false;
      return true;
    };
    return {
      wall(a,b){wall(a,b,planes);},
      instances(meshes,items){groups.push(instanced(meshes,items,pad));},
      batch(mesh,cells){
        const draw=clusters(mesh,cells,mesh.castShadow?pad:padOnly);
        if(draw)groups.push(draw);
      },
      finish(){
        if(!groups.length)return;
        planes.sort((a,b)=>b.area-a.area);
        return camera=>{
          camera.updateMatrixWorld();
          view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
          if(last.equals(view))return;
          last.copy(view);
          frustum.setFromProjectionMatrix(view);
          const eye=camera.position;
          for(const p of planes){
            p.eye=eye[p.i];p.d=Math.abs(p.x-p.eye);p.side=p.x>p.eye?1:-1;
            p.u=eye[p.j];p.v=eye[p.k];
            p.nearU=p.u0-p.u;p.farU=p.u1-p.u;
            p.nearV=p.v0-p.v;p.farV=p.v1-p.v;
          }
          for(const draw of groups)draw(test);
        };
      }
    };
  };
})();
