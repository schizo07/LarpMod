// Every course runs towards +Z. Derive the landings, rebates, control panels
// and race numbers from the same slabs, windows and trap extents players see.
(function () {
  'use strict';
  const { Art }=window.LM, PI=Math.PI, side=[-1,1];
  const black=0x151c2b, iron=0x3a4456, amber=0xffbe43, ivory=0xf1ebd8;
  const themes = Art.courses = {};
  const track = (x,y,z,w,h) => y===-1 && Math.abs(x)<4 && h<4 && z>=-5;
  Art.surfaces.push((name,def,b,kind) => {
    const a=themes[name];
    if (!a) return;
    const [x,y,z,w,h,,c,f]=b;
    if (f===1) {
      // Keep stop line, chequered stripe, header, team bands and arena caps.
      if (x<=-20 && y>=0 && z>def.arena.c[1]-15 && z<def.arena.c[1]+15) return;
      if (z>=def.courseEnd && (h<=.05 || y===3.6)) return;
      return null; // bespoke outer scenery takes the place of the stock kit
    }
    if (name==='orbit' && z===-10.2) return null;
    if (track(x,y,z,w,h)) return z===-5 && a.runner ? a.runner : [w<4?a.beam:a.path,a.tread];
    if (x===7.3 && y===2.2) return [a.walk,a.tread];
    if (x===5 && y===2.5 && h<1) return [a.rail,'metal'];
    if (kind==='metal' || x===5 || x===9.6 || x===7.3) return [c,a.skin];
  });

  function landing(k,a,[x,y,z,w,h,d]) {
    const top=y+h, gap=w<4.05, stone=a.skin==='stone', edge=gap?a.rail:a.edge;
    const lane=d>.62 && w>=1.2;
    for (const s of side) {
      const px=x+s*(w/2-.064);
      k.box(px,top+.008,z,.11,.016,d-.014,edge);
      k.box(px-s*.084,top+.007,z,.025,.013,d-.014,black);
      k.box(x+s*(w/2+.014),top-.076,z,.048,.147,d-.018,a.iron);
      k.box(x+s*(w/2+.04),top-.069,z,.026,.039,d-.064,a.lens,'lit');
      if (lane) {
        for(const dz of side) k.box(px,top+.018,z+dz*(d/2-.17),.145,.011,.123,black);
      }
      if (gap || z===-5 || !lane) {
        const pz=z+s*(d/2-.044);
        k.box(x,top+.009,pz,w-.27,.017,.077,edge);
        k.box(x,top-.112,pz+s*.065,w-.018,.185,.062,a.iron);
        k.box(x,top-.087,pz+s*.105,w*.7,.056,.013,a.lens,'lit');
        if (!stone && d>1) {
          k.box(x,top-.41,pz+s*.074,w-.34,.29,.09,black);
          for (let j=-2;j<=2;j++) k.box(x+w*.131*j,top-.39,pz+s*.127,w*.081,.187,.028,a.iron);
        }
      }
    }
    if (gap && !stone) {
      k.box(x,y-.08,z,w*.79,.16,d*.84,black);
      k.box(x,y-.18,z,w*.62,.065,d*.61,a.rail);
    }
  }

  function operator(k,a) {
    const end=k.def.courseEnd, cz=(end-5)/2, len=end+13;
    const ruin=a.skin==='stone', timber=a.skin==='wood';
    // Interior and exterior ledges, cable tray, ceiling rails and conduits
    // leave the original clear height and full-width operator viewports.
    for (const x of [4.78,9.84]) {
      for(const y of [2.29,5.55]) k.box(x,y,cz,.23,.31,len+.07,a.iron,a.skin);
      k.box(x-.128,2.34,cz,.03,.043,len,a.lens,'lit');
    }
    for (const x of [5.48,9.24]) {
      k.box(x,2.514,cz,.16,.022,len-.6,a.rail);
      k.box(x,5.33,cz,.2,.134,len-.5,a.iron);
    }
    for (const y of [2.71,3.53,5.03]) k.box(9.414,y,cz,.081,.12,len-.5,a.iron);
    if (!ruin) {
      for (const [x,y,r,c] of [[8.89,5.15,.109,a.rail],[8.63,5.23,.072,iron],[9.16,5.03,.085,black],[4.55,2.07,.085,a.iron]])
        k.pipe([x,y,-8.65],[x,y,end+3.64],r,c,'paint',8);
    }
    for(let z=-8.15, i=0; z<end+3; z+=5.4,i++) {
      k.box(9.366,3.95,z,.142,2.83,.172,a.iron);
      k.box(7.28,5.26,z,4.16,.11,.15,a.iron);
      if (i%2===0) {
        k.lamp(7.18,5.162,z,1.42,0,a.glow,.69,PI/2);
        k.spill(7.06,2.53,z,a.glow,.43,3,2.2,4);
      }
      if (i%3===0 && z<end-1) {
        k.sign(9.39,4.11,z+1.5,1.88,.56,a.tag,black,a.glow,-PI/2);
        k.vent(9.388,3.17,z+1.5,1.56,.41,-PI/2,5);
      }
    }
    // The beams supporting the booth sit outside the separation wall.
    for(let z=-7;z<end+2;z+=10) {
      k.box(6.28,.66,z,.82,3.11,.74,a.iron,a.skin);
      k.box(6.28,1.94,z,2.55,.39,1.23,a.iron);
      k.beam([5.02,2.06,z],[6.21,.5,z],.23,a.rail);
      if (ruin || timber) {
        k.box(6.28,-4,z,1.03,7.66,1,a.iron,a.skin);
      } else k.truss(7.31,.36,z,9.9,.49,.45,iron,9,PI/2);
    }
    for (let z=-8;z<end+2.9;z+=4.2) {
      const near=k.def.traps.some(t=>Math.abs(t.btn[1]-z)<1.64);
      if (near) continue;
      k.box(4.77,3.95,z,.19,2.94,.194,a.iron);
      k.box(4.655,3.95,z,.058,2.28,.061,a.rail);
      k.box(4.64,5.21,z,.24,.25,.26,a.iron);
      if(!ruin && !timber && z>1 && z<end && z%16<5 && !k.def.traps.some(t=>Math.abs(t.btn[1]-z+.99)<1.97)) {
        k.vent(4.817,4.25,z-.99,1.26,.78,-PI/2);
      }
    }
    for (const [i,t] of k.def.traps.entries()) {
      const [,z]=t.btn, id=String(i+1).padStart(2,'0'), text=id+'  /  '+t.kind.toUpperCase();
      for (const s of side) {
        const x=5+s*.193;
        k.at(x,2.5,z,s*PI/2,()=>{
          for(const dx of side) {
            k.box(1.346*dx,1.3,0,.157,2.58,.15,a.iron);
            k.box(1.318*dx,1.26,.086,.038,1.82,.023,a.lens,'lit');
          }
          k.box(0,.271,.006,2.72,.105,.153,a.rail);
          k.box(0,2.293,0,2.72,.147,.155,a.iron);
          k.sign(0,2.61,.06,2.31,.4,text,black,a.glow);
          k.lamp(0,2.195,.029,.76,0,a.glow,.73);
        });
      }
      k.box(5.75,3.018,z,.517,.912,.532,a.iron,'works');
      k.box(5.75,2.582,z,.69,.154,.684,black);
      k.box(5.75,3.54,z,.617,.113,.617,a.rail);
      k.console(6.027,3.243,z,.435,.209,id+' ARM',PI/2);
      k.hazard(6.027,2.862,z,.48,.107,PI/2);
      k.box(9.411,4.24,z, .08,1.2,2.82,a.iron,a.skin);
      k.console(9.34,4.23,z,2.41,.91,'LINK  '+text,-PI/2);
      k.spill(9.13,4.14,z,a.lens,.52,2,2,2.3);
    }
  }

  function machinery(k,w,a) {
    for (const t of w.traps) {
      const {zone:[x1,x2,z1,z2],kind}=t.def, z=(z1+z2)/2,d=z2-z1,y=t.top;
      const width=x2-x1;
      for (const s of side) {
        const x=(width/2-.106)*s;
        k.box(x,y+.027,z,.196,.053,d+.212,black);
        k.box(x,y+.058,z,.079,.018,d-.045,0xff6836,'lit');
        for (const dz of side) {
          k.box(x,.084,z+dz*d*.5,.247,.145,.281,a.iron);
          k.box(x,.161,z+dz*d*.5,.146,.017,.148,amber,'lit');
          k.halo(x,.198,z+dz*d*.5,0xff7533,.82,.57);
        }
      }
      if (kind!=='drop') {
        for (const s of side) {
          k.hazard(0,y+.025,z+s*(d*.5+.121),width-.43,.226,0,-PI/2);
        }
      }
      if (kind==='fire') {
        k.box(0,y+.01,z,width-.41,.019,d,0x555261,'deck');
        for(let x=x1+.4;x<x2;x+=.8)for(let v=z1+.4;v<z2;v+=.8){
          k.cyl(x,y+.032,v,.174,.024,0x94503a,'paint',8);
          k.cyl(x,.063,v,.063,.008,0xe65b28,'lit',8);
        }
        k.spill(0,0,z,0xff6329,.36,4,2,d);
      }
      if (kind==='spike') {
        for(let x=x1+.59;x<x2-.3;x+=.6) k.box(x,y+.017,z,.052,.021,d,0x8a8e99);
        for(let v=z1+.59;v<z2-.3;v+=.6) k.box(0,y+.014,v,width-.39,.019,.054,0x8a8e99);
      }
      // Move stripes and warning plates with the *same* animated part, so
      // nothing reads as solid across an open trap, even during its shake.
      const carrier=t.slab||t.blk||t.bar;
      if (carrier) {
        const mk=new Art.SetBuilder(k.name,k.def,k.theme);
        if (t.slab) {
          mk.box(0,.113,0,width-.45,.012,d-.38,0x9f433e,'deck');
          for(const s of side) {
            mk.box(0,.124,s*(d*.5-.286),width-.45,.014,.12,amber);
            mk.box(s*.045,.125,0,.033,.017,d-.62,black);
          }
          mk.sign(0,.138,0,1.37,.497,'DROP',black,ivory,PI,-PI/2);
        } else {
          const h=t.blk?1.2:1.4, span=t.blk?d-.1:.5;
          for (const s of side) {
            mk.hazard(0,t.blk?-.19:-.282,s*(span*.5+.016),width-.28,.356,s<0?PI:0);
            mk.box(0,h*.43,s*(span*.5+.031),width-.16,.133,.103,black);
            mk.box(0,h*.43,s*(span*.5+.086),width*.4,.035,.023,0xff7241,'lit');
          }
        }
        mk.finish(carrier);
      }
    }
  }

  function terminals(k,a) {
    const end=k.def.courseEnd,[mx,mz]=k.def.arena.c;
    // A continuous, mirrored apron around the same duel cover. Nothing in
    // the lanes, even the floodlights sit above the existing perimeter.
    k.at(mx,0,mz,0,()=>{
      for(const s of side) {
        const team=s<0?0x4daeff:0xff655e;
        k.at(0,0,s*14,s<0?0:PI,()=>{
          k.box(0,3.92,.066,17.96,.092,.109,team,'lit');
          k.sign(0,2.55,.043,3.26,.95,s<0?'ALPHA':'BRAVO',black,team);
          for(const x of [-7,-3,3,7]) {
            k.box(x,2.25,.093,.24,4.55,.21,a.iron);
            k.lamp(x,3.44,.238,.69);
          }
          k.truss(0,4.91,0,18,.66,.42,a.iron,20);
        });
        k.at(9*s,0,0,-s*PI/2,()=>{
          for(const x of [-11,-5.5,0,5.5,11]) {
            k.box(x,2.2,.055,.22,4.42,.135,a.iron);
            k.box(x,.46,.092,.39,.92,.207,a.iron);
            k.box(x,2.86,.141,.052,1.22,.028,a.lens,'lit');
            k.spill(x,2.7,.22,a.lens,.54,2,2.7,1.6);
          }
          k.truss(0,4.91,0,28,.66,.42,a.iron,30);
        });
        k.box(0,.011,s*7.4,16,.021,.052,team);
        k.box(s*7.94,.012,0,.048,.022,23,ivory);
        k.sign(0,1.84,9.375*s,2.53,.61,a.tag,black,team,s<0?0:PI);
        for(const x of [-5.6,5.6]) k.box(x,.948,s*5,2.22,.094,.735,team);
      }
    });
    // Collection bay inside the finish chamber
    for (const s of side) {
      k.at(s*4.083,0,end+5,-s*PI/2,()=>{
        for (const x of [-4.3,-1.52,1.52,4.3]) {
          k.box(x,1.813,0,.177,3.625,.107,a.iron);
          k.box(x,1.498,.067,.043,2.98,.046,a.rail);
        }
        k.box(0,.245,0,9.75,.34,.082,a.iron,a.skin);
        k.box(0,3.477,0,9.96,.23,.14,a.iron);
        k.box(0,3.346,.063,9.55,.049,.042,a.lens,'lit');
        k.console(0,1.897,.068,2.48,1.14,'FINAL   /   '+a.tag);
        k.lamp(0,2.71,.128,1.53,0,a.glow);
        for (const x of [-2.88,2.88]) k.vent(x,1.135,.03,1.514,.627);
      });
    }
    k.hatch(0,.034,end+9.985,2.452,2.16,PI,a.walk,'',a.rail);
    k.sign(0,3.135,end+9.625,6.66,1,'FINISH',black,0x7effc9,PI);
    k.truss(0,4.11,end+.22,9.1,.56,.64,a.iron,15);
    k.sign(0,4.11,end-.131,4.9,.636,'END  /  '+a.tag,black,a.glow,PI);
    for (const s of side) {
      k.box(s*4.28,1.87,end+.2,.288,3.76,.43,a.iron);
      k.box(s*4.28,1.87,end-.04,.074,3.5,.06,0x67ffb1,'lit');
      k.lamp(s*3.15,2.43,end+9.87,.77,PI);
      k.spill(s*3.15,.24,end+8.93,0x78ffe7,.55,2.8);
    }
    if (k.name!=='orbit') {
      k.sign(0,2.22,-9.915,5.68,1.09,k.def.title.toUpperCase(),black,a.glow);
      k.truss(0,3.68,-9.922,8.9,.46,.41,a.iron,13);
      for(const x of [-3.68,3.68]) {
        k.box(x,1.99,-9.99,.26,3.98,.21,a.iron);
        k.lamp(x,2.89,-9.8,.74);
      }
    }
  }
  Art.dress.push((k,w)=>{
    const a=themes[k.name];
    if (!a) return;
    for (const b of k.def.boxes) if (!b[7] && track(...b)) landing(k,a,b);
    operator(k,a);
    machinery(k,w,a);
    terminals(k,a);
  });
})();
