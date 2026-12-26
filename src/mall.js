// Cloverleaf's three storeys are laid out by maps2. Keep the tenant and
// door information while the grid is built, before any prop placement.
(function(){
  'use strict';
  const {LM,THREE:T}=window,{Art}=LM,{css}=Art;
  const stores=new WeakMap(),pi=Math.PI,sides=[-1,1];
  const ink=0x1c2937,iron=0x3e505c,ivory=0xeee4d1,cream=0xffedba,oak=0x9b6644;
  const brass=0xca955b,teal=0x217c77,melon=0xdc714d,light=0xffdd99,night=0x293650;
  const shops={
    grocery:['ORCHARD','Market',0x28584b,0xbbdb74],
    electronics:['MODULO','Electronics',0x162944,0x67d3ed],
    toys:['KITE CLUB','Games & toys',0xbe5539,0xffd059],
    dept:['ROWAN & CO.','Department store',0x314543,0xffda99],
    clothes:['S U N D A Y','Apparel',0x87405b,0xffbea1],
    books:['PAGE TURN','Books & print',0x543425,0xf6c58a],
    pharmacy:['FERN','Pharmacy',0x177367,0xa1f4d3],
    cafe:['CAFÉ LUNA','Coffee & cake',0x65342f,0xffba68],
    sports:['OVERDRIVE','Sports',0x163d57,0x94e655],
    furniture:['LINDEN','Home & living',0x89573f,0xffe894],
    music:['TURNTABLE','Records',0x4c2859,0xec9deb],
    garden:['BLOOM','Garden',0x476348,0xc5f5aa],
    arcade:['TOKEN TOWN','Arcade',0x261442,0xfa61bb],
    bank:['CLOVER BANK','Banking',0x2c415a,0xf5c387],
    storage:['DELIVERIES','Staff only',0x465363,0xf6ae56],
    cinema:['AURORA','Cinema',0x7b203a,0xffc46a]
  };
  Art.recordShop=(boxes,type,x1,x2,s,y)=>{
    if(!stores.has(boxes)) stores.set(boxes,[]);
    stores.get(boxes).push({type,x1,x2,s,y});
  };
  Art.surfaces.push((name,def,b)=>{
    if(name!=='mall')return;
    const [x,y,z,w,h,d,c,f]=b;
    if(f===1 && ((w===3.6 && h===.7) || (z>22 && w<=12 && y>13) || (c===0x8fc3e0)))return null;
    if(f===1&&y===0.02&&w===12&&d===3)return [0x59575a,'concrete'];
    if(!f && c===0xaeb8c2 && h===1)return [0x276667,'alloy'];
    if(h===.3 && w>4 && c!==0xcfc8ba) return [0xc5bbad,'tile'];
    if(c===0xe6dfd1)return [0xddd4bc,'tile'];
    if(c===0x8a949e && !f)return [0x8a989e,'deck'];
  });
  function clover(c){
    c.scale(4,1);c.translate(64,64);
    for(let i=0;i<4;i++){
      c.rotate(pi/2);
      c.fillStyle=i%2?'#e0af67':'#f7e7bc';
      c.beginPath();c.moveTo(4,4);c.bezierCurveTo(7,50,39,73,48,40);
      c.bezierCurveTo(73,20,45,1,4,4);c.fill();
      c.strokeStyle='#704934';c.lineWidth=1.6;c.beginPath();c.moveTo(11,10);c.lineTo(39,37);c.stroke();
    }
  }
  // A few stock displays can fill hundreds of metres of shelves. Bake the
  // small packaging into the same atlas as the fascia, then add real shelf
  // edges, dividers, handles, labels and sample fittings in front of it.
  function stock(c,type,v) {
    const r=LM.rng(422+v*917+type.length),[, ,base,accent]=shops[type];
    const palette=[0xb44d38,0xe2a053,0x38686a,0x537395,0x7a3d3b,0xe5d0a3,0x8aaa82,accent];
    const g=c.createLinearGradient(0,0,0,128);
    g.addColorStop(0,'#0b111e');g.addColorStop(1,css(base));
    c.fillStyle=g;c.fillRect(0,0,512,128);
    const digital=['electronics','arcade','music','bank','cinema'].includes(type);
    const n=digital?5:type==='books'?30:type==='clothes'?11:14;
    for(let j=0;j<n;j++) {
      const w=512/n,x=(j+.5)*w,h=56+r()*53,col=palette[r()*palette.length|0];
      c.save(); c.translate(x,121);
      if(digital) {
        c.fillStyle='#131925';c.fillRect(-44,-102,88,93);
        c.fillStyle=css(col);c.fillRect(-40,-98,80,82);
        if(type==='music'){
          c.fillStyle='#161728';c.beginPath();c.arc(0,-57,33,0,pi*2);c.fill();
          c.fillStyle=css(accent);c.beginPath();c.arc(0,-57,11,0,pi*2);c.fill();
        }else{
          c.fillStyle='#19233c';c.fillRect(-37,-94,74,74);
          for(let i=0;i<7;i++){
            c.fillStyle=css(i%2?col:accent);c.fillRect(-32,-83+i*8,12+46*r(),4);
          }
        }
        c.fillStyle='#bcd5dd';c.fillRect(-23,-7,46,5);
      }else if(type==='clothes'||type==='sports'){
        c.translate(0,-79);
        c.strokeStyle='#171d2b';c.lineWidth=3;c.beginPath();c.moveTo(0,-30);c.lineTo(0,11);c.stroke();
        c.fillStyle=css(col);
        c.beginPath();c.moveTo(-24,17);c.lineTo(-27,39);c.lineTo(-18,45);c.lineTo(-17,77);
        c.lineTo(17,77);c.lineTo(18,42);c.lineTo(24,47);c.lineTo(27,15);c.lineTo(8,4);c.lineTo(-7,4);
        c.closePath();c.fill();c.stroke();
        c.fillStyle='#f0dfbd';c.fillRect(-8,6,17,5);c.fillRect(2,24,9,6);
      }else{
        c.rotate((r()-.5)*.038);
        c.fillStyle='#1b141d';c.fillRect(-.5*w,-h-4,w,h+5);
        c.fillStyle=css(col);c.fillRect(-.44*w,-h,w*.91,h);
        c.fillStyle='rgba(242,232,213,.3)';c.fillRect(-.43*w,-h,w*.14,h);
        c.fillStyle='#f0dfbd';c.fillRect(-.39*w,-h+7,.74*w,4);c.fillRect(-.39*w,-9,w*.74,3);
        if(type==='books')for(let l=0;l<4;l++)c.fillRect(-4,-h+17+l*5,9,2);
        else {
          c.fillStyle=css(base);c.fillRect(-.34*w,-h*.727,.68*w,h*.414);
          c.fillStyle=css(accent);c.beginPath();c.arc(0,-h*.53,w*.203,0,pi*2);c.fill();
        }
      }
      c.restore();
    }
    c.fillStyle='#131820';c.fillRect(0,120,512,8);
  }
  function shelf(k,x,y,z,w,h,type,variant,rows=3,ry=0){
    const [, ,base]=shops[type],n=Math.max(1,Math.round(w/3.74));
    k.at(x,y,z,ry,()=>{
      k.box(0,h*.5,.018,w,h,.047,base);
      for(let j=0;j<rows;j++) {
        const rh=h/rows;
        for(let i=0;i<n;i++) {
          const v=(i+j+variant)%2;
          k.print(w*((i+.5)/n-.5),rh*(j+.52),.047,w/n-.056,rh-.056,
            'shelf/'+type+v,c=>stock(c,type,v));
        }
        k.box(0,rh*j+.032,.083,w,.055,.176,oak);
        k.box(0,rh*j+.047,.169,w-.022,.023,.021,brass);
        for(let i=0;i<n;i++)k.box(w*((i+.496)/n-.5),rh*j+.043,.179,.186,.046,.019,ivory);
      }
      for(let i=0;i<=n;i++) k.box((i/n-.5)*(w-.056),h*.5,.106,.053,h,.148,iron);
    });
  }
  // A primary and supporting product in each pair of backlit cases.
  const companions={grocery:'garden',electronics:'music',toys:'arcade',dept:'clothes',clothes:'dept',
    books:'cafe',pharmacy:'garden',cafe:'books',sports:'electronics',furniture:'garden',music:'electronics',
    garden:'grocery',arcade:'toys',bank:'dept',storage:'storage',cinema:'arcade'};
  const posterIds=Object.keys(shops);
  function poster(k,x,y,z,side,type){
    const i=posterIds.indexOf(type),u=i%4,v=3-Math.floor(i/4);
    k.illustration(x,y,z,side,side,'shops',[u*.25+.008,v*.25+.008,.234,.234]);
  }
  function boutique(k,{type,x1,x2,s,y}){
    if(!shops[type])return;
    const [title,tag,col,accent]=shops[type],cx=(x1+x2)/2,width=x2-x1;
    const opening=width>12?8:4.4,angle=s<0?0:pi;
    const sideWidth=(width-opening)/2;
    const isNight=type==='cinema'||type==='arcade';
    k.at(cx,y,6*s,angle,()=>{
      const sw=Math.min(6.662,width-.68);
      k.box(0,3.591,.023,width-.032,1.165,.094,col,'alloy');
      k.box(0,4.137,.098,width-.015,.089,.148,brass);
      k.box(0,3.034,.15,width-.034,.064,.286,iron);
      k.box(0,3.028,.297,width-.058,.043,.024,accent,'lit');
      if(isNight) Art.marquee(k,0,3.58,.13,0,title,accent,sw-.12,.712);
      else {
        k.print(0,3.578,.115,sw,.961,'brand/'+type,c=>{
          c.textBaseline='middle';c.textAlign='center';
          c.fillStyle=css(accent);
          c.font=type==='books'||type==='cafe'?'italic bold 91px Georgia':'900 85px Arial';
          c.fillText(title,253,51,488);
          c.font='bold 21px Arial';c.fillStyle='#f4e8d9';c.fillText(tag.toUpperCase().split('').join(' '),256,105,366);
        },0,0,true);
      }
      k.jamb(0,.022,-.099,opening,2.958,.191,0,iron,brass);
      for(const a of sides) {
        const offset=a*(width+opening)/4;
        k.box(offset,1.514,.031,sideWidth-.124,2.995,.076,col,'wood');
        k.box(offset,.213,.093,sideWidth-.127,.353,.143,iron);
        k.box(offset,2.803,.105,sideWidth-.17,.083,.172,brass);
        k.box(offset,1.532,.109,sideWidth-.33,2.115,.083,ink);
        const displayWidth=sideWidth-.431;
        const frame=Math.min(1.93,displayWidth);
        const artType=a===1?type:companions[type];
        poster(k,offset,1.55,.167,frame,artType);
        if(displayWidth>2.075) {
          for(const e of sides) k.box(offset+e*(frame+displayWidth)*.25,1.547,.158,(displayWidth-frame)*.495,1.97,.021,col);
        }
        k.lamp(offset,2.677,.171,displayWidth*.673,0,accent,.263,.357);
        for(const t of sides) k.box(offset+displayWidth*.499*t,1.576,.161,.043,2.223,.045,brass);
        if(type==='clothes'||type==='cafe'||type==='toys'||type==='grocery') {
          for(let j=0;j<6;j++){
            k.box(offset+((j+.5)/6-.5)*displayWidth,2.832,.337,displayWidth/6-.003,.063,.647,j%2?accent:ivory,'paint',.28);
          }
        }
      }
      k.spill(0,.417,1.459,accent,.45,opening*.727,2.793,3.118);
      k.spill(0,3.124,-.734,accent,.38,opening*.749,2.086,3.037);
      if(type==='cinema'){
        k.picture(0,2.12,-15.612,13.981,2.828,'orbit',0,.42);
        k.box(0,.553,-15.588,14.12,.193,.163,ink);
        for(const a of sides) {
          for(let i=0;i<5;i++)k.cyl(a*(7.077+.172*i),2.084,-15.373,.158,4.087,i%2?0x671c38:0xa33740,'paint',7);
          for(let j=0;j<4;j++) k.lantern(a*7.863,2.478,-2.488-j*3.291,-a*pi/2,0xe78c64,brass);
        }
        for(const a of sides) k.at(7.89*a,0,-8.057,-a*pi/2,()=>{
          k.dado(0,.028,0,15.431,0,0x401b2d,brass,.839);
          for(let j=-3;j<=3;j++){
            const u=2.207*j;
            k.box(u,2.527,.009,2.124,3.296,.039,0x631e34,'carpet');
            k.box(u+1.084,2.531,.051,.079,3.327,.098,brass);
            k.box(u,3.493,.052,.731,.951,.103,ink);
            k.vent(u,3.531,.118,.651,.807,0,12);
          }
          k.box(0,.084,.042,15.416,.032,.047,0xff9862,'lit');
          for(let j=0;j<4;j++)k.box(0,4.123,1.232+j*1.904,15.481,.146,.518,0x502137);
        });
        for(let j=-3;j<=3;j++){
          k.box(j*2.19,4.179,-7.97,2.16,.065,15.482,0x341b32,'carpet');
          if(j) k.box(j*2.193,4.037,-7.97,.028,.022,15.258,0xffad7e,'lit');
        }
        k.spill(0,2.264,-14.71,0x76c4ed,.926,7.492,3.248,5.943);
        return;
      }
      // All displays follow the actual case extents. No freestanding item
      // competes with a movable prop or changes the apparent doorway.
      shelf(k,0,.07,-15.086,width-1.4,1.901,type,s+3);
      k.box(0,2.21,-15.142,width-1.237,.242,.238,col);
      k.sign(0,2.24,-15.003,Math.min(5.731,width-2),.174,title,null,ivory);
      for(const dx of width>12?[-6,-2.2,2.2,6]:[-2.3,2.3]){
        for(const a of sides) {
          k.box(dx,1.018,-9+.5*a,2.4,.012,.038,brass);
          k.box(dx+a*1.209,.51,-9,.045,.982,1.032,col);
          k.box(dx+a*1.235,.472,-9,.014,.624,.765,iron);
          k.box(dx,.329,-9+.511*a,2.381,.527,.046,col);
          k.box(dx,.117,-9+.537*a,2.389,.096,.049,iron);
          k.box(dx,.91,-9+.524*a,2.413,.037,.064,accent);
          k.sign(dx,.653,-9+.54*a,1.868,.347,title,col,cream,a<0?pi:0,false);
        }
        k.spill(dx,1.688,-9,accent,.237,2.7,2.151,3.11);
      }
      for(const a of sides)k.at((width/2-.111)*a,0,-7.992,-a*pi/2,()=>{
        k.dado(0,.03,0,15.514,0,col,brass,.764);
        for(const i of [-1,0,1]) {
          const u=i*4.65;
          k.box(u,2.182,.024,4.539,2.429,.048,col,'wood');
          if(i===a || type==='arcade') {
            k.box(u,2.154,.056,2.282,2.296,.063,ink);
            poster(k,u,2.173,.094,2.147,i>0?companions[type]:type);
            for(const t of sides)k.box(u+1.16*t,2.137,.052,.037,2.292,.047,accent,'lit');
          }else{
            const rows=type==='books'?4:2;
            for(let j=0;j<rows;j++){
              const v=(i+j+3)%2;
              k.print(u,1.073+(j+.5)*2.19/rows,.059,4.279,2.196/rows-.029,
                'shelf/'+type+v,c=>stock(c,type,v));
              k.box(u,1.057+j*2.19/rows,.071,4.333,.04,.097,brass);
            }
          }
          k.box(u+2.263,2.142,.046,.048,2.58,.15,iron);
          k.box(u,3.32,.095,3.689,.046,.138,accent,'lit');
          k.spill(u,2.76,.272,accent,.342,2.616,2.31,2.1);
        }
      });
      // The counter is on the eastern side, independent of the shop front.
      const tx=-s*(width*.5-2.3);
      k.box(tx,.61,-2.783,1.687,.684,.061,col);
      k.sign(tx,.633,-2.74,1.312,.273,'CHECKOUT',null,ivory);
      k.box(tx,1.153,-3.234,.084,.243,.071,iron);
      k.console(tx,1.396,-3.214,.652,.317,'TILL',0,accent);
      for(const a of sides){
        k.box(a*(width/2-.164),3.744,-7.898,.081,.187,15.062,col);
        k.box(a*(width/2-.166),.131,-7.898,.077,.238,15.063,iron);
        k.box(a*(width/2-.229),3.643,-7.898,.049,.034,15.062,accent,'lit');
      }
      if(isNight) {
        k.box(0,4.174,-7.936,width-.219,.057,15.489,0x2c1b47,'paint');
        for(let j=-2;j<=2;j++)
          k.box(j*width*.184,4.099,-7.934,.046,.041,15.323,j%2?0x91c4fc:0xf757ad,'lit');
      }else{
        k.box(0,3.053,-15.616,width-1.274,1.035,.128,col,'wood');
        k.sign(0,3.079,-15.537,Math.min(6.531,width-2),.779,tag.toUpperCase(),null,accent);
        k.box(0,3.72,-15.428,width-1.117,.122,.492,iron);
        k.box(0,3.643,-15.25,width-1.282,.037,.052,light,'lit');
      }
      if(type==='garden') for(let j=-2;j<=2;j++) k.plant(j*1.12,2.05,-15.352,.928,0xbb6b43);
    });
  }

  // A low spill basin under the bridge. Jet trajectories and impact ripples
  // share their end coordinates. Only the drops and the water clock move.
  function fountain(k,root){
    const water=0x71c6cc;
    for(let i=0;i<4;i++)k.at(0,0,0,i*pi/2,()=>{
      const w=i%2?4:8,d=i%2?4:2;
      k.box(0,.25,d,w,.323,.054,teal,'alloy');
      k.box(0,.073,d,w,.083,.117,ink);
      k.box(0,.462,d-.129,w+.069,.139,.35,ivory,'stone');
      for(const h of [.143,.378]) k.box(0,h,d+.028,w,.029,.033,brass);
      for(let j=1;j<w;j++) k.box(j-w/2,.262,d+.033,.136,.136,.037,brass,'paint',0,0,pi/4);
      k.box(0,1.381,.415,.776,1.682,.041,teal,'alloy');
      k.print(0,1.47,.443,.576,.576,'clover',clover,0,0,true);
      k.box(.394,1.38,.389,.094,1.691,.1,brass);
      k.box(0,2.277,1,1.96,.153,.052,teal);
      k.box(0,2.414,1,2.034,.074,.066,brass);
      k.lamp(0,2.18,.733,.653,0,water,.258,pi/2);
    });
    k.cyl(0,2.453,0,.958,.024,water,'lit',32);
    k.cyl(0,2.58,0,.412,.255,brass,'alloy',24,.287);
    k.cyl(0,2.718,0,.349,.078,teal,'paint',24);
    for(let j=0;j<8;j++) k.blade(0,2.773,0,.332,.564,j*pi/4,1.077,j%2?brass:cream);
    k.print(0,.524,0,7.376,3.376,'mosaic',c=>{
      const r=LM.rng(84);
      for(let j=0;j<21;j++) for(let i=0;i<44;i++){
        c.fillStyle=['#38869b','#297587','#2c909c','#3ba19f','#50b2b1'][r()*5|0];
        c.fillRect(i*12,j*6.25,11.57,5.94);
      }
      for(let i=0;i<144;i++){
        c.fillStyle='rgba(218,249,234,.45)';
        c.fillRect(r()*512,r()*128,r()*15+1,r()*1.2+.34);
      }
    },0,-pi/2,true);
    const arcs=[],start=[],end=[],phase=[];
    for(const s of sides) for(let i=-2;i<=2;i++){
      const a=[s*.961,2.369,i*.339],b=[s*(3.132-.212*Math.abs(i)),.536,i*.561];
      arcs.push([a,b,.19+.053*(2-Math.abs(i))]);
      k.pipe([s*.899,a[1],a[2]],a,.067,brass);
      k.print(b[0],b[1],b[2],.974,.801,'ripples',c=>{
        c.scale(4,1); c.lineWidth=2.1;
        for(let n=0;n<5;n++){
          c.strokeStyle='rgba(214,253,249,'+(.75-.108*n)+')';
          c.beginPath();c.arc(64,64,6+10*n,n,5.732+n);c.stroke();
        }
      },0,-pi/2,'pool');
      k.spill(...b,water,.557,1.96,1.38,1.219);
    }
    for(let i=0;i<7;i++){
      const a=2*pi*i/7;
      arcs.push([[0,2.797,0],[.273*Math.sin(a),2.475,.273*Math.cos(a)],i?.529:.817]);
    }
    for(const [p,q,h] of arcs){
      const n=k.high?61:38;
      for(let j=0;j<n;j++) {
        start.push(...p);end.push(...q);
        phase.push(j/n,h,k.r());
      }
    }
    const geometry=new T.BufferGeometry(),time={value:0},height={value:540};
    for(const [key,data] of [['position',start],['landing',end],['seed',phase]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(data,3));
    geometry.boundingSphere=new T.Sphere(new T.Vector3(0,1.82,0),4.5);
    const points=new T.Points(geometry,new T.ShaderMaterial({
      uniforms:{time,height},transparent:true,depthWrite:false,
      vertexShader:`
        attribute vec3 landing,seed;
        uniform float time,height;
        varying float luma;
        void main(){
          float t=fract(seed.x+time*1.158);
          vec3 p=mix(position,landing,t);
          p.y+=4.*seed.y*t*(1.-t);
          p.xz+=vec2(sin(seed.z*78.),cos(seed.z*61.))*(.009+.074*t*t);
          vec4 v=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*v;
          gl_PointSize=clamp(height*projectionMatrix[1][1]*(.016+seed.z*.013+.009*t)/max(.2,-v.z),1.,29.);
          luma=seed.z;
        }`,
      fragmentShader:`
        varying float luma;
        void main(){
          float a=length(gl_PointCoord-.5);
          gl_FragColor=vec4(mix(vec3(.28,.77,.93),vec3(.94,1.,1.),luma),.82*(1.-smoothstep(.19,.5,a)));
        }`
    }));
    points.onBeforeRender=r=>{height.value=r.domElement.height;};
    root.add(points);
    k.movers.push(t=>{time.value=t;});
  }

  function balustrade(k,[x,y,z,w,,d]){
    const len=Math.max(w,d),n=Math.ceil(len/1.772);
    k.at(x,y,z,d>w?pi/2:0,()=>{
      k.box(0,.997,0,len+.045,.07,.155,brass);
      k.box(0,.038,0,len+.017,.092,.151,ink);
      k.box(0,-.144,0,len,.284,.166,iron);
      k.box(0,-.221,0,len,.046,.178,light,'lit');
      for(let j=0;j<n;j++){
        const mid=(j+.5-n/2)*len/n;
        k.box(mid,.871,0,len/n-.108,.032,.124,ivory);
        k.box(mid,.162,0,len/n-.108,.021,.124,brass);
        k.box(mid,.525,0,.372,.372,.119,brass,'paint',0,0,pi/4);
        k.box(mid,.525,0,.311,.311,.126,teal,'paint',0,0,pi/4);
        k.box(mid,.525,0,.108,.108,.129,ivory,'paint',0,0,pi/4);
      }
      for(let i=0;i<=n;i++) k.box((i/n-.5)*(len-.079),.48,0,.069,1.019,.148,oak);
    });
  }
  function gallery(k) {
    for(const b of k.def.boxes){
      const [x,y,z,w,h,d,c]=b;
      if(c===0xaeb8c2 && h===1)balustrade(k,b);
      if(c===0x8a949e && w===.38) {
        k.box(x-Math.sign(x)*.168,y+h-.016,z,.062,.041,1.786,brass);
        k.box(x-Math.sign(x)*.191,y+h-.078,z,.018,.042,1.581,light,'lit');
        for(const a of sides) k.box(x,y+h-.144,z+.9*a,.378,.281,.054,teal);
      }
      if(c===0x8a949e && w===.38 && h===4.5) {
        k.at(x+Math.sign(x)*.19,y,z,Math.sign(x)*pi/2,()=>{
          k.box(0,2.193,.019,1.764,4.351,.049,teal,'alloy');
          k.print(0,3.142,.057,1.056,1.056,'clover',clover,0,0,true);
          for(const [i,title] of ['02   MARKET HALL','01   GALLERY','G    FOUNTAIN'].entries()) {
            k.sign(0,2.29-.441*i,.055,1.577,.291,title,2-i===y/4.5?brass:ink,cream);
          }
          k.lamp(0,3.981,.093,1.262,0,light,.38,.693);
          for(const a of sides) k.box(a*.855,2.18,.061,.05,4.298,.068,brass);
        });
      }
      if(c===0x6e5640 && w===2.4){
        for(const a of sides) {
          k.box(x,.463,z+.51*a,2.414,.101,.061,brass);
          k.box(x,.147,z+.51*a,2.414,.065,.064,iron);
          Art.tuft(k,x+.694*a,.542,z,.798);
          Art.bush(k,x+.85*a,.54,z,.416);
        }
      }
    }
    for(const y of [0,4.5,9]) {
      const level=y/4.5,trim=[teal,melon,night][level];
      for(const s of sides) {
        k.at(s*39.7,y,0,-s*pi/2,()=>{
          if(!y)k.jamb(0,.021,-.15,6,3.379,.307,0,teal,brass);
          else {
            k.window(0,2.038,0,7.801,2.91,0,'out',iron,5);
            k.sunPatch(0,.034,0,5.954,5.82,0,light,5);
          }
          k.board(0,3.819,.024,5.71,.408,!y?'EXIT   /   CAR PARK':level===1?'01    •    THE GALLERY':'02    •    CINEMA   +   FOOD',0,trim,cream,true);
        });
        k.at(s*26.128,y,0,-s*pi/2,()=>{
          for(const a of sides)k.box(1.73*a,3.99,0,.043,.472,.054,iron);
          k.box(0,3.517,0,3.997,.622,.104,trim);
          const text=['G    •    FOUNTAIN','01    •    GALLERY','02    •    FOOD COURT'][level];
          for(const a of sides)k.sign(0,3.522,a*.058,3.722,.452,text,null,cream,a<0?pi:0);
        });
        k.box(s*31.948,y+.033,0,15.264,.013,.099,trim);
        for(const a of sides)k.box(s*31.948,y+.035,a*.224,15.264,.012,.042,brass);
        for(let j=0;j<5;j++) {
          const xx=s*(26+j*2.977);
          k.box(xx,y+4.15,0,.112,.104,11.954,iron);
          for(const a of sides) k.lamp(xx,y+4.071,a*3.478,1.824,pi/2,light,.181,pi/2);
        }
      }
      for(const a of sides) for(const s of sides){
        const zz=a*4.499,xx=s*9.073;
        k.box(xx,y+.033,zz,15.521,.011,.109,trim);
        k.box(xx,y+.031,zz+.166*a,15.521,.009,.029,brass);
        k.box(s*8,y+4.104,zz,15.926,.19,.219,iron);
        k.box(s*8,y+3.997,zz,15.9,.054,.084,light,'lit');
      }
    }
    for(const x of [-13,-8,8,13]) {
      k.spill(x,1.4,0,0x9bd9ee,.584,5.321,5.221,5.103);
      k.spill(x,8.3,0,0x9bd9ee,.71,6.041,6.152,5.62);
    }
  }

  // The wings are painted on both sides of folded, translucent paper.
  function wing(c,large,side,under){
    c.scale(4,1);c.translate(side===1?0:128,under?0:128);c.scale(side,under?1:-1);
    c.fillStyle='#251d30';c.beginPath();c.moveTo(0,65);
    c.bezierCurveTo(32,41,88,-7,118,8);c.bezierCurveTo(130,25,108,62,89,69);
    c.bezierCurveTo(114,91,91,114,71,118);c.bezierCurveTo(41,129,18,84,0,73);c.fill();
    c.lineWidth=2;c.lineJoin='round';c.strokeStyle='#302038';
    for(const [i,u,v,r,q] of [[0,108,17,54,18],[1,113,23,112,47],[2,104,47,97,63],[3,86,72,97,89],[4,94,91,75,108],[5,73,110,47,111],[6,48,109,25,95]]){
      c.fillStyle=(large?['#ffbf56','#f57934','#ffab3f']:['#74dec3','#1c9193','#8be5ba'])[i%3];
      c.beginPath();c.moveTo(6,69);
      c.quadraticCurveTo((u+14)*.5,v+(68-v)*.46,u,v);c.lineTo(r,q);
      c.quadraticCurveTo((r+14)*.5,q+(68-q)*.52,6,69);c.fill();c.stroke();
    }
    for(const [x,y] of [[108,10],[118,23],[115,34],[105,50],[98,78],[96,95],[85,105],[72,114],[52,113]]){
      c.fillStyle='#fff0bb';c.beginPath();c.arc(x,y,2.49,0,pi*2);c.fill();
    }
    c.fillStyle='#302038';
    c.beginPath();c.ellipse(62,80,15,11,.588,0,pi*2);c.fill();
    c.fillStyle='#ffe793';c.beginPath();c.arc(66,81,5.7,0,pi*2);c.fill();
  }
  // Barrel vault. Leave most of the span clear so the real sky, sun and
  // wing shadows still come through the opening on the second floor.
  function conservatory(k){
    const profile=t=>[13.649+1.731*Math.sin(pi*t),-3*Math.cos(pi*t)],panes=12;
    for(let j=0;j<panes;j++) {
      const [y,z]=profile(j/panes),[b,d]=profile((j+1)/panes);
      k.box(0,y,z,32.08,.071,.068,iron);
      if(j<2||j>9)k.box(0,(y+b)/2,(z+d)/2,32,.034,Math.hypot(d-z,b-y),0x9ed5cf,'lit',-Math.atan2(b-y,d-z));
      for(let x=-16;x<=16;x+=4){
        k.beam([x,y,z],[x,b,d],.129,teal);
        if(j%3===0)k.box(x,13.639+(y-13.639)/2,z,.076,y-13.639,.091,brass);
      }
    }
    for(const x of [-16,-12,-8,-4,0,4,8,12,16]) {
      for(const a of sides){
        k.beam([x,13.502,2.946*a],[x,14.817,0],.067,iron);
        k.box(x,13.322,2.993*a,.302,.322,.259,brass);
      }
      const mid=x===0,large=x%8===0;
      if(Math.abs(x)===16)continue;
      const y=mid?10.767:large?8.572:11.767;
      const z=mid?0:Math.sin(x)*1.127;
      k.pipe([x,13.615,z],[x,y,z],.019,iron,'paint',6);
      k.at(x,y,z,.43*x+.765,()=>{
        k.cyl(0,.095,0,.088,.192,brass);
        k.pipe([0,.124,.481],[0,-.127,-.714],.077,ink,'paint',8,.025);
        k.cyl(0,.111,.484,.105,.144,brass);
        for(const a of sides){
          k.pipe([0,.107,.472],[.216*a,.317,.648],.013,brass);
          k.at(0,0,0,0,()=>{
            for(const under of [0,1])k.print(a*.798,0,0,1.609,1.713,'wing/'+[large,a,under],
              c=>wing(c,large,a,under),0,under?pi/2:-pi/2,true);
            k.pipe([0,0,0],[a*1.377,0,.628],.014,brass);
          },0,a*.462);
        }
      },.069*x,.123*Math.sin(x),large?1.15:.678);
    }
    for(const a of sides) {
      k.box(0,13.228,3.023*a,32.201,.208,.124,iron);
      k.box(0,13.186,2.944*a,32.171,.041,.034,light,'lit');
      for(let x=-14;x<=14;x+=4){
        k.at(x,9,3.071*a,a<0?0:pi,()=>{
          k.box(0,3.907,0,1.31,.391,.156,teal);
          k.print(0,3.915,.089,.334,.334,'clover',clover,0,0,true);
        });
      }
    }
  }
  const menus=[
    ['RED ROOSTER',0xb94436,'Crispy wings','Chicken roll','Fries'],
    ['TIDELINE',0x245d76,'Fish tacos','Crab melt','Citrus slaw'],
    ['GO BANANAS',0x957029,'Mango cooler','Pineapple ice','Fruit cup'],
    ['PARTY SLICE',0x993a32,'Pepperoni','Four cheese','Olive flatbread'],
    ['SNOWCAP',0x3b668d,'Peach sundae','Choco swirl','Vanilla malt'],
    ['TWIN BUNS',0x9a512e,'House burger','Double stack','Onion rings']
  ];
  function court(k){
    for(const a of sides)for(let i=0;i<3;i++){
      const [title,col,...items]=menus[i+(a<0?0:3)];
      k.at(-34.25+i*10,9,a*17.6,a<0?0:pi,()=>{
        k.box(0,3.565,.014,8.418,.676,.168,col);
        k.sign(0,3.565,.109,5.41,.569,title,null,cream);
        k.box(0,3.178,.211,8.36,.072,.501,ink);
        k.box(0,3.141,.391,8.298,.042,.116,light,'lit');
        for(const s of sides){
          k.box(s*4.145,1.579,.025,.196,3.141,.078,col);
          k.box(s*4.042,1.579,.041,.046,3.141,.086,brass);
          k.lamp(s*2.413,3.071,-1.25,1.378,0,light,.588,pi/2);
        }
        k.box(a*.7,.964,-.23,6.722,.114,.716,ivory,'stone');
        k.box(a*.7,.5,.019,6.632,.753,.071,col,'wood');
        k.box(a*.7,.169,.061,6.663,.053,.081,brass);
        for(let j=-6;j<=6;j++)k.box(a*.7+.519*j,.531,.061,.04,.605,.042,ivory);
        k.box(0,2.585,-4.024,7.537,1.107,.174,ink);
        k.print(0,2.585,-3.93,7.448,.973,'menu/'+title,c=>{
          for(let j=0;j<3;j++){
            const x=171*j;
            c.fillStyle=css(col);c.fillRect(x,0,166,128);
            c.fillStyle='#ffedbc';c.font='bold 21px Arial';c.fillText(items[j],x+9,29,149);
            c.fillStyle='#fcbf6d';c.font='bold 33px Georgia';c.fillText(['6.50','4.50','3.95'][j],x+9,77,143);
            c.fillStyle='#eae2d6';c.fillRect(x+9,93,145,2);c.fillRect(x+9,109,63,4);
          }
        },0,0,true);
        for(const x of [-2,0,2]){
          k.pipe([x,4.19,-.718],[x,2.854,-.718],.019,ink);
          k.cyl(x,2.798,-.718,.214,.239,col,'paint',10,.056);
          k.cyl(x,2.679,-.718,.176,.042,light,'lit');
        }
        k.spill(0,.636,1.484,light,.707,5.512,4.281,3.511);
      });
    }
    for(const a of sides) {
      for(let j=-37;j<=-11;j+=5){
        k.box(j,13.137,a*11.83,.228,.146,11.352,oak,'wood');
        k.box(j,13.057,a*11.83,.117,.036,11.303,light,'lit');
      }
      k.at(-39.7,9,12.74*a,pi/2,()=>{
        k.window(0,2.031,0,9.781,2.617,0,'out',iron,5);
        k.dado(0,.014,0,10.512,0,teal,brass,.61);
        k.sunPatch(0,.033,0,6.271,6.364,0,light,5);
      });
      k.at(-8.1,9,12.083*a,-pi/2,()=>{
        k.dado(0,.023,0,11.3,0,teal,brass,1.274);
        for(let i=0;i<3;i++)poster(k,(i-1)*2.983,2.621,.032,2.342,['grocery','cafe','garden'][i]);
      });
      k.box(-24.55,12.759,6*a,30.007,.245,.193,teal);
      k.box(-24.55,12.718,6*a,29.997,.047,.211,brass);
      for(const d of sides)k.board(-24.55,12.589,6*a+.113*d,6.629,.718,'MARKET HALL',d>0?0:pi,teal,cream,true);
    }
  }
  function entrance(k){
    k.jamb(0,.027,21.85,10,3.567,.33,0,iron,brass);
    for(const x of [-7.9,7.9])k.at(x,0,13.95,-Math.sign(x)*pi/2,()=>{
      k.dado(0,.022,0,15.442,0,teal,brass,.698);
      for(const j of [-1,0,1]) {
        const u=4.861*j;
        k.frameArt(u,2.194,0,4.25,2.097,['shore','autumn','temple'][j+1],0,brass,true);
        k.lamp(u,3.507,.162,2.079,0,light,.468,.882);
        k.box(u+2.369,2.097,.033,.158,4.171,.159,iron);
      }
    });
    for(const a of sides) {
      k.box(2.114*a,.031,13.969,.108,.016,15.816,teal);
      k.box(2.316*a,.032,13.969,.048,.014,15.816,brass);
      k.box(a*4.581,4.069,13.953,.248,.266,15.874,iron);
      k.box(a*4.579,3.921,13.952,.094,.061,15.778,light,'lit');
      for(let j=0;j<4;j++)k.lamp(2.284*a,4.067,8.4+j*3.771,2.154,0,light,.55,pi/2);
      k.spill(1.714*a,.744,17.032,light,.525,4.497,3.132,6.735);
    }
    k.box(0,.035,18.744,7.643,.019,3.77,teal,'carpet');
    k.print(0,.05,18.799,2.987,2.987,'clover',clover,0,-pi/2);
    k.sunPatch(0,.052,21.815,8.702,5.281,pi,light,5);
    k.box(0,3.371,7.628,6.659,.809,.197,teal);
    for(const s of sides){
      k.box(2.879*s,3.936,7.628,.06,.534,.092,iron);
      k.sign(0,3.377,7.631+s*.108,5.829,.603,s===1?'WELCOME TO CLOVERLEAF':'SOUTH EXIT   /   PARKING',null,cream,s===1?0:pi);
    }
  }

  function service(k){
    k.at(0,0,-22,pi,()=>{
      for(let j=-2;j<=2;j++) {
        const x=6.85*j;
        k.box(x,2.65,.044,5.471,2.902,.092,iron,'metal');
        for(let i=0;i<12;i++)k.box(x,1.314+.236*i,.095,5.356,.042,.042,ink);
        for(const a of sides) {
          k.box(x+2.748*a,2.592,.059,.182,2.779,.192,teal);
          k.hazard(x+2.752*a,1.728,.16,.183,.943);
        }
        k.board(x,4.681,.159,3.821,.539,'RECEIVING  /  0'+(j+3),0,iron,cream,true);
        k.lamp(x,4.112,.277,1.631,0,light,.631,pi/2);
      }
      k.box(0,1.28,4.108,36.22,.111,.056,ink);
      for(let j=-8;j<=8;j++)k.box(2.193*j,1.703,4.089,.094,1.137,.156,iron);
      k.box(0,2.192,4.077,36.192,.112,.158,iron);
      k.at(2.5,0,7.75,0,()=>{
        for(const d of sides) {
          k.at(1.503*d,0,0,d*pi/2,()=>{
            k.box(0,1.426,.021,4.468,.243,.049,teal);
            k.box(0,.464,.029,4.532,.164,.062,iron);
            k.board(0,1.673,.052,3.179,.681,'CLOVERLEAF',0,teal,cream);
            k.window(d*2.729,1.321,0,.839,.719,0,'street',iron,1);
            for(const a of [-1.393,1.868]) {
              k.pipe([d*a,.397,-.125],[d*a,.397,.141],.418,ink,'paint',14);
              k.pipe([d*a,.397,.122],[d*a,.397,.167],.259,iron,'paint',14);
              k.pipe([d*a,.397,.166],[d*a,.397,.191],.132,ivory);
            }
          });
          k.box(1.276*d,.941,2.289,.181,.211,.108,0xe45538,'lit');
          k.box(.112*d,1.369,2.293,.053,2.23,.052,iron);
        }
        k.box(0,.394,2.298,3.122,.226,.163,iron);
        k.sign(0,.715,2.273,.64,.206,'CLO • 48',ink,light);
        k.window(0,1.269,-3.254,2.741,.758,pi,'street',iron,2);
      });
    });
  }
  function facade(k){
    for(let j=0;j<4;j++) {
      const end=j%2,w=end?44:80;
      k.at(0,0,0,j*pi/2,()=>k.at(0,0,w===44?40:22,0,()=>{
        k.box(0,14.201,.048,w+.248,.321,.419,iron);
        k.box(0,13.953,.087,w+.096,.074,.261,brass);
        for(const a of sides) {
          const span=end?6:7.5;
          const n=end?3:4;
          for(let l=0;l<n;l++) {
            const x=(4+(l+.5)*span+(end?0:2))*a;
            for(const y of [6.544,11.053]) k.window(x,y,.008,span-.546,2.374,0,'street',teal,Math.floor(span*.8));
            if((j!==2 || Math.abs(x)>18) && (j!==0 || Math.abs(x)>11)) {
              k.window(x,2.048,.014,span-.783,2.717,0,'street',iron,4);
              k.box(x,.352,.067,span-.072,.692,.158,teal,'brick');
              k.box(x,3.865,.184,span-.036,.134,.697,teal);
              k.box(x,3.857,.541,span-.036,.092,.054,brass);
              k.lamp(x,3.756,.324,1.482,0,light,.38,pi/2);
            }
            const xx=x+a*span*.5;
            k.box(xx,7.073,.042,.283,14.091,.302,iron);
            k.box(xx,7.073,.208,.093,13.872,.047,brass);
            k.box(xx,.458,.136,.491,.916,.288,teal,'stone');
          }
          for(const y of [4.449,8.947])k.box(w*.29*a,y,.105,w*.42,.049,.058,brass);
          if(!end){
            k.box(38*a,7.046,.046,3.77,13.997,.179,teal,'alloy');
            k.print(38*a,11.198,.149,2.981,2.981,'clover',clover,0,0,true);
          }
        }
        if(end) {
          k.jamb(0,.021,-.15,6,3.379,.307,0,teal,brass);
          k.board(0,3.938,.139,6.34,.666,j===1?'EAST ENTRANCE':'WEST ENTRANCE',0,teal,cream,true);
          k.box(0,9.296,.06,7.836,8.861,.23,teal,'alloy');
          k.print(0,9.306,.183,5.833,5.833,'clover',clover,0,0,true);
        } else if(j===2) {
          k.vent(0,6.639,.051,10.774,2.535);
          k.vent(0,11.138,.051,10.774,2.535);
        }
      }));
    }
    k.at(0,0,22,0,()=>{
      for(const a of sides) {
        k.box(10.701*a,2.03,.042,5.901,4.041,.167,teal,'alloy');
        for(let i=0;i<2;i++){
          k.box((9.321+2.767*i)*a,2.081,.129,2.702,2.717,.081,brass);
          poster(k,(9.321+2.767*i)*a,2.081,.178,2.547,['toys','sports','clothes','music'][i+(a<0?2:0)]);
        }
      }
      k.box(0,9.476,.243,14.4,9.864,.58,iron,'alloy');
      for(const y of [6.807,11.162])k.window(0,y,.556,13.949,4.236,0,'street',teal,8);
      for(const a of sides){
        k.box(7.158*a,7.31,.42,.674,14.624,.831,teal,'alloy');
        k.box(7.157*a,7.311,.854,.12,14.488,.063,brass);
        k.window(5.932*a,1.957,.012,1.591,3.262,0,'street',teal,1);
        k.box(7.157*a,1.08,.496,.871,2.16,.954,iron,'stone');
        k.beam([7.156*a,6.372,.507],[7.156*a,4.225,3.07],.085,brass);
        for(let j=0;j<6;j++)k.box(a*(.722+j*1.463),3.83,1.574,.09,.123,3.089,teal);
      }
      k.box(0,4.047,1.552,17.657,.279,3.138,iron,'alloy');
      k.box(0,4.039,3.107,17.654,.106,.078,brass);
      k.box(0,3.887,2.904,17.636,.067,.074,light,'lit');
      for(let i=-2;i<=2;i++) k.lamp(i*2.948,3.83,1.256,1.642,0,light,.763,pi/2);
      k.plate(0,14.067,.546,17.685,2.469,.759,teal,'alloy',.077);
      k.sign(.719,14.092,.982,14.48,1.745,'CLOVERLEAF',null,cream);
      k.print(-7.067,14.057,.983,1.939,1.939,'clover',clover,0,0,true);
      k.board(0,4.126,3.211,6.315,.632,'CLOVERLEAF   •   SOUTH',0,teal,cream,true);
      k.clock(0,9.014,.79,1.966,0,brass,cream);
      for(let j=-5;j<=5;j++)k.box(j*1.073,.043,1.988,.568,.014,2.85,ivory);
    });
    for(const x of [-36,-9,9,36]){
      k.cyl(x,.341,33,.236,.706,teal,'paint',8,.167);
      for(const a of sides) k.lamp(x,5.058,33+a*.271,.859,a<0?pi:0,light,.526,.835);
      k.spill(x,.319,33,light,.328,4.221,5.719,4.231);
    }
    service(k);
    k.backdrop(()=>{
      for(let i=0;i<18;i++) {
        const a=i*2*pi/18,r=68+k.r()*29;
        Art.tower(k,r*Math.cos(a),5+r*Math.sin(a),8+9*k.r(),33+26*k.r(),2);
      }
      for(let i=0;i<4;i++)k.at(0,0,5,i*pi/2,()=>{
        const len=i%2?82:96;
        for(let n=0;n<10;n++) Art.tree(k,(n-4.5)*len/10,65-len*.16+k.r()*6,1.26+k.r(),true,0,true);
        k.box(0,-.468,65-len*.16,len+26,.897,21,0x626767,'concrete');
        for(let x=-len/2;x<len/2;x+=4.2) Art.bush(k,x,0,i%2?47.735:40.514,.91+k.r()*.44);
      });
    });
  }
  Art.worlds.mall={
    sky:['borough',0x5393be,0xa9b7bb,.253,2,1.238,.42,.992],
    light:{hemi:[0xfff8f2,0x968699,.858],sun:[0xffedc6,1.033,[-12,25,8]],fog:[0xc6d5d9,41,136]},
    build(k,w,root){
      for(const rec of stores.get(k.def.boxes)||[])boutique(k,rec);
      gallery(k);
      court(k);
      entrance(k);
      fountain(k,root);
      conservatory(k);
      facade(k);
    }
  };
})();
