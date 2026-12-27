// Room-scale joinery and artwork. Coordinates on a finished face use +Z
// toward the viewer, with Y=0 at the top surface of the floor.
(function(){
  'use strict';
  const {Art,rng}=window.LM, {css}=Art;
  const pi=Math.PI,tau=pi*2,sides=[-1,1],ink=0x232a34, oak=0x6c4831;
  const cream=0xeee2c7, steel=0x71818a, brass=0xc49a5c;
  const paper=['#eacb82','#deeadc','#f1ddd0','#9cd5d6','#ea8966','#fff1c5'];
  function bulletin(c,theme,seed){
    const r=rng(1039+seed*71);
    c.fillStyle='#573e32';c.fillRect(0,0,512,128);
    c.fillStyle='#a06b42';c.fillRect(5,4,502,121);
    for(let i=0;i<975;i++){
      c.fillStyle=i%2?'#946241':'#b38460';
      c.fillRect(r()*512,r()*128,2+r()*3,1);
    }
    c.fillStyle='#1d3542';c.fillRect(16,11,142,105);
    c.fillStyle='#f2cb69';c.fillRect(22,21,67,4);
    c.font='900 25px Arial';c.fillText(theme,22,58,128);
    c.fillStyle='#eceddb'; c.font='bold 14px Arial'; c.fillText('THIS WEEK',22,78,129);
    c.fillRect(22,95,99,3);
    for(let i=0;i<7;i++){
      c.save();c.translate(192+(i%4)*87+(i>3?25:0),i>3?88:40);
      c.rotate((r()-.5)*.301);
      const w=57+r()*26,h=54+r()*18;
      c.fillStyle='#593e32';c.fillRect(-w/2+3,-h/2+3,w,h);
      c.fillStyle=paper[i%paper.length];c.fillRect(-w/2,-h/2,w,h);
      c.fillStyle=i===0?'#ba503a':'#3f5363';
      c.fillRect(-w*.379,-h*.324,w*.7,6);
      for(let j=0;j<5;j++) c.fillRect(-w*.376,-h*.112+5*j,w*(.41+r()*.327),2);
      if(i%3===0){c.fillStyle='#5f8f9a';c.fillRect(-w*.4,-h*.16,w*.8,h*.534);c.fillStyle='#fcdf9e';c.beginPath();c.arc(-1,5,11,0,tau);c.fill();}
      c.fillStyle=i%2?'#c2372a':'#263b4b'; c.beginPath();c.arc(0,-h*.426,3.5,0,tau);c.fill();
      c.restore();
    }
  }
  Object.assign(Art.SetBuilder.prototype,{
    jamb(x,y,z,w,h,d,ry,col=oak,trim=cream){
      this.at(x,y,z,ry,()=>{
        for(const s of sides) {
          this.box(s*(w*.5+.042),h*.5,0,.086,h,d+.097,col);
          this.box(s*(w*.5+.054),.17,0,.123,.338,d+.124,steel);
          for(const t of sides){
            this.box(s*(w*.5+.091),h*.5,t*(d/2+.035),.039,h,.074,trim);
            this.box(s*(w*.5+.094),h-.027,t*(d/2+.059),.094,.096,.061,col);
          }
        }
        this.box(0,h+.042,0,w+.236,.098,d+.114,col);
        this.box(0,h+.104,0,w+.254,.037,d+.14,trim);
        this.box(0,.007,0,w+.03,.014,d+.199,steel);
        for(const t of sides) this.box(0,.015,t*(d*.5+.053),w,.005,.018,ink);
      });
    },
    bulletin(x,y,z,w,h,angle,title,seed=0){
      this.at(x,y,z,angle,()=>{
        this.box(0,0,.036,w+.13,h+.118,.078,oak,'wood');
        this.box(0,0,.077,w+.067,h+.063,.016,brass);
        this.print(0,0,.089,w,h,'notice'+title+seed,c=>bulletin(c,title,seed));
      });
    },
    clock(x,y,z,r,angle=0,caseColor=ink,face=cream,time=10){
      this.at(x,y,z,angle,()=>{
        this.pipe([0,0,-.034],[0,0,.124],r,caseColor,'paint',24);
        this.pipe([0,0,.118],[0,0,.133],r*.888,face,'paint',24);
        for(let i=0;i<12;i++)this.at(0,0,0,0,()=>{
          this.box(0,.708*r,.141,r*.052,r*(i%3?.141:.244),.014,ink);
        },0,i*pi/6);
        for(const [a,l,w] of [[-time*pi/6-.11,.467,.086],[-1.24,.728,.056],[2.883,.772,.022]]){
          this.beam([0,0,.159],[-Math.sin(a)*r*l,Math.cos(a)*r*l,.159],w*r,l>.75?0xb4302c:ink);
        }
        this.pipe([0,0,.167],[0,0,.205],r*.089,brass,'paint',10);
      });
    },
    // A bank of books fitted to the solid shelf, with slanted gaps,
    // alternating bindings, gold rules and a shadow below the cornice.
    library(x,y,z,width,height,rows,ry=0,col=oak){
      this.at(x,y,z,ry,()=>{
        const rh=height/rows;
        this.box(0,height/2,.03,width,height,.068,0x292026);
        for(let j=0;j<rows;j++) {
          const key=Math.floor(this.r()*7),n=Math.ceil(width/.126);
          this.box(0,j*rh+.014,.077,width+.057,.048,.173,col,'wood');
          this.print(0,(j+.5)*rh+.023,.075,width-.071,rh-.043,'books'+n+'/'+key,c=>{
            const r=rng(key*23+n),colors=['#8d3c34','#385164','#c7a969','#755d46','#6a3341','#96764e','#426860','#ac6538','#394039'];
            c.fillStyle='#251d23';c.fillRect(0,0,512,128);
            for(let i=0;i<n;i++){
              const w=512/n,h=70+r()*52;
              c.save();c.translate(i*w+2,128);
              if(i%13===8){c.rotate(-.14);i++;}
              c.fillStyle=colors[Math.floor(r()*colors.length)];
              c.fillRect(0,-h,w-1,h);
              c.fillStyle='rgba(255,245,191,.34)';c.fillRect(1,-h,1.4,h);
              c.fillStyle='rgba(255,228,153,.8)';c.fillRect(1,-h+6,w-3,2);
              if(i%2) c.fillRect(1,-h+11,w-3,2);
              c.fillRect(1,-11,w-3,3);
              if(i%4!==0)for(let v=0;v<5;v++)c.fillRect(w*.28,-h+22+v*4,w*.5,2);
              c.restore();
            }
          });
        }
        for(const s of sides)this.box(s*(width*.5-.034),height*.5,.072,.076,height,.166,col,'wood');
        this.box(0,height,.047,width+.058,.063,.184,col,'wood');
      });
    },
    // Sun cast through a closed bay. Kept on the visible floor, never in a
    // ray list. Mullions, slats and tapered penumbra are one additive decal.
    sunPatch(x,y,z,w,length,ry=0,color=0xffcf82,cols=3) {
      this.at(x,y,z,ry,()=>{
        this.print(w*.299,0,length*.568,w*1.84,length,'daylight'+color+cols,c=>{
          c.fillStyle=css(color);
          const span=293/cols;
          for(let i=0;i<cols;i++)for(const [v,h] of [[3,36],[44,78]]){
            c.save();c.transform(1,0,-1.15,1,172,0);
            const u=span*i;
            c.globalAlpha=.255;c.fillRect(u,v,span-7,h);
            c.globalAlpha=.053;c.fillRect(u-4,v-2,span+2,h+4);
            c.restore();
          }
          c.globalCompositeOperation='destination-out';c.globalAlpha=.39;
          for(let j=0;j<4;j++) c.fillRect(0,6+j*7,512,2);
        },0,-pi/2,'pool');
        this.spill(w*.26,.189,length*.47,color,.422,w*.94,1.607,length*.728);
      });
    },
    dado(x,y,z,w,angle,color,strip=cream,h=.957) {
      this.at(x,y,z,angle,()=>{
        this.box(0,h*.5,.008,w,h,.023,color);
        this.box(0,.079,.018,w,.158,.052,0x42383a);
        this.box(0,h+.003,.028,w,.071,.063,strip);
        this.box(0,h-.044,.027,w,.014,.039,ink);
      });
    }
  });
})();
