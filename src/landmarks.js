// World-scale structures. All dimensions in metres. These assemblies are
// placed beyond the play bounds or below the existing floor.
(function () {
  'use strict';
  const { Art }=window.LM, T=window.THREE;
  const PI=Math.PI, tau=PI*2, sides=[-1,1], ink=0x181c2a, rust=0xa75b34;
  const ivory=0xe9dfcb, ochre=0xd59147, slate=0x3b4355, warm=0xffac52;
  const boulder = new T.IcosahedronGeometry(1,1);
  const points=boulder.attributes.position;
  for (let i=0; i<points.count; i++) {
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
    const n=.93+.125*Math.sin(x*9+y*7)*Math.cos(z*8);
    points.setXYZ(i,x*n+y*.108,Math.sign(y)*Math.pow(Math.abs(y),.77)*n,z*n);
  }
  boulder.computeVertexNormals();
  function rock(k,x,y,z,w,h,d,c,style='stone') {
    k.mesh(boulder,x,y,z,w,h,d,c,style,k.r()*.24,k.r()*tau,.11);
  }

  // Façade detail is printed per face, with windows recessed between extruded
  // flutes. No mesh per window. Towers have readable roofs from above as well.
  function tower(k,x,z,w,h,skin=0) {
    const day=skin===2, deco=skin!==1, y=-25, top=h+y;
    const wall=day?0x99999b:deco?0x242138:0x20253e;
    const lip=day?0xf1dfc8:deco?0x695348:0x384365;
    const variant=Math.floor(k.r()*4), gap=deco?1.16:.48;
    k.at(x,y,z,0,()=>{
      k.box(0,h/2,0,w,h,w,wall,'works');
      k.box(0,h-.22,0,w+.46,.48,w+.46,lip);
      k.box(0,h+.06,0,w*.8,.13,w*.8,wall);
      for (let i=0;i<4;i++) k.at(0,0,0,i*PI/2,()=>{
        for (let n=0;n<Math.ceil((h-1)/10);n++) {
          const tall=Math.min(10,h-.9-n*10);
          if(tall<.05)break;
          const band=(variant+2*i+n)%5;
          k.print(0,n*10+tall/2+.09,w/2+.018,w-gap,tall,'windows'+skin+band,c=>{
            const r=window.LM.rng(1009+band*91+skin);
            c.fillStyle=day?'#7a8994':deco?'#141424':'#131d31';
            c.fillRect(0,0,512,128);
            const columns=deco?9:14;
            for (let j=0;j<5;j++) for(let l=0;l<columns;l++) {
              const px=512*l/columns, py=j*25.6;
              const lit=r(), v=day?['#b0d0dd','#607d89','#88a3b3','#35465d']:['#ffc68a','#af7655','#4a435b','#24273c'];
              c.fillStyle=v[lit<.057?0:lit<.174?1:lit<.29?2:3];
              c.fillRect(px+4,py+2,512/columns-10,18);
              c.fillStyle='rgba(18,15,26,.43)';c.fillRect(px+4,py+2,512/columns-10,4.5);
              c.fillRect(px+512/columns*.5,py+2,3,18);
              c.fillStyle=day?'#eee1d3':'#443943';c.fillRect(px,py+21,512/columns-1,1.5);
            }
          },0,0,true);
        }
        for(const s of sides) {
          k.box(s*(w*.5-.183),h/2,w*.5,.394,h+.71,.441,lip);
          if (deco) {
            k.box(s*w*.248,h/2,w*.5,.156,h+1.02,.227,lip);
            k.box(s*w*.248,h-2.4,w*.5+.137,.038,5.31,.048,day?ivory:0xeab883,'lit');
          }
        }
        if (!day && skin===1) k.box(0,h-.53,w/2+.11,w,.051,.091,variant%2?0xff659a:0x83ceff,'lit');
      });
      if(deco) {
        for(let n=0;n<3;n++) {
          const d=w*(.77-.19*n);
          k.box(0,h+.97+n*1.74,0,d,1.98,d,wall,'works');
          k.box(0,h+1.97+n*1.74,0,d+.127,.196,d+.127,lip);
          for(const s of sides) for(const a of sides)
            k.box(d*.473*s,h+1+n*1.74,d*.473*a,.257,2.24,.257,lip);
        }
        k.cyl(0,h+6.26,0,w*.189,2.11,lip,'paint',8,.52);
      } else {
        k.box(0,h+1.132,0,w*.41,2.37,w*.58,wall,'works');
        k.cyl(w*.27,h+1.42,0,.83,2.59,lip);
      }
      const mast=deco?7.26:2.4;
      k.pipe([0,h+mast-.2,0],[0,h+mast+3.13,0],.11,ink,'paint',6,.037);
      k.box(0,h+mast+3.16,0,.15,.213,.15,0xff634e,'lit');
      k.halo(0,h+mast+3.16,0,0xff2b4d,2.35,.83);
    });
    return top;
  }

  // Stack heights and collar spacing vary independently of the service tanks.
  function stack(k,x,y,z,height,r,accent=0x8b4332,lit=true) {
    k.at(x,y,z,0,()=>{
      k.cyl(0,height/2,0,r,height,0x695f5e,'works',16,r*.72);
      k.cyl(0,height*.065,0,r*1.36,height*.13,slate,'works',12,r*1.18);
      for (const v of [.48,.68,.88]) {
        const rad=r*(1.04-v*.28);
        k.cyl(0,v*height,0,rad,.101*height,accent,'paint',16,rad-.025*r);
        k.cyl(0,(v+.05)*height,0,rad+.017,.12,ink,'paint',16);
      }
      k.cyl(0,height,0,.913*r,.53,ink,'paint',16);
      k.cyl(0,height+.27,0,.681*r,.07,lit?0xf4823e:0x242730,'lit',16);
      for (const s of sides) {
        k.pipe([r*s*.71,height-.23,0],[r*s*.71,height+1.12,0],.056,slate);
        k.box(r*s*.71,height+1.143,0,.187,.169,.188,0xff6843,'lit');
        k.halo(r*s*.71,height+1.21,0,0xff4025,2.05);
      }
      k.cyl(0,height*.76,0,r*1.13,.21,slate,'paint',16);
      for(let n=0;n<12;n++) {
        const a=n*PI/6;
        k.box(r*1.085*Math.sin(a),height*.76+.47,r*1.085*Math.cos(a),.051,.93,.051,ink);
      }
      const ring = new T.TorusGeometry(r*1.085,.043,4,20);
      k.mesh(ring,0,height*.76+.94,0,1,1,1,ink,'paint',PI/2);
      ring.dispose();
    });
  }

  function tank(k,x,y,z,r,h,col=0x9da5a6,accent=rust,hot=false) {
    k.at(x,y,z,0,()=>{
      k.cyl(0,h*.5,0,r,h,col,'works',20);
      k.cyl(0,h+r*.354,0,r*1.029,r*.718,slate,'works',20,r*.38);
      k.cyl(0,h+r*.795,0,r*.383,r*.217,ink,'paint',16);
      for (const v of [.06,.21,.51,.85,.984]) k.cyl(0,h*v,0,r+.089,.153,slate,'paint',20);
      k.cyl(0,h*.695,0,r+.052,h*.14,accent,'paint',20);
      k.cyl(0,h*.938,0,r+.284,.138,slate,'paint',20);
      for (let i=0;i<10;i++) k.at(0,0,0,i*PI/5,()=>{
        k.box(0,h*.505,r,.083,h*.974,.093,ink);
        k.box(0,h*.938+.415,r+.15,.061,.91,.068,slate);
        k.box(0,h*.938+.874,r+.144,.659*(r+.14),.073,.073,accent);
        if(hot) k.plate(0,h*.311,r+.06,r*.39,h*.1,.129,0xff8721,'lit');
      });
      for (const s of sides) k.pipe([s*.278,.1,r+.229],[s*.278,h*.938+.968,r+.229],.044,ink);
      for(let y=.37; y<h*.938+.97; y+=.41) k.box(0,y,r+.23,.59,.061,.071,0xa49e89);
    });
  }

  function pipeRun(k,path,r,color,flange=ink) {
    for(let i=1;i<path.length;i++) {
      const a=path[i-1],b=path[i];
      k.pipe(a,b,r,color,'works',12);
      for(const p of [.08,.86]) {
        const at=t=>a.map((v,j)=>v+(b[j]-v)*t);
        k.pipe(at(p),at(p+.052),r*1.184,flange,'paint',12);
      }
    }
  }

  function crane(k,x,y,z,angle,s,paint=0xd89237) {
    k.at(x,y,z,angle,()=>{
      for(const dz of sides) {
        k.truss(0,7.85,dz*.706,15.7,1.53,.242,paint,11,0,PI/2);
        k.truss(3.19,15.24,dz*.727,21.5,1.226,.268,paint,17);
        k.pipe([.5,18.626,.57*dz],[13.97,15.78,.61*dz],.054,ink);
        k.pipe([-.51,18.66,.57*dz],[-6.96,15.81,.61*dz],.055,ink);
        k.beam([-.743,15.79,.67*dz],[0,18.731,.63*dz],.157,paint);
        k.beam([.743,15.79,.67*dz],[0,18.731,.63*dz],.157,paint);
      }
      k.box(0,18.768,0,.471,.217,1.71,ink);
      k.halo(0,19.12,0,0xff5246,2,.8);
      k.box(-5.55,14.012,0,3.98,1.846,2.11,slate,'works');
      k.plate(1.546,13.617,0,2.741,2.641,2.414,ivory,'works');
      k.box(1.66,13.897,0,2.582,1.082,2.56,0x284357);
      k.box(2.948,13.923,0,.09,1.096,2.114,0x72a1ab);
      k.box(2.204,13.872,0,.093,1.139,2.606,slate);
      k.box(9.982,14.471,0,2.237,.531,1.524,slate);
      for(const dx of sides) {
        k.pipe([10+.51*dx,14.3,0],[10+.51*dx,8.8,0],.044,ink);
        k.pipe([10+.51*dx,8.8,0],[10+dx*2.51,7.6,0],.041,ink);
      }
      k.box(10,8.938,0,1.28,.4,.566,paint);
      k.box(10,7.499,0,5.853,.232,1.647,ink);
      k.box(10,6.19,0,5.746,2.407,2.274,0xa64a36,'works');
      for(const dz of sides) {
        for(let i=-4;i<=4;i++) k.box(10+i*.621,6.19,dz*1.157,.095,2.356,.101,0x783d32);
        k.sign(10,6.27,dz*1.216,3.68,.663,'LW  /  CARGO',0x73372e,ivory,dz>0?0:PI,false);
      }
    },0,0,s);
  }

  function dish(k,x,y,z,ry,scale) {
    k.at(x,y,z,ry,()=>{
      k.cyl(0,.151,0,1.467,.302,slate,'paint',14);
      k.cyl(0,1.515,0,.567,2.931,0x798897,'works',12,.28);
      for(const s of sides) k.beam([s,0,0],[0,2.577,0],.13,slate);
      k.at(0,2.933,0,0,()=>{
        k.pipe([0,0,0],[0,0,.84],.449,0x788998,'paint',24,2.369);
        k.pipe([0,0,.841],[0,0,.885],2.344,ivory,'paint',24,2.281);
        for(let i=0;i<12;i++) {
          const a=i*PI/6,p=[Math.sin(a)*2.276,Math.cos(a)*2.276,.896];
          k.beam([0,0,.9],p,.049,0x668098);
          if(i%3===0) k.pipe(p,[0,0,2.518],.035,slate);
        }
        k.pipe([0,0,2.236],[0,0,2.76],.237,ink);
        k.pipe([0,0,2.74],[0,0,2.835],.182,warm,'lit');
        k.halo(0,0,2.93,warm,.93,.68);
      },-.716);
    },0,0,scale);
  }

  Object.assign(Art,{tower,rock,stack,tank,pipeRun,crane,dish});
})();
