// Moving Day: two teams (or everyone for themselves) loot one furnished house into their own moving van. The map, the host's rules and the
// drawing for the mode, kept in one file like snow.js. Loads after modes.js (it registers itself with H.addMode)
// and before ui.js (which calls LM.move).
//
// The host integrates held cargo on a spring and publishes position, yaw
// and velocity. Camera pitch sets the height of the grip.
//
// Two settings (cfg.move.ffa): Teams, Red against Blue on the map `maple`, or Free for all on `mapleffa`, the same
// house with ten white vans along the kerb. In free for all every player's side (t) is the key of their own van, so
// "same side" means "same van": nobody helps or protects anyone else, unless more players than vans share one.
//
// Fragile loot: a good loses value when it is handled roughly (a throw that lands hard or hits a wall or a person,
// being knocked out of someone's hands, a fall). The loss grows with the impact speed, fragile kinds lose most and
// sturdy kinds least, and nothing drops below S.fragile.floor of its price. A gentle put-down costs nothing.
//
// Published state:  goods [[id, kind, x, y, z, yaw, holder, helper, flying, vx, vy, vz, gold, value], ...]
//                         kind indexes KINDS, value is what it is worth now. A good that rests on its own is sent
//                         short, [id, kind, x, y, z, yaw], with its value as a seventh entry once it is damaged.
//                   mv    what is in each van right now, in the order of the map's vans ([red, blue] in Teams)
//                   goodN the last id handed out, so a new host carries on counting
// Player fields:    t the side: 'red' or 'blue', or in free for all the van key 'v0'..'v9'. hd the id of the good in
//                   your hands (0 for none), ld how loaded you are (0 empty, 1 light, 2 heavy on your own, 3 heavy
//                   with help), rag seconds left of a stumble, cd seconds until you can shove again, dv dollars you
//                   have delivered this round
// Actions:          ['grab', goodId]  ['drop']  ['toss', yaw, pitch]  ['shove', yaw]
// Events:           ['sv', by, victim, 0, 0, 1, stumble seconds, push x, push z, x, y, z]   a shove or a hit by a thrown good
//                   ['md', goodId, dollars lost, x, y, z]   a good was damaged
//                   ['mg', goodId, x, z]   the golden kettle turned up      ['mw', ...mv]   the vans at the bell
(function () {
  'use strict';
  const SPAWN_GAP = 3.9; // Leave a clear run to the loading step.
  const LM = window.LM, E = LM.E, H = LM.H;

  // ---------- numbers to tune ----------
  const S = {
    pace: [1, .88, .42, .82],     // walking speed for each load: empty, light, heavy alone, heavy with help
    reach: 1.7,                   // how far from the edge of a thing you can take hold of it
    helpGap: 2.4,                 // a helper who drifts further than this from a heavy thing lets go
    throwSpeed: 12.5, throwUp: 2.2, gravity: 14,
    bat: {down:15, guard:5, reach:2.35, push:12, cool:2},
    shove: { reach: 1.9, push: 9, down: .6, cool: 1.1, miss: .45 },
    hit: { speed: 6, push: 7, down: .5 },   // a thrown thing knocks over anyone it reaches at this speed or more
    slide: 3,                     // how fast a stumble slows down (both the host and your own page use it)
    gold: { value: 1500, at: .5 }, // the golden kettle: what it is worth, and how far into the round it appears
    points: { win: 5, per: 200 }, // round points: for the winning team, and one per this many dollars you delivered
    // rough handling: no loss up to `safe` m/s, the full `loss` share of the price at `full` m/s and over, times the
    // kind's fragility. Knocked out of your hands counts as a `knock` m/s impact. Never below `floor` of the price.
    fragile: { safe: 3, full: 15, loss: .6, knock: 7, floor: 0, kinds: { fragile: 1, normal: .45, sturdy: .15 } },
  };
  // What every kind of thing is worth, and whether it takes two hands (heavy) or can be thrown (light).
  // [prop type from LM.PROPS, dollars, heavy]
  // A brass perimeter frame around a sunset built in shallow relief.
  const canvas=[['b',1.24,.91,.08,0,.46,0,0x132441]];
  for(const side of [-1,1]){
    canvas.push(['b',.055,.97,.12,.64*side,.49,0,0xd4a347],['b',1.26,.055,.12,0,.49+.46*side,0,0xffce69]);
    for(let i=0;i<26;i++){
      const x=(i-12.5)*.046, h=.17+.13*Math.cos(x*6)+.07*Math.sin(x*17);
      canvas.push(['b',.047,h,.012,x,.067+h/2,side*.049,0x328584]);
    }
    canvas.push(['c',.29,.025,0,.2,.62,side*.045,0xff8946,'x']);
    for(let i=0;i<6;i++)canvas.push(['b',.15+i*.026,.019,.01,.2,.43-i*.052,side*.06,0xfaa855]);
  }
  LM.PROPS.sunprint={n:'Last Light, signed print',p:canvas};
  const crystal=[['c',.16,.95,0,0,.5,0,0xb27b37],['s',.15,0,0,0,.2,0,0x94e4ec]];
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4,x=.43*Math.sin(a),z=.43*Math.cos(a);
    for(let r=1;r<=7;r++)crystal.push(['b',.077,.046,.077,x*r/7,.4,z*r/7,0xe3b758]);
    crystal.push(
      ['c',.14,.09,0,x,.45,z,0xe3b758],['s',.072,0,0,x,.57,z,0xffdf96,0,'glow'],
      ['c',.022,.22,0,x,.27,z,0xd7b467],['s',.068,0,0,x,.14,z,0xace8ff]);
  }
  LM.PROPS.crystalLamp={n:'Bohemian chandelier',p:crystal};
  const KINDS = [
    ['lamp', 60, 0], ['plant', 40, 0], ['radio', 80, 0], ['mug', 20, 0], ['kettle', 40, 0], ['microwave', 120, 0],
    ['tv', 250, 0], ['computer', 300, 0], ['teddy', 30, 0], ['globe', 150, 0], ['candelabra', 200, 0], ['toolbox', 90, 0],
    ['chair', 70, 0], ['officechair', 90, 0], ['bin', 15, 0], ['smallbox', 50, 0], ['ctable', 120, 0], ['wheelbarrow', 100, 0],
    ['sofa', 500, 1], ['armchair', 250, 1], ['piano', 900, 1], ['fridge', 450, 1], ['bed', 600, 1], ['wardrobe', 400, 1],
    ['bookshelf', 300, 1], ['drawers', 250, 1], ['table', 200, 1], ['desk', 300, 1], ['grandclock', 700, 1], ['washer', 350, 1],
    ['bathtub', 550, 1], ['toilet', 300, 1], ['bench', 120, 1], ['sunprint',620,0], ['crystalLamp',780,0],
  ];
  const KIND = Object.fromEntries(KINDS.map((k, i) => [k[0], i]));
  const FRAGILE = new Set(['sunprint','crystalLamp','tv', 'computer', 'globe', 'candelabra', 'mug', 'lamp', 'microwave']); // and the golden kettle
  const STURDY = new Set(['bin', 'smallbox', 'toolbox', 'wheelbarrow', 'bench']);
  const TEAMS = ['red', 'blue'];

  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const { ev, end, where, steer, idle, aliveIds, rand, shuffle } = H.kit;

  // ---------- reading a good ----------
  const kindOf = g => KINDS[g[1]] || KINDS[0];
  const heavy = g => !!kindOf(g)[2];
  const priceOf = g => g[12] ? S.gold.value : kindOf(g)[1];               // what it was worth undamaged
  const valueOf = g => typeof g[13] === 'number' ? g[13] : priceOf(g);     // what it is worth now
  const fragility = g => g[12] || FRAGILE.has(kindOf(g)[0]) ? 'fragile' : STURDY.has(kindOf(g)[0]) ? 'sturdy' : 'normal';
  // Host and pages hold goods as full arrays; a short one off the wire gets its missing fields here.
  function full(g) {
    if (g.length >= 14) return g;
    if (g.length === 13) return [...g, priceOf(g)];
    const f = [g[0], g[1], g[2], g[3], g[4], g[5] || 0, '', '', 0, 0, 0, 0, 0];
    f.push(typeof g[6] === 'number' ? g[6] : priceOf(f));
    return f;
  }
  const nameOf = g => g[12] ? 'Golden kettle' : (LM.PROPS[kindOf(g)[0]] || { n: 'Thing' }).n;
  const sizeOf = g => E.propInfo(kindOf(g)[0]);
  const vans = () => E.world().def.vans || [];
  const inVan = (v, x, z) => x > v[0] && x < v[1] && z > v[2] && z < v[3];
  // which of the map's vans a good is resting in, or -1
  function vanAt(g) {
    if (g[6] || g[8]) return -1;
    return vans().findIndex(q => inVan(q, g[2], g[4]) && g[3] < 3);
  }
  // the side (team, or in free for all the van key) whose van a good is resting in, or ''
  const vanOf = g => { const i = vanAt(g); return i < 0 ? '' : vans()[i][4]; };
  // Where a carried good sits. w and h are [x, y, z, yaw] of the holder and the helper (h may be null).
  // The host and every page use this, so a carried sofa is drawn where its carriers are on your screen.
  function carried(g, w, h) {
    const info = sizeOf(g), yaw = w[3] || 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const lift=clamp(Math.sin(w[4]||0)*1.65,-.63,1.2);
    if (!heavy(g)) return [w[0] + fx * (1.02 + info.rad), w[1] + .78 + lift, w[2] + fz * (1.02 + info.rad), yaw];
    if (h) return [(w[0] + h[0]) / 2, (w[1] + h[1]) / 2 + .55 + (lift + Math.sin(h[4]||0)*.9)*.3, (w[2] + h[2]) / 2, yaw];
    return [w[0] + fx * (1 + info.rad), w[1] + Math.max(.08,.2+lift*.5), w[2] + fz * (1 + info.rad), yaw];
  }
  // how far a body standing at w is from the near edge of a good
  const gap = (g, w) => Math.max(0, Math.hypot(w[0] - g[2], w[2] - g[4]) - sizeOf(g).rad);
  const canTake = (g, w, p) => gap(g, w) <= S.reach+(p?.magnet>0?1.6:0) && w[1] - g[3] < 1.9 && g[3] - w[1] < 2.2;
  // speed for a walker carrying this much (the host, the server's walk replay and your own page all ask)
  const speed = (me, run) => 5.2 * (run ? 1.4 : 1) * (S.pace[me && me.ld | 0] || 1);

  // ---------- the host ----------
  function solidAt(x, y, z) {
    for (const c of E.world().col) if (!c.off && x > c.minx && x < c.maxx && y > c.miny && y < c.maxy && z > c.minz && z < c.maxz) return true;
    return false;
  }
  const floorAt = (x, z, y) => E.groundAt(x, z, .2, y);
  function loads(hs) {
    for (const id in hs.pl) { const p = hs.pl[id]; if (p.t) { p.ld = 0; p.hd = 0; } }
    for (const g of hs.goods) {
      const a = hs.pl[g[6]], b = hs.pl[g[7]];
      if (a) { a.hd = g[0]; a.ld = !heavy(g) ? 1 : b ? 3 : 2; }
      for(const id of g[16]||[])if(hs.pl[id]){hs.pl[id].hd=g[0];hs.pl[id].ld=2;}
      if (b) { b.hd = g[0]; b.ld = 3; }
    }
  }
  // put a good down where it is, on whatever floor is under it
  function settle(g, y) {
    g[6] = g[7] = ''; g[8] = 0; g[9] = g[10] = g[11] = 0;
    g[3] = r2(Math.max(0, floorAt(g[2], g[4], y === undefined ? g[3] + .4 : y)));
  }
  // Hard impacts reduce resale value. At zero the item shatters.
  // Returns the dollars lost and tells every page where it happened.
  function damage(hs, g, speed) {
    // mattresses, straw or the pool under an upstairs opening: nothing breaks on those
    if (speed < 100 && g[3] < 1.5 && !holders(g).length && (E.world().def.soft || []).some(([a, b, c, d]) => g[2] > a && g[2] < b && g[4] > c && g[4] < d)) return 0;
    const F = S.fragile, k = clamp((speed - F.safe) / (F.full - F.safe), 0, 1);
    if (!(k > 0)) return 0;
    const price = priceOf(g), now = valueOf(g), floor = Math.round(price * F.floor);
    const loss = Math.min(now - floor, speed>=23 ? now : Math.round(price * F.loss * F.kinds[fragility(g)] * k));
    if (!(loss >= 1)) return 0;
    if(g.wrap>0 && speed<100){g.wrap--;ev(hs,['pad',g[0],g.wrap]);return -1;}
    const shield=speed<100 && holders(g).map(id=>hs.pl[id]).find(p=>p?.pad>0);
    if(shield){shield.pad--;ev(hs,['pad',g[0],shield.pad]);return -1;}
    g[13] = now - loss;
    if(!g[13] && g.insured && hs.pl[g.insured])hs.pl[g.insured].cash+=Math.floor(price/2);
    ev(hs, ['md', g[0], loss, r1(g[2]), r2(g[3]), r1(g[4]), g[13]===0?1:0]);
    return loss;
  }
  // let go of whatever this player holds. A helper takes over a heavy thing when its holder lets go.
  // A put-down is gentle; only a fall well past the height it was carried at costs anything.
  function letGo(hs, ros, id, w) {
    const g = hs.goods.find(q => holders(q).includes(id));
    if (!g) return null;
    if (yard?.hs===hs || g[16]?.length) {
      grips(g,holders(g).filter(k=>k!==id));
      if(!g[6])hs._.fly[g[0]]=id;
      else hs._.last[g[0]]=g[6];
      return g;
    }
    if (g[7] === id) { g[7] = ''; return g; }
    if (g[7]) { g[6] = g[7]; g[7] = ''; hs._.last[g[0]] = g[6]; return g; }
    w = w || where(hs, ros, id);
    // never leave it inside a wall: step it back toward the carrier until it is clear
    if (w) for (let k = 0; k < 6 && solidAt(g[2], g[3] + .3, g[4]); k++) { g[2] = r2(g[2] + (w[0] - g[2]) * .35); g[4] = r2(g[4] + (w[2] - g[4]) * .35); }
    const from = Math.max(w ? w[1] : 0, g[3] - (heavy(g) ? .55 : .78));
    settle(g, (w ? w[1] : g[3]) + .5);
    if (from - g[3] > .5) damage(hs, g, Math.sqrt(2 * S.gravity * (from - g[3])));
    return g;
  }
  function unload(hs,p,w,id){
    for(const [i,g] of p.basket.splice(0).entries()){
      g[2]=w[0]+(i-1)*.56;g[3]=w[1]+.25;g[4]=w[2];g[8]=g[9]=g[10]=g[11]=0;
      hs.goods.push(g);hs._.fly[g[0]]=id;
    }
  }
  function knock(hs, ros, vic, by, vx, vz, down) {
    const p = hs.pl[vic], w = where(hs, ros, vic);
    if (!p || p.al !== 1 || !w || p.blow || p.guard>0) return;
    const g = letGo(hs, ros, vic, w); loads(hs);
    if (!yard && g && !g[6]) damage(hs, g, S.fragile.knock); // it hit the floor
    if(p.basket?.length)unload(hs,p,w,vic);
    p.rag = down;
    if(down===S.bat.down)p.blow=[r2(vx),r2(vz)];
    const b = hs.bots[vic];
    if (b) { b.kx = vx; b.kz = vz; b.vy = 3; }
    ev(hs, ['sv', by, vic, 0, 0, 1, down, r2(vx), r2(vz), r2(w[0]), r2(w[1]), r2(w[2])]);
  }
  function addGood(hs, kind, x, z, yaw, y) {
    const g = [++hs.goodN, kind, r2(x), 0, r2(z), r2(yaw), '', '', 0, 0, 0, 0, 0, KINDS[kind][1]];
    settle(g, (y || 0) + .5);
    hs.goods.push(g);
    hs._.home[g[0]] = [x, z, yaw];
    return g;
  }
  // what is in each van (hs.mv, in map order) and by side
  function totals(hs) {
    const vs = vans(), mv = vs.map(() => 0), t = {};
    for (const g of hs.goods) { const i = vanAt(g); if (i >= 0) mv[i] += valueOf(g); }
    vs.forEach((v, i) => { t[v[4]] = (t[v[4]] || 0) + mv[i]; });
    // Each completed set pays once while both members are still in the van.
    if(hs.contract)vs.forEach((v,i)=>{
      const kinds=new Set(hs.goods.filter(g=>vanAt(g)===i).map(g=>kindOf(g)[0]));
      if(hs.contract.every(k=>kinds.has(k))){mv[i]+=250;t[v[4]]+=250;}
    });
    hs.mv = mv;
    return t;
  }
  const ffa = () => !!E.world().def.ffa;

  // A new host adopts the published state: goods may be short and the private part is empty.
  function ready(hs) {
    if (!Array.isArray(hs.goods)) hs.goods = [];
    if (hs.goods.some(g => g.length < 14)) hs.goods = hs.goods.map(full);
    const _ = hs._;
    _.home ||= {}; _.last ||= {}; _.fly ||= {};
    if (!_.gold && hs.goods.some(g => g[12])) _.gold = 1;
    for (const g of hs.goods) if (g[8] && !(g[0] in _.fly)) _.fly[g[0]] = '';
    hs.goodN = Math.max(hs.goodN || 0, ...hs.goods.map(g => g[0]));
  }

  // A bot standing in line with the open back of its van, a few metres out, can lob a light thing inside: the
  // pitch (or null) that lands it nearest the middle of the load space, facing the bot that way.
  function lob(b, van) {
    const tx = (van[0] + van[1]) / 2, tz = (van[2] + van[3]) / 2, d = Math.hypot(tx - b.x, tz - b.z);
    if (Math.abs(b.x - tx) > .8 || b.z > van[2] - 1 || d < 4 || d > 7.5) return null;
    const floor = floorAt(tx, tz, 2);
    let best = null, miss = 1;
    for (let pitch = -.6; pitch <= .4; pitch += .02) {
      let y = b.y + 1.25, vy = Math.sin(pitch) * S.throwSpeed + S.throwUp, t = 0;
      while (y > floor || vy > 0) { y += vy * .01; vy -= S.gravity * .01; t += .01; if (t > 3) break; }
      const err = Math.abs(.5 + Math.cos(pitch) * S.throwSpeed * t - d);
      if (err < miss) { miss = err; best = r2(pitch); }
    }
    if (best !== null) b.yaw = Math.atan2(b.x - tx, b.z - tz);
    return best;
  }

  // The host owns one rigid-body world. Slots 14 and 15 carry quaternion
  // and angular velocity for guests and host migration, 16 holds extra grips.
  let R, loading, yard;
  function prepareCargo(){
    if(!R && !loading && LM.Brawl?.loadRapier)
      loading=LM.Brawl.loadRapier().then(lib=>{R=lib;},()=>{loading=null;});
  }
  function closeCargo(){
    if(yard){yard.queue.free();yard.world.free();yard=null;}
  }
  const holders=g=>[g[6],g[7],...(g[16]||[])].filter(Boolean);
  function grips(g,ids){
    g[6]=ids[0]||'';g[7]=ids[1]||'';g[16]=ids.slice(2);
  }
  function cargo(hs,ros,dt){
    if(!yard || yard.hs!==hs || yard.rd!==hs.rd){
      closeCargo();
      const world=new R.World({x:0,y:-14,z:0});
      yard={hs,rd:hs.rd,world,bodies:new Map(),queue:new R.EventQueue(true),byCollider:new Map(),time:0};
      for(const b of E.world().col){
        const w=b.maxx-b.minx,h=b.maxy-b.miny,d=b.maxz-b.minz;
        if(b.off||!(w>0&&h>0&&d>0))continue;
        world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(b.minx+w/2,b.miny+h/2,b.minz+d/2));
      }
      world.createCollider(R.ColliderDesc.cuboid(45,2,45).setTranslation(0,-2,0));   // solid ground under the thin lawn
      // smooth slopes over the stairs and up to the vans, for furniture only
      for(const [x,z,dir,wide,y0,y1,len] of E.world().def.ramps||[]){
        const dx=dir==='e'?1:dir==='w'?-1:0,dz=dir==='s'?1:dir==='n'?-1:0,a=Math.atan2(y1-y0,len),L=Math.hypot(len,y1-y0)/2+.06,t=.15;
        const q=dx?[0,0,Math.sin(a*dx/2),Math.cos(a/2)]:[Math.sin(-a*dz/2),0,0,Math.cos(a/2)];
        world.createCollider(R.ColliderDesc.cuboid(dx?L:wide/2,t,dx?wide/2:L).setTranslation(x+dx*(len/2+t*Math.sin(a)),(y0+y1)/2-t*Math.cos(a)+.02,z+dz*(len/2+t*Math.sin(a)))
          .setRotation({x:q[0],y:q[1],z:q[2],w:q[3]}).setFriction(.25).setFrictionCombineRule(R.CoefficientCombineRule.Min));
      }
    }
    const {world,bodies,byCollider,queue}=yard;
    for(const [id,o] of bodies)if(!hs.goods.includes(o.g)){
      byCollider.delete(o.handle);world.removeRigidBody(o.body);bodies.delete(id);
    }
    for(const g of hs.goods){
      if(bodies.has(g[0]))continue;
      const info=sizeOf(g), half=Math.max(.07,info.h*.48), mass=heavy(g)?12:clamp(info.rad*5,1,4);
      const q=g[14]||[0,Math.sin(g[5]/2),0,Math.cos(g[5]/2)];
      const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(g[2],g[3]+half+.012,g[4])
        .setRotation({x:q[0],y:q[1],z:q[2],w:q[3]}).setCcdEnabled(true).setAngularDamping(1.4));
      body.setLinvel({x:g[9],y:g[10],z:g[11]},true);
      if(g[15]){const [x,y,z]=g[15];body.setAngvel({x,y,z},true);}
      const col=world.createCollider(R.ColliderDesc.cuboid(Math.max(.065,info.w*.45),half,Math.max(.065,info.d*.45))
        .setMass(mass).setFriction(.78).setRestitution(.18).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),body);
      const o={body,g,mass,half,handle:col.handle,last:-1};bodies.set(g[0],o);byCollider.set(col.handle,o);
    }
    const n=Math.max(1,Math.ceil(dt*60)), step=dt/n;
    world.timestep=step;
    for(let j=0;j<n;j++){
      yard.time+=step;
      for(const o of bodies.values()){
        const {body:b,g,mass,half}=o;
        const pos=b.translation(),v=b.linvel();o.v=v;
        const hands=[],grabbing=holders(g),job=E.world().def.job;
        if(!grabbing.length && pos.z<-3){
          if(job==='freight')b.applyImpulse({x:mass*step*11*Math.sin(yard.time*1.2),y:0,z:0},true);
          // The rollers touch the bottom of the load, never its shadow on the floor.
          if(job==='depotmove' && pos.z>=-20.5 && pos.z<=-4 && pos.y-half<.15 &&
             Math.abs(Math.abs(pos.x)-2.45)<.67 && v.z<3)
            b.applyImpulse({x:0,y:0,z:mass*Math.min(3-v.z,step*15)},true);
          if(kindOf(g)[0]==='washer' && job && Math.sin(yard.time*2)>.94)b.applyImpulse({x:mass*step*12*Math.sin(yard.time*25),y:mass*step*17,z:0},true);
        }
        for(const id of grabbing){
          const p=hs.pl[id],w=where(hs,ros,id);
          if(!p?.al||!w||Math.hypot(w[0]-pos.x,w[2]-pos.z)>4.8)continue;
          hands.push(id);
          const yaw=w[3]||0, pitch=w[4]||0, depth=p.depth||1.65;
          const reach=depth*Math.cos(pitch), power=1+(p.lift||0)*.35+(p.feather>0?1:0);
          const dx=w[0]-Math.sin(yaw)*reach-pos.x, dz=w[2]-Math.cos(yaw)*reach-pos.z;
          const dy=w[1]+1.3+Math.sin(pitch)*depth-pos.y;
          const k=mass<5?140:72, drag=Math.sqrt(k)*1.65;
          const push=(d,s)=>clamp(mass*(k*d-drag*s),-210*power,210*power);
          // Share gravity compensation at the centre so a still beam cannot spin its load.
          const weight=mass*14/grabbing.length;
          const lift=clamp(mass*(k*dy-drag*v.y)+weight,-110,128*power);
          b.applyImpulse({x:0,y:weight*step,z:0},true);
          b.applyImpulseAtPoint({x:push(dx,v.x)*step,y:(lift-weight)*step,z:push(dz,v.z)*step},
            {x:pos.x,y:pos.y+Math.min(half*.32,.16),z:pos.z},true);
          if(hs.bots[id]&&id===grabbing[0]){
            // a bot keeps its load upright and turns the narrow side to the door
            const info=sizeOf(g),want=yaw+(info.w>info.d*1.15?Math.PI/2:0),q=b.rotation(),cy=Math.cos(want/2),sy=Math.sin(want/2);
            // the turn from where it is to where it should be: want times the inverse of q
            let qx=-cy*q.x-sy*q.z,qy=sy*q.w-cy*q.y,qz=sy*q.x-cy*q.z,qw=cy*q.w+sy*q.y; if(qw<0){qx=-qx;qy=-qy;qz=-qz;}
            b.setAngvel({x:clamp(qx*12,-5,5),y:clamp(qy*12,-5,5),z:clamp(qz*12,-5,5)},true);
          }
          if(p.twist){
            const [a,r]=p.twist;
            b.setAngvel({x:a*Math.cos(yaw),y:r,z:-a*Math.sin(yaw)},true);
            if(j===n-1)p.twist=null;
          }
        }
        grips(g,hands);
        const packed=!hands.length&&pos.y<3&&vans().some(v=>inVan(v,pos.x,pos.z));   // strapped down in a van: the next load does not push it out again
        b.setAngularDamping(hands.length?5:packed?9:1.4);b.setLinearDamping(packed?7:0);
      }
      world.step(queue);
      // Check the thrown load in each physics substep. Avatars use the game controller outside Rapier.
      for(const {body,g,half} of bodies.values()){
        const by=hs._.fly[g[0]];
        if(g[6]||!by)continue;
        const v=body.linvel(),fast=Math.hypot(v.x,v.z);
        if(fast<S.hit.speed)continue;
        const pos=body.translation();
        for(const id of aliveIds(hs)){
          const victim=hs.pl[id];
          if(id===by||victim.t===hs.pl[by]?.t||victim.rag>0)continue;
          const w=where(hs,ros,id);
          if(!w||Math.hypot(w[0]-pos.x,w[2]-pos.z)>.55||pos.y+half<w[1]||pos.y-half>w[1]+1.9)continue;
          knock(hs,ros,id,by,v.x/fast*S.hit.push,v.z/fast*S.hit.push,S.hit.down);
          damage(hs,g,fast*.7);
          body.setLinvel({x:v.x*.2,y:v.y,z:v.z*.2},true);
          break;
        }
      }
      queue.drainCollisionEvents((a,b,start)=>{
        if(!start)return;
        const left=byCollider.get(a),right=byCollider.get(b);
        for(const o of [left,right]){
          if(!o||yard.time-o.last<.24)continue;
          const v=o.body.linvel(), speed=Math.hypot(o.v.x-v.x,o.v.y-v.y,o.v.z-v.z);
          if(speed>3 && damage(hs,o.g,speed)) o.last=yard.time;
        }
      });
    }
    for(const o of bodies.values()){
      // squeezed into a wall: back to the last place it was free, and out of everybody's hands
      const at=o.body.translation();
      if(!solidAt(at.x,at.y,at.z)){o.free=[at.x,at.y,at.z];o.caught=0;}
      else if((o.caught=(o.caught||0)+dt)>.35&&o.free){
        const last=o.home||o.free;o.body.setTranslation({x:last[0],y:last[1]+.1,z:last[2]},true);o.body.setLinvel({x:0,y:0,z:0},true);o.caught=0;
        for(const id of holders(o.g))letGo(hs,ros,id);
      }
      const hand=holders(o.g)[0],near=hand&&where(hs,ros,hand);
      if(near&&Math.hypot(near[0]-at.x,near[2]-at.z)<1.4+sizeOf(o.g).rad&&!solidAt(at.x,at.y,at.z))o.home=[at.x,at.y,at.z];
    }
    for(const {body:b,g,half} of bodies.values()){
      const p=b.translation(),v=b.linvel(),q=b.rotation(),spin=b.angvel();
      g[2]=p.x;g[3]=p.y-half;g[4]=p.z;
      g[9]=v.x;g[10]=v.y;g[11]=v.z;
      g[14]=[q.x,q.y,q.z,q.w];g[15]=[spin.x,spin.y,spin.z].map(r2);
      g[8]=!g[6] && Math.hypot(v.x,v.y,v.z)>.75?1:0;
      if(p.y< -10)damage(hs,g,100);
      if(!g[6]&&!g[8]&&oDelivery(hs,g))delete hs._.fly[g[0]];
    }
    cleanup(hs);
  }
  function credit(p,g){
    const ledger=p.delivered ||= {};
    if(ledger[g[0]])return;
    ledger[g[0]]=true;
    p.dv=(p.dv||0)+valueOf(g);
  }
  function oDelivery(hs,g){
    const id=hs._.fly[g[0]],p=hs.pl[id];
    if(!p||vanOf(g)!==p.t)return false;
    credit(p,g);return true;
  }
  function cleanup(hs){
    hs.goods=hs.goods.filter(g=>valueOf(g)>0);loads(hs);totals(hs);
  }
  // Count either end of a grab against the rectangular exchange pad.
  // standing on a lift plate: where it takes you [x, z, y], or null
  function liftAt(x,z,y){
    for(const [lx,lz,low,high] of E.world().def.lifts||[])if(Math.abs(x-lx)<1.3&&Math.abs(z-lz)<1.3){
      if(Math.abs(y-low)<.7)return [lx,lz,high]; if(Math.abs(y-high)<.7)return [lx,lz,low];
    }
    return null;
  }
  function atShop(w,g,margin=0){
    const near=(x,z,r)=>Math.hypot(Math.max(0,Math.abs(x)-1.75),Math.max(0,Math.abs(z-2)-1))<=r+margin;
    return near(w[0],w[2],2) || !!(g && near(g[2],g[4],1+sizeOf(g).rad));
  }
  const contested=(s,g,id)=>holders(g).some(k=>k!==id && !s.bots?.[k]);
  const stock=[
    ['Bat',150,'bat',2,2,'2 swings, 15s knockdown'],
    ['Grip boost',100,'lift',1,2,'+35% pulling power'],
    ['Cushion',45,'pad',3,6,'Blocks 3 damaging impacts'],
    ['Bubble wrap',75,'wrap',1,1,'Protect next load for 3 impacts'],
    ['Cart',200,'cart',1,1,'F stows small loads, F empty-handed unloads'],
    ['Magnet glove',175,'magnet',1,1,'Longer reach for 45 seconds'],
    ['Feather drone',250,'feather',1,1,'Lift heavy loads for 45 seconds'],
    ['Peels',40,'peel',2,4,'F empty-handed drops a slip trap'],
    ['Air cannon',125,'air',3,3,'Right click blasts after bat swings are spent'],
    ['Insurance',100,'policy',1,1,'Refund half if your next load breaks'],
    ['Reviver',100,'revive',1,1,'F near fallen teammate']
  ];
  const fullStock=(p,i)=>(p[stock[i][2]]||0)+stock[i][3]>stock[i][4];
  const cost=(p,i,rem)=>Math.ceil((stock[i][1]+(i===1?(p.lift||0)*75:0))*(rem<=30?.75:1));

  const RULES = {
    lobby(){closeCargo();prepareCargo();},
    rounds: hs => hs.cfg.move.rounds, pre: () => 5, play: hs => hs.cfg.move.time,
    // Teams plays on Maple Lane with two vans, free for all on the same street lined with ten
    maps: hs => sites.map(k=>k+(hs.cfg.move.ffa?'ffa':'')),
    orderMaps(hs){
      if(hs.rd===1 && (!hs.mp||hs.mp==='?'||hs.mp==='maple')){
        const i=hs.rotation.indexOf(hs.cfg.move.ffa?'mapleffa':'maple');
        if(i>0)hs.rotation.unshift(...hs.rotation.splice(i,1));
      }
    },
    assign(hs, ids) {
      closeCargo();prepareCargo();
      const def = E.world().def, count = {};
      hs.contract=null;hs.shutters=0;hs.peels=[];hs.goods = []; hs.goodN = hs.goodN || 0; hs.mv = def.vans.map(() => 0);
      hs._.home = {}; hs._.last = {}; hs._.fly = {}; hs._.gold = 0;
      const order = shuffle(ids);
      // Teams: the odd player out changes sides every round. Free for all: one van each, the vans nearest the
      // house first (the map lists them centre out); with more players than vans, two share one as a team.
      if (!def.ffa && order.length % 2) order.push(...order.splice(0, (hs.rd - 1) % order.length));
      const sides = def.ffa ? def.vans.slice(0, Math.min(order.length, def.vans.length)).map(v => v[4]) : TEAMS;
      order.forEach((id, i) => {
        const p = hs.pl[id], t = sides[i % sides.length], v = def.vans.find(q => q[4] === t), n = count[t] = (count[t] || 0) + 1, k = n - 1;
        const x = r2((v[0] + v[1]) / 2 + (def.ffa ? [0, -1, 1][k % 3] : (k % 4) - 1.5) * 1.1), z = r2(v[2] - SPAWN_GAP - Math.floor(k / (def.ffa ? 3 : 4)) * 1.2), yaw = 0;
        Object.assign(p, { t, hd: 0, ld: 0, rag: 0, blow:null, guard:0, cd: 0, dv: 0, delivered:{}, cash:0,bat:0,lift:0,pad:0,cart:0,basket:[],wrap:0,magnet:0,feather:0,peel:0,air:0,policy:0,revive:0,depth:1.65,twist:null, sp: [x, z, yaw] });
        if (hs.bots[id]) Object.assign(hs.bots[id], { x, y: 0, z, yaw, vy: 0, m: '', r: 0, kx: 0, kz: 0 });
      });
      const rr = LM.rng(hs.rd * 7919 + hs.goodN);
      for (const [type, x, z, q, y] of def.goods) {
        if (rr() < .08 || KIND[type] === undefined) continue; // a few things are missing each time
        addGood(hs, KIND[type], x + (rr() - .5) * .2, z + (rr() - .5) * .2, (q || 0) * Math.PI / 2, y);
      }
      if(def.job)hs.contract=shuffle([['desk','computer'],['sofa','tv'],['lamp','bed'],['chair','table'],['washer','fridge']]).find(pair=>pair.every(k=>hs.goods.some(g=>kindOf(g)[0]===k)))||null;
    },
    act(hs, id, a, ros) {
      ready(hs);
      const p = hs.pl[id];
      if (hs.ph !== 'play' || !p || p.al !== 1 || p.rag > 0) return;
      const w = where(hs, ros, id);
      if (!w) return;
      if(a[1]==='lift'){
        const end=liftAt(w[0],w[2],w[1]);
        if(!end||p.hd||p.liftUntil>0)return;
        p.liftUntil=1.5;
        ev(hs,['tp',id,end[0],end[1],r2(end[2]+.14),Math.PI]);
        return;
      }
      if(a[1]==='beam'){
        if(!p.hd || !a.slice(2,5).every(Number.isFinite) || a.length<5)return;
        p.depth=clamp(a[2],.75,p.magnet>0?4.5:3.3);p.twist=[clamp(a[3],-5,5),clamp(a[4],-5,5)];return;
      }
      if(a[1]==='shop'){
        const reject=reason=>ev(hs,['tradeFail',id,reason]);
        if(a[2]!==-1 && !atShop(w,null,.45))return reject('Move closer to the yellow exchange');
        const i=a[2];
        if(i===-1){
          const g=hs.goods.find(q=>q[0]===p.hd && holders(q).includes(id));
          if(!g || (a[3]!==undefined && a[3]!==g[0]))return reject('Grab the item again');
          // Allow for the difference between predicted and authoritative positions.
          if(!atShop(w,g,.45))return reject('Move closer to the yellow exchange');
          if(contested(hs,g,id))return reject('Another player is holding this item');
          const amount=valueOf(g);
          p.cash+=amount;hs.goods.splice(hs.goods.indexOf(g),1);loads(hs);
          ev(hs,['mt',id,amount,p.cash]);return;
        }else{
          if(p.hd||!Number.isInteger(i)||!stock[i])return;
          if(fullStock(p,i))return reject('Use your current gear first');
          if(p.cash<cost(p,i,hs.rem))return reject('Need $'+(cost(p,i,hs.rem)-p.cash)+' more');
          p.cash-=cost(p,i,hs.rem);
          p[stock[i][2]]+=stock[i][3];if(i===5||i===6)p[stock[i][2]]=45;
        }
        ev(hs,['mt',id,0,p.cash,i]);return;
      }
      if(a[1]==='utility'){
        if(p.hd){
          const g=hs.goods.find(q=>q[0]===p.hd);
          if(!p.cart||!g||heavy(g)||holders(g).length!==1||p.basket.length>=3)return ev(hs,['tradeFail',id,'Cart needs space and a light item held alone']);
          grips(g,[]);p.basket.push(g);hs.goods.splice(hs.goods.indexOf(g),1);loads(hs);
        }else{
          if(p.revive)for(const k of aliveIds(hs)){
            const q=hs.pl[k],v=where(hs,ros,k);
            if(q.t===p.t&&q.blow&&v&&Math.hypot(v[0]-w[0],v[2]-w[2])<2.5&&E.los([w[0],w[1]+1,w[2]],[v[0],v[1]+1,v[2]])){
              q.rag=0;q.blow=null;q.guard=S.bat.guard;p.revive--;return;
            }
          }
          if(p.basket.length)unload(hs,p,w,id);
          else if(p.peel>0){p.peel--;hs.peels.push([w[0],w[1],w[2],p.t,18]);}
        }
        return;
      }
      if (a[1] === 'grab') {
        if (p.hd) return;
        const g = hs.goods.find(q => q[0] === a[2]);
        if (!g || !canTake(g, w,p)) return;
        delete hs._.fly[g[0]];
        if (!g[6]) { g[6] = id; hs._.last[g[0]] = id; }
        else if(!hs.bots[id] || (heavy(g)&&!g[7]&&hs.pl[g[6]]?.t===p.t)) grips(g,[...holders(g),id]);
        else return;
        if(p.wrap && !g.wrap){g.wrap=3;p.wrap--;}
        if(p.policy && !g.insured){g.insured=id;p.policy--;}
        g[8]=0; p.depth=1.65; p.twist=null;
        loads(hs);
      } else if (a[1] === 'drop') {
        if(a[2]!==undefined && p.hd!==a[2])return;
        const g = letGo(hs, ros, id, w);
        if (!yard && g && vanOf(g) === p.t && !g[6]) credit(p,g);
        loads(hs);
      } else if (a[1] === 'toss') {
        const g = hs.goods.find(q => q[6] === id);
        if (!g || g[7] || heavy(g) || !isFinite(a[2]) || !isFinite(a[3])) return;
        const yaw = +a[2], pitch = clamp(+a[3], -.6, 1.2), c = Math.cos(pitch), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        g[6] = ''; g[8] = 1;
        g[2] = r2(w[0] + fx * .5); g[3] = r2(w[1] + 1.25); g[4] = r2(w[2] + fz * .5); g[5] = r2(yaw);
        g[9] = fx * c * S.throwSpeed + clamp(g[9]*.4,-4,4); g[10] = Math.sin(pitch) * S.throwSpeed + S.throwUp; g[11] = fz * c * S.throwSpeed + clamp(g[11]*.4,-4,4);
        if (solidAt(g[2], g[3], g[4])) { g[2] = r2(w[0]); g[4] = r2(w[2]); }
        const body=yard?.hs===hs && yard.bodies.get(g[0])?.body;
        if(body)body.setLinvel({x:g[9],y:g[10],z:g[11]},true);
        hs._.fly[g[0]] = id;
        loads(hs);
      } else if (a[1] === 'shove') {
        if (p.cd > 0 || !isFinite(a[2])) return;
        if (p.hd && hs.goods.some(q => q[0] === p.hd && heavy(q))) return; // both hands are full
        const yaw = +a[2], fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        if(p.air>0&&!p.hd&&!p.bat&&yard?.hs===hs){
          p.air--;p.cd=1;
          for(const {body,g,mass} of yard.bodies.values()){
            const dx=g[2]-w[0],dz=g[4]-w[2],dist=Math.hypot(dx,dz);
            if(g[6]||dist>6||dx*fx+dz*fz<dist*.6||!E.los([w[0],w[1]+1,w[2]],[g[2],g[3]+.4,g[4]]))continue;
            body.applyImpulse({x:fx*mass*10,y:mass*3,z:fz*mass*10},true);hs._.fly[g[0]]=id;
          }
          return;
        }
        const bat=p.bat>0&&!p.hd; if(bat)p.bat--;
        let best = null, near = bat?S.bat.reach:S.shove.reach;
        for (const k of aliveIds(hs)) {
          const q = hs.pl[k], o = k !== id && q.t !== p.t && where(hs, ros, k);
          if (!o || q.blow || q.guard>0 || (bat && q.rag>0) || Math.abs(o[1] - w[1]) > 1.4) continue;
          const dx = o[0] - w[0], dz = o[2] - w[2], d = Math.hypot(dx, dz);
          if (d < near && (dx * fx + dz * fz) / (d || 1) > (bat ? .55 : .35) &&
              (!bat || E.los([w[0],w[1]+1,w[2]],[o[0],o[1]+1,o[2]]))) { near = d; best = k; }
        }
        p.cd = bat ? S.bat.cool : best ? S.shove.cool : S.shove.miss;
        if (best) knock(hs, ros, best, id, fx * (bat?S.bat.push:S.shove.push), fz * (bat?S.bat.push:S.shove.push), bat?S.bat.down:S.shove.down);
      }
    },
    tick(hs, ros, dt) {
      if (hs.ph !== 'play') return;
      ready(hs);
      hs.shutters=Math.max(0,(hs.shutters||0)-dt);
      hs.peels=(hs.peels||[]).filter(t=>(t[4]-=dt)>0);
      const carts=hs._.carts ||= {};
      for(const [id,p] of Object.entries(hs.pl)){
        if(!p.basket?.length)continue;
        const w=where(hs,ros,id);
        if(p.al===1 && w)carts[id]=w.slice(0,3);
        else if(!p.on)unload(hs,p,carts[id]||[p.sp[0],0,p.sp[1]],'');
      }
      const ids = aliveIds(hs);
      for (const id of ids) {
        const p=hs.pl[id];
        p.liftUntil=Math.max(0,(p.liftUntil||0)-dt);
        if(E.world().def.job==='gallery' && !p.guard && !p.rag){
          const w=where(hs,ros,id);
          if(w && w[1]<.4 && Math.abs(w[2]+9)<.22 && Math.abs(w[0])>1.5 && Math.abs(w[0])<16){
            hs.shutters=6;
            knock(hs,ros,id,'',0,3,1.2);p.guard=3;
          }else if(w && hs.shutters && Math.abs(w[2]+4)<.65 && Math.abs(Math.abs(w[0])-8.5)<1.5){
            knock(hs,ros,id,'',0,w[2]<-4?-6:6,1);
          }
        }
        p.magnet=Math.max(0,p.magnet-dt);p.feather=Math.max(0,p.feather-dt);
        if(hs.peels?.length){
          const w=where(hs,ros,id);
          for(const trap of hs.peels)if(w&&trap[4]>0&&trap[3]!==p.t&&!p.guard&&!p.rag&&Math.hypot(w[0]-trap[0],w[1]-trap[1],w[2]-trap[2])<.85){
            trap[4]=0;knock(hs,ros,id,'',5,3,2);
          }
        }
        // Keep fractional ticks. Rounding every 60 Hz step shortens a 15s stun to 12.5s.
        p.rag=Math.max(0,p.rag-dt);
        p.guard=Math.max(0,(p.guard||0)-dt);
        p.cd=Math.max(0,p.cd-dt);
        if(p.blow && p.rag<=1e-6){p.blow=null;p.rag=0;p.guard=S.bat.guard;}
      }
      // the golden kettle turns up halfway through, somewhere in the house
      if (!hs._.gold && hs.rem <= hs.cfg.move.time * (1 - S.gold.at)) {
        hs._.gold = 1;
        const spots = E.world().def.goldSpots || [[0, -12]], [x, z, y] = spots[Math.floor(Math.random() * spots.length)];
        const g = addGood(hs, KIND.kettle, x, z, 0, y || 0); g[12] = 1; g[13] = S.gold.value;
        ev(hs, ['mg', g[0], r1(x), r1(z)]);
      }
      prepareCargo(); if(R)return cargo(hs,ros,dt);
      // carried things follow their carriers; a helper who wanders off lets go
      for (const g of hs.goods) {
        if (!g[6]) continue;
        const w = where(hs, ros, g[6]);
        if (!w || hs.pl[g[6]]?.al !== 1) { letGo(hs, ros, g[6]); continue; }
        let h = g[7] ? where(hs, ros, g[7]) : null;
        if (g[7] && (!h || hs.pl[g[7]]?.al !== 1 || gap(g, h) > S.helpGap)) { g[7] = ''; h = null; }
        const c = carried(g, w, h);
        // Tether velocity rides in the same snapshot slots as thrown velocity.
        const spring=heavy(g) && !h ? 12 : 19;
        const steps=Math.max(1,Math.ceil(dt*90)), delta=dt/steps;
        if (Math.hypot(c[0]-g[2],c[2]-g[4])>5) {
          for(let i=0;i<3;i++){g[2+i]=c[i];g[9+i]=0;}
        }
        for(let j=0;j<steps;j++) for(const axis of [1,0,2]){
          const v=9+axis, pos=2+axis, old=g[pos];
          g[v]=clamp(g[v]+((c[axis]-old)*spring*spring-g[v]*spring*1.55)*delta,-18,18);
          g[pos]+=g[v]*delta;
          if(solidAt(g[2],g[3]+.15,g[4])){
            if(Math.abs(g[v])>7) damage(hs,g,Math.abs(g[v])*.8);
            g[pos]=old;g[v]*=-.28;
          }
        }
        g[5]+=Math.atan2(Math.sin(c[3]-g[5]),Math.cos(c[3]-g[5]))*(1-Math.exp(-dt*spring*.55));
      }
      // thrown things fly, stop at walls, knock over whoever they reach and land
      const steps = Math.max(1, Math.ceil(dt / .01)), h = dt / steps;
      for (const g of hs.goods) {
        if (!g[8]) continue;
        const by = hs._.fly[g[0]] || '', team = hs.pl[by]?.t;
        for (let i = 0; i < steps && g[8]; i++) {
          const ox = g[2], oy = g[3], oz = g[4];
          g[2] += g[9] * h; g[3] += g[10] * h; g[4] += g[11] * h; g[10] -= S.gravity * h;
          if (solidAt(g[2], g[3] + .15, g[4])) { g[2] = ox; g[4] = oz; damage(hs, g, Math.hypot(g[9], g[11])); // Ricochet off the blocked axis, retaining tangential momentum.
            const blockedX=solidAt(ox+g[9]*h,g[3]+.15,oz);
            g[9] *= blockedX ? -.38 : .68; g[11] *= blockedX ? .68 : -.38;
          }
          if (solidAt(g[2], g[3] + .15, g[4]) && g[10] > 0) { g[3] = oy; g[10] = 0; } // under a ceiling
          const fast = Math.hypot(g[9], g[11]);
          if (fast >= S.hit.speed) for (const k of ids) {
            const q = hs.pl[k];
            if (k === by || q.t === team || q.rag > 0) continue;
            const o = where(hs, ros, k);
            if (!o || Math.hypot(o[0] - g[2], o[2] - g[4]) > .55 || g[3] < o[1] - .3 || g[3] > o[1] + 1.9) continue;
            knock(hs, ros, k, by, g[9] / fast * S.hit.push, g[11] / fast * S.hit.push, S.hit.down);
            damage(hs, g, fast * .7); // people are softer than walls
            g[9] *= .2; g[11] *= .2;
            break;
          }
          const floor = floorAt(g[2], g[4], g[3] + .3);
          if (g[3] <= floor && g[10] <= 0) { const hit = Math.hypot(g[9], g[10], g[11]); settle(g, g[3] + .3); delete hs._.fly[g[0]]; damage(hs, g, hit); }
          else if (g[3] < -20) { const q = hs._.home[g[0]] || [0, -12, 0]; g[2] = q[0]; g[4] = q[1]; settle(g, 1); delete hs._.fly[g[0]]; }
        }
        g[2] = r2(g[2]); g[3] = r2(g[3]); g[4] = r2(g[4]);
      }
      cleanup(hs);
    },
    check(hs, ros) {
      if (hs.rem > 0) return;
      ready(hs);
      // the side with the most money in its van wins; a tie at the top is a draw
      const t = totals(hs), sides = ffa() ? [...new Set(Object.values(hs.pl).map(p => p.t).filter(k => k in t))] : TEAMS;
      const best = Math.max(0, ...sides.map(k => t[k] || 0)), top = sides.filter(k => (t[k] || 0) === best);
      const win = top.length === 1 ? top[0] : 'draw';
      // each good in a van pays whoever last carried it, if they are on that van's team
      for (const g of hs.goods) {
        const v = vanOf(g), who = hs.pl[hs._.last[g[0]]];
        if (v && who && who.t === v) who.sc = r1((who.sc || 0) + valueOf(g) / S.points.per);
      }
      for (const id in hs.pl) { const p = hs.pl[id]; if (p.t === win && p.on) p.sc = r1((p.sc || 0) + S.points.win); }
      for (const g of hs.goods) if (g[6] || g[8]) { grips(g,[]);settle(g); }
      loads(hs);
      ev(hs, ['mw', ...hs.mv]);
      end(hs, win);
    },
    bots(hs, ros, dt) {
      if (hs.ph !== 'play') { for (const id in hs.bots) if (hs.pl[id]?.al === 1) idle(hs.bots[id], dt); return; }
      ready(hs);
      const late = hs.rem < hs.cfg.move.time * .6;
      for (const id in hs.bots) {
        const b = hs.bots[id], p = hs.pl[id], ai = hs._.ai[id] ||= {};
        if (!p || p.al !== 1) continue;
        if (p.rag > 0) { const k = Math.exp(-dt * S.slide); b.kx = (b.kx || 0) * k; b.kz = (b.kz || 0) * k; E.move(b, b.kx, b.kz, dt, .35, 1.8); continue; }
        const v = speed(p, true) * .85, go = (x, z, y, direct) => steer(b, ai, x, z, v, dt, !!direct, y);
        // hop over the museum's laser
        if (E.world().def.job === 'gallery' && b.y < .2 && Math.abs(b.x) > 1.3 && Math.abs(b.x) < 16.2) { const d = b.z + 9, way = Math.cos(b.yaw || 0) < 0 ? 1 : -1; if (Math.abs(d) < 1 && Math.abs(d) > .35 && d * way < 0) b.vy = 4.8; }
        const van = vans().find(q => q[4] === p.t), mine = p.hd ? hs.goods.find(q => q[0] === p.hd) : null;
        ai.think = (ai.think || 0) - dt;
        if (mine) {
          if (mine[7] === id) { // helping: walk beside the holder, a little behind the thing
            const w = where(hs, ros, mine[6]);
            if (w) go(mine[2] + (mine[2] - w[0]) * .6, mine[4] + (mine[4] - w[2]) * .6, mine[3] - .5, true); else idle(b, dt);
            continue;
          }
          if (!ai.drop || ai.dropFor !== mine[0]) { ai.drop = [rand(van[0] + .6, van[1] - .6), rand(van[2] + .8, van[3] - 1)]; ai.dropFor = mine[0]; }
          const c = mine[14] ? mine.slice(2,5) : carried(mine, [b.x, b.y, b.z, b.yaw], null);
          // not getting anywhere with it: put it down, and look at something else for a while
          const far = mine[14] && Math.hypot(mine[2] - b.x, mine[4] - b.z) > 2.6 + sizeOf(mine).rad;
          ai.jam = ai.at && Math.hypot(ai.at[0] - b.x, ai.at[1] - b.z) < .5 || far ? (ai.jam || 0) + dt : 0; if (!ai.jam || far && ai.jam < dt * 2) ai.at = [b.x, b.z];
          if (ai.jam > (far ? 1.2 : 3)) { RULES.act(hs, id, [0, 'drop'], ros); (ai.skip ||= {})[mine[0]] = hs.rem - 9; ai.jam = 0; ai.at = null; ai.drop = null; ai.goal = null; ai.think = 0; continue; }
          if (inVan(van, c[0], c[2]) && (mine[14] ? c[2] > Math.max(van[2] + .9, ai.drop[1] - .4) || ai.jam > .9 && c[2] > van[2] + .5 : inVan(van, b.x, b.z))) { RULES.act(hs, id, [0, 'drop'], ros); ai.drop = null; ai.goal = null; continue; }
          // sturdy things get thrown in from the kerb to save the walk (anything not fragile, when time is short);
          // fragile things are always carried
          const kind = fragility(mine);
          if (!heavy(mine) && (kind === 'sturdy' || (kind === 'normal' && hs.rem < 20))) {
            const pitch = lob(b, van);
            if (pitch !== null) { RULES.act(hs, id, [0, 'toss', b.yaw, pitch], ros); ai.drop = null; ai.goal = null; idle(b, dt); continue; }
          }
          // line up behind the van first, then straight in
          const mid = (van[0] + van[1]) / 2, off = Math.abs(b.x - mid);
          if (b.z > van[2] - 1.9 && off < 1.2) go(mid, van[3] - 1.2, .4, true);
          else if (off < .4 && b.z > van[2] - 4.6 && b.z < van[2]) go(mid, van[2], .4, true);
          else go(mid, van[2] - 3.5, 0);
          continue;
        }
        // trip up a rival who is carrying something, now and then
        ai.calm = (ai.calm || 0) - dt;
        if (p.cd <= 0 && ai.calm <= 0 && (ai.mean ?? (ai.mean = Math.random()<.5 || (TEAMS.includes(p.t) && Object.keys(hs.bots).find(k=>hs.pl[k]?.t===p.t)===id)))) {
          // the rival worth tripping most: what they carry (fragile things break when dropped), and how close
          let foe = null, near = 99, most = 0;
          for (const k of aliveIds(hs)) {
            const q = hs.pl[k], o = q.t !== p.t && q.hd && where(hs, ros, k);
            const d = o ? Math.hypot(o[0] - b.x, o[2] - b.z) : 99, load = o && hs.goods.find(g => g[0] === q.hd);
            if (d >= 4 || !load) continue;
            const worth = valueOf(load) * (fragility(load) === 'fragile' ? 1.5 : 1) / (d + 1);
            if (worth > most) { most = worth; near = d; foe = o; }
          }
          if (foe) {
            b.yaw = Math.atan2(b.x - foe[0], b.z - foe[2]);
            if (near < 1.5) { RULES.act(hs, id, [0, 'shove', b.yaw], ros); ai.calm = rand(3, 7); } else go(foe[0], foe[2], foe[1], true);
            continue;
          }
        }
        // a teammate dragging something heavy on their own gets a hand
        if (ai.think <= 0 || !ai.goal) {
          ai.think = rand(.6, 1.2); ai.goal = null;
          let best = 0;
          for (const g of hs.goods) {
            if (g[8] || ai.skip && ai.skip[g[0]] < hs.rem) continue;
            const d = Math.hypot(g[2] - b.x, g[4] - b.z) + Math.abs(g[3] - b.y) * 2, van0 = vanOf(g);
            let score;
            if (g[6]) {
              if (!heavy(g) || g[7] || hs.pl[g[6]]?.t !== p.t || g[6] === id) continue;
              score = valueOf(g) / (d + 4) * 1.6;
            } else {
              if (van0 === p.t) continue;
              score = valueOf(g) / (d + 6) * (heavy(g) ? .55 : 1) * (van0 ? (late ? .8 : .1) : 1) * (g[12] ? 3 : 1);
            }
            if (score > best) { best = score; ai.goal = g[0]; }
          }
        }
        const g = ai.goal && hs.goods.find(q => q[0] === ai.goal);
        if (!g || g[8] || (g[6] && (g[7] || !heavy(g) || hs.pl[g[6]]?.t !== p.t))) { ai.goal = null; idle(b, dt); continue; }
        // out of a van only through its open back, not through the side
        const from = vanAt(g), load = from >= 0 && vans()[from], open = !load || inVan(load, b.x, b.z) || b.z < load[2] && Math.abs(b.x - (load[0] + load[1]) / 2) < 1.3;
        if (open && canTake(g, [b.x, b.y, b.z])) { b.yaw = Math.atan2(b.x - g[2], b.z - g[4]); RULES.act(hs, id, [0, 'grab', g[0]], ros); if (!p.hd) ai.goal = null; idle(b, dt); }
        else {
          // no way through to it: leave it for now
          if (!ai.at || Math.hypot(ai.at[0] - b.x, ai.at[1] - b.z) > .6) { ai.at = [b.x, b.z]; ai.jam = 0; } else if ((ai.jam = (ai.jam || 0) + dt) > 2.5) { (ai.skip ||= {})[g[0]] = hs.rem - 25; ai.jam = 0; ai.goal = null; ai.think = 0; }
          go(g[2], g[4], g[3] - (heavy(g) ? 0 : .2));
        }
      }
    },
    pub(hs, out) {
      if (!hs.goods) return;
      out.goods = hs.goods.map(g => {
        if(g[14])return [...g.slice(0,14).map(v=>typeof v==='number'?r2(v):v),g[14].map(v=>Math.round(v*1000)/1000),g[15],g[16]||[]];
        const moving = g[6] || g[7] || g[8] || g[12];
        if (moving) return [g[0], g[1], r2(g[2]), r2(g[3]), r2(g[4]), r2(g[5]), g[6], g[7], g[8], r2(g[9]), r2(g[10]), r2(g[11]), g[12], valueOf(g)];
        const out = [g[0], g[1], r1(g[2]), r2(g[3]), r1(g[4]), r2(g[5])];
        if (valueOf(g) !== priceOf(g)) out.push(valueOf(g)); // only damaged things carry their value
        return out;
      });
    },
  };
  H.addMode('move', { name: 'Moving Day', map: 'maple', min: 2 }, { rounds: 3, time: 180, ffa: 0 }, RULES);

  // ---------- the map: one bungalow on Maple Lane, a van for each team at the kerb ----------
  // ffa: the free for all street, with ten white vans 4.4 m apart (listed centre out, so the first few used are
  // the ones nearest the front door)
  const SITES = LM.MovingSites || {};   // the buildings of src/moving-sites.js
  const jobs={
    penthouse:['Skyline Penthouse',0x16364a,0xffbf60,0xdee9ee],
    depotmove:['Flatpack Depot',0x165795,0xffce21,0x878d98],
    gallery:['Midnight Museum',0x5e1831,0xf4be6f,0xd2c3ad],
    manorhaul:['Westgate Mansion',0x385843,0xf7ebcb,0x925c42],
    freight:['Rolling Freight',0x17334b,0xe15a31,0x516478]
  };
  const sites=['maple',...Object.keys(jobs)];
  function maple(ffa,job) {
    const boxes = [], H0 = job==='depotmove'?7:3, T = .2, SILL = .95, HEAD = 2.15, DOOR = 2.35;
    const box = (x1, x2, y1, y2, z1, z2, c, flag = 0, k) => boxes.push([r2((x1 + x2) / 2), y1, r2((z1 + z2) / 2), r2(x2 - x1), r2(y2 - y1), r2(z2 - z1), c, flag, k]);
    const WALL = 0xeee3cf, TRIM = 0xfaf6ee, OUT = 0xd7c3a0, ROOF = 0x7a3f36, GRASS = 0x6ea65a, ROAD = 0x45474d, KERB = 0xb9b6ae;
    // a wall along x at z, with door ('d') and window ('w') gaps [from, to, kind]
    function wallX(z, x1, x2, gaps, c) {
      let at = x1;
      for (const [a, b, k] of [...gaps].sort((p, q) => p[0] - q[0])) {
        if (a > at) box(at, a, 0, H0, z - T / 2, z + T / 2, c, 0, 'plaster');
        if (k === 'w') { box(a, b, 0, SILL, z - T / 2, z + T / 2, c, 0, 'plaster'); box(a, b, HEAD, H0, z - T / 2, z + T / 2, c, 0, 'plaster'); box(a, b, SILL, SILL + .05, z - T / 2 - .06, z + T / 2 + .06, TRIM, 1); }
        else box(a, b, DOOR, H0, z - T / 2, z + T / 2, c, 0, 'plaster');
        at = b;
      }
      if (x2 > at) box(at, x2, 0, H0, z - T / 2, z + T / 2, c, 0, 'plaster');
    }
    function wallZ(x, z1, z2, gaps, c) {
      let at = z1;
      for (const [a, b, k] of [...gaps].sort((p, q) => p[0] - q[0])) {
        if (a > at) box(x - T / 2, x + T / 2, 0, H0, at, a, c, 0, 'plaster');
        if (k === 'w') { box(x - T / 2, x + T / 2, 0, SILL, a, b, c, 0, 'plaster'); box(x - T / 2, x + T / 2, HEAD, H0, a, b, c, 0, 'plaster'); box(x - T / 2 - .06, x + T / 2 + .06, SILL, SILL + .05, a, b, TRIM, 1); }
        else box(x - T / 2, x + T / 2, DOOR, H0, a, b, c, 0, 'plaster');
        at = b;
      }
      if (z2 > at) box(x - T / 2, x + T / 2, 0, H0, at, z2, c, 0, 'plaster');
    }
    // ground: lawn all round, a path and a drive, the pavement and the road
    box(-40, 40, -.4, 0, -40, 40, GRASS, 0, 'grass');
    box(-24, 24, 0, .012, 5, 7, KERB, 0, 'concrete');
    box(-24, 24, 0, .006, 7, 18, ROAD, 0, 'concrete');
    for (let x = -22; x < 22; x += 4) box(x, x + 2, .006, .016, 12.4, 12.6, 0xf2efe6, 1);
    box(-1.1, 1.1, 0, .01, -4, 5, 0xc9bfae, 0, 'concrete');
    // the house: x -11..11, z -20..-4, four rooms either side of a hall
    const site = job && SITES[job], plan = site ? site.make() : null;
    if(plan){
      boxes[0][6]=site.ground[0]; boxes[0][8]=site.ground[1];
      boxes.push(...plan.boxes);
    }else if(job){   // the Flatpack Depot: one tall hall of racks, with a roller line down each side of the middle aisle
      const [,wall,trim,floor]=jobs[job];
      boxes[0][6]=floor;
      box(-19,19,0,.04,-23,-3,floor,0,'wood');
      for(const side of [-1,1]){
        const x=side*18;
        wallZ(x,-22,-4,[[-13,-10,'d']],wall);
        for(let j=0;j<5;j++)box(x-.32,x+.32,0,4,-5-j*4,-4.5-j*4,trim,0,'metal');
        for(const col of [4.5,12.4])for(const z of [-17,-8]){
          const a=col*side;
          box(a-.55,a+.55,0,5.35,z-2.1,z+2.1,0x725238,0,'metal');
          for(const y of [.2,1.5,2.6])box(a-.6,a+.6,y,y+.08,z-2.12,z+2.12,trim,1);
        }
      }
      wallX(-22,-18,18,[[-2,2,'d']],wall);
      wallX(-4,-18,18,[[-10,-7,'d'],[-1.7,1.7,'d'],[7,10,'d']],wall);
      box(-18,18,7,7.25,-22,-4,wall);
        for(const x of [-15,15]){
          box(x-.85,x+.85,0,.94,-2.8,-.3,trim,0,'metal');
          box(x-.8,x+.8,.94,2.5,-.65,-.35,wall,0,'metal');
          for(const d of [-.64,.64]){
            box(x+d-.08,x+d+.08,.94,2.5,-2.65,-2.45,wall);
            box(x+d-.09,x+d+.09,.08,.18,-.35,1.2,0x233142);
            for(const z of [-2.35,-.75])box(x+d-.28,x+d+.28,0,.55,z-.32,z+.32,0x233142);
          }
          box(x-.85,x+.85,2.5,2.65,-2.7,-.3,trim);
        }
    }else{
    box(-11, 11, 0, .04, -20, -4, 0xa8794f, 0, 'wood');
    box(-11.1, 11.1, H0, H0 + .3, -20.1, -3.9, OUT, 0, 'plaster');              // ceiling and flat roof
    box(-11.4, 11.4, H0 + .3, H0 + .5, -20.4, -3.6, ROOF, 1);                     // roof trim
    wallX(-4, -11, 11, [[-7.9, -6.1, 'w'], [-1, 1, 'd'], [6.1, 7.9, 'w']], OUT);   // front, with a wide door for sofas
    wallX(-20, -11, 11, [[-8, -6, 'w'], [-3.4, -1.8, 'w'], [5.2, 7, 'd'], [8.4, 9.8, 'w']], OUT);
    wallZ(-11, -20, -4, [[-17.5, -15.5, 'w'], [-9, -7, 'w']], OUT);
    wallZ(11, -20, -4, [[-17.5, -15.5, 'w'], [-9, -7, 'w']], OUT);
    wallZ(-1.5, -20, -4, [[-9.8, -7.9, 'd'], [-17.4, -15.5, 'd']], WALL);
    wallZ(1.5, -20, -4, [[-9.8, -7.9, 'd'], [-17.4, -15.5, 'd']], WALL);
    wallX(-12, -11, -1.5, [[-7, -5, 'd']], WALL);
    wallX(-12, 1.5, 11, [[5, 7, 'd']], WALL);
    // kitchen units along the back wall stay put
    box(-10.8, -4.4, 0, .9, -19.9, -19.3, 0xe8e2d4, 0, 'wood'); box(-10.85, -4.35, .9, .95, -19.95, -19.25, 0x6b6f76, 1);
    // rugs (a little above the floor so they never flicker)
    box(-8.5, -4.5, .04, .055, -10.5, -6, 0x9c4f45, 1); box(5, 9, .04, .055, -10.5, -6.5, 0x48709a, 1); box(-1.2, 1.2, .04, .052, -19.5, -4.5, 0x6d5a8c, 1);
    }
    // garden fence and the invisible edge
    for (const [x1, x2, z1, z2] of [[-20, 20, -24.1, -23.9], [-20.1, -19.9, -24, 5], [19.9, 20.1, -24, 5]]) box(x1, x2, 0, 1, z1, z2, 0xf3efe4, 0, 'wood');
    for (const [x1, x2, z1, z2] of [[-24, 24, -24.6, -24.2], [-24, 24, 18, 18.4], [-24.4, -24, -24.6, 18.4], [24, 24.4, -24.6, 18.4], [-20.4, -20, -24, 5], [20, 20.4, -24, 5]]) box(x1, x2, 0, 8, z1, z2, 0, 2);
    // the vans: an open back at z 6.4 with a step, the load space is the zone that counts
    const vans = [];
    const STRIPES = [0xff5a36, 0x3fd0e0, 0xffd23f, 0x7ed957, 0xb07cff, 0xff7eb6, 0x4f7cff, 0xff9f1c, 0x2ec4b6, 0x9aa0a8];
    const fleet = !ffa ? [[-8, 'red', 0xd84a3c], [8, 'blue', 0x2f74c6]]
      : [-2.2, 2.2, -6.6, 6.6, -11, 11, -15.4, 15.4, -19.8, 19.8].map((cx, i) => [cx, 'v' + i, 0xeceae4, STRIPES[i]]);
    for (const [cx, team, c, stripe = 0xffffff] of fleet) {
      box(cx - 1.6, cx + 1.6, 0, .4, 6.4, 12.6, 0x8d939b, 0, 'metal');
      box(cx - 1.6, cx + 1.6, 0, .2, 5.7, 6.4, 0x6f757d, 0, 'metal');
      box(cx - 1.78, cx - 1.6, .4, 3.2, 6.4, 12.6, c, 0, 'metal'); box(cx + 1.6, cx + 1.78, .4, 3.2, 6.4, 12.6, c, 0, 'metal');
      box(cx - 1.78, cx + 1.78, .4, 3.2, 12.6, 12.8, c, 0, 'metal'); box(cx - 1.78, cx + 1.78, 3.2, 3.36, 6.4, 12.8, 0xf4f4f2, 0, 'metal');
      box(cx - 1.5, cx + 1.5, .3, 2.6, 12.9, 15.4, c, 0, 'metal'); box(cx - 1.4, cx + 1.4, 1.5, 2.4, 15.4, 15.45, 0x2a3442, 1);
      for (const [wx, wz] of [[-1.55, 7.6], [1.55, 7.6], [-1.55, 11.4], [1.55, 11.4], [-1.55, 14.4], [1.55, 14.4]]) box(cx + wx - .15, cx + wx + .15, 0, .62, wz - .35, wz + .35, 0x1b1b1d, 1);
      box(cx - 1.79, cx - 1.77, 1.4, 2.4, 8, 11, stripe, 1); box(cx + 1.77, cx + 1.79, 1.4, 2.4, 8, 11, stripe, 1);
      vans.push([cx - 1.5, cx + 1.5, 6.45, 12.5, team]);
    }
    // where things stand when the round starts: [prop type, x, z, quarter turns]
    const goods = [
      // living room
      ['sofa', -6.5, -11.2, 0], ['armchair', -9.6, -8.6, 1], ['ctable', -6.5, -8.4, 0], ['tv', -6.5, -4.7, 2], ['lamp', -10.4, -11.4, 0],
      ['plant', -2.3, -4.7, 0], ['bookshelf', -10.6, -5.6, 1], ['radio', -3.2, -6, 0], ['piano', -3.2, -11.3, 0],
      // kitchen
      ['fridge', -10.3, -13, 1], ['table', -7, -16.2, 0], ['chair', -7.9, -15.3, 2], ['chair', -6.1, -15.3, 2], ['chair', -7.9, -17.1, 0], ['chair', -6.1, -17.1, 0],
      ['microwave', -9.5, -19.6, 0, .95], ['kettle', -6.2, -19.6, 0, .95], ['mug', -5, -19.6, 0, .95], ['washer', -2.5, -19.3, 0], ['bin', -3.4, -12.8, 0],
      // bedroom
      ['bed', 8, -9.3, 0], ['drawers', 10.4, -5.4, 3], ['lamp', 10.3, -11.3, 0], ['teddy', 6.3, -7.1, 0], ['wardrobe', 3.2, -11.3, 0], ['tv', 3.2, -4.7, 2],
      // study and bathroom
      ['desk', 6, -19.2, 0], ['computer', 7.6, -18.6, 1], ['officechair', 6, -18.2, 2], ['bookshelf', 10.6, -17.8, 3], ['globe', 9.6, -13, 0],
      ['grandclock', 2.2, -12.7, 0], ['bathtub', 3.3, -17.5, 1], ['toilet', 2.3, -19.3, 0], ['candelabra', 9, -15.5, 0],
      // hall
      ['plant', -.9, -19.4, 0], ['smallbox', .8, -6, 0], ['smallbox', .9, -13, 1],
      // garden and garage things
      ['wheelbarrow', 14.5, -2, 1], ['bench', -15, -1.5, 0], ['toolbox', 15, -18, 0], ['bin', -14, -21.5, 0], ['chair', -15.5, -14, 1], ['chair', -14.2, -14, 3],
      ['plant', 3.5, -2.6, 0], ['plant', -3.5, -2.6, 0], ['smallbox', 14.2, -11, 0], ['smallbox', 15, -11.6, 2],
    ];
    const goldSpots = [[-6, -9.8], [-8.5, -17.8], [7.5, -6.2], [8, -15.5], [0, -10], [-14.5, -19]];
    if(plan){ goods.splice(0,goods.length,...plan.goods); goldSpots.splice(0,goldSpots.length,...plan.gold); }
    else if(job){
      const types=goods.map(g=>g[0]);
      goods.length=0;
      for(const side of [-1,1])for(const x of [1.1,6.5,10,14.8])for(const z of [-5.6,-8.8,-10.7,-14,-17.5,-20.4]){
        let kind=types[(goods.length*7)%types.length];
        if(x===6.5||x===10){
          const aisle=side<0?(z<-12?['fridge','washer','microwave','kettle','table','chair']:['sofa','tv','ctable','lamp','armchair','radio'])
                           :(z<-12?['desk','officechair','computer','globe','bookshelf','plant']:['bed','drawers','lamp','teddy','wardrobe','chair']);
          kind=aisle[(x===10?3:0)+[-5.6,-8.8,-10.7,-14,-17.5,-20.4].indexOf(z)%3];
        }
        goods.push([kind,x*side,z,side>0?1:3]);
      }
      goldSpots.splice(0,goldSpots.length,[0,-16],[8,-15],[-8,-7]);
    }
    const spawns = [];
    for (const v of vans) for (let i = 0; i < (ffa ? 2 : 6); i++) spawns.push([r2((v[0] + v[1]) / 2 + (i % 3 - 1) * 1.1), r2(v[2] - SPAWN_GAP - Math.floor(i / 3) * 1.2)]);
    const lamps = [[-6.2, -8, 2.75], [-6.2, -16, 2.75], [6.2, -8, 2.75], [6.2, -16, 2.75], [0, -12, 2.75]].map(([x, z, y]) => plan ? [x * 1.9, z - 1, job === 'freight' ? 3.3 : 2.95] : [x, z, y]);
    return { job, title: job?jobs[job][0]:'Maple Lane', ffa: !!ffa, boxes, props: [], spawns, lamps, vans, goods, goldSpots, soft: plan ? plan.soft : [], ramps: [...(plan ? plan.ramps : []), ...vans.map(v => [(v[0] + v[1]) / 2, 4.9, 's', 3.2, 0, .42, 1.55])], lifts: plan ? plan.lifts : [], bounds: [-24, 24, -24.2, 18],
      theme: { bg: 0xbfe2f5, sky: [0x4f9be0, 0xdcefff, 0xffe2b8], fog: [0xd8ecf7, 45, 130], ...(site ? site.look : {}), hemi: [0xfff8ee, 0x8a9a7a, 1], sun: [0xffeed2, .85, [8, 18, 6]], floor: 'grass' } };
  }
  LM.MAPS.maple = () => maple(false); LM.MAPS.mapleffa = () => maple(true);
  LM.MAP_TITLES.maple = LM.MAP_TITLES.mapleffa = 'Maple Lane';
  for(const job of Object.keys(jobs))for(const ffa of [false,true]){
    const id=job+(ffa?'ffa':'');
    LM.MAPS[id]=()=>maple(ffa,job);LM.MAP_TITLES[id]=jobs[job][0];
  }
  LM.MAP_MODES.move=sites;

  LM.move = { setRapier(lib){R=lib;}, S, KINDS, full, carried, heavy, valueOf, priceOf, fragility, nameOf, vanOf, speed, canTake };

  // ---------- drawing and controls (only used by the page, never by the tests) ----------
  const T3 = window.THREE;
  if (!T3 || !T3.InstancedMesh) return;

  // ---------- scenery: a pitched roof, the street sign and the neighbours' houses past the fence ----------
  function street(k, ffa) {
    const cream = 0xf6ecd8, oak = 0x6b4a33, ink = 0x2c2a2e;
    LM.Art.treeRing(k, 38, 30);
    // Open-sided trade arch over the central path.
    k.box(0,.034,2,3.5,.035,2.1,0x292336,'metal');
    for(const side of [-1,1]){
      k.box(side*1.7,1.54,2,.14,3,.15,0xf8b437,'metal');
      k.box(0,.06,2+side,3.55,.03,.13,0xffbf40,'paint');
      k.sign(0,2.89,2+side*.16,3.6,.49,'CASH  /  GEAR',0x222334,0xffc642,side>0?0:Math.PI);
    }
    k.box(0,2.9,2,3.76,.59,.28,0x212233,'metal');
    const job=k.def.job,sun=0xffb838;
    if(job){
      const [name,wall,trim]=jobs[job];
      if(SITES[job]){ const B=SITES[job].make(); SITES.glaze(k,B); SITES[job].dress(k,B); }
      else {
      k.sign(0,5.26,-3.59,15,2,name.toUpperCase(),wall,trim,0);
      for(const side of [-1,1]){
        {
          const steel=0x16487b,orange=0xf37826;
          // Twin banks of pallet bays with floor-facing aisle codes.
          for(const col of [4.5,12.4])for(const z of [-17,-8]){
            const a=side*col,num=(side===1?4:0)+(col>5?2:0)+(z===-8?1:2);
            for(const dx of [-.64,.64]){
              for(const dz of [-2.13,0,2.13])k.box(a+dx,2.78,z+dz,.11,5.56,.13,steel,'metal');
              for(let row=0;row<4;row++){
                const y=.14+1.32*row;
                k.box(a+dx,y,z,.11,.15,4.32,orange,'metal');
                for(let n=0;n<4;n++){
                  const pz=z-1.53+n*1.02;
                  k.box(a+dx,y+.65,pz,.075,1.08,.94,[0xcf9864,0xe9ba7d,0xac663b][(num+n+row)%3],'wood');
                  k.box(a+dx*1.07,y+.65,pz,.025,1.08,.09,0xecd09c,'paint');
                  k.box(a+dx*1.08,y+.43,pz+.21,.03,.19,.29,cream,'paint');
                }
              }
            }
            for(const dir of [-1,1]){
              k.box(a,2.62,z+dir*2.12,1.35,5.14,.08,steel,'metal');
              k.sign(a,3.34,z+dir*2.18,1.25,1.05,'0'+num,trim,ink,dir>0?0:Math.PI);
              for(let j=0;j<3;j++)k.box(a,1.13+j*.39,z+dir*2.18,1.32,.14,.06,trim,'paint');
            }
          }
          // Showroom islands, illuminated picking lanes and collection doors.
          for(const z of [-6,-10,-15,-19]){
            k.box(side*8.35,.054,z,5.6,.016,3.4,z<-11?0x477672:0x964936,'carpet');
            k.box(side*9,6.68,z,18,.27,.2,steel,'metal');
            for(const x of [2,8,15])k.box(side*x,6.45,z,3.6,.12,.32,0xfff8da,'lit');
          }
          for(const x of [1.71,3.19])k.box(x*side,.076,-12,.1,.07,16.6,trim,'paint');
          k.box(side*9,5.2,-3.85,18,3.6,.22,steel,'metal');
          k.box(side*9,6.9,-3.69,18,.28,.27,trim,'paint');
          k.sign(side*8.5,2.94,-3.8,4.4,.72,side<0?'01   LIVING':'02   BEDROOM',trim,ink,0);
          k.sign(side*8.5,3.22,-4.18,4.2,.72,'VANS   /   EXIT',0x12694c,cream,Math.PI);
          k.sign(side*8,4.7,-21.78,9,1.45,side<0?'KITCHENS':'HOME OFFICE',steel,trim,0);
        }
        for(let i=0;i<26;i++)k.box(2.45*side,.067,-4-i*.65,1.35,.025,.43,i%2?trim:ink,'metal');
      }
      }
    }else{
    k.roof(0, 3.5, -12, 23.2, 17.2, 2.6, 0x8a3f35, 'wood', 0, cream);
    k.box(-6.5, 5.2, -15, .9, 2.2, .9, 0xa85a44, 'brick');
    // Mouldings frame the existing openings without covering the jump routes.
    const spruce = 0x23645f, sun = 0xffb838;
    for (const side of [-1,1]) {
      k.box(side*5.98,.19,-3.865,9.85,.36,.08,oak,'wood');
      k.box(side*10.89,1.59,-3.842,.24,3.18,.14,cream,'wood');
      k.box(side*1.088,1.19,-3.84,.16,2.38,.15,spruce,'wood');
      k.box(side*1.32,2.02,-3.78,.21,.37,.21,ink,'works');
      k.box(side*1.32,2.04,-3.665,.155,.24,.04,0xffcd79,'lit');
      const x=7*side;
      for (const edge of [-1,1]) {
        k.box(x+edge*.98,1.56,-3.843,.145,1.48,.145,cream,'wood');
        k.box(x+edge*1.32,1.56,-3.842,.48,1.38,.11,spruce,'wood');
        for(let j=0;j<7;j++)k.box(x+edge*1.32,1.045+j*.17,-3.769,.416,.098,.055,0x428078,'wood',-.24);
      }
      k.box(x,.925,-3.765,2.25,.105,.29,cream,'wood');
      k.box(x,2.225,-3.812,2.23,.16,.19,cream,'wood');
    }
    k.box(0,2.45,-3.815,2.4,.19,.18,spruce,'wood');
    k.box(0,2.68,-3.56,3.12,.135,.88,0x953c31,'wood',.16);
    k.box(0,2.58,-3.12,3.17,.14,.09,cream,'wood');
    k.box(0,.026,-3.44,1.6,.016,.72,0x975839,'carpet');
    k.box(0,3.09,-3.84,22.14,.21,.18,spruce,'wood');
    k.box(-6.5,6.3,-15,1.16,.19,1.16,ink,'works');
    }
    // Panel trucks share the physics fleet layout, including individual FFA stripes.
    for (const [left,right,,,team] of k.def.vans) {
      const cx=(left+right)/2, cab=team==='red'?0xbb4131:team==='blue'?0x28518a:0x465669;
      k.at(cx,0,0,0,()=>{
        // the loading ramp furniture slides up
        k.box(0,.2,5.68,2.9,.05,1.62,0x7c848c,'metal',-.264);
        for(const s of [-1,1])k.box(s*1.42,.225,5.68,.07,.07,1.62,sun,'paint',-.264);
        for(let i=0;i<6;i++)k.box(0,.045+.066*i,5.03+i*.25,2.7,.03,.05,ink,'works',-.264);
        k.box(0,3.19,6.35,3.67,.31,.16,ink,'works');
        k.sign(0,3.19,6.256,2.64,.26,'LIFT  /  HAUL',ink,sun,Math.PI);
        k.box(0,.31,6.375,3.26,.15,.055,sun,'paint');
        for(let i=-5;i<=5;i++)k.box(i*.294,.31,6.337,.128,.15,.026,ink,'paint',0,0,-.45);
        for(let i=0;i<6;i++)k.box(0,.407,6.85+i*.96,3.15,.012,.044,ink,'works');
        k.box(0,1.73,12.59,2.68,1.86,.048,ink,'works');
        k.sign(0,1.74,12.553,2.5,.61,'LOAD HERE',ink,cream,Math.PI);
        k.box(0,2.64,14.16,3.15,.139,2.65,cream,'paint');
        k.box(0,.63,15.46,3.13,.25,.19,ink,'works');
        for(let j=0;j<4;j++)k.box(0,.87+j*.13,15.426,1.6,.067,.068,ink,'works');
        for(const side of [-1,1]){
          k.box(side*1.695,1.79,6.35,.215,2.84,.124,ink,'works');
          for(const y of [.65,.92,2.79])k.box(side*1.695,y,6.27,.146,.18,.05,y>2?sun:0xff4132,'lit');
          k.box(side*1.81,2.97,9.58,.09,.12,6.2,cream,'paint');
          k.box(side*1.81,.73,9.58,.09,.18,6.2,ink,'works');
          k.box(side*1.515,1.982,14.38,.065,.83,1.7,0x203347,'paint');
          k.box(side*1.56,1.91,14.38,.034,.5,1.42,0x52768b,'paint');
          k.box(side*1.57,1.29,13.67,.085,.08,.34,ink,'works');
          k.box(side*1.16,1.08,15.44,.45,.35,.125,0xffdc8d,'lit');
          k.box(side*1.16,1.34,15.428,.45,.098,.093,sun,'lit');
          k.sign(side*1.812,1.92,9.5,3.91,.946,'LIFT  /  HAUL',cab,cream,side*Math.PI/2,false);
          for(const z of [7.6,11.4,14.4]){
            const axle=(a,b,r,c)=>k.pipe([side*a,.46,z],[side*b,.46,z],r,c,'works',16);
            axle(1.43,1.84,.473,ink); axle(1.84,1.87,.306,0x81909b);
            axle(1.87,1.89,.211,0x33394a); axle(1.89,1.92,.114,cream);
          }
        }
      });
    }
    if(job)return;
    // the neighbours: one house each side, and three across the road
    for (const [x, z, ry, wall, roof] of [[-34, -12, Math.PI / 2, 0xd9c7a6, 0x5a4a6a], [34, -12, -Math.PI / 2, 0xbfd1c5, 0x6a3d3a], [-18, 30, Math.PI, 0xe6d3b8, 0x4d5d6e], [0, 31, Math.PI, 0xd4b9a4, 0x7a4b3b], [18, 30, Math.PI, 0xc9d3dc, 0x5e4636]]) {
      k.at(x, 0, z, ry, () => {
        k.box(0, 1.6, 0, 12, 3.2, 9, wall, 'plaster');
        k.roof(0, 3.2, 0, 12.6, 9.6, 2.2, roof, 'wood', 0, cream);
        k.window(-3, 1.6, 4.52, 1.8, 1.3, 0, 'day', cream);
        k.window(3, 1.6, 4.52, 1.8, 1.3, 0, 'day', cream);
        k.box(0, 1.1, 4.55, 1.2, 2.2, .1, oak, 'wood');
      });
    }
    // the street sign stands on the kerb, or on the lawn's edge where the free for all vans fill the kerb
    const [sx, sz] = ffa ? [-4.4, 4.5] : [-3.2, 6.3];
    k.box(sx, 1.2, sz, .08, 2.4, .08, 0x5d646c, 'metal');
    k.board(sx, 2.3, sz, 1.6, .34, 'MAPLE LANE', 0, 0x2d6a46, cream);
    k.sign(0, 3.6, -3.82, 2.4, .4, 'Nº 12', ink, cream, 0, false);
  }
  const look = { sky: ['borough', 0x5aa0d6, 0x86a07a, .4, 2, 1.32, .41, 1.04],
    light: { hemi: [0xfff3df, 0x98a6a0, .98], sun: [0xffd9a0, .86, [9, 19, 7]], fog: [0xd6e6ee, 40, 120] } };
  if (LM.Art) Object.assign(LM.Art.worlds, { // the server worker has three.js but no scenery
    maple: { ...look, build: k => street(k, false) }, mapleffa: { ...look, build: k => street(k, true) },
  });
  if(LM.Art)for(const job of Object.keys(jobs))for(const suffix of ['','ffa'])LM.Art.worlds[job+suffix]={...look,build:k=>street(k,!!suffix)};
  let V = null;
  const shove = { at: 0 };
  function build() {
    V = { meshes: new Map(), round: '', ring: null, labels: [], pops: [] };
    // Ratchet straps link the first-person grips to the actual moving load.
    V.rig=new T3.Group(); V.rig.name='Hauling grips'; V.rig.visible=false;
    V.hands=[-1,1].map(side=>{
      const grip=new T3.Group(), strap=new T3.Mesh(new T3.BoxGeometry(.014,.009,1),new T3.MeshBasicMaterial({color:0xffba30}));
      const pad=(w,h,d,x,y,z,color)=>{
        const mesh=new T3.Mesh(new T3.BoxGeometry(w,h,d),new T3.MeshLambertMaterial({color}));
        mesh.position.set(x,y,z);grip.add(mesh);
      };
      pad(.126,.12,.29,side*.016,-.037,.14,0x27354c);
      pad(.139,.13,.065,0,0,.044,0xffab27);
      pad(.125,.115,.14,0,0,-.046,0x172334);
      pad(.053,.083,.09,-side*.058,.035,-.051,0xf0a34b);
      for(let i=0;i<3;i++)pad(.034,.081,.073,(i-1)*.039,.028,-.101,0xffc458);
      V.rig.add(grip,strap);
      return {grip,strap,side};
    });
    E.scene.add(V.rig);
    V.beams=[];
    V.beamTube=new T3.CylinderGeometry(1,1,1,8).rotateX(Math.PI/2);
    V.beamDot=new T3.SphereGeometry(.044,8,6);
    V.clubs=[];
    V.club=new T3.Group();V.club.visible=false;E.scene.add(V.club);
    for(const [y,h,r1,r2,color] of [[0,.06,.056,.05,0x201c29],[.16,.27,.034,.032,0x322c40],[.32,.06,.04,.035,0xff5434],[.5,.31,.072,.036,0xe6b063],[.79,.3,.075,.072,0xfad591],[.83,.05,.078,.078,0xe24439],[.94,.036,.062,.074,0x673d30]]){
      const m=new T3.Mesh(new T3.CylinderGeometry(r1,r2,h,12),E.mat(color));m.position.y=y;V.club.add(m);
    }
    V.ring = new T3.Mesh(new T3.TorusGeometry(1, .05, 6, 28), new T3.MeshBasicMaterial({ color: 0xffc23d, transparent: true, opacity: .85, depthWrite: false }));
    V.ring.rotation.x = Math.PI / 2; V.ring.visible = false; E.scene.add(V.ring);
  }
  // free for all: which side a player is on is their own van's key, not a team
  const solo = t => !!t && !TEAMS.includes(t);
  const isFfa = s => !!s && s.map?.endsWith('ffa');
  const colourOf = cl => (LM.COLORS && LM.COLORS[cl | 0]) || 0xffffff;
  const esc = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  // every side with its van money, most first: [{ t, dollars, ids }]
  function ranks(s) {
    const mv = Array.isArray(s.mv) ? s.mv : [], vs = E.world().def.vans || [], out = [];
    vs.forEach((v, i) => {
      const ids = Object.keys(s.pl || {}).filter(id => s.pl[id].t === v[4]);
      if (ids.length) out.push({ t: v[4], dollars: mv[i] | 0, ids });
    });
    return out.sort((a, b) => b.dollars - a.dollars);
  }
  const who = (s, r, id) => r.ids.includes(id) ? 'You' : r.ids.map(k => (s.pl[k] && s.pl[k].nm) || 'Someone').join(' & ');
  function goldify(g) {
    const gold = new T3.MeshLambertMaterial({ color: 0xffc83a, emissive: 0x6b4300 });
    g.traverse(o => { if (o.isMesh) o.material = gold; });
    g.userData.gold = true;
  }
  // Reuse one beam per remote grip, anchored to the two rendered poses.
  function remoteBeam(index,hand,load,height,color,t){
    let beam=V.beams[index];
    if(!beam){
      const root=new T3.Group(), tint=new T3.MeshBasicMaterial({transparent:true,opacity:.48,depthWrite:false});
      root.name='Remote grab beam';
      const light=new T3.MeshBasicMaterial({color:0xfff8de});
      const core=new T3.Mesh(V.beamTube,light),halo=new T3.Mesh(V.beamTube,tint);
      const pulse=new T3.Mesh(V.beamDot,light),tip=new T3.Mesh(V.beamDot,tint);
      root.add(core,halo,pulse,tip);E.scene.add(root);
      beam=V.beams[index]={root,core,halo,pulse,tip,tint,end:new T3.Vector3()};
    }
    const {root,core,halo,pulse,tip,tint,end}=beam;
    hand.updateWorldMatrix(true,false);
    load.updateWorldMatrix(true,false);
    hand.localToWorld(root.position.set(0,-.39,-.06));
    load.localToWorld(end.set(0,height*.5,0));
    const length=root.position.distanceTo(end);
    root.visible=length>.04;
    if(!root.visible)return;
    root.lookAt(end); tint.color.set(color);
    core.position.z=halo.position.z=length*.5;
    core.scale.set(.012,.012,length);halo.scale.set(.032,.032,length);
    pulse.position.z=length*(1-(t*1.55+index*.25)%1);
    tip.position.z=.02;tip.scale.setScalar(1.65);
  }
  function hideAll() {
    if(V.shutters)V.shutters.visible=false;
    for(const o of V.traps||[])o.visible=false;
    for(const o of V.carts||[])o.visible=false;
    for(const b of V.beams)b.root.visible=false;
    for (const g of V.meshes.values()) E.scene.remove(g);
    for(const b of V.bits||[])E.scene.remove(b.o); V.bits=[];
    for(const bat of V.clubs)bat.visible=false;
    V.club.visible=false; V.rig.visible=false; V.delivered = undefined;
    V.meshes.clear(); V.ring.visible = false; for (const l of V.labels) { l.sp.visible = false; l.text = ''; }
    for (const p of V.pops) { E.scene.remove(p.o); E.disposeLabel(p.o); }
    V.pops.length = 0;
  }
  // the price tag floating over van i: its text on a plate of colour c (0xrrggbb)
  function label(i, text, c, x, y, z) {
    let l = V.labels[i];
    if (!l) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96;
      const tex = new T3.CanvasTexture(cv), sp = new T3.Sprite(new T3.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      sp.scale.set(3.2, 1.2, 1); sp.renderOrder = 5; sp.visible = false; E.scene.add(sp);
      l = V.labels[i] = { cv, tex, sp, text: '' };
    }
    l.sp.visible = true; l.sp.position.set(x, y, z);
    if (l.text === text + c) return;
    l.text = text + c;
    const g = l.cv.getContext('2d'), r = c >> 16 & 255, gr = c >> 8 & 255, b = c & 255;
    g.clearRect(0, 0, 256, 96);
    g.fillStyle = `rgba(${r},${gr},${b},.88)`;
    g.beginPath(); g.roundRect ? g.roundRect(6, 10, 244, 76, 18) : g.rect(6, 10, 244, 76); g.fill();
    g.fillStyle = (r * .3 + gr * .59 + b * .11) > 165 ? '#1d1d22' : '#fff'; // dark text on a light plate
    g.font = 'bold 40px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const wide = (g.measureText && (g.measureText(text) || {}).width) || 0;
    if (wide > 228) g.font = 'bold ' + Math.max(18, Math.floor(40 * 228 / wide)) + 'px system-ui,sans-serif';
    g.fillText(text, 128, 50);
    l.tex.needsUpdate = true;
  }
  // a damaged thing: its loss floats up from where it was hurt
  function pop(loss, x, y, z) {
    const o = E.label('-$' + loss, '#ff6a55', true);
    o.position.set(x, y + .9, z); o.scale.set(1.7, .42, 1); o.renderOrder = 6; o.material.depthTest = false;
    E.scene.add(o); V.pops.push({ o, t: 0 });
  }
  // where someone stands on this page: you, or the character drawn for them
  // the good you would take hold of with E, or null
  function near(s, m, id) {
    const me = s.pl[id];
    if (!me || me.hd || !s.goods) return null;
    const w = [m.x, m.y, m.z], fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
    let best = null, score = -1e9;
    for (const q of s.goods) {
      const g = full(q);
      if (!canTake(g, w,s.pl[id])) continue;
      if (holders(g).includes(id)) continue;
      const dx = g[2] - m.x, dz = g[4] - m.z, d = Math.hypot(dx, dz) || 1, k = (dx * fx + dz * fz) / d;
      if (k < .15 && d > .65) continue;
      const sc = k * 2 - d * .4 - Math.abs(Math.atan2(g[3]+.35-m.y-1.5,d)-(m.pitch||0));
      if (sc > score) { score = sc; best = g; }
    }
    return best;
  }
  function held(s, id) { const me = s.pl[id]; if (!me || !me.hd || !s.goods) return null; const q = s.goods.find(g => g[0] === me.hd); return q ? full(q) : null; }
  // The server moves the player capsule. Clients simulate the joints and reconcile
  // the pelvis to that player so everyone sees them stand up in the same place.
  // Reuse the same star meshes for every knockdown. The first turn bursts out from the impact.
  const fallen=new Map(), spareStars=[];
  function dizzyStars(){
    if(spareStars.length)return spareStars.pop();
    const group=new T3.Group();
    group.name='Dizzy stars';
    const star=new T3.Shape();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5, r=i%2 ? .43 : 1;
      star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
    }
    star.closePath();
    const geo=new T3.ShapeGeometry(star);
    for(let i=0;i<3;i++){
      const outline=new T3.Mesh(geo,new T3.MeshBasicMaterial({color:0x85330d,side:T3.DoubleSide}));
      const face=new T3.Mesh(geo,new T3.MeshBasicMaterial({color:0xffdf35,side:T3.DoubleSide}));
      face.scale.setScalar(.76);face.position.z=.055;outline.add(face);group.add(outline);
    }
    return group;
  }
  function falls(c){
    const active=c.s?.mode==='move' && c.s.ph==='play';
    for(const [id,stars] of fallen){
      if(active && c.s.pl[id]?.blow && c.s.pl[id].al===1)continue;
      E.scene.remove(stars);spareStars.push(stars);
      E.ragdolls.remove(id);fallen.delete(id);
      if(active && id===c.id && c.s.pl[id]?.guard>0)LM.sfx.play('bb_shine',.75);
    }
    if(!active)return;
    for(const [id,p] of Object.entries(c.s.pl)){
      if(!p.blow || p.al!==1)continue;
      const view=c.views.get(id), local=id===c.id, pos=local?c.m:view?.cur;
      if(!pos)continue;
      if(!E.ragdolls.has(id)){
        E.ragdolls.spawn(id,c.look(id),[pos.x,pos.y,pos.z],pos.yaw||0,null,'bat',true,view?.char);
        if(p.rag>S.bat.down-1)E.ragdolls.push(id,p.blow[0],4,p.blow[1]);
      }
      const pelvis=E.ragdolls.at(id);
      if(!pelvis)continue;
      const a=1-Math.exp(-c.dt*(p.rag<1?16:4));
      E.ragdolls.shift(id,(pos.x-pelvis.x)*a,(pos.z-pelvis.z)*a);
      if(!fallen.has(id)){const stars=dizzyStars();fallen.set(id,stars);E.scene.add(stars);}
      const stars=fallen.get(id), elapsed=S.bat.down-p.rag;
      const burst=Math.max(0,1-elapsed/.6);
      stars.position.copy(E.ragdolls.model(id).userData.neck.position);
      stars.children.forEach((star,i)=>{
        const a=elapsed*3.6+i*2*Math.PI/3, r=.36+burst*.55;
        star.position.set(r*Math.cos(a),.49+.065*Math.sin(a*2),r*Math.sin(a));
        star.quaternion.copy(E.camera.quaternion);star.rotateZ(.3*Math.sin(2*a));
        star.scale.setScalar((.117+.15*burst)*Math.min(1,p.rag*3));
      });
      if(view)view.root.visible=false;
    }
  }
  function frame(c) {
    falls(c);
    const { s, dt } = c;
    if (!s || s.mode !== 'move') { if (V && (V.shutters?.visible || V.club.visible || V.bits?.length || V.meshes.size || V.labels[0]?.sp.visible)) hideAll(); return; }
    if (!V) build();
    const W = E.world();
    if (V.round !== s.rd + W.name) { V.round = s.rd + W.name; hideAll(); }
    // Announce only a confirmed delivery. A late join or new round starts silently.
    V.rig.visible=false;
    // Only bat swings use the two-second cooldown. Keep the last swing visible after the charge is spent.
    const armed=p=>p?.al===1 && !p.hd && !p.rag && (p.bat>0 || p.cd>S.bat.cool-.35);
    let count=0;
    for(const [id,view] of c.views){
      const p=s.pl[id],hand=view.char?.userData.handR;
      if(!armed(p)||!hand||!view.root.visible||!view.cur)continue;
      let club=V.clubs[count++];
      if(!club){
        club=V.club.clone();club.name='Rival bat';V.clubs.push(club);E.scene.add(club);
      }
      const swing=Math.sin(Math.PI*clamp((S.bat.cool-p.cd)/.35,0,1));
      club.visible=true;hand.updateWorldMatrix(true,false);
      hand.localToWorld(club.position.set(0,-.37,-.06));
      club.rotation.set(-.48-swing,view.cur.yaw,-.36+1.65*swing,'YXZ');
    }
    for(let i=count;i<V.clubs.length;i++)V.clubs[i].visible=false;
    V.club.visible=!!(c.alive && armed(s.pl[c.id]));
    if(V.club.visible){
      const cam=E.camera, swing=Math.sin(Math.PI*clamp((performance.now()-shove.at)/350,0,1));
      V.club.position.set(.33-.48*swing,-.43,-.64).applyQuaternion(cam.quaternion).add(cam.position);
      V.club.quaternion.copy(cam.quaternion);V.club.rotateZ(-.32+1.52*swing);V.club.rotateX(-.55-swing);
    }
    if(V.bits)V.bits=V.bits.filter(b=>{
      b.v.y-=14*dt;b.o.position.addScaledVector(b.v,dt);
      b.o.rotation.x+=dt*8;b.o.rotation.z+=dt*4;
      if(b.o.position.y<.08){b.o.position.y=.08;b.v.y=Math.abs(b.v.y)*.35;}
      b.t-=dt;b.o.scale.setScalar(Math.min(1,Math.max(0,b.t*3)));
      if(b.t<=0)E.scene.remove(b.o);return b.t>0;
    });
    V.carts ||= [];
    let carts=0;
    for(const [id,p] of Object.entries(s.pl)){
      const pose=id===c.id?c.m:c.views.get(id)?.cur;
      if(!p.cart||!pose||!p.al)continue;
      let cart=V.carts[carts++];
      if(!cart){
        cart=new T3.Group();cart.name='Haul cart';V.carts.push(cart);E.scene.add(cart);
        const part=(x,y,z,w,h,d,color)=>{
          const o=new T3.Mesh(new T3.BoxGeometry(w,h,d),E.mat(color));o.position.set(x,y,z);cart.add(o);return o;
        };
        part(0,.24,0,.84,.1,1.13,0x21304a);
        for(const side of [-1,1]){
          for(const z of [-.4,.4]){
            const wheel=new T3.Mesh(new T3.CylinderGeometry(.14,.14,.09,10),E.mat(0x162138));
            wheel.position.set(.36*side,.14,z);wheel.rotation.z=Math.PI/2;cart.add(wheel);
          }
          for(const y of [.34,.47,.6]){part(.4*side,y,0,.04,.07,1.1,0xffb42d);part(0,y,.53*side,.8,.07,.04,0xffb42d);}
          part(.37*side,.64,-.52,.05,.83,.05,0x374766);
        }
        part(0,1.04,-.52,.86,.08,.08,0xef473b);
        cart.userData.boxes=[-.34,0,.34].map((z,i)=>part(0,.54,z,.64,.48+i*.08,.31,[0xb8743d,0xeec487,0xd39757][i]));
      }
      cart.visible=true;cart.rotation.y=pose.yaw;
      cart.position.set(pose.x+1.05*Math.sin(pose.yaw),pose.y,pose.z+1.05*Math.cos(pose.yaw));
      cart.userData.boxes.forEach((b,i)=>b.visible=i<p.basket.length);
    }
    for(let i=carts;i<V.carts.length;i++)V.carts[i].visible=false;
    if(s.shutters>0 && !V.shutters){
      V.shutters=new T3.Group(); E.scene.add(V.shutters);
      for(const x of [-8.5,8.5])for(let i=0;i<10;i++){
        const slat=new T3.Mesh(new T3.BoxGeometry(3,.21,.12),E.mat(i%3?0x253142:0xef4338));
        slat.position.set(x,.13+i*.235,-4);V.shutters.add(slat);
      }
    }
    if(V.shutters)V.shutters.visible=s.shutters>0;
    V.traps ||= [];
    for(const o of V.traps)o.visible=false;
    (s.peels||[]).forEach(([x,y,z],i)=>{
      if(!V.traps[i]){
        const group=V.traps[i]=new T3.Group();E.scene.add(group);
        for(let j=0;j<3;j++){
          const peel=new T3.Mesh(new T3.TorusGeometry(.18,.052,5,10,2.1),E.mat(0xffce19));
          peel.rotation.y=j*2.094;peel.position.y=.04;group.add(peel);
        }
      }
      V.traps[i].visible=true;V.traps[i].position.set(x,y,z);
    });
    const delivered = s.pl[c.id]?.dv || 0;
    if (delivered > V.delivered && s.ph === 'play') LM.sfx.play('md_till', .75);
    V.delivered = delivered;
    let beamCount=0;
    const ids = new Set(), t = performance.now() / 1000, pick = c.alive ? near(s, c.m, c.id) : null;
    for (const q of s.goods || []) {
      const g = full(q);
      ids.add(g[0]);
      let o = V.meshes.get(g[0]);
      if (!o) {
        o = E.makeProp(kindOf(g)[0]); o.name='Cargo '+g[0];o.userData.k = g[1];
        if (g[12]) goldify(o);
        o.position.set(g[2], g[3], g[4]); o.rotation.y = g[5];
        V.meshes.set(g[0], o); E.scene.add(o);
      }
      if (g[12] && !o.userData.gold) goldify(o);
      const x = g[2], z = g[4], yaw = g[5]; let y = g[3];
      const grips=holders(g),local=grips.includes(c.id);
      const k = 1-Math.exp(-dt*(local?32:g[8]?22:14));
      if(g[14]){
        const rot=new T3.Quaternion(...g[14]).normalize();
        const h=Math.max(.07,sizeOf(g).h*.48);
        const dest=new T3.Vector3(0,-h,0).applyQuaternion(rot).add(new T3.Vector3(x,y+h,z));
        o.position.lerp(dest,k);o.quaternion.slerp(rot,k);
      } else {
      o.position.x += (x - o.position.x) * k; o.position.y += (y - o.position.y) * k; o.position.z += (z - o.position.z) * k;
      let dy = yaw - o.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); o.rotation.y += dy * k;
      if (g[8]) { o.rotation.x += dt * 6; o.rotation.z += dt * 4; } else { o.rotation.x *= .7; o.rotation.z *= .7; }
      }
      if(local && c.alive){
        V.rig.visible=true;
        const cam=E.camera, info=sizeOf(g);
        for(const {grip,strap,side} of V.hands){
          grip.position.set(side*.31,-.24,-.53).applyQuaternion(cam.quaternion).add(cam.position);
          grip.quaternion.copy(cam.quaternion);
          const end=new T3.Vector3(side*info.rad*.6,Math.min(info.h*.55,.65),0).applyQuaternion(o.quaternion).add(o.position);
          strap.position.lerpVectors(grip.position,end,.5);
          strap.scale.z=grip.position.distanceTo(end);
          strap.lookAt(end);
        }
      }
      if(g[6]&&!g[14]) o.rotation.z=clamp((g[9]*Math.cos(yaw)-g[11]*Math.sin(yaw))*.022,-.24,.24);
      if (g[12]) o.position.y += Math.sin(t * 3) * .015;
      for(const id of grips){
        if(id===c.id)continue;
        const view=c.views?.get(id), hand=view?.char?.userData.handR;
        if(!hand || !view.root.visible || !s.pl[id]?.al)continue;
        remoteBeam(beamCount++,hand,o,sizeOf(g).h,view.charCol??0xffbc31,t);
      }
    }
    for(let i=beamCount;i<V.beams.length;i++)V.beams[i].root.visible=false;
    for (const [id, o] of V.meshes) if (!ids.has(id)) { E.scene.remove(o); V.meshes.delete(id); }
    for (let i = V.pops.length - 1; i >= 0; i--) {
      const p = V.pops[i];
      p.t += dt; p.o.position.y += dt * .8; p.o.material.opacity = Math.max(0, 1 - p.t / 1.4);
      if (p.t >= 1.4) { E.scene.remove(p.o); E.disposeLabel(p.o); V.pops.splice(i, 1); }
    }
    // a gold ring round whatever E would pick up
    V.ring.visible = !!pick;
    if (pick) { const r = sizeOf(pick).rad + .15, o = V.meshes.get(pick[0]); V.ring.position.set(o ? o.position.x : pick[2], (o ? o.position.y : pick[3]) + .06, o ? o.position.z : pick[4]); V.ring.scale.setScalar(r * (1 + .05 * Math.sin(t * 7))); }
    // what each van holds, floating over it: the team, or in free for all whose van it is (unused vans show nothing)
    const mv = Array.isArray(s.mv) ? s.mv : [], vs = W.def.vans || [];
    vs.forEach((v, i) => {
      const x = (v[0] + v[1]) / 2, z = (v[2] + v[3]) / 2, dollars = money(mv[i]);
      if (!solo(v[4])) return label(i, (v[4] === 'red' ? 'RED ' : 'BLUE ') + dollars, v[4] === 'red' ? 0xaa2820 : 0x1e56a0, x, 4.4, z);
      const ids = Object.keys(s.pl).filter(id => s.pl[id].t === v[4]);
      if (!ids.length) { if (V.labels[i]) V.labels[i].sp.visible = false; return; }
      const name = ids.includes(c.id) ? 'YOU' : ids.map(id => String(s.pl[id].nm || '').slice(0, 10)).join(' & ');
      label(i, name + ' ' + dollars, colourOf(s.pl[ids[0]].cl), x, 4.4, z);
    });
    for (let i = vs.length; i < V.labels.length; i++) V.labels[i].sp.visible = false;
  }
  // Hold the trigger to grip or toggle with E. Secondary fire throws or shoves.
  function input(c) {
    const { IN, m, me, s } = c;
    if (s.ph !== 'play' || me.rag > 0) {m.gripping=0;return;}
    const mine = held(s, c.id), shop=atShop([m.x,m.y,m.z],mine);
    const wheel=IN.wheel||0; IN.wheel=0;
    if(!mine && liftAt(m.x,m.z,m.y) && (IN.edge.moveF||IN.touch&&IN.edge.b)){c.pushAct(['lift']);return;}
    if(shop && !mine && wheel)m.gear=((m.gear||0)+wheel+stock.length)%stock.length;
    if(shop && IN.touch && IN.edge.b && !IN.edge.moveF){m.gear=((m.gear||0)+1)%stock.length;return;}
    if(shop && (IN.edge.moveF || (IN.touch && IN.edge.a && !IN.edge.e))){
      if(mine && contested(s,mine,c.id))return c.toastNo('Another player is holding this item');
      c.pushAct(mine?['shop',-1,mine[0]]:['shop',m.gear||0]);
      if(c.host)c.netStep(true);return;
    }
    const stow=mine && me.cart && !heavy(mine) && me.basket.length<3;
    if((IN.edge.moveF||IN.touch&&IN.edge.b) && (mine?stow&&!IN.keys?.ShiftLeft&&!IN.keys?.ShiftRight:me.basket?.length||me.peel||me.revive)){
      c.pushAct(['utility']);m.gripping=false;return;
    }
    if(mine && (wheel || m.turnX || m.turnY || m.rotating)){
      const rotating=!!(m.turnX||m.turnY);
      if(wheel || !rotating || performance.now()>(m.beamAt||0)){
        c.pushAct(['beam',clamp((me.depth||1.65)+wheel*.25,.75,me.magnet>0?4.5:3.3),(m.turnY||0)*.13,(m.turnX||0)*.13]);
        m.beamAt=performance.now()+50;m.rotating=rotating;
      }
    }
    m.turnX=m.turnY=0;
    if(mine && IN.edge.alt && !IN.edge.moveF)return;
    if (m.gripping && !IN.fire && mine && mine[0]===m.gripping) {
      m.gripping=false; c.pushAct(['drop']); c.snd.play('md_set',.75);
      if(c.host)c.netStep(true);
      return;
    }
    // Release even if the grab acknowledgement has not arrived yet.
    if(m.gripping && !IN.fire && !mine){
      c.pushAct(['drop',m.gripping]);m.gripping=false;
      if(c.host)c.netStep(true);
      return;
    }
    const grab=!mine && !IN.touch && IN.edge.a && !IN.edge.e;
    if ((grab || IN.edge.e || (IN.touch && IN.edge.c)) && m.useCd <= 0) {
      m.gripping=false;
      if (mine) { c.pushAct(['drop']); c.snd.play('md_set', .75); m.useCd = .25; }
      else {
        const g = near(s, m, c.id);
        if (!g) c.toastNo('Walk up to something and press E');
        else { m.gripping=grab ? g[0] : 0; c.pushAct(['grab', g[0]]); c.snd.play('md_lift', .8); m.useCd = .25; }
      }
      if (c.host) c.netStep(true);
    } else if ((IN.edge.moveF || IN.edge.b || (!mine && IN.edge.alt) || (IN.touch && IN.edge.a) || IN.edge.throwBomb) && !IN.edge.e && m.cool <= 0) {
      if (mine && heavy(mine)) c.toastNo('Too heavy to throw. Press E to put it down');
      else if (mine) { m.gripping=false; c.pushAct(['toss', Math.round(m.yaw * 1e4) / 1e4, Math.round(m.pitch * 1e4) / 1e4]); m.swing = 1; m.cool = .4; c.snd.play('swing', .8); }
      else if (me.cd > 0) return;
      else { c.pushAct(['shove', Math.round(m.yaw * 1e4) / 1e4]); m.swing = 1; m.cool = S.shove.miss; shove.at = performance.now(); c.snd.play(me.bat && !mine?'wn_bat':'swing', .85); }
      if (c.host) c.netStep(true);
    }
  }
  // a stumble slides you, slowing the same way on the host
  function drag(m, dt, rad, hgt) {
    const k = Math.exp(-dt * S.slide);
    m.hvx = (m.hvx || 0) * k; m.hvz = (m.hvz || 0) * k;
    E.move(m, m.hvx, m.hvz, dt, rad, hgt);
  }
  function event(e, c) {
    const k = e[1], s = c.s, mine = s.pl[c.id];
    if (k === 'go') { c.say('Moving day!', c.touch ? 'Pick things up and load your van' : 'Hold left click to carry · Aim to lift · F to throw'); c.snd.play('go', .66); return true; }
    if (k === 'sv') {
      const [, , by, vic, , , , down, vx, vz, x, y, z] = e;
      if (vic === c.id) { c.m.hvx = vx; c.m.hvz = vz; c.m.vy = 4; c.m.og = false; c.shake(.3); }
      if (by === c.id) c.feed('You knocked over ' + c.name(vic)+(down===S.bat.down?' for 15s':''));
      if(down===S.bat.down){
        if(by===c.id)c.hitMark?.(false);
        c.snd.at('impact_wood',x,y+1,z,1,'bat'+vic);
        c.snd.at('bb_thud',x,y+1,z,.9,'body'+vic);
      }else if (vic === c.id || by === c.id) c.snd.play('thud', .8);
      else c.snd.at('thud', x, y + 1, z, .9, 'sv' + vic);
      return true;
    }
    if(k==='pad'){
      if(mine?.hd===e[2])c.feed('Impact cushioned | '+e[3]+' left');
      return true;
    }
    if(k==='tradeFail'){
      if(e[2]===c.id){c.feed(e[3]);c.snd.play('ui_error',.55);}
      return true;
    }
    if(k==='mt'){
      if(e[2]===c.id){
        c.snd.play('md_till',.9);
        if(stock[e[5]])c.feed(stock[e[5]][0]+' purchased | Cash '+money(e[4]));
        if(e[3]>0){c.m.gripping=0;c.feed('Sold for '+money(e[3])+' | Cash '+money(e[4]));}
      }
      return true;
    }
    if (k === 'md') { // a thing was damaged: its loss floats up, with a puff and a crack
      const [, , id, loss, x, y, z] = e, q = (s.goods || []).find(g => g[0] === id), g = q && full(q);
      if (!V) build();
      pop(loss | 0, x, y, z);
      if(e[7]){
        V.bits ||= [];
        V.shard ||= new T3.BoxGeometry(.12,.09,.17);
        for(let i=0;i<15;i++){
          const o=new T3.Mesh(V.shard,E.mat([0xffd99b,0x804336,0xb4dff3][i%3]));
          o.position.set(x,y+.32,z);E.scene.add(o);
          V.bits.push({o,v:new T3.Vector3(Math.sin(i*4)*3,2+Math.random()*4,Math.cos(i*4)*3),t:1.4});
        }
      }
      const bad = e[7] || g && (fragility(g) === 'fragile' || loss >= priceOf(g) * .15);
      if (bad && E.fx) E.fx('poof', [x, y + .3, z]);
      c.snd.at(bad ? 'md_break' : 'impact_wood', x, y + .4, z, bad ? .75 : .85, 'md' + id);
      return true;
    }
    if (k === 'mg') { c.say('The golden kettle!', 'Worth $' + S.gold.value.toLocaleString('en-US') + '. It is somewhere in the house. Careful, it is fragile', 3500); c.snd.play('md_till', .8); return true; }
    if (k === 'mw') {
      c.snd.play('md_till', .75);
      if (isFfa(s)) c.feed(ranks(s).slice(0, 3).map(r => who(s, r, c.id) + ' ' + money(r.dollars)).join(' · '));
      else c.feed('Red van $' + (e[2] | 0).toLocaleString('en-US') + ' · Blue van $' + (e[3] | 0).toLocaleString('en-US'));
      return true;
    }
    return false;
  }
  const money = v => '$' + (v | 0).toLocaleString('en-US');
  // a thing's price as a tag: what it is worth now, what it cost before it was damaged, and whether it is fragile
  const tag = g => money(valueOf(g)) + (valueOf(g) < priceOf(g) ? ' (was ' + money(priceOf(g)) + ')' : '') + (fragility(g) === 'fragile' ? ' · fragile' : '');
  function top(s, id) {
    if (!isFfa(s)) {
      const mv = Array.isArray(s.mv) ? s.mv : [0, 0];
      return `<span style="color:#ff786a">Red ${money(mv[0])}</span><span style="color:#65caff">Blue ${money(mv[1])}</span>`;
    }
    const list = ranks(s), me = s.pl[id], at = me ? list.findIndex(r => r.t === me.t) : -1, lead = list[0];
    let out = at >= 0 ? `<span style="color:#ffd23f">Your van ${money(list[at].dollars)}</span>` : '';
    if (lead && at === 0 && lead.dollars > 0 && (list.length < 2 || list[1].dollars < lead.dollars)) out += '<span>You lead</span>';
    else if (lead && lead.dollars > 0) { const r = at === 0 ? list[1] : lead; out += `<span>Best ${esc(who(s, r, id))} ${money(r.dollars)}</span>`; }
    return out;
  }
  function stats(me, s, id, touch) {
    const g = held(s, id), ffa = solo(me.t);
    let out = `<div class="stat">${ffa ? 'Your van' : me.t === 'red' ? 'Red van' : 'Blue van'}${me.dv ? ' · you loaded ' + money(me.dv) : ''}</div>`;
    out+='<div class="stat">$'+(me.cash||0)+' cash · Bat '+(me.bat||0)+' · Grip +'+(me.lift||0)+' · Cushions '+(me.pad||0)+'</div>';
    if(s.contract)out+='<div class="stat">Set bonus $250 | '+s.contract.join(' + ')+'</div>';
    if(s.rem<=30)out+='<div class="stat">Clearance | 25% off</div>';
    for(const [name,,k] of stock.slice(3))if(me[k])out+='<div class="stat">'+name+' '+(k==='cart'?me.basket.length+'/3 | F load or unload':Math.ceil(me[k]))+'</div>';
    if(me.blow)return out;
    if(me.cd>0 && me.bat && !g)return out+'<div class="stat">Next swing in '+me.cd.toFixed(1)+'s</div>';
    if(me.guard>0)out+='<div class="stat">Protected for '+Math.ceil(me.guard)+'s</div>';
    if (g) out += `<div class="stat" style="font-size:13px">${g[7] === id ? 'Helping with' : 'Carrying'} ${nameOf(g)} · ${tag(g)}${heavy(g) && !g[7] ? ' · slow on your own' : ''}</div>`;
    else if(me.bat) out+='<div class="stat">Swing bat · '+(touch?'Tap Swing':'Right click')+'</div>';
    else out += `<div class="stat" style="font-size:13px">${touch ? 'Tap Shove' : 'Right click to shove'} someone carrying ${ffa ? 'for themselves' : 'for the other team'}</div>`;
    return out;
  }
  function hint(s, me, m, id, touch) {
    if(s.ph==='play' && me.blow)return 'Knocked down | Up in '+Math.ceil(me.rag)+'s';
    if (s.ph !== 'play' || me.rag > 0) return '';
    const g = held(s, id);
    if(!g&&liftAt(m.x,m.z,m.y))return touch?'Use the lift':'F | Lift to the '+(m.y>2?'ground floor':'upper floor');
    if(s.shutters>0&&m.z<-3)return 'Lockdown | Use the centre exit | '+Math.ceil(s.shutters)+'s';
    if(atShop([m.x,m.y,m.z],g)){
      const i=m.gear||0, key=touch?'Trade':'F';
      if(g)return contested(s,g,id)?'Release other grips before selling':key+' · Sell '+nameOf(g)+' for '+money(valueOf(g))+' cash';
      if(fullStock(me,i))return (i===0?'Bat | '+me.bat+(me.bat===1?' swing':' swings')+' left':i===1?'Grip fully upgraded':stock[i][0]+' | '+Math.ceil(me[stock[i][2]])+' left')+' | '+(touch?'Next':'Scroll to browse');
      return (me.cash<cost(me,i,s.rem)?'Need $'+(cost(me,i,s.rem)-me.cash)+' more':key+' · Buy')+' '+stock[i][0]+' $'+cost(me,i,s.rem)+' | '+stock[i][5]+(touch?' · Next to cycle':' · Scroll to browse');
    }
    if(g && me.cart && !heavy(g) && me.basket.length<3)return touch?'Stow in cart or throw':'F to stow | Shift+F to throw';
    if(!g && me.basket?.length)return touch?'Unload in your van':'Press F inside your van to unload';
    if(!g && me.peel)return touch?'Use to drop a peel':'F to drop a peel';
    if(!g && me.revive)return touch?'Use near a fallen teammate':'F to revive a fallen teammate';
    if(!g && !me.bat && me.air)return touch?'Blast loose furniture':'Right click to blast loose furniture';
    if (g) {
      const van = (E.world().def.vans || []).find(v => v[4] === me.t);
      const home = van && inVan(van, m.x, m.z);
      if (g[6] !== id) return (touch ? 'Tap Let go' : 'E · let go') + ' · walk with them';
      if (home) return (touch ? 'Tap Put down' : 'Release grip or E · put down') + ' in your van';
      if (heavy(g)) return g[7] ? 'Get it to your van' : solo(me.t) ? 'Heavy and slow on your own. Get it to your van' : 'Heavy. A teammate can press E on it to help';
      if (fragility(g) === 'fragile') return 'Fragile! Carry it to your van · ' + (touch ? 'Tap Throw' : 'F to throw') + ', but it will break';
      return touch ? 'Tap Throw, or carry it to your van' : 'F to throw, or carry it to your van';
    }
    const n = near(s, m, id);
    if (!n) return '';
    if (n[6]) return (touch ? 'Tap Help' : 'Hold LMB or E · help carry') + ' ' + nameOf(n);
    return (touch ? 'Tap Pick up' : 'Hold LMB or E · pick up') + ' ' + nameOf(n) + ' · ' + tag(n) + (heavy(n) ? ' · heavy' : '');
  }
  function buttons(s, me, m, id) {
    if (s.ph !== 'play') return ['', '', ''];
    const g = held(s, id), n = !g && near(s, m, id);
    if(!g&&liftAt(m.x,m.z,m.y))return ['','Lift','Pick up'];
    if(atShop([m.x,m.y,m.z],g))return ['Trade',g?'':'Next',g?'Put down':'Pick up'];
    return [g ? (heavy(g) ? '' : 'Throw') : me.bat?'Swing':me.air?'Blast':'Shove',g&&me.cart?'Stow':!g&&me.basket?.length?'Unload':!g&&(me.peel||me.revive)?'Use':'', g ? (g[7] === id ? 'Let go' : 'Put down') : n ? (n[6] ? 'Help' : 'Pick up') : ''];
  }
  const carrying = pl => !!(pl && (pl.hd || pl.bat>0 || pl.cd>S.bat.cool-.35));
  const role = (t, touch) => solo(t)
    ? ['Free for all', 'Fill your own van with the most valuable things. ' + (touch ? 'Shove' : 'Right click to shove') + ' anyone carrying to make them drop it. Rough handling breaks things.']
    : [t === 'red' ? 'Red team' : 'Blue team', 'Load your van with the most valuable things in the house. ' + (touch ? 'Shove' : 'Right click to shove') + ' the other team to make them drop theirs. Rough handling breaks things.'];
  function result(w, s, id) {
    const mine = s.pl[id];
    if (isFfa(s)) {
      const list = ranks(s), win = list.find(r => r.t === w);
      const head = !win ? 'Draw' : win.ids.includes(id) ? 'You win' : who(s, win, id) + (win.ids.length > 1 ? ' win' : ' wins');
      return [head, list.slice(0, 3).map(r => who(s, r, id) + ' ' + money(r.dollars)).join(' · ') || 'Every van is empty', !!mine && mine.t === w];
    }
    const mv = Array.isArray(s.mv) ? s.mv : [0, 0];
    return [w === 'draw' ? 'Draw' : w === 'red' ? 'Red wins' : 'Blue wins', 'Red ' + money(mv[0]) + ' · Blue ' + money(mv[1]), !!mine && mine.t === w];
  }
  Object.assign(LM.move, { frame, input, drag, event, top, stats, hint, buttons, carrying, role, result, ranks, near: (s, m, id) => near(s, m, id) });
})();
