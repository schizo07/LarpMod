// Bark and limbs are solid. Each bough is a bent cutout, fixed to its branch
// in world space. No trees or shrubs ever rotate to face the camera.
(function () {
  'use strict';
  const { Art }=window.LM,T=window.THREE,PI=Math.PI,turn=PI*2;
  const card = new T.PlaneGeometry(1,1,2,3);
  const p=card.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,.098-p.getX(i)**2*.3-p.getY(i)**2*.23);
  card.computeVertexNormals();
  const leaf = [[.003,.504,.49,.49],[.506,.504,.49,.49],[.004,.005,.49,.49],[.507,.005,.489,.49]];
  function spray(k,id,x,y,z,w,h,angle,tilt,color=0xffffff,roll=0) {
    k.card(card,x,y,z,w,h,tilt,angle,roll,color,leaf[id]);
  }
  function tuft(k,x,y,z,s=1,color=0xffffff) {
    const a=k.r()*turn;
    for(let j=0;j<2;j++)spray(k,3,x,y+s*.36,z,s,s*.78,a+j*PI/2,.09,color);
  }
  function bush(k,x,y,z,s=1,color=0xd9e4c9) {
    for(let j=0;j<5;j++){
      const a=turn*j/5;
      spray(k,0,x+.24*s*Math.sin(a),y+s*.46,z+.24*s*Math.cos(a),s*1.39,s*1.08,a,-.34,color);
    }
    spray(k,0,x,y+s*.71,z,1.36*s,s*1.24,0,-1.39,color);
  }
  function palm(k,x,y,z,s=1,lean=.127,heading) {
    const bark=0x705239;
    k.at(x,y,z,heading??k.r()*turn,()=>{
      const at=t=>[Math.sin(t*PI*.76)*lean*9,6.33*t,0];
      for(let i=0;i<7;i++) {
        k.pipe(at(i/7),at((i+1)/7),.216-i*.011,bark,'wood',8,.191-i*.011);
        k.pipe(at(i/7),at((i+.18)/7),.224-i*.011,0x98754d,'paint',8,.207-i*.011);
      }
      const [cx,cy]=at(1);
      for(let n=0;n<16;n++) {
        const a=n*2.4,angle=.494+(n%5)*.38,len=2.149+k.r()*.661;
        const axis=[cx+.44*Math.sin(a),cy+.2*Math.cos(angle),.44*Math.cos(a)];
        const mid=[cx+Math.sin(a)*len*.589,cy+len*.486*Math.cos(angle),Math.cos(a)*len*.589];
        k.pipe([cx,cy,0],axis,.049,0x6b7839,'paint',6);
        spray(k,2,...mid,1.634,len,a,angle,n%3?0x9eb778:0xdbdd92);
      }
      for(let j=-1;j<=1;j++) k.cyl(cx+j*.221,cy-.137,.113,.162,.433,0x836733,'paint',8,.104);
    },0,0,s);
  }
  function tree(k,x,z,s,round,y=0,remote=false) {
    const frost=['village','station','lodge','glacier'].includes(k.name);
    const bark=k.theme.trunk||0x5d4536, color=frost?0x9cbdc7:0xb6dcbb;
    const count=remote?9:k.high?22:14;
    k.at(x,y,z,k.r()*turn,()=>{
      if(remote) k.cyl(0,1.309,0,.246,2.644,bark,'wood',7,.152);
      if (round) {
        k.cyl(0,2.617,0,.153,1.232,bark,'wood',9,.097);
        for(let j=0;j<7;j++) {
          const a=j*2.4,h=2.815+k.r()*.79,r=.721+k.r()*.293;
          const pos=[Math.sin(a)*r,h,Math.cos(a)*r];
          k.pipe([0,1.597+j*.084,0],pos,.101,bark,'wood',7,.043);
          for (let n=0;n<(remote?2:4);n++){
            const d=a+n*1.7;
            spray(k,0,pos[0]+.193*Math.sin(d),h+.203*n,pos[2]+.193*Math.cos(d),1.932,1.666,d,n===3?-1.067:-.511,
              j%2?0xe2eebc:0xb7dea1,k.r()*.53);
          }
        }
        for(let i=0;i<5;i++) spray(k,0,0,4.037,0,2.333,1.93,i*1.257,-.616,0xf3f6c8);
      } else {
        k.cyl(0,3.51,0,.149,3.432,bark,'wood',7,.039);
        for (let j=0;j<count;j++) {
          const t=j/count,angle=j*2.4,len=(1.2-t)*1.51;
          const h=2.475+2.921*t, z=Math.cos(angle)*len*.471, x=Math.sin(angle)*len*.471;
          if(!remote && j%3===0) k.pipe([0,h,0],[x,h-.392,z],.041,bark,'paint',5,.023);
          spray(k,1,x,h-.406,z,len*1.421,len*1.31+.23,angle,-.939,color,.18*Math.sin(j));
          if(frost && j%2===0) {
            const tip=Math.min(1.374,len);
            k.cyl(x,h-.264,z,.5*tip,.315*tip,0xb4d0e4,'snow',7,.051);
          }
        }
        for(let n=0;n<3;n++) spray(k,1,0,4.687,0,.765,1.793,n*PI/3,0,color);
      }
      if (!remote && k.high) k.detail(()=>{
        for(let i=0;i<4;i++){
          const a=i*1.57;
          k.pipe([.127*Math.sin(a),.747,.127*Math.cos(a)],[.412*Math.sin(a+.26),.037,.412*Math.cos(a+.26)],.108,bark,'wood',6,.032);
        }
        if(!frost) tuft(k,.139,.006,.153,.44,0xa2c382);
      });
    },0,0,s);
  }

  Object.assign(Art,{spray,tree,tuft,bush,palm});
  Art.dress.push(k=>{
    for (const [x,z,s,leaf] of k.def.trees||[]) {
      if(k.name==='village'&&x===0&&z===0&&Art.worlds.village) continue;
      const distant=k.name==='village'&&Math.max(Math.abs(x),Math.abs(z))>48;
      tree(k,x,z,s,leaf==='round',0,distant);
    }
  });
})();
