// Death by Shuffle: everyone sits at one round table while the Dealer, Mortimer Deuce, flips Doom cards at them.
// The map, the host's rules and the drawing for the mode, kept in one file like snow.js. Loads after modes.js
// (it registers itself with H.addMode) and before ui.js (which calls LM.shuffle).
//
// Three acts advance clockwise. Social decisions can queue an extra threat, and a redirected
// threat keeps its serial. Heat breaks targeting priority for Finger Point.
// Physics rooms filter hands and sealed decisions per viewer before sending snapshots.
//
// Published state:  sh  { a act 1-3, s stage ('act' 'flip' 'social' 'trial' 'ans' 'pot' 'show' 'shop'), b boss key, n dooms this act,
//                         na dooms the act lasts (0: until one is left), sv last doom serial, ns seats at the table,
//                         d the Doom on the table { i serial, k key, t target ('' for everyone), ch passes, from who
//                           passed it last, gag 1 if hushed, en 1 if an encore is queued, re 1 if it is an encore,
//                           cue (duck Dooms) the clock reading when it drops, rx seconds to duck },
//                         r the last result { i, k, t, o outcome, c card or '', by },
//                         nx the next Doom key (Glass Eye owners see it), q queued encores [[key, target], ...],
//                         pot the ticking cake { h holder, dir 1 or -1, held seconds, n passes } }
//                   rem   seconds left of the current stage
// Player fields:    t 's' at the table, al 1 seated / 0 out, sq { st seat, h hand [card keys], c chips, m charms,
//                         o shop offers [[kind 'c' or 'm', key, price, sold]], rr rerolls, rd ready, b payments made,
//                         lb Lucky Button used this act, lg Ledger value, bet [serial, 1 someone falls / 0 all live, stake],
//                         gs bet streak, g ghost card key, ac acts survived, out place they went out (1 first) }
// Actions:          ['play', serial, handIndex, cardKey, arg]  ['pay', serial]  ['duck', serial, clientRem]
//                   ['pass', serial]  ['bet', serial, 0|1]  ['ghost', serial, arg]
//                   ['buy', offerIndex]  ['sell', charmIndex]  ['reroll']  ['ready']
// Events:           ['sa', act, boss] act starts   ['sf', serial, key, target] a Doom flips   ['ss'] the shop opens
//                   ['sp', by, card, to, serial] a card is played   ['sr', serial, key, target, outcome, by] resolved
//                   ['so', victim, key, by] someone is out   ['sx', passes, by] combo   ['pk', by, target] peek
//                   ['pp', from, to] the cake moves   ['sw', id, won, streak] a bet paid out   ['sg', id, card] ghost card
//                   ['sn', id, why] refused   ['sd', act] sudden death
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, H = LM.H;
  const { ev, end, rand, shuffle } = H.kit;

  // ---------- numbers to tune ----------
  const S = {
    tableR: 2.55, holeR: .95, seatR: 3.3,       // the ring table and where the chairs stand
    start: { chips: 4, cards: 3 }, hand: 5, charms: 3, draw: 2,
    window: [14, 12, 10],                           // seconds to answer, by act
    cue: [2.8, 4.6], react: 1.55, lag: .45,           // duck Dooms: wait before it drops, seconds to duck, network slack
    flip: 3.2, show: 4.4, out: 5, intro: 6, shop: 28, pre: 7,
    pay: [3, 3, 3],                              // paying the Dealer costs pay[0] + pay[1] * act + pay[2] * times paid
    survive: 2, income: 4, interest: { per: 5, max: 5 },
    heat: 4,                                     // every this many chips adds one to your weight
    pot: { fuse: [8, 15], hold: .7 },
    chainMax: 6,                                 // a Doom can be passed at most this many times
    sudden: 14,                                  // after this many Dooms in act 3 every Doom is deadly and quick
    points: { act: 2, win: 6, chips: 5 },        // per act survived, for the winner, one per this many chips at the end
    bet: 2, streak: 2, betFor: 3,              // ghosts stake this much, a streak this long earns a ghost card, bets close this long into a Doom
  };
  // t: 'def' the target plays it, 'med' anyone else does, 'any' at any time, 'pas' works by itself from the hand
  // p: shop price, w: how often it is dealt
  const CARDS = {
    side: { n: 'Sidestep', t: 'def', p: 4, w: 4, d: 'Lean out of the way. The Doom misses.' },
    tray: { n: 'Silver Tray', t: 'def', p: 5, w: 3, d: 'Hold it up. The Doom bounces off.' },
    glass: { n: 'Looking Glass', t: 'def', p: 6, w: 2, d: 'Bounce the Doom to the player on your left or right.', arg: 'dir' },
    point: { n: 'Finger Point', t: 'def', p: 5, w: 2, d: 'Send the Doom to the other player with most Heat.' },
    nine: { n: 'Ninth Life', t: 'pas', p: 11, w: .4, d: 'Keep it. It saves you once, all by itself.' },
    swap: { n: 'Swap Places', t: 'med', p: 5, w: 2, d: 'Move the Doom to a player you pick.', arg: 'who' },
    enc: { n: 'Encore', t: 'med', p: 4, w: 2, d: 'After this Doom, it flips again at the target\'s neighbour.' },
    pick: { n: 'Pickpocket', t: 'med', p: 3, w: 3, d: 'Take a random card from the target.' },
    hush: { n: 'Hush', t: 'med', p: 6, w: 1.2, d: 'The target cannot play cards or pay on this Doom.' },
    peek: { n: 'Peephole', t: 'any', p: 2, w: 2, d: 'Look at one player\'s hand.', arg: 'who' },
  };
  const CHARMS = {
    seal:{n:'Mayor’s Seal',p:5,d:'Passive · Your pardon vote counts twice.'},
    lucky: { n: 'Lucky Button', p: 7, d: 'The first Doom that would take you out each act misses.' },
    vulture: { n: 'Vulture Ring', p: 5, d: 'When a player beside you goes out, take a card from their hand.' },
    eye: { n: 'Glass Eye', p: 5, d: 'You can see the next Doom card.' },
    cushion: { n: 'Velvet Cushion', p: 5, d: 'Two more seconds to answer, and longer to duck.' },
    spoon: { n: 'Silver Spoon', p: 6, d: 'Three more chips every time you survive a Doom.' },
    cold: { n: 'Cold Shoulder', p: 6, d: 'The Dealer counts only half your chips for Heat.' },
    sleeve: { n: 'Card Sleeve', p: 6, d: 'Hold two more cards, and draw one more each act.' },
    steady: { n: 'Steady Hands', p: 4, d: 'Half as much again time to duck.' },
    coupon: { n: 'Coupon Book', p: 5, d: 'Everything in the shop costs one chip less.' },
    ledger: { n: 'Ledger', p: 5, d: 'Grows by one every Doom you survive. Pays what it is worth at every shop.' },
    spite: { n: 'Spite Locket', p: 4, d: 'If a passed Doom takes you out, whoever passed it loses 3 chips and a card.' },
    piggy: { n: 'Piggy Bank', p: 5, d: 'Interest can reach 9 chips instead of 5.' },
  };
  // k: 'kill' out unless answered, 'duck' out unless you duck in time (or answer), 'prank' costs you something,
  //    'all' and 'gift' touch everyone seated, 'cake' is passed seat to seat until it goes off
  // w: weight in the Doom deck for acts 1, 2 and 3
  const DOOMS = {
    auction:{n:'Blind Auction',k:'social',d:'Highest unique bid buys a mystery card. Tied bids cancel.'},
    shield:{n:'Human Shield',k:'social',d:'Pick a neighbour to protect. If they survive the next threat, both earn 4 chips.'},
    execute:{n:'The Executioner',k:'social',d:'First seat picks a challenger. Stop closer to gold to avoid the trapdoor.'},
    switch:{n:'Dead Man\'s Switch',k:'social',d:'Volunteer to take the cake for 6 chips or leave it with the first seat.'},
    inquiry:{n:'Interrogation',k:'social',d:'Find the cursed seat. Majority suspect faces the trapdoor. Catch them for 4 chips.'},
    saw:{n:'Chainsaw',k:'trial',d:'Three pulls each. Hit gold to push the saw toward your rival. The loser faces the trapdoor.'},
    debt:{n:'Debt Collector',k:'social',d:'Pay 4 chips, discard a card or risk a trapdoor for 5 chips.'},
    jury:{n:'The Last Pardon',k:'social',d:'Vote to protect one seat. A tie protects both.'},
    ransom:{n:'Buy Their Freedom',k:'social',d:'Sacrifice one card each to free the captive.'},
    pact:{n:'Partners in Crime',k:'social',d:'Both trust for a card each. A lone traitor takes a card. Two traitors pay 3 chips.'},
    draft:{n:'Choose your insurance',k:'social',d:'Choose a free card. A full hand trades its last card.'},
    vault: { n:'Crack the Vault', k:'trial', w:[3,3,1], d:'Stop the needle in gold for 5 chips. Miss and lose 2.' },
    greed: { n:'Honour Among Thieves', k:'trial', w:[2,3,1], d:'Share for 3 each. A lone thief takes 8. Two thieves lose 3 each.' },
    fusebox: { n:'Cut the Wire', k:'trial', w:[2,2,2], d:'Match the three lights before the lid closes. Fail and lose a card.' },
    ink: { n: 'Spilled Ink', k: 'prank', w: [4, 2, 0], d: 'Lose 3 chips.' },
    mouse: { n: 'Mousetrap', k: 'prank', w: [4, 2, 1], d: 'Lose a random card.' },
    plate: { n: 'Collection Plate', k: 'prank', w: [2, 3, 1], d: 'Lose half your chips.' },
    chairs: { n: 'Musical Chairs', k: 'all', w: [2, 2, 1], d: 'Everyone passes a random card to the left.' },
    interval: { n: 'Intermission', k: 'gift', w: [2, 1, 0], d: 'Everyone still seated gets 3 chips.' },
    door: { n: 'Trapdoor', k: 'kill', w: [2, 4, 5], d: 'The floor opens under your chair.' },
    chand: { n: 'Chandelier', k: 'duck', w: [2, 3, 4], d: 'Duck the moment it snaps.', rx: 1 },
    piano: { n: 'Grand Piano', k: 'duck', w: [0, 2, 3], d: 'Duck the moment it drops. Quick!', rx: .72 },
    cake: { n: 'Ticking Cake', k: 'cake', w: [1, 2, 2], d: 'Pass it on before it goes off.' },
    bow: { n: 'Curtain Call', k: 'kill', w: [0, 1, 3], d: 'A Sidestep will not save you.', noside: 1 },
  };
  const SUDDEN = { door: 3, bow: 3, piano: 2, chand: 2, cake: 1 };
  const BOSS = {
    open: { n: 'Cards on the Table', d: 'Every hand is played face up.' },
    tarn: { n: 'Tarnished Silver', d: 'Silver Trays do not work this act.' },
    fuse: { n: 'Short Fuse', d: 'Half the time to answer.' },
    greed: { n: 'Greedy House', d: 'Heat counts double.' },
    purse: { n: 'Closed Purse', d: 'The Dealer takes no payment.' },
    twice: { n: 'Double Feature', d: 'Every Doom comes back for an encore.' },
  };
  const BOSS_POOL = [['purse','open'], ['tarn','greed'], ['twice','fuse']];
  const GHOST = ['pick', 'enc', 'hush', 'swap'];
  const LETHAL = { kill: 1, duck: 1, cake: 1 };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pickW = (keys, w) => { let t = 0; for (const k of keys) t += w(k); let r = Math.random() * t; for (const k of keys) { r -= w(k); if (r <= 0) return k; } return keys[keys.length - 1]; };

  // ---------- reading the table ----------
  const sqOf = (hs, id) => (hs.pl[id] && hs.pl[id].sq) || null;
  const seatedIds = hs => Object.keys(hs.pl).filter(id => hs.pl[id].al === 1 && hs.pl[id].sq).sort((a, b) => hs.pl[a].sq.st - hs.pl[b].sq.st);
  const ghostIds = hs => Object.keys(hs.pl).filter(id => hs.pl[id].al !== 1 && hs.pl[id].sq && hs.pl[id].on !== 0);
  const has = (q, charm) => !!q && Array.isArray(q.m) && q.m.includes(charm);
  const limit = q => S.hand + (has(q, 'sleeve') ? 2 : 0);
  // where seat i of n is: [x, z, yaw facing the middle]
  function seat(i, n) {
    // At a two-player table the Dealer would hide a directly opposite seat.
    const places = n === 2 ? 3 : Math.max(1, n);
    const a = (i / places) * Math.PI * 2 + Math.PI;
    const x = Math.sin(a) * S.seatR, z = Math.cos(a) * S.seatR;
    return [x, z, Math.atan2(x, z)];
  }
  // the next seated player around the table from id, going dir (1 left, -1 right)
  function neighbour(hs, id, dir) {
    const n = hs.sh ? hs.sh.ns : 0, me = sqOf(hs, id);
    if (!me || !n) return '';
    const bySeat = {};
    for (const k of seatedIds(hs)) bySeat[hs.pl[k].sq.st] = k;
    for (let s = 1; s < n; s++) { const k = bySeat[((me.st + dir * s) % n + n) % n]; if (k && k !== id) return k; }
    return '';
  }
  // the heat weight the Dealer uses to pick a target
  function heat(hs, id) {
    const q = sqOf(hs, id);
    if (!q) return 0;
    const chips = q.c * (has(q, 'cold') ? .5 : 1) * (hs.sh && hs.sh.b === 'greed' ? 2 : 1);
    return 1 + chips / S.heat;
  }
  function pickTarget(hs, not) {
    const ids = seatedIds(hs).filter(id => id !== not);
    if (!ids.length) return '';
    const last = hs.sh.r && hs.sh.r.t;
    return pickW(ids, id => heat(hs, id) * (id === last && ids.length > 1 ? .35 : 1));
  }
  const drawCard = () => pickW(Object.keys(CARDS), k => CARDS[k].w);
  function drawDoom(hs) {
    const a = clamp(hs.sh.a, 1, 3) - 1;
    if (hs.sh.a >= 3 && hs.sh.n >= S.sudden) return pickW(Object.keys(SUDDEN), k => SUDDEN[k]);
    const keys = Object.keys(DOOMS).filter(k => DOOMS[k].w?.[a] > 0);
    return pickW(keys, k => DOOMS[k].w[a]);
  }
  const price = (q, p) => Math.max(1, p - (has(q, 'coupon') ? 1 : 0));
  const payCost = (hs, q) => S.pay[0] + S.pay[1] * hs.sh.a + S.pay[2] * (q.b | 0);
  const giveCard = (q, k) => { if (q.h.length < limit(q)) { q.h.push(k); return true; } return false; };
  const takeRandom = q => q.h.length ? q.h.splice(Math.floor(Math.random() * q.h.length), 1)[0] : '';
  function windowFor(hs, id) {
    let w = S.window[clamp(hs.sh.a, 1, 3) - 1];
    if (hs.sh.b === 'fuse' || (hs.sh.a >= 3 && hs.sh.n > S.sudden)) w *= .55;
    if (has(sqOf(hs, id), 'cushion')) w += 2;
    return w;
  }
  function reactFor(hs, id, key) {
    let r = (DOOMS[key].rx || 1) * S.react;
    const q = sqOf(hs, id);
    if (has(q, 'steady')) r *= 1.5;
    if (has(q, 'cushion')) r += .25;
    if (hs.sh.b === 'fuse') r *= .8;
    return r;
  }

  // ---------- the Dealer's turn ----------
  function flip(hs, key, target, encore) {
    const sh = hs.sh;
    sh.sv = (sh.sv | 0) + 1;
    const lone = DOOMS[key].k === 'social' || DOOMS[key].k === 'trial' || DOOMS[key].k === 'all' || DOOMS[key].k === 'gift';
    sh.d = { i: sh.sv, k: key, t: lone ? '' : target, ch: 0, from: '', gag: 0, en: 0, re: encore ? 1 : 0 };
    if(DOOMS[key].k==='social'){
      const ids=seatedIds(hs),first=target||ids[0];
      Object.assign(sh.d,{pair:[first,neighbour(hs,first,1)],votes:{},need:Math.max(1,Math.floor(ids.length/3))});
    }
    if(key==='inquiry')sh.d.cursed=shuffle(seatedIds(hs))[0];
    if(key==='saw'){
      sh.d.pair=sh.duel||shuffle(seatedIds(hs)).slice(0,2);
      sh.d.pulls={};sh.d.balance=0;
    }
    sh.duel=null;
    sh.s = 'flip'; hs.rem = S.flip; sh.pot = null;
    for (const id of ghostIds(hs)) { const q = sqOf(hs, id); if (q.bet && q.bet[0] !== sh.sv) q.bet = null; }
    ev(hs, ['sf', sh.sv, key, sh.d.t]);
  }
  // the target gets a fresh window (a passed Doom starts over for its new target)
  function open(hs) {
    const sh = hs.sh, d = sh.d, doom = DOOMS[d.k];
    if (doom.k === 'cake' && !d.ch) {
      sh.s = 'pot'; sh.pot = { h: d.t, dir: Math.random() < .5 ? 1 : -1, held: 0, n: 0 };
      hs._.fuse = sh.pot.remaining = rand(S.pot.fuse[0], S.pot.fuse[1]); hs.rem = 30;
      return;
    }
    sh.s = 'ans';
    if (doom.k === 'cake') {d.w=hs.rem=5;return;}
    if (doom.k === 'duck') {
      const rx = reactFor(hs, d.t, d.k), wait = rand(S.cue[0], S.cue[1]) * (sh.b === 'fuse' ? .6 : 1) + (has(sqOf(hs, d.t), 'cushion') ? .6 : 0);
      d.rx = H.kit.r2(rx); d.cue = H.kit.r2(rx + S.lag); hs.rem = wait + d.cue;
    } else { delete d.cue; delete d.rx; hs.rem = windowFor(hs, d.t); }
    d.w = H.kit.r2(hs.rem);
  }
  function nextDoom(hs) {
    const sh = hs.sh, seated = seatedIds(hs);
    if (seated.length <= 1) return finish(hs);
    while (sh.q.length) {
      const [k, t] = sh.q.shift();
      const who = hs.pl[t] && hs.pl[t].al === 1 ? t : pickTarget(hs);
      if (who) return flip(hs, k, who, true);
    }
    if (sh.a < 3 && sh.n >= sh.na) return shop(hs);
    const key = sh.nx || 'door';
    // The chair marker advances clockwise even if a card redirects a threat.
    const who=seated.find(id=>hs.pl[id].sq.st>(sh.cursor??-1))||seated[0];
    sh.cursor=hs.pl[who].sq.st;
    sh.n++;
    if (sh.a >= 3 && sh.n === S.sudden + 1) ev(hs, ['sd', sh.a]);
    const circuit=['ransom','chand','jury','door','pact','cake','vault','piano','fusebox','bow','greed','door'];
    const finale=['chand','door','piano','cake','bow'];
    const duel=['pact','chand','vault','door','cake','piano','fusebox','bow'];
    const deck=sh.a===3?finale:seated.length===2?duel:circuit;
    sh.turn=(sh.turn||0)+1;
    const pool=sh.a===3?deck:[...deck,'auction','shield','execute','switch','inquiry','saw','debt','ink','mouse','plate','chairs','interval'];
    const group=sh.a===3?'final':seated.length===2?'duel':'table';
    if(!sh.deck?.length || sh.group!==group){
      sh.group=group;sh.deck=shuffle([...new Set(pool)]);
    }
    // Avoid back-to-back repeats and long stretches without a threat.
    sh.calm=LETHAL[DOOMS[key].k]?0:(sh.calm||0)+1;
    let next=sh.deck.findIndex(k=>k!==key && (sh.calm<2 || LETHAL[DOOMS[k].k]));
    if(next<0 && sh.calm>=2)sh.nx=shuffle(finale.filter(k=>k!==key))[0];
    else sh.nx=sh.deck.splice(Math.max(0,next),1)[0];
    flip(hs,key,who);
  }
  function show(hs, long) { hs.sh.s = 'show'; hs.rem = long ? S.out : S.show; }
  // the Doom passes to someone else, who gets a fresh window
  function redirect(hs, to, by, card) {
    const d = hs.sh.d;
    d.from = by; d.t = to; d.tried=0; d.ch++; d.gag = 0;
    ev(hs, ['sp', by, card, to, d.i]);
    open(hs);
  }
  // the target lives
  function safe(hs, how, card, by) {
    const sh = hs.sh, d = sh.d, q = sqOf(hs, d.t);
    if(q?.sponsors){
      for(const k of q.sponsors){q.c+=4;sqOf(hs,k).c+=4;}
      delete q.sponsors;
    }
    if (q && how !== 'pay' && how !== 'lucky' && how !== 'nine') {
      q.c += S.survive + (has(q, 'spoon') ? 3 : 0);
      if (has(q, 'ledger')) q.lg = (q.lg | 0) + 1;
    }
    sh.r = { i: d.i, k: d.k, t: d.t, o: how, c: card || '', by: by || '' };
    ev(hs, ['sr', d.i, d.k, d.t, how, by || '']);
    settle(hs, false);
    show(hs);
  }
  // the Doom lands on its target
  function hit(hs, how) {
    const sh = hs.sh, d = sh.d, doom = DOOMS[d.k], id = d.t, q = sqOf(hs, id);
    if (!q || hs.pl[id].al !== 1) { sh.r = { i: d.i, k: d.k, t: id, o: 'gone', c: '', by: '' }; settle(hs, false); return show(hs); }
    if (doom.k === 'prank') {
      let lost = '';
      if (d.k === 'ink') { const n = Math.min(3, q.c); q.c -= n; lost = n + ''; }
      else if (d.k === 'mouse') lost = takeRandom(q);
      else if (d.k === 'plate') { const n = Math.floor(q.c / 2); q.c -= n; lost = n + ''; }
      sh.r = { i: d.i, k: d.k, t: id, o: 'prank', c: lost, by: d.from };
      ev(hs, ['sr', d.i, d.k, id, 'prank', d.from]);
      settle(hs, false);
      return show(hs);
    }
    if ((q.guardian || has(q, 'lucky')) && !q.lb) { q.lb = 1; sh.r = { i: d.i, k: d.k, t: id, o: 'lucky', c: '', by: '' }; ev(hs, ['sr', d.i, d.k, id, 'lucky', '']); settle(hs, false); return show(hs); }
    const nine = q.h.indexOf('nine');
    if (nine >= 0) { q.h.splice(nine, 1); sh.r = { i: d.i, k: d.k, t: id, o: 'nine', c: 'nine', by: '' }; ev(hs, ['sr', d.i, d.k, id, 'nine', '']); settle(hs, false); return show(hs); }
    sh.r = { i: d.i, k: d.k, t: id, o: how || 'out', c: '', by: d.from };
    ev(hs, ['sr', d.i, d.k, id, how || 'out', d.from]);
    out(hs, id, d.k, d.from);
    if (d.ch >= 2 && d.from && hs.pl[d.from]) {
      const fq = sqOf(hs, d.from);
      if (fq) fq.c += 2 * d.ch;
      ev(hs, ['sx', d.ch, d.from]);
    }
    settle(hs, true);
    show(hs, true);
  }
  function out(hs, id, key, by) {
    const p = hs.pl[id], q = p.sq;
    const left = neighbour(hs, id, 1), right = neighbour(hs, id, -1);
    p.al = 0;
    hs.sh.out = (hs.sh.out | 0) + 1; q.out = hs.sh.out;
    for (const k of new Set([left, right])) {
      const nq = sqOf(hs, k);
      if (k && has(nq, 'vulture') && q.h.length) giveCard(nq, takeRandom(q));
    }
    if (has(q, 'spite') && by && hs.pl[by]) {
      const bq = sqOf(hs, by);
      if (bq) { bq.c = Math.max(0, bq.c - 3); takeRandom(bq); }
    }
    if(hs.sh.out%3===0)for(const survivor of seatedIds(hs))giveCard(sqOf(hs,survivor),drawCard());
    q.legacy=q.h.slice();
    q.h = []; q.bet = null;
    ev(hs, ['so', id, key, by || '']);
  }
  // after a Doom resolves: pay the bets on it and queue an encore
  function settle(hs, fell) {
    const sh = hs.sh, d = sh.d;
    for (const id of ghostIds(hs)) {
      const q = sqOf(hs, id);
      if (!q.bet || q.bet[0] !== d.i) continue;
      const won = q.bet[1] === (fell ? 1 : 0);
      if (won) { q.c += 2 * q.bet[2]; q.gs = (q.gs | 0) + 1; } else q.gs = 0;
      ev(hs, ['sw', id, won ? 1 : 0, q.gs]);
      if (won && q.gs >= S.streak && !q.g) { q.g = GHOST[Math.floor(Math.random() * GHOST.length)]; q.gs = 0; ev(hs, ['sg', id, q.g]); }
      q.bet = null;
    }
    const lone = !d.t;
    if (!lone && !d.re && (d.en || sh.b === 'twice') && DOOMS[d.k].k !== 'cake') {
      const left = neighbour(hs, d.t, 1), right = neighbour(hs, d.t, -1);
      const lc = (sqOf(hs, left) || { c: -1 }).c, rc = (sqOf(hs, right) || { c: -1 }).c;
      const to = lc >= rc ? left : right;
      if (to) sh.q.push([d.k, to]);
    }
  }
  function everyone(hs) {
    const sh = hs.sh, d = sh.d, ids = seatedIds(hs);
    if (d.k === 'chairs' && ids.length > 1) {
      const moved = ids.map(id => takeRandom(sqOf(hs, id)));
      ids.forEach((id, i) => { const k = moved[(i - 1 + ids.length) % ids.length]; if (k) giveCard(sqOf(hs, id), k); });
    }
    if (d.k === 'interval') for (const id of ids) sqOf(hs, id).c += 3;
    sh.r = { i: d.i, k: d.k, t: '', o: d.k, c: '', by: '' };
    ev(hs, ['sr', d.i, d.k, '', d.k, '']);
    settle(hs, false);
    show(hs);
  }

  // ---------- acts and the shop ----------
  function pickBoss(hs, act) {
    const used = hs.sh ? hs.sh.used || [] : [];
    const pool = BOSS_POOL[act - 1].filter(k => !used.includes(k));
    return pool[Math.floor(Math.random() * pool.length)] || BOSS_POOL[act - 1][0];
  }
  function beginAct(hs) {
    const sh = hs.sh, ids = seatedIds(hs);
    for (const id of ids) {
      const q = sqOf(hs, id);
      q.lb = 0; q.rd = 0; q.o = [];
      for (let i = 0; i < (sh.a===1?1:S.draw) + (has(q, 'sleeve') ? 1 : 0); i++) giveCard(q, drawCard());
    }
    sh.n = 0; sh.na = sh.a < 3 ? Math.max(3, ids.length) : 0;
    nextDoom(hs);
  }
  function offers(q) {
    const cards = shuffle(Object.keys(CARDS)).slice(0, 3), charms = shuffle(Object.keys(CHARMS).filter(k => !q.m.includes(k))).slice(0, 2);
    return cards.map(k => ['c', k, price(q, CARDS[k].p), 0]).concat(charms.map(k => ['m', k, price(q, CHARMS[k].p), 0]));
  }
  function shop(hs) {
    const sh = hs.sh;
    for (const id of seatedIds(hs)) {
      const p = hs.pl[id], q = p.sq;
      p.sc = (p.sc || 0) + S.points.act; q.ac = (q.ac | 0) + 1;
      q.c += S.income + Math.min(has(q, 'piggy') ? 9 : S.interest.max, Math.floor(q.c / S.interest.per)) + (has(q, 'ledger') ? q.lg | 0 : 0);
      q.o = offers(q); q.rr = 0; q.rd = 0;
    }
    sh.s = 'shop'; sh.d = null; hs.rem = S.shop;
    ev(hs, ['ss']);
  }
  function closeShop(hs) {
    const sh = hs.sh;
    for (const id of seatedIds(hs)) { const q = sqOf(hs, id); q.o = []; q.rd = 0; }
    sh.a++; sh.b = pickBoss(hs, sh.a); (sh.used = sh.used || []).push(sh.b);
    sh.s = 'act'; hs.rem = S.intro; sh.q = [];
    ev(hs, ['sa', sh.a, sh.b]);
  }
  function finish(hs) {
    const sh = hs.sh, ids = seatedIds(hs);
    if (hs.ph !== 'play') return;
    const win = ids.length === 1 ? ids[0] : '';
    if (win) { const p = hs.pl[win]; p.sc = (p.sc || 0) + S.points.win + S.points.act; p.sq.ac = (p.sq.ac | 0) + 1; }
    for (const id in hs.pl) { const q = hs.pl[id].sq; if (q) hs.pl[id].sc = (hs.pl[id].sc || 0) + Math.floor(q.c / S.points.chips); }
    sh.s = 'done'; sh.d = null; sh.pot = null;
    end(hs, 'w:' + win);
  }

  // ---------- actions ----------
  const live = (hs, serial) => hs.sh && hs.sh.d && hs.sh.d.i === serial && (hs.sh.s === 'ans' || hs.sh.s === 'pot');
  function playCard(hs, id, a) {
    const sh = hs.sh, p = hs.pl[id], q = p && p.sq;
    const [, , serial, idx, key, arg] = a;
    if (!q || p.al !== 1 || !CARDS[key] || q.h[idx] !== key) return;
    const card = CARDS[key], d = sh.d;
    if (card.t === 'any') {
      if (key !== 'peek' || !hs.pl[arg] || arg === id || !hs.pl[arg].sq) return;
      (q.peeks ||= {})[arg]=Date.now()+8000;
      q.h.splice(idx, 1); ev(hs, ['pk', id, arg]); return;
    }
    if (card.t === 'pas') return;
    if (sh.s === 'pot' && d && d.i === serial && sh.pot && sh.pot.h === id && sh.pot.held >= S.pot.hold) {
      // while holding the cake: a Looking Glass turns it back the other way, a Finger Point throws it to the richest
      if (key === 'glass') { q.h.splice(idx, 1); sh.pot.dir *= -1; ev(hs, ['sp', id, key, '', d.i]); passCake(hs, id); }
      else if (key === 'point') { const to = richest(hs, id); if (!to) return; q.h.splice(idx, 1); ev(hs, ['sp', id, key, to, d.i]); passCake(hs, id, to); }
      return;
    }
    if (!live(hs, serial) || sh.s !== 'ans') return;
    if (card.t === 'def') {
      if (d.t !== id || d.gag) return;
      const doom = DOOMS[d.k];
      if (key === 'side') { if (doom.noside) return ev(hs, ['sn', id, 'noside']); q.h.splice(idx, 1); return safe(hs, 'side', key, id); }
      if (key === 'tray') { if (sh.b === 'tarn') return ev(hs, ['sn', id, 'tarn']); q.h.splice(idx, 1); return safe(hs, 'tray', key, id); }
      if (d.ch >= S.chainMax) return ev(hs, ['sn', id, 'chain']);
      if (key === 'glass') {
        const to = neighbour(hs, id, arg === -1 ? -1 : 1);
        if (!to) return;
        q.h.splice(idx, 1); return redirect(hs, to, id, key);
      }
      if (key === 'point') { const to = richest(hs, id); if (!to) return; q.h.splice(idx, 1); return redirect(hs, to, id, key); }
      return;
    }
    // meddles
    if (d.t === id || !d.t) return;
    if (meddle(hs, id, key, arg)) q.h.splice(idx, 1);
  }
  // a meddle by a seated player or a ghost: true if it happened
  function meddle(hs, id, key, arg) {
    const sh = hs.sh, d = sh.d, tq = sqOf(hs, d.t);
    if (key === 'swap') {
      if (d.ch >= S.chainMax) { ev(hs, ['sn', id, 'chain']); return false; }
      if (!hs.pl[arg] || hs.pl[arg].al !== 1 || arg === d.t || arg === id) return false;
      redirect(hs, arg, id, key); return true;
    }
    if (key === 'enc') { if (d.en || d.re) return false; d.en = 1; ev(hs, ['sp', id, key, d.t, d.i]); return true; }
    if (key === 'hush') { if (d.gag) return false; d.gag = 1; ev(hs, ['sp', id, key, d.t, d.i]); return true; }
    if (key === 'pick') {
      if (!tq || !tq.h.length) return false;
      const got = takeRandom(tq), mq = sqOf(hs, id);
      if (hs.pl[id].al === 1 && mq) giveCard(mq, got);
      ev(hs, ['sp', id, key, d.t, d.i]); return true;
    }
    return false;
  }
  function richest(hs, id) {
    const ids = seatedIds(hs).filter(k => k !== id);
    if (!ids.length) return '';
    const top = Math.max(...ids.map(k => heat(hs,k)));
    const all = ids.filter(k => heat(hs,k) === top);
    return all[Math.floor(Math.random() * all.length)];
  }
  function passCake(hs, id, to) {
    const pot = hs.sh.pot;
    to = to || neighbour(hs, id, pot.dir);
    if (!to) return;
    pot.h = to; pot.held = 0; pot.n++; hs.sh.d.t = to; hs.sh.d.from = id;
    ev(hs, ['pp', id, to]);
  }
  // Simultaneous challenges use the host's clock and one commitment per seat.
  const needle = t => .5+.5*Math.sin(t*3.7);
  function closeTrial(hs) {
    const d=hs.sh.d, ids=seatedIds(hs);
    if(d.k==='saw'){
      const players=shuffle(ids.filter(id=>d.pair.includes(id)));
      players.sort((a,b)=>(d.answers[b]??-1)-(d.answers[a]??-1));
      const loser=players.length>1?players.at(-1):'';
      if(loser)hs.sh.q.unshift(['door',loser]);
      for(const id of ids)sqOf(hs,id).receipt=id===loser?'Last place - Escape next':players.includes(id)?'Safe':'Duel over';
      return everyone(hs);
    }
    const thieves=ids.filter(id=>d.answers[id]===1).length;
    for(const id of ids){
      const q=sqOf(hs,id), a=d.answers[id];
      let gain;
      if(d.k==='greed') gain=a===1?(thieves===1?8:-3):a===0?(thieves===1?0:3):-2;
      else if(d.k==='vault') gain=a===1?5:-2;
      else {
        gain=a===3?4:0;
        if(!gain && !takeRandom(q)){q.receipt='Wire failed - No cards to lose';continue;}
      }
      q.c=Math.max(0,q.c+gain);
      q.receipt=gain>0?'+'+gain+' chips':d.k==='fusebox'?'Wire failed · lost a card':gain+' chips';
    }
    everyone(hs);
  }
  function decide(hs,id,choice){
    const d=hs.sh.d,q=sqOf(hs,id);
    if(!q||hs.pl[id].al!==1||d.votes[id]!==undefined||!Number.isInteger(choice))return;
    const ids=seatedIds(hs);
    if(d.k==='auction'){if(choice<0||choice>Math.min(8,q.c))return;}
    else if(['shield','execute','inquiry'].includes(d.k)){
      if(!ids[choice]||ids[choice]===id||d.k==='execute'&&id!==d.pair[0])return;
    }else if(d.k==='debt'){
      if(![0,1,2].includes(choice)||choice===0&&q.c<4||choice===1&&!q.h.length)return;
    }else if(d.k==='ransom'){
      if(id===d.pair[0]||!q.h[choice])return;
      q.h.splice(choice,1);
    }else if(d.k==='draft'){
      const k=['nine','glass','pick'][choice];
      if(!k)return;
      if(q.h.length>=limit(q))q.h.pop();
      giveCard(q,k);
    }else if(![0,1].includes(choice)||d.k==='pact'&&!d.pair.includes(id))return;
    d.votes[id]=choice;
    const eligible=d.k==='execute'?[d.pair[0]]:d.k==='pact'?d.pair:seatedIds(hs).filter(k=>d.k!=='ransom'||k!==d.pair[0]);
    if(eligible.every(k=>d.votes[k]!==undefined))hs.rem=Math.min(hs.rem,2);
  }
  function resolveSocial(hs){
    const d=hs.sh.d,[a,b]=d.pair,ids=seatedIds(hs),votes=ids.filter(id=>d.votes[id]!==undefined);
    let risk='',result='Insurance dealt · Keep your hand secret';
    const name=id=>hs.pl[id]?.nm||'A player';
    if(d.k==='auction'){
      const winner=votes.filter(k=>d.votes[k]>0&&votes.filter(i=>d.votes[i]===d.votes[k]).length===1).sort((x,y)=>d.votes[y]-d.votes[x])[0];
      result='No unique bid';
      if(winner){const q=sqOf(hs,winner);q.c-=d.votes[winner];if(q.h.length>=limit(q))q.h.pop();giveCard(q,drawCard());result=name(winner)+' won for '+d.votes[winner]+' chips';}
    }else if(d.k==='inquiry'){
      const count=ids.map((_,i)=>votes.filter(k=>d.votes[k]===i).length),top=Math.max(...count);
      risk=top>ids.length/2?ids[count.indexOf(top)]:'';
      if(risk===d.cursed)for(const k of votes)if(ids[d.votes[k]]===risk)sqOf(hs,k).c+=4;
      result='Cursed seat - '+name(d.cursed)+(risk?' - Accused '+name(risk):' - No majority');
    }else if(d.k==='execute'){
      const other=ids[d.votes[a]]||b;
      hs.sh.duel=[a,other];hs.sh.q.unshift(['saw',a]);result=name(a)+' versus '+name(other);
    }else if(d.k==='shield'){
      const target=ids[0];
      for(const k of votes){const q=sqOf(hs,ids[d.votes[k]]);if(q)(q.sponsors ||= []).push(k);}
      const chosen=shuffle(ids.filter(k=>sqOf(hs,k).sponsors))[0]||target;
      for(const k of ids)if(k!==chosen)delete sqOf(hs,k).sponsors;
      hs.sh.q.unshift(['door',chosen]);result=name(chosen)+' faces the test';
    }else if(d.k==='switch'){
      const volunteer=shuffle(votes.filter(k=>k!==a&&d.votes[k]))[0];
      if(volunteer)sqOf(hs,volunteer).c+=6;
      hs.sh.q.unshift(['cake',volunteer||a]);result=name(volunteer||a)+' holds the switch';
    }else if(d.k==='debt'){
      for(const k of ids){const q=sqOf(hs,k),v=d.votes[k];if(v===0)q.c=Math.max(0,q.c-4);else if(v===1)takeRandom(q);else{if(v===2)q.c+=5;hs.sh.q.push(['door',k]);}}
      result='Debts collected - Risk takers face the trapdoor';
    }else if(d.k==='jury'){
      let left=0,right=0;
      for(const id of votes){
        const q=sqOf(hs,id), power=q.m.includes('seal')?2:1;
        if(d.votes[id]===0)left+=power;else right+=power;
      }
      risk=left===right?'':left>right?b:a;
      result=left+' to '+right+(risk?' · Last chance to escape':' · Both pardoned');
    }else if(d.k==='ransom'){
      risk=votes.length<d.need?a:'';
      result=votes.length+'/'+d.need+(risk?' · Rescue failed':' · Captive freed');
      if(!risk)for(const id of votes)sqOf(hs,id).c+=3;
    }else if(d.k==='pact' && ids.includes(a)&&ids.includes(b)){
      if(votes.length!==2){
        for(const id of votes)sqOf(hs,id).c+=2;
        d.result=votes.length?'Deal expired - Respondent earns 2 chips':'Deal expired - No reward';
        return everyone(hs);
      }
      const x=d.votes[a]===1,y=d.votes[b]===1;
      if(x!==y){
        const thief=sqOf(hs,x?a:b),victim=sqOf(hs,x?b:a);
        if(thief.h.length>=limit(thief))thief.h.pop();
        giveCard(thief,takeRandom(victim)||drawCard());
        result=(hs.pl[x?a:b].nm||'A traitor')+' took a card';
      }else{
        for(const id of d.pair){
          const q=sqOf(hs,id);
          if(x)q.c=Math.max(0,q.c-3);else if(!giveCard(q,drawCard()))q.c+=3;
        }
        result=x?'Both betrayed · −3 chips each':'Mutual trust · Both rewarded';
      }
    }
    d.result=result;
    if(risk && ids.includes(risk))hs.sh.q.unshift(['door',risk]);
    everyone(hs);
  }
  function act(hs, id, a) {
    const sh = hs.sh, p = hs.pl[id], q = p && p.sq;
    if (!sh || !q || hs.ph !== 'play') return;
    const kind = a[1], d = sh.d;
    if(kind==='will' && p.al!==1 && q.legacy?.length && hs.pl[a[2]]?.al===1){
      const heir=sqOf(hs,a[2]);for(const k of q.legacy)if(!giveCard(heir,k))heir.c+=2;
      q.legacy=[];return;
    }
    if(kind==='decide' && sh.s==='social' && d.i===a[2] && hs.rem>0)return decide(hs,id,a[3]);
    if(kind==='escape' && sh.s==='ans' && d.i===a[2] && d.t===id && ['kill','cake'].includes(DOOMS[d.k].k) && hs.rem>0 && !d.tried){
      d.tried=1;
      const t=Number.isFinite(a[3])?clamp(a[3],hs.rem,hs.rem+.25):hs.rem;
      if(Math.abs(needle(t*.55)-.5)<.18)return safe(hs,'escape','',id);
      return;
    }
    if (kind === 'trial') {
      if(sh.s!=='trial'||p.al!==1||!d||a[2]!==d.i||hs.rem<=0||![0,1].includes(a[3])) return;
      const prev=d.answers[id];
      if(d.k==='saw'){
        const pulls=d.pulls[id]||[];
        if(d.pair.includes(id)&&pulls.length<3&&(!pulls.length||pulls.at(-1)-hs.rem>=.55)){
          const t=Number.isFinite(a[4])?clamp(a[4],hs.rem,hs.rem+.25):hs.rem;
          const power=1-Math.abs(needle(t)-.5)*2;
          d.answers[id]=(prev||0)+power;
          d.balance+=power*(id===d.pair[0]?1:-1);
          pulls.push(hs.rem);d.pulls[id]=pulls;
          if(d.pair.every(k=>d.pulls[k]?.length===3))hs.rem=Math.min(1.5,hs.rem);
        }
      }else if(d.k==='fusebox'){
        const i=prev??0;
        if(i>=0 && i<3) d.answers[id]=d.code[i]===a[3]?i+1:-1;
      } else if(prev===undefined) {
        const t=Number.isFinite(a[4])?clamp(a[4],hs.rem,hs.rem+.25):hs.rem;
        d.answers[id]=d.k==='greed'?a[3]:Number(Math.abs(needle(t)-.5)<.18);
      }
      return;
    }
    if (kind === 'play') {
      const before=q.h.length;
      playCard(hs,id,a);
      if(q.h.length<before && CARDS[a[4]]) {
        const suit=CARDS[a[4]].t;
        if(suit==='def' && (q.blocks=(q.blocks||0)+1)===3)q.guardian=true;
        if(suit==='med' && (q.schemes=(q.schemes||0)+1)%3===0)giveCard(q,'hush');
        q.run=q.lastSuit && q.lastSuit!==suit?(q.run||1)+1:1;
        q.lastSuit=suit;
        if(q.run>=3){
          q.c+=5; q.run=0; q.lastSuit='';
          giveCard(q,drawCard()); ev(hs,['run',id]);
        }
      }
      return;
    }
    if (kind === 'pay') {
      if (!live(hs, a[2]) || sh.s !== 'ans' || d.t !== id || d.gag || sh.b === 'purse' || p.al !== 1) return;
      const cost = payCost(hs, q);
      if (q.c < cost) return ev(hs, ['sn', id, 'poor']);
      q.c -= cost; q.b = (q.b | 0) + 1;
      return safe(hs, 'pay', '', id);
    }
    if (kind === 'duck') {
      if (!live(hs, a[2]) || sh.s !== 'ans' || d.t !== id || DOOMS[d.k].k !== 'duck') return;
      const t = Number.isFinite(+a[3]) ? clamp(+a[3], hs.rem, hs.rem + .6) : hs.rem;
      if (t > d.cue + .05) return hit(hs, 'flinch');
      if (t >= d.cue - d.rx) return safe(hs, 'duck', '', id);
      return hit(hs, 'late');
    }
    if (kind === 'pass') {
      if (sh.s !== 'pot' || !d || d.i !== a[2] || !sh.pot || sh.pot.h !== id || sh.pot.held < S.pot.hold) return;
      return passCake(hs, id);
    }
    if (kind === 'bet') {
      if (p.al === 1 || !live(hs, a[2]) || q.bet || !d.t || (sh.s === 'ans' && d.w - hs.rem > S.betFor)) return;
      const stake = Math.min(S.bet, q.c);
      q.c -= stake; q.bet = [d.i, a[3] ? 1 : 0, stake];
      return;
    }
    if (kind === 'ghost') {
      if (p.al === 1 || !q.g || !live(hs, a[2]) || sh.s !== 'ans' || !d.t) return;
      if (meddle(hs, id, q.g, a[3])) q.g = '';
      return;
    }
    if (sh.s !== 'shop' || p.al !== 1) return;
    if (kind === 'buy') {
      const o = q.o[a[2] | 0];
      if (!o || o[3] || q.c < o[2]) return;
      if (o[0] === 'c' && q.h.length >= limit(q)) return ev(hs, ['sn', id, 'full']);
      if (o[0] === 'm' && (q.m.length >= S.charms || q.m.includes(o[1]))) return ev(hs, ['sn', id, 'slots']);
      q.c -= o[2]; o[3] = 1;
      if (o[0] === 'c') q.h.push(o[1]); else q.m.push(o[1]);
    } else if (kind === 'sell') {
      const i = a[2] | 0, k = q.m[i];
      if (!k) return;
      q.m.splice(i, 1); q.c += Math.floor(CHARMS[k].p / 2);
    } else if (kind === 'reroll') {
      const cost = Math.max(1, 2 + (q.rr | 0) - (has(q, 'coupon') ? 1 : 0));
      if (q.c < cost) return;
      q.c -= cost; q.rr = (q.rr | 0) + 1; q.o = offers(q);
    } else if (kind === 'ready') q.rd = 1;
  }

  // ---------- one host step ----------
  function tick(hs, ros, dt) {
    const sh = hs.sh;
    if (!sh || hs.ph !== 'play') return;
    const d = sh.d;
    // somebody left the table: their Doom moves on
    if (d && d.t && (sh.s === 'ans' || sh.s === 'pot') && !(hs.pl[d.t] && hs.pl[d.t].al === 1)) {
      if (sh.s === 'pot') { const to = pickTarget(hs); if (to) { sh.pot.h = d.t = to; sh.pot.held = 0; } else return finish(hs); }
      else { sh.r = { i: d.i, k: d.k, t: d.t, o: 'gone', c: '', by: '' }; return show(hs); }
    }
    if (sh.s === 'pot' && sh.pot) {
      if (!(hs._.fuse > 0)) hs._.fuse = sh.pot.remaining || 10;
      sh.pot.held = H.kit.r2(sh.pot.held + dt);
      hs._.fuse -= dt; sh.pot.remaining=H.kit.r2(hs._.fuse); hs.rem = Math.max(hs.rem, 1);
      if (hs._.fuse <= 0) {
        // Even a last-frame pass allows one skill save before the blast.
        sh.pot=null;sh.s='ans';d.w=hs.rem=5;d.tried=0;return;
      }
      return;
    }
    if (sh.s === 'shop' && hs.rem > 1 && seatedIds(hs).every(id => hs.pl[id].sq.rd)) hs.rem = 1;
    if (hs.rem > 0) return;
    if (sh.s === 'act') return beginAct(hs);
    if(sh.s==='social')return resolveSocial(hs);
    if(sh.s==='flip' && DOOMS[d.k].k==='social'){
      sh.s='social'; d.w=hs.rem=15; return;
    }
    if (sh.s === 'trial') return closeTrial(hs);
    if (sh.s === 'flip' && DOOMS[d.k].k === 'trial') {
      d.code=Array.from({length:3},()=>Math.random()<.5?0:1);
      d.answers={}; sh.s='trial'; d.w=hs.rem=11;
      return;
    }
    if (sh.s === 'flip') { const k = DOOMS[d.k].k; if (k === 'all' || k === 'gift') return everyone(hs); return open(hs); }
    if (sh.s === 'ans') return hit(hs, d.k==='cake'?'cake':DOOMS[d.k].k === 'duck' ? 'late' : 'out');
    if (sh.s === 'show') return nextDoom(hs);
    if (sh.s === 'shop') return closeShop(hs);
  }

  // ---------- bots ----------
  function bots(hs, ros, dt) {
    const sh = hs.sh;
    for (const id in hs.bots) {
      const b = hs.bots[id], p = hs.pl[id], q = p && p.sq;
      if (!q) continue;
      const [x, z, yaw] = seat(q.st, sh ? sh.ns : 1);
      b.x = x; b.z = z; b.y = 0; b.vy = 0; b.po = p.al === 1 ? 1 : 0;
      if (!sh || hs.ph !== 'play') { b.yaw = yaw; continue; }
      const d = sh.d, ai = hs._.ai[id] = hs._.ai[id] || {};
      // look at whoever the Doom is on
      const look = d && d.t && d.t !== id && hs.pl[d.t] && hs.pl[d.t].sq ? seat(hs.pl[d.t].sq.st, sh.ns) : [0, 0];
      const want = d && d.t && d.t !== id ? Math.atan2(-(look[0] - x), -(look[1] - z)) : yaw;
      let dy = want - (b.yaw || 0); dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.yaw = (b.yaw || 0) + dy * Math.min(1, dt * 4);
      const push = a => act(hs, id, ['', ...a]);
      if(sh.s==='social'){
        if(p.al===1 && d.votes[id]===undefined && hs.rem<11 && Math.random()<dt*.6){
          if(d.k==='ransom' && ai.generous===undefined)ai.generous=Math.random()<.6;
          if(d.k!=='ransom'||ai.generous){
            const seats=seatedIds(hs);
            const choice=['execute','inquiry','shield'].includes(d.k)?seats.indexOf(shuffle(seats.filter(k=>k!==id))[0]):
              d.k==='ransom'?0:Math.floor(Math.random()*(d.k==='auction'?Math.min(9,q.c+1):['draft','debt'].includes(d.k)?3:2));
            push(['decide',d.i,choice]);
          }
        }
        continue;
      }
      if(sh.s==='trial' && p.al===1){
        if(hs.rem<8-q.st*.08 && Math.random()<dt*3){
          const i=d.answers[id]??0;
          const v=d.k==='fusebox' && Math.random()<.82?d.code[i]:Math.random()<.5?0:1;
          push(['trial',d.i,v,hs.rem]);
        }
        continue;
      }
      if (sh.s === 'shop' && p.al === 1) { if (!q.rd) botShop(hs, id, q, push); continue; }
      if (!d) continue;
      const key = d.i + ':' + d.t + ':' + d.ch;
      if (ai.k !== key) { ai.k = key; ai.at = rand(.7, 2.2); ai.med = Math.random(); ai.done = 0; }
      ai.at -= dt;
      if (p.al !== 1) { // a ghost bets early and plays a ghost card sometimes
        if (sh.s === 'ans' && !q.bet && ai.at < 1 && d.t) push(['bet', d.i, Math.random() < .45 ? 1 : 0]);
        if (sh.s === 'ans' && q.g && ai.at < 0 && !ai.done && ai.med < .35) { ai.done = 1; push(['ghost', d.i, richest(hs, d.t)]); }
        continue;
      }
      if (sh.s === 'pot' && sh.pot && sh.pot.h === id) {
        if (sh.pot.held > (ai.hold || (ai.hold = rand(.8, 2.6)))) { ai.hold = 0; push(['pass', d.i]); }
        continue;
      }
      if (sh.s !== 'ans' || ai.at > 0 || ai.done) continue;
      ai.done = 1;
      const doom = DOOMS[d.k];
      if (d.t === id) {
        if (d.gag) { if (doom.k === 'duck') duckBot(hs, id, d, ai); continue; }
        const lethal = !!LETHAL[doom.k];
        const pick = k => q.h.indexOf(k);
        let i;
        if (lethal && sh.b !== 'tarn' && (i = pick('tray')) >= 0) push(['play', d.i, i, 'tray']);
        else if ((lethal || Math.random() < .3) && !doom.noside && (i = pick('side')) >= 0) push(['play', d.i, i, 'side']);
        else if (lethal && d.ch < S.chainMax && (i = pick('glass')) >= 0) push(['play', d.i, i, 'glass', Math.random() < .5 ? 1 : -1]);
        else if (lethal && d.ch < S.chainMax && (i = pick('point')) >= 0) push(['play', d.i, i, 'point']);
        else if (lethal && sh.b !== 'purse' && q.c >= payCost(hs, q) && doom.k !== 'duck') push(['pay', d.i]);
        else if (doom.k === 'duck') duckBot(hs, id, d, ai);
        continue;
      }
      if (!d.t) continue;
      // meddling: now and then, and mostly against whoever is richer
      const meds = ['pick', 'hush', 'enc', 'swap'].filter(k => q.h.includes(k));
      if (!meds.length || ai.med > .3) continue;
      const k = meds[Math.floor(Math.random() * meds.length)], i = q.h.indexOf(k);
      if (k === 'swap') { const to = richest(hs, id); if (to && to !== d.t) push(['play', d.i, i, k, to]); }
      else if (k === 'hush' && !LETHAL[doom.k]) continue;
      else push(['play', d.i, i, k]);
    }
  }
  function duckBot(hs, id, d, ai) {
    // wait for the drop, then react (sometimes too early or too late)
    ai.duck = (Math.random() < .1 ? -.3 : rand(.15, 1.05)) * (d.rx || 1);
    ai.duckAt = d.i + ':' + d.t + ':' + d.ch;
    ai.done = 1; ai.ducking = 1;
  }
  function botDucks(hs) {
    const sh = hs.sh, d = sh && sh.d;
    if (!d || sh.s !== 'ans' || DOOMS[d.k].k !== 'duck' || !hs.bots[d.t]) return;
    const ai = hs._.ai[d.t];
    if (!ai || !ai.ducking || ai.duckAt !== d.i + ':' + d.t + ':' + d.ch) return;
    if (hs.rem <= d.cue - ai.duck) { ai.ducking = 0; act(hs, d.t, ['', 'duck', d.i, hs.rem]); }
  }
  function botShop(hs, id, q, push) {
    const defs = q.h.filter(k => CARDS[k].t === 'def' || k === 'nine').length;
    const order = q.o.map((o, i) => [o, i]).filter(([o]) => !o[3] && o[2] <= q.c);
    const card = order.find(([o]) => o[0] === 'c' && (defs < 2 ? CARDS[o[1]].t === 'def' || o[1] === 'nine' : true) && q.h.length < limit(q));
    const charm = order.find(([o]) => o[0] === 'm' && q.m.length < S.charms && q.c - o[2] >= 2);
    if (defs < 2 && card) return push(['buy', card[1]]);
    if (charm && Math.random() < .7) return push(['buy', charm[1]]);
    if (card && q.c - card[0][2] >= 4) return push(['buy', card[1]]);
    push(['ready']);
  }

  const RULES = {
    rounds: hs => hs.cfg.shuf.rounds,
    pre: () => S.pre,
    play(hs) { const sh = hs.sh; sh.s = 'act'; ev(hs, ['sa', sh.a, sh.b]); return S.intro; },
    assign(hs, ids) {
      const n = Math.min(12, ids.length), order = shuffle(ids);
      hs.sh = { a: 1, s: 'deal', b: '', n: 0, na: 0, sv: 0, d: null, r: null, nx: '', q: [], pot: null, ns: n, out: 0, used: [] };
      hs.sh.b = pickBoss(hs, 1); hs.sh.used.push(hs.sh.b); hs.sh.nx = 'draft';
      order.forEach((id, i) => {
        const p = hs.pl[id];
        p.t = 's';
        if (i >= 12) { p.al = 0; p.t = ''; delete p.sq; return; } // the table seats twelve; the rest watch
        const [x, z, yaw] = seat(i, n);
        p.sp = [H.kit.r2(x), H.kit.r2(z), H.kit.r2(yaw)];
        const q = p.sq = { st: i, h: [], c: S.start.chips, m: [], o: [], rr: 0, rd: 0, b: 0, lb: 0, lg: 0, bet: null, gs: 0, g: '', ac: 0, out: 0 };
        q.h.push(Math.random() < .5 ? 'side' : 'tray');
        while (q.h.length < S.start.cards) q.h.push(drawCard());
        const b = hs.bots[id];
        if (b) { b.x = x; b.z = z; b.y = 0; b.yaw = yaw; b.po = 1; b.m = ''; }
      });
      hs._.fuse = 0;
    },
    act,
    tick(hs, ros, dt) { tick(hs, ros, dt); botDucks(hs); },
    check() { },
    bots,
    lobby(hs) { delete hs.sh; for (const id in hs.pl) delete hs.pl[id].sq; },
  };
  H.addMode('shuf', { name: 'Death by Shuffle', map: 'parlor', min: 2 }, { rounds: 2 }, RULES);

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

  LM.shuffle = { _flip: flip, S, CARDS, CHARMS, DOOMS, BOSS, seat, neighbour, heat, pickTarget, seatedIds, payCost, limit, windowFor, has };

  // ---------- helpers the page and the tests share ----------
  // what a card can do right now for player id: '' if it can be played, otherwise why not
  function why(s, id, key) {
    const sh = s.sh, p = s.pl[id], q = p && p.sq, d = sh && sh.d, card = CARDS[key];
    if (!q || p.al !== 1 || s.ph !== 'play' || !card) return 'Not now';
    if (card.t === 'pas') return 'Works by itself';
    if (card.t === 'any') return '';
    if (sh.s === 'pot' && sh.pot && sh.pot.h === id) return key === 'glass' || key === 'point' ? (sh.pot.held >= S.pot.hold ? '' : 'Hold it a moment') : 'Pass the cake';
    if (sh.s !== 'ans' || !d) return 'Wait for a Doom';
    if (card.t === 'def') {
      if (d.t !== id) return 'Only when it is on you';
      if (d.gag) return 'You are hushed';
      if (key === 'side' && DOOMS[d.k].noside) return 'Not against ' + DOOMS[d.k].n;
      if (key === 'tray' && sh.b === 'tarn') return 'Tarnished this act';
      if ((key === 'glass' || key === 'point') && d.ch >= S.chainMax) return 'It will not move again';
      return '';
    }
    if (!d.t || d.t === id) return d.t === id ? 'Not on yourself' : 'Nothing to meddle with';
    if (key === 'enc' && (d.en || d.re)) return 'Already coming back';
    if (key === 'hush' && d.gag) return 'Already hushed';
    if (key === 'swap' && d.ch >= S.chainMax) return 'It will not move again';
    return '';
  }
  // whose hands this player may look at: their own, everyone's under Cards on the Table, and a fresh Peephole
  const shows = (s, me, other, peeks) => other === me || (s.sh && s.sh.b === 'open' && s.ph === 'play') || !!(peeks && peeks[other] > Date.now());
  Object.assign(LM.shuffle, { why, shows, GHOST });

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
    light: { hemi: [0xffd9b0, 0x3a2030, .7], sun: [0xffc890, .35, [3, 12, 4]], fog: [0x1a0d16, 14, 40], phong: true }, build: parlourSet };

  let V = null, UI = null;
  const COL = [0xff5a36, 0x3fd0e0, 0xffd23f, 0x7ed957, 0xb07cff, 0xff7eb6, 0xf4f4f4, 0x4f7cff, 0xff9f1c, 0x2ec4b6];
  const hexOf = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lam = c => new T3.MeshLambertMaterial({ color: c });
  // the face of a Doom card or the back of every card, painted once
  const faces = {};
  // Two-colour prints for the Dealer's deck, drawn once per texture.
  function printDoom(c, key) {
    const ink = '#341727', red = '#ba373d', gold = '#e8b453', paper = '#fff0cf';
    c.save();
    c.translate(128, 171);
    const box = (x,y,w,h,col) => { c.fillStyle = col; c.fillRect(x,y,w,h); };
    const disc = (x,y,r,col) => {
      c.fillStyle = col; c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.fill();
    };
    const shape = (col,...xy) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(xy[0],xy[1]);
      for (let i=2;i<xy.length;i+=2) c.lineTo(xy[i],xy[i+1]);
      c.closePath(); c.fill();
    };
    disc(0,0,83,ink); disc(0,0,79,gold); disc(0,0,75,ink);
    for (let i=0;i<16;i++) {
      c.rotate(Math.PI/8);
      shape(gold,0,-72,2,-66,0,-60,-2,-66);
    }
    switch (key) {
      case 'ink':
        disc(-21,29,26,red); box(-38,-6,34,12,paper);
        shape(paper,-20,24,15,-42,54,-54,37,-14,4,0);
        shape(ink,-18,23,34,-35,6,0);
        disc(25,36,8,red); disc(44,26,4,red); break;
      case 'mouse':
        c.rotate(-.32); box(-38,-47,76,94,gold); box(-31,-40,62,80,red);
        box(-25,-34,50,45,paper); box(-20,-29,40,35,ink);
        for(let i=-24;i<=24;i+=8) box(i,9,5,13,ink);
        shape(gold,-16,1,10,-24,19,1); disc(7,-7,4,red); break;
      case 'plate':
        disc(0,0,53,paper); disc(0,0,43,red); disc(0,0,39,ink);
        for(const [x,y] of [[-15,-10],[15,-13],[3,16]]) {
          disc(x,y,15,gold); shape(red,x,y-10,x+6,y,x,y+10,x-6,y);
        }
        break;
      case 'chairs':
        for(let i=0;i<3;i++) {
          box(-13,-55,26,19,red); box(-16,-34,32,6,paper);
          for(const x of [-12,8]) box(x,-28,4,12,gold);
          shape(gold,20,-31,39,-18,41,-25,49,-3,26,-8,33,-12);
          c.rotate(2*Math.PI/3);
        }
        break;
      case 'vault': case 'greed': case 'fusebox':
        c.fillStyle=red; c.fillRect(-60,-43,120,90); disc(0,0,32,gold); disc(0,0,18,paper);
        c.fillStyle=red; c.fillRect(-5,-34,10,41); break;
      case 'interval':
        for(let i=0;i<3;i++) {
          const x=(i-1)*32, y=i===1?-44:-13;
          for(let j=24;j>=y;j-=9) { box(x-14,j,28,7,gold); box(x-9,j,4,7,paper); }
        }
        shape(red,-34,36,34,36,0,53); break;
      case 'door':
        shape(red,-42,-6,42,-6,57,32,-57,32);
        shape(ink,-36,0,36,0,45,25,-45,25);
        shape(gold,-42,-9,-30,-47,30,-47,42,-9);
        disc(0,-34,7,ink); box(-5,-21,10,29,paper);
        shape(paper,-16,6,16,6,0,22); break;
      case 'chand':
        box(-3,-59,6,94,gold);
        for(const x of [-44,-23,0,23,44]) {
          const y=9-Math.abs(x)*.55;
          box(x-4,y-15,8,21,paper); disc(x,y-22,6,red);
          shape(gold,x-7,y+4,x+7,y+4,0,31);
          shape(paper,x,y+9,x+5,y+21,x,y+33,x-5,y+21);
        }
        break;
      case 'piano':
        shape(red,-47,0,-47,-20,43,-46,46,0);
        box(-48,-3,96,6,gold);
        for(let i=0;i<8;i++) box(-47+i*12,6,10,25,paper);
        for(const i of [1,2,4,5,6]) box(-51+i*12,6,6,14,ink);
        for(const x of [-40,33]) box(x,33,7,12,gold);
        break;
      case 'cake':
        box(-45,-12,90,52,red); box(-45,-12,90,12,paper);
        box(-45,15,90,6,paper); box(-3,-40,6,28,gold);
        disc(0,-45,10,red); disc(0,-45,5,paper);
        disc(0,14,24,ink); disc(0,14,20,gold);
        box(-2,-1,4,17,ink); box(0,12,13,4,ink); break;
      case 'bow':
        for(const side of [-1,1]) {
          c.save(); c.scale(side,1);
          shape(red,0,-47,43,-38,48,39,23,44,36,3,13,-15);
          shape(gold,26,0,51,-5,51,4,31,8); c.restore();
        }
        disc(0,-9,10,paper); shape(paper,0,1,14,42,-14,42); break;
    }
    c.restore();
  }
  function face(key) {
    if (faces[key]) return faces[key];
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 360;
    const c = cv.getContext('2d'), doom = DOOMS[key];
    c.fillStyle = doom ? '#f3e7cf' : '#3b0f1e'; c.fillRect(0, 0, 256, 360);
    c.strokeStyle = '#c99a45'; c.lineWidth = 10; c.strokeRect(10, 10, 236, 340);
    c.textAlign = 'center'; c.fillStyle = doom ? '#3b0f1e' : '#c99a45';
    if (doom) {
      c.font = 'bold 25px serif'; c.fillText(doom.n.toUpperCase(),128,59,206);
      printDoom(c,key);
      c.font = '19px serif';
      const words = doom.d.split(' ');
      let cut = 0;
      for (let i=1;i<words.length;i++)
        if (Math.abs(words.slice(0,i).join(' ').length-doom.d.length/2) <
            Math.abs(words.slice(0,cut).join(' ').length-doom.d.length/2)) cut = i;
      if (doom.d.length <= 22) c.fillText(doom.d,128,295,208);
      else {
        c.fillText(words.slice(0,cut).join(' '),128,283,208);
        c.fillText(words.slice(cut).join(' '),128,307,208);
      }
    } else { c.font = 'bold 120px serif'; c.fillText('D', 128, 210); c.font = '22px serif'; c.fillText('DEUCE & CO.', 128, 300); }
    return faces[key] = new T3.CanvasTexture(cv);
  }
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
  function build() {
    const root = new T3.Group(); root.name = 'Shuffle table';
    const wood = lam(0x5a3522), felt = lam(0x1f5a3a);
    const rim = new T3.Mesh(new T3.LatheGeometry([[S.holeR, .7], [S.tableR, .7], [S.tableR + .07, .76], [S.tableR, .82], [S.holeR - .05, .82], [S.holeR - .05, .7]].map(([x, y]) => new T3.Vector2(x, y)), 48), wood);
    root.add(rim);
    const top = new T3.Mesh(new T3.RingGeometry(S.holeR, S.tableR - .08, 48, 1), felt); top.rotation.x = -Math.PI / 2; top.position.y = .825; root.add(top);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, leg = new T3.Mesh(new T3.CylinderGeometry(.06, .09, .7, 8), wood); leg.position.set(Math.sin(a) * (S.tableR - .4), .35, Math.cos(a) * (S.tableR - .4)); root.add(leg); }
    const stand = new T3.Mesh(new T3.CylinderGeometry(.6, .7, .25, 20), lam(0x2a1a14)); stand.position.y = .125; root.add(stand);
    // Inlaid betting lines, padded rail and brass lozenges around the felt.
    const brass = lam(0xe4a747), rail = lam(0x581c31);
    for (const [r,w,mat] of [[.959,.025,brass],[1.72,.008,brass],[2.34,.012,brass],[2.485,.071,rail],[2.558,.012,brass]]) {
      const trim = new T3.Mesh(new T3.TorusGeometry(r,w,6,64),mat);
      trim.rotation.x = Math.PI/2; trim.position.y=.834; root.add(trim);
    }
    const inlay = new T3.BoxGeometry(.09,.006,.09);
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12, diamond=new T3.Mesh(inlay,brass);
      diamond.position.set(Math.sin(a)*1.59,.831,Math.cos(a)*1.59);
      diamond.rotation.y=a+Math.PI/4; root.add(diamond);
    }
    LM.Art.bakeParts(root);
    const d = dealer(); d.position.y = .25; root.add(d);
    const card = new T3.Mesh(new T3.BoxGeometry(.5, .7, .012), [lam(0xf3e7cf), lam(0xf3e7cf), lam(0xf3e7cf), lam(0xf3e7cf), new T3.MeshBasicMaterial({ map: face('') }), new T3.MeshBasicMaterial({ map: face('') })]);
    card.name = 'Doom card';
    // Turn around the table's vertical axis before tilting the printed side up.
    card.rotation.order = 'YXZ';
    card.visible = false; root.add(card);
    const cake = new T3.Group();
    for (const [r, h, y, c] of [[.22, .14, .07, 0xf7d7e2], [.16, .12, .2, 0xffffff], [.03, .16, .34, 0xf2e6c0]]) { const o = new T3.Mesh(new T3.CylinderGeometry(r, r, h, 14), lam(c)); o.position.y = y; cake.add(o); }
    for (let i=0;i<9;i++) {
      const a=i*Math.PI*2/9;
      const berry=new T3.Mesh(new T3.SphereGeometry(.031,8,5),rail);
      berry.position.set(.189*Math.cos(a),.154,.189*Math.sin(a));cake.add(berry);
    }
    LM.Art.bakeParts(cake);
    const spark = new T3.Mesh(new T3.SphereGeometry(.05, 8, 6), new T3.MeshBasicMaterial({ color: 0xffe066 })); spark.position.y = .45; cake.add(spark);
    cake.visible = false; root.add(cake);
    const drop = new T3.Group(); // the chandelier or piano that falls
    const piano = new T3.Group(), ebony = lam(0x261727), keys = lam(0xffedca);
    const slab = (w,h,d,x,y,z,mat) => {
      const m = new T3.Mesh(new T3.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); piano.add(m);
    };
    slab(1.24,.78,.47,0,.04,0,ebony);
    slab(1.34,.09,.58,0,.46,0,wood);
    slab(1.29,.025,.59,0,.405,0,brass);
    slab(1.12,.27,.06,0,.197,.25,wood);
    slab(1.29,.085,.38,0,-.075,.34,ebony);
    for(let i=0;i<14;i++){
      slab(.078,.055,.228,(i-6.5)*.082,0,.37,keys);
      if(i%7!==2 && i%7!==6)slab(.045,.049,.145,(i-6)*.082,.046,.329,ebony);
    }
    for(const side of [-1,1])slab(.085,.39,.09,side*.56,-.295,.429,wood);
    LM.Art.bakeParts(piano); drop.add(piano);
    const lamp = new T3.Group(); lamp.add(new T3.Mesh(new T3.TorusGeometry(.45, .05, 6, 18), lam(0xc99a45))); lamp.children[0].rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) { const b = new T3.Mesh(new T3.SphereGeometry(.07, 6, 5), new T3.MeshBasicMaterial({ color: 0xffd27a })); b.position.set(Math.sin(i*Math.PI/3) * .45, .08, Math.cos(i*Math.PI/3) * .45); lamp.add(b); }
    const chain = new T3.Mesh(new T3.CylinderGeometry(.018,.018,.87,8),brass);
    chain.position.y=.585; lamp.add(chain);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      const stem=new T3.Mesh(new T3.BoxGeometry(.037,.039,.48),brass);
      stem.position.set(Math.sin(a)*.22,.02,Math.cos(a)*.22); stem.rotation.y=a; lamp.add(stem);
      const gem=new T3.Mesh(new T3.OctahedronGeometry(.076),lam(0xffe3aa));
      gem.scale.y=2; gem.position.set(Math.sin(a)*.45,-.126,Math.cos(a)*.45);lamp.add(gem);
    }
    LM.Art.bakeParts(lamp);
    drop.add(lamp); drop.visible = false; root.add(drop);
    // The vault replaces the dealer during whole-table rounds.
    const chest=new T3.Group(), lid=new T3.Group();
    const trim=lam(0xffbf46), hide=lam(0x822440), steel=lam(0x201833);
    const plank=(group,w,h,l,x,y,z,mat)=>{
      const m=new T3.Mesh(new T3.BoxGeometry(w,h,l),mat);
      m.position.set(x,y,z); group.add(m);
    };
    plank(chest,1.52,.74,1.06,0,.37,0,hide);
    plank(chest,1.6,.12,1.13,0,.08,0,steel);
    plank(chest,1.59,.08,1.1,0,.73,0,trim);
    for(const x of [-.6,.6]){
      plank(chest,.1,.68,1.1,x,.39,0,trim);
      plank(lid,.11,.31,1.12,x,.15,.54,trim);
    }
    plank(lid,1.56,.28,1.08,0,.15,.54,hide);
    plank(lid,1.38,.09,.92,0,.31,.54,steel);
    plank(chest,.35,.39,.1,0,.6,.56,trim);
    plank(chest,.09,.19,.12,0,.6,.57,steel);
    for(let i=-2;i<=2;i++){
      const coins=new T3.Mesh(new T3.CylinderGeometry(.14,.14,.25+.07*(i%2),12),new T3.MeshBasicMaterial({color:i%2?0xffbd34:0xffed81}));
      coins.position.set(i*.235,.8,.06); chest.add(coins);
    }
    lid.position.set(0,.76,-.54); chest.add(lid); chest.visible=false; root.add(chest);
    E.scene.add(root);
    V = { root, chest, lid, dealer: d, card, cake, spark, drop, piano, lamp, chairs: [], n: -1, fallers: [], slow: 0, flip: 0, roll: 0, seen: '', focus: new T3.Vector3(0, 1.2, 0), look: new T3.Vector3(0, 1.2, 0) };
  }
  function seatsFor(n, s) {
    const key = n + ':' + s.rd; // a new table reseats everyone
    if (V.n === key) return;
    for (const c of V.chairs) V.root.remove(c);
    V.chairs = [];
    for (let i = 0; i < n; i++) {
      const id = Object.keys(s.pl).find(k => s.pl[k].sq && s.pl[k].sq.st === i);
      const c = chair(id ? COL[(s.pl[id].cl | 0) % 10] : 0x6e1b2e), [x, z] = seat(i, n);
      c.position.set(x, 0, z); c.rotation.y = Math.atan2(-x, -z); c.userData.base = 0;
      V.root.add(c); V.chairs.push(c);
    }
    V.n = key;
  }
  const seatOf = (s, id) => { const q = s.pl[id] && s.pl[id].sq; return q ? seat(q.st, s.sh ? s.sh.ns : 1) : null; };
  // a stand-in for someone who just went out: their chair takes them away, slowly
  function faller(s, id, key) {
    const at = seatOf(s, id);
    if (!at) return;
    const p = s.pl[id], c = E.makeChar(COL[(p.cl | 0) % 10]);
    c.position.set(at[0], 0, at[1]); c.rotation.y = at[2]; V.root.add(c);
    const ch = V.chairs[p.sq.st];
    V.fallers.push({ c, ch, t: 0, key, at });
    if (key === 'door' || key === 'bow') E.fx('poof', [at[0], .2, at[1]]);
    if (key === 'cake') E.fx('blast', [at[0], 1, at[1]]);
  }
  function stepFallers(dt) {
    for (let i = V.fallers.length - 1; i >= 0; i--) {
      const f = V.fallers[i], k = f.t += dt;
      E.animChar(f.c, 0, dt, 0, false, { sit: 1 });
      if (f.key === 'door' || f.key === 'bow') { const y = -(Math.max(0, k - .25) ** 2) * 4; f.c.position.y = y; if (f.ch) f.ch.position.y = y; }
      else if (f.key === 'chand' || f.key === 'piano') f.c.scale.y = Math.max(.15, 1 - k * 4);
      else { f.c.position.y = k * 3; f.c.rotation.x = k * 4; }
      if (k > 2.6) { V.root.remove(f.c); if (f.ch) f.ch.visible = false; V.fallers.splice(i, 1); }
    }
  }
  const ease = (a, b, k) => a + (b - a) * k;
  function frame(c) {
    const s = c.s;
    if (!s || s.mode !== 'shuf' || !s.sh) { if (V) V.root.visible = false; hideUI(); return; }
    if (!V) build();
    V.root.visible = true;
    const sh = s.sh, dt = c.dt * (V.slow > 0 ? .3 : 1);
    V.slow = Math.max(0, V.slow - c.dt);
    seatsFor(sh.ns, s);
    const local=s.pl[c.id], spot=seatOf(s,c.id);
    if(spot && local.al===1){
      const look=c.look?.(c.id);
      if(!V.self || V.skin!==look?.key){
        if(V.self) V.root.remove(V.self);
        V.skin=look?.key;
        V.self=E.makeChar(look?.color??COL[(local.cl|0)%10],look?.opts); V.root.add(V.self);
      }
      V.self.visible=true; V.self.position.set(spot[0],0,spot[1]); V.self.rotation.y=spot[2];
      E.animChar(V.self,0,dt,0,false,{sit:1});
    }else if(V.self) V.self.visible=false;
    for (const [i, ch] of V.chairs.entries()) if (!V.fallers.some(f => f.ch === ch)) {
      const id = Object.keys(s.pl).find(k => s.pl[k].sq && s.pl[k].sq.st === i);
      ch.visible = !!id && s.pl[id].al === 1; ch.position.y = 0;
    }
    stepFallers(dt);
    const d = sh.d, rem = c.rem, t = performance.now() / 1000;
    // the Dealer turns to the target and points while a card flips
    const tgt = d && d.t ? seatOf(s, d.t) : null, D = V.dealer, u = D.userData;
    const trial=d && ['social','trial'].includes(DOOMS[d.k]?.k) && ['social','trial','show'].includes(sh.s);
    V.chest.visible=!!trial; D.visible=!trial;
    if(trial){
      V.chest.position.y=1.09+Math.sin(t*3)*.06;
      V.chest.rotation.y=(spot?Math.atan2(spot[0],spot[1]):t)+Math.sin(t*2)*.15;
      V.lid.rotation.x=sh.s!=='show'?0:-1.55*clamp((S.show-rem)*4,0,1);
    }
    const want = tgt ? Math.atan2(-tgt[0], -tgt[1]) : Math.sin(t * .3) * 2.5;
    let dy = want - D.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); D.rotation.y += dy * Math.min(1, dt * 3);
    const pointing = sh.s === 'flip' || sh.s === 'ans' || sh.s === 'pot';
    u.arms[1].rotation.x = ease(u.arms[1].rotation.x, pointing ? 1.4 : .1, Math.min(1, dt * 6));
    u.arms[0].rotation.x = ease(u.arms[0].rotation.x, sh.s === 'shop' ? .9 : .05, Math.min(1, dt * 4));
    u.head.rotation.z = Math.sin(t * 1.7) * .06; D.position.y = .25 + Math.sin(t * 2) * .02;
    // the Doom card: rises and spins in the Dealer's hand, then flies to the target and lies face up
    const cd = V.card;
    if (!trial && d && (sh.s === 'flip' || sh.s === 'ans' || sh.s === 'pot' || sh.s === 'show')) {
      const visibleKey = sh.s === 'flip' ? '' : d.k;
      if (V.cardKey !== visibleKey) { V.cardKey = visibleKey; cd.material[4].map = face(visibleKey); cd.material[4].needsUpdate = true; }
      cd.visible = true;
      if (sh.s === 'flip') {
        const k = 1 - clamp(rem / S.flip, 0, 1);
        const hand = new T3.Vector3(-.78, 2.05 + k * .32, -.91).applyAxisAngle(new T3.Vector3(0,1,0),D.rotation.y);
        cd.position.copy(hand); cd.rotation.set(0, D.rotation.y + k * k * 18, 0);
      } else {
        const to = tgt ? new T3.Vector3(tgt[0] * .62, .86, tgt[1] * .62) : new T3.Vector3(0, 2.6, 0);
        cd.position.lerp(to, Math.min(1, dt * 8));
        cd.rotation.x = ease(cd.rotation.x, tgt ? -Math.PI / 2 : 0, Math.min(1, dt * 8)); cd.rotation.z = 0;
        const yaw = tgt ? Math.atan2(tgt[0], tgt[1]) : D.rotation.y;
        const turn = yaw - cd.rotation.y;
        cd.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8);
        if (sh.s === 'show') cd.scale.setScalar(Math.max(.01, ease(cd.scale.x, 0, Math.min(1, dt * 2))));
        else cd.scale.setScalar(1);
      }
      if (sh.s !== 'show') cd.scale.setScalar(1);
    } else cd.visible = false;
    // the cake sits in front of whoever holds it
    const pot = sh.s === 'pot' && sh.pot ? seatOf(s, sh.pot.h) : null;
    V.cake.visible = !!pot;
    if (pot) { V.cake.position.lerp(new T3.Vector3(pot[0] * .7, .83, pot[1] * .7), Math.min(1, dt * 10)); V.spark.visible = Math.sin(t * 30) > 0; V.spark.scale.setScalar(1 + Math.random() * .6); }
    // something heavy drops on a duck Doom once it snaps
    if (d && sh.s === 'ans' && DOOMS[d.k].k === 'duck' && tgt && rem <= d.cue) {
      V.drop.visible = true; V.piano.visible = d.k === 'piano'; V.lamp.visible = d.k === 'chand';
      const k = clamp((d.cue - rem) / Math.max(.2, d.rx), 0, 1);
      V.drop.rotation.y = Math.atan2(tgt[0],tgt[1]);
      V.drop.position.set(tgt[0], 4 - 3.1 * k * k, tgt[1]);
    } else if (!(sh.s === 'show' && V.drop.visible && V.dropT > 0)) V.drop.visible = false;
    V.dropT = Math.max(0, (V.dropT || 0) - c.dt);
    // the drum roll while a card flips, faster near the end
    if (sh.s === 'flip') {
      V.roll -= c.dt;
      const k = 1 - clamp(rem / S.flip, 0, 1);
      if (V.roll <= 0) { V.roll = .28 - .16 * k; c.snd.play('impact_wood', .13 + .13 * k, 0, .8 + k * .5); }
    } else V.roll = .22; // leave the initial paper flick clear
    if (sh.s === 'pot') {
      V.tick = (V.tick || 0) - c.dt;
      const k = Math.min(1, (sh.pot ? sh.pot.n : 0) / 8);
      if (V.tick <= 0) { V.tick = .5 - .3 * k; c.snd.play('tick', .5, 0, 1 + k * .6); }
    }
    renderUI(c);
  }
  function camera(cam, c) {
    const s = c.s;
    if (!V || !s || !s.sh) return;
    const sh = s.sh, me = s.pl[c.id], at = seatOf(s, c.id), d = sh.d;
    const focus = V.focus, seatedNow = me && me.al === 1 && at;
    // what to look at: the target's seat while a Doom is on, otherwise the Dealer
    const tgt = d && d.t ? seatOf(s, d.t) : null;
    const goal = tgt && d.t !== c.id ? new T3.Vector3(tgt[0], .95, tgt[1]) : new T3.Vector3(0, 1.75, 0);
    if (V.slow > 0 && V.victim) goal.copy(V.victim);
    focus.lerp(goal, Math.min(1, c.dt * (V.slow > 0 ? 5 : 2.5)));
    let pos;
    if (seatedNow) {
      const x=at[0]/S.seatR, z=at[1]/S.seatR;
      pos = new T3.Vector3(x*6.05+z*.96, 3.02, z*6.05-x*.96);
      const aim=new T3.Vector3(focus.x*.36,1.12+focus.y*.18,focus.z*.36);
      V.look.lerp(aim,1-Math.exp(-c.dt*5));
    } else {
      const a = performance.now() / 9000;
      pos = new T3.Vector3(Math.sin(a) * 6.2, 3.6, Math.cos(a) * 6.2);
      V.look.lerp(new T3.Vector3(focus.x * .4, .8, focus.z * .4), Math.min(1, c.dt * 3));
    }
    cam.position.copy(pos);
    cam.lookAt(V.look);
    cam.rotation.z += c.shake[2] || 0; cam.rotation.y += c.shake[0] || 0; cam.rotation.x += c.shake[1] || 0;
    if (Math.abs(cam.fov - 70) > .05) { cam.fov += (70 - cam.fov) * Math.min(1, c.dt * 6); cam.updateProjectionMatrix(); }
  }

  // ---------- the page overlay: hand, Doom banner, seat tags, shop, bets ----------
  // Inked miniatures, shared by the hand and the shop. One path set per card.
  const prints = {
    side: ['#136e71','M30 9h22l-6 22 23 6 5 10H26l-4-10z','M28 17h15m-16 6h13M8 30h10M5 38h12m13 3h37'],
    tray: ['#405484','M13 39h64l-6 6H19zM19 37Q20 14 45 14Q70 14 71 37zM40 14V8h10v6','M28 30q1-7 10-9m25-9 6-6'],
    glass:['#642c68','M54 33l15 15-6 5-15-16C15 54 13 3 41 5Q65 6 54 33Z','M31 26 43 13m-6 18 12-13'],
    point:['#96413a','M10 26h16l15-15 5 5-5 7 34-7 2 7-24 7 3 7-8 9-24-5H10z','M23 27v13m25-9 2 4m13-22 5-6m2 24 7 3'],
    nine:['#b13c50','M20 8l16 8h17L69 8l-2 24Q45 63 22 32z','M30 26l8 2m13 0 8-2M40 33l5 3 5-3M10 30l10 3m48 0 11-3'],
    swap:['#754084','M10 19 29 6v8h39v9H29v8zM80 37 61 50v-8H22v-9h39v-8z','M38 18h23M28 37h23'],
    enc:['#ac4a32','M22 12q11 4 23-4 12 8 23 4l-3 22q-20 27-40 0z','M31 22l8 3m12 0 8-3M35 33q10 11 20 0'],
    pick:['#8e432c','M32 6h26l-7 12C85 41 60 49 45 49S5 41 39 18z','M35 18h20m-4 10q-16-5-10 3l8 3q5 8-10 5m6-14v18'],
    hush:['#43355d','M13 28 35 16l10 4 10-4 22 12Q45 59 13 28Z','M16 28h58M32 24v9m13-9v10m13-10v9'],
    peek:['#185480','M7 28Q45-12 83 28Q45 68 7 28Z','M45 14a14 14 0 1 0 .1 0M45 23a5 5 0 1 0 .1 0M45 3v5']
  };
  const sprites = {};
  for (const [key,[color,shape,lines]] of Object.entries(prints)) {
    sprites[key] = `<svg class="q-print" aria-hidden="true" viewBox="0 0 90 56"><rect width="90" height="56" rx="5" fill="${color}"/><path fill="#ffd574" opacity=".32" d="M45 28 0 4v14zm0 0L18 0h14zm0 0L71 0h17zm0 0L90 35v17zm0 0L46 56h20zm0 0L0 52V39z"/><g stroke="#25172b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="${shape}" fill="#f6aa49" transform="translate(1 3)"/><path d="${shape}" fill="${key==='tray'||key==='glass'?'#a9e6ed':'#ffe4a3'}"/><path d="${lines}" fill="none"/></g><path fill="#fff8ce" d="M12 5l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></svg>`;
  }
  const CSS = `#shuf{position:fixed;inset:0;pointer-events:none;z-index:8;font:600 14px/1.25 var(--f-cond,sans-serif);color:#f7efe0;text-shadow:0 1px 2px #000a}
#shuf .q-on{pointer-events:auto}
#shuf .q-doom{position:absolute;top:calc(max(8px,env(safe-area-inset-top)) + 48px);left:50%;transform:translateX(-50%);min-width:min(92vw,420px);text-align:center;background:#2a0f1ce8;border:2px solid #c99a45;border-radius:14px;padding:8px 14px}
#shuf .q-doom b{display:block;font-size:22px;letter-spacing:.06em;color:#ffd98a}
#shuf .q-doom.you{border-color:#ff5a5a;box-shadow:0 0 22px #ff3b3b88}
#shuf .q-bar{height:5px;background:#0006;border-radius:3px;margin-top:6px;overflow:hidden}#shuf .q-bar i{display:block;height:100%;background:#ffcf5a}
#shuf .q-now{font-size:34px;color:#ff5a5a;animation:qpulse .25s infinite alternate}
@keyframes qpulse{from{transform:scale(1)}to{transform:scale(1.12)}}
#shuf .q-dial{height:14px;margin:8px;background:linear-gradient(90deg,#9b3046 32%,#ffcb43 32% 68%,#9b3046 68%);position:relative}
#shuf .q-dial i{position:absolute;width:4px;height:22px;top:-4px;background:white;box-shadow:0 0 5px #000}
#shuf .q-print{width:100%;display:block;max-height:clamp(33px,8vh,64px);pointer-events:none}
#shuf .q-offer .q-print{height:44px;margin-bottom:4px}
#shuf .q-hand{position:absolute;bottom:max(10px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:flex-end}
#shuf .q-card{width:clamp(74px,10vw,112px);min-height:clamp(104px,14vw,150px);background:#f3e7cf;color:#3b0f1e;text-shadow:none;border:3px solid #c99a45;border-radius:10px;padding:6px;box-sizing:border-box;cursor:pointer;font:600 12px/1.2 var(--f-cond,sans-serif);text-align:left;display:flex;flex-direction:column;gap:4px;transition:transform .12s}
#shuf .q-suit{font-size:10px;text-transform:uppercase;letter-spacing:.1em;font-weight:900}#shuf .q-card b{font-size:14px}#shuf .q-card small{opacity:.8}#shuf .q-card kbd{align-self:flex-end;background:#3b0f1e;color:#ffd98a;border-radius:4px;padding:0 4px;font-size:11px}
#shuf .q-card.def{border-color:#3f9a6a}#shuf .q-card.med{border-color:#a04ac9}#shuf .q-card.any{border-color:#4f7cff}#shuf .q-card.pas{border-color:#ffd23f}
#shuf .q-card.ok{transform:translateY(-10px);box-shadow:0 0 16px #ffd98aaa}#shuf .q-card.no{opacity:.55;cursor:default}
#shuf .q-me{position:absolute;left:max(12px,env(safe-area-inset-left));top:42%;background:#170a10d8;border:1px solid #c99a4588;border-radius:12px;padding:8px 10px;max-width:28vw}
#shuf .q-me .q-charm{display:inline-block;margin:2px 3px 0 0;padding:1px 6px;border-radius:9px;background:#c99a4533;border:1px solid #c99a45;font-size:12px}
#shuf .q-act.q-decision{left:50%;right:auto;transform:translateX(-50%);bottom:6%;width:96%;display:flex;flex-wrap:wrap;justify-content:center}
#shuf .q-decision button{max-width:30%;white-space:normal;padding:9px}
#shuf .q-decision svg{display:block;margin:auto;width:clamp(32px,8vw,78px);height:auto}
#shuf .q-decision small{display:block;max-width:155px;font-size:12px;font-weight:500}
#shuf .q-act{position:absolute;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));display:grid;gap:8px;justify-items:end}
#shuf button.q-btn{font:700 16px var(--f-cond,sans-serif);padding:10px 16px;border-radius:12px;border:2px solid #c99a45;background:#3b0f1e;color:#ffd98a;cursor:pointer}
#shuf button.q-btn.hot{background:#c0262d;color:#fff;border-color:#ffd98a;font-size:22px;padding:14px 22px}
#shuf button.q-btn:disabled{opacity:.45;cursor:default}
#shuf .q-pick{position:absolute;left:50%;bottom:calc(max(10px,env(safe-area-inset-bottom)) + 170px);transform:translateX(-50%);display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:90vw;background:#170a10e8;padding:8px;border-radius:12px;border:1px solid #c99a45}
#shuf .q-tag{position:absolute;transform:translate(-50%,-100%);text-align:center;white-space:nowrap;font-size:13px;background:#0008;padding:2px 7px;border-radius:8px}
#shuf .q-tag.t{background:#a0141c;box-shadow:0 0 12px #ff3b3b}#shuf .q-tag.out{opacity:.45;text-decoration:line-through}
#shuf .q-tag i{font-style:normal;color:#ff9f45}#shuf .q-tag u{display:block;text-decoration:none;font-size:11px;color:#ffe6b0}
#shuf .q-shop{position:absolute;left:50%;top:50%;transform:translate(-50%,-55%);width:min(94vw,720px);max-height:70vh;overflow:auto;background:#241018f2;border:2px solid #c99a45;border-radius:18px;padding:12px}
#shuf .q-shop h3{margin:0 0 8px;color:#ffd98a}#shuf .q-offers{display:flex;flex-wrap:wrap;gap:8px}
#shuf .q-offer{flex:1 1 120px;background:#f3e7cf;color:#3b0f1e;text-shadow:none;border-radius:10px;padding:8px;border:3px solid #c99a45;cursor:pointer;font:600 12px/1.2 var(--f-cond,sans-serif);text-align:left}
#shuf .q-offer.m{border-color:#ffd23f;background:#fff3c8}#shuf .q-offer.sold{opacity:.35;cursor:default}
#shuf .q-ghost{position:absolute;right:max(12px,env(safe-area-inset-right));top:40%;background:#170a10e0;border:1px solid #8fb7ff;border-radius:12px;padding:8px;display:grid;gap:6px;max-width:240px}
#shuf .q-combo{position:absolute;left:50%;top:32%;transform:translate(-50%,-50%);font:900 54px var(--f-cond,sans-serif);color:#fff2a8;text-shadow:0 0 8px #ff7b00,0 0 18px #ff3d00,0 -6px 26px #ff9f1c;animation:qflame .18s infinite alternate}
@keyframes qflame{from{transform:translate(-50%,-50%) scale(1) rotate(-2deg)}to{transform:translate(-50%,-52%) scale(1.07) rotate(2deg)}}
#shuf .q-card.no{opacity:1;background:#e3d3b3;color:#493939}
#shuf .q-card small{font-size:12px;opacity:1}
#shuf .q-card.ok:hover{transform:translateY(-20px) rotate(-2deg)}
@media(max-width:900px){
  #shuf .q-hand{max-width:98vw;overflow-x:auto;padding:15px 4px 0;pointer-events:auto}
  #shuf .q-card{flex:none}
  #shuf .q-act{bottom:calc(170px + env(safe-area-inset-bottom))}
}
@media(max-width:560px){#shuf .q-doom{top:96px;width:94vw}}
body.touch #shuf .q-me{max-width:44vw;font-size:12px}`;
  function makeUI() {
    const root = document.createElement('div'); root.id = 'shuf';
    const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
    root.innerHTML = '<div class="q-doom"></div><div class="q-tags"></div><div class="q-me"></div><div class="q-act"></div><div class="q-pick"></div><div class="q-hand"></div><div class="q-shop"></div><div class="q-ghost"></div><div class="q-combo"></div>';
    document.body.appendChild(root);
    const part = k => root.querySelector('.q-' + k);
    UI = { root, doom: part('doom'), tags: part('tags'), me: part('me'), act: part('act'), pick: part('pick'), hand: part('hand'), shop: part('shop'), ghost: part('ghost'), combo: part('combo'), keys: {}, html: {}, pick0: null, peeks: {}, comboT: 0 };
    root.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('[data-q]'); if (b) press(b.dataset.q, b.dataset.v); });
  }
  function hideUI() { if (UI) UI.root.style.display = 'none'; }
  const set = (k, html) => { if (UI.html[k] !== html) { UI.html[k] = html; UI[k].innerHTML = html; } };
  let C = null; // the last frame's page context, for clicks and keys
  function press(what, v) {
    if (!C) return;
    const s = C.s, sh = s.sh, me = s.pl[C.id], q = me && me.sq, d = sh && sh.d;
    if (!q) return;
    if (what === 'card') {
      const i = +v, key = q.h[i];
      if (!key || why(s, C.id, key)) { if (key) C.no(why(s, C.id, key)); return; }
      const card = CARDS[key];
      if ((sh.s === 'pot' && key!=='peek') || !card.arg) return send(['play', d ? d.i : 0, i, key]);
      UI.pick0 = { i, key };
      return;
    }
    if (what === 'arg') { const p0 = UI.pick0; UI.pick0 = null; if (p0) send(['play', d ? d.i : 0, p0.i, p0.key, p0.key === 'glass' ? +v : v]); return; }
    if (what === 'cancel') { UI.pick0 = null; return; }
    if(what==='will')return send(['will',v]);
    if(what==='decide' && d)return send(['decide',d.i,+v]);
    if(what==='escape' && d)return send(['escape',d.i,C.rem]);
    if (what === 'trial' && d) return send(['trial',d.i,+v,C.rem]);
    if (what === 'pay' && d) return send(['pay', d.i]);
    if (what === 'duck' && d) return send(['duck', d.i, Math.round(C.rem * 1000) / 1000]);
    if (what === 'pass' && d) return send(['pass', d.i]);
    if (what === 'bet' && d) return send(['bet', d.i, +v]);
    if (what === 'ghost' && d) { if (q.g === 'swap' && !UI.ghostTo) { UI.pick0 = { ghost: 1, key: 'swap' }; return; } return send(['ghost', d.i, v || '']); }
    if (what === 'gto' && d) { UI.pick0 = null; return send(['ghost', d.i, v]); }
    if (what === 'buy') return send(['buy', +v]);
    if (what === 'sell') return send(['sell', +v]);
    if (what === 'reroll') return send(['reroll']);
    if (what === 'ready') return send(['ready']);
  }
  function send(a) { C.push(a); C.snd.play('ui_confirm', .5); UI.html = {}; }
  // keys: 1-7 play a card (or pick an option), Space ducks or passes the cake, B pays, R readies in the shop
  function input(c) {
    const { IN, m, s, id } = c, me = s && s.pl[id];
    C = Object.assign(C || {}, c);
    const at = seatOf(s, id);
    if (at && me && me.al === 1) { m.x = at[0]; m.z = at[1]; m.y = 0; m.vy = 0; m.yaw = at[2]; m.pitch = 0; m.sit = 1; m.hvx = m.hvz = 0; }
    else m.sit = 0;
    if (!UI) return;
    const edge = k => { const on = !!IN.keys[k], was = !!UI.keys[k]; UI.keys[k] = on; return on && !was; };
    const sh = s && s.sh, q = me && me.sq;
    for (let i = 1; i <= 7; i++) if (edge('Digit' + i)) {
      if (UI.pick0) { const b = UI.pick.querySelectorAll ? [...UI.pick.querySelectorAll('[data-q=arg],[data-q=gto]')][i - 1] : null; if (b) press(b.dataset.q, b.dataset.v); }
      else if(sh?.s==='social'){
        const option=UI.choices?.[i-1];
        if(option!==undefined && UI.choiceId===sh.d.i)press('decide',option);
      }
      else if (sh && sh.s === 'shop') press('buy', i - 1);
      else press('card', i - 1);
    }
    const space = edge('Space') || edge('KeyF');
    if (space && sh && sh.d && q) {
      if(sh.s==='ans' && sh.d.t===id && ['kill','cake'].includes(DOOMS[sh.d.k].k))press('escape');
      else if (sh.s==='trial' && ['vault','saw'].includes(sh.d.k)) press('trial',0);
      else if (sh.s === 'pot' && sh.pot && sh.pot.h === id) press('pass');
      else if (sh.s === 'ans' && sh.d.t === id && DOOMS[sh.d.k].k === 'duck') press('duck');
    }
    if (edge('KeyB')) press('pay');
    if (edge('KeyR') && sh && sh.s === 'shop') press('ready');
    if (edge('Escape')) UI.pick0 = null;
  }
  function tagHtml(s, id, me, d) {
    const p = s.pl[id], q = p.sq, nm = C.name(id);
    const heatN = Math.min(4, Math.floor((heat(s, id) - 1) * 1.5));
    const showHand = id !== C.id && shows(s, C.id, id, UI.peeks) && q.h.length;
    return '<b style="color:' + hexOf(COL[(p.cl | 0) % 10]) + '">' + esc(nm) + '</b> · ' + q.c + '¢ ' + (heatN > 0 ? '<i>' + '♨'.repeat(heatN) + '</i>' : '') +
      (p.al === 1 ? ' · ' + q.h.length + ' card' + (q.h.length === 1 ? '' : 's') : '') + (q.m.length ? ' · ' + q.m.length + ' charm' + (q.m.length === 1 ? '' : 's') : '') +
      (showHand ? '<u>' + q.h.map(k => esc(CARDS[k]?.n || '?')).join(', ') + '</u>' : '');
  }
  function renderUI(c) {
    if (!UI) makeUI();
    C = Object.assign(C || {}, c);
    const s = c.s, sh = s.sh, id = c.id, me = s.pl[id], q = me && me.sq, d = sh.d, rem = c.rem;
    UI.root.style.display = s.ph === 'lobby' ? 'none' : '';
    const seated = me && me.al === 1 && q;
    // the Doom banner
    let doom = '';
    const ofDoom = d && DOOMS[d.k];
    if (sh.s === 'act' || sh.s === 'deal') doom = '<b>Act ' + sh.a + (sh.a === 3 ? ' · The Finale' : '') + '</b>' + (BOSS[sh.b] ? esc(BOSS[sh.b].n) + ': ' + esc(BOSS[sh.b].d) : '') + (sh.s === 'deal' ? '<div>Mortimer Deuce is dealing…</div>' : '');
    else if (sh.s === 'shop') doom = '<b>Intermission</b>The shop closes in ' + Math.ceil(rem) + ' s';
    else if (ofDoom) {
      const you = d.t === id, who = d.t ? (you ? 'YOU' : esc(C.name(d.t))) : 'Everyone';
      doom = '<b>' + (sh.s==='flip'?'Up next · ':'') + esc(ofDoom.n) + '</b>' + who + ' · ' + esc(ofDoom.d);
      if (d.ch) doom += '<div>Passed ' + d.ch + (d.ch === 1 ? ' time' : ' times') + (d.ch >= 3 ? ' 🔥' : '') + '</div>';
      if (d.gag && sh.s === 'ans') doom += '<div>Hushed: no cards, no paying</div>';
      if (d.en) doom += '<div>Encore coming</div>';
      if (sh.s === 'ans' && ofDoom.k === 'duck' && you) doom += rem <= d.cue ? '<div class="q-now">DUCK!</div>' : '<div>Steady… wait for it</div>';
      if (sh.s === 'pot') doom = '<b>' + esc(ofDoom.n) + ' · '+Math.ceil(sh.pot.remaining??S.pot.fuse[1])+'s</b>' + (sh.pot && sh.pot.h === id ? '<div class="q-now">It is ticking in YOUR hands</div>' : 'With ' + esc(C.name(sh.pot && sh.pot.h)) + ' · passed ' + (sh.pot ? sh.pot.n : 0) + ' times');
      if (sh.s === 'show' && sh.r) doom = '<b>' + esc(ofDoom.n) + '</b>' + esc(outcome(sh.r, id));
      if (sh.s === 'ans' && ofDoom.k !== 'duck') doom += '<div class="q-bar"><i style="width:' + Math.round(clamp(rem / (d.w || 6), 0, 1) * 100) + '%"></i></div>';
    }
    if(sh.s==='social'){
      const names=d.pair.map(k=>k===id?'YOU':esc(C.name(k)));
      const head=d.k==='draft'?'Everyone':d.k==='ransom'?names[0]:names.join(' &amp; ');
      doom='<b>'+ofDoom.n+' · '+Math.ceil(rem)+'s</b>'+head+'<div>'+ofDoom.d+'</div>';
      if(d.k==='inquiry')doom+=d.cursed===id?' - YOU ARE CURSED':' - You are clear';
      if(d.k==='ransom')doom+='<strong>'+Object.keys(d.votes).length+' / '+d.need+' donated · Donors earn 3 chips if saved</strong>';
    }
    if(sh.s==='show' && d?.result)doom='<b>'+ofDoom.n+'</b>'+esc(d.result);
    if(sh.s==='ans' && d.t===id && ['kill','cake'].includes(ofDoom.k)){
      if(d.k==='cake')doom='<b>Defuse the cake · '+Math.ceil(rem)+'s</b>';
      doom+=d.tried?'<div>Missed · Use a card or pay if available</div>':'<div>Stop in gold to escape · One attempt</div><div class="q-dial"><i style="left:'+needle(rem*.55)*100+'%"></i></div>';
    }
    if(sh.s==='trial'){
      doom+='<div>'+Math.max(0,rem).toFixed(1)+'s</div>';
      if(d.k==='saw'){
        const [left,right]=d.pair;
        doom+='<div>'+esc(C.name(left))+' vs '+esc(C.name(right))+'</div><div style="position:relative;height:6px;background:#953238;margin:12px"><span style="position:absolute;top:-10px;left:'+(50+d.balance*15)+'%">&#9881;</span></div>';
      }
      if(d.k==='vault'||d.k==='saw') doom+='<div class="q-dial"><i style="left:'+needle(rem)*100+'%"></i></div>';
      if(d.k==='fusebox') doom+='<div>'+d.code.map((v,i)=>i<(d.answers[id]||0)?'✓':v?'BLUE':'RED').join(' · ')+'</div>';
    }
    if(sh.s==='show' && ofDoom?.k==='trial' && seated) doom='<b>'+ofDoom.n+'</b>'+q.receipt;
    set('doom', doom);
    UI.doom.classList.toggle('you', !!(d && d.t === id && (sh.s === 'ans' || sh.s === 'pot')));
    UI.doom.style.display = doom ? '' : 'none';
    // seat tags over every head
    let tags = '';
    const cam = E.camera, v = new T3.Vector3(), W = innerWidth, Hh = innerHeight;
    for (const k of Object.keys(s.pl)) {
      const p = s.pl[k];
      if (!p.sq || k === id && seated) continue;
      const at = seat(p.sq.st, sh.ns);
      v.set(at[0], 1.75, at[1]).project(cam);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) continue;
      tags += '<div class="q-tag' + (d && d.t === k && sh.s !== 'show' ? ' t' : '') + (p.al !== 1 ? ' out' : '') + '" style="left:' + Math.round((v.x + 1) / 2 * W) + 'px;top:' + Math.round((1 - v.y) / 2 * Hh) + 'px">' + tagHtml(s, k, me, d) + '</div>';
    }
    UI.tags.innerHTML = tags;
    // me: chips, heat, charms, the next Doom if I have the Glass Eye
    let mine = '';
    if (q) {
      mine = '<div><b>' + q.c + ' chips</b>' + (seated ? ' · Heat ' + heat(s, id).toFixed(1) : ' · <span style="color:#8fb7ff">out</span>') + '</div>';
      if (q.m.length) mine += '<div>' + q.m.map(k => '<span class="q-charm" title="' + esc(CHARMS[k].d) + '">' + esc(CHARMS[k].n) + (k === 'ledger' ? ' ' + (q.lg | 0) : '') + (k === 'lucky' && q.lb ? ' (used)' : '') + '</span>').join('') + '</div>';
      if (has(q, 'eye') && seated && sh.nx) mine += '<div>Next Doom: <b>' + esc(DOOMS[sh.nx].n) + '</b></div>';
      if (BOSS[sh.b]) mine += '<div style="font-size:12px;opacity:.85">Act ' + sh.a + ' · ' + esc(BOSS[sh.b].n) + '</div>';
    }
    if(seated) mine+='<div style="color:#ffda74">Alternate card types · '+(q.run||0)+'/3</div><small>+5 chips and a card</small>';
    if(seated)mine+='<div>'+(q.guardian?'Guardian unlocked':'Guard '+(q.blocks||0)+'/3')+' | Hush '+((q.schemes||0)%3)+'/3</div>';
    set('me', mine);
    // buttons: duck, pass, pay
    let btn = '';
    if (seated && d && sh.s === 'ans' && d.t === id) {
      if (ofDoom.k === 'duck') btn += '<button class="q-btn hot q-on" data-q="duck">Duck' + (c.touch ? '' : ' · Space') + '</button>';
      if (!d.gag && sh.b !== 'purse' && LETHAL[ofDoom.k]) { const cost = payCost(s, q); btn += '<button class="q-btn q-on" data-q="pay" ' + (q.c < cost ? 'disabled' : '') + '>Pay the Dealer ' + cost + '¢' + (c.touch ? '' : ' · B') + '</button>'; }
    }
    if (seated && sh.s === 'pot' && sh.pot && sh.pot.h === id) btn += '<button class="q-btn hot q-on" data-q="pass" ' + (sh.pot.held < S.pot.hold ? 'disabled' : '') + '>Pass it ' + (sh.pot.dir > 0 ? 'left' : 'right') + (c.touch ? '' : ' · Space') + '</button>';
    if(seated && sh.s==='ans' && d.t===id && ['kill','cake'].includes(ofDoom.k) && !d.tried)
      btn+='<button class="q-btn q-on hot" data-q="escape">Escape · Space</button>';
    if(seated && sh.s==='social'){
      UI.choices=[];UI.choiceId=d.i;
      const choose=(i,label)=>{
        UI.choices.push(i);
        return '<button class="q-on q-btn" data-q="decide" data-v="'+i+'">'+label+'</button>';
      };
      if(d.votes[id]!==undefined){
        const v=d.votes[id],choice=!['draft','jury','pact','ransom'].includes(d.k)?'Decision sealed':d.k==='draft'?CARDS[['nine','glass','pick'][v]].n:d.k==='jury'?'Save '+esc(C.name(d.pair[v])):d.k==='pact'?(v?'Betray':'Trust'):'Card donated';
        btn='<div class="q-btn">Locked in &middot; '+choice+'</div>';
      }
      else if(d.k==='auction')btn=[0,1,2,4,6,8].filter(v=>v<=q.c).map(v=>choose(v,v?'Bid '+v:'Pass')).join('');
      else if(d.k==='debt')btn=(q.c>=4?choose(0,'Pay 4'):'')+(q.h.length?choose(1,'Discard'):'')+choose(2,'Risk it');
      else if(d.k==='switch' && id!==d.pair[0])btn=choose(1,'Volunteer')+choose(0,'Decline');
      else if(['shield','inquiry'].includes(d.k)||d.k==='execute'&&id===d.pair[0])btn=seatedIds(s).map((k,i)=>k===id?'':choose(i,esc(C.name(k)))).join('');
      else if(d.k==='jury')btn=d.pair.map((k,i)=>choose(i,'Save '+esc(C.name(k)))).join('');
      else if(d.k==='draft')btn=['nine','glass','pick'].map((k,i)=>choose(i,sprites[k]+CARDS[k].n+'<small>'+CARDS[k].d+'</small>')).join('');
      else if(d.k==='pact' && d.pair.includes(id))btn=choose(0,'Trust')+choose(1,'Betray');
      else if(d.k==='ransom' && d.pair[0]!==id)btn=q.h.map((k,i)=>choose(i,'Donate '+CARDS[k].n)).join('');
    }
    if(seated && sh.s==='trial'){
      const a=d.answers[id];
      const choice=(v,label)=>'<button class="q-on q-btn hot" data-q="trial" data-v="'+v+'">'+label+'</button>';
      if(d.k==='saw'){
        const n=d.pulls[id]?.length||0;
        btn=!d.pair.includes(id)?'Watching duel':n<3?choice(0,'Pull '+(n+1)+'/3'):'Locked';
      }
      else if(d.k==='fusebox') btn=a===-1?'Short circuit!':a===3?'Disarmed!':choice(0,'Red')+choice(1,'Blue');
      else if(a!==undefined) btn=d.k==='vault'?(a?'Unlocked!':'Jammed!'):'Choice locked';
      else btn=d.k==='vault'?choice(0,c.touch?'Stop':'Stop · Space'):choice(0,'Share')+choice(1,'Steal');
    }
    UI.act.classList.toggle('q-decision',sh.s==='social');
    if(!seated && q?.legacy?.length)btn='Last will - '+seatedIds(s).map(k=>'<button class="q-on q-btn" data-q="will" data-v="'+esc(k)+'">'+esc(C.name(k))+'</button>').join('');
    set('act', btn);
    // the picker for a card that needs a choice
    let pick = '';
    const p0 = UI.pick0;
    if (p0 && d && (sh.s === 'ans' || sh.s === 'pot')) {
      if (p0.key === 'glass') pick = [1, -1].map((dir, n) => '<button class="q-btn q-on" data-q="arg" data-v="' + dir + '">' + (c.touch ? '' : (n + 1) + ' · ') + (dir > 0 ? 'Left: ' : 'Right: ') + esc(C.name(neighbour(s, id, dir))) + '</button>').join('');
      else {
        const ids = seatedIds(s).filter(k => k !== id && !(p0.key === 'swap' && k === d.t));
        pick = ids.map((k, n) => '<button class="q-btn q-on" data-q="' + (p0.ghost ? 'gto' : 'arg') + '" data-v="' + esc(k) + '">' + (c.touch || n > 6 ? '' : (n + 1) + ' · ') + esc(C.name(k)) + '</button>').join('');
      }
      pick += '<button class="q-btn q-on" data-q="cancel">Cancel</button>';
    } else if (p0 && p0.key === 'peek' && s.ph === 'play') {
      pick = seatedIds(s).filter(k => k !== id).map((k, n) => '<button class="q-btn q-on" data-q="arg" data-v="' + esc(k) + '">' + (c.touch || n > 6 ? '' : (n + 1) + ' · ') + esc(C.name(k)) + '</button>').join('') + '<button class="q-btn q-on" data-q="cancel">Cancel</button>';
    } else UI.pick0 = null;
    set('pick', pick);
    UI.pick.style.display = pick ? '' : 'none';
    // my hand (only mine)
    let hand = '';
    if (seated && sh.s !== 'shop' && sh.s !== 'trial' && sh.s !== 'social') hand = q.h.map((k, i) => {
      const card = CARDS[k], no = why(s, id, k);
      return '<div class="q-card q-on ' + card.t + ' ' + (no ? 'no' : 'ok') + '" data-q="card" data-v="' + i + '" title="' + esc(no || card.d) + '">' + sprites[k] + '<b>' + esc(card.n) + '</b><span class="q-suit">' + ({def:'Guard',med:'Trick',pas:'Automatic',any:'Scout'})[card.t] + '</span><small>' + esc(card.d) + '</small>' + (c.touch ? '' : '<kbd>' + (i + 1) + '</kbd>') + '</div>';
    }).join('');
    set('hand', hand);
    // the shop
    let shop = '';
    if (seated && sh.s === 'shop') {
      shop = '<h3>The Dealer\'s cabinet · ' + q.c + ' chips · ' + Math.ceil(rem) + ' s</h3><div class="q-offers">' + q.o.map((o, i) => {
        const info = o[0] === 'c' ? CARDS[o[1]] : CHARMS[o[1]];
        return '<div class="q-offer q-on ' + o[0] + (o[3] ? ' sold' : '') + '" data-q="buy" data-v="' + i + '">' + (sprites[o[1]]||'') + '<b>' + esc(info.n) + '</b> · ' + (o[3] ? 'sold' : o[2] + '¢') + (c.touch ? '' : ' <kbd>' + (i + 1) + '</kbd>') + '<div>' + (o[0] === 'm' ? 'Charm: ' : '') + esc(info.d) + '</div></div>';
      }).join('') + '</div>';
      shop += '<div style="margin-top:8px">Your hand (' + q.h.length + '/' + limit(q) + '): ' + (q.h.map(k => esc(CARDS[k].n)).join(', ') || 'empty') + '</div>';
      shop += '<div>Charms (' + q.m.length + '/' + S.charms + '): ' + (q.m.map((k, i) => esc(CHARMS[k].n) + ' <button class="q-btn q-on" style="padding:2px 8px;font-size:12px" data-q="sell" data-v="' + i + '">Sell ' + Math.floor(CHARMS[k].p / 2) + '¢</button>').join(' ') || 'none') + '</div>';
      shop += '<div style="display:flex;gap:8px;margin-top:10px;justify-content:flex-end"><button class="q-btn q-on" data-q="reroll">New offers ' + Math.max(1, 2 + (q.rr | 0) - (has(q, 'coupon') ? 1 : 0)) + '¢</button><button class="q-btn q-on hot" style="font-size:16px;padding:10px 16px" data-q="ready" ' + (q.rd ? 'disabled' : '') + '>' + (q.rd ? 'Waiting for the table' : 'Ready' + (c.touch ? '' : ' · R')) + '</button></div>';
      shop += '<div style="font-size:12px;opacity:.8;margin-top:6px">Unspent chips earn interest (1 for every 5, up to ' + (has(q, 'piggy') ? 9 : S.interest.max) + '), but they also raise your Heat.</div>';
    }
    set('shop', shop);
    UI.shop.style.display = shop ? '' : 'none';
    // ghosts bet on every Doom, and may hold one card from beyond
    let ghost = '';
    if (q && !seated && me) {
      ghost = '<div><b>From beyond</b> · streak ' + (q.gs | 0) + '/' + S.streak + '</div>';
      if (d && d.t && (sh.s === 'ans' || sh.s === 'pot')) {
        const open = sh.s === 'pot' || (d.w - rem) <= S.betFor;
        if (q.bet && q.bet[0] === d.i) ghost += '<div>You bet ' + q.bet[2] + '¢ that ' + (q.bet[1] ? 'someone falls' : 'everyone lives') + '</div>';
        else if (open) ghost += '<button class="q-btn q-on" data-q="bet" data-v="1">Someone falls (' + Math.min(S.bet, q.c) + '¢)</button><button class="q-btn q-on" data-q="bet" data-v="0">Everyone lives (' + Math.min(S.bet, q.c) + '¢)</button>';
        else ghost += '<div style="opacity:.7">Bets are closed</div>';
        if (q.g && sh.s === 'ans') ghost += '<button class="q-btn q-on hot" style="font-size:15px;padding:8px 12px" data-q="ghost">Ghost card: ' + esc(CARDS[q.g].n) + '</button>';
      } else if (q.g) ghost += '<div>Ghost card ready: ' + esc(CARDS[q.g].n) + '</div>';
    }
    set('ghost', ghost);
    UI.ghost.style.display = ghost ? '' : 'none';
    UI.comboT = Math.max(0, UI.comboT - c.dt);
    UI.combo.style.display = UI.comboT > 0 ? '' : 'none';
  }
  function outcome(r, id) {
    const who = r.t ? (r.t === id ? 'You' : C.name(r.t)) : 'Everyone';
    switch (r.o) {
      case 'escape': return who+' escaped the trap';
      case 'side': return who + ' sidestepped it';
      case 'tray': return who + ' blocked it with a Silver Tray';
      case 'pay': return who + ' paid the Dealer off';
      case 'duck': return who + ' ducked just in time';
      case 'lucky': return 'The Lucky Button saved ' + (r.t === id ? 'you' : who);
      case 'nine': return who + ' used up a Ninth Life';
      case 'prank': return who + ' lost ' + (DOOMS[r.k].k === 'prank' && r.k === 'mouse' ? (r.c ? 'a ' + CARDS[r.c].n : 'nothing') : r.c + ' chips');
      case 'flinch': return who + ' flinched too early. Out!';
      case 'late': return who + ' was too slow. Out!';
      case 'cake': return 'It went off on ' + (r.t === id ? 'you' : who) + '. Out!';
      case 'chairs': return 'Every card moved one seat to the left';
      case 'vault': case 'greed': case 'fusebox': return 'The lockbox opens';
      case 'interval': return 'Everyone at the table gets 3 chips';
      case 'gone': return 'The chair is empty';
      default: return who + (r.t === id ? ' are' : ' is') + ' out!';
    }
  }
  // what Mortimer Deuce says while he turns a card
  const SOUND = { vault:'sh_chips', greed:'sh_chips', fusebox:'sh_play', side: 'dash', tray: 'bb_shield', pay: 'sh_chips', duck: 'dash', lucky: 'bb_shine', nine: 'bb_power', prank: 'snow_splat', chairs: 'sh_deal', interval: 'sh_chips' };
  // events from the host; true when this mode handled it
  function event(e, c) {
    const k = e[1], s = c.s;
    if (k==='run') { if(e[2]===c.id){ c.snd.play('sh_chips',1); c.say('Royal run','+5 chips and a fresh card'); } return true; }
    if (!['sa', 'sf', 'ss', 'sp', 'sr', 'so', 'sx', 'pk', 'pp', 'sw', 'sg', 'sn', 'sd'].includes(k)) return false;
    if (!V) build();
    if (!UI) makeUI();
    C = Object.assign(C || {}, c);
    const me = c.id, snd = c.snd;
    if (k === 'sa') snd.play('sh_deal', .85); // Act and rule are in the Doom panel.
    else if (k === 'ss') { snd.play('sh_chips', .7); c.say('Intermission', 'Spend your chips, or keep them for interest (and Heat)', 2600); }
    else if (k === 'sd') { snd.play('bb_final', .8); c.say('Sudden death', 'Every Doom is deadly now, and fast', 2600); }
    else if (k === 'sf') {
      // every flip of an act sounds a little higher than the one before
      snd.play('sh_turn', .8, 0, 1 + Math.min(.6, (s.sh && s.sh.n || 0) * .05));
      if (e[4] === me) { c.shake(.15); snd.play('heart', .9); }
    } else if (k === 'sp') {
      const card = CARDS[e[3]], by = e[2] === me ? 'You' : c.name(e[2]);
      const chain = s.sh && s.sh.d ? s.sh.d.ch : 0;
      snd.play(e[3] === 'hush' ? 'bb_curse' : e[3] === 'pick' ? 'sh_chips' : 'sh_play', .7, 0, 1 + chain * .12);
      c.feed(by + ' played ' + (card ? card.n : 'a card') + (e[4] && (e[3] === 'swap' || e[3] === 'glass' || e[3] === 'point' || e[3] === 'pick' || e[3] === 'hush') ? ' on ' + (e[4] === me ? 'you' : c.name(e[4])) : ''));
      if (e[4] === me && (e[3] === 'swap' || e[3] === 'glass' || e[3] === 'point')) { c.shake(.2); snd.play('heart', .9); }
    } else if (k === 'sr') {
      const o = e[5];
      if (SOUND[o]) snd.play(SOUND[o], .75);
      if (o === 'duck' || o === 'tray' || o === 'side') V.dropT = .4;
    } else if (k === 'so') {
      const at = seatOf(s, e[2]);
      V.slow = 1.3; V.victim = at ? new T3.Vector3(at[0], .9, at[1]) : null;
      faller(s, e[2], e[3]);
      snd.play(e[3] === 'cake' ? 'boom' : e[3] === 'piano' || e[3] === 'chand' ? 'trap_crush' : 'die', .9);
      if (e[2] === me) { c.shake(.5); c.say('You are out', 'Bet on the others. Two good bets earn a ghost card.', 3600); }
      else c.feed(c.name(e[2]) + ' is out' + (e[4] ? ' (passed by ' + (e[4] === me ? 'you' : c.name(e[4])) + ')' : ''));
    } else if (k === 'sx') {
      UI.combo.textContent = 'COMBO ×' + e[2] + '!'; UI.comboT = 1.6; snd.play('party_pop', .7);
      c.feed((e[3] === me ? 'You' : c.name(e[3])) + ' earn' + (e[3] === me ? '' : 's') + ' ' + 2 * e[2] + ' chips for the combo');
    } else if (k === 'pk') {
      if (e[2] === me) { UI.peeks[e[3]] = Date.now() + 8000; snd.play('clue', .5); c.feed('You peek at ' + c.name(e[3]) + '\'s hand'); }
      else if (e[3] === me) c.feed(c.name(e[2]) + ' peeked at your hand');
    } else if (k === 'pp') { snd.play('pass', .7, 0, 1 + Math.min(.8, (s.sh && s.sh.pot ? s.sh.pot.n : 0) * .08)); if (e[3] === me) c.shake(.12); }
    else if (k === 'sw') { if (e[2] === me) { snd.play(e[3] ? 'bb_point' : 'ui_error', .6); c.feed(e[3] ? 'Good bet! Streak ' + e[4] : 'Bet lost'); } }
    else if (k === 'sg') { if (e[2] === me) { snd.play('bb_power', .8); c.say('Ghost card', 'You can play ' + CARDS[e[3]].n + ' from beyond', 3000); } }
    else if (k === 'sn') { if (e[2] === me) c.no({ noside: 'A Sidestep will not save you from this one', tarn: 'Silver Trays are tarnished this act', chain: 'The Dealer will not let it move again', poor: 'Not enough chips', full: 'Your hand is full', slots: 'No room for another charm (sell one first)' }[e[3]] || 'Not now'); }
    return true;
  }
  const top = s => s.sh ? '<span>Act ' + s.sh.a + '/3</span><span>' + seatedIds(s).length + ' seated</span>' : '';
  function role(touch) { return ['Death by Shuffle', touch ? 'Tap a card to play it. Last one seated wins.' : 'Click a card or press 1-7. Space ducks. Last one seated wins.']; }
  function result(w, s, id) {
    const win = String(w).slice(2);
    return [win ? (win === id ? 'You' : C ? C.name(win) : 'Someone') + ' outlasted the table' : 'Nobody is left', win ? 'Mortimer Deuce tips his visor' : 'The Dealer sweeps the table clean', win === id];
  }
  Object.assign(LM.shuffle, { frame, camera, input, event, top, role, result, outcome });
})();
