// Bomb Brawl games. A Match owns one simulation and one of the fifteen games.
// Public state is `m.g`, plain JSON that travels to every page and is enough for a new host to continue from:
//   k game, l playlist, t seconds left, s scores by team or player, goal, r respawn seconds, lv lives, plus each game's own keys.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {}, X = LM.Bomb, DT = X.DT;
  X.MODS=['Classic','High jumps','Rubber bombs','Heavy punches'];
  const LISTS = X.LISTS = [['coop', 'Co-op'], ['teams', 'Teams'], ['ffa', 'Free-for-all']];
  const VS = ['teams', 'ffa'], len = (m, v) => Math.max(1, Math.round(v * [.6, 1, 1.6][m.len]));
  const flat = (a, b) => Math.hypot(a.x - b[0], a.z - b[1]), feet = f => f.rag ? f.rag[1].y - .5 : f.y;
  const on = (f, p, r) => f.alive && flat(f, p) < r && Math.abs(feet(f) - (p[2] || 0)) < 1.3;
  const live = m => m.sim.men.filter(f => f.alive);
  const other = t => t === 'red' ? 'blue' : 'red';
  const teamsLeft = m => new Set(live(m).filter(f => m.g.lv[f.id] === undefined || m.g.lv[f.id] > 0 || true).map(f => f.team || f.id));

  // What co-op throws at you. cost is how much of a wave each one uses up.
  const FOES = X.FOES = {
    brawler: { name: 'Brawler', hp: 45, speed: .74, power: .55, cost: 1, cl: 8 },
    charger: { name: 'Charger', hp: 40, speed: 1.05, power: .7, cost: 2, cl: 0 },
    bomber: { name: 'Bomber', hp: 50, speed: .68, power: .5, cost: 2, cl: 7, type: 'normal' },
    sticky: { name: 'Gluer', hp: 50, speed: .72, power: .5, cost: 3, cl: 3, type: 'sticky' },
    trigger: { name: 'Popper', hp: 50, speed: .78, power: .5, cost: 3, cl: 5, type: 'impact' },
    shield: { name: 'Shielded bomber', hp: 60, speed: .7, power: .55, cost: 4, cl: 4, type: 'normal', shield: 1 },
    fuse: { name: 'Walking fuse', hp: 40, speed: .95, power: .4, cost: 3, cl: 1, fuse: 1 },
    brute: { name: 'Brute', hp: 180, speed: .58, power: 1.05, cost: 6, cl: 9, size: 1.3 },
  };
  const WAVE = [['brawler'], ['brawler', 'bomber'], ['charger', 'bomber'], ['charger', 'sticky', 'brawler'], ['shield', 'trigger', 'charger'], ['fuse', 'charger', 'sticky'], ['brute', 'trigger', 'bomber'], ['shield', 'brute', 'fuse', 'charger']];
  const wave = (n, size) => { const kinds = WAVE[Math.min(WAVE.length, n) - 1], list = []; let left = 2 + n * 1.6 + size * 1.7, i = 0; while (left > 0 && list.length < 26) { const k = kinds[i++ % kinds.length]; list.push(k); left -= FOES[k].cost; } return list; };

  // ---------- the games ----------
  // lists: playlists it belongs to. respawn: seconds, or 0 for one life. Every hook gets the match first.
  const GAMES = X.GAMES = {
    dm: {
      name: 'Deathmatch', lists: VS, respawn: 3, time: 180, aim: m => `First to ${m.g.goal} knockouts`,
      init(m) { m.g.goal = len(m, m.list === 'ffa' ? 5 : Math.max(5, m.players.length * 2.5)); },
      kill(m, f, by) { if (by && by !== f) { if (!f.team || by.team !== f.team) m.score(by, 1); } else m.score(f, -1); },
    },
    elim: {
      name: 'Elimination', lists: VS, respawn: 3, time: 240, aim: () => 'Last one standing wins',
      init(m) { const n = [1, 3, 5][m.len]; for (const p of m.players) m.g.lv[p.id] = n; m.g.goal = 0; },
      kill(m, f) { m.g.lv[f.id] = Math.max(0, m.g.lv[f.id] - 1); },
      step(m) {
        const left = {}; for (const p of m.players) if (m.g.lv[p.id] > 0) left[p.team || p.id] = (left[p.team || p.id] || 0) + m.g.lv[p.id];
        m.g.s = left; const ids = Object.keys(left); if (ids.length < 2) m.end(ids[0] || '');
      },
    },
    ctf: {
      name: 'Capture the Flag', lists: ['teams'], respawn: 4, time: 300, aim: m => `Bring their flag home ${m.g.goal} times`,
      init(m) { m.g.goal = len(m, 3); for (const t of ['red', 'blue']) { const p = m.arena.flags[t][0]; m.sim.addThing('flag', p[0], p[1], p[2], { team: t }); } },
      step(m) {
        for (const o of m.sim.things) {
          const home = Math.hypot(o.x - o.home[0], o.z - o.home[1]) < .7 && !o.held;
          if (!o.held && !home) {
            const mate = live(m).find(f => f.team === o.team && !f.rag && on(f, [o.x, o.z, o.y - .4], .8));
            if (mate || o.idle > 15) { m.sim.sendHome(o); m.say('flagHome', o.team); }
          }
          if (o.held && o.held.team !== o.team) {
            const mine = m.sim.things.find(q => q.team === o.held.team), p = m.arena.flags[o.held.team][0];
            if (on(o.held, p, 1.3) && !mine.held && Math.hypot(mine.x - mine.home[0], mine.z - mine.home[1]) < .7) { const f = o.held; m.sim.sendHome(o); m.score(f, 1); m.say('capture', f.team, f.id); }
          }
        }
      },
      lost(m, o) { m.sim.sendHome(o); m.say('flagHome', o.team); },
      // you don't carry your own flag about
      thing: (m, o) => { o.lock = f => f.team === o.team; },
      think(m, f) {
        const own = m.sim.things.find(o => o.team === f.team), their = m.sim.things.find(o => o.team !== f.team);
        if (f.hold === their) return { at: m.arena.flags[f.team][0], rush: 1 };
        if (own.held) return { at: [own.x, own.z, own.y - 1.7], rush: 1, foe: own.held };
        if (Math.hypot(own.x - own.home[0], own.z - own.home[1]) > .7) return { at: [own.x, own.z, own.y - .4], rush: 1 };
        return m.slot(f) % 3 === 2 ? { at: m.arena.flags[f.team][0], near: 3 } : { at: [their.x, their.z, their.y - .4], take: their, rush: 1 };
      },
    },
    assault: {
      name: 'Assault', lists: ['teams'], respawn: 3, time: 240, aim: m => `Touch their flag ${m.g.goal} times`,
      init(m) { m.g.goal = len(m, 3); for (const t of ['red', 'blue']) { const p = m.arena.flags[t][0]; m.sim.addThing('flag', p[0], p[1], p[2], { team: t, fixed: true, lock: () => true }); } },
      step(m) {
        for (const f of live(m)) if (!f.rag && !f.held && on(f, m.arena.flags[other(f.team)][0], .85)) {
          m.score(f, 1); m.say('touch', f.team, f.id);
          m.g.r = {}; for (const q of m.sim.men) m.sim.spawn(q, m.spot(q, true), 1); m.sim.bombs = m.sim.bombs.filter(b => b.type === 'tnt'); return;
        }
      },
      thing: (m, o) => { o.lock = () => true; },
      think: (m, f) => m.slot(f) % 3 === 2 ? { at: m.arena.flags[f.team][0], near: 3 } : { at: m.arena.flags[other(f.team)][0], rush: 1 },
    },
    conquest: {
      name: 'Conquest', lists: ['teams'], respawn: 3, time: 240, aim: () => 'Own every flag',
      init(m) { const P = m.arena.points; m.g.pt = P.map((p, i) => i === 0 ? 'red' : i === P.length - 1 ? 'blue' : ''); m.g.last = { red: 0, blue: P.length - 1 }; P.forEach((p, i) => m.sim.addThing('flag', p[0], p[1], p[2], { team: m.g.pt[i], fixed: true, lock: () => true })); m.g.goal = P.length; },
      step(m) {
        m.arena.points.forEach((p, i) => {
          for (const f of live(m)) if (!f.rag && f.team !== m.g.pt[i] && on(f, p, .85)) { m.g.pt[i] = f.team; m.g.last[f.team] = i; m.sim.things[i].team = f.team; m.say('point', f.team, f.id); break; }
        });
        for (const t of ['red', 'blue']) {
          m.g.s[t] = m.g.pt.filter(q => q === t).length;
          if (m.g.pt[m.g.last[t]] !== t) m.g.last[t] = m.g.pt.lastIndexOf(t);
          if (m.g.s[t] === m.g.goal || (m.g.s[other(t)] === 0 && !live(m).some(f => f.team === other(t)))) return m.end(t);
        }
      },
      // no flags, no way back
      canRespawn: (m, f) => m.g.pt.includes(f.team),
      at(m, f) { const p = m.arena.points[m.g.last[f.team]]; return p && [p[0] + (p[0] > 0 ? -1 : 1), p[1], p[2]]; },
      thing: (m, o) => { o.lock = () => true; },
      think(m, f) { let best = null, d = 99; m.arena.points.forEach((p, i) => { const e = flat(f, p) + ((i + m.slot(f)) % 3) * 2; if (m.g.pt[i] !== f.team && e < d) { d = e; best = p; } }); return best && { at: best, rush: 1 }; },
    },
    koth: {
      name: 'King of the Hill', lists: VS, respawn: 3, time: 180, aim: m => `Hold the ring for ${m.g.goal} seconds`,
      init(m) { m.g.goal = len(m, 25); m.g.own = ''; },
      step(m) {
        const h = m.arena.hill, keys = new Set(live(m).filter(f => on(f, h, h[3]) && !f.held).map(f => f.team || f.id));
        m.g.own = keys.size === 1 ? [...keys][0] : keys.size ? '!' : ''; if (keys.size === 1) m.add(m.g.own, DT);
      },
      think: (m) => ({ at: m.arena.hill, near: 1.1 }),
    },
    keep: {
      name: 'Keep Away', lists: VS, respawn: 3, time: 180, aim: m => `Carry the flag for ${m.g.goal} seconds`,
      init(m) { m.g.goal = len(m, 25); const p = m.arena.hill || [0, 5, 0]; m.sim.addThing('flag', p[0], p[1], p[2]); m.g.own = ''; },
      step(m) { const o = m.sim.things[0]; m.g.own = o.held ? o.held.team || o.held.id : ''; if (o.held) m.add(m.g.own, DT); else if (o.idle > 12) m.sim.sendHome(o); },
      think(m, f) {
        const o = m.sim.things[0]; if (o.held === f) return { run: 1 };
        if (o.held && !m.sim.foe(f, o.held)) return null;
        return { at: [o.x, o.z, o.held ? feet(o.held) : o.y - .4], take: o.held ? null : o, foe: o.held, rush: 1 };
      },
    },
    hockey: {
      name: 'Hockey', lists: ['teams'], respawn: 2.5, time: 180, aim: m => `First to ${m.g.goal} goals`, tie: 1,
      init(m) { m.g.goal = len(m, 3); m.sim.addThing('puck', 0, 0, 0); m.g.pause = 0; },
      step(m) {
        const o = m.sim.things[0]; if (m.g.pause > 0) { if ((m.g.pause -= DT) <= 0) { m.g.pause = 0; m.sim.sendHome(o); } return; }
        for (const [x1, x2, z1, z2, t] of m.arena.goals) if (o.x > x1 && o.x < x2 && o.z > z1 && o.z < z2 && o.y < 1.3) { const f = m.sim.man(o.last); m.add(other(t), 1); if (o.held) m.sim.letGo(o.held); m.g.pause = 2; m.say('goal', other(t), f && f.team === other(t) ? f.id : ''); return; }
      },
      think(m, f) { return ballPlan(m, f, m.arena.goals.find(g => g[4] !== f.team), 8.6); },
    },
    football: {
      name: 'Football', lists: ['teams', 'coop'], respawn: 3, time: 210, tie: 1, aim: m => `First to ${m.g.goal} · carry 7, throw 3`,
      init(m) { m.g.goal = len(m, 21); m.sim.addThing('ball', 0, 0, 0); m.g.pause = 0; if (m.list === 'coop') { m.g.names = { us: 'You', foe: 'Bots' }; for (let i = 0; i < Math.min(6, 2 + m.size()); i++) m.g.q.push(['charger', 'brawler', 'bomber'][i % 3]); } },
      step(m) {
        if (m.list === 'coop') m.pump(6);
        const o=m.sim.things[0];
        if(m.g.pause>0){
          m.g.pause-=DT;
          if(m.g.pause>0)return;
          m.g.pause=0;
          // Release carriers before resetting their passengers. Revive anyone
          // on the respawn clock and preserve each co-op opponent's class.
          const slots={red:0,blue:0};
          for(const f of m.sim.men)m.sim.letGo(f);
          for(const f of m.sim.men){
            if(f.gone || (f.kind && !f.alive))continue;
            const side=m.side(f.team), home=m.arena.teams[side];
            const n=slots[side]++, p=home[n%home.length];
            const x=p[0]-Math.sign(p[0])*1.35*Math.floor(n/home.length);
            delete m.g.r[f.id];
            m.sim.spawn(f,[x,p[1],p[2],Math.sign(x)*Math.PI/2],1);
            if(f.kind){
              f.hp=FOES[f.kind].hp;
              if(FOES[f.kind].shield)f.shield=X.P.shield;
            }
            m.sim.emit('spawn',f.x,f.y+.8,f.z,1,f.id);
          }
          m.sim.bombs=m.sim.bombs.filter(b=>b.type==='tnt');
          m.sim.sendHome(o);
          return;
        }
        const f = o.held || m.sim.man(o.last); if (!f) return;
        const goalFor = m.side(f.team) === 'red' ? 'blue' : 'red', e = m.arena.ends.find(q => q[2] === goalFor);
        if (o.x > e[0] && o.x < e[1] && o.y < 3) { const n = o.held ? 7 : 3; m.add(f.team, n); if (o.held) m.sim.letGo(o.held); m.g.pause = 2; o.last = ''; m.say(n === 7 ? 'touchdown' : 'fieldgoal', f.team, f.id); }
      },
      think(m, f) { const o = m.sim.things[0], e = m.arena.ends.find(q => q[2] !== m.side(f.team)); if (o.held === f) return { at: [e[0] + 1.2 + (e[0] > 0 ? .3 : 0), clamp(f.z, -3.5, 3.5), 0], rush: 1 }; if (o.held && !m.sim.foe(f, o.held)) return null; return { at: [o.x, o.z, o.held ? 0 : o.y - .4], take: o.held ? null : o, foe: o.held, rush: 1 }; },
    },
    race: {
      name: 'Race', lists: VS, respawn: 1.5, time: 240, noTime: 1, aim: m => `${m.g.goal} laps · don’t cut the track`,
      init(m) { m.g.goal = len(m, 3); m.g.cp = {}; for (const p of m.players) m.g.cp[p.id] = 0; m.g.drop = 6; },
      step(m) {
        const L = m.arena.laps, n = L.length;
        for (const f of live(m)) {
          const at = m.g.cp[f.id]; if (at === undefined || f.held) continue;
          for (let k = 1; k < n - 1; k++) {
            if (!on(f, L[(at + k - 1) % n], m.arena.lapR)) continue;
            // the next gate counts, one missed gate is forgiven, two or more is a shortcut (backwards is ignored)
            if (k <= 2) { m.g.cp[f.id] = at + k; const lap = Math.floor(m.g.cp[f.id] / n); m.g.s[f.team || f.id] = Math.max(m.g.s[f.team || f.id] || 0, lap); if (Math.floor(at / n) < lap && !f.ai) m.say('lap', f.team, f.id); if (lap >= m.g.goal) { m.g.winner = f.id; return m.end(f.team || f.id); } } else if (k <= n / 2) { m.say('cut', f.team, f.id); m.sim.kill(f, 'cut', ''); }
            break;
          }
        }
        if ((m.g.drop -= DT) <= 0) {
          m.g.drop = 3 + m.sim.rand() * 3; const p = L[Math.floor(m.sim.rand() * n)], r = () => (m.sim.rand() - .5) * 2.2;
          if (m.sim.rand() < .4 && m.sim.bombs.filter(b => b.type === 'mine').length < 5) m.sim.addBomb('mine', p[0] + r(), (p[2] || 0) + 1.5, p[1] + r(), { armed: 1.2 }); else for (let i = 0; i < 2; i++) m.sim.addBomb('normal', p[0] + r(), (p[2] || 0) + 5 + i, p[1] + r(), { fuse: 2.4 });
        }
      },
      order: (m, id) => (m.g.cp[id] || 0),
      at(m, f) { const c = m.g.cp[f.id] || 0; if (!c) return null; const L = m.arena.laps, p = L[(c - 1) % L.length], q = L[c % L.length]; return [p[0], p[1], p[2], Math.atan2(p[0] - q[0], p[1] - q[1])]; },
      think(m, f) { const L = m.arena.laps, p = L[(m.g.cp[f.id] || 0) % L.length]; return { at: [p[0] + ((m.slot(f) % 3) - 1) * .5, p[1] + ((m.slot(f) % 2) - .5) * .6, p[2]], rush: 1, race: 1 }; },
    },
    meteor: {
      name: 'Meteor Shower', lists: ['ffa', 'teams', 'coop'], respawn: 0, time: 90, aim: m => m.list === 'coop' ? 'Survive until the sky clears' : 'Last one standing wins',
      init(m) { m.g.drop = 1.5; m.g.goal = 0; m.sim.boxesOn = false; if (m.list === 'coop') m.g.t = len(m, 60); },
      step(m) {
        const age = m.age; if ((m.g.drop -= DT) <= 0) {
          m.g.drop = Math.max(.16, 1.1 - age * .014) * (.6 + m.sim.rand() * .8); const v = m.arena.view, R = m.sim.rand, men = live(m), aim = men.length && R() < .4 ? men[Math.floor(R() * men.length)] : null;
          const x = aim ? aim.x + (R() - .5) * 3 : v[0] + 1 + R() * (v[1] - v[0] - 2), z = aim ? aim.z + (R() - .5) * 3 : v[4] + 1 + R() * (v[5] - v[4] - 2);
          m.sim.addBomb(R() < .18 ? 'impact' : R() < .1 ? 'ice' : 'normal', x, 9 + R() * 2, z, { fuse: 1.7 + R() * 1.1, vx: (R() - .5) * 3, vz: (R() - .5) * 3 });
        }
        if (m.list === 'coop') { m.g.s.us = Math.floor(age); if (!live(m).length) m.end(''); } else { const n = teamsLeft(m); if (n.size < 2) m.end([...n][0] || ''); }
      },
      timeUp: m => m.end(m.list === 'coop' ? 'us' : ''),
      think: () => ({ dodge: 1 }),
    },
    onslaught: {
      name: 'Onslaught', lists: ['coop'], respawn: 0, time: 600, aim: m => `Clear ${m.g.goal} waves`,
      init(m) { m.g.goal = [3, 5, 8][m.len]; m.g.w = 0; m.g.rest = 2; },
      step(m) { if (m.waves()) m.end('us'); },
    },
    runaround: {
      name: 'Runaround', lists: ['coop'], respawn: 4, time: 600, aim: () => 'Don’t let them reach the gate',
      init(m) { m.g.goal = [3, 5, 8][m.len]; m.g.w = 0; m.g.rest = 2; m.g.gate = 12; },
      step(m) {
        if (m.waves()) return m.end('us');
        const e = m.arena.path[m.arena.path.length - 1];
        for (const f of m.foes()) if (f.alive && !f.held && on(f, e, 1.1)) { m.g.gate -= FOES[f.kind].cost; m.say('leak', '', f.id); m.sim.emit('leak', f.x, f.y + .8, f.z); m.sim.remove(f.id); if (m.g.gate <= 0) { m.g.gate = 0; return m.end(''); } }
      },
      foe(m, f) { const p = m.arena.path; f.leg = f.leg || 1; if (on(f, p[f.leg], .9) && f.leg < p.length - 1) f.leg++; return { at: p[f.leg], rush: 1, path: 1 }; },
      think: (m, f) => { const p = m.arena.path, foes = m.foes().filter(q => q.alive); let far = null, d = -1; for (const q of foes) { const v = (q.leg || 1) * 30 - flat(q, p[q.leg || 1]); if (v > d) { d = v; far = q; } } return far ? { at: [far.x, far.z, feet(far)], foe: far, rush: 1 } : { at: p[4], near: 3 }; },
    },
    ninja: {
      name: 'Ninja Fight', lists: ['coop'], respawn: 0, time: 150, aim: m => `Knock out all ${m.g.goal} chargers`,
      init(m) { m.g.goal = 5 + len(m, 2) + m.size() * 2; for (let i = 0; i < m.g.goal; i++) m.g.q.push('charger'); m.g.s.us = 0; },
      step(m) { m.pump(1 + Math.ceil(m.size() * .7)); m.g.s.us = m.g.goal - m.g.q.length - m.foes().filter(f => f.alive).length; if (!m.g.q.length && !m.foes().some(f => f.alive)) return m.end('us'); m.wiped(); },
      timeUp: m => m.end(''),
    },
    last: {
      name: 'The Last Stand', lists: ['coop'], respawn: 0, time: 0, noTime: 1, aim: () => 'Hold out as long as you can',
      init(m) { m.g.next = 2; m.g.s.us = 0; },
      step(m) {
        m.g.t = m.age; if ((m.g.next -= DT) <= 0) { m.g.next = Math.max(1.4, 5 - m.age / 45) / Math.sqrt(m.size()); const kinds = Object.keys(FOES), n = Math.min(kinds.length, 2 + Math.floor(m.age / 22)); m.g.q.push(kinds[Math.floor(m.sim.rand() * n)]); } m.pump(9);
        if (!live(m).some(f => f.team === 'us')) { m.g.result = m.g.s.us; m.end(m.g.s.us >= [15, 30, 60][m.len] ? 'us' : ''); }
      },
      kill(m, f) { if (f.team === 'foe') m.add('us', FOES[f.kind].cost); },
    },
    parcel: {
      name:'Parcel Panic', lists:['teams'], respawn:2, time:150,
      aim:m=>'Carry to the enemy pad \u00b7 pass for extra time \u00b7 first to '+m.g.goal,
      init(m){
        m.g.goal=len(m,3);
        m.sim.addThing('parcel',0,0,.9);
        this.resetParcel(m);
      },
      resetParcel(m){
        m.sim.sendHome(m.sim.things[0]);
        Object.assign(m.g,{fuse:0,carrier:'',owner:'',passes:0});
      },
      lost(m){this.resetParcel(m);},
      step(m){
        const g=m.g,o=m.sim.things[0],f=o.held;
        if(f){
          if(!g.fuse)g.fuse=8;
          if(g.carrier && g.carrier!==f.id && g.owner===f.team && g.passes<3){
            g.fuse=Math.min(10,g.fuse+2);g.passes++;
            m.say('handoff',f.team,f.id);
          }
          g.carrier=f.id;g.owner=f.team;
          if(on(f,m.arena.flags[other(f.team)][0],1.25)){
            m.score(f,1);m.say('delivery',f.team,f.id);this.resetParcel(m);return;
          }
        }
        if(g.fuse>0 && (g.fuse-=DT)<=0){
          const {x,y,z}=o;
          this.resetParcel(m);
          m.sim.blast(x,y,z,'normal','');
        }
      },
      think(m,f){
        const o=m.sim.things[0];
        if(o.held===f)return {at:m.arena.flags[other(f.team)][0],rush:1};
        return {at:[o.x,o.z,o.y-.4],take:o.held?null:o,foe:o.held?.team!==f.team?o.held:null};
      }
    },
    practice: {
      name:'Stunt Practice',lists:['coop'],respawn:1,time:120,
      aim:()=> 'Try a running punch, a bomb and a body throw on the targets',
      init(m){m.g.goal=0;m.g.drills=0;this.targets(m);},
      targets(m){
        for(const [i,p] of [[-4,4.5,0],[4,4.5,0],[0,0,.9]].entries()){
          const id='dummy'+i;
          if(m.sim.man(id))continue;
          const f=m.sim.add(id,{team:'foe',cl:8});
          m.sim.spawn(f,p,0);
        }
      },
      step(m){this.targets(m);},
      kill(m,f){if(f.team==='foe')m.g.s.us++;},
      timeUp(m){m.end('us');}
    },
  };
  const clamp = X.clamp;
  // One runner plays the puck from behind it, the others mark somebody or wait in front of the net.
  function ballPlan(m, f, goal, gx) {
    const o = m.sim.things[0], tx = goal[4] === 'red' ? -gx : gx, s = m.slot(f) % 3; if (o.held === f) return { at: [tx, 0, 0], rush: 1, shoot: 4 };
    if (s === 2 && Math.abs(o.x - tx) < 9) return { at: [-tx * .72, clamp(o.z, -1.2, 1.2), 0], near: .6 };
    if (s === 1 && m.sim.rand() < .01) return null;
    const dx = tx - o.x, dz = -o.z, L = Math.hypot(dx, dz) || 1, bx = o.x - dx / L * 1.1, bz = o.z - dz / L * 1.1, behind = (f.x - o.x) * dx + (f.z - o.z) * dz < -.35 * L;
    return behind && Math.hypot(f.x - o.x, f.z - o.z) < 1.9 ? { at: [o.x + dx / L, o.z + dz / L, 0], rush: 1, hit: o } : { at: [clamp(bx, -9.6, 9.6), clamp(bz, -4.7, 4.7), 0], rush: 1 };
  }

  // ---------- a match ----------
  X.gamesFor = (list, arena) => Object.keys(GAMES).filter(k => GAMES[k].lists.includes(list) && (!arena || X.ARENAS[arena].games.includes(k)));
  X.arenasFor = (list, game) => Object.keys(X.ARENAS).filter(k => X.gamesFor(list, k).some(g => !game || g === game));

  class Match {
    // players: [{ id, cl, bot }]. o: { list, len 0-2, seed, from: a snapshot to carry on }
    constructor(arena, game, players, o) {
      this.arena = X.ARENAS[arena]; this.game = GAMES[game]; this.key = game; this.list = o.list; this.len = o.len === undefined ? 1 : o.len; this.age = 0; this.news = []; this.result = null; this.brains = new Map();
      this.players = players.map((p, i) => ({ id: p.id, cl: p.cl, bot: !!p.bot, team: p.team || (this.list === 'ffa' ? '' : this.list === 'coop' ? 'us' : i % 2 ? 'blue' : 'red') }));
      this.g = { k: game, l: this.list, len: this.len, t: this.game.time * (this.game.noTime ? 1 : [.7, 1, 1.5][this.len]), s: {}, goal: 0, r: {}, lv: {}, q: [], en: 0, o: [] };
      const S = this.sim = new X.Sim(this.arena, { seed: o.seed }); S.killY = this.arena.killY; if (this.list === 'coop') S.friendly = .15; S.onKill = (f, by, how) => this.killed(f, by, how); S.onLost = t => this.game.lost ? this.game.lost(this, t) : S.sendHome(t);
      // Retain only round records, so reconnects and a new host see the same highlights.
      S.onRecord=(kind,id,value)=>{
        if((this.result && kind!=='hit') || !this.players.some(p=>p.id===id))return;
        const g=this.g;
        if(game==='practice' && !this.sim.man(id)?.ai)g.drills|=({hit:1,blast:2,toss:4})[kind]||0;
        if(kind==='blast')return;
        if(kind==='drop'||kind==='survive'||kind==='own'){
          const totals=g.totals||(g.totals={}),row=totals[id]||(totals[id]={});
          value=row[kind]=(row[kind]||0)+value;
        }
        if(value>(g[kind]?.[1]||0))g[kind]=[id,Math.round(value*10)/10];
      };
      if (o.from) {
        S.setTnt([]); S.tnt = (this.arena.tnt || []).map(p => ({ p, t: 0 })); S.restore(o.from); this.g = JSON.parse(JSON.stringify(o.from.g)); this.age = this.g.age || 0; for (const f of S.men) if (!this.players.some(p => p.id === f.id) && f.team !== 'foe') f.gone = true;
        for (const f of S.men.filter(q => q.gone)) S.remove(f.id);
        if (['meteor'].includes(game)) S.boxesOn = false;
        for (const p of this.players) if (!S.man(p.id)) S.add(p.id, { team: p.team, cl: p.cl, ai: p.bot, alive: false });
      } else {
        if (this.list !== 'ffa') { const [a, b] = this.list === 'coop' ? ['us', 'foe'] : ['red', 'blue']; this.g.s[a] = 0; if (b === 'blue') this.g.s[b] = 0; } else for (const p of this.players) this.g.s[p.id] = 0;
        S.setTnt(this.arena.tnt); for (const p of this.players) S.add(p.id, { team: p.team, cl: p.cl, ai: p.bot, alive: false });
        this.game.init(this);
        this.players.forEach((p, i) => S.spawn(S.man(p.id), this.arena.grid && game === 'race' ? [...this.arena.grid[i % 8], -Math.PI / 2] : this.spot(S.man(p.id), true, i), 0));
      }
      this.g.mod??=X.MODS[o.mod]?o.mod:0;S.mod=this.g.mod;
      if (this.game.thing) for (const o2 of S.things) this.game.thing(this, o2);
    }
    size() { return Math.max(1, this.players.length); }
    slot(f) { const mates = this.sim.men.filter(q => q.ai && q.team === f.team); return mates.indexOf(f); }
    side(team) { return team === 'us' ? 'red' : team === 'foe' ? 'blue' : team; }
    foes() { return this.sim.men.filter(f => f.team === 'foe'); }
    say(k, team, id) {
      if(['delivery','goal','touchdown','fieldgoal','capture','touch'].includes(k))
        this.g.scored=[k,team,id,this.age];
      this.news.push([k, team || '', id || '']); }
    add(key, n) { this.g.s[key] = Math.max(0, (this.g.s[key] || 0) + n); if (this.g.goal && this.g.s[key] >= this.g.goal - 1e-6 && !['race', 'onslaught', 'runaround', 'ninja', 'last', 'conquest', 'elim', 'meteor'].includes(this.key)) this.end(key); }
    score(f, n) { this.add(f.team || f.id, n); }
    end(key) {
      if(!this.result){this.result={key};this.g.finished=this.age;}
    }
    // A start point: your side of the arena in teams, else the one farthest from everybody.
    spot(f, first, i) {
      const at = this.game.at && !first && this.game.at(this, f); if (at) return at;
      const side = this.side(f.team), list = f.kind ? this.arena.foes || this.arena.teams.blue : side && (this.list === 'teams'||this.key==='football') ? this.arena.teams[side] : this.arena.free;
      if (first && i !== undefined) { const mates = this.players.filter(p => p.team === f.team), n = this.list === 'teams' ? mates.findIndex(p => p.id === f.id) : i, p = list[n % list.length]; return n >= list.length ? [p[0] + .8, p[1], p[2]] : p; }
      let best = list[0], score = -1;
      for (const p of list) { let d = 30; for (const q of this.sim.men) if (q !== f && q.alive) d = Math.min(d, flat(q, p) * (this.sim.foe(f, q) ? 1 : 2.5)); d += this.sim.rand() * 2; if (d > score) { score = d; best = p; } }
      return best;
    }
    killed(f, by, how) {
      const k = by && this.sim.man(by);
      this.news.push(['k', f.id, k && k !== f ? by : '', how, Math.round(f.x * 100) / 100, Math.round(f.y * 100) / 100, Math.round(f.z * 100) / 100]);
      if (f.team === 'foe') f.goneAt = this.age + 2.5;
      if (this.result) return;
      if(k && k!==f && f.team && k.team===f.team)this.sim.onRecord?.('own',k.id,1);
      if(k && k!==f && !k.kind && (!f.team || k.team!==f.team))this.g.lastKO=[by,f.id,how,this.age];
      if (f.team !== 'foe' && !this.g.o.includes(f.id) && (!this.game.respawn || this.g.lv[f.id] === 1)) this.g.o.push(f.id);
      if (this.game.kill) this.game.kill(this, f, k);
      if (f.team !== 'foe' && this.game.respawn) this.g.r[f.id] = this.game.respawn;
    }
    addFoe(kind, at) {
      const d = FOES[kind], id = 'e' + ++this.g.en, f = this.sim.add(id, { team: 'foe', kind, ai: true, cl: d.cl, speed: d.speed, power: d.power, size: d.size || 1, base: d.type || 'normal' }); this.sim.spawn(f, at || this.spot(f), .6); f.hp = d.hp; if (d.shield) f.shield = X.P.shield; this.sim.emit('foe', f.x, f.y + .8, f.z, 1, id); return f;
    }
    // Lets waiting enemies in while there is room for them.
    pump(most) { this.gap = (this.gap || 0) - DT; if (this.g.q.length && this.gap <= 0 && this.foes().filter(f => f.alive).length < most) { this.addFoe(this.g.q.shift()); this.gap = .45; } }
    wiped() { if (this.players.every(p => { const f = this.sim.man(p.id); return !f || !f.alive; })) { this.end(''); return true; } return false; }
    // Wave games. True once the last wave is beaten.
    waves() {
      const g = this.g; g.s.us = Math.max(0, g.w - (g.rest > 0 ? 0 : 1));
      if (g.rest > 0) {
        if ((g.rest -= DT) <= 0) { g.rest = 0; g.w++; g.q = wave(g.w, this.size()); this.say('wave', '', String(g.w)); for (const p of this.players) { const f = this.sim.man(p.id); if (f && !f.alive) { delete g.r[p.id]; this.sim.spawn(f, this.spot(f), 1.5); } } }
        return false;
      }
      this.pump(2 + Math.ceil(this.size() * .7));
      if (!g.q.length && !this.foes().some(f => f.alive)) { if (g.w >= g.goal) { g.s.us = g.w; return true; } g.rest = 4; this.say('clear', '', String(g.w)); return false; }
      if (this.key !== 'runaround') this.wiped();
      return false;
    }
    step(inputs) {
      const S = this.sim, g = this.g;
      for (const f of S.men) {
        if (f.ai) { if (!this.brains.has(f.id)) this.brains.set(f.id, new X.Brain(this, f)); f.in = this.brains.get(f.id).think(); } else f.in = (inputs && inputs(f.id)) || X.blank();
        if (f.kind && FOES[f.kind]) { const d = FOES[f.kind]; f.speed = d.speed; f.power = d.power; f.size = d.size || 1; f.base = d.type || 'normal'; }   // also after a change of host
      }
      if(this.result)S.onRecord=null;
      S.step(); this.age += DT; g.age = this.age;
      for (const f of S.men) if (f.kind && !f.alive && !f.goneAt) f.goneAt = this.age + 2.5;   // inherited from another host
      for (const f of S.men.filter(q => q.goneAt && this.age > q.goneAt)) { S.remove(f.id); this.brains.delete(f.id); }
      if (this.result) return;
      for(const f of S.men){
        if(!f.alive || f.held || f.og || !f.rag){f.launch=null;continue;}
        const p=f.rag[1];
        if(!f.launch)f.launch=[p.x,p.z];
        const distance=Math.hypot(p.x-f.launch[0],p.z-f.launch[1]);
        if(distance>1)S.onRecord('flight',f.id,distance);
      }
      for (const id in g.r) {
        const f = S.man(id); if (!f) { delete g.r[id]; continue; }
        if (g.lv[id] === 0) { delete g.r[id]; continue; }
        if (this.game.canRespawn && !this.game.canRespawn(this, f)) continue;
        if ((g.r[id] -= DT) <= 0) { delete g.r[id]; S.spawn(f, this.spot(f), 1.5); S.emit('spawn', f.x, f.y + .8, f.z, 1, id); }
      }
      if (this.game.step) this.game.step(this);
      if (!this.game.noTime && !this.result && (g.t -= DT) <= 0) { g.t = 0; if (this.game.timeUp) this.game.timeUp(this); else this.timeUp(); }
      else if (this.key === 'race' && !this.result && (g.t -= DT) <= 0) { const best = this.standing()[0]; g.winner = best; this.end(this.players.find(p => p.id === best).team || best); }
    }
    // Out of time: the best score wins, and a tie plays on until somebody scores, for half a minute at most.
    timeUp() { const s = Object.entries(this.g.s).sort((a, b) => b[1] - a[1]); if (s.length > 1 && Math.floor(s[0][1]) === Math.floor(s[1][1])) { this.g.sudden = (this.g.sudden || 0) + DT; if (this.g.sudden < 30) return; return this.end(''); } this.end(s.length ? s[0][0] : ''); }
    // Best first. Whoever was knocked out for good earlier stands lower.
    standing() { const out = id => this.g.o.indexOf(id), v = id => id === this.g.winner ? 1e6 : out(id) >= 0 ? out(id) - 100 : this.game.order ? this.game.order(this, id) : this.list === 'ffa' ? this.g.s[id] || 0 : 0; return this.players.map(p => p.id).sort((a, b) => v(b) - v(a)); }
    leave(id) { const f = this.sim.man(id); if (f) { if (f.alive) { this.sim.letGo(f); this.sim.freeFrom(f); } this.sim.remove(id); } this.players = this.players.filter(p => p.id !== id); for (const k of ['r', 'lv']) delete this.g[k][id]; if (this.list === 'ffa') delete this.g.s[id]; }
    pack() { const s = this.sim.pack(), g = JSON.parse(JSON.stringify(this.g, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v)); s.g = g; return s; }
  }
  X.Match = Match; X.wave = wave;
  if (typeof module !== 'undefined' && module.exports) module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
