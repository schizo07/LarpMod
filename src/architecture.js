// Facade and joinery kit in local coordinates. +Z is the finished face.
(function () {
  'use strict';
  const { Art }=window.LM;
  const PI=Math.PI,tau=2*PI,sides=[-1,1],ink=0x202532,cream=0xebe1c7,oak=0x805335;
  function faces(k,b,draw,ends=false) {
    const [x,y,z,w,h,d]=b;
    for(const s of sides) {
      if(w>=d || ends) k.at(x,y,z+s*d/2,s<0?PI:0,()=>draw(w,h,s,0));
      if(w<d || ends) k.at(x+s*w/2,y,z,s*PI/2,()=>draw(d,h,s,1));
    }
  }
  Art.faces=faces;

  function panes(c,mode,seed) {
    const r=window.LM.rng(401+seed*739);
    const night=mode==='night', inside=mode==='out', lit=mode==='lit';
    const g=c.createLinearGradient(0,0,0,128);
    const ramp=night?['#152034','#45566a','#18283b']:lit?['#664133','#ffbf69','#ffda95']:
      inside?['#74b3d6','#d8f3ff','#e0e8d7']:['#24394c','#7592a1','#273449'];
    ramp.forEach((color,i)=>g.addColorStop(i/2,color));
    c.fillStyle=g;c.fillRect(0,0,512,128);
    if(inside) {
      // The original wall stays opaque. Light through the obscured lower
      // glass and a diffused tree line suggest the world on its other side.
      c.fillStyle='#8bacb8';
      for(let i=0;i<23;i++) c.fillRect(26*i,76+r()*25,27,68);
      for(let j=0;j<3;j++){
        c.fillStyle=['#92b492','#6c9c7c','#436c62'][j];
        for(let i=0;i<32;i++){
          c.beginPath();c.ellipse(16*i,83+j*21+Math.sin(i*.4)*12+r()*13,15+r()*21,9+r()*21,0,0,tau);
          c.fill();
        }
      }
      c.fillStyle='rgba(242,252,246,.45)';c.fillRect(0,0,512,128);
    } else if (lit) {
      c.fillStyle='rgba(74,38,24,.35)';
      for(let i=0;i<5;i++) c.fillRect(21+r()*446,65+r()*44,14+r()*55,65);
      c.fillStyle='#fff1ba'; c.fillRect(182,28,154,6);
      c.fillStyle='rgba(74,38,24,.22)';for(let i=0;i<128;i+=8)c.fillRect(0,i,512,2);
    } else {
      c.fillStyle='rgba(23,31,46,.45)';
      for(let i=0;i<22;i++) c.fillRect(i*27,53+Math.sin(i*.41)*14+r()*31,28,81);
      c.fillStyle='rgba(190,212,219,.16)';for(let i=0;i<128;i+=9)c.fillRect(0,i,512,1.5);
    }
    for(let i=0;i<7;i++){
      const x=r()*676, d=6+r()*53;
      c.fillStyle='rgba(240,250,255,'+(r()*.16+.051)+')';
      c.beginPath(); c.moveTo(x,0); c.lineTo(x+d,0);c.lineTo(x+d-246,128);c.lineTo(x-246,128);c.fill();
    }
    c.fillStyle='rgba(21,26,45,.41)';c.fillRect(0,0,512,7);c.fillRect(0,0,10,128);
    c.fillStyle='rgba(238,235,209,.43)';c.fillRect(0,125,512,3);
  }

  Object.assign(Art.SetBuilder.prototype,{
    window(x,y,z,w,h,ry=0,mode='night',frame=cream,columns=2,blinds=false) {
      this.at(x,y,z,ry,()=>{
        const variant=Math.floor(this.r()*4);
        this.box(0,0,.016,w+.132,h+.129,.046,ink);
        if(mode==='glazing')this.glazing(0,0,.044,w,h);
        else this.print(0,0,.044,w,h,'glass/'+mode+variant,c=>panes(c,mode,variant),0,0,true);
        for(const s of sides){
          this.box(w*.5*s,0,.079,.078,h+.102,.131,frame);
          this.box(0,s*h*.5,.077,w+.087,.078,.129,frame);
        }
        this.box(0,-h*.5-.054,.1,w+.238,.088,.216,frame);
        this.box(0,h*.152,.081,w,.041,.057,frame);
        for(let i=1;i<columns;i++) this.box(w*(i/columns-.5),0,.077,.057,h,.071,frame);
        if(blinds){
          this.box(0,h*.5+.013,.152,w+.163,.112,.171,0x5f605a);
          const rows=2+variant;
          for(let j=0;j<rows;j++) this.box(0,h*.5-.11-j*.098,.153,w,.072,.045,0xb5b4a8,'paint',-.279);
          this.pipe([w*.418,h*.5,.186],[w*.418,-h*.287,.186],.008,oak,'paint',4);
          this.cyl(w*.418,-h*.287,.186,.019,.081,ink);
        }
        if(mode==='lit'||mode==='out'){
          const col=mode==='lit'?0xffac55:0xffe5b4;
          this.spill(0,-.34,.54,col,.66,w*.67+1.2,h+.82,3.212);
          this.halo(0,.094,.183,col,w+.23,mode==='out'?.099:.297);
        }
      });
    },
    // A broad gable with staggered fascia, diagonal rafters and cap flashing.
    roof(x,y,z,w,d,rise,col,style='wood',ry=0,trim=oak) {
      this.at(x,y,z,ry,()=>{
        const half=w*.5,len=Math.hypot(half,rise),angle=Math.atan2(rise,half);
        for (const s of sides) {
          this.box(s*half*.5,rise*.5,0,len+.132,.158,d,col,style,0,0,-angle*s);
          this.box(s*half,-.031,0,.16,.236,d+.133,trim);
          this.pipe([s*half,.046,-d/2],[s*half,.046,d/2],.096,0x333238);
          const end= (d*.5-.054)*s;
          const rows = Math.ceil(rise/.24);
          for(let j=0;j<rows;j++)
            this.box(0,rise*(j+.45)/rows,end,w*(1-(j+.4)/rows),rise/rows+.016,.09,trim,style);
          for(const a of sides) {
            this.beam([0,rise+.02,end+.103*s],[a*half,0,end+.103*s],.144,cream);
            this.beam([0,.045,end+.116*s],[a*half*.483,rise*.49,end+.116*s],.102,0x574032);
          }
          this.box(0,rise*.474,end+.126*s,.136,rise,.104,0x513832);
          this.box(0,.025,end+.114*s,w,.171,.108,trim);
        }
        this.box(0,rise+.083,0,.31,.155,d+.184,trim);
      });
    },
    lampPost(x,y,z,h=3.6,col=0xffc578,ry=0) {
      this.at(x,y,z,ry,()=>{
        this.cyl(0,.123,0,.223,.253,ink,'paint',8,.174);
        this.cyl(0,h*.496,0,.093,h,0x343640,'paint',9,.064);
        this.box(0,h-.15,.442,.109,.111,1.012,0x383942);
        this.beam([0,h-.853,0],[0,h-.155,.77],.071,ink);
        this.lamp(0,h-.223,.891,.529,0,col,1.17,PI/2);
        this.spill(0,.294,1.281,col,.532,3.416,h*.982,3.711);
      });
    },
    // Flat sign built from the correct wall plane, so its lettering stays
    // clear when approached from either side of a long room or street.
    board(x,y,z,w,h,title,ry=0,bg=0x285357,fg=cream,lit=false) {
      this.at(x,y,z,ry,()=>{
        this.box(0,0,.048,w+.165,h+.159,.103,0x332a2c,'wood');
        this.box(0,0,.093,w+.082,h+.079,.071,fg);
        this.sign(0,0,.136,w,h,title,bg,fg,0,lit);
        for(const a of sides) for(const b of sides) this.box((w/2-.034)*a,(h/2-.035)*b,.143,.032,.032,.022,0x847252);
      });
    }
  });
})();
