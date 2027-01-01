// Death by Shuffle: everyone sits at one round table. Mortimer Deuce cranks his music box, something nasty pops out
// and it is somebody's problem. Last one seated wins. Rules, the map, the drawing and the overlay are all in here,
// like snow.js. Loads after modes.js (it registers itself with H.addMode) and before ui.js (which calls LM.shuffle).
//
// A table runs: draft (pick a trinket) → wind (the music box) → pop (what came out, and for whom) → do (the event)
// → show (what happened) → wind ... with another draft after some of the deaths.
// Adding an event: a row in EVENTS, a start in START, its timeout in ENDS, its actions in DO and a bot in BOT.
// Every death goes through kill(), which is where cards and trinkets get to save people.
//
// Published state:  sh  { s stage ('deal' 'draft' 'wind' 'pop' 'do' 'show' 'done'), ns seats, n events so far, sv last serial,
//                         out how many are out, dr drafts so far, cuff [a, b, last event it holds for],
//                         to who Mortimer is slowing down for ('-' nobody: it is a secret), nx the next event, want who Mortimer picks next, hid what only the host may know (the live
//                         chamber, the good wire, the secret shooter, what was given): the server strips these three,
//                         r the last result { i, k, l [[who, outcome, by], ...], x extra },
//                         d the event { i serial, k key, t whose turn, w seconds it started with, hot [ids in danger],
//                           by who sent it, n count, and per event: step, v (victim), pair, votes, open, can, nb, tip,
//                           good, need, got, bal, cue, rx, sec { id: secret } } }
//                   rem   seconds left of the current stage
// Player fields:    t 's' at the table, al 1 seated / 0 out, sq { st seat, h cards, m trinkets, of trinkets offered,
//                         arm [serial, card] a card armed for this event, out place they went out (1 first), ko kills,
//                         ey 1 if they see every hand, sw 1 once Second Wind is spent, hv who this ghost haunts }
// Actions:          ['play', serial, handIndex, cardKey, who]  ['take', offerIndex]  ['haunt', who]
//                   ['aim'|'throw'|'shoot'|'vote', serial, who]  ['duck', serial, clientRem]  ['tip'|'cut', serial, wire]
//                   ['give', serial, handIndex, cardKey]  ['mash', serial, presses]  ['pull'|'skip', serial]
// Events:           ['sw', serial] the box winds   ['se', serial, key, who] it pops   ['ss', serial, step, who, by] a new step
//                   ['sc', by, card, who] a card is played   ['sk', who, 1 if a Dud Round did it] a click   ['so', who, how, by] someone is out
//                   ['sv', who, how, other] someone was saved   ['sr', serial, key] the event is over
//                   ['tk', who, trinket, 1 if just taken] a trinket did something   ['sq'] a draft opens   ['sn', who, why] refused
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, H = LM.H;
  const { ev, end, rand, shuffle, r2 } = H.kit;

  // ---------- numbers to tune ----------
  const S = {
    tableR: 2.55, holeR: .95, seatR: 3.3,        // the ring table and where the chairs stand
    pre: 4, hand: 2, trinkets: 3,
    draft: 10, draftAfter: [2, 4],                // a trinket at the start, and after these many deaths
    wind: [3.6, 2.9, 2.5], stop: 1.8, pop: 1.6,   // the music box: the first time, usually, and with three or fewer left; Mortimer slows down for the last `stop` seconds
    show: 2.2, dead: 3.3,
    gun: { pick: 9, next: 6, aim: 2.6, live: .68, chain: 3 },
    duck: { wait: [1.1, 2.7], rx: .82, faster: .86, least: .36, lag: .45, most: 7 },   // each dodge makes the next throw quicker
    cake: { fuse: [7, 13], hold: .45 },
    jury: 9, dark: 7, guess: 10, wire: 13, host: 9, saw: 8, roul: 6,
    mash: { push: .034, most: 14 },               // how far one press moves the saw, and presses a second that count
    points: [5, 3, 2],                            // first, second and third; every kill is one more
  };
  // t: when it can be played. 'hot' while you are in danger, 'gun' while a gun is out, 'any' whenever, 'pas' by itself
  const CARDS = {
    plate: { n: 'Tin Plate', t: 'hot', w: 4, d: 'Nothing can kill you this event.' },
    mirror: { n: 'Hand Mirror', t: 'hot', w: 2.5, d: 'If this would kill you, whoever sent it dies instead. Nobody sent it? Then anybody.' },
    swap: { n: 'Hot Potato', t: 'hot', w: 2.5, d: 'Hand your trouble to someone else.', arg: 1 },
    dud: { n: 'Dud Round', t: 'gun', w: 2, d: 'The next shot is only a click.' },
    thief: { n: 'Sticky Fingers', t: 'any', w: 2.5, d: 'Steal a card.', arg: 1 },
    wink: { n: 'The Wink', t: 'any', w: 2.5, d: 'Mortimer picks them next.', arg: 1 },
    nine: { n: 'Ninth Life', t: 'pas', w: .6, d: 'Saves you once, all by itself.' },
  };
  // Trinkets stay on you for the whole table and work with each other. Three at most.
  const TRINKETS = {
    sock: { n: 'Lucky Sock', d: 'Live through danger and you draw a card.' },
    pockets: { n: 'Deep Pockets', d: 'Hold two more cards. Draw one now.' },
    echo: { n: 'Echo Bell', d: 'Half the time, a card you play comes back.' },
    pin: { n: 'Voodoo Pin', d: 'Each card you play makes someone else drop one.' },
    vulture: { n: 'Vulture Ring', d: 'Take a card from everyone who dies.' },
    clock: { n: 'Slow Clock', d: 'More time to duck, cut, pull and throw.' },
    eye: { n: 'Glass Eye', d: 'You see everyone\'s cards.' },
    seat: { n: 'Back Row', d: 'Mortimer picks you half as often.' },
    loud: { n: 'Loud Voice', d: 'Your votes count double.' },
    steady: { n: 'Steady Hands', d: 'Your gun never clicks, and you push a saw harder.' },
    ribbon: { n: 'Black Ribbon', d: 'Whoever kills you comes too.' },
    second: { n: 'Second Wind', d: 'Once, with no cards in hand, you do not die.' },
    copy: { n: 'Copycat', d: 'Copies the newest trinket of whoever sits on your left.' },
  };
  // min: seated players it needs. w: how often it is in the bag. duel: fine for the last two.
  const EVENTS = {
    gun: { n: 'The Revolver', d: 'Pick who to shoot. If it clicks, they get the gun.', min: 3, w: 2 },
    duck: { n: 'The Cleaver', d: 'Duck when it flies. Not before.', min: 2, w: 2, duel: 1 },
    cake: { n: 'The Ticking Cake', d: 'Throw it to somebody. Quickly.', min: 2, w: 2, duel: 1 },
    jury: { n: 'The Jury', d: 'Vote one of them out. The dead vote too.', min: 3, w: 2 },
    cuffs: { n: 'Handcuffs', d: 'If one of them dies, so does the other.', min: 4, w: 1 },
    dark: { n: 'Lights Out', d: 'One of you has the gun.', min: 4, w: 1 },
    wire: { n: 'The Wire Bomb', d: 'One wire is safe. Only their neighbours know which.', min: 3, w: 1 },
    host: { n: 'The Hostage', d: 'Give up enough cards between you, or they die.', min: 4, w: 1 },
    saw: { n: 'The Saw', d: 'Hammer the button. Push it into the other one.', min: 2, w: 1, duel: 1 },
    roul: { n: 'Roulette', d: 'Pull for a card, or pay a card to pass it on.', min: 3, w: 1 },
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const one = list => list[Math.floor(Math.random() * list.length)];
  const pickW = (keys, w) => { let t = 0; for (const k of keys) t += w(k); let r = Math.random() * t; for (const k of keys) { r -= w(k); if (r <= 0) return k; } return keys[keys.length - 1]; };

  // ---------- reading the table ----------
  const sqOf = (hs, id) => (hs.pl[id] && hs.pl[id].sq) || null;
  const alive = (hs, id) => !!(hs.pl[id] && hs.pl[id].al === 1 && hs.pl[id].sq);
  const seatedIds = hs => Object.keys(hs.pl).filter(id => alive(hs, id)).sort((a, b) => hs.pl[a].sq.st - hs.pl[b].sq.st);
  const ghostIds = hs => Object.keys(hs.pl).filter(id => hs.pl[id].al !== 1 && hs.pl[id].sq && hs.pl[id].on !== 0);
  // where seat i of n is: [x, z, yaw facing the middle]
  function seat(i, n) {
    // At a two-player table the Dealer would hide a directly opposite seat.
    const places = n === 2 ? 3 : Math.max(1, n);
    const a = (i / places) * Math.PI * 2 + Math.PI;
    const x = Math.sin(a) * S.seatR, z = Math.cos(a) * S.seatR;
    return [x, z, Math.atan2(x, z)];
  }
  // the next seated player around the table from id, going dir (-1 left, 1 right)
  function neighbour(hs, id, dir) {
    const n = hs.sh ? hs.sh.ns : 0, me = sqOf(hs, id);
    if (!me || !n) return '';
    const bySeat = {};
    for (const k of seatedIds(hs)) bySeat[hs.pl[k].sq.st] = k;
    for (let s = 1; s < n; s++) { const k = bySeat[((me.st + dir * s) % n + n) % n]; if (k && k !== id) return k; }
    return '';
  }
  // does id have this trinket, or a Copycat next to someone whose newest one it is
  function has(hs, id, k) {
    const q = sqOf(hs, id);
    if (!q || !Array.isArray(q.m)) return false;
    if (q.m.includes(k)) return true;
    return q.m.includes('copy') && copied(hs, id) === k;
  }
  function copied(hs, id) { const q = sqOf(hs, neighbour(hs, id, -1)), k = q && q.m[q.m.length - 1]; return k && k !== 'copy' ? k : ''; }
  const limit = (hs, id) => S.hand + (has(hs, id, 'pockets') ? 2 : 0);
  const slow = (hs, id) => has(hs, id, 'clock') ? 1.4 : 1;
  const others = (hs, id) => seatedIds(hs).filter(k => k !== id);

  // ---------- cards and trinkets ----------
  const drawCard = () => pickW(Object.keys(CARDS), k => CARDS[k].w);
  const giveCard = (hs, id, k) => { const q = sqOf(hs, id); if (!q || q.h.length >= limit(hs, id)) return false; q.h.push(k || drawCard()); return true; };
  const loseCard = (hs, id) => { const q = sqOf(hs, id); return q && q.h.length ? q.h.splice(Math.floor(Math.random() * q.h.length), 1)[0] : ''; };
  const trinket = (hs, id, k, n) => ev(hs, ['tk', id, k, n || 0]);
  const hot = (hs, id) => { const d = hs.sh && hs.sh.d; return !!(d && hs.sh.s === 'do' && d.hot && d.hot.includes(id)); };
  const gunOut = hs => { const d = hs.sh && hs.sh.d; return !!(d && hs.sh.s === 'do' && (d.k === 'gun' || d.k === 'roul' || d.k === 'dark' && d.step === 'dark')); };
  // why a card cannot be played right now, or '' when it can
  function why(hs, id, key) {
    const sh = hs.sh, card = CARDS[key];
    if (!sh || !card || !alive(hs, id) || hs.ph !== 'play') return 'Not now';
    if (card.t === 'pas') return 'Works by itself';
    if (card.t === 'any') return ['wind', 'pop', 'do', 'show'].includes(sh.s) ? '' : 'Not now';
    if (card.t === 'gun') return gunOut(hs) ? '' : 'Only when a gun is out';
    if (!hot(hs, id)) return 'Only when you are in danger';
    const arm = sqOf(hs, id).arm;
    if (key !== 'swap' && arm && arm[0] === sh.d.i) return 'You are already covered';
    if (key === 'swap' && sh.d.k === 'dark') return 'You can\'t see a thing';
    return '';
  }
  // after any card: the trinkets that care
  function played(hs, id, key) {
    if (has(hs, id, 'echo') && Math.random() < .5 && giveCard(hs, id, key)) trinket(hs, id, 'echo');
    if (has(hs, id, 'pin')) { const rich = others(hs, id).filter(k => sqOf(hs, k).h.length); if (rich.length) { const k = one(rich); loseCard(hs, k); trinket(hs, id, 'pin'); } }
  }

  // ---------- death ----------
  // Somebody should die. Returns what happened to them; cards and trinkets are spent here and nowhere else.
  function kill(hs, id, how, by, again) {
    const sh = hs.sh, d = sh.d, q = sqOf(hs, id), list = sh.r.l;
    if (!alive(hs, id)) return '';
    const saved = (what, other) => { list.push([id, what, other || '']); ev(hs, ['sv', id, what, other || '']); return what; };
    const arm = q.arm && d && q.arm[0] === d.i ? q.arm[1] : '';
    if (arm === 'plate') { q.arm = null; return saved('plate'); }
    if (arm === 'mirror' && !again) {
      q.arm = null;
      const to = by && by !== id && alive(hs, by) ? by : one(others(hs, id));
      if (to) { saved('mirror', to); kill(hs, to, 'shards', id, true); return 'mirror'; }
    }
    const nine = q.h.indexOf('nine');
    if (nine >= 0) { q.h.splice(nine, 1); return saved('nine'); }
    if (!q.h.length && !q.sw && has(hs, id, 'second')) { q.sw = 1; trinket(hs, id, 'second'); return saved('second'); }
    const dark = d && d.k === 'dark' && how === 'gun';   // the shooter stays secret until the table has had its guess
    list.push([id, how, dark ? '' : by || '']);
    const left = q.h.slice(), drag = has(hs, id, 'ribbon') && by && by !== id && alive(hs, by) && seatedIds(hs).length > 2;
    for (const k of others(hs, id)) if (left.length && has(hs, k, 'vulture') && giveCard(hs, k, left[0])) { left.shift(); trinket(hs, k, 'vulture'); }
    if (drag) trinket(hs, id, 'ribbon');
    hs.pl[id].al = 0; sh.out++; q.out = sh.out; q.h = []; q.of = []; q.arm = null; q.ey = 0;
    if (by && by !== id && sqOf(hs, by)) { if (dark) sh.hid.ko = by; else sqOf(hs, by).ko++; }
    ev(hs, ['so', id, how, dark ? '?' : by || '']);
    if (sh.cuff && sh.cuff.includes(id)) { const o = sh.cuff[0] === id ? sh.cuff[1] : sh.cuff[0]; sh.cuff = null; if (alive(hs, o)) kill(hs, o, 'cuffs', ''); }
    if (drag) kill(hs, by, 'ribbon', id);
    return 'dead';
  }

  // ---------- the music box ----------
  function pickOne(hs, not) {
    const sh = hs.sh, list = seatedIds(hs).filter(id => !(not || []).includes(id));
    if (!list.length) return '';
    if (sh.to) { const w = sh.to; sh.to = ''; if (list.includes(w)) return w; }
    if (sh.want && list.includes(sh.want)) { const w = sh.want; sh.want = ''; return w; }
    const haunt = {}; for (const g of ghostIds(hs)) { const v = sqOf(hs, g).hv; if (v) haunt[v] = (haunt[v] || 0) + 1; }
    return pickW(list, id => (1 + (haunt[id] || 0) * .8) * (id === sh.last && list.length > 2 ? .3 : 1) * (has(hs, id, 'seat') ? .5 : 1));
  }
  const handed = hs => seatedIds(hs).reduce((n, id) => n + sqOf(hs, id).h.length, 0);
  function possible(hs, k) {
    const n = seatedIds(hs).length, e = EVENTS[k];
    return n >= e.min && (n > 2 || e.duel) && !(k === 'cuffs' && hs.sh.cuff) && !(k === 'host' && handed(hs) < 4);
  }
  function choose(hs) {
    const sh = hs.sh, W = hs._;
    for (let tries = 0; tries < 2; tries++) {
      if (!W.bag || !W.bag.length) W.bag = shuffle(Object.keys(EVENTS).flatMap(k => Array(EVENTS[k].w).fill(k)));
      // the first thing out of the box is never the one that just ties people together
      const i = W.bag.findIndex(k => possible(hs, k) && k !== sh.was && !(k === 'cuffs' && sh.n < 2));
      if (i >= 0) return W.bag.splice(i, 1)[0];
      W.bag = null;
    }
    return one(Object.keys(EVENTS).filter(k => possible(hs, k)));
  }
  function wind(hs) {
    const sh = hs.sh, n = seatedIds(hs).length;
    if (n <= 1) return finish(hs);
    sh.n++; sh.s = 'wind'; sh.d = null; sh.hid = {}; sh.to = '';
    if (sh.cuff && (sh.cuff[2] < sh.n || n < 3)) sh.cuff = null;
    sh.nx = choose(hs); hs.rem = S.wind[sh.n === 1 ? 0 : n <= 3 ? 2 : 1];
    ev(hs, ['sw', sh.sv + 1]);
  }
  function pop(hs) { start(hs, sh => sh.nx); }
  // what came out of the box. who: force a target (the tests and the cuffs do)
  function start(hs, key, who) {
    const sh = hs.sh, k = typeof key === 'function' ? key(sh) : key;
    if (who) { sh.want = who; sh.to = ''; }
    sh.sv++; sh.was = k; sh.hid = {}; sh.nx = '';
    sh.d = { i: sh.sv, k, t: '', w: 0, hot: [], by: '', n: 0 }; sh.r = { i: sh.sv, k, l: [], x: '' }; hs._.hot = {};
    START[k](hs, sh.d, sh);
    sh.last = sh.d.t || (sh.d.pair || [])[0] || '';
    for (const g of ghostIds(hs)) sqOf(hs, g).hv = '';
    sh.to = ''; sh.s = 'pop'; hs.rem = S.pop;
    ev(hs, ['se', sh.sv, k, sh.d.t || (sh.d.pair || []).join(' ')]);
  }
  const clockFor = (hs, sec) => { hs.sh.d.w = hs.rem = r2(sec); };
  const danger = (hs, ...ids) => { const d = hs.sh.d; d.hot = ids.filter(Boolean); for (const id of d.hot) hs._.hot[id] = 1; };
  const step = (hs, name, who, by) => { const d = hs.sh.d; d.step = name; ev(hs, ['ss', d.i, name, who || '', by || '']); };
  // the event is over: who lived through danger, then the result is shown
  function over(hs, extra) {
    const sh = hs.sh, d = sh.d;
    if (extra !== undefined) sh.r.x = extra;
    if (sh.hid.ko && sqOf(hs, sh.hid.ko)) sqOf(hs, sh.hid.ko).ko++;
    for (const id in hs._.hot || {}) if (alive(hs, id) && has(hs, id, 'sock') && giveCard(hs, id)) trinket(hs, id, 'sock');
    for (const id of seatedIds(hs)) sqOf(hs, id).arm = null;
    d.hot = []; d.open = 1; sh.s = 'show'; hs.rem = sh.r.l.some(r => died(r[1])) ? S.dead : S.show;
    ev(hs, ['sr', d.i, d.k]);
  }
  const SAVES = ['plate', 'mirror', 'nine', 'second', 'safe'];
  const died = o => !SAVES.includes(o) && o !== '';
  function after(hs) {
    const sh = hs.sh, dead = sh.r.l.filter(r => died(r[1])).length;
    if (seatedIds(hs).length <= 1) return finish(hs);
    // a fresh card for everybody still sitting, every time a chair empties
    if (dead) for (const id of seatedIds(hs)) giveCard(hs, id);
    if (S.draftAfter[sh.dr - 1] <= sh.out && seatedIds(hs).length > 2) return draft(hs);
    wind(hs);
  }
  function finish(hs) {
    const sh = hs.sh, ids = seatedIds(hs);
    if (hs.ph !== 'play') return;
    const win = ids.length === 1 ? ids[0] : '', place = Object.keys(hs.pl).filter(id => hs.pl[id].sq).sort((a, b) => (alive(hs, b) ? 99 : sqOf(hs, b).out) - (alive(hs, a) ? 99 : sqOf(hs, a).out));
    place.forEach((id, i) => { const p = hs.pl[id]; p.sc = (p.sc || 0) + (S.points[win ? i : Math.max(1, i)] || 0) + p.sq.ko; });
    sh.s = 'done'; sh.d = null; sh.hid = {};
    end(hs, 'w:' + win);
  }

  // ---------- trinket drafts ----------
  function draft(hs) {
    const sh = hs.sh;
    sh.dr++; sh.s = 'draft'; sh.d = null; hs.rem = S.draft;
    for (const id of seatedIds(hs)) { const q = sqOf(hs, id); q.of = q.m.length < S.trinkets ? shuffle(Object.keys(TRINKETS).filter(k => !q.m.includes(k))).slice(0, 3) : []; }
    ev(hs, ['sq']);
  }
  function take(hs, id, i) {
    const q = sqOf(hs, id), k = q && q.of[i];
    if (!k) return;
    q.m.push(k); q.of = [];
    if (k === 'pockets') giveCard(hs, id);
    trinket(hs, id, k, 1);
    if (seatedIds(hs).every(p => !sqOf(hs, p).of.length)) hs.rem = Math.min(hs.rem, .9);
  }

  // ---------- how each event starts ----------
  function throwIt(hs) {
    const d = hs.sh.d, D = S.duck, rx = Math.max(D.least, D.rx * Math.pow(D.faster, d.n)) * slow(hs, d.t);
    d.rx = r2(rx); d.cue = r2(rx + D.lag); danger(hs, d.t);
    clockFor(hs, rand(D.wait[0], D.wait[1]) * (d.n ? .75 : 1) + d.cue); step(hs, 'wait', d.t);
  }
  function wireTo(hs, id) {
    const sh = hs.sh, d = sh.d;
    d.t = id; d.nb = [...new Set([neighbour(hs, id, 1), neighbour(hs, id, -1)])].filter(Boolean); d.tip = {}; d.sec = {};
    for (const k of d.nb) d.sec[k] = sh.hid.good + 1;
  }
  const pair = (hs, d) => { d.pair = [pickOne(hs)]; d.pair.push(pickOne(hs, d.pair)); };
  const START = {
    gun(hs, d) { d.t = pickOne(hs); d.step = 'pick'; },
    duck(hs, d) { d.t = pickOne(hs); },
    cake(hs, d) { d.t = pickOne(hs); },
    jury(hs, d) { pair(hs, d); d.can = d.pair; d.votes = {}; d.open = 1; },
    cuffs(hs, d, sh) { pair(hs, d); sh.cuff = [...d.pair, sh.n + 4]; },
    dark(hs, d, sh) { const who = pickOne(hs); sh.hid.who = who; d.sec = { [who]: 1 }; d.step = 'dark'; },
    wire(hs, d, sh) { sh.hid.good = Math.floor(Math.random() * 3); wireTo(hs, pickOne(hs)); },
    host(hs, d, sh) { d.t = pickOne(hs); const n = handed(hs) - sqOf(hs, d.t).h.length; d.need = clamp(Math.ceil(n * .4), 1, 6); d.sec = {}; sh.hid.got = {}; },
    saw(hs, d) { pair(hs, d); d.bal = 0; },
    roul(hs, d, sh) { d.t = pickOne(hs); sh.hid.at = Math.floor(Math.random() * 6); },
  };
  // the box has been looked at long enough: the clock starts
  const OPEN = {
    gun(hs) { clockFor(hs, S.gun.pick); },
    duck: throwIt,
    cake(hs, d) { hs.sh.hid.fuse = rand(S.cake.fuse[0], S.cake.fuse[1]); hs.sh.hid.held = undefined; hs.sh.hid.age = 0; d.held = 0; d.age = 0; danger(hs, d.t); clockFor(hs, 30); },
    jury(hs, d) { danger(hs, ...d.pair); clockFor(hs, S.jury); },
    cuffs(hs, d) { hs.sh.want = one(d.pair); over(hs); },
    dark(hs) { danger(hs, ...seatedIds(hs)); clockFor(hs, S.dark); },
    wire(hs, d) { danger(hs, d.t); clockFor(hs, S.wire * slow(hs, d.t)); },
    host(hs, d) { danger(hs, d.t); clockFor(hs, S.host); },
    saw(hs, d) { danger(hs, ...d.pair); clockFor(hs, S.saw); },
    roul(hs, d) { danger(hs, d.t); clockFor(hs, S.roul * slow(hs, d.t)); },
  };

  // ---------- what a shot does ----------
  function fire(hs) {
    const sh = hs.sh, d = sh.d, v = d.v, by = v === d.t ? '' : d.t;
    const dud = sh.hid.dud ? 1 : 0, live = !dud && (d.n >= S.gun.chain || (by && has(hs, by, 'steady')) || Math.random() < S.gun.live);
    sh.hid.dud = 0;
    if (live) { kill(hs, v, 'gun', by); return over(hs); }
    ev(hs, ['sk', v, dud]);
    if (!by) { sh.r.l.push([v, 'safe', '']); return over(hs, 'click'); }
    // a click hands the gun to whoever was looking down it
    d.n++; d.t = v; d.by = by; d.v = ''; d.hot = []; clockFor(hs, S.gun.next); step(hs, 'pick', v, by);
  }
  function aimAt(hs, v) { const d = hs.sh.d; d.v = v; danger(hs, v); clockFor(hs, S.gun.aim); step(hs, 'aim', v, d.t); }
  function throwCake(hs, to, by) { const d = hs.sh.d; d.by = by; d.t = to; d.held = 0; d.n++; danger(hs, to); ev(hs, ['ss', d.i, 'throw', to, by]); }
  function tally(hs) {
    const d = hs.sh.d, n = {};
    for (const k of d.can) n[k] = 0;
    for (const id in d.votes) if (n[d.votes[id]] !== undefined) n[d.votes[id]] += has(hs, id, 'loud') ? 2 : 1;
    const top = Math.max(...Object.values(n));
    return { n, top, lead: d.can.filter(k => n[k] === top) };
  }
  function shotInTheDark(hs, v) {
    const sh = hs.sh, d = sh.d, by = sh.hid.who;
    if (sh.hid.dud) { sh.hid.dud = 0; ev(hs, ['sk', '', 1]); d.v = ''; } else { d.v = v; kill(hs, v, 'gun', by === v ? '' : by); }
    // nobody left to guess about, or the shooter is already gone
    if (!alive(hs, by) || seatedIds(hs).length < 3) return over(hs, 'who:' + by);
    d.hot = []; d.can = seatedIds(hs); d.votes = {}; clockFor(hs, S.guess); step(hs, 'guess', d.v);
  }
  // the clock ran out
  const ENDS = {
    gun(hs, d) { if (d.step === 'pick') aimAt(hs, d.t); else fire(hs); },
    duck(hs, d) { kill(hs, d.t, 'late', ''); over(hs); },
    cake() {},
    jury(hs) { const { lead, top } = tally(hs); kill(hs, one(lead), 'jury', ''); over(hs, lead.length > 1 ? top ? 'tie' : 'none' : ''); },
    dark(hs, d, sh) {
      if (d.step === 'dark') return shotInTheDark(hs, one(others(hs, sh.hid.who)));
      const { lead, top } = tally(hs), who = sh.hid.who;
      if (top > 0 && lead.length === 1 && lead[0] === who) { kill(hs, who, 'caught', ''); return over(hs, 'who:' + who); }
      if (giveCard(hs, who)) sh.r.l.push([who, 'safe', '']);
      over(hs, 'away:' + who);
    },
    wire(hs, d, sh) { d.good = sh.hid.good; kill(hs, d.t, 'wire', ''); over(hs); },
    host(hs, d, sh) {
      const got = Object.values(sh.hid.got).reduce((a, b) => a + b, 0);
      d.got = got; d.gave = sh.hid.got;
      if (got >= d.need) sh.r.l.push([d.t, 'safe', '']); else kill(hs, d.t, 'host', '');
      over(hs, got + '/' + d.need);
    },
    saw(hs, d) { const lose = d.bal === 0 ? one(d.pair) : d.pair[d.bal > 0 ? 1 : 0]; kill(hs, lose, 'saw', d.pair.find(k => k !== lose)); over(hs); },
    roul(hs, d) { pull(hs, d.t); },
  };
  function pull(hs, id) {
    const sh = hs.sh, d = sh.d, left = neighbour(hs, id, -1);
    if (d.n >= sh.hid.at && !sh.hid.dud) { kill(hs, id, 'gun', ''); return over(hs); }
    const dud = sh.hid.dud ? 1 : 0;
    if (dud) { sh.hid.dud = 0; if (d.n >= sh.hid.at) sh.hid.at = Math.min(5, d.n + 1); }
    ev(hs, ['sk', id, dud]); giveCard(hs, id);
    d.n++; d.t = left; danger(hs, left); clockFor(hs, S.roul * slow(hs, left)); step(hs, 'next', left, id);
  }

  // ---------- what players can do ----------
  const DO = {
    aim(hs, id, d, to) { if (d.k === 'gun' && d.step === 'pick' && d.t === id && to !== id && alive(hs, to)) aimAt(hs, to); },
    throw(hs, id, d, to) {
      if (d.k !== 'cake' || d.t !== id || d.held < S.cake.hold || to === id || !alive(hs, to)) return;
      if (to === d.by && seatedIds(hs).length > 2) return ev(hs, ['sn', id, 'Not straight back to them']);
      throwCake(hs, to, id);
    },
    shoot(hs, id, d, to) { if (d.k === 'dark' && d.step === 'dark' && hs.sh.hid.who === id && to !== id && alive(hs, to)) shotInTheDark(hs, to); },
    vote(hs, id, d, to) {
      if (!d.votes || !d.can || !d.can.includes(to) || to === id || d.k === 'jury' && d.pair.includes(id)) return;
      d.votes[id] = to;
      const voters = seatedIds(hs).concat(ghostIds(hs)).filter(k => !(d.k === 'jury' && d.pair.includes(k)));
      if (voters.every(k => d.votes[k])) hs.rem = Math.min(hs.rem, 1.6);
    },
    duck(hs, id, d, at) {
      if (d.k !== 'duck' || d.t !== id) return;
      const t = Number.isFinite(+at) ? clamp(+at, hs.rem, hs.rem + .6) : hs.rem;
      if (t <= d.cue + .05 && t >= d.cue - d.rx) {
        const next = others(hs, id);
        ev(hs, ['ss', d.i, 'dodge', id, '']);
        if (++d.n >= S.duck.most) { hs.sh.r.l.push([id, 'safe', '']); return over(hs, 'stuck'); }
        d.by = id; d.t = one(next); return throwIt(hs);
      }
      kill(hs, id, t > d.cue ? 'flinch' : 'late', ''); over(hs);
    },
    tip(hs, id, d, w) { if (d.k === 'wire' && d.nb.includes(id) && [0, 1, 2].includes(w)) d.tip[id] = w; },
    cut(hs, id, d, w) {
      const sh = hs.sh;
      if (d.k !== 'wire' || d.t !== id || ![0, 1, 2].includes(w)) return;
      d.good = sh.hid.good; d.cut = w;
      // an honest neighbour is paid for it
      if (w === d.good) { sh.r.l.push([id, 'safe', '']); for (const k of d.nb) if (d.tip[k] === w) giveCard(hs, k); } else kill(hs, id, 'wire', '');
      over(hs);
    },
    give(hs, id, d, i, key) {
      const q = sqOf(hs, id), got = hs.sh.hid.got;
      if (d.k !== 'host' || d.t === id || !got || !key || q.h[i] !== key) return;
      q.h.splice(i, 1); got[id] = (got[id] || 0) + 1; d.sec[id] = got[id];
    },
    mash(hs, id, d, n) {
      if (d.k !== 'saw' || !d.pair.includes(id) || !(n > 0)) return;
      const M = hs._.mash = hs._.mash && hs._.mash.i === d.i ? hs._.mash : { i: d.i }, a = M[id] || [5, hs.rem];
      a[0] = Math.min(5, a[0] + (a[1] - hs.rem) * S.mash.most); a[1] = hs.rem;
      const k = Math.min(Math.floor(n), Math.floor(a[0])); a[0] -= Math.max(0, k); M[id] = a;
      if (k <= 0) return;
      d.bal = Math.round(clamp(d.bal + k * S.mash.push * (has(hs, id, 'steady') ? 1.2 : 1) * (id === d.pair[0] ? 1 : -1), -1, 1) * 1000) / 1000;
      if (Math.abs(d.bal) >= 1) ENDS.saw(hs, d);
    },
    pull(hs, id, d) { if (d.k === 'roul' && d.t === id) pull(hs, id); },
    skip(hs, id, d) {
      if (d.k !== 'roul' || d.t !== id) return;
      const to = neighbour(hs, id, -1); if (!loseCard(hs, id)) return ev(hs, ['sn', id, 'Passing costs a card']);
      d.t = to; danger(hs, to); clockFor(hs, S.roul * slow(hs, to)); step(hs, 'next', to, id);
    },
  };
  function playCard(hs, id, i, key, to) {
    const sh = hs.sh, d = sh.d, q = sqOf(hs, id), card = CARDS[key];
    if (!card || q.h[i] !== key) return;
    const no = why(hs, id, key); if (no) return ev(hs, ['sn', id, no]);
    if (card.arg && (!alive(hs, to) || to === id)) return;
    if (key === 'thief') {
      if (!sqOf(hs, to).h.length) return ev(hs, ['sn', id, 'They have no cards']);
      q.h.splice(i, 1); const got = loseCard(hs, to); giveCard(hs, id, got);
    } else {
      if (key === 'swap' && d.pair && d.pair.includes(to)) return ev(hs, ['sn', id, 'They are already in it']);
      q.h.splice(i, 1);
      if (key === 'plate' || key === 'mirror') q.arm = [d.i, key];
      else if (key === 'dud') sh.hid.dud = 1;
      else if (key === 'wink') sh.want = to;
      else if (key === 'swap') trade(hs, id, to);
    }
    // a plate, a mirror and a dud are played face down: nobody is told which card it was
    ev(hs, ['sc', id, key === 'plate' || key === 'mirror' || key === 'dud' ? '' : key, card.arg ? to : '']);
    played(hs, id, key);
  }
  // Hot Potato: someone else takes your place in whatever is going on
  function trade(hs, id, to) {
    const d = hs.sh.d;
    if (d.k === 'gun') return aimAt(hs, to);
    if (d.k === 'cake') return throwCake(hs, to, id);
    if (d.pair) {
      d.pair = d.pair.map(k => k === id ? to : k); danger(hs, ...d.pair);
      if (d.k === 'jury') { d.can = d.pair; d.votes = {}; clockFor(hs, Math.max(hs.rem, 5)); }
      if (d.k === 'saw') { d.bal = 0; clockFor(hs, S.saw); }
      return step(hs, 'trade', to, id);
    }
    d.by = id;
    if (d.k === 'wire') { wireTo(hs, to); clockFor(hs, S.wire * slow(hs, to)); } else { d.t = to; if (d.k === 'duck') return throwIt(hs); clockFor(hs, Math.max(hs.rem, 5)); }
    danger(hs, to); step(hs, 'trade', to, id);
  }
  // a new host never saw the secrets of the event it takes over, so it makes up its own
  function secrets(hs) {
    const sh = hs.sh, h = sh.hid = sh.hid || {};
    hs._.hot = hs._.hot || {}; hs._.ai = hs._.ai || {};
    if (h.good === undefined) h.good = Math.floor(Math.random() * 3);
    if (h.at === undefined) h.at = Math.floor(Math.random() * 6);
    if (!h.got) h.got = {};
    if (sh.d && sh.d.k === 'dark' && !h.who) h.who = one(seatedIds(hs));
  }
  function act(hs, id, a) {
    const sh = hs.sh, p = hs.pl[id], q = p && p.sq, d = sh && sh.d, kind = a[1];
    if (!sh || !q || hs.ph !== 'play') return;
    secrets(hs);
    if (kind === 'take') { if (sh.s === 'draft' && p.al === 1) take(hs, id, a[2] | 0); return; }
    if (kind === 'haunt') { if (p.al !== 1 && alive(hs, a[2])) q.hv = a[2]; return; }
    if (kind === 'play') { if (p.al === 1) playCard(hs, id, a[3] | 0, a[4], a[5]); return; }
    if (!DO[kind] || !d || d.i !== a[2] || sh.s !== 'do' || (p.al !== 1 && kind !== 'vote')) return;
    DO[kind](hs, id, d, a[3], a[4]);
  }

  // ---------- one host step ----------
  function tick(hs, ros, dt) {
    const sh = hs.sh;
    if (!sh || hs.ph !== 'play') return;
    secrets(hs);
    for (const id of seatedIds(hs)) { const q = sqOf(hs, id), e = has(hs, id, 'eye') ? 1 : 0; if (q.ey !== e) q.ey = e; }
    const d = sh.d;
    // whoever it was about has left the table
    if (d && (sh.s === 'do' || sh.s === 'pop') && ![d.t, ...(d.pair || []), sh.hid && sh.hid.who].filter(Boolean).every(id => alive(hs, id))) return over(hs, 'gone');
    if (d && sh.s === 'do' && d.k === 'gun' && d.v && !alive(hs, d.v)) return over(hs, 'gone');
    if (seatedIds(hs).length <= 1 && sh.s !== 'show' && sh.s !== 'deal') return finish(hs);
    if (d && sh.s === 'do' && d.k === 'cake') {
      // exact times stay here: rounding every step would stop the clock on a fast server
      const f = sh.hid;
      if (!(f.fuse > 0)) f.fuse = 5;   // the fuse did not come with a new host
      if (f.n !== d.n || f.held === undefined) { f.n = d.n; f.held = d.held || 0; f.age = Math.max(f.age || 0, d.age); }
      f.held += dt; f.age += dt; f.fuse -= dt; d.held = r2(f.held); d.age = r2(f.age); hs.rem = 30;
      if (sh.hid.fuse <= 0) { kill(hs, d.t, 'cake', d.by); over(hs); }
      return;
    }
    // he knows who it is for before the lid opens, so he can come to rest on them
    if (sh.s === 'wind' && !sh.to && hs.rem <= S.stop) sh.to = sh.nx === 'dark' ? '-' : pickOne(hs);
    if (hs.rem > 0) return;
    if (sh.s === 'draft') { for (const id of seatedIds(hs)) if (sqOf(hs, id).of.length) take(hs, id, Math.floor(Math.random() * sqOf(hs, id).of.length)); return wind(hs); }
    if (sh.s === 'wind') return pop(hs);
    if (sh.s === 'pop') { sh.s = 'do'; return OPEN[d.k](hs, d); }
    if (sh.s === 'do') return ENDS[d.k](hs, d, sh);
    if (sh.s === 'show') return after(hs);
  }

  // ---------- bots ----------
  // Each returns an action when the bot has made up its mind. ai.at counts down from a moment's thought.
  const foe = (hs, id) => { const list = others(hs, id), mad = sqOf(hs, id).mad; return list.includes(mad) && Math.random() < .5 ? mad : one(list); };
  const BOT = {
    gun: (hs, id, d) => d.step === 'pick' && d.t === id ? ['aim', d.i, d.by && alive(hs, d.by) && Math.random() < .7 ? d.by : foe(hs, id)] : null,
    cake: (hs, id, d) => d.t === id && d.held >= S.cake.hold ? ['throw', d.i, one(others(hs, id).filter(k => k !== d.by || seatedIds(hs).length < 3))] : null,
    jury: (hs, id, d) => d.pair.includes(id) || d.votes[id] ? null : ['vote', d.i, one(d.pair)],
    dark(hs, id, d, sh) {
      if (d.step === 'dark') return sh.hid.who === id ? ['shoot', d.i, foe(hs, id)] : null;
      return d.votes[id] ? null : ['vote', d.i, sh.hid.who !== id && Math.random() < .3 && id !== sh.hid.who ? sh.hid.who : one(d.can.filter(k => k !== id))];
    },
    wire(hs, id, d, sh) {
      if (d.nb.includes(id) && d.tip[id] === undefined) return ['tip', d.i, Math.random() < .55 ? sh.hid.good : Math.floor(Math.random() * 3)];
      if (d.t !== id || hs.rem > d.w * .55) return null;
      const tips = Object.values(d.tip);
      return ['cut', d.i, tips.length && Math.random() < .75 ? one(tips) : Math.floor(Math.random() * 3)];
    },
    host(hs, id, d, sh, ai) { const q = sqOf(hs, id); if (d.t === id || ai.gave === d.i || !q.h.length) return null; ai.gave = d.i; return Math.random() < .55 ? ['give', d.i, 0, q.h[0]] : null; },
    roul: (hs, id, d) => d.t !== id ? null : [sqOf(hs, id).h.length && Math.random() < .2 + d.n * .16 ? 'skip' : 'pull', d.i],
  };
  function botCards(hs, id, d, ai, push) {
    const q = sqOf(hs, id), i = k => q.h.indexOf(k);
    if (hot(hs, id)) {
      // in the dark and on the jury's bench nobody is sure it is their turn
      const sure = d.k === 'gun' ? 1 : d.k === 'dark' ? .2 : d.k === 'duck' ? .35 + d.n * .1 : .6;
      if (Math.random() < sure) for (const k of ['plate', 'mirror', 'swap']) if (i(k) >= 0 && !why(hs, id, k)) return push(['play', d.i, i(k), k, k === 'swap' ? one(others(hs, id).filter(o => !(d.pair || []).includes(o))) : '']);
      if (i('dud') >= 0 && gunOut(hs)) return push(['play', d.i, i('dud'), 'dud']);
    } else if (Math.random() < .25) for (const k of ['thief', 'wink']) if (i(k) >= 0) { const to = one(others(hs, id).filter(o => k !== 'thief' || sqOf(hs, o).h.length)); if (to) return push(['play', d ? d.i : 0, i(k), k, to]); }
  }
  function bots(hs, ros, dt) {
    const sh = hs.sh;
    for (const id in hs.bots) {
      const b = hs.bots[id], p = hs.pl[id], q = p && p.sq;
      if (!q) continue;
      const [x, z, yaw] = seat(q.st, sh ? sh.ns : 1);
      b.x = x; b.z = z; b.y = 0; b.vy = 0; b.po = p.al === 1 ? 1 : 0;
      if (!sh || hs.ph !== 'play') { b.yaw = yaw; continue; }
      const d = sh.d, ai = hs._.ai[id] = hs._.ai[id] || {};
      // everybody looks at whoever is in trouble
      const star = d && (d.v || d.t), at = star && star !== id && sqOf(hs, star) ? seat(sqOf(hs, star).st, sh.ns) : [0, 0];
      let dy = Math.atan2(-(at[0] - x), -(at[1] - z)) - (b.yaw || 0); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.yaw = (b.yaw || 0) + dy * Math.min(1, dt * 4);
      const push = a => act(hs, id, ['', ...a]);
      if (sh.s === 'draft') { if (p.al === 1 && q.of.length && hs.rem < S.draft - 1 && Math.random() < dt * .9) push(['take', Math.floor(Math.random() * q.of.length)]); continue; }
      if (p.al !== 1) {
        if (sh.s === 'wind' && !q.hv && Math.random() < dt * .4) push(['haunt', one(seatedIds(hs))]);
        if (sh.s === 'do' && d.votes && !d.votes[id] && hs.rem < d.w - 1.5 && Math.random() < dt * .8) push(['vote', d.i, one(d.can.filter(k => k !== id))]);
        continue;
      }
      if (sh.s !== 'do' || !d) continue;
      if (d.by && d.by !== id && d.t === id) q.mad = d.by;
      if (d.k === 'saw') { if (d.pair.includes(id)) { ai.mash = (ai.mash || 0) + dt * (ai.arm || (ai.arm = rand(6, 9.5))); if (ai.mash >= 1) { push(['mash', d.i, Math.floor(ai.mash)]); ai.mash %= 1; } } continue; }
      if (d.k === 'duck') {
        const key = d.i + ':' + d.n + ':' + d.t;
        if (d.t === id && ai.duck !== key) { ai.duck = key; ai.react = Math.random() < .07 ? -.35 : rand(.16, .5) + Math.random() * .2; }
        if (d.t === id && hs.rem <= d.cue - ai.react) { push(['duck', d.i, hs.rem]); continue; }
      }
      const key = d.i + ':' + (d.step || '') + ':' + d.t + ':' + d.n;
      if (ai.k !== key) { ai.k = key; ai.at = d.k === 'cake' ? rand(.5, 1.7) : d.k === 'gun' && d.step === 'aim' ? rand(.5, 1.8) : rand(1, 3.4); ai.card = 0; }
      ai.at -= dt;
      if (!ai.card && ai.at < .6) { ai.card = 1; botCards(hs, id, d, ai, push); if (sh.s !== 'do' || sh.d !== d) continue; }
      if (ai.at > 0) continue;
      ai.at = rand(.6, 1.6);
      const a = BOT[d.k] && BOT[d.k](hs, id, d, sh, ai);
      if (a) push(a);
    }
  }

  const RULES = {
    rounds: hs => hs.cfg.shuf.rounds,
    pre: () => S.pre,
    play(hs) { draft(hs); return S.draft; },
    assign(hs, ids) {
      const n = Math.min(12, ids.length), order = shuffle(ids);
      hs.sh = { s: 'deal', n: 0, sv: 0, d: null, r: null, nx: '', to: '', want: '', hid: {}, cuff: null, ns: n, out: 0, dr: 0, was: '', last: '' };
      hs._.bag = null; hs._.hot = {};
      order.forEach((id, i) => {
        const p = hs.pl[id];
        p.t = 's';
        if (i >= 12) { p.al = 0; p.t = ''; delete p.sq; return; } // the table seats twelve; the rest watch
        const [x, z, yaw] = seat(i, n);
        p.sp = [r2(x), r2(z), r2(yaw)];
        p.sq = { st: i, h: [drawCard()], m: [], of: [], arm: null, out: 0, ko: 0, ey: 0, sw: 0, hv: '' };
        const b = hs.bots[id];
        if (b) { b.x = x; b.z = z; b.y = 0; b.yaw = yaw; b.po = 1; b.m = ''; }
      });
    },
    act, tick, bots,
    check() { },
    lobby(hs) { delete hs.sh; for (const id in hs.pl) delete hs.pl[id].sq; },
  };
  H.addMode('shuf', { name: 'Death by Shuffle', map: 'parlor', min: 2 }, { rounds: 3 }, RULES);
  LM.shuffle = { S, CARDS, TRINKETS, EVENTS, seat, neighbour, seatedIds, ghostIds, limit, has, copied, hot, why, died, possible, _start: start, _act: act, _kill: kill, _give: giveCard };

  // ---------- the map: the Dealer's parlour, a ring table and twelve chairs ----------
  function parlor() {
    const boxes = [], W = 8.5, H0 = 4.2;
    const box = (x1, x2, y1, y2, z1, z2, c, flag = 0, k) => boxes.push([(x1 + x2) / 2, y1, (z1 + z2) / 2, x2 - x1, y2 - y1, z2 - z1, c, flag, k]);
    const WALL = 0x4a2335, PANEL = 0x2d1620, FLOOR = 0x3b2a22, GOLD = 0xc99a45;
    box(-W, W, -.3, 0, -W, W, FLOOR, 0, 'wood');
    box(-6.4, 6.4, 0, .02, -6.4, 6.4, 0x5e1f2c, 1);                  // the big rug
    box(-W, W, H0, H0 + .3, -W, W, 0x2a1b24, 0, 'plaster');          // ceiling
    for (const [x1, x2, z1, z2] of [[-W, W, -W - .3, -W], [-W, W, W, W + .3], [-W - .3, -W, -W, W], [W, W + .3, -W, W]]) {
      box(x1, x2, 0, H0, z1, z2, WALL, 0, 'plaster');
    }
    // wainscot panels and a gold picture rail on every wall
    for (const [x1, x2, z1, z2] of [[-W, W, -W, -W + .06], [-W, W, W - .06, W], [-W, -W + .06, -W, W], [W - .06, W, -W, W]]) {
      box(x1, x2, 0, 1.1, z1, z2, PANEL, 1); box(x1, x2, 2.9, 2.96, z1, z2, GOLD, 1);
    }
    const spawns = [];
    for (let i = 0; i < 12; i++) { const [x, z] = seat(i, 12); spawns.push([H.kit.r2(x), H.kit.r2(z)]); }
    const lamps = [[-6.8, -6.8, 2.4], [6.8, -6.8, 2.4], [-6.8, 6.8, 2.4], [6.8, 6.8, 2.4]];
    return { title: 'The Velvet Parlour', boxes, props: [], spawns, lamps, bounds: [-W, W, -W, W], seats: 12,
      theme: { phong: 1, bg: 0x140a12, sky: [0x120914, 0x2b1626, 0x0d070c], fog: [0x1a0d16, 14, 40], hemi: [0xffd9b0, 0x3a2030, .62], sun: [0xffc890, .32, [3, 12, 4]], floor: 'wood', wall: 'plaster' } };
  }
  LM.MAPS.parlor = parlor; LM.MAP_TITLES.parlor = 'The Velvet Parlour';
  LM.MAP_MODES.shuf = ['parlor'];

  // ---------- drawing and controls (only used by the page) ----------
  const T3 = window.THREE;
  if (!T3 || !T3.InstancedMesh) return;
  function parlourSet(k) {
    const oak = 0x5a3522, gold = 0xc99a45, velvet = 0x6e1b2e, ink = 0x1c1014, cream = 0xeadcc0;
    // a fireplace on one wall, bookshelves on two, heavy curtains over painted windows on the last
    k.box(0, .7, -8.25, 3.2, 1.4, .5, 0x3b2b2a, 'brick'); k.box(0, 1.45, -8.1, 3.6, .12, .8, oak, 'wood');
    k.box(0, .5, -8.0, 1.6, .9, .1, 0x120a08, 'paint'); k.halo(0, .4, -7.8, 0xff8a3a, 1.6, .9);
    // A brass relief of Mortimer above the mantel.
    k.box(0, 2.32, -8.39, 1.78, 1.14, .12, gold, 'metal');
    k.box(0, 2.32, -8.31, 1.68, 1.04, .06, 0x164644, 'paint');
    for (const side of [-1, 1]) {
      const x = side * .26;
      for (const [r, z, color] of [[.27, -8.25, gold], [.205, -8.21, ink], [.12, -8.17, 0xffb22e], [.065, -8.13, ink]]) {
        k.pipe([x, 2.32, z - .04], [x, 2.32, z], r, color, 'paint', 16);
      }
      k.box(side * .34, 2.59, -8.18, .64, .075, .06, cream, 'paint', 0, 0, side * .31);
      k.box(side * .68, 2.32, -8.24, .115, .115, .055, gold, 'metal', 0, 0, Math.PI / 4);
    }
    k.box(0, 2.1, -8.12, .19, .19, .08, gold, 'metal', 0, 0, Math.PI / 4);
    for (const x of [-8.25, 8.25]) for (const z of [-4.5, 0, 4.5]) {
      k.box(x, 1.4, z, .5, 2.8, 2.2, oak, 'wood');
      const front = x - Math.sign(x) * .27;
      for (let y = .12; y < 2.7; y += .55) {
        k.box(front, y, z, .28, .06, 2.2, oak, 'wood');
        for (let i = 0; i < 9; i++) {
          const h = .36 + (i % 3) * .04;
          k.box(front, y + .03 + h / 2, z - .9 + i * .22, .22, h, .2, [0x983f3d, 0x426694, 0x4b8053, 0xb78a39][(i + Math.round(y * 3)) % 4], 'paint');
        }
      }
    }
    for (const x of [-5, 0, 5]) {
      k.box(x, 2.2, 8.3, 1.8, 2.2, .06, 0x1d2a44, 'paint');
      for (const s of [-1, 1]) k.box(x + s * 1.1, 2, 8.2, .55, 4, .16, velvet, 'paint');
      k.box(x, 3.95, 8.18, 2.9, .3, .2, gold, 'metal');
    }
    // candles on brass stands in the corners, and a chandelier that is only for show
    for (const [x, z] of [[-7.4, -7.4], [7.4, -7.4], [-7.4, 7.4], [7.4, 7.4]]) {
      k.cyl(x, .7, z, .08, 1.4, gold, 'metal', 8); k.cyl(x, 1.45, z, .2, .06, gold, 'metal', 10);
      k.cyl(x, 1.62, z, .05, .3, cream, 'paint', 8); k.halo(x, 1.85, z, 0xffb35a, 1.1, .8);
    }
    if (LM.Art.chandelier) LM.Art.chandelier(k, 0, 4.2, 0, .9, .8);
    k.board(0, 3.4, -8.36, 2.6, .36, 'THE VELVET PARLOUR', 0, ink, gold);
  }
  if (LM.Art) LM.Art.worlds.parlor = { sky: ['steeples', 0x1a1024, 0x2a1426, .2, 2, 1.2, .38, .8],
    light: { hemi: [0xffd9b0, 0x3a2030, .9], sun: [0xffc890, .35, [3, 12, 4]], fog: [0x1a0d16, 14, 40], phong: true }, build: parlourSet };

  function chair(color) {
    const g = new T3.Group(), wood = lam(0x4a2a1a), cloth = lam(color);
    const part = (w, h, d, x, y, z, m) => { const o = new T3.Mesh(new T3.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
    part(.52, .08, .5, 0, .46, 0, cloth);
    for (const [x, z] of [[.22, .21], [-.22, .21], [.22, -.21], [-.22, -.21]]) part(.05, .46, .05, x, .23, z, wood);
    const brass=lam(0xd79842), piping=lam(0x30172a);
    part(.52,.85,.07,0,.92,-.24,cloth);
    part(.58,.07,.11,0,1.36,-.24,wood);
    part(.55,.026,.52,0,.409,0,piping);
    for(const side of [-1,1]){
      part(.055,.93,.09,side*.262,.942,-.24,wood);
      part(.063,.057,.101,side*.262,1.385,-.24,brass);
      for(const z of [-.21,.21])part(.058,.063,.058,side*.22,.058,z,brass);
    }
    for(let i=-1;i<=1;i++)part(.038,.038,.018,i*.135,1.21,-.198,brass).rotation.z=Math.PI/4;
    LM.Art.bakeParts(g);
    return g;
  }
  // Mortimer is a clockwork owl. Keep his head and shoulders on the original
  // animation pivots. The mask, hat and tailcoat use separate ink silhouettes.
  function dealer() {
    const g = new T3.Group(), head = new T3.Group();
    const enamel = color => new T3.MeshLambertMaterial({ color });
    const ink = enamel(0x161528), coat = enamel(0x205754), teal = enamel(0x389185);
    const plum = enamel(0x952443), red = enamel(0xe24348), gold = enamel(0xf4b648);
    const bone = enamel(0xffe7bc), eye = new T3.MeshBasicMaterial({color:0xffb22e});
    const shine = new T3.MeshBasicMaterial({color:0xfff6d2});
    const add = (parent,geo,mat,x,y,z) => {
      const o = new T3.Mesh(geo,mat); o.position.set(x,y,z); parent.add(o); return o;
    };
    const orb = (parent,mat,x,y,z,w,h,d) => {
      const o = add(parent,new T3.SphereGeometry(1,16,10),mat,x,y,z); o.scale.set(w,h,d); return o;
    };
    const cap = (parent,mat,y,rt,rb,h) => add(parent,new T3.CylinderGeometry(rt,rb,h,16),mat,0,y,0);
    const tile = (parent,mat,x,y,z,w,h,d,angle=0) => {
      const o = add(parent,new T3.BoxGeometry(w,h,d),mat,x,y,z); o.rotation.z = angle; return o;
    };
    cap(g,ink,.84,.39,.46,1.24);
    cap(g,coat,.91,.405,.48,1.04);
    cap(g,ink,.69,.47,.48,.15);
    cap(g,gold,.73,.473,.475,.025);
    cap(g,bone,1.48,.18,.25,.23);
    orb(g,plum,0,1.09,-.39,.245,.4,.09);
    for (const side of [-1,1]) {
      tile(g,ink,side*.215,1.21,-.395,.16,.56,.065,-side*.47);
      tile(g,teal,side*.215,1.215,-.434,.125,.54,.025,-side*.47);
      tile(g,gold,side*.17,1.2,-.457,.014,.52,.015,-side*.47);
      orb(g,red,side*.105,1.46,-.41,.125,.085,.09).rotation.z=side*.38;
    }
    for(let i=0;i<3;i++)orb(g,gold,0,1.25-i*.154,-.48,.032,.032,.025);
    tile(g,gold,0,1.46,-.505,.095,.095,.035,Math.PI/4);
    head.position.set(0,1.94,0); g.add(head);
    orb(head,ink,0,0,0,.372,.36,.315);
    orb(head,coat,0,.005,.015,.36,.35,.318);
    for(const side of [-1,1]){
      const x=side*.151;
      add(head,new T3.ConeGeometry(.112,.29,5),ink,side*.298,.237,0).rotation.z=-side*.53;
      orb(head,bone,x,-.028,-.199,.193,.239,.123).rotation.z=-side*.26;
      orb(head,ink,x,.017,-.295,.162,.163,.066);
      orb(head,gold,x,.017,-.319,.143,.142,.064);
      orb(head,ink,x,.017,-.346,.125,.123,.057);
      orb(head,eye,x,.011,-.391,.086,.088,.021);
      orb(head,ink,x,.005,-.41,.039,.06,.012);
      orb(head,shine,x-.022,.045,-.422,.023,.024,.01);
      tile(head,ink,side*.161,.136,-.364,.305,.054,.052,side*.29);
      for(let i=0;i<3;i++)tile(head,teal,side*(.247-i*.047),-.142-i*.023,-.29,.023,.058,.021,-side*.55);
    }
    add(head,new T3.ConeGeometry(.095,.19,4),gold,0,-.118,-.358).rotation.x=Math.PI;
    cap(head,ink,.284,.405,.425,.053);
    cap(head,gold,.301,.413,.415,.012);
    cap(head,ink,.422,.282,.237,.244);
    cap(head,plum,.36,.258,.246,.082);
    cap(head,gold,.402,.259,.259,.012);
    tile(head,bone,.185,.476,-.16,.14,.208,.018,-.29).rotation.y=-.54;
    tile(head,red,.19,.487,-.177,.06,.06,.014,.785).rotation.y=-.54;
    const arms = [-1,1].map(side=>{
      const sh = new T3.Group(); sh.position.set(side*.436,1.36,0); g.add(sh);
      orb(sh,ink,0,0,0,.163,.174,.182);
      orb(sh,coat,0,.025,0,.164,.159,.177);
      cap(sh,gold,-.064,.156,.15,.035);
      cap(sh,coat,-.292,.125,.092,.42);
      cap(sh,ink,-.485,.105,.12,.12);
      cap(sh,plum,-.556,.12,.128,.1);
      cap(sh,gold,-.604,.13,.13,.025);
      cap(sh,bone,-.649,.11,.125,.067);
      orb(sh,bone,0,-.754,0,.113,.119,.106);
      orb(sh,bone,-side*.092,-.729,-.059,.052,.088,.05);
      for(let i=-1;i<=1;i++)orb(sh,bone,i*.058,-.823,-.049,.044,.072,.06);
      return sh;
    });
    for (const group of [g,head,...arms]) LM.Art.bakeParts(group);
    g.userData = { head, arms };
    return g;
  }
  // ---------- the music box and what comes out of it ----------
  const V3 = (x, y, z) => new T3.Vector3(x, y, z), TAU = Math.PI * 2;
  const glow = (color, opacity) => new T3.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T3.AdditiveBlending, side: T3.DoubleSide, fog: false });
  const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new T3.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (g, mat, w, h, d, x, y, z) => put(g, new T3.BoxGeometry(w, h, d), mat, x, y, z);
  const tube = (g, mat, r1, r2, h, x, y, z, n = 14) => put(g, new T3.CylinderGeometry(r1, r2, h, n), mat, x, y, z);
  function musicBox() {
    const g = new T3.Group(), lid = new T3.Group(), crank = new T3.Group();
    const hide = lam(0x822440), deep = lam(0x3f1226), gold = lam(0xffbf46), steel = lam(0x201833);
    box(g, hide, .78, .4, .54, 0, .24, 0); box(g, steel, .84, .07, .6, 0, .05, 0); box(g, gold, .82, .035, .58, 0, .43, 0);
    for (const x of [-.37, .37]) for (const z of [-.25, .25]) { box(g, gold, .07, .4, .07, x, .24, z); put(g, new T3.SphereGeometry(.05, 8, 6), gold, x, .02, z); }
    for (const z of [-.275, .275]) { box(g, deep, .5, .25, .02, 0, .24, z); for (const x of [-.15, 0, .15]) box(g, gold, .07, .07, .03, x, .24, z).rotation.z = Math.PI / 4; }
    box(g, deep, .7, .02, .46, 0, .44, 0);
    box(lid, hide, .8, .11, .56, 0, .055, .28); box(lid, gold, .84, .03, .6, 0, .015, .28); box(lid, steel, .62, .05, .4, 0, .13, .28);
    lid.position.set(0, .45, -.28); LM.Art.bakeParts(lid);
    tube(crank, gold, .025, .025, .16, .06, 0, 0).rotation.z = Math.PI / 2; box(crank, gold, .035, .26, .05, .14, .1, 0);
    tube(crank, lam(0xe24348), .04, .04, .13, .2, .22, 0).rotation.z = Math.PI / 2; crank.position.set(.39, .25, 0); LM.Art.bakeParts(crank);
    LM.Art.bakeParts(g); g.add(lid, crank);
    const shine = put(g, new T3.ConeGeometry(.55, 1.3, 20, 1, true), glow(0xffd27a, .3), 0, 1.05, 0); shine.rotation.x = Math.PI; shine.visible = false;
    g.userData = { lid, crank, shine };
    return g;
  }
  // One prop per event. Simple shapes in the parlour's own gold, plum and steel.
  const MAKE = {
    gun() { const g = new T3.Group(), m = E.makeGun(2.3); m.position.set(0, -.05, .25); g.add(m); return g; },
    duck() {
      const g = new T3.Group(), steel = lam(0xc9d6dd), edge = lam(0xf6fbff), wood = lam(0x6b3a1f), gold = lam(0xe8b453);
      box(g, steel, .035, .3, .5, 0, 0, -.25); box(g, edge, .02, .05, .5, 0, -.17, -.25); box(g, lam(0x8fa1ad), .045, .05, .5, 0, .14, -.25);
      box(g, wood, .06, .1, .34, 0, .08, .17); for (const z of [.08, .17, .26]) box(g, gold, .07, .03, .03, 0, .08, z); tube(g, lam(0x241018), .035, .035, .04, 0, .07, -.43).rotation.z = Math.PI / 2;
      LM.Art.bakeParts(g); return g;
    },
    cake() {
      const g = new T3.Group(), rail = lam(0x9c2240);
      for (const [r, h, y, c] of [[.25, .15, .075, 0xf7b9d0], [.18, .13, .21, 0xfff4e6], [.045, .2, .37, 0xe24348]]) tube(g, lam(c), r, r, h, 0, y, 0, 18);
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9; put(g, new T3.SphereGeometry(.035, 8, 5), rail, .215 * Math.cos(a), .165, .215 * Math.sin(a)); }
      LM.Art.bakeParts(g);
      const spark = put(g, new T3.SphereGeometry(.05, 8, 6), new T3.MeshBasicMaterial({ color: 0xffe066 }), 0, .5, 0); g.userData.spark = spark;
      return g;
    },
    jury() {
      const g = new T3.Group(), wood = lam(0x7a431f), gold = lam(0xe8b453);
      // held at the origin, head at the far end of the handle with its striking face down
      tube(g, wood, .17, .17, .4, 0, 0, -.86); for (const y of [-.2, -.1, .1, .2]) tube(g, gold, Math.abs(y) > .15 ? .178 : .184, Math.abs(y) > .15 ? .178 : .184, .035, 0, y, -.86);
      tube(g, wood, .034, .046, .86, 0, 0, -.4).rotation.x = Math.PI / 2; put(g, new T3.SphereGeometry(.062, 10, 8), gold, 0, 0, .04); tube(g, gold, .05, .05, .05, 0, 0, -.66).rotation.x = Math.PI / 2;
      LM.Art.bakeParts(g); return g;
    },
    cuffs() {
      const g = new T3.Group(), steel = lam(0xb8c6d2);
      for (const s of [-1, 1]) { put(g, new T3.TorusGeometry(.15, .035, 8, 20), steel, s * .26, 0, 0); box(g, lam(0x59657a), .1, .12, .09, s * .26, -.15, 0); }
      for (let i = -1; i < 2; i++) put(g, new T3.TorusGeometry(.04, .014, 6, 10), steel, i * .065, 0, 0).rotation.y = i % 2 ? 0 : Math.PI / 2;
      LM.Art.bakeParts(g); return g;
    },
    dark() {
      const g = new T3.Group(); put(g, new T3.SphereGeometry(.2, 16, 12), new T3.MeshBasicMaterial({ color: 0xfff0b0 }), 0, .18, 0); tube(g, lam(0xc99a45), .09, .1, .16, 0, -.06, 0); tube(g, lam(0x241018), .06, .03, .06, 0, -.16, 0);
      put(g, new T3.SphereGeometry(.34, 14, 10), glow(0xffd27a, .3), 0, .18, 0); return g;
    },
    wire() {
      const g = new T3.Group(), red = lam(0xb92e3a), gold = lam(0xe8b453), ink = lam(0x1c1524);
      for (const x of [-.14, 0, .14]) { tube(g, red, .07, .07, .5, x, .1, 0).rotation.x = Math.PI / 2; for (const z of [-.24, .24]) tube(g, ink, .074, .074, .05, x, .1, z).rotation.x = Math.PI / 2; }
      box(g, gold, .46, .03, .09, 0, .17, .1); box(g, ink, .28, .08, .2, 0, .2, -.04); box(g, new T3.MeshBasicMaterial({ color: 0xff5a3a }), .18, .01, .09, 0, .245, -.04);
      const wires = WIRE.map((w, i) => { const t = put(g, new T3.TorusGeometry(.13, .016, 6, 16, Math.PI), new T3.MeshBasicMaterial({ color: w[1] }), (i - 1) * .1, .2, .17); t.rotation.y = Math.PI / 2; return t; });
      g.userData.wires = wires; return g;
    },
    host() {
      const g = new T3.Group(), gold = lam(0xd9a441), r = .62, h = 1.55;
      for (let i = 0; i < 14; i++) { const a = i * TAU / 14; tube(g, gold, .016, .016, h, Math.cos(a) * r, h / 2, Math.sin(a) * r, 6); const top = put(g, new T3.TorusGeometry(r, .016, 5, 12, Math.PI / 2), gold, 0, h, 0); top.rotation.y = a; }
      for (const y of [.02, .55, 1.1, h]) put(g, new T3.TorusGeometry(r, .026, 6, 28), gold, 0, y, 0).rotation.x = Math.PI / 2;
      put(g, new T3.TorusGeometry(.1, .022, 6, 14), gold, 0, h + r + .1, 0); LM.Art.bakeParts(g); return g;
    },
    saw() {
      const g = new T3.Group(), disc = new T3.Group(), steel = lam(0xcfdae1), pts = [];
      for (let i = 0; i < 48; i++) { const a = i * TAU / 48, r = i % 2 ? .46 : .56; pts.push(new T3.Vector2(Math.cos(a + (i % 2 ? 0 : .05)) * r, Math.sin(a + (i % 2 ? 0 : .05)) * r)); }
      put(disc, new T3.ExtrudeGeometry(new T3.Shape(pts), { depth: .03, bevelEnabled: false }), steel, 0, 0, -.015); tube(disc, lam(0xb92e3a), .17, .17, .05, 0, 0, 0, 18).rotation.x = Math.PI / 2;
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5; tube(disc, lam(0x3a4150), .035, .035, .034, Math.cos(a) * .3, Math.sin(a) * .3, 0, 10).rotation.x = Math.PI / 2; }
      LM.Art.bakeParts(disc); g.add(disc); g.userData.disc = disc; return g;
    },
  };
  MAKE.roul = MAKE.gun;
  const WIRE = [['Red', 0xff4a4a], ['Blue', 0x3f8cff], ['Yellow', 0xffd23f]];

  let V = null, UI = null, C = null; // what is drawn, the overlay, and the page's context from the last frame
  const COL = [0xff5a36, 0x3fd0e0, 0xffd23f, 0x7ed957, 0xb07cff, 0xff7eb6, 0xf4f4f4, 0x4f7cff, 0xff9f1c, 0x2ec4b6];
  const hexOf = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lam = c => new T3.MeshLambertMaterial({ color: c });
  const ease = (a, b, k) => a + (b - a) * Math.min(1, k);
  const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function build() {
    const root = new T3.Group(); root.name = 'Shuffle table';
    const wood = lam(0x5a3522), felt = lam(0x1f5a3a);
    put(root, new T3.LatheGeometry([[S.holeR, .7], [S.tableR, .7], [S.tableR + .07, .76], [S.tableR, .82], [S.holeR - .05, .82], [S.holeR - .05, .7]].map(([x, y]) => new T3.Vector2(x, y)), 48), wood);
    put(root, new T3.RingGeometry(S.holeR, S.tableR - .08, 48, 1), felt, 0, .825, 0).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; tube(root, wood, .06, .09, .7, Math.sin(a) * (S.tableR - .4), .35, Math.cos(a) * (S.tableR - .4), 8); }
    tube(root, lam(0x2a1a14), .6, .7, .25, 0, .125, 0, 20);
    // Inlaid lines, a padded rail and brass lozenges around the felt.
    const brass = lam(0xe4a747), rail = lam(0x581c31);
    for (const [r, w, mat] of [[.959, .025, brass], [1.72, .008, brass], [2.34, .012, brass], [2.485, .071, rail], [2.558, .012, brass]]) put(root, new T3.TorusGeometry(r, w, 6, 64), mat, 0, .834, 0).rotation.x = Math.PI / 2;
    const inlay = new T3.BoxGeometry(.09, .006, .09);
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; put(root, inlay, brass, Math.sin(a) * 1.59, .831, Math.cos(a) * 1.59).rotation.y = a + Math.PI / 4; }
    LM.Art.bakeParts(root);
    // Mortimer and his box turn together
    const spin = new T3.Group(), d = dealer(), mb = musicBox();
    d.position.y = -.2; mb.position.set(0, .84, -1.02); spin.add(d, mb); root.add(spin);
    const items = {};
    for (const k in MAKE) { const g = items[k] = MAKE[k](); g.visible = false; g.name = 'Shuffle ' + k; root.add(g); }
    // light from the ceiling: the seat it lands on is the seat in trouble
    const lights = [0, 1].map(() => {
      const g = new T3.Group(), cone = put(g, new T3.CylinderGeometry(.1, .82, 4.1, 28, 1, true), glow(0xffe2a6, .13), 0, 2.05, 0), pool = put(g, new T3.CircleGeometry(.82, 30), glow(0xffe2a6, .34), 0, .03, 0);
      pool.rotation.x = -Math.PI / 2; g.visible = false; g.userData = { cone, pool, on: 0, id: '' }; cone.material.color.setHex(0xffa76a); pool.material.color.setHex(0xff8f58); root.add(g); return g;
    });
    const links = []; for (let i = 0; i < 26; i++) { const m = put(root, CHAIN, lam(i % 2 ? 0xb8c6d2 : 0x8c9aa8)); m.visible = false; links.push(m); }
    E.scene.add(root);
    V = { root, spin, dealer: d, box: mb, items, lights, links, chairs: [], n: '', people: {}, slow: 0, low: {}, held: {}, later: [], fx: [], toss: null, knock: 0, beat: 0, look: V3(0, 1.1, 0), focus: V3(0, 1.2, 0), blade: { a: 0, p: V3(0, 2, 0) }, arc: null, sink: 0, note: 0, step: 0, fov: 70, dim: 0, flash: 0, fall: null, seen: '' };
  }
  const CHAIN = new T3.TorusGeometry(.045, .014, 5, 9);
  function seatsFor(n, s) {
    const key = n + ':' + s.rd; // a new table reseats everyone
    if (V.n === key) return;
    for (const c of V.chairs) V.root.remove(c);
    for (const id in V.people) V.root.remove(V.people[id].char);
    V.chairs = []; V.people = {}; V.fall = V.toss = null; V.low = {}; V.held = {}; V.later = [];
    for (let i = 0; i < n; i++) {
      const id = Object.keys(s.pl).find(k => s.pl[k].sq && s.pl[k].sq.st === i);
      const c = chair(id ? COL[(s.pl[id].cl | 0) % 10] : 0x6e1b2e), [x, z] = seat(i, n);
      c.position.set(x, 0, z); c.rotation.order = 'YXZ'; c.rotation.y = Math.atan2(-x, -z); c.userData = { id, tip: 0 };
      V.root.add(c); V.chairs.push(c);
    }
    V.n = key;
  }
  const seatOf = (s, id) => { const q = s.pl[id] && s.pl[id].sq; return q ? seat(q.st, s.sh ? s.sh.ns : 1) : null; };
  // a point r metres out from the middle towards somebody's chair
  const near = (s, id, r, y) => { const at = seatOf(s, id) || [0, 0]; return V3(at[0] / S.seatR * r, y, at[1] / S.seatR * r); };

  // ---------- the people ----------
  // what somebody is doing with their hands: [who they face, pointing or holding, a gun]
  function gesture(s, id) {
    const sh = s.sh, d = sh.d;
    if (!d || sh.s === 'pop') return ['', 0, 0];
    if (d.k === 'gun' && sh.s !== 'show') { if (d.t === id) return [d.v && d.v !== id ? d.v : V.aimed || '', 1, 1]; return [d.v || d.t, 0, 0]; }
    if (d.k === 'dark' && d.step === 'dark') return [(d.sec || {})[id] ? V.aimed || '' : '', (d.sec || {})[id] ? 1 : 0, (d.sec || {})[id] ? 1 : 0];
    if (d.k === 'roul' && sh.s === 'do' && d.t === id) return ['', 1, 1];
    if (d.votes && d.votes[id]) return [d.votes[id], 1, 0];          // voters point at who they want gone
    if (d.k === 'wire' && sh.s === 'do' && d.tip && d.tip[id] !== undefined) return [d.t, 1, 0];
    if (d.k === 'cake' && sh.s === 'do' && d.t === id) return ['', 1, 0];
    return [d.t || (d.pair || [])[0] || '', 0, 0];
  }
  function people(c, dt, t) {
    const s = c.s, sh = s.sh;
    for (const ch of V.chairs) {
      const id = ch.userData.id, p = s.pl[id], at = p && p.sq && seat(p.sq.st, sh.ns);
      if (!at) { ch.visible = false; continue; }
      const up = p.al === 1, out = ch.userData;
      // my own chair would only be in the way; an empty one goes over backwards and stays down, like whoever sat in it
      const held = V.held[id] > 0;
      if (up || held) { out.tip = 0; ch.visible = id !== c.id; } else { ch.visible = true; out.tip += dt; }
      const fell = Math.min(1, out.tip * out.tip * 6), hop = fell < 1 ? 0 : Math.max(0, .12 - (out.tip - .41) * .5) * Math.abs(Math.cos((out.tip - .41) * 16));
      ch.rotation.x = -1.5 * fell + hop; ch.position.y = .06 * fell; ch.position.x = at[0] * (1 + .1 * fell); ch.position.z = at[1] * (1 + .1 * fell);
      const look = c.look && c.look(id) || { color: COL[(p.cl | 0) % 10] };
      let m = V.people[id];
      if (!m || m.key !== String(look.key)) { if (m) V.root.remove(m.char); m = V.people[id] = { key: String(look.key), char: E.makeChar(look.color, look.opts), face: 0, kick: 0 }; V.root.add(m.char); }
      m.char.visible = up || held;
      if (!up && !held) {
        // the dead stay where they fell, and are there for anybody who comes in late
        if (E.ragdolls && !E.ragdolls.has(id) && p.sq.out) { E.ragdolls.spawn(id, look, [at[0] * 1.3, 0, at[1] * 1.3], at[2], null, 'body', true); }
        continue;
      }
      // a card dealt to them flies over from Mortimer
      const n = p.sq.h.length; if (m.n !== undefined && n > m.n && sh.s !== 'deal') for (let i = m.n; i < n; i++) dealTo(s, id, (i - m.n) * .12); m.n = n;
      const [who, arm, gun] = gesture(s, id), to = who && who !== id && seatOf(s, who), u = m.char.userData;
      const want = to ? turn(at[2], Math.atan2(-(to[0] - at[0]), -(to[1] - at[1]))) : 0;
      m.face = ease(m.face, clamp(want, -1.35, 1.35), dt * 9); m.kick = Math.max(0, m.kick - dt * 4);
      const armed = gun && !(V.toss && V.toss.to === id);   // it is still in the air
      if (gun && !m.gun) { m.gun = E.makeGun(1.25); m.gun.rotation.x = -Math.PI / 2; m.gun.position.set(0, -.35, -.06); (u.handR || u.armR || m.char).add(m.gun); }
      if (m.gun) { m.gun.visible = !!armed; if (gun && E.poseWeapon) E.poseWeapon(m.gun, dt); }
      m.char.position.set(at[0], 0, at[1]); m.char.rotation.y = at[2];
      m.swing = Math.max(0, (m.swing || 0) - dt * 2.4); m.scare = Math.max(0, (m.scare || 0) - dt * 1.1);
      E.animChar(m.char, 0, dt, m.swing, !!arm, { sit: 1, gun: gun && m.gun, kick: m.kick });
      if (!u.waist) continue;
      if (arm) u.waist.rotation.y += m.face; else { u.waist.rotation.y += m.face * .25; u.neck.rotation.y += m.face * .6; }
      const low = V.low[id] = Math.max(0, (V.low[id] || 0) - dt), down = m.down = ease(m.down || 0, low > 0 ? 1 : 0, dt * 22);
      u.waist.rotation.x -= 1.15 * down; u.body.position.y -= .3 * down;
      // whoever is in danger shakes a little; down the barrel of a gun the hands go up; the others lean away from a death
      const dd = sh.d, hot0 = dd && sh.s === 'do' && dd.hot.includes(id), up0 = m.up = ease(m.up || 0, dd && sh.s === 'do' && dd.v === id && dd.t !== id || held ? 1 : 0, dt * 9), wins = sh.s === 'done';
      if (hot0) u.waist.rotation.z += Math.sin(t * 47 + at[0]) * .02;
      const raise = (k, a, wide, bend) => { for (const [arm, el, side] of [[u.armL, u.elbL, -1], [u.armR, u.elbR, 1]]) { arm.rotation.x = ease(arm.rotation.x, a, k); arm.rotation.y = ease(arm.rotation.y, 0, k); arm.rotation.z = ease(arm.rotation.z, side * wide, k); el.rotation.x = ease(el.rotation.x, bend, k); } };
      if (up0 > .01) raise(up0, 2.65 + Math.sin(t * 31) * .03, .32, .25);
      if (m.scare > 0) { const k = Math.min(1, m.scare * 1.6); u.waist.rotation.x += .3 * k; raise(k * .85, 1.75, -.25, 1.5); }
      if (wins) { raise(1, 2.5 + Math.sin(t * 9) * .35, .3, .2); u.body.position.y += Math.abs(Math.sin(t * 9)) * .07; }
    }
  }
  // somebody is out: the body is thrown by whatever did it
  function thrown(s, id, how, by) {
    const at = seatOf(s, id), m = V.people[id];
    V.held[id] = 0;
    if (!at) return;
    const from = by && by !== '?' && seatOf(s, by), out = Math.hypot(at[0], at[1]) || 1, look = C.look && C.look(id) || { color: COL[(s.pl[id].cl | 0) % 10] };
    let x = at[0] / out, z = at[1] / out;
    if (from && by !== id) { const l = Math.hypot(at[0] - from[0], at[1] - from[1]) || 1; x = (x + (at[0] - from[0]) / l) / 2; z = (z + (at[1] - from[1]) / l) / 2; }
    const power = { cake: 9, wire: 9, saw: 5, jury: 2.5, host: 1, gun: 5.5, caught: 5.5 }[how] || 4.5, lift = { cake: 7, wire: 7, jury: 1, host: .5, saw: 5 }[how] || 2.6;
    if (E.ragdolls) { E.ragdolls.spawn(id, look, [at[0], 0, at[1]], at[2], null, 'g', true, m && m.char); E.ragdolls.push(id, x * power, lift, z * power); }
    if (m) m.char.visible = false;
    const head = [at[0], 1.15, at[1]];
    if (how !== 'gun' && how !== 'cake' && how !== 'wire') E.fx('poof', head);
    for (const k in V.people) if (k !== id) V.people[k].scare = .9;
    V.slow = 1.1; V.victim = V3(at[0] * .9, .95, at[1] * .9);
  }

  // ---------- one frame ----------
  function frame(c) {
    const s = c.s;
    if (!s || s.mode !== 'shuf' || !s.sh) { if (V) V.root.visible = false; if (UI) UI.root.style.display = 'none'; return; }
    if (!V) build();
    V.root.visible = true;
    const sh = s.sh, d = sh.d, rem = c.rem, t = performance.now() / 1000, snd = c.snd;
    C = Object.assign(C || {}, c);
    V.slow = Math.max(0, V.slow - c.dt);
    const dt = c.dt * (V.slow > 0 ? .35 : 1);
    seatsFor(sh.ns, s);
    people(c, dt, t);
    const D = V.dealer, u = D.userData, B = V.box.userData, stage = sh.s;
    const star = d && (d.v || d.t) || '', at = star && seatOf(s, star);
    const came = stage === 'pop' ? clamp(1 - rem / S.pop, 0, 1) : 1, known = d && (stage !== 'pop' || came > .5);
    // Mortimer winds the box, then watches whoever it is about; he ducks under the table for the saw and whenever a gun is pointed
    // he spins at one speed, then runs down so that he comes to rest facing exactly who it is for
    let pace = 0;
    const W0 = 7, facing = id => { const p = seatOf(s, id); return p ? Math.atan2(-p[0], -p[1]) : 0; };
    if (stage === 'wind') {
      if (sh.to && sh.to !== '-') {
        if (!V.stop || V.stop.to !== sh.to) {
          const from = V.spin.rotation.y, R = Math.max(.3, rem); let far = turn(from, facing(sh.to)); while (far < W0 * R / 3) far += TAU;
          V.stop = { to: sh.to, from, far, R };
        }
        const q = V.stop, k = clamp(1 - rem / q.R, 0, 1); // a curve that starts at his speed and ends at rest on them
        V.spin.rotation.y = q.from + q.far * k * k * (3 - 2 * k) + W0 * q.R * k * (1 - k) * (1 - k); pace = clamp((q.far * 6 * k * (1 - k) / (W0 * q.R)) + (1 - k) * (1 - 3 * k), 0, 1);
      } else { V.spin.rotation.y += c.dt * W0; pace = 1; }
    } else {
      V.stop = stage === 'pop' ? V.stop : null;
      // two people in it: he looks from one to the other
      const look = d && d.pair && known ? facing(d.pair[Math.floor(t / 1.3) % 2]) : stage === 'pop' && V.stop ? facing(V.stop.to) : known && at ? facing(star) : V.spin.rotation.y + (d && d.k === 'dark' ? 1.5 : .2);
      V.spin.rotation.y += turn(V.spin.rotation.y, look) * Math.min(1, dt * 4.5);
    }
    V.sink = ease(V.sink, d && stage === 'do' && (d.k === 'saw' || d.k === 'gun' && d.step === 'aim') ? 1 : 0, dt * 7);
    V.spin.position.y = -V.sink * 2.2;
    if (stage === 'wind') B.crank.rotation.x += dt * (14 * pace + .6);
    B.lid.rotation.x = ease(B.lid.rotation.x, stage === 'pop' || stage === 'do' && !(d && d.k === 'saw') ? -1.9 : 0, dt * (stage === 'pop' ? 16 : 5));
    B.shine.visible = stage === 'pop';
    u.arms[1].rotation.x = stage === 'wind' ? .75 + Math.sin(B.crank.rotation.x) * .3 : ease(u.arms[1].rotation.x, known && stage === 'do' ? d.k === 'jury' ? 1.1 + V.knock * .7 : 1.35 : .1, dt * (d && d.k === 'jury' ? 18 : 6));
    u.arms[0].rotation.x = ease(u.arms[0].rotation.x, stage === 'draft' ? .9 : .05, dt * 4);
    V.wink = Math.max(0, (V.wink || 0) - dt); V.glee = Math.max(0, (V.glee || 0) - dt);
    u.head.rotation.z = Math.sin(t * 1.7) * .06 + (V.wink > 0 ? .42 * Math.sin(Math.min(1, V.wink) * Math.PI) : 0); u.head.rotation.x = stage === 'pop' ? .18 : 0; D.position.y = -.2 + Math.sin(t * 2) * .02 + (V.glee > 0 ? Math.abs(Math.sin(t * 15)) * .05 : 0);   // he laughs when somebody goes
    // the tune slows down with him
    const ids = seatedIds(s);
    if (stage === 'wind' && ids.length) {
      V.note -= c.dt;
      if (V.note <= 0) {
        V.note = .1 + .3 * Math.pow(1 - pace, 1.6); V.step++;
        snd.play('sh_note', .75, 0, Math.pow(2, TUNE[V.step % TUNE.length] / 12) * (1 - .1 * (1 - pace)));
      }
    } else V.note = 0;
    // one steady light comes up on whoever it is about, once he has stopped, and goes down again after
    const lit = !d || stage === 'show' || d.k === 'dark' && d.step !== 'guess' ? [] : d.pair ? known ? d.pair : [d.pair[0]] : star ? [star] : [];
    V.lights.forEach((l, i) => {
      const q = l.userData, p = lit[i] && seatOf(s, lit[i]);
      if (p && q.id !== lit[i] && q.on < .05) q.id = lit[i];
      q.on = ease(q.on, p && q.id === lit[i] ? 1 : 0, c.dt * 7);
      const o = q.id && seatOf(s, q.id); l.visible = q.on > .01 && !!o; if (!o) return;
      l.position.set(o[0], 0, o[1]); q.cone.visible = q.id !== c.id; q.cone.material.opacity = .13 * q.on; q.pool.material.opacity = .34 * q.on;
    });
    props(c, dt, t, came, star);
    chain(s, t); effects(c.dt, dt);
    V.dim = ease(V.dim, d && d.k === 'dark' && d.step === 'dark' && stage === 'do' ? 1 : 0, c.dt * 7); V.flash = Math.max(0, V.flash - c.dt * 5);
    sounds(c, star);
    renderUI(c);
  }
  const TUNE = [0, 7, 3, 10, 12, 10, 7, 3, 8, 12, 7, 5, 3, 7, 2, -1];
  function props(c, dt, t, came, star) {
    const s = c.s, sh = s.sh, d = sh.d, rem = c.rem, stage = sh.s;
    for (const k in V.items) V.items[k].visible = false;
    V.knock = 0;
    if (V.fall) { V.fall.t += dt; if (V.fall.t > 1.9) V.fall = null; else gavel(s, V.fall); }
    if (!d) return;
    if (V.toss) {
      // the gun goes over the table to its new owner
      const q = V.toss, o = V.items.gun, k = Math.min(1, (q.t += dt) / .45), a = near(s, q.from, 2.75, 1.2), b = near(s, q.to, 2.75, 1.2);
      o.visible = true; o.scale.setScalar(.55); o.position.lerpVectors(a, b, k); o.position.y += Math.sin(k * Math.PI) * .75; o.rotation.set(k * 12, k * 7, 0);
      if (k >= 1) { V.toss = null; c.snd.play('knife_hit', .25, 0, 1.6); }
    }
    const g = V.items[d.k], u = g.userData, mouth = V3(0, .84 + .5, -1.02).applyAxisAngle(V3(0, 1, 0), V.spin.rotation.y);
    if (!(V.fall && d.k === 'jury')) g.scale.setScalar(1);
    if (stage === 'pop') {
      // it rises out of the box, turning, and grows as it comes
      const k = came < .7 ? 1 - Math.pow(1 - came / .7, 3) : 1, small = d.k === 'host' ? .45 : 1;
      g.visible = true; g.position.copy(mouth); g.position.y += k * (d.k === 'host' ? .35 : .75) + Math.sin(t * 3) * .03; g.rotation.set(0, t * 2.4, 0); g.scale.setScalar((.15 + .95 * k) * small);
      V.from = g.position.clone(); V.arc = null; V.blade.key = ''; return;
    }
    const go = Math.min(1, dt * 8);
    if (d.k === 'gun' || d.k === 'roul' || d.k === 'dark' || d.k === 'cuffs') return; // in somebody's hand, or gone with the light
    if (d.k === 'duck') {
      const b = V.blade, key = d.i + ':' + d.n + ':' + d.t;
      if (stage === 'show') { if (V.stuck) { g.visible = true; g.position.copy(V.stuck); g.rotation.set(-.9, b.yaw || 0, 0); } return; }
      if (b.key !== key) { b.key = key; b.cut = null; b.r = d.n ? 3.3 : .7; b.a = Math.atan2(g.position.x, g.position.z); V.stuck = null; }
      const to = near(s, d.t, S.seatR, 1.28);
      if (rem > d.cue) {
        // it circles over the table until it has chosen its moment
        b.a += dt * 4.2; b.r = ease(b.r, 1.75, dt * 3); b.p.set(Math.sin(b.a) * b.r, 1.95 + Math.sin(t * 5) * .1, Math.cos(b.a) * b.r); b.cut = null;
      } else {
        if (!b.cut) { b.cut = b.p.clone(); c.snd.play('bb_swing', .9, 0, 1 + d.n * .08); }
        const k = clamp((d.cue - rem) / d.rx, 0, 1.15); b.p.lerpVectors(b.cut, to, k); b.yaw = Math.atan2(b.cut.x - to.x, b.cut.z - to.z);
      }
      g.visible = true; g.position.copy(b.p); g.rotation.order = 'YXZ'; g.rotation.set(t * 22, b.yaw || b.a, 0); g.scale.setScalar(1.25);
      return;
    }
    if (d.k === 'cake') {
      if (stage === 'show') return;
      const to = near(s, d.t, 2.35, .84);
      g.visible = true;
      if (V.arc) { V.arc.t += dt / .34; const k = Math.min(1, V.arc.t); g.position.lerpVectors(V.arc.from, to, k); g.position.y += Math.sin(k * Math.PI) * 1.1; g.rotation.set(k * TAU, 0, 0); if (k >= 1) { V.arc = null; c.snd.play('md_set', .5); } }
      else { g.position.lerp(to, go); g.rotation.set(0, g.rotation.y, 0); g.scale.setScalar(1 + .05 * Math.sin(t * (8 + d.age * 2))); }
      u.spark.scale.setScalar(.8 + Math.random() * 1.1);
      return;
    }
    if (d.k === 'jury') {
      if (V.fall) { g.visible = true; return; }
      if (stage !== 'do') return;
      // Mortimer holds it and calls for order: up slowly, down hard on the felt
      const beat = (t % 1.5) / 1.5, k = V.knock = beat < .62 ? Math.sin(beat / .62 * Math.PI / 2) : Math.max(0, 1 - Math.pow((beat - .62) / .1, 2)), hand = V3(.66, 1.2, -.42).applyAxisAngle(V3(0, 1, 0), V.spin.rotation.y);
      g.visible = true; g.position.copy(hand); g.rotation.order = 'YXZ'; g.rotation.set(.9 * k, V.spin.rotation.y, 0); g.scale.setScalar(1.45);
      if (beat > .72 && V.beat <= .72) { const h = V3(.66, .85, -1.67).applyAxisAngle(V3(0, 1, 0), V.spin.rotation.y); c.snd.play('impact_wood', .8, 0, .8); E.effects.slam(h.toArray(), .22); }
      V.beat = beat;
      return;
    }
    if (d.k === 'wire') {
      if (stage !== 'do') return;
      g.visible = true; g.position.lerp(near(s, d.t, 2.15, .84), go); const a = seatOf(s, d.t); g.rotation.set(0, Math.atan2(a[0], a[1]), 0); g.scale.setScalar(1.35);
      return;
    }
    if (d.k === 'host') {
      const a = near(s, d.t, S.seatR, 0), dead = (sh.r.l || []).some(r => r[0] === d.t && died(r[1]));
      g.visible = stage === 'do' || stage === 'show'; V.cage = stage === 'do' ? Math.min(1, (V.cageKey === d.i ? V.cage : 0) + dt * 2.6) : V.cage; V.cageKey = d.i;
      g.position.set(a.x, stage === 'do' ? 4 * Math.pow(1 - V.cage, 2) : dead ? -Math.pow((S.dead - rem) * 2.2, 2) : Math.pow((S.show - rem) * 1.6, 2), a.z); g.rotation.set(0, t * .1, 0);
      return;
    }
    if (d.k === 'saw' && d.pair) {
      if (stage !== 'do') return;
      const a = near(s, d.pair[0], S.seatR, 1.15), b = near(s, d.pair[1], S.seatR, 1.15); V.bal = ease(V.balKey === d.i ? V.bal : 0, d.bal, dt * 12); V.balKey = d.i;
      const k = .5 + V.bal * .42; g.visible = true; g.position.lerpVectors(a, b, k); g.position.x += Math.sin(t * 61) * .012; g.rotation.order = 'YXZ'; g.rotation.set(-.55, Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2, 0); u.disc.rotation.z = -t * 26; g.scale.setScalar(1.35);
    }
  }
  // the sentence: the gavel grows until it reaches the chair, goes up, and comes down head first
  function gavel(s, f) {
    const g = V.items.jury, to = seatOf(s, f.id); if (!to) return;
    const up = Math.min(1, f.t / .42), down = clamp((f.t - .42) / .14, 0, 1), rest = f.t - .56, off = clamp((f.t - 1.5) / .4, 0, 1);
    const spring = rest > 0 ? (f.soft ? .55 * Math.sin(Math.min(1, rest / .5) * Math.PI) : .1 * Math.max(0, 1 - rest * 5) * Math.abs(Math.sin(rest * 26))) : 0;
    g.visible = true; g.scale.setScalar((1.45 + 2.4 * (1 - Math.pow(1 - up, 3))) * (1 - off)); g.position.set(0, 1.2 + (f.soft ? .75 : 0), 0); g.rotation.order = 'YXZ';
    g.rotation.set(.98 * (1 - Math.pow(1 - up, 2)) * (1 - down * down) + spring, Math.atan2(-to[0], -to[1]), 0);
  }
  // ---------- effects ----------
  // V.fx: things with a short life, { o, t, life, step(k, o) }. later(): something that happens when the blow lands.
  const later = (sec, fn) => { if (sec <= 0) fn(); else V.later.push([sec, fn]); };
  const show3 = (o, life, step) => { V.root.add(o); V.fx.push({ o, t: 0, life, step }); step(0, o); return o; };
  function effects(real, dt) {
    for (const id in V.held) V.held[id] = Math.max(0, V.held[id] - dt);
    for (let i = V.later.length - 1; i >= 0; i--) if ((V.later[i][0] -= dt) <= 0) V.later.splice(i, 1)[0][1]();
    for (let i = V.fx.length - 1; i >= 0; i--) {
      const f = V.fx[i]; f.t += real;
      if (f.t < f.life) { if (f.t > 0) f.step(f.t / f.life, f.o); continue; }
      V.root.remove(f.o); f.o.traverse(m => { if (m.geometry && !m.geometry.keep) m.geometry.dispose(); if (m.material && m.material.dispose) m.material.dispose(); }); V.fx.splice(i, 1);
    }
  }
  function ring(p, color, size = 1, life = .55, flat) { const m = new T3.Mesh(new T3.TorusGeometry(.5, .035, 6, 36), glow(color, .9)); m.position.copy(p); if (flat) m.rotation.x = Math.PI / 2; show3(m, life, (k, o) => { o.scale.setScalar(size * (.3 + 2.1 * Math.sqrt(k))); o.material.opacity = .9 * (1 - k); if (!flat) o.quaternion.copy(E.camera.quaternion); }); }
  // a bright arc from one person to another, drawn from its start to its end and then fading
  function arc(a, b, color, high = .8, life = .8) {
    const mid = a.clone().lerp(b, .5); mid.y += high; const curve = new T3.QuadraticBezierCurve3(a, mid, b), g = new T3.Group();
    for (const [r, o] of [[.02, 1], [.06, .35]]) g.add(new T3.Mesh(new T3.TubeGeometry(curve, 28, r, 6), glow(color, o)));
    show3(g, life, k => g.children.forEach((m, i) => { const n = m.geometry.index.count, e = Math.floor(n * Math.min(1, k * 3)), from = Math.floor(n * clamp(k * 3 - 1.4, 0, 1)); m.geometry.setDrawRange(from - from % 3, Math.max(0, e - from)); m.material.opacity = (i ? .35 : 1) * (1 - k * .4); }));
  }
  function dealTo(s, id, wait) {
    const back = new T3.Mesh(new T3.BoxGeometry(.2, .29, .008), new T3.MeshLambertMaterial({ color: 0x8e2440, emissive: 0x3a0c18 })), edge = new T3.Mesh(new T3.BoxGeometry(.225, .315, .005), lam(0xf3e7cf)); back.add(edge);
    const a = V3(0, 1.35, 0), b = near(s, id, 2.75, 1.05); back.visible = false; show3(back, .5, (k, o) => { o.visible = k > 0; o.position.lerpVectors(a, b, k); o.position.y += Math.sin(k * Math.PI) * .45; o.rotation.set(k * 9, k * 5, 0); }); V.fx[V.fx.length - 1].t = -wait;
  }
  // What a card did, over the head of whoever it happened to, where the whole table is looking. to: it flies there first.
  function callout(key, id, text, to, big) {
    if (!UI || !art[key]) return;
    const el = document.createElement('div'); el.className = 'q-pop' + (big ? ' big' : '');
    el.innerHTML = '<div class="q-ic">' + art[key] + '</div>' + (text ? '<b>' + esc(text) + '</b>' : ''); UI.pops.appendChild(el);
    // only one at a time over each head, the newest lowest
    for (const q of UI.pop) if (q.at === (to || id)) q.lift++;
    UI.pop.push({ el, from: to ? id : '', at: to || id, t: 0, life: big ? 2.3 : 1.7, lift: 0 });
    if (UI.pop.length > 14) { UI.pop[0].el.remove(); UI.pop.shift(); }
  }
  const GOLD = 0xffd27a;
  // cards and trinkets that save somebody
  const SAVED = {
    plate(s, id, by) {
      // a serving cover slams down over them, takes the blow, and is thrown off
      const g = new T3.Group(), steel = lam(0xc4d2dc), at = near(s, id, S.seatR, 0), from = by && seatOf(s, by), yaw = from ? Math.atan2(from[0] - at.x, from[1] - at.z) : Math.atan2(-at.x, -at.z);
      put(g, new T3.SphereGeometry(.66, 22, 12, 0, TAU, 0, Math.PI / 2), steel).scale.y = 1.95; put(g, new T3.TorusGeometry(.68, .045, 8, 30), lam(0xe8b453)).rotation.x = Math.PI / 2; put(g, new T3.SphereGeometry(.09, 10, 8), lam(0xe8b453), 0, 1.36, 0);
      g.position.copy(at); show3(g, 1.5, k => { const drop = Math.min(1, k / .07), off = clamp((k - .68) / .32, 0, 1); g.position.y = .42 + 1.6 * (1 - drop * drop) + off * 1.9; g.rotation.set(Math.sin(k * 60) * .05 * Math.max(0, 1 - k * 3) + off * 1.6, yaw, off * 1.2); g.scale.setScalar(1 - .8 * off * off); });
      const hit = V3(at.x + Math.sin(yaw) * .66, 1.15, at.z + Math.cos(yaw) * .66); E.effects.sparks(hit.toArray(), 26, 9); E.effects.glint(hit.toArray(), 1.7, 2, true); ring(hit, 0xbfe6ff, 1); C.snd.play('impact_metal', 1, 0, .8); C.snd.play('bb_shield', .8);
    },
    mirror(s, id, by) {
      const g = new T3.Group(), at = near(s, id, 2.72, 1.3), from = by && seatOf(s, by), yaw = from ? Math.atan2(from[0] - at.x, from[1] - at.z) : Math.atan2(-at.x, -at.z);
      put(g, new T3.CircleGeometry(.4, 30), new T3.MeshBasicMaterial({ color: 0xbfeaff, side: T3.DoubleSide })); put(g, new T3.TorusGeometry(.42, .05, 8, 32), lam(0xe8b453)); tube(g, lam(0xe8b453), .035, .05, .42, 0, -.62, 0);
      const shine = put(g, new T3.PlaneGeometry(.12, .74), glow(0xffffff, .8), -.2, 0, .02); shine.rotation.z = -.5;
      g.position.copy(at); g.rotation.y = yaw; show3(g, 1.3, k => { g.scale.setScalar(k < .1 ? k * 10 * 1.15 : k > .8 ? Math.max(.01, (1 - k) * 5) : 1); shine.position.x = -.3 + .6 * clamp(k * 2.4, 0, 1); });
      E.effects.glint(at.toArray(), 1.8, 2, true); if (from) arc(at, near(s, by, S.seatR, 1.15), 0xbfeaff, .15, .6); C.snd.play('bb_shatter', .8, 0, 1.3); C.snd.play('bb_shine', .9);
    },
    nine(s, id) { const at = near(s, id, S.seatR, 1.1); for (let i = 0; i < 3; i++) later(i * .14, () => ring(V3(at.x, .5 + i * .5, at.z), 0xff6f91, 1.1, .6, true)); E.effects.sparks(at.toArray(), 16, 5, 0xff8fb0); C.snd.play('bb_power', .9, 0, 1.2); },
    second(s, id) { const at = near(s, id, S.seatR, .4); for (let i = 0; i < 14; i++) { const a = i * .9; E.effects.puff([at.x + Math.cos(a) * .55, .3 + i * .1, at.z + Math.sin(a) * .55], [-Math.sin(a) * 2.2, 1.6, Math.cos(a) * 2.2], .5, .8, 0x8ff0dd, .7, { delay: i * .035 }); } ring(V3(at.x, 1, at.z), 0x8ff0dd, 1.2); C.snd.play('wn_boing', .5, 0, 1.4); C.snd.play('dash', .8); },
  };
  // the attack itself, the same whether it kills or is stopped. land() runs when it arrives.
  function strike(s, d, id, how, by, saved, land) {
    const snd = C.snd, k = how === 'shards' || how === 'cuffs' || how === 'ribbon' ? how : d && d.k, head = near(s, id, S.seatR, 1.2), shooter = k === 'gun' ? d.t : by && by !== '?' ? by : '';
    if (k === 'jury') { V.fall = { t: 0, id, soft: saved }; V.held[id] = saved ? 0 : .6; return later(.56, () => { snd.play('trap_crush', 1); snd.play('impact_wood', 1, 0, .5); E.effects.slam([head.x, saved ? 1 : .05, head.z], 1.5); C.shake(.6); land(); }); }
    if (k === 'gun' || k === 'dark' && how !== 'caught' || k === 'roul') {
      snd.play('revolver', 1);
      if (shooter && shooter !== id && seatOf(s, shooter)) { const a = near(s, shooter, 2.6, 1.3); E.effects.shot(a.toArray(), head.toArray(), true); E.effects.puff(a.toArray(), [0, .8, 0], .8, 1.3, 0xcfc8ba, .5); if (V.people[shooter]) V.people[shooter].kick = 1; }
      else { E.effects.glint([head.x, 1.45, head.z], 1.2, 2); if (V.people[id]) V.people[id].kick = 1; }
      if (!saved) E.effects.sparks(head.toArray(), 10, 4, 0xf0e0c0, false); C.shake(.3); return land();
    }
    if (k === 'cake' || k === 'wire') { snd.play('boom', 1); if (k === 'cake') for (let i = 0; i < 12; i++) E.effects.puff(head.toArray(), [Math.cos(i * 2.4) * 5, 2 + i % 4, Math.sin(i * 2.4) * 5], .5, .9, i % 2 ? 0xffb9d6 : 0xfff3e2, .95, { rise: -9, drag: 1 }); E.effects.blast(head.toArray()); C.shake(.55); return land(); }
    if (k === 'duck') { V.stuck = near(s, id, saved ? S.seatR - .62 : S.seatR + .25, 1.1); snd.play('knife_hit', 1); E.effects.sparks(V.stuck.toArray(), 12, 5, 0xe8f2ff); C.shake(.3); return land(); }
    if (k === 'saw') { snd.play('knife_hit', 1); snd.play('wn_grind', .7, 0, 1.6); E.effects.sparks(head.toArray(), 40, 9); C.shake(.4); return land(); }
    if (k === 'host') { snd.play('wn_fall', 1); E.effects.slam([head.x, .05, head.z], 1.1); C.shake(.3); return land(); }
    if (how === 'cuffs' || how === 'ribbon') { const a = by && seatOf(s, by) || (s.sh.r && s.sh.r.l.length > 1 && seatOf(s, s.sh.r.l[0][0])); if (a) arc(V3(a[0], 1.1, a[1]), head, how === 'ribbon' ? 0x9b6bff : 0xc8d6e2, .5); snd.play(how === 'ribbon' ? 'bb_curse' : 'impact_metal', .9); return later(.25, land); }
    if (how === 'shards') { snd.play('bb_shatter', 1); E.effects.sparks(head.toArray(), 30, 8, 0xbfeaff); E.effects.glint(head.toArray(), 2, 2, true); C.shake(.3); return later(.12, land); }
    snd.play('revolver', 1); E.effects.glint(head.toArray(), 1.4, 2); land();
  }
  // the chain between two cuffed players, sagging over the table
  function chain(s, t) {
    const sh = s.sh, c = sh.cuff, on = c && !(sh.s === 'pop' && sh.d && sh.d.k === 'cuffs') && s.pl[c[0]] && s.pl[c[1]], n = V.links.length;
    const a = on && near(s, c[0], 2.95, .98), b = on && near(s, c[1], 2.95, .98);
    V.links.forEach((m, i) => {
      m.visible = !!on; if (!on) return;
      const k = (i + .5) / n, len = a.distanceTo(b); m.scale.setScalar(Math.max(1, len / n / .078)); m.position.lerpVectors(a, b, k); m.position.y += -Math.sin(k * Math.PI) * .12 + (k > .1 && k < .9 ? .06 : 0) + Math.sin(t * 2 + i) * .004; m.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, i % 2 ? Math.PI / 2 : 0); m.rotation.x = i % 2 ? Math.PI / 2 : 0;
    });
  }
  // ticking, heartbeats and grinding while something is going on
  function sounds(c) {
    const d = c.s.sh.d;
    if (!d || c.s.sh.s !== 'do') { V.tick = 0; return; }
    V.tick -= c.dt; if (V.tick > 0) return;
    const mine = d.hot.includes(c.id);
    if (d.k === 'cake') { V.tick = Math.max(.1, .5 - d.age * .032); c.snd.play('tick', mine ? .75 : .5, 0, 1 + d.age * .05); }
    else if (d.k === 'saw') { V.tick = .9; c.snd.play('wn_grind', .35 + Math.abs(d.bal) * .4, 0, 1.2 + Math.abs(d.bal) * .5); }
    else if (d.k === 'gun' && d.step === 'aim') { V.tick = .62; c.snd.play('heart', mine ? 1 : .55); }
    else if (d.k === 'dark' && d.step === 'dark') { V.tick = .95; c.snd.play('heart', .8); }
    else if (c.rem < 4 && d.k !== 'duck') { V.tick = c.rem < 2 ? .3 : .6; c.snd.play('tick', .5, 0, 1.15); }
    else V.tick = .1;
  }
  function camera(cam, c) {
    const s = c.s;
    if (!V || !s || !s.sh) return;
    const sh = s.sh, d = sh.d, me = s.pl[c.id], at = seatOf(s, c.id), here = me && me.al === 1 && at;
    const star = d && (d.v || d.t), to = star && seatOf(s, star), known = sh.s !== 'pop' || c.rem < S.pop * .5;
    const goal = V.slow > 0 && V.victim ? V.victim.clone() : d && d.k === 'duck' && sh.s === 'do' ? V.blade.p.clone().multiplyScalar(.6)
      : d && d.k === 'saw' && sh.s === 'do' ? V.items.saw.position.clone() : d && d.v === c.id && d.t !== c.id && sh.s === 'do' && seatOf(s, d.t) ? near(s, d.t, S.seatR * 1.6, 1.3) // down the barrel
      : to && known && star !== c.id ? V3(to[0], 1, to[1]) : V3(0, 1.45, 0);
    V.focus.lerp(goal, Math.min(1, c.dt * (V.slow > 0 ? 7 : 3)));
    let pos;
    if (here) {
      const x = at[0] / S.seatR, z = at[1] / S.seatR;
      // over my own shoulder, close enough that whatever comes at me comes at the camera
      pos = V3(x * 4.5 + z * .62, 2.12 - (V.people[c.id] && V.people[c.id].down || 0) * .7, z * 4.5 - x * .62);
      V.look.lerp(V3(V.focus.x * .5 + x * .25, 1.02 + (V.focus.y - 1) * .4, V.focus.z * .5 + z * .25), 1 - Math.exp(-c.dt * 6));
    } else {
      const a = performance.now() / 9000;
      pos = V3(Math.sin(a) * 6.2, 3.5, Math.cos(a) * 6.2);
      V.look.lerp(V3(V.focus.x * .45, .9, V.focus.z * .45), Math.min(1, c.dt * 3));
    }
    cam.position.copy(pos); cam.lookAt(V.look);
    cam.rotation.z += c.shake[2] || 0; cam.rotation.y += c.shake[0] || 0; cam.rotation.x += c.shake[1] || 0;
    // lean in when a gun is pointed, when the box opens and when somebody goes
    const want = V.slow > 0 ? 56 : d && d.k === 'gun' && d.step === 'aim' && sh.s === 'do' ? (d.v === c.id ? 44 : 58) : sh.s === 'pop' ? 62 : 72;
    if (Math.abs(cam.fov - want) > .05) { cam.fov += (want - cam.fov) * Math.min(1, c.dt * 4); cam.updateProjectionMatrix(); }
  }

  // ---------- the page overlay ----------
  // Inked miniatures for cards and trinkets: background, filled shape, line work.
  const prints = {
    plate: ['#405484', 'M13 39h64l-6 6H19zM19 37Q20 14 45 14Q70 14 71 37zM40 14V8h10v6', 'M28 30q1-7 10-9m25-9 6-6'],
    mirror: ['#642c68', 'M54 33l15 15-6 5-15-16C15 54 13 3 41 5Q65 6 54 33Z', 'M31 26 43 13m-6 18 12-13'],
    swap: ['#754084', 'M10 19 29 6v8h39v9H29v8zM80 37 61 50v-8H22v-9h39v-8z', 'M38 18h23M28 37h23'],
    dud: ['#4d5a3a', 'M14 20h38q20 0 24 9-4 9-24 9H14zM8 18h7v22H8z', 'M52 20v18M22 26h20M62 8l6 6m8-8-4 9m10 0-8 3'],
    thief: ['#8e432c', 'M32 6h26l-7 12C85 41 60 49 45 49S5 41 39 18z', 'M35 18h20m-4 10q-16-5-10 3l8 3q5 8-10 5m6-14v18'],
    wink: ['#185480', 'M8 28Q26 6 42 28Q26 46 8 28ZM50 26q16 10 32 0l-2 6q-14 9-28 0z', 'M25 20a8 8 0 1 0 .1 0M55 34l-3 6m14-4v7m11-9 4 5'],
    nine: ['#b13c50', 'M20 8l16 8h17L69 8l-2 24Q45 63 22 32z', 'M30 26l8 2m13 0 8-2M40 33l5 3 5-3M10 30l10 3m48 0 11-3'],
    sock: ['#136e71', 'M36 5h20v24q0 6 8 9l8 4q5 9-6 9H46q-10-2-10-12z', 'M36 13h20M36 19h20M40 50q-2-8 6-10'],
    pockets: ['#5b4a7c', 'M14 10h62v26Q72 50 45 50T14 36z', 'M14 18h62M24 18v10q10 8 20 0V18m6 0v10q10 8 16 0V18'],
    echo: ['#96413a', 'M45 6q18 2 18 28l7 8H20l7-8Q27 8 45 6ZM39 43h12q-1 8-6 8t-6-8z', 'M12 14q-6 10 0 20M78 14q6 10 0 20M36 16q-4 6-4 14'],
    pin: ['#43355d', 'M45 4q9 0 9 9t-6 10l14 2v7l-12 1 4 18h-7l-2-11-2 11h-7l4-18-12-1v-7l14-2q-6-1-6-10t9-9z', 'M41 12h.1M49 12h.1M70 8 52 30m18-22 5-3'],
    vulture: ['#2f5a46', 'M45 20a15 15 0 1 0 .1 0M36 20l-6-12 15 5 15-5-6 12z', 'M45 27a8 8 0 1 0 .1 0M45 13v5'],
    clock: ['#254c7a', 'M45 5a23 23 0 1 0 .1 0z', 'M45 14v14l9 6M45 8v2m0 36v2M25 28h2m36 0h2'],
    eye: ['#185480', 'M7 28Q45-12 83 28Q45 68 7 28Z', 'M45 14a14 14 0 1 0 .1 0M45 23a5 5 0 1 0 .1 0'],
    seat: ['#6b3a2a', 'M28 4h34v24H28zM24 28h42v8H24zM26 36h6v16h-6zM58 36h6v16h-6z', 'M36 10h18v12H36z'],
    loud: ['#ac4a32', 'M10 22h14L58 6v42L24 34H10zM26 35h9l4 15h-9z', 'M66 16q6 10 0 22M74 10q11 17 0 34M24 22v12'],
    steady: ['#4b2436', 'M45 8a20 20 0 1 0 .1 0z', 'M45 2v14m0 24v14M17 28h15m26 0h15M45 20a8 8 0 1 0 .1 0'],
    ribbon: ['#3b2b52', 'M45 24Q22 2 12 14t26 16L28 52l17-16 17 16-10-22q36-4 26-16T45 24z', 'M45 24v12M38 26q7-4 14 0'],
    second: ['#1f6e6a', 'M10 20h44q12 0 12-8t-9-7q-7 1-6 7h6q1-2 2 0 0 2-5 2H10zM10 30h54q16 0 16 10t-12 9q-8-2-6-9h6q0 3 3 3 3-1 2-4-2-3-9-3H10z', 'M16 24h20'],
    back: ['#3b0f1e', 'M28 6h34v44H28z', 'M33 11h24v34H33zM45 18l7 10-7 10-7-10z'],
    copy: ['#7c3f63', 'M16 12h34v36H16zM34 6h38v36H50V12H34z', 'M24 22h18m-18 8h18m-18 8h10M58 16h8m-8 8h8'],
  };
  const art = {};
  for (const [key, [color, shape, lines]] of Object.entries(prints)) art[key] = `<svg class="q-print" aria-hidden="true" viewBox="0 0 90 56"><rect width="90" height="56" rx="5" fill="${color}"/><path fill="#ffd574" opacity=".26" d="M45 28 0 4v14zm0 0L18 0h14zm0 0L71 0h17zm0 0L90 35v17zm0 0L46 56h20zm0 0L0 52V39z"/><g stroke="#25172b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="${shape}" fill="#f6aa49" transform="translate(1 3)"/><path d="${shape}" fill="#ffe4a3"/><path d="${lines}" fill="none"/></g></svg>`;
  const CSS = `#shuf{position:fixed;inset:0;pointer-events:none;z-index:8;font:400 17px/1.2 var(--f-cond);color:#f7efe0;text-shadow:0 1px 2px #000a;user-select:none;-webkit-user-select:none;touch-action:none}
#shuf .q-on{pointer-events:auto;cursor:pointer}
#shuf .q-dark{position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,#05030cea,#020106fa);opacity:0}#shuf .q-dark.mine{background:radial-gradient(circle at 50% 45%,#0b2a1c8a,#03130cd8)}
#shuf .q-flash{position:absolute;inset:0;background:#fff3c8;opacity:0}
#shuf .q-red{position:absolute;inset:0;box-shadow:inset 0 0 20vmin 3vmin #d8141fcc;opacity:.7}
#shuf .q-pops{position:absolute;inset:0}#shuf .q-pop{position:absolute;left:0;top:0;text-align:center;will-change:transform}#shuf .q-pop .q-ic{width:88px;margin:auto;padding:4px;background:#fff0cf;border:3px solid #241a18;border-radius:5px 9px 4px 8px/8px 4px 9px 5px;box-shadow:3px 5px 0 #0008;animation:qin .32s cubic-bezier(.2,1.9,.5,1)}#shuf .q-pop b{display:inline-block;margin-top:5px;background:#210c18f0;color:#ffe08a;border-radius:8px;padding:2px 10px;font-size:17px;white-space:nowrap}
#shuf .q-pop.big .q-ic{width:128px;border-width:4px;border-color:#ffd98a;box-shadow:0 0 0 6px #c0262d,0 0 44px 12px #ffcf5acc}#shuf .q-pop.big b{font-size:27px;background:#c0262d;color:#fff;border:2px solid #ffd98a;text-transform:uppercase}@media(max-height:500px){#shuf .q-pop .q-ic,#shuf .q-pop.big .q-ic{width:60px;padding:3px}#shuf .q-pop b,#shuf .q-pop.big b{font-size:13px;margin-top:2px}}@keyframes qin{from{transform:scale(.1) rotate(-25deg)}to{transform:none}}
#shuf .q-doom{position:absolute;top:calc(max(8px,env(safe-area-inset-top)) + 50px);left:50%;transform:translateX(-50%);width:max-content;min-width:min(78vw,330px);max-width:min(94vw,600px);text-align:center;--hue:var(--night);background:linear-gradient(var(--hue),var(--hue)) center/calc(100% - 6px) calc(100% - 6px) no-repeat;border:3px solid transparent;border-image:var(--cut-night) 15 fill/15px/5px stretch;text-shadow:none;padding:4px 20px 9px;font-size:20px}
#shuf .q-doom b{display:block;font-size:33px;font-weight:900;line-height:1;color:#f3c34f}
#shuf .q-doom.you{--hue:#a52a1d;border-image-source:var(--cut-alarm)}
#shuf .q-bar{height:11px;border:2px solid #f6efe2;border-radius:5px 3px 6px 3px/3px 6px 3px 5px;margin-top:7px;overflow:hidden}#shuf .q-bar i{display:block;height:100%;width:100%;background:#ffcf5a;transform-origin:left}
#shuf .q-big{position:absolute;left:50%;top:34%;transform:translate(-50%,-50%);font:900 clamp(44px,8vw,96px)/1 var(--f-cond,sans-serif);color:#f3c34f;text-shadow:none;-webkit-text-stroke:.12em #241a18;paint-order:stroke fill;animation:qpulse .13s infinite alternate}
@keyframes qpulse{from{transform:translate(-50%,-50%) scale(1)}to{transform:translate(-50%,-50%) scale(1.1)}}
#shuf .q-tag{position:absolute;left:0;top:0;text-align:center;white-space:nowrap;font-size:17px;background:#231f21e0;border:2px solid transparent;padding:0 9px 2px;border-radius:4px 8px 3px 7px/7px 3px 8px 4px;will-change:transform}
#shuf .q-tag b{font-size:20px;font-weight:900}#shuf .q-tag.t{background:#a0141c;border-color:#ffb0a0}#shuf .q-tag.out{opacity:.5;font-size:12px}#shuf .q-tag.out b{text-decoration:line-through;font-size:13px}
#shuf .q-tag.pick{pointer-events:auto;cursor:crosshair;border-color:#ffd98a;background:#3b0f1ee8}#shuf .q-tag.pick::after{content:'';position:absolute;left:-26px;right:-26px;top:-6px;height:190px}
#shuf .q-tag.pick:hover{background:#c0262d;border-color:#fff}
#shuf .q-tag kbd{background:#ffd98a;color:#3b0f1e;border-radius:4px;padding:0 5px;margin-right:5px;font:800 13px var(--f-cond,sans-serif);text-shadow:none}
#shuf .q-tag em{font-style:normal;color:#ffe08a;letter-spacing:-1px}#shuf .q-tag .q-mini{display:flex;gap:2px;justify-content:center;margin-top:2px}#shuf .q-mini svg{width:29px;border-radius:3px}#shuf .q-tag u{display:block;text-decoration:none;font-size:12px;color:#ffe6b0;max-width:190px;overflow:hidden;text-overflow:ellipsis}#shuf .q-tag s{display:block;text-decoration:none;color:#fff;background:#c0262d;border-radius:5px;margin-top:2px;font-size:13px;padding:0 5px}
#shuf .q-hand{position:absolute;bottom:max(12px,env(safe-area-inset-bottom));right:max(14px,env(safe-area-inset-right));display:flex;gap:9px;align-items:flex-end}
#shuf .q-card,#shuf .q-offer{background:#f0e9da;color:#241a18;text-shadow:none;border:3px solid #241a18;border-radius:5px 10px 4px 9px/9px 4px 10px 5px;box-shadow:3px 5px 0 #0007;padding:7px;box-sizing:border-box;text-align:left;display:flex;flex-direction:column;gap:3px;font:600 12.5px/1.25 var(--f-body)}
#shuf .q-card{width:clamp(96px,11vw,128px);transition:transform .12s;position:relative}#shuf .q-card b{font:900 20px/1 var(--f-cond)}#shuf .q-card small{font-size:12px}
#shuf .q-card kbd,#shuf .q-offer kbd{position:absolute;right:-7px;top:-9px;background:#f3c34f;color:#241a18;border:2px solid #241a18;border-bottom-width:4px;border-radius:5px 4px 6px 4px;padding:0 7px;font:800 14px var(--f-body)}
#shuf .q-card.no{background:#b9ab90;border-color:#7d6a45}#shuf .q-card.no .q-print{filter:saturate(.5) brightness(.8)}
#shuf .q-card.ok{transform:translateY(-12px);box-shadow:0 0 18px #ffd98ac0}#shuf .q-card.ok:hover{transform:translateY(-22px) rotate(-2deg)}#shuf .q-card.sel{transform:translateY(-30px);border-color:#ff5a5a}
#shuf .q-print{width:100%;display:block;pointer-events:none;border-radius:5px}
#shuf .q-me{position:absolute;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));width:212px;display:grid;gap:5px}
#shuf .q-trink{display:grid;grid-template-columns:50px 1fr;gap:7px;align-items:center;background:#231f21e8;border-radius:4px 8px 3px 7px/7px 3px 8px 4px;padding:4px 8px 5px 4px;font:500 12px/1.25 var(--f-body)}#shuf .q-trink b{display:block;font:900 18px/1 var(--f-cond);color:#f3c34f}#shuf .q-trink.hit{animation:qhit .8s}
@keyframes qhit{0%{background:#ffd98a;transform:scale(1.1)}100%{background:#231f21e8;transform:none}}
#shuf .q-arm{background:#2f7d55;border-radius:4px 8px 3px 7px/7px 3px 8px 4px;padding:3px 10px 5px;font-size:18px}
#shuf .q-act{position:absolute;left:50%;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 26px);transform:translateX(-50%);display:flex;gap:10px;justify-content:center;align-items:center}
#shuf .q-btn{--hue:var(--c-bone);background:linear-gradient(var(--hue),var(--hue)) center/calc(100% - 6px) calc(100% - 6px) no-repeat;border:3px solid transparent;border-image:var(--cut-bone) var(--sheet);font:900 25px/1.05 var(--f-cond);padding:9px 22px 13px;color:#241a18;text-shadow:none;white-space:nowrap}
#shuf .q-btn small{display:block;font-size:12px;opacity:.85}#shuf .q-btn.hot{--hue:var(--c-tomato);border-image-source:var(--cut-tomato);color:#fff8ea;-webkit-text-stroke:4px #241a18;paint-order:stroke fill;font-size:38px;padding:13px 36px 18px}#shuf .q-btn:hover{transform:rotate(-1.5deg)}#shuf .q-btn:active{transform:scale(.94)}
#shuf .q-btn.w0{--hue:var(--c-tomato);border-image-source:var(--cut-tomato)}#shuf .q-btn.w1{--hue:var(--c-sky);border-image-source:var(--cut-sky)}#shuf .q-btn.w2{--hue:var(--c-butter);border-image-source:var(--cut-butter)}#shuf .q-btn.on{outline:4px solid #fff}
#shuf .q-saw{position:relative;width:min(70vw,420px);height:18px;border-radius:5px 3px 6px 3px/3px 6px 3px 5px;background:linear-gradient(90deg,#c9402c,#231f21 50%,#c9402c);border:3px solid #f6efe2;margin:9px auto 2px}#shuf .q-saw i{position:absolute;top:-8px;width:28px;height:28px;margin-left:-14px;border-radius:50%;background:repeating-conic-gradient(#fff 0 15deg,#8a97a5 15deg 30deg);border:2px solid #201833}
#shuf .q-draft{position:absolute;left:50%;bottom:max(20px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(95vw,660px);text-align:center}#shuf .q-draft h3{margin:0 0 11px;font:900 38px/1 var(--f-cond);color:#f3c34f;text-shadow:none;-webkit-text-stroke:5px #241a18;paint-order:stroke fill}#shuf .q-offers{display:flex;gap:12px;justify-content:center}
#shuf .q-offer{flex:1 1 0;max-width:205px;position:relative;padding:10px;font-size:14px}#shuf .q-offer b{font:900 24px/1 var(--f-cond)}#shuf .q-offer:hover{transform:translateY(-7px);border-color:#ff5a5a}
@media(max-width:900px),(max-height:520px){#shuf .q-me{width:auto;bottom:auto;top:calc(max(8px,env(safe-area-inset-top)) + 50px);gap:3px}#shuf .q-trink{grid-template-columns:34px;padding:2px}#shuf .q-trink span{display:none}#shuf .q-card{width:84px;padding:5px;font-size:11px}#shuf .q-card b{font-size:13px}#shuf .q-card small{display:none}#shuf .q-doom{font-size:14px;padding:5px 12px 6px;min-width:0}#shuf .q-doom b{font-size:18px}#shuf .q-mini svg{width:20px}#shuf .q-btn.hot{font-size:25px;padding:14px 26px}#shuf .q-offer{font-size:12px;padding:7px}#shuf .q-offer b{font-size:15px}#shuf .q-tag{font-size:12px}#shuf .q-tag b{font-size:13px}}
@media(max-height:520px){#shuf .q-doom{top:calc(max(8px,env(safe-area-inset-top)) + 32px);font-size:13px;padding:3px 11px 4px}#shuf .q-doom b{display:inline;font-size:16px;margin-right:8px}#shuf .q-bar{margin-top:3px;height:4px}#shuf .q-act{left:41%;bottom:max(12px,env(safe-area-inset-bottom))}#shuf .q-btn{font-size:17px;padding:10px 14px}#shuf .q-draft h3{font-size:20px;margin-bottom:7px}#shuf .q-offer .q-print{height:88px}#shuf .q-draft .q-bar{margin:8px auto 0!important}}
@media(orientation:portrait){#shuf .q-act{width:96vw;flex-wrap:wrap;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 128px)}}`;
  function makeUI() {
    const root = document.createElement('div'); root.id = 'shuf';
    const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
    const names = ['dark', 'flash', 'red', 'tags', 'doom', 'big', 'me', 'act', 'hand', 'draft', 'pops'];
    root.innerHTML = names.map(k => '<div class="q-' + k + '"></div>').join('');
    document.body.appendChild(root);
    UI = { root, keys: {}, html: {}, tag: {}, pick0: null, picks: [], pop: [], mash: 0, mashT: 0, hit: {} };
    for (const k of names) UI[k] = root.querySelector('.q-' + k);
    const hitOf = e => e.target && e.target.closest && e.target.closest('[data-q]');
    root.addEventListener('pointerdown', e => { const b = hitOf(e); if (b) { e.preventDefault(); press(b.dataset.q, b.dataset.v); } });
    root.addEventListener('pointermove', e => { const b = hitOf(e); V.aimed = b && b.dataset.q === 'who' ? b.dataset.v : ''; });
  }
  const set = (k, html) => { if (UI.html[k] !== html) { UI.html[k] = html; UI[k].innerHTML = html; UI[k].style.display = html ? '' : 'none'; } };
  const names = id => id === C.id ? 'you' : C.name(id);
  const Name = id => id === C.id ? 'You' : C.name(id);

  // ---------- choosing people ----------
  // [what clicking somebody does, who can be clicked], or null
  function choice(s, id) {
    const sh = s.sh, d = sh.d, me = s.pl[id], q = me && me.sq, on = me && me.al === 1;
    if (!q || s.ph !== 'play') return null;
    const all = seatedIds(s).filter(k => k !== id);
    if (on && UI.pick0) return ['card', all];
    if (d && sh.s === 'do') {
      if (on && d.k === 'gun' && d.step === 'pick' && d.t === id) return ['aim', all];
      if (on && d.k === 'cake' && d.t === id) return ['throw', all.filter(k => k !== d.by || all.length < 2)];
      if (on && d.k === 'dark' && d.step === 'dark' && (d.sec || {})[id]) return ['shoot', all];
      if (d.votes && d.can && !(d.k === 'jury' && d.pair.includes(id))) return ['vote', d.can.filter(k => k !== id)];
    }
    return !on && sh.s !== 'draft' ? ['haunt', all] : null;
  }
  function pickWho(who) {
    const s = C.s, d = s.sh.d, ch = choice(s, C.id);
    if (!ch || !ch[1].includes(who)) return;
    if (ch[0] === 'card') { const p = UI.pick0; UI.pick0 = null; return send(['play', d ? d.i : 0, p.i, p.key, who]); }
    if (ch[0] === 'haunt') { UI.haunt = who; return send(['haunt', who]); }
    send([ch[0], d.i, who]);
  }
  function press(what, v) {
    if (!C || !C.s || !C.s.sh) return;
    const s = C.s, sh = s.sh, me = s.pl[C.id], q = me && me.sq, d = sh.d;
    if (!q) return;
    if (what === 'who') return pickWho(v);
    if (what === 'take') return send(['take', +v]);
    if (what === 'card') {
      const i = +v, key = q.h[i];
      if (!key) return;
      if (d && d.k === 'host' && sh.s === 'do' && d.t !== C.id) return send(['give', d.i, i, key]);
      const no = why(s, C.id, key);
      if (no) return C.no(no);
      if (!CARDS[key].arg) return send(['play', d ? d.i : 0, i, key, '']);
      UI.pick0 = UI.pick0 && UI.pick0.i === i ? null : { i, key }; C.snd.play('sh_turn', .5); return;
    }
    if (!d || sh.s !== 'do') return;
    if (what === 'duck') { if (d.k !== 'duck' || d.t !== C.id || UI.ducked === d.i + ':' + d.n) return; UI.ducked = d.i + ':' + d.n; V.low[C.id] = .6; return send(['duck', d.i, Math.round(C.rem * 1000) / 1000]); }
    if (what === 'wire') return send([d.t === C.id ? 'cut' : 'tip', d.i, +v]);
    if (what === 'mash') { UI.mash++; C.snd.play('ui_confirm', .25, 0, .8 + Math.random() * .3); return; }
    if (what === 'pull' || what === 'skip') return send([what, d.i]);
  }
  function send(a) { C.push(a); C.snd.play(a[0] === 'play' ? 'sh_play' : 'ui_confirm', .5); }
  // 1-9 choose a person, a trinket or a wire. Q E R F play cards. Space does the one big thing.
  const CARD_KEYS = ['KeyQ', 'KeyE', 'KeyR', 'KeyF'];
  function input(c) {
    const { IN, m, s, id } = c, me = s && s.pl[id];
    C = Object.assign(C || {}, c);
    const at = s && s.sh && seatOf(s, id);
    if (at && me && me.al === 1) { m.x = at[0]; m.z = at[1]; m.y = 0; m.vy = 0; m.yaw = at[2]; m.pitch = 0; m.sit = 1; m.hvx = m.hvz = 0; }
    else m.sit = 0;
    if (!UI || !s || !s.sh) return;
    const edge = k => { const on = !!IN.keys[k], was = !!UI.keys[k]; UI.keys[k] = on; return on && !was; };
    const sh = s.sh, d = sh.d, on = me && me.al === 1;
    for (let i = 1; i <= 9; i++) if (edge('Digit' + i)) {
      if (sh.s === 'draft') press('take', i - 1);
      else if (UI.picks.length) { if (UI.picks[i - 1]) pickWho(UI.picks[i - 1]); }
      else if (d && d.k === 'wire' && i < 4) press('wire', i - 1);
    }
    CARD_KEYS.forEach((k, i) => { if (edge(k) && on) press('card', i); });
    if (edge('KeyC')) press('skip');
    if (edge('Escape')) UI.pick0 = null;
    if (edge('Space') && d && sh.s === 'do') press({ duck: 'duck', saw: 'mash', roul: 'pull' }[d.k] || '');
    // the saw: presses go out in handfuls
    UI.mashT -= c.dt;
    if (UI.mash && UI.mashT <= 0) { if (d && d.k === 'saw' && sh.s === 'do') C.push(['mash', d.i, UI.mash]); UI.mash = 0; UI.mashT = .12; }
  }

  // ---------- what the banner says ----------
  // [title, line, is it about me, show a clock]
  function banner(s, id, rem) {
    const sh = s.sh, d = sh.d, me = s.pl[id], on = me && me.al === 1;
    if (sh.s === 'deal') return ['Death by Shuffle', 'Last one seated wins'];
    if (sh.s === 'draft') return null;
    if (sh.s === 'wind') return ['', ''];
    if (!d) return null;
    const ev0 = EVENTS[d.k], mine = d.t === id || (d.pair || []).includes(id), pair = (d.pair || []).map(Name).join(' and ');
    if (sh.s === 'pop') {
      if (rem > S.pop * .5) return ['', ''];
      if (d.k === 'dark' && (d.sec || {})[id]) return [ev0.n, 'You have the gun. Tell nobody.', 1];
      return [ev0.n, (pair || (d.t ? Name(d.t) : '')) + (pair || d.t ? '. ' : '') + ev0.d, mine];
    }
    if (sh.s === 'show') return [d.k === 'cuffs' ? 'Cuffed together' : died0(sh.r) ? 'Out!' : 'Everybody lives', outcome(sh.r)];
    if (d.k === 'gun') {
      if (d.step === 'pick') return [d.by ? 'Click!' : ev0.n, d.t === id ? (d.by ? 'It is your gun now. ' : '') + 'Click who to shoot' : Name(d.t) + ' picks who to shoot', d.t === id, 1];
      return [d.v === id ? 'You are the target' : Name(d.t) + (d.v === d.t ? ' waited too long' : (d.t === id ? ' aim at ' : ' aims at ') + names(d.v)), d.v === id ? 'Play a card, or hope' : 'Two times in three it fires', d.v === id, 1];
    }
    if (d.k === 'duck') return [d.t === id ? (rem <= d.cue ? 'Duck!' : 'Wait for it') : ev0.n, d.t === id ? 'Duck when it turns on you. Too early kills you too.' : 'It is after ' + C.name(d.t) + (d.n ? '. Ducked ' + d.n + (d.n === 1 ? ' time' : ' times') : ''), d.t === id];
    if (d.k === 'cake') return [d.t === id ? 'Throw the cake!' : C.name(d.t) + ' has the cake', d.t === id ? 'Click anybody' + (d.by && seatedIds(s).length > 2 ? ' except ' + C.name(d.by) : '') : 'Nobody knows how long is left', d.t === id];
    if (d.k === 'jury') return [ev0.n, mine ? 'They are voting about you. Talk!' : 'Click who should die: ' + d.pair.map(names).join(' or '), mine, 1];
    if (d.k === 'dark') {
      if (d.step === 'dark') return (d.sec || {})[id] ? ['It is you', 'Click who to shoot', 1, 1] : [ev0.n, 'Somebody here has the gun', 0, 1];
      return [(d.v ? Name(d.v) + (d.v === id ? ' were shot' : ' was shot') : 'The gun only clicked') + '. By who?', (d.sec || {})[id] ? 'Look innocent. Vote for somebody else.' : 'Click who did it. Right, and they die.', (d.sec || {})[id], 1];
    }
    if (d.k === 'wire') {
      if (d.t === id) return ['Cut a wire', 'Your neighbours know which is safe. Do you trust them?', 1, 1];
      if (on && d.nb.includes(id) && (d.sec || {})[id]) return [WIRE[d.sec[id] - 1][0] + ' is safe', 'Tell ' + C.name(d.t) + ' the truth, or do not. The truth earns a card if they live.', 0, 1];
      return [ev0.n, C.name(d.t) + ' has to cut one', 0, 1];
    }
    if (d.k === 'host') return [d.need + (d.need === 1 ? ' card' : ' cards') + ' to free ' + names(d.t), mine ? 'They give in secret. Beg.' : on ? 'Click your cards to give them. Given: ' + ((d.sec || {})[id] || 0) : 'The table is deciding', mine, 1];
    if (d.k === 'saw') return [pair, mine ? 'Hammer it!' : 'Push!', mine, 1];
    if (d.k === 'roul') return [ev0.n, d.t === id ? 'Pull for a card, or pay one to pass it on. ' + Math.max(1, 6 - d.n) + (d.n < 5 ? ' chambers left' : ' chamber left') : C.name(d.t) + ' has the gun. ' + Math.max(1, 6 - d.n) + ' left', d.t === id, 1];
    return [ev0.n, ev0.d];
  }
  const died0 = r => !!r && r.l.some(x => died(x[1]));
  function outcome(r) {
    const lines = (r.l || []).map(([k, how, by]) => {
      const you = k === C.id, N = Name(k), by0 = by ? names(by) : '', was = you ? ' were' : ' was';
      return {
        plate: N + ' had a Tin Plate', mirror: N + ' had a Hand Mirror', nine: N + ' spent a Ninth Life', second: N + ' got a Second Wind',
        safe: N + ' got away with it', gun: N + was + ' shot' + (by ? ' by ' + by0 : ''), caught: N + ' did it', late: N + ' never ducked', flinch: N + ' ducked too early', cake: 'The cake went off on ' + names(k),
        jury: 'The jury got rid of ' + names(k), wire: 'The wire bomb got ' + names(k), host: 'Nobody paid enough for ' + names(k), saw: N + ' met the saw', cuffs: N + was + ' cuffed to them',
        ribbon: 'The Black Ribbon took ' + names(k) + ' too', shards: 'It got ' + names(k) + ' instead',
      }[how] || N + was + ' out';
    });
    const [x, who] = String(r.x || '').split(':');
    if (x === 'who' && !r.l.some(l => l[1] === 'caught')) lines.push('It was ' + names(who));
    if (x === 'away') lines.push('Wrong. It was ' + names(who) + ', who gets a card for it');
    if (x === 'tie') lines.push('A tie, so Mortimer flipped a coin'); if (x === 'none') lines.push('Nobody voted, so Mortimer chose');
    if (x === 'stuck') lines.push('The cleaver gave up'); if (x === 'gone') lines.push('The chair is empty');
    if (r.k === 'host') lines.push('The table gave ' + String(r.x).replace('/', ' of '));
    if (r.k === 'cuffs' && !r.l.length) lines.push('If one of them dies, so does the other. Mortimer likes that.');
    return lines.join('. ');
  }

  const tagAt = T3.Vector3 ? new T3.Vector3() : null;
  function renderUI(c) {
    if (!UI) makeUI();
    const s = c.s, sh = s.sh, id = c.id, me = s.pl[id], q = me && me.sq, d = sh.d, rem = c.rem, on = !!(me && me.al === 1 && q);
    UI.root.style.display = s.ph === 'lobby' ? 'none' : '';
    if (UI.pick0 && (!on || !q.h[UI.pick0.i] || why(s, id, UI.pick0.key))) UI.pick0 = null;
    // the banner
    const b = s.ph === 'play' || s.ph === 'pre' ? banner(s, id, rem) : null;
    set('doom', b && b[0] ? '<b>' + esc(b[0]) + '</b>' + esc(b[1]) + (d && d.k === 'saw' && sh.s === 'do' ? '<div class="q-saw"><i></i></div>' : '') + (b[3] ? '<div class="q-bar"><i></i></div>' : '') : '');
    UI.doom.classList.toggle('you', !!(b && b[2]));
    const bar = b && b[3] && UI.doom.querySelector('.q-bar i'); if (bar) bar.style.transform = 'scaleX(' + clamp(rem / (d.w || 6), 0, 1).toFixed(3) + ')';
    const saw = d && d.k === 'saw' && UI.doom.querySelector('.q-saw i'); if (saw) saw.style.left = 50 + d.bal * 48 + '%';
    UI.red.style.display = on && hot(s, id) && d.k !== 'dark' ? '' : 'none';
    set('big', d && sh.s === 'do' && d.k === 'duck' && d.t === id && rem <= d.cue && rem > d.cue - d.rx ? 'DUCK!' : '');
    // the lights
    const gunman = !!(d && d.k === 'dark' && (d.sec || {})[id]);
    UI.dark.style.opacity = (V.dim || 0).toFixed(2); UI.dark.classList.toggle('mine', gunman || !on); UI.flash.style.opacity = (V.flash * .9).toFixed(2);
    // a tag over every head; the ones you can choose are buttons
    const ch = choice(s, id), cam = E.camera, W = innerWidth, Hh = innerHeight, show = has(s, id, 'eye') && on, seen = {};
    const order = ch ? ch[1].slice().sort((a, z) => turnsTo(s, id, a) - turnsTo(s, id, z)) : []; UI.picks = order;
    if (!order.includes(V.aimed)) V.aimed = '';
    const blind = d && d.k === 'dark' && d.step === 'dark' && sh.s === 'do' && on && !gunman, votes = {};
    if (d && d.votes && (d.k === 'jury' || d.open)) for (const k in d.votes) if (d.votes[k]) votes[d.votes[k]] = (votes[d.votes[k]] || 0) + (has(s, k, 'loud') ? 2 : 1);
    for (const k of Object.keys(s.pl)) {
      const p = s.pl[k], o = p.sq;
      if (!o || k === id && on || blind) continue;
      const at = seat(o.st, sh.ns), up = p.al === 1; tagAt.set(at[0], up ? 1.78 : .55, at[1]).project(cam);
      if (tagAt.z > 1 || Math.abs(tagAt.x) > 1.15 || Math.abs(tagAt.y) > 1.15) continue;
      seen[k] = 1;
      let e = UI.tag[k]; if (!e) { e = UI.tag[k] = { el: document.createElement('div'), html: '', cls: '' }; e.el.dataset.q = 'who'; e.el.dataset.v = k; UI.tags.appendChild(e.el); }
      const n = order.indexOf(k), pick = n >= 0, hot0 = d && sh.s !== 'show' && (sh.s !== 'pop' || rem < S.pop * .5) && (d.t === k || d.v === k || (d.pair || []).includes(k));
      const cls = 'q-tag' + (hot0 ? ' t' : '') + (up ? '' : ' out') + (pick ? ' pick' : '');
      const tip = d && d.k === 'wire' && d.tip && d.tip[k] !== undefined ? '<s>Says ' + WIRE[d.tip[k]][0].toLowerCase() + '</s>' : votes[k] ? '<s>' + votes[k] + (votes[k] === 1 ? ' vote' : ' votes') + '</s>' : '';
      const html = (pick && !c.touch && n < 9 ? '<kbd>' + (n + 1) + '</kbd>' : '') + '<b style="color:' + hexOf(COL[(p.cl | 0) % 10]) + '">' + esc(c.name(k)) + '</b>' +
        (up ? ' <em>' + '▮'.repeat(o.h.length) + '</em>' + (o.m.length ? '<div class="q-mini">' + o.m.map(m => art[m]).join('') + '</div>' : '') + (show && o.h.some(Boolean) ? '<u>' + o.h.map(h => h ? esc(CARDS[h].n) : '?').join(', ') + '</u>' : '') : '') + tip;
      if (e.cls !== cls) e.el.className = e.cls = cls; if (e.html !== html) e.el.innerHTML = e.html = html;
      e.el.style.transform = 'translate(-50%,-100%) translate(' + Math.round((tagAt.x + 1) / 2 * W) + 'px,' + Math.round((1 - tagAt.y) / 2 * Hh) + 'px)'; e.el.style.display = '';
    }
    for (const k in UI.tag) if (!seen[k]) UI.tag[k].el.style.display = 'none';
    // what the cards did: each follows its person, and stays on the screen even when they are behind me
    for (let i = UI.pop.length - 1; i >= 0; i--) {
      const q = UI.pop[i]; q.t += c.dt;
      if (q.t > q.life) { q.el.remove(); UI.pop.splice(i, 1); continue; }
      const on1 = k => { const a = seatOf(s, k) || [0, 0]; tagAt.set(a[0], k === id ? 1.55 : 1.75, a[1]).project(cam); const back = tagAt.z > 1 ? -1 : 1; const x = clamp((tagAt.x * back + 1) / 2 * W, 90, W - 90), tall = Hh < 500 ? 84 : q.el.className.includes('big') ? 176 : 118; return [x, clamp((1 - (back < 0 ? -.4 : tagAt.y)) / 2 * Hh - (k === id ? 0 : 34), tall + (Math.abs(x - W / 2) < 330 ? Math.min(165, Hh * .235) : 20), Hh - 90)]; };
      const a = on1(q.at), k = q.from ? clamp(q.t / .5, 0, 1) : 1, b = k < 1 ? on1(q.from) : a, m = k * k * (3 - 2 * k), fade = clamp((q.life - q.t) / .35, 0, 1);
      q.el.style.transform = 'translate(-50%,-100%) translate(' + Math.round(b[0] + (a[0] - b[0]) * m) + 'px,' + Math.round(b[1] + (a[1] - b[1]) * m - Math.sin(k * Math.PI) * (Hh < 500 ? 20 : 46) - q.lift * 62 - (1 - fade) * 26) + 'px) scale(' + (q.lift ? .6 : 1) + ')'; q.el.style.opacity = fade;
    }
    // my trinkets, and the card I have armed
    let mine = '';
    if (on && sh.s !== 'draft') {
      if (q.arm && d && q.arm[0] === d.i && sh.s === 'do') mine += '<div class="q-arm">' + esc(CARDS[q.arm[1]].n) + ' is ready</div>';
      mine += q.m.map(k => { const as = k === 'copy' && copied(s, id); return '<div class="q-trink' + (UI.hit[as || k] > Date.now() ? ' hit' : '') + '">' + art[k] + '<span><b>' + esc(TRINKETS[k].n) + '</b>' + esc(as ? 'Now: ' + TRINKETS[as].n : k === 'second' && q.sw ? 'Used' : TRINKETS[k].d) + '</span></div>'; }).join('');
    } else if (q && !on && s.ph === 'play') mine = '<div class="q-trink" style="display:block"><b>You are a ghost</b>' + (UI.haunt && alive(s, UI.haunt) ? 'You haunt ' + esc(c.name(UI.haunt)) + ', so the box likes them more.' : 'Click somebody to haunt them. The box will like them more.') + '</div>';
    set('me', mine);
    // the one big button
    const key = k => c.touch ? '' : ' <small>' + k + '</small>', btn = (w, v, label, cls) => '<div class="q-btn q-on ' + (cls || '') + '" data-q="' + w + '" data-v="' + v + '">' + label + '</div>';
    let act0 = '';
    if (on && d && sh.s === 'do') {
      if (d.k === 'duck' && d.t === id) act0 = btn('duck', '', 'Duck' + key('Space'), rem <= d.cue ? 'hot' : '');
      if (d.k === 'saw' && d.pair.includes(id)) act0 = btn('mash', '', 'Push!' + key('Space, fast'), 'hot');
      if (d.k === 'roul' && d.t === id) act0 = btn('pull', '', 'Pull the trigger' + key('Space'), 'hot') + (q.h.length ? btn('skip', '', 'Pay a card to pass' + key('C')) : '');
      if (d.k === 'wire' && (d.t === id || d.nb.includes(id))) act0 = WIRE.map((w, i) => btn('wire', i, (d.t === id ? 'Cut ' : 'Say ') + w[0].toLowerCase() + key(i + 1), 'w' + i + (d.tip[id] === i ? ' on' : ''))).join('');
    }
    if (UI.pick0) act0 = '<div class="q-btn">Who gets the ' + esc(CARDS[UI.pick0.key].n) + '?</div>';
    set('act', act0);
    // my hand
    const give = d && d.k === 'host' && sh.s === 'do' && d.t !== id;
    set('hand', on && sh.s !== 'draft' && sh.s !== 'deal' ? q.h.map((k, i) => { const card = CARDS[k], no = give ? '' : why(s, id, k); return card ? '<div class="q-card q-on ' + (no ? 'no' : 'ok') + (UI.pick0 && UI.pick0.i === i ? ' sel' : '') + '" data-q="card" data-v="' + i + '">' + art[k] + '<b>' + esc(card.n) + '</b><small>' + esc(no || card.d) + '</small>' + (c.touch || i > 3 ? '' : '<kbd>' + CARD_KEYS[i].slice(3) + '</kbd>') + '</div>' : ''; }).join('') : '');
    // the draft
    let draft0 = '';
    if (sh.s === 'draft' && on) draft0 = q.of.length ? '<h3>Take a trinket</h3><div class="q-offers">' + q.of.map((k, i) => '<div class="q-offer q-on" data-q="take" data-v="' + i + '">' + art[k] + '<b>' + esc(TRINKETS[k].n) + '</b>' + esc(TRINKETS[k].d) + (c.touch ? '' : '<kbd>' + (i + 1) + '</kbd>') + '</div>').join('') + '</div><div class="q-bar" style="margin:13px auto;width:60%"><i></i></div>' : '<h3>Waiting for the others</h3>';
    set('draft', draft0);
    const clock = draft0 && UI.draft.querySelector('.q-bar i'); if (clock) clock.style.transform = 'scaleX(' + clamp(rem / S.draft, 0, 1).toFixed(3) + ')';
  }
  // how many chairs round the table somebody is from me, so 1-9 run from my left
  const turnsTo = (s, me, id) => { const a = sqOf(s, me), b = sqOf(s, id), n = s.sh.ns; return a && b ? (a.st - b.st + n) % n : 0; };

  // ---------- events from the host ----------
  // true when this mode handled it
  function event(e, c) {
    const k = e[1], s = c.s;
    if (!['sw', 'se', 'ss', 'sc', 'sk', 'so', 'sv', 'sr', 'tk', 'sq', 'sn'].includes(k)) return false;
    if (!V) build();
    if (!UI) makeUI();
    C = Object.assign(C || {}, c);
    const me = c.id, snd = c.snd, sh = s.sh || {}, d = sh.d;
    // nothing here goes to the message feed: it all happens at the chairs
    if (k === 'sq') snd.play('sh_deal', .85);
    else if (k === 'sw') { V.note = 0; V.stuck = null; V.stop = null; }
    else if (k === 'se') {
      snd.play('wn_boing', .8); snd.play('party_pop', .5);
      const m = V3(0, 1.35, -1.02).applyAxisAngle(V3(0, 1, 0), V.spin.rotation.y).toArray(); E.effects.sparks(m, 18, 5, GOLD); for (let i = 0; i < 5; i++) E.effects.puff(m, [Math.cos(i * 1.3) * .8, 1.1, Math.sin(i * 1.3) * .8], .8, .8, 0xd9b6ff, .5);
      later(S.pop * .5, () => { if (C.s.sh && C.s.sh.d && C.s.sh.d.i === e[2]) snd.play(String(e[4]).split(' ').includes(me) ? 'heart' : 'sh_turn', 1); });
    } else if (k === 'ss') {
      const who = e[4], by = e[5];
      if (e[3] === 'throw') { V.arc = { t: 0, from: near(s, by, 2.35, .84) }; if (V.people[by]) V.people[by].swing = 1; snd.play('pass', .8); if (who === me) { c.shake(.2); snd.play('heart', .9); } }
      else if (e[3] === 'dodge') { V.low[who] = .6; snd.play('dash', .8); E.effects.puff(near(s, who, S.seatR, 1.5).toArray(), [0, .5, 0], .7, .5, 0xffffff, .4); }
      else if (e[3] === 'aim') { snd.play('revolver_reload', .6); if (who === me) { c.shake(.25); snd.play('heart', 1); } }
      else if (e[3] === 'pick' && by) { V.toss = { t: 0, from: by, to: who }; snd.play('pass', .7); if (who === me) snd.play('heart', .9); }
      else if (e[3] === 'trade') { if (who === me) { c.shake(.25); snd.play('heart', 1); } }
      else if (e[3] === 'guess') { V.dim = 0; snd.play('flashlight_click', .7); }
      else if (e[3] === 'next') { V.toss = { t: 0, from: by, to: who }; if (who === me) snd.play('heart', .9); }
    } else if (k === 'sc') {
      const key = e[3], by = e[2], to = e[4], a = near(s, by, S.seatR, 1.2), b = to && near(s, to, S.seatR, 1.2);
      snd.play('sh_play', .7); if (V.people[by]) V.people[by].swing = 1;
      if (!key) callout('back', by, by === me ? '' : 'Secret card');
      else if (key === 'swap') { callout('swap', by, 'Hot Potato', to, 1); arc(a, b, 0xff9a3c, 1); snd.play('wn_swap', .9); E.effects.glint(b.toArray(), 1.3); ring(a, 0xff9a3c, 1); later(.45, () => ring(b, 0xff9a3c, 1.3)); }
      else if (key === 'thief') { callout('thief', to, 'Stolen!', by); arc(b, a, 0xffd23f, .7); snd.play('sh_deal', .7); }
      else if (key === 'wink') { callout('wink', by, 'You\'re next', to); V.wink = 1; later(.3, () => snd.play('wn_notice', .5)); }
      if (to === me) { c.shake(.15); snd.play('ui_error', .5); }
    } else if (k === 'sk') {
      const who = d && d.k === 'roul' ? e[2] : d && (d.by || d.t); snd.play('dryfire', 1); if (V.people[who]) V.people[who].kick = .4; if (e[2] === me) c.shake(.15);
      if (e[3]) { const at = who || e[2]; if (at) callout('dud', at, 'Dud Round', '', 1); E.effects.puff(near(s, at, 2.6, 1.35).toArray(), [0, .7, 0], .7, .9, 0xb9c0a8, .7); snd.play('wn_boing', .5, 0, .7); }
    } else if (k === 'so') {
      const id = e[2], how = e[3], by = e[4];
      if (by === '?') V.flash = 1;
      V.held[id] = Math.max(V.held[id] || 0, .3);
      strike(s, d, id, how, by, false, () => { snd.play('die', .8); thrown(C.s, id, how, by); V.glee = 1.4; });
      if (id === me) { UI.haunt = ''; UI.pick0 = null; }
    } else if (k === 'sv') {
      const id = e[2], how = e[3], by = e[4] || d && d.k === 'gun' && d.t !== id && d.t || '', words = { plate: 'Blocked!', mirror: 'Reflected!', nine: 'Ninth Life!', second: 'Second Wind!' };
      strike(s, d, id, how, by, true, () => { if (SAVED[how]) SAVED[how](C.s, id, by); callout(how, id, words[how], '', 1); c.shake(id === me ? .35 : .15); });
    } else if (k === 'tk') {
      if (e[2] === me) { UI.hit[e[3]] = Date.now() + 800; snd.play('bb_power', .4); }
      // the ones that change something for somebody else are worth showing; a pick is already on their tag
      if (!e[4] && e[3] !== 'second') callout(e[3], e[2], TRINKETS[e[3]].n);
    } else if (k === 'sn') { if (e[2] === me) c.no(e[3]); }
    return true;
  }
  const top = s => s.sh ? '<span>' + seatedIds(s).length + ' seated</span>' : '';
  function role(touch) { return ['Death by Shuffle', touch ? 'Tap people and cards. Last one seated wins.' : 'Click people and cards. Space ducks. Last one seated wins.']; }
  function result(w, s, id) {
    const win = String(w).slice(2);
    return [win ? (win === id ? 'You outlasted the table' : (C ? C.name(win) : 'Someone') + ' outlasted the table') : 'Nobody is left', win ? 'Mortimer tips his hat' : 'Mortimer keeps the chairs', win === id];
  }
  Object.assign(LM.shuffle, { frame, camera, input, event, top, role, result, outcome, art, view: () => V, ui: () => UI });
})();
