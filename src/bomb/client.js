// Bomb Brawl on each player's screen: smooth motion from the host's snapshots, the arena camera, effects, sounds,
// controls and HUD text. The host draws its own match directly. Everyone else plays snapshots back a moment late,
// so there is always a next one to blend towards.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, X = LM.Bomb, V = X.View, M = LM.bomb, T = window.THREE, SND = LM.sfx;
  const clamp = X.clamp, FL = { OG: 1, RUN: 2, GLOVES: 4, TRIPLE: 8, SAFE: 16, HELD: 32, DEAD: 64, AI: 128 };
  const css = `#bomb-count{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:5;pointer-events:none;font:700 clamp(80px,18vw,170px)/1 var(--f-cond);color:#fff4d8;text-shadow:0 5px 0 #3a2230,0 0 22px rgba(40,20,30,.6)}
#top .bb-s{display:inline-block;padding:0 9px;border-radius:5px;color:#1d1722;font-weight:800;margin-right:4px}`;
  let root = null, stage = null, key = '', men = new Map(), bombs = new Map(), things = new Map(), boxes = new Map(), pops = [], chips = null, marks = [], style = null, count = null, countWas = '';
  let playback=-Infinity;
  // The buffer is a little over one snapshot gap plus the recent lateness, and the lateness fades by the second,
  // so it holds the same whether the server sends 30 or 60 snapshots a second.
  let snaps = [], lastBb = null, offset = null, gap = .05, late = 0, delay = .055, heard = -1, shown = null, live = null, view = null, viewKey = '', G = null, round = -1, foeNames = new Map(), gameMarks = null;
  const counts = [0, 0, 0, 0, 0], held = [0, 0, 0, 0, 0], tapT = [0, 0, 0, 0, 0];
  let fore = null, led = false, drawn = null, carry = null, way = [0, 0];   // your own runner, ahead of the host
  let lastN = -1, shownAt = null;   // the input number last sent, and the match time shown when it was made
  const text = c => '#' + (c >>> 0).toString(16).padStart(6, '0');

  // ---------- frames ----------
  function decode(s) {
    const f = { t: +s.t || 0, g: s.g || {}, men: new Map(), bombs: new Map(), things: new Map(), boxes: new Map() }, c = 100;
    for (const a of s.f || []) {
      const q = a[16] || [];
      f.men.set(a[0], { id: a[0], team: a[1], kind: a[2], cl: a[3], x: a[4] / c, y: a[5] / c, z: a[6] / c, yaw: a[7] / c, vx: a[8] / 10, vy: a[9] / 10, vz: a[10] / 10, fl: a[11] | 0, hp: a[12], punch: a[13] / c, thr: a[14] / c, hold: a[15], gloves: q[0] / 10, triple: q[1] / 10, type: X.BOMB_KEYS[q[2]] || 'normal', typeT: q[3] / 10, shield: q[4] / 10, curse: q[5] / 10, mines: q[6], frozen: q[7] / 10, down: q[8] / 10, safe: (q[9]||0)/10, falling: !!q[10], ageDead: (q[11]||0)/100, rag: a[17] ? a[17].map(v => v / c) : null });
    }
    for (const a of s.b || []) f.bombs.set(a[0], { id: a[0], type: X.BOMB_KEYS[a[1]] || 'normal', x: a[2] / c, y: a[3] / c, z: a[4] / c, vx: a[5] / 10, vy: a[6] / 10, vz: a[7] / 10, fuse: a[8] < 0 ? Infinity : a[8] / c, by: a[9], stuck: a[11], armed: a[12] / c, free: (a[14]??1000)/1000 });
    for (const a of s.o || []) f.things.set(a[0], { id: a[0], kind: a[1], team: a[2], x: a[3] / c, y: a[4] / c, z: a[5] / c, vx: a[6] / 10, vy: a[7] / 10, vz: a[8] / 10, home: a[9], fixed: a[10] });
    for (const a of s.p || []) f.boxes.set(a[0], { id: a[0], type: X.BOX_KEYS[a[1]], x: a[2] / c, y: a[3] / c, z: a[4] / c, vx: 0, vy: 0, vz: 0, age: a[5] / 10 });
    return f;
  }
  const FAR = 3;   // a jump longer than this between two snapshots is a teleport
  function mix(a, b, k) {
    const f = { t: a.t + (b.t - a.t) * k, g: k < .5 ? a.g : b.g, men: new Map(), bombs: new Map(), things: new Map(), boxes: new Map() };
    f.events=(k<.5?a:b).events;
    for (const set of ['men', 'bombs', 'things', 'boxes']) for (const [id, p] of a[set]) {
      if(set==='bombs' && k>=.5 && !b.bombs.has(id))continue;
      const q = b[set].get(id); if (!q) { f[set].set(id, p); continue; }
      const o = Object.assign({}, k < .5 ? p : q); f[set].set(id, o); if (Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) > FAR) continue;
      for (const v of ['x', 'y', 'z']) o[v] = p[v] + (q[v] - p[v]) * k; if (set !== 'men') continue;
      if(p.ageDead && q.ageDead)o.ageDead=p.ageDead+(q.ageDead-p.ageDead)*k;
      o.yaw = p.yaw + X.angle(p.yaw, q.yaw) * k;
      // Interpolating a rising countdown plays the first half of a swing backwards.
      for(const timer of ['punch','thr'])if(q[timer]<=p[timer])o[timer]=p[timer]+(q[timer]-p[timer])*k;
      if (p.rag && q.rag) o.rag = p.rag.map((v, i) => v + (q.rag[i] - v) * k);
    }
    return f;
  }
  function at(t) {
    // Increasing the jitter buffer can pause playback, never rewind a fight.
    if(snaps.length)t=playback=Math.max(playback,Math.min(t,snaps.at(-1).t));
    for (let i = snaps.length - 1; i >= 0; i--) if (snaps[i].t <= t || !i) { const a = snaps[i], b = snaps[i + 1]; return b ? mix(a, b, clamp((t - a.t) / Math.max(.001, b.t - a.t), 0, 1)) : a; }
    return null;
  }
  // Your own runner where your keys have it by now, with whatever it carries. Everybody else is a moment ago.
  // Changing between that and the host's version is smooth.
  function lead(f, c, now) {
    if (!f || !fore) return f;
    if (c.s.ph !== 'pre') fore.sees(f.men);   // your fist meets the others where you see them
    const p = c.s.ph === 'pre' ? null : fore.now(now), old = f.men.get(c.id), top = snaps[snaps.length - 1], g = fore.glide;
    if (fore.news.length) { const news = fore.news.splice(0); if (heard >= 0) play(news.map(e => [heard + .5, X.KINDS.indexOf(e[0]), ...e.slice(1), c.id]), c, true); }
    const base = p ? top.men.get(c.id) : old; if (!base) { led = false; drawn = carry = null; return f; }
    const me = Object.assign({}, base, p); if (p) { me.fl = base.fl & ~(FL.OG | FL.RUN) | (p.og ? FL.OG : 0) | (p.running ? FL.RUN : 0); }
    if (drawn && led !== !!p) { g.clear(); g.add(drawn, me); }
    led = !!p; g.fade(c.dt); me.x += g.x; me.y += g.y; me.z += g.z; if (me.rag) me.rag = me.rag.map((v, i) => v + [g.x, g.y, g.z][i % 3]);
    drawn = { x: me.x, y: me.y, z: me.z };
    const o = Object.assign({}, f, { men: new Map(f.men), bombs: new Map(f.bombs), things: new Map(f.things) }); o.men.set(c.id, me);
    // What you hold keeps up with you, and on letting go it slides back to where the host shows it.
    const has = old && old.hold;
    if (has) carry = { id: has, x: me.x - old.x, y: me.y - old.y, z: me.z - old.z };
    else if (carry) { const k = Math.exp(-c.dt * 9); carry.x *= k; carry.y *= k; carry.z *= k; if (Math.hypot(carry.x, carry.y, carry.z) < .01) carry = null; }
    if (carry && Math.hypot(carry.x, carry.y, carry.z) < 4) for (const set of ['bombs', 'things', 'men']) { const q = o[set].get(carry.id); if (q) o[set].set(carry.id, Object.assign({}, q, { x: q.x + carry.x, y: q.y + carry.y, z: q.z + carry.z }, q.rag ? { rag: q.rag.map((v, i) => v + [carry.x, carry.y, carry.z][i % 3]) } : null)); }
    // and something just picked up is there as soon as the host says so
    if (p && me.hold && me.hold !== has) for (const set of ['bombs', 'things']) { const q = top[set].get(me.hold); if (q) o[set].set(me.hold, Object.assign({}, q, { x: me.x - Math.sin(me.yaw) * .12, y: me.y + (set==='bombs'?X.P.bombHeight:1.72), z: me.z - Math.cos(me.yaw) * .12 })); }
    if(p){
      if(o.boxes.size){
        o.boxes=new Map(o.boxes);
        for(const id of o.boxes.keys())if(!fore.sim.boxes.some(b=>b.id===id))o.boxes.delete(id);
      }
      // Draw only local interactions ahead. Never write predicted objects into
      // the snapshot ring or let another player's held object follow us.
      for(const items of [fore.sim.bombs,fore.sim.things])for(const item of items){
        if(!fore.handled.has(item.id) || item.gone)continue;
        const set=item.bomb?'bombs':'things';
        const q={...item,held:undefined,on:undefined};
        if(item.held===fore.f){
          q.x=me.x-Math.sin(me.yaw)*.12;
          q.z=me.z-Math.cos(me.yaw)*.12;
          q.y=me.y+(item.bomb?X.P.bombHeight:1.72);
        }
        o[set].set(item.id,q);
      }
    }
    return o;
  }
  // The host's frame falls between two physics steps, so carry everything on by the time left over.
  function own(W) { const f = decode(W.m.pack()); f.g = W.m.g; const d = W.acc; for (const set of [f.men, f.bombs, f.things]) for (const o of set.values()) { if (o.fl & FL.HELD) continue; o.x += o.vx * d; o.z += o.vz * d; if (!(o.fl & FL.OG)) o.y += o.vy * d; } return f; }

  // ---------- small effects ----------
  const CHIPS = 220, _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color(), UP = new T.Vector3(0, 1, 0);
  function burst(p, colors, n, speed, size, life, up, fragments) {
    if (!chips) { const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), CHIPS); m.frustumCulled = false; for (let i = 0; i < CHIPS; i++) { m.setMatrixAt(i, _m.makeScale(0, 0, 0)); m.setColorAt(i, _c.set(0xffffff)); } root.add(m); chips = { m, i: 0, live: new Array(CHIPS).fill(null) }; }
    if (E.mobile) n = Math.ceil(n / 2);
    while (n-- > 0) { const i = chips.i; chips.i = (i + 1) % CHIPS; const a = Math.random() * 6.283, v = speed * (.4 + Math.random() * .8); chips.live[i] = { fragments, x: p[0], y: p[1], z: p[2], vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (up === undefined ? speed * .8 : up) * (.5 + Math.random() * .8), r: Math.random() * 6, s: size * (.6 + Math.random() * .8), t: 0, life: life * (.7 + Math.random() * .6) }; chips.m.setColorAt(i, _c.set(colors[Math.floor(Math.random() * colors.length)])); }
    chips.m.instanceColor.needsUpdate = true;
  }
  // A fist's flash, as BombSquad sizes it (spaz.py HitMessage): 0.06 s, growing with what the hit took.
  // Its 'hurtiness' is damage x 0.003 on a 1000-point scale, so 0.03 per percent here.
  function impactFlash(p,took){
    const hurtiness=took*.03;
    // Thin, uneven rays around a clear centre leave the fighter visible.
    const vertices=[];
    for(let i=0;i<11;i++){
      const a=i*Math.PI*2/11,b=.085,r=i%2 ? .79 : 1.2;
      vertices.push(.32*Math.cos(a-b),.32*Math.sin(a-b),0,
        r*Math.cos(a),r*Math.sin(a),0,.32*Math.cos(a+b),.32*Math.sin(a+b),0);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    const o=new T.Mesh(geo,new T.MeshBasicMaterial({color:0xffcc66,
      blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
    o.position.fromArray(p);o.quaternion.copy(E.camera.quaternion);
    o.rotateZ(Math.random()*Math.PI);root.add(o);
    marks.push({o,r:.84*(1+hurtiness),t:0,life:.06});
  }
  // BombSquad's camera shake (game_camera.cc Shake and Update): each shake adds 0.12 x intensity to an amount that
  // fades by 3% a millisecond while it kicks a damped spring. The offset grows in step with the intensity and every
  // shake lasts about as long, so a TNT blast (5) moves the view five times as far as a bomb (1). JOLT turns
  // that offset into the units camera() takes; a bomb moves the view about as far as it did before.
  const JOLT=.05, jolt={a:0,p:[0,0,0],v:[0,0,0]};
  function shake(intensity){jolt.a+=.12*intensity;}
  function jostle(dt){
    const at=jolt.p,v=jolt.v;
    if(jolt.a<=.0001 && Math.hypot(...at,...v)<1e-5){jolt.a=0;at.fill(0);v.fill(0);return;}
    for(let i=Math.min(100,Math.round((dt||0)*1000));i>0;i--){
      if(jolt.a>.0001){jolt.a*=.97;for(let k=0;k<3;k++)v[k]+=.05*jolt.a*(.5-Math.random());}
      for(let k=0;k<3;k++){at[k]+=v[k];v[k]-=.001*at[k];v[k]*=.99;}
    }
  }
  function drawChips(dt) {
    for (let i = marks.length - 1; i >= 0; i--) { const k = marks[i]; k.t += dt; const u = k.t / k.life; if (u >= 1) { root.remove(k.o); k.o.geometry.dispose(); k.o.material.dispose(); marks.splice(i, 1); } else { k.o.scale.setScalar(k.r * (1 - Math.pow(1 - u, 3))); k.o.material.opacity = .55 * (1 - u); } }
    if (!chips) return; let any = false;
    chips.live.forEach((c,i)=>{
      if(!c)return;
      any=true;c.t+=dt;
      if(c.t>=c.life){
        chips.live[i]=null;chips.m.setMatrixAt(i,_m.makeScale(0,0,0));return;
      }
      const steps=c.fragments?Math.min(5,Math.max(1,Math.ceil(dt*80))):1;
      for(let j=0;j<steps && !c.rest;j++){
        const h=dt/steps;
        c.vy-=(c.fragments?19:12)*h;
        c.x+=c.vx*h;c.y+=c.vy*h;c.z+=c.vz*h;
        if(!c.fragments)continue;
        for(const surface of X.ARENAS[key].solids){
          if(surface.hide)continue;
          const n=X.touch(surface,c.x,c.y,c.z,c.s*.45);
          if(!n)continue;
          c.x+=n.x*n.d;c.y+=n.y*n.d;c.z+=n.z*n.d;
          const speed=-(c.vx*n.x+c.vy*n.y+c.vz*n.z);
          if(speed<=0)continue;
          c.vx=.67*c.vx+speed*n.x;c.vy=.67*c.vy+speed*n.y;c.vz=.67*c.vz+speed*n.z;
          if(n.y>.65 && speed<1.3)c.rest=true;
          if(n.y>.4 && speed>2 && !c.fragments.heard && c.t>.12){
            c.fragments.heard=true;
            sound('bb_debris',[c.x,c.y,c.z],.43);
          }
        }

      }
      if(!c.rest)c.r+=dt*(c.fragments?13:9);
      const size=c.s*Math.min(1,(1-c.t/c.life)*2.5);
      _s.set(size,size,size);
      if(c.fragments)_s.set(size*1.65,size*.48,size*.8);
      chips.m.setMatrixAt(i,_m.compose(_v.set(c.x,c.y,c.z),_q.setFromEuler(_e.set(c.r,c.r*.7,c.r*1.3)),_s));
    });
    if (any) chips.m.instanceMatrix.needsUpdate = true;
  }
  function wave(p, r, color) { const o = new T.Mesh(new T.RingGeometry(.72, 1, 36).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, transparent: true, opacity: .5, depthWrite: false, side: T.DoubleSide })); o.position.set(p[0], p[1] + .08, p[2]); root.add(o); marks.push({ o, r, t: 0, life: .45 }); }
  function pop(p, str, color, big) { while (pops.length > 13) { const o = pops.shift(); root.remove(o.o); E.disposeLabel(o.o); } const o = E.label(str, color, true); o.renderOrder = 9; o.material.depthTest = false; o.position.set(p[0], p[1], p[2]); root.add(o); pops.push({ o, t: 0, k: big ? 1.35 : 1, x: (Math.random() - .5) * .8 }); }
  function drawPops(dt) { for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; const u = p.t / 1.05; if (u >= 1) { root.remove(p.o); E.disposeLabel(p.o); pops.splice(i, 1); continue; } p.o.position.y += dt * 1.5 * (1 - u); p.o.position.x += p.x * dt; const s = p.k * view.scale * Math.min(1, .5 + u * 5); p.o.scale.set(3.1 * s, .78 * s, 1); p.o.material.opacity = Math.min(1, (1 - u) * 2.5); } }

  // The camera hangs far above the arena, so real distances would make everything faint. Sounds are placed on an arc
  // in front of the camera instead: left and right still come from left and right.
  function sound(name, p, v, source) { const c = E.camera, e = c.matrixWorld.elements, x = clamp((p[0] - (view ? view.at.x : 0)) * .28, -3, 3); SND.at(name, c.position.x + e[0] * x - e[8] * 2.4, c.position.y + e[1] * x - e[9] * 2.4, c.position.z + e[2] * x - e[10] * 2.4, v, source); }
  const BLAST = { normal: [0xffd45a, 0xff8a3c, 0xfff6dc], sticky: [0x9be05a, 0x54b04a, 0xf4ffd8], ice: [0xbdf1ff, 0x6fd0ee, 0xffffff], impact: [0xffd23f, 0xff5a3c, 0xffffff], mine: [0xffb03c, 0xff5a2a, 0xfff0d0], tnt: [0xffd45a, 0xff5a2a, 0xd8432f, 0xffffff], curse: [0xb06cff, 0x6a2fb0, 0xf0dcff] };
  const HEAR = { throw: ['bb_throw', 0.6], punch: ['bb_punch', 1], swing: ['bb_swing', .3], miss: ['bb_miss', .45], land: ['bb_land', .4], thud: ['bb_thud', .8], stick: ['bb_stick', .5], clunk: ['bb_clunk', .35], arm: ['bb_arm', .7], box: ['bb_box', .5], freeze: ['bb_freeze', .9], thaw: ['bb_thaw', .4], shatter: ['bb_shatter', 1], shield: ['bb_shield', .6], shieldBreak: ['bb_shieldBreak', .9], spawn: ['bb_spawn', .5], foe: ['bb_foe', .35], tick: ['bb_tick', .9], curse: ['bb_curse', .7], power: ['bb_power', .8] };
  const lastVoice=new Map(), screams=new Set(), deadVoices=new Set();
  function scream(id,hero,pos){
    if(screams.has(id))return;
    screams.add(id);
    sound('bb_fall'+hero,pos,1,id);
  }
  // The event list is bounded. A busy explosion or delayed packet can
  // displace a cry, but the host keeps the flag through the death animation.
  function confirmFalls(frame,c){
    for(const id of deadVoices)if(!(frame.men.get(id)?.fl & FL.DEAD)){
      SND.stopFighter?.(id);deadVoices.delete(id);
    }
    for(const id of screams)if(!frame.men.get(id)?.falling){
      SND.stopFighter?.(id);screams.delete(id);
    }
    for(const [id,f] of frame.men){
      if(f.fl & FL.DEAD){
        if(!deadVoices.has(id))SND.stopFighter?.(id);
        deadVoices.add(id);
        continue;
      }
      if(!f.falling)continue;
      const hero=FOE_HERO[f.kind]??c.s.pl[id]?.fighter??0;
      scream(id,hero,[f.x,f.y,f.z]);
    }
  }
  const afterglow=[];
  let announced='', timeCall=0, resultPlayed=false;
  function play(list, c, predicted=false) {
    if (!Array.isArray(list)) return; const top = list.reduce((m, e) => Math.max(m, e[0] | 0), 0);
    if (heard < 0 || top < heard - 200) { heard = top; return; }
    for (const [n, kind, x, y, z, v, who] of list) {
      if (!(n > heard) || ![x, y, z, v].every(Number.isFinite)) continue;
      const k = X.KINDS[kind], p = [x, y, z], me = who === c.id;
      if(me && fore && (k==='throw'||k==='power'||k==='grab') && fore.echo(k,v,performance.now()/1000,predicted))continue;
      // Your own punch on a fighter was already shown when your fist met them. The host's copy only adds the
      // number for a big hit, which only the host knows.
      if(me && fore && k==='punch' && X.punchHit(v) && fore.echo('punchHit',0,performance.now()/1000,predicted)){
        const {took}=X.punchHit(v); if(took>=35)pop(p,'-'+Math.floor(took)+'%','#ff4040'); continue;
      }
      const escapeSwing=k==='swing' && v===2;
      if(me && led && !predicted && !escapeSwing && X.AHEAD_SOUNDS.has(k))continue;
      const m = shown && shown.men.get(who);
      if (k === 'blast') {
        const cold=X.BOMB_KEYS[v]==='ice';
        // BombSquad's blast light (bomb.py Blast) is as wide as the blast, and TNT's is 1.4 times wider and lasts
        // three times longer; its scorch is half the blast wide, 1.15 times that for TNT.
        const kind=X.BOMB_KEYS[v]||'normal', reach=X.BOMBS[kind].r/X.BOMBS.normal.r, tnt=kind==='tnt';
        if(afterglow.length>=12)afterglow.shift();
        afterglow.push({p,cold,born:performance.now(),wide:reach*(tnt?1.4:1),slow:tnt?3:1,scorch:reach*(tnt?1.15:1)});
        const wood=['yard','timber','table','quilt'].includes(scene());
        const shards=cold?[0xdafaff,0x68c6f9,0x91dfff]:wood?[0x552b20,0x9d4f21,0xf8b565]:[0x39313d,0x2e201f,0xff6521];
        burst(p,shards,16,4.7,.15,1.38,5,{heard:cold});
        const type = X.BOMB_KEYS[v] || 'normal', big = type === 'tnt' || type === 'mine';
        E.effects.blast(p,type);
        burst(p, BLAST[type], big ? 40 : 26, big ? 8 : 6, big ? .26 : .19, .9); wave(p, X.BOMBS[type].r, BLAST[type][0]);
        sound('bb_blast', p, big ? 1 : .75); if (type === 'ice') sound('bb_shatter', p, .8); shake(type === 'tnt' ? 5 : 1); continue;
      }
      const voice=men.get(who)?.hero ?? FOE_HERO[m?.kind] ?? c.s.pl[who]?.fighter ?? 0;
      if(k==='block'){sound('bb_block',p,.9,who);continue;}
      if(k==='die'){
        SND.stopFighter?.(who);
        deadVoices.add(who);
        screams.delete(who);
        if(!v)continue;
      }
      if(k==='falling'){
        if(m && !(m.fl & FL.DEAD))scream(who,voice,p);
        continue;
      }
      const cue=k==='die'?(v?'die':''):k==='jump'?'jump':
        k==='swing'||k==='throw'?'attack':(k==='grabbed'||(k==='hurt'&&v>0))?'hurt':'';
      if(cue && (k==='die' || !(m?.fl & FL.DEAD))){
        const now=performance.now(), key=who+'|'+cue;
        if(escapeSwing || now-(lastVoice.get(key)??-Infinity)>145){
          sound('bb_'+cue+voice,p,me?1:.79,who);
          lastVoice.set(key,now);
        }
      }
      if(k==='shield'){
        const actor=men.get(who);
        if(actor)actor.shieldFlash=1;
        burst(p,[0xb3eeff,0x5faeff],6,2,.064,.26);
      }
      if(k==='grab' && voice===1)sound('bb_pickup',p,.65);
      if(k==='power' && me)sound('bb_shine',p,.46);
      if(k==='stick')sound('bb_splatter',p,.38);
      if(k==='freeze')sound('bb_steam',p,.5);
      if(k==='bodySlam'){
        sound('bb_slam',p,.78+.22*v,who);
        const colors=scene()==='rink'?[0xd6f4ff,0x91bceb]:[0xc4b770,0x817535];
        burst([x,y+.04,z],colors,6+Math.round(v*6),2+v,.075,.26,1.45);
        continue;
      }
      if(k==='thud' && v<.55){sound('bb_light',p,.6);continue;}
      if(k==='thud' && v>.9)sound('bb_slam',p,.73);
      if(k==='tick')continue; // the synced curse track includes every tick
      if(k==='hurt' && voice===3)sound('bb_metal',p,.45);
      // BombSquad shows a number only for a punch (below), and shakes the camera only for blasts.
      if (k === 'die') { const t = m ? c.color((m.cl | 0) % 10) : 0xffffff; burst(p, [t, 0xffffff], 14, 4, .14, .7); pop([x, y + .6, z], 'KO!', '#ffe27a', true); }
      else if (k === 'shatter') burst(p, [0xbdf1ff, 0xffffff, 0x6fd0ee], 34, 5, .2, 1); else if (k === 'freeze') burst(p, [0xbdf1ff, 0xffffff], 12, 2.4, .11, .6);
      else if (k === 'shieldBreak') burst(p, [0x7fb4ff, 0xffffff], 14, 3.5, .12, .6); else if (k === 'power') { const b = X.BOX_KEYS[v]; burst(p, [V.BOX[b][1], 0xffffff], 14, 3, .12, .7); pop([x, y + 1.2, z], V.BOX[b][0], text(V.BOX[b][1])); }
      else if (k === 'curse') pop([x, y + 1.2, z], 'Cursed!', '#c79bff', true); else if (k === 'spawn' || k === 'foe' || k === 'box') E.fx('poof', p); else if (k === 'leak') { sound('bb_leak', p, 1); pop(p, 'Through!', '#ff5a4a', true); }
      else if (k === 'punch' && X.punchHit(v)) {
        // A fist that met a fighter, fed back as BombSquad does for what they took (spaz.py HitMessage): a flash
        // and chips that grow with it, a number only from 35%, and one of three thuds, split at 10% and 50%.
        // Boxing gloves always add their own extra smack. A shield that took the whole hit leaves its own sound.
        const {took,gloves}=X.punchHit(v), power=clamp(took/32,.15,1), striker=men.get(who);
        if(striker)striker.followThrough=power;
        if(!(took>0))continue;
        impactFlash(p,took);
        burst(p,power>.42?[0xff8126,0xffdf54,0xffffff]:[0xffedd2,0x84634c],Math.min(10,1+Math.floor(took*.025)),2+power*4,.05+.07*power,.24);
        burst(p,[0xe6f6ff,0xffffff],Math.min(30,1+Math.floor(took*.4)),1.3,.035,.45,5);
        if(took>=35 && !predicted)pop(p,'-'+Math.floor(took)+'%','#ff4040');
        if(gloves)sound('bb_gloves',p,1,who);
        sound(took>=50?'bb_heavy':took>=10?'bb_punch':'bb_jab',p,1,who);
        continue;
      }
      else if (k === 'punch' && v>0) {
        // A bomb or object batted away, or a held fighter's escape: v is a strength from 0 to 1.
        const striker=men.get(who);
        if(striker)striker.followThrough=v;
        burst(p,v>.42?[0xff8126,0xffdf54,0xffffff]:[0xffedd2,0x84634c],3+Math.round(v*10),2+v*4,.05+.07*v,.24);
      }
      if(k==='hurt' && men.has(who))men.get(who).flinch=clamp(v/22,.28,1);
      // Zero strength means a shield caught the escape. Keep the fist impact
      // alongside shieldHit, without the extra shield-down or swish sample.
      if(escapeSwing || (!v && k==='shieldBreak'))continue;
      if(k==='punch' && !v){sound('bb_punch',p,.61,who);continue;}
      if (k === 'empty') { if (me) SND.play('bb_cut', .35); } else if (k==='power' && ['shield','med'].includes(X.BOX_KEYS[v])) sound(X.BOX_KEYS[v]==='med'?'bb_med':'bb_armor',p,.85);
      else if (HEAR[k]) { const [name, vol] = HEAR[k]; if (vol) sound(name, p, vol * (k === 'clunk' || k === 'land' || k === 'thud' || k === 'punch' ? .4 + .6 * v : 1),who); else sound('bb_light', p, .5); }
    }
    if(!predicted)heard = Math.max(heard, top);
  }

  // ---------- setting up and clearing ----------
  // Batch soft contact shadows and coloured pools separately. Project onto the
  // same sloping solids as the host, never onto an imaginary floor over a gap.
  function contactLayer(stage,a){
    const data=new Uint8Array(64*64*4);
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const i=(x+y*64)*4,d=((x-31.5)**2+(y-31.5)**2)/992;
      data[i]=data[i+1]=data[i+2]=255;
      data[i+3]=255*Math.max(0,1-d)**3;
    }
    const map=new T.DataTexture(data,64,64);
    map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
    const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    stage.userData.own.push(map);
    function layer(light,capacity=light?48:256){
      const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,
        color:light?0xffffff:0x180f0d,opacity:light?.6:.56,
        blending:light?T.AdditiveBlending:T.NormalBlending});
      stage.userData.own.push(material);
      const mesh=new T.InstancedMesh(plane,material,capacity);
      mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=light?4:3;stage.add(mesh);
      return mesh;
    }
    const shade=layer(false),light=layer(true),obj=new T.Object3D(),normal=new T.Vector3(),color=new T.Color();
    const snow=a.scene==='frost',fireflies=a.scene==='mist'||a.scene==='yard';
    const random=X.rng(831);
    const flecks=Array.from({length:(snow?116:fireflies?48:0)},()=>({
      x:random()*30-15,z:random()*19-10,phase:random()*6.283,rate:.55+random()*.7
    }));
    const bulbs=stage.userData.bulbs||[],halo=layer(true,bulbs.length+flecks.length+48);
    const face=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2-PITCH);
    function glow(x,y,z,size,tint,strength){
      if(halo.count>=halo.instanceMatrix.count)return;
      obj.position.set(x,y,z);obj.quaternion.copy(face);obj.scale.setScalar(size);
      obj.updateMatrix();halo.setMatrixAt(halo.count,obj.matrix);
      halo.setColorAt(halo.count++,color.set(tint).multiplyScalar(strength));
    }
    function stamp(mesh,x,y,z,width,strength,tint){
      if(mesh.count>=mesh.instanceMatrix.count)return;
      const top=[x,y+.22,z],bottom=[x,a.killY-2,z];
      let nearest=1,hit;
      for(const s of a.solids){
        if(s.hide||s.wall||x<s.lo[0]||x>s.hi[0]||z<s.lo[2]||z>s.hi[2]||top[1]<=s.lo[1])continue;
        const t=X.cut(s,top,bottom);
        if(t>0 && t<nearest){nearest=t;hit=s;}
      }
      if(!hit)return;
      const floor=top[1]+(bottom[1]-top[1])*nearest;
      const distance=Math.max(0,y-floor);
      if(distance>4)return;
      normal.fromArray(hit.ax[1]);
      obj.quaternion.setFromUnitVectors(UP,normal);
      obj.position.set(x,floor+.042,z);
      obj.scale.setScalar(width*(1+distance*.13));obj.updateMatrix();
      mesh.setMatrixAt(mesh.count,obj.matrix);
      if(tint!==undefined)mesh.setColorAt(mesh.count,color.set(tint).multiplyScalar(strength/(1+.19*distance*distance)));
      mesh.count++;
    }
    return ()=>{
      shade.count=light.count=halo.count=0;
      const lamp=stage.userData.fuseLight;
      lamp.visible=!!E.high;
      lamp.intensity=0;
      let soonest=Infinity;
      for(const [x,y,z] of bulbs)glow(x,y+.12,z+.12,1.65,0xffab49,.32);
      const now=performance.now();
      // Snow and lantern motes share the wick billboard batch and depth test.
      for(let i=0;i<flecks.length;i+=E.high?1:3){
        const f=flecks[i],t=now*.001*f.rate,phase=t+f.phase;
        if(snow){
          const h=1-(t*.19+f.phase)%1;
          glow(f.x+Math.sin(phase)*.62,h*8-1,f.z+.25*Math.sin(phase*2),.12*f.rate,
            0xeaf8ff,.88*Math.sin(Math.PI*h));
        }else{
          glow(f.x+Math.sin(phase*.4),-2+.6*Math.cos(phase),f.z,.23,0xffcc52,
            .94*Math.max(0,Math.sin(phase))**3);
        }
      }
      for(let i=afterglow.length-1;i>=0;i--)if(now-afterglow[i].born>=Math.max(1800,720*afterglow[i].slow))afterglow.splice(i,1);
      for(const {p,cold,born,wide,slow,scorch} of afterglow){
        const age=(now-born)/1000, lit=age/slow;
        if(lit<.32)glow(...p,(5+lit*7)*wide,cold?0x6cdcff:0xff8a2c,1.25*(1-lit/.32)**2);
        if(lit<.72)stamp(light,...p,(4+3*Math.sin(lit*4.36))*wide,2.5*(1-lit/.72)**3,cold?0x80eaff:0xff731d);
        if(!cold && age<1.8)stamp(shade,...p,3.6*scorch*Math.min(1,(1.8-age)*1.8));
      }
      for(const f of shown.men.values()){
        const size=men.get(f.id)?.g.userData.size||1;
        if(f.falling||f.ageDead>2)continue;
        const w=size*clamp((2-f.ageDead)*1.6,0,1);
        const actor=men.get(f.id);
        if(actor?.spawnGlow>0)
          stamp(light,f.x,f.y,f.z,4*w,actor.spawnGlow,actor.g.userData.ring.material.color);
        if(f.shield>0 && !(f.fl&FL.DEAD))
          stamp(light,f.x,f.y,f.z,2.95*w,Math.sqrt(f.shield/X.P.shield),0x994aff);
        if(f.rag){
          for(let j=0;j<9;j+=3)stamp(shade,...f.rag.slice(j,j+3),w*.98);
        }else{
          stamp(shade,f.x,f.y,f.z,w*1.58);
          if(!E.mobile && f.fl&FL.OG){
            for(const s of [-1,1])stamp(shade,f.x+s*.17*Math.cos(f.yaw),f.y,f.z-s*.17*Math.sin(f.yaw),w*.68);
          }
        }
      }
      for(const b of shown.bombs.values()){
        stamp(shade,b.x,b.y,b.z,1);
        const wick=bombs.get(b.id)?.userData;
        if(!wick?.heat || b.fuse<=0)continue;
        stamp(light,b.x,b.y,b.z,2+wick.heat*2.4,wick.heat,wick.tint);
        wick.lamp.getWorldPosition(_v);
        glow(_v.x,_v.y,_v.z,.84+wick.heat,wick.tint,.75+wick.heat);
        if(lamp.visible && b.fuse<soonest){
          soonest=b.fuse;
          lamp.position.copy(_v);lamp.position.y+=.22;
          lamp.color.setHex(wick.tint);lamp.intensity=.2+wick.heat*1.25;
        }
      }
      for(const b of shown.boxes.values()){
        const o=boxes.get(b.id),size=o?.scale.x||0;
        if(!size)continue;
        stamp(shade,b.x,b.y,b.z,1.35*size);
        stamp(light,b.x,b.y,b.z,2.25*size,.75,V.BOX[b.type][1]);
      }
      for(const mesh of [shade,light,halo]){
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
    };
  }

  function open(map) {
    close(); if (!style) { style = document.createElement('style'); style.textContent = css; document.head.appendChild(style); }
    key = map; root = new T.Group(); stage = V.stage(X.ARENAS[map]); stage.userData.contacts=contactLayer(stage,X.ARENAS[map]); root.add(stage); E.scene.add(root); viewKey = ''; round = -1; reset();
  }
  function reset() { SND.stopFighter?.();deadVoices.clear();screams.clear();lastVoice.clear();resultPlayed=false;announced='';timeCall=0;fore = drawn = carry = null; led = false; SND.fuses?.(); SND.curses?.(); snaps = []; lastBb = null; offset = null; playback=-Infinity; heard = -1; shown = live = null; gap = .05; late = 0; delay = .055; foeNames.clear(); }
  function dropBadge(o){
    root.remove(o);o.material.dispose();
    const meter=o.userData.meter;
    if(meter){meter.geometry.dispose();meter.material.dispose();}
  }
  const dropMan = m => { m.ash?.mat.dispose();for(const o of m.icons?.values()||[])dropBadge(o); root.remove(m.g); if (m.tag) { root.remove(m.tag); E.disposeLabel(m.tag); } if (m.num) { root.remove(m.num); E.disposeLabel(m.num); } m.g.userData.ring.material.dispose();m.g.userData.dome.material.dispose();m.g.userData.skin.dispose(); };
  function clear() {
    if(chips){
      chips.live.fill(null);
      for(let i=0;i<CHIPS;i++)chips.m.setMatrixAt(i,_m.makeScale(0,0,0));
      chips.m.instanceMatrix.needsUpdate=true;
    }
    for (const m of men.values()) dropMan(m); men.clear(); for (const s of [bombs, things, boxes]) { for (const o of s.values()) root.remove(o); s.clear(); } for (const p of pops) { root.remove(p.o); E.disposeLabel(p.o); } pops.length = 0;
    for (const k of marks) { root.remove(k.o); k.o.geometry.dispose(); k.o.material.dispose(); } marks.length = 0; if (gameMarks) { root.remove(gameMarks); V.dispose(gameMarks); gameMarks = null; }
  }
  function close() {
    if (count) { count.remove(); count = null; } countWas = ''; if (!root) return;
    clear(); if (chips) { chips.m.geometry.dispose(); chips.m.material.dispose(); chips.m.dispose(); chips = null; } V.dispose(stage); E.scene.remove(root); root = stage = null; key = ''; reset();
  }
  // Markers that belong to a game rather than the arena: the hill, checkpoints, goal zones and capture points.
  function gameProps(g, a) {
    if(stage.userData.racePaint)stage.userData.racePaint.visible=g.k==='race';
    if (gameMarks) { root.remove(gameMarks); V.dispose(gameMarks); } gameMarks = new T.Group(); const own = gameMarks.userData.own = [], all = gameMarks.userData.rings = []; root.add(gameMarks);
    const ring = (x, z, y, r, c, o) => { const mat = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o || .75, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); own.push(mat); const m = new T.Mesh(new T.RingGeometry(r - .14, r, 48).rotateX(-Math.PI / 2), mat), f = new T.Mesh(new T.CircleGeometry(r - .14, 40).rotateX(-Math.PI / 2), mat.clone()); f.material.opacity = .16; own.push(f.material); m.position.set(x, y + .035, z); f.position.set(x, y + .03, z); m.renderOrder = f.renderOrder = 2; gameMarks.add(m, f); all.push([m, f]); };
    if (g.k === 'koth') ring(a.hill[0], a.hill[1], a.hill[2], a.hill[3], 0xffd23f); if (g.k === 'conquest') a.points.forEach(p => ring(p[0], p[1], p[2] || 0, .85, 0xfff1cf)); if (g.k === 'ctf' || g.k === 'assault') for (const t of ['red', 'blue']) { const p = a.flags[t][0]; ring(p[0], p[1], p[2] || 0, 1.1, V.TEAM[t]); }
    if (g.k === 'race') a.laps.forEach(p => ring(p[0], p[1], p[2] || 0, .9, 0xffffff, .35)); if (g.k === 'runaround') { const p = a.path[a.path.length - 1]; ring(p[0], p[1], p[2] || 0, .75, 0x6fd08c); }
  }

  // ---------- one drawn frame ----------
  // c: { G, s, id, dt, host, hs, rem, inPlay, touch, color(cl), name(id), say, toast, feed, mark }
  function frame(c) {
    G = c.G; const s = c.s; if (!s || s.mode !== 'bomb' || !X.ARENAS[s.map]) { if (root) close(); return; }
    if (key !== s.map) open(s.map);
    const now = performance.now() / 1000, a = X.ARENAS[s.map]; for (const p of stage.userData.drift) { p.position.x = p.userData.x + Math.sin(now * p.userData.v * .3 + p.userData.k) * 2.2; }
    if(s.ph==='end' && !resultPlayed && round===s.rd){
      const side=String(s.win).slice(2);
      SND.play('bb_round',.94);
      if(side==='blue'||side==='red')SND.play('bb_say_'+side,.84);
      resultPlayed=true;
    }
    if (!c.inPlay) { if (round !== -1) { clear(); reset(); round = -1; } countdown(c); return; }
    if (round !== s.rd) { clear(); reset(); afterglow.length=0; round = s.rd; }
    const W = c.host ? M.pump(c.hs, c.dt) : null, s2 = s.bb;
    if (s2 && s2 !== lastBb && s2.r === s.rd && Array.isArray(s2.f)) {
      lastBb = s2; const f = decode(s2), prev = snaps[snaps.length - 1];
      if (prev && f.t < prev.t - 1) { snaps = []; offset = null; playback=-Infinity; }
      if (prev && f.t === prev.t) snaps[snaps.length - 1] = f; else if (!prev || f.t > prev.t || !snaps.length) snaps.push(f); while (snaps.length > 30) snaps.shift();
      if (!prev || f.t > prev.t) { const o = f.t - now; if (prev) gap += (Math.min(.25, f.t - prev.t) - gap) * .08; late = Math.max(late * Math.pow(.92, prev ? Math.min(.25, f.t - prev.t) * 30 : 1), offset === null ? 0 : Math.min(.15, offset - o)); delay += (clamp(gap * 1.25 + late * .6, .024, .11) - delay) * .08; offset = offset === null || Math.abs(o - offset) > .4 ? o : offset + (o - offset) * (o > offset ? .3 : .06); }
      if (!W) { f.events=s2.e; if (!fore) fore = new X.Runner(s.map, c.id); fore.snapshot(s2, f.men); }
    }
    if (W) { shown = live = own(W); play(W.fx, c); confirmFalls(shown,c); } else if (snaps.length) shown = live = lead(at(now + (offset || 0) - delay), c, now);
    if (!shown) { countdown(c); return; }
    // Remote cues use the same snapshot boundary as visible hits and ragdolls.
    if(!W){play(shown.events,c);confirmFalls(shown,c);}
    if (!gameMarks) gameProps(shown.g, a);
    if(shown.g.k && !announced && s.ph!=='end'){
      announced=shown.g.k;
      SND.play(announced==='ninja'?'bb_round':'bb_say_'+announced,.86);
    }
    const seconds=Math.ceil(shown.g.t);
    if(s.ph==='play' && seconds>=1 && seconds<=10 && timeCall!==seconds && !X.GAMES[announced]?.noTime){
      timeCall=seconds;
      SND.play(['','bb_one','bb_two','bb_three'][seconds]||'bb_time'+seconds,.82);
    }
    // Place wicks in the same near-field mix as impacts, independent of camera zoom.
    if(SND.fuses){
      const active=[];
      if(s.ph==='play') for(const b of shown.bombs.values()){
        if(!(b.fuse>0 && b.fuse<=3) || b.type==='impact') continue;
        const cam=E.camera,e=cam.matrixWorld.elements,pan=clamp((b.x-(view?view.at.x:0))*.28,-3,3);
        active.push({id:b.id,type:b.type,fuse:b.fuse,x:cam.position.x+e[0]*pan-e[8]*2.4,
          y:cam.position.y+e[1]*pan-e[9]*2.4,z:cam.position.z+e[2]*pan-e[10]*2.4});
      }
      SND.fuses(active);
      const cursed=[];
      const latest=W?shown:snaps[snaps.length-1];
      if(s.ph==='play' && latest)for(const f of latest.men.values()){
        if(!(f.curse>0) || (f.fl&FL.DEAD))continue;
        const cam=E.camera,e=cam.matrixWorld.elements,pan=clamp((f.x-(view?view.at.x:0))*.28,-3,3);
        const elapsed=W?0:Math.max(0,now+(offset||0)-latest.t);
        const left=f.curse-elapsed;
        if(left>0)cursed.push({id:f.id,left,duration:X.P.curse,
          x:cam.position.x+e[0]*pan-e[8]*2.4,y:cam.position.y+e[1]*pan-e[9]*2.4,z:cam.position.z+e[2]*pan-e[10]*2.4});
      }
      SND.curses(cursed);
    }
    drawMen(c, now); drawBombs(now,c.dt); drawThings(now, c.dt); drawBoxes(now, c.dt); stage.userData.contacts(); paintMarks(now,c.id); drawChips(c.dt); if (view) drawPops(c.dt); countdown(c);
    for (const m of shown.men.values()) if (m.kind) foeNames.set(m.id, X.FOES[m.kind] ? X.FOES[m.kind].name : 'Enemy');
  }
  const FOE_HERO = { brawler:2, charger:1, bomber:0, sticky:1, trigger:3, shield:3, fuse:4, brute:2 };
  const FOE = { brawler: 0xd98b4a, charger: 0x3a3550, bomber: 0xd8564a, sticky: 0x62ad4d, trigger: 0xe5c53d, shield: 0x5b80d8, fuse: 0x9a5ad8, brute: 0x8a4a3c };
  // The host sends three mass centres. Each viewer simulates the four free
  // extremities against the same solid ramps and platforms, without extra packets.
  const DOWN=new T.Vector3(0,-1,0), XAXIS=new T.Vector3(1,0,0);
  const pivot=new T.Vector3(), delta=new T.Vector3(), goal=new T.Vector3(), inv=new T.Quaternion();
  function tumble(m,f,dt,dead){
    const D=m.g.userData,u=D.u,r=f.rag,scale=.98*D.size*u.body.scale.x;
    const axis=delta.set(r[6]-r[3],r[7]-r[4],r[8]-r[5]).normalize();
    D.tilt.quaternion.setFromUnitVectors(UP,axis).multiply(_tq.setFromAxisAngle(UP,f.yaw));
    m.g.rotation.y=0;
    m.g.position.fromArray(r,3).addScaledVector(axis,-.92*scale);
    u.waist.rotation.set(0,0,0);
    u.body.position.set(0,0,0);
    if(f.frozen>0){
      m.limbs=null;
      for(const k of ['L','R']){
        u['arm'+k].rotation.set(.48,0,0); u['elb'+k].rotation.x=.85;
        u['leg'+k].rotation.set(0,0,0); u['knee'+k].rotation.x=0;
      }
      return;
    }
    m.g.updateMatrixWorld(true);
    if(!m.limbs){
      m.limbs=[];
      for(const side of [-1,1]) for(const arm of [true,false]){
        const suffix=side<0?'L':'R', upper=u[(arm?'arm':'leg')+suffix], lower=u[(arm?'elb':'knee')+suffix];
        const point=new T.Vector3(side*.12,-.32,0).applyMatrix4(lower.matrixWorld);
        const vel=new T.Vector3(f.vx*.63+side*1.35,f.vy*.76+(arm?2:-.8),f.vz*.63+side*(arm?1:-1));
        m.limbs.push({upper,lower,side,arm,point,vel});
      }
    }
    const steps=Math.max(1,Math.ceil(Math.min(dt,.066)*90)), h=Math.min(dt,.066)/steps;
    for(const {upper,lower,side,arm,point,vel} of m.limbs){
      pivot.setFromMatrixPosition(upper.matrixWorld);
      const length=(arm?.69:.88)*scale;
      goal.set(side*(arm?.42:.15),arm?-.28:0,arm?-.14:0).multiplyScalar(scale).applyQuaternion(D.tilt.quaternion);
      if(arm) goal.add(pivot); else goal.add(delta.fromArray(r,0));
      for(let j=0;j<steps;j++){
        vel.y-=15*h;
        vel.addScaledVector(delta.subVectors(goal,point),h*(arm?(dead?3:13):42)).multiplyScalar(Math.exp(-2.4*h));
        point.addScaledVector(vel,h);
        delta.subVectors(point,pivot);
        if(delta.lengthSq()>length*length){
          delta.normalize(); point.copy(pivot).addScaledVector(delta,length);
          vel.addScaledVector(delta,-Math.max(0,vel.dot(delta)));
        }
        for(const s of X.ARENAS[key].solids){
          const n=X.touch(s,point.x,point.y,point.z,.115*D.size);
          if(!n) continue;
          delta.set(n.x,n.y,n.z);
          point.addScaledVector(delta,n.d);
          vel.addScaledVector(delta,-1.26*Math.min(0,vel.dot(delta))).multiplyScalar(.89);
        }
      }
      // Two-link solve: elbows fold forward and knees fold back.
      upper.parent.matrixWorld.decompose(_v,inv,_s); inv.invert();
      delta.subVectors(point,pivot).applyQuaternion(inv);
      const half=(arm?1:-1)*Math.acos(clamp(delta.length()/length,.35,.995));
      upper.quaternion.setFromUnitVectors(DOWN,delta.normalize()).multiply(_tq.setFromAxisAngle(XAXIS,-half));
      lower.rotation.set(half*2,0,0);
    }
  }
  // Use the pickup's actual face texture. Each fighter owns its sprite materials,
  // while the cube cache retains the texture across respawns.
  function badges(m,f,h,k,now,dead){
    const icons=m.icons||(m.icons=new Map()), active=[];
    if(!dead && !f.falling){
      if(f.triple>0)active.push(['triple',f.triple]);
      if(f.gloves>0)active.push(['gloves',f.gloves]);
      if(f.typeT>0 && V.BOX[f.type])active.push([f.type,f.typeT]);
      if(f.mines>0)active.push(['mine',Infinity]);
      if(f.shield>0)active.push(['shield',f.shield]);
      if(f.curse>0)active.push(['curse',f.curse]);
    }
    for(const [key,o] of icons)if(!active.some(a=>a[0]===key)){
      if(!dead && !f.falling && o.userData.expiring)sound('bb_expire',[f.x,f.y,f.z],.54);
      dropBadge(o);icons.delete(key);
    }
    active.forEach(([key,left],i)=>{
      let o=icons.get(key);
      if(!o){
        o=new T.Sprite(new T.SpriteMaterial({map:V.box(key).material.map,depthTest:false,depthWrite:false}));
        o.renderOrder=10;root.add(o);icons.set(key,o);
        if(Number.isFinite(left)){
          const ring=new T.RingGeometry(.526,.596,60,1,Math.PI/2);
          const mat=new T.MeshBasicMaterial({color:0xfff6cf,transparent:true,depthWrite:false,depthTest:false});
          const meter=o.userData.meter=new T.Mesh(ring,mat);
          meter.renderOrder=11;o.add(meter);
        }
      }
      const shield=key==='shield';
      const low=shield?left<=X.P.shield*.2:left<2;
      o.userData.expiring=!shield && low;
      o.material.opacity=low?.62+.36*Math.sin(now*17):.92;
      const meter=o.userData.meter;
      if(meter){
        const fraction=clamp(left/(shield?X.P.shield:key==='curse'?X.P.curse:X.P.timed),0,1);
        meter.geometry.setDrawRange(0,6*Math.ceil(fraction*60));
        meter.material.color.set(low?0xff6331:shield?0xc196ff:0xfff6cf);
        meter.quaternion.copy(E.camera.quaternion);
      }
      o.scale.setScalar(.46*k);
      o.position.set(f.x+(i-(active.length-1)*.5)*.61*k,h+(f.curse>0?1.64:1.02)*k,f.z);
    });
  }
  function wither(m,f,dead){
    const D=m.g.userData;
    if(!dead && !m.ash)return;
    if(!dead){
      for(const [part,material] of m.ash.parts)part.material=material;
      m.ash.mat.dispose();m.ash=null;D.char.scale.setScalar(.98*D.size);D.char.position.set(0,0,0);
      return;
    }
    if(!m.ash){
      const mat=new T.MeshLambertMaterial({vertexColors:true}),parts=[];
      D.char.traverse(o=>{if(o.isMesh){parts.push([o,o.material]);o.material=mat;}});
      m.ash={parts,mat};
    }
    const t=f.ageDead, burn=clamp((t-.12)/.64,0,1), shrink=clamp((t-1.22)/.85,0,1);
    m.ash.mat.color.setScalar(1-.993*burn);
    const scale=1-shrink*shrink;
    D.char.scale.setScalar(.98*D.size*scale);
    D.char.position.y=.92*D.size*(1-scale);
    D.ice.visible=D.dome.visible=D.hexed.visible=false;
    D.tilt.visible=scale>0;
    if(shrink>0 && shrink<1 && !m.ash.dust){
      m.ash.dust=true;burst(f.rag.slice(3,6),[0x161419,0x342f32],10,1.1,.065,.65);
    }
  }
  // Shield feedback follows the authoritative hit event. Drain alone should
  // never look like an attack, even when snapshots are far apart.
  function drawShield(m,f,now,dt){
    const dome=m.g.userData.dome;
    dome.visible=f.shield>0;
    m.shieldFlash=Math.max(0,(m.shieldFlash||0)-dt*4);
    if(!dome.visible)return;
    const charge=clamp(f.shield/X.P.shield,0,1),flash=m.shieldFlash;
    dome.material.uniforms.charge.value=charge;
    dome.material.uniforms.flash.value=flash;
    dome.scale.setScalar((1.05+Math.sin(now*6)*.02+.14*flash)*m.g.userData.size);
  }
  function injury(m,f,dt,dead){
    const skin=m.g.userData.skin;
    const health=f.hp/(X.FOES[f.kind]?.hp||100);
    if(dead || health>.25){
      m.pulse=0;skin.color.setHex(0xffffff);skin.emissive.setHex(0);return;
    }
    const wound=clamp(1-health*4,0,1);
    // One smooth pulse at a time, with shorter gaps as health falls.
    m.pulse=((m.pulse??0)+dt*(.59+1.55*wound))%1;
    const beat=Math.pow(Math.sin(Math.PI*m.pulse),4);
    const red=beat*(.42+.54*wound);
    skin.color.setRGB(1-red*wound*.59,1-red,1-red);
    skin.emissive.setRGB(beat*(.32-.19*wound),.015*beat,0);
  }
  function drawMen(c, now) {
    for (const [id, m] of men) if (!shown.men.has(id)) { dropMan(m); men.delete(id); }
    for (const [id, f] of shown.men) {
      const hero = f.kind ? FOE_HERO[f.kind] || 0 : c.s.pl[id]?.fighter || 0; let m = men.get(id); if(m && m.hero!==hero){dropMan(m);men.delete(id);m=null;} const foe = !!f.kind, team = f.team;
      if (!m) {
        const color = foe ? FOE[f.kind] || 0xd98b4a : team === 'red' || team === 'blue' ? V.TEAM[team] : c.color((f.cl | 0) % 10), size = foe && X.FOES[f.kind] && X.FOES[f.kind].size || 1, sk = id.charCodeAt(1) || 0;
        m = { hero, g: V.man(color, { hero, skin: foe ? 2 : sk, hat: foe ? 0x2a2430 : c.color((f.cl | 0) % 10), armor: f.kind === 'shield' || f.kind === 'brute' }, team || undefined, size), tag: null, num: null, numWas: '', x: f.x, z: f.z, spd: 0, sw: 0, swing: 0, thr: 0 }; if (!team) m.g.userData.ring.material.color.set(color); root.add(m.g); men.set(id, m);
        if (!foe) { m.tag = E.label(c.name(id), id === c.id ? '#ffe27a' : team === 'red' || team === 'blue' ? text(V.TEAM[team]) : text(c.color((f.cl | 0) % 10)), true); m.tag.material.depthTest = false; m.tag.renderOrder = 8; root.add(m.tag); }
      }
      const D = m.g.userData, dead = !!(f.fl & FL.DEAD), u = D.u;
      const spd = f.fl & FL.HELD ? 0 : Math.hypot(f.vx, f.vz); m.spd += (spd - m.spd) * Math.min(1, c.dt * 12);
      // Save the last physical pose before the locomotion rig overwrites it.
      if(f.rag || dead || f.frozen>0 || f.fl & FL.SAFE || m.wasHeld) m.rise=null;
      else if(m.limbs){
        m.rise={t:0, tilt:D.tilt.quaternion.clone(), joints:m.limbs.flatMap(l=>[l.upper,l.lower]).map(j=>[j,j.quaternion.clone()])};
      }
      m.wasHeld=!!(f.fl & FL.HELD);
      E.animChar(D.char, f.frozen > 0 ? 0 : f.rag ? 5 : Math.min(9, m.spd * 1.15), f.frozen > 0 ? 0 : c.dt, clamp(f.punch / .26, 0, 1), false, { air: !!f.rag || !(f.fl & FL.OG), vy: f.vy, pitch: 0 });
      const phase=u.t+(id.charCodeAt(0)%11);
      u.eyes.scale.y=f.frozen>0?1:Math.max(.09,Math.min(1,Math.abs((phase%3.2)-1.6)*15));
      u.ears.rotation.x=.14*Math.sin(phase*5)+u.run*.36+.12*Math.sin(u.ph*2);
      u.neck.rotation.z=.074*Math.sin(phase*3)+.13*Math.sin(u.ph)*u.run;
      const planted=!!(f.fl&FL.OG) && !(f.fl&FL.HELD) && !f.rag;
      const turning=X.angle(m.lastYaw??f.yaw,f.yaw)/Math.max(.008,c.dt);
      m.lastYaw=f.yaw;
      m.bank=(m.bank||0)+(clamp(turning/12,-1,1)*Math.min(1,spd/5)-(m.bank||0))*(1-Math.exp(-12*c.dt));
      if(planted && m.airSpeed>3 && !dead && !(f.fl&FL.SAFE)){
        m.landing=clamp(m.airSpeed/8,0,1);
        m.landTime=0;
      }
      m.airSpeed=f.rag||dead||planted||f.fl&FL.HELD ? 0 : -f.vy;
      m.landTime=(m.landTime??1)+c.dt;
      const land=planted && m.landTime<.26 ? m.landing*Math.sin(m.landTime*20)*Math.exp(-m.landTime*9) : 0;
      if(!f.rag){
        const squash=.035*Math.cos(phase*4)+u.run*.05*Math.cos(u.ph*2)-.23*land+.075*clamp(f.vy/6,0,1);
        u.body.scale.set(1-squash*.5,1+squash,1-squash*.5);
        u.waist.rotation.z=.12*Math.sin(u.ph)*u.run+.32*m.bank;
        u.waist.rotation.x-=.46*land;
        u.neck.rotation.z-=.16*m.bank;
        for(const knee of [u.kneeL,u.kneeR])knee.rotation.x-=.84*land;
        for(const leg of [u.legL,u.legR])leg.rotation.x+=.45*land;
        if(!planted && !(f.fl&FL.HELD) && !dead){
          const tuck=clamp((f.vy+4)/8,0,1);
          u.legL.rotation.x+=.56*tuck;u.kneeL.rotation.x-=.74*tuck;
          u.legR.rotation.x-=.3*tuck;
          if(!f.hold && !f.thr && !f.punch){
            const spread=clamp(-f.vy/7,0,1)*.86;
            u.armL.rotation.z-=spread;u.armR.rotation.z+=spread;
          }
        }
      }else u.body.scale.setScalar(1);
      const liftingBomb=!f.rag && f.hold && shown.bombs.has(f.hold);
      u.armL.position.y=u.armR.position.y=liftingBomb?.49:.37;
      if (f.hold && !f.rag) {
        const sway=.13*Math.sin(u.ph)*u.run,brace=.12+.16*Math.abs(m.bank)+.22*land;
        u.armL.rotation.set(2.95+sway,0,.16);u.armR.rotation.set(2.95-sway,0,-.16);
        u.elbL.rotation.x=u.elbR.rotation.x=brace;
        u.waist.rotation.x+=.1;
      } else if (f.punch > 0) {
        const t=1-clamp(f.punch/.26,0,1), k=t<.25?Math.sin(t*2*Math.PI):1-Math.pow((t-.25)/.75,2);
        u.armR.rotation.set(.2+1.39*k,-.16*k,-.12);
        u.elbR.rotation.x=1.6*(1-k);
        u.armL.rotation.set(.47,0,.18); u.elbL.rotation.x=1.46;
        u.waist.rotation.y=.61*k-.24*Math.sin(Math.PI*Math.min(1,t/.22));
        u.waist.rotation.x-=.22*k;
        u.neck.rotation.y=-.55*u.waist.rotation.y;
      }
      if(f.thr>0 && !f.rag && !f.hold && !f.punch){
        const swing=clamp(f.thr/.3,0,1)**2;
        u.armL.rotation.set(2.84*swing,0,-.32*swing);
        u.armR.rotation.set(2.84*swing,0,.32*swing);
        u.waist.rotation.x-=.48*Math.sin(Math.PI*swing);
        u.elbL.rotation.x=u.elbR.rotation.x=.12;
      }
      if(!f.rag && !dead && !f.frozen){
        const drive=m.followThrough||0,flinch=m.flinch||0;
        u.waist.rotation.x+=.46*flinch-.29*drive;
        u.waist.rotation.y+=.38*drive;
        u.neck.rotation.x-=.4*flinch;
        u.eyes.scale.y*=1-.88*flinch;
        if(!f.hold && !f.thr && !f.punch){
          u.armL.rotation.z-=.64*flinch;
          u.armR.rotation.z+=.64*flinch;
        }
        m.followThrough=drive*Math.exp(-13*c.dt);
        m.flinch=flinch*Math.exp(-10*c.dt);
      }else m.followThrough=m.flinch=0;
      if (f.rag) {
        tumble(m,f,c.dt,dead);
      }
      else {
        m.limbs=null;
        D.tilt.quaternion.setFromAxisAngle(UP, f.yaw);
        m.g.position.set(f.x, f.y, f.z);
        if(m.rise){
          const r=m.rise, t=Math.min(1,r.t+=c.dt/.22), remaining=1-t*t*(3-2*t);
          D.tilt.quaternion.slerp(r.tilt,remaining);
          for(const [joint,q] of r.joints) joint.quaternion.slerp(q,remaining);
          // Pivot around the hips instead of rotating through the floor.
          m.g.position.y+=(.92-.59*remaining)*D.size;
          m.g.position.addScaledVector(delta.copy(UP).applyQuaternion(D.tilt.quaternion),-.92*D.size);
          if(t>=1) m.rise=null;
        }
      }
      // Begin the scramble while an outward jump is still on screen. The host
      // alone commits the ragdoll and scream once the fighter starts descending.
      const arena=X.ARENAS[key];
      const stranded=!arena.enclosed && !f.rag && !(f.fl&(FL.OG|FL.HELD)) &&
        !X.canLand(arena.solids,f,.42*D.size);
      if(!dead && !f.frozen && (f.falling || stranded)){
        m.fallTime=(m.fallTime||0)+c.dt;
        const kick=Math.sin(m.fallTime*21),sweep=Math.cos(m.fallTime*17);
        u.armL.rotation.set(.4+.65*kick,0,-1.96+.64*sweep);
        u.armR.rotation.set(.4-.65*kick,0,1.96+.64*sweep);
        u.elbL.rotation.x=.64+.45*sweep;u.elbR.rotation.x=.64-.45*sweep;
        u.legL.rotation.set(.34+kick,0,-.24);u.legR.rotation.set(.34-kick,0,.24);
        u.kneeL.rotation.x=-.71-.57*kick;u.kneeR.rotation.x=-.71+.57*kick;
        u.neck.rotation.x=-.48;
      }else m.fallTime=0;
      D.tilt.visible = true; D.ring.visible = !dead && !f.rag && !m.rise && !m.fallTime; const mine = id === c.id; D.ring.scale.setScalar(mine ? 1.25 + Math.sin(now * 5) * .07 : 1);
      for (const q of D.gloves) q.visible = f.gloves > 0; D.bruise.forEach((q, i) => { q.visible = f.hp < [75, 50, 25][i]; }); D.ice.visible = f.frozen > 0; drawShield(m,f,now,c.dt); D.hexed.visible = f.curse > 0; if (f.curse > 0) D.hexed.scale.setScalar(.95 + .12 * Math.sin(now * (14 - f.curse * 2)));
      const h = f.rag ? Math.max(f.rag[4], f.rag[7]) + .75 : f.y + 1.95 * D.size + (f.hold ? .7 : 0), k = view ? view.scale : 1;
      injury(m,f,c.dt,dead);
      m.spawnGlow=!dead && (f.fl&FL.SAFE) ? Math.min(1,f.safe*3)*(1.2+.35*Math.cos(now*11)) : 0;
      if(m.spawnGlow)D.skin.emissive.copy(D.ring.material.color).multiplyScalar(m.spawnGlow);
      wither(m,f,dead);
      badges(m,f,h,k,now,dead);
      if (m.tag) { m.tag.visible = !dead && !f.falling; m.tag.position.set(f.x, h + .22 * k, f.z); m.tag.scale.set(2.7 * k, .675 * k, 1); }
      const num = !dead && !f.falling && f.curse > 0 ? String(Math.ceil(f.curse)) : ''; if (num !== m.numWas) { if (m.num) { root.remove(m.num); E.disposeLabel(m.num); m.num = null; } if (num) { m.num = E.label(num, '#e3c4ff', true); m.num.material.depthTest = false; m.num.renderOrder = 9; root.add(m.num); } m.numWas = num; } if (m.num) { m.num.position.set(f.x, h + .8 * k, f.z); m.num.scale.set(4.6 * k, 1.15 * k, 1); }
      if (f.type !== 'normal' && f.fl & FL.OG && !foe && Math.random() < c.dt * 3) burst([f.x, f.y + .3, f.z], [BLAST[f.type][0]], 1, .6, .07, .5);
      if(planted && !dead && m.spd-spd>2.4 && now>(m.skid||0)){
        if(scene()==='rink'||scene()==='frost'){
          burst([f.x,f.y+.06,f.z],[0xbdeaff,0xf7fbff],5,1.55,.047,.26,1.25);
        }else sound('bb_skid',[f.x,f.y,f.z],.44);
        m.skid=now+.65;
      }
      // The leading knee straightens at each extremum of the stride.
      const foot=Math.floor(u.ph/Math.PI+.5);
      if(foot!==m.sw && planted && !dead && spd>1 && m.landTime>.15)
        sound('bb_land',[f.x,f.y,f.z],(mine?.31:.17)*clamp(spd/4,.6,1),'step'+id);
      m.sw=foot;
    }
    spaceTags(c.dt);
  }
  function spaceTags(dt){
    // Compare billboard bounds in the fixed-pitch camera plane. Move the whole
    // stack along screen-up so the badge stays attached to the correct name.
    const co=Math.cos(PITCH),si=Math.sin(PITCH),placed=[];
    for(const m of men.values()){
      if(!m.tag?.visible){m.lift=0;continue;}
      const {x,y,z}=m.tag.position,k=m.tag.scale.y/.675;
      const base=y*co-z*si,extra=(m.num?.visible ? .55 : 0)+(m.icons.size ? .63 : 0);
      let v=base;
      for(const p of placed){
        if(Math.abs(x-p.x)<2.18*k && v+extra*k>p.bottom && v<p.top)v=p.top;
      }
      m.lift=Math.max(v-base,(m.lift||0)-dt*3*k);
      v=base+m.lift;
      placed.push({x,bottom:v-.5*k,top:v+(.5+extra)*k});
      placed.sort((a,b)=>a.bottom-b.bottom);
      for(const obj of [m.tag,m.num,...m.icons.values()]){
        if(!obj)continue;
        obj.position.y+=m.lift*co;obj.position.z-=m.lift*si;
      }
    }
  }
  const _tq = new T.Quaternion(), scene = () => X.ARENAS[key].scene;
  function sync(have, want, make) { for (const [id, o] of have) if (!want.has(id)) { root.remove(o); have.delete(id); } for (const [id, f] of want) { let o = have.get(id); if (!o) { o = make(f); root.add(o); have.set(id, o); } o.position.set(f.x, f.y, f.z); } }
  function drawBombs(now,dt) {
    sync(bombs, shown.bombs, f => { const o = V.bomb(f.type); o.userData.baseScale = o.scale.x; o.rotation.y = f.id * 1.7; return o; });
    const carried=new Set();
    for(const m of shown.men.values()) if(m.hold) carried.add(m.hold);
    for (const [id, f] of shown.bombs) { const o = bombs.get(id), lamp = o.userData.lamp;
      if(f.type==='impact' && f.fuse>0 && f.fuse<1.7 && !o.userData.warned){
        o.userData.warned=true;sound('bb_warn',[f.x,f.y,f.z],.68);
      }
      if(!carried.has(id) && !f.stuck && Math.abs(f.vy)<.45 && Math.hypot(f.vx,f.vz)>2 && now>(o.userData.rolled||0)){
        sound('bb_roll',[f.x,f.y,f.z],.5);o.userData.rolled=now+.84;
      }
      if(carried.has(id)) o.rotation.set(0,0,0);
      else if (!f.stuck && f.type !== 'tnt' && f.type !== 'mine') { o.rotation.z -= f.vx * dt*3.3; o.rotation.x += f.vz * dt*3.3; } if (!lamp) continue;
      // (for impact bombs the wire's 'free' is its age: BombSquad's trigger is live 0.2 s after it is made, even in a hand)
      if(f.type==='impact' && f.free<.2){
        lamp.material=V.lamps.lampOff;
        continue;
      }
      if(o.userData.wick){
        const left=clamp(f.fuse/X.BOMBS[f.type].fuse,.04,1);
        o.userData.wick.scale.set(left,left,1);
        lamp.position.set(.14*left,.34+.26*left,0);
      }
      if(o.userData.wick && f.fuse>0){
        // Integrate the accelerating flash against fuse time, independent of map uptime.
        const elapsed=Math.max(0,3-f.fuse),heat=elapsed/3;
        const pulse=.5+.5*Math.cos(10*elapsed+6*elapsed*elapsed);
        lamp.material=f.fuse<.85?V.lamps.lampRed:f.fuse<1.9?V.lamps.lampAmber:V.lamps.lampOn;
        lamp.scale.setScalar(1.3+heat*.7+pulse*.6);
        o.userData.tint=f.fuse<.85?0xff2412:f.fuse<1.9?0xff6012:0xffbb36;
        o.userData.heat=(.24+.76*heat)*(.58+.42*pulse);
        o.scale.setScalar(o.userData.baseScale * (1+.14*Math.max(0,1-f.fuse)*pulse));
        if(Math.random()>=dt*(12+heat*20))continue;
        lamp.getWorldPosition(_v);
        burst([_v.x,_v.y,_v.z],[o.userData.tint,0xff9728,0xfff9cb],2,1.28,.058,.19,2.1);
        continue;
      }
      const mine = f.type === 'mine', k = mine ? 0 : clamp(1 - f.fuse / 3, 0, 1), beat = Math.sin(now * (mine ? 5 : 12 + k * 34)); lamp.material = mine ? f.armed < 0 && beat > 0 ? V.lamps.lampRed : V.lamps.lampOff : beat > 0 ? V.lamps.lampOn : V.lamps.lampRed; lamp.scale.setScalar(mine ? 1 : 1.15 + .5 * beat + k * .6); o.scale.setScalar(o.userData.baseScale * (1 + (f.fuse < 1 ? .14 * Math.max(0, beat) : 0))); }
  }
  function drawThings(now, dt) {
    sync(things, shown.things, f => V.thing(f.kind, f.team));
    for (const [id, f] of shown.things) { const o = things.get(id); if (o.userData.cloth) { o.userData.cloth.material.color.set(V.TEAM[f.team] || V.TEAM['']); o.userData.cloth.rotation.y = Math.sin(now * 3 + f.id) * .16; o.rotation.z += (clamp(-f.vx * .05, -.5, .5) - o.rotation.z) * Math.min(1, dt * 8); } else if (f.kind === 'puck') o.rotation.y += (Math.abs(f.vx) + Math.abs(f.vz)) * dt * .5; else { o.rotation.z -= f.vx * dt * 2.2; o.rotation.y = 0; } }
  }
  function drawBoxes(now,dt){
    for(const [id,o] of boxes)if(!shown.boxes.has(id)){
      const size=o.scale.x-dt*9;
      if(size<=0){root.remove(o);boxes.delete(id);}
      else o.scale.setScalar(size);
    }
    for(const [id,b] of shown.boxes){
      let o=boxes.get(id);
      if(!o){
        o=V.box(b.type);boxes.set(id,o);root.add(o);
        o.userData.birth=now-Math.min(.3,b.age);
        o.rotation.y=Math.sin(id*14)*.16;
      }
      const t=now-o.userData.birth;
      const pop=t<.15?1.36*Math.sin(t*10.47):1+.36*Math.max(0,1-(t-.15)/.12)**2;
      const remaining=X.P.boxLife-b.age;
      const flash=remaining<2?.87+.13*Math.cos(now*18):1;
      const scale=pop*flash*clamp(remaining*7,0,1);
      o.scale.setScalar(scale);
      o.position.set(b.x,b.y+.33*(scale-1),b.z);
    }
  }
  function paintMarks(now,id) {
    const R = gameMarks && gameMarks.userData.rings, g = shown.g; if (!R || !R.length) return; const paint = (r, c, o) => { r[0].material.color.set(c); r[1].material.color.set(c); if (o !== undefined) { r[0].material.opacity = o; r[1].material.opacity = o * .25; } }, who = k => V.TEAM[k] || (shown.men.get(k) ? _c.set(men.get(k) ? men.get(k).g.userData.ring.material.color : 0xffffff).getHex() : 0xffd23f);
    if (g.k === 'koth') paint(R[0], g.own === '!' ? Math.sin(now * 14) > 0 ? 0xffffff : 0xff5a4a : g.own ? who(g.own) : 0xffd23f); else if (g.k === 'conquest') (g.pt || []).forEach((t, i) => paint(R[i], V.TEAM[t] || 0xfff1cf));
    else if (g.k === 'race') {
      const next=g.cp?.[id] % R.length;
      R.forEach((r,i)=>{
        const active=i===next;
        paint(r,active?0xffad14:0xffffff,active ? .94 : .18);
        r[0].scale.setScalar(active ? 1.14+.1*Math.sin(now*6) : 1);
      });
    }
  }
  function countdown(c) {
    const s = c.s, n = s && c.inPlay && s.ph === 'pre' ? Math.ceil(c.rem) : 0, t = n > 0 && n <= 3 ? String(n) : ''; if (t === countWas) return; countWas = t;
    if(!t && count && announced==='race' && s.ph==='play')SND.play('bb_start',.85);
    if(t && announced==='race')SND.play('bb_race',.48);
    if (!t) { if (count) { count.remove(); count = null; } return; } if (!count) { count = document.createElement('div'); count.id = 'bomb-count'; document.body.appendChild(count); } count.textContent = t; SND.play(['','bb_one','bb_two','bb_three'][n],1);
  }

  // ---------- camera ----------
  // Fixed, high and square to the arena: x runs across the screen, and the whole stage fits, with room for names.
  const PITCH = .79, FOV = 32;
  function fit(a, aspect) {
    const [x0, x1, y0, y1, z0, z1] = a.view, tan = Math.tan(FOV * Math.PI / 360), s = Math.sin(PITCH), c = Math.cos(PITCH), P = []; for (const x of [x0, x1]) for (const y of [y0, y1 + 1.6]) for (const z of [z0, z1]) P.push([x, y, z]);
    const cx = (x0 + x1) / 2; let cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, d = 40; const top = .86, low = -.94, side = .96;   // the HUD line sits above, so leave a little more there
    for (let i = 0; i < 24; i++) {
      let hi = -9, lo = 9, wide = 0; for (const [x, y, z] of P) { const dy = y - cy, dz = z - cz, depth = d - dy * s - dz * c, v = (dy * c - dz * s) / (depth * tan), h = Math.abs(x - cx) / (depth * tan * aspect); hi = Math.max(hi, v); lo = Math.min(lo, v); wide = Math.max(wide, h); }
      const mid = (hi + lo) / 2 - (top + low) / 2, k = Math.max((hi - lo) / (top - low), wide / side); cy += mid * d * tan * c * .9; cz -= mid * d * tan * s * .9; d *= 1 + (k - 1) * .8;
    }
    return { at: { x: cx, y: cy, z: cz }, d, pos: [cx, cy + d * s, cz + d * c], scale: clamp(d / 36, .8, 2.1) };
  }
  // A stable arena frame keeps landing zones and off-centre threats in sight.
  function camera(c, shake) {
    const cm = E.camera, a = X.ARENAS[c.s.map]; if (!a) return; const k = c.s.map + '|' + c.s.rd + '|' + cm.aspect.toFixed(3);
    if(k!==viewKey){viewKey=k;view=fit(a,cm.aspect);}
    if (Math.abs(cm.fov - FOV) > .05) { cm.fov = FOV; cm.updateProjectionMatrix(); }
    jostle(c.dt); const r = JOLT * (c.G && c.G.reduce ? .3 : 1), q = jolt.p;
    const j = view.d * .22; cm.position.set(view.pos[0] + (shake[0] + q[0] * r) * j, view.pos[1] + (shake[1] + q[1] * r) * j, view.pos[2] + q[2] * r * j); cm.rotation.set(-PITCH, 0, shake[2] * .3, 'YXZ');
    const fog = E.scene.fog; if (fog) { fog.near = view.d * 1.12; fog.far = view.d * 2.3; }
    const m = shown && shown.men.get(c.id); if (m) { c.G.me.x = m.x; c.G.me.y = m.y; c.G.me.z = m.z; c.G.me.yaw = m.yaw; }
  }

  // ---------- your controls ----------
  // Screen directions, so no aiming: you punch and throw where you face. Returns the packed form for the host.
  function control({ IN, dt }) {
    const k = IN.keys, i = X.blank(), t = IN.touch; i.mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + IN.jx; i.mz = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + IN.jy; const L = Math.hypot(i.mx, i.mz); if (L > 1) { i.mx /= L; i.mz /= L; }
    const e=IN.edge;
    const edge=[e.bbPunch || (t && e.a && !e.e),e.bbGrab || (t?e.c:e.alt),e.bbBomb || e.e || (t ? e.b : e.a),e.j,0];
    i.punch = (t && IN.fire) || k.KeyF || k.KeyJ ? 1 : 0; i.grab = !t && IN.alt || k.KeyL ? 1 : 0; i.bomb = (!t && IN.fire) || k.KeyE || k.KeyK ? 1 : 0; i.jump = k.Space || IN.jhold ? 1 : 0; i.run = k.ShiftLeft || k.ShiftRight || IN.outer || IN.run ? 1 : 0;
    let changed = false;
    M.BUTTONS.forEach((b, n) => { if (edge[n]) tapT[n] = .12; tapT[n] -= dt; const on = i[b] || tapT[n] > 0 ? 1 : 0; i[b] = on; if ((edge[n] && !(held[n] && i[b] && !tapT[n])) || (on && !held[n])) { if (!held[n] || edge[n]) { counts[n] = (counts[n] + 1) & 7; changed = true; } } if (on !== held[n]) changed = true; held[n] = on; });
    // a new direction goes out at once too, not with the next regular update
    const a = M.pack(i, counts), now = performance.now() / 1000;
    if (Math.hypot(a[1] - way[0], a[2] - way[1]) > 25 || (way[0] || way[1]) && !(a[1] || a[2])) { changed = true; way = [a[1], a[2]]; }
    if (fore) {
      const n = fore.input(a, now);
      // With each new input number, the match time the others are drawn at, so the server can check your
      // punches and grabs against what you saw (lag compensation in sim.js).
      if (n !== lastN) { lastN = n; shownAt = Number.isFinite(playback) ? Math.round(playback * 1000) : null; }
      a.push(n); if (shownAt !== null) a.push(shownAt);
    }
    return { a, changed };
  }

  // ---------- words ----------
  const NAMES = { red: 'Red', blue: 'Blue', us: 'You', foe: 'Bots' }, title = g => X.GAMES[g.k] ? X.GAMES[g.k].name : 'Bomb Brawl', VERB = { fall: 'knocked out', blast: 'blew up', punch: 'flattened', shatter: 'shattered', curse: 'blew up', hit: 'knocked out' }, ALONE = { fall: 'fell', blast: 'blew up', curse: 'was cursed', shatter: 'shattered', cut: 'took a shortcut', left: 'left' };
  const FOE_NAME = k => (X.FOES[k] ? 'a ' + X.FOES[k].name.toLowerCase() : '');
  const stateOf = s => (live && live.g && live.g.k ? live.g : s.bb && s.bb.g) || {}, val = n => Math.floor((+n || 0) + 1e-6), aim = g => { try { return X.GAMES[g.k].aim({ g, list: g.l }); } catch (e) { return ''; } };
  const chip = (c, str) => `<span class="bb-s" style="background:${text(c)}">${str}</span>`, esc = s => String(s).replace(/[&<>"]/g, q => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[q]);
  Object.assign(M, {
    frame, camera, control, close, stateOf, title,
    rest() { held.fill(0); tapT.fill(0); way = [0, 0]; const a = M.pack(X.blank(), counts); if (fore) a.push(fore.input(a, performance.now() / 1000)); return a; },
    // what to say as a round begins
    intro(s) { const g = s.bb && s.bb.g || stateOf(s); return [g.k ? title(g) : 'Bomb Brawl', g.k ? aim(g) : '']; },
    // Events from the host. Returns true when handled here.
    event(e, c) {
      const k = e[1], me = c.s.pl[c.id];
      if (k === 'k') {
        const [, , vic, by, , , , how, kind] = e, who = by && c.s.pl[by] ? c.name(by) : FOE_NAME(kind);
        c.feed(who ? (who === FOE_NAME(kind) && !c.s.pl[by] ? who[0].toUpperCase() + who.slice(1) : who) + ' ' + (VERB[how] || 'knocked out') + ' ' + c.name(vic) : c.name(vic) + ' ' + (ALONE[how] || 'is out'));
        if (vic === c.id) { if(how!=='fall') SND.play('bb_ko', .35); if (me && me.al !== 1) c.say('You’re out', 'You can watch the rest', 2200); } else if (by === c.id) c.mark(true); return true;
      }
      if (k === 'bn') {
        const [, , what, team, id] = e, side = NAMES[team] || (team && c.s.pl[team] ? c.name(team) : ''), name = id && c.s.pl[id] ? c.name(id) : '', mine = me && (team === me.t || team === c.id), win = () => {
          SND.play('bb_goal',1);
          if(what==='goal'||what==='touchdown'||what==='fieldgoal'){
            SND.play('bb_crowd',.7);SND.play(what==='goal'?'bb_horn':'bb_puck',.6);
          }else if(mine)SND.play('bb_cheer',.65);
        };
        if (what === 'capture') { c.say(side + ' captured the flag', name); win(); } else if (what === 'touch') { c.say(side + ' scored', name + ' touched the flag'); win(); } else if (what === 'goal') { c.say('Goal!', side + (name ? ' · ' + name : '')); win(); } else if (what === 'touchdown') { c.say('Touchdown!', (name || side) + ' · 7 points'); win(); } else if (what === 'fieldgoal') { c.say('Over the line!', (name || side) + ' · 3 points'); win(); }
        else if (what === 'point') { c.feed((name || side) + ' took a flag'); SND.play('bb_point', .8); } else if (what === 'flagHome') c.feed('The ' + side.toLowerCase() + ' flag is home'); else if (what === 'lap') { if (id === c.id) c.say('Lap ' + (val(stateOf(c.s).s && stateOf(c.s).s[me && me.t !== 'f' ? me.t : id]) + 1), '', 1400); SND.play('bb_reward', .8); } else if (what === 'cut') { if(id===c.id)SND.play('bb_cut',.8); if (id === c.id) c.say('Shortcut!', 'You skipped too much of the track', 2000); }
        else if (what === 'wave') { c.say('Wave ' + id, 'Here they come', 2000); SND.play('bb_wave', .8); } else if (what === 'clear') { c.say('Wave ' + id + ' cleared', 'Everyone gets back up', 2200); SND.play('bb_clear', .8); } return true;
      }
      return false;
    },
    // [title, line, did you win] for the end of a round
    result(w, s, id) {
      const g = stateOf(s), k = String(w).slice(2), me = s.pl[id], n = s.pl[k], coop = g.l === 'coop' || Array.isArray(s.bk) && s.bk[1] === 'coop';
      if (coop) { const score = val(g.s && g.s.us), line = ({ last: score + ' points', onslaught: score + ' of ' + g.goal + ' waves', runaround: score + ' of ' + g.goal + ' waves', ninja: score + ' of ' + g.goal + ' knocked out', meteor: score + ' seconds survived' })[g.k] || title(g); return [k === 'us' ? 'You made it!' : 'Overrun', line, k === 'us']; }
      return !k ? ['Draw', title(g), false] : NAMES[k] ? [NAMES[k] + ' wins', title(g), !!me && me.t === k] : [(n ? s.pl[k].nm || 'Player' : 'Nobody') + ' wins', title(g), k === id];
    },
    top(s, id) {
      const g = stateOf(s); if (!g.k) return ''; const S = g.s || {}, me = s.pl[id]; let h = `<span>${title(g)}</span>`; const goal = g.goal && !['elim', 'meteor', 'last'].includes(g.k) ? ' / ' + g.goal : '';
      if (g.k === 'runaround') h += `<span>Wave ${g.w || 0}/${g.goal}</span><span>Gate <b>${g.gate}</b></span>`; else if (g.k === 'onslaught') h += `<span>Wave ${g.w || 0}/${g.goal}</span>`; else if (g.k === 'last') h += `<span>${val(S.us)} points</span>`; else if (g.k === 'ninja') h += `<span>${val(S.us)}/${g.goal} out</span>`; else if (g.k === 'meteor') h += `<span>${Object.values(s.pl).filter(p => p.al === 1).length} left</span>`;
      else if (g.l === 'teams') h += `<span>${chip(V.TEAM.red, val(S.red))}${chip(V.TEAM.blue, val(S.blue))}${goal ? '<small>' + goal.slice(2) + '</small>' : ''}</span>`; else if (g.l === 'coop') h += `<span>${chip(V.TEAM.us, val(S.us))}${chip(V.TEAM.foe, val(S.foe))}<small>${goal.slice(2)}</small></span>`;
      else { const best = Object.keys(S).filter(k => s.pl[k]).sort((a, b) => S[b] - S[a])[0]; h += `<span>You <b>${g.k === 'race' ? 'lap ' + Math.min(g.goal, val(S[id]) + 1) : val(S[id])}</b>${goal}</span>`; if (best && best !== id && S[best] > 0) h += `<span>${esc(s.pl[best].nm || 'Player')} ${val(S[best])}</span>`; }
      if (g.k === 'elim' && me && g.lv && g.lv[id] !== undefined) h += `<span>${g.lv[id]} ${g.lv[id] === 1 ? 'life' : 'lives'}</span>`; if (g.sudden > 0) h += '<span style="color:#ff9d8a">Next point wins</span>'; return h;
    },
    clock(s, rem) { const g = stateOf(s); return s.ph === 'play' && (g.k === 'onslaught' || g.k === 'runaround') ? '' : rem; },
    stats(s, id) {
      const g = stateOf(s), m = live && live.men.get(id), wait = g.r && g.r[id]; if (wait > 0) { const stuck = g.k === 'conquest' && !(g.pt || []).includes(s.pl[id].t); return `<div class="stat">${stuck ? 'Your team holds no flags' : 'Back in <b>' + Math.ceil(wait) + '</b>'}</div>`; } if (!m || m.fl & FL.DEAD) return '';
      const bit = (name, t, c) => `<div class="stat" style="color:${text(c)}">${name}${t > 0 ? ' <b>' + Math.ceil(t) + '</b>' : ''}</div>`; let h = ''; if (s.pl[id].t === 'red' || s.pl[id].t === 'blue') h += `<div class="stat">${chip(V.TEAM[s.pl[id].t], NAMES[s.pl[id].t] + ' team')}</div>`;
      if (m.curse > 0) h += bit('Cursed! Find a med pack', m.curse, 0xc79bff); if (m.frozen > 0) h += bit('Frozen', m.frozen, 0x9fe2ff); if (m.mines > 0) h += bit('Land mines ×' + m.mines, 0, 0xb9c9a8); if (m.type !== 'normal') h += bit(V.BOX[m.type][0], m.typeT, V.BOX[m.type][1]); if (m.triple > 0) h += bit('Triple bombs', m.triple, 0xf0a53c); if (m.gloves > 0) h += bit('Boxing gloves', m.gloves, 0xff7a68); if (m.shield > 0) h += bit('Shield '+Math.ceil(100*m.shield/X.P.shield)+'%', 0, 0xd5aaff); return h;
    },
    hint(s, id, touch) {
      const m = live && live.men.get(id); if (!m || s.ph !== 'play' || m.fl & FL.DEAD) return ''; if (m.fl & FL.HELD) {
        const punch=touch?'Tap Punch':LM.bindings.key('bomb','KeyF');
        for(const holder of live.men.values())if(holder.hold===id && holder.shield>0)
          return punch+' to damage shield \u00b7 '+Math.ceil(100*holder.shield/X.P.shield)+'%';
        return punch+' to escape';
      }
      const bomb = m.hold && live.bombs.get(m.hold), t = m.hold && live.things.get(m.hold);
      if (bomb) return bomb.type === 'mine' ? (touch ? 'Tap Bomb to set the mine' : 'E · Set the mine') : (touch ? 'Tap Bomb to throw' : 'E · Throw') + (isFinite(bomb.fuse) && bomb.type !== 'impact' ? ' · ' + Math.max(0, bomb.fuse).toFixed(1) : ''); if (t) return (touch ? 'Tap Grab' : LM.bindings.key('bomb','Mouse2')) + ' to throw the ' + t.kind; if (m.hold) return (touch ? 'Tap Grab' : LM.bindings.key('bomb','Mouse2')) + ' to throw them'; return '';
    },
    waiting: (s, id) => { const g = stateOf(s); return !!(g.r && g.r[id] > 0); },
    foeName: id => foeNames.get(id) || '',
    debug: () => ({ key, root, stage, shown, live, view, men, bombs, things, boxes, snaps: snaps.length, delay, fit, pops, marks, jolt }),
  });
})();
