// Lantern Cross. All carriage coordinates are relative to the centre of
// an 18 m coach. Leave the original openings and solid glazing intact.
(function(){
  'use strict';
  const {Art}=window.LM, pi=Math.PI, sides=[-1,1];
  const ink=0x192337, steel=0x485767, teal=0x195052, brass=0xd09343;
  const ivory=0xffe8bb, gold=0xffbf56, white=0xfff4dc, timber=0x793e28;
  const lines=['SEABIRD','RED KITE','ORIOLE'], coats=[0x245588,0xac332e,0x287065];
  const tracks=[-15.8,-5.9,.5,10.4];
  Art.surfaces.push((name,def,[x,y,z,w,h,d,c,f])=>{
    if(name!=='depot')return;
    if(f&&[0xffd28a,0x24384f,0x1a1a1a,0xf4ead2,0x222222].includes(c)||f&&y>3&&c===0xf0d24a)return null;
    if(c===0x5d6670)return [y===1.2?steel:0x6d7679,y===1.2?'carpet':'deck'];
    if(c===0x33383d||c===0x2f6f9f)return [teal,'works'];
    if(c===0x4a5560)return [0x365258,'works'];
    if(c===0x8a8f96)return [0x969a94,'deck'];
    if(c===0x7a7a70)return [0x8e8176,'concrete'];
    if(d<=.11||w<=.11||h===.45){
      const line=[0x2f6fb3,0xd9483b,0x3c8f4a].indexOf(c);
      if(line>=0)return [coats[line],'works'];
    }
  });
  function bogies(k,x,z,len){
    for(const s of sides)k.at(x,0,z,s===1?0:pi,()=>{
      k.box(0,.814,1.406,len,.111,.221,ink);
      for(const a of sides){
        const u=a*(len/2-2);
        k.box(u,.53,1.234,3.07,.352,.194,steel);
        for(const b of sides){
          k.pipe([u+b,.401,1.231],[u+b,.401,1.378],.398,ink,'paint',10);
          k.pipe([u+b,.401,1.375],[u+b,.401,1.4],.199,steel,'paint',8);
        }
      }
    });
  }
  function coach(k,x,line,id){
    const z=tracks[line],col=coats[line];
    bogies(k,x,z,18);
    k.at(x,0,z,0,()=>{
      k.box(0,3.465,0,17.802,.085,2.807,ivory);
      k.box(0,1.226,0,17.84,.01,.659,0x854237,'carpet');
      for(const s of sides){
        k.box(s*3.39,3.715,0,3.99,.036,1.076,steel,'deck');
        for(let i=-5;i<=5;i++)k.box(s*3.39+i*.321,3.747,0,.125,.039,1.021,ink);
        k.at(0,0,0,s===1?0:pi,()=>{
          k.box(0,3.572,1.499,17.99,.102,.076,ivory);
          k.box(0,1.019,1.509,17.98,.064,.044,brass);
          k.box(0,3.312,-1.396,17.73,.193,.044,ivory);
          for(const u of [-6.8,0,6.8]){
            k.box(u,1.222,0,1.38,.019,3.104,steel,'deck');
            k.box(u,3.429,1.516,1.503,.067,.077,gold,'lit');
            for(const a of sides){
              k.box(u+.767*a,2.308,1.453,.119,2.198,.178,ivory);
              k.box(u+.889*a,2.183,1.561,.053,.701,.058,brass);
              k.box(u+.767*a,1.411,1.459,.122,.375,.195,ink);
            }
          }
          for(const a of sides){
            const q=a*3.4;
            k.window(q,2.648,1.501,4.263,.896,0,'night',ink,4);
            k.window(q,2.648,-1.397,4.263,.896,0,'glazing',timber,4);
            k.box(q,1.598,1.509,4.901,.529,.038,col,'works');
            k.sign(q,1.625,1.536,2.267,.334,lines[line]+'   /   '+id,null,ivory,0,false);
            k.box(q,3.346,-1.175,4.661,.048,.498,timber,'wood');
            k.box(q,3.389,-.938,4.694,.119,.048,brass);
            for(const v of [-1.81,1.81])k.box(q+v,3.372,-1.142,.041,.136,.462,ink);
            k.box(a*8.27,2.59,1.511,1.098,.644,.049,ink);
            k.sign(a*8.27,2.59,1.544,.961,.458,'C 0'+id,ink,gold);
          }
          // End vestibule, facing along the track.
          k.at(8.998,0,0,pi/2,()=>{
            for(const a of sides){
              k.box(a*.568,2.255,-.043,.119,2.123,.149,ivory);
              k.window(a*1.009,2.61,0,.531,.704,0,'lit',ink,1);
              k.pipe([a*1.091,1.665,0],[a*1.091,1.665,.071],.134,ink);
              k.pipe([a*1.091,1.665,.065],[a*1.091,1.665,.081],.098,0xff5138,'lit');
            }
            k.box(0,3.382,.003,1.254,.12,.081,ivory);
          });
        });
      }
      for(const u of [-6.8,-3.4,0,3.4,6.8]){
        k.box(u,3.39,0,1.845,.083,.343,ink);
        k.box(u,3.338,0,1.76,.042,.246,white,'lit');
        k.spill(u,2.463,0,ivory,.48,2.77,1.474,2.064);
      }
    });
  }
  function platforms(k){
    for(const z of tracks){
      for(let x=-55;x<56;x+=1.1){
        if(x>42.5&&x<46.5)continue;
        k.box(x,.064,z,.227,.097,2.462,timber,'wood');
      }
      k.hazard(-54.358,.68,z,2.219,.259,pi/2);
      for(const s of sides){
        k.box(s*64,3.6,z,3,7.2,5.35,steel,'stone');
        k.box(s*62.45,2.617,z,.17,5.243,4.474,ink);
        k.box(s*62.382,5.425,z,.16,.14,4.611,brass);
        k.halo(s*62.19,4.681,z,0xff9070,2.64,.699);
      }
    }
    for(const [i,z] of [-20.75,-10.85,5.45].entries()){
      for(const [lo,hi] of i?[[-36,2],[10,30]]:[[-36,30]]){
        const mid=(lo+hi)*.5;
        for(const s of sides){
          k.box(mid,4.612,z+s*2.441,hi-lo,.318,.144,teal);
          k.box(mid,4.69,z+s*2.526,hi-lo,.072,.036,brass);
        }
        for(let x=lo+2;x<=hi-1;x+=8){
          k.truss(x,4.361,z,4.815,.431,.136,teal,6,pi/2);
          for(const s of sides)k.lamp(x,4.15,z+1.55*s,1.376,0,white,.41,pi/2);
        }
      }
      for(let x=-34;x<=28;x+=8){
        if(x===-2||x===6)continue;
        k.box(x,1.548,z,.397,.709,.397,teal);
        k.box(x,1.926,z,.431,.081,.431,brass);
        for(const s of sides){
          k.beam([x,3.461,z],[x,4.465,z+s*1.532],.115,teal);
          k.at(x,0,z,s*pi/2,()=>{
            k.board(0,3.883,.153,1.828,.487,'TRACK   0'+(i+1),0,ink,ivory,true);
            k.sign(0,2.751,.128,.23,.312,''+(i+1),ivory,ink,0,false);
          });
        }
      }
      for(const s of sides){
        if(!i&&s<0)continue;
        k.box(-5,.926,z+3.252*s,89.975,.155,.04,teal);
        for(let x=-49;x<40;x+=1.5)k.box(x,1.232,z+3*s,.081,.015,.362,ink);
      }
    }
    for(let j=0;j<8;j++){
      const z=-21.5+j*5;
      k.box(1.6,8.504,z,3.341,.214,.132,teal);
      k.lamp(1.6,8.32,z,1.17,0,white,.603,pi/2);
      for(const s of sides)k.box(1.6+s*1.343,6.012,z,.088,.022,4.98,brass);
    }
    for(const [z,title] of [[-10.85,'02'],[5.45,'03'],[14.9,'YARD']])
      k.board(.164,6.602,z,1.307,.572,title,pi/2,ink,gold);
  }
  function terminal(k){
    for(const s of sides){
      k.at(0,0,-31,s===1?0:pi,()=>{
        k.box(0,10.181,7.26,36.76,.397,.392,teal);
        k.box(0,9.952,7.324,36.703,.113,.319,ivory);
        k.box(0,5.781,7.061,35.992,.38,.242,teal);
        k.box(0,5.553,7.093,35.996,.079,.296,brass);
        if(s===-1)k.board(0,4.61,7.161,10.01,1.191,'LANTERN   CROSS',0,teal,ivory,true);
        k.clock(0,12.778,.598,1.736,0,ink,ivory,8);
        for(const a of sides){
          for(const u of [3.274,11.01,17.647]){
            k.box(u*a,5.279,7.081,.482,10.55,.249,0xa66442,'brick');
            k.box(u*a,.468,7.141,.612,.95,.352,0x978779,'stone');
          }
          for(const u of [6,9,13,16])k.window(u*a,7.967,7.014,1.965,2.495,0,'lit',teal,3);
          for(const u of s===1?[4.91,13,16]:[5.5,9,13,16])k.window(u*a,2.287,7.012,1.938,2.511,0,'lit',teal,3);
          k.box(a*2.993,12.801,.536,1.77,3.065,.105,teal);
          for(let j=-1;j<=1;j++)k.box(a*2.961,12.8+j*.32,.601,1.321,.102,.051,brass);
        }
      });
      k.at(s*17.802,0,-31,s>0?-pi/2:pi/2,()=>{
        for(const x of [-4,0,4])k.window(x,8.089,.024,2.42,2.338,0,'out',teal,3);
        k.bulletin(0,2.13,0,3.884,1.944,0,'LANTERN CROSS',4);
      });
      k.board(s*8,4.277,-24.254,3.121,.658,'PLATFORMS',pi,teal,white,true);
      k.board(s*8,4.277,-23.988,3.121,.658,'TICKETS',0,teal,white,true);
      k.board(s*3.321,.617,-27.523,2.717,.428,s>0?'TICKETS':'ENQUIRIES',pi,teal,ivory);
      for(let j=0;j<4;j++){
        const x=s*(2.26+4.36*j);
        k.box(x,5.491,-31,.214,.43,13.63,timber,'wood');
        k.box(x,9.741,-31,.175,.453,13.63,teal);
        k.window(x,8.063,-37.788,2.528,2.354,0,'out',timber,3);
      }
    }
    k.box(0,14.836,-31,8.334,.218,1.432,teal);
    k.board(0,4.144,-24.238,10.72,1.841,'',pi,ink,brass);
    for(const [i,row] of ['DEPARTURES               LINE    TIME','HARBOR EXPRESS       01    08.15','ROSE JUNCTION          02    08.32','GARDEN LOCAL           03    08.49'].entries())
      k.sign(0,4.778-i*.426,-24.385,9.967,.361,row,ink,i?gold:white,pi,true);
    k.board(1.6,9.031,-24.221,4.392,.692,'TRACKS  1 – 3',pi,teal,ivory,true);
    k.board(-7.2,8.43,-24.222,5.51,.834,'THE  LANTERN  CAFÉ',pi,timber,ivory);
    k.clock(9,8.337,-24.255,1.064,pi,teal,white,8);
    k.box(0,.037,-32.78,4.42,.029,9.557,0x823b37,'carpet');
    for(const s of sides)k.box(2.077*s,.061,-32.781,.076,.018,9.484,brass);
  }
  function yard(k){
    for(const x of [4.2,17.2,30.2])bogies(k,x,10.4,12.4);
    // The hanging load is offset a full bay from its neighbour. Cantilever
    // from that stack so the walkable path underneath stays open.
    for(const x of [5.36,10.64]){
      k.box(x,2.537,25.425,.247,.122,5.014,steel);
      k.box(x,2.478,26.596,.261,.044,2.515,gold);
      k.box(x,3.901,25.303,.217,2.83,.197,ink);
      k.beam([x,5.26,25.294],[x,2.52,23.044],.161,steel);
    }
    for(const b of k.def.boxes){
      const [x,y,z,w,h,d,c,f]=b;
      if(h===2.6&&Math.max(w,d)===6){
        Art.freightDetail(k,x,y,z,6,h,2.4,c,w>d?0:pi/2,'L C   /   '+Math.round(x*10),false);
      }else if(h===.7&&w===.13){
        k.box(x,2.22,z,.157,.179,.746,ivory,'carpet');
        k.box(x+.078,1.931,z,.034,.258,.648,ink);
      }else if(!f&&h===1.1&&Math.min(w,d)===.15){
        k.box(x,y+h,z,w+.065,.077,d+.065,brass);
      }else if(!f&&h<=6)Art.guardTrim(k,b,gold);
    }
    k.board(29.99,3.112,25,2.395,.614,'SIGNAL   05',-pi/2,teal,ivory);
    k.board(-30,5.712,25.998,8.169,1.148,'PARCELS    /    04',pi,teal,white,true);
    for(const x of [-41,-36,-25,-20]){
      k.window(x,5.644,25.992,3.085,1.664,pi,'lit',ink,4);
      k.window(x,5.644,26.211,3.085,1.664,0,'out',ink,4);
    }
    for(const x of [-42,-34,-26,-18]){
      k.truss(x,6.671,34,15.476,.917,.257,steel,13,pi/2);
      k.lamp(x,6.143,34,2.243,0,white,.731,pi/2);
    }
    k.board(-30,2.134,41.773,5.466,.812,'SORTING   /   B',pi,ink,gold);
    k.board(33,2.513,21.984,4.146,.742,'SIGNAL   05',pi,teal,ivory);
    k.window(32.103,5.8,21.994,2.987,1.58,pi,'lit',teal,4);
    k.window(33,5.8,28.017,4.718,1.58,0,'lit',teal,5);
    k.window(32.103,5.8,22.213,2.987,1.58,0,'out',teal,4);
    k.window(33,5.8,27.785,4.718,1.58,pi,'out',teal,5);
    for(const a of sides){
      k.window(33+3.009*a,5.8,25,4.728,1.58,a*pi/2,'lit',teal,5);
      k.box(50,10.568,29.5+2.521*a,6.126,.201,.087,ink);
      k.beam([48,1,29.5+a*1.5],[52,8.97,29.5+a*1.5],.182,timber);
      k.beam([52,1,29.5+a*1.5],[48,8.97,29.5+a*1.5],.182,timber);
    }
    k.backdrop(()=>{
      k.box(0,-.498,0,184,.613,168,steel,'concrete');
      for(let j=0;j<26;j++){
        const a=j*pi/13;
        Art.tower(k,78*Math.cos(a),69*Math.sin(a),8+k.r()*8,34+21*k.r(),j%3===0?0:2);
      }
    });
  }
  function build(k){
    for(const [id,[x,line]] of [[-35,0],[-16.5,0],[-35,1],[14,1],[32.5,1],[-21,2]].entries())coach(k,x,line,id+1);
    platforms(k);terminal(k);yard(k);
  }
  Art.worlds.depot={sky:['inland',0x62547d,0x864d49,-.17,2,1.417,.329,1],
    light:{sun:[0xffc687,.86,[15,11,-13]],hemi:[0xffebd4,0x8886b3,.879],fog:[0xf5b58d,48,169]},build};
})();
