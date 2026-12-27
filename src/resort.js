// Beach Redux in the hour after sunset. The fair, aquarium and board hire
// are readable from the ring road. Nothing on the stage awards a new action.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,pi=Math.PI,tau=2*pi,sides=[-1,1];
  const blue=0x224974,ink=0x1c1636,steel=0x555474,ivory=0xffedd0,sand=0xe5bd8a;
  const pink=0xff5091,peach=0xff9861,red=0xc6384f,berry=0x893558,aqua=0x47dfd1;
  const gold=0xffc445,brass=0xdf9760,wood=0x814e39,warm=0xffc878,night=0x282547;
  const orb=new T.SphereGeometry(1,10,7),ring=new T.TorusGeometry(1,.115,6,20);
  const fin=new T.SphereGeometry(1,7,4);
  const light=[pink,aqua,gold,0x87b1ff];
  Art.surfaces.push((name,def,b)=>{
    if(name!=='gwredux')return;
    const [x,y,z,w,h,d,c,f]=b;
    if(c===0x3f7fae||c===0xffe9ea||c===0xffc6a5||c===0x2f9fce||c===0xbfeaf0)return null;
    if(c===0xe9bd8d||c===0xc99a74)return [c,'strand'];
    if(c===0x46435c)return [0x393752,'concrete'];
    if(f===1&&x>-8.61&&x<4.61&&Math.abs(z)<7&&y>.71&&y<3.31&&Math.min(w,d)<.08)return null;
    if(f===1&&x>-21&&x< -6&&z<-27.1&&y>.54)return null;
    if(x>13&&x<22&&z< -23&&y>=.3&&(f===1||c===0xffc857||h===.4))return null;
    if(x===30.65&&z<-9&&w===.5&&h===.72)return null;
    if(c===0x4fb6cd||c===0x20242a&&h<.701||c===0x20242a&&x<0&&h>1)return null;
    if(f===1&&x>26&&x<33&&z>-3&&z<6&&y>=.95&&h<.3)return null;
    if(x>27&&x<33&&z>9.8&&z<17.1&&w<.72&&y<1.35&&d<1.5)return null;
    if((f===1&&c===0x3f7199)||c===0x335f86)return null;
    if(x===-30.55||x===-30.49)return null;
    if(x===32&&z===27&&y>=0)return null;
    if(f===1&&y>=4.6&&z===-21)return null;
    if((x===-31.37||x===-29)&&y>=1.1&&z>7&&z<13&&f===1)return null;
    if(f===1&&x>31.6&&x<32&&z<-9&&y>=1.3)return null;
  });
  // Assemble little reef fish in their own coordinates. One draw advances
  // every heading, swimming arc, bob and tail beat. Each lane is contained
  // between the inner reef and the glass, including the tips of the fins.
  function fishSchool(k,root){
    const pieces=new Art.SetBuilder(k.name,k.def,k.theme),paths=[],trips=[],time={value:0};
    for(const sx of sides)for(const sz of sides)for(let side=0;side<4;side++){
      const cx=-2+4.4*sx,cz=sz*5;
      const dir=side*pi/2;
      for(let j=0;j<(k.high?5:3);j++){
        const index=pieces.batches.get('paint')?.p.length/3||0;
        const color=[gold,pink,0x91e3ff,0xff7642,ivory][(j+side+(sz===1?1:0))%5];
        const s=.48+k.r()*.523;
        pieces.at(0,0,0,0,()=>{
          pieces.mesh(fin,0,0,0,.211,.119,.061,color);
          pieces.mesh(fin,.028,0,0,.032,.126,.063,ivory);
          pieces.mesh(fin,-.087,0,0,.026,.113,.06,ink);
          pieces.mesh(fin,-.121,.094,0,.118,.042,.018,color,'paint',0,0,-.277);
          pieces.pipe([-.19,0,0],[-.323,.108,0],.042,color,'paint',6,.013);
          pieces.pipe([-.19,0,0],[-.321,-.107,0],.042,color,'paint',6,.013);
          pieces.mesh(fin,-.246,0,0,.048,.103,.021,color);
          for(const a of sides){
            pieces.mesh(fin,.126,.033,a*.049,.027,.027,.014,ink);
            pieces.mesh(fin,.134,.044,a*.061,.01,.01,.006,ivory);
          }
        },0,0,s);
        const end=pieces.batches.get('paint').p.length/3;
        const phase=k.r()*tau,speed=.37+k.r()*.49;
        const y=1.261+j*(k.high?.408:.724);
        for(let i=index;i<end;i++){
          paths.push(cx,y,cz,dir);
          trips.push(phase,speed);
        }
      }
    }
    const g=pieces.batches.get('paint').geometry();
    g.setAttribute('path',new T.Float32BufferAttribute(paths,4));
    g.setAttribute('trip',new T.Float32BufferAttribute(trips,2));
    g.boundingSphere=new T.Sphere(new T.Vector3(-2,2,0),10.6);
    const mesh=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:{time},vertexColors:true,
      vertexShader:`
        attribute vec4 path;
        attribute vec2 trip;
        uniform float time;
        varying vec3 vColor;
        void main(){
          float a=time*trip.y+trip.x;
          float tail=sin(9.*time+trip.x+position.x*6.);
          float heading=cos(a);
          vec3 p=position;
          p.z+=tail*.051*(1.-smoothstep(-.31,-.03,p.x));
          float turn=atan(.46*sin(a),heading);
          p.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xz;
          p.x+=.926*sin(a);
          p.y+=.111*sin(1.67*a)+.066*sin(a*3.8);
          p.z=1.295+.127*cos(a)+.61*p.z;
          p.xz=mat2(cos(path.w),-sin(path.w),sin(path.w),cos(path.w))*p.xz;
          p+=path.xyz;
          vColor=color*(.8+.25*normal.y+.1*tail)+vec3(0.,.077,.094);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`varying vec3 vColor;void main(){gl_FragColor=vec4(vColor,1.);}`
    }));
    mesh.name='Aquarium / reef fish';
    root.add(mesh);
    k.movers.push(t=>{
      time.value=t;
      const {x,z}=LM.E.camera.position;
      mesh.visible=(x+2)**2+z*z < (k.high?32:24)**2;
    });
  }
  function aquarium(k,root){
    const caustics=new Art.Batch('glass',false),box=new T.BoxGeometry(3.21,2.704,3.21);
    const tanks=['SUN REEF','LAGOON','BLUE CAVE','MANTA BAY'];
    let id=0;
    for(const sx of sides)for(const sz of sides){
      const x=-2+sx*4.4,z=sz*5;
      caustics.add(box,new T.Matrix4().makeTranslation(x,2.05,z),0xffffff);
      k.at(x,0,z,0,()=>{
        k.box(0,2.061,0,1.931,2.743,1.931,blue);
        k.box(0,.721,0,3.18,.053,3.18,0x76b7a7,'strand');
        k.box(0,3.389,0,3.222,.044,3.222,0x51c7d1,'lit');
        k.spill(0,1.411,0,0x1dbcef,1.027,4.332,4.138,4.327);
        for(let i=0;i<4;i++)k.at(0,0,0,i*pi/2,()=>{
          k.box(1.571,2.062,1.571,.119,2.752,.121,night);
          k.box(1.577,2.062,1.628,.043,2.675,.017,aqua,'lit');
          k.box(0,3.412,1.701,3.421,.074,.068,aqua,'lit');
          k.box(0,.713,1.687,3.414,.039,.051,0xcce6b6,'lit');
          k.illustration(0,2.068,.977,1.989,2.721,'reef',[((i+id)%3)*.322,.017,.319,.955]);
          k.box(0,.382,1.714,3.302,.388,.062,blue,'alloy');
          k.sign(0,.396,1.758,1.974,.278,tanks[id],null,ivory);
          for(const s of sides) {
            k.vent(s*1.316,.404,1.747,.531,.259,0,3);
            k.box(s*1.491,3.546,1.71,.193,.072,.065,gold,'lit');
          }
          for(let j=0;j<4;j++){
            const u=(j-1.5)*.706;
            k.mesh(orb,u,.766,1.315,.315,.126+k.r()*.191,.161,j%2?0x627880:0x495677);
            for(let m=0;m<3;m++)k.blade(u+.066*m,.819,1.346,.081,.161+k.r()*.368,.31*m,.223,[0xa0e18c,0xed875d,aqua][m],(m-1)*.502);
          }
        });
      });
      id++;
    }
    box.dispose();
    const time={value:0};
    const glass=new T.Mesh(caustics.geometry(),new T.ShaderMaterial({
      uniforms:{time},transparent:true,depthWrite:false,
      vertexShader:`
        varying vec3 p;
        void main(){
          p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float time;
        varying vec3 p;
        void main(){
          float x=p.x+p.z,y=p.y;
          float a=.34*sin(4.*x+y*2.+time)+.81*sin(5.*x-y*7.+time*.8);
          float streak=1.-smoothstep(.018,.077,abs(fract(x*.57-y*.34)-.173));
          float glow=smoothstep(2.768,3.433,y);
          float bubbles=0.;
          for(int i=0;i<4;i++){
            float k=float(i);
            vec2 q=fract(vec2(x*1.287+.041*sin(time*1.559+y*6.+k)+k*.31,y*1.371-time*(.211+.026*k)+x*.187+k*1.12))-.5;
            bubbles+=1.-smoothstep(.003,.009,abs(length(q)-(.013+.003*k)));
          }
          float shine=.079*streak+.145*smoothstep(.919,1.01,abs(a))+.253*glow+.378*bubbles;
          gl_FragColor=vec4(mix(vec3(.013,.477,.831),vec3(.81,1.,1.),min(1.,shine*3.)),.121+shine);
        }`
    }));
    root.add(glass);
    k.movers.push(t=>{time.value=t;});
    fishSchool(k,root);
    for(const a of sides){
      k.at(-2,0,a*8,a<0?pi:0,()=>{
        Art.marquee(k,0,4.051,.083,0,'AQUARIUM',aqua,6.721,.992);
        for(const s of sides){
          k.box(4.801*s,2.456,.036,3.641,3.593,.187,ink,'alloy');
          k.illustration(4.801*s,2.451,.143,3.36,3.33,'reef',[s===1?.611:.016,.034,.368,.947]);
          k.lamp(4.8*s,4.216,.23,2.874,0,aqua,.533,1.291);
        }
      });
      k.box(-2+a*6.854,5.902,0,.178,.099,16.219,aqua,'lit');
      k.box(-2,5.902,a*7.854,13.83,.097,.187,aqua,'lit');
      k.box(-2+a*1.312,4.973,0,.191,.154,15.416,ink);
      k.box(-2+a*1.312,4.893,0,.089,.113,15.42,aqua,'lit');
      for(let j=-2;j<=2;j++){
        k.box(-2+j*2.796,3.991,a*7.79,.062,.634,.091,aqua,'lit');
        k.spill(-2+j*2.812,.044,a*1.783,0x40d3ff,.487,3.421,3.127,3.792);
      }
    }
    // Hanging manta silhouette high above the crossing.
    k.at(-2,4.201,.11,.328,()=>{
      k.mesh(orb,0,0,0,.583,.222,.934,0x3186a8);
      for(const a of sides) {
        k.mesh(orb,.768*a,.028,0,.953,.096,.451,aqua,'paint',.078,-.397*a,.173*a);
        k.mesh(orb,1.469*a,.19,.323,.477,.071,.189,0x3186a8,'paint',.202,-.592*a,.219*a);
        k.pipe([a*.666,.043,0],[a*.666,.999,0],.011,ink,'paint',5);
      }
      k.pipe([0,-.071,.427],[.187,.133,2.111],.071,ink,'paint',6,.013);
    });
  }

  // Hooves and hocks follow four separate curves. Both the fairground
  // ride and the western corral use this silhouette at different sizes.
  function horse(k,x,y,z,ry,scale,color,trim,fair=false){
    k.at(x,y,z,ry,()=>{
      const dark=color===0x3d2c22?0x221b27:0x55312b;
      const oval=(px,py,pz,w,h,d,c,a=0)=>k.mesh(orb,px,py,pz,w,h,d,c,'paint',0,0,a);
      const limb=(a,b,c,r,t)=>k.pipe(a,b,r,c,'paint',8,t);
      oval(-.054,1.163,0,.712,.329,.232,color,-.04);
      oval(-.412,1.182,0,.338,.356,.26,color,-.212);
      oval(.377,1.241,0,.31,.378,.258,color,.176);
      oval(.513,1.508,0,.237,.525,.187,color,-.451);
      oval(.428,1.661,0,.142,.363,.165,dark,-.524);
      oval(.784,1.954,0,.227,.203,.161,color,-.273);
      oval(.977,1.787,0,.285,.137,.122,color,-.649);
      oval(1.148,1.681,0,.127,.116,.123,fair?ivory:0x593737,-.623);
      oval(1.088,1.619,0,.116,.056,.088,dark,-.178);
      oval(.934,1.949,0,.077,.046,.098,ivory,-.932);
      oval(-.103,1.461,0,.368,.086,.264,trim);
      oval(-.126,1.519,0,.273,.058,.187,wood,-.047);
      oval(-.381,1.56,0,.077,.108,.198,wood,-.387);
      oval(.116,1.556,0,.084,.112,.187,wood,.304);
      for(const a of sides) {
        const e=.106*a;
        limb([.692,2.053,e],[.687,2.279,e*1.32],color,.074,.009);
        limb([.807,1.841,e],[.673,2.11,e],dark,.026,.022);
        oval(.896,1.984,.129*a,.04,.039,.022,ink);
        oval(.908,1.993,.15*a,.011,.012,.006,ivory);
        oval(1.217,1.717,.087*a,.029,.026,.018,ink);
        limb([.774,1.901,.17*a],[1.089,1.688,.124*a],brass,.017,.024);
        limb([1.026,1.677,.121*a],[1.152,1.823,.117*a],dark,.021,.023);
        k.cable([1.037,1.681,.143*a],[.14,1.574,.213*a],.342,.014,dark,'paint',8);
        oval(-.089,1.387,.193*a,.319,.154,.064,trim);
        k.mesh(ring,-.079,1.199,.256*a,.061,.092,.067,brass);
        limb([-.082,1.487,.247*a],[-.078,1.267,.253*a],dark,.016,.016);
        for(const front of [true,false]){
          const u=front?.41:-.483,d=.148*a,step=(front?1:-1)*a;
          const knee=front?[u+.084*step,.611,d]:[u-.096+.043*step,.492,d];
          const fetlock=[u+.206*step,.153,d];
          if(!front){
            const joint=[u+.142,.842,d];
            limb([u,1.221,d],joint,color,.137,.119);
            limb(joint,knee,color,.109,.063);
            oval(u,1.03,d,.187,.288,.113,color,.259);
          }else{
            limb([u,1.244,d],knee,color,.129,.061);
            oval(u+.031,1.034,d,.134,.251,.105,color);
          }
          oval(...knee,.077,.091,.069,color);
          limb(knee,fetlock,color,.057,.042);
          oval(...fetlock,.067,.088,.057,ivory);
          limb(fetlock,[fetlock[0]+.053,.063,d],ivory,.055,.074);
          oval(fetlock[0]+.064,.048,d,.107,.061,.083,ink);
        }
      }
      for(let i=0;i<7;i++)oval(.217+i*.061,1.512+i*.084,.014,.094,.113,.16,dark,.347);
      oval(-.739,1.117,0,.123,.364,.117,dark,-.436);
      oval(-.866,.737,.036,.136,.356,.113,dark,.103);
      oval(-.802,.454,.041,.102,.176,.109,dark,.561);
    },0,0,scale);
  }
  Art.horse=horse;
  function wheel(k,root) {
    const x=-13,y=8.6,z=-28.5,r=6.6,speed=.167;
    for(const a of sides) {
      for(const u of sides) {
        k.beam([x+u*3.533,.278,z+a*1.163],[x,y,z+a*1.147],.337,ink,'alloy');
        k.beam([x+u*3.578,.31,z+a*1.347],[x+.047*u,y,z+a*1.343],.064,peach,'lit');
        k.box(x+3.496*u,.461,z+a*1.163,.767,.428,.76,blue);
      }
      k.pipe([x,y,z+1.136*a],[x,y,z+1.441*a],.834,berry);
      k.mesh(ring,x,y,z+1.448*a,.761,.761,.711,peach,'lit');
      k.print(x,y,z+1.463*a,1.039,1.039,'sunwheel',c=>{
        c.scale(4,1);c.translate(64,64);
        for(let j=0;j<12;j++){
          c.rotate(pi/6);c.fillStyle='#ffdf7b';
          c.beginPath();c.moveTo(-5,34);c.lineTo(0,58);c.lineTo(5,34);c.fill();
        }
        c.beginPath();c.arc(0,0,29,0,tau);c.fill();
      },a<0?pi:0,0,true);
    }
    k.pipe([x,y,z-1.387],[x,y,z+1.387],.381,steel);
    k.spill(x,2.154,z,pink,.867,7.582,6.571,6.482);
    Art.rotor(k,root,x,y,z,0,speed,p=>{
      for(const a of sides){
        for(const [radius,t,color] of [[r,.11,pink],[r-.595,.064,ivory],[r-.916,.038,aqua],[1.177,.061,gold]]) {
          const rim=new T.TorusGeometry(radius,t,6,72);
          p.mesh(rim,0,0,a*.643,1,1,1,color,'lit');rim.dispose();
        }
        for(let i=0;i<36;i++){
          const dir=tau*i/36;
          p.at(0,0,.638*a,0,()=>{
            p.beam([0,r,0],[1.036,r-.73,0],.058,steel);
            p.mesh(orb,0,r,.092*a,.092,.091,.096,i%2?ivory:gold,'lit');
            if(!(i%3)) {
              p.box(0,r*.5,0,.077,r,.086,ivory);
              p.box(0,r*.5,.059*a,.048,r,.027,aqua,'lit');
              p.pipe([0,r,-.637*a],[0,r,.569*a],.091,steel);
            }
          },0,dir);
        }
      }
    });
    // The cabins translate with the hubs. Their own axes stay vertical.
    const p=new Art.SetBuilder(k.name,k.def,k.theme),centres=[];
    for(let i=0;i<12;i++) {
      const from=(p.batches.get('paint')?.p.length||0)/3;
      const col=light[i%4],angle=tau*i/12;
      p.plate(0,-1.026,0,1.244,.581,1.057,col,'paint',.171);
      p.box(0,-1.329,0,1.203,.079,1.033,ink);
      p.box(0,-.732,0,1.283,.063,1.102,ivory);
      p.plate(0,-.164,0,1.333,.158,1.166,col,'paint',.222);
      for(const a of sides){
        p.box(0,-.433,a*.503,1.161,.51,.051,blue);
        p.box(0,-.29,a*.533,1.143,.092,.036,0x85bbce);
        p.box(0,-.974,a*.537,.348,.171,.071,ivory);
        p.box(.578*a,-.431,0,.054,.521,.948,blue);
        for(const s of sides)p.box(.538*a,-.461,.499*s,.058,.649,.061,ink);
      }
      const to=p.batches.get('paint').p.length/3;
      for(let j=from;j<to;j++)centres.push(angle);
    }
    const g=p.batches.get('paint').geometry(),time={value:0};
    g.setAttribute('angle',new T.Float32BufferAttribute(centres,1));
    g.boundingSphere=new T.Sphere(new T.Vector3(0,0,0),r+1.956);
    const cabins=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:{time},vertexColors:true,
      vertexShader:`
        uniform float time;
        attribute float angle;
        varying vec3 tint;
        void main(){
          float a=angle+time;
          vec3 p=position+vec3(-sin(a),cos(a),0.)*6.6;
          tint=color*(.735+.22*normal.y+.149*normal.z);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}`
    }));
    cabins.position.set(x,y,z);cabins.name='Fair / gondolas';root.add(cabins);
    k.movers.push(t=>{time.value=t*speed;});
  }
  function fair(k,root){
    wheel(k,root);
    k.at(-14,0,-22.196,0,()=>{
      k.at(0,0,-2.421,pi,()=>{
        k.box(0,1.51,.021,4.886,2.978,.064,night,'wood');
        k.board(0,2.475,.093,4.43,.586,'PIER   /   FUNFAIR',0,berry,ivory,true);
        for(const a of sides){
          k.box(2.321*a,1.523,.09,.107,3.021,.145,brass);
          k.box(.99*a,1.223,.106,1.691,1.71,.112,wood);
          k.travelPrint(.99*a,1.223,.172,1.577,a===1?7:3);
          k.lamp(.991*a,2.937,.197,1.379,0,warm,.59,1.102);
        }
        k.box(0,3.077,-.12,5.017,.194,.589,aqua);
      });
      k.box(0,.512,.024,4.795,.959,.069,ivory,'wood');
      for(let j=-5;j<=5;j++)k.box(j*.407,.5,.067,.207,.923,.061,red);
      k.board(0,.518,.118,2.97,.548,'RING TOSS',0,ink,gold,true);
      for(let j=0;j<5;j++) {
        const x=-1.7+j*.898;
        k.mesh(ring,x,1.269,-.324,.197,.197,.197,j%2?aqua:pink,'lit',1.249);
      }
      k.box(0,2.951,-2.04,5.262,.053,.659,aqua);
      k.sign(0,2.174,-2.174,4.287,.647,'THREE FOR ONE',berry,ivory);
      for(let j=-5;j<=5;j++){
        k.mesh(orb,j*.446,2.527,-.086,.071,.078,.069,warm,'lit');
        if(j%2===0) k.halo(j*.446,2.487,.018,warm,.869,.48);
      }
    });
    k.at(17.5,0,-27,0,()=>{
      k.cyl(0,.213,0,3.636,.18,red,'paint',24);
      k.cyl(0,.118,0,3.716,.046,brass,'paint',24);
      k.cyl(0,.323,0,3.49,.031,0xd5a36d,'wood',24);
      k.cyl(0,3.377,0,3.966,.338,berry,'paint',32);
      k.cyl(0,3.523,0,4.021,.066,gold,'lit',32);
      for(let j=0;j<24;j++) {
        const panel=new T.CylinderGeometry(.212,4.107,1.904,2,1,true,j*pi/12,pi/12+.004);
        k.mesh(panel,0,4.529,0,1,1,1,j%2?red:ivory);
        panel.dispose();
        k.at(0,0,0,j*pi/12,()=>{
          k.beam([0,5.446,.183],[0,3.535,4.127],.053,brass);
          k.box(0,3.412,3.946,.903,.247,.118,j%2?blue:berry);
          k.mesh(orb,0,3.354,4.029,.089,.091,.085,warm,'lit');
          k.mesh(orb,0,3.159,3.756,.153,.137,.13,gold);
          if(j%3===0)k.halo(0,3.355,4.113,warm,1.65,.771);
        });
      }
      k.cyl(0,5.599,0,.287,.367,brass,'paint',12,.099);
      k.mesh(orb,0,5.876,0,.197,.203,.193,gold,'lit');
      for(const [i,[x,z]] of [[-2.2,-1.2],[2.2,1.2],[1.2,-2.2],[-1.2,2.2]].entries()){
        horse(k,x,.396,z,0,.711,[ivory,0xffca8c,aqua,pink][i],i%2?blue:red,true);
        k.cyl(x,.507,z,.088,.411,brass);
        k.cyl(x,2.572,z,.043,1.533,brass,'paint',9);
        k.lamp(x,3.133,z,1.21,0,warm,.552,pi/2);
      }
      k.spill(0,1.265,0,warm,.95,5.568,4.15,5.66);
      for(let i=0;i<4;i++)k.at(0,0,0,i*pi/2,()=>{
        k.window(0,1.802,.632,1.063,1.647,0,'lit',brass,1);
        k.box(0,2.943,.618,1.222,.487,.064,berry);
      });
    });
    for(let i=0;i<16;i++){
      const x=-5.5+i;
      k.box(x,5.236,-20.818,.923,.827,.104,night);
      k.box(x,5.261,-20.736,.464,.46,.056,i%2?gold:aqua,'lit',0,0,pi/4);
      k.box(x,5.261,-20.701,.286,.278,.029,berry,'paint',0,0,pi/4);
      k.box(x,4.773,-20.736,.991,.082,.081,brass);
    }
    for(const a of sides) {
      k.at(2+5.281*a,1.971,-20.931,0,()=>{
        k.window(0,0,.001,4.146,2.997,0,'night',gold,3);
        for(let j=0;j<5;j++){
          // Open neon frames leave the smoked glass visible through the centre.
          k.at(0,0,.195+.036*j,0,()=>{
            const l=1.16-.211*j;
            for(const b of sides){
              k.box(0,b*l,0,l*2+.057,.053,.027,j%2?pink:aqua,'lit');
              k.box(b*l,0,0,.053,l*2,.027,j%2?pink:aqua,'lit');
            }
          },0,.102*j*a);
        }
        k.spill(0,.037,.314,aqua,.39,2.632,2.361,1.994);
      });
    }
    for(const b of k.def.boxes)if(!b[7]&&b[6]===0xbfe3f0){
      Art.faces(k,b,(len,h)=>{
        k.window(0,h*.5,.004,len-.109,h-.145,0,'street',brass,1);
        for(const a of sides)k.box(a*(len/2-.083),h*.5,.135,.053,h,.048,a>0?pink:aqua,'lit');
      });
    }
  }

  function garden(k,root){
    // A forked whale fluke rising out of the original square pool.
    k.at(11.5,0,-.5,0,()=>{
      k.box(0,.47,0,3.425,.052,3.43,0x39b5ce,'lit');
      k.cyl(0,.606,0,.698,.258,ink,'stone',16,.513);
      k.cyl(0,.714,0,.551,.043,brass,'paint',16);
      k.mesh(orb,0,1.53,0,.446,1.259,.343,blue,'paint',0,0,-.067);
      for(const a of sides){
        k.mesh(orb,.742*a,2.631,0,1.067,.306,.338,blue,'paint',0,.061,.47*a);
        k.mesh(orb,.742*a,2.509,.014,.98,.231,.336,0x63d7d9,'paint',0,.061,.47*a);
        k.mesh(orb,1.533*a,3.082,0,.56,.127,.198,blue,'paint',0,0,.931*a);
        for(let j=0;j<3;j++){
          const u=a*(.917+.088*j),z=(j-1)*1.008;
          const at=t=>[u*(1.54-.947*t),.502+.71*t+Math.sin(pi*t)*(.565+.143*j),z*(1-.816*t)];
          for(let i=0;i<8;i++)k.pipe(at(i/8),at((i+1)/8),.018,0x8edfee,'lit',5);
        }
      }
      for(let i=0;i<4;i++)k.at(0,0,0,i*pi/2,()=>{
        k.box(0,.466,1.807,3.605,.092,.167,ivory,'stone');
        k.box(0,.33,1.911,3.796,.046,.051,aqua,'lit');
        k.spill(0,.35,1.882,aqua,.467,1.99,1.39,1.36);
      });
    });
    Art.rotor(k,root,11.5,.511,-.5,0,.29,p=>{
      for(let i=0;i<18;i++){
        const a=i*tau/18,d=1.19+.237*Math.sin(i*5.14);
        p.mesh(orb,Math.sin(a)*d,Math.cos(a)*d,0,.12,.035,.008,0x98edeb,'lit',0,0,-a);
      }
    },pi/2);
  }
  function beacon(k){
    // Cut just the corners off the original solid square tiers. The passage
    // beside the portal stays open right up to the real lighthouse wall.
    k.at(32,0,27,0,()=>{
      for(let i=0;i<6;i++) {
        const r=2.3-i*.2,y=i*1.9;
        k.plate(0,y+.948,0,2*r,2*r,1.786,i%2?0xc54a48:ivory,'concrete',.141,0,pi/2);
        k.plate(0,y+.069,0,2*r+.052,2*r+.052,.137,steel,'paint',.14,0,pi/2);
        if(i>0)for(let j=0;j<2;j++)k.at(0,0,0,(i%2+2*j)*pi/2,()=>{
          k.window(0,y+.981,r+.006,.584,.946,0,i%3?'lit':'night',ink,1);
          k.box(0,y+.437,r+.092,.829,.097,.283,brass);
        });
      }
      k.at(0,0,-2.307,pi,()=>{
        k.plate(0,1.15,0,1.454,2.31,.17,steel,'alloy');
        k.plate(0,1.12,.087,1.187,2.188,.067,blue);
        k.mesh(ring,0,1.727,.163,.211,.211,.242,brass);
        k.mesh(orb,0,1.727,.166,.202,.202,.033,ink);
        k.vent(0,.415,.149,.577,.247,0,4);
        k.box(.385,.936,.167,.23,.039,.088,brass);
        k.lamp(0,2.532,.127,.733,0,warm,.85);
      });
      k.cyl(0,11.363,0,1.639,.493,ink,'alloy',16,2.232);
      k.cyl(0,11.618,0,2.251,.1,brass,'paint',16);
      k.cyl(0,12.346,0,1.051,1.459,0xffdc8b,'lit',16);
      for(let i=0;i<16;i++)k.at(0,0,0,i*pi/8,()=>{
        k.box(0,12.02,2.121,.052,.839,.052,steel);
        k.box(0,12.414,2.125,.869,.071,.072,ink);
        if(i%2===0)k.box(0,12.379,1.097,.099,1.538,.08,ink);
        if(i%4===0)k.halo(0,12.36,1.15,warm,5.773,1.09);
      });
      k.cyl(0,13.147,0,1.408,.218,ink,'paint',20);
      k.cyl(0,13.726,0,1.482,.974,red,'paint',20,.14);
      k.cyl(0,14.539,0,.055,.953,brass);
      k.mesh(orb,0,15,0,.13,.13,.13,gold,'lit');
    });
  }
  function quay(k){
    beacon(k);
    for(const [x,z] of [[-14,25],[-14,31],[-11,25],[10,25],[13,25],[13,31],[-5,29],[3,29],[-5,32],[3,32]]) {
      k.cyl(x,.899,z,.216,.098,ink,'paint',10);
      for(let i=0;i<3;i++)k.cyl(x,.603+i*.056,z,.202,.046,0xd4b888,'paint',12);
      k.cyl(x,.971,z,.141,.068,warm,'lit',10);
      k.halo(x,1.027,z,warm,.964,.594);
      k.spill(x,.68,z,warm,.657,1.784,1.47,1.784);
    }
    for(const a of sides){
      const x=a<0?-12.5:11.5;
      for(let j=0;j<2;j++) {
        const p=x+1.495*(j?1:-1);
        k.box(p,.103,25.479,.099,.113,6.919,brass);
        k.box(p,.158,25.479,.071,.014,6.913,ivory);
      }
    }
    for(const z of [29,31.983]){
      k.box(-.5,.116,z,20.943,.079,.102,wood);
      k.box(-.5,.159,z,20.938,.025,.054,brass);
    }
    k.at(20.7,0,24.2,pi,()=>{
      k.box(0,1.637,.087,3.344,.983,.044,0x473141);
      k.box(0,1.599,.119,3.227,.807,.051,0x8c5150);
      k.lamp(0,2.097,.145,2.771,0,warm,.753,pi/2);
      for(let i=0;i<7;i++) {
        const x=-1.32+.443*i;
        k.cyl(x,1.298,.192,.094,.391,[red,ivory,gold,0x739449][i%4],'paint',9);
        k.cyl(x,1.527,.192,.079,.071,ivory,'paint',9,.016);
      }
      k.sign(-.411,1.788,.159,1.771,.398,'FISH   /   LIME',ink,ivory);
      k.plate(3.19,1.844,-1.147,1.034,1.157,2.341,berry,'alloy');
      k.window(3.18,1.974,.036,.729,.599,0,'night',ink,1);
      k.window(3.721,1.976,-1.191,1.967,.621,pi/2,'night',ink,2);
      k.box(3.766,.533,-1.19,.147,.244,2.455,steel);
      for(const a of sides) {
        k.box(3.756,1.133,-1.173+.856*a,.098,.258,.247,warm,'lit');
        for(const x of [-1.914,1.9]){
          k.pipe([x,.382,-1.211+a*.969],[x,.382,-1.211+a*1.273],.383,ink,'paint',16);
          k.pipe([x,.382,-1.211+a*1.269],[x,.382,-1.211+a*1.294],.223,ivory,'paint',14);
          k.pipe([x,.382,-1.211+a*1.294],[x,.382,-1.211+a*1.32],.127,steel,'paint',10);
        }
        k.box(2.645*a,1.615,.02,.065,1.952,.059,red);
      }
      k.box(0,2.72,-1.201,5.485,.116,2.468,ivory);
      k.vent(-2.731,1.703,-1.162,1.471,.977,-pi/2,9);
    });
  }
  function beachStage(k){
    for(let j=0;j<5;j++)Art.surfboard(k,-30.55,.115,-9.95+j,[pink,gold,aqua,ivory,0x7658c2][j],pi/2);
    k.at(-30.823,0,-8.061,pi/2,()=>{
      for(const s of sides){
        k.box(2.442*s,1.563,-.069,.138,3.132,.163,wood,'wood');
        k.box(2.442*s,2.97,-.069,.181,.096,.19,gold);
      }
      k.board(0,2.766,-.069,4.716,.688,'SUNSET   SURF',0,blue,ivory,true);
      k.lamp(0,3.163,.129,2.811,0,warm,.67,1.378);
    });
    k.at(-31.39,0,10,pi/2,()=>{
      k.plate(0,1.971,.051,5.2,1.919,.077,ink);
      k.truss(0,3.839,.332,5.717,.346,.278,steel,15);
      k.sign(0,3.192,.184,4.417,.457,'SUNDOWN    LIVE',ink,peach);
      for(let j=-15;j<=15;j++){
        const y=.277+1.366*(.5+.5*Math.sin(j*1.04+.032*j*j));
        k.box(j*.156,1.202+y*.5,.123,.101,y,.026,light[Math.floor(Math.abs(j)*.24)],'lit');
        k.box(j*.156,1.256+y,.133,.101,.039,.023,ivory,'lit');
      }
      for(let j=0;j<7;j++){
        const x=(j-3)*.835,c=light[j%4];
        k.pipe([x,3.815,.433],[x,3.619,.866],.166,ink);
        k.pipe([x,3.619,.855],[x,3.594,.905],.139,c,'lit');
        k.halo(x,3.553,.938,c,1.342,.64);
        k.spill(x,2.031,1.087,c,.627,1.82,2.45,2.171);
      }
      for(const a of sides) {
        k.box(2.103*a,1.796,2.243,.828,1.798,.883,ink,'alloy');
        for(let i=0;i<2;i++){
          k.mesh(ring,2.103*a,1.351+.85*i,2.704,.347,.347,.379,i?pink:aqua);
          k.pipe([2.103*a,1.351+.85*i,2.695],[2.103*a,1.351+.85*i,2.798],.301,steel,'paint',18,.117);
          k.mesh(orb,2.103*a,1.351+.85*i,2.781,.104,.104,.064,ink);
        }
        k.cyl(.5*a,1.759,2.39,.237,.041,ink,'paint',16);
        k.cyl(.5*a,1.784,2.39,.082,.018,pink);
        k.box(a*.949,1.394,2.817,.038,.478,.054,pink,'lit');
      }
      k.box(0,.852,2.998,5.282,.078,.081,aqua,'lit');
      k.board(0,.469,3.022,3.41,.478,'WAVE   /   94.7',0,night,pink,true);
    });
    k.at(-27,0,19,0,()=>{
      k.cyl(0,.029,0,.912,.048,0x51372f,'paint',12);
      for(let j=0;j<8;j++){
        const a=j*pi/4;
        k.pipe([.827*Math.sin(a),.111,.827*Math.cos(a)],[-.195*Math.sin(a),.641,-.195*Math.cos(a)],.083,0x61351e,'wood',7);
        k.mesh(orb,.31*Math.sin(a),.141,.31*Math.cos(a),.226,.121,.131,j%2?red:gold,'lit');
      }
      k.halo(0,.247,0,0xff7828,1.731,.847);
      k.spill(0,.414,0,0xfa5e19,1.32,2.537,2.68,2.537);
    });
  }
  function stores(k){
    // Keep every seat, rack and wheel on its original footprint.
    k.at(31.85,0,-11.75,-pi/2,()=>{
      k.box(0,.739,.372,5.401,.717,.048,wood,'wood');
      for(let j=0;j<32;j++)k.cyl((j-15.5)*.17,.69,.416,.072,.934,j%3?0xbf864e:0x9f6139,'paint',6);
      k.box(0,1.255,.568,5.75,.131,.043,brass);
      k.box(0,1.173,.544,5.658,.037,.046,warm,'lit');
      k.box(0,2.976,0,5.659,.213,.823,wood,'wood');
      k.board(0,2.981,.414,4.7,.442,'GUAVA   /   MANGO   /   LIME',0,ink,ivory,true);
      for(let j=0;j<4;j++){
        const x=-1.9+j*1.4,c=[pink,aqua,gold,0x9ace67][j];
        k.cyl(x,.231,1.202,.299,.189,ink,'paint',12,.127);
        k.cyl(x,.546,1.202,.077,.512,brass,'paint',10);
        k.mesh(ring,x,.396,1.202,.214,.214,.237,brass,'paint',pi/2);
        k.cyl(x,.829,1.202,.322,.154,c,'paint',14);
        k.cyl(x,.754,1.202,.336,.057,brass,'paint',14);
        k.cyl(-2.176+1.3*j,1.474,.066,.087,.351,c,'paint',10,.139);
        k.cyl(-2.176+1.3*j,1.652,.066,.142,.029,ivory,'paint',10);
        k.pipe([-2.174+1.3*j,1.636,.061],[-2.101+1.3*j,1.882,.093],.015,c);
        k.cyl(x,3.487,0,.017,1.012,ink);
        k.cyl(x,2.661,0,.241,.329,brass,'wood',10,.089);
        k.mesh(orb,x,2.494,0,.12,.1,.12,warm,'lit');
        k.spill(x,2.056,.342,warm,.703,1.97,2.8,1.821);
        k.halo(x,2.373,0,warm,1.423,.414);
      }
    });
    for(const [n,[x,z]] of [[27.5,4.6],[31,4.6],[29.5,-1.9]].entries()){
      k.at(x,0,z,n===2?0:pi,()=>{
        k.box(0,.994,0,2.473,.126,.821,brass);
        k.box(0,1.035,0,2.314,.062,.758,ink);
        for(let i=0;i<5;i++){
          const u=(i-2)*.446;
          for(let j=0;j<4;j++){
            k.box(u,1.197+.039*j,.25-.16*j,.427,.426,.051,light[(i+n+j)%4],'paint',-.172);
          }
          k.at(u,1.223,.287,0,()=>k.travelPrint(0,0,0,.38,(n*4+i)%9),-.172);
        }
        k.board(0,.709,.425,1.976,.269,['NEW   RELEASES','45 RPM','RARE   CUTS'][n],0,night,aqua,true);
        k.box(0,.272,.436,2.289,.041,.026,pink,'lit');
      });
    }
    for(let j=0;j<5;j++){
      const x=26.42+2.287*j;
      k.box(x,4.05,1.5,.043,.048,8.155,j%2?pink:aqua,'lit');
      k.spill(x,2.892,1.5,j%2?pink:aqua,.554,3.326,3.259,4.651);
    }
    for(const [x,z,color] of [[28,10.8,pink],[30,10.8,gold],[32,10.8,aqua],[28,16.4,ivory]])k.at(x,.129,z,0,()=>{
      for(const u of [-.65,.5]) {
        k.mesh(ring,0,.196,u,.174,.174,.681,ink,'paint',0,pi/2);
        k.pipe([-.082,.196,u],[.082,.196,u],.137,steel,'paint',14);
        k.pipe([-.093,.196,u],[.093,.196,u],.071,brass,'paint',10);
        k.mesh(orb,0,.386,u,.129,.047,.239,color);
      }
      k.plate(0,.233,-.095,.308,.145,1.278,color);
      k.mesh(orb,0,.448,.239,.197,.249,.433,color);
      k.mesh(orb,0,.733,.22,.183,.064,.381,ink);
      k.pipe([0,.204,-.65],[0,1.106,-.526],.066,steel);
      k.mesh(orb,0,.641,-.555,.174,.284,.095,color);
      k.pipe([-.354,1.106,-.536],[.354,1.106,-.536],.039,ink);
      k.mesh(orb,0,1.056,-.593,.139,.126,.122,color);
      k.mesh(orb,0,1.056,-.698,.09,.087,.044,ivory,'lit');
      for(const a of sides) {
        k.pipe([.13*a,1.126,-.545],[.193*a,1.317,-.608],.012,brass);
        k.mesh(orb,.192*a,1.333,-.611,.067,.056,.029,steel);
      }
    });
    for(const a of sides)k.at(24.998,0,13.5+3.15*a,-pi/2,()=>{
      k.plate(0,1.794,.084,1.856,2.092,.094,ink);
      k.travelPrint(0,1.846,.151,1.71,a===1?1:10);
      k.lamp(0,2.943,.207,1.46,0,warm,.45,1.267);
    });
    k.board(30,3.084,9.428,4.521,.413,'HIRE   /   REPAIRS',0,ink,gold,true);
  }
  function coast(k,root) {
    Art.sea(k,root,-.503,0x273655,0x487a91,[0,1,-22],[-36,380,21.912,380]);
    Art.sea(k,root,.023,0x36395c,0x62799a,[-1,0,-34.492],[-380,-33.146,-381,380]);
    Art.gulls(k,root,-43,8.2,-4,21,8);
    k.backdrop(()=>{
      for(let j=0;j<9;j++){
        const x=-26.51+8.217*j,h=6.21+9.75*k.r();
        k.box(x,h*.5-.03,-43.217,8.123,h,10.32,[0xc18986,0xf3cea6,0xc98975,0x889bad][j%4],'concrete');
        for(let i=0;i<(h-2.3)/3.06;i++){
          k.box(x,3.081*i+.311,-38.04,8.112,.143,1.15,ivory);
          k.window(x,3.081*i+1.744,-38.019,6.246,1.65,0,j%3===i%3?'night':'lit',ink,5);
        }
        k.box(x,h+.169,-43.163,8.37,.439,10.721,steel);
        if(j%2)k.box(x-1,h+1.171,-43.82,4.194,1.69,3.756,night,'works');
        Art.palm(k,x+.452,0,-35.416,.772+k.r()*.733);
      }
      for(let j=0;j<11;j++){
        const z=j*6.41-32.929;
        Art.palm(k,41.14+k.r()*3.33,0,z,.867+k.r()*.993);
        Art.rock(k,49.54,0,z,8.6,4.876+k.r()*6.81,7.918,0x85616a);
        Art.bush(k,41.033,0,z+1.661,1.977);
      }
      for(let j=0;j<13;j++){
        const x=39.617-j*2.207,z=36.311+j*3.636;
        Art.rock(k,x,-.457,z,5.63,1.509+3.352*k.r(),5.711,0x765967);
        if(j<5)Art.palm(k,x,1.65,z,1.071);
      }
      for(let j=0;j<9;j++){
        Art.buoy(k,-41.68+.72*Math.sin(j),.056,7.489*j-29.711,j%2?ivory:red,.479);
      }
      Art.sailboat(k,-54.3,.014,-2.8,-.632,1.362,berry);
      Art.sailboat(k,-89,.013,16.7,-1.42,1.957,aqua);
      Art.tug(k,-12.7,-.47,76,.37,.672,night);
      Art.sailboat(k,-3,-.49,55,.72,1.383,ivory);
    });
  }
  Art.worlds.gwredux={
    streets:true,sky:['pacific',0x5e5898,0x855c7d,.258,2,1.335,.393,1,'inland',-.033],
    light:{hemi:[0xf2c9f7,0x726482,.744],sun:[0xffb879,.694,[-32,12,11]],fog:[0xc68f9b,34,125]},
    build(k,w,root){
      Art.streets(k);coast(k,root);aquarium(k,root);garden(k,root);
      fair(k,root);quay(k);beachStage(k);stores(k);
    }
  };
})();
