// Repeated assemblies share the map's colour batches and print atlas.
(function () {
  'use strict';
  const { Art }=window.LM, T=window.THREE;
  const { css }=Art, PI=Math.PI, sides=[-1,1];
  const ink=0x18202d, warm=0xffcb78, silver=0xb9c6cb;
  const shapes = new Map();
  function plate(cut) {
    if (!shapes.has(cut)) {
      const p = new T.Shape(), a=.5-cut;
      p.moveTo(-a,-.5);
      for(const [x,y] of [[a,-.5],[.5,-a],[.5,a],[a,.5],[-a,.5],[-.5,a],[-.5,-a]]) p.lineTo(x,y);
      p.closePath();
      shapes.set(cut,new T.ExtrudeGeometry(p,{depth:1,bevelThickness:.035,bevelSize:.012,bevelSegments:1}).translate(0,0,-.5));
    }
    return shapes.get(cut);
  }
  // Fold each leaf about a vein so it catches light when seen edge-on.
  const leaf = new T.BufferGeometry();
  leaf.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, -.48,.29,.02, -.4,.68,.09, 0,1,-.08, .4,.68,.09, .48,.29,.02, 0,.48,.23
  ],3));
  const fan=[];
  for(let i=0;i<6;i++) fan.push(i,(i+1)%6,6);
  leaf.setIndex(fan);
  leaf.computeVertexNormals();
  const underside = leaf.clone();
  underside.setIndex([...fan].reverse()); underside.computeVertexNormals();

  Object.assign(Art.SetBuilder.prototype,{
    plate(x,y,z,w,h,d,c,style,cut=.12,ry=0,rx=0) {
      this.mesh(plate(cut),x,y,z,w,h,d,c,style,rx,ry);
    },
    blade(x,y,z,width,len,angle,bend,col,twist=0) {
      this.mesh(leaf,x,y,z,width,len,len*.43,col,'paint',bend,angle,twist);
      this.mesh(underside,x,y,z,width,len,len*.43,col,'paint',bend,angle,twist);
    },
    plant(x,y,z,s=1,pot=0xe9debe) {
      this.at(x,y,z,0,()=>{
        this.cyl(0,.14,0,.125,.28,pot,'paint',14,.185);
        this.cyl(0,.269,0,.197,.049,pot,'paint',14);
        this.cyl(0,.296,0,.171,.012,0x443128,'paint',14);
        this.cyl(0,.05,0,.145,.028,0x8b7653);
        for (let i=0;i<14;i++) {
          const a=i*2.4,l=.15+this.r()*.31, v=[l*Math.cos(a)*.53,.39+this.r()*.4,l*Math.sin(a)*.53];
          this.pipe([0,.29,0],v,.009,0x425127,'paint',5);
          this.blade(...v,.13+this.r()*.063,.22+this.r()*.22,PI/2-a,.8+this.r()*.9,[0x47815a,0x9ebc48,0x285f40,0x6c963a][i%4]);
        }
      },0,0,s);
    },
    hazard(x,y,z,w,h,ry=0,rx=0,col=0xffbd30) {
      const n=Math.max(3,Math.min(16,Math.round(w/h*.72)));
      this.print(x,y,z,w,h,'hazard'+n+col,c=>{
        c.fillStyle=css(col); c.fillRect(0,0,512,128);
        c.fillStyle='#191a24';
        const step=512/n;
        for(let i=-2;i<=n;i++){
          c.beginPath();c.moveTo(i*step,128);c.lineTo(i*step+step*.48,128);
          c.lineTo((i+1.06)*step,0);c.lineTo((i+.58)*step,0);c.fill();
        }
        const r=window.LM.rng(123);
        for(let j=0;j<360;j++) {
          c.fillStyle=j%2?'rgba(255,244,208,.35)':'rgba(41,35,29,.3)';
          c.fillRect(r()*512,r()*128,r()*9,r()*3);
        }
        c.fillStyle='#39313a';c.fillRect(0,122,512,6);
        c.fillStyle='#f6e6b2';c.fillRect(0,0,512,4);
      },ry,rx);
    },
    truss(x,y,z,len,h,d,c,steps,ry=0,rz=0) {
      this.at(x,y,z,ry,()=>{
        const r=Math.min(.105,h*.135), stride=len/steps;
        for(const sy of sides) {
          this.box(0,sy*h*.5,0,len,r,d,c);
          this.box(0,sy*h*.5+r*.47,0,len,r*.18,d*1.05,0x9d9c94);
        }
        for(let i=0;i<steps;i++) {
          const a=i*stride-len/2,b=a+stride,dy=(i%2?1:-1)*h*.5;
          this.beam([a,dy,0],[b,-dy,0],r*.82,c,'paint',d*.53);
          if(i%2===0) this.box(a,0,0,r,h,d*.87,c);
        }
      },0,rz);
    },
    vent(x,y,z,w,h,ry=0,n=6) {
      this.at(x,y,z,ry,()=>{
        this.box(0,0,0,w,h,.048,ink);
        this.box(0,.5*h,.005,w,.027,.075,silver);
        for(let i=0;i<n;i++)
          this.box(0,((i+.5)/n-.5)*h,.035,w*.96,h*.52/n,.035,0x55616c,'paint',-.38);
      });
    },
    // Local +z. Put the halo just outside the lens, leaving the case in shadow.
    lamp(x,y,z,w=.6,ry=0,col=warm,power=.78,rx=0) {
      this.at(x,y,z,ry,()=>{
        this.box(0,0,0,w+.1,.168,.112,ink);
        this.box(0,.091,.021,w+.14,.04,.194,0x78828e);
        this.box(0,-.006,.069,w,.093,.062,col===warm?0xfff8d8:col,'lit');
        for(const s of sides) this.box(s*(w*.5+.018),-.005,.049,.04,.154,.132,0x49494c);
        this.halo(0,-.01,.137,col,.95+w,.76);
        if(power) this.spill(0,-.25,.27,col,power,1.75+w*.5,2.3,2.2);
      },rx);
    },
    console(x,y,z,w,h,caption,ry=0,accent=0x74e6fd) {
      this.at(x,y,z,ry,()=>{
        this.plate(0,0,0,w*1.08,h*1.16,.074,ink);
        this.print(0,0,.043,w,h,'instrument'+caption+accent,c=>{
          c.fillStyle='#071623';c.fillRect(0,0,512,128);
          c.strokeStyle='#315165'; c.lineWidth=1;
          for(let i=0;i<32;i++){
            c.beginPath();c.moveTo(i*16,0);c.lineTo(i*16,128);c.stroke();
          }
          for(let j=0;j<8;j++){
            c.beginPath();c.moveTo(0,j*16);c.lineTo(512,j*16);c.stroke();
          }
          c.strokeStyle=css(accent);c.fillStyle=css(accent); c.lineWidth=3;
          for(const r of [15,34,48]){
            c.beginPath();c.arc(61,64,r,-.95*r,.47*r);c.stroke();
          }
          c.fillRect(39,63,45,2);c.fillRect(60,42,2,45);
          c.font='bold 26px monospace';c.fillText(caption,134,35,324);
          c.fillStyle='#f7f4dd';c.fillRect(136,45,187,3);
          c.fillStyle='#ffc370';
          for(let j=0;j<13;j++)c.fillRect(135+15*j,105-(j*j*7)%52,11,5+(j*j*7)%52);
          c.strokeStyle='#85ebeb';c.beginPath();
          for(let j=0;j<39;j++)c.lineTo(350+j*4,79+17*Math.sin(j*.38)+11*Math.sin(j*2.8));
          c.stroke();
          c.fillStyle='rgba(0,0,0,.24)'; for(let y=0;y<128;y+=3)c.fillRect(0,y,512,1);
        },0,0,true);
        this.halo(0,0,.07,accent,w*1.4,.2);
      });
    },
    // Horizontal leaves, lintel, guide track, jambs, rubber seals and a call pad.
    // Intended to sit against a solid wall, with the track at local y=0.
    hatch(x,y,z,width,height,ry=0,color=0xc3b9a4,label='LIFT',band=0xe9a83c) {
      this.at(x,y,z,ry,()=>{
        const w=width,h=height;
        this.box(0,h*.5,0,w+.29,h+.048,.108,0x22232c);
        this.box(0,h+.09,.044,w+.34,.22,.19,0x747879,'works');
        for (const s of sides) {
          this.box(s*(w*.5+.067),h*.5,.099,.117,h,.19,0x949596,'works');
          this.box(s*(w*.5-.009),h*.5,.062,.033,h,.047,0x444955);
          this.box(s*w*.249,h*.5,.065,w*.48,h-.074,.036,color,'alloy');
          this.box(s*w*.246,h*.22,.093,w*.463,h*.22,.028,0x69707a,'works');
          this.box(s*w*.246,h*.345,.097,w*.463,.073,.03,band);
          this.box(s*w*.25,h*.625,.095,w*.383,h*.154,.032,0x202438);
          this.box(s*w*.25,h*.625,.116,w*.35,h*.128,.02,0x628091);
          this.box(s*w*.25,h*.68,.132,w*.33,.025,.01,0xbaf3ff,'lit');
          this.box(s*.053,h*.5,.101,.029,h-.14,.04,0x373e4c);
          this.box(s*.108,h*.457,.132,.052,.242,.071,0x282732);
          for (const dy of [.11,.41,.79,.93]) this.pipe([s*(w*.5+.07),h*dy,.184],[s*(w*.5+.07),h*dy,.21],.028,ink,'paint',6);
        }
        this.box(0,.035,.124,w+.13,.061,.22,0x929195);
        this.box(0,.072,.141,w,.013,.027,ink);
        this.hazard(0,h+.09,.146,w,.152);
        if(label) this.sign(0,h+.416,.103,w+.3,.39,label,0x151e2b,0xffe4ae);
        this.lamp(0,h+.651,.124,w*.48);
        this.box(w*.5+.237,1.213,.084,.19,.429,.105,ink);
        this.box(w*.5+.237,1.321,.143,.129,.083,.018,0x50ffcd,'lit');
        for(let j=0;j<3;j++)for(const s of sides)
          this.box(w*.5+.237+s*.027,1.119+j*.047,.145,.037,.031,.023,s===1?silver:0x79838b);
      });
    }
  });
})();
