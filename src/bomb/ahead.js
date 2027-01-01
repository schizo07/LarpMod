// Bomb Brawl: your own runner, ahead of the host (see src/ahead.js). Running, jumping, turning and the punch swing are
// predicted along with local item handling. Hits, player grabs, explosions,
// scoring and knockouts remain authoritative on the host.
(function (root) {
  'use strict';
  const LM = root.LM, X = LM.Bomb;
  const KEPT = ['mv', 'gas', 'spd', 'dx', 'dz', 'pa', 'pad', 'pl', 'pld', 'avs', 'dizzy', 'punchCd', 'jumpT', 'ice', 'air', 'grabCd', 'tookT'];   // not in the snapshot
  const EXACT = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw'];
  const SOUNDS = new Set(['jump', 'land', 'swing']);

  class Runner {
    constructor(map, id) {
      const sim = this.sim = new X.Sim(X.ARENAS[map]);
      this.id = id; this.f = null; this.others = []; this.news = []; this.live = false; this.glide = new LM.Glide();
      sim.boxesOn=false;
      this.echoes=[];
      sim.explode = b => { b.gone=true; };
      // A fist meeting a fighter as this page draws them is shown and heard at once (see sees()). The guess at
      // what it took only sizes the flash; the host's punch still decides the damage.
      sim.hurt = (g, dmg) => g.ghost ? Math.max(0, Math.min(dmg, g.hp)) : 0; sim.kill = () => { };
      sim.emit = (k, x, y, z, v) => { if (this.live && (SOUNDS.has(k) || k==="throw" || k==="power" || k==="grab" || k==="punch" && X.punchHit(v))) this.news.push([k, x, y, z, v === undefined ? 1 : v]); };
      this.ghosts = [];
      this.handled=new Set();
      this.line = new LM.Ahead(X.DT);
      const me = this;
      this.o = {
        get ready() { return !!me.f; },
        step: i => this.step(i),
        save: () => { const s = {}; for (const k of KEPT) s[k] = this.f[k]; for (const k of EXACT) s[k] = this.f[k]; return s; },
        load: p => this.load(p),
      };
    }
    // a: the packed input without its number
    input(a, now) {
      const i = { mx: a[1] / 100, mz: a[2] / 100, aim: X.readAim(a[0]) };
      X.BUTTONS.forEach((k, b) => { i[k] = a[0] >> b & 1; });
      return this.line.send(a.join(), i, now);
    }
    step(i) {
      const f = this.f;
      const sim=this.sim;
      sim.t+=X.DT;
      f.in=i;
      // A carried player has no local body. Wait for the host to release them.
      if(f.hold?.in) f.was.bomb=f.was.grab=f.was.punch=1;
      const held=f.hold;
      // Other fighters take part only in your punch, never in grabs (they are marked safe) or anything else.
      if (this.ghosts.length) sim.men = [f, ...this.ghosts];
      try { sim.stepMan(f); } finally { sim.men = [f]; }
      if(held && !held.in && !held.held)this.handled.add(held.id);
      if(f.hold && !f.hold.in)this.handled.add(f.hold.id);
      f.was = Object.assign({}, i);
      sim.carry();
      sim.stepBombs();
      sim.stepThings();
      if(sim.boxes.length)sim.stepBoxes();
      for (const g of this.others) {
        const dx = g.x - f.x, dz = g.z - f.z, d = Math.hypot(dx, dz), r = .31 * (f.size + g.size);
        if (d >= r || d < 1e-4 || Math.abs(g.y - f.y) > 1.3) continue;
        const nx = dx / d, nz = dz / d, v = (g.vx - f.vx) * nx + (g.vz - f.vz) * nz;
        f.x -= nx * (r - d) * .5; f.z -= nz * (r - d) * .5;
        if (v < 0) { f.vx += nx * v * .5; f.vz += nz * v * .5; }
      }
    }
    load(p) {
      const { sim, s, a } = this;
      // Temporary IDs are negative so simultaneous host spawns cannot collide.
      const busy=new Set(s.f.filter(q=>q[0]!==this.id && q[15]).map(q=>q[15]));
      sim.mod=s.g?.mod||0;
      sim.restore({t:s.t,q:[0,[],-1000],f:[a],b:s.b,o:s.o,p:s.p||[]});
      this.handled.clear();
      for(const [i,b] of sim.bombs.entries()){
        if(busy.has(b.id) || b.on || typeof s.b[i][11]==='string')b.held={id:null};
        else if(b.by===this.id)this.handled.add(b.id);
      }
      for(const o of sim.things){
        if(busy.has(o.id))o.held={id:null};
        X.GAMES?.[s.g?.k]?.thing?.(null,o);
        if(o.last===this.id && !o.held && !o.fixed){
          o.thrown=this.id;o.thrownT=sim.t;
          this.handled.add(o.id);
        }
      }
      const f = this.f = sim.men[0], old = p && p.s;
      f.curse = 0; f.hp = 100;
      if (old) {
        for (const k of KEPT) f[k] = old[k];
        // The wire is rounded. Where both agree, go on with the finer numbers.
        if (Math.hypot(old.x - f.x, old.y - f.y, old.z - f.z) < .03 && Math.hypot(old.vx - f.vx, old.vy - f.vy, old.vz - f.vz) < .2) for (const k of EXACT) f[k] = old[k];
      }
      if (f.punchT > 0) f.hits = new Set();
      f.was = Object.assign(X.blank(), p && p.i);
      f.throwT=a[14]/100;
      if(a[15] && !f.hold)f.hold={in:{},id:a[15]};
      else if(f.hold)this.handled.add(f.hold.id);
    }
    // s: a snapshot from the host. men: the same, decoded
    snapshot(s, men) {
      const a = s.f.find(q => q[0] === this.id), m = men.get(this.id), was = this.f && { x: this.f.x, y: this.f.y, z: this.f.z };
      if (!a || !m || m.fl & (32 | 64) || m.rag || m.frozen > 0) { this.f = null; return; }
      this.s = s; this.a = a;
      this.others = [...men.values()].filter(g => g.id !== this.id && !(g.fl & (32 | 64)) && !g.rag).map(g => ({ x: g.x, y: g.y, z: g.z, vx: g.vx, vz: g.vz, size: X.FOES && X.FOES[g.kind] && X.FOES[g.kind].size || 1 }));
      this.live = false;
      if (!this.line.rewind(s.a && s.a[this.id], this.o)) this.f = null;
      else if (was) this.glide.add(was, this.f);
    }
    // men: the frame this page draws. Fighters that a punch could plainly hurt stand in for your fist to meet,
    // where you see them. Shields, spawn protection, teammates, held and knocked-out fighters wait for the host.
    sees(men) {
      const me = men.get(this.id), team = me && me.team;
      this.ghosts = [];
      for (const g of men.values()) {
        if (g.id === this.id || g.fl & (32 | 64) || g.shield > 0 || g.safe > 0 || g.frozen > 0 || (team && g.team === team) || !(g.hp > 0)) continue;
        const rag = g.rag ? Array.from({ length: g.rag.length / 3 | 0 }, (_, i) => ({ x: g.rag[i * 3], y: g.rag[i * 3 + 1], z: g.rag[i * 3 + 2] })) : null;
        this.ghosts.push({ ghost: true, id: g.id, x: g.x, y: g.y, z: g.z, rag, hp: g.hp, alive: true, safe: 1, held: null, in: {}, team: g.team, size: X.FOES && X.FOES[g.kind] && X.FOES[g.kind].size || 1 });
      }
    }
    // Suppress only confirmed copies of locally played cues. Player grabs and
    // contested pickups that the client didn't predict still need their sounds.
    echo(k,v,now,predicted){
      this.echoes=this.echoes.filter(q=>now-q.at<.75);
      if(predicted){
        this.echoes.push({k,v,at:now});
        return false;
      }
      const i=this.echoes.findIndex(q=>q.k===k && q.v===v);
      if(i<0)return false;
      this.echoes.splice(i,1);
      return true;
    }
    // The runner as of now, or null when the host's word is all there is
    now(now) {
      this.live = true; this.line.advance(now, this.o); this.live = false;
      const f = this.f, d = this.line.acc;
      if (!f) return null;
      return { hold:f.hold?.id||0, thr:f.throwT, shield:f.shield, triple:f.triple, gloves:f.gloves, type:f.type, mines:f.mines, x: f.x + f.vx * d, y: f.y + (f.og ? 0 : f.vy * d), z: f.z + f.vz * d, yaw: f.yaw, vx: f.vx, vy: f.vy, vz: f.vz, og: f.og, running: f.running, punch: Math.max(0, f.punchT) };
    }
  }
  X.Runner = Runner; X.AHEAD_SOUNDS = SOUNDS;
})(typeof window !== 'undefined' ? window : globalThis);
