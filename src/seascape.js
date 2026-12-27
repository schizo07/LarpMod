// Open water seen from the pier, the ship and the cliff paths. The sky and
// its reflection sample the same painting and use the same compass bearing.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM;
  const pi=Math.PI,sides=[-1,1];
  const ink=0x202c3b,iron=0x465667,rust=0xa24632,red=0xc64236,cream=0xffedcd,brass=0xe6a450;
  const white=0xe6e4d8,warm=0xffcf76;

  function sea(k,root,y,deep,surf,coast=[0,0,100],rect=[-380,380,-380,380]){
    const [x1,x2,z1,z2]=rect,time={value:0};
    const material=new T.ShaderMaterial({
      uniforms:{...k.horizon,time,coast:{value:new T.Vector3(...coast)},
        deep:{value:new T.Color(deep)},shoal:{value:new T.Color(surf)}},
      defines:{...(k.name==='gwbeach'||k.name==='gwredux'&&coast[0]<0?{BEACH:1}:{}),...(k.horizon.skyBack?{SECOND_SKY:1}:{}),...(k.name==='ship'?{HULL:1}:{}),...(k.name==='ship'||k.name==='gwredux'?{DUSK:1}:{})},
      vertexShader:`
        varying vec3 world;
        void main(){
          world=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:Art.skySample+`
        varying vec3 world;
        uniform vec3 coast,deep,shoal;
        uniform float time;
        float hash(vec2 p){
          vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
          q+=dot(q,q.yzx+19.19);
          return fract((q.x+q.y)*q.z);
        }
        float ripple(vec2 p){
          vec2 i=floor(p),f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
            mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
        }
        float edge(vec2 p,vec2 extent){
          vec2 d=abs(p)-extent;
          return length(max(d,0.))+min(0.,max(d.x,d.y));
        }
        void main(){
          vec2 p=world.xz;
          float t=mod(time,16000.);
          vec3 ray=normalize(world-cameraPosition);
          float r=distance(cameraPosition,world);
          float shore=dot(p,coast.xy)+coast.z;
          #ifdef HULL
            shore=min(edge(p+vec2(3.,0.),vec2(37.,9.)),edge(p-vec2(37.,0.),vec2(3.2,6.5)));
            shore=min(shore,edge(p+vec2(0.,24.5),vec2(55.,15.5)));
          #endif
          float n=ripple(p*.237+t*.057);
          float a=ripple(p*vec2(.68,1.92)+1.5*n+vec2(.23,-.52)*t);
          float b=ripple(p*vec2(1.06,4.63)-n+vec2(-.57,.49)*t);
          float c=ripple(p*vec2(3.27,9.94)+vec2(.19,.92)*t+a);
          c=mix(c,.5,smoothstep(17.,46.,r));
          b=mix(b,.5,smoothstep(43.,113.,r));
          float w=.34*a+.31*b+.14*c+.21*n;
          #ifdef BEACH
            shore+=.34*sin(.716*dot(p,vec2(coast.y,-coast.x))+t*.748)+.869*(n-.42)+.069*(b-.5);
            if(shore<-.35) discard;
          #endif
          float wave=.25*sin(t*1.6+2.7*shore+n*6.)+w*.88;
          vec3 refl=ray*vec3(1.,-1.,1.);
          refl.xz+=vec2(a-.5,b-.5)*.118;
          refl.y=abs(refl.y+(w-.5)*.53);
          vec3 sky=paintSky(normalize(refl));
          float low=1.-smoothstep(.08,7.,shore);
          vec3 tint=mix(deep,shoal,.47*w+.45*low+.29*n);
          float gloss=.13+.36*(1.-smoothstep(.0,.51,-ray.y));
          vec3 col=mix(tint,sky,gloss);
          col*=.782+.425*smoothstep(.36,.711,w);
          #ifdef DUSK
            float sun=(shape.x-.151/shape.y)*6.2831853;
            vec2 axis=vec2(-sin(sun),cos(sun));
            float axisDist=abs(dot(normalize(ray.xz+vec2(.0001)),vec2(axis.y,-axis.x)));
            float glitter=step(0.,dot(ray.xz,axis))*(1.-smoothstep(.004,.316,axisDist))*(1.-smoothstep(.3,.76,-ray.y));
            col+=vec3(.99,.492,.128)*glitter*(.219+1.132*smoothstep(.45,.697,w));
            col=mix(col,vec3(1.,.86,.596),smoothstep(.676,.759,w)*(.27+.54*glitter));
          #else
            col+=vec3(.28,.62,.69)*smoothstep(.664,.741,w);
          #endif
          #ifdef HULL
            col*=1.-.48*(1.-smoothstep(.01,1.14,shore+.291*wave));
          #endif
          float foam=1.-smoothstep(.06,.199,abs(shore-.117-wave*.68));
          foam+=.7*(1.-smoothstep(.04,.177,abs(shore-.954-.51*wave)));
          foam*=smoothstep(.29,.66,b*.5+c*.5);
          #ifdef BEACH
            col=mix(vec3(.758,.677,.51),col,smoothstep(-.35,1.14,shore));
            foam+=.97*(1.-smoothstep(.055,.32,abs(shore+.101-.24*wave)))*(.51+.57*c);
          #endif
          col=mix(col,vec3(.87,.967,.938),min(.94,foam));
          gl_FragColor=vec4(mix(col,paintSky(ray),smoothstep(66.,203.,r)),1.);
        }`
    });
    const mesh=new T.Mesh(new T.PlaneGeometry(x2-x1,z2-z1),material);
    mesh.position.set((x1+x2)*.5,y,(z1+z2)*.5);mesh.rotation.x=-pi/2;
    mesh.name='Sea / '+k.name;
    root.add(mesh);
    k.movers.push(t=>{time.value=t;});
  }

  // A lofted boat has a keel, chine and flared gunwale. Make each strake
  // from the same stations so that the colour break follows the curved bow.
  function hull(k,x,y,z,ry,len,beam,h,paint,liner=cream){
    const stations=[[-.5,.32,.96],[-.459,.452,.868],[-.31,.5,.827],[.091,.5,.786],[.283,.437,.818],[.414,.263,.929],[.5,.01,1.123]];
    const point=([u,v,w],s,level)=>{
      const [rise,spread]=[[0,.481],[.412,.872],[.895,.994],[1,1.01]][level];
      return new T.Vector3(u*len*(.889+.111*rise),rise*w*h,v*beam*s*spread);
    };
    k.at(x,y,z,ry,()=>{
      const face=(a,b,c,d,col)=>{
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute([...a.toArray(),...b.toArray(),...c.toArray(),...d.toArray()],3));
        // A consistent winding on each side avoids cancellation at the seam.
        g.setIndex([0,1,2,2,3,0]);g.computeVertexNormals();
        k.mesh(g,0,0,0,1,1,1,col);
        g.setIndex([2,1,0,0,3,2]);g.computeVertexNormals();
        k.mesh(g,0,0,0,1,1,1,col);
        g.dispose();
      };
      for(let i=1;i<stations.length;i++){
        const a=stations[i-1],b=stations[i];
        for(const s of sides){
          for(let j=0;j<3;j++)face(point(a,s,j),point(b,s,j),point(b,s,j+1),point(a,s,j+1),[rust,paint,liner][j]);
          k.beam(point(a,s,3).toArray(),point(b,s,3).toArray(),.037*h,ink);
        }
        face(point(a,1,3),point(b,1,3),point(b,-1,3),point(a,-1,3),0x866246);
      }
      for(const e of [stations[0],stations[6]])for(let j=0;j<3;j++)
        face(point(e,-1,j),point(e,1,j),point(e,1,j+1),point(e,-1,j+1),[rust,paint,liner][j]);
    });
  }
  function buoy(k,x,y,z,col=red,s=1){
    k.at(x,y,z,0,()=>{
      k.cyl(0,.068,0,.683,.521,ink,'paint',16,.821);
      k.cyl(0,.327,0,.843,.194,col,'paint',16,.735);
      k.cyl(0,.529,0,.722,.237,white,'paint',16,.51);
      k.cyl(0,.694,0,.489,.124,col,'paint',12,.312);
      k.cyl(0,1.468,0,.139,1.588,col,'paint',8,.073);
      for(let i=0;i<4;i++)k.at(0,0,0,i*pi/2,()=>{
        k.beam([.527,.533,0],[.103,2.131,0],.063,col);
        k.beam([.392,1.107,0],[0,1.539,.21],.038,col);
      });
      k.cyl(0,2.243,0,.244,.096,ink);
      k.cyl(0,2.456,0,.156,.342,0xffca55,'lit');
      k.cyl(0,2.654,0,.212,.142,col,'paint',10,.085);
      k.halo(0,2.482,0,0xffb755,2.138,.809);
      for(const radius of [1.128,1.509])Art.floorRing(k,0,.031,0,radius,.019,0x77a7ae,'lit');
    },0,0,s);
  }

  function tug(k,x,y,z,angle,s=1,body=ink){
    k.at(x,y,z,angle,()=>{
      hull(k,0,-.775,0,0,13.72,4.42,2.731,body,brass);
      k.box(0,1.493,0,6.98,.277,3.603,iron);
      k.plate(.347,2.584,0,5.576,2.233,3.096,cream,'alloy',.061);
      k.box(.472,2.968,0,5.517,.809,3.221,0x31556a);
      k.box(.776,3.784,0,5.622,.228,3.622,body);
      k.box(.772,3.664,0,5.58,.076,3.55,brass);
      for(const a of sides){
        for(let j=-2;j<=2;j++) k.box(.387+j*1.169,2.971,a*1.609,.107,1.054,.111,cream);
        for(const p of [-3.74,-1.623,.54,2.74]){
          const g=new T.TorusGeometry(.424,.143,5,12);
          k.mesh(g,p,.823,a*(p===2.74?1.932:2.138),1,1,1,ink);
          g.dispose();
          k.pipe([p,.828,a*2.141],[p-.293,1.632,a*1.982],.039,iron,'paint',6);
        }
        k.cyl(-3.51,2.966,a*1.167,.399,3.051,red,'paint',12,.352);
        k.cyl(-3.51,4.391,a*1.167,.392,.499,ink);
        k.cyl(-3.51,3.978,a*1.167,.367,.226,cream);
        k.box(3.189,2.973,a*.922,.137,1.033,.114,cream);
        k.box(1.207,3.966,1.526*a,.33,.127,.177,a>0?0x9dffc9:0xff5945,'lit');
      }
      k.cyl(.266,5.819,0,.147,4.209,brass,'paint',8,.058);
      k.box(.267,6.316,0,.097,.116,2.514,brass);
      k.pipe([.277,7.601,0],[-3.496,4.34,1.149],.021,ink,'paint',5);
      k.pipe([.257,7.56,0],[5.883,1.881,0],.019,ink,'paint',5);
      k.cyl(.267,7.971,0,.118,.228,warm,'lit');
      k.halo(.267,7.979,0,warm,2.372,.779);
      k.cyl(4.679,1.759,0,.497,.421,iron);
      k.cyl(4.679,2.024,0,.583,.107,brass);
    },0,0,s);
  }
  // Convex cloth with a broad painted stripe and a thin turned hem.
  function sailboat(k,x,y,z,ry,s,color=red){
    k.at(x,y,z,ry,()=>{
      hull(k,0,-.462,0,0,8.99,2.831,1.447,white,color);
      k.cyl(.223,4.916,0,.06,8.817,iron,'paint',7,.033);
      k.beam([-3.527,1.725,0],[.231,1.725,0],.082,iron);
      for(const a of sides) {
        const points=[],colors=[],idx=[];
        for(let i=0;i<12;i++) {
          const row=t=>[.259+(a>0?.491:-.176)*(1-t),1.839+7.337*t,0];
          for(let j=0;j<6;j++){
            const start=points.length/3;
            for(const [u,v] of [[j,i],[j+1,i],[j+1,i+1],[j,i+1]]){
              const f=u/6,t=v/12,p=row(t);
              points.push(p[0]+a*3.467*f*(1-t),p[1]+.219*f*(1-t),(.599*Math.sin(f*pi)+.227*f)*(1-t));
              const col=new T.Color(i===2||i===8||j===5&&i>=8?color:i===4?brass:cream);
              colors.push(col.r,col.g,col.b);
            }
            idx.push(start,start+1,start+2,start,start+2,start+3);
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(points,3));
        g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        g.setIndex(idx);g.computeVertexNormals();k.mesh(g,0,0,0,1,1,1,null);
        g.setIndex(idx.reverse());g.computeVertexNormals();k.mesh(g,0,0,0,1,1,1,null);
        g.dispose();
        k.pipe([.222,9.271,0],[a*4.114,.937,0],.016,ink,'paint',5);
      }
      k.box(-.396,1.031,0,3.432,.62,1.532,white);
      k.box(-.294,1.184,0,3.318,.228,1.561,ink);
    },0,0,s);
  }
  function lighthouse(k,x,y,z,scale=1,paint=red){
    k.at(x,y,z,0,()=>{
      for(let j=0;j<9;j++) {
        const a=j*pi*2/9;
        Art.rock(k,3.978*Math.sin(a),-.032,3.978*Math.cos(a),2.15+1.97*k.r(),.579+2.34*k.r(),3.1,0x596274);
      }
      k.cyl(0,.669,0,4.82,2.493,iron,'stone',12,3.256);
      for(let j=0;j<5;j++)k.cyl(0,3.57+3.485*j,0,2.678-j*.227,3.495,j%2?paint:white,'paint',24,2.451-j*.227);
      k.cyl(0,19.231,0,1.669,1.09,iron,'paint',20,2.643);
      k.cyl(0,19.81,0,2.683,.233,ink,'paint',20);
      k.cyl(0,21.133,0,1.373,2.642,warm,'lit',18);
      for(let i=0;i<12;i++)k.at(0,0,0,i*pi/6,()=>{
        k.box(0,21.184,1.366,.128,2.738,.18,ink);
        k.box(0,20.436,2.597,.081,1.171,.081,iron);
        k.box(0,21.013,2.594,1.458,.078,.104,iron);
        if(!(i%3)) for(let j=0;j<3;j++) k.box(0,6.061+4.38*j,2.416-.28*j,.584,1.212,.179,ink);
        if(i%3===0)k.halo(0,21.29,1.449,warm,6.679,1.58);
      });
      k.cyl(0,22.454,0,1.97,.233,ink,'paint',18);
      k.cyl(0,23.19,0,1.92,1.268,paint,'paint',18,.278);
      k.cyl(0,24.161,0,.066,1.71,ink);
      k.cyl(0,24.941,0,.146,.288,brass);
    },0,0,scale);
  }
  // One draw for a loose formation. A pause between wing beats and a small
  // roll into the turn help the birds read against the broken horizon.
  function gulls(k,root,x,y,z,radius,n=9){
    const pos=[],seeds=[],idx=[],time={value:0};
    for(let i=0;i<n;i++){
      const seed=[i*.114+k.r()*.076,k.r()*4.23,k.r()*6.283];
      for(const a of sides) {
        const p=pos.length/3;
        for(const [u,v,d] of [[0,.03,.297],[.614,.171,-.034],[1.107,.042,-.367],[.553,.127,-.339],[0,0,-.314]]){
          pos.push(u*a,v,d);seeds.push(...seed);
        }
        idx.push(p,p+1,p+4,p+1,p+3,p+4,p+1,p+2,p+3);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));g.setIndex(idx);
    const m=new T.ShaderMaterial({uniforms:{time,radius:{value:radius}},side:T.DoubleSide,
      vertexShader:`
        attribute vec3 seed;
        uniform float time,radius;
        varying float tone;
        void main(){
          float a=time*.153+seed.x*1.428+seed.z*.093;
          vec3 p=position;
          p.y+=abs(p.x)*(.48*sin(time*4.71+seed.z)*smoothstep(-.48,.52,sin(time*.85+seed.z))+.12);
          p.y+=sin(2.*a+seed.x)*1.36+seed.y-.108*p.x;
          p.x+=radius+seed.z*1.51;
          p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
          tone=.5+.36*cos(a);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying float tone;
        void main(){gl_FragColor=vec4(mix(vec3(.145,.209,.291),vec3(.728,.683,.621),tone),1.);}`
    });
    const flock=new T.Mesh(g,m);flock.position.set(x,y,z);flock.frustumCulled=false;root.add(flock);
    k.movers.push(t=>{time.value=t;});
  }
  Object.assign(Art,{sea,boatHull:hull,buoy,tug,sailboat,lighthouse,gulls});
})();
