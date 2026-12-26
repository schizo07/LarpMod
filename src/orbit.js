// Waystation 07 — a passenger lift on the sunward side, transfer pods,
// a courier, an ore carrier and a trail of small communications satellites.
(function () {
  'use strict';
  const { Art }=window.LM, T=window.THREE;
  const PI=Math.PI, sides=[-1,1], ice=0xa6e9ff, blue=0x36b9fe, brass=0xe99b40;
  const ivory=0xe7e2cd, white=0xfbf8ed, ink=0x161a28, base=0x343a52, steel=0x797f96;
  const support=0x424964, trim=0xa6adbf, hot=0xffcc77;
  Art.courses.orbit={
    tag:'ORBIT 07',path:0x979eb2,beam:0x889dc0,walk:0x757884,edge:0xe9e5cd,
    skin:'alloy',tread:'deck',iron:support,rail:brass,lens:ice,glow:hot,runner:[0x493870,'carpet']
  };
  Art.worlds.orbit={
    sky:['orbit',0x060615,0x060c1a,.218,1,1.94,.519,.86],pit:true,
    light:{hemi:[0xe0e8ff,0x655787,.76],sun:[0xfff1d7,.83,[-18,14,6]],fog:[0x172046,34,157]},
    build(k) {
      lobby(k);
      rings(k);
      fleet(k);
      // The duel room reads as a docked barge from outside the raceway.
      const [ax,az]=k.def.arena.c;
      k.at(ax,0,az,0,()=>{
        for(const s of sides) {
          if (s===1) k.box(0,-1.18,0,16.54,.31,26.2,base,'works');
          k.box(0,-1.82,s*8.43,14.76,1.01,6.41,steel,'alloy');
          k.box(0,-2.351,s*8.43,13.1,.189,4.8,base);
          k.box(0,-2.491,s*8.43,8.3,.136,2.11,blue,'lit');
          for(const x of [-7.2,-3.6,0,3.6,7.2]) {
            k.plate(x,1.87,s*14.45,3.17,3.66,.33,steel,'alloy');
            k.box(x,2.74,s*14.689,2.49,.534,.142,ink);
            k.box(x,2.819,s*14.768,2.03,.087,.046,ice,'lit');
          }
          for(let z=-12.5;z<14;z+=3.11) {
            k.box(s*9.43,1.951,z,.245,4.09,.294,trim);
            k.box(s*9.461,.14,z,.376,.416,.539,brass);
          }
        }
      });
    }
  };

  function lobby(k) {
    // Everything is recessed into the end wall. The glazing, desk edge and
    // threshold terminate at its original plane, behind even the back row.
    k.at(0,0,-10,0,()=>{
      k.box(-1.76,1.996,-.344,5.51,4,.25,0xe5e7eb,'alloy');
      k.box(2.76,.406,-.34,3.51,.817,.26,0xb3bac5,'works');
      k.box(2.762,3.73,-.34,3.51,.54,.26,0xb3bac5,'alloy');
      k.box(0,4.047,-.27,9.21,.19,1.16,steel,'works');
      k.box(0,3.858,.157,9.15,.226,.21,base,'works');
      k.box(0,3.739,.251,9.19,.036,.136,ivory);
      k.box(0,3.638,.155,8.81,.049,.091,ice,'lit');
      k.box(0,-.479,-.53,9.12,1.009,1.14,base,'alloy');
      for (const x of [-4.47,-2.25,.988,4.471]) {
        k.box(x,1.949,-.112,.171,3.93,.288,support);
        k.box(x,1.961,.047,.076,3.92,.051,trim);
        for(const y of [.23,1.13,2.94,3.61]) k.box(x,y,.077,.175,.055,.044,base);
      }
      for (const s of sides) {
        k.pipe([s*4.34,.15,-.061],[s*4.34,3.77,-.061],.047,brass);
        k.box(s*4.304,.112,.036,.472,.259,.222,ink);
        k.lamp(s*4.304,.299,.015,.392);
        k.spill(s*3.85,.1,.03,hot,.82,2.32);
        k.box(s*3.688,.013,5,.025,.015,9.99,brass,'lit');
        k.box(s*3.628,.012,5,.044,.019,9.99,ink);
      }
      for (const z of [.48,9.53]) {
        k.box(0,.019,z,7.39,.014,.042,hot);
        k.box(0,.016,z+.06,7.39,.011,.023,ink);
      }
      // Orbit Line emblem cut into the lift's ivory enamel.
      k.print(-.711,1.044,-.029,.971,.267,'line',c=>{
        c.fillStyle='#21263c';c.fillRect(0,0,512,128);
        c.strokeStyle='#fdb450';c.lineWidth=9;
        c.beginPath();c.ellipse(72,64,57,21,-.59,0,Math.PI*2);c.stroke();
        c.fillStyle='#fff4e0';c.beginPath();c.arc(72,64,29,0,Math.PI*2);c.fill();
        c.font='bold 57px Arial';c.fillText('ORBIT LINE',146,84,348);
      });
      k.hatch(-.711,.034,-.18,1.791,2.588,0,0xc5c6c7,'LIFT   07',brass);
      // Ribbed cargo shutter and inspection track
      k.box(-3.34,1.328,-.16,1.71,2.64,.13,ink);
      for (let i=0;i<13;i++) {
        const x=-4.057+i*.12;
        k.box(x,1.36,-.059,.111,2.433,.064,i%3?0x8f9297:0x697687,'works');
      }
      for (const x of [-4.167,-2.487]) k.box(x,1.38,-.019,.109,2.757,.123,base);
      k.box(-3.33,2.676,-.026,1.84,.258,.173,steel,'works');
      k.hazard(-3.33,2.672,.072,1.78,.185);
      k.box(-3.33,.121,.012,1.63,.148,.136,brass);
      k.console(-3.33,3.295,-.138,1.54,.351,'FREIGHT   /   C');
      k.lamp(-3.33,2.936,-.081,.77);
      for(const y of [1.212,1.279]) k.pipe([.49,y,-.153],[1.037,y,-.153],.024,steel);
      k.vent(.581,2.43,-.17,.46,.32,0,4);
      // Window mullions, work surface, drawer cabinet, desk lamp and books
      k.box(2.74,.869,-.373,3.45,.128,.68,steel,'works');
      k.box(2.74,.943,-.081,3.48,.041,.13,ivory);
      for(const x of [1.195,2.855,4.294]) k.box(x,2.252,-.497,.064,2.623,.114,trim);
      k.box(2.74,2.913,-.485,3.43,.071,.101,trim);
      k.box(2.718,.781,-.36,3.13,.104,.717,0x643e2f,'wood');
      k.box(2.718,.828,-.006,3.167,.035,.042,ivory);
      k.box(2.67,.385,-.087,.746,.738,.154,base);
      for(let j=0;j<3;j++){
        const y=.178+j*.22;
        k.box(2.67,y,.015,.681,.204,.061,0xa5967d,'works');
        k.box(2.67,y+.038,.062,.18,.032,.028,ink);
        k.box(2.67,y+.051,.074,.145,.012,.021,ivory);
      }
      for (const x of [1.277,4.143]) k.box(x,.421,-.04,.066,.81,.086,ink);
      k.console(1.941,1.278,-.166,1.129,.518,'DOCK   /   B-07');
      k.box(1.94,.95,-.163,.078,.25,.065,ink);
      for(let i=0;i<6;i++) {
        const h=.234+.18*k.r();
        k.box(2.94+i*.089,.965+h/2,-.203,.077,h,.188,[0x324662,brass,0x844937,ivory][i%4],'paint',0,0,i===5?-.136:0);
      }
      k.plant(3.864,.963,-.265,.804);
      k.lamp(2.074,1.917,-.333,.69,0,hot,.75,.37);
      k.box(2.074,2.399,-.428,.039,.945,.043,base);
      k.sign(2.731,3.434,-.115,3.282,.393,'ORBIT    /    TRANSFER',ink,ice);
      k.spill(.56,2.36,.013,0x9bcdff,.58,1.4,2.6,2);
      k.spill(-1.12,1.3,.9,hot,.41,2.7,2,3.7);
      // Wayfinding painted into the runner mat.
      k.print(0,.021,7.85,3.41,.92,'depart',c=>{
        c.fillStyle='#ede6c9';c.font='900 66px Arial';c.textAlign='center';
        c.fillText('DEPARTURES',256,112,474);
        for(let i=0;i<3;i++) {
          const x=163+i*93;
          c.beginPath(); c.moveTo(x-35,42); c.lineTo(x,9); c.lineTo(x+35,42);
          c.lineTo(x+17,42); c.lineTo(x,27); c.lineTo(x-17,42); c.fill();
        }
      },PI,-PI/2);
      k.box(0,.027,9.773,5.83,.027,.288,0x464258,'deck');
    });
    // A transfer tube and gridded solar wing visible through the office bay
    k.at(9.47,-3.22,-20.71,-.36,()=>{
      pod(k,7.4);
      k.pipe([0,0,0],[0,8.15,0],.181,steel);
      wing(k,0,6.19,0,6.41,2.41);
    });
    satellite(k,-3.93,4.58,-24.75,1.42,.54,.3);
    k.at(-6.589,1.42,-10.9,0,()=>wing(k,0,0,0,3.98,5.934));
  }

  function rings(k) {
    const end=k.def.courseEnd;
    for(let z=0,i=0;z<end;z+=16,i++) {
      const large=i%3===0;
      k.at(-.23,0,z,0,()=>{
        // Octagonal pressurised ribs. Leave the centre above 5.8m open.
        for(const s of sides) {
          const x=s*4.437, inside=s*3.06;
          k.box(x,.643,0,.314,8.079,.757,steel,'alloy');
          k.box(x,-.21,0,.593,1.46,1.028,base,'works');
          k.box(x,.36,0,.594,.179,1.052,brass);
          k.box(x,2.394,-.305,.224,3.048,.184,base);
          k.box(x,2.393,-.428,.064,2.84,.074,ice,'lit');
          k.beam([x,4.63,0],[inside,6.152,0],.481,trim,'alloy',.754);
          k.beam([x-.193*s,4.53,-.404],[inside-.088*s,5.954,-.404],.089,ice,'lit');
          k.beam([x,-3.26,0],[inside,-4.55,0],.37,steel,'paint',.641);
          k.box(x,4.567,0,.464,.375,.849,base);
          k.box(x,4.582,-.46,.292,.166,.099,brass);
          k.lamp(x,1.02,-.39,.303,0,hot,.796);
          k.spill(x*.837,.18,-.3,hot,.623,2.86);
          for(const y of [1.269,3.734]) k.box(x,y,0,.422,.125,.825,base);
          k.box(x,4.914,0,.14,1.02,.494,base);
          k.pipe([x+.222*s,-2.89,0],[x+.222*s,4.6,0],.058,brass);
        }
        k.box(0,6.16,0,6.238,.362,.784,base,'alloy');
        k.box(0,6.042,-.42,6.042,.065,.069,trim);
        k.box(0,5.941,0,4.651,.093,.304,ice,'lit');
        k.box(0,-4.55,0,6.31,.233,.681,steel);
        if (large) {
          k.truss(0,6.676,0,8.61,.536,.561,steel,13);
          k.plate(0,6.189,-.443,3.891,.855,.236,ink);
          k.sign(0,6.207,-.58,3.5,.632,i===0?'ORBIT   /   07':'SECTOR    0'+(i/3+1),ink,ivory,PI);
          for(const s of sides) k.lamp(s*2.414,6.253,-.478,.685,PI,ice);
        }
      });
    }
    // Two pressure lines and service brackets below the running surface
    for(const s of sides) {
      const x=s*4.213;
      for(const [y,r,c] of [[-1.57,.182,steel],[-1.93,.113,brass]]) k.pipe([x,y,-9],[x,y,end+4],r,c);
      for(let z=-8;z<=end;z+=4) {
        k.box(x,-1.743,z,.517,.738,.214,base);
        k.box(x,-1.29,z,.237,.163,.222,ice,'lit');
      }
    }
    k.pipe([4.363,-.027,-9],[4.363,-.027,end+1],.073,steel);
    for (let z=-7;z<end;z+=7) {
      k.beam([4.078,.009,z],[4.24,-1.736,z],.137,base);
      k.at(4.053,.245,z,-PI/2,()=>{
        k.box(0,0,0,1.066,.521,.433,base,'works');
        k.box(0,.223,0,1.084,.063,.473,trim);
        k.lamp(0,.013,.226,.744,0,ice,.356);
      });
    }
    for(const z of [2.882,44.52,79.95,118.23,160.68]) {
      if (k.def.traps.some(t=>Math.abs(z-t.btn[1])<2.93)) continue;
      k.at(4.718,3.948,z,-PI/2,()=>{
        k.plate(0,0,.066,3.066,1.617,.197,base);
        k.console(0,0,.231,2.77,1.251,'ORBITAL  /  07');
      });
    }
  }

  function wing(k,x,y,z,w,h) {
    k.box(x,y,z,w+.092,h+.082,.114,base);
    for (const s of sides) {
      k.box(x+s*w/2,y,z,.077,h+.124,.143,trim);
      k.box(x,y+s*h/2,z,w,.064,.142,trim);
      k.print(x,y,z+s*.061,w,h,'cells',c=>{
        const grad=c.createLinearGradient(16,0,445,104);
        grad.addColorStop(0,'#101a34'); grad.addColorStop(.54,'#244897');grad.addColorStop(1,'#121e43');
        c.fillStyle=grad; c.fillRect(0,0,512,128);
        for(let j=0;j<32;j++) {
          c.fillStyle=j%8?'#4a69a1':'#c79150';c.fillRect(j*16,0,j%8?.85:3,128);
        }
        c.fillStyle='#6380ae';for(let j=0;j<8;j++)c.fillRect(0,j*16,512,1.5);
        c.fillStyle='#0b1433';c.fillRect(0,61,512,5);
      },s<0?PI:0,0,true);
    }
  }

  function satellite(k,x,y,z,size,ry,tilt) {
    k.at(x,y,z,ry,()=>{
      k.plate(0,0,0,1.3,1.78,1.27,0xc8974a,'works');
      for(const s of sides) {
        k.pipe([0,0,0],[s*2,0,0],.098,trim);
        wing(k,s*3.074,.05,0,3.868,1.336);
        k.box(s*.627,.043,.631,.131,1.75,.13,steel);
        k.box(0,s*.798,.631,1.343,.127,.11,trim);
        k.pipe([s*.521,.69,0],[s*.521,1.862,0],.033,steel);
      }
      k.pipe([0,-.37,.43],[0,-1.047,1.143],.176,base);
      k.pipe([0,-1.04,1.143],[0,-1.204,1.388],.27,white,'paint',16,.829);
      k.pipe([0,-1.204,1.387],[0,-1.235,1.428],.769,steel,'paint',16,.82);
      k.pipe([0,-1.12,1.382],[0,-1.743,2.058],.043,ink);
      for(const s of sides) k.beam([s*.73,-1.215,1.38],[0,-1.743,2.058],.022,ink);
      k.box(0,.08,.728,.673,.69,.186,ink);
      k.box(0,.091,.831,.49,.094,.021,ice,'lit');
      k.halo(0,.091,.904,blue,1.65,.74);
      k.box(.523,1.864,0,.09,.093,.094,0xff7d61,'lit');
      k.halo(.523,1.86,0,0xff5644,1.346);
    },-.176,tilt,size);
  }

  function pod(k,length) {
    // The docking collars are profiles, with two insulated drums between them.
    const r=1.52,l=length*.5;
    k.pipe([0,0,-l],[0,0,l],r,0xb6bed1,'alloy',20);
    for (const s of sides) {
      const face=l*s;
      k.pipe([0,0,face],[0,0,face+s*.71],r,steel,'paint',20,.952);
      k.pipe([0,0,face+s*.661],[0,0,face+s*.84],.988,brass,'paint',20);
      k.pipe([0,0,face+s*.831],[0,0,face+s*.94],.827,ink,'paint',20);
      k.pipe([0,0,face+s*.929],[0,0,face+s*.961],.671,trim,'paint',20);
      k.pipe([0,0,face+s*.953],[0,0,face+s*.993],.437,base,'paint',12);
      for (const dz of [.16,1.02]) k.pipe([0,0,face-dz*s],[0,0,face-(dz+.158)*s],1.584,dz>1?brass:base,'paint',20);
      k.box(s*1.48,.043,0,.145,.58,length*.6,ink);
      for(let i=-2;i<=2;i++) {
        const z=i*length*.107;
        k.pipe([s*1.543,.07,z],[s*1.62,.07,z],.251,steel);
        k.pipe([s*1.614,.07,z],[s*1.651,.07,z],.172,ivory,'lit');
        k.halo(s*1.734,.07,z,hot,1.145,.476);
      }
      k.pipe([s*.831,1.354,-l],[s*.831,1.354,l],.064,base);
    }
    k.box(0,-1.572,0,1.9,.415,length*.82,base,'works');
    k.box(0,1.578,0,1.132,.29,length*.71,steel,'works');
  }

  // Raked cockpit, ventral keel, swept stabilisers and stacked drive bells.
  // The hull runs along local X so a broadside reads from the race lane.
  function ship(k,x,y,z,s,angle,freight=false) {
    k.at(x,y,z,angle,()=>{
      const length=freight?8.41:4.38, rear=-length*.582, front=length*.418;
      const body=freight?0x747b94:0xe4dfcf;
      const drum=(a,b,r,h,c,style='paint')=>k.pipe([a,0,0],[b,0,0],r,c,style,12,h);
      drum(rear,front-.96,.89,.88,body,'alloy');
      drum(front-.971,front+.758,.881,.54,body);
      drum(front+.747,front+1.711,.542,.154,ink);
      drum(front+1.704,front+1.823,.162,.092,steel);
      k.box(.105,-.642,0,length+.352,.491,1.377,base,'works');
      k.box(front+.369,-.389,0,2.397,.192,1.031,brass);
      k.box(front-.742,.68,0,1.386,.613,1.277,base,'alloy');
      for(const side of sides) {
        k.box(front-.458,.742,.657*side,1.173,.257,.032,0x86c8df,'lit');
        k.box(front-.58,.734,.681*side,.064,.288,.031,ink);
        k.box(front+.644,.441,.559*side,1.349,.481,.146,0x172945,'paint',0,0,-.389);
        k.box(front+.657,.596,.621*side,1.247,.061,.03,0x88c9dc,'lit',0,0,-.389);
        k.box((rear+front)/2,-.252,.866*side,length*.843,.133,.121,brass);
        for(let i=0;i<(freight?14:4);i++) {
          const ax=rear+.676+i*(freight?.388:.515);
          k.box(ax,.133,.887*side,.277,.265,.045,ink);
          k.box(ax,.159,.919*side,.199,.122,.025,i%3?hot:ice,'lit');
        }
        for(let i=0;i<3;i++) {
          const ax=rear+.236*i;
          k.box(ax,.133,.862*side,.105,1.036,.173,support);
        }
        k.box(rear+.924,-.249,side*1.216,1.763,.19,1.143,steel,'paint',0,-side*.454);
        k.pipe([rear-.593,-.174,side*1.431],[rear+1.653,-.174,side*1.431],.398,base,'alloy',12,.268);
        k.pipe([rear-.74,-.174,side*1.431],[rear-.552,-.174,side*1.431],.423,trim);
        k.pipe([rear-.764,-.174,side*1.431],[rear-.738,-.174,side*1.431],.295,blue,'lit');
        k.halo(rear-.886,-.174,side*1.431,blue,2.853,1);
        k.beam([rear+.813,.388,.363*side],[rear-.384,1.73,side*.491],.715,body,'paint',.122);
        k.beam([rear+.752,.981,.39*side],[rear-.024,1.751,side*.491],.248,brass,'paint',.14);
        k.box(rear-.184,1.671,side*.49,.774,.173,.125,base);
      }
      drum(rear-.372,rear,.856,.994,base);
      drum(rear-.418,rear-.36,.701,.739,ice,'lit');
      drum(rear-1.318,rear-.397,.042,.456,blue,'lit');
      k.halo(rear-.552,0,0,blue,4,1.24);
      k.pipe([0,.649,0],[0,1.53,0],.05,steel);
      k.box(0,1.563,0,.149,.099,.139,0xff7059,'lit');
      k.halo(0,1.602,0,0xff4d44,1.766);
      if(freight) {
        for(let i=-1;i<2;i++){
          k.box(i*1.573-1.147,-1.391,0,1.471,1.114,1.616,i?0x633c36:steel,'works');
          for(const s of sides)k.box(i*1.573-1.147,-1.343,s*.816,.127,1.215,.129,ink);
        }
        k.plate(-1.55,1.047,0,2.391,.653,1.164,trim,'works');
        k.box(-1.656,1.496,0,1.188,.376,.735,base);
        for(const dz of [-.211,.21]) k.pipe([-1.532,1.693,dz],[-1.532,2.706,dz],.033,steel);
      }
    },.037,freight?.041:-.09,s);
  }

  function fleet(k) {
    for(const [x,y,z,angle] of [[-12.4,-2.78,5,.23],[18,3,36,-.32],[-10.47,1.79,61,-.23],
      [-16,-1.74,107,.54],[19,3.7,131,-.41],[-9.5,-.78,163,.66]]) {
      k.at(x,y,z,angle,()=>{
        pod(k,7.84);
        k.pipe([0,-1.9,0],[0,-4.76,0],.159,steel);
        wing(k,0,-4,0,13.415,2.46);
      });
    }
    ship(k,-17.92,7.42,17.97,1.683,-.71);
    ship(k,-48,17.78,36.26,4.04,-.847,true);
    ship(k,7.16,16.43,-38.58,2.41,-.318,true);
    ship(k,-25.39,10.71,85.15,2.641,-1.23,true);
    ship(k,15.52,12.31,114,1.653,.796);
    ship(k,-36.26,8.72,170.13,3.976,-1.939,true);
    for(const [x,y,z,s,ry,tilt] of [[-10.62,10.11,3.37,.59,2.66,-.17],[-25.71,3.39,39,1.294,-.73,.131],
      [-19.34,6.238,55,.911,-.46,.156],[14,4,24,.912,1.1,-.23],[24,2.6,71,1.027,.58,.21],
      [-11.06,3.22,94,.764,-.92,-.55],[-30.3,6.29,123,1.41,-1,.243],[-10.562,5.21,146,.711,-1.12,.12],
      [3.52,8.126,192,1.643,3.44,-.17],[16.74,10.52,-15.21,1.123,.42,-.106]]) satellite(k,x,y,z,s,ry,tilt);
    // A broken ore belt. Perturb a subdivided surface in object space so
    // neighbouring faces still share corners and the silhouettes stay solid.
    const stone = new T.IcosahedronGeometry(1,2), p=stone.attributes.position;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const d=.88+.112*Math.sin(x*12+y*6)*Math.cos(z*10)+.072*Math.sin(z*26-x*7)+.052*Math.sin(y*35);
      p.setXYZ(i,x*d,y*d,z*d);
    }
    stone.computeVertexNormals();
    for(let i=0;i<(k.high?85:49);i++){
      const s=.23+Math.pow(k.r(),3)*3.24, x=-(13+k.r()*43), y=-11+k.r()*36,z=-15+k.r()*219;
      if (z<35 && y>-.5 && y<11 && x>-35) continue;
      if (Math.abs(z-86)<18 && x<-15 && x>-44 && y<8) continue;
      k.mesh(stone,x,y,z,s,s*(.53+k.r()),s*.96,[0x736c70,0x575464,0x38374a,0x958075][i%4],'stone',i*2.2,i*4.25,.6);
    }
    stone.dispose();
  }
})();
